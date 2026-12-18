@echo off
rem Lance l'agent local Pharmacie Angela (publication dans Proteus depuis la version en ligne).
cd /d "%~dp0"
if exist "pm_zagorneanuadrian\.venv\Scripts\python.exe" (
  "pm_zagorneanuadrian\.venv\Scripts\python.exe" agent_proteus.py %*
) else (
  python agent_proteus.py %*
)
pause
