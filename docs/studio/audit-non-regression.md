# Audit de non-régression de la refonte (décembre 2026)

Référence « avant » : commit `b1ac318` (base commune avec `main`, juste avant la Phase 0).

## 1. Logos des œuvres d'origine : cause et correction

**Associations** : `data/portrait-series.json`, créé avant la refonte (commits 7ebcc7b et
2f729d0), 40 membres identifiés, plus la série choisie dans l'admin (`extras.animeSeries`),
prioritaire. Aucune déduction à partir des portraits. Exemples demandés vérifiés contre la
base (lecture seule) :

| Membre | id | Œuvre d'origine |
| --- | --- | --- |
| Don Sergio | 4 | Tokyo Revengers |
| Lizzy | 61 | Fairy Tail |
| Traicy | 40 | Fairy Tail |
| Roys | 5 | Fullmetal Alchemist : Brotherhood |
| Gabriel « Gabibou » | 6 | Naruto Shippuden (ajouté : aucune association n'existait ; donné par toi) |
| Craig Ryan | 1 | Gintama |
| Mike Artefact | 8 | My Hero Academia |
| Remy | 18 | Fullmetal Alchemist : Brotherhood |

**Pourquoi ils avaient disparu**
- La refonte a remplacé l'en-tête de la fiche (qui affichait le logo de l'œuvre) par trois
  nouvelles vues : Personnage n'affichait que l'emblème du grade, Fiche que le logo de
  l'anime du grade, Planche aucun logo. L'aperçu rapide mélangeait œuvre et grade dans un
  seul emplacement.
- Les logos dépendaient uniquement de l'API TMDB : sans clé (préversions, panne), on
  retombait sur le logo du grade.

**Correction**
- Copie locale des 26 logos (`public/series-logos/tv-<id>.png`, PNG transparents, marges
  vides rognées, 800 px de large au plus, proportions d'origine), manifeste
  `data/series-logos.json`. Récupérés via l'API de production du site puis TMDB (taille
  originale). `/api/series-logo` sert la copie locale en priorité ; TMDB reste le
  secours pour une série choisie dans l'admin et sans copie.
- Composant commun `app/components/member/Insignes.tsx` qui distingue les trois marques :
  1. **Logo de l'œuvre d'origine** (« Personnage tiré de ») ;
  2. **Logo de l'anime associé au grade** (`rankLogos`) ;
  3. **Emblème original du grade** (glyphe de la Guilde, `RANK_GLYPHS`).
- Présents dans : vue Personnage, vue Fiche (champ « Œuvre d'origine du personnage », logo
  en cartouche encre pour les logos blancs sur parchemin), vue Planche (cartouche de titre
  de la case d'ouverture), aperçu rapide, carte téléchargeable, planche téléchargeable,
  aperçu de partage (1200 × 630).
- Tests : `tests/series-logo.test.ts` vérifie les huit exemples et la présence d'une copie
  locale pour chaque série de la liste.

**Limites connues**
- JoJo's Bizarre Adventure : le meilleur logo TMDB ne fait que 298 px de large (net jusqu'à
  environ 70 px de haut, ce qui couvre tous les usages actuels).
- L'Attaque des Titans et Hunter x Hunter : les logos officiels contiennent un petit
  sous-titre en japonais (partie du logo, pas du texte du site).
- Gabriel : référence « Naruto Shippuden » (la seule série Naruto déjà dans le projet) ;
  modifiable dans l'admin (champ série du portrait) si tu veux le logo « Naruto » d'origine.

## 2. Audit des autres éléments

Méthode : comparaison des routes et fichiers avec `b1ac318`, puis matrice de présence des
données réelles du membre 4 (toutes ses informations remplies) dans le navigateur, sur les
trois vues et l'aperçu rapide.

- Routes et fichiers : aucune page, route d'API ni composant supprimé.
- Fiche membre : nom, alias, grade, rōmaji, pays, anniversaire, bio, statistiques, coup
  spécial, bankai, territoire, distinctions, œuvres préférées (avec fiche détaillée et
  bande-annonce), extraits vidéo, musique, partage, téléchargement, membre suivant, bascule
  Anime/Réel : tous présents dans au moins une vue, presque tous dans les trois.
  La vue Personnage n'a pas de bouton « Télécharger » propre : le téléchargement passe par
  « Partager » (feuille de partage), comme avant pour cette fonction.
- Aperçu rapide : mêmes informations que l'ancien aperçu (portraits, grade, pays,
  anniversaire, bio, palmarès, œuvres, musique, partage, lien vers la fiche). Il n'a jamais
  montré les statistiques ni les pouvoirs.
- Accueil : chiffres (membres, grades, pays), accès à l'annuaire et à la Chronique du Bash
  conservés dans le grand menu. **Disparu puis rétabli** : les particules de la saison
  (pétales, feuilles, flocons qui s'écartent sous le doigt, `CoverFx`), qui n'existaient
  que dans l'ancienne couverture ; elles sont de retour derrière le grand menu.
- Teams, administration des équipes : utilisaient déjà le logo de l'œuvre ; ils profitent
  maintenant de la copie locale.

Captures : `captures-v5/logos-*.png`.
