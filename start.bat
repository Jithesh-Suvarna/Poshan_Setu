@echo off
echo === Starting Smart Anganwadi Nutrition System ===
echo Local SQLite Database: backend\data\anganwadi.db
echo Application URL: http://localhost:3000
echo.

start "" http://localhost:3000
call npm run dev
