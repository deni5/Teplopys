-- Сповіщення про замовлення в Telegram: хто підписаний і одноразові коди підключення.
create table public.telegram_subscribers (
  chat_id bigint primary key,
  display_name text,
  linked_by uuid references public.app_users(id) on delete set null,
  is_active boolean not null default true,
  linked_at timestamptz not null default now()
);
alter table public.telegram_subscribers enable row level security;
create policy tg_subscribers_admin_read on public.telegram_subscribers for select to authenticated
  using ((select private.is_admin()));
grant select on public.telegram_subscribers to authenticated;

create table public.telegram_link_codes (
  code_hash text primary key,
  created_by uuid references public.app_users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
alter table public.telegram_link_codes enable row level security;
-- Без політик: доступ лише через service role.
