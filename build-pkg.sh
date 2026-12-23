#!/usr/bin/env bash
# Builds dist/GeneticAlgorithm.pkg (macOS installer). Must be run on a Mac.
set -euo pipefail
cd "$(dirname "$0")"

(cd frontend && npm ci && npm run build)

[ -x .venv-build/bin/python ] || python3 -m venv .venv-build
py="$PWD/.venv-build/bin/python"
"$py" -m pip install -r backend/requirements.txt pyinstaller pywebview

"$py" -m PyInstaller --noconfirm --clean --onedir --windowed --name GeneticAlgorithm \
  --osx-bundle-identifier com.lavi-n.geneticalgorithm \
  --paths backend --collect-all webview --hidden-import webview.platforms.cocoa \
  --add-data "frontend/dist:frontend_dist" desktop.py

pkgbuild --component dist/GeneticAlgorithm.app --install-location /Applications \
  --identifier com.lavi-n.geneticalgorithm --version 1.0.0 dist/GeneticAlgorithm.pkg

echo "Installer created at dist/GeneticAlgorithm.pkg"
