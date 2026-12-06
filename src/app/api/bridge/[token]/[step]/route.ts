import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { QA_BUCKET } from "@/lib/photos";
import { hashToken } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/**
 * QR-міст: телефон каліграфа без входу, доступ лише за одноразовим токеном (15 хв).
 *   POST upload-url - підписане посилання для завантаження фото в приватне сховище
 *   POST complete   - фото завантажено: перевірка і зміна статусу замовлення
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/bridge/[token]/[step]">) {
  const { token, step } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return fail("Посилання недійсне", 404);
  const tokenHash = hashToken(token);
  const admin = createSupabaseAdminClient();

  const { data: info } = await admin.rpc("bridge_token_info", { p_token_hash: tokenHash });
  const order = info?.[0];
  if (!order) return fail("Посилання недійсне або прострочене", 404);

  if (step === "upload-url") {
    const body = (await request.json().catch(() => ({}))) as { contentType?: string };
    const ext = body.contentType === "image/png" ? "png" : body.contentType === "image/webp" ? "webp" : "jpg";
    const path = `qa/${order.order_id}/${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
    const { data, error } = await admin.storage.from(QA_BUCKET).createSignedUploadUrl(path);
    if (error || !data) return fail("Не вдалося підготувати завантаження", 500);
    return NextResponse.json({ path, token: data.token });
  }

  if (step === "complete") {
    const body = (await request.json().catch(() => ({}))) as { path?: string };
    const path = String(body.path ?? "");
    const folder = path.split("/").slice(0, 2).join("/");
    const name = path.split("/")[2] ?? "";
    const { data: files } = await admin.storage.from(QA_BUCKET).list(folder, { search: name, limit: 1 });
    if (!files?.some((f) => f.name === name)) return fail("Фото не знайдено у сховищі");
    const { data, error } = await admin.rpc("bridge_submit_photo", { p_token_hash: tokenHash, p_path: path });
    if (error) return fail(error.message);
    return NextResponse.json({ status: data });
  }

  return fail("Невідома дія", 404);
}
