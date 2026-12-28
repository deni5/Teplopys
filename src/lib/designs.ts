/** Дизайни листівок для вітрини (повний каталог з цінами - у таблиці card_designs). */
export const DESIGN_CODES = [
  "classic-cream",
  "wildflower-wreath",
  "olive-branch",
  "eucalyptus",
  "poppies",
  "lavender",
  "sunflower",
  "pomegranate",
  "fir-branch",
  "line-heart",
] as const;

export const designImage = (code: string) => `/designs/${code}.svg`;
