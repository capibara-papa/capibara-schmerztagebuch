@echo off
rem Handy-Vorschau des Schmerztagebuchs starten (erfundene Daten) und im Browser öffnen.
cd /d "%~dp0"
start "" http://localhost:5300
node vorschau.mjs
