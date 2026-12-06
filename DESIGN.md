# DESIGN.md · Guilde Otaku · DA v5 « La Guilde des mages »

Bible artistique. Planche de spécimens vivante : `/specimens` (chaque règle ci-dessous y est
montrée avec les vrais composants). Historique : v3 « Le Sceau et la Lame »
(`docs/studio/da-v3-moodboard.md`), registres typographiques v4 (section 4).

## 1. Philosophie

La Guilde est **une famille de mages** qui se présente avec l'aplomb d'un menu de Persona.

| Source | Ce qu'on lui prend | Ce qu'on ne prend pas |
| --- | --- | --- |
| Persona 5 Royal | typographie expressive, menus en lames, asymétrie, découpes, silhouettes, transitions franches | rouge-noir partout, images du jeu |
| Fairy Tail | chaleur, magie, camaraderie, emblème porté par chaque membre, fêtes, énergie shōnen, appartenance | logos, personnages, marque de la guilde réelle |
| Metaphor: ReFantazio | richesse, symbolique, prestige, ornements, cérémonies, matières | gravures du jeu, interface reprise |
| Apple | fluidité, ergonomie au pouce, défilement natif, interruptibilité | neutralité grise |

Trois questions pour tout écran : **qui** (un membre ou un groupe est-il présent ?),
**quelle magie** (cercle, marque, cérémonie, ou rien si l'écran est utilitaire),
**quelle chaleur** (lumière dorée, papier, fête, ou nuit si la rubrique le demande).

Test de réussite : **une capture fixe, animations coupées, suffit** à reconnaître la Guilde.

## 2. Signatures (dans l'ordre d'importance)

| Signature | Composant | Rôle | Règle |
| --- | --- | --- | --- |
| Lame | `components/guilde/Lame.tsx` | énergie Persona : titres, entrées de menu, boutons forts | quadrilatère irrégulier, ombre décalée dure |
| Cercle magique | `components/guilde/CercleMagique.tsx` | magie : sous un personnage, au moment d'une cérémonie | dessin original (couronne graduée, signes géométriques, étoile) ; branches selon le grade (`RANK_POINTS`) ; **jamais plus d'un par écran visible** sauf dans une grille de cartes où il vit dans la fenêtre de chaque carte |
| Marque de guilde | `RANK_GLYPHS` (`glyphs.tsx`) | appartenance : le grade porté comme un tatouage de mage | pleine, couleur du grade, contour encre ; petite (24 à 40 px) ; tamponnée de biais |
| Sceau | `components/guilde/Sceau.tsx` | prestige : cérémonies, distinctions, en-tête de fiche | **opaque**, un seul par écran ; plus jamais en filigrane transparent répété |
| Phylactère | `components/guilde/Phylactere.tsx` | titres d'honneur, distinctions | ruban à queues |
| Ornement | `components/guilde/Ornement.tsx` | pages d'ouvrage (Bibliothèque, admin d'apparat) | coins seulement, pas de cadre complet |

**Supprimé en v5** : le grand sceau transparent placé derrière chaque titre de rubrique
(`.rm-big`). La rubrique se reconnaît à sa composition et à son glyphe dans la marque, pas à
un filigrane.

## 3. Typographie

| Rôle | Police | Usage |
| --- | --- | --- |
| Affiche | Barlow Condensed 900 italique capitales | titres, plaques de nom, entrées de menu |
| Impact | Anton | numéros romains, chiffres géants, dates |
| Prestige | Cinzel | noms en cérémonie, phylactères, couverture de fiche |
| Récit | Fraunces italique | bios, citations, effets de pouvoir, Chronique |
| Lecture | Barlow 400-500, interligne 1,5 | textes, formulaires |
| Main | Caveat | mots de fête (Anniversaires), annotations, jamais plus d'une ligne |
| Collage | `Ransom` | titre d'accueil, nom de bankai : moments seulement |

Registres (v4, `app/styles/typo-registers.css`) : affiche, commande, étiquette (casse de
phrase, ≥ 0,78 rem), lecture, récit, données (chiffres tabulaires). La voix Persona ne sert
qu'aux registres affiche et commande.

## 4. Palettes

Base : **nuit** `#0b0a12`, **encre** `#0d0c10`, **papier** `#f2eadb`, **papier chaud**
`#fff8ea`, **rouge** `#c8102e`, **or** `#e9c46a` (filet) et `#b88a1e` (cadre).
Chaleur Fairy Tail (tokens `--gk-warm-*`) : **braise** `#ff7a3d`, **ambre** `#f5b544`,
**lanterne** `#ffe1a3`. Elles éclairent les fêtes, l'accueil et les cérémonies ; jamais en
dégradé décoratif plein écran.

### Couleurs historiques des grades (`app/config/ranks.ts`, intouchables)

| Grade | Couleur | Rōmaji | Tenue de carte | Branches |
| --- | --- | --- | --- | --- |
| Fondateur | `#f59e0b` | Sōsetsusha | or | 9 |
| Monarque | `#c9a84c` | Kunshu | or | 8 |
| Ex Monarque | `#fb923c` | Sendai kunshu | or | 8 |
| Ordre Céleste | `#7c3aed` | Ten no kishi | astre | 7 |
| New G dorée | `#db2777` | Shin sedai | mage | 6 |
| Futurs Espoirs | `#2563eb` | Wakaki kibō | mage | 5 |
| Vieux Briscard | `#0d9488` | Rekisen no yūshi | mage | 6 |
| Fantôme | `#64748b` | Bōrei | brume | 5 |
| Revenant | `#8b5cf6` | Saiseisha | astre | 7 |

La couleur du grade est **l'unique accent variable** d'un écran de membre.

## 5. Matières

Papier grainé (fibres fines, jamais de bruit grossier), trame de points (manga), étoiles à
quatre branches (tenue astre), brume (tenue brume, désaturation), filet d'or (tenue or).
Une matière par surface. Les dégradés ne servent qu'à la lumière (champ du cercle magique),
jamais à décorer un fond.

## 6. Iconographie et emblèmes

Glyphes originaux, pleins, au trait géométrique : neuf grades (`RANK_GLYPHS`), une rubrique
chacune (`RUBRIC_GLYPHS`), navigation (`NavGlyph`). Aucun pictogramme de bibliothèque générique
dans le contenu (les icônes d'interface utilitaires restent permises dans l'admin).

## 7. Illustrations et portraits

- Détourage (`lib/cutouts.json`, rejeté si bord > 0,55) : le personnage **sort** de sa
  fenêtre (cheveux au-dessus de l'arche) avec un liseré papier de 2 px.
- Sans détourage : portrait plein dans la fenêtre, cadré haut (`50% 15%`).
- **Le visage n'est jamais couvert** : ni numéro, ni badge, ni nom, ni particule. Les
  numéros vivent dans une bande latérale, hors de l'image.
- Échelle normalisée : les détourages remplissent la largeur de la fenêtre, ancrés en haut,
  quelle que soit leur proportion d'origine.
- Recadrage individuel : `extras.animeFocus` (admin, panneau Portrait) prime sur le défaut.
- Mode Réel : mêmes cadres, photo pleine fenêtre ; jamais de détourage sur une photo.

## 8. Compositions

- Asymétrie et diagonale : chaque écran a une diagonale qui porte la lecture.
- Superposition : matière → champ de lumière → cercle → personnage → plaque → marque.
- Pas de grille de cartes identiques quand le contenu n'est pas une collection. Une
  collection (l'annuaire) peut être une grille : chaque carte varie alors par sa tenue,
  sa légère inclinaison et son cercle.
- Pas de zone vide décorée, pas de rectangle orné sans contenu, pas de voile posé sur une
  image pour lire un texte : on déplace le texte.

### Carte de mage (annuaire, `app/styles/mage-card.css`)

Bande d'arcane à gauche (numéro romain sur la couleur du grade, grade à la verticale),
fenêtre en arche avec cercle magique et personnage, plaque du nom en lame noire ombrée à la
couleur du grade, marque de guilde tamponnée en bas à droite. Tenues : or (double cadre,
filet doré), astre (champ étoilé), brume (désaturé), mage (encre).

### Fiche (écran de statut)

Personnage entier, jamais masqué, nom en affiche, statistiques en lames, scènes de pouvoir
(spécial, bankai, extension du territoire) mises en scène par la composition et
l'illustration, jamais remplacées par des particules ou des formes abstraites.

## 9. Mouvement

Une transition est une forme : coupe diagonale, tache d'encre (Anime / Réel), tampon
(distinction), rotation de cercle (sélection d'une carte), éclair et arrêt (VS).
Durées : 140 à 260 ms pour l'interface, jusqu'à 1,2 s pour un cercle. Toujours interruptible.
`prefers-reduced-motion` : états finaux, aucun mouvement décoratif.

## 10. Interactions

Sélection d'une carte : elle se redresse, se lève de 8 px, son ombre s'allonge, son cercle
tourne de 60° et s'allume. Pression : 0,97. Focus clavier : contour à la couleur du grade,
décalé de 5 px. Au toucher, aucun contenu n'existe seulement au survol.

## 11. Thèmes

Sombre par défaut (nuit), clair (papier) via `html[data-theme="light"]`. Les cartes de mage
gardent leur papier chaud dans les deux thèmes (objet physique) ; le fond de page change.

## 12. Téléphone

Composition propre, pas une réduction : pile verticale, défilement natif sans détournement,
entrées pleine largeur ≥ 48 px, cartes en deux colonnes dès 320 px, aucun défilement
horizontal imposé pour un contenu principal.

## 13. Identité des rubriques

| Rubrique | Ambiance | Composition signature | Glyphe |
| --- | --- | --- | --- |
| Accueil | menu de pause chaleureux | lames + personnage hôte devant son cercle | flamme |
| Annuaire | salle des membres | cartes de mage | trois têtes |
| Fiche | écran de statut | personnage, lames de stats, scènes de pouvoir | marque du grade |
| Teams | jour de match | affiche du choc, terrain | écu |
| Wanted | tableau des primes | affiches clouées | viseur |
| Anniversaires | fête de guilde | guirlandes, vœux manuscrits | bougie |
| Bibliothèque | grimoires | rayonnage, couvertures | livre ouvert |
| Chronique | magazine japonais | couverture, sommaire, colonnes | livre ouvert |
| Cinéma | salle obscure | affiche, billet | bobine |
| Film de la semaine | avant-première | affiche unique, vote | bobine |
| Calendrier | grille de diffusion | frise horaire | phases de lune |
| Jeux | salle d'arcade | bornes, écrans titre | dé |
| Futilités / Atelier | atelier | salles, chevalets | pinceau |
| Bons Plans | tableau d'annonces de la guilde | annonces punaisées | clé |
| Admin | bureau du maître | sobre, professionnel, typographie commune | aucun |
| Fighters, QG | en pause | | |

## 14. Contenu

Rōmaji seulement (`npm run romaji:lint`) ; aucune donnée inventée ; aucune image, logo ni
interface reprise d'une œuvre existante. Les dessins (cercles, marques) sont originaux.

## 15. Méthode de recherche visuelle (toute refonte)

Références, sources et analyses : `design/references/` (`MOODBOARD.md`, `SOURCES.md`,
sous-dossiers persona, fairy-tail, metaphor, character-ui, typography, manga-editorial,
navigation, magic, textures, environment-art, motion-design).

1. **Chercher** : galeries officielles ou presse (captures d'éditeurs), articles d'interview
   sur l'interface, sites des jeux. Téléchargement par `curl` seulement, aucun script des sites
   visités. Hôte bloqué : le noter avec son lien dans `SOURCES.md`, ne rien en dire d'autre.
2. **Regarder vraiment** : planche contact de la galerie entière, puis pleine taille pour les
   images retenues. N'analyser que ce qui a été vu ; indiquer « pleine » ou « planche ».
3. **Analyser** : composition, hiérarchie, typographie, couleurs et contrastes, matières,
   profondeur, traitement du personnage, vide, originalité, mouvement, intégration de
   l'illustration. En tirer des principes, jamais des formes à recopier.
4. **Droits** : les images de jeux et d'artistes restent des références de conception. Dépôt
   public : fichiers image exclus de git (`design/references/.gitignore`), seules les URL et
   les analyses sont versionnées. Rien n'entre dans le site sans droit d'usage vérifié.
5. **Cible artistique** avant chaque rubrique : 3 à 6 références nommées, ce qu'on prend à
   chacune, la composition visée en ordinateur et en téléphone (exemple : section 4 de
   `MOODBOARD.md` pour la fiche membre).
6. **Ressources originales** : si une image manque, la spécifier (dimensions, format, usage,
   prompt sans nom d'artiste ni d'œuvre) et attendre la validation avant de la produire.
7. **Vérifier** : captures avant et après, ordinateur et téléphone, deux thèmes, comparées à la
   cible écrite.
