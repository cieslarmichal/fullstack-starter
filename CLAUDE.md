# CLAUDE.md

## Project Overview

## Commands

```bash
# Develop (backend + frontend, watch mode)
npm run dev

# Build
npm run build     # Production build, requires VITE_BACKEND_URL
npm run build:dev # Type-check everything + development frontend bundle
npm run build:dev --workspace=@apps/backend
npm run build:dev --workspace=@apps/frontend

# Test
npm run test

# Lint
npm run lint
npm run lint:fix

# Format (checked in CI)
npm run format

# Install packages
npm i <package> # Shared dependency
npm i <package> --workspace=@apps/backend
npm i <package> --workspace=@apps/frontend
```

**AFTER every change:** `npm run build:dev` — verifies Typescript build
**AFTER task completed:** `npm run test` — runs full suite of tests

Local dev requires PostgreSQL. Use `docker-compose.yml` to spin up the database.

Database migrations live in `apps/backend/drizzle/`. Run via Drizzle Kit from `apps/backend`:

```bash
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres
npm run db:generate   # generate migration from schema changes
npm run db:migrate    # apply pending migrations
```

`drizzle-kit` and `drizzle-orm` must stay in the root `package.json`, not in a workspace: otherwise they do not work in new repos created from this starter.

When adding a `NOT NULL` column to a table with existing rows, edit the generated SQL to: add as nullable → backfill → set NOT NULL.

## Architecture

This is a **Turborepo monorepo** with npm workspaces:

- `apps/backend` — Fastify REST API
- `apps/frontend` — React SPA (Vite)
- `apps/backend/drizzle` — Drizzle migrations
- `packages/contracts` — API contract: TypeBox schemas and types shared by backend and frontend
- `tools/seeder` — Test data seeding

### Backend (`apps/backend/src/`)

Follows **Clean Architecture** with feature modules:

```
core/           — App lifecycle, HTTP server, config, email queue, expired auth data cleanup
common/         — Cross-cutting services: auth, crypto, email, errors, id, image optimization, logger, S3
infrastructure/ — Drizzle DB client, schema, transaction management
modules/        — Feature modules
```

Each feature module is structured as:

```
module/
├── application/
│   ├── actions/     — Use case classes (one action = one business operation)
│   └── services/    — Business logic services
├── domain/types/    — Domain models and interfaces
└── infrastructure/repositories/  — Drizzle data access
```

There is no build step: Node runs the TypeScript sources directly (type stripping), also in production. `tsc` only checks types.

Request/response schemas live in `packages/contracts` and are imported from `@packages/contracts`. Values of `context.reason` the frontend reacts to are in `errorReasons`.

Routes are registered as Fastify plugins. Transaction boundaries are defined in the actions layer. Auth middleware (`onRequest` hook) validates JWT and account status.

**Auth flow**: Access token (JWT, in-memory, short-lived) + Refresh token (HTTP-only cookie, long-lived, rotation with grace period).

**Error types** to use from `src/common/errors/`:
`InputNotValidError`, `ResourceNotFoundError`, `OperationNotValidError`, `ResourceAlreadyExistsError`, `UnauthorizedAccessError`, `ForbiddenAccessError`

### Frontend (`apps/frontend/src/`)

```
pages/      — Page components (lazy-loaded via route `lazy`)
components/ — Reusable components (ui/ contains Radix UI wrappers)
auth/       — useAuth hook, current user query, route guards: privateRoute, publicRoute, adminRoute
api/        — REST API functions (types come from `@packages/contracts`), session, query client
hooks/      — Custom hooks (useDebounce, useSEO)
config.ts   — Site metadata (name, URL, contact) + backend URL. Rebrand here first.
```

Routing is in `App.tsx` using React Router v8 (import from `react-router`); guards are layout routes. Forms use React Hook Form + Zod.

**Server state**: read data with TanStack Query (`useQuery`), never with `useEffect` + `useState`. The signed-in user is a query too: use `useAuth()`. `apiRequest` attaches and refreshes the access token.

**UI components**: Always use predefined components from `components/ui/` instead of plain HTML elements. Key components:

- `Button` — all clickable buttons (use `variant` prop: `default`, `outline`, `ghost`, `secondary`, `destructive`, `link`)
- `Input` — text inputs
- `Select` / `SelectTrigger` / `SelectContent` / `SelectItem` — dropdowns
- Never use raw `<button>`, `<input>`, `<select>` when a `components/ui/` equivalent exists.

## Key Conventions

### TypeScript

- Strict mode. No `any`, no `@ts-ignore`, no eslint disables.
- No TypeScript enums — use `const` objects or union types.
- No constructor property declarations — use traditional assignment.
- ES module syntax throughout (`"type": "module"`).

### Backend

- Use `LoggerService` (Pino) everywhere — never `console.log`.
- Never log passwords, tokens or secrets (`LoggerService` redacts known keys like `password`, `token`, `secret` automatically). Emails may be logged when useful; prefer `userId` where available.
- One log line per HTTP request, written by `HttpServer`: `debug` for successful reads, `info` for writes and 4xx, `warn` for security events and slow requests (>1s), `error` for 5xx. Don't log an error before throwing it, put the details in the error context instead.
- Security events (`common/logger/securityEvents.ts`) go into the same line: pass `event` in the error context, or set `request.securityEvent` in the route on success.
- All multi-step writes go through `databaseClient.transaction()`: serializable and retried on conflicts, so the callback may run more than once. Pass `tx` to `queueEmail` to send the email only if the transaction commits. Don't hash passwords inside a transaction.
- Timestamps are `timestamp(..., { withTimezone: true })`.
- TypeBox schemas for all request/response validation.
- UUIDs v7 (`IdService.generateUuid()`) for primary keys, `snake_case` for DB columns and tables.
- Config loaded from `config/` JSON files, validated with TypeBox at startup via `createConfig()`.
