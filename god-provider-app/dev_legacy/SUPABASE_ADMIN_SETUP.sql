-- ========================================
-- SCRIPT DE CONFIGURAÇÃO ADMIN - VERSÃO SIMPLIFICADA E SEGURA
-- ========================================
-- Este script configura apenas as funções essenciais que são seguras
-- A criação de usuários será feita via signup normal do Supabase

-- 1. Extensões necessárias
create extension if not exists pgcrypto;

-- 2. Função: Alterar Senha de Usuário
create or replace function admin_update_password(target_user_id uuid, new_password text)
returns void
language plpgsql
security definer
as $$
begin
  -- Verifica se quem está executando é admin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem alterar senhas.';
  end if;

  -- Atualiza a senha
  update auth.users
  set encrypted_password = crypt(new_password, gen_salt('bf'))
  where id = target_user_id;
end;
$$;

-- 3. Função: Deletar Usuário
create or replace function admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  -- Verifica se quem está executando é admin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem deletar usuários.';
  end if;

  -- Deleta o usuário (cascade vai remover da tabela public.users também)
  delete from auth.users where id = target_user_id;
end;
$$;

-- 4. Atualizar cache da API
NOTIFY pgrst, 'reload config';

-- ========================================
-- PRONTO! Agora você pode:
-- 1. Alterar senhas de usuários
-- 2. Deletar usuários
-- 3. Criar usuários será feito via signup normal (veja o código React atualizado)
-- ========================================
