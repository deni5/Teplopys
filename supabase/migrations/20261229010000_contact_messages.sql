-- Повідомлення зі сторінки «Контакти».
-- Запис - лише сервером (service_role) після перевірки та ліміту запитів; читання і зміна статусу - адміністратор.

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  contact text not null check (char_length(contact) between 3 and 200),
  message text not null check (char_length(message) between 2 and 3000),
  locale text not null default 'uk' check (locale in ('uk', 'ru', 'he', 'de', 'en', 'fr')),
  status text not null default 'new' check (status in ('new', 'done')),
  ip_hash text,
  created_at timestamptz not null default now()
);

create index contact_messages_created_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

create policy contact_messages_admin_read on public.contact_messages for select to authenticated
  using ((select private.is_admin()));

create policy contact_messages_admin_update on public.contact_messages for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

revoke all on public.contact_messages from anon, authenticated;
grant select, update (status) on public.contact_messages to authenticated;
