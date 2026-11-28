@echo off
chcp 65001 >nul
title Deixar o computador ligado - Blin Car
echo Na tomada, o computador nao vai dormir sozinho e fechar a tampa do
echo notebook nao desliga. Assim o leitor de placas e o ao vivo ficam
echo funcionando o tempo todo. (Na bateria continua como esta.)
echo.
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 >nul 2>nul
powercfg /setactive SCHEME_CURRENT >nul 2>nul
echo Pronto. Deixe o notebook na tomada.
echo.
echo Se o Windows pedir senha ao ligar, o leitor so liga depois que alguem
echo entrar no usuario. Depois de uma atualizacao do Windows que reinicia,
echo confira se o computador voltou ate a area de trabalho.
pause
