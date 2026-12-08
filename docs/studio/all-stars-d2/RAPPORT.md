# ALL STARS D.2 : Premium Anime Crossover, propositions à valider

Prototype isolé : `/studio/all-stars/d2` (masqué en production publique, rien n'est déployé sur le reste du site, DESIGN.md inchangé).
Écrans : `?s=accueil-1|2|3`, `perso-1|2|3`, `carte-1|2`, `databook`, avec `&m=<id>` et `&face=real`.

## Ce qui remplace la direction D

Abandonnés : les gemmes multicolores, les rayons partout, les damiers, les rayures, les cadres polygonaux et les bandes inclinées.

La signature D.2 tient en quatre éléments, tous tirés de l'existant :

1. **La rosace guillochée du grade.** C'est un tracé fin dont le nombre de lobes vient de `RANK_POINTS`. Elle sert de fond, de filigrane et de champ derrière le portrait.
2. **L'arche.** C'est la fenêtre de l'ancienne carte de Leyna. Elle accueille tout portrait qui n'est pas un détourage entier.
3. **Les matières du grade.** Elles viennent de `lib/guilde-materials.ts` (métal, papier, liseré, texture), avec les numéros romains.
4. **Deux voix typographiques.** La gravure (Cinzel avec Cormorant italique) et le spectacle (Archivo condensé). Le texte courant reste en Barlow.

Les statistiques sont des réglets gradués de 0 à 100 avec une aiguille, ou un triangle de capacités. Il n'y a plus de gemmes.

## Planches (une par sujet, vrais membres)

| Fichier | Contenu |
| --- | --- |
| `planche-accueil.jpg` | Trois accueils, ordinateur et téléphone |
| `planche-personnage-1.jpg` | Showcase : scène sombre, le personnage domine, réglets gravés, pouvoirs en onglets |
| `planche-personnage-2.jpg` | Casting : page papier, arche, triangle des capacités, « grimoire » des pouvoirs |
| `planche-personnage-3.jpg` | Pouvoir : la scène du pouvoir choisi devient le décor |
| `planche-carte-gravure.jpg` | Évolution 1 de la carte Leyna : papier, cadre de métal, rosace |
| `planche-carte-onyx.jpg` | Évolution 2 : encre, filets de métal, illustration plus large, tranche gravée |
| `planche-databook.jpg` | Double page et sa mise en page miroir, parcours vertical sur téléphone |

Membres utilisés :
- Don Sergio (Monarque, détourage entier) ;
- Craig Ryan (Fondateur) ;
- Dr Leyna-Chloé (nom long avec préfixe, face Réel) ;
- Saske Kun (Ordre Céleste, sans détourage) ;
- Godwin ;
- NEVERHOOD ;
- Christoff ;
- Junior MG.

### Accueil
1. **Vedette.** C'est un écran-titre d'événement. Le personnage est au centre dans son arche, devant la rosace qui tourne lentement et un très grand regard désaturé tiré de son propre portrait. Le menu des 8 rubriques est vertical. L'hôte d'une rubrique n'apparaît qu'après sélection. Le générique du jour est en pied de page.
2. **Générique.** C'est une page d'ouverture en papier et encre avec un logotype « Guilde Otaku » gravé. Seul le membre de la semaine est en couleur. Les rubriques sont présentées comme des épisodes (« Ép. 01 »). L'hôte s'affiche en noir et blanc dans un encart.
3. **Galerie.** C'est une colonnade : chaque rubrique est une arche avec son hôte, en sépia, qui passe en couleur à la sélection. Sur téléphone, la colonnade devient un défilement horizontal aimanté.

Communs aux trois :
- particules de saison (arrêtées hors écran et si les animations sont réduites) ;
- générique du jour ;
- bascule Anime / Réel ;
- QG retiré de la navigation du prototype.

### Personnage
Les trois compositions gardent toutes ces informations :
- numéro, nom, alias, grade, emblème ;
- statistiques et distinctions ;
- coup spécial, bankai, extension du territoire ;
- biographie, pays, anniversaire ;
- logo de l'œuvre d'origine et logo de l'anime du grade ;
- favoris, musique, relations validées (« aucune » quand il n'y en a pas) ;
- bascule Anime / Réel, téléchargement (4 représentations, PNG / JPEG / PDF, formats publication, story, fond d'écran) et partage.

### Cartes (1080 x 1350)
Les deux évolutions de la carte Leyna gardent :
- les bordures fines de matière et le chiffre romain ;
- le médaillon d'emblème et les losanges FOR / VIT / TEC ;
- le médaillon Réel et l'encadré du pouvoir ;
- les logos légendés, les distinctions et le pied daté.

Trois finitions, déduites des tenues existantes, sans nouveau grade :
- **Standard** (brume, mage) : le portrait dans l'arche.
- **Premium** (astre : Ordre Céleste, Revenant) : l'arche bordée d'argent. Sur Gravure, un détourage entier déborde de l'arche.
- **Prestige** (or : Fondateur, Monarque, Ex Monarque) : l'illustration occupe toute la carte, avec un panneau d'encre et le nom en dégradé de métal.

Les grades se distinguent au-delà de la couleur par :
- l'emblème ;
- le nombre de lobes de la rosace ;
- la texture du cadre ;
- le traitement de la fenêtre.

Il n'y a ni faux hologramme ni reflet balayé.

### Databook
Il est construit comme une double page de guide officiel :
- en-têtes courants et folios ;
- onglet de grade ;
- figure 1 légendée (portrait principal sur rosace) et figure 2 (l'autre face) ;
- profil en marge et capacités en triangle ;
- techniques illustrées par les scènes de pouvoir ;
- biographie (une seule fois), palmarès daté, univers favoris, logos.

La mise en page s'inverse un membre sur deux. Sur téléphone, c'est un parcours de lecture vertical.

## Corrections exigées

- **Portrait anime de Don Sergio.** La cause était un délai de capture : l'image n'était pas encore décodée. Chaque carte porte maintenant `data-ready` (`ok` / `wait` / `error`) et le script de capture refuse toute carte qui n'est pas `ok`. Les 22 cartes de la planche (8 membres x 2 modèles, plus 3 en face Réel x 2) sont passées en `ok`. Un portrait enregistré mais non chargé est marqué `data-missing`. Le moteur d'export de production (`lib/export`) refusait déjà une image en échec (ExportAssetError).
- **Logos blancs.** Le ton de chaque logo est mesuré sur ses pixels opaques (sharp). Un logo clair est posé sur une plaque d'encre, un logo sombre ou mixte sur une plaque papier. Tokyo Revengers est désormais lisible sur toutes les matières.

## Vérifications faites

- `tsc` : 0 erreur.
- `eslint app/studio/all-stars` : 0 erreur (avertissements `<img>` habituels).
- `npm run romaji:lint` : aucune écriture japonaise dans le code.
- **Débordement horizontal à 320 px et 390 px** : 0 sur les 9 écrans, avec les membres 1, 3 et 40. C'était aussi 0 sur ordinateur pour les écrans capturés.
- **Éléments fixes** : rien ne recouvre texte, portraits ou commandes. Il ne reste que les éléments globaux du site (lien d'évitement, barre de lecture de 3 px, canevas de confettis non interactif). L'onglet de grade du databook n'est plus collant sur téléphone.
- **Navigation en deux temps** (émulation iPhone 13 sous Chromium) sur les trois accueils :

  | Accueil | Glissé sur un élément | 1er appui | 2e appui |
  | --- | --- | --- | --- |
  | 1 · Vedette | ne sélectionne rien, ne navigue pas | prévisualise, l'URL ne change pas | ouvre la rubrique |
  | 2 · Générique | idem | idem | idem |
  | 3 · Galerie | idem (glissé horizontal) | idem | idem |

  Les boutons ordinaires restent à un seul appui.
- **Safari iOS** : non testé. WebKit n'est pas installé dans cet environnement et aucun appareil n'est relié. C'est à vérifier sur un vrai iPhone.

## Limites et points honnêtes

- **Références.** Je n'ai rien téléchargé de nouveau. Les références déjà présentes (moodboards D) ont été réutilisées. `dbs-cardgame.com` et `streetfighter.com` sont bloqués par le proxy réseau. Je n'ai pas consulté les databooks One Piece, Bleach et Naruto : leur structure (folios, légendes, profil en marge, onglet) est appliquée de mémoire. Je n'ai pas observé leurs pages. S'il faut une recherche visuelle complète, il faut autoriser ces domaines.
- **Rayons.** Les scènes de pouvoir sont le composant existant `PowerScene`. Ses rayons viennent de la famille du pouvoir déduite du texte (force, lumière…). La composition Pouvoir les montre donc souvent. Les accueils, le Showcase et le Casting n'en ont pas.
- **Œuvres et palmarès.** La plupart des membres n'ont ni univers favoris ni palmarès détaillé enregistrés. Ces blocs s'affichent seulement quand la donnée existe.
- **Portrait de NEVERHOOD.** Il contient du texte japonais imprimé dans l'image elle-même : c'est une donnée existante, et son détourage avait déjà été écarté.
- **Pied de page du site.** Le pied de page global (« À suivre… ») liste encore « Quartier général ». Il appartient à la mise en page du site, pas au prototype. Je le retirerai avec la refonte, après validation.
- **Données.** Aucune donnée de production n'a été modifiée. Aucune migration n'a été lancée et rien n'a été fusionné dans main.

## À valider individuellement

1. Accueil : 1 Vedette, 2 Générique ou 3 Galerie.
2. Personnage : 1 Showcase, 2 Casting ou 3 Pouvoir.
3. Carte : Gravure ou Onyx, et le principe des trois finitions.
4. Databook : la double page et le parcours mobile.
5. La signature (rosace, arche, matières, deux voix) avant toute extension au reste du site.
