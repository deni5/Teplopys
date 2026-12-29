import { z } from "zod";
import { LOCALES } from "@/i18n/config";

export const CONTACT_EMAIL = "seito@ukr.net";
export const CONTACT_MESSAGE_MAX = 3000;

/** Форма зворотного звʼязку. Поле website - пастка для ботів: людина його не бачить і не заповнює. */
export const contactSchema = z.object({
  name: z.string().trim().min(1, "name").max(100, "name"),
  contact: z.string().trim().min(3, "contact").max(200, "contact"),
  message: z.string().trim().min(2, "message").max(CONTACT_MESSAGE_MAX, "message"),
  locale: z.enum(LOCALES).default("uk"),
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ContactInput = z.infer<typeof contactSchema>;
