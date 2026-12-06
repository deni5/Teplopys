-- Теплопис: базові налаштування, приватна схема та службові функції
-- Приватна схема не відкривається через Data API: тут зберігаються секрети
-- та функції перевірки доступу, які викликаються з RLS-політик.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Генеричний тригер updated_at
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
