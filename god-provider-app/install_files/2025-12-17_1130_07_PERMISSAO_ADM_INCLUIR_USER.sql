-- =================================================================================
-- SCRIPT: PERMISSÃO EXTRA PARA ADMIN INSERIR OUTROS USUÁRIOS NA TORRE
-- DATA: 17/12/2025
-- =================================================================================
-- OBJETIVO:
-- Permitir que Admins inscrevam OUTROS usuários na torre de oração (INSERT).
-- A política anterior restringia INSERT a `auth.uid() = user_id`.
-- =================================================================================

-- 1. Drop da política anterior de INSERT (se existir ou se chamava 'Users can join slots')
DROP POLICY IF EXISTS "Users can join slots" ON public.prayer_participants;

-- 2. Cria nova política mais permissiva
-- Permite INSERT se:
-- O usuário está se inscrevendo a si mesmo (auth.uid() = user_id)
-- OU
-- O usuário é admin (role = 'admin')
CREATE POLICY "Users join or Admin adds" ON public.prayer_participants
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

DO $$ 
BEGIN
  RAISE NOTICE '✅ Permissão de inserção para Admins aplicada com sucesso!';
END $$;
