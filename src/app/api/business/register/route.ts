import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/translit";

const schema = z.object({
  companyName: z.string().trim().min(2, "Вкажіть назву компанії").max(120),
  fullName: z.string().trim().min(2, "Вкажіть ваше ім'я").max(120),
  email: z.email("Вкажіть коректний email").max(254),
  phone: z.string().regex(/^\+380\d{9}$/, "Телефон у форматі +380XXXXXXXXX"),
  password: z.string().min(10, "Пароль - щонайменше 10 символів").max(72),
  termsAccepted: z.literal(true, { error: "Потрібно прийняти умови оферти" }),
});

/**
 * Самостійна реєстрація мерчанта. Тестовий режим: обліковий запис підтверджується одразу,
 * без листа (вбудована пошта Supabase має жорсткий ліміт). Партнер стартує в режимі sandbox.
 */
export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient();
  const ip = await clientIp();

  const { data: allowed } = await admin.rpc("hit_rate_limit", {
    p_bucket: `register:${ip ?? "unknown"}`,
    p_window_seconds: 3600,
    p_max: 5,
  });
  if (allowed === false) return NextResponse.json({ error: "Забагато спроб. Спробуйте пізніше." }, { status: 429 });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: "Перевірте поля форми", fieldErrors }, { status: 422 });
  }
  const d = parsed.data;
  const email = d.email.toLowerCase();

  const created = await admin.auth.admin.createUser({
    email,
    password: d.password,
    email_confirm: true,
    user_metadata: { full_name: d.fullName },
  });
  if (created.error || !created.data.user) {
    const exists = /already|registered|exists/i.test(created.error?.message ?? "");
    return NextResponse.json(
      { error: exists ? "Цей email уже зареєстровано. Увійдіть або скористайтеся іншим email." : "Не вдалося створити обліковий запис" },
      { status: exists ? 409 : 500 },
    );
  }

  const { data, error } = await admin.rpc("register_merchant", {
    p: {
      auth_uid: created.data.user.id,
      company_name: d.companyName,
      full_name: d.fullName,
      email,
      phone: d.phone,
      slug: slugify(d.companyName) || "partner",
      terms_accepted: true,
      ip,
    },
  });

  if (error || !data?.length) {
    // Відкат: без запису партнера обліковий запис не потрібен.
    await admin.auth.admin.deleteUser(created.data.user.id);
    console.error("register_merchant failed", error?.code, error?.message);
    return NextResponse.json({ error: error?.code === "22023" ? error.message : "Не вдалося завершити реєстрацію" }, { status: 422 });
  }

  return NextResponse.json({ slug: data[0].slug });
}
