import { NextResponse, type NextRequest } from "next/server";

/**
 * Повернення покупця з WayForPay. Банк повертає методом POST, тому сторінку статусу
 * відкриваємо через переадресацію 303 (GET). Статус оплати тут не змінюється.
 */
function back(request: NextRequest) {
  const to = request.nextUrl.searchParams.get("to") ?? "";
  const safe = /^\/s\/[A-Za-z0-9_-]{20,100}$/.test(to) ? to : "/";
  return NextResponse.redirect(new URL(safe, request.nextUrl.origin), 303);
}

export const POST = back;
export const GET = back;
