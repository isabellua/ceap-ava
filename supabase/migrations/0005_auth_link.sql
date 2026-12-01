-- Cada perfil pertence a um usuario de login do Supabase. Apagar o usuario apaga o perfil.
-- Quem se cadastra sozinho nao ganha perfil: sem perfil, nenhuma policy libera acesso a nada.
alter table perfis add constraint perfis_id_fkey foreign key (id) references auth.users(id) on delete cascade;
