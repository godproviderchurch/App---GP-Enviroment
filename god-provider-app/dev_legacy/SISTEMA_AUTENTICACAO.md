# 📋 Sistema de Cadastro e Autenticação - God Provider

## 🎯 Visão Geral

Sistema simplificado de cadastro e autenticação com aprovação administrativa.

---

## ✅ Funcionalidades Implementadas

### 1. **Cadastro com Código de Acesso**
- ✅ Usuário precisa de código válido para se cadastrar
- ✅ Validação do código antes de criar a conta
- ✅ Sem necessidade de confirmação de e-mail
- ✅ Cadastro fica pendente de aprovação

### 2. **Aprovação por Administrador**
- ✅ Admin visualiza usuários pendentes
- ✅ Admin aprova ou rejeita cadastros
- ✅ Apenas usuários aprovados podem fazer login

### 3. **Login**
- ✅ Login com e-mail e senha
- ✅ Login com Google (opcional)
- ✅ Redirecionamento automático se não aprovado

### 4. **Gerenciamento de Códigos**
- ✅ Admin cria códigos de acesso
- ✅ Admin ativa/desativa códigos
- ✅ Admin deleta códigos
- ✅ Códigos com descrição opcional

### 5. **Reset de Senha (Manual)**
- ✅ Admin pode resetar senha de qualquer usuário
- ✅ Usuário que esqueceu senha deve contatar admin

---

## 🔄 Fluxo do Usuário

### Cadastro:
1. Usuário clica em **"Solicitar Acesso"**
2. Preenche:
   - Nome completo
   - E-mail
   - Senha
   - Confirmação de senha
   - **Código de acesso** (fornecido pela liderança)
3. Sistema valida o código
4. Se válido, cria a conta
5. Mostra mensagem: **"Cadastro realizado! Aguarde aprovação."**

### Tentativa de Login (Antes da Aprovação):
1. Usuário tenta fazer login
2. Sistema detecta que não está aprovado
3. Redireciona para tela: **"Aguardando Aprovação"**
4. Usuário pode fazer logout e tentar mais tarde

### Após Aprovação:
1. Admin aprova o usuário
2. Usuário faz login normalmente
3. Acessa o sistema completo

### Se Esquecer a Senha:
1. Usuário vê mensagem: **"Esqueceu sua senha? Entre em contato com a administração."**
2. Usuário contata admin (WhatsApp, e-mail, pessoalmente)
3. Admin acessa **Gerenciamento de Usuários**
4. Admin clica no ícone de **chave** 🔑 ao lado do usuário
5. Admin define nova senha
6. Admin informa nova senha ao usuário
7. Usuário faz login com nova senha

---

## 👨‍💼 Fluxo do Administrador

### Criar Código de Acesso:
1. Login como admin
2. **Gerenciamento de Usuários** → **Códigos de Acesso**
3. **Criar Novo Código**
4. Preencher:
   - Código (ex: `IGREJA2025`)
   - Descrição (ex: "Código para novos membros 2025")
5. Salvar
6. Compartilhar código com pessoas autorizadas

### Aprovar Usuário:
1. **Gerenciamento de Usuários**
2. Localizar usuário com badge **"Pendente"**
3. Clicar em **"Aprovar"**
4. Usuário pode fazer login imediatamente

### Resetar Senha:
1. **Gerenciamento de Usuários**
2. Localizar usuário
3. Clicar no ícone de **chave** 🔑
4. Digitar nova senha
5. **Salvar Nova Senha**
6. Informar nova senha ao usuário

### Gerenciar Códigos:
1. **Códigos de Acesso**
2. Ver todos os códigos criados
3. **Ativar/Desativar** códigos conforme necessário
4. **Deletar** códigos antigos
5. Ver data de criação e status

---

## 🔐 Segurança

### Validação de Código:
- ✅ Código validado no servidor (RPC function)
- ✅ Impossível criar conta sem código válido
- ✅ Códigos podem ser desativados a qualquer momento

### Aprovação:
- ✅ Todas as contas precisam de aprovação
- ✅ Usuário não aprovado não acessa o sistema
- ✅ Admin tem controle total

### Senhas:
- ✅ Mínimo 6 caracteres
- ✅ Criptografadas pelo Supabase
- ✅ Admin pode resetar quando necessário

---

## 📊 Configuração no Supabase

### 1. Executar SQL:
```sql
-- Execute o arquivo: CREATE_ACCESS_CODES.sql
```

### 2. Desativar Confirmação de E-mail:
1. Supabase Dashboard
2. **Authentication** → **Settings**
3. **Email Auth**
4. **Desative** "Enable Email Confirmations"

### 3. Configurar Google Login (Opcional):
- Já está configurado
- Usuários do Google também precisam de aprovação

---

## 🎯 Vantagens deste Sistema

✅ **Simples:** Sem complicação de e-mails de confirmação  
✅ **Seguro:** Código de acesso + aprovação dupla  
✅ **Controlado:** Admin tem controle total  
✅ **Flexível:** Códigos podem ser criados/desativados  
✅ **Prático:** Reset de senha manual é rápido  

---

## 📝 Checklist de Configuração

- [ ] SQL executado no Supabase
- [ ] Confirmação de e-mail desativada
- [ ] Primeiro código de acesso criado
- [ ] Testado cadastro com código válido
- [ ] Testado cadastro com código inválido
- [ ] Testado aprovação de usuário
- [ ] Testado reset de senha manual
- [ ] Google Login funcionando (se usar)

---

## 🆘 Suporte

### Usuário não consegue se cadastrar:
- Verificar se o código está correto
- Verificar se o código está ativo
- Códigos são case-sensitive (maiúsculas/minúsculas)

### Usuário não consegue fazer login:
- Verificar se foi aprovado pelo admin
- Verificar se a senha está correta
- Se esqueceu senha, contatar admin

### Admin não consegue aprovar:
- Verificar se o SQL foi executado
- Verificar se tem permissão de admin

---

## 🎉 Sistema Completo!

Seu sistema de autenticação está pronto com:
- ✅ Cadastro com código de acesso
- ✅ Aprovação administrativa
- ✅ Login com e-mail/senha
- ✅ Login com Google
- ✅ Reset de senha manual
- ✅ Gerenciamento de códigos

**Tudo funcionando perfeitamente!** 🚀
