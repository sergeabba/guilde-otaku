export async function getNativeCinemaSources(): Promise<Record<string, string>> {
  const root = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (!root) return {};

  const base = `${root}/storage/v1/object/public/guilde-cinema-native/`;

  try {
    const response = await fetch(`${base}index.json`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) return {};

    const data = await response.json();
    const sources: Record<string, string> = {};

    for (const [id, value] of Object.entries(data.videos ?? {})) {
      const item = value as { object?: string };

      if (
        /^[A-Za-z0-9_-]{10,100}$/.test(id) &&
        typeof item?.object === "string" &&
        new RegExp(`^${id}/[a-f0-9]{16}\\.mp4$`).test(item.object)
      ) {
        sources[id] = base + item.object;
      }
    }

    return sources;
  } catch {
    return {};
  }
}
