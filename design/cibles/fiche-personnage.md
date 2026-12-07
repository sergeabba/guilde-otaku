# Cible artistique · Fiche membre, vue Personnage (écran de statut)

## 1. Analyse de la page avant (captures/fiche-avant-1440.png)
Portrait au centre sur une dalle oblique, nom à gauche, trois chiffres géants à droite, puis
un parchemin (bio, état civil, distinctions). Défauts : composition en trois blocs posés
côte à côte sans relation avec le personnage ; grandes zones vides à gauche sous le nom ;
pouvoirs absents du premier écran ; distinctions, affinités et univers favoris relégués ou
absents ; sceau estompé décoratif ; détourages abîmés (fond d'origine conservé).

## 2. Références (design/references/)
| Référence | Ce qu'on en prend (structure) |
| --- | --- |
| character-ui/metaphor-statut-archetype | trois colonnes autour d'une figure en pied devant un grand cercle ; identité + statistiques (libellé, barre, chiffre) à gauche ; compétences en liste à droite |
| character-ui/metaphor-equipe | mot-titre géant coupé par le bord haut ; le groupe en file de visages |
| character-ui/p5r-statut-persona | l'entrée sélectionnée devient une lame qui déborde vers la figure ; chiffres alignés sur une colonne |
| character-ui/unicorn-fiche-unite | ornement au cadre, pas sur la donnée ; données denses mais alignées |
| character-ui/ft-rang-guilde | le grade comme médaillon rond |

## 3. Trois compositions explorées
- **A. Archétype** (Metaphor) : colonnes identité / figure / arts, mot-titre géant au trait,
  bande diagonale du grade derrière la figure, pied avec affinités et univers favoris.
- **B. Arcane** (P5R) : figure décentrée sur une grande coupe diagonale, nom en collage,
  toutes les données en lames rayonnant depuis la figure. Rejetée : les lames rayonnantes
  croisent le visage sur téléphone et rendent les données illisibles.
- **C. Dossier** (Unicorn Overlord) : figure dans un tableau à gauche, panneaux de données
  encadrés à droite. Rejetée : c'est la vue « Fiche » ; perte de l'aplomb Persona.

**Choix : A**, avec la sélection en lame de B (premier pouvoir).

## 4. Cible concrète
Ordinateur : 25 % identité, figure centrale, 28 % arts. Prénom géant au trait à la couleur du
grade, coupé par le haut. Bande diagonale tramée du grade derrière la figure. Cercle magique
du grade derrière la tête. Premier pouvoir en lame papier qui déborde de 64 px vers la figure
(sous le visage). Distinctions en étoiles dorées. Pied : affinités (vrais liens) à gauche,
univers favoris (jaquettes) à droite. Téléphone : nom, grade, figure, statistiques, arts,
distinctions, affinités, univers. Sans détourage fiable : portrait en tableau incliné à
cadre papier.

## 5. Comparaison résultat / cible (captures-v5/fiche-v6-*.png)
- Conforme : trois colonnes, figure dominante, mot-titre, lame débordante, médaillon.
- Écart : quand un membre n'a ni distinction ni univers favori, la colonne droite et le pied
  sont courts ; le vide est alors porté par le mot-titre et la bande, acceptable.
- Détourages : 40 vérifiés un par un sur fond magenta ; 9 écartés (`lib/cutout.ts`, REJECTED).

## 6. Audit anti-générique
- Pas de grille de cartes, pas de dégradé décoratif, pas de voile sur image : OK.
- Pas de visage couvert : la lame déborde à hauteur du buste ; vérifié sur 4 membres.
- Le mot-titre au trait n'est pas un filigrane répété : un par écran, coupé, structurel.
