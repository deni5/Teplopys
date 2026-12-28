-- Каліграф бачить, листівку якого дизайну взяти.
drop function public.calligrapher_queue();
create function public.calligrapher_queue()
returns table (
  id uuid, order_number bigint, status text, sla_deadline_at timestamptz, occasion text,
  media_code text, media_title text, style_code text, style_title text, tool_name text,
  wax_seal_color text, card_text text, special_notes text, recipient_name text,
  delivery_method text, delivery_city_name text, qa_photo_path text, is_sandbox boolean,
  design_code text, design_title text
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.order_number, o.status, o.sla_deadline_at, o.occasion,
         m.code, m.title, s.code, s.title, s.tool_name,
         o.wax_seal_color, o.card_text, o.special_notes, o.recipient_name,
         o.delivery_method, o.delivery_city_name, o.qa_photo_path, o.is_sandbox,
         d.code, d.title
  from public.orders o
  left join public.media_types m on m.id = o.media_type_id
  left join public.calligraphy_styles s on s.id = o.style_id
  left join public.card_designs d on d.code = o.design_code
  where o.calligrapher_id = private.current_calligrapher_id()
    and private.current_calligrapher_id() is not null
    and o.status in ('assigned', 'in_progress', 'qa_review', 'photo_ready', 'ready_to_ship')
  order by o.sla_deadline_at
$$;
revoke all on function public.calligrapher_queue() from public, anon;
grant execute on function public.calligrapher_queue() to authenticated;
