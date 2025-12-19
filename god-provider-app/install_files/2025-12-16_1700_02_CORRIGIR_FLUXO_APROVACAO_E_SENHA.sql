-- =================================================================================
-- SCRIPT: CORRIGIR FLUXO DE APROVAÇÃO + TROCA DE SENHA ADMIN
-- DATA: 16/12/2025
-- =================================================================================

-- 1. CORREÇÃO DO TRIGGER DE CRIAÇÃO (Para aceitar flags do Admin)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (
    id, 
    email, 
    full_name, 
    role, 
    approved, 
    must_change_password
  )
  VALUES (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name',
    COALESCE(new.raw_user_meta_data->>'role', 'member'),
    
    -- Se 'approved' vier true no metadata (Admin criando), usa true, senão false.
    COALESCE((new.raw_user_meta_data->>'approved')::boolean, FALSE),

    -- Se 'must_change_password' vier true no metadata, usa true.
    COALESCE((new.raw_user_meta_data->>'must_change_password')::boolean, FALSE)
  )
  ON CONFLICT (id) DO NOTHING;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;


-- 2. CORREÇÃO DA FUNÇÃO DE TROCA DE SENHA PELO ADMIN
-- Recriando com permissões blindadas para garantir que funcione
CREATE OR REPLACE FUNCTION public.admin_update_password(target_user_id UUID, new_password TEXT)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, extensions AS $$
BEGIN
  -- 1. Verificar se quem chama é Admin
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;

  -- 2. Atualizar a senha no Auth (Criptografada)
  UPDATE auth.users
  SET encrypted_password = crypt(new_password, gen_salt('bf'))
  WHERE id = target_user_id;

  -- 3. Marcar automaticamente que o usuário DEVE trocar a senha no próximo login
  UPDATE public.users
  SET must_change_password = TRUE
  WHERE id = target_user_id;
  
END;
$$;


-- 3. GARANTIR PERMISSÃO PARA EXECUTAR A FUNÇÃO
GRANT EXECUTE ON FUNCTION public.admin_update_password(UUID, TEXT) TO authenticated;

-- Notificar recarga
NOTIFY pgrst, 'reload config';

DO $$ 
BEGIN
  RAISE NOTICE '✅ Trigger e Função de Senha atualizados!';
  RAISE NOTICE '1. Criação pelo Admin agora gera usuário Aprovado.';
  RAISE NOTICE '2. Troca de senha pelo Admin agora funciona e força reset no próximo login.';
END $$;
