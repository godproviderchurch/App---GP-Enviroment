-- ==============================================================================
-- GOD PROVIDER - SCRIPT DE CORREÇÃO E COMPLEMENTAÇÃO
-- ==============================================================================
-- Este script adiciona TODAS as tabelas, colunas e recursos que faltaram
-- no INSTALL_V1.sql inicial. Pode ser rodado em cima de um banco existente.
-- ==============================================================================

-- [EXTENSÕES]
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ==============================================================================
-- [PARTE 1] TABELAS FALTANTES
-- ==============================================================================

-- 1.1 Tabela de Cargos/Permissões do Sistema
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  access_level TEXT NOT NULL CHECK (access_level IN ('admin', 'leader', 'coordinator', 'volunteer', 'member')),
  is_system BOOLEAN DEFAULT FALSE,
  color TEXT DEFAULT '#0ea5e9',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 1.2 Tabela de Códigos de Acesso (para registro controlado)
CREATE TABLE IF NOT EXISTS public.access_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    created_by UUID REFERENCES auth.users(id)
);

-- 1.3 Tabela de Indisponibilidade de Voluntários
CREATE TABLE IF NOT EXISTS public.user_unavailability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

-- 1.4 Tabela de Avisos (Dashboard)
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
  active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 1.5 Tabela de Mensagens Pastorais (Dashboard)
CREATE TABLE IF NOT EXISTS public.pastoral_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT,
  content TEXT NOT NULL,
  reference TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- [PARTE 2] COLUNAS FALTANTES EM TABELAS EXISTENTES
-- ==============================================================================

-- 2.1 Adicionar coluna 'color' em ministries
ALTER TABLE public.ministries ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#6366f1';

-- 2.2 Adicionar colunas de confirmação em schedule_slots
ALTER TABLE public.schedule_slots ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.schedule_slots ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP WITH TIME ZONE;

-- 2.3 Adicionar colunas extras em users
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS led_ministry_ids UUID[] DEFAULT '{}';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.users.led_ministry_ids IS 'Array de IDs dos ministérios que este usuário lidera (apenas para role=leader)';
COMMENT ON COLUMN public.users.must_change_password IS 'Flag to force user to change password on next login (set by admin when resetting password or creating user)';

-- ==============================================================================
-- [PARTE 3] ÍNDICES PARA PERFORMANCE
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_user_unavailability_user_id ON public.user_unavailability(user_id);
CREATE INDEX IF NOT EXISTS idx_user_unavailability_dates ON public.user_unavailability(start_date, end_date);

-- ==============================================================================
-- [PARTE 4] DADOS INICIAIS (CARGOS PADRÃO DO SISTEMA)
-- ==============================================================================

INSERT INTO public.roles (name, label, description, access_level, is_system, color) VALUES
('admin', 'Administrador', 'Acesso total ao sistema', 'admin', TRUE, '#ef4444'),
('leader', 'Líder', 'Gerencia escalas e membros', 'leader', TRUE, '#8b5cf6'),
('coordinator', 'Coordenador', 'Gerencia escalas', 'coordinator', TRUE, '#8b5cf6'),
('volunteer', 'Voluntário', 'Visualiza escalas e marca indisponibilidade', 'volunteer', TRUE, '#3b82f6'),
('member', 'Membro', 'Acesso básico', 'member', TRUE, '#6b7280')
ON CONFLICT (name) DO UPDATE SET
  access_level = EXCLUDED.access_level,
  color = EXCLUDED.color,
  description = EXCLUDED.description;

-- ==============================================================================
-- [PARTE 5] POLÍTICAS RLS (ROW LEVEL SECURITY)
-- ==============================================================================

-- 5.1 RLS para tabela 'roles'
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can view roles" ON public.roles;
CREATE POLICY "Everyone can view roles" ON public.roles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins can insert roles" ON public.roles;
CREATE POLICY "Admins can insert roles" ON public.roles FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can update roles" ON public.roles;
CREATE POLICY "Admins can update roles" ON public.roles FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can delete roles" ON public.roles;
CREATE POLICY "Admins can delete roles" ON public.roles FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') AND is_system = FALSE);

-- 5.2 RLS para 'access_codes'
ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can do everything on access_codes" ON public.access_codes;
CREATE POLICY "Admins can do everything on access_codes" ON public.access_codes FOR ALL
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Anyone can read active codes" ON public.access_codes;
CREATE POLICY "Anyone can read active codes" ON public.access_codes FOR SELECT
USING (active = true);

-- 5.3 RLS para 'user_unavailability'
ALTER TABLE public.user_unavailability ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users can view their own unavailability" ON public.user_unavailability FOR SELECT TO authenticated
USING (
  auth.uid() = user_id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('admin', 'leader'))
);

DROP POLICY IF EXISTS "Users can create their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users can create their own unavailability" ON public.user_unavailability FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users can update their own unavailability" ON public.user_unavailability FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users can delete their own unavailability" ON public.user_unavailability FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- 5.4 RLS para 'announcements'
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can view active announcements" ON public.announcements;
CREATE POLICY "Everyone can view active announcements" ON public.announcements FOR SELECT TO authenticated
USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 5.5 RLS para 'pastoral_messages'
ALTER TABLE public.pastoral_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Everyone can view active pastoral messages" ON public.pastoral_messages;
CREATE POLICY "Everyone can view active pastoral messages" ON public.pastoral_messages FOR SELECT TO authenticated
USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can manage pastoral messages" ON public.pastoral_messages;
CREATE POLICY "Admins can manage pastoral messages" ON public.pastoral_messages FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 5.6 Garantir que Admins podem atualizar usuários (fix crítico)
DROP POLICY IF EXISTS "Admins can update users" ON public.users;
CREATE POLICY "Admins can update users" ON public.users FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- ==============================================================================
-- [PARTE 6] FUNÇÕES AUXILIARES
-- ==============================================================================

-- 6.1 Função para validar código de acesso
CREATE OR REPLACE FUNCTION public.validate_access_code(code_to_check TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.access_codes 
        WHERE code = code_to_check AND active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.validate_access_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_access_code(TEXT) TO anon;

-- ==============================================================================
-- [PARTE 7] CORREÇÃO DE DADOS (Sincronização de usuários se necessário)
-- ==============================================================================

-- Sincroniza usuários do Auth para Public (caso algum tenha ficado de fora)
INSERT INTO public.users (id, email, full_name, role)
SELECT 
  id, 
  email, 
  COALESCE(raw_user_meta_data->>'full_name', 'Usuário Sem Nome'), 
  CASE 
    WHEN (raw_user_meta_data->>'role')::text = ANY(ARRAY['admin', 'leader', 'volunteer', 'member'])
    THEN (raw_user_meta_data->>'role')::text 
    ELSE 'member' 
  END
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.users)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- FINALIZAÇÃO
-- ==============================================================================

-- Recarregar cache do PostgREST (API do Supabase)
NOTIFY pgrst, 'reload config';

-- Mensagem de sucesso (só aparece no resultado do script)
DO $$ 
BEGIN
  RAISE NOTICE '✅ Script de correção executado com sucesso!';
  RAISE NOTICE 'Todas as tabelas, colunas e políticas foram criadas/atualizadas.';
END $$;
