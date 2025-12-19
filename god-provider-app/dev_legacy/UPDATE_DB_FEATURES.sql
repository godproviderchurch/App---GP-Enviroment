-- ==============================================================================
-- UPDATE: NEW FEATURES (COLORS, COORDINATOR, DASHBOARD)
-- ==============================================================================

-- 1. Update Roles Table
-- Add color column
ALTER TABLE public.roles ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#0ea5e9';

-- Update access_level check constraint to include 'coordinator'
ALTER TABLE public.roles DROP CONSTRAINT IF EXISTS roles_access_level_check;
ALTER TABLE public.roles ADD CONSTRAINT roles_access_level_check 
  CHECK (access_level IN ('admin', 'leader', 'coordinator', 'volunteer', 'member'));

-- Insert Coordinator role if not exists
INSERT INTO public.roles (name, label, description, access_level, is_system, color) VALUES
('coordinator', 'Coordenador', 'Gerencia escalas', 'coordinator', TRUE, '#8b5cf6')
ON CONFLICT (name) DO NOTHING;

-- 2. Update Ministries Table
ALTER TABLE public.ministries ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#6366f1';

-- 3. Create Announcements Table
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
  active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create Pastoral Messages Table
CREATE TABLE IF NOT EXISTS public.pastoral_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT,
  content TEXT NOT NULL, -- The message/verse
  reference TEXT, -- e.g., "John 3:16" or Author name
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. RLS Policies

-- Announcements
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view active announcements"
ON public.announcements FOR SELECT
TO authenticated
USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage announcements"
ON public.announcements FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- Pastoral Messages
ALTER TABLE public.pastoral_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view active pastoral messages"
ON public.pastoral_messages FOR SELECT
TO authenticated
USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can manage pastoral messages"
ON public.pastoral_messages FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 6. Fix Users RLS for Role Updates
-- Ensure Admins can update any user
DROP POLICY IF EXISTS "Admins can update users" ON public.users;
CREATE POLICY "Admins can update users"
ON public.users FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 7. Notify
NOTIFY pgrst, 'reload config';
