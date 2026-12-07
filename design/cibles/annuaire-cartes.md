# Cible artistique · Annuaire, cartes de collection de mages

## Analyse avant (captures-v5/annuaire-cartes-de-mage.png)
Carte en papier avec bande noire verticale (numéro, grade) : lecture de badge d'identification.
Une seule matière pour tous les grades, quatre tenues à peine différentes. Logos de séries :
One Piece avec damier incrusté, Bleach et City Hunter sur fond blanc.

## Références
| Référence | Principe structurel retenu |
| --- | --- |
| character-ui/p3r-carte-persona | carte à cadre métallique biseauté, numéro dans un coin, reflet au survol |
| character-ui/unicorn-fiche-unite | cadre orné, contenu sobre ; l'ornement va au cadre |
| magic/fee-banniere-embleme | cartouche doré pour le nom |
| character-ui/ft-rang-guilde | grade en médaillon rond |

## Trois compositions explorées
- **A. Carte d'arcane** : cadre de matière, panneau papier, arche, numéro et médaillon dans
  les coins, nom gravé en cartouche centré. Retenue.
- **B. Affiche Wanted** : portrait carré, nom en bas en pochoir. Rejetée : c'est l'identité de
  la rubrique Wanted.
- **C. Carte holographique plein cadre** : portrait jusqu'aux bords, texte sur l'image.
  Rejetée : texte posé sur le portrait (interdit, et visages couverts).

## Matières par grade (app/styles/mage-card.css, attribut data-g)
Fondateur feuille d'or et guilloché ; Monarque or et velours cramoisi, damassé ; Ex Monarque
bronze patiné, sépia, hachures ; Ordre Céleste argent, nuit étoilée ; New G dorée laque rose,
irisé ; Futurs Espoirs émail azur, rayons d'aube ; Vieux Briscard cuir sarcelle cousu, courbes
de niveau ; Fantôme étain givré, brume ; Revenant obsidienne violette, filet d'or.

## Comparaison et audit
- La bande d'identification a disparu ; la carte se lit comme une pièce de collection.
- Visages : rien dans l'arche ; le badge de distinction est posé sur le bord bas de l'arche.
- Portraits : 40 détourages vérifiés, 9 écartés (lib/cutout.ts).
- Logos : fonds blancs et damier retirés (One Piece, Bleach, City Hunter). Les logos de
  Bleach, Dragon Ball Z et L'Attaque des Titans contiennent une ligne en japonais intégrée
  au dessin ; non retouchée (logos de tiers), signalée.
