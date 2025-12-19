-- =================================================================================
-- SCRIPT: AJUSTAR PERMISSÕES DA TORRE DE ORAÇÃO
-- DATA: 16/12/2025
-- =================================================================================
-- OBJETIVO:
-- 1. Garantir que todos vejam as semanas e horários (Weeks/Slots).
-- 2. Garantir que todos vejam os participantes (para saber quem é o líder do turno).
-- 3. Permitir que usuários se inscrevam e saiam.
-- =================================================================================

-- 1. Prayer Weeks
GRANT ALL ON public.prayer_weeks TO authenticated;
ALTER TABLE public.prayer_weeks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can read weeks" ON public.prayer_weeks;
CREATE POLICY "Everyone can read weeks" ON public.prayer_weeks FOR SELECT TO authenticated USING (true);

-- Admins manage weeks
DROP POLICY IF EXISTS "Admins manage weeks" ON public.prayer_weeks;
CREATE POLICY "Admins manage weeks" ON public.prayer_weeks FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));


-- 2. Prayer Slots
GRANT ALL ON public.prayer_slots TO authenticated;
ALTER TABLE public.prayer_slots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can read slots" ON public.prayer_slots;
CREATE POLICY "Everyone can read slots" ON public.prayer_slots FOR SELECT TO authenticated USING (true);

-- Admins manage slots
DROP POLICY IF EXISTS "Admins manage slots" ON public.prayer_slots;
CREATE POLICY "Admins manage slots" ON public.prayer_slots FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));


-- 3. Prayer Participants (A Chave do Problema)
GRANT ALL ON public.prayer_participants TO authenticated;
ALTER TABLE public.prayer_participants ENABLE ROW LEVEL SECURITY;

-- Leitura: Todos podem ver quem está orando (necessário para o Dashboard mostrar "Líder")
DROP POLICY IF EXISTS "Everyone can view participants" ON public.prayer_participants;
CREATE POLICY "Everyone can view participants" ON public.prayer_participants FOR SELECT TO authenticated USING (true);

-- Inserção: Usuário pode se inscrever (criar linha com seu ID)
DROP POLICY IF EXISTS "Users can join slots" ON public.prayer_participants;
CREATE POLICY "Users can join slots" ON public.prayer_participants FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Deleção: Usuário pode sair (deletar sua linha) OU Admin pode remover qualquer um
DROP POLICY IF EXISTS "Users can leave slots" ON public.prayer_participants;
CREATE POLICY "Users can leave or admin remove" ON public.prayer_participants FOR DELETE TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- Notificar recarga
NOTIFY pgrst, 'reload config';

DO $$ 
BEGIN
  RAISE NOTICE '✅ Permissões da Torre de Oração Atualizadas!';
  RAISE NOTICE 'Agora o Dashboard deve conseguir carregar seus agendamentos e identificar os líderes.';
END $$;
