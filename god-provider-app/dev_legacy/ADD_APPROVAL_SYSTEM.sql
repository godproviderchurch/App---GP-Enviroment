-- ADD_APPROVAL_SYSTEM.sql

-- 1. Add 'approved' column to users table
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS approved BOOLEAN DEFAULT FALSE;

-- 2. Approve all existing users (so we don't lock everyone out)
UPDATE public.users SET approved = TRUE WHERE approved IS FALSE;

-- 3. Update the handle_new_user function to set approved = false for new users (explicitly)
-- Note: The DEFAULT FALSE in the column definition handles this, but we can be explicit if needed.
-- We will rely on the default value.

-- 4. Allow Admins to update the 'approved' status
-- We already have the 'admin_update_user_role' RPC, let's create one for approval or update the existing one.
-- Let's create a generic 'admin_update_user_status' RPC.

CREATE OR REPLACE FUNCTION public.admin_update_user_approval(target_user_id UUID, is_approved BOOLEAN)
RETURNS VOID AS $$
BEGIN
  -- Check if the executing user is an admin
  IF NOT EXISTS (
    SELECT 1 FROM public.users 
    WHERE id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Acesso negado. Apenas administradores podem aprovar usuários.';
  END IF;

  -- Update the user's approval status
  UPDATE public.users
  SET approved = is_approved
  WHERE id = target_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
