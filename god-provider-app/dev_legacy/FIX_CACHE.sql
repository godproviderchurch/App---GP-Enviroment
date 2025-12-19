-- Este comando força o Supabase a recarregar o cache do esquema do banco de dados.
-- Isso geralmente resolve o erro "Database error querying schema" após criar novas tabelas ou funções.

NOTIFY pgrst, 'reload config';

-- Verificação: Lista os últimos 5 usuários criados na tabela pública para confirmar se o cadastro funcionou.
select * from public.users order by created_at desc limit 5;
