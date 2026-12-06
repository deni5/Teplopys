-- ОЧІКУЄ ЗАСТОСУВАННЯ (потрібне підтвердження в Supabase: видаляє і перестворює функцію).
-- Додає до статусу замовлення посилання на неоплачений рахунок, щоб покупець міг повторити оплату.
drop function if exists public.order_status_by_token(text);
create function public.order_status_by_token(p_token_hash text)
returns table (
  order_number bigint, status text, payment_status text, created_at timestamptz, sla_deadline_at timestamptz,
  media_title text, style_title text, recipient_first_name text, city_name text, total_minor integer,
  ttn_number text, has_photo boolean, partner_name text, history jsonb, pending_pay_url text
)
language sql stable security definer set search_path = '' as $$
  select o.order_number, o.status, o.payment_status, o.created_at, o.sla_deadline_at,
         m.title, s.title, split_part(o.recipient_name, ' ', 1), o.delivery_city_name, o.total_minor,
         (select sh.ttn_number from public.shipments sh where sh.order_id = o.id order by sh.created_at desc limit 1),
         o.qa_photo_path is not null and o.status in ('photo_ready', 'ready_to_ship', 'shipped', 'delivered'),
         pt.company_name,
         coalesce((select jsonb_agg(jsonb_build_object('status', l.new_status, 'at', l.created_at) order by l.created_at)
                   from public.order_status_logs l where l.order_id = o.id), '[]'::jsonb),
         (select pm.page_url from public.payments pm
           where pm.order_id = o.id and pm.status in ('created', 'processing') and o.payment_status = 'pending'
           order by pm.created_at desc limit 1)
  from public.orders o
  left join public.media_types m on m.id = o.media_type_id
  left join public.calligraphy_styles s on s.id = o.style_id
  left join public.partners pt on pt.id = o.partner_id
  where o.status_token_hash = p_token_hash and p_token_hash is not null and length(p_token_hash) >= 32
$$;
revoke all on function public.order_status_by_token(text) from public, anon, authenticated;
grant execute on function public.order_status_by_token(text) to service_role;
