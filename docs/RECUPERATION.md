# Récupération des fonctionnalités des anciennes branches

État au 9 décembre 2026. Branches comparées à `main` (`29e5773`).

## Branches

| Branche | Commits absents de main | Conclusion |
| --- | --- | --- |
| `claude/guilde-niveau-superieur` | 87 | Seule source à récupérer (DA v5 « mages », prototypes, studio d'export, relations). |
| `apercu-guilde` | 87 | Copie exacte de la précédente (aucune différence). |
| `claude/awards-integration` | 0 | Déjà fusionnée. |
| `claude/v42-fr-search`, `fighters-v2`, `profile-music`, `skills-setup`, `superpowers`, `laughing-maxwell-7hlhf5`, `v4-phase-a` | 0 | Déjà dans main, rien à reprendre. |

Les prototypes (`app/studio/*`, `app/explo/*`, `app/specimens`) et la DA v5 complète ne sont pas
repris tels quels : on reprend la fonction, on la redessine dans la DA de main.

## Inventaire fonctionnel

| Fonction | Ancienne branche | Main aujourd'hui | Décision |
| --- | --- | --- | --- |
| Relations Kizuna / Kyōmei / Nakama | `lib/relations*.ts`, `/admin-relations`, `/liens`, migration `2026-12-07_member_relations.sql` | Absent | **Lot 1.** Repris : logique et migration (relue, inchangée), admin simplifié, page publique et bloc sur la fiche dans la DA de main. |
| Mode Anime / Réel / Les deux | `lib/face.ts`, `FaceToggle` (préférence globale) | Fiche : vue anime / réel / duo ; Awards : préférence séparée (`app/awards/face.ts`) | **Lot 2, fait.** Une seule préférence (`guilde-face`) pour l'accueil, la mise à l'honneur, les Awards, les Teams, les Liens et la fiche ; « Les deux » = vue duo sur la fiche, médaillon photo ailleurs. |
| Studio de téléchargement (PNG, JPEG, PDF ; publication 1080×1350, story 1080×1920, fond d'écran 1920×1080, A4) | `lib/export/*`, `ExportStudio`, `/api/export/member` | Carte et planche en JPEG, formats post / story / large | **Lot 3, fait.** Les gabarits de main (carte, planche) sont gardés ; `/api/card/member` gagne le format A4 (300 ppp), le PNG, le PDF (repris tel quel : `lib/pdf.ts`) et le choix du portrait. Fenêtre `ExportSheet` avec aperçu du vrai fichier. Les anciennes mises en page (`lib/export/layouts/*`) ne sont pas reprises : elles suivaient l'ancienne DA. |
| Fiche Personnage, scènes de pouvoir | `CharacterSheet`, `PowerScene`, `lib/power-scene.ts` | Absent | **Lot 4.** Nouvelle vue « Personnage » de la fiche, scènes de pouvoir issues des vrais pouvoirs (`extras`). |
| Fiche Databook (dossier) | `dossier.css`, vue dossier | Vue « Fiche » | **Lot 4.** Fusion dans la vue Fiche (photos, tampons, palmarès enrichi). |
| Planche manga | `MemberPlanche` refait (cases, bulles) | Planche simple | **Lot 4.** Reprise du découpage amélioré. |
| Cartes de collection | `lib/export/layouts/carte.tsx`, matières par grade | `MemberCard` + `/api/card/member` | **Lot 3.** Carte exportable riche (grade, distinctions, logo d'œuvre). |
| Zoom et recadrage des portraits | `PortraitPanel` (aperçu), zoom dans le studio | `PortraitPanel` (cadrage), `PortraitZoom` | **Lot 3 / P3.** Ajouter le zoom (échelle) à côté du point de cadrage, avec aperçu dans chaque format. |
| Palmarès enrichis | `Insignes`, `AwardsEditor` | `MemberAwards`, `AwardsEditor` | **Lot 4.** Insignes sur la fiche (année, catégorie, lien Hall of Fame). |
| Logos des œuvres | `lib/series-logo.ts` modifié | `lib/series-logo.ts`, `/api/series-logo` | **Lot 3.** Reprendre les ajustements (logos clairs sur fond sombre). |
| Archives et programmation des Otaku à l'honneur | `lib/hebdo.ts` (prototype) | **Fait** (`/a-l-honneur`, `/admin-accueil`) | Terminé dans R1. |
| Améliorations techniques | `lib/overlay-lock.ts`, `OffscreenPause`, `tiny-image`, `local-image` | Présents dans main | Déjà repris. |

## Règles pour chaque lot

- Données réelles uniquement : aucune relation, aucun pouvoir, aucune distinction inventés.
  Les relations ne sont jamais déduites des biographies ; elles ne paraissent qu'après accord des deux membres.
- Toute migration est écrite, relue et expliquée, puis lancée par le propriétaire seulement.
- Chaque lot : tests, captures ordinateur et iPhone, build, puis commit sur sa branche ; fusion dans main après accord.
