@echo off
title CurrencyPro Backend
echo Iniciando Servidor Backend...
echo API: http://localhost:3000
echo Health: http://localhost:3000/api/health
echo.
cd backend
node server.js
pause