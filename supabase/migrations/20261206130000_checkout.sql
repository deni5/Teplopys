-- Теплопис: оформлення замовлення покупцем, ліміти запитів, статус за токеном.
-- Усі функції - лише для service role (виклик із серверних маршрутів Next.js).

-- ========== Ліміт запитів (фіксоване вікно) ==========
create or replace function public.hit_rate_limit(p_bucket text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits (bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  -- прибирання старих вікон (дешево, лише свого bucket)
  delete from public.rate_limits where bucket = p_bucket and window_start < v_window - make_interval(secs => p_window_seconds * 10);
  return v_hits <= p_max;
end;
$$;

-- ========== Публічна інформація про партнера для сторінки замовлення ==========
create or replace function public.order_page_partner(p_slug text)
returns table (id uuid, company_name text, slug text, widget_config jsonb, is_sandbox boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.company_name, p.slug, p.widget_config, p.verification_status = 'sandbox_only'
  from public.partners p
  where p.slug = p_slug and p.verification_status in ('verified', 'sandbox_only')
$$;

-- ========== QR: сканування ==========
create or replace function public.register_qr_scan(p_short_code text, p_anonymous_id text default null, p_utm jsonb default null)
returns table (partner_slug text, qr_link_id uuid)
language plpgsql security definer set search_path = '' as $$
declare v_link record;
begin
  update public.partner_qr_links l set scans_count = scans_count + 1
   where l.short_code = p_short_code and l.is_active
  returning l.id, l.partner_id into v_link;
  if not found then return; end if;

  insert into public.analytics_events (anonymous_id, partner_id, event_name, source_channel, qr_link_id, utm)
  values (p_anonymous_id, v_link.partner_id, 'qr.scan', 'qr_link', v_link.id, p_utm);

  return query
    select p.slug, v_link.id from public.partners p where p.id = v_link.partner_id
    union all
    select null::text, v_link.id where v_link.partner_id is null;
end;
$$;

-- ========== Створення замовлення ==========
-- Ціни, комісія й гонорар рахуються тут із довідників, не з даних браузера.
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
    sla_deadline_at, status_token_hash
  ) values (
    v_partner_id, v_customer_id, v_qr_id,
    case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end,
    coalesce(v_verification = 'sandbox_only', false),
    nullif(p->>'occasion', ''),
    true, v_media.id, v_style.id, nullif(p->>'wax_seal_color', ''), v_text,
    btrim(p->>'recipient_name'), p->>'recipient_phone', 'nova_poshta',
    p->>'city_ref', p->>'city_name', p->>'warehouse_ref', p->>'warehouse_name',
    v_total, v_commission, v_media.calligrapher_fee_minor,
    now() + interval '48 hours', p->>'status_token_hash'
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
    jsonb_build_object('occasion', p->>'occasion', 'media', p->>'media_code', 'style', p->>'style_code', 'total_minor', v_total),
    case when v_qr_id is not null then 'qr_link' else 'direct_b2c' end, v_qr_id
  );

  return query select v_order.id, v_order.order_number, v_order.total_minor, v_order.is_sandbox;
end;
$$;

-- ========== Статус замовлення для покупця (за хешем токена) ==========
create or replace function public.order_status_by_token(p_token_hash text)
returns table (
  order_number bigint, status text, payment_status text, created_at timestamptz, sla_deadline_at timestamptz,
  media_title text, style_title text, recipient_first_name text, city_name text, total_minor integer,
  ttn_number text, has_photo boolean, partner_name text, history jsonb
)
language sql stable security definer set search_path = '' as $$
  select o.order_number, o.status, o.payment_status, o.created_at, o.sla_deadline_at,
         m.title, s.title, split_part(o.recipient_name, ' ', 1), o.delivery_city_name, o.total_minor,
         (select sh.ttn_number from public.shipments sh where sh.order_id = o.id order by sh.created_at desc limit 1),
         o.qa_photo_path is not null and o.status in ('photo_ready', 'ready_to_ship', 'shipped', 'delivered'),
         pt.company_name,
         coalesce((select jsonb_agg(jsonb_build_object('status', l.new_status, 'at', l.created_at) order by l.created_at)
                   from public.order_status_logs l where l.order_id = o.id), '[]'::jsonb)
  from public.orders o
  left join public.media_types m on m.id = o.media_type_id
  left join public.calligraphy_styles s on s.id = o.style_id
  left join public.partners pt on pt.id = o.partner_id
  where o.status_token_hash = p_token_hash and p_token_hash is not null and length(p_token_hash) >= 32
$$;

-- Платіж за посиланням провайдера (для тестової сторінки оплати)
create or replace function public.payment_page_info(p_provider text, p_provider_ref text)
returns table (provider_ref text, status text, amount_minor integer, is_test boolean, order_number bigint,
               partner_name text, media_title text)
language sql stable security definer set search_path = '' as $$
  select pm.provider_ref, pm.status, pm.amount_minor, pm.is_test, o.order_number, pt.company_name, m.title
  from public.payments pm
  join public.orders o on o.id = pm.order_id
  left join public.partners pt on pt.id = o.partner_id
  left join public.media_types m on m.id = o.media_type_id
  where pm.provider = p_provider and pm.provider_ref = p_provider_ref
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.order_page_partner(text) from public, anon, authenticated;
revoke all on function public.register_qr_scan(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.checkout_create_order(jsonb) from public, anon, authenticated;
revoke all on function public.order_status_by_token(text) from public, anon, authenticated;
revoke all on function public.payment_page_info(text, text) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.order_page_partner(text) to service_role;
grant execute on function public.register_qr_scan(text, text, jsonb) to service_role;
grant execute on function public.checkout_create_order(jsonb) to service_role;
grant execute on function public.order_status_by_token(text) to service_role;
grant execute on function public.payment_page_info(text, text) to service_role;
