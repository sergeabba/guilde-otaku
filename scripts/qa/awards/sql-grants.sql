-- Comme Supabase : droits de table larges, la RLS fait le tri.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
