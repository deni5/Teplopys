-- Політики каталогу для anon викликають private.is_admin() (для anon завжди false).
-- Видаємо anon лише цю одну функцію; решта приватної схеми для anon закрита.
grant usage on schema private to anon;
grant execute on function private.is_admin() to anon;
