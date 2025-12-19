-- ========================================
-- CONFIGURAÇÃO DE STORAGE PARA FOTOS DE PERFIL
-- ========================================
-- Execute este script no Supabase SQL Editor

-- 1. Criar bucket para avatares (se ainda não existir)
-- IMPORTANTE: Você também precisa criar o bucket manualmente no painel do Supabase
-- Vá em Storage > Create a new bucket > Nome: "avatars" > Public bucket: SIM

-- 2. Política de acesso: Qualquer usuário autenticado pode fazer upload da própria foto
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- 3. Permitir que usuários autenticados façam upload de suas próprias fotos
create policy "Users can upload their own avatar"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 4. Permitir que usuários autenticados atualizem suas próprias fotos
create policy "Users can update their own avatar"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 5. Permitir que usuários autenticados deletem suas próprias fotos
create policy "Users can delete their own avatar"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 6. Permitir que todos vejam as fotos (bucket público)
create policy "Anyone can view avatars"
on storage.objects for select
to public
using (bucket_id = 'avatars');

-- ========================================
-- INSTRUÇÕES ADICIONAIS:
-- ========================================
-- Após rodar este script, vá em:
-- Supabase Dashboard > Storage > Create a new bucket
-- Nome: avatars
-- Public bucket: Marque como SIM
-- ========================================
