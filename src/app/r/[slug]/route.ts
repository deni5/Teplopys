import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { REF_COOKIE, REF_DAYS, cleanSlug, cleanTag, encodeReferral, referralPartnerOk } from "@/lib/referral";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const ANON_COOKIE = "tp_aid";

/** Дозволяємо переходити лише на сторінки цього ж сайту. */
function safePath(to: string | null) {
  if (!to || !to.startsWith("/") || to.startsWith("//") || to.includes("\\") || to.length > 200) return "/";
  return to;
}

/** Реферальне посилання партнера: запам'ятовує партнера на 30 днів і веде на сайт. */
export async function GET(request: NextRequest, ctx: RouteContext<"/r/[slug]">) {
  const slug = cleanSlug((await ctx.params).slug);
  const sp = request.nextUrl.searchParams;
  const target = new URL(safePath(sp.get("to")), request.url);
  const partner = slug ? await referralPartnerOk(slug) : null;
  const res = NextResponse.redirect(target, 302);
  if (!slug || !partner) return res;

  const sub = cleanTag(sp.get("sub"));
  const campaign = cleanTag(sp.get("c"));
  const anonymousId = request.cookies.get(ANON_COOKIE)?.value ?? randomUUID();
  const utm = Object.fromEntries([...sp.entries()].filter(([k]) => k.startsWith("utm_")).slice(0, 5).map(([k, v]) => [k, v.slice(0, 100)]));

  const admin = createSupabaseAdminClient();
  await admin.from("analytics_events").insert({
    anonymous_id: anonymousId,
    partner_id: partner.id,
    event_name: "ref.click",
    source_channel: "referral_link",
    properties: { sub: sub ?? null, campaign: campaign ?? null },
    utm: Object.keys(utm).length ? utm : null,
  });

  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(REF_COOKIE, encodeReferral({ slug, sub, campaign, at: Date.now() }), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: 60 * 60 * 24 * REF_DAYS,
    path: "/",
  });
  res.cookies.set(ANON_COOKIE, anonymousId, { httpOnly: true, sameSite: "lax", secure, maxAge: 60 * 60 * 24 * 365, path: "/" });
  return res;
}
