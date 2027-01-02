-- Етап 2 інтеграції: партнер-платформа, атрибуція замовлень, правила комісії,
-- утримання до виплати і сторнування в леджері.

-- ========== 1. Умови партнера ==========
alter table public.partners
  add column partner_kind text not null default 'merchant' check (partner_kind in ('merchant', 'platform')),
  -- we_sell: модель А, покупець платить нам, ми виплачуємо комісію; platform_sells: модель Б, платформа утримує комісію сама
  add column settlement_model text not null default 'we_sell' check (settlement_model in ('we_sell', 'platform_sells')),
  add column commission_hold_days integer not null default 14 check (commission_hold_days between 0 and 90),
  add column legal_form text check (legal_form in ('fop', 'tov')),
  add column contract_number text check (char_length(contract_number) <= 60),
  add column contract_date date,
  add column widget_domains text[] not null default '{}' check (cardinality(widget_domains) <= 20);

-- ========== 2. Правила комісії ==========
-- Діє найконкретніше правило: партнер > усі партнери, канал > будь-який, тип товару > будь-який, новіше > старіше.
-- Якщо правила немає, діє базова ставка партнера (partners.revenue_share_bp) від суми послуги.
create table public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.partners(id) on delete cascade,
  channel text check (channel in ('widget', 'qr_link', 'api', 'referral_link', 'feed', 'direct_b2c', 'integration', 'manual', 'excel_import', 'shop')),
  product_kind text check (product_kind in ('handwritten', 'shop')),
  percent_bp integer not null default 0 check (percent_bp between 0 and 5000),
  fixed_minor integer not null default 0 check (fixed_minor between 0 and 1000000),
  min_minor integer check (min_minor >= 0),
  max_minor integer check (max_minor >= 0),
  base text not null default 'service' check (base in ('service', 'total')),
  valid_from date not null default ((now() at time zone 'Europe/Kyiv')::date),
  valid_to date,
  is_active boolean not null default true,
  comment text check (char_length(comment) <= 300),
  created_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chk_rule_period check (valid_to is null or valid_to >= valid_from),
  constraint chk_rule_minmax check (min_minor is null or max_minor is null or min_minor <= max_minor)
);
create index idx_commission_rules_partner on public.commission_rules(partner_id) where is_active;

alter table public.commission_rules enable row level security;
create policy commission_rules_read on public.commission_rules for select to authenticated
  using (
    (select private.is_admin())
    or ((partner_id = (select private.current_partner_id()) or partner_id is null)
        and (select private.current_merchant_subrole()) = 'owner')
  );
revoke all on public.commission_rules from anon, authenticated;
grant select on public.commission_rules to authenticated;

-- ========== 3. Атрибуція і знімок комісії в замовленні ==========
alter table public.orders drop constraint orders_source_channel_check;
alter table public.orders add constraint orders_source_channel_check check (source_channel in
  ('widget', 'qr_link', 'excel_import', 'api', 'direct_b2c', 'shop', 'integration', 'manual', 'referral_link', 'feed'));

alter table public.orders
  add column partner_sub_id text check (partner_sub_id ~ '^[A-Za-z0-9_.-]{1,64}$'),
  add column campaign text check (campaign ~ '^[A-Za-z0-9_.-]{1,64}$'),
  add column commission_rule_id uuid references public.commission_rules(id) on delete set null,
  add column commission_rate_bp integer check (commission_rate_bp between 0 and 5000),
  add column commission_fixed_minor integer check (commission_fixed_minor >= 0),
  add column commission_base text check (commission_base in ('service', 'total')),
  add column commission_base_minor integer check (commission_base_minor >= 0),
  -- none: комісії немає; awaiting_payment: чекає оплати; held: нараховано, утримується;
  -- reversed: сторновано; paid_out: виплачено. «До виплати» = held і настав commission_available_at.
  add column commission_status text not null default 'none'
    check (commission_status in ('none', 'awaiting_payment', 'held', 'reversed', 'paid_out')),
  add column commission_available_at timestamptz;

create index idx_orders_partner_commission on public.orders(partner_id, commission_status) where partner_id is not null;

-- ========== 4. Леджер: сторнування комісії ==========
alter table public.ledger_entries drop constraint ledger_entries_entry_type_check;
alter table public.ledger_entries add constraint ledger_entries_entry_type_check check (entry_type in (
  'payment_received', 'deposit_topup', 'order_charge', 'partner_commission_accrual', 'partner_commission_reversal',
  'partner_payout', 'calligrapher_fee_accrual', 'calligrapher_payout', 'refund', 'adjustment'));

drop index public.uq_ledger_accrual;
create unique index uq_ledger_accrual on public.ledger_entries
  (account_type, partner_id, calligrapher_id, order_id, entry_type) nulls not distinct
  where entry_type in ('payment_received', 'partner_commission_accrual', 'partner_commission_reversal', 'calligrapher_fee_accrual');

-- ========== 5. Розрахунок комісії ==========
create or replace function private.commission_rule_for(p_partner_id uuid, p_channel text, p_kind text, p_day date)
returns public.commission_rules language sql stable security definer set search_path = '' as $$
  select r.* from public.commission_rules r
  where r.is_active
    and (r.partner_id = p_partner_id or r.partner_id is null)
    and (r.channel is null or r.channel = p_channel)
    and (r.product_kind is null or r.product_kind = p_kind)
    and r.valid_from <= p_day and (r.valid_to is null or r.valid_to >= p_day)
  order by (r.partner_id is not null) desc, (r.channel is not null) desc, (r.product_kind is not null) desc,
           r.valid_from desc, r.created_at desc
  limit 1
$$;

create or replace function private.compute_commission(
  p_partner_id uuid, p_channel text, p_kind text, p_total integer, p_delivery integer default 0)
returns table (rule_id uuid, rate_bp integer, fixed_minor integer, base text, base_minor integer, amount integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_partner record;
  v_rule public.commission_rules;
  v_rate integer;
  v_fixed integer := 0;
  v_base text := 'service';
  v_base_minor integer;
  v_amount integer;
begin
  if p_partner_id is null then return; end if;
  select pt.billing_model, pt.revenue_share_bp into v_partner from public.partners pt where pt.id = p_partner_id;
  if not found or v_partner.billing_model <> 'revenue_share' then return; end if;

  v_rule := private.commission_rule_for(p_partner_id, p_channel, p_kind, (now() at time zone 'Europe/Kyiv')::date);
  if v_rule.id is not null then
    v_rate := v_rule.percent_bp; v_fixed := v_rule.fixed_minor; v_base := v_rule.base;
  else
    v_rate := v_partner.revenue_share_bp;
  end if;

  v_base_minor := case when v_base = 'total' then p_total else greatest(p_total - coalesce(p_delivery, 0), 0) end;
  v_amount := floor(v_base_minor::numeric * v_rate / 10000)::integer + v_fixed;
  if v_rule.min_minor is not null then v_amount := greatest(v_amount, v_rule.min_minor); end if;
  if v_rule.max_minor is not null then v_amount := least(v_amount, v_rule.max_minor); end if;
  v_amount := least(greatest(v_amount, 0), p_total);

  return query select v_rule.id, v_rate, v_fixed, v_base, v_base_minor, v_amount;
end;
$$;

-- ========== 6. Незмінність атрибуції ==========
-- Партнер, канал і знімок комісії фіксуються при створенні замовлення.
-- Дозволено лише обнулення посилань через видалення партнера або правила.
create or replace function private.orders_attribution_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.partner_id is distinct from old.partner_id and new.partner_id is not null)
     or new.source_channel is distinct from old.source_channel
     or new.external_order_id is distinct from old.external_order_id
     or new.partner_sub_id is distinct from old.partner_sub_id
     or new.campaign is distinct from old.campaign
     or new.partner_commission_minor is distinct from old.partner_commission_minor
     or new.commission_rate_bp is distinct from old.commission_rate_bp
     or new.commission_fixed_minor is distinct from old.commission_fixed_minor
     or new.commission_base is distinct from old.commission_base
     or new.commission_base_minor is distinct from old.commission_base_minor
     or (new.commission_rule_id is distinct from old.commission_rule_id and new.commission_rule_id is not null)
  then
    raise exception 'Атрибуцію і комісію замовлення не можна змінити після створення' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger trg_orders_attribution before update on public.orders
  for each row execute function private.orders_attribution_guard();

-- ========== 7. Стани комісії ==========
-- Нарахування в леджері → «утримується»; сторнування → «сторновано».
create or replace function private.ledger_commission_state()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.entry_type = 'partner_commission_accrual' and new.order_id is not null then
    update public.orders set commission_status = 'held'
     where id = new.order_id and commission_status in ('none', 'awaiting_payment');
  elsif new.entry_type = 'partner_commission_reversal' and new.order_id is not null then
    update public.orders set commission_status = 'reversed' where id = new.order_id;
  end if;
  return new;
end;
$$;
create trigger trg_ledger_commission_state after insert on public.ledger_entries
  for each row execute function private.ledger_commission_state();

-- Доставка → дата, з якої комісія стає доступною до виплати (доставка + період утримання партнера).
create or replace function private.orders_commission_release()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' and new.partner_id is not null then
    select coalesce(new.delivered_at, now()) + make_interval(days => pt.commission_hold_days)
      into new.commission_available_at
      from public.partners pt where pt.id = new.partner_id;
  end if;
  return new;
end;
$$;
create trigger trg_orders_commission_release before update of status on public.orders
  for each row execute function private.orders_commission_release();

-- Комісія для кабінету: фактичний стан з урахуванням дати доступності.
create view public.partner_commission_orders with (security_invoker = true) as
select o.id as order_id, o.order_number, o.partner_id, o.created_at, o.delivered_at, o.status, o.payment_status,
       o.is_sandbox, o.has_handwritten, o.source_channel, o.partner_sub_id, o.campaign, o.external_order_id,
       o.total_minor, o.commission_base, o.commission_base_minor, o.commission_rate_bp, o.commission_fixed_minor,
       o.partner_commission_minor, o.commission_available_at,
       case
         when o.commission_status = 'held' and o.commission_available_at is not null and o.commission_available_at <= now() then 'available'
         else o.commission_status
       end as commission_state
from public.orders o
where o.partner_id is not null and o.commission_status <> 'none';
grant select on public.partner_commission_orders to authenticated;

-- ========== 8. Оформлення замовлення: атрибуція і комісія за правилами ==========
create or replace function public.checkout_create_order(p jsonb)
returns table (order_id uuid, order_number bigint, total_minor integer, is_sandbox boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_partner_id uuid;
  v_verification text;
  v_media record;
  v_style record;
  v_qr_id uuid;
  v_customer_id uuid;
  v_total integer;
  v_commission record;
  v_channel text;
  v_sub_id text := nullif(p->>'partner_sub_id', '');
  v_campaign text := nullif(p->>'campaign', '');
  v_text text := btrim(p->>'card_text');
  v_email text := lower(btrim(p->>'customer_email'));
  v_order record;
  v_consent record;
  v_planned_cid uuid := nullif(p->>'planned_calligrapher_id', '')::uuid;
  v_ship_date date := nullif(p->>'planned_ship_date', '')::date;
  v_capacity integer;
  v_design_price integer := 0;
  v_design_code text := nullif(p->>'design_code', '');
  v_locale text := coalesce(nullif(p->>'locale', ''), 'uk');
begin
  -- партнер (необов'язковий: прямі B2C-замовлення без партнера)
  if nullif(p->>'partner_slug', '') is not null then
    select pt.id, pt.verification_status into v_partner_id, v_verification
      from public.partners pt
     where pt.slug = p->>'partner_slug' and pt.verification_status in ('verified', 'sandbox_only');
    if not found then raise exception 'Партнера не знайдено' using errcode = 'P0002'; end if;
  end if;

  select m.id, m.price_minor, m.calligrapher_fee_minor, m.max_chars into v_media
    from public.media_types m where m.code = p->>'media_code' and m.is_active;
  if not found then raise exception 'Носій недоступний' using errcode = '22023'; end if;

  if v_design_code is not null then
    select d.price_minor into v_design_price from public.card_designs d where d.code = v_design_code and d.is_active;
    if not found then raise exception 'Дизайн недоступний' using errcode = '22023'; end if;
    if p->>'media_code' not like '%\_a6' then
      raise exception 'Дизайни доступні лише для листівок формату A6' using errcode = '22023';
    end if;
  end if;
  if v_locale not in ('uk', 'ru', 'he', 'de', 'en', 'fr') then v_locale := 'uk'; end if;

  select s.id, s.extra_price_minor into v_style
    from public.calligraphy_styles s where s.code = p->>'style_code' and s.is_active;
  if not found then raise exception 'Стиль недоступний' using errcode = '22023'; end if;

  if v_text is null or char_length(v_text) = 0 then
    raise exception 'Порожній текст листівки' using errcode = '22023';
  end if;
  if char_length(v_text) > v_media.max_chars then
    raise exception 'Текст довший за % символів для цього носія', v_media.max_chars using errcode = '22023';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Некоректний email' using errcode = '22023';
  end if;
  if coalesce(p->>'recipient_phone', '') !~ '^\+380[0-9]{9}$' then
    raise exception 'Некоректний телефон отримувача' using errcode = '22023';
  end if;
  if nullif(btrim(p->>'recipient_name'), '') is null or char_length(p->>'recipient_name') > 120 then
    raise exception 'Некоректне ім''я отримувача' using errcode = '22023';
  end if;
  if nullif(p->>'warehouse_ref', '') is null or nullif(p->>'city_ref', '') is null then
    raise exception 'Оберіть місто і відділення Нової Пошти' using errcode = '22023';
  end if;

  -- план: каліграф і день відправки; ліміт перевіряємо під блокуванням саме цього дня
  if v_planned_cid is not null then
    if v_ship_date is null then raise exception 'Не вказано дату відправки' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtext('cal-day:' || v_planned_cid::text || ':' || v_ship_date::text));
    select c.daily_capacity into v_capacity from public.calligraphers c
     where c.id = v_planned_cid and c.is_available;
    if not found then raise exception 'Каліграф зараз недоступний. Оновіть сторінку.' using errcode = '22023'; end if;
    if private.calligrapher_load(v_planned_cid, v_ship_date) >= v_capacity then
      raise exception 'Цей день уже заповнений. Оновіть сторінку, щоб побачити нову дату.' using errcode = '22023';
    end if;
  end if;

  if nullif(p->>'qr_code', '') is not null then
    select l.id into v_qr_id from public.partner_qr_links l
     where l.short_code = p->>'qr_code' and l.is_active
       and l.partner_id is not distinct from v_partner_id;
  end if;

  -- канал: QR > сторінка або реферальне посилання партнера > пряме замовлення
  v_channel := case
    when v_qr_id is not null then 'qr_link'
    when v_partner_id is not null then 'referral_link'
    else 'direct_b2c' end;
  -- суб-ідентифікатор і кампанія лише для партнерських замовлень і лише допустимого формату
  if v_partner_id is null or v_sub_id !~ '^[A-Za-z0-9_.-]{1,64}$' then v_sub_id := null; end if;
  if v_partner_id is null or v_campaign !~ '^[A-Za-z0-9_.-]{1,64}$' then v_campaign := null; end if;

  v_total := v_media.price_minor + v_style.extra_price_minor + v_design_price;
  select * into v_commission from private.compute_commission(v_partner_id, v_channel, 'handwritten', v_total, 0);

  -- клієнт (платник)
  insert into public.customers (email, source_first, city_name)
  values (v_email, case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end, p->>'city_name')
  on conflict (lower(email)) where email is not null do update set updated_at = now()
  returning id into v_customer_id;

  insert into public.orders (
    partner_id, customer_id, qr_link_id, source_channel, partner_sub_id, campaign, is_sandbox, occasion,
    has_handwritten, media_type_id, style_id, wax_seal_color, card_text,
    recipient_name, recipient_phone, delivery_method,
    delivery_city_ref, delivery_city_name, delivery_warehouse_ref, delivery_warehouse_name,
    total_minor, partner_commission_minor, calligrapher_payout_minor,
    commission_rule_id, commission_rate_bp, commission_fixed_minor, commission_base, commission_base_minor, commission_status,
    sla_deadline_at, status_token_hash,
    desired_delivery_date, planned_calligrapher_id, planned_ship_date, promised_delivery_date,
    design_code, locale
  ) values (
    v_partner_id, v_customer_id, v_qr_id, v_channel, v_sub_id, v_campaign,
    coalesce(v_verification = 'sandbox_only', false),
    nullif(p->>'occasion', ''),
    true, v_media.id, v_style.id, nullif(p->>'wax_seal_color', ''), v_text,
    btrim(p->>'recipient_name'), p->>'recipient_phone', 'nova_poshta',
    p->>'city_ref', p->>'city_name', p->>'warehouse_ref', p->>'warehouse_name',
    v_total, coalesce(v_commission.amount, 0), v_media.calligrapher_fee_minor,
    v_commission.rule_id, v_commission.rate_bp, v_commission.fixed_minor, v_commission.base, v_commission.base_minor,
    case when coalesce(v_commission.amount, 0) > 0 then 'awaiting_payment' else 'none' end,
    coalesce(nullif(p->>'ship_by', '')::timestamptz, now() + interval '48 hours'), p->>'status_token_hash',
    nullif(p->>'desired_delivery_date', '')::date, v_planned_cid, v_ship_date,
    nullif(p->>'promised_delivery_date', '')::date,
    v_design_code, v_locale
  )
  returning id, order_number, total_minor, is_sandbox into v_order;

  -- згоди: фіксуємо обидва рішення (так і ні) з версією тексту
  for v_consent in
    select purpose, (p->>('consent_' || purpose))::boolean as granted
    from (values ('marketing'), ('date_reminders')) as t(purpose)
  loop
    insert into public.customer_consents (customer_id, purpose, consent_text_id, granted, channel, ip, user_agent)
    select v_customer_id, v_consent.purpose, ct.id, coalesce(v_consent.granted, false), 'checkout',
           nullif(p->>'ip', '')::inet, left(p->>'user_agent', 300)
    from public.consent_texts ct
    where ct.purpose = v_consent.purpose and ct.published_at is not null
    order by ct.published_at desc limit 1;
  end loop;

  insert into public.analytics_events (customer_id, partner_id, event_name, properties, source_channel, qr_link_id)
  values (
    case when coalesce((p->>'consent_marketing')::boolean, false) then v_customer_id end,
    v_partner_id, 'order.created',
    jsonb_build_object('occasion', p->>'occasion', 'media', p->>'media_code', 'style', p->>'style_code',
                       'design', v_design_code, 'locale', v_locale, 'total_minor', v_total,
                       'has_desired_date', p->>'desired_delivery_date' is not null, 'sub_id', v_sub_id, 'campaign', v_campaign),
    v_channel, v_qr_id
  );

  return query select v_order.id, v_order.order_number, v_order.total_minor, v_order.is_sandbox;
end;
$$;

-- ========== 9. Скасування і повернення (адміністратор) ==========
-- Повернення коштів через еквайринг адміністратор робить у кабінеті еквайра; тут фіксується облік.
create or replace function public.admin_cancel_order(p_order_id uuid, p_reason text, p_refund boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o record;
  v_result text;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if nullif(btrim(p_reason), '') is null or char_length(p_reason) > 300 then
    raise exception 'Вкажіть причину (до 300 символів)' using errcode = '22023';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;

  if o.status in ('shipped', 'delivered') then
    -- відправлене не скасовується; можливе лише повернення коштів (рекламація)
    if not p_refund then
      raise exception 'Відправлене замовлення можна лише повернути з відшкодуванням' using errcode = '22023';
    end if;
    v_result := 'refunded';
  elsif o.status = 'cancelled' then
    if not p_refund or o.payment_status <> 'paid' then return 'already_cancelled'; end if;
    v_result := 'refunded';
  else
    perform set_config('app.status_comment', 'Скасовано: ' || btrim(p_reason), true);
    update public.orders set status = 'cancelled' where id = o.id;
    v_result := 'cancelled';
  end if;

  if p_refund and o.payment_status = 'paid' then
    update public.orders set payment_status = 'refunded' where id = o.id;
    update public.payments set status = 'reversed' where order_id = o.id and status = 'success';
    insert into public.ledger_entries (account_type, order_id, entry_type, amount_minor, is_test, comment)
    values ('platform', o.id, 'refund', -o.total_minor, o.is_sandbox, left('Повернення: ' || btrim(p_reason), 300));
  end if;

  -- комісія партнера: до виплати сторнується, після виплати утримується з наступної виплати
  if o.partner_id is not null and o.partner_commission_minor > 0 then
    if o.commission_status = 'held' then
      insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
      values ('partner', o.partner_id, o.id, 'partner_commission_reversal', -o.partner_commission_minor, o.is_sandbox,
              left('Сторнування: ' || btrim(p_reason), 300))
      on conflict do nothing;
    elsif o.commission_status = 'paid_out' then
      insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
      values ('partner', o.partner_id, o.id, 'adjustment', -o.partner_commission_minor, o.is_sandbox,
              left('Коригування після виплати: ' || btrim(p_reason), 300));
      update public.orders set commission_status = 'reversed' where id = o.id;
    elsif o.commission_status = 'awaiting_payment' then
      update public.orders set commission_status = 'none' where id = o.id;
    end if;
  end if;

  return v_result;
end;
$$;

-- ========== 10. Налаштування партнера і правила (адміністратор) ==========
create or replace function public.admin_update_partner_terms(p_partner_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_domains text[];
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  select coalesce(array_agg(lower(btrim(d))) filter (where btrim(d) <> ''), '{}')
    into v_domains from jsonb_array_elements_text(coalesce(p->'widget_domains', '[]'::jsonb)) d;
  if exists (select 1 from unnest(v_domains) d where d !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$') then
    raise exception 'Домен віджета має бути на кшталт shop.example.com' using errcode = '22023';
  end if;
  update public.partners set
    partner_kind = p->>'partner_kind',
    settlement_model = p->>'settlement_model',
    revenue_share_bp = (p->>'revenue_share_bp')::integer,
    commission_hold_days = (p->>'commission_hold_days')::integer,
    legal_form = nullif(p->>'legal_form', ''),
    contract_number = nullif(btrim(p->>'contract_number'), ''),
    contract_date = nullif(p->>'contract_date', '')::date,
    widget_domains = v_domains
  where id = p_partner_id;
  if not found then raise exception 'Партнера не знайдено' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.admin_add_commission_rule(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  insert into public.commission_rules (partner_id, channel, product_kind, percent_bp, fixed_minor, min_minor, max_minor,
                                       base, valid_from, valid_to, comment, created_by)
  values (nullif(p->>'partner_id', '')::uuid, nullif(p->>'channel', ''), nullif(p->>'product_kind', ''),
          coalesce((p->>'percent_bp')::integer, 0), coalesce((p->>'fixed_minor')::integer, 0),
          nullif(p->>'min_minor', '')::integer, nullif(p->>'max_minor', '')::integer,
          coalesce(nullif(p->>'base', ''), 'service'),
          coalesce(nullif(p->>'valid_from', '')::date, (now() at time zone 'Europe/Kyiv')::date),
          nullif(p->>'valid_to', '')::date, nullif(btrim(p->>'comment'), ''), private.current_app_user_id())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.admin_disable_commission_rule(p_rule_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  update public.commission_rules set is_active = false where id = p_rule_id;
end;
$$;

revoke all on function private.commission_rule_for(uuid, text, text, date) from public, anon, authenticated;
revoke all on function private.compute_commission(uuid, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.checkout_create_order(jsonb) from public, anon, authenticated;
revoke all on function public.admin_cancel_order(uuid, text, boolean) from public, anon;
revoke all on function public.admin_update_partner_terms(uuid, jsonb) from public, anon;
revoke all on function public.admin_add_commission_rule(jsonb) from public, anon;
revoke all on function public.admin_disable_commission_rule(uuid) from public, anon;
grant execute on function public.checkout_create_order(jsonb) to service_role;
grant execute on function public.admin_cancel_order(uuid, text, boolean) to authenticated;
grant execute on function public.admin_update_partner_terms(uuid, jsonb) to authenticated;
grant execute on function public.admin_add_commission_rule(jsonb) to authenticated;
grant execute on function public.admin_disable_commission_rule(uuid) to authenticated;

-- ========== 11. Перенесення наявних замовлень ==========
-- Знімок ставки для старих замовлень партнерів; нарахування для оплачених без запису в леджері;
-- сторнування для скасованих; дата доступності для доставлених.
alter table public.orders disable trigger trg_orders_attribution;

update public.orders o set
  commission_rate_bp = pt.revenue_share_bp,
  commission_fixed_minor = 0,
  commission_base = 'service',
  commission_base_minor = o.total_minor,
  source_channel = case when o.source_channel = 'direct_b2c' then 'referral_link' else o.source_channel end
from public.partners pt
where pt.id = o.partner_id and o.commission_rate_bp is null;

alter table public.orders enable trigger trg_orders_attribution;

insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
select 'partner', o.partner_id, o.id, 'partner_commission_accrual', o.partner_commission_minor, o.is_sandbox, 'Перенесення: нарахування за оплачене замовлення'
from public.orders o
where o.partner_id is not null and o.partner_commission_minor > 0 and o.payment_status in ('paid', 'refunded')
on conflict do nothing;

update public.orders o set commission_status = 'held'
where o.partner_id is not null and o.partner_commission_minor > 0
  and exists (select 1 from public.ledger_entries l where l.order_id = o.id and l.entry_type = 'partner_commission_accrual');

update public.orders o set commission_status = 'awaiting_payment'
where o.partner_id is not null and o.partner_commission_minor > 0 and o.payment_status = 'pending' and o.status <> 'cancelled';

insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
select 'partner', o.partner_id, o.id, 'partner_commission_reversal', -o.partner_commission_minor, o.is_sandbox, 'Перенесення: замовлення скасовано'
from public.orders o
where o.status = 'cancelled' and o.commission_status = 'held'
on conflict do nothing;

update public.orders o set commission_available_at = coalesce(o.delivered_at, now()) + make_interval(days => pt.commission_hold_days)
from public.partners pt
where pt.id = o.partner_id and o.status = 'delivered' and o.commission_available_at is null;
