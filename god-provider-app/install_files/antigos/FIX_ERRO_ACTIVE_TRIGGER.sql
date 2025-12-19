-- ==============================================================================
-- CORREÇÃO DE ERRO NO TRIGGER DE INDISPONIBILIDADE
-- ==============================================================================
-- O trigger anterior falhava com "column active does not exist".
-- Esta versão remove essa verificação incorreta.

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
  
  -- Se não encontrou o evento, permitir
  IF event_start_date IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Verificar conflitos (REMOVIDO active = true)
  SELECT COUNT(*)
  INTO conflict_count
  FROM public.user_unavailability
  WHERE user_id = NEW.user_id
    AND (
      -- Checa se há sobreposição de datas
      (start_date <= event_end_date AND end_date >= event_start_date)
    );
  
  -- Se houver conflito, bloquear
  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'Usuário indisponível: Esta pessoa marcou indisponibilidade para o período do evento. (% a %)', event_start_date, event_end_date;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recriar o trigger apenas por garantia
DROP TRIGGER IF EXISTS check_availability_on_schedule_insert ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_insert
  BEFORE INSERT ON public.schedule_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

DROP TRIGGER IF EXISTS check_availability_on_schedule_update ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_update
  BEFORE UPDATE OF user_id ON public.schedule_slots
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

-- Notificar recarga
NOTIFY pgrst, 'reload config';
