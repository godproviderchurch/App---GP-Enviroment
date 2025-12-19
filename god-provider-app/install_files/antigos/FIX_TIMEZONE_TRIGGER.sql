-- ==============================================================================
-- CORREÇÃO DEFINITIVA DO TRIGGER DE INDISPONIBILIDADE (COM TIMEZONE -03) e REMOVE TRIGGER ANTIGO BUGADO
-- ==============================================================================

-- 1. Dropar triggers antigos para garantir limpeza
DROP TRIGGER IF EXISTS check_availability_on_schedule_insert ON public.schedule_slots;
DROP TRIGGER IF EXISTS check_availability_on_schedule_update ON public.schedule_slots;

-- 2. Recriar função com lógica de Timezone 'America/Sao_Paulo'
CREATE OR REPLACE FUNCTION public.check_user_availability_before_schedule()
RETURNS TRIGGER AS $$
DECLARE
  event_start_date DATE;
  event_end_date DATE;
  conflict_count INT;
BEGIN
  -- Se não há user_id, libera
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Buscar datas do evento CONVERTIDAS PARA FUSO BRASILIERO (Importante!)
  -- Se o evento é 22h no Brasil, em UTC é 01h do dia seguinte. 
  -- Sem essa conversão, o sistema acharia que o evento é no dia seguinte.
  SELECT 
    DATE(e.start_time AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo'),
    DATE(e.end_time AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')
  INTO 
    event_start_date,
    event_end_date
  FROM public.events e
  INNER JOIN public.schedules s ON s.event_id = e.id
  WHERE s.id = NEW.schedule_id;
  
  IF event_start_date IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Verificar conflitos na tabela user_unavailability
  -- A tabela user_unavailability usa DATE simples (sem hora), então representa o dia inteiro.
  SELECT COUNT(*)
  INTO conflict_count
  FROM public.user_unavailability
  WHERE user_id = NEW.user_id
    AND (start_date <= event_end_date AND end_date >= event_start_date);
  
  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'BLOQUEIO: Usuário indisponível nesta data (% - %). Verifique a aba Indisponibilidades.', 
      TO_CHAR(event_start_date, 'DD/MM/YYYY'), TO_CHAR(event_end_date, 'DD/MM/YYYY');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Reativar Triggers
CREATE TRIGGER check_availability_on_schedule_insert
  BEFORE INSERT ON public.schedule_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

CREATE TRIGGER check_availability_on_schedule_update
  BEFORE UPDATE OF user_id ON public.schedule_slots
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

-- 4. Notificar recarga
NOTIFY pgrst, 'reload config';
