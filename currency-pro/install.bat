@echo off
echo ====================================
echo    INSTALADOR CurrencyPro
echo ====================================
echo.

echo [1/4] Instalando dependências do backend...
cd backend
call npm install
if %errorlevel% neq 0 (
    echo ❌ Erro ao instalar dependências do backend
    pause
    exit /b 1
)

echo [2/4] Instalando dependências do frontend...
cd ..\frontend
call npm install
if %errorlevel% neq 0 (
    echo ❌ Erro ao instalar dependências do frontend
    pause
    exit /b 1
)

echo [3/4] Configuração completa!
echo.
echo 📋 PRÓXIMOS PASSOS MANUAIS:
echo 1. Configure o PostgreSQL (execute database/schema.sql)
echo 2. Ajuste o arquivo backend/.env com suas credenciais
echo 3. Para iniciar: execute start-backend.bat e start-frontend.bat
echo.
echo 🚀 CurrencyPro instalado com sucesso!
pause