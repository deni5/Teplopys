-- Теплопис: перевірка прав доступу (RLS, гранти, функції) на seed-даних.
-- Увесь блок завжди відкочується: результат повертається текстом помилки «RLS TEST REPORT».
-- Запуск: виконати файл цілком у SQL Editor або через supabase db / MCP execute_sql.

do $test$
declare
  report text := '';
  fails integer := 0;
  n bigint;
  t text;

  c_admin  constant text := 'a0000000-0000-4000-8000-000000000001';
  c_ownerA constant text := 'a0000000-0000-4000-8000-000000000002';
  c_mgrA   constant text := 'a0000000-0000-4000-8000-000000000003';
  c_ownerB constant text := 'a0000000-0000-4000-8000-000000000004';
  c_cal1   constant text := 'a0000000-0000-4000-8000-000000000005';
begin
  -- ---------- anon ----------
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into n from public.media_types;
  report := report || format(E'\n[%s] anon бачить каталог носіїв: %s', case when n = 4 then 'OK' else 'FAIL' end, n);
  if n <> 4 then fails := fails + 1; end if;
  begin
    select count(*) into n from public.orders;
    report := report || E'\n[FAIL] anon читає orders'; fails := fails + 1;
  exception when insufficient_privilege then report := report || E'\n[OK] anon не має доступу до orders';
  end;
  begin
    select count(*) into n from public.customers;
    report := report || E'\n[FAIL] anon читає customers'; fails := fails + 1;
  exception when insufficient_privilege then report := report || E'\n[OK] anon не має доступу до customers';
  end;
  reset role;

  -- ---------- каліграф 1 ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c_cal1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.orders;
  report := report || format(E'\n[%s] каліграф не бачить таблицю orders напряму: %s', case when n = 0 then 'OK' else 'FAIL' end, n);
  if n <> 0 then fails := fails + 1; end if;
  select count(*) into n from public.calligrapher_queue();
  report := report || format(E'\n[%s] черга каліграфа 1 (очікується 3): %s', case when n = 3 then 'OK' else 'FAIL' end, n);
  if n <> 3 then fails := fails + 1; end if;
  select count(*) into n from public.customers;
  report := report || format(E'\n[%s] каліграф не бачить клієнтів: %s', case when n = 0 then 'OK' else 'FAIL' end, n);
  if n <> 0 then fails := fails + 1; end if;
  select count(*) into n from public.calligrapher_inventory;
  report := report || format(E'\n[%s] каліграф бачить лише свої залишки (2): %s', case when n = 2 then 'OK' else 'FAIL' end, n);
  if n <> 2 then fails := fails + 1; end if;
  select public.calligrapher_mark_ready('00000000-0000-4000-9000-000000000006') into t;
  report := report || format(E'\n[%s] «Готово до відправки» для свого замовлення: %s', case when t = 'ready_to_ship' then 'OK' else 'FAIL' end, t);
  if t <> 'ready_to_ship' then fails := fails + 1; end if;
  select quantity_available into n from public.calligrapher_inventory
   where media_type_id = 'c0000000-0000-4000-8000-000000000001';
  report := report || format(E'\n[%s] бланк списано (40 → 39): %s', case when n = 39 then 'OK' else 'FAIL' end, n);
  if n <> 39 then fails := fails + 1; end if;
  select count(*) into n from public.ledger_entries where order_id = '00000000-0000-4000-9000-000000000006';
  report := report || format(E'\n[%s] гонорар нараховано в журналі: %s', case when n = 1 then 'OK' else 'FAIL' end, n);
  if n <> 1 then fails := fails + 1; end if;
  begin
    perform public.calligrapher_mark_ready('00000000-0000-4000-9000-000000000005');
    report := report || E'\n[FAIL] каліграф змінив чуже замовлення'; fails := fails + 1;
  exception when no_data_found or sqlstate 'P0002' then report := report || E'\n[OK] чуже замовлення недоступне';
  end;
  begin
    perform public.record_payment_success('mock', 'mock_inv_0001', null);
    report := report || E'\n[FAIL] authenticated викликав record_payment_success'; fails := fails + 1;
  exception when insufficient_privilege then report := report || E'\n[OK] оплату може провести лише сервер';
  end;
  reset role;

  -- ---------- owner мерчанта A ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c_ownerA, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.orders;
  report := report || format(E'\n[%s] owner A бачить замовлення свого партнера (8): %s', case when n = 8 then 'OK' else 'FAIL' end, n);
  if n <> 8 then fails := fails + 1; end if;
  select count(*) into n from public.partners;
  report := report || format(E'\n[%s] owner A бачить лише свого партнера: %s', case when n = 1 then 'OK' else 'FAIL' end, n);
  if n <> 1 then fails := fails + 1; end if;
  begin
    select count(secret_key_hash) into n from public.partner_api_keys;
    report := report || E'\n[FAIL] хеш секрету API-ключа доступний'; fails := fails + 1;
  exception when insufficient_privilege then report := report || E'\n[OK] хеш секрету API-ключа недоступний';
  end;
  begin
    update public.partners set verification_status = 'verified';
    report := report || E'\n[FAIL] мерчант змінив статус верифікації'; fails := fails + 1;
  exception when insufficient_privilege then report := report || E'\n[OK] мерчант не може змінити статус верифікації';
  end;
  update public.partners set company_name = 'Тестова студія (оновлено)';
  get diagnostics n = row_count;
  report := report || format(E'\n[%s] owner A змінює назву своєї компанії: %s', case when n = 1 then 'OK' else 'FAIL' end, n);
  if n <> 1 then fails := fails + 1; end if;
  reset role;

  -- ---------- manager мерчанта A ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c_mgrA, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.orders;
  report := report || format(E'\n[%s] manager A бачить замовлення (8): %s', case when n = 8 then 'OK' else 'FAIL' end, n);
  if n <> 8 then fails := fails + 1; end if;
  select count(*) into n from public.payments;
  report := report || format(E'\n[%s] manager не бачить платежі: %s', case when n = 0 then 'OK' else 'FAIL' end, n);
  if n <> 0 then fails := fails + 1; end if;
  update public.partners set company_name = 'Спроба менеджера';
  get diagnostics n = row_count;
  report := report || format(E'\n[%s] manager не змінює дані компанії: %s', case when n = 0 then 'OK' else 'FAIL' end, n);
  if n <> 0 then fails := fails + 1; end if;
  reset role;

  -- ---------- owner мерчанта B ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c_ownerB, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.orders;
  report := report || format(E'\n[%s] owner B бачить лише свої замовлення (2): %s', case when n = 2 then 'OK' else 'FAIL' end, n);
  if n <> 2 then fails := fails + 1; end if;
  select count(*) into n from public.orders where partner_id = '11111111-1111-4111-8111-111111111111';
  report := report || format(E'\n[%s] owner B не бачить замовлень партнера A: %s', case when n = 0 then 'OK' else 'FAIL' end, n);
  if n <> 0 then fails := fails + 1; end if;
  reset role;

  -- ---------- адміністратор ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c_admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.orders;
  report := report || format(E'\n[%s] адміністратор бачить усі замовлення (10): %s', case when n = 10 then 'OK' else 'FAIL' end, n);
  if n <> 10 then fails := fails + 1; end if;
  begin
    perform public.admin_assign_order('00000000-0000-4000-9000-000000000008', 'e0000000-0000-4000-8000-000000000003');
    report := report || E'\n[FAIL] sandbox-замовлення розподілено'; fails := fails + 1;
  exception when sqlstate '22023' then report := report || E'\n[OK] sandbox-замовлення не розподіляється';
  end;
  select public.admin_assign_order('00000000-0000-4000-9000-000000000002', 'e0000000-0000-4000-8000-000000000001') into t;
  report := report || format(E'\n[%s] адміністратор призначає каліграфа: %s', case when t = 'assigned' then 'OK' else 'FAIL' end, t);
  if t <> 'assigned' then fails := fails + 1; end if;
  reset role;

  -- ---------- сервер (service role) ----------
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select public.record_payment_success('mock', 'mock_inv_0001', '{"test":true}') into t;
  report := report || format(E'\n[%s] оплата обробляється: %s', case when t = 'processed' then 'OK' else 'FAIL' end, t);
  if t <> 'processed' then fails := fails + 1; end if;
  select public.record_payment_success('mock', 'mock_inv_0001', '{"test":true}') into t;
  report := report || format(E'\n[%s] повторний вебхук ігнорується: %s', case when t = 'already_processed' then 'OK' else 'FAIL' end, t);
  if t <> 'already_processed' then fails := fails + 1; end if;
  select status into t from public.orders where id = '00000000-0000-4000-9000-000000000001';
  report := report || format(E'\n[%s] без тексту замовлення чекає на текст: %s', case when t = 'awaiting_text' then 'OK' else 'FAIL' end, t);
  if t <> 'awaiting_text' then fails := fails + 1; end if;
  select count(*) into n from public.ledger_entries where order_id = '00000000-0000-4000-9000-000000000001';
  report := report || format(E'\n[%s] у журналі рівно 2 записи (оплата + комісія): %s', case when n = 2 then 'OK' else 'FAIL' end, n);
  if n <> 2 then fails := fails + 1; end if;
  begin
    update public.orders set status = 'delivered' where id = '00000000-0000-4000-9000-000000000003';
    report := report || E'\n[FAIL] недопустимий перехід статусу дозволено'; fails := fails + 1;
  exception when check_violation then report := report || E'\n[OK] недопустимий перехід статусу заблоковано';
  end;

  raise exception 'RLS TEST REPORT - помилок: % %', fails, report;
end
$test$;
