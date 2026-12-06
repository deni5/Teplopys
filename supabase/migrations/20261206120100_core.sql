-- Теплопис: учасники, довідники, замовлення
-- Гроші зберігаються в копійках (integer), час — timestamptz.

-- 1. Партнери / мерчанти
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (char_length(company_name) between 2 and 255),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  edrpou_or_ipn text check (edrpou_or_ipn ~ '^[0-9]{8,10}$'),
  iban text check (iban ~ '^UA[0-9]{27}$'),
  contact_email text not null,
  contact_phone text not null check (contact_phone ~ '^\+380[0-9]{9}$'),
  billing_model text not null default 'revenue_share'
    check (billing_model in ('revenue_share', 'prepaid_deposit', 'postpaid_invoice')),
  revenue_share_bp integer not null default 2000 check (revenue_share_bp between 0 and 5000), -- базисні пункти: 2000 = 20%
  verification_status text not null default 'sandbox_only'
    check (verification_status in ('sandbox_only', 'pending_kyc', 'verified', 'suspended')),
  widget_config jsonb not null default '{"primaryColor":"#1E293B","accentColor":"#B45309","logoUrl":null,"allowCustomPhoto":true}'::jsonb,
  webhook_url text check (webhook_url is null or webhook_url ~ '^https://'),
  terms_accepted_at timestamptz not null,           -- без default: заповнюється явно під час акцепту оферти
  terms_accepted_ip inet,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Секрети партнерів (підпис вебхуків) — лише в приватній схемі
create table private.partner_secrets (
  partner_id uuid primary key references public.partners(id) on delete cascade,
  webhook_secret text not null,
  rotated_at timestamptz not null default now()
);

-- 2. Користувачі застосунку (каліграфи, команди мерчантів, адміністратори)
create table public.app_users (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique references auth.users(id) on delete set null,
  role text not null check (role in ('calligrapher', 'merchant', 'admin')),
  partner_id uuid references public.partners(id) on delete cascade,
  merchant_subrole text check (merchant_subrole in ('owner', 'manager')),
  full_name text not null,
  email text unique,
  phone text unique check (phone is null or phone ~ '^\+380[0-9]{9}$'),
  telegram_chat_id bigint unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_merchant_partner check (
    (role = 'merchant' and partner_id is not null and merchant_subrole is not null)
    or (role <> 'merchant' and partner_id is null and merchant_subrole is null)
  )
);
create index idx_app_users_partner on public.app_users(partner_id);

-- 3. Каліграфи
create table public.calligraphers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.app_users(id) on delete cascade,
  city_name text not null,
  city_np_ref text,
  sender_warehouse_np_ref text,
  daily_capacity integer not null default 15 check (daily_capacity between 0 and 500),
  is_available boolean not null default true,
  qa_required boolean not null default true,
  rating numeric(3,2) not null default 5.00 check (rating between 0 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. API-ключі партнерів (секрет зберігається лише як хеш)
create table public.partner_api_keys (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  environment text not null default 'sandbox' check (environment in ('sandbox', 'production')),
  public_key text not null unique,
  secret_key_hash text not null,
  allowed_domains text[] not null default '{}',
  is_active boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_api_keys_partner on public.partner_api_keys(partner_id);

-- 5. Довідник носіїв (папір, конверти)
create table public.media_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text,
  max_chars integer not null default 220 check (max_chars between 10 and 2000),
  price_minor integer not null check (price_minor >= 0),
  calligrapher_fee_minor integer not null check (calligrapher_fee_minor >= 0),
  preview_image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0
);

-- 6. Довідник стилів каліграфії
create table public.calligraphy_styles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  tool_name text not null,
  sample_image_url text,
  extra_price_minor integer not null default 0 check (extra_price_minor >= 0),
  is_active boolean not null default true
);

-- Які стилі пише каліграф
create table public.calligrapher_styles (
  calligrapher_id uuid not null references public.calligraphers(id) on delete cascade,
  style_id uuid not null references public.calligraphy_styles(id) on delete restrict,
  primary key (calligrapher_id, style_id)
);

-- Шаблони текстів за приводами
create table public.text_templates (
  id uuid primary key default gen_random_uuid(),
  occasion text not null,
  title text not null,
  body text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0
);

-- 7. Залишки бланків у каліграфів + журнал руху
create table public.calligrapher_inventory (
  id uuid primary key default gen_random_uuid(),
  calligrapher_id uuid not null references public.calligraphers(id) on delete cascade,
  media_type_id uuid not null references public.media_types(id) on delete restrict,
  quantity_available integer not null default 0 check (quantity_available >= 0),
  low_stock_threshold integer not null default 15,
  updated_at timestamptz not null default now(),
  unique (calligrapher_id, media_type_id)
);

-- 8. QR-посилання
create table public.partner_qr_links (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.partners(id) on delete cascade, -- null = пряма B2C-кампанія Теплопису
  short_code text not null unique check (short_code ~ '^[A-Za-z0-9]{4,16}$'),
  label text not null,
  default_delivery_method text not null default 'nova_poshta',
  scans_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index idx_qr_links_partner on public.partner_qr_links(partner_id);

-- 9. Клієнти (платники) — потрібні замовленню, деталі згод у окремій міграції
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  email text,
  phone text check (phone is null or phone ~ '^\+380[0-9]{9}$'),
  telegram_chat_id bigint,
  city_name text,
  first_order_at timestamptz,
  last_order_at timestamptz,
  orders_count integer not null default 0,
  total_spent_minor bigint not null default 0,
  source_first text,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index uq_customers_email on public.customers(lower(email)) where email is not null;
create unique index uq_customers_phone on public.customers(phone) where phone is not null;

-- 10. Замовлення
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  partner_id uuid references public.partners(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  calligrapher_id uuid references public.calligraphers(id) on delete set null,
  qr_link_id uuid references public.partner_qr_links(id) on delete set null,
  source_channel text not null default 'qr_link'
    check (source_channel in ('widget', 'qr_link', 'excel_import', 'api', 'direct_b2c', 'shop', 'integration', 'manual')),
  source_platform text not null default 'teplopys',
  external_order_id text,
  is_sandbox boolean not null default false,
  occasion text,

  -- Рукописна частина (може бути відсутня в замовленнях лише з магазину)
  has_handwritten boolean not null default true,
  media_type_id uuid references public.media_types(id),
  style_id uuid references public.calligraphy_styles(id),
  wax_seal_color text,
  card_text text check (card_text is null or char_length(card_text) <= 2000),
  special_notes text check (special_notes is null or char_length(special_notes) <= 500),
  customer_photo_path text,
  qa_photo_path text,

  -- Дані отримувача (видаляються через 14 днів після доставки)
  recipient_name text,
  recipient_phone text check (recipient_phone is null or recipient_phone ~ '^\+380[0-9]{9}$'),
  delivery_method text not null default 'nova_poshta'
    check (delivery_method in ('nova_poshta', 'local_courier', 'partner_batch', 'florist_handoff')),
  delivery_city_ref text,
  delivery_city_name text,
  delivery_warehouse_ref text,
  delivery_warehouse_name text,

  -- Фінанси (знімок цін на момент замовлення)
  total_minor integer not null check (total_minor >= 0),
  partner_commission_minor integer not null default 0 check (partner_commission_minor >= 0),
  calligrapher_payout_minor integer not null default 0 check (calligrapher_payout_minor >= 0),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'deposit_deducted', 'refunded')),
  status text not null default 'new'
    check (status in ('new', 'awaiting_text', 'paid', 'assigned', 'in_progress', 'qa_review',
                      'photo_ready', 'ready_to_ship', 'shipped', 'delivered', 'cancelled')),
  sla_deadline_at timestamptz not null,
  text_token_hash text,      -- одноразове посилання «текст після покупки»
  status_token_hash text,    -- посилання покупця на статус
  delivered_at timestamptz,
  pii_anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_handwritten_fields check (
    not has_handwritten or (media_type_id is not null and style_id is not null)
  ),
  constraint chk_text_required check (
    not has_handwritten or card_text is not null
    or status in ('new', 'awaiting_text', 'cancelled') or pii_anonymized_at is not null
  ),
  constraint uq_orders_external unique (partner_id, source_platform, external_order_id)
);
create index idx_orders_partner_status on public.orders(partner_id, status);
create index idx_orders_calligrapher_status on public.orders(calligrapher_id, status);
create index idx_orders_customer on public.orders(customer_id);
create index idx_orders_sla on public.orders(sla_deadline_at)
  where status in ('paid', 'assigned', 'in_progress', 'qa_review');
create index idx_orders_pii_cleanup on public.orders(delivered_at)
  where pii_anonymized_at is null and status = 'delivered';

-- 11. Журнал статусів
create table public.order_status_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by_user_id uuid references public.app_users(id) on delete set null,
  comment text,
  created_at timestamptz not null default now()
);
create index idx_status_logs_order on public.order_status_logs(order_id, created_at);

-- 12. Рух бланків у каліграфів
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  calligrapher_id uuid not null references public.calligraphers(id) on delete cascade,
  media_type_id uuid not null references public.media_types(id) on delete restrict,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('supply', 'order_use', 'defect', 'correction', 'return')),
  order_id uuid references public.orders(id) on delete set null,
  created_by_user_id uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_inv_mov_calligrapher on public.inventory_movements(calligrapher_id, created_at);

-- 13. Відправлення
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('mock', 'nova_poshta', 'local_courier')),
  idempotency_key text not null unique,
  ttn_number text,
  label_path text,
  status text not null default 'created'
    check (status in ('requested', 'created', 'in_transit', 'delivered', 'returned', 'failed', 'cancelled')),
  cost_minor integer check (cost_minor is null or cost_minor >= 0),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_shipments_order on public.shipments(order_id);

-- Тригери updated_at
create trigger trg_partners_updated before update on public.partners
  for each row execute function private.set_updated_at();
create trigger trg_app_users_updated before update on public.app_users
  for each row execute function private.set_updated_at();
create trigger trg_calligraphers_updated before update on public.calligraphers
  for each row execute function private.set_updated_at();
create trigger trg_inventory_updated before update on public.calligrapher_inventory
  for each row execute function private.set_updated_at();
create trigger trg_customers_updated before update on public.customers
  for each row execute function private.set_updated_at();
create trigger trg_orders_updated before update on public.orders
  for each row execute function private.set_updated_at();
create trigger trg_shipments_updated before update on public.shipments
  for each row execute function private.set_updated_at();
