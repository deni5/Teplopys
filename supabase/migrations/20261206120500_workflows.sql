-- Теплопис: життєвий цикл замовлення, конвеєр каліграфа, платежі, очищення ПД

-- ========== Переходи статусів + журнал ==========
create or replace function private.order_status_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  allowed text[];
begin
  if new.status = old.status then
    return new;
  end if;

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

create trigger trg_orders_status_guard
  before update of status on public.orders
  for each row execute function private.order_status_guard();

create or replace function private.order_initial_log()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.order_status_logs (order_id, old_status, new_status, changed_by_user_id)
  values (new.id, null, new.status, private.current_app_user_id());
  return new;
end;
$$;

create trigger trg_orders_initial_log
  after insert on public.orders
  for each row execute function private.order_initial_log();

-- ========== Конвеєр каліграфа ==========
-- Черга: лише свої замовлення і лише дозволені поля (без телефону та адреси отримувача)
create or replace function public.calligrapher_queue()
returns table (
  id uuid, order_number bigint, status text, sla_deadline_at timestamptz, occasion text,
  media_code text, media_title text, style_code text, style_title text, tool_name text,
  wax_seal_color text, card_text text, special_notes text, recipient_name text,
  delivery_method text, delivery_city_name text, qa_photo_path text, is_sandbox boolean
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.order_number, o.status, o.sla_deadline_at, o.occasion,
         m.code, m.title, s.code, s.title, s.tool_name,
         o.wax_seal_color, o.card_text, o.special_notes, o.recipient_name,
         o.delivery_method, o.delivery_city_name, o.qa_photo_path, o.is_sandbox
  from public.orders o
  left join public.media_types m on m.id = o.media_type_id
  left join public.calligraphy_styles s on s.id = o.style_id
  where o.calligrapher_id = private.current_calligrapher_id()
    and private.current_calligrapher_id() is not null
    and o.status in ('assigned', 'in_progress', 'qa_review', 'photo_ready', 'ready_to_ship')
  order by o.sla_deadline_at
$$;

create or replace function public.calligrapher_start_order(p_order_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_calligrapher_id(); v_status text;
begin
  if v_cid is null then raise exception 'Доступ лише для каліграфа' using errcode = '42501'; end if;
  select status into v_status from public.orders
    where id = p_order_id and calligrapher_id = v_cid for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if v_status = 'in_progress' then return v_status; end if;
  update public.orders set status = 'in_progress' where id = p_order_id;
  return 'in_progress';
end;
$$;

-- Фото завантажено через QR-міст: шлях має належати цьому замовленню
create or replace function public.calligrapher_submit_photo(p_order_id uuid, p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_calligrapher_id(); v_status text; v_qa boolean; v_next text;
begin
  if v_cid is null then raise exception 'Доступ лише для каліграфа' using errcode = '42501'; end if;
  if p_path !~ ('^qa/' || p_order_id::text || '/[A-Za-z0-9._-]{1,100}$') then
    raise exception 'Некоректний шлях фото' using errcode = '22023';
  end if;
  select o.status, c.qa_required into v_status, v_qa
    from public.orders o join public.calligraphers c on c.id = o.calligrapher_id
    where o.id = p_order_id and o.calligrapher_id = v_cid for update of o;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if v_status not in ('in_progress', 'photo_ready') then
    raise exception 'Фото можна додати лише до замовлення в роботі (зараз: %)', v_status using errcode = '22023';
  end if;
  v_next := case when v_qa then 'qa_review' else 'photo_ready' end;
  if v_status = 'photo_ready' then
    -- повторне фото повертає на перевірку
    update public.orders set status = 'in_progress' where id = p_order_id;
  end if;
  update public.orders set qa_photo_path = p_path, status = v_next where id = p_order_id;
  return v_next;
end;
$$;

-- «Готово до відправки»: атомарно списує бланк, нараховує гонорар, змінює статус.
-- Створення ТТН робить сервер після цього виклику (з ключем ідемпотентності).
create or replace function public.calligrapher_mark_ready(p_order_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_cid uuid := private.current_calligrapher_id();
  o record;
  v_left integer;
begin
  if v_cid is null then raise exception 'Доступ лише для каліграфа' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id and calligrapher_id = v_cid for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if o.status = 'ready_to_ship' then return o.status; end if;   -- повторний виклик безпечний
  if o.status <> 'photo_ready' then
    raise exception 'Спочатку потрібне фото листівки (зараз: %)', o.status using errcode = '22023';
  end if;

  update public.calligrapher_inventory
     set quantity_available = quantity_available - 1
   where calligrapher_id = v_cid and media_type_id = o.media_type_id and quantity_available > 0
   returning quantity_available into v_left;
  if not found then
    raise exception 'Немає бланків цього типу на залишку' using errcode = '22023';
  end if;

  insert into public.inventory_movements (calligrapher_id, media_type_id, delta, reason, order_id, created_by_user_id)
  values (v_cid, o.media_type_id, -1, 'order_use', o.id, private.current_app_user_id());

  if o.calligrapher_payout_minor > 0 then
    insert into public.ledger_entries (account_type, calligrapher_id, order_id, entry_type, amount_minor, is_test)
    values ('calligrapher', v_cid, o.id, 'calligrapher_fee_accrual', o.calligrapher_payout_minor, o.is_sandbox)
    on conflict do nothing;
  end if;

  update public.orders set status = 'ready_to_ship' where id = o.id;
  return 'ready_to_ship';
end;
$$;

-- ========== Адміністратор ==========
create or replace function public.admin_assign_order(p_order_id uuid, p_calligrapher_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;
  if o.is_sandbox then raise exception 'Тестові (sandbox) замовлення не розподіляються каліграфам' using errcode = '22023'; end if;
  if o.status not in ('paid', 'assigned') then
    raise exception 'Розподіляти можна лише оплачені замовлення (зараз: %)', o.status using errcode = '22023';
  end if;
  if not exists (select 1 from public.calligraphers c where c.id = p_calligrapher_id and c.is_available) then
    raise exception 'Каліграф недоступний' using errcode = '22023';
  end if;
  if not exists (select 1 from public.calligrapher_styles cs
                 where cs.calligrapher_id = p_calligrapher_id and cs.style_id = o.style_id) then
    raise exception 'Каліграф не пише цим стилем' using errcode = '22023';
  end if;
  update public.orders set calligrapher_id = p_calligrapher_id,
         status = case when status = 'paid' then 'assigned' else status end
   where id = p_order_id;
  return 'assigned';
end;
$$;

create or replace function public.admin_qa_decision(p_order_id uuid, p_approve boolean, p_comment text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  select status into v_status from public.orders where id = p_order_id for update;
  if v_status is distinct from 'qa_review' then
    raise exception 'Замовлення не на перевірці' using errcode = '22023';
  end if;
  perform set_config('app.status_comment', coalesce(p_comment, ''), true);
  update public.orders set status = case when p_approve then 'photo_ready' else 'in_progress' end
   where id = p_order_id;
  return case when p_approve then 'photo_ready' else 'in_progress' end;
end;
$$;

-- ========== Платежі (лише service role) ==========
-- Ідемпотентна обробка успішної оплати: повторний вебхук нічого не змінює.
create or replace function public.record_payment_success(p_provider text, p_provider_ref text, p_payload jsonb default null)
returns text language plpgsql security definer set search_path = '' as $$
declare p record; o record;
begin
  select * into p from public.payments
   where provider = p_provider and provider_ref = p_provider_ref for update;
  if not found then raise exception 'Платіж не знайдено' using errcode = 'P0002'; end if;
  if p.status = 'success' then return 'already_processed'; end if;
  if p.status not in ('created', 'processing') then
    raise exception 'Платіж у кінцевому статусі %', p.status using errcode = '22023';
  end if;

  update public.payments set status = 'success', raw_last_payload = p_payload where id = p.id;

  select * into o from public.orders where id = p.order_id for update;
  update public.orders
     set payment_status = 'paid',
         status = case
           when status = 'new' and has_handwritten and card_text is null then 'awaiting_text'
           when status in ('new', 'awaiting_text') and (not has_handwritten or card_text is not null) then 'paid'
           else status end
   where id = o.id;

  insert into public.ledger_entries (account_type, order_id, payment_id, entry_type, amount_minor, is_test)
  values ('platform', o.id, p.id, 'payment_received', p.amount_minor, p.is_test)
  on conflict do nothing;

  if o.partner_id is not null and o.partner_commission_minor > 0 then
    insert into public.ledger_entries (account_type, partner_id, order_id, payment_id, entry_type, amount_minor, is_test)
    values ('partner', o.partner_id, o.id, p.id, 'partner_commission_accrual', o.partner_commission_minor, p.is_test)
    on conflict do nothing;
  end if;

  if o.customer_id is not null then
    update public.customers
       set orders_count = orders_count + 1,
           total_spent_minor = total_spent_minor + p.amount_minor,
           first_order_at = coalesce(first_order_at, now()),
           last_order_at = now()
     where id = o.customer_id;
  end if;
  return 'processed';
end;
$$;

create or replace function public.record_payment_failure(p_provider text, p_provider_ref text, p_status text, p_reason text, p_payload jsonb default null)
returns text language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  if p_status not in ('failure', 'expired') then raise exception 'Некоректний статус' using errcode = '22023'; end if;
  select * into p from public.payments where provider = p_provider and provider_ref = p_provider_ref for update;
  if not found then raise exception 'Платіж не знайдено' using errcode = 'P0002'; end if;
  if p.status in ('success', 'reversed', 'failure', 'expired') then return 'ignored'; end if;
  update public.payments set status = p_status, failure_reason = p_reason, raw_last_payload = p_payload where id = p.id;
  return 'processed';
end;
$$;

-- ========== Очищення персональних даних отримувачів (лише service role) ==========
-- Повертає шляхи файлів, які сервер має видалити зі Storage.
create or replace function public.cleanup_recipient_pii(p_days integer default 14)
returns table (order_id uuid, file_path text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
  with targets as (
    select o.id, o.qa_photo_path, o.customer_photo_path
    from public.orders o
    where o.status = 'delivered' and o.pii_anonymized_at is null
      and o.delivered_at < now() - make_interval(days => p_days)
    for update
  ), upd as (
    update public.orders o set
      recipient_name = null, recipient_phone = null,
      delivery_warehouse_ref = null, delivery_warehouse_name = null, delivery_city_ref = null,
      card_text = null, special_notes = null,
      qa_photo_path = null, customer_photo_path = null,
      text_token_hash = null, status_token_hash = null,
      pii_anonymized_at = now()
    from targets t where o.id = t.id
    returning o.id
  ), logs as (
    update public.order_status_logs l set comment = null
    from targets t where l.order_id = t.id and l.comment is not null
    returning l.id
  )
  select t.id, f.path
  from targets t
  cross join lateral (values (t.qa_photo_path), (t.customer_photo_path)) as f(path)
  where f.path is not null;
end;
$$;

-- ========== Права на виклик функцій ==========
revoke all on function public.calligrapher_queue() from public, anon;
revoke all on function public.calligrapher_start_order(uuid) from public, anon;
revoke all on function public.calligrapher_submit_photo(uuid, text) from public, anon;
revoke all on function public.calligrapher_mark_ready(uuid) from public, anon;
revoke all on function public.admin_assign_order(uuid, uuid) from public, anon;
revoke all on function public.admin_qa_decision(uuid, boolean, text) from public, anon;
grant execute on function public.calligrapher_queue() to authenticated;
grant execute on function public.calligrapher_start_order(uuid) to authenticated;
grant execute on function public.calligrapher_submit_photo(uuid, text) to authenticated;
grant execute on function public.calligrapher_mark_ready(uuid) to authenticated;
grant execute on function public.admin_assign_order(uuid, uuid) to authenticated;
grant execute on function public.admin_qa_decision(uuid, boolean, text) to authenticated;

revoke all on function public.record_payment_success(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.record_payment_failure(text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.cleanup_recipient_pii(integer) from public, anon, authenticated;
grant execute on function public.record_payment_success(text, text, jsonb) to service_role;
grant execute on function public.record_payment_failure(text, text, text, text, jsonb) to service_role;
grant execute on function public.cleanup_recipient_pii(integer) to service_role;

revoke all on function private.order_status_guard() from public, anon, authenticated;
revoke all on function private.order_initial_log() from public, anon, authenticated;
revoke all on function private.set_updated_at() from public, anon, authenticated;
