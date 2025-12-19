-- AJUSTAR PERMISSOES FINAIS
-- =================================================================================

-- 1. CORREÇÃO DA TABELA DE CÓDIGOS DE ACESSO (ACCESS_CODES)
GRANT ALL ON public.access_codes TO authenticated;

DROP POLICY IF EXISTS "Admins manage access codes" ON public.access_codes;
DROP POLICY IF EXISTS "Everyone can read active codes" ON public.access_codes;

CREATE POLICY "Admins manage access codes" ON public.access_codes
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

-- 2. CORREÇÃO DA TABELA DE CARGOS (ROLES)
GRANT ALL ON public.roles TO authenticated;

DROP POLICY IF EXISTS "Admins manage roles" ON public.roles;

CREATE POLICY "Admins manage roles" ON public.roles
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'));

DROP POLICY IF EXISTS "Everyone can view roles" ON public.roles;
CREATE POLICY "Everyone can view roles" ON public.roles FOR SELECT TO authenticated USING (true);


DO $$ 
BEGIN
  RAISE NOTICE 'Permissoes Finais Aplicadas com Sucesso!';
END $$;
