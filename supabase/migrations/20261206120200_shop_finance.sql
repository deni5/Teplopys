-- Теплопис: магазин, фінанси, платежі

-- ========== МАГАЗИН ==========
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  title text not null,
  parent_id uuid references public.product_categories(id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.product_categories(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,100}$'),
  title text not null,
  description text,
  occasions text[] not null default '{}',
  handwriting_allowed boolean not null default false, -- можна замовити рукописний текст на товарі
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_products_category on public.products(category_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  title text not null default 'Стандарт',
  price_minor integer not null check (price_minor >= 0),
  compare_at_price_minor integer check (compare_at_price_minor is null or compare_at_price_minor >= 0),
  weight_g integer not null default 50 check (weight_g > 0),
  length_mm integer, width_mm integer, height_mm integer,
  low_stock_threshold integer not null default 5,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_variants_product on public.product_variants(product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt text,
  sort_order integer not null default 0
);

create table public.warehouses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  city_name text,
  np_sender_warehouse_ref text,
  is_active boolean not null default true
);

-- Рух товару: єдине джерело істини для залишків
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  delta integer not null check (delta <> 0),
  kind text not null check (kind in ('receipt', 'reserve', 'sale', 'return', 'writeoff', 'inventory')),
  order_id uuid references public.orders(id) on delete set null,
  cart_id uuid,
  expires_at timestamptz,   -- лише для reserve: резерв діє до цього часу
  released_at timestamptz,  -- лише для reserve: резерв знято (продаж або скасування)
  comment text,
  constraint chk_reserve_fields check (
    (kind = 'reserve' and delta < 0 and expires_at is not null)
    or (kind <> 'reserve' and expires_at is null and released_at is null)
  ),
  created_at timestamptz not null default now()
);
create index idx_stock_mov_variant on public.stock_movements(variant_id, warehouse_id);

-- Залишки: фізичні (без резервів) і доступні (з урахуванням дійсних резервів)
create view public.stock_levels with (security_invoker = true) as
select
  sm.variant_id,
  sm.warehouse_id,
  coalesce(sum(sm.delta) filter (where sm.kind <> 'reserve'), 0)::integer as on_hand,
  coalesce(sum(sm.delta) filter (
    where sm.kind <> 'reserve'
       or (sm.released_at is null and sm.expires_at > now())), 0)::integer as available
from public.stock_movements sm
group by sm.variant_id, sm.warehouse_id;

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  anonymous_id text not null,
  customer_id uuid references public.customers(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'checked_out', 'abandoned')),
  promo_code_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_carts_anon on public.carts(anonymous_id) where status = 'open';

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 100),
  handwriting jsonb,  -- {style_id, wax_seal_color, card_text} для товарів з handwriting_allowed
  created_at timestamptz not null default now()
);

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{3,32}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value > 0),
  valid_from timestamptz,
  valid_to timestamptz,
  max_uses integer,
  used_count integer not null default 0,
  is_active boolean not null default true
);
alter table public.carts
  add constraint fk_carts_promo foreign key (promo_code_id) references public.promo_codes(id) on delete set null;

-- Позиції замовлення (товари магазину)
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  title_snapshot text not null,
  sku_snapshot text not null,
  quantity integer not null check (quantity between 1 and 100),
  unit_price_minor integer not null check (unit_price_minor >= 0),
  created_at timestamptz not null default now()
);
create index idx_order_items_order on public.order_items(order_id);

-- ========== ФІНАНСИ ==========
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null check (provider in ('mock', 'monobank_test', 'monobank', 'wayforpay', 'deposit')),
  provider_ref text not null,
  amount_minor integer not null check (amount_minor > 0),
  currency text not null default 'UAH' check (currency = 'UAH'),
  status text not null default 'created'
    check (status in ('created', 'processing', 'success', 'failure', 'expired', 'reversed')),
  is_test boolean not null,
  page_url text,
  failure_reason text,
  raw_last_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_payments_provider_ref unique (provider, provider_ref)
);
create index idx_payments_order on public.payments(order_id);

-- Фінансовий журнал: баланси рахуються лише з нього
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  account_type text not null check (account_type in ('platform', 'partner', 'calligrapher', 'customer')),
  partner_id uuid references public.partners(id) on delete restrict,
  calligrapher_id uuid references public.calligraphers(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete restrict,
  entry_type text not null check (entry_type in (
    'payment_received', 'deposit_topup', 'order_charge', 'partner_commission_accrual',
    'partner_payout', 'calligrapher_fee_accrual', 'calligrapher_payout', 'refund', 'adjustment')),
  amount_minor bigint not null check (amount_minor <> 0),  -- + надходження на рахунок, − списання
  is_test boolean not null default false,
  comment text,
  created_at timestamptz not null default now(),
  constraint chk_ledger_account check (
    (account_type = 'partner' and partner_id is not null)
    or (account_type = 'calligrapher' and calligrapher_id is not null)
    or account_type in ('platform', 'customer')
  )
);
-- Одне нарахування кожного типу на замовлення й рахунок (захист від повторних вебхуків)
create unique index uq_ledger_accrual on public.ledger_entries
  (account_type, partner_id, calligrapher_id, order_id, entry_type) nulls not distinct
  where entry_type in ('payment_received', 'partner_commission_accrual', 'calligrapher_fee_accrual');
create index idx_ledger_partner on public.ledger_entries(partner_id) where partner_id is not null;
create index idx_ledger_calligrapher on public.ledger_entries(calligrapher_id) where calligrapher_id is not null;

create view public.account_balances with (security_invoker = true) as
select account_type, partner_id, calligrapher_id, is_test, sum(amount_minor)::bigint as balance_minor
from public.ledger_entries
group by account_type, partner_id, calligrapher_id, is_test;

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  recipient_type text not null check (recipient_type in ('partner', 'calligrapher')),
  partner_id uuid references public.partners(id) on delete restrict,
  calligrapher_id uuid references public.calligraphers(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  status text not null default 'planned' check (status in ('planned', 'sent', 'confirmed', 'cancelled')),
  period_from date, period_to date,
  reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.fiscal_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  provider text not null check (provider in ('mock', 'checkbox')),
  receipt_type text not null check (receipt_type in ('sale', 'return')),
  fiscal_code text,
  receipt_url text,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  created_at timestamptz not null default now(),
  unique (payment_id, receipt_type)
);

create trigger trg_products_updated before update on public.products
  for each row execute function private.set_updated_at();
create trigger trg_variants_updated before update on public.product_variants
  for each row execute function private.set_updated_at();
create trigger trg_carts_updated before update on public.carts
  for each row execute function private.set_updated_at();
create trigger trg_payments_updated before update on public.payments
  for each row execute function private.set_updated_at();
create trigger trg_payouts_updated before update on public.payouts
  for each row execute function private.set_updated_at();
