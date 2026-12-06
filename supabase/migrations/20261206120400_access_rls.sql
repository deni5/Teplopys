-- Теплопис: функції доступу, привілеї та RLS-політики
-- Принцип: заборонено все, що не дозволено явно.
--  * anon читає лише активні довідники та каталог;
--  * authenticated читає своє через RLS, а пише лише в дозволені колонки;
--  * створення замовлень, платежі, ТТН, адмінські зміни - через сервер (service role)
--    або через функції SECURITY DEFINER з перевіркою ролі.

-- ========== ФУНКЦІЇ ДОСТУПУ (private) ==========
create or replace function private.current_app_user_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from public.app_users u
  where u.auth_uid = (select auth.uid()) and u.is_active
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.app_users u
    where u.auth_uid = (select auth.uid()) and u.is_active and u.role = 'admin'
  )
$$;

create or replace function private.current_partner_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select u.partner_id from public.app_users u
  where u.auth_uid = (select auth.uid()) and u.is_active and u.role = 'merchant'
$$;

create or replace function private.current_merchant_subrole()
returns text language sql stable security definer set search_path = '' as $$
  select u.merchant_subrole from public.app_users u
  where u.auth_uid = (select auth.uid()) and u.is_active and u.role = 'merchant'
$$;

create or replace function private.current_calligrapher_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.calligraphers c
  join public.app_users u on u.id = c.user_id
  where u.auth_uid = (select auth.uid()) and u.is_active and u.role = 'calligrapher'
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
grant usage on schema private to service_role;
revoke all on all tables in schema private from public, anon, authenticated;

-- ========== ПРИВІЛЕЇ ==========
-- Знімаємо стандартні широкі гранти Supabase і видаємо мінімально потрібні
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Публічний каталог
grant select on public.media_types, public.calligraphy_styles, public.text_templates,
  public.product_categories, public.products, public.product_variants, public.product_images
  to anon, authenticated;
grant select on public.consent_texts to anon, authenticated;

-- Читання для authenticated (рядки обмежує RLS)
grant select on public.partners, public.app_users, public.calligraphers, public.calligrapher_styles,
  public.calligrapher_inventory, public.inventory_movements, public.partner_qr_links,
  public.orders, public.order_items, public.order_status_logs, public.shipments,
  public.payments, public.ledger_entries, public.account_balances, public.payouts,
  public.integrations, public.integration_product_mappings, public.integration_events,
  public.outbound_webhooks,
  public.customers, public.customer_consents, public.customer_consent_state, public.important_dates,
  public.marketing_suppression, public.analytics_events,
  public.warehouses, public.stock_movements, public.stock_levels, public.carts, public.cart_items,
  public.promo_codes, public.fiscal_receipts
  to authenticated;
-- Хеш секрету API-ключа не віддається навіть власнику
grant select (id, partner_id, environment, public_key, allowed_domains, is_active, last_used_at, created_at)
  on public.partner_api_keys to authenticated;

-- Запис лише в дозволені колонки
grant update (company_name, contact_email, contact_phone, widget_config, webhook_url) on public.partners to authenticated;
grant update (full_name) on public.app_users to authenticated;
grant update (is_available) on public.calligraphers to authenticated;
grant insert (partner_id, short_code, label, default_delivery_method) on public.partner_qr_links to authenticated;
grant update (label, is_active, default_delivery_method) on public.partner_qr_links to authenticated;
grant insert (partner_id, platform, title, settings) on public.integrations to authenticated;
grant update (title, settings, status) on public.integrations to authenticated;
grant insert, update, delete on public.integration_product_mappings to authenticated;

-- ========== RLS: увімкнено для кожної таблиці ==========
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Службові таблиці (otp_sessions, rate_limits, notification_jobs): політик немає → доступ лише service role.

-- ---------- Каталог (anon + authenticated) ----------
create policy catalog_media_read on public.media_types for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy catalog_styles_read on public.calligraphy_styles for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy catalog_templates_read on public.text_templates for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy shop_categories_read on public.product_categories for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy shop_products_read on public.products for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy shop_variants_read on public.product_variants for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active))
    or (select private.is_admin())
  );
create policy shop_images_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.is_active or (select private.is_admin()))));
create policy consent_texts_read on public.consent_texts for select to anon, authenticated
  using (published_at is not null or (select private.is_admin()));

-- ---------- Партнери ----------
create policy partners_read on public.partners for select to authenticated
  using (id = (select private.current_partner_id()) or (select private.is_admin()));
create policy partners_owner_update on public.partners for update to authenticated
  using (id = (select private.current_partner_id()) and (select private.current_merchant_subrole()) = 'owner')
  with check (id = (select private.current_partner_id()));

-- ---------- Користувачі ----------
create policy app_users_read on public.app_users for select to authenticated
  using (
    auth_uid = (select auth.uid())
    or (partner_id is not null and partner_id = (select private.current_partner_id())
        and (select private.current_merchant_subrole()) = 'owner')
    or (select private.is_admin())
  );
create policy app_users_self_update on public.app_users for update to authenticated
  using (auth_uid = (select auth.uid()))
  with check (auth_uid = (select auth.uid()));

-- ---------- Каліграфи ----------
create policy calligraphers_read on public.calligraphers for select to authenticated
  using (id = (select private.current_calligrapher_id()) or (select private.is_admin()));
create policy calligraphers_self_update on public.calligraphers for update to authenticated
  using (id = (select private.current_calligrapher_id()))
  with check (id = (select private.current_calligrapher_id()));
create policy calligrapher_styles_read on public.calligrapher_styles for select to authenticated
  using (calligrapher_id = (select private.current_calligrapher_id()) or (select private.is_admin()));
create policy calligrapher_inventory_read on public.calligrapher_inventory for select to authenticated
  using (calligrapher_id = (select private.current_calligrapher_id()) or (select private.is_admin()));
create policy inventory_movements_read on public.inventory_movements for select to authenticated
  using (calligrapher_id = (select private.current_calligrapher_id()) or (select private.is_admin()));

-- ---------- API-ключі (лише owner) ----------
create policy api_keys_read on public.partner_api_keys for select to authenticated
  using (
    (partner_id = (select private.current_partner_id()) and (select private.current_merchant_subrole()) = 'owner')
    or (select private.is_admin())
  );

-- ---------- QR-посилання (owner і manager) ----------
create policy qr_read on public.partner_qr_links for select to authenticated
  using (partner_id = (select private.current_partner_id()) or (select private.is_admin()));
create policy qr_insert on public.partner_qr_links for insert to authenticated
  with check (partner_id = (select private.current_partner_id()));
create policy qr_update on public.partner_qr_links for update to authenticated
  using (partner_id = (select private.current_partner_id()))
  with check (partner_id = (select private.current_partner_id()));

-- ---------- Замовлення ----------
-- Мерчант бачить замовлення свого партнера; каліграф - лише через функцію calligrapher_queue()
-- (без телефону й адреси отримувача); адміністратор - усе.
create policy orders_read on public.orders for select to authenticated
  using (partner_id = (select private.current_partner_id()) or (select private.is_admin()));
create policy order_items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.partner_id = (select private.current_partner_id()) or (select private.is_admin()))));
create policy order_logs_read on public.order_status_logs for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.partner_id = (select private.current_partner_id()) or (select private.is_admin()))));
create policy shipments_read on public.shipments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.partner_id = (select private.current_partner_id()) or (select private.is_admin()))));

-- ---------- Фінанси ----------
create policy payments_read on public.payments for select to authenticated
  using (
    (select private.is_admin())
    or ((select private.current_merchant_subrole()) = 'owner'
        and exists (select 1 from public.orders o where o.id = order_id and o.partner_id = (select private.current_partner_id())))
  );
create policy ledger_read on public.ledger_entries for select to authenticated
  using (
    (select private.is_admin())
    or (account_type = 'partner' and partner_id = (select private.current_partner_id())
        and (select private.current_merchant_subrole()) = 'owner')
    or (account_type = 'calligrapher' and calligrapher_id = (select private.current_calligrapher_id()))
  );
create policy payouts_read on public.payouts for select to authenticated
  using (
    (select private.is_admin())
    or (partner_id = (select private.current_partner_id()) and (select private.current_merchant_subrole()) = 'owner')
    or (calligrapher_id = (select private.current_calligrapher_id()))
  );
create policy fiscal_read on public.fiscal_receipts for select to authenticated
  using ((select private.is_admin()));

-- ---------- Інтеграції (owner) ----------
create policy integrations_read on public.integrations for select to authenticated
  using (partner_id = (select private.current_partner_id()) or (select private.is_admin()));
create policy integrations_insert on public.integrations for insert to authenticated
  with check (partner_id = (select private.current_partner_id()) and (select private.current_merchant_subrole()) = 'owner');
create policy integrations_update on public.integrations for update to authenticated
  using (partner_id = (select private.current_partner_id()) and (select private.current_merchant_subrole()) = 'owner')
  with check (partner_id = (select private.current_partner_id()));
create policy int_mappings_all on public.integration_product_mappings for all to authenticated
  using (exists (select 1 from public.integrations i where i.id = integration_id
                 and i.partner_id = (select private.current_partner_id())
                 and (select private.current_merchant_subrole()) = 'owner'))
  with check (exists (select 1 from public.integrations i where i.id = integration_id
                 and i.partner_id = (select private.current_partner_id())
                 and (select private.current_merchant_subrole()) = 'owner'));
create policy int_mappings_admin_read on public.integration_product_mappings for select to authenticated
  using ((select private.is_admin()));
create policy int_events_read on public.integration_events for select to authenticated
  using ((select private.is_admin())
         or exists (select 1 from public.integrations i where i.id = integration_id
                    and i.partner_id = (select private.current_partner_id())));
create policy outbound_read on public.outbound_webhooks for select to authenticated
  using (partner_id = (select private.current_partner_id()) or (select private.is_admin()));

-- ---------- Лише адміністратор (читання) ----------
create policy admin_read_customers on public.customers for select to authenticated using ((select private.is_admin()));
create policy admin_read_consents on public.customer_consents for select to authenticated using ((select private.is_admin()));
create policy admin_read_dates on public.important_dates for select to authenticated using ((select private.is_admin()));
create policy admin_read_suppression on public.marketing_suppression for select to authenticated using ((select private.is_admin()));
create policy admin_read_events on public.analytics_events for select to authenticated using ((select private.is_admin()));
create policy admin_read_warehouses on public.warehouses for select to authenticated using ((select private.is_admin()));
create policy admin_read_stock on public.stock_movements for select to authenticated using ((select private.is_admin()));
create policy admin_read_carts on public.carts for select to authenticated using ((select private.is_admin()));
create policy admin_read_cart_items on public.cart_items for select to authenticated using ((select private.is_admin()));
create policy admin_read_promo on public.promo_codes for select to authenticated using ((select private.is_admin()));
