-- =================================================================================
-- SCRIPT: AJUSTAR PERMISSÕES DE INDISPONIBILIDADE (ADMIN DELETE ALL + VIEW ALL)
-- DATA: 16/12/2025
-- =================================================================================
-- OBJETIVO:
-- 1. Permitir que Admin delete indisponibilidade de qualquer usuário.
-- 2. Garantir que Admin/Líder vejam indisponibilidade de todos (para o Card de Conflitos).
-- =================================================================================

-- 1. Garantir permissões técnicas na tabela (caso não tenha)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_unavailability TO authenticated;

-- 2. Refazer Política de SELECT (Leitura)
-- Removemos a antiga para garantir que a nova entre em vigor
DROP POLICY IF EXISTS "Users can view their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Users view own unav" ON public.user_unavailability;

CREATE POLICY "Users view own unav" ON public.user_unavailability FOR SELECT TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('admin', 'leader'))
);

-- 3. Refazer Política de DELETE (Exclusão)
-- Aqui está a correção principal: Admin pode deletar qualquer linha.
DROP POLICY IF EXISTS "Users can delete their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Users manage own unav" ON public.user_unavailability; -- Caso tenha sido criada com nome genérico

CREATE POLICY "Users delete own or admin delete all" ON public.user_unavailability FOR DELETE TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- 4. Refazer Política de INSERT (Criação) - Só pra garantir integridade
DROP POLICY IF EXISTS "Users can create their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users create own unav" ON public.user_unavailability FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 5. Refazer Política de UPDATE (Edição)
DROP POLICY IF EXISTS "Users can update their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users update own unav" ON public.user_unavailability FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

-- Notificar recarga
NOTIFY pgrst, 'reload config';

DO $$ 
BEGIN
  RAISE NOTICE '✅ Permissões de Indisponibilidade atualizadas!';
  RAISE NOTICE '1. Admin agora pode excluir qualquer item.';
  RAISE NOTICE '2. Admin/Líder agora veem todos os itens (necessário para Alertas).';
END $$;
