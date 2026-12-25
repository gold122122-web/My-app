@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  start "Мой 2027 — локальный сервер" /min cmd /c "cd /d ""%~dp0"" && py -m http.server 8000"
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Не найден Python. Установи Python 3 или опубликуй приложение на HTTPS-хостинге.
    pause
    exit /b 1
  )
  start "Мой 2027 — локальный сервер" /min cmd /c "cd /d ""%~dp0"" && python -m http.server 8000"
)
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000"
echo.
echo Сервер запущен. Для установки PWA на телефон потребуется публикация на HTTPS.
echo Закрой отдельное окно сервера, когда закончишь работу.
endlocal
