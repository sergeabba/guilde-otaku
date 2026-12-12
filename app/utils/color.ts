/** Couleur de texte lisible ("#111" ou "#fff") posée sur un aplat `hex`. */
export function onColor(hex: string): "#111" | "#fff" {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#111";
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // Encre au plus fort contraste (WCAG) : #111 (L = 0,0056) ou #fff. L'ancien seuil fixe
  // (0,26) donnait du blanc sur les teintes moyennes, ex. #0d9488 : 3,7:1 au lieu de 5,1:1.
  const withDark = (L + 0.05) / (0.0056 + 0.05);
  const withLight = 1.05 / (L + 0.05);
  return withDark >= withLight ? "#111" : "#fff";
}
