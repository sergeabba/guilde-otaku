create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create table public.fighters (id bigint primary key, name text);
insert into public.fighters values (1,'A'),(2,'B'),(3,'C');
