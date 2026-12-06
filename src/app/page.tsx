import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

type Media = Pick<Database["public"]["Tables"]["media_types"]["Row"], "code" | "title" | "price_minor" | "max_chars">;

async function loadCatalog(): Promise<{ media: Media[]; error: string | null }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { media: [], error: "Не задано NEXT_PUBLIC_SUPABASE_URL або NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у .env.local" };
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase
    .from("media_types")
    .select("code, title, price_minor, max_chars")
    .order("sort_order");
  return { media: data ?? [], error: error?.message ?? null };
}

const uah = (minor: number) =>
  new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH", maximumFractionDigits: 0 }).format(minor / 100);

export default async function Home() {
  const { media, error } = await loadCatalog();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm uppercase tracking-widest text-amber-700">Тестове середовище</p>
      <h1 className="mt-2 text-4xl font-semibold">Теплопис</h1>
      <p className="mt-4 text-lg text-stone-600">
        Живі рукописні листівки від професійних каліграфів - для магазинів, квіткових студій, HR і подій.
      </p>

      <section className="mt-10 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Стан підключення до бази</h2>
        {error ? (
          <p className="mt-2 text-red-700">Помилка: {error}</p>
        ) : (
          <p className="mt-2 text-green-700">Підключено. Носіїв у каталозі: {media.length}.</p>
        )}
        {media.length > 0 && (
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-stone-500">
              <tr>
                <th className="py-1">Носій</th>
                <th className="py-1">Символів</th>
                <th className="py-1 text-right">Ціна</th>
              </tr>
            </thead>
            <tbody>
              {media.map((m) => (
                <tr key={m.code} className="border-t border-stone-100">
                  <td className="py-2">{m.title}</td>
                  <td className="py-2">{m.max_chars}</td>
                  <td className="py-2 text-right">{uah(m.price_minor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
