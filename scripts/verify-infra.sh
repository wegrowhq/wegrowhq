#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "Checking WeGrowHQ infrastructure services..."

docker compose ps postgres redis rabbitmq

echo ""
echo "PostgreSQL:"
docker compose exec -T postgres pg_isready -U wegrowhq -d wegrowhq

echo "Redis:"
docker compose exec -T redis redis-cli ping

echo "RabbitMQ:"
docker compose exec -T rabbitmq rabbitmq-diagnostics -q ping

echo ""
echo "All infrastructure services are healthy."
