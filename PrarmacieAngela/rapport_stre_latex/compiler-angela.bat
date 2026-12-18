@echo off
REM Compile le rapport Pharmacie Angela : 3 passes pdflatex.
cd /d "%~dp0"
if not exist build\ANGELA mkdir build\ANGELA
for /L %%i in (1,1,3) do (
  pdflatex -interaction=nonstopmode -aux-directory=build/ANGELA "[PROJET STRE]G2_Pharmacie_Angela.tex" > build\ANGELA\run.log 2>&1 || goto erreur
)
echo.
echo OK : [PROJET STRE]G2_Pharmacie_Angela.pdf est a jour.
goto fin
:erreur
echo.
echo ERREUR : voir build\ANGELA\run.log (ligne qui commence par !)
findstr /B "!" build\ANGELA\run.log
:fin
pause
