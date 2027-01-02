import { ImageResponse } from "next/og";
import sharp from "sharp";
import { publicCategoryShare } from "../../../../../../lib/awards/share-server";
import { awardsMembers } from "../../../../../../lib/awards/members";
import { AWARDS_ORIGIN } from "../../../../../../lib/awards/share";
import { flatten } from "../../../../../../lib/og/flatten";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Limiter les images aux hébergeurs de médias autorisés.
function safeImage(source: string) {
  try {
    const url = new URL(source, AWARDS_ORIGIN);

    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;

    const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (
      supabase &&
      url.origin === new URL(supabase).origin &&
      url.pathname.startsWith("/storage/v1/object/public/")
    ) {
      return url;
    }

    if (url.origin === AWARDS_ORIGIN) {
      if (url.pathname === "/api/works/cover") return url;
      if (url.pathname.startsWith("/api/")) return null;
      if (url.pathname.startsWith("/admin")) return null;
      if (url.pathname.startsWith("/awards")) return null;
      return url;
    }

    const allowed = new Set([
      "image.tmdb.org",
      "uploads.mangadex.org",
      "cdn.myanimelist.net",
      "s4.anilist.co",
      "i.imgur.com"
    ]);

    return allowed.has(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

async function imageData(source?: string | null) {
  if (!source) return null;

  const url = safeImage(source);
  if (!url) return null;

  try {
    const response = await fetch(url.href, {
      redirect: "error",
      signal: AbortSignal.timeout(4500)
    });

    if (!response.ok || !response.body) return null;

    const type = response.headers.get("content-type") || "";

    if (!type.startsWith("image/")) return null;

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;
      if (!value) continue;

      total += value.length;

      if (total > 8 * 1024 * 1024) {
        await reader.cancel();
        return null;
      }

      chunks.push(value);
    }

    const converted = await sharp(
      Buffer.concat(chunks),
      { limitInputPixels: 25000000 }
    )
      .rotate()
      .resize(300, 320, { fit: "cover" })
      .jpeg({ quality: 83 })
      .toBuffer();

    return "data:image/jpeg;base64," +
      converted.toString("base64");

  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      edition: string;
      category: string;
    }>;
  }
) {
  const { edition, category } = await context.params;

  const result = await publicCategoryShare(edition, category);

  if (!result) {
    return new Response("Catégorie indisponible", {
      status: 404
    });
  }

  const c = result.category;
  const year = result.edition.year;

  const members = await awardsMembers().catch(() => []);
  const byId = new Map(members.map(m => [m.id, m]));

  const nominees = c.nominees ?? [];

  // FULL_CATEGORY_POSTER_V6
  const download = new URL(_request.url)
    .searchParams.get("download") === "1";

  const selected = download
    ? nominees
    : nominees.slice(0, 5);

  // Cinq candidatures représentées, quel que soit le nombre
  // de nominations dans la catégorie.
  const cards: {
    title: string;
    images: (string | null)[];
  }[] = [];

  for (let offset = 0; offset < selected.length; offset += 8) {
    const chunk = selected.slice(offset, offset + 8);

    const ready = await Promise.all(
      chunk.map(async nominee => {
        const sources = nominee.imageUrl
          ? [nominee.imageUrl]
          : nominee.memberIds.slice(0, 2).map(id => {
              const m = byId.get(id);
              return m?.anime || m?.real || null;
            });

        const images = await Promise.all(
          sources.map(source => imageData(source))
        );

        return {
          title: nominee.title,
          images
        };
      })
    );

    cards.push(...ready);
  }

  if (download) {
    const columns = cards.length <= 2
      ? 2
      : cards.length <= 6
        ? 3
        : 4;

    const rows = Array.from(
      { length: Math.ceil(cards.length / columns) },
      (_, index) => cards.slice(
        index * columns,
        index * columns + columns
      )
    );

    const width = 1080;
    const gap = 14;

    const tileWidth = Math.floor(
      (992 - (columns - 1) * gap) / columns
    );

    const imageHeight = columns === 2
      ? 390
      : columns === 3
        ? 305
        : 230;

    const titleHeight = 82;
    const tileHeight = imageHeight + titleHeight + 4;

    const height = Math.max(
      1350,
      88 + 250 + rows.length * (tileHeight + gap) + 90
    );

    return new ImageResponse(
      flatten(
        <div style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: 36,
          border: "8px solid #d4ae56",
          background: "#111017",
          color: "#f6f1e5"
        }}>

          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: 230,
            gap: 14
          }}>

            <div style={{
              display: "flex",
              color: "#d4ae56",
              fontSize: 25,
              fontWeight: 800,
              letterSpacing: 3
            }}>
              GUILDE OTAKU AWARDS {year}
            </div>

            <div style={{
              display: "flex",
              textAlign: "center",
              fontSize: c.title.length > 40 ? 40 : 58,
              fontWeight: 800,
              color: "#f6f1e5",
              textTransform: "uppercase"
            }}>
              {c.title}
            </div>

            <div style={{
              display: "flex",
              fontSize: 20,
              color: "#d4ae56"
            }}>
              NOMINATIONS OFFICIELLES
            </div>

            <div style={{
              display: "flex",
              width: "100%",
              height: 3,
              background: "#d4ae56"
            }} />

          </div>

          <div style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            justifyContent: "center",
            gap
          }}>

            {rows.length ? rows.map((row, rowIndex) => (
              <div key={rowIndex} style={{
                display: "flex",
                justifyContent: "center",
                gap
              }}>

                {row.map((card, index) => (
                  <div key={index} style={{
                    display: "flex",
                    flexDirection: "column",
                    width: tileWidth,
                    height: tileHeight,
                    border: "2px solid #d4ae56",
                    background: "#25212c"
                  }}>

                    <div style={{
                      display: "flex",
                      height: imageHeight,
                      background: "#2e2737"
                    }}>

                      {card.images.some(Boolean) ? (
                        card.images.map((image, i) => (
                          image ? (
                            <img
                              key={i}
                              src={image}
                              width={Math.floor(
                                (tileWidth - 4) /
                                card.images.length
                              )}
                              height={imageHeight}
                              style={{ objectFit: "cover" }}
                            />
                          ) : (
                            <div key={i} style={{
                              display: "flex",
                              flex: 1,
                              justifyContent: "center",
                              alignItems: "center",
                              fontSize: 30,
                              color: "#d4ae56"
                            }}>—</div>
                          )
                        ))
                      ) : (
                        <div style={{
                          display: "flex",
                          flex: 1,
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 76,
                          fontWeight: 800,
                          color: "#d4ae56"
                        }}>
                          {Array.from(card.title)
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>
                      )}

                    </div>

                    <div style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      height: titleHeight,
                      padding: 9,
                      textAlign: "center",
                      background: "#efe9d8",
                      color: "#17141c",
                      fontWeight: 800,
                      fontSize: card.title.length > 45
                        ? 16
                        : card.title.length > 25
                          ? 19
                          : 23
                    }}>
                      {card.title}
                    </div>

                  </div>
                ))}

              </div>
            )) : (
              <div style={{
                display: "flex",
                justifyContent: "center",
                fontSize: 36,
                color: "#d4ae56"
              }}>
                Candidatures à venir
              </div>
            )}

          </div>

          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: 80,
            gap: 10
          }}>

            <div style={{
              display: "flex",
              color: "#d4ae56",
              fontSize: 24,
              fontWeight: 800
            }}>
              {nominees.length} NOMMÉ(S)
            </div>

            <div style={{
              display: "flex",
              color: "#e7dcc2",
              fontSize: 16,
              letterSpacing: 2
            }}>
              GUILDE-OTAKU.VERCEL.APP
            </div>

          </div>
        </div>
      ),
      {
        width,
        height,
        headers: {
          "Content-Disposition":
            `attachment; filename="awards-${year}-${category}.png"`,
          "Cache-Control": "no-store"
        }
      }
    );
  }

  const remaining = Math.max(0, nominees.length - cards.length);

  const cardWidth = Math.min(
    250,
    Math.floor(1100 / Math.max(1, cards.length)) - 12
  );

  return new ImageResponse(
    flatten(
      <div style={{
        display: "flex",
        width: "100%",
        height: "100%",
        flexDirection: "column",
        background: "#111017",
        color: "#f6f1e5",
        padding: "36px 48px",
        border: "10px solid #d4ae56"
      }}>

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          color: "#d4ae56",
          fontSize: 22,
          letterSpacing: 3,
          fontWeight: 700
        }}>
          <span>GUILDE OTAKU AWARDS</span>
          <span>{year}</span>
        </div>

        <div style={{
          display: "flex",
          fontSize: c.title.length > 38 ? 39 : 54,
          fontWeight: 800,
          lineHeight: 1.1,
          marginTop: 18,
          marginBottom: 20,
          textTransform: "uppercase"
        }}>
          {c.title}
        </div>

        <div style={{
          display: "flex",
          height: 3,
          background: "#d4ae56",
          width: "100%"
        }} />

        <div style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 12
        }}>

          {cards.length ? cards.map((card, index) => (
            <div key={index} style={{
              display: "flex",
              width: cardWidth,
              flexDirection: "column",
              border: "2px solid #d4ae56",
              background: "#211f29"
            }}>

              <div style={{
                display: "flex",
                height: 222,
                background: "#292530"
              }}>

                {card.images.some(Boolean) ? (
                  card.images.map((image, i) => (
                    image ? (
                      <img
                        key={i}
                        src={image}
                        width={Math.floor(
                          (cardWidth - 4) / card.images.length
                        )}
                        height={222}
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      <div key={i} style={{
                        display: "flex",
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 28
                      }}>—</div>
                    )
                  ))
                ) : (
                  <div style={{
                    display: "flex",
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 64,
                    color: "#d4ae56",
                    fontWeight: 800
                  }}>
                    {Array.from(card.title).slice(0, 2).join("").toUpperCase()}
                  </div>
                )}

              </div>

              <div style={{
                display: "flex",
                minHeight: 66,
                alignItems: "center",
                padding: 10,
                background: "#efe9d8",
                color: "#17141c",
                fontSize: card.title.length > 24 ? 15 : 20,
                fontWeight: 800
              }}>
                {card.title}
              </div>

            </div>
          )) : (
            <div style={{
              display: "flex",
              fontSize: 34,
              color: "#d4ae56",
              fontWeight: 700
            }}>
              {c.nominees?.length === 0
                ? "Candidatures à venir"
                : "Découvrez cette distinction"}
            </div>
          )}

        </div>

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          color: "#d4ae56",
          fontSize: 20,
          fontWeight: 700
        }}>
          <span>
            {nominees.length
              ? `${nominees.length} NOMMÉ(S)${remaining ? ` · +${remaining} SUR LE SITE` : ""}`
              : "ÉDITION OFFICIELLE"
            }
          </span>

          <span>GUILDE-OTAKU.VERCEL.APP</span>
        </div>

      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300"
      }
    }
  );
}
