import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const ANON_COOKIE = "tp_aid";

/** Сканування QR: +1 до лічильника, подія аналітики, перехід на сторінку замовлення партнера. */
export async function GET(request: NextRequest, ctx: RouteContext<"/q/[code]">) {
  const { code } = await ctx.params;
  if (!/^[A-Za-z0-9]{4,16}$/.test(code)) {
    return new NextResponse("QR-код не знайдено", { status: 404 });
  }

  const anonymousId = request.cookies.get(ANON_COOKIE)?.value ?? randomUUID();
  const utm = Object.fromEntries(
    [...request.nextUrl.searchParams.entries()].filter(([k]) => k.startsWith("utm_")).slice(0, 5),
  );

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("register_qr_scan", {
    p_short_code: code,
    p_anonymous_id: anonymousId,
    p_utm: Object.keys(utm).length ? utm : undefined,
  });

  if (error || !data?.length) {
    return new NextResponse("QR-код не знайдено або вимкнено", { status: 404 });
  }

  const slug = data[0].partner_slug;
  const target = new URL(slug ? `/order/${slug}` : "/order", request.url);
  target.searchParams.set("qr", code);

  const res = NextResponse.redirect(target, 302);
  res.cookies.set(ANON_COOKIE, anonymousId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return res;
}
