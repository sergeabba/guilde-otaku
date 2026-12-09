# NAKAMA CROSSOVER : rapport d'étape 1

État au 9 décembre 2026. Ce lot contient : la suppression du QG, la recherche visuelle, la planche
typographique et des palettes, et les quatre directions prototypées. **Rien n'est encore appliqué au
site réel.** On attend ton choix avant de généraliser.

## 1. Suppression du QG (fait)

- La rubrique est retirée de la navigation, de l'accueil, des glyphes et du sommaire.
- `app/qg` est supprimé (5 fichiers).
- `/qg` et `/qg/...` redirigent vers `/` (308, dans `next.config.ts`).
- Vérifié : aucune page ni le plan du site ne pointe encore vers `/qg`.

## 2. Recherche visuelle

Le dossier complet est `design/references/nakama/MOODBOARD.md`. Il donne les sources, les URL et
ce que montrent les images, et seules les images effectivement regardées y figurent.

- **Interfaces regardées** : Smash Ultimate, Dragon Ball FighterZ, BlazBlue Cross Tag Battle,
  Street Fighter V, Splatoon 2, Hi-Fi Rush, Honkai: Star Rail.
  - Source : interfaceingame.com.
- **Sites officiels regardés** : Smash, Granblue Versus Rising et Guilty Gear Strive.
  - Les sites ont été capturés sans JavaScript, donc aucun de leurs scripts n'a été exécuté.
- **Anciennes références relues** : SF6, NEO TWEWY, Bomb Rush Cyberfunk, ZZZ.
- **Non couvert** : la liste est dans le moodboard, section 4. La plupart des sites sont refusés
  par le proxy réseau. Les plus utiles à autoriser, si tu le souhaites :
  - `www.crunchyroll.com` (Anime Awards) ;
  - `www.kingdomhearts.com` ;
  - `www.square-enix-games.com` ;
  - `www.capcom.com`.
- **Images** : elles restent hors git, comme références seulement. Aucune n'est intégrée au site.

## 3. Typographies et palettes

La planche est sur `/studio/nakama/typo`.

- **Associations comparées** : six, sur le même texte réel, celui du membre de la semaine.
- **Associations écartées** : deux.
  - Big Shoulders, Rajdhani et Urbanist : trop proche de l'ancienne direction.
  - Oxanium : trop froide.
- **Polices** : 15 familles, auto-hébergées, licence SIL OFL. Les fichiers de licence sont dans
  `public/fonts/nakama/`.
- **Palettes** : une par rubrique (14), d'après le tableau du brief.
  - Les couleurs de grade ne changent pas.
  - Le texte posé sur une couleur de rubrique est calculé par contraste (WCAG).

## 4. Les quatre directions

**Où les voir** : `/studio/nakama?d=a|b|c|d&s=home|roster|perso|carte|awards|hall`, avec les options
`&m=ID` (membre) et `&face=real` (photo réelle). La page est visible en développement et sur l'aperçu
Vercel protégé ; le site public renvoie 404. Les planches de captures (ordinateur 1440 px et téléphone
390 px) sont dans `docs/nakama/captures/`.

### A · Crossover Core

| | |
| --- | --- |
| Ambiance | Fond clair, bleu électrique, rouge, jaune |
| Typographie | Bricolage Grotesque (casse mixte), Space Grotesk, Manrope |
| Accueil | Mosaïque de modes de tailles différentes, chacun dans la couleur de sa rubrique, avec le membre hôte en bordure. Une barre d'aide suit la sélection, comme dans Smash. |
| Annuaire | Aperçu fixe et grille dense |

### B · Arcade Burst

| | |
| --- | --- |
| Ambiance | Violet profond (pas noir), magenta, lime, orange |
| Typographie | Unbounded, Chakra Petch, Sora |
| Portraits et noms | Portraits en autocollants découpés, noms sur bandeaux inclinés, trame d'impression |
| Accueil | Liste de modes d'arcade qui s'ouvre sur place |
| Annuaire | Grande scène du membre choisi, grille inclinée en perspective sur ordinateur, comme dans DBFZ |

### C · Anime Festival

| | |
| --- | --- |
| Ambiance | Crème, corail, ciel, tournesol, menthe |
| Typographie | Syne, Familjen Grotesk |
| Forme | Programme de festival éditorial ; portraits en impression riso, avec un aplat décalé |
| Accueil | Rubriques en billets |
| Annuaire | Catalogue, ou liste serrée |
| Hall of Fame | Bibliothèque de volumes |

### D · Battle Network

| | |
| --- | --- |
| Ambiance | Gris clair, marine, turquoise, volt, orange |
| Typographie | Anybody (condensée variable), Tomorrow, Plus Jakarta Sans |
| Forme | Repères d'interface de match ; radar tracé avec les trois statistiques réelles |
| Accueil | Réseau de rubriques avec de vrais compteurs : membres, distinctions, prochain anniversaire |
| Annuaire | Tableau triable, ou collection |
| Hall of Fame | Classement |

### Points communs aux quatre directions

- **Données** : toutes les données sont réelles et lues sans aucune écriture. L'annuaire couvre les
  49 membres, avec les filtres par grade, les tris (N°, nom, palmarès, force), les vues Roster et
  Collection, et la bascule Anime / Réel.
- **Les trois logos** sont nommés à part : « Grade » (emblème), « Anime du grade », « Œuvre favorite ».
- **Navigation au toucher en deux temps** : le premier appui sélectionne et affiche l'aperçu, le
  second ouvre ; le bouton « Ouvrir » ouvre aussi. Testé au toucher dans Chromium.
  - Les 4 accueils et 2 annuaires passent : le premier appui reste sur la page, le second navigue.
  - Un défilement ne produit jamais de clic, donc ne sélectionne rien.
- **Noms** : un nom composé n'est jamais coupé au trait d'union (Leyna-Chloé). La taille suit le mot
  le plus long.
- **Cartes 1080 × 1350**, éprouvées sur quatre cas réels : le membre choisi, le nom le plus long
  (22 signes), le plus de distinctions, et une photo réelle.
- **Awards** : l'état réel est affiché (« aucune édition ouverte »).
  - Les nominations n'utilisent **aucune catégorie** : la mention « exemple de mise en page » est
    visible.
  - Les lauréats affichés sont les distinctions réelles des fiches.
- **Hall of Fame** : les 15 distinctions réelles (`hallOfFame`), regroupées en volumes par année,
  avec les plus distingués. Aucune n'est présentée comme un résultat de vote.

## 5. Identification des votants : options à choisir

Le module actuel utilise des codes personnels à usage unique : l'administrateur les distribue, et
seul un condensé est stocké. Les options possibles :

1. **Code personnel (actuel)**
   - Avantages : aucun compte à créer, anonymat fort.
   - Limite : il faut distribuer les codes à la main.
2. **Lien personnel envoyé à chacun** (le code est dans l'URL)
   - Avantage : un seul clic pour voter.
   - Limite : le lien peut être transféré à quelqu'un d'autre.
3. **Connexion par compte membre** (Supabase Auth)
   - Avantage : pas de doublon possible.
   - Limites : il faut créer les comptes, et la confidentialité du vote demande d'exiger une
     séparation stricte entre identité et bulletin.
4. **Code plus vérification par l'administrateur avant le dépouillement**
   - Avantage : la plus sûre.
   - Limite : la plus lourde.

Recommandation : garder l'option 1. Si la distribution des codes pose problème, passer à l'option 2.

## 6. Vérifications

- **Code** : TypeScript sans erreur, 392 tests passés.
- **Lint** : ESLint sur le dossier sans erreur. Il reste des avertissements `<img>` : ce sont des
  portraits distants, comme ailleurs sur le site.
- **Rōmaji et build** : `romaji:lint` propre, build de production réussi.
- **Débordement horizontal mesuré** : aucun, à 320, 375 et 430 px sur les 24 écrans.
  - Corrigé en cours de route : les colonnes de grille implicites sur mobile, le recouvrement d'une
    image par la pastille de compteur (A, Hall of Fame) et une erreur d'hydratation (un `div` dans un
    `p`).
- **Captures** : regardées une par une.
- **Safari iOS** : **non testé**. Seul Chromium a été émulé. Le geste en deux temps n'utilise que
  des clics et `pointerType`, sans logique de défilement, mais il faudra le vérifier sur un iPhone.

## 7. Critique honnête avant ton choix

- **A** : la plus lisible et la plus proche d'un « crossover » de jeux.
  - Risque : les tuiles rappellent fort le menu de Smash.
  - La bande diagonale revient sur plusieurs écrans : à doser.
- **B** : la plus énergique.
  - Le fond violet foncé reste une page sombre, mais pas noir et or.
  - Lisibilité un peu plus faible sur les longs textes.
- **C** : la plus chaleureuse et la plus « magazine ».
  - Syne est très large : les noms longs passent sur trois lignes.
  - L'accueil donne beaucoup de place à un seul portrait.
- **D** : la plus fonctionnelle (tableau, radar, compteurs).
  - Risque : un côté tableau de bord si on l'étend à tout le site.
- **Manques communs** à traiter après ton choix :
  - le mouvement est minimal : une seule apparition, sans chorégraphie ;
  - Awards : le révélé de la cérémonie et l'affiche du gagnant ne sont pas refaits ;
  - Personnage : les scènes de pouvoir, la vue Fiche (databook), la vue Planche et le studio de
    téléchargement n'ont pas encore été déclinés.

Il est aussi possible de mélanger les directions, par exemple la navigation de A avec l'annuaire de D
et les Awards de C.
