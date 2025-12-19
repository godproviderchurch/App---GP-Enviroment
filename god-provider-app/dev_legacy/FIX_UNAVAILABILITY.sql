-- ==============================================================================
-- CORREÇÃO COMPLETA: TABELA, USUÁRIOS E PERMISSÕES
-- Execute este script no Supabase SQL Editor para corrigir o erro "Erro ao salvar"
-- ==============================================================================

-- 1. Garante que a extensão de UUID está ativa
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Garante que a tabela de indisponibilidade existe corretamente
CREATE TABLE IF NOT EXISTS public.user_unavailability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

-- 3. Sincroniza usuários do Auth para Public (COM PROTEÇÃO DE ERROS)
-- Isso corrige o erro de chave estrangeira (Foreign Key) se o usuário não existir na tabela pública
INSERT INTO public.users (id, email, full_name, role)
SELECT 
  id, 
  email, 
  COALESCE(raw_user_meta_data->>'full_name', 'Usuário Sem Nome'), 
  CASE 
    -- Garante que o role seja válido, senão define como 'member'
    WHEN (raw_user_meta_data->>'role')::text = ANY(ARRAY['admin', 'leader', 'volunteer', 'member']) 
    THEN (raw_user_meta_data->>'role')::text 
    ELSE 'member' 
  END
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.users);

-- 4. Remove políticas antigas para evitar conflitos de nome
DROP POLICY IF EXISTS "Users can view their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Users can create their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Users can update their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Users can delete their own unavailability" ON public.user_unavailability;
DROP POLICY IF EXISTS "Admins and leaders can view all unavailability" ON public.user_unavailability;

-- 5. Recria as políticas de segurança (RLS)
ALTER TABLE public.user_unavailability ENABLE ROW LEVEL SECURITY;

-- Visualizar: Usuário vê a sua, Admin/Líder vê todas
CREATE POLICY "Users can view their own unavailability"
ON public.user_unavailability FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('admin', 'leader'))
);

-- Criar: Apenas para si mesmo
CREATE POLICY "Users can create their own unavailability"
ON public.user_unavailability FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Atualizar: Apenas a sua
CREATE POLICY "Users can update their own unavailability"
ON public.user_unavailability FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Deletar: Apenas a sua
CREATE POLICY "Users can delete their own unavailability"
ON public.user_unavailability FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- 6. Atualiza o cache do Supabase para garantir que as mudanças tenham efeito imediato
NOTIFY pgrst, 'reload config';
