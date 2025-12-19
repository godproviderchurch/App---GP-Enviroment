-- Adiciona campo para armazenar quais ministérios um líder gerencia
-- Apenas líderes terão valores neste campo

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS led_ministry_ids UUID[] DEFAULT '{}';

-- Comentário explicativo
COMMENT ON COLUMN public.users.led_ministry_ids IS 'Array de IDs dos ministérios que este usuário lidera (apenas para role=leader)';
