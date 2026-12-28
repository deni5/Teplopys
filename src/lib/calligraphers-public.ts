/**
 * Публічні профілі каліграфів (сторінки /calligraphers/<slug>).
 * Імʼя і фото публікуються лише за згодою каліграфа.
 */
export type PublicCalligrapher = {
  slug: string;
  fullName: string;
  displayName: string;
  firstName: string;
  /** Родовий відмінок імені: «рукою Аліси». */
  firstNameGen: string;
  photo: string;
  photoAlt: string;
  languages: { name: string; sample: string; lang: string }[];
};

export const CALLIGRAPHERS: PublicCalligrapher[] = [
  {
    slug: "alisa-virovets",
    fullName: "Віровець Аліса Мойсеївна",
    displayName: "Аліса Віровець",
    firstName: "Аліса",
    firstNameGen: "Аліси",
    photo: "/works/alisa-virovets.jpg",
    photoAlt: "Портрет каліграфа Аліси Віровець, чорно-біле фото",
    languages: [
      { name: "Українська", sample: "З любовʼю", lang: "uk" },
      { name: "Російська", sample: "С любовью", lang: "ru" },
      { name: "Німецька", sample: "In Liebe", lang: "de" },
    ],
  },
];

export const calligrapherBySlug = (slug: string) => CALLIGRAPHERS.find((c) => c.slug === slug);
