-- ==============================================================================
-- GOD PROVIDER - SCRIPT COMPLETO DE CORREÇÕES PÓS-INSTALAÇÃO
-- ==============================================================================
-- Este script UNIFICA todos os fixes que foram necessários após a instalação:
-- - FIX_COMPLETO_V2.sql (tabelas e colunas faltantes)
-- - FIX_BUGS_CRITICOS.sql (função de cargo, timezone, validação)
--
-- Execute este arquivo ÚNICO se você já rodou o INSTALL_V1.sql original
-- e precisa corrigir tudo de uma vez.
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

-- 1.2 Tabela de Códigos de Acesso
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
-- [PARTE 2] COLUNAS FALTANTES
-- ==============================================================================

-- 2.1 Ministries
ALTER TABLE public.ministries ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#6366f1';

-- 2.2 Schedule Slots (confirmação)
ALTER TABLE public.schedule_slots ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.schedule_slots ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP WITH TIME ZONE;

-- 2.3 Users (extras)
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS led_ministry_ids UUID[] DEFAULT '{}';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.users.led_ministry_ids IS 'Array de IDs dos ministérios que este usuário lidera';
COMMENT ON COLUMN public.users.must_change_password IS 'Flag para forçar troca de senha no próximo login';

-- ==============================================================================
-- [PARTE 3] ÍNDICES PARA PERFORMANCE
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_user_unavailability_user_id ON public.user_unavailability(user_id);
CREATE INDEX IF NOT EXISTS idx_user_unavailability_dates ON public.user_unavailability(start_date, end_date);

-- ==============================================================================
-- [PARTE 4] DADOS INICIAIS (Cargos Padrão)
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

-- 5.1 RLS para 'roles'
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
CREATE POLICY "Anyone can read active codes" ON public.access_codes FOR SELECT USING (active = true);

-- 5.3 RLS para 'user_unavailability'
ALTER TABLE public.user_unavailability ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own unavailability" ON public.user_unavailability;
CREATE POLICY "Users can view their own unavailability" ON public.user_unavailability FOR SELECT TO authenticated
USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('admin', 'leader')));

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

-- 5.6 RLS melhorado para 'users' (permite admin atualizar tudo)
DROP POLICY IF EXISTS "Admins can update any user field" ON public.users;
CREATE POLICY "Admins can update any user field" ON public.users FOR UPDATE TO authenticated
USING (
  auth.uid() = id 
  OR 
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
)
WITH CHECK (
  auth.uid() = id
  OR
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- 5.7 Correção da Constraint de Roles em Users (Permitir coordinator)
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;

-- Tentar adicionar FK para roles (mais seguro)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'users_role_fkey') THEN
    ALTER TABLE public.users 
    ADD CONSTRAINT users_role_fkey 
    FOREIGN KEY (role) 
    REFERENCES public.roles(name)
    ON UPDATE CASCADE
    ON DELETE SET DEFAULT;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Se falhar (ex: dados inconsistentes), recria o check com a lista atualizada
  ALTER TABLE public.users ADD CONSTRAINT users_role_check 
  CHECK (role IN ('admin', 'leader', 'coordinator', 'volunteer', 'member'));
END $$;

-- ==============================================================================
-- [PARTE 6] FUNÇÕES AUXILIARES E ADMINISTRATIVAS
-- ==============================================================================

-- 6.1 Validar código de acesso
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

-- 6.2 Admin atualizar cargo de usuário (CORREÇÃO CRÍTICA)
CREATE OR REPLACE FUNCTION public.admin_update_user_role(target_user_id UUID, new_role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado. Apenas administradores podem alterar cargos.';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM public.roles WHERE name = new_role) THEN
    RAISE EXCEPTION 'Cargo inválido: %', new_role;
  END IF;
  
  UPDATE public.users 
  SET role = new_role 
  WHERE id = target_user_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado: %', target_user_id;
  END IF;
END;
$$;

COMMENT ON FUNCTION public.admin_update_user_role IS 'Permite admin atualizar o cargo de qualquer usuário';

-- 6.3 Função auxiliar para verificar se data está em range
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
-- [PARTE 7] VALIDAÇÃO DE INDISPONIBILIDADE (CORREÇÃO CRÍTICA)
-- ==============================================================================

-- Função que valida disponibilidade ao criar/atualizar escala (COM CORREÇÃO DE TIMEZONE)
CREATE OR REPLACE FUNCTION public.check_user_availability_before_schedule()
RETURNS TRIGGER AS $$
DECLARE
  event_start_date DATE;
  event_end_date DATE;
  conflict_count INT;
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Converter evento para timezone do Brasil antes de extrair a data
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
  
  SELECT COUNT(*)
  INTO conflict_count
  FROM public.user_unavailability
  WHERE user_id = NEW.user_id
    AND (start_date <= event_end_date AND end_date >= event_start_date);
  
  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'BLOQUEIO: Usuário indisponível para a data % (Verifique indisponibilidade)', 
      TO_CHAR(event_start_date, 'DD/MM/YYYY');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para validar ao inserir/atualizar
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

-- ==============================================================================
-- [PARTE 8] SINCRONIZAÇÃO DE DADOS (se necessário)
-- ==============================================================================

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

NOTIFY pgrst, 'reload config';

DO $$ 
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ TODAS AS CORREÇÕES APLICADAS COM SUCESSO!';
  RAISE NOTICE '========================================';
  RAISE NOTICE '✓ Tabelas faltantes criadas';
  RAISE NOTICE '✓ Colunas faltantes adicionadas';
  RAISE NOTICE '✓ Função admin_update_user_role criada';
  RAISE NOTICE '✓ Validação de indisponibilidade ativada';
  RAISE NOTICE '✓ Cargos padrão inseridos';
  RAISE NOTICE '✓ Políticas RLS configuradas';
  RAISE NOTICE '========================================';
END $$;
