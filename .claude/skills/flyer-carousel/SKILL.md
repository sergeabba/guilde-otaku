---
name: flyer-carousel
description: Visuels promotionnels et carrousels de Guilde Otaku (méthode Flyer Carousel de Koladele Olaitan, adaptée au Creative Studio de l'administration). À charger avant de créer ou modifier une affiche, un modèle d'affiche, un carrousel (palmarès, annonce, anniversaire, Weekly...) ou le moteur d'export d'images. Point focal fort, compositions variées, portraits réels des membres, marges de sécurité, contrastes calculés, storyboard avant export.
---

# Flyer Carousel pour la Guilde

Méthode d'origine : `flyer-carousel.md` (texte intégral de Koladele Olaitan, @publikphigor,
libre d'usage, de partage et de modification ; voir `SOURCE.md`). Ce fichier-ci l'adapte.
**Ordre d'autorité : demande de l'administrateur > ce fichier > skill `unvibe` (version Guilde)
> `guilde-design` > `flyer-carousel.md`.**

## Ce qui est repris tel quel

- **Diapositive 1 = « vache violette »** : une image forte et inattendue *qui appartient au
  sujet* (le portrait du lauréat à une échelle démesurée, un trophée reconstruit dans la matière
  du grade, une case de manga qui déborde), un mot ou un chiffre énorme, une ligne courte.
  Une carte de titre plate est un échec.
- **Une idée par diapositive**, types variés d'une diapositive à l'autre (citation en bulle,
  liste, chiffre géant, avant/après, duo face à face), image alternée gauche/droite.
- **Peu de mots** (environ 25 au plus), titres 60 à 120 px, texte 36 à 50 px, rien sous 24 px
  sur une diapositive 1080 × 1350.
- **Marges de sécurité de 60 px** pour le texte et les logos ; les portraits peuvent déborder du
  bord volontairement. Rien ne se chevauche (texte sur texte, texte sur visage, texte sur logo).
- **Contraste calculé** pour chaque texte (4,5:1 ; 3:1 au-delà de 100 px), encre blanche ou noire
  choisie par le calcul (`inkOn()` de `lib/member-theme.ts`).
- **Deux portes** : storyboard (aperçu de toutes les diapositives) puis export après validation.
  Dans le studio, l'export n'est proposé qu'après l'aperçu ; rien n'est publié automatiquement.
- **Vrais mots** : noms écrits en entier, accents vérifiés, aucun cliché (« Libérez », étincelles).

## Ce qui change pour la Guilde

- **Le casting, ce sont les membres.** Toujours leurs vraies illustrations anime (ou la photo si
  la représentation « Réel » est choisie), détourées quand une version détourée existe, recadrées
  avec `animeFocus` / `photoFocus`. Jamais de mascotte générique à leur place. Les personnages
  « posent sur la diapositive ou sont coupés par le bord », jamais en vignette flottante.
- **Couleurs** : pas de fond plat imposé. Thème personnel du membre (`resolveTheme`), couleur du
  grade, or du Ballon d'Or, encre d'édition, ou fond plat vif ; dégradés et textures permis quand
  ils portent une intention (matière, aura, flamme), jamais en simple fond décoratif.
- **Polices** : celles du site (Dela Gothic One, Barlow Condensed, Barlow, Caveat), déjà chargées
  par le moteur d'export serveur.
- **Pas de ToAPIs ni d'autre service externe payant** sans accord écrit de l'administrateur.
  Aucune clé ni image privée envoyée à un tiers. Si un nouvel asset manque, rédiger un prompt de
  génération détaillé (style, cadrage, fond magenta `#FF00FF` ou transparent, tiers supérieur
  vide pour le titre) que l'administrateur produira lui-même.
- **Confidentialité** : aucun résultat non publié dans un visuel exportable ; pourcentages masqués
  par défaut ; un lauréat n'a d'affiche qu'une fois publié (règle déjà appliquée par
  `lib/awards/poster.tsx`).
- **Pied de diapositive** : marque Guilde Otaku et numéro de diapositive réel (2/7) ; « Glisse »
  sur toutes sauf la dernière. Pas de bandeau derrière.

## Moteur d'export : garder le rendu serveur

Le site rend déjà ses affiches côté serveur avec `next/og` (`lib/awards/render.ts`, polices de
`assets/fonts`) : le PNG est produit par la même description que l'aperçu, sans CORS ni police
manquante. **Ne pas le remplacer par html2canvas.** Les recommandations d'html2canvas du PDF
restent utiles pour toute capture côté navigateur :

- positionner en pixels absolus sur la grille 1080 × 1350, pas de `vw`, `vh` ni taille en `%` ;
- envelopper chaque `<svg>` dans un bloc positionné, le SVG à 100 % ;
- éviter `mix-blend-mode`, `backdrop-filter`, `filter: blur`, `clip-path` sur du texte,
  `-webkit-text-stroke`, `box-decoration-break` (Satori/next/og a des limites voisines : flexbox
  seulement, pas de `grid`, pas de `filter`) ;
- attendre `document.fonts.ready` ; images même origine ou `useCORS` ;
- toujours **afficher aussi chaque image produite** pour un appui long sur téléphone quand le
  navigateur bloque les téléchargements multiples (iOS Safari), en plus du ZIP.

Vérifier chaque fichier exporté (ouvrir le PNG, comparer à l'aperçu) avant d'annoncer.

## Collaboration

`unvibe` pour la critique et la liste de finition, `guilde-design` pour les tokens, `animate`
pour les aperçus animés du studio, `guilde-qa` pour les captures et l'ouverture des fichiers.
