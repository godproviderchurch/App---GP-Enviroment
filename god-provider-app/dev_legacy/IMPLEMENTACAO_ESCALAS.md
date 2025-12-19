# 📋 IMPLEMENTAÇÃO - Melhorias na Gestão de Escalas

## ✅ JÁ IMPLEMENTADO:

### 1. Banco de Dados
- ✅ Script SQL criado: `ADD_LED_MINISTRIES.sql`
  - Adiciona coluna `led_ministry_ids` na tabela `users`
  - **PENDENTE:** Usuário precisa executar no Supabase

### 2. Tipos e Contexto
- ✅ interface `Profile` atualizada com `led_ministry_ids`
- ✅ Função `canManageMinistry(ministryId)` criada no AuthContext
  - Admin: pode gerenciar TODOS os ministérios
  - Leader: pode gerenciar APENAS ministérios em `led_ministry_ids`
  - Outros: não podem gerenciar

## 🚧 PRÓXIMOS PASSOS:

### 3. AdminUsers.tsx
- [ ] Adicionar campo multi-select para escolher ministérios liderados
- [ ] Mostrar apenas quando role = 'leader'
- [ ] Sincronizar com banco de dados

### 4. ManageSchedules.tsx - REFORMULAÇÃO COMPLETA
- [ ] Novo fluxo de criação de escala:
  1. Escolher Pessoa (filtrar apenas: admin, leader, coordinator, volunteer)
  2. Escolher Evento
  3. Escolher Ministério
  4. Escolher Função (role dentro do ministério)
- [ ] Filtrar escalas mostradas:
  - Admin: vê TODAS
  - Leader: vê APENAS dos ministérios que lidera
- [ ] Atualizar listagem para refletir novos dados

### 5. Dashboard.tsx
- [ ] Adicionar card "Próximas Escalas"
- [ ] Mostrar escalações do usuário logado
- [ ] Link para detalhes da escala

---

## 📝 REGRAS DE NEGÓCIO:

### Quem pode ser escalado:
- ✅ Admin
- ✅ Leader
- ✅ Coordinator
- ✅ Volunteer
- ❌ Member (NÃO)

### Quem pode gerenciar escalas:
- **Admin:** TUDO
- **Leader:** Apenas ministérios atribuídos em `led_ministry_ids`

### Líderes e Ministérios:
- Líder pode LIDERAR vários ministérios (definido em `led_ministry_ids`)
- Líder pode ser VOLUNTÁRIO em outros ministérios (via `ministry_members`)
- Apenas pode GERENCIAR ESCALAS dos ministérios que lidera
