#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env in repo root. Copy .env.example first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

if [[ -z "${SENTRY_DSN:-}" ]]; then
  echo "SENTRY_DSN is not set in .env"
  exit 1
fi

echo "Sending API test event..."
pnpm --filter @wegrowhq/api exec node -e "
const Sentry = require('@sentry/nestjs');
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT || 'development',
});
Sentry.captureException(new Error('WeGrowHQ API Sentry connectivity test — safe to ignore'));
Sentry.close(2000).then(() => console.log('API: event sent.'));
"

if [[ -z "${NEXT_PUBLIC_SENTRY_DSN:-}" ]]; then
  echo "NEXT_PUBLIC_SENTRY_DSN is not set — skipping web test."
  exit 0
fi

echo "Sending web test event..."
pnpm --filter @wegrowhq/web exec node -e "
const Sentry = require('@sentry/nextjs');
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || 'development',
});
Sentry.captureException(new Error('WeGrowHQ Web Sentry connectivity test — safe to ignore'));
Sentry.close(2000).then(() => console.log('Web: event sent.'));
"

echo "Done. Check Issues in both Sentry projects within ~30 seconds."
