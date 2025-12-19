-- FIX_MISSING_COLORS.sql

-- 1. Add color column to roles if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'roles' AND column_name = 'color') THEN
        ALTER TABLE public.roles ADD COLUMN color TEXT DEFAULT '#0ea5e9';
    END IF;
END $$;

-- 2. Add color column to ministries if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ministries' AND column_name = 'color') THEN
        ALTER TABLE public.ministries ADD COLUMN color TEXT DEFAULT '#6366f1';
    END IF;
END $$;

-- 3. Update access_level check constraint to include 'coordinator'
ALTER TABLE public.roles DROP CONSTRAINT IF EXISTS roles_access_level_check;
ALTER TABLE public.roles ADD CONSTRAINT roles_access_level_check 
  CHECK (access_level IN ('admin', 'leader', 'coordinator', 'volunteer', 'member'));

-- 4. Ensure coordinator role exists
INSERT INTO public.roles (name, label, description, access_level, is_system, color)
VALUES ('coordinator', 'Coordenador', 'Gerencia escalas', 'coordinator', TRUE, '#8b5cf6')
ON CONFLICT (name) DO UPDATE SET
    access_level = 'coordinator',
    color = EXCLUDED.color
WHERE roles.name = 'coordinator';

-- 5. Create Announcements and Pastoral Messages tables if they don't exist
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

-- 6. Enable RLS for new tables
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastoral_messages ENABLE ROW LEVEL SECURITY;

-- 7. Create policies for new tables (drop first to avoid errors)
DROP POLICY IF EXISTS "Everyone can view active announcements" ON public.announcements;
CREATE POLICY "Everyone can view active announcements" ON public.announcements FOR SELECT TO authenticated USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Everyone can view active pastoral messages" ON public.pastoral_messages;
CREATE POLICY "Everyone can view active pastoral messages" ON public.pastoral_messages FOR SELECT TO authenticated USING (active = true OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Admins can manage pastoral messages" ON public.pastoral_messages;
CREATE POLICY "Admins can manage pastoral messages" ON public.pastoral_messages FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 8. Fix Users RLS for Role Updates (CRITICAL FOR ADMINS)
DROP POLICY IF EXISTS "Admins can update users" ON public.users;
CREATE POLICY "Admins can update users"
ON public.users FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));
