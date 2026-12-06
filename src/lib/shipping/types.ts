export type City = { ref: string; name: string; region: string };
export type Warehouse = { ref: string; cityRef: string; name: string; kind: "branch" | "postomat" };

export interface ShippingProvider {
  searchCities(query: string): Promise<City[]>;
  listWarehouses(cityRef: string, query?: string): Promise<Warehouse[]>;
}
