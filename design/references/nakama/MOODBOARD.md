# NAKAMA CROSSOVER : recherche visuelle

Recherche du 9 décembre 2026. Les images sont des copies locales hors git (`design/references/.gitignore`),
utilisées comme références de conception uniquement : aucune n'est intégrée au site.
Méthode : téléchargement direct des fichiers image (curl, sans exécuter de script), et pour les sites
officiels, capture dans Chromium **avec JavaScript désactivé** (aucun script des sites n'est exécuté).
Colonne « Vu » : `zoom` = regardé à 960 px et analysé ; `planche` = regardé sur planche contact (600 px).

## 1. Sources regardées

| Fichier (`design/references/nakama/`) | Jeu | URL | Vu |
| --- | --- | --- | --- |
| `iig/super-smash-bros-ultimate--main-menu.jpg` | Super Smash Bros. Ultimate | https://interfaceingame.com/wp-content/uploads/super-smash-bros-ultimate/super-smash-bros-ultimate-main-menu.jpg | zoom |
| `iig/super-smash-bros-ultimate--select-fighter.jpg` | idem | https://interfaceingame.com/wp-content/uploads/super-smash-bros-ultimate/super-smash-bros-ultimate-select-fighter.jpg | zoom |
| `iig/super-smash-bros-ultimate--challenger-approaching.jpg`, `--battle-winner`, `--collection`, `--score` | idem | même dossier, mêmes noms | planche |
| `iig/dragon-ball-fighterz--select-character.jpg` | Dragon Ball FighterZ | https://interfaceingame.com/wp-content/uploads/dragon-ball-fighterz/dragon-ball-fighterz-select-character.jpg | zoom |
| `iig/dragon-ball-fighterz--versus-loading.png`, `--victory`, `--results`, `--arcade-mode` | idem | même dossier | planche |
| `iig/blazblue-cross-tag-battle--main-menu.jpg`, `--character-select` | BlazBlue Cross Tag Battle (crossover) | https://interfaceingame.com/wp-content/uploads/blazblue-cross-tag-battle/ | planche |
| `iig/street-fighter-v--main-menu.png`, `--select.png` | Street Fighter V | https://interfaceingame.com/wp-content/uploads/street-fighter-v/ | planche |
| `iig/splatoon-2--level-completed.jpg` | Splatoon 2 | https://interfaceingame.com/wp-content/uploads/splatoon-2/splatoon-2-level-completed.jpg | zoom |
| `iig/splatoon-2--inspect-player.jpg`, `--map`, `--records`, `--shop` | idem | même dossier | planche |
| `iig/hi-fi-rush--main-menu.png` | Hi-Fi Rush | https://interfaceingame.com/wp-content/uploads/hi-fi-rush/ | planche |
| `iig/honkai-star-rail--character.png`, `--team`, `--menu` | Honkai: Star Rail | https://interfaceingame.com/wp-content/uploads/honkai-star-rail/ | planche |
| `sites/smash-home.jpg`, `sites/smash-roster.jpg` | Site officiel Smash Bros. | https://www.smashbros.com/en_US/ | planche |
| `sites/gbvsr.jpg` | Site officiel Granblue Fantasy Versus: Rising | https://rising.granbluefantasy.jp/en/ | planche |
| `sites/ggst.jpg` | Site officiel Guilty Gear Strive | https://www.guiltygear.com/ggst/en/ | planche |
| `sites/dbfz.jpg`, `tekken8.jpg`, `sparking.jpg`, `jumpforce.jpg`, `storm4.jpg`, `jojo.jpg` | Pages Bandai Namco Europe | https://en.bandainamcoent.eu/ | planche (gabarit éditeur, peu utile) |
| Références déjà locales (`../all-stars/`) : Street Fighter 6 (couverture, Sagat), NEO: The World Ends with You (deux visuels), Bomb Rush Cyberfunk, Zenless Zone Zero (cartes) | | voir `../all-stars/SOURCES.md` | regardées à nouveau sur planche |

## 2. Ce que montrent vraiment ces images

**Smash Ultimate, menu principal.** Cinq destinations, cinq couleurs franches (rouge, bleu, rose, vert,
jaune) en pans irréguliers séparés par un trait noir épais. Chaque pan a un pictogramme simple et un mot
court, et une phrase d'aide en bas qui change selon la sélection. Le centre est un médaillon d'illustration
de groupe. Leçon : **chaque destination est une couleur entière, pas un accent sur un fond commun.** Le
fond général est clair ou blanc ; le noir ne sert qu'aux séparations.

**Smash Ultimate, sélection.** Grille dense de vignettes portrait identiques (nom en capitales sous le
visage), puis en bas les « slots » des joueurs : grand portrait coloré par joueur, nom en grand, rang.
Leçon : la grille peut être neutre et dense **si le joueur sélectionné reçoit une scène énorme et colorée**.

**Dragon Ball FighterZ, sélection.** Les personnages choisis sont en pied, à grande échelle, devant un décor
lumineux orange et bleu ; la grille de vignettes est **inclinée en perspective** au premier plan, comme
une table. Le titre est lettré à la main (contour rouge). Leçon : la profondeur (personnages derrière, grille
devant) rend le roster vivant sans motif décoratif.

**DBFZ, écran VS et victoire.** Diagonale rouge et bleue, deux équipes face à face, lettrage « VS » peint.
Écran de résultats : personnage à mi-corps qui déborde du cadre, chiffres sur des bandes noires inclinées,
une note géante (S) en tache de peinture jaune. Leçon : **un chiffre peut être un événement graphique.**

**Splatoon 2.** Fonds saturés (vert menthe, violet), motifs répétés **liés au jeu** (tapis de rails), titre
en police arrondie très grasse posée de travers, minuteur sur pastille noire, personnage en grand qui sort
du cadre à droite. Écran d'équipement : cartes vives de couleurs différentes. Leçon : la couleur saturée peut
être la base, pas l'exception, à condition d'un noir franc pour l'information.

**BlazBlue Cross Tag Battle.** Crossover de quatre licences : drapeau à grandes bandes diagonales rouge,
blanc, bleu ; portrait géant à gauche ; grille de visages classée **par licence** (bandeau de logo par
ligne). Leçon : dans un crossover, l'origine de chaque personnage est montrée par une couleur ou un logo
de groupe, ce qui correspond exactement à nos logos d'œuvres.

**Street Fighter V.** Menu clair sur carte du monde beige, icônes fines, gros bloc illustré pour l'entrée
sélectionnée. Leçon : un menu lumineux, calme, reste « jeu de combat » grâce à l'illustration.

**Honkai: Star Rail (base de données).** Fond bleu nuit doux, vignettes verticales rectangulaires avec
rareté (étoiles) et élément (icône), filtre latéral par voie. Leçon : une vue « collection » dense et
lisible, avec un attribut graphique par carte (notre grade).

**Hi-Fi Rush.** Menu rouge et jaune posé sur une illustration en aplats cel-shading, panneau de menu
incliné. **NEO TWEWY.** Noir et blanc graphique, éclaboussures multicolores, personnages en groupe très
stylés, lettrage graffiti. **Bomb Rush Cyberfunk.** Vert acide et rouge, formes coupantes. **SF6.**
Peinture graffiti orange et bleue sur fond violet, typographie sans empattement très large et droite.
**ZZZ (cartes).** Cartes pastel transparentes avec cadres légers, stickers : la collection peut être douce.

**Sites officiels.** Smash (site) : fond blanc, logo japonais, rangée de tuiles carrées colorées pour les
rubriques. GBVSR : illustration de groupe pleine page très colorée (violet, bleu, rose). GGST : symbole
de saison rose et cyan sur fond sombre, typographie de titre énorme en filigrane. Les pages Bandai Namco
Europe (DBFZ, Tekken 8, Sparking! ZERO, Jump Force, Storm 4, JoJo ASBR) sans JavaScript n'affichent qu'un
gabarit d'éditeur et des visuels clés : elles ne renseignent pas sur l'interface des jeux.

## 3. Principes retenus pour NAKAMA CROSSOVER

1. **Une rubrique = un univers de couleur entier** (fond, aplats, texte), pas un accent sur du noir.
2. **Le fond clair est permis** et souvent préférable ; le noir sert de trait et d'information.
3. **Profondeur plutôt que décor** : personnages en arrière-plan, information au premier plan.
4. **Le membre sélectionné reçoit une scène** ; la grille peut rester dense et simple.
5. **L'origine se lit d'un coup d'œil** : logo de l'œuvre et couleur de grade sur chaque vignette.
6. **Les chiffres sont des événements** (score, statistiques, compte à rebours) dans une police technique.
7. **Le titre n'est pas toujours en capitales italiques** : mélange de casse, largeur et graisse variables.
8. Aucune rosace, aucune arche répétée, aucun parchemin, aucun noir et or dominant.

## 4. Non couvert (et pourquoi)

| Source | Problème | Pour l'ouvrir |
| --- | --- | --- |
| Crunchyroll Anime Awards (`www.crunchyroll.com`) | refusé par le proxy réseau | autoriser `www.crunchyroll.com` |
| Kingdom Hearts (`www.kingdomhearts.com`), NEO TWEWY officiel (`www.square-enix-games.com`) | refusés | autoriser ces hôtes |
| Capcom, Marvel vs. Capcom (`www.capcom.com`, `www.marvelvscapcom.com`), Street Fighter 6 (`www.streetfighter.com`) | refusés | idem |
| KOF XV (`www.snk-corp.co.jp`), One Piece Bounty Rush (`onepiece-bountyrush.com`), JoJo ASBR officiel (`www.jojoasbr.com`), Tekken 8 officiel (`tk8.tekken-official.jp`), Sparking! ZERO officiel, DBFZ officiel (`dbfz.bn-ent.net`) | refusés | idem |
| Pokémon Masters EX (`pokemonmasters-game.com`) | erreur 500 du site | réessayer plus tard |
| RPGFan (galeries) | 406 sans identifiant de navigateur ; non contourné | |
| Game UI Database, Behance, Awwwards, ArtStation | déjà bloqués lors des recherches précédentes (voir `../SOURCES.md`) | |
| Gematsu, Famitsu, MobyGames, Wikimedia Commons | refusés par le proxy | autoriser ces hôtes |
| Magazines japonais, databooks, cartes physiques | aucune source légale accessible | numérisations fournies par toi |

Les jeux Tekken 8, Jump Force, J-Stars, Naruto Storm 4, Granblue Versus (interface), KOF XV, MvC3,
Bounty Rush, JoJo ASBR, Pokémon Masters, Kingdom Hearts et TWEWY (interface) **n'ont pas été analysés
en tant qu'interfaces** : je n'en ai vu que des visuels clés ou rien.
