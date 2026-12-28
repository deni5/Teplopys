import { z } from "zod";

/** Схема даних форми замовлення. Ціни тут немає: її рахує база з каталогу. */
export const checkoutSchema = z.object({
  partnerSlug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/).optional(),
  qrCode: z.string().regex(/^[A-Za-z0-9]{4,16}$/).optional(),
  occasion: z.enum(["birthday", "anniversary", "thanks", "love", "congrats", "other"]),
  mediaCode: z.string().min(2).max(50),
  designCode: z.string().regex(/^[a-z0-9-]{2,40}$/).optional(),
  locale: z.enum(["uk", "ru", "he", "de", "en", "fr"]).default("uk"),
  styleCode: z.string().min(2).max(50),
  waxSealColor: z.enum(["gold", "red", "emerald", "navy", "none"]),
  cardText: z
    .string()
    .trim()
    .min(1, "Напишіть текст листівки")
    .max(2000)
    .refine((s) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s), "Текст містить недопустимі символи"),
  recipientName: z.string().trim().min(2, "Вкажіть ім'я отримувача").max(120),
  recipientPhone: z.string().regex(/^\+380\d{9}$/, "Телефон у форматі +380XXXXXXXXX"),
  cityRef: z.string().min(1, "Оберіть місто").max(64),
  cityName: z.string().min(1).max(120),
  warehouseRef: z.string().min(1, "Оберіть відділення").max(64),
  warehouseName: z.string().min(1).max(255),
  desiredDeliveryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Некоректна дата")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  customerEmail: z.email("Вкажіть коректний email").max(254),
  consentMarketing: z.boolean(),
  consentDateReminders: z.boolean(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const OCCASIONS: { value: CheckoutInput["occasion"]; label: string }[] = [
  { value: "birthday", label: "День народження" },
  { value: "anniversary", label: "Річниця" },
  { value: "love", label: "Кохання" },
  { value: "thanks", label: "Подяка" },
  { value: "congrats", label: "Привітання" },
  { value: "other", label: "Інше" },
];

export const WAX_COLORS: { value: CheckoutInput["waxSealColor"]; label: string; swatch: string }[] = [
  { value: "red", label: "Червоний", swatch: "oklch(0.48 0.14 28)" },
  { value: "gold", label: "Золотий", swatch: "oklch(0.75 0.11 85)" },
  { value: "emerald", label: "Смарагдовий", swatch: "oklch(0.45 0.08 165)" },
  { value: "navy", label: "Синій", swatch: "oklch(0.32 0.07 260)" },
  { value: "none", label: "Без сургучу", swatch: "transparent" },
];
