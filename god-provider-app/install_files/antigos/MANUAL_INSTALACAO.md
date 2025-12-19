# Manual de Instalação (Uso Próprio - Versão Profissional)

Este guia cobre a instalação segura da ferramenta **God Provider App** para sua igreja no endereço `app.godprovider.com.br`, utilizando um ambiente de produção dedicado.

---

## 🏗️ Visão Geral da Arquitetura

Para garantir que você possa fazer melhorias futuras sem quebrar o site da igreja, vamos separar os ambientes:

1.  **Ambiente Dev (Seu PC):** Usa o banco de dados atual (de testes).
2.  **Ambiente Prod (Online):** Usará um **NOVO** banco de dados Supabase (limpo e seguro).

---

## 📋 Passo a Passo de Instalação

### 1. Preparando o Banco de Dados (Supabase Produção)

1.  Acesse o [Supabase Dashboard](https://supabase.com/dashboard) e clique em **New Project**.
2.  Preencha:
    *   **Name:** `God Provider - Produção`
    *   **Password:** Crie uma senha forte e anote.
    *   **Region:** São Paulo (ou a mais próxima).
3.  Após criar, vá no menu **Settings (engrenagem) > API**.
    *   Copie a `Project URL`.
    *   Copie a `anon public key`.
    *   *(Guarde esses dados, vamos usar no passo 3)*.
4.  Vá no menu **SQL Editor**:
    *   **Atenção:** Os arquivos SQL agora estão na pasta `install_files` deste projeto.
    *   Abra o arquivo `install_files/INSTALL_V1.sql` no VS Code.
    *   Copie **todo o conteúdo** deste arquivo único.
    *   Cole no SQL Editor do Supabase de Produção e clique em **Run**.
    *   *(Este arquivo já instala as tabelas, funções de admin, sistema de aprovação e storage de imagens de uma vez só).*
    *   **Importante:** Não é necessário rodar nenhum outro script.
5.  Vá em **Authentication > URL Configuration**:
    *   **Site URL:** `https://app.godprovider.com.br`
    *   **Redirect URLs:** Adicione `https://app.godprovider.com.br/**` e `http://localhost:5173`.

### 2. Configurando o Google (Login)

1.  Acesse o [Google Cloud Console](https://console.cloud.google.com/).
2.  Selecione seu projeto e vá em **APIs e Serviços > Credenciais**.
3.  Edite a credencial OAuth 2.0 existente.
4.  **Origens JavaScript autorizadas:** Adicione `https://app.godprovider.com.br`.
5.  **URIs de redirecionamento autorizados:** Adicione `https://app.godprovider.com.br`.
6.  Salve.

### 3. Configurando o Projeto (VS Code)

O React precisa saber que, quando for para o ar, deve usar o banco novo.

1.  Abra o arquivo `.env.production` que criei na raiz do seu projeto.
2.  Substitua os valores de exemplo pelas chaves que você copiou no **Passo 1**:

```env
VITE_SUPABASE_URL=Sua_URL_do_Supabase_Prod_Aqui
VITE_SUPABASE_ANON_KEY=Sua_Key_Anon_do_Supabase_Prod_Aqui
```

*(Nota: O arquivo .env.production fica na raiz do projeto, não na pasta install_files, pois o sistema de build precisa dele lá).*

### 4. Gerando e Subindo o Site (Hostinger)

1.  No terminal do VS Code, rode o comando para gerar a versão final:
    ```bash
    npm run build
    ```
    *(Isso cria uma pasta `dist` com o site pronto, já conectado ao banco de produção)*.

2.  Acesse o **Gerenciador de Arquivos** da Hostinger.
3.  Vá até a pasta do subdomínio `app.godprovider.com.br` (geralmente dentro de `public_html`).
4.  **Limpe a pasta:** Apague arquivos padrão como `default.php`.
5.  **Upload:**
    *   Pegue todo o **conteúdo** de dentro da pasta `dist` no seu computador.
    *   Arraste para o gerenciador da Hostinger.
    *   *Confira se o arquivo `.htaccess` foi junto (ele é essencial para as rotas funcionarem).*

### 5. O Toque Final (Primeiro Admin)

Como o banco de produção é novo, ele não tem usuários nem admins.

1.  Acesse `https://app.godprovider.com.br` e faça seu cadastro (ou login Google).
2.  Vá no **Supabase de Produção > Table Editor > users**.
3.  Ache seu usuário e mude o campo `role` de `member` para `admin`.
4.  Volte ao site e dê F5.

**Parabéns!** Seu sistema está no ar, seguro e profissional.
