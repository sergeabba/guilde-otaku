---
name: unvibe
description: Critique artistique permanente de Guilde Otaku (méthode Unvibe de Koladele Olaitan, adaptée à l'identité anime, manga et JRPG du site). À charger avant de créer, retravailler ou relire une page, un composant, une affiche ou un studio, et pour tout « audit artistique » : règles anti-gabarit IA, contrastes calculés, hiérarchie, typographie, états, cibles tactiles, liste de finition. guilde-design reste la source des tokens ; ce skill dit quoi retirer et comment vérifier.
---

# Unvibe pour la Guilde

Méthode d'origine : `unvibe.md` (texte intégral de Koladele Olaitan, @publikphigor, libre
d'usage, de partage et de modification ; voir `SOURCE.md`). Ce fichier-ci adapte la méthode au
site. **En cas de conflit : demande de l'administrateur > ce fichier > `guilde-design` / DESIGN.md
> `unvibe.md`.** La Guilde ne doit jamais devenir minimaliste, corporate ou institutionnelle.

## Deux modes

- **Construction** : avant de coder, écrire la définition de la qualité de la rubrique (tableau
  ci-dessous), lister ce que la page doit faire, choisir la composition d'après le sujet.
- **Audit** : captures réelles à 390 et 1440 px (skill `guilde-qa`), puis la recherche de code
  d'`unvibe.md` (section *Audit mode*), puis la liste de finition. Chaque défaut est rapporté
  `page · composant · problème · règle · correction proposée · correction faite`. Ne pas se
  limiter au grep : juger la composition sur la capture (test du plissement d'yeux).

## Définitions de la qualité (arbitrent les décisions)

| Rubrique | Une interface réussie, c'est |
| --- | --- |
| Accueil | une introduction vivante à une communauté anime, où les membres incarnent les rubriques |
| Annuaire | une sélection de personnages où l'on reconnaît chaque mage d'un coup d'œil et où l'on trouve quelqu'un en deux gestes |
| Fiches membres | une présentation de personnage de jeu vidéo japonais, personnalisée par son portrait, ses couleurs et sa musique |
| Databook | un livre de données officiel qu'on lit comme un guide de jeu, chiffres réels seulement |
| Planche manga | une vraie page de manga, avec découpage, lettrage et lecture dans l'ordre |
| Cartes de collection | un objet qu'on a envie de garder : matière du grade, portrait lisible, aucune donnée inventée |
| Otaku mis à l'honneur | une une de magazine consacrée à une personne, pas une fiche de plus |
| Affinités | une carte des liens déclarés, lisible sans deviner, sans relation inventée |
| Awards | une cérémonie annuelle spectaculaire, prestigieuse, humoristique et fidèle à l'histoire de la communauté |
| Hall of Fame | une collection d'ouvrages commémoratifs racontant l'histoire de la Guilde |
| Mode cérémonie | une régie de spectacle que l'animateur pilote sans hésiter, révélations maîtrisées |
| Futilités | une exposition artistique dans laquelle les illustrations sont les vedettes |
| Bibliothèque musicale | une discothèque de la Guilde où l'on trouve et lance un thème en un geste |
| Lecteur flottant | un compagnon discret qui ne cache jamais le contenu et ne relance jamais le son sans accord |
| Administration | un espace simple et efficace pour personnaliser toute l'expérience sans toucher au code |
| Studios de téléchargement et Creative Studio | un atelier de graphiste anime : l'export est identique à l'aperçu |

## Les 11 règles, version Guilde

1. **Pastilles à points médians** : interdites pour des métadonnées. Une phrase, une légende ou
   une ligne de tableau. (Les `gk-chip` de filtre restent : ce sont des commandes, pas des métadonnées.)
2. **Surtitres** : pas de petite capitale espacée au-dessus de chaque titre. Exception assumée :
   le rōmaji de `RomajiLabel` quand il porte un sens (nom japonais de la rubrique), une fois par écran.
3. **Mise en valeur** : une seule idée propre à la Guilde (lame, phylactère, tampon hanko, trait
   manuscrit Caveat). Pas de surligneur jaune générique.
4. **Bordures latérales épaisses** : interdites sur cartes, citations et alertes. Exception : le
   repère couleur d'édition des volumes du Hall et des lignées (il porte l'année).
5. **Lignes** : seulement quand elles servent (tableaux, palmarès, index, formulaires).
6. **Polices** : celles du site seulement (Dela Gothic One, Barlow Condensed, Barlow, Caveat,
   auto-hébergées). Aucune police de la liste noire d'`unvibe.md`.
7. **Couleurs** : *exception Guilde*. La règle « palettes froides, pas de beige ni d'ambre » ne
   s'applique pas : les couleurs chaudes des personnages, l'or du Ballon d'Or (`--gk-gold`,
   `--aw-or`), le papier (`--gk-paper`), les couleurs historiques des grades et les thèmes
   personnels sont l'identité du site. Ce qui reste obligatoire : **chaque paire texte/fond
   calculée** (4,5:1 texte, 3:1 grand texte et éléments d'interface), via `contrast()` /
   `inkOn()` de `lib/member-theme.ts` ou le script de la skill `guilde-qa`.
8. **Dégradés** : *exception Guilde* pour les effets qui ont une intention (flammes, glace, magie,
   énergie, aura d'ambiance, révélation de cérémonie, matière des cartes, lumière de reliure du
   Hall). Interdits : dégradé de fond décoratif, texte en dégradé, bouton violet-bleu, halo flou
   autour des cartes, « blob » lumineux sans rôle.
9. **Mouvement** : interface ordinaire 150 à 400 ms, 16 px maximum, opacité et transformation,
   sans rebond. Événementiel (cérémonie, révélation, ouverture d'un volume, scène de pouvoir,
   ambiance de fiche) : plus spectaculaire, mais interruptible, jamais bloquant, et coupé ou fixé
   avec `prefers-reduced-motion` ou le réglage « fixe ». Skills `animate`, `choreograph`,
   `review-animations`.
10. **Numéros décoratifs** : interdits. Autorisés quand ils sont réels : numéro de membre (N°),
    numéro de distinction dans un volume, folio, ordre de passage de la cérémonie.
11. **Couleur principale** : l'accent du grade ou du thème personnel marque l'action ou l'idée
    principale de l'écran, pas tous les titres, icônes et bordures.

## Toujours vrai (repris d'`unvibe.md`, sans exception)

- Pas de gabarit IA : héros centré à deux boutons, rangée « ils nous font confiance », trois
  cartes à icône identiques, émojis en icônes, étincelles, verre dépoli, ombres floues partout.
- Pas de texte machine (« Découvrez », « Libérez », « Une expérience unique », slogans en trois
  temps, autocongratulation). Verbes qui nomment le résultat sur les boutons.
- Hiérarchie : un seul point d'ancrage par écran ; varier échelles et compositions ; pas de grille
  de cartes toutes de la même taille quand le contenu n'est pas homogène.
- États : chargement (squelette `gk-skel`), vide, erreur à côté du champ, navigation (où suis-je,
  retour visible, `aria-current`). Page 404 et pied de page soignés comme le reste.
- Contrôles : cibles de 44 × 44 px au téléphone, survol, appui, focus visible sur tous les fonds,
  état désactivé et en cours ; formulaires qui gardent la saisie.
- Images : dimensions ou `aspect-ratio` partout (aucun saut), recadrage `animeFocus`/`photoFocus`.
- Aucune donnée inventée (règle Guilde) : pas de faux chiffres, faux témoignages, faux nommés.

## Liste de finition Guilde (avant chaque livraison)

- [ ] Définition de la qualité de la rubrique écrite et respectée.
- [ ] Captures avant/après à 390 et 1440 px (et 320 si mobile critique) regardées, pas seulement générées.
- [ ] Un point d'ancrage par écran ; la composition est reconnaissable comme Guilde Otaku.
- [ ] Contrastes calculés et listés pour les paires nouvelles ou modifiées.
- [ ] Cibles 44 × 44, focus visible, aucun défilement horizontal, lisible à 200 %.
- [ ] Chargement, vide, erreur et navigation vérifiés.
- [ ] Mouvement réduit respecté ; animations d'interface courtes.
- [ ] Aucune règle Guilde violée (rōmaji, données réelles, pas de QG, Fighters intouché).
- [ ] Fichiers exportés ouverts et comparés à l'aperçu (si studio).
- [ ] Les tests passent **et** l'œil valide : un test vert ne suffit pas.

## Collaboration avec les autres skills

`guilde-design` (tokens, composants) d'abord, `unvibe` pour critiquer et vérifier,
`frontend-design` et `design-taste-frontend` pour la direction, `animate` / `choreograph` /
`review-animations` / `emil-design-eng` pour le mouvement, `web-design-guidelines` pour
l'accessibilité, `flyer-carousel` pour les visuels promotionnels, `guilde-qa` pour la preuve.
