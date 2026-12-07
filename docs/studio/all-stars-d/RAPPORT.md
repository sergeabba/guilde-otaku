# ALL STARS D : Character Universe, rapport

Prototype : `/studio/all-stars?v=d` (carte seule : `/studio/all-stars/carte?v=d&m=<id>`,
`&face=real` pour le portrait réel). Visible en développement et sur l'aperçu Vercel protégé
de la branche, jamais sur le site public (`gate.ts`). Aucune donnée modifiée, aucune
migration lancée, `DESIGN.md` inchangé.

Documents : `DIRECTION.md` (signature, mondes, typographie, compositions retenues),
`esquisses-1.jpg` et `esquisses-2.jpg` (trois compositions par écran, la retenue encadrée),
`design/references/all-stars/ANALYSIS-D.md` (qualités des anciennes versions, leçons des
dix jeux, test des polices), `_planches/moodboard-d.jpg` (hors Git).

## Ce qui a été fait

| Écran | Contenu |
| --- | --- |
| Accueil | Vedette de la semaine sur son monde (fenêtre de matière, tirage réel incliné, banderole, grade, accroche), distribution en bas, mosaïque de huit rubriques habitées par leur hôte, chacune avec sa paire de couleurs et son motif (grille, trame Wanted, maillot, pixels, éclair VS, dos de livres, confettis, pellicule). Hebdo n°, date, nombre de membres, Générique du jour, bascule Anime / Réel. QG retiré. Deux temps tactiles conservés. |
| Annuaire | Roster continu : chaque monde s'ouvre par une case-bannière (emblème, rōmaji, génération, matière, logo de l'anime du grade, effectif), puis les cases des membres (N°, nom, distinctions, logo de l'œuvre d'origine en filigrane, motif du monde). Panneau du personnage choisi. |
| Personnage | Ordinateur : plaque N°, grade, gemmes à gauche ; personnage au centre dans sa fenêtre de matière sur son monde, banderole, tirage réel ; accroche, coup spécial, bankai, territoire, palmarès à droite. Mobile composé à part : illustration sur 66 % de l'écran, banderole, puis plaque, grade, gemmes, logos, puis cartes de pouvoir en défilement horizontal. |
| Fiche | Databook en double page : onglet de grade, en-têtes courants, folios, figures anime et réelle légendées, encadrés numérotés (identité, capacités en barres, techniques, biographie justifiée avec lettrine, palmarès, séries favorites), logos. Encre + une couleur. |
| Carte | 1080 x 1350, chrome constant (plaque N° et romain, gemme d'emblème, banderole, grade, gemmes, coup spécial, logos légendés, distinctions, pied Guilde Otaku · N° · anniversaire · pays · matière, comme l’ancienne carte), bord bicolore du monde, cadre de matière. Les grades de prestige ont l'illustration sur toute la carte et un filet de matière. Portrait réel en tirage incliné, ou mode Réel. |
| Planche | Page de manga en encre + une couleur : grande case avec bulle (accroche réelle) et cartouche, case réelle, fiche de combat sur trame, case du pouvoir en rayons avec onomatopée (nom réel du coup). |

Captures : `<id>-ordi-<face>-<écran>.jpg`, `<id>-mobile-<face>-<écran>.jpg`,
`carte-<id>.jpg`, `carte-<id>-reel.jpg`, `collection-cartes.jpg` (les douze cartes), `comparaison-carte-leyna.jpg` (ancienne carte de mage à gauche, D à droite). Membres testés : Dr Leyna-Chloé (Monarque),
Craig Ryan (Fondateur), Godwin, Lizzy, Traicy (New G dorée), Saske Kun (Ordre Céleste, sans
détourage), Christoff (Vieux Briscard), Junior MG (Futurs Espoirs, sans détourage),
NEVERHOOD (Fantôme, sans détourage), Don Sergio (Monarque).

## Données vérifiées

- N° = identifiant du membre partout (Leyna N°003, chiffre romain III). Les captures
  A / B / C de `docs/studio/all-stars/` montrent encore l'ancien N° (position dans la liste) :
  elles datent d'avant la correction.
- Logos : « Personnage tiré de » = œuvre d'origine (`series`), « Anime du grade » =
  `rankLogos`. Matières = `lib/guilde-materials.ts`.
- Textes affichés tels quels, coquilles comprises (« Stun l'adversaire » chez Craig) : rien
  n'a été corrigé dans les fiches.

## Audit artistique

Jugé sur les captures, pas sur l'absence de défauts techniques.

**Réussi**
- Chaque grade se reconnaît avant de lire : la série de dix cartes (`carte-*.jpg`) montre
  dix objets différents d'une même collection, ce qui manquait à A, B et C.
- Les palettes sont complémentaires (or et cramoisi, rose et jade, sarcelle et orange,
  violet et cyan) : fini le noir et blanc plus une couleur.
- La carte retrouve les objets de l'ancienne carte Leyna (plaque, romain, médaillon,
  encadré du coup spécial, logos légendés, pied daté) sans or médiéval.
- La vue Personnage montre personnage, N°, grade, stats, logos et pouvoirs dans le premier
  écran, sur ordinateur comme sur téléphone.
- La fiche se lit comme un guide officiel et reste confortable.

**Limites honnêtes**
- Huit détourages sur dix sont des bustes coupés en haut (et souvent sur les côtés) : ils
  ne peuvent pas « sortir du cadre ». D les présente dans une fenêtre de matière sur leur
  monde ; l'aura plate et l'écho de silhouette ne se voient pleinement que sur un détourage
  entier (Don Sergio). Des détourages en pied changeraient le niveau de toute la DA.
- La mosaïque répète des hôtes (Craig Ryan, Godwin, Leyna) parce que le prototype n'a que
  dix membres ; avec les 49 membres, chaque case aurait son propre visage.
- Sur téléphone, les libellés des petites cases passent en petit corps pour tenir
  (« Anniversaires »).
- La planche est un exemple d'une page ; le découpage et le lettrage restent plus simples
  que ceux de la planche du lot B.
- Pokémon Masters EX n'a pas pu être observé (erreur 500, CDN non autorisé).

## Vérifications

- `tsc` : aucune erreur. `eslint app/studio/all-stars` : 0 erreur (avertissements `<img>`
  identiques aux lots A/B/C). `romaji:lint` : aucune écriture japonaise.
- Deux temps tactiles : premier appui = aperçu, second = ouverture, un glissé ne
  sélectionne rien ; focus clavier et survol souris prévisualisent.
- Aucun défilement horizontal à 320 et 390 px ; aucune erreur JavaScript.
- Mouvement réduit : seules les opacités changent.

## À valider

1. La direction D dans son ensemble (mondes, aura, banderole, gemmes, fenêtre de matière).
2. La carte : chrome constant + matière et bord bicolore par grade, illustration étendue
   pour le prestige.
3. La fiche databook.
4. Ensuite seulement : port du moteur d'export, réécriture de `DESIGN.md`, déclinaison
   aux autres rubriques.
