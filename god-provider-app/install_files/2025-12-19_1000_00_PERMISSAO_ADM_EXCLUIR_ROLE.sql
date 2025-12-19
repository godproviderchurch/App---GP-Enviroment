
-- Permitir que administradores DELETE cargos (roles)
-- O padrão geralmente é apenas leitura, então precisamos adicionar política de DELETE

-- 1. Verificar se a política já existe e remover se necessário para evitar erros de duplicidade
DROP POLICY IF EXISTS "Admins podem excluir cargos" ON roles;

-- 2. Criar a politica de DELETE
CREATE POLICY "Admins podem excluir cargos"
ON roles
FOR DELETE
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
);

-- 3. Documentação
COMMENT ON TABLE roles IS 'Política de exclusão adicionada para administradores em 19/12/2025';
