-- Add must_change_password field to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

-- Update existing users to not require password change
UPDATE public.users SET must_change_password = false WHERE must_change_password IS NULL;

-- Comment
COMMENT ON COLUMN public.users.must_change_password IS 'Flag to force user to change password on next login (set by admin when resetting password or creating user)';
