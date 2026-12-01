-- Simula o que o Supabase ja fornece (roles e auth.uid()) num Postgres puro. So para teste local.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- Em producao auth.users e do Supabase; aqui so o necessario para a chave estrangeira.
create table auth.users (id uuid primary key);
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
