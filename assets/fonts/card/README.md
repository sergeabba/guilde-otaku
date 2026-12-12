# Polices des cartes de collection

Polices sous licence SIL Open Font License 1.1 (texte complet : `OFL.txt`), issues du catalogue
Google Fonts. Chaque fichier est une instance statique réduite (fontTools) aux jeux latin et
latin étendu plus la ponctuation française, pour un rendu serveur next/og rapide.

`coverage.json` liste les plages de caractères réellement présentes dans chaque fichier. Le moteur
(`lib/og/card-fonts.ts`) vérifie qu'un nom est entièrement couvert avant d'utiliser une police ;
sinon il bascule sur la police de secours déclarée (`FONT_FALLBACK` dans `lib/card/design.ts`) et
le signale (en-tête `X-Card-Font-Fallback`, avertissement dans le studio et l'administration).
Aucun remplacement silencieux.

| Fichier | Police | Style |
| --- | --- | --- |
| card-bangers.ttf | Bangers | Bande dessinée |
| card-kaushan.ttf | Kaushan Script | Calligraphie au pinceau |
| card-playfair.ttf | Playfair Display (graisse 800) | Éditorial |
| card-cinzel.ttf | Cinzel Decorative | Fantasy |
| card-medieval.ttf | MedievalSharp | Médiéval |
| card-fraktur.ttf | UnifrakturMaguntia | Gothique |
| card-bebas.ttf | Bebas Neue | Cinématographique |
| card-orbitron.ttf | Orbitron (graisse 800) | Futuriste (sans « » ni ·) |
| card-audiowide.ttf | Audiowide | Cyberpunk |
| card-anton.ttf | Anton | Sport |
| card-caveat.ttf | Caveat (graisse 700) | Manuscrit |
| card-cormorant.ttf | Cormorant Garamond (graisse 700) | Élégant |
| card-fell.ttf | IM Fell English SC | Gravure |

Dela Gothic One et Barlow (Condensed) viennent de `assets/fonts/`, déjà utilisées par le site.
