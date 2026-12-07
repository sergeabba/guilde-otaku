# All Stars D : Character Universe, analyse

Complète `ANALYSIS.md` (lots A, B, C). Images d'étude dans `franchise/<jeu>/` (hors Git),
planche annotée `_planches/moodboard-d.jpg` (18 références numérotées). Les images de jeux
restent des références : rien n'est intégré au site.

## 1. Ce que les anciennes versions faisaient mieux que A, B et C

Relu sur les captures, pas de mémoire.

| Version | Qualité à garder | Pourquoi A/B/C l'ont perdue |
| --- | --- | --- |
| Carte de mage Leyna (`docs/studio/exports/leyna-carte-publication.png`) | Une vraie carte : cadre de matière propre au grade, numéro romain gravé, médaillon d'emblème, portrait dans une scène (cercle), stats en losanges, médaillon RÉEL, encadré « Coup spécial », deux logos légendés (origine, anime du grade), pied de carte daté. Chaque zone a un rôle fixe. | A/B/C ont gardé les données mais supprimé la **matière** et le **chrome** : on obtient une affiche, pas une carte. |
| Lot A des cartes (`lib/guilde-materials.ts`) | Neuf matières nommées (feuille d'or, velours, bronze patiné, argent céleste, laque et or rose, émail azur, cuir cousu, étain givré, obsidienne) : la rareté se lit sans lire. | A/B/C n'ont qu'une couleur d'accent par grade. |
| Ancienne fiche Craig (`captures-v5/fiche-avant-1440`) | Grand personnage sur aplat de rang, N° et nom à gauche, stats en chiffres géants. | A l'a repris mais seul, sur fond plat : trop vide. |
| Diptyque Hugo (`phase-1/typo-ordi-fiche`) | Réel et anime côte à côte, à égalité. | B l'a coupé en deux moitiés égales, sans mise en scène. |
| Planche manga (lot B) | Découpage narratif, onomatopées, bulles, cases de pouvoirs. | Non reprise dans A/B/C. |
| Finition mobile M2 à M9 | Marges de sécurité des détourages, menu en escalier, deux temps tactiles. | Gardé techniquement (kit.tsx). |

Leçon : la richesse des anciennes versions venait des **objets** (cadre, médaillon, plaque,
sceau), pas des ornements. D remet des objets, dessinés dans un langage de jeu actuel, au
lieu de l'or médiéval.

## 2. Leçons des dix jeux (pleine résolution)

### One Piece Card Game (`opcg/`, moodboard 01 à 03)
- Le **chrome** (coût, puissance, plaque du nom, code de série) est identique sur toutes les
  raretés. La rareté se lit à l'**étendue de l'illustration** (cadrée, puis pleine page) et à
  la **matière du cadre** (filigrane doré fin, étoile SEC).
- Bordure **bicolore** : les deux couleurs de faction se partagent le bord.
- Crédit d'illustrateur vertical sur la tranche.
- Pour D : un chrome de carte constant, l'illustration plus large et la matière plus riche
  à mesure que le grade monte. Le bord bicolore = couleur du grade + sa complémentaire.

### Dragon Ball Legends (`dbl/`, 04 à 06)
- La rareté est un **langage visuel** : éclairs violets (Ultra), encre dorée, puis encre
  dorée et **silhouette fantôme au trait** derrière le personnage (Legend).
- La rareté a son propre logotype, en matière.
- Pour D : une « aura de grade » et, pour les grades de prestige, un écho de silhouette.

### Super Smash Bros. Ultimate (`smash/`, 07, 08)
- Page personnage : le rendu passe **devant** un nom géant, et derrière, un panneau incliné
  bichrome montre le **monde d'origine**.
- Roster : case = numéro + nom + **emblème de série en filigrane** + personnage qui déborde
  sur la couleur du personnage.
- Pour D : le logo de l'œuvre d'origine devient un filigrane de case et un panneau de
  « monde » derrière le personnage.

### Fire Emblem Heroes (`feh/`, 09, 10)
- Profil mobile : l'illustration prend les deux tiers de l'écran, une **banderole**
  épithète + nom passe sur le corps, le texte arrive ensuite.
- Atlas d'interface : chaque nombre est une **gemme** dont la forme et la couleur donnent le
  sens ; médaillons à facettes.
- Quatre états d'illustration (portrait, combat, spécial, blessé).
- Pour D : banderole du nom sur le personnage, stats en gemmes, l'état « spécial » sert à
  la mise en scène du pouvoir.

### Bleach Brave Souls (`bbs/`, 11, 12)
- Chaque personnage a une **aura plate d'une seule couleur** qui épouse sa silhouette
  (violet épais d'Aizen, turquoise d'Ulquiorra). Bord net, pas de flou.
- Compatible avec la règle « jamais de halo flou » de la Guilde.
- Pour D : contour plat de couleur de faction autour des détourages (ombres portées dures
  empilées).

### Bleach Rebirth of Souls (`bros/`, 13)
- Casting à l'encre noir et blanc, **une seule couleur** d'accent, chaînes qui lient les
  personnages.
- Pour D : la fiche (databook) peut passer en encre + une couleur, comme un guide imprimé.

### One Piece Treasure Cruise (`optc/`, 14)
- L'**équipage entier** court vers le lecteur, chaque détourage a un contour blanc
  d'autocollant, rayons de lumière derrière.
- Pour D : l'accueil devient une foule de la Guilde, pas une grille de rectangles.

### Granblue Fantasy Versus Rising (`gbvsr/`, 15)
- Profondeur en plans : grands visages au fond, personnages en action devant. Palette
  **complémentaire** violet / orange.
- Pour D : plans de profondeur sur l'accueil ; palettes complémentaires par faction.

### Honkai Star Rail (`hsr/`, 16, 17)
- L'illustration **déborde** du panneau d'information ; les factions sont des **mondes**
  dans une navigation latérale.
- L'équipement est une **carte photo inclinée** à bord métallique.
- Pour D : le grade devient un monde ; la photo réelle devient un tirage incliné posé sur
  la composition, pas une moitié d'écran.

### Naruto Ultimate Ninja Storm Connections (`naruto/`, 18)
- Art de pack : duo en diagonale, éclaboussures d'encre, logo en matière.
- Les images de la page principale sont sur un hôte non autorisé ; seules les images de la
  page européenne ont été étudiées.

### Pokémon Masters EX : **non observé**
- Le site officiel a renvoyé une erreur 500 et ses images sont sur un CDN non autorisé.
  Aucune image n'a été vue. L'idée de « duo » (réel + anime comme une paire) vient de ma
  connaissance générale du jeu et n'est pas présentée comme une observation.

## 3. Ce que D en retient

1. **La rareté se voit avant de se lire** : matière, aura, étendue de l'illustration (OPCG,
   DBL).
2. **Le grade est un monde** : palette de deux couleurs complémentaires, logo d'anime du
   grade, motif, matière (HSR, Smash, OPCG bicolore).
3. **Le personnage déborde** toujours de son cadre (Smash, HSR, FEH).
4. **Les nombres sont des objets** : gemmes, plaques, médaillons (FEH, ancienne carte).
5. **L'ensemble est une foule vivante** : profondeur, chevauchement, contour autocollant
   (OPTC, GBVSR).
6. **L'encre + une couleur** pour les pages de lecture (Rebirth of Souls).

## 4. Typographie : test réel des macrons et accents

Spécimen rendu dans le navigateur avec les polices auto-hébergées (`SŌSETSUSHA`, `Ōkan`,
`yūshi`, `ÉTOILE`, `Leyna-Chloé`) :

| Police | Accents | Macrons | Verdict |
| --- | --- | --- | --- |
| Dela Gothic One | bons | bons | noms et titres |
| Archivo Variable (62 à 125 %, 100 à 900) | bons | bons | bandeaux larges et condensés |
| Chakra Petch 700 | bons | bons | chiffres, étiquettes de jeu |
| Anton | bons | serrés contre la capitale | abandonné pour D |
| Fraunces Variable | bons | **cassés** (macron décalé, « Bor̄ei ») | légendes françaises seulement, jamais de rōmaji |
| Barlow / Barlow Condensed | bons | bons | texte courant |
