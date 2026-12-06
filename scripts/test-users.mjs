#!/usr/bin/env node
/**
 * Теплопис: паролі для тестових акаунтів (лише тестовий проєкт).
 * Задає новий випадковий пароль кожному тестовому акаунту з seed.sql
 * і друкує таблицю «email - роль - пароль» лише у ваш термінал.
 *
 * Запуск: npm run test-users
 * Потрібні NEXT_PUBLIC_SUPABASE_URL і SUPABASE_SECRET_KEY у .env.local.
 */
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

function loadEnv(path) {
  try {
    return Object.fromEntries(
      readFileSync(path, "utf8")
        .split("\n")
        .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
        .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
    );
  } catch {
    return {};
  }
}

const env = { ...loadEnv(".env.local"), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secret = env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Потрібні NEXT_PUBLIC_SUPABASE_URL і SUPABASE_SECRET_KEY у .env.local");
  process.exit(1);
}
if (!url.includes("eyapjopjpqcwjkficjzd")) {
  console.error("Зупинено: скрипт призначений лише для тестового проєкту teplopys.");
  process.exit(1);
}

const accounts = [
  { id: "a0000000-0000-4000-8000-000000000001", email: "admin@test.teplopys.local", role: "Адміністратор", path: "/admin" },
  { id: "a0000000-0000-4000-8000-000000000002", email: "owner.a@test.teplopys.local", role: "Мерчант «Півонія», owner", path: "/business" },
  { id: "a0000000-0000-4000-8000-000000000003", email: "manager.a@test.teplopys.local", role: "Мерчант «Півонія», manager", path: "/business" },
  { id: "a0000000-0000-4000-8000-000000000004", email: "owner.b@test.teplopys.local", role: "Мерчант «Скринька», owner", path: "/business" },
  { id: "a0000000-0000-4000-8000-000000000005", email: "master1@test.teplopys.local", role: "Каліграф (Київ)", path: "/master" },
  { id: "a0000000-0000-4000-8000-000000000006", email: "master2@test.teplopys.local", role: "Каліграф (Львів)", path: "/master" },
  { id: "a0000000-0000-4000-8000-000000000007", email: "master3@test.teplopys.local", role: "Каліграф (Одеса)", path: "/master" },
];

const rows = [];
for (const a of accounts) {
  const password = `Tp-${randomBytes(9).toString("base64url")}`;
  const res = await fetch(`${url}/auth/v1/admin/users/${a.id}`, {
    method: "PUT",
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, "content-type": "application/json" },
    body: JSON.stringify({ password, email_confirm: true }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error(`${a.email}: помилка ${res.status} ${text.slice(0, 200)}`);
    continue;
  }
  rows.push({ Email: a.email, Роль: a.role, Сторінка: a.path, Пароль: password });
}

console.log("\nТестові акаунти Теплопису (паролі показано лише тут, у чат їх не надсилайте):\n");
console.table(rows);
console.log("Повторний запуск видає нові паролі.\n");
