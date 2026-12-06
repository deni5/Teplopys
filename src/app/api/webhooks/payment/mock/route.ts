import { NextResponse, type NextRequest } from "next/server";
import { handleMockWebhook } from "@/lib/payments/mock-webhook";

/**
 * HTTP-вебхук вбудованого тестового еквайрингу (для перевірки ззовні, напр. curl).
 * Обробка та сама, що й для реальних провайдерів: підпис → ідемпотентні функції бази.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  const outcome = await handleMockWebhook(raw, request.headers.get("x-teplopys-signature") ?? "");
  return NextResponse.json(outcome.body, { status: outcome.httpStatus });
}
