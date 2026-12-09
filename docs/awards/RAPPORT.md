# Guilde Otaku Awards : rapport de livraison

Branche `claude/awards-integration`, créée depuis `main` : seul le module Awards est repris de
`claude/guilde-niveau-superieur` (conservée comme sauvegarde), avec son interface adaptée à la DA
d'origine de `main`. Rien n'est fusionné dans `main`. Aucune migration n'a été lancée
sur la base de production, et aucune catégorie officielle 2026 n'existe : la version publique affiche
l'état d'attente tant que l'organisation n'a rien créé.

## 1. Ce qui est livré

| Partie | Où | Rôle |
| --- | --- | --- |
| Page publique | `/awards` (`app/awards/`) | Identité, compte à rebours, programme, catégories, nommés, vote par code, lauréats publiés, Hall of Fame, archives |
| Studio admin | `/admin-awards` (`app/admin-awards/`) | Éditions, catégories et nommés, votants et codes, onglet Résultats réservé au propriétaire |
| Mode cérémonie | `/admin-awards/ceremonie?edition=ID` | Séquence plein écran, propriétaire seulement |
| Affiches | `/api/awards/poster` | Publication 1080×1350, story 1080×1920, paysage 1920×1080, nommé ou lauréat publié |
| Moteur | `lib/awards/engine.ts`, `tally.ts` | Validation des réponses, dépouillement, départage |
| Serveur | `lib/awards/server.ts`, `store.ts`, `http.ts`, `secrets.ts`, `rate.ts` | Projection publique, codes, propriétaire, limitations, journal |
| Hall of Fame | `lib/awards/hall.ts` | Lu depuis `extras.awards`, `badge` et `with` des fiches |
| Migration | `scripts/migrations/2026-12-08_awards.sql` | Huit tables neuves, une fonction, RLS, DOWN |

Intégrations : entrée « Awards » dans la navigation (groupe La Guilde, rōmaji « Hyōshō »), le sommaire
mobile, le pied de page, la recherche (Ctrl K) et le plan du site, qui lisent tous `app/config/nav.ts` ;
onglet « Awards » dans l'administration. L'accueil de `main` n'est pas modifié. Les lauréats publiés
sont inscrits dans `extras.awards` et apparaissent donc sur les fiches par le composant
`MemberAwards` existant.

Adaptation à `main` : `lib/awards/members.ts` (membres publics, rangs, portraits, séries),
`lib/awards/assets.ts` et `render.ts` (affiches avec les polices du site : Dela Gothic One, Barlow,
Barlow Condensed), `app/awards/face.ts` (choix portrait anime ou réel). Styles réécrits sur les
jetons `gk-` (traits, ombres dures, trame), sans dégradé ni ornement doré.

Hall of Fame « bibliothèque des légendes » : vue Volumes (un volume par année, le plus ancien est le
volume I, les distinctions sans année vont dans le hors-série) et vue Collections (par membre).
Uniquement les distinctions réellement présentes sur les fiches.

## 2. Modèle de données

Toutes les tables ont la RLS activée **sans aucune policy** : ni la clé publique ni un compte connecté
ne lit ou n'écrit quoi que ce soit. Seul le serveur du site (clé de service) y accède, après ses
propres contrôles.

| Table | Contenu | Visibilité |
| --- | --- | --- |
| `awards_editions` | Année, titre, accroche, règlement, dates (nominations, ouverture, clôture, cérémonie), statut, couleur | Publique une fois annoncée |
| `awards_categories` | Titre, question, emblème, type de scrutin, configuration, statut | Publique hors brouillon |
| `awards_nominees` | Type (membre, duo, groupe, équipe, anime, manga, jeu, musique, événement, création, autre), membres liés, titre, visuel, retrait | Publique à partir des nominations |
| `awards_voters` | Libellé, membre, **empreinte HMAC du code**, 4 derniers caractères, révocation, participation | Admin (jamais les choix) |
| `awards_ballots` | Clé de bulletin (seconde empreinte HMAC, autre domaine), édition | Personne : ni votant ni date |
| `awards_answers` | Bulletin, catégorie, réponse | Propriétaire seulement, par le décompte |
| `awards_results` | Lauréats validés, empreinte du décompte, motif de départage, intitulé, mention, message, pourcentage publié éventuel, date de publication, membres déjà crédités | Publique seulement après publication |
| `awards_audit` | Actions sensibles (connexion propriétaire, validation, publication, synchro, révocation) | Propriétaire, sans code ni choix |

Secret du bulletin : un bulletin n'est relié ni au votant ni à une heure. Sans le code, la base seule ne
permet pas de savoir qui a voté quoi. La fonction `awards_cast_ballot` vérifie, dans une seule
transaction : code actif, édition ouverte et dans ses dates, catégories ouvertes, modification permise.

## 3. Migration à valider (non lancée)

`scripts/migrations/2026-12-08_awards.sql` : crée les huit tables, les index, la fonction de vote,
active la RLS et réserve la fonction à `service_role`. Ne touche ni `fighters`, ni
`member_relations`, ni aucune distinction existante. Indépendante de
`2026-12-07_member_relations.sql`. La section DOWN supprime uniquement les objets `awards_*`.

Vérifiée sur un Postgres 16 local jetable (`scripts/qa/awards/`) : 11 refus attendus sur 11 (catégorie
fermée, code inconnu, votant révoqué, hors délai, édition en pause, modification verrouillée, doublon,
écriture refusée à `anon`, fonction refusée à `anon`, second accès actif, titre invalide), puis DOWN :
plus aucun objet `awards_*`.

**Pour l'exécuter** (après ton accord seulement) : éditeur SQL Supabase, coller la section UP, puis les
requêtes de la section VÉRIFICATION (toutes les tables à `true`, 0 policy).

## 4. Configuration à faire (jamais dans le chat)

Dans Vercel, Project Settings, Environment Variables (Preview puis Production) :

- `AWARDS_CODE_PEPPER` : chaîne aléatoire d'au moins 32 caractères. Sert aux empreintes des codes.
  Ne jamais la changer pendant une édition : tous les codes deviendraient invalides.
- `AWARDS_OWNER_SECRET` : phrase secrète d'au moins 20 caractères, différente du mot de passe admin.
  C'est elle qui ouvre l'onglet Résultats et le mode cérémonie.
- Ne pas définir `AWARDS_DEMO` : la démonstration est de toute façon refusée en production.

Sans ces deux variables, le studio fonctionne mais refuse d'ouvrir un vote et l'onglet Résultats reste fermé.

## 5. Fonctionnement administratif

1. **Édition** : créer l'édition en brouillon, remplir identité, règlement et dates (heure de Paris).
2. **Catégories et nommés** : ajouter chaque catégorie (question, emblème, type de scrutin, options),
   la prévisualiser, puis ajouter les nommés depuis l'annuaire ou en libre. Aucune catégorie n'est créée
   d'office.
3. **Statut** : Annoncée (catégories visibles sans nommés), Nominations (nommés publiés), Vote ouvert.
   L'ouverture est refusée sans date de clôture, sans `AWARDS_CODE_PEPPER` ou si une catégorie ouverte
   a un défaut.
4. **Votants** : choisir des membres ou un nom libre, créer les codes. Chaque code n'est montré qu'une
   fois ; on copie les liens d'invitation (`/awards#code=...`, le code reste dans le fragment et n'est
   jamais envoyé au serveur) et on les envoie en privé. Révocation et renouvellement possibles ; un
   membre qui a déjà voté ne reçoit pas de second code.
5. **Clôture** : la base refuse tout bulletin après l'heure de clôture, même si le statut n'a pas changé.
6. **Résultats (propriétaire)** : phrase secrète, session de 2 heures. Participation, chronologie, puis
   pour chaque catégorie le décompte masqué jusqu'à « Afficher le décompte », l'explication de la
   méthode, les égalités. Valider les lauréats (une note est obligatoire s'ils diffèrent des premiers du
   décompte), choisir l'intitulé, la mention, le message, et si le pourcentage sera montré.
7. **Publication** : refusée si le décompte a changé depuis la validation. Les votes ne sont jamais modifiés.
8. **Palmarès** : « Inscrire au palmarès » ajoute la distinction aux fiches des lauréats, sans doublon et
   sans toucher aux distinctions existantes (relançable sans effet).
9. **Exports** : CSV (décompte détaillé), PDF par impression, journal.
10. **Cérémonie** : bouton « Mode cérémonie ».

## 6. Types de scrutin

| Type | Règle | Dépouillement |
| --- | --- | --- |
| Choix unique | Un nommé | Une voix par bulletin |
| Choix multiples | Entre min et max nommés | Une voix par nommé coché |
| Classement | Ordre de préférence | Points selon le barème (ex. 3, 2, 1), départage par premières places |
| Duo ou groupe | Composer une paire | Une voix par paire |
| Oui ou non | Oui, non | Majorité |
| Choix personnalisés | Options définies par l'admin | Une voix par option |
| Réponse libre | Texte | Jamais publiée, lue par le propriétaire |

Options : abstention, réponse obligatoire, vote pour soi (refusé par défaut), modification permise,
départage (ex aequo, premières places, décision du propriétaire).

## 7. Confidentialité vérifiée

- `scripts/qa/awards/leak-check.mjs` contre le serveur : pour chaque état (bientôt, nominations, vote,
  clos, palmarès), le HTML de `/awards`, ses données React (RSC) et l'API publique ne contiennent ni voix,
  ni décompte, ni réponse, ni code, ni empreinte ; aucun pourcentage avant publication ; API en `no-store`.
- Sans session : admin et propriétaire répondent 401 (résultats, cérémonie, CSV, journal, validation).
- Requête d'une autre origine : 403. Code inconnu : 401 générique, puis 429 après essais répétés.
- Journal du serveur de développement : aucun code d'invitation après tous les parcours.
- Tests Jest (`tests/awards-engine.test.ts`, `tests/awards-server.test.ts`, 45 tests) : double vote,
  vote tardif, réponses invalides, nommé retiré, égalités, toutes les méthodes, modification, accès
  refusés, verrouillage de la composition, publication bloquée si le décompte change.

## 8. Données réelles et démonstration

- Production : sans tables, `/awards` affiche l'état d'attente et le Hall of Fame réel (15 distinctions
  lues des fiches, intitulés exacts, « Non datée » quand l'année manque, sans doublon).
- Démonstration : uniquement avec `AWARDS_DEMO=1` **et** hors production, en mémoire, marquée par un
  bandeau. Toutes ses catégories commencent par « Démonstration : ». Rien n'est écrit en base.

## 9. Limites connues

- Les affiches d'un lauréat n'existent qu'après publication (elles sont construites à partir de la
  projection publique) : le propriétaire ne peut pas en préparer avant.
- Les réponses déjà enregistrées d'un votant révoqué restent comptées : le bulletin n'étant relié à
  personne, il ne peut pas être retiré sans le code (dit dans la confirmation de révocation).
- L'ordre physique des lignes en base pourrait, en théorie, rapprocher un bulletin de l'heure de
  premier vote d'un votant pour un administrateur de la base qui lirait les pages brutes. Aucune
  colonne ne le permet.
- La limitation de débit est en mémoire par instance de serveur (suffisant pour la taille de la Guilde).

## 10. Direction visuelle

Celle de `main`, sans changement global : Dela Gothic One pour les titres, Barlow Condensed pour
l'interface, Barlow pour le texte, traits de 2,5 px et ombres dures décalées. Depuis l'édition 2026,
chaque édition a son encre (voir section 12) et l'or est réservé au Ballon d'Or. Le
mode cérémonie force le thème sombre (`tone-dark`). Aucune image propriétaire n'est dans le site.

## 11. Édition 2026 : catégories, états, verrou

`scripts/migrations/2026-12-09_awards_2026_categories.sql` (données seulement, idempotent, non lancé) :
crée l'édition `awards-2026` à l'état « annoncée » et quinze catégories tirées des distinctions réelles
des fiches (Ballon d'Or, MVP, Homme et Femme de l'année, Admin, Recruteur, Recrue, Animatrice, Duo,
Antagoniste, Surcoté, Sous-coté, Fantôme, Départ ; Jaïze d'Or en préparation, reconduction à décider).
Aucun nommé, aucun résultat. Tout se modifie ensuite dans le studio. À lancer après
`2026-12-08_awards.sql`, dans l'éditeur SQL Supabase, puis les requêtes VÉRIFICATION.

États d'une catégorie : en préparation et masquée (jamais publiques), annoncée (titre et description
visibles, « Nominations à venir. »), nominations annoncées, votes ouverts, votes clôturés. Publier une
catégorie n'ouvre pas le vote : `awards_cast_ballot` exige l'édition en vote **et** la catégorie
ouverte ; une catégorie ouverte ou clôturée ne peut plus revenir en arrière (refus 409).

## 12. Identité, Hall of Fame, cérémonie

- Sceau original à seize rayons (inspiré des décorations honorifiques japonaises), monogramme GO,
  texte circulaire de l'édition. Remplace le trophée générique partout (page, affiches, cérémonie).
- Encres par édition : 2024 Seiji-iro (céladon), 2025 Ai-iro (indigo), 2026 Shu-iro (vermillon),
  hors-série Nibi-iro. L'accent saisi dans l'admin reste prioritaire.
- Hall of Fame en volumes annuels : étagère, couverture, sommaire, une page par distinction, Ballon
  d'Or en tête ; vues par membre et par distinction ; liens vers les fiches.
- Tenant du titre affiché sur la page : « Roys · Ballon d'Or 2025 · Tenant du titre ».
- Cérémonie : ouverture, présentation de catégorie, nommés un par un, tension (roulement), révélation
  (éclair, sceau tournant, portrait, plaque de la distinction), palmarès final et visuel téléchargeable
  (`/api/awards/poster?recap=1`, lauréats publiés seulement). Son synthétisé coupé par M, musique de
  fond facultative (fichier dont tu as les droits), réglages gardés sur l'appareil. Contrôle manuel.

## 13. Roys : Ballon d'Or 2025

Le code corrige l'affichage (couche `lib/historical-corrections.ts`, appliquée à la lecture, sans effet
une fois la base corrigée). Pour corriger la base de production, après ton accord seulement :

```sql
update public.fighters set badge = 'BALLON D''OR 2025' where id = 5 and badge = 'BALLON D''OR 2026';
update public.fighters set bio = replace(bio, 'Ballon d''Or 2006 et 2026', 'Ballon d''Or 2006 et 2025') where id = 5;
```

Ou à la main dans l'admin des membres (badge et biographie de Roys).

## 14. Illustration à produire (facultative)

Visuel clé de l'édition 2026, à déposer dans le champ « Affiche » de l'édition (remplace le sceau du
bandeau). Prompt proposé :

> Key visual for a community anime award ceremony, original artwork, no text, no logos, no existing
> characters. A sixteen-ray ceremonial medal in ivory and vermilion (#d7332b) floating above a dark
> ink stage, bold manga brush strokes, halftone screentone, diagonal speed lines, hard offset
> shadows, Japanese order-medal inspiration, dramatic spotlight from above, confetti shaped like
> paper slips, cinematic composition with empty space on the left for a title, 16:9, high contrast,
> limited palette: ink black #0d0c10, ivory #f4efe4, vermilion #d7332b, a single touch of gold.
