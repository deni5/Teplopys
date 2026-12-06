import "server-only";
import { z } from "zod";

/**
 * Серверна конфігурація. Заборонені комбінації (mock-оплата в production)
 * зупиняють застосунок з помилкою конфігурації.
 */
const serverSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
    SUPABASE_SECRET_KEY: z.string().min(20),
    APP_BASE_URL: z.url().default("http://localhost:3000"),
    CRON_SECRET: z.string().min(16).optional(),
    TOKEN_HASH_PEPPER: z.string().min(16).optional(),
    PAYMENT_PROVIDER: z.enum(["mock", "monobank_test", "monobank"]).default("mock"),
    MOCK_PAYMENT_WEBHOOK_SECRET: z.string().min(16).optional(),
    MONOBANK_TOKEN: z.string().optional(),
    FISCAL_PROVIDER: z.enum(["mock", "checkbox"]).default("mock"),
    SHIPPING_PROVIDER: z.enum(["mock", "nova_poshta"]).default("mock"),
    NOVA_POSHTA_API_KEY: z.string().optional(),
    SMS_PROVIDER: z.enum(["log", "turbosms", "alphasms"]).default("log"),
    TELEGRAM_BOT_TOKEN: z.string().optional(),
    TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
    TELEGRAM_GATEWAY_TOKEN: z.string().optional(),
    VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
    /** test - тестове розгортання із заглушками; live (за замовчуванням) - лише реальні провайдери в production. */
    APP_MODE: z.enum(["test", "live"]).default("live"),
  })
  .superRefine((env, ctx) => {
    if (env.VERCEL_ENV === "production" && env.APP_MODE !== "test") {
      if (env.PAYMENT_PROVIDER !== "monobank") {
        ctx.addIssue({ code: "custom", path: ["PAYMENT_PROVIDER"], message: "У production дозволено лише реальний провайдер оплати (monobank)." });
      }
      if (env.FISCAL_PROVIDER === "mock" || env.SHIPPING_PROVIDER === "mock") {
        ctx.addIssue({ code: "custom", path: ["FISCAL_PROVIDER"], message: "У production заборонені заглушки фіскалізації та доставки." });
      }
    }
    if (env.PAYMENT_PROVIDER !== "mock" && !env.MONOBANK_TOKEN) {
      ctx.addIssue({ code: "custom", path: ["MONOBANK_TOKEN"], message: "Для monobank_test / monobank потрібен MONOBANK_TOKEN." });
    }
  });

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (!cached) {
    // Порожні рядки (VAR=) вважаємо незаданими.
    const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
    const parsed = serverSchema.safeParse(raw);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Некоректна конфігурація середовища: ${details}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const isTestMode = () => serverEnv().APP_MODE === "test" || serverEnv().PAYMENT_PROVIDER !== "monobank";
