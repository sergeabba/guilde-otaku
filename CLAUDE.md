## Approach
- Read existing files before writing. Don't re-read unless changed.
- Thorough in reasoning, concise in output.
- Skip files over 100KB unless required.
- No sycophantic openers or closing fluff.
- No emojis or em-dashes.
- Do not guess APIs, versions, flags, commit SHAs, or package names. Verify by reading code or docs before asserting.

## Skills du projet (.claude/skills)
- Interface ou CSS : charger `guilde-design` d'abord (tokens, composants, règles rōmaji) au lieu de relire `app/styles/shonen.css`.
- Direction visuelle d'une nouvelle page : `frontend-design` (Anthropic). Relecture : `web-design-guidelines` (copie locale figée).
- Critique artistique permanente : `unvibe` (méthode Unvibe de Koladele Olaitan, adaptée à la Guilde : définitions de la qualité par rubrique, règles anti-gabarit IA avec exceptions anime, contrastes calculés, liste de finition). À appliquer avant chaque livraison visuelle, et en mode audit sur captures réelles. Ne rend jamais le site minimaliste ou corporate.
- Affiches, carrousels, Creative Studio et exports d'images : `flyer-carousel` (méthode Flyer Carousel du même auteur, adaptée : vrais portraits des membres, point focal, marges de 60 px, storyboard avant export, rendu serveur next/og conservé, aucun service externe payant).
- Regard critique sur le goût (mise en page, mouvement, textes) : `design-taste-frontend` (taste-skill, copie allégée, voir son `SOURCE.md`). `guilde-design` l'emporte en cas de conflit.
- Mouvement (Emil Kowalski, dépôt officiel emilkowalski/skills, voir `SOURCE.md`) : `animate` pour créer une animation, `choreograph` pour plusieurs éléments ensemble, `gestures` pour le glisser et les tiroirs, `review-animations` pour critiquer, `emil-design-eng` pour la finition des interactions.
- Effet animé (texte, fond, curseur, micro-interaction) : `react-bits` (catalogue React Bits, récupération sur GitHub, adaptation au site) avant d'en coder un.
- Jeu Fighters (coups, personnages, IA, commandes, sensations) : `fighters-studio` (guide du genre combat, test d'équilibrage, test de jeu).
- Code React/Next.js : `vercel-react-best-practices`, `vercel-composition-patterns` (lire seulement les fichiers `rules/` utiles).
- Vérifier : `guilde-qa` (faux Supabase en lecture seule, captures, tests, build).
- Économie de tokens : `caveman` (réponses compressées), `cavecrew` (délégation compacte).
- Méthode de travail : skills `superpowers` (copiées du dépôt obra/superpowers, voir `.claude/skills/using-superpowers/SOURCE.md`) : `brainstorming` avant une nouvelle fonctionnalité, `writing-plans` puis `executing-plans`, `systematic-debugging` pour un bug, `test-driven-development`, `verification-before-completion` avant d'annoncer un résultat.
