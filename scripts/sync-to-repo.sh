#!/usr/bin/env bash
# Mirror the ҮГЭ workspace into the GitHub repo clone (source only, no generated/large/private files).
# Usage: scripts/sync-to-repo.sh [SRC] [DEST]
set -euo pipefail
SRC="${1:-/home/claude/uge}"; DEST="${2:-/home/claude/uge-repo}"
rsync -a --delete --prune-empty-dirs --max-size=50m \
  --exclude='/.git' --exclude='/.github' --exclude='/site/' --exclude='/.nojekyll' --exclude='/index.html' --exclude='/README.md' --exclude='/LICENSE' --exclude='/.gitignore' \
  --exclude='node_modules/' --exclude='dist/' --exclude='dist-ssr/' --exclude='.vite/' --exclude='__pycache__/' \
  --exclude='*.pt' --exclude='*.pth' --exclude='*.pkl' --exclude='*.log' --exclude='.DS_Store' \
  --exclude='/app/android/' --exclude='/app/ios/' --exclude='/app/test-results/' --exclude='/app/playwright-report/' \
  --exclude='/app/public/tesseract/' \
  --exclude='/app/public/models/ort-wasm-*' \
  --exclude='/model/ckpt/' --exclude='/model/synth/out/' --exclude='/model/synth/pages/' \
  --exclude='/model/synth/words/' --exclude='/model/synth/demo_pages/' --exclude='/model/data/' \
  --exclude='/model/fonts/*.ttf' --exclude='/model/fonts/*.otf' --exclude='/model/*.onnx' \
  --exclude='/model/real/' --exclude='/model/photos/' --exclude='/model/uploads/' \
  --include='/model/train/*.py' --include='/model/train/*.json' --exclude='/model/train/*' \
  --include='/model/webtest/*.py' --exclude='/model/webtest/*' \
  --include='/pitch/' --include='/pitch/*.md' --exclude='/pitch/*' \
  --exclude='/plan/status.md' --exclude='/plan/status-external.md' \
  "$SRC"/ "$DEST"/
echo "synced $SRC -> $DEST"; du -sh --exclude=.git "$DEST"
