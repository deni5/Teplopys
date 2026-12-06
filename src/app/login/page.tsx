import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Вхід", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-12">
      <p className="font-serif text-2xl italic">Теплопис</p>
      <h1 className="mt-8 text-2xl font-semibold">Вхід</h1>
      <p className="mt-2 text-sm text-muted-foreground">Для каліграфів, партнерів і команди Теплопису.</p>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
      <p className="mt-8 text-sm text-muted-foreground">
        Немає кабінету?{" "}
        <Link href="/register/business" className="underline underline-offset-4">
          Зареєструвати бізнес
        </Link>
        . Каліграфів додає команда Теплопису.
      </p>
    </main>
  );
}
