# Configuração do Sistema de Códigos de Acesso e Confirmação de E-mail

Este documento contém as instruções para configurar o sistema de códigos de acesso e confirmação de e-mail no Supabase.

## 1. Executar Script SQL no Supabase

Acesse o **SQL Editor** no painel do Supabase e execute o arquivo `CREATE_ACCESS_CODES.sql`:

1. Vá para o Supabase Dashboard
2. Selecione seu projeto
3. Clique em **SQL Editor** no menu lateral
4. Clique em **New Query**
5. Cole o conteúdo do arquivo `CREATE_ACCESS_CODES.sql`
6. Clique em **Run** para executar

Este script irá:
- Criar a tabela `access_codes` para armazenar os códigos de acesso
- Configurar as políticas RLS (Row Level Security)
- Criar a função de validação de código
- Criar o trigger que valida o código durante o cadastro

## 2. Configurar Confirmação de E-mail

### 2.1. Ativar Confirmação de E-mail

1. No Supabase Dashboard, vá para **Authentication** > **Settings**
2. Em **Email Auth**, certifique-se de que:
   - **Enable Email Confirmations** está ATIVADO
   - **Secure Email Change** está ATIVADO (recomendado)

### 2.2. Configurar SMTP (Opcional mas Recomendado)

Por padrão, o Supabase usa um servidor SMTP próprio, mas para produção é recomendado configurar seu próprio SMTP:

1. Vá para **Project Settings** > **Auth** > **SMTP Settings**
2. Configure com seu provedor de e-mail (Gmail, SendGrid, etc.)

**Exemplo com Gmail:**
- SMTP Host: `smtp.gmail.com`
- SMTP Port: `587`
- SMTP User: `seu-email@gmail.com`
- SMTP Password: Use uma "App Password" (não sua senha normal)
- Sender Email: `seu-email@gmail.com`
- Sender Name: `God Provider Enviroment`

### 2.3. Personalizar Template de E-mail (Opcional)

1. Vá para **Authentication** > **Email Templates**
2. Edite o template "Confirm signup"
3. Personalize conforme necessário

## 3. Configurar URL de Redirecionamento

1. Vá para **Authentication** > **URL Configuration**
2. Em **Redirect URLs**, adicione:
   - `http://localhost:5173/login` (desenvolvimento)
   - `https://seu-dominio.com/login` (produção)

## 4. Testar o Sistema

### 4.1. Criar um Código de Acesso

1. Faça login como administrador
2. Vá para **Gerenciamento de Usuários**
3. Clique em **Códigos de Acesso**
4. Clique em **Criar Novo Código**
5. Crie um código (ex: `IGREJA2025`)

### 4.2. Testar Cadastro

1. Faça logout
2. Na tela de login, clique em **Solicitar Acesso**
3. Preencha os dados e use o código criado
4. Verifique seu e-mail para confirmar o cadastro
5. Após confirmar, aguarde aprovação do administrador

## 5. Fluxo Completo do Usuário

1. **Usuário solicita acesso:**
   - Preenche formulário com nome, e-mail, senha e código de acesso
   - Sistema valida o código
   - Se válido, cria a conta e envia e-mail de confirmação

2. **Confirmação de e-mail:**
   - Usuário recebe e-mail com link de confirmação
   - Clica no link para confirmar o e-mail
   - É redirecionado para a tela de login

3. **Aprovação do administrador:**
   - Conta fica com status "Pendente"
   - Administrador aprova o acesso
   - Usuário pode fazer login normalmente

## 6. Gerenciamento de Códigos

Os administradores podem:
- **Criar** novos códigos de acesso
- **Ativar/Desativar** códigos existentes
- **Deletar** códigos que não são mais necessários
- Ver **histórico** de quando cada código foi criado

## 7. Segurança

- Códigos são validados no servidor (trigger do Supabase)
- Não é possível criar conta sem código válido
- E-mail deve ser confirmado antes do primeiro login
- Conta deve ser aprovada por administrador
- Políticas RLS garantem que apenas admins gerenciem códigos

## 8. Troubleshooting

### E-mails não estão sendo enviados
- Verifique as configurações SMTP
- Confira se o e-mail do remetente está verificado
- Verifique a pasta de spam

### Código não é aceito
- Verifique se o código está ativo
- Confirme que está digitando exatamente como foi criado
- Códigos são case-sensitive (maiúsculas/minúsculas)

### Erro ao criar código duplicado
- Cada código deve ser único
- Tente um código diferente

## 9. Manutenção

### Limpar códigos antigos
Periodicamente, revise e delete códigos que não são mais utilizados.

### Monitorar cadastros
Acompanhe novos cadastros e aprove rapidamente para melhor experiência do usuário.

### Backup
Os códigos são armazenados no banco de dados e incluídos nos backups automáticos do Supabase.
