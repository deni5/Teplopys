-- Теплопис: тестові дані (лише вигадані імена, телефони й адреси)
-- Застосовувати тільки до тестового проєкту.

-- Облікові записи Supabase Auth (без паролів: вхід для них налаштовується окремо)
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin@test.teplopys.local', '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'owner.a@test.teplopys.local', '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'manager.a@test.teplopys.local', '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'owner.b@test.teplopys.local', '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'master1@test.teplopys.local', '{"provider":"phone","providers":["phone"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'master2@test.teplopys.local', '{"provider":"phone","providers":["phone"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'master3@test.teplopys.local', '{"provider":"phone","providers":["phone"]}', '{}', now(), now())
on conflict (id) do nothing;

-- Партнери
insert into public.partners (id, company_name, slug, contact_email, contact_phone, revenue_share_bp, verification_status, terms_accepted_at, terms_accepted_ip)
values
  ('11111111-1111-4111-8111-111111111111', 'Тестова квіткова студія «Півонія»', 'pivonia-test', 'owner.a@test.teplopys.local', '+380000000101', 2000, 'verified', now(), '127.0.0.1'),
  ('22222222-2222-4222-8222-222222222222', 'Тестовий подарунковий магазин «Скринька»', 'skrynka-test', 'owner.b@test.teplopys.local', '+380000000102', 1500, 'sandbox_only', now(), '127.0.0.1')
on conflict (id) do nothing;

insert into private.partner_secrets (partner_id, webhook_secret) values
  ('11111111-1111-4111-8111-111111111111', encode(extensions.gen_random_bytes(32), 'hex')),
  ('22222222-2222-4222-8222-222222222222', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (partner_id) do nothing;

-- Користувачі
insert into public.app_users (id, auth_uid, role, partner_id, merchant_subrole, full_name, email, phone)
values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'admin', null, null, 'Тестовий Адміністратор', 'admin@test.teplopys.local', null),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'merchant', '11111111-1111-4111-8111-111111111111', 'owner', 'Власник Студії', 'owner.a@test.teplopys.local', null),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 'merchant', '11111111-1111-4111-8111-111111111111', 'manager', 'Менеджер Студії', 'manager.a@test.teplopys.local', null),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', 'merchant', '22222222-2222-4222-8222-222222222222', 'owner', 'Власник Скриньки', 'owner.b@test.teplopys.local', null),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', 'calligrapher', null, null, 'Каліграф Перший', null, '+380000000201'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000006', 'calligrapher', null, null, 'Каліграф Другий', null, '+380000000202'),
  ('b0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000007', 'calligrapher', null, null, 'Каліграф Третій', null, '+380000000203')
on conflict (id) do nothing;

-- Довідники
insert into public.media_types (id, code, title, description, max_chars, price_minor, calligrapher_fee_minor, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'cotton_a6', 'Бавовняний картон А6', 'Щільний бавовняний картон 600 г/м²', 220, 35000, 12000, 1),
  ('c0000000-0000-4000-8000-000000000002', 'cotton_a5', 'Бавовняний картон А5', 'Формат для довгих привітань', 450, 52000, 18000, 2),
  ('c0000000-0000-4000-8000-000000000003', 'kraft_a6', 'Крафт А6', 'Еко-крафт 350 г/м²', 220, 25000, 9000, 3),
  ('c0000000-0000-4000-8000-000000000004', 'place_card', 'Розсадкова картка', 'Для подій і весіль', 40, 9000, 3500, 4)
on conflict (id) do nothing;

insert into public.calligraphy_styles (id, code, title, tool_name, extra_price_minor) values
  ('d0000000-0000-4000-8000-000000000001', 'pointed_pen_classic', 'Класичне гостре перо', 'Гостре перо та туш', 0),
  ('d0000000-0000-4000-8000-000000000002', 'brush_modern', 'Сучасний брашпен', 'Брашпен', 0),
  ('d0000000-0000-4000-8000-000000000003', 'italic', 'Італійський курсив', 'Широке перо', 5000),
  ('d0000000-0000-4000-8000-000000000004', 'minimal_sans', 'Мінімалістичний гротеск', 'Капілярна ручка', 0)
on conflict (id) do nothing;

insert into public.text_templates (occasion, title, body, sort_order) values
  ('birthday', 'Тепле привітання', 'З днем народження! Нехай цей рік буде світлим і щедрим на радість.', 1),
  ('anniversary', 'Річниця', 'Дякую за кожен спільний день. З нашою річницею!', 2),
  ('thanks', 'Подяка клієнту', 'Дякуємо, що обрали нас. Раді бути поруч у важливі моменти.', 3);

-- Каліграфи
insert into public.calligraphers (id, user_id, city_name, daily_capacity, qa_required) values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000005', 'Київ', 15, false),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000006', 'Львів', 10, true),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000007', 'Одеса', 12, true)
on conflict (id) do nothing;

insert into public.calligrapher_styles (calligrapher_id, style_id) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002'),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003'),
  ('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000004')
on conflict do nothing;

insert into public.calligrapher_inventory (calligrapher_id, media_type_id, quantity_available) values
  ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 40),
  ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 12),
  ('e0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 25),
  ('e0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 20),
  ('e0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000004', 200)
on conflict do nothing;

-- QR-посилання
insert into public.partner_qr_links (id, partner_id, short_code, label) values
  ('f0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'PIVKASA1', 'Каса студії'),
  ('f0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'PIVBOX01', 'Вкладення в коробку'),
  ('f0000000-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'SKRYN001', 'Пакування посилок')
on conflict (id) do nothing;

-- Тестові клієнти
insert into public.customers (id, email, city_name, source_first) values
  ('90000000-0000-4000-8000-000000000001', 'buyer1@test.teplopys.local', 'Київ', 'qr_link'),
  ('90000000-0000-4000-8000-000000000002', 'buyer2@test.teplopys.local', 'Львів', 'qr_link')
on conflict (id) do nothing;

-- 10 замовлень у різних статусах (статуси вставляються напряму лише в seed)
insert into public.orders (id, partner_id, customer_id, calligrapher_id, qr_link_id, source_channel, occasion,
  media_type_id, style_id, wax_seal_color, card_text, recipient_name, recipient_phone,
  delivery_city_name, delivery_warehouse_name, total_minor, partner_commission_minor, calligrapher_payout_minor,
  payment_status, status, sla_deadline_at, is_sandbox)
values
  ('00000000-0000-4000-9000-000000000001', '11111111-1111-4111-8111-111111111111', '90000000-0000-4000-8000-000000000001', null, 'f0000000-0000-4000-8000-000000000001', 'qr_link', 'birthday',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'gold', null, 'Отримувач Тестовий', '+380000000301',
   'Київ', 'Відділення №1 (тест)', 35000, 7000, 12000, 'pending', 'new', now() + interval '48 hours', false),
  ('00000000-0000-4000-9000-000000000002', '11111111-1111-4111-8111-111111111111', '90000000-0000-4000-8000-000000000001', null, 'f0000000-0000-4000-8000-000000000001', 'qr_link', 'birthday',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'gold', 'З днем народження! Тестовий текст листівки.', 'Отримувач Другий', '+380000000302',
   'Київ', 'Відділення №2 (тест)', 35000, 7000, 12000, 'paid', 'paid', now() + interval '40 hours', false),
  ('00000000-0000-4000-9000-000000000003', '11111111-1111-4111-8111-111111111111', null, 'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 'qr_link', 'thanks',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'red', 'Дякуємо, що обрали нас!', 'Отримувач Третій', '+380000000303',
   'Київ', 'Відділення №3 (тест)', 35000, 7000, 12000, 'paid', 'assigned', now() + interval '30 hours', false),
  ('00000000-0000-4000-9000-000000000004', '11111111-1111-4111-8111-111111111111', null, 'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 'qr_link', 'anniversary',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'emerald', 'З річницею! Тестовий текст.', 'Отримувач Четвертий', '+380000000304',
   'Київ', 'Відділення №4 (тест)', 35000, 7000, 12000, 'paid', 'in_progress', now() + interval '20 hours', false),
  ('00000000-0000-4000-9000-000000000005', '11111111-1111-4111-8111-111111111111', null, 'e0000000-0000-4000-8000-000000000002', null, 'manual', 'birthday',
   'c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', 'gold', 'Довгий тестовий текст привітання для формату А5.', 'Отримувач П''ятий', '+380000000305',
   'Львів', 'Відділення №5 (тест)', 57000, 11400, 18000, 'paid', 'qa_review', now() + interval '18 hours', false),
  ('00000000-0000-4000-9000-000000000006', '11111111-1111-4111-8111-111111111111', null, 'e0000000-0000-4000-8000-000000000001', null, 'manual', 'thanks',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'gold', 'Тестова подяка.', 'Отримувач Шостий', '+380000000306',
   'Київ', 'Відділення №6 (тест)', 35000, 7000, 12000, 'paid', 'photo_ready', now() + interval '12 hours', false),
  ('00000000-0000-4000-9000-000000000007', '11111111-1111-4111-8111-111111111111', null, 'e0000000-0000-4000-8000-000000000001', null, 'manual', 'birthday',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'gold', 'Тестовий текст, відправлено.', 'Отримувач Сьомий', '+380000000307',
   'Київ', 'Відділення №7 (тест)', 35000, 7000, 12000, 'paid', 'shipped', now() - interval '2 hours', false),
  ('00000000-0000-4000-9000-000000000008', '22222222-2222-4222-8222-222222222222', '90000000-0000-4000-8000-000000000002', null, 'f0000000-0000-4000-8000-000000000003', 'qr_link', 'birthday',
   'c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', null, 'Тест для магазину Скринька.', 'Отримувач Восьмий', '+380000000308',
   'Львів', 'Відділення №8 (тест)', 25000, 3750, 9000, 'paid', 'paid', now() + interval '44 hours', true),
  ('00000000-0000-4000-9000-000000000009', '22222222-2222-4222-8222-222222222222', null, null, null, 'api', 'thanks',
   'c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', null, null, 'Отримувач Дев''ятий', '+380000000309',
   'Одеса', 'Відділення №9 (тест)', 25000, 3750, 9000, 'paid', 'awaiting_text', now() + interval '36 hours', true),
  ('00000000-0000-4000-9000-000000000010', '11111111-1111-4111-8111-111111111111', null, null, null, 'manual', 'birthday',
   'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'gold', 'Скасоване тестове замовлення.', 'Отримувач Десятий', '+380000000310',
   'Київ', 'Відділення №10 (тест)', 35000, 7000, 12000, 'refunded', 'cancelled', now() + interval '48 hours', false)
on conflict (id) do nothing;

-- Тестові платежі для замовлення №1 (створено, ще не оплачено)
insert into public.payments (id, order_id, provider, provider_ref, amount_minor, status, is_test)
values ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-9000-000000000001', 'mock', 'mock_inv_0001', 35000, 'created', true)
on conflict (id) do nothing;

-- Тексти згод (чернетки, потребують перевірки юристом)
insert into public.consent_texts (purpose, version, body, is_draft, published_at) values
  ('privacy_notice', '0.1-draft', 'Чернетка повідомлення про обробку персональних даних. Потребує перевірки юристом.', true, now()),
  ('marketing', '0.1-draft', 'Надсилати мені новини та пропозиції Теплопису (email / Telegram).', true, now()),
  ('date_reminders', '0.1-draft', 'Нагадувати мені про важливі дати, які я збережу (можна вимкнути будь-коли).', true, now()),
  ('analytics_cookies', '0.1-draft', 'Дозволити аналітичні cookies для покращення сервісу.', true, now())
on conflict (purpose, version) do nothing;

-- Магазин: категорії, товари, склад
insert into public.warehouses (id, code, title, city_name) values
  ('60000000-0000-4000-8000-000000000001', 'main', 'Основний склад (тест)', 'Київ')
on conflict (id) do nothing;

insert into public.product_categories (id, slug, title, sort_order) values
  ('61000000-0000-4000-8000-000000000001', 'postcards', 'Поштові листівки', 1),
  ('61000000-0000-4000-8000-000000000002', 'envelopes-wax', 'Конверти й сургуч', 2),
  ('61000000-0000-4000-8000-000000000003', 'gifts', 'Поштові подарунки', 3)
on conflict (id) do nothing;

insert into public.products (id, category_id, slug, title, description, occasions, handwriting_allowed)
select ('62000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid,
       case when g <= 7 then '61000000-0000-4000-8000-000000000001'::uuid
            when g <= 11 then '61000000-0000-4000-8000-000000000002'::uuid
            else '61000000-0000-4000-8000-000000000003'::uuid end,
       'test-product-' || g,
       case when g <= 7 then 'Тестова листівка №' || g
            when g <= 11 then 'Тестовий набір конвертів №' || g
            else 'Тестовий поштовий подарунок №' || g end,
       'Опис тестового товару для розробки.',
       array['birthday', 'thanks'],
       g <= 7
from generate_series(1, 15) g
on conflict (id) do nothing;

insert into public.product_variants (product_id, sku, price_minor, weight_g)
select ('62000000-0000-4000-8000-0000000000' || lpad(g::text, 2, '0'))::uuid,
       'TST-' || lpad(g::text, 3, '0'),
       case when g <= 7 then 9000 + g * 1000 when g <= 11 then 15000 else 30000 + g * 1000 end,
       case when g <= 11 then 30 else 250 end
from generate_series(1, 15) g
on conflict (sku) do nothing;

insert into public.stock_movements (variant_id, warehouse_id, delta, kind, comment)
select v.id, '60000000-0000-4000-8000-000000000001', 50, 'receipt', 'Початковий залишок (тест)'
from public.product_variants v
where v.sku like 'TST-%'
  and not exists (select 1 from public.stock_movements sm where sm.variant_id = v.id);
