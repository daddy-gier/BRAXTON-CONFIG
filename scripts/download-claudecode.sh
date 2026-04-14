#!/usr/bin/env bash
# Download / install the Claude Code CLI globally via npm.
# Official package: @anthropic-ai/claude-code
# Usage: npm run install:claudecode
set -euo pipefail

PKG="@anthropic-ai/claude-code"

echo "[BRAXTON-CONFIG] Installing Claude Code CLI ($PKG)..."

if ! command -v npm >/dev/null 2>&1; then
  echo "[BRAXTON-CONFIG] npm not found. Install Node.js first: https://nodejs.org" >&2
  exit 1
fi

npm install -g "$PKG"

if command -v claude >/dev/null 2>&1; then
  echo "[BRAXTON-CONFIG] Claude Code installed: $(claude --version 2>/dev/null || echo 'ok')"
else
  echo "[BRAXTON-CONFIG] Install finished, but 'claude' is not on PATH. Check your npm global bin." >&2
  exit 1
fi
