-- DIAGNÓSTICO: Execute este SQL para verificar onde o usuário foi criado

-- 1. Ver usuários na tabela de autenticação (auth.users)
SELECT id, email, created_at, email_confirmed_at, raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;

-- 2. Ver usuários na tabela pública (public.users) 
SELECT id, email, full_name, role, approved, must_change_password
FROM public.users
ORDER BY created_at DESC
LIMIT 5;

-- 3. Verificar se há usuários em auth.users que NÃO estão em public.users (PROBLEMA!)
SELECT au.id, au.email, au.created_at
FROM auth.users au
LEFT JOIN public.users pu ON au.id = pu.id
WHERE pu.id IS NULL;

-- Se a query #3 retornar alguma linha, o Trigger NÃO está funcionando!
