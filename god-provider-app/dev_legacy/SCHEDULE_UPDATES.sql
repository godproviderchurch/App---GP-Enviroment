-- ========================================
-- ATUALIZAÇÃO: CONFIRMAÇÃO E INDISPONIBILIDADE
-- ========================================

-- 1. Adicionar campo de confirmação nos slots de escala
ALTER TABLE schedule_slots
ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP WITH TIME ZONE;

-- 2. Criar tabela de indisponibilidade
CREATE TABLE IF NOT EXISTS user_unavailability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

-- 3. Índices para performance
CREATE INDEX IF NOT EXISTS idx_user_unavailability_user_id ON user_unavailability(user_id);
CREATE INDEX IF NOT EXISTS idx_user_unavailability_dates ON user_unavailability(start_date, end_date);

-- 4. RLS Policies para user_unavailability
ALTER TABLE user_unavailability ENABLE ROW LEVEL SECURITY;

-- Usuários podem ver suas próprias indisponibilidades
CREATE POLICY "Users can view their own unavailability"
ON user_unavailability FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Usuários podem criar suas próprias indisponibilidades
CREATE POLICY "Users can create their own unavailability"
ON user_unavailability FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Usuários podem atualizar suas próprias indisponibilidades
CREATE POLICY "Users can update their own unavailability"
ON user_unavailability FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Usuários podem deletar suas próprias indisponibilidades
CREATE POLICY "Users can delete their own unavailability"
ON user_unavailability FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Admins e líderes podem ver todas as indisponibilidades
CREATE POLICY "Admins and leaders can view all unavailability"
ON user_unavailability FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid()
    AND role IN ('admin', 'leader')
  )
);

-- 5. Remover o campo status da tabela schedules (não é mais necessário)
-- Comentado para não quebrar dados existentes, mas pode ser removido manualmente se desejar
-- ALTER TABLE schedules DROP COLUMN IF EXISTS status;

-- ========================================
-- Pronto! Agora você tem:
-- 1. Campo de confirmação nos slots
-- 2. Sistema de indisponibilidade
-- ========================================
