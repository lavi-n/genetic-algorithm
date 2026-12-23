$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Invoke-CheckedCommand {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}

Push-Location frontend
try {
    if (!(Test-Path node_modules/.bin/vite)) {
        if (Test-Path package-lock.json) {
            Invoke-CheckedCommand npm @("ci")
        } else {
            Invoke-CheckedCommand npm @("install")
        }
    }
    Invoke-CheckedCommand npm @("run", "build")
} finally { Pop-Location }

if (!(Test-Path .venv-build/bin/python)) {
    Invoke-CheckedCommand python3 @("-m", "venv", ".venv-build")
}
$python = Join-Path $PSScriptRoot ".venv-build/bin/python"
Invoke-CheckedCommand $python @("-m", "pip", "install", "-r", "backend/requirements.txt", "pyinstaller", "pywebview")
Invoke-CheckedCommand $python @("-m", "PyInstaller", "--noconfirm", "--clean", "--onedir", "--windowed", "--name", "GeneticAlgorithm", "--osx-bundle-identifier", "com.lavi-n.geneticalgorithm", "--paths", "backend", "--collect-all", "webview", "--hidden-import", "webview.platforms.cocoa", "--add-data", "frontend/dist:frontend_dist", "desktop.py")
Invoke-CheckedCommand pkgbuild @("--component", "dist/GeneticAlgorithm.app", "--install-location", "/Applications", "--identifier", "com.lavi-n.geneticalgorithm", "--version", "1.0.0", "dist/GeneticAlgorithm.pkg")
Write-Host "Installer created at dist/GeneticAlgorithm.pkg"
