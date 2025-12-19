-- Permitir que Admins e Líderes excluam qualquer indisponibilidade
CREATE POLICY "Admins and leaders can delete any unavailability"
ON user_unavailability FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid()
    AND role IN ('admin', 'leader')
  )
);

-- Recarregar schema por segurança
NOTIFY pgrst, 'reload schema';
