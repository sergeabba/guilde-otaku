import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AwardsPage from "../../page";
import { publicCategoryShare } from "../../../../lib/awards/share-server";
import {
  AWARDS_ORIGIN,
  awardCategoryUrl
} from "../../../../lib/awards/share";

type Props = {
  params: Promise<{
    edition: string;
    category: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: Props): Promise<Metadata> {
  const { edition, category } = await params;
  const result = await publicCategoryShare(edition, category);

  if (!result) {
    return {
      title: "Catégorie indisponible",
      robots: { index: false, follow: false }
    };
  }

  const c = result.category;
  const year = result.edition.year;

  const title = `${c.title} ${year} | Guilde Otaku Awards`;

  const description =
    c.description?.trim().slice(0, 200) ||
    `Découvrez les nominations de la catégorie ${c.title}.`;

  const url = awardCategoryUrl(result.edition.slug, c.slug);

  const image =
    `${AWARDS_ORIGIN}/api/og/awards/` +
    `${encodeURIComponent(edition)}/${encodeURIComponent(category)}` +
    `?v=${result.version}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "Guilde Otaku Awards",
      title,
      description,
      url,
      images: [{
        url: image,
        width: 1200,
        height: 630,
        alt: `${c.title} — Nominations ${year}`
      }]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image]
    }
  };
}

export default async function CategoryPage({ params }: Props) {
  const { edition, category } = await params;
  const result = await publicCategoryShare(edition, category);

  if (!result) notFound();

  return (
    <AwardsPage
      searchParams={Promise.resolve({
        edition: result.edition.slug
      })}
    />
  );
}
