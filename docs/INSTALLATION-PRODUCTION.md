# Installation en production

Guide unique pour mettre en ligne les fonctions de la branche `claude/consolidation-premium` :
Supabase (base de données), Vercel (variables d'environnement), puis contrôles finaux. Il remplace,
pour la mise en production, `docs/awards/PRODUCTION.md` (qui reste valable pour le détail des Awards).

Règles qui s'appliquent à toutes les étapes :

- Les cinq migrations de décembre ont été exécutées par l'administrateur le 11 décembre 2026
  (constat en lecture seule à la section 1.1). Aucune n'est à relancer.
- Rien de ce guide n'a été lancé sur la vraie base par l'assistant. Chaque étape est faite par toi.
- Aucune clé, aucun mot de passe ne passe par un chat, un fichier du dépôt ou une capture d'écran.
- On ne modifie jamais un secret déjà en place, surtout `AWARDS_CODE_PEPPER` une fois des codes de
  vote distribués : les codes déjà donnés ne seraient plus reconnus.
- Aucune migration ne supprime ni ne réécrit de donnée existante. Elles créent des tables neuves.

## 1. État réel constaté (lecture seule, 11 décembre 2026)

Relevé fait avec la clé publique, sans rien écrire :

| Table | Présente en production | Apportée par |
| --- | --- | --- |
| `fighters` (avec la colonne `extras`) | oui | migrations antérieures |
| `film_semaine`, `bash_votes`, `game_plays`, `news_items`, `news_runs`, `emoji_puzzles`, `tier_lists`, `film_polls`, `film_poll_votes`, `guild_teams` | oui | migrations jusqu'au 2026-11-24 |
| `fighters_backup_20261209` | oui (copie de sauvegarde, illisible pour la clé publique) | sauvegarde manuelle |
| `member_relations` | **non** | `2026-12-07_member_relations.sql` |
| `awards_*` (8 tables) | **non** | `2026-12-08_awards.sql` |
| édition et catégories 2026 | **non** | `2026-12-09_awards_2026_categories.sql` |
| `home_events`, `home_spotlights` | **non** | `2026-12-10_home_events.sql` |
| `site_settings` | **non** | `2026-12-11_site_settings.sql` |

Conclusion : toutes les migrations jusqu'au 24 novembre sont passées ; les cinq de décembre restent à
faire. Tu peux refaire ce constat toi-même avec la requête de la section 3.1.

## 1.1 Constat après migrations (lecture seule, 11 décembre 2026)

Relevé fait avec la clé publique et sur le site de production, sans rien écrire :

| Contrôle | Résultat |
| --- | --- |
| `member_relations`, 8 tables `awards_*`, `home_events`, `home_spotlights`, `site_settings` | présentes (réponse 200) |
| Lecture de ces tables avec la clé publique | aucune ligne lisible : la sécurité par ligne bloque bien le public |
| `fighters_backup_20261211` | présente, illisible pour le public |
| Appel de `awards_cast_ballot` avec la clé publique | refusé (`permission denied`, 401) |
| `/awards` en production | 14 catégories « annoncées », sans nommé (`nominees: null`) ni lauréat (`winner: null`), dates vides |
| Jaïze d'Or | absent de la page publique (catégorie en préparation) |
| Événement Awards de l'accueil | lu en base : du 1er décembre 00:00 au 1er janvier 00:00 (heure de Paris), activé, priorité 100 |

Le détail des chiffres réservés au serveur (nombre exact de lignes, règles) se contrôle avec les
requêtes de la section 3.4, dans l'éditeur SQL de Supabase.

## 1.2 Podium et Ballon d'Or seul (script du 11 décembre, à lancer une fois)

`scripts/migrations/2026-12-11_awards_podium_ballon_dor.sql`, dans Supabase > SQL Editor :

- ajoute la colonne `podium_keys` à `awards_results` : à la validation d'un résultat, les 2e et
  3e places sont figées avec le lauréat (rangs seulement, jamais de voix ni de pourcentage) ;
- supprime la catégorie « MVP » de 2026 (même distinction que le Ballon d'Or), seulement si elle
  n'a ni nommé ni réponse, et reprend sa description dans celle du Ballon d'Or.

Sans ce script, le site fonctionne : la page publique affiche alors le lauréat seul, et le MVP
reste visible. Alternative sans SQL pour le MVP : /admin-awards?onglet=categories, « MVP »,
bouton Supprimer.

## 1.3 Roys, Homme de l'année 2025 (script du 12 décembre, à lancer une fois)

Correction historique autorisée : Roys est Ballon d'Or 2025 et Homme de l'année 2025. Le site
l'affiche déjà (correction à la lecture, `lib/historical-corrections.ts`) : fiche, carte,
databook, visuels, Hall of Fame 2025, précédent lauréat de la catégorie Homme de l'année.
Pour l'inscrire aussi dans la base, lancer `scripts/migrations/2026-12-12_roys_homme_annee_2025.sql`
dans Supabase > SQL Editor. Il crée la liste du palmarès de Roys à partir de son badge actuel
(Ballon d'Or 2025, conservé) et y ajoute l'Homme de l'année 2025, sans doublon. Autre voie :
/admin-membres, Roys, Palmarès, ajouter « HOMME DE L'ANNÉE 2025 », année 2025.

## 2. Ce que chaque migration débloque

Le site fonctionne déjà sans elles : chaque fonction concernée se désactive proprement (page vide ou
lecture seule, message clair dans l'administration).

| Migration | Sans elle | Avec elle |
| --- | --- | --- |
| `2026-12-07_member_relations` | Les « Liens personnels » (Kizuna) n'apparaissent pas ; `/admin-relations` affiche « table absente ». Les affinités automatiques (Kyōmei) marchent déjà. | Création, validation, masquage des liens personnels dans `/admin-relations`, affichage sur les fiches et sur `/liens`. |
| `2026-12-08_awards` | `/awards` affiche son état vide et le Hall of Fame historique ; aucun vote possible. | Tables des éditions, catégories, nommés, votants, bulletins, résultats et journal ; fonction de vote verrouillée. |
| `2026-12-09_awards_2026_categories` | Pas de catégories 2026 visibles. | Édition 2026 « annoncée », 14 catégories publiques avec « Nominations à venir », Jaïze d'Or en préparation (invisible). Aucun nommé, aucun résultat, vote fermé. |
| `2026-12-10_home_events` | L'accueil utilise l'événement Awards intégré au code (du 1er décembre au 1er janvier, heure de Paris, puis retour automatique à l'accueil habituel). L'Otaku à l'honneur suit les anniversaires puis un tirage stable. | Gestionnaire d'événements (`/admin-accueil`) : titre, visuel, dates, couleur, boutons, priorité, prolongation ; programmation de l'Otaku à l'honneur. |
| `2026-12-11_site_settings` | `/admin-affinites` reste en lecture seule ; les réglages par défaut s'appliquent. Les Futilités affichent l'affiche du jour et les salles automatiques. | Correction des familles de franchises, des titres, des poids et masquage d'affinités depuis l'administration ; composition de l'exposition des Futilités (œuvres à l'affiche, salles composées, salles automatiques activables) dans `/admin-atelier`. |

Ordre : 07, 08, 09, 10, 11. Seule contrainte réelle : 09 après 08. 07 et 08 dépendent de `fighters`
(déjà présente). 10 et 11 sont indépendantes. Aucune n'ajoute de compartiment Storage : les
compartiments utilisés (`guilde-images`, `atelier`, `bibliotheque-assets`) existent déjà.

## 3. Supabase

### 3.1 Constat avant de commencer

Supabase > SQL Editor > New query :

```sql
select table_name from information_schema.tables
 where table_schema = 'public'
   and table_name in ('member_relations', 'awards_editions', 'home_events', 'site_settings')
 order by 1;
```

Résultat attendu aujourd'hui : aucune ligne. Si une table apparaît déjà, saute sa migration (elles
sont de toute façon réexécutables sans effet : `create table if not exists`, `on conflict do nothing`).

### 3.2 Sauvegarde

Les migrations n'écrivent dans aucune table existante, mais on sauvegarde quand même.

Option A, copie dans la base (plan gratuit compris) :

```sql
create table public.fighters_backup_20261211 as table public.fighters;
alter table public.fighters_backup_20261211 enable row level security;
select (select count(*) from public.fighters) as source,
       (select count(*) from public.fighters_backup_20261211) as copie;
```

Les deux nombres doivent être égaux. La ligne `enable row level security` est indispensable : sans
elle, la copie serait lisible avec la clé publique.

Option B, fichier sur ton ordinateur (client PostgreSQL gratuit, `pg_dump`). Dans PowerShell, la
chaîne de connexion se trouve dans Supabase > Project Settings > Database > Connection string, mode
« Session ». Tape-la seulement dans ton terminal :

```powershell
$env:SUPABASE_DB_URL = Read-Host "Chaîne de connexion Supabase"
```

```powershell
pg_dump $env:SUPABASE_DB_URL --schema=public --no-owner --no-privileges -Fc -f guilde-avant-decembre.dump
```

### 3.3 Les cinq migrations

Pour chaque fichier, dans l'ordre : SQL Editor > New query, coller tout le fichier, Run. Résultat
attendu : « Success. No rows returned ». Les sections VÉRIFICATION et DOWN sont en commentaire et ne
s'exécutent pas.

1. `scripts/migrations/2026-12-07_member_relations.sql`
2. `scripts/migrations/2026-12-08_awards.sql`
3. `scripts/migrations/2026-12-09_awards_2026_categories.sql`
4. `scripts/migrations/2026-12-10_home_events.sql`
5. `scripts/migrations/2026-12-11_site_settings.sql`

Contenu, en bref :

- **07** : table `member_relations` (deux membres, type de lien, accord de chacun, état). Une
  contrainte refuse la publication d'un lien sans l'accord des deux membres.
- **08** : 8 tables `awards_*` et la fonction `awards_cast_ballot`. La fonction refuse tout vote tant
  que l'édition n'est pas en « voting » ET la catégorie en « open ».
- **09** : l'édition `awards-2026` (état « announced ») et ses 15 catégories, sans nommé ni résultat
  ni date.
- **10** : tables `home_events` et `home_spotlights`, plus l'événement Awards 2026 (1er décembre au
  1er janvier, heure de Paris).
- **11** : table `site_settings` (réglages de l'administration, vide au départ).

Toutes ont la sécurité par ligne (RLS) activée sans aucune règle d'accès : la clé publique ne lit ni
n'écrit rien, seul le serveur du site (clé `service_role`) y accède.

### 3.4 Vérifications

```sql
select relname, relrowsecurity from pg_class
 where relkind = 'r' and relnamespace = 'public'::regnamespace
   and (relname like 'awards_%' or relname in ('member_relations', 'home_events', 'home_spotlights', 'site_settings'))
 order by 1;
```
12 lignes, toutes à `true`.

```sql
select count(*) from pg_policies
 where tablename like 'awards_%' or tablename in ('member_relations', 'home_events', 'home_spotlights', 'site_settings');
```
`0`.

```sql
select slug, status, year from public.awards_editions;
```
`awards-2026 | announced | 2026`.

```sql
select status, count(*) from public.awards_categories group by status order by 1;
```
`announced | 14` et `draft | 1`.

```sql
select count(*) from public.awards_nominees;
```
`0`.

```sql
select slug, starts_at, ends_at, enabled from public.home_events;
```
`awards-2026`, du `2026-11-30 23:00:00+00` au `2026-12-31 23:00:00+00` (minuit heure de Paris), `true`.

Contrôles qui doivent **échouer** (rien n'est écrit) :

```sql
insert into public.member_relations (member_a, member_b, kind, status) values (1, 3, 'amitie', 'published');
-- violates check constraint "member_relations_consent"
select public.awards_cast_ballot((select id from public.awards_editions where slug = 'awards-2026'), 'x', 'x', '{}'::jsonb);
-- AW_CLOSED : le vote est fermé côté serveur
```

Pour le premier contrôle, remplace 1 et 3 par deux identifiants de membres existants si besoin.

### 3.5 Test sur une base isolée (déjà fait)

Les cinq fichiers ont été exécutés deux fois de suite sur une base PostgreSQL 16 locale et jetable,
avec une table `fighters` factice : aucune erreur, aucun doublon à la seconde exécution, résultats des
vérifications identiques à ceux ci-dessus, contrôles d'échec bien refusés, puis annulation complète
(section 3.6) qui ne laisse que `fighters`, intacte. Si tu veux refaire ce test toi-même avant la
production, crée un projet Supabase gratuit séparé et répète la section 3.3 dessus.

### 3.6 Annulation

Dans l'ordre inverse, seulement si nécessaire. Chaque suppression efface les données de la fonction
concernée (liens, bulletins, réglages), pas les fiches.

```sql
drop table if exists public.site_settings;
drop table if exists public.home_spotlights;
drop table if exists public.home_events;
delete from public.awards_editions where slug = 'awards-2026' and status in ('draft', 'announced');
drop function if exists public.awards_cast_ballot(bigint, text, text, jsonb);
drop table if exists public.awards_audit, public.awards_results, public.awards_answers, public.awards_ballots,
  public.awards_voters, public.awards_nominees, public.awards_categories, public.awards_editions;
drop table if exists public.member_relations;
```

Le site continue de fonctionner sans ces tables (section 2).

Envois d'images depuis l'administration (affiches des Awards, visuels des catégories et des
événements) : ils vont dans le compartiment existant `guilde-images`, dossier `visuels/`. Aucun
compartiment à créer.

Restauration des fiches depuis la copie (seulement si les fiches ont été abîmées, ce que ces
migrations ne font pas) :

```sql
update public.fighters f set extras = b.extras, badge = b.badge
  from public.fighters_backup_20261211 b where b.id = f.id;
```

Depuis le fichier (option B), sur une base vide de test plutôt que sur la production :

```powershell
pg_restore --no-owner -d $env:SUPABASE_DB_URL guilde-avant-decembre.dump
```

## 4. Vercel : variables d'environnement

Vercel > projet > Settings > Environment Variables. Après tout ajout ou changement : Deployments >
dernier déploiement > Redeploy (une variable ne s'applique qu'aux nouveaux déploiements).

Environnements : P = Production, V = Preview, D = Development (seulement si tu lances le site sur ton
ordinateur avec `vercel env pull`).

| Variable | Obligatoire | Format | Rôle et fonctions concernées | Env. |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | oui | `https://xxxx.supabase.co` | adresse de la base ; tout le site | P V D |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | oui | clé « anon » de Supabase (Project Settings > API) | lectures publiques (fiches) | P V D |
| `SUPABASE_SERVICE_ROLE_KEY` | oui | clé « service_role » de Supabase | serveur uniquement : administration, Awards, liens, accueil, réglages. Jamais de préfixe `NEXT_PUBLIC_`. | P V |
| `ADMIN_PASSWORD` | oui | phrase d'au moins 12 caractères (`1111` refusé) | connexion à l'administration | P V |
| `ADMIN_SESSION_SECRET` | conseillée | au moins 32 caractères aléatoires, différente du mot de passe | signature des sessions admin ; la changer déconnecte toutes les sessions | P V |
| `AWARDS_CODE_PEPPER` | pour les votes | au moins 32 caractères aléatoires | empreinte des codes de vote ; sans elle, les codes sont désactivés. **Ne plus jamais la changer une fois des codes distribués.** | P V |
| `AWARDS_OWNER_SECRET` | pour les résultats | au moins 20 caractères, différente de `ADMIN_PASSWORD` | accès aux pourcentages et résultats confidentiels, réservé au propriétaire | P V |
| `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | non | nom de compartiment (défaut `bibliotheque-assets`) | couvertures de la bibliothèque | P V |
| `TMDB_API_KEY` ou `TMDB_READ_TOKEN` | non | clé v3 ou jeton v4 de TMDB | recherche d'œuvres, logos de séries ; sans elle, ces recherches répondent « clé absente » | P V |
| `GOOGLE_DRIVE_FOLDER_ID` | non | lien ou identifiant de dossier | vidéos du Cinéma | P V |
| `GOOGLE_DRIVE_API_KEY` | non | clé API Google | lecture du dossier Drive par l'API officielle | P V |
| `CRON_SECRET` | conseillée | au moins 32 caractères aléatoires | protège la tâche quotidienne `/api/cron/news` (Vercel l'envoie seul) | P |
| `GAME_SECRET` | non | au moins 32 caractères aléatoires | jetons des parties de jeux (sinon `ADMIN_SESSION_SECRET` sert) | P V |
| `AWARDS_DEMO` | **ne pas définir** | | démonstration locale seulement, ignorée en production | aucun |
| `GUILDE_EXTRAS_FIXTURE` | **ne pas définir** | | recette locale seulement | aucun |
| `ATELIER_FIXTURE` | **ne pas définir** | | recette locale des Futilités seulement, ignorée en production | aucun |

Les variables qui existent déjà (Supabase, `ADMIN_PASSWORD`, TMDB, Drive) ne changent pas. Les deux
nouvelles pour les Awards sont `AWARDS_CODE_PEPPER` et `AWARDS_OWNER_SECRET`.

### 4.1 Générer un secret sous Windows (PowerShell)

Cette commande fabrique 48 octets aléatoires (64 caractères) et les copie dans le presse-papiers sans
les afficher :

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) | Set-Clipboard
```

Colle ensuite directement dans le champ « Value » de Vercel. Recommence la commande pour chaque
secret : chacun doit être différent. Ne garde pas ces valeurs dans un fichier texte ; si tu veux les
conserver, utilise un gestionnaire de mots de passe.

Avant d'ajouter `AWARDS_CODE_PEPPER` ou `AWARDS_OWNER_SECRET`, vérifie dans Vercel qu'elles
n'existent pas déjà. Si elles existent, ne les remplace pas.

### 4.2 Sans ordinateur personnel : tout depuis le navigateur

Aucune installation. Le secret est fabriqué sur l'appareil et collé directement dans Vercel.

1. Ouvre le site en production, connecte-toi à `/admin`, panneau « Préparer un secret pour
   Vercel » (ou Ctrl K, « secret »). « Générer un secret » fabrique 64 caractères aléatoires dans
   le navigateur (`crypto.getRandomValues`) : rien n'est envoyé ni enregistré.
2. « Copier », puis dans un autre onglet : vercel.com > projet `guilde-otaku` > Settings >
   Environment Variables > Add New.
3. Key : le nom exact de la variable ; Value : colle ; coche « Sensitive » si proposé ;
   environnements Production et Preview ; Save.
4. Reviens à l'onglet admin, « En générer un autre » pour la variable suivante.
5. À la fin, copie n'importe quel texte anodin pour vider le presse-papiers (appareil partagé),
   puis ferme l'onglet admin.

## 5. Prévisualisation de la branche

`vercel.json` désactive les déploiements des branches `claude/*`, sauf celles listées. La branche
`claude/consolidation-premium` y est ajoutée pour obtenir une prévisualisation. La protection Vercel
reste active : connecte-toi normalement pour l'ouvrir.

## 6. Liste de contrôle finale

À cocher dans l'ordre, sur la prévisualisation puis sur la production.

Base de données

- [ ] Sauvegarde faite (copie dans la base ou fichier `.dump`), nombres de lignes égaux.
- [ ] Les cinq migrations passées dans l'ordre, chacune « Success ».
- [ ] Vérifications de la section 3.4 conformes (12 tables protégées, 0 règle, 14 + 1 catégories,
      0 nommé, vote refusé « AW_CLOSED »).

Vercel

- [ ] `AWARDS_CODE_PEPPER` et `AWARDS_OWNER_SECRET` ajoutées (si absentes), en Production et Preview.
- [ ] Redeploy lancé après l'ajout.

Site public

- [ ] Accueil : la une Awards apparaît en décembre, avec « Les votes ouvriront prochainement. »,
      les catégories, le Hall of Fame, Roys « Ballon d'Or 2025, tenant du titre » ; l'Otaku à
      l'honneur juste après.
- [ ] `/awards` : 14 catégories, chacune « Nominations à venir », aucune case de vote, aucun résultat.
- [ ] Hall of Fame : ouverture d'un volume, feuilletage, retour.
- [ ] Fiche d'un membre : section « Affinités » avec ses raisons (même univers, favoris).
- [ ] `/liens` : affinités culturelles et, une fois des liens validés, liens personnels.
- [ ] Fiche d'un membre : sélecteur Personnage, Databook, Planche, Carte ; la carte se télécharge
      (Post portrait, Post carré, Story, Fond mobile, Fond ordinateur, A4).
- [ ] `/atelier` : affiche, plan de l'exposition, salles, visionneuse avec pellicule et loupe.
- [ ] Sur téléphone : pas de défilement horizontal, menu du bas lisible.

Administration

- [ ] `/admin-awards` : l'édition 2026 et ses catégories ; l'onglet résultats demande le secret
      propriétaire et ne montre rien sans lui.
- [ ] `/admin-accueil` : l'événement Awards 2026 apparaît et se modifie.
- [ ] `/admin-affinites` : plus de bandeau « lecture seule » ; un enregistrement fonctionne.
- [ ] `/admin-relations` : création d'un lien en brouillon possible.
- [ ] `/admin-atelier` : le panneau « Exposition » s'enregistre (affiche, salle composée) ; la page
      `/atelier` montre l'affiche choisie et la salle en tête.
- [ ] `/admin-awards`, onglet « Hall of Fame » : les distinctions historiques par année, chacune
      menant à la fiche du membre (section Palmarès) pour la corriger.
- [ ] `/admin-awards`, onglet « Édition » : « Envoyer une image » pour l'affiche, avec aperçu.
- [ ] `/admin-awards` : l'onglet « Assistant » indique les étapes faites et restantes ; il ne propose
      jamais d'ouvrir le vote.
- [ ] Administration sur téléphone : barre du bas (Tableau, Membres, Awards, Chercher, Rubriques) ;
      sur ordinateur : barre latérale par familles, recherche globale avec Ctrl K.

Ce qui reste volontairement fermé : nominations, votes, résultats. Tout s'ouvre plus tard depuis
`/admin-awards`, jamais en SQL, et seulement sur ta décision.
