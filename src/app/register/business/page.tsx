import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Реєстрація для бізнесу" };

export default function RegisterBusinessPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl gap-12 px-5 py-12 md:grid-cols-2 md:items-center">
      <section>
        <Link href="/" className="font-serif text-2xl italic">
          Теплопис
        </Link>
        <h1 className="mt-10 font-serif text-4xl leading-tight">
          Рукописні листівки <em className="text-accent">для ваших клієнтів</em>
        </h1>
        <ul className="mt-8 space-y-3 text-muted-foreground">
          <li>QR-коди для каси, вітрини й посилок - покупець замовляє листівку з телефона.</li>
          <li>Комісія з кожної листівки без складу, персоналу і логістики.</li>
          <li>Фото кожної готової листівки і ТТН у кабінеті.</li>
        </ul>
        <p className="mt-8 text-sm text-muted-foreground">
          Після реєстрації кабінет працює в тестовому режимі (sandbox). Бойовий режим вмикається після перевірки реквізитів.
        </p>
      </section>
      <section className="rounded-xl border bg-card p-6 md:p-8">
        <h2 className="text-xl font-semibold">Створити кабінет</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Вже є кабінет?{" "}
          <Link href="/login" className="underline underline-offset-4">
            Увійти
          </Link>
        </p>
        <RegisterForm />
      </section>
    </main>
  );
}
