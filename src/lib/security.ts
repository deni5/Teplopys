import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { serverEnv } from "@/lib/env";

/** Випадковий токен для посилань (статус замовлення, текст після покупки тощо): 32 байти. */
export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

/** У базі зберігається лише хеш токена з «перцем». */
export function hashToken(token: string) {
  const pepper = serverEnv().TOKEN_HASH_PEPPER ?? "";
  return createHash("sha256").update(pepper).update(token).digest("hex");
}

export function hmacSha256Hex(secret: string, body: string) {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}

/** IP клієнта з заголовків проксі (Vercel передає x-forwarded-for). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || h.get("x-real-ip") || null;
  return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}
