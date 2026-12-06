-- Посилання на неоплачений рахунок для сторінки статусу (покупець може повторити оплату).
create or replace function public.order_pending_pay_url(p_token_hash text)
returns text
language sql stable security definer set search_path = '' as $$
  select pm.page_url
  from public.orders o
  join public.payments pm on pm.order_id = o.id
  where o.status_token_hash = p_token_hash and p_token_hash is not null and length(p_token_hash) >= 32
    and o.payment_status = 'pending' and o.status in ('new', 'awaiting_text')
    and pm.status in ('created', 'processing')
  order by pm.created_at desc
  limit 1
$$;
revoke all on function public.order_pending_pay_url(text) from public, anon, authenticated;
grant execute on function public.order_pending_pay_url(text) to service_role;
