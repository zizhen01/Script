#!/usr/bin/env bash
set -e

echo "[run] Killing anything on port 3000..."
lsof -ti:3000 | xargs kill -9 2>/dev/null || true

echo "[run] Starting dev server..."
export NODE_ENV=development
pnpm dev
