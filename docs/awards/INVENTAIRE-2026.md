# Awards 2026 : inventaire historique à valider

Source : table `fighters` de production, lue le 9 décembre 2026 en lecture seule (badge, palmarès
`extras.awards`, biographie). Rien n'a été modifié. Les descriptions des catégories sont des
**propositions** (rédigées pour le script `2026-12-09_awards_2026_categories.sql`), à corriger
librement dans le studio avant publication.

## 1. Les quinze catégories et leurs précédents lauréats

| # | Catégorie | Description proposée | Précédents lauréats (source) |
|---|---|---|---|
| 1 | Ballon d'Or | La plus haute distinction de la Guilde : le membre qui a le plus marqué l'année. | **Roys, 2025** (badge et biographie). Tenant du titre. |
| 2 | MVP | Le membre le plus décisif de l'année, celui sans qui la Guilde n'aurait pas été la même. | Remy, 2024 (biographie seulement, voir 3). Roys est dit « actuel MVP du groupe Otaku » (biographie, non daté). |
| 3 | Homme de l'année | Le membre qui a porté l'année par sa présence et ses contributions. | Bash, 2024 (badge). |
| 4 | Femme de l'année | La membre qui a porté l'année par sa présence et ses contributions. | Graziella, 2024 (badge et biographie) ; Saske Kun, 2025 (badge et palmarès). |
| 5 | Admin de l'année | L'administrateur ou l'administratrice qui a le mieux fait vivre et protégé la Guilde. | Don Sergio, 2025 (badge et palmarès). |
| 6 | Recruteur de l'année | Le membre dont les invitations ont le plus enrichi la Guilde. | Don Sergio, 2025 (palmarès). |
| 7 | Recrue de l'année | Le nouveau membre qui s'est imposé le plus vite. | Saske Kun, 2024 (palmarès) ; Traicy, 2025 (badge et biographie, « Meilleure recrue »). |
| 8 | Animatrice de l'année | Quiz, débats, soirées : la personne qui a le plus animé la vie du groupe. | Séréna (Sun Set), 2025 (badge et biographie). **Fiche masquée** : absente du Hall public. |
| 9 | Duo de l'année | Deux membres inséparables, dans les discussions comme dans les délires. | OXANCE, « avec BVSH », non daté (badge). Le second membre n'est pas relié : voir 4. |
| 10 | Antagoniste de l'année | Le membre qui a le plus fait réagir : citations, notes vocales et prises de position. | Remy, 2025 (badge et biographie). |
| 11 | Surcoté de l'année | Distinction humoristique : la réputation qui dépasse (peut-être) la réalité. | Mike Artefact, 2025 (badge et biographie). |
| 12 | Sous-coté de l'année | Le membre dont la valeur mérite d'être enfin reconnue. | Godwin (Balara), 2025 ; Marie Esther, 2025 (« Sous-cotée », badges). |
| 13 | Fantôme de l'année | Distinction humoristique : le membre le plus discret, présent sans jamais se montrer. | Brian Obame, 2025 (badge et biographie). |
| 14 | Départ de l'année | Le départ, ou le retour, qui a le plus marqué la Guilde. | Bruni Warner, 2025 (badge et biographie). |
| 15 | Jaïze d'Or | Distinction historique inscrite sur une fiche, sans année. Reconduction à décider. | Jaïze Ben, non daté (badge). **Fiche masquée**. Catégorie laissée « en préparation ». |

Éditions passées connues : 2024 (Homme, Femme, Recrue, MVP) et 2025 (toutes les autres).

## 2. Roys

- Production : badge « BALLON D'OR 2025 », biographie « Ballon d'Or 2006 et 2025, actuel MVP du
  groupe Otaku… ». La base est **déjà** à 2025 : aucune requête de correction n'est plus nécessaire.
  La couche de correction du code reste sans effet.
- « Ballon d'Or 2006 » : présent dès la première version des données du site (commit du 8 mai 2026),
  sans autre source. 2006 précède la Guilde (Roys est « âgé de quinze ans depuis 2021 ») et les
  premiers Awards (2024) : c'est vraisemblablement une plaisanterie (le vrai Ballon d'Or 2006). **Non
  modifié, non ajouté au Hall.** À confirmer par toi.

## 3. Remy : MVP des Otaku Awards 2024

Seule source trouvée : sa biographie, « MVP des Otaku Awards 2024 et ANTAGONISTE 2025 », présente
depuis la première version des données (8 mai 2026). Aucune trace dans un badge, un palmarès, une
chronique ou un autre fichier du dépôt (la mention « MVP des Otaku Awards » du fichier
`tests/fixtures/extras.local-qa.json` est une donnée de test fictive). Proposition : ajouter à son
palmarès « MVP des Otaku Awards », année 2024.

## 4. Distinctions retrouvées dans les biographies, absentes du palmarès

À valider une par une ; rien n'est ajouté.

| Membre | Mention dans la biographie | Déjà dans le Hall ? | Proposition |
|---|---|---|---|
| Remy | MVP des Otaku Awards 2024 | Non | Ajouter « MVP des Otaku Awards » 2024 |
| Roys | Actuel MVP du groupe Otaku | Non | À préciser (année ? même titre que Remy ?) |
| Roys | Ballon d'Or 2006 | Non | Ne rien faire sans ta confirmation |
| Bash | Homme de l'année | Oui (badge 2024) | Rien |
| OXANCE et Lucas | « Duo de l'année avec BVSH » ; Lucas « forme un duo méconnu avec le BVSH » | OXANCE seul | Qui est BVSH ? Si c'est Bash, le relier comme second membre du duo (champ « Membres cités ») |
| Traicy | Meilleure recrue de l'année 2025 | Oui (badge) | Rien |
| Graziella, Mike, Bruni, Brian | Titres 2024 ou 2025 | Oui (badges) | Rien |
| NEVERHOOD | « Plus grand fantôme de l'histoire de la guilde » | Non | Surnom, pas une distinction : rien |

Les badges seuls alimentent déjà le Hall ; les palmarès (`extras.awards`) ne sont remplis que pour
Don Sergio et Saske Kun. Reporter chaque badge dans le palmarès n'est pas nécessaire.
