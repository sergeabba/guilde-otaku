\set ON_ERROR_STOP 0
\set h1 '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set b1 '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set h2 '''cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc'''
\set b2 '''dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd'''
insert into awards_editions (slug, year, title, status, vote_opens_at, vote_closes_at) values ('test-26', 2026, 'Test', 'voting', now() - interval '1 day', now() + interval '1 day');
insert into awards_categories (edition_id, slug, title, status, config) values (1, 'a', 'A', 'open', '{"allowChange": true}'), (1, 'b', 'B', 'open', '{"allowChange": false}'), (1, 'c', 'C', 'closed', '{}');
insert into awards_voters (edition_id, member_id, label, code_hash, code_hint) values (1, 1, 'A', :h1, 'AB12'), (1, 2, 'B', :h2, 'CD34');
\echo '--- 1 premier vote (attendu added 2)'
select awards_cast_ballot(1, :h1, :b1, '{"1": {"nominee": 1}, "2": {"nominee": 2}}');
\echo '--- 2 modification autorisée cat 1 (attendu changed 1)'
select awards_cast_ballot(1, :h1, :b1, '{"1": {"nominee": 3}}');
\echo '--- 3 modification interdite cat 2 (attendu AW_LOCKED:2)'
select awards_cast_ballot(1, :h1, :b1, '{"2": {"nominee": 9}}');
\echo '--- 4 catégorie fermée (attendu AW_CATEGORY:3)'
select awards_cast_ballot(1, :h1, :b1, '{"3": {"nominee": 1}}');
\echo '--- 5 code inconnu (attendu AW_VOTER)'
select awards_cast_ballot(1, repeat('e',64), :b2, '{"1": {"nominee": 1}}');
\echo '--- 6 votant révoqué (attendu AW_VOTER)'
update awards_voters set revoked_at = now() where id = 2;
select awards_cast_ballot(1, :h2, :b2, '{"1": {"nominee": 1}}');
\echo '--- 7 hors délai (attendu AW_CLOSED)'
update awards_editions set vote_closes_at = now() - interval '1 second', vote_opens_at = now() - interval '2 day';
select awards_cast_ballot(1, :h1, :b1, '{"1": {"nominee": 2}}');
update awards_editions set vote_closes_at = now() + interval '1 day';
\echo '--- 8 état après : une réponse par catégorie, answered = 2'
select category_id, payload from awards_answers order by 1;
select id, answered, first_vote_at is not null as a_vote from awards_voters order by id;
\echo '--- 9 doublon direct refusé par la clé primaire'
insert into awards_answers values (:b1, 1, '{"nominee": 1}');
\echo '--- 10 édition en pause (attendu AW_CLOSED)'
update awards_editions set status = 'paused';
select awards_cast_ballot(1, :h1, :b1, '{"1": {"nominee": 2}}');
update awards_editions set status = 'voting';
\echo '--- 11 anon : lecture vide, écriture et fonction refusées'
set role anon;
select count(*) as anon_answers from awards_answers;
select count(*) as anon_voters from awards_voters;
insert into awards_audit (actor, action) values ('admin', 'piratage');
select awards_cast_ballot(1, :h1, :b1, '{"1": {"nominee": 2}}');
reset role;
set role authenticated;
select count(*) as auth_results from awards_results;
reset role;
\echo '--- 12 service_role peut tout lire'
set role service_role;
select count(*) as service_answers from awards_answers;
reset role;
\echo '--- 13 policies'
select count(*) as policies from pg_policies where tablename like 'awards_%';
select count(*) filter (where relrowsecurity) as rls_on, count(*) as tables from pg_class where relname like 'awards_%' and relkind = 'r';
\echo '--- 14 un seul accès actif par membre'
insert into awards_voters (edition_id, member_id, label, code_hash, code_hint) values (1, 1, 'A bis', repeat('f',64), 'ZZ99');
\echo '--- 15 fenêtre inversée refusée'
insert into awards_editions (slug, year, title, vote_opens_at, vote_closes_at) values ('xx', 2026, 'X', now(), now() - interval '1 day');
