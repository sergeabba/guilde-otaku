/**
 * Compare le chemin Storage exact apres decodage de l URL.
 * Ne permet ni correspondance partielle ni acces arbitraire.
 */
export function voiceLinkMatches(
  linkUrl: string | null | undefined,
  path: string,
): boolean {
  if (!linkUrl || !path) return false;

  try {
    const url = new URL(linkUrl, "https://awards.invalid");

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return false;
    }

    if (url.pathname !== "/api/awards/voice") {
      return false;
    }

    return url.searchParams.getAll("path").length === 1
      && url.searchParams.get("path") === path;
  } catch {
    return false;
  }
}
