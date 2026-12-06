# Теплопис

B2B2C-платформа рукописних листівок, каліграфії та поштових подарунків.
Технічне завдання: ТЗ v1.1 (Claude Docs). Поточний режим - **тестовий проєкт**: реальних оплат і реальних персональних даних немає.

## Стек

Next.js 16 (App Router, Cache Components, TypeScript), React 19, Tailwind CSS 4, компоненти в стилі shadcn/ui, Supabase (PostgreSQL 17, Auth, RLS, Storage, Realtime), Vercel.

## Запуск локально

```bash
npm install
cp .env.example .env.local   # заповнити ключі Supabase (Project Settings → API)
npm run dev                  # http://localhost:3000
```

Стартова сторінка показує стан підключення до бази та каталог носіїв.

## База даних

Проєкт Supabase: `teplopys` (організація deni5's Org, регіон eu-central-1).

| Файл | Зміст |
| --- | --- |
| `supabase/migrations/…_helpers.sql` | Приватна схема, тригер updated_at |
| `supabase/migrations/…_core.sql` | Партнери, користувачі, каліграфи, довідники, замовлення, відправлення |
| `supabase/migrations/…_shop_finance.sql` | Магазин, склад, платежі, фінансовий журнал, виплати, чеки |
| `supabase/migrations/…_consents_integrations.sql` | Згоди, аналітика, інтеграції, вебхуки, службові таблиці |
| `supabase/migrations/…_access_rls.sql` | Функції доступу, гранти, RLS-політики |
| `supabase/migrations/…_workflows.sql` | Переходи статусів, конвеєр каліграфа, оплати, очищення ПД |
| `supabase/migrations/…_anon_catalog_fix.sql` | Доступ anon до перевірки ролі в політиках каталогу |
| `supabase/seed.sql` | Тестові дані (вигадані) |
| `supabase/tests/rls_smoke_test.sql` | 30 перевірок прав доступу; результат - текст «RLS TEST REPORT», зміни відкочуються |

Ключові правила схеми:

- гроші - у копійках (`*_minor`, integer), час - `timestamptz`, дати подій - у зоні Europe/Kyiv;
- RLS увімкнено для кожної таблиці; таблиці `otp_sessions`, `rate_limits`, `notification_jobs` доступні лише серверу;
- каліграф отримує замовлення лише через `calligrapher_queue()` - без телефону й адреси отримувача;
- баланси рахуються з `ledger_entries`; повторні вебхуки оплати не створюють дублів;
- статуси замовлення змінюються лише за дозволеними переходами, кожна зміна потрапляє в `order_status_logs`;
- оплати, ТТН, створення замовлень і адмінські зміни - через сервер із секретним ключем.

## Дизайн

Мінімалістичний сучасний стиль. Токени - у `src/app/globals.css`, компоненти - у `src/components/ui`.

- Кольори: теплий «паперовий» фон, чорнильний текст, один акцент - «сургуч» (`accent`). Інших яскравих кольорів немає.
- Шрифти: Manrope (інтерфейс) і Lora (заголовки, курсивні акценти); обидва з кирилицею, підключені з npm (`@fontsource-variable`).
- Тонкі лінії замість тіней, без градієнтів; заокруглення 12 px, кнопки - «пігулки».
- Мобільна версія першочергова; контраст не нижче WCAG AA; видимий фокус; повага до `prefers-reduced-motion`.
- Тексти українською; лише коротке тире «-»; гроші - через `formatUah()`.

## Безпека

- `.env*` не комітиться; секрети - лише в `.env.local` і Vercel Environment Variables.
- `SUPABASE_SECRET_KEY` - лише на сервері (`src/lib/supabase/admin.ts`).
- У production застосунок не стартує з `PAYMENT_PROVIDER=mock` або заглушками доставки й фіскалізації (`src/lib/env.ts`).
