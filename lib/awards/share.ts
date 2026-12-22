export const AWARDS_ORIGIN = "https://guilde-otaku.vercel.app";

export function awardCategoryPath(edition: string, category: string) {
  const segment = edition.replace(/^awards-(\d{4})$/, "$1");
  return `/awards/${encodeURIComponent(segment)}/${encodeURIComponent(category)}`;
}

export function awardCategoryUrl(edition: string, category: string) {
  return AWARDS_ORIGIN + awardCategoryPath(edition, category);
}

export function awardEditionSlug(segment: string) {
  return /^\d{4}$/.test(segment) ? `awards-${segment}` : segment;
}
