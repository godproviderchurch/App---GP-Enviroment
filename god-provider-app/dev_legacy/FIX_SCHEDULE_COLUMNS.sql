-- Adiciona colunas de confirmação se não existirem
ALTER TABLE schedule_slots
ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP WITH TIME ZONE;

-- Recarrega o cache do schema (truque comum: notificar mudança)
NOTIFY pgrst, 'reload schema';
