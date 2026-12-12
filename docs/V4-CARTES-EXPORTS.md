# V4 : cartes de collection, exports natifs, archives, affiches

Aucune nouvelle migration Supabase. Les réglages de carte vivent dans `fighters.extras.card`
(colonne JSON déjà en place) ; archives et ambassadeurs dans `site_settings`
(`scripts/migrations/2026-12-11_site_settings.sql`). Les deux migrations du 12/12/2026
(`2026-12-12_awards_2026_vingt_six_categories.sql`, `2026-12-12_roys_homme_annee_2025.sql`)
restent à lancer par toi si ce n'est pas fait ; `2026-12-12_verifications.sql` dit, en lecture
seule, si elles l'ont été. Ne relance pas une migration déjà appliquée.

## Carte de collection

- Ordre de priorité : portrait anime, personnage, identité (thème), univers, pouvoirs, réglages
  de l'admin ; le grade n'apparaît que dans le sceau (nom, emblème, métal).
- 16 familles artistiques, 15 polices sous licence OFL (`assets/fonts/card/README.md`), 6
  compositions, 8 éditions : Original Character, Gravure D.3 (inchangée), Character Signature,
  Manga, Cinématique, Collector, Anniversaire (date requise), Awards (distinction réelle requise).
- Une édition indisponible répond 422 avec la raison, jamais une autre édition en silence.
- Police qui ne couvre pas un nom : bascule déclarée (`X-Card-Font-Fallback`) et avertissement.

### Administration (Membres, onglet Portraits, « Carte de collection »)

1. Choisir l'édition, la famille, la composition, les couleurs, le fond, la texture, le cadre,
   le motif, l'effet et son intensité, le cadrage du portrait, la typographie, les éléments
   visibles. L'aperçu est rendu par le vrai moteur (rien n'est écrit).
2. « Verrouiller » inscrit la famille et les couleurs calculées : thème, portrait ou changement
   de grade ne modifient plus la carte.
3. « Revenir à l'automatique », « Annuler les changements », « Copier » puis « Coller » sur une
   autre fiche (dupliquer), « Réglages précédents » (5 derniers, restaurables).
4. « Enregistrer » la fiche : l'état précédent part dans l'historique.

## Exports natifs

Rendu Satori puis rastérisation librsvg directement à la taille finale (aucun agrandissement).
Les masques de débordement rectangulaires de Satori sont retirés avant rastérisation (rendu
identique au pixel, 2K environ 4 fois plus rapide).

| Représentation | HD | 2K | UHD |
| --- | --- | --- | --- |
| Carte 2:3 | 1080 × 1620 | 2048 × 3072 | 4096 × 6144 |
| Carte 4:5 / Gravure / Planche | 1080 × 1350 | 2048 × 2560 | 4096 × 5120 (carte seulement) |
| Story / Paysage | 1080 × 1920 / 1920 × 1080 | 1440 × 2560 / 2560 × 1440 | non |
| Personnage Complète / Databook A4 | 1240 × 1754 | 2480 × 3508 | non |

Temps mesurés en local (serveur de dev) : carte HD 1,5 à 2 s ; carte 2K 1,7 à 4,6 s ; Gravure 2K
6 s ; Planche 2K 8 s ; carte UHD 8,7 s. Limite : 30 demandes 2K et 6 UHD par minute et par IP.
PNG transparent : carte, format natif, PNG. PDF : page à l'aspect de l'image (A4 si A4).

## Archives des Awards

- Enregistrer exige la version lue : si quelqu'un a enregistré entre-temps, 409 et rien n'est
  écrit (recharger la page).
- Chaque écriture garde la liste remplacée en sauvegarde serveur ; « Rétablir la sauvegarde ».
- « Origine » télécharge d'abord une copie JSON de la liste actuelle.
- Lecture Supabase en échec : la page /awards l'annonce au lieu de présenter une liste
  ancienne comme actuelle ; l'API ne met rien en cache partagé.

## Affiches confidentielles (propriétaire)

Formats : 1080 × 1350, 1080 × 1080, 1080 × 1920, 1920 × 1080, 2160 × 2700 (natif ×2), A4
2480 × 3508 (PDF). Types PNG, JPEG, PDF ; ZIP de toutes les catégories validées. Refus vérifiés :
sans session 401, session admin seule 403. Cache privé, chaque export inscrit au journal.
Le pourcentage n'apparaît que si « afficher le pourcentage » est coché pour ce résultat.

## Jaïze d'Or

Distinction honorifique : jamais de nommé, jamais de bulletin (refus serveur même si son statut
était modifié), une page d'hommage dans la cérémonie. Testé sur la démo locale isolée
(`AWARDS_DEMO=1`, catégorie « Démonstration : Jaïze d'Or »).

## Safari iOS

Non testé sur un vrai iPhone (Chromium en émulation seulement). Procédure : ouvrir une fiche,
« Carte », « Télécharger la carte », choisir 2K puis « Télécharger » ; si Safari ouvre l'image au
lieu de l'enregistrer, l'appui long sur l'image proposée dans le studio permet « Enregistrer
dans Photos ». Vérifier aussi l'admin Membres, onglet Portraits, aperçu de carte.
