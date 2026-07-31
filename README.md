# WeGrowHQ Core

Open-source, enterprise-grade project management platform.

- **App:** [app.wegrowhq.com](https://app.wegrowhq.com) — this repo
- **Marketing site:** [wegrowhq.com](https://wegrowhq.com) — `wegrowhq-site`
- **Docs:** [docs.wegrowhq.com](https://docs.wegrowhq.com) — `wegrowhq-docs`

## Monorepo structure

```
apps/
  api/    NestJS backend
  web/    Next.js frontend
packages/
  config/ Shared ESLint, TypeScript, Tailwind tokens
  db/     Prisma schema, migrations, database client
  email/  Branded HTML + plain-text email templates
  infra/  CacheStore + QueueProvider + EmailProvider abstractions
  types/  Shared TypeScript types
  ui/     Shared React components + theme CSS
```

## Prerequisites

- Node.js 20+
- pnpm 10+
- Docker Desktop (or Docker Engine + Compose) for local infrastructure

## Getting started

### 1. Install dependencies

```bash
pnpm install
pnpm build
```

### 2. Start infrastructure (PostgreSQL, Redis, RabbitMQ, Prometheus, Grafana)

```bash
pnpm docker:infra
pnpm docker:infra:verify
```

| Service | URL / port |
|---------|------------|
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |
| RabbitMQ AMQP | `localhost:5672` |
| RabbitMQ Management UI | http://localhost:15672 (user: `wegrowhq`, pass: `wegrowhq`) |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 (user: `wegrowhq`, pass: `wegrowhq`) |

### 3. Apply database migrations

```bash
cp .env.example .env
pnpm db:setup
```

### 4. Run apps locally (recommended for development)

```bash
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:4000
- Health: http://localhost:4000/health
- Metrics: http://localhost:4000/metrics

Grafana includes a starter **WeGrowHQ API** dashboard (request rate, latency, errors, memory). Prometheus scrapes the API every 15s — keep `pnpm dev` running so metrics appear.

## Sentry (optional)

Error tracking is **disabled by default** until you set a DSN.

1. Create projects in [Sentry](https://sentry.io) for **NestJS (API)** and **Next.js (web)**.
2. Add DSNs to `.env`:

```env
SENTRY_DSN=https://…              # API
NEXT_PUBLIC_SENTRY_DSN=https://…  # Web
SENTRY_ENVIRONMENT=development
NEXT_PUBLIC_SENTRY_ENVIRONMENT=development
```

3. Restart `pnpm dev`.

Uncaught API errors are reported via `SentryGlobalFilter`. The web app reports client/server errors via Next.js instrumentation and `app/global-error.tsx`.

## Email (Resend)

Password reset emails are sent via [Resend](https://resend.com). HTML templates live in `packages/email` and share the same design tokens as the app (`#1868db` accent, Work Sans fallbacks, branded layout).

Configure in `.env`:

```env
EMAIL_PROVIDER=resend          # resend | console | none
RESEND_API_KEY=re_…              # from Resend dashboard
EMAIL_FROM=noreply@wegrowhq.com  # must be a verified sender/domain in Resend
EMAIL_FROM_NAME=WeGrowHQ
EMAIL_SUPPORT_ADDRESS=support@wegrowhq.com
EMAIL_ENABLED=true
EMAIL_QUEUE_ENABLED=true         # queue first; falls back to direct send if queue fails
```

- **`console`** — logs emails to the API terminal (no credentials; used in CI)
- **`none`** — skips sending entirely
- Delivery is **queue-first** (RabbitMQ). If the queue is down, the API sends directly via Resend. Failures are logged but **never block** auth requests.

### Optional: run API + web in Docker

Production-like containers (infra + apps):

```bash
pnpm docker:apps
```

Stop everything:

```bash
pnpm docker:down
pnpm docker:infra:down
```

## CI (GitHub Actions)

Every push to `main` and every pull request runs:

1. **Lint** — ESLint across all packages
2. **Typecheck** — TypeScript strict checks
3. **Test** — Jest unit tests
4. **Build** — Production build for web + API

Workflow file: `.github/workflows/ci.yml`

Run the same checks locally before opening a PR:

```bash
pnpm check
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in development mode |
| `pnpm build` | Build all packages and apps |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm test` | Run tests |
| `pnpm check` | Full CI suite locally (lint → typecheck → test → build) |
| `pnpm db:migrate` | Create/apply migrations (dev) |
| `pnpm db:migrate:deploy` | Apply migrations (CI/production) |
| `pnpm db:setup` | Apply migrations against local Docker Postgres |
| `pnpm db:studio` | Open Prisma Studio |

## Phase 0 progress

- [x] Monorepo structure (Turborepo + pnpm)
- [x] Shared packages (`config`, `types`, `ui`)
- [x] App shells (`web`, `api`)
- [x] Docker Compose (Postgres, Redis, RabbitMQ + optional app containers)
- [x] PostgreSQL + Prisma (schema, migrations, NestJS integration)
- [x] Provider abstraction (`CacheStore`, `QueueProvider`) with Redis + RabbitMQ defaults
- [x] CI pipeline (GitHub Actions: lint, typecheck, test, build on PR)
- [x] Observability (OpenTelemetry, Prometheus `/metrics`, Grafana dashboard)
- [x] Sentry error tracking (API + web, disabled without DSN)
- [x] Environment config validation (Zod, fail-fast on boot)

## Phase 1 progress (Identity & Access)

- [x] User model + sessions (refresh token rotation)
- [x] Email/password signup, login, logout, logout-all
- [x] JWT access tokens + httpOnly refresh cookie
- [x] Password reset flow (queued email via Resend, direct-send fallback)
- [x] Profile read/update (`GET/PATCH /auth/me`)
- [x] Frontend: login, signup, forgot/reset password pages
- [x] OAuth Google login
- [x] Two-factor authentication (TOTP + recovery codes)
- [x] Email verification (soft — login allowed until verified)
- [x] Frontend: profile + security settings
- [x] Change / set password from security settings
- [x] RBAC skeleton (`@RequirePermissions`, role → permission map; org enforcement in Phase 2)

## Phase 2 progress (Organizations)

- [x] Organization + member + workspace + invite tables
- [x] Create / list / get / update org APIs
- [x] Members list API
- [x] `PrismaOrgPermissionResolver` (X-Org-Id or `:orgId` route param)
- [x] Frontend: create org, switcher, org detail/settings
- [x] Email invitations
- [x] API keys
- [x] Audit log

## Phase 3 progress (Projects)

- [x] Project model (org + workspace scoped, key/slug/status)
- [x] Create / list / get / update project APIs
- [x] Frontend: project list, create, settings
- [x] Epics / milestones / releases / components
- [x] Project membership + permission overrides
- [x] Project templates
- [x] Richer project settings (workflow / custom fields)

## Phase 4 progress (Issues)

- [x] Issue model + CRUD APIs (key/number, type, workflow status, priority, assignee, estimates, labels, custom fields)
- [x] Frontend: issue list, create, detail
- [x] Comments + activity feed
- [x] Rich text editor + mentions
- [ ] Attachments
- [x] Subtasks + dependencies
- [x] Full-text search

See [DeveloperTasks.md](./DeveloperTasks.md) for the full roadmap.
