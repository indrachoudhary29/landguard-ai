# LANDGUARD AI One-Command Startup Script (Windows PowerShell)
Write-Host "Starting LANDGUARD AI — Hybrid Neuro-Fuzzy Landslide Early Warning System..." -ForegroundColor Cyan
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = Join-Path $Root "backend"

if (-not (Test-Path (Join-Path $Backend "artifacts\ann_model.pt"))) {
    Write-Host "Training ANN model & generating experimental evaluation..." -ForegroundColor Yellow
    Push-Location $Backend
    python ml/train_pipeline.py
    Pop-Location
}

Write-Host "Launching FastAPI + Built React Dashboard at http://127.0.0.1:8000 ..." -ForegroundColor Green
Push-Location $Backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000
Pop-Location
