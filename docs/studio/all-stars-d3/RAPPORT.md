# ALL STARS D.3 : consolidation de la direction artistique

Prototype isolé : `/studio/all-stars/d3`. Il renvoie une 404 sur le site public, comme D.2. Les membres sont réels et les données sont lues sans aucune écriture.

Rien n'a été migré, rien n'a été fusionné dans main et rien n'a été déployé sur les autres rubriques. Fighters n'est pas touché.

Écrans disponibles : `?s=accueil`, `?s=perso`, `?s=carte`, `?s=cartes` (planche), `?s=databook`. Paramètres :
- `&m=<id>` choisit le membre ;
- `&face=real` affiche la photo réelle ;
- `&cface=anime|real|both` règle la face des cartes ;
- `&solo=1` affiche la carte seule en 1080 x 1350.

## Ce qui est conservé de D.2

Les bases retenues ne bougent pas :
- l'accueil réunit Vedette et Galerie ;
- le personnage suit le Showcase ;
- la carte suit la Gravure ;
- le databook garde la double page.

Les pièces D.2 sont réutilisées telles quelles : interrupteur Anime/Réel, générique du jour, saisons, plaques de logos et détection des logos blancs, règles de statistiques, dossier, et l'attribut `data-ready` qui conditionne l'export.

## 1. Identité des grades (`look.tsx`)

Chaque grade a désormais un sol, une lumière, un motif et une matière, au lieu d'une simple couleur. Les motifs sont tous en SVG original.

| Grade | Motif | Lumière et sol | Édition de carte |
| --- | --- | --- | --- |
| Fondateur | feuille d'or | halo doré, papier ivoire | signature : double cadre doré, coins ciselés, nom manuscrit, bandeau doré |
| Monarque | damas | projecteur or, vignette de velours bordeaux | prestige noir et or, liseré velours |
| Ex Monarque | hachures | bronze | prestige bronze patiné |
| Ordre Céleste | constellation | nuit violette, étoiles | premium argent et nuit |
| Revenant | fêlures kintsugi | lueur violette au sol | premium obsidienne et fêlures d'or |
| New G dorée | vagues seigaiha | laque rose | laque et or rose |
| Futurs Espoirs | aube | dégradé d'aube depuis le sol | émail azur |
| Vieux Briscard | courbes de niveau | sarcelle | cuir avec couture pointillée |
| Fantôme | brume | brouillard au sol | étain givré |

La rosace et l'arche ne sont plus la réponse universelle :
- l'arche ne reste que comme fenêtre de la carte Gravure ;
- un personnage sans détourage est présenté sur une planche à pans coupés ;
- une photo réelle est présentée en tirage papier légendé.

La composition dépend donc de la ressource disponible : en pied, buste, illustration ou photo.

Le nom forme une seule identité typographique, sans découpe prénom/nom. Sa taille dépend du mot le plus long et de la largeur de sa colonne (requête de conteneur). Un mot n'est jamais coupé en son milieu ; seul le trait d'union peut servir de coupure. Exemple vérifié : « NEVERHOOD » de 320 px à 1440 px.

Les portraits respectent le recadrage et le zoom réglés dans l'administration (`animePos`/`realPos`, `animeZoom`/`realZoom`). J'ai ajouté le zoom aux données lues dans `data.ts`.

## 2. Accueil Crossover

Le membre de la semaine reste au centre. Les rubriques forment une colonne illustrée, avec un dessin au trait original pour chacune.

Au survol ou à la sélection d'une rubrique :
- l'ambiance prend sa teinte ;
- son illustration apparaît en grand dans le fond ;
- une fiche glisse avec la présentation de la rubrique et un hôte : un membre différent par rubrique, choisi d'après une donnée réelle (statistique la plus haute, grade), jamais avec le portrait de la vedette ;
- l'entrée de la fiche est animée.

La date, la semaine, le générique du jour, les particules de saison et l'interrupteur Anime/Réel sont conservés.

Le téléphone a sa propre composition : figure, puis titre en chevauchement, puis vitrine de rubriques en deux colonnes, puis fiche.

Sélection en deux temps, vérifiée sur un iPhone 13 émulé dans Chromium :
- un balayage ne sélectionne rien ;
- un premier appui présente la rubrique sans naviguer ;
- un second appui ouvre `/fighters`.

## 3. Personnage Showcase

La composition reste asymétrique : identité à gauche, personnage au centre sous un projecteur, autre face, palmarès et logos à droite.

Les distinctions s'affichent avec leurs vrais titres et leurs années, plus « et N autres » au-delà de trois.

Les pouvoirs s'affichent en menu de commandes JRPG sur une scène de pouvoir existante. Les rayons sont atténués (opacité .32) pour ne pas les multiplier. Sur téléphone, les commandes deviennent des puces horizontales et la scène garde la hauteur prévue par `power-scene.css`.

Le dossier complet (biographie, musique, partage, relations, téléchargements) est repris de D.2 sans perte.

## 4. Carte Gravure

Tous les éléments sont conservés : format 1080 x 1350, chiffre romain, médaillon de grade, losanges de statistiques, médaillon photo réelle, pouvoir et les deux logos.

Ce qui change :
- **Distinctions** : leurs titres réels s'affichent entre les deux logos, avec une mise en page à 1, 2 ou 3 lignes.
- **Logos** : les plaques sont agrandies à 104 px de haut et les logos blancs gardent leur plaque sombre.
- **Fondateur** : édition signature distincte des Monarques (papier ivoire et non noir, signature manuscrite, double cadre doré).
- **Monarques** : ils gardent le noir et or.
- **Grades ordinaires** : chacun a une finition propre, sans hiérarchie de valeur visible.
- **Modes** : Anime, Réel et Les deux sont tous rendus. Voir les trois planches.

## 5. Databook

Le databook est une double page de guide : titre courant, folios en miroir un membre sur deux et onglet de grade.

- **Page A** :
  - ligne d'identité à la place d'un tableau ;
  - grande figure légendée (« Fig. 1 ») avec un tirage de l'autre face ;
  - univers favoris en rayonnage.
- **Page B** :
  - technique principale en grande vignette, puis les autres ;
  - biographie avec lettrine, affichée une seule fois ;
  - capacités ;
  - palmarès en frise datée (une distinction sans année n'affiche pas de date vide) ;
  - logos en crédits.

Sur téléphone, la lecture devient verticale.

## Vérifications

| Vérification | Résultat |
| --- | --- |
| `tsc --noEmit` | aucune erreur |
| eslint (d3, data.ts) | 0 erreur ; avertissements `<img>` identiques à D.2 |
| `romaji:lint` | aucune écriture japonaise dans l'interface |
| Débordement horizontal à 320 et 390 px | 0 sur tous les écrans, avec les membres 1, 4, 24, 32 et 40 |
| Deux temps (iPhone 13 émulé) | réussi |
| Cartes | les 10 membres × 3 faces exportées seulement avec `data-ready="ok"` |

## Planches dans ce dossier

| Fichier | Contenu |
| --- | --- |
| `accueil-ordinateur.jpg` | repos, puis sélection Teams |
| `accueil-ordinateur-2.jpg` | sélection Bibliothèque, puis face Réel |
| `accueil-telephone.jpg` | parcours complet, puis sélection Fighters au premier appui |
| `personnage-ordinateur.jpg` | Don Sergio (Monarque), Craig Ryan (Fondateur) |
| `personnage-ordinateur-2.jpg` | Saske Kun en face Réel (photo), NEVERHOOD (illustration non détourée) |
| `personnage-telephone.jpg` | Don Sergio, NEVERHOOD |
| `databook-ordinateur.jpg`, `databook-telephone.jpg` | double page et lecture verticale |
| `cartes-planche-les-deux.jpg`, `cartes-planche-anime.jpg`, `cartes-planche-reel.jpg` | les 10 cartes dans chaque mode |
| `carte-1-pleine.jpg`, `carte-3-pleine.jpg`, `carte-4-pleine.jpg` | signature Fondateur ; Monarques avec nom long et deux distinctions |

## Limites, dit honnêtement

- **Références.** Je n'ai rien téléchargé de nouveau pour D.3. Je n'ai réutilisé que les références déjà présentes des phases D et D.2. Les domaines bloqués par le proxy (`dbs-cardgame.com`, `streetfighter.com`) n'ont pas été consultés. Les conventions de databook (folios, légendes, onglet) sont appliquées de mémoire : je n'ai pas observé ces pages.
- **Grades sans membre.** Le jeu de données actuel ne contient ni Revenant ni Ex Monarque dans la distribution chargée. Leurs éditions sont donc écrites dans le CSS mais n'ont pas été vues sur un vrai membre.
- **Image de NEVERHOOD.** L'image anime enregistrée est une case de manga qui contient du texte japonais imprimé. C'est l'image d'origine du membre et non un texte de l'interface. Elle peut être changée depuis l'administration.
- **Couvertures distantes.** Certaines couvertures d'univers favoris ne chargent pas dans mon environnement (réseau). Le composant affiche alors le titre à la place.
- **Pied de page global.** Le pied de page global du site liste encore « Quartier général ». Il n'appartient pas au prototype et je ne l'ai pas modifié, conformément à la consigne de ne pas toucher aux autres rubriques.
- **Safari.** WebKit n'est pas disponible ici, donc Safari n'a pas été testé.
