# Guilde Otaku : All Stars, rapport de proposition (V7)

Date : 7 décembre 2026. Branche : `claude/guilde-niveau-superieur` (miroir `apercu-guilde`).
Statut : **point de validation artistique**. Rien n'est déployé sur le site réel.

## 1. Ce qui a été livré

| Livrable | Emplacement |
| --- | --- |
| Recherche (52 références, 26 analysées en pleine résolution) | `design/references/all-stars/SOURCES.md`, `ANALYSIS.md` |
| Moodboard annoté et système commun | `design/references/all-stars/MOODBOARD.md` (planches images locales, hors Git) |
| Trois propositions fonctionnelles | `/studio/all-stars?v=a`, `?v=b`, `?v=c` (serveur de dev seulement, 404 en production) |
| Carte seule 1080 x 1350 | `/studio/all-stars/carte?v=a&m=4` |
| Captures ordinateur (1440) et téléphone (390 x 844, @2) | `docs/studio/all-stars/{a,b,c}-{ordi,tel}-*.png` |
| Cartes exportées, 6 membres x 3 propositions | `docs/studio/all-stars/carte-{a,b,c}-{4,1,3,27,61,40}.png` |
| Comparaison avec les anciennes versions | `docs/studio/all-stars/comparaison-avant-all-stars.jpg` |

Membres du prototype, données réelles uniquement : Don Sergio (4), Craig Ryan (1), Dr Leyna-Chloé (3),
Godwin (27), Lizzy (61), Traicy (40). Membre de la semaine, numéro d'hebdo, date, anniversaires,
Générique du jour et raisons des rubriques viennent des mêmes sources que le site.

Chaque proposition contient les cinq écrans demandés : accueil, annuaire, Personnage, Fiche, carte.
On passe de l'une à l'autre par la barre « All Stars A / B / C » en haut ; le paramètre `m=` choisit le membre.

## 2. Les trois propositions

Chaque variante diverge sur un axe nommé (règle 2 de `prototype`) ; elles partagent seulement
l'encre `#0e0e11`, le papier `#f2f0ea` et un seul accent, celui du grade.

### A. Crossover Cinematic : axe « mise en scène de jeu de combat »
Références : intros de Guilty Gear Strive, fiche de Sagat dans SF6, sections numérotées de ZZZ.
- Accueil : bandes cinéma, nom fantôme géant en Anton derrière le détourage de l'hôte de la rubrique,
  menu numéroté 01 à 08, panneau « pourquoi » avec bouton Ouvrir, Générique du jour dans la bande basse.
- Annuaire : roster plein écran (grand détourage, N°, statistiques, flèches) et grille de portraits.
- Personnage : écran d'intro (bandes, nom en deux lignes, épithète en Fraunces italique, tableau, barres).
- Fiche : profil officiel, diptyque Réel / Anime, bankai, palmarès, œuvres.
- Carte : intro de combat figée.

### B. Urban Roster : axe « mosaïque de panneaux, photo réelle à égalité »
Références : affiches de rue, maquettes de roster éclatées, contraste photo noir et blanc / anime.
- Accueil : mosaïque d'éclats découpés (une rubrique par éclat, l'hôte en couleur, les autres en gris),
  bandeau défilant, éclat vedette du membre de la semaine.
- Annuaire : mur de panneaux filtrable par grade.
- Personnage : moitié réelle en gris, moitié anime, numéro géant, grands chiffres.
- Carte : portrait cadré, numéro dans l'image, nom en Dela Gothic One sur papier.

### C. Shōnen Editorial : axe « magazine, sommaire et pages »
Références : couvertures et sommaires de magazines de prépublication, mise en page éditoriale.
- Accueil : titre de une en Fraunces, ligne d'édition, portrait entier, sommaire avec numéros de page,
  aperçu du sujet survolé (ordinateur) ou sous l'entrée choisie (téléphone), encart Générique.
- Annuaire : registre par ordre d'entrée. Personnage : double page. Fiche : « databook ».
- Carte : couverture de magazine.

## 3. Accueil : exigences du brief vérifiées

Test automatisé Playwright, Chromium, lecture seule (`two.js`), sur A, B et C :

| Exigence | Résultat |
| --- | --- |
| Membre de la semaine, date, édition | présents sur les trois |
| Ordinateur : survol = aperçu | OK (A, B, C) |
| Clavier : focus = aperçu, Entrée ouvre ; flèches haut/bas dans A | OK |
| Téléphone : premier appui = aperçu, l'URL ne change pas | OK |
| Téléphone : un défilement ne sélectionne rien | OK (glissé tactile CDP) |
| Téléphone : second appui ou bouton Ouvrir = navigation | OK (`/wanted`) |
| Générique du jour conservé | OK |
| Débordement horizontal à 320, 375, 430, 768, 1024 | aucun |
| Erreurs JavaScript | aucune |

Point technique : les transitions de page du site interceptent les clics en phase de capture ;
le premier appui tactile pose `data-vt-own` sur le lien pour ne pas être transformé en navigation.

## 4. Comparaison avec les anciennes versions

Voir `comparaison-avant-all-stars.jpg` (anciennes captures : `captures-v5/accueil-apres.png`,
`mobile/personnage-apres.jpg`, `exports/leyna-carte-publication.png`).

| | DA v5/v6 (Persona × Fairy Tail) et lots M2-M9 | All Stars |
| --- | --- | --- |
| Signature | cercle magique, lames rouges, cadre doré | le personnage et son nom, à grande échelle |
| Densité | beaucoup d'ornements par écran (sceaux, rubans, pastilles) | un geste par écran, le reste en typographie |
| Couleur | rouge Persona partout plus l'accent du grade | encre, papier, un seul accent : le grade |
| Portrait | souvent dans une arche ou un médaillon, petit | détourage ou portrait plein cadre, dominant |
| Carte | carte de collection à matière (or, astre) | trois partis : intro (A), poster (B), couverture (C) |
| Téléphone | barre d'outils chargée en haut de fiche | premier écran = le personnage ; outils plus bas |

Ce qui ne doit pas se perdre en passant à All Stars : les matières de grade (lot A), le Réel / Anime,
le palmarès, la musique, les favoris et le téléchargement multi-formats.

## 5. Audit anti-slop (format `audit-ai-design-slop`)

**Verdict** : pas de motif générique d'IA bloquant. Neuf écarts trouvés : sept corrigés pendant l'audit, deux restent ouverts
(le second relève d'une illustration à refaire, pas du code).

**Périmètre vérifié** : 15 captures ordinateur, 24 captures téléphone, 18 cartes, `all-stars.css`,
`kit.tsx`, les trois `Variant*.tsx`. Chromium seulement.

| Priorité | Classe | Motif | Preuve | Effet | Suite |
| --- | --- | --- | --- | --- | --- |
| P1 | Défaut d'image | détourage coupé en haut à la source qui flotte avec un bord plat | cartes A Godwin, Traicy ; Personnage téléphone Godwin | cheveux tranchés au milieu du cadre | **corrigé** : collé au haut du cadre (`as-shot--flush`) |
| P1 | Mouvement | durées de 320 à 600 ms sur des éléments d'interface | `as-slide .36s`, `as-wipe .42s`, `a-bar .6s` | lenteur perçue | **corrigé** : toutes à 300 ms ou moins |
| P1 | Accessibilité | mouvement réduit coupé à zéro | `animation: none !important` | perte des repères de changement | **corrigé** : fondus conservés, déplacements retirés |
| P2 | Mouvement | propriété de mise en page animée | `transition: padding-left` sur le menu A | travail de mise en page à chaque survol | **corrigé** : `transform` |
| P2 | Mouvement | survol non conditionné au pointeur fin | `.a-roster__grid button:hover` | survol collant au tactile | **corrigé** : `@media (hover: hover) and (pointer: fine)` |
| P2 | Lisibilité | nom de la carte B qui chevauche le numéro | ancienne carte B | nom illisible | **corrigé** : numéro dans l'image |
| P2 | Contenu | un même membre hôte de trois rubriques | ancien `data.ts` | accueil répétitif | **corrigé** : hôtes distincts |
| P3 | Typographie | macron d'Anton détaché (RURŌ) | Personnage A, pouvoir | accent qui semble flotter | ouvert : à régler au choix de la police |
| P3 | Image | fond de bibliothèque resté dans le détourage de Traicy | carte A Traicy | bord d'étagère visible | ouvert : nouveau détourage nécessaire |

Recherché et non trouvé : dégradés décoratifs, halos flous, cartes à coins arrondis empilées,
emoji, faux chiffres, texte « lorem », icônes génériques, compteur inventé, écriture japonaise
(`npm run romaji:lint` : « Aucune écriture japonaise trouvée »).

### Skills appliquées, concrètement

- **design-taste-frontend** : une section par écran, un geste par écran ; textes réels de la base,
  aucune accroche inventée. Sa règle « vraies photos » est respectée par le Réel / Anime de B et des fiches.
- **no-ai-design-slop** et **audit-ai-design-slop** : tableau ci-dessus ; la direction choisie est
  préservée, rien n'a été neutralisé.
- **impeccable** : une refonte remplace au lieu d'empiler ; All Stars retire le cercle, les lames et
  les rubans au lieu de les garder à côté. Le brief l'emporte sur mes préférences.
- **emil-design-eng** et **review-animations** (dix standards) : courbe de sortie personnalisée
  `cubic-bezier(.2,.7,.2,1)`, jamais `ease-in`, 300 ms au plus, `transform` et `opacity` seulement
  (exception `clip-path` du nom révélé), mouvement réduit respecté, survol conditionné.
- **animate** et **choreograph** : l'intro A révèle d'abord le personnage, puis le nom (décalage 40 ms),
  puis les barres (100 ms) ; un seul mouvement principal à la fois.
- **gestures** : appui en deux temps sans détournement du défilement ; aucun glisser imposé.
- **prototype** : trois axes nommés et distincts (règle 2). Écart honnête : le sélecteur A / B / C est
  ma propre barre, pas la copie de `PICKER.md` (règle 4) ; il reste hors des propositions.
- **web-design-guidelines** : cibles de 44 px ou plus, focus visible, `aria-current`, `aria-live`
  sur le panneau d'aperçu, `aria-label` sur les flèches, aucune image essentielle sans repli.
- **react-bits** : non utilisé à ce stade ; les mouvements sont en CSS simple. Il servira si un effet
  animé (texte, fond) est retenu après le choix.
- **learn-taste** : aucune règle n'est écrite d'avance. Elle servira après tes corrections, pour
  les transformer en règles avec leur raison.
- **guilde-design** : utilisé comme mémoire (rōmaji, données réelles, mobile d'abord), sans imposer
  la DA v5. Il sera réécrit pour All Stars seulement après ton choix.

## 6. Recommandation

**Je recommande A, Crossover Cinematic, avec deux emprunts à B.**

1. **Le brief pèse 50 % Shōnen Cinematic.** A est la seule des trois dont c'est l'axe principal.
   B porte les 30 % urbains, C les 20 % éditoriaux ; elles conviennent mieux comme accents que comme base.
2. **A sert le mieux le membre.** Le nom géant et le personnage plein cadre se lisent à la taille
   d'une miniature de partage ; la carte A reste lisible réduite à 25 %.
3. **A tient les six écrans avec un seul vocabulaire** (bandes, N°, tableau, barres). C demande une
   mise en page de magazine différente par page, plus coûteuse à étendre aux 49 membres et aux rubriques.
4. **Emprunts à B** : la moitié réelle en gris et la moitié anime pour l'écran Personnage
   (c'est le meilleur moment Réel / Anime des trois), et le mur filtrable par grade pour l'annuaire complet.

**Risque de A, à connaître avant de choisir** : A dépend des détourages. Sur 49 membres, 31 ont un
détourage utilisable, dont 25 coupés en haut par l'image d'origine. Les 18 autres retombent sur leur
portrait entier encadré, ce qui affaiblit l'effet. B dépend beaucoup moins des détourages ; si
l'illustration ne peut pas suivre, B est le choix le plus sûr.

## 7. Ressources visuelles nécessaires

1. Détourages plus hauts : 25 portraits sont coupés en haut par l'image source (dont Godwin, Traicy,
   Dr Leyna-Chloé, Lizzy, Craig). Il faut des images où la tête entière tient dans le cadre.
2. Nouveau détourage de Traicy (le fond de bibliothèque reste visible).
3. Des détourages pour les 18 membres qui n'en ont pas d'utilisable (9 écartés visuellement,
   les autres au bord trop opaque).
4. Idéalement, des illustrations en pied ou à mi-corps pour l'écran Personnage de A.
5. Des photos réelles cadrées à la même hauteur d'yeux, pour le Réel / Anime.

Aucune image de jeu ou d'artiste n'est intégrée au site : les références restent locales et hors Git.

## 8. Limites

- Testé dans Chromium seulement ; Safari et un vrai iPhone ne l'ont pas été.
- Le moteur d'export réel (next/og dans `lib/export/`) n'est pas modifié : il sera porté sur la DA
  choisie après validation. Les cartes ci-dessus sont des captures du prototype.
- Godwin apparaît « Godwin (Balara) » en entier dans C : à trancher (nom complet ou d'usage).
- Avec le recadrage collé en haut, le nom fantôme de la carte A est plus masqué pour les membres
  au détourage large.
- La migration `member_relations` attend toujours ton accord ; elle n'a pas été lancée.

## 9. Après validation seulement

Branche All Stars dédiée, `DESIGN-ALL-STARS.md`, mise à jour de `guilde-design`, retrait du QG,
refonte de l'export. Rien de tout cela n'est commencé.
