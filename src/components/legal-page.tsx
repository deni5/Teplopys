import Link from "next/link";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="font-serif text-xl italic">
        Теплопис
      </Link>
      <div className="mt-8 rounded-lg border border-dashed border-warning bg-warning/10 px-4 py-3 text-sm">
        Чернетка для тестового середовища. Перед запуском текст перевіряє юрист.
      </div>
      <h1 className="mt-8 font-serif text-3xl">{title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-muted-foreground [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground">
        {children}
      </div>
    </main>
  );
}
