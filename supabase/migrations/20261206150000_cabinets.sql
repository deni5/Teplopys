-- Теплопис: реєстрація мерчанта, керування каліграфами і партнерами, завершення замовлення.

-- ========== Реєстрація мерчанта (лише service role) ==========
-- Обліковий запис Auth уже створено сервером; тут - партнер, власник, секрет вебхуків, перший QR.
create or replace function public.register_merchant(p jsonb)
returns table (partner_id uuid, slug text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_partner_id uuid;
  v_slug text := lower(p->>'slug');
  v_base text;
  v_try integer := 0;
begin
  if nullif(btrim(p->>'company_name'), '') is null then raise exception 'Вкажіть назву компанії' using errcode = '22023'; end if;
  if coalesce((p->>'terms_accepted')::boolean, false) is not true then
    raise exception 'Потрібно прийняти умови оферти' using errcode = '22023';
  end if;
  if exists (select 1 from public.app_users u where u.auth_uid = (p->>'auth_uid')::uuid) then
    raise exception 'Цей обліковий запис уже зареєстровано' using errcode = '22023';
  end if;

  v_base := left(coalesce(nullif(regexp_replace(v_slug, '[^a-z0-9-]+', '-', 'g'), ''), 'partner'), 50);
  v_base := btrim(v_base, '-');
  if char_length(v_base) < 2 then v_base := 'partner'; end if;
  v_slug := v_base;
  while exists (select 1 from public.partners pt where pt.slug = v_slug) loop
    v_try := v_try + 1;
    v_slug := v_base || '-' || v_try;
  end loop;

  insert into public.partners (company_name, slug, contact_email, contact_phone, verification_status, terms_accepted_at, terms_accepted_ip)
  values (btrim(p->>'company_name'), v_slug, lower(p->>'email'), p->>'phone', 'sandbox_only', now(), nullif(p->>'ip', '')::inet)
  returning id into v_partner_id;

  insert into private.partner_secrets (partner_id, webhook_secret)
  values (v_partner_id, encode(extensions.gen_random_bytes(32), 'hex'));

  insert into public.app_users (auth_uid, role, partner_id, merchant_subrole, full_name, email)
  values ((p->>'auth_uid')::uuid, 'merchant', v_partner_id, 'owner', btrim(p->>'full_name'), lower(p->>'email'));

  insert into public.partner_qr_links (partner_id, short_code, label)
  values (v_partner_id, upper(substr(md5(v_partner_id::text || clock_timestamp()::text), 1, 8)), 'Основний QR-код');

  return query select v_partner_id, v_slug;
end;
$$;

-- ========== Створення каліграфа (лише service role, після перевірки адміна на сервері) ==========
create or replace function public.create_calligrapher(p jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid; v_cid uuid; v_style text;
begin
  insert into public.app_users (auth_uid, role, full_name, email, phone)
  values ((p->>'auth_uid')::uuid, 'calligrapher', btrim(p->>'full_name'), lower(p->>'email'), nullif(p->>'phone', ''))
  returning id into v_user_id;

  insert into public.calligraphers (user_id, city_name, daily_capacity, qa_required)
  values (v_user_id, btrim(p->>'city_name'), coalesce((p->>'daily_capacity')::integer, 15), coalesce((p->>'qa_required')::boolean, true))
  returning id into v_cid;

  for v_style in select jsonb_array_elements_text(coalesce(p->'style_codes', '[]'::jsonb)) loop
    insert into public.calligrapher_styles (calligrapher_id, style_id)
    select v_cid, s.id from public.calligraphy_styles s where s.code = v_style
    on conflict do nothing;
  end loop;
  return v_cid;
end;
$$;

-- ========== Дії адміністратора ==========
create or replace function public.admin_add_inventory(p_calligrapher_id uuid, p_media_type_id uuid, p_quantity integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_left integer;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if p_quantity = 0 or abs(p_quantity) > 1000 then raise exception 'Кількість від 1 до 1000' using errcode = '22023'; end if;
  insert into public.calligrapher_inventory (calligrapher_id, media_type_id, quantity_available)
  values (p_calligrapher_id, p_media_type_id, greatest(p_quantity, 0))
  on conflict (calligrapher_id, media_type_id)
  do update set quantity_available = public.calligrapher_inventory.quantity_available + p_quantity
  returning quantity_available into v_left;
  insert into public.inventory_movements (calligrapher_id, media_type_id, delta, reason, created_by_user_id)
  values (p_calligrapher_id, p_media_type_id, p_quantity, case when p_quantity > 0 then 'supply' else 'correction' end, private.current_app_user_id());
  return v_left;
end;
$$;

create or replace function public.admin_set_partner_status(p_partner_id uuid, p_status text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if p_status not in ('sandbox_only', 'pending_kyc', 'verified', 'suspended') then
    raise exception 'Некоректний статус' using errcode = '22023';
  end if;
  update public.partners set verification_status = p_status where id = p_partner_id;
  if not found then raise exception 'Партнера не знайдено' using errcode = 'P0002'; end if;
  return p_status;
end;
$$;

-- У тестовому режимі замість трекінгу Нової Пошти
create or replace function public.admin_mark_delivered(p_order_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  select status into v_status from public.orders where id = p_order_id for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if v_status = 'delivered' then return v_status; end if;
  if v_status <> 'shipped' then raise exception 'Доставленим можна позначити лише відправлене замовлення' using errcode = '22023'; end if;
  update public.shipments set status = 'delivered' where order_id = p_order_id and status in ('created', 'in_transit');
  update public.orders set status = 'delivered' where id = p_order_id;
  return 'delivered';
end;
$$;

revoke all on function public.register_merchant(jsonb) from public, anon, authenticated;
revoke all on function public.create_calligrapher(jsonb) from public, anon, authenticated;
revoke all on function public.admin_add_inventory(uuid, uuid, integer) from public, anon;
revoke all on function public.admin_set_partner_status(uuid, text) from public, anon;
revoke all on function public.admin_mark_delivered(uuid) from public, anon;
grant execute on function public.register_merchant(jsonb) to service_role;
grant execute on function public.create_calligrapher(jsonb) to service_role;
grant execute on function public.admin_add_inventory(uuid, uuid, integer) to authenticated;
grant execute on function public.admin_set_partner_status(uuid, text) to authenticated;
grant execute on function public.admin_mark_delivered(uuid) to authenticated;
