@echo off
echo Mise en pause du site ApazPlayer sur Vercel.
echo Vercel demande une confirmation manuelle : saisissez apazplayer lorsque le terminal le demande.
echo.
call npx --yes vercel@65.12.1 project pause apazplayer --scope team_BwdEclIk7GYnq5KhivfVGZcx
pause
