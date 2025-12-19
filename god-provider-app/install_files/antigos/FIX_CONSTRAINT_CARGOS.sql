-- ==============================================================================
-- CORREÇÃO DA TRAVA (CONSTRAINT) DE CARGOS DO USUÁRIO
-- ==============================================================================
-- O erro ao tentar promover para "Coordenador" acontece porque a tabela users
-- tinha uma regra antiga que só aceitava ('admin', 'leader', 'volunteer', 'member').
-- Este script atualiza essa regra para aceitar QUALQUER cargo que exista na tabela 'roles'.
-- ==============================================================================

-- 1. Remove a restrição antiga (hardcoded)
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;

-- 2. Adiciona uma nova restrição (Foreign Key) 
-- Isso garante que o usuário só possa ter um cargo que exista na tabela 'roles'
-- E automaticamente aceita 'coordinator' ou qualquer outro novo que criarmos.
ALTER TABLE public.users 
ADD CONSTRAINT users_role_fkey 
FOREIGN KEY (role) 
REFERENCES public.roles(name)
ON UPDATE CASCADE
ON DELETE SET DEFAULT;

-- 3. (Opcional) Se der erro ao criar FK por causa de dados sujos, 
-- usamos esta alternativa mais simples que apenas expande a lista:
-- Descomente abaixo se a FK falhar (mas a FK é melhor).

/*
ALTER TABLE public.users ADD CONSTRAINT users_role_check 
CHECK (role IN ('admin', 'leader', 'coordinator', 'volunteer', 'member'));
*/

-- Notificar recarga
NOTIFY pgrst, 'reload config';
