-- LIMPEZA: Remove funções de criação manual (que estavam com problema na senha)
DROP FUNCTION IF EXISTS admin_create_user(text, text, text, text);
DROP FUNCTION IF EXISTS admin_create_user_v2(text, text, text, text);

-- Mantém APENAS o Trigger (Responsável por criar o perfil público automaticamente)
-- Isso garante que quando o criar pelo Front-end, o perfil apareça no Dashboard.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role, approved, must_change_password)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'member'),
    COALESCE((NEW.raw_user_meta_data->>'approved')::boolean, false),
    COALESCE((NEW.raw_user_meta_data->>'must_change_password')::boolean, false)
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.users.full_name),
    role = COALESCE(EXCLUDED.role, public.users.role);
  
  RETURN NEW;
END;
$$;

-- Recria o trigger para garantir funcionamento
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
