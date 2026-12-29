import { NextResponse, type NextRequest } from "next/server";
import { contactSchema } from "@/lib/contact-schema";
import { scheduleContactNotification } from "@/lib/notify/telegram";
import { clientIp, hashToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Повідомлення зі сторінки «Контакти»: перевірка, ліміт запитів, запис у базу, сповіщення в Telegram. */
export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient();
  const ip = await clientIp();

  const { data: allowed } = await admin.rpc("hit_rate_limit", {
    p_bucket: `contact:${ip ?? "unknown"}`,
    p_window_seconds: 600,
    p_max: 5,
  });
  if (allowed === false) return NextResponse.json({ code: "tooMany" }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "invalid" }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    // Заповнене поле-пастка: відповідаємо «успіхом», нічого не зберігаючи.
    if (fields.includes("website")) return NextResponse.json({ ok: true });
    return NextResponse.json({ code: "fields", fields }, { status: 422 });
  }
  const d = parsed.data;

  const { error } = await admin.from("contact_messages").insert({
    name: d.name,
    contact: d.contact,
    message: d.message,
    locale: d.locale,
    ip_hash: ip ? hashToken(`ip:${ip}`) : null,
  });
  if (error) {
    console.error("contact insert failed", error.code);
    return NextResponse.json({ code: "failed" }, { status: 500 });
  }

  scheduleContactNotification(d);
  return NextResponse.json({ ok: true });
}
