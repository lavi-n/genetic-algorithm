$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Invoke-CheckedCommand {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}

Push-Location frontend
try {
    if (!(Test-Path node_modules/.bin/vite.cmd)) {
        if (Test-Path package-lock.json) {
            Invoke-CheckedCommand npm @("ci")
        } else {
            Invoke-CheckedCommand npm @("install")
        }
    }
    Invoke-CheckedCommand npm @("run", "build")
} finally { Pop-Location }

if (!(Test-Path .venv-build/Scripts/python.exe)) {
    Invoke-CheckedCommand python @("-m", "venv", ".venv-build")
}
$python = Join-Path $PSScriptRoot ".venv-build/Scripts/python.exe"
Invoke-CheckedCommand $python @("-m", "pip", "install", "-r", "backend/requirements.txt", "pyinstaller", "pywebview")
Invoke-CheckedCommand $python @("-m", "PyInstaller", "--noconfirm", "--clean", "--onefile", "--windowed", "--name", "GeneticAlgorithm", "--paths", "backend", "--collect-all", "webview", "--hidden-import", "clr", "--hidden-import", "webview.platforms.winforms", "--add-data", "frontend/dist;frontend_dist", "desktop.py")
Write-Host "Executable created at dist/GeneticAlgorithm.exe"
