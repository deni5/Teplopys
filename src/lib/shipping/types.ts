export type City = { ref: string; name: string; region: string };
export type Warehouse = { ref: string; cityRef: string; name: string; kind: "branch" | "postomat" };

export interface ShippingProvider {
  searchCities(query: string): Promise<City[]>;
  listWarehouses(cityRef: string, query?: string): Promise<Warehouse[]>;
  /** Скільки днів іде відправлення між містами (документи, відділення - відділення). */
  estimateTransitDays(fromCityRef: string | null, toCityRef: string): Promise<number>;
}
