-- ========================================
-- POLÍTICAS DE ACESSO PARA O BUCKET AVATARS
-- ========================================
-- Execute este script no Supabase SQL Editor

-- 1. Permitir que usuários autenticados façam upload de suas próprias fotos
CREATE POLICY "Users can upload their own avatar"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 2. Permitir que usuários autenticados atualizem suas próprias fotos
CREATE POLICY "Users can update their own avatar"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Permitir que usuários autenticados deletem suas próprias fotos
CREATE POLICY "Users can delete their own avatar"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 4. Permitir que todos vejam as fotos (bucket público)
CREATE POLICY "Anyone can view avatars"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'avatars');

-- ========================================
-- Pronto! Agora você pode fazer upload de fotos.
-- ========================================
