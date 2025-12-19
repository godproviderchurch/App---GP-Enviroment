# Correção para Banco de Produção

## 🚨 O Problema

O script `INSTALL_V1.sql` original estava **incompleto**. Ele não incluía:

- Tabela `roles` (Sistema de cargos/permissões)
- Tabela `access_codes` (Códigos de acesso para registro)
- Tabela `user_unavailability` (Indisponibilidade de voluntários)
- Tabela `announcements` (Avisos do Dashboard)
- Tabela `pastoral_messages` (Mensagens Pastorais)
- Coluna `color` na tabela `ministries`
- Colunas `confirmed` e `confirmed_at` na tabela `schedule_slots`
- Colunas `led_ministry_ids` e `must_change_password` na tabela `users`

**Consequência:** Ao tentar usar o sistema, você receberá erros ao criar ministérios, carregar o dashboard, gerenciar cargos, etc.

---

## ✅ A Solução

Execute o arquivo **`FIX_COMPLETO_V2.sql`** no seu banco de dados de **Produção** (via SQL Editor do Supabase).

### Passos:

1. Acesse o [Supabase Dashboard](https://supabase.com/dashboard)
2. Selecione seu projeto **God Provider - Produção**
3. Vá em **SQL Editor** no menu lateral
4. Clique em **New Query**
5. Abra o arquivo `FIX_COMPLETO_V2.sql` deste projeto no VS Code
6. **Copie TODO o conteúdo** do arquivo
7. **Cole** no SQL Editor do Supabase
8. Clique em **Run** (ou Ctrl+Enter)
9. Aguarde a mensagem de sucesso: ✅ Script de correção executado com sucesso!

### ⚠️ Importante:
- **Não apague nada do banco antes** de rodar o script.
- Este script é **idempotente** (pode rodar múltiplas vezes sem problemas).
- Ele usa `IF NOT EXISTS` e `ADD COLUMN IF NOT EXISTS`, então não vai duplicar nada.

---

## 📋 O Que Foi Corrigido?

### Novas Tabelas:
- ✅ `roles` - Sistema de cargos personalizáveis
- ✅ `access_codes` - Códigos de acesso para registro
- ✅ `user_unavailability` - Controle de indisponibilidade
- ✅ `announcements` - Avisos importantes do Dashboard
- ✅ `pastoral_messages` - Mensagem pastoral no Dashboard

### Colunas Adicionadas:
- ✅ `ministries.color` - Cor do card de ministério
- ✅ `schedule_slots.confirmed` - Flag de confirmação de escala
- ✅ `schedule_slots.confirmed_at` - Data/hora de confirmação
- ✅ `users.led_ministry_ids` - Ministérios gerenciados por líderes
- ✅ `users.must_change_password` - Forçar troca de senha

### Dados Iniciais:
- ✅ 5 cargos padrão: Admin, Líder, Coordenador, Voluntário, Membro

### Políticas RLS:
- ✅ Todas as tabelas novas têm segurança configurada

---

## 🔄 Instalações Futuras (Novo Banco Vazio)

O arquivo `INSTALL_V1.sql` foi **atualizado**. 

Se você criar um novo banco de dados no futuro (por exemplo, um ambiente de testes), rode **APENAS** o `INSTALL_V1.sql` atualizado. Ele já inclui tudo.

---

## 🧪 Como Testar se Deu Certo?

Após rodar o `FIX_COMPLETO_V2.sql`:

1. Acesse seu site (`app.godprovider.com.br`)
2. Faça login
3. Tente criar um **Ministério** (ex: "Louvor")
   - ✅ Se funcionar, a correção foi aplicada.
4. Vá no **Dashboard**
   - ✅ Se carregar sem erros, as tabelas de avisos foram criadas.
5. Vá em **Gerenciar Cargos** (menu Admin)
   - ✅ Se mostrar os 5 cargos padrão, a tabela `roles` foi criada.
6. Tente marcar uma **Indisponibilidade**
   - ✅ Se funcionar, a tabela `user_unavailability` foi criada.

---

## 📞 Dúvidas?

Se algo não funcionar ou der erro ao rodar o script, copie a mensagem de erro completa e me avise.

**Resumo Rápido:**
- **Para corrigir banco de produção existente:** Rode `FIX_COMPLETO_V2.sql`
- **Para instalação nova:** Use `INSTALL_V1.sql` (já corrigido)
