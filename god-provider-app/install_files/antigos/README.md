# 📦 Pasta de Instalação - God Provider App

Esta pasta contém todos os arquivos necessários para instalar e corrigir o banco de dados do God Provider App no Supabase.

---

## 📋 Arquivos Principais

### 1️⃣ **`INSTALL_V1.sql`** (Para instalação NOVA)
**Quando usar:** Banco de dados vazio (primeira instalação).

Este é o script COMPLETO e CORRIGIDO que cria:
- ✅ Todas as tabelas (users, ministries, events, schedules, roles, etc.)
- ✅ Todas as colunas (incluindo `color`, `confirmed`, etc.)
- ✅ Todas as funções administrativas (delete_user, update_password, etc.)
- ✅ Todas as políticas RLS (segurança)
- ✅ Storage (bucket de avatares)
- ✅ Dados iniciais (5 cargos padrão)
- ✅ Triggers de validação

**Como rodar:**
1. Acesse Supabase Dashboard > SQL Editor
2. Copie TODO o conteúdo de `INSTALL_V1.sql`
3. Cole e rode (RUN)

---

### 2️⃣ **`APLICAR_TODAS_CORRECOES.sql`** (Para banco JÁ EXISTENTE)
**Quando usar:** Você já rodou o antigo `INSTALL_V1.sql` incompleto e precisa corrigir.

Este script adiciona tudo que faltava:
- ✅ Tabelas faltantes (roles, access_codes, user_unavailability, announcements, pastoral_messages)
- ✅ Colunas faltantes (`ministries.color`, `schedule_slots.confirmed`, etc.)
- ✅ Função `admin_update_user_role` (corrige erro ao mudar cargo de usuário)
- ✅ Trigger de validação de indisponibilidade (impede escalar usuários indisponíveis)
- ✅ Correção de timezone para datas

**Como rodar:**
1. Acesse Supabase Dashboard > SQL Editor
2. Copie TODO o conteúdo de `APLICAR_TODAS_CORRECOES.sql`
3. Cole e rode (RUN)

---

## 🐛 Scripts de Correção Individual (Se Preferir)

Você pode rodar cada correção separadamente, se quiser:

### **`FIX_COMPLETO_V2.sql`**
Adiciona tabelas e colunas que faltavam no `INSTALL_V1.sql` original.

### **`FIX_BUGS_CRITICOS.sql`**
Corrige 3 bugs específicos:
1. Impossibilidade de mudar cargo de usuários
2. Data de indisponibilidade calculada um dia antes
3. Sistema não impede escalar usuários indisponíveis

---

## 📝 Outros Arquivos

### **`MANUAL_INSTALACAO.md`**
Manual completo de instalação do projeto (Supabase, Google Auth, Hostinger).

### **`README_CORRECAO.md`**
Explicação detalhada do que estava faltando e como corrigir.

### **`gerar_pacote.ps1`**
Script PowerShell que gera o pacote de deploy automaticamente (build + SQL + manual).

### **`LEIA-ME.txt`**
Instruções rápidas geradas pelo script `gerar_pacote.ps1`.

---

## 🚀 Fluxo Recomendado

### Cenário 1: Instalação Nova (Banco Vazio)
```
1. Rode: INSTALL_V1.sql
2. Pronto! ✅
```

### Cenário 2: Banco Já Existe (Precisa Corrigir)
```
1. Rode: APLICAR_TODAS_CORRECOES.sql
2. Pronto! ✅
```

---

## ✅ Como Testar se Deu Certo

Após rodar o script, teste no seu site:

1. **Criar Ministério** (ex: "Louvor")
   - ✅ Se funcionar, a coluna `color` foi criada.

2. **Ir no Dashboard**
   - ✅ Se carregar sem erros, as tabelas `announcements` e `pastoral_messages` foram criadas.

3. **Gerenciar Cargos** (menu Admin)
   - ✅ Se mostrar os 5 cargos padrão, a tabela `roles` foi criada.

4. **Mudar cargo de um usuário**
   - ✅ Se funcionar, a função `admin_update_user_role` foi criada.

5. **Marcar Indisponibilidade**
   - ✅ Se funcionar e a data estiver correta, o timezone foi corrigido.

6. **Tentar escalar alguém indisponível**
   - ✅ Se bloquear com mensagem de erro, o trigger está funcionando.

---

## 📞 Suporte

Se algo não funcionar:
1. Verifique os erros no SQL Editor do Supabase
2. Verifique o Console do navegador (F12)
3. Copie a mensagem de erro completa

---

**Última atualização:** 14/12/2024
**Versão do SQL:** v1.1 (Completo e Corrigido)
