# Phase 2 : immersion artistique et musicale

Branche : `claude/immersive-experience-phase-2`. Ce guide regroupe ce qu'il reste à faire de ton côté. Il ne contient aucun secret.

## 1. Migrations Supabase

**Aucune nouvelle migration.** Tous les nouveaux réglages passent par la table `site_settings` (migration `2026-12-11_site_settings.sql`). D'après le constat du 11 décembre (voir `INSTALLATION-PRODUCTION.md`, section 1.1), cette table existe déjà en production.

Vérification facultative, en lecture seule, dans l'éditeur SQL :

```sql
select key, updated_at from public.site_settings order by key;
```

Clés utilisées par le site (une ligne apparaît au premier enregistrement depuis l'admin) :

| Clé | Écran d'administration | Contenu |
| --- | --- | --- |
| `music-library` | Thème & Musiques > Bibliothèque | Morceaux centralisés (titre, lien ou fichier importé) |
| `home-ambassadors` | Accueil et événements > Ambassadeurs des rubriques | Un membre et une phrase par rubrique |
| `awards-archive` | Awards > Hall of Fame > Archives officielles | Liste corrigée des distinctions passées |
| `studio-templates` | Creative Studio > Modèles | Modèles de carrousels enregistrés |
| `affinities`, `futilites` | Affinités, Futilités | Inchangés depuis la phase précédente |

Archives officielles : tant que rien n'est enregistré, le site utilise `data/awards-archive.ts`. Après un enregistrement, la liste de l'admin la remplace entièrement (jamais de fusion). Le bouton « Origine » revient à la liste du code.

## 2. Stockage des musiques importées

Les fichiers audio vont dans le bucket `guilde-images`, dossier `audio/`, 20 Mo au plus. Le serveur accepte : MP3, M4A/AAC, OGG/Opus, WAV, WebM audio.

Si le bucket limite les types de fichiers (Supabase > Storage > `guilde-images` > Edit bucket > Allowed MIME types), ajoute au moins :

```
audio/mpeg, audio/mp4, audio/x-m4a, audio/aac, audio/ogg, audio/wav, audio/webm
```

Si le champ est vide, tout est déjà accepté et il n'y a rien à faire. Je n'ai pas pu vérifier ce réglage : je n'ai pas accès au tableau de bord. Format conseillé : M4A (AAC) ou MP3, les deux sont lus par Safari iOS.

## 3. Affiches confidentielles des lauréats 2026

Où : Awards > Résultats (propriétaire) > Affiches des lauréats (confidentiel), bouton « Afficher les affiches ».

- Une affiche n'est générée que pour une catégorie **validée**. Rien n'est publié.
- Téléchargement PNG par catégorie ou ZIP de toutes les affiches prêtes. Chaque export est inscrit au journal (`posters.export`).
- L'accès demande la session admin **et** la phrase secrète du propriétaire. Elle se règle dans Vercel > Project > Settings > Environment Variables, variable `AWARDS_OWNER_SECRET` (au moins 20 caractères, différente du mot de passe admin). Ne la colle jamais dans une conversation.

Vérifié localement : sans session, la route répond 401. Avec la session admin seule, elle répond 403.

## 4. Ce qui a été vérifié, et ce qui ne l'a pas été

Vérifié :
- tests Jest, `tsc`, eslint, contrôle rōmaji et build de production ;
- captures avant/après dans Chromium, en taille ordinateur (1440 px) et en émulation mobile (390 et 320 px) ;
- aucun débordement horizontal, aucune erreur JavaScript sur les pages capturées ;
- révélation de la cérémonie testée avec la démonstration locale (données fictives en mémoire, jamais en production).

Non vérifié :
- **Safari sur un vrai iPhone n'a pas été testé.** Seul Chromium en émulation mobile l'a été. À contrôler sur ton téléphone : le lecteur flottant, la reprise du son après la mise en veille, la lecture des fichiers importés.
- Le traitement « Hommage » de la révélation (laurier, sans confettis). La démonstration locale n'a pas de catégorie honorifique avec résultat ; il apparaîtra pour le Jaïze d'Or.
- Les écritures dans `site_settings` en production (ambassadeurs, archives, bibliothèque). Localement, la table est absente et les écrans restent en lecture seule.

## 5. Ce qui n'a pas été touché

- Variables Vercel, moteur de Fighters, QG (pas réintroduit).
- Ouverture des votes et résultats de production : aucun résultat fictif n'a été créé.
- Données historiques : les archives restent celles du code tant que tu ne les corriges pas dans l'admin.
