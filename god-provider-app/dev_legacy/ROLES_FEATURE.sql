-- ==============================================================================
-- FEATURE: ROLES MANAGEMENT
-- ==============================================================================

-- 1. Create Roles Table
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL, -- e.g., 'admin', 'leader', 'volunteer', 'member'
  label TEXT NOT NULL, -- e.g., 'Administrador', 'Líder', 'Voluntário', 'Membro'
  description TEXT,
  access_level TEXT NOT NULL CHECK (access_level IN ('admin', 'leader', 'volunteer', 'member')),
  is_system BOOLEAN DEFAULT FALSE, -- If true, cannot be deleted
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Insert Default Roles
INSERT INTO public.roles (name, label, description, access_level, is_system) VALUES
('admin', 'Administrador', 'Acesso total ao sistema', 'admin', TRUE),
('leader', 'Líder', 'Gerencia escalas e membros', 'leader', TRUE),
('volunteer', 'Voluntário', 'Visualiza escalas e marca indisponibilidade', 'volunteer', TRUE),
('member', 'Membro', 'Acesso básico', 'member', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 3. Update Users Table to use Roles
-- Note: We are keeping the 'role' column as text for backward compatibility with AuthContext,
-- but we will validate it against the roles table in the UI.
-- Ideally, we would switch to a foreign key, but that requires a bigger refactor.
-- For now, we will add a foreign key constraint but keep the column name 'role'.

-- First, ensure all current roles in users table exist in roles table.
-- If there are any weird roles, map them to 'member'.
UPDATE public.users 
SET role = 'member' 
WHERE role NOT IN (SELECT name FROM public.roles);

-- Now add the foreign key constraint
ALTER TABLE public.users 
DROP CONSTRAINT IF EXISTS users_role_check;

-- We can't easily add a FK to 'name' if it's not a PK, but 'name' is UNIQUE, so we can.
ALTER TABLE public.users
ADD CONSTRAINT users_role_fkey 
FOREIGN KEY (role) 
REFERENCES public.roles(name)
ON UPDATE CASCADE
ON DELETE SET DEFAULT;

-- 4. RLS for Roles Table
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

-- Everyone can view roles (needed for signup/profile)
CREATE POLICY "Everyone can view roles"
ON public.roles FOR SELECT
TO authenticated
USING (true);

-- Only admins can manage roles
CREATE POLICY "Admins can insert roles"
ON public.roles FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can update roles"
ON public.roles FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can delete roles"
ON public.roles FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
  AND is_system = FALSE -- Cannot delete system roles
);

-- 5. Notify
NOTIFY pgrst, 'reload config';
