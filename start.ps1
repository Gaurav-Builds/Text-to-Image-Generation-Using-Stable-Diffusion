<#
.SYNOPSIS
    Starts both the DiffuStudio FastAPI backend (port 8000) and React Vite frontend (port 5173).
#>

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Virtual environment not found at $VenvPython. Falling back to system python." -ForegroundColor Yellow
    $VenvPython = "python"
}

Write-Host "Starting DiffuStudio Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $VenvPython `
    -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $BackendDir `
    -PassThru

Write-Host "Starting DiffuStudio Frontend on http://localhost:5173 ..." -ForegroundColor Green
$FrontendProc = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev" `
    -WorkingDirectory $FrontendDir `
    -PassThru

Write-Host ""
Write-Host "DiffuStudio is launching!" -ForegroundColor Magenta
Write-Host "  Frontend Studio : http://localhost:5173"
Write-Host "  Backend API Docs: http://127.0.0.1:8000/docs"
Write-Host "Press Ctrl+C to stop this launcher (close the spawned windows to stop servers)."
Write-Host ""

try {
    Wait-Process -Id $BackendProc.Id, $FrontendProc.Id
} finally {
    if (-not $BackendProc.HasExited) { Stop-Process -Id $BackendProc.Id -Force -ErrorAction SilentlyContinue }
    if (-not $FrontendProc.HasExited) { Stop-Process -Id $FrontendProc.Id -Force -ErrorAction SilentlyContinue }
}
