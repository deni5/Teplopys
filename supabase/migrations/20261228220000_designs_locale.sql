-- Дизайни листівок (лицьова сторона A6) і мова замовлення.
create table public.card_designs (
  code text primary key check (code ~ '^[a-z0-9-]{2,40}$'),
  title text not null,
  image_path text not null,
  price_minor integer not null default 0 check (price_minor >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.card_designs enable row level security;
create policy card_designs_read on public.card_designs for select to anon, authenticated using (is_active or (select private.is_admin()));
grant select on public.card_designs to anon, authenticated;

insert into public.card_designs (code, title, image_path, price_minor, sort_order) values
  ('classic-cream', 'Класична кремова', '/designs/classic-cream.svg', 0, 10),
  ('wildflower-wreath', 'Вінок польових квітів', '/designs/wildflower-wreath.svg', 4000, 20),
  ('olive-branch', 'Оливкова гілка', '/designs/olive-branch.svg', 4000, 30),
  ('eucalyptus', 'Евкаліпт', '/designs/eucalyptus.svg', 4000, 40),
  ('poppies', 'Маки', '/designs/poppies.svg', 4000, 50),
  ('lavender', 'Лаванда', '/designs/lavender.svg', 4000, 60),
  ('sunflower', 'Соняшник', '/designs/sunflower.svg', 4000, 70),
  ('pomegranate', 'Гранат', '/designs/pomegranate.svg', 4000, 80),
  ('fir-branch', 'Ялинова гілка', '/designs/fir-branch.svg', 4000, 90),
  ('line-heart', 'Серце однією лінією', '/designs/line-heart.svg', 4000, 100);

alter table public.orders
  add column design_code text references public.card_designs(code),
  add column locale text not null default 'uk' check (locale in ('uk', 'ru', 'he', 'de', 'en', 'fr'));

create or replace function public.checkout_create_order(p jsonb)
returns table (order_id uuid, order_number bigint, total_minor integer, is_sandbox boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_partner_id uuid;
  v_billing text;
  v_share_bp integer;
  v_verification text;
  v_media record;
  v_style record;
  v_qr_id uuid;
  v_customer_id uuid;
  v_total integer;
  v_commission integer := 0;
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
    select pt.id, pt.billing_model, pt.revenue_share_bp, pt.verification_status
      into v_partner_id, v_billing, v_share_bp, v_verification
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

  v_total := v_media.price_minor + v_style.extra_price_minor + v_design_price;
  if v_partner_id is not null and v_billing = 'revenue_share' then
    v_commission := floor(v_total::numeric * v_share_bp / 10000);
  end if;

  if nullif(p->>'qr_code', '') is not null then
    select l.id into v_qr_id from public.partner_qr_links l
     where l.short_code = p->>'qr_code' and l.is_active
       and l.partner_id is not distinct from v_partner_id;
  end if;

  -- клієнт (платник)
  insert into public.customers (email, source_first, city_name)
  values (v_email, case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end, p->>'city_name')
  on conflict (lower(email)) where email is not null do update set updated_at = now()
  returning id into v_customer_id;

  insert into public.orders (
    partner_id, customer_id, qr_link_id, source_channel, is_sandbox, occasion,
    has_handwritten, media_type_id, style_id, wax_seal_color, card_text,
    recipient_name, recipient_phone, delivery_method,
    delivery_city_ref, delivery_city_name, delivery_warehouse_ref, delivery_warehouse_name,
    total_minor, partner_commission_minor, calligrapher_payout_minor,
    sla_deadline_at, status_token_hash,
    desired_delivery_date, planned_calligrapher_id, planned_ship_date, promised_delivery_date,
    design_code, locale
  ) values (
    v_partner_id, v_customer_id, v_qr_id,
    case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end,
    coalesce(v_verification = 'sandbox_only', false),
    nullif(p->>'occasion', ''),
    true, v_media.id, v_style.id, nullif(p->>'wax_seal_color', ''), v_text,
    btrim(p->>'recipient_name'), p->>'recipient_phone', 'nova_poshta',
    p->>'city_ref', p->>'city_name', p->>'warehouse_ref', p->>'warehouse_name',
    v_total, v_commission, v_media.calligrapher_fee_minor,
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
                       'design', v_design_code, 'locale', v_locale, 'total_minor', v_total, 'has_desired_date', p->>'desired_delivery_date' is not null),
    case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end, v_qr_id
  );

  return query select v_order.id, v_order.order_number, v_order.total_minor, v_order.is_sandbox;
end;
$$;

