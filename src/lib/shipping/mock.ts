import type { City, ShippingProvider, Warehouse } from "./types";

/** Заглушка довідника Нової Пошти для тестового режиму (вигадані відділення). */
const cities: City[] = [
  { ref: "mock-kyiv", name: "Київ", region: "Київська" },
  { ref: "mock-chernihiv", name: "Чернігів", region: "Чернігівська" },
  { ref: "mock-sumy", name: "Суми", region: "Сумська" },
  { ref: "mock-lviv", name: "Львів", region: "Львівська" },
  { ref: "mock-odesa", name: "Одеса", region: "Одеська" },
  { ref: "mock-dnipro", name: "Дніпро", region: "Дніпропетровська" },
  { ref: "mock-kharkiv", name: "Харків", region: "Харківська" },
  { ref: "mock-vinnytsia", name: "Вінниця", region: "Вінницька" },
  { ref: "mock-ivano-frankivsk", name: "Івано-Франківськ", region: "Івано-Франківська" },
  { ref: "mock-uzhhorod", name: "Ужгород", region: "Закарпатська" },
];

const streets = ["вул. Центральна", "вул. Садова", "просп. Свободи", "вул. Шевченка", "вул. Лесі Українки"];

const warehouses: Warehouse[] = cities.flatMap((c) =>
  Array.from({ length: 6 }, (_, i) => {
    const n = i + 1;
    const postomat = n === 6;
    return {
      ref: `${c.ref}-wh-${n}`,
      cityRef: c.ref,
      kind: postomat ? "postomat" : "branch",
      name: postomat
        ? `Поштомат №${3000 + n}: ${streets[i % streets.length]}, ${10 + n} (тест)`
        : `Відділення №${n}: ${streets[i % streets.length]}, ${n * 7} (тест)`,
    } satisfies Warehouse;
  }),
);

const norm = (s: string) => s.toLocaleLowerCase("uk").replace(/['ʼ`’]/g, "").trim();

export const mockShipping: ShippingProvider = {
  async searchCities(query) {
    const q = norm(query);
    if (!q) return cities.slice(0, 10);
    return cities.filter((c) => norm(c.name).startsWith(q) || norm(c.name).includes(q)).slice(0, 10);
  },
  async listWarehouses(cityRef, query = "") {
    const q = norm(query);
    return warehouses.filter((w) => w.cityRef === cityRef && (!q || norm(w.name).includes(q)));
  },
  // Тестове правило: у межах міста - 1 день, між містами - 2 дні.
  async estimateTransitDays(fromCityRef, toCityRef) {
    return fromCityRef && fromCityRef === toCityRef ? 1 : 2;
  },
};
