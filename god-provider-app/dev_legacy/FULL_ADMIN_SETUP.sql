-- SCRIPT COMPLETO DE CONFIGURAÇÃO ADMIN (CORRIGIDO v2)
-- Pode rodar este script para atualizar todas as funções de administração e corrigir o cache.

-- 1. Extensões
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

-- 2. Limpeza de funções antigas
drop function if exists admin_create_user(text, text, text, text);
drop function if exists admin_delete_user(uuid);
drop function if exists admin_update_password(uuid, text);

-- 3. Função: Deletar Usuário
create or replace function admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem deletar usuários.';
  end if;
  delete from auth.users where id = target_user_id;
end;
$$;

-- 4. Função: Alterar Senha
create or replace function admin_update_password(target_user_id uuid, new_password text)
returns void
language plpgsql
security definer
as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem alterar senhas.';
  end if;
  update auth.users
  set encrypted_password = crypt(new_password, gen_salt('bf'))
  where id = target_user_id;
end;
$$;

-- 5. Função: Criar Usuário (CORRIGIDA - Tipos UUID)
create or replace function admin_create_user(
  new_email text,
  new_password text,
  new_full_name text,
  new_role text
)
returns uuid
language plpgsql
security definer
as $$
declare
  new_id uuid;
begin
  -- Verifica permissão
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem criar usuários.';
  end if;

  -- Verifica email duplicado
  if exists (select 1 from auth.users where email = new_email) then
    raise exception 'Email já cadastrado.';
  end if;

  new_id := gen_random_uuid();

  -- Insere usuário
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000',
    new_id,
    'authenticated',
    'authenticated',
    new_email,
    crypt(new_password, gen_salt('bf')),
    now(),
    jsonb_build_object('full_name', new_full_name, 'role', new_role),
    now(),
    now()
  );

  -- Insere identidade (Correção: id é UUID)
  insert into auth.identities (
    id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    new_id, -- Removido o cast para text, pois a coluna é UUID
    new_id,
    jsonb_build_object('sub', new_id, 'email', new_email, 'email_verified', true),
    'email',
    now(),
    now(),
    now()
  );

  return new_id;
end;
$$;

-- 6. Atualizar Cache da API
NOTIFY pgrst, 'reload config';
