-- =================================================================================
-- GOD PROVIDER APP - GOLDEN INSTALL (FINAL V1.1 - BLINDADO)
-- DATA: 16/12/2025
-- =================================================================================
-- Este script REFAZ as políticas de segurança e garante permissões.
-- Pode ser rodado por cima de um banco existente sem quebrar dados.
-- =================================================================================

-- [PARTE 1] EXTENSÕES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Garantir acesso ao Schema Public (Essencial para novos projetos seguros)
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;

-- [PARTE 2] ESTRUTURA (Tabelas)
-- =================================================================================

-- 2.1 Roles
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

INSERT INTO public.roles (name, label, description, access_level, is_system, color) VALUES
('admin', 'Administrador', 'Acesso total ao sistema', 'admin', TRUE, '#ef4444'),
('leader', 'Líder', 'Gerencia escalas e membros', 'leader', TRUE, '#8b5cf6'),
('coordinator', 'Coordenador', 'Gerencia escalas', 'coordinator', TRUE, '#8b5cf6'),
('volunteer', 'Voluntário', 'Visualiza escalas e marca indisponibilidade', 'volunteer', TRUE, '#3b82f6'),
('member', 'Membro', 'Acesso básico', 'member', TRUE, '#6b7280')
ON CONFLICT (name) DO NOTHING;

-- 2.2 Users
CREATE TABLE IF NOT EXISTS public.users (
  id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  phone TEXT,
  photo_url TEXT,
  role TEXT DEFAULT 'member',
  approved BOOLEAN DEFAULT FALSE,
  led_ministry_ids UUID[] DEFAULT '{}',
  must_change_password BOOLEAN DEFAULT FALSE,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT users_role_fkey FOREIGN KEY (role) REFERENCES public.roles(name) ON UPDATE CASCADE ON DELETE SET DEFAULT
);

-- 2.3 Access Codes
CREATE TABLE IF NOT EXISTS public.access_codes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    created_by UUID REFERENCES auth.users(id)
);

-- 2.4 Ministries
CREATE TABLE IF NOT EXISTS public.ministries (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.5 Ministry Roles
CREATE TABLE IF NOT EXISTS public.ministry_roles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  ministry_id UUID REFERENCES public.ministries(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.6 Ministry Members
CREATE TABLE IF NOT EXISTS public.ministry_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  ministry_id UUID REFERENCES public.ministries(id) ON DELETE CASCADE NOT NULL,
  role_type TEXT CHECK (role_type IN ('leader', 'volunteer')) DEFAULT 'volunteer',
  fixed_role_id UUID REFERENCES public.ministry_roles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, ministry_id)
);

-- 2.7 Events
CREATE TABLE IF NOT EXISTS public.events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE NOT NULL,
  location TEXT,
  type TEXT CHECK (type IN ('service', 'conference', 'course', 'other')) DEFAULT 'service',
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.8 Schedules
CREATE TABLE IF NOT EXISTS public.schedules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
  ministry_id UUID REFERENCES public.ministries(id) ON DELETE CASCADE NOT NULL,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(event_id, ministry_id)
);

-- 2.9 Schedule Slots
CREATE TABLE IF NOT EXISTS public.schedule_slots (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  schedule_id UUID REFERENCES public.schedules(id) ON DELETE CASCADE NOT NULL,
  role_id UUID REFERENCES public.ministry_roles(id),
  user_id UUID REFERENCES public.users(id),
  notes TEXT,
  confirmed BOOLEAN DEFAULT FALSE,
  confirmed_at TIMESTAMP WITH TIME ZONE
);

-- 2.10 Prayer Weeks
CREATE TABLE IF NOT EXISTS public.prayer_weeks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  active BOOLEAN DEFAULT TRUE
);

-- 2.11 Prayer Slots
CREATE TABLE IF NOT EXISTS public.prayer_slots (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  week_id UUID REFERENCES public.prayer_weeks(id) ON DELETE CASCADE NOT NULL,
  day_of_week INTEGER NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  UNIQUE(week_id, day_of_week, start_time)
);

-- 2.12 Prayer Participants
CREATE TABLE IF NOT EXISTS public.prayer_participants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  slot_id UUID REFERENCES public.prayer_slots(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2.13 Unavailability
CREATE TABLE IF NOT EXISTS public.user_unavailability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

-- 2.14 Announcements & Messages
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
  active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pastoral_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT,
  content TEXT NOT NULL,
  reference TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- [PARTE 3] RECRIAÇÃO DE FUNÇÕES E TRIGGERS (Blindagem)
-- =================================================================================

-- 3.1 Trigger de Criação de Usuário (Com search_path seguro)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role, approved)
  VALUES (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name',
    COALESCE(new.raw_user_meta_data->>'role', 'member'),
    FALSE
  )
  ON CONFLICT (id) DO NOTHING; -- Evita erro se já existir
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recriar trigger apenas se não existir (Drop/Create é mais seguro para atualização)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 3.2 Funções Admin
CREATE OR REPLACE FUNCTION admin_delete_user(target_user_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user_role(target_user_id UUID, new_role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;
  UPDATE public.users SET role = new_role WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user_approval(target_user_id UUID, is_approved BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;
  UPDATE public.users SET approved = is_approved WHERE id = target_user_id;
END;
$$;

-- 3.3 Trigger de Indisponibilidade
CREATE OR REPLACE FUNCTION public.check_user_availability_before_schedule()
RETURNS TRIGGER AS $$
DECLARE
  event_start_date DATE;
  event_end_date DATE;
  conflict_count INT;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  
  SELECT 
    DATE(e.start_time AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo'),
    DATE(e.end_time AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')
  INTO 
    event_start_date,
    event_end_date
  FROM public.events e
  INNER JOIN public.schedules s ON s.event_id = e.id
  WHERE s.id = NEW.schedule_id;
  
  IF event_start_date IS NULL THEN RETURN NEW; END IF;
  
  SELECT COUNT(*) INTO conflict_count
  FROM public.user_unavailability
  WHERE user_id = NEW.user_id
    AND active = TRUE
    AND (start_date <= event_end_date AND end_date >= event_start_date);
  
  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'BLOQUEIO: Usuário indisponível nesta data (% - %).', 
      TO_CHAR(event_start_date, 'DD/MM/YYYY'), TO_CHAR(event_end_date, 'DD/MM/YYYY');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS check_availability_on_schedule_insert ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_insert
  BEFORE INSERT ON public.schedule_slots
  FOR EACH ROW EXECUTE FUNCTION public.check_user_availability_before_schedule();

DROP TRIGGER IF EXISTS check_availability_on_schedule_update ON public.schedule_slots;
CREATE TRIGGER check_availability_on_schedule_update
  BEFORE UPDATE OF user_id ON public.schedule_slots
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION public.check_user_availability_before_schedule();

-- [PARTE 4] REFAZENDO POLÍTICAS DE SEGURANÇA (RLS)
-- =================================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ministries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_unavailability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastoral_messages ENABLE ROW LEVEL SECURITY;

-- Remove políticas antigas (para evitar conflito de nome ou lógica velha)
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
DROP POLICY IF EXISTS "Admins can update users" ON public.users;
DROP POLICY IF EXISTS "Everyone can view roles" ON public.roles;

-- Recria Users Policies
CREATE POLICY "Public profiles are viewable by everyone" ON public.users FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can update users" ON public.users FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- Recria Roles Policies
CREATE POLICY "Everyone can view roles" ON public.roles FOR SELECT TO authenticated USING (true);

-- Recria genéricas
DROP POLICY IF EXISTS "Everyone can read ministries" ON public.ministries;
CREATE POLICY "Everyone can read ministries" ON public.ministries FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Everyone can read events" ON public.events;
CREATE POLICY "Everyone can read events" ON public.events FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Everyone can read schedules" ON public.schedules;
CREATE POLICY "Everyone can read schedules" ON public.schedules FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Everyone can read slots" ON public.schedule_slots;
CREATE POLICY "Everyone can read slots" ON public.schedule_slots FOR SELECT TO authenticated USING (true);

-- Admins
DROP POLICY IF EXISTS "Admins manage ministries" ON public.ministries;
CREATE POLICY "Admins manage ministries" ON public.ministries FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- Final
NOTIFY pgrst, 'reload config';
