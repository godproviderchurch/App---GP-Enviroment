-- ==============================================================================
-- FIX: ROLES AND PERMISSIONS
-- ==============================================================================

-- 1. Create Roles Table (if it doesn't exist)
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  access_level TEXT NOT NULL CHECK (access_level IN ('admin', 'leader', 'volunteer', 'member')),
  is_system BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Insert Default Roles (Upsert)
INSERT INTO public.roles (name, label, description, access_level, is_system) VALUES
('admin', 'Administrador', 'Acesso total ao sistema', 'admin', TRUE),
('leader', 'Líder', 'Gerencia escalas e membros', 'leader', TRUE),
('volunteer', 'Voluntário', 'Visualiza escalas e marca indisponibilidade', 'volunteer', TRUE),
('member', 'Membro', 'Acesso básico', 'member', TRUE)
ON CONFLICT (name) DO UPDATE SET 
  label = EXCLUDED.label,
  access_level = EXCLUDED.access_level,
  is_system = TRUE;

-- 3. Fix Users Table Roles
-- Ensure all users have a valid role that exists in the roles table
UPDATE public.users 
SET role = 'member' 
WHERE role IS NULL OR role NOT IN (SELECT name FROM public.roles);

-- 4. Add Foreign Key Constraint (Safely)
DO $$
BEGIN
    -- Drop the check constraint if it exists (we are replacing it with FK)
    IF EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'users_role_check') THEN
        ALTER TABLE public.users DROP CONSTRAINT users_role_check;
    END IF;

    -- Add the foreign key if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'users_role_fkey') THEN
        ALTER TABLE public.users 
        ADD CONSTRAINT users_role_fkey 
        FOREIGN KEY (role) 
        REFERENCES public.roles(name)
        ON UPDATE CASCADE
        ON DELETE SET DEFAULT;
    END IF;
END $$;

-- 5. Setup RLS Policies
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Everyone can view roles" ON public.roles;
DROP POLICY IF EXISTS "Admins can insert roles" ON public.roles;
DROP POLICY IF EXISTS "Admins can update roles" ON public.roles;
DROP POLICY IF EXISTS "Admins can delete roles" ON public.roles;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.roles;

-- Create new policies
CREATE POLICY "Everyone can view roles" 
ON public.roles FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Admins can manage roles" 
ON public.roles FOR ALL 
TO authenticated 
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- 6. Refresh Schema Cache
NOTIFY pgrst, 'reload config';
