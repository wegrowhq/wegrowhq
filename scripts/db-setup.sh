#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

export DATABASE_URL="${DATABASE_URL:-postgresql://wegrowhq:wegrowhq@localhost:5432/wegrowhq}"

echo "Applying database migrations..."
pnpm db:migrate:deploy

echo "Database is ready."
