# Credenciais de Acesso (Ambiente de Teste)

Aqui estão os usuários criados para testar cada nível de acesso do sistema.

## 👑 Nível 1 - Administrador (God Provider)
*Tem acesso total ao sistema.*
- **Email:** admin@godprovider.com
- **Senha:** password123

## 🛡️ Nível 2 - Líder de Ministério
*Gerencia escalas e membros do seu ministério.*
- **Email:** leader@godprovider.com
- **Senha:** password123

## 🤝 Nível 3 - Voluntário
*Visualiza escalas, solicita trocas e acessa a torre de oração.*
- **Email:** volunteer@godprovider.com
- **Senha:** password123

## 👤 Membro
*Acesso básico a eventos e torre de oração.*
- **Email:** member@godprovider.com
- **Senha:** password123

---
**Como criar esses usuários:**
1. Rode o script `update_trigger.sql` no Supabase SQL Editor.
2. Inicie o projeto (`npm run dev`).
3. Acesse `http://localhost:5173/seed`.
4. Clique em "Criar Usuários".
