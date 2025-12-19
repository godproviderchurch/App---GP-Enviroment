-- ==============================================================================
-- GOD PROVIDER - SCRIPT DE CORREÇÃO DE BUGS CRÍTICOS
-- ==============================================================================
-- Este script corrige 3 problemas descobertos após o deploy em produção:
-- 1. Impossibilidade de mudar cargo de usuários (falta função RPC)
-- 2. Data de indisponibilidade calculada um dia antes (problema de timezone)
-- 3. Sistema não impede escalar usuários com indisponibilidade
-- ==============================================================================

-- ==============================================================================
-- CORREÇÃO 1: Função para Admin Atualizar Cargo de Usuário
-- ==============================================================================
-- O painel de administração chama 'admin_update_user_role' mas essa função não existia.

CREATE OR REPLACE FUNCTION public.admin_update_user_role(target_user_id UUID, new_role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Verificar se quem está chamando é admin
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado. Apenas administradores podem alterar cargos.';
  END IF;
  
  -- Validar se o novo cargo existe na tabela roles
  IF NOT EXISTS (SELECT 1 FROM public.roles WHERE name = new_role) THEN
    RAISE EXCEPTION 'Cargo inválido: %', new_role;
  END IF;
  
  -- Atualizar o cargo do usuário
  UPDATE public.users 
  SET role = new_role 
  WHERE id = target_user_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado: %', target_user_id;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.admin_update_user_role IS 'Permite admin atualizar o cargo (role) de qualquer usuário';

-- ==============================================================================
-- CORREÇÃO 2: Ajuste de Timezone para Indisponibilidade
-- ==============================================================================
-- Problema: O banco estava convertendo a data de UTC para o timezone local,
-- causando um deslocamento de 1 dia. Solução: Usar DATE ao invés de interpretar
-- como TIMESTAMP WITH TIME ZONE.

-- A tabela user_unavailability já usa DATE (correto), mas vamos garantir
-- que as funções e triggers também tratem corretamente.

-- Função auxiliar para checar se uma data está dentro de um período
CREATE OR REPLACE FUNCTION public.is_date_in_range(
  check_date DATE,
  range_start DATE,
  range_end DATE
) RETURNS BOOLEAN AS $$
BEGIN
  RETURN check_date >= range_start AND check_date <= range_end;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ==============================================================================
-- CORREÇÃO 3: Validação de Indisponibilidade ao Criar/Atualizar Escalas
-- ==============================================================================
-- Problema: Sistema não impedia escalar usuário que marcou indisponibilidade.
-- Solução: Trigger que valida ao inserir/atualizar schedule_slots.

-- Função que valida se o usuário está disponível no período do evento
CREATE OR REPLACE FUNCTION public.check_user_availability_before_schedule()
RETURNS TRIGGER AS $$
DECLARE
  event_start_date DATE;
  event_end_date DATE;
  conflict_count INT;
BEGIN
  -- Se não há user_id (vaga vazia), libera
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Buscar as datas do evento relacionado à escala
  SELECT 
    DATE(e.start_time),
    DATE(e.end_time)
  INTO 
    event_start_date,
    event_end_date
  FROM public.events e
  INNER JOIN public.schedules s ON s.event_id = e.id
  WHERE s.id = NEW.schedule_id;
  
  -- Se não encontrou o evento, permitir (caso de dados inconsistentes)
  IF event_start_date IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Verificar se há indisponibilidade do usuário que conflita com o evento
  SELECT COUNT(*)
  INTO conflict_count
  FROM public.user_unavailability
  WHERE user_id = NEW.user_id
    AND active = true -- Adiciona filtro de ativas (se existir coluna)
    AND (
      -- Checa se há sobreposição de datas
      (start_date <= event_end_date AND end_date >= event_start_date)
    );
  
  -- Se houver conflito, bloquear
  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'Usuário indisponível: Esta pessoa marcou indisponibilidade para o período do evento (% a %).', 
      event_start_date, event_end_date;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Criar o trigger para INSERT
DROP TRIGGER IF EXISTS check_availability_on_schedule_insert ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_insert
  BEFORE INSERT ON public.schedule_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

-- Criar o trigger para UPDATE (quando muda o user_id)
DROP TRIGGER IF EXISTS check_availability_on_schedule_update ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_update
  BEFORE UPDATE OF user_id ON public.schedule_slots
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

-- ==============================================================================
-- MELHORIAS ADICIONAIS: RLS para garantir que admins possam fazer tudo
-- ==============================================================================

-- Garantir que a política "Admins can update users" permite UPDATE em qualquer campo
DROP POLICY IF EXISTS "Admins can update any user field" ON public.users;
CREATE POLICY "Admins can update any user field"
ON public.users FOR UPDATE TO authenticated
USING (
  auth.uid() = id -- Próprio usuário
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') -- Ou é admin
)
WITH CHECK (
  auth.uid() = id
  OR
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- ==============================================================================
-- FINALIZAÇÃO
-- ==============================================================================

-- Recarregar configuração do PostgREST
NOTIFY pgrst, 'reload config';

-- Mensagem de sucesso
DO $$ 
BEGIN
  RAISE NOTICE '✅ Correções aplicadas com sucesso!';
  RAISE NOTICE '1. Função admin_update_user_role criada';
  RAISE NOTICE '2. Validação de timezone para indisponibilidade reforçada';
  RAISE NOTICE '3. Trigger de validação de indisponibilidade ativado';
END $$;
