-- Повторне повернення відправленого замовлення нічого не робить і повідомляє про це.
create or replace function public.admin_cancel_order(p_order_id uuid, p_reason text, p_refund boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o record;
  v_result text;
begin
  if not private.is_admin() then raise exception 'Доступ лише для адміністратора' using errcode = '42501'; end if;
  if nullif(btrim(p_reason), '') is null or char_length(p_reason) > 300 then
    raise exception 'Вкажіть причину (до 300 символів)' using errcode = '22023';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Замовлення не знайдено' using errcode = 'P0002'; end if;

  if o.status in ('shipped', 'delivered') then
    -- відправлене не скасовується; можливе лише повернення коштів (рекламація)
    if o.payment_status = 'refunded' then return 'already_refunded'; end if;
    if not p_refund then
      raise exception 'Відправлене замовлення можна лише повернути з відшкодуванням' using errcode = '22023';
    end if;
    v_result := 'refunded';
  elsif o.status = 'cancelled' then
    if not p_refund or o.payment_status <> 'paid' then return 'already_cancelled'; end if;
    v_result := 'refunded';
  else
    perform set_config('app.status_comment', 'Скасовано: ' || btrim(p_reason), true);
    update public.orders set status = 'cancelled' where id = o.id;
    v_result := 'cancelled';
  end if;

  if p_refund and o.payment_status = 'paid' then
    update public.orders set payment_status = 'refunded' where id = o.id;
    update public.payments set status = 'reversed' where order_id = o.id and status = 'success';
    insert into public.ledger_entries (account_type, order_id, entry_type, amount_minor, is_test, comment)
    values ('platform', o.id, 'refund', -o.total_minor, o.is_sandbox, left('Повернення: ' || btrim(p_reason), 300));
  end if;

  -- комісія партнера: до виплати сторнується, після виплати утримується з наступної виплати
  if o.partner_id is not null and o.partner_commission_minor > 0 then
    if o.commission_status = 'held' then
      insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
      values ('partner', o.partner_id, o.id, 'partner_commission_reversal', -o.partner_commission_minor, o.is_sandbox,
              left('Сторнування: ' || btrim(p_reason), 300))
      on conflict do nothing;
    elsif o.commission_status = 'paid_out' then
      insert into public.ledger_entries (account_type, partner_id, order_id, entry_type, amount_minor, is_test, comment)
      values ('partner', o.partner_id, o.id, 'adjustment', -o.partner_commission_minor, o.is_sandbox,
              left('Коригування після виплати: ' || btrim(p_reason), 300));
      update public.orders set commission_status = 'reversed' where id = o.id;
    elsif o.commission_status = 'awaiting_payment' then
      update public.orders set commission_status = 'none' where id = o.id;
    end if;
  end if;

  return v_result;
end;
$$;
