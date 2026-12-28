import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { quoteSchedule } from "@/lib/schedule";
import { clientIp } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const querySchema = z.object({
  media: z.string().min(2).max(50),
  style: z.string().min(2).max(50),
  city: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Перевірка строку для форми замовлення: найраніша дата і чи встигаємо на бажану. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    media: sp.get("media") ?? "",
    style: sp.get("style") ?? "",
    city: sp.get("city") ?? "",
    date: sp.get("date") || undefined,
  });
  if (!parsed.success) return NextResponse.json({ error: "Некоректний запит" }, { status: 400 });

  const ip = await clientIp();
  const { data: allowed } = await createSupabaseAdminClient().rpc("hit_rate_limit", {
    p_bucket: `quote:${ip ?? "unknown"}`,
    p_window_seconds: 60,
    p_max: 60,
  });
  if (allowed === false) return NextResponse.json({ error: "Забагато запитів. Зачекайте хвилину.", code: "tooMany" }, { status: 429 });

  const q = parsed.data;
  const quote = await quoteSchedule({ mediaCode: q.media, styleCode: q.style, cityRef: q.city, desiredDate: q.date });
  // Каліграфа покупцю не показуємо.
  if (!quote.ok) return NextResponse.json(quote);
  return NextResponse.json({
    ok: true,
    earliestDelivery: quote.earliestDelivery,
    desiredDate: quote.desiredDate,
    desiredFeasible: quote.desiredFeasible,
    latestOrderAt: quote.latestOrderAt,
    promisedDelivery: quote.plan.promisedDelivery,
  });
}
