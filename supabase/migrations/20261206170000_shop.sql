-- Теплопис: магазин товарів зі складу (листівки, конверти, сургуч, подарунки).
-- Резерв на 15 хвилин під час оформлення, списання після оплати, відправка складом.

-- ========== Фото товарів (публічне сховище) ==========
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ========== Переходи статусів: товарні замовлення без рукописної частини ==========
create or replace function private.order_status_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  allowed text[];
begin
  if new.status = old.status then
    return new;
  end if;

  if not new.has_handwritten then
    -- товари зі складу: оплачено → зібрано (готово до відправки) → відправлено → доставлено
    allowed := case old.status
      when 'new'           then array['paid', 'cancelled']
      when 'paid'          then array['ready_to_ship', 'cancelled']
      when 'ready_to_ship' then array['shipped', 'cancelled']
      when 'shipped'       then array['delivered']
      else array[]::text[]
    end;
  else
    allowed := case old.status
      when 'new'           then array['awaiting_text', 'paid', 'cancelled']
      when 'awaiting_text' then array['paid', 'cancelled']
      when 'paid'          then array['assigned', 'awaiting_text', 'cancelled']
      when 'assigned'      then array['in_progress', 'paid', 'cancelled']
      when 'in_progress'   then array['qa_review', 'photo_ready', 'assigned', 'cancelled']
      when 'qa_review'     then array['photo_ready', 'in_progress', 'cancelled']
      when 'photo_ready'   then array['ready_to_ship', 'in_progress', 'cancelled']
      when 'ready_to_ship' then array['shipped', 'cancelled']
      when 'shipped'       then array['delivered']
      else array[]::text[]
    end;
  end if;

  if not (new.status = any(allowed)) then
    raise exception 'Недопустимий перехід статусу: % → %', old.status, new.status
      using errcode = 'check_violation';
  end if;

  if new.status = 'delivered' then
    new.delivered_at := coalesce(new.delivered_at, now());
  end if;

  insert into public.order_status_logs (order_id, old_status, new_status, changed_by_user_id, comment)
  values (new.id, old.status, new.status, private.current_app_user_id(),
          nullif(current_setting('app.status_comment', true), ''));
  return new;
end;
$$;

-- ========== Доступний залишок варіанта (з урахуванням дійсних резервів) ==========
create or replace function private.variant_available(p_variant_id uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(sm.delta) filter (
           where sm.kind <> 'reserve' or (sm.released_at is null and sm.expires_at > now())), 0)::integer
  from public.stock_movements sm
  where sm.variant_id = p_variant_id
$$;

-- Публічний каталог із наявністю (лише активні товари; для серверних сторінок і anon)
create or replace function public.shop_catalog()
returns table (
  product_id uuid, slug text, title text, description text, occasions text[], category_slug text, category_title text,
  variant_id uuid, sku text, variant_title text, price_minor integer, compare_at_price_minor integer,
  available integer, image_url text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.slug, p.title, p.description, p.occasions, c.slug, c.title,
         v.id, v.sku, v.title, v.price_minor, v.compare_at_price_minor,
         greatest(private.variant_available(v.id), 0),
         (select i.url from public.product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1)
  from public.products p
  join public.product_variants v on v.product_id = p.id and v.is_active
  left join public.product_categories c on c.id = p.category_id
  where p.is_active and (c.id is null or c.is_active)
  order by c.sort_order nulls last, p.title, v.price_minor
$$;

-- ========== Оформлення товарного замовлення (лише service role) ==========
create or replace function public.shop_checkout_create(p jsonb)
returns table (order_id uuid, order_number bigint, total_minor integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_item record;
  v_variant record;
  v_total integer := 0;
  v_customer_id uuid;
  v_email text := lower(btrim(p->>'customer_email'));
  v_order_id uuid;
  v_order_number bigint;
  v_warehouse uuid;
  v_avail integer;
  v_consent record;
begin
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'Кошик порожній' using errcode = '22023';
  end if;
  if jsonb_array_length(p->'items') > 30 then
    raise exception 'Забагато позицій у кошику' using errcode = '22023';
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

  select w.id into v_warehouse from public.warehouses w where w.is_active order by w.code limit 1;
  if v_warehouse is null then raise exception 'Склад недоступний' using errcode = '22023'; end if;

  -- Блокуємо варіанти в стабільному порядку, щоб паралельні оформлення не продали той самий залишок.
  perform 1 from public.product_variants v
   where v.sku in (select x->>'sku' from jsonb_array_elements(p->'items') x)
   order by v.id for update;

  -- Перевірка позицій і суми
  for v_item in
    select x->>'sku' as sku, sum((x->>'quantity')::integer) as qty
    from jsonb_array_elements(p->'items') x group by x->>'sku'
  loop
    if v_item.qty is null or v_item.qty < 1 or v_item.qty > 100 then
      raise exception 'Некоректна кількість для %', v_item.sku using errcode = '22023';
    end if;
    select v.id, v.price_minor, v.sku, pr.title as product_title, v.title as variant_title into v_variant
      from public.product_variants v join public.products pr on pr.id = v.product_id
     where v.sku = v_item.sku and v.is_active and pr.is_active;
    if not found then raise exception 'Товар % недоступний', v_item.sku using errcode = '22023'; end if;
    v_avail := private.variant_available(v_variant.id);
    if v_avail < v_item.qty then
      raise exception 'Товару «%» залишилось лише % шт.', v_variant.product_title, greatest(v_avail, 0) using errcode = '22023';
    end if;
    v_total := v_total + v_variant.price_minor * v_item.qty;
  end loop;

  insert into public.customers (email, source_first, city_name)
  values (v_email, 'shop', p->>'city_name')
  on conflict (lower(email)) where email is not null do update set updated_at = now()
  returning id into v_customer_id;

  insert into public.orders (
    customer_id, source_channel, has_handwritten, recipient_name, recipient_phone, delivery_method,
    delivery_city_ref, delivery_city_name, delivery_warehouse_ref, delivery_warehouse_name,
    total_minor, sla_deadline_at, status_token_hash
  ) values (
    v_customer_id, 'shop', false, btrim(p->>'recipient_name'), p->>'recipient_phone', 'nova_poshta',
    p->>'city_ref', p->>'city_name', p->>'warehouse_ref', p->>'warehouse_name',
    v_total, now() + interval '48 hours', p->>'status_token_hash'
  ) returning id, order_number into v_order_id, v_order_number;

  -- Позиції (знімок назви й ціни) і резерв на 15 хвилин
  for v_item in
    select x->>'sku' as sku, sum((x->>'quantity')::integer) as qty
    from jsonb_array_elements(p->'items') x group by x->>'sku'
  loop
    select v.id, v.price_minor, v.sku, pr.title as product_title, v.title as variant_title into v_variant
      from public.product_variants v join public.products pr on pr.id = v.product_id where v.sku = v_item.sku;
    insert into public.order_items (order_id, variant_id, title_snapshot, sku_snapshot, quantity, unit_price_minor)
    values (v_order_id, v_variant.id,
            v_variant.product_title || case when v_variant.variant_title <> 'Стандарт' then ' · ' || v_variant.variant_title else '' end,
            v_variant.sku, v_item.qty, v_variant.price_minor);
    insert into public.stock_movements (variant_id, warehouse_id, delta, kind, order_id, expires_at, comment)
    values (v_variant.id, v_warehouse, -v_item.qty, 'reserve', v_order_id, now() + interval '15 minutes', 'Резерв під оплату');
  end loop;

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

  insert into public.analytics_events (customer_id, event_name, properties, source_channel)
  values (case when coalesce((p->>'consent_marketing')::boolean, false) then v_customer_id end,
          'shop.order_created', jsonb_build_object('items', jsonb_array_length(p->'items'), 'total_minor', v_total), 'shop');

  return query select v_order_id, v_order_number, v_total;
end;
$$;

-- ========== Після оплати: резерв → продаж ==========
create or replace function private.shop_order_paid()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' and not new.has_handwritten then
    update public.stock_movements set released_at = now()
     where order_id = new.id and kind = 'reserve' and released_at is null;
    insert into public.stock_movements (variant_id, warehouse_id, delta, kind, order_id, comment)
    select oi.variant_id,
           (select w.id from public.warehouses w where w.is_active order by w.code limit 1),
           -oi.quantity, 'sale', new.id, 'Продаж'
    from public.order_items oi where oi.order_id = new.id;
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.stock_movements set released_at = now()
     where order_id = new.id and kind = 'reserve' and released_at is null;
  end if;
  return new;
end;
$$;

create trigger trg_orders_shop_paid
  after update of payment_status, status on public.orders
  for each row execute function private.shop_order_paid();

-- ========== Товари в статусі замовлення (за хешем токена) ==========
create or replace function public.order_items_by_token(p_token_hash text)
returns table (title text, quantity integer, unit_price_minor integer)
language sql stable security definer set search_path = '' as $$
  select oi.title_snapshot, oi.quantity, oi.unit_price_minor
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.status_token_hash = p_token_hash and p_token_hash is not null and length(p_token_hash) >= 32
  order by oi.created_at
$$;

-- ========== Склад і відправка (адміністратор) ==========
create or replace function public.admin_receive_stock(p_variant_id uuid, p_quantity integer, p_comment text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_wh uuid;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if p_quantity = 0 or abs(p_quantity) > 10000 then raise exception 'Кількість від 1 до 10000' using errcode = '22023'; end if;
  select w.id into v_wh from public.warehouses w where w.is_active order by w.code limit 1;
  insert into public.stock_movements (variant_id, warehouse_id, delta, kind, comment)
  values (p_variant_id, v_wh, p_quantity, case when p_quantity > 0 then 'receipt' else 'inventory' end, left(p_comment, 200));
  return private.variant_available(p_variant_id);
end;
$$;

create or replace function public.admin_update_variant(p_variant_id uuid, p_price_minor integer, p_is_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if p_price_minor < 0 or p_price_minor > 10000000 then raise exception 'Некоректна ціна' using errcode = '22023'; end if;
  update public.product_variants set price_minor = p_price_minor, is_active = p_is_active where id = p_variant_id;
end;
$$;

-- Зібрано і відправлено: потрібна ТТН (її створює сервер перед викликом)
create or replace function public.admin_shop_dispatch(p_order_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if o.has_handwritten then raise exception 'Це замовлення відправляє каліграф' using errcode = '22023'; end if;
  if o.status = 'shipped' then return 'shipped'; end if;
  if o.status <> 'paid' then raise exception 'Відправити можна лише оплачене замовлення (зараз: %)', o.status using errcode = '22023'; end if;
  if not exists (select 1 from public.shipments s where s.order_id = p_order_id and s.ttn_number is not null) then
    raise exception 'ТТН ще не створено' using errcode = '22023';
  end if;
  update public.orders set status = 'ready_to_ship' where id = p_order_id;
  update public.shipments set status = 'in_transit' where order_id = p_order_id and status = 'created';
  update public.orders set status = 'shipped' where id = p_order_id;
  return 'shipped';
end;
$$;

revoke all on function private.variant_available(uuid) from public, anon, authenticated;
revoke all on function private.shop_order_paid() from public, anon, authenticated;
revoke all on function public.shop_catalog() from public;
grant execute on function public.shop_catalog() to anon, authenticated, service_role;
revoke all on function public.shop_checkout_create(jsonb) from public, anon, authenticated;
revoke all on function public.order_items_by_token(text) from public, anon, authenticated;
grant execute on function public.shop_checkout_create(jsonb) to service_role;
grant execute on function public.order_items_by_token(text) to service_role;
revoke all on function public.admin_receive_stock(uuid, integer, text) from public, anon;
revoke all on function public.admin_update_variant(uuid, integer, boolean) from public, anon;
revoke all on function public.admin_shop_dispatch(uuid) from public, anon;
grant execute on function public.admin_receive_stock(uuid, integer, text) to authenticated;
grant execute on function public.admin_update_variant(uuid, integer, boolean) to authenticated;
grant execute on function public.admin_shop_dispatch(uuid) to authenticated;
