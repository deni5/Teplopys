-- Теплопис: графік каліграфа і перевірка «встигаємо чи ні».
-- Каліграф має робочі дні, денний ліміт листівок і годину, до якої здає посилки на Нову Пошту.
-- Замовлення отримує заплановану дату відправки, обіцяну дату доставки і запланованого каліграфа.
-- Перевірка ліміту виконується під блокуванням, щоб два одночасні замовлення не перевищили денний ліміт.

-- ========== Графік каліграфа ==========
alter table public.calligraphers
  add column work_days smallint[] not null default '{1,2,3,4,5}'
    check (cardinality(work_days) between 0 and 7 and work_days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  add column ship_cutoff time not null default '16:00',
  add column same_day_lead_minutes integer not null default 180
    check (same_day_lead_minutes between 30 and 1440);

comment on column public.calligraphers.work_days is 'Робочі дні за ISO: 1 - понеділок, 7 - неділя';
comment on column public.calligraphers.ship_cutoff is 'Година (Київ), до якої каліграф здає посилки на Нову Пошту';
comment on column public.calligraphers.same_day_lead_minutes is 'Скільки хвилин треба від замовлення до відсічки, щоб відправити того ж дня';

-- Тестові каліграфи: місто з тестового довідника Нової Пошти.
update public.calligraphers set city_np_ref = case city_name
    when 'Київ' then 'mock-kyiv' when 'Львів' then 'mock-lviv' when 'Одеса' then 'mock-odesa'
    when 'Чернігів' then 'mock-chernihiv' when 'Суми' then 'mock-sumy' end
  where city_np_ref is null;

-- ========== Планування в замовленні ==========
alter table public.orders
  add column desired_delivery_date date,
  add column planned_calligrapher_id uuid references public.calligraphers(id) on delete set null,
  add column planned_ship_date date,
  add column promised_delivery_date date;

create index idx_orders_planned_load on public.orders(planned_calligrapher_id, planned_ship_date)
  where planned_calligrapher_id is not null;

-- ========== Завантаження каліграфа на день ==========
-- Рахуються всі заплановані на день замовлення, крім скасованих і неоплачених старших за 30 хвилин.
create or replace function private.calligrapher_load(p_calligrapher_id uuid, p_day date)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.orders o
  where o.planned_calligrapher_id = p_calligrapher_id
    and o.planned_ship_date = p_day
    and o.status <> 'cancelled'
    and not (o.payment_status = 'pending' and o.created_at < now() - interval '30 minutes')
$$;

-- ========== Кандидати для замовлення з завантаженням на N днів ==========
create or replace function public.schedule_candidates(p_media_code text, p_style_code text, p_from date, p_days integer)
returns table (
  calligrapher_id uuid, city_np_ref text, city_name text, work_days smallint[], ship_cutoff time,
  same_day_lead_minutes integer, daily_capacity integer, loads jsonb
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.city_np_ref, c.city_name, c.work_days, c.ship_cutoff, c.same_day_lead_minutes, c.daily_capacity,
         (select jsonb_object_agg(d::date::text, private.calligrapher_load(c.id, d::date))
            from generate_series(p_from, p_from + (least(greatest(p_days, 1), 60) - 1), interval '1 day') d)
  from public.calligraphers c
  join public.app_users u on u.id = c.user_id and u.is_active
  where c.is_available and c.daily_capacity > 0
    and exists (select 1 from public.calligrapher_styles cs join public.calligraphy_styles s on s.id = cs.style_id
                where cs.calligrapher_id = c.id and s.code = p_style_code)
    and exists (select 1 from public.calligrapher_inventory i join public.media_types m on m.id = i.media_type_id
                where i.calligrapher_id = c.id and m.code = p_media_code and i.quantity_available > 0)
$$;

-- ========== Графік і доставка для сторінки статусу ==========
create or replace function public.order_schedule_by_token(p_token_hash text)
returns table (desired_delivery_date date, promised_delivery_date date, planned_ship_date date)
language sql stable security definer set search_path = '' as $$
  select o.desired_delivery_date, o.promised_delivery_date, o.planned_ship_date
  from public.orders o
  where o.status_token_hash = p_token_hash and p_token_hash is not null and length(p_token_hash) >= 32
$$;

-- ========== Налаштування графіка адміністратором ==========
create or replace function public.admin_set_calligrapher_schedule(
  p_calligrapher_id uuid, p_city_np_ref text, p_city_name text, p_work_days smallint[],
  p_ship_cutoff time, p_same_day_lead_minutes integer, p_daily_capacity integer, p_is_available boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if p_daily_capacity is null or p_daily_capacity not between 0 and 500 then
    raise exception 'Ліміт на день від 0 до 500' using errcode = '22023';
  end if;
  if p_same_day_lead_minutes is null or p_same_day_lead_minutes not between 30 and 1440 then
    raise exception 'Запас часу від 30 до 1440 хвилин' using errcode = '22023';
  end if;
  if nullif(btrim(p_city_name), '') is null then raise exception 'Вкажіть місто' using errcode = '22023'; end if;
  update public.calligraphers set
    city_np_ref = nullif(p_city_np_ref, ''), city_name = btrim(p_city_name),
    work_days = coalesce(p_work_days, '{}'), ship_cutoff = p_ship_cutoff,
    same_day_lead_minutes = p_same_day_lead_minutes, daily_capacity = p_daily_capacity,
    is_available = coalesce(p_is_available, true)
  where id = p_calligrapher_id;
  if not found then raise exception 'Каліграфа не знайдено' using errcode = 'P0002'; end if;
end;
$$;

-- ========== Оформлення: план, перевірка ліміту під блокуванням ==========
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

  v_total := v_media.price_minor + v_style.extra_price_minor;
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
    desired_delivery_date, planned_calligrapher_id, planned_ship_date, promised_delivery_date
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
    nullif(p->>'promised_delivery_date', '')::date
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
                       'total_minor', v_total, 'has_desired_date', p->>'desired_delivery_date' is not null),
    case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end, v_qr_id
  );

  return query select v_order.id, v_order.order_number, v_order.total_minor, v_order.is_sandbox;
end;
$$;

-- ========== Доступи ==========
revoke all on function private.calligrapher_load(uuid, date) from public, anon, authenticated;
revoke all on function public.schedule_candidates(text, text, date, integer) from public, anon, authenticated;
revoke all on function public.order_schedule_by_token(text) from public, anon, authenticated;
revoke all on function public.admin_set_calligrapher_schedule(uuid, text, text, smallint[], time, integer, integer, boolean) from public, anon;
revoke all on function public.checkout_create_order(jsonb) from public, anon, authenticated;
grant execute on function public.schedule_candidates(text, text, date, integer) to service_role;
grant execute on function public.order_schedule_by_token(text) to service_role;
grant execute on function public.admin_set_calligrapher_schedule(uuid, text, text, smallint[], time, integer, integer, boolean) to authenticated;
grant execute on function public.checkout_create_order(jsonb) to service_role;
