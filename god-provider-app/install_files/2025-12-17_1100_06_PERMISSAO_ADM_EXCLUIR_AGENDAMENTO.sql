-- =================================================================================
-- SCRIPT: PERMISSÃO EXTRA PARA ADMIN EXCLUIR QUALQUER AGENDAMENTO
-- DATA: 17/12/2025
-- =================================================================================
-- OBJETIVO:
-- Garantir explicitamente que usuários com role='admin' possam deletar
-- qualquer registro na tabela prayer_participants.
-- =================================================================================

-- Reforça a política de DELETE para prayer_participants
-- Esta política permite que exclusão se:
-- 1. O usuário for dono do registro (auth.uid() = user_id)
-- 2. O usuário for admin (role = 'admin')

DROP POLICY IF EXISTS "Users can leave or admin remove" ON public.prayer_participants;

CREATE POLICY "Users can leave or admin remove" ON public.prayer_participants
FOR DELETE TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

DO $$ 
BEGIN
  RAISE NOTICE '✅ Permissão de exclusão total para Admins aplicada com sucesso!';
END $$;
