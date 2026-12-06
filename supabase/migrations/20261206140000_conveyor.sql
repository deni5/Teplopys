-- Теплопис: конвеєр каліграфа - QR-міст для фото, сховище фото, передача на пошту.

-- ========== Сховище фото листівок (приватне) ==========
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('qa-photos', 'qa-photos', false, 8 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;
-- Політик для storage.objects немає: завантаження - лише через підписані посилання сервера,
-- перегляд - лише через тимчасові підписані посилання.

-- ========== Токени QR-моста (телефон без входу) ==========
create table public.photo_bridge_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  order_id uuid not null references public.orders(id) on delete cascade,
  calligrapher_id uuid not null references public.calligraphers(id) on delete cascade,
  expires_at timestamptz not null,
  uploads integer not null default 0 check (uploads <= 10),
  created_at timestamptz not null default now()
);
create index idx_bridge_order on public.photo_bridge_tokens(order_id);
alter table public.photo_bridge_tokens enable row level security;
-- політик немає: лише service role

-- Дані для сторінки телефона за токеном
create or replace function public.bridge_token_info(p_token_hash text)
returns table (order_id uuid, order_number bigint, status text, media_title text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.order_number, o.status, m.title, t.expires_at
  from public.photo_bridge_tokens t
  join public.orders o on o.id = t.order_id and o.calligrapher_id = t.calligrapher_id
  left join public.media_types m on m.id = o.media_type_id
  where t.token_hash = p_token_hash and t.expires_at > now()
$$;

-- Фото завантажено з телефона: перевірка токена і шляху, далі той самий перехід статусу,
-- що й у calligrapher_submit_photo.
create or replace function public.bridge_submit_photo(p_token_hash text, p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare t record; v_status text; v_qa boolean; v_next text;
begin
  select * into t from public.photo_bridge_tokens
   where token_hash = p_token_hash and expires_at > now() for update;
  if not found then raise exception 'Посилання недійсне або прострочене' using errcode = '22023'; end if;
  if t.uploads >= 10 then raise exception 'Забагато спроб завантаження' using errcode = '22023'; end if;
  if p_path !~ ('^qa/' || t.order_id::text || '/[A-Za-z0-9._-]{1,100}$') then
    raise exception 'Некоректний шлях фото' using errcode = '22023';
  end if;

  select o.status, c.qa_required into v_status, v_qa
    from public.orders o join public.calligraphers c on c.id = o.calligrapher_id
   where o.id = t.order_id and o.calligrapher_id = t.calligrapher_id for update of o;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if v_status not in ('in_progress', 'qa_review', 'photo_ready') then
    raise exception 'Фото можна додати лише до замовлення в роботі' using errcode = '22023';
  end if;

  update public.photo_bridge_tokens set uploads = uploads + 1 where id = t.id;
  v_next := case when v_qa then 'qa_review' else 'photo_ready' end;
  if v_status <> 'in_progress' then
    update public.orders set status = 'in_progress' where id = t.order_id;
  end if;
  update public.orders set qa_photo_path = p_path, status = v_next where id = t.order_id;
  return v_next;
end;
$$;

-- Повторне фото після відхилення на QA (qa_review → in_progress дозволено переходом статусів)
-- уже покрито bridge_submit_photo.

-- ========== Передача на пошту ==========
create or replace function public.calligrapher_mark_shipped(p_order_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_calligrapher_id(); v_status text;
begin
  if v_cid is null then raise exception 'Доступ лише для каліграфа' using errcode = '42501'; end if;
  select status into v_status from public.orders where id = p_order_id and calligrapher_id = v_cid for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if v_status = 'shipped' then return v_status; end if;
  if v_status <> 'ready_to_ship' then
    raise exception 'Спочатку натисніть «Готово до відправки»' using errcode = '22023';
  end if;
  if not exists (select 1 from public.shipments s where s.order_id = p_order_id and s.ttn_number is not null) then
    raise exception 'ТТН ще не створено' using errcode = '22023';
  end if;
  update public.shipments set status = 'in_transit' where order_id = p_order_id and status = 'created';
  update public.orders set status = 'shipped' where id = p_order_id;
  return 'shipped';
end;
$$;

-- ТТН для каліграфа: лише номер і статус, без адреси отримувача
create or replace function public.calligrapher_shipment(p_order_id uuid)
returns table (ttn_number text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.ttn_number, s.status, s.created_at
  from public.shipments s
  join public.orders o on o.id = s.order_id
  where s.order_id = p_order_id and o.calligrapher_id = private.current_calligrapher_id()
  order by s.created_at desc limit 1
$$;

revoke all on function public.bridge_token_info(text) from public, anon, authenticated;
revoke all on function public.bridge_submit_photo(text, text) from public, anon, authenticated;
revoke all on function public.calligrapher_mark_shipped(uuid) from public, anon;
revoke all on function public.calligrapher_shipment(uuid) from public, anon;
grant execute on function public.bridge_token_info(text) to service_role;
grant execute on function public.bridge_submit_photo(text, text) to service_role;
grant execute on function public.calligrapher_mark_shipped(uuid) to authenticated;
grant execute on function public.calligrapher_shipment(uuid) to authenticated;
