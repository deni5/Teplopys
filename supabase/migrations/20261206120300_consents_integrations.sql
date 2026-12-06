-- Теплопис: згоди, аналітика, інтеграції, службові таблиці

-- ========== ЗГОДИ ТА АНАЛІТИКА ==========
create table public.consent_texts (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('privacy_notice', 'marketing', 'date_reminders', 'analytics_cookies', 'offer')),
  version text not null,
  body text not null,
  is_draft boolean not null default true,   -- true = чернетка, потребує перевірки юристом
  published_at timestamptz,
  unique (purpose, version)
);

-- Журнал згод: лише додавання; поточний стан = останній запис за метою
create table public.customer_consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  purpose text not null check (purpose in ('marketing', 'date_reminders', 'analytics_cookies')),
  consent_text_id uuid not null references public.consent_texts(id) on delete restrict,
  granted boolean not null,
  channel text not null check (channel in ('checkout', 'qr', 'email_link', 'cookie_banner', 'account', 'unsubscribe_link')),
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index idx_consents_customer on public.customer_consents(customer_id, purpose, created_at desc);

create view public.customer_consent_state with (security_invoker = true) as
select distinct on (customer_id, purpose)
  customer_id, purpose, granted, created_at as decided_at
from public.customer_consents
order by customer_id, purpose, created_at desc;

create table public.important_dates (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  occasion_type text not null check (occasion_type in ('birthday', 'anniversary', 'name_day', 'holiday', 'other')),
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  relation_label text check (relation_label is null or char_length(relation_label) <= 50),
  remind_days_before smallint not null default 7 check (remind_days_before between 1 and 60),
  is_active boolean not null default true,
  last_reminded_year smallint,
  created_at timestamptz not null default now()
);
create index idx_important_dates_md on public.important_dates(month, day) where is_active;

create table public.marketing_suppression (
  id uuid primary key default gen_random_uuid(),
  contact_hash text not null unique,   -- sha256(pepper || lower(email) | phone)
  reason text not null check (reason in ('unsubscribe', 'complaint', 'erasure_request', 'bounce')),
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  anonymous_id text,
  customer_id uuid references public.customers(id) on delete set null, -- лише за наявності згоди
  partner_id uuid references public.partners(id) on delete set null,
  event_name text not null check (event_name ~ '^[a-z][a-z0-9_.]{2,63}$'),
  properties jsonb not null default '{}'::jsonb,  -- без персональних даних
  source_channel text,
  qr_link_id uuid references public.partner_qr_links(id) on delete set null,
  utm jsonb,
  created_at timestamptz not null default now()
);
create index idx_events_name_time on public.analytics_events(event_name, created_at);
create index idx_events_partner_time on public.analytics_events(partner_id, created_at);

-- ========== ІНТЕГРАЦІЇ ==========
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  platform text not null check (platform in (
    'api', 'widget', 'sku_webhook', 'keycrm', 'salesdrive', 'bitrix24', 'horoshop',
    'woocommerce', 'shopify', 'peopleforce', 'google_sheets', 'rozetka_seller')),
  title text not null,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'error')),
  last_sync_at timestamptz,
  error_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_integrations_partner on public.integrations(partner_id);

-- Облікові дані інтеграцій - лише в приватній схемі (паролі від кабінетів не зберігаються)
create table private.integration_credentials (
  integration_id uuid primary key references public.integrations(id) on delete cascade,
  credentials jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.integration_product_mappings (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations(id) on delete cascade,
  external_sku text not null,
  media_type_id uuid references public.media_types(id),
  style_id uuid references public.calligraphy_styles(id),
  default_wax_seal_color text,
  price_override_minor integer check (price_override_minor is null or price_override_minor >= 0),
  unique (integration_id, external_sku)
);

create table public.integration_events (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations(id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  external_id text,
  event_type text not null,
  payload jsonb,                    -- без тексту листівки та персональних даних отримувача
  status text not null default 'ok' check (status in ('ok', 'retry', 'failed', 'dead')),
  attempts integer not null default 0,
  next_retry_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create index idx_int_events_integration on public.integration_events(integration_id, created_at desc);
create index idx_int_events_retry on public.integration_events(next_retry_at) where status = 'retry';

-- Вихідні вебхуки до мерчантів (черга з повторами)
create table public.outbound_webhooks (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  event_type text not null check (event_type in (
    'order.created', 'order.awaiting_text', 'order.text_missing', 'order.assigned', 'order.photo_ready',
    'order.shipped', 'order.delivered', 'order.cancelled')),
  idempotency_key text not null unique,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'retry', 'dead')),
  attempts integer not null default 0 check (attempts <= 12),
  next_attempt_at timestamptz not null default now(),
  last_http_status integer,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index idx_outbound_due on public.outbound_webhooks(next_attempt_at) where status in ('pending', 'retry');

-- ========== СЛУЖБОВІ (лише service role) ==========
create table public.otp_sessions (
  id uuid primary key default gen_random_uuid(),
  phone text not null check (phone ~ '^\+380[0-9]{9}$'),
  code_hash text not null,
  channel text not null check (channel in ('telegram_bot', 'telegram_gateway', 'sms', 'log')),
  attempts integer not null default 0 check (attempts <= 5),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_otp_phone on public.otp_sessions(phone, created_at desc);

create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

create table public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('telegram', 'sms', 'viber', 'email', 'log')),
  recipient_ref text not null,   -- chat_id / телефон / email
  template text not null,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null unique,
  status text not null default 'pending' check (status in ('pending', 'sent', 'retry', 'failed', 'cancelled')),
  attempts integer not null default 0 check (attempts <= 3),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index idx_notif_due on public.notification_jobs(next_attempt_at) where status in ('pending', 'retry');

create trigger trg_integrations_updated before update on public.integrations
  for each row execute function private.set_updated_at();
