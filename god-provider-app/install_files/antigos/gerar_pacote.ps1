# =============================================================
# SCRIPT DE GERAÇÃO DO PACOTE DE INSTALAÇÃO
# =============================================================
# Este script cria um pacote completo pronto para upload
# Execute: .\install_files\gerar_pacote.ps1
# =============================================================

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "  GERADOR DE PACOTE DE INSTALAÇÃO" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# Verifica se está na raiz do projeto
if (-not (Test-Path "package.json")) {
    Write-Host "ERRO: Execute este script da pasta raiz do projeto!" -ForegroundColor Red
    exit 1
}

# Verifica se o .env.production existe
if (-not (Test-Path ".env.production")) {
    Write-Host "ERRO: Arquivo .env.production não encontrado!" -ForegroundColor Red
    Write-Host "Crie o arquivo .env.production com suas credenciais do Supabase de Produção" -ForegroundColor Yellow
    exit 1
}

Write-Host "1. Limpando pacote anterior..." -ForegroundColor Yellow
if (Test-Path "install_files\deploy_package") {
    Remove-Item "install_files\deploy_package" -Recurse -Force
}

Write-Host "2. Lendo .env.production..." -ForegroundColor Yellow
$envContent = Get-Content ".env.production"
$prodUrl = ""
$prodKey = ""

foreach ($line in $envContent) {
    if ($line -match "VITE_SUPABASE_URL=(.*)") { $prodUrl = $matches[1].Trim() }
    if ($line -match "VITE_SUPABASE_ANON_KEY=(.*)") { $prodKey = $matches[1].Trim() }
}

if ([string]::IsNullOrWhiteSpace($prodUrl) -or [string]::IsNullOrWhiteSpace($prodKey) -or $prodUrl -like "*COLE_AQUI*") {
    Write-Host "ERRO: As chaves no .env.production parecem inválidas ou vazias!" -ForegroundColor Red
    Write-Host "URL encontrada: $prodUrl" -ForegroundColor Gray
    exit 1
}

Write-Host "Chaves carregadas com sucesso!" -ForegroundColor Green
Write-Host "URL: $prodUrl" -ForegroundColor Gray

Write-Host "3. Gerando build de produção (Forçando variáveis)..." -ForegroundColor Yellow
# Injetamos as variáveis diretamente no processo do Node para garantir
$env:VITE_SUPABASE_URL = $prodUrl
$env:VITE_SUPABASE_ANON_KEY = $prodKey

# Com as variáveis já no ambiente, rodamos o build
cmd /c "npm run build"

# Removemos as variáveis do ambiente do terminal para segurança
Remove-Item Env:\VITE_SUPABASE_URL
Remove-Item Env:\VITE_SUPABASE_ANON_KEY

if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO: Falha ao gerar o build!" -ForegroundColor Red
    exit 1
}

Write-Host "4. Criando estrutura do pacote..." -ForegroundColor Yellow
New-Item -ItemType Directory -Path "install_files\deploy_package" -Force | Out-Null
New-Item -ItemType Directory -Path "install_files\deploy_package\website" -Force | Out-Null
New-Item -ItemType Directory -Path "install_files\deploy_package\database" -Force | Out-Null

Write-Host "4. Copiando arquivos do site..." -ForegroundColor Yellow
Copy-Item "dist\*" "install_files\deploy_package\website\" -Recurse -Force

Write-Host "5. Copiando scripts SQL..." -ForegroundColor Yellow
Copy-Item "install_files\INSTALL_V1.sql" "install_files\deploy_package\database\"

Write-Host "6. Copiando manual de instalação..." -ForegroundColor Yellow
Copy-Item "install_files\MANUAL_INSTALACAO.md" "install_files\deploy_package\"

Write-Host "7. Criando instruções de upload..." -ForegroundColor Yellow
@"
# INSTRUÇÕES DE UPLOAD

## 📦 Conteúdo deste Pacote

### Pastas:
1. **website/** - Arquivos do site prontos para upload na Hostinger
2. **database/** - Contém o arquivo mágico `INSTALL_V1.sql`
3. **MANUAL_INSTALACAO.md** - Manual completo

## 🚀 Como Usar Este Pacote

### Passo 1: Configure o Banco (Supabase)
1. Crie um novo projeto no Supabase
2. Vá em SQL Editor
3. Cole e execute o conteúdo de `database/INSTALL_V1.sql`
   - Ele faz TUDO de uma vez (Tabelas, Admin, Storage, Aprovação)

### Passo 2: Suba o Site (Hostinger)
1. Acesse o Gerenciador de Arquivos da Hostinger
2. Vá até a pasta do domínio `app.godprovider.com.br`
3. Apague qualquer arquivo padrão (como index.html)
4. Faça upload de TODOS os arquivos da pasta `website/`
   - Você pode compactar a pasta em .zip e descompactar lá

### Passo 3: Primeiro Admin
1. Acesse o site e crie sua conta
2. No Supabase > Table Editor > users
3. Mude seu `role` de `member` para `admin`

## ✅ Pronto!
Seu sistema está no ar. Consulte o MANUAL_INSTALACAO.md para detalhes completos.

---
Pacote gerado em: $(Get-Date -Format "dd/MM/yyyy HH:mm")
"@ | Out-File "install_files\deploy_package\LEIA-ME.txt" -Encoding UTF8

Write-Host ""
Write-Host "======================================" -ForegroundColor Green
Write-Host "  ✅ PACOTE GERADO COM SUCESSO!" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
Write-Host ""
Write-Host "Local: install_files\deploy_package\" -ForegroundColor Cyan
Write-Host ""
Write-Host "Próximos passos:" -ForegroundColor Yellow
Write-Host "1. Vá até a pasta install_files\deploy_package\" -ForegroundColor White
Write-Host "2. Compacte tudo em um arquivo .zip" -ForegroundColor White
Write-Host "3. Siga as instruções do arquivo LEIA-ME.txt" -ForegroundColor White
Write-Host ""
