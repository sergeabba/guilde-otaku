# Studio de téléchargement : fichiers de recette

Générés par `/api/export/member` (même moteur que l'aperçu du studio et que `/api/card/member`).

| Fichier | Représentation | Format |
| --- | --- | --- |
| `leyna-carte-publication.png` | Carte de collection | Publication 1080 × 1350, PNG |
| `craig-personnage-wallpaper-hd.jpg` | Personnage (écran de statut) | Wallpaper 3840 × 2160 (HD ×2), JPEG |
| `leyna-fiche-a4.pdf` | Fiche (dossier de mage) | A4, 2 pages, 300 ppp |
| `leyna-avant-apres.jpg` | Ancienne carte (production) à gauche, nouvelle à droite | Planche de comparaison |
| `cartes-quatre-membres.jpg` | Cartes de Leyna, Don Sergio, Oxance, NEVERHOOD (Réel) | Planche de comparaison |

## Cause du portrait remplacé par « ? »

L'ancienne carte téléchargeait ses propres images en HTTP (`/_next/image` puis `/photos/...`)
depuis le serveur. Sur l'aperçu Vercel protégé, ces appels reçoivent la page de connexion au lieu
de l'image : le portrait devenait « ? » (tous les membres dont l'image est dans `public/`, et les
logos). Les exports lisent désormais les fichiers sur le disque (`lib/export/assets.ts`, joints aux
fonctions par `outputFileTracingIncludes`) et un portrait présent dans les données qui ne se charge
pas fait échouer l'export avec une erreur qui nomme l'image, au lieu de produire un fichier incomplet.

## Vérification automatique

`npm run export:audit -- --origin=http://localhost:3000 --formats=post,story,wall,a4`
génère chaque représentation de chaque membre public et signale toute ressource manquante.
