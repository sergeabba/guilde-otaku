"use client";

import { useState } from "react";
import { Copy, MessageCircle, Download } from "lucide-react";
import { awardCategoryUrl, awardCategoryPath } from "../../lib/awards/share";

export default function CategoryShare({
  edition,
  category,
  title,
  compact = false
}: {
  edition: string;
  category: string;
  title: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const url = awardCategoryUrl(edition, category);

  const posterUrl = awardCategoryPath(edition, category)
    .replace(/^\/awards/, "/api/og/awards") + "?download=1";

  const text =
    `${title} — Guilde Otaku Awards\nDécouvrez les nominations :\n${url}`;

  const whatsapp =
    `https://wa.me/?text=${encodeURIComponent(text)}`;

  const className = compact ? "am-btn" : "aw-category-share-btn";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copie ce lien :", url);
    }
  }

  return (
    <div className="aw-category-share">
      <button
        type="button"
        className={className}
        onClick={() => void copy()}
        aria-label={copied ? "Lien copié" : "Copier le lien"}
        title={copied ? "Lien copié" : "Copier le lien"}
      >
        <Copy size={16} />
        {!compact && <span>{copied ? "Lien copié ✓" : "Copier le lien"}</span>}
      </button>

      <a
        className={className}
        href={whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Partager sur WhatsApp"
        title="Partager sur WhatsApp"
      >
        <MessageCircle size={16} />
        {!compact && <span>WhatsApp</span>}
      </a>

      <a
        className={className}
        href={posterUrl}
        download
        title="Télécharger l'affiche complète"
        aria-label="Télécharger l'affiche complète"
      >
        <Download size={16} />
        {!compact && <span>Affiche complète (PNG)</span>}
      </a>
    </div>
  );
}
