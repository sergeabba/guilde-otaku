// Verrou partagé des fenêtres plein écran (aperçu rapide, studio de téléchargement, menus).
//
// - `html.gk-overlay` (sauf `hideFloats: false`, ex. le menu qui vit dans la barre) tant qu'au moins une fenêtre est ouverte : les éléments flottants du site
//   (retour en haut, lecteur réduit, barre d'onglets mobile) se masquent le temps de la fenêtre,
//   sans être supprimés.
// - `fixed: true` (fenêtres qui couvrent tout l'écran) : le fond est figé en `position: fixed`
//   à sa position de lecture. C'est la seule méthode fiable sur Safari iOS, où `overflow: hidden`
//   sur le body laisse encore défiler la page derrière. La position est rendue à la fermeture.
// Les fenêtres peuvent s'empiler (studio ouvert depuis l'aperçu) : un compteur garde l'état.

let count = 0;
let fixedCount = 0;
let savedY = 0;
const saved: { position: string; top: string; width: string; overflow: string } = { position: "", top: "", width: "", overflow: "" };

export function lockOverlay({ fixed = false, hideFloats = true }: { fixed?: boolean; hideFloats?: boolean } = {}): () => void {
  if (typeof document === "undefined") return () => {};
  const html = document.documentElement, body = document.body;
  if (hideFloats) { count++; html.classList.add("gk-overlay"); }
  if (fixed) {
    if (fixedCount++ === 0) {
      savedY = window.scrollY;
      Object.assign(saved, { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow });
      body.style.position = "fixed";
      body.style.top = `-${savedY}px`;
      body.style.width = "100%";
      body.style.overflow = "hidden";
    }
  } else if (fixedCount === 0) {
    body.style.overflow = "hidden";
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (hideFloats) count = Math.max(0, count - 1);
    if (fixed) {
      fixedCount = Math.max(0, fixedCount - 1);
      if (fixedCount === 0) {
        Object.assign(body.style, saved);
        window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
      }
    }
    if (count === 0) html.classList.remove("gk-overlay");
    if (!fixed && fixedCount === 0) body.style.overflow = saved.overflow;
  };
}
