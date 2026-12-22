import { cache } from "react";
import { createHash } from "node:crypto";
import { publicAwards } from "./server";
import { awardEditionSlug } from "./share";

export const publicCategoryShare = cache(async (
  edition: string,
  category: string
) => {
  if (!/^[a-z0-9-]{1,80}$/.test(edition)) return null;
  if (!/^[a-z0-9-]{1,100}$/.test(category)) return null;

  const slug = awardEditionSlug(edition);
  const data = await publicAwards(slug);

  if (!data.edition || data.edition.slug !== slug) return null;

  const c = data.categories.find(item => item.slug === category);

  if (!c) return null;

  const version = createHash("sha256")
    .update(JSON.stringify([
      c.title,
      c.description,
      c.nominees
    ]))
    .digest("hex")
    .slice(0, 12);

  return {
    edition: data.edition,
    category: c,
    version
  };
});
