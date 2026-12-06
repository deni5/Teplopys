import "server-only";
import { serverEnv } from "@/lib/env";
import { mockShipping } from "./mock";
import type { ShippingProvider } from "./types";

export type { City, Warehouse, ShippingProvider } from "./types";

export function shipping(): ShippingProvider {
  const provider = serverEnv().SHIPPING_PROVIDER;
  if (provider === "mock") return mockShipping;
  throw new Error("Провайдер Нової Пошти ще не підключено: встановіть SHIPPING_PROVIDER=mock");
}
