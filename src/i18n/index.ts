import type { Locale } from "./config";
import { de } from "./dict/de";
import { en } from "./dict/en";
import { fr } from "./dict/fr";
import { he } from "./dict/he";
import { ru } from "./dict/ru";
import { uk, type Dict } from "./dict/uk";

const DICTS: Record<Locale, Dict> = { uk, ru, he, de, en, fr };

export const getDict = (locale: Locale): Dict => DICTS[locale] ?? uk;
export type { Dict };
export * from "./config";
