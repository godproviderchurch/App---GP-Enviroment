-- 1. Força a atualização do cache da API (Schema Cache)
NOTIFY pgrst, 'reload config';

-- 2. Verifica e corrige usuários que existem no Auth mas não na tabela Public
-- Isso conserta o erro se o "Gatilho" (Trigger) tiver falhado na criação
insert into public.users (id, email, full_name, role)
select 
  id, 
  email, 
  coalesce(raw_user_meta_data->>'full_name', 'Usuário Sem Nome'), 
  coalesce(raw_user_meta_data->>'role', 'member')
from auth.users
where id not in (select id from public.users);

-- 3. Mostra os usuários corrigidos/existentes para confirmação
select email, role, full_name from public.users order by created_at desc;
