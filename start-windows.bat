@echo off
cd /d "%~dp0"
echo Starting Mahami on http://localhost:8000 ...
start "" http://localhost:8000
python -m http.server 8000 || py -m http.server 8000 || (echo Python is not installed. Open index.html directly instead. & pause)
