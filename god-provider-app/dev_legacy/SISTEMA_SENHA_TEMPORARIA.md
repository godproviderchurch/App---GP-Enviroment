# 🔐 Sistema de Senha Temporária - God Provider

## 🎯 Visão Geral

Sistema de senha temporária que força usuários a alterarem a senha no primeiro login após:
- Admin criar usuário manualmente
- Admin resetar senha de usuário

---

## ✅ Como Funciona

### 1. **Admin Cria Usuário**
1. Admin acessa **Gerenciamento de Usuários**
2. Clica em **"Novo Usuário"**
3. Preenche:
   - Nome completo
   - E-mail
   - **Senha temporária**
   - Cargo
4. Clica em **"Criar Usuário"**
5. Sistema:
   - Cria usuário
   - Aprova automaticamente
   - **Marca `must_change_password = true`**
6. Admin recebe mensagem: _"Usuário criado com sucesso! Ele precisará alterar a senha no primeiro login."_

### 2. **Admin Reseta Senha**
1. Admin acessa **Gerenciamento de Usuários**
2. Localiza usuário
3. Clica no ícone de **chave** 🔑
4. Digite **senha temporária**
5. Clica em **"Salvar Nova Senha"**
6. Sistema:
   - Altera senha
   - **Marca `must_change_password = true`**
7. Admin recebe mensagem: _"Senha alterada com sucesso! O usuário precisará alterar a senha no próximo login."_

### 3. **Usuário Faz Primeiro Login**
1. Usuário acessa tela de login
2. Digite e-mail e **senha temporária** (fornecida pelo admin)
3. Clica em **"Entrar"**
4. Sistema detecta `must_change_password = true`
5. **Redireciona automaticamente** para `/change-password`
6. Usuário vê tela: **"Alterar Senha"**
   - Mensagem: _"Por segurança, você precisa definir uma nova senha antes de continuar."_
   - Campo: Nova Senha
   - Campo: Confirmar Nova Senha
   - Botão: Alterar Senha
   - Link: Sair

### 4. **Usuário Define Nova Senha**
1. Usuário preenche nova senha (mínimo 6 caracteres)
2. Confirma a senha
3. Clica em **"Alterar Senha"**
4. Sistema:
   - Atualiza senha no Supabase Auth
   - **Marca `must_change_password = false`**
   - Mostra mensagem: _"Senha alterada com sucesso!"_
   - **Redireciona para Dashboard** automaticamente
5. Usuário agora tem acesso completo ao sistema

---

## 🔄 Fluxos Completos

### Fluxo: Novo Usuário Criado pelo Admin

```
Admin cria usuário com senha temporária
           ↓
Sistema marca must_change_password = true
           ↓
Admin informa e-mail e senha ao usuário
           ↓
Usuário faz login com senha temporária
           ↓
Sistema detecta must_change_password = true
           ↓
Redireciona para /change-password
           ↓
Usuário define nova senha
           ↓
Sistema marca must_change_password = false
           ↓
Redireciona para Dashboard
           ↓
✅ Usuário tem acesso completo
```

### Fluxo: Senha Resetada pelo Admin

```
Usuário esquece senha
           ↓
Usuário contata admin
           ↓
Admin reseta senha
           ↓
Sistema marca must_change_password = true
           ↓
Admin informa nova senha temporária
           ↓
Usuário faz login com senha temporária
           ↓
Sistema detecta must_change_password = true
           ↓
Redireciona para /change-password
           ↓
Usuário define nova senha
           ↓
Sistema marca must_change_password = false
           ↓
Redireciona para Dashboard
           ↓
✅ Usuário tem acesso completo
```

---

## 🗄️ Estrutura do Banco de Dados

### Campo Adicionado: `must_change_password`

```sql
ALTER TABLE public.users 
ADD COLUMN must_change_password BOOLEAN DEFAULT false;
```

**Quando é `true`:**
- Admin criou usuário
- Admin resetou senha

**Quando é `false`:**
- Usuário já alterou senha
- Usuário se cadastrou normalmente (via "Solicitar Acesso")

---

## 🔒 Segurança

### Vantagens:
✅ **Admin nunca sabe a senha final do usuário**
✅ **Senha temporária só funciona uma vez**
✅ **Usuário é forçado a criar senha própria**
✅ **Impossível pular a troca de senha**
✅ **Senha temporária não pode ser reutilizada**

### Proteções:
- ✅ Redirecionamento automático (usuário não pode acessar sistema sem trocar senha)
- ✅ Flag no banco de dados (não pode ser burlado)
- ✅ Validação no servidor (Supabase Auth)
- ✅ Mínimo 6 caracteres na nova senha

---

## 📋 Configuração

### 1. Executar SQL:
```bash
# Execute o arquivo:
ADD_PASSWORD_CHANGE_FLAG.sql
```

### 2. Verificar:
- ✅ Campo `must_change_password` existe na tabela `users`
- ✅ Rota `/change-password` está funcionando
- ✅ Redirecionamento automático funciona

---

## 🧪 Testar o Sistema

### Teste 1: Criar Usuário
1. Login como admin
2. Criar novo usuário com senha `temp123`
3. Fazer logout
4. Login com novo usuário (senha `temp123`)
5. **Deve redirecionar para tela de alterar senha**
6. Definir nova senha `minha_senha_123`
7. **Deve redirecionar para dashboard**
8. Fazer logout e login novamente
9. **Deve fazer login normalmente (sem pedir troca)**

### Teste 2: Resetar Senha
1. Login como admin
2. Resetar senha de usuário existente para `temp456`
3. Fazer logout
4. Login com usuário (senha `temp456`)
5. **Deve redirecionar para tela de alterar senha**
6. Definir nova senha
7. **Deve redirecionar para dashboard**

---

## 🎨 Interface da Tela de Alterar Senha

### Elementos:
- 🔒 Ícone de cadeado amarelo
- 📝 Título: "Alterar Senha"
- 💬 Mensagem explicativa
- 🔑 Campo: Nova Senha (com botão mostrar/ocultar)
- 🔑 Campo: Confirmar Nova Senha (com botão mostrar/ocultar)
- ✅ Botão: "Alterar Senha"
- 🚪 Link: "Sair"

### Validações:
- ❌ Senha < 6 caracteres → Erro
- ❌ Senhas não coincidem → Erro
- ✅ Tudo OK → Altera e redireciona

---

## 📊 Mensagens do Sistema

### Para Admin:

**Ao criar usuário:**
```
Usuário criado com sucesso! 
Ele precisará alterar a senha no primeiro login.
```

**Ao resetar senha:**
```
Senha alterada com sucesso! 
O usuário precisará alterar a senha no próximo login.
```

### Para Usuário:

**Na tela de alterar senha:**
```
Por segurança, você precisa definir uma nova senha 
antes de continuar.
```

**Após alterar:**
```
Senha alterada com sucesso!
[Redireciona automaticamente]
```

---

## 🔧 Manutenção

### Verificar usuários que precisam trocar senha:
```sql
SELECT email, full_name, must_change_password 
FROM users 
WHERE must_change_password = true;
```

### Forçar troca de senha manualmente:
```sql
UPDATE users 
SET must_change_password = true 
WHERE email = 'usuario@exemplo.com';
```

### Remover obrigação de troca:
```sql
UPDATE users 
SET must_change_password = false 
WHERE email = 'usuario@exemplo.com';
```

---

## ✅ Checklist de Implementação

- [ ] SQL executado (`ADD_PASSWORD_CHANGE_FLAG.sql`)
- [ ] Campo `must_change_password` existe
- [ ] Página `/change-password` criada
- [ ] Rota configurada em `App.tsx`
- [ ] Redirecionamento automático funciona
- [ ] Admin cria usuário → flag = true
- [ ] Admin reseta senha → flag = true
- [ ] Usuário troca senha → flag = false
- [ ] Testado fluxo completo
- [ ] Mensagens corretas aparecem

---

## 🎉 Pronto!

Seu sistema agora tem:
- ✅ Senhas temporárias seguras
- ✅ Troca obrigatória no primeiro login
- ✅ Admin nunca sabe senha final
- ✅ Impossível burlar o sistema
- ✅ Experiência de usuário clara

**Máxima segurança com simplicidade!** 🚀
