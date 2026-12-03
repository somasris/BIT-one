# Module 1: Platform Foundation — Implementation Plan

- **Module:** `01 — Platform Foundation`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one` (`https://github.com/somasris/BIT-one.git`)
- **Initial Workspace:** `PS Core`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/*`), Database (PostgreSQL + Prisma)
- **Status:** **Proposed Implementation Plan — Awaiting Approval**
- **Prerequisites:** Module 0 (`00-project-foundation`) — **COMPLETE**

> **Planning Scope Note:** This plan prepares the shared technical infrastructure required by Modules 2–18. It does **not** implement authentication, authorisation, users, workspaces, or any business domain entities, and it preserves all open database decisions (`DB-001` through `DB-007`) as **OPEN** until explicitly decided.

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Summary:** Module 1 transforms the Module 0 monorepo skeleton into a production-disciplined platform foundation. It establishes PostgreSQL + Prisma connectivity and migration workflows, centralised backend configuration and error/validation/logging/security middleware, shared API contracts and error types, and typed API client, TanStack Query, error-boundary, and shell foundations across Web and Mobile.

---

## 2. Objectives and Measurable Outcomes

1. **Database & Prisma Readiness:** PostgreSQL + Prisma ORM are configured in `apps/api` with verified connection lifecycle, graceful shutdown, migration workflow, and a database readiness check (`/health/ready`).
2. **Authoritative API Conventions:** Express 5 exposes versioned routing (`/api/v1`), centralised Zod env validation, request correlation IDs (`X-Request-Id`), structured logging without secret leakage, security defaults, and deterministic JSON error responses matching `ApiErrorResponse`.
3. **Shared Platform Contracts:** `@bitone/types` and `@bitone/shared` provide reusable API response/error envelopes, pagination contracts, and validation helpers consumed identically by API, Web, and Mobile.
4. **Web & Mobile Client Foundations:** Both `apps/web` and `apps/mobile` have typed environment configuration, shared-contract API clients, configured `QueryClient` defaults, global error boundaries, loading/error UI conventions, and navigation/routing shells.
5. **CI & Verification:** All monorepo checks (`format:check`, `typecheck`, `lint`, `test`, `build`) pass with new unit and Supertest integration tests.

---

## 3. In-Scope Functionality

- PostgreSQL + Prisma installation, client singleton, connection lifecycle, graceful shutdown, and migration workflow in `apps/api`.
- Database readiness check (`GET /health/ready` or `GET /api/v1/health/ready`) alongside existing liveness check (`GET /health`).
- Centralised backend environment validation (Zod), structured logger, request correlation ID middleware, security headers (`helmet`), CORS origin configuration, and JSON body size limits.
- Centralised `AppError` hierarchy, Express 5 error-handling middleware, and Zod request validation middleware (`body`, `query`, `params`).
- API versioning prefix (`/api/v1`) and modular monolith module-registration convention (`apps/api/src/modules/`).
- Shared contracts in `@bitone/types` and `@bitone/shared` for `ApiSuccessResponse`, `ApiErrorResponse`, pagination metadata, and common Zod primitives.
- Typed API client, environment config, `QueryClient` configuration, error boundary, and routing/loading/error conventions in `apps/web` and `apps/mobile`.
- Platform-level unit and integration tests (Vitest + Supertest).

---

## 4. Explicit Out-of-Scope Functionality

- **No Authentication or Sessions (Module 2):** No login, signup, JWT/cookie issuance, password hashing, or `User` tables.
- **No Roles or Permissions (Module 3):** No RBAC middleware, role tables, or permission checks.
- **No Workspace Entities (Module 4):** No `Workspace`, `WorkspaceMembership`, or `PS Core` database rows yet.
- **No People, Groups, Projects, Tasks, or Other Domain Models (Modules 5–17).**
- **No PostgreSQL RLS Enforcement:** `DB-003` remains `PENDING TECHNICAL VALIDATION`; RLS policies are not enabled in Module 1.
- **No Deferred Infrastructure (ADR-001):** No Redis, BullMQ, Socket.IO, S3 object storage, or Expo Push Notifications.

---

## 5. Existing Implementation Assessment

Inspection of the repository at commit `cc952cd` confirms Module 0 is complete and clean:

| Area | Verified Existing State | Gaps to Address in Module 1 |
|---|---|---|
| **Monorepo & CI** | `pnpm@10.32.1`, Turborepo (`build`, `dev`, `lint`, `typecheck`, `test`, `clean`), GitHub Actions CI (`format:check`, `typecheck`, `lint`, `test`, `build`). | Add `db:*` scripts where appropriate; CI currently has no PostgreSQL service container (unit/mocked tests run without DB, or CI needs Postgres service when DB integration tests are added). |
| **Database / Prisma** | **Not present.** No `prisma` dependency, no `schema.prisma`, no `DATABASE_URL` in `.env.example`. | Install `prisma` + `@prisma/client`, create baseline `schema.prisma`, `.env.example` `DATABASE_URL`, and `PrismaClient` lifecycle helper. |
| **Backend (`apps/api`)** | Express `^5.1.0`, `cors()`, `express.json()`, `GET /health`, basic 404/500 JSON handlers in `src/app.ts`, bare `app.listen()` in `src/server.ts`. | No env validation, no `helmet`/size limits, no correlation IDs, no structured logger, no Zod validation middleware, no `AppError` mapping, no `/api/v1` router, no graceful shutdown, no DB health check. |
| **Shared (`packages/*`)** | `@bitone/types` has `APP_NAME`, `INITIAL_WORKSPACE_NAME`, `HealthResponse`, `ApiErrorResponse`; `@bitone/shared` has `healthResponseSchema`, `createHealthResponse()`. | No `ApiResponse<T>` / `PaginatedResponse<T>` contracts, no `ErrorCode` constants, no shared pagination/UUID Zod schemas. |
| **Web (`apps/web`)** | React 19, Vite 6, Tailwind v4, `QueryClientProvider` with bare `new QueryClient()`, `VITE_API_URL` in `.env.example`. | No typed env loader, no typed API client, no `QueryClient` retry/error defaults, no error boundary, no routing foundation, no shared loading/error primitives. |
| **Mobile (`apps/mobile`)** | Expo `^58.1.1`, React Native `^0.88.1`, `QueryClientProvider` with bare `new QueryClient()`, `EXPO_PUBLIC_API_URL` in `.env.example`, `app.json` (`scheme: "bitone"`). | No typed env/API URL helper (including emulator host notes), no typed API client, no `QueryClient` defaults, no error boundary, no navigation foundation, no loading/error primitives. |

---

## 6. Architecture and Technical Design

### 6.1 Modular Monolith & Request Pipeline (`apps/api`)
- **Layering Convention:** Every future domain module under `apps/api/src/modules/<module>/` will follow `routes/controllers -> services -> repositories`.
- **Middleware Order in `createApp()`:**
  1. Request Correlation ID (`X-Request-Id` — accept valid incoming header or generate UUIDv4, attach to `req.id` and response header).
  2. Security Headers (`helmet()`) & configured CORS (`CORS_ORIGIN` from validated env).
  3. Body Parsing (`express.json({ limit: '1mb' })`).
  4. Request Logging (structured log of method, path, status, duration, `requestId` — never logging `Authorization`, `Cookie`, or request bodies containing secrets).
  5. Health & Versioned Routes (`/health`, `/health/ready`, `/api/v1/...`).
  6. 404 Not Found Handler (`ApiErrorResponse` with `requestId`).
  7. Centralised Error Handler (maps `AppError` / `ZodError` / unexpected `Error` to `ApiErrorResponse` with `requestId`, hiding stack traces in production).

### 6.2 Workspace Isolation & Identity Readiness
- Define a framework-level `RequestContext` / `WorkspaceContext` TypeScript interface in `@bitone/types` (or `apps/api` core types) as a **type-only placeholder** for Modules 2–4, establishing the rule that `workspaceId` is always resolved server-side rather than trusted from client payloads.
- Do **not** implement auth or workspace resolution middleware yet.

### 6.3 Web & Mobile Client Architecture
- **Shared API Client Pattern:** Both Web and Mobile use a lightweight, typed `fetch` wrapper configured with their respective environment base URL (`VITE_API_URL` / `EXPO_PUBLIC_API_URL`), parsing `ApiErrorResponse` into a typed `ApiClientError` and attaching `X-Request-Id` awareness for debugging.
- **TanStack Query Defaults:** Configure consistent `staleTime`, `retry` (do not retry `4xx` client errors), and global error-handling hooks.

---

## 7. Database Design and Migration Approach

- **Topology (Accepted `ADR-002`):** Single shared PostgreSQL database (`DATABASE_URL`).
- **Baseline `schema.prisma` (`apps/api/prisma/schema.prisma`):**
  - `datasource db { provider = "postgresql"; url = env("DATABASE_URL") }`
  - `generator client { provider = "prisma-client-js" }`
  - **No domain tables** in Module 1. Optionally, a minimal `_platform_meta` or raw `SELECT 1` readiness query (`prisma.$queryRaw\`SELECT 1\``) verifies PostgreSQL connectivity without creating speculative tables.
- **Migration Workflow:**
  - `prisma migrate dev` for local development migrations.
  - `prisma migrate deploy` for CI/staging/production.
  - `prisma generate` integrated into `@bitone/api` build/dev workflow.
- **Workspace Isolation Readiness:**
  - Document and enforce naming conventions (`snake_case` tables/columns, UUID primary keys, `TIMESTAMPTZ` UTC timestamps) from [DATABASE_STRUCTURE_PLAN.md](../../database/DATABASE_STRUCTURE_PLAN.md).
  - Keep `DB-001`–`DB-007` **OPEN**; specifically, `DB-003` (RLS evaluation) must be technically validated before the first workspace-scoped table migration in Module 4.

---

## 8. Backend Implementation Plan (`apps/api`)

Proposed files under `apps/api/src/` (exact paths subject to approval):
- `src/config/env.ts` — Zod-validated environment schema (`NODE_ENV`, `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `LOG_LEVEL`) failing fast at startup on invalid config.
- `src/lib/logger.ts` — Structured logger redacting sensitive keys (`password`, `token`, `authorization`, `cookie`).
- `src/lib/prisma.ts` — Singleton `PrismaClient` instance with `connectDatabase()`, `disconnectDatabase()`, and `checkDatabaseHealth()` (`SELECT 1`).
- `src/errors/app-error.ts` — Base `AppError` + `BadRequestError`, `NotFoundError`, `ConflictError`, `InternalServerError` (401/403 types reserved for Modules 2–3).
- `src/middleware/request-id.ts` — Attaches `req.id` and `X-Request-Id` response header.
- `src/middleware/validate.ts` — Zod validation middleware for `body`, `query`, and `params`.
- `src/middleware/error-handler.ts` — Centralised 404 + error handler returning `ApiErrorResponse`.
- `src/routes/health.routes.ts` — `GET /health` (liveness) and `GET /health/ready` (PostgreSQL connectivity check returning `200` or `503`).
- `src/routes/v1/index.ts` — Versioned `/api/v1` router mount point for future modules.
- `src/app.ts` & `src/server.ts` — Updated `createApp()` and graceful shutdown (`SIGINT`, `SIGTERM` closing HTTP server then disconnecting Prisma).
- `apps/api/.env.example` — Documented `PORT`, `NODE_ENV`, `DATABASE_URL`, `CORS_ORIGIN`, `LOG_LEVEL`.

---

## 9. Web Implementation Plan (`apps/web`)

Proposed additions under `apps/web/src/`:
- `src/config/env.ts` — Zod-validated `VITE_API_URL` with safe development fallback.
- `src/lib/api-client.ts` — Typed `fetch` wrapper handling JSON parsing, `ApiErrorResponse` -> `ApiClientError`, and network/timeout errors.
- `src/lib/query-client.ts` — Shared `QueryClient` factory with sensible `retry` and `staleTime` defaults.
- `src/components/ErrorBoundary.tsx` — Global React error boundary with recovery action.
- `src/components/ui/` — Base loading spinner/skeleton and error-state banner components (using Tailwind + `lucide-react`).
- `src/routes/` (or router shell) — Routing foundation (e.g., `react-router-dom` if approved, or minimal route shell) with a foundation status/health view and 404 fallback.
- `src/App.tsx` — Wire `ErrorBoundary`, `QueryClientProvider`, and routing shell.

---

## 10. Mobile Implementation Plan (`apps/mobile`)

Proposed additions under `apps/mobile/src/`:
- `src/config/env.ts` — Zod-validated `EXPO_PUBLIC_API_URL` with clear local dev guidance (e.g., `localhost` for iOS simulator, `10.0.2.2` for Android emulator, LAN IP for physical devices).
- `src/lib/api-client.ts` — Typed `fetch` wrapper matching Web's `ApiClientError` contract and handling offline/network failures cleanly.
- `src/lib/query-client.ts` — Shared `QueryClient` factory with mobile-appropriate retry/stale defaults.
- `src/components/ErrorBoundary.tsx` — React Native error boundary with retry UI.
- `src/components/FeedbackStates.tsx` — Shared loading indicator and error-state view components.
- `src/navigation/` — Navigation foundation (e.g., `@react-navigation/native` or `expo-router` if approved, or minimal screen-state shell) with a foundation status screen.
- `src/App.tsx` — Wire `ErrorBoundary`, `QueryClientProvider`, and navigation shell.

---

## 11. Shared Package Changes (`packages/*`)

Avoid creating new packages; extend existing `@bitone/types` and `@bitone/shared`:
- **`packages/types/src/index.ts`:**
  - Add `ApiSuccessResponse<T>`, `PaginationMeta`, `PaginatedResponse<T>`, `ReadinessResponse`, and standard `ERROR_CODES` constant map.
  - Keep `ApiErrorResponse` (`code`, `message`, `details?`, `requestId?`) as the canonical error contract.
- **`packages/shared/src/index.ts`:**
  - Add Zod schemas for pagination query params (`paginationQuerySchema`), UUID params (`uuidParamSchema`), and `readinessResponseSchema`.
  - Add pure helper `createApiSuccessResponse<T>()` and `createApiErrorResponse()`.

---

## 12. Security Considerations

1. **No Secrets in Git:** `.env` remains ignored; only `.env.example` files with placeholder/local-dev values are committed.
2. **Input Validation at Boundaries:** All API inputs (`params`, `query`, `body`) validated via Zod before reaching services.
3. **Safe Error Responses:** Production mode never returns stack traces, SQL errors, or internal file paths; all errors include `requestId` for server-side log correlation.
4. **Log Redaction:** Structured logger explicitly redacts `authorization`, `cookie`, `password`, `token`, and `secret` fields.
5. **HTTP Hardening:** `helmet` security headers, explicit `CORS_ORIGIN` allowlist in production, and `1mb` JSON payload limit.
6. **Workspace Isolation Readiness:** All future workspace-owned endpoints will mount under `/api/v1/workspaces/:workspaceId/...` with server-resolved `WorkspaceContext` (no client-trusted `workspaceId`).

---

## 13. Testing and Verification Strategy

- **`@bitone/shared` (Vitest):** Unit tests for pagination, UUID, and response helper schemas.
- **`@bitone/api` (Vitest + Supertest):**
  - Env validation tests (valid vs. missing required vars).
  - Middleware tests: `X-Request-Id` propagation, Zod validation `400` formatting, `AppError` mapping, `404` and `500` error sanitisation.
  - Health tests: `GET /health` (`200`), `GET /health/ready` (`200` when DB reachable, `503` when DB unreachable via mocked/integration test).
- **`@bitone/web` (Vitest + RTL):** Unit tests for `api-client` error parsing, `ErrorBoundary`, and root `App` rendering.
- **`@bitone/mobile` (Vitest + Expo Config):** Unit tests for `api-client`, `env` config, and `expo config --type public`.
- **Monorepo CI Gates:** `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

---

## 14. Documentation Updates

- Update [PROJECT_STATUS.md](../../project/PROJECT_STATUS.md) when Module 1 implementation begins and upon completion.
- Update [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md) if `DB-003` (RLS) is evaluated/decided during or after Module 1.
- Create `docs/modules/01-platform-foundation/MODULE_COMPLETION_REPORT.md` upon full verification.

---

## 15. Dependencies and Prerequisites

- **Hard Prerequisite:** Module 0 (`Project Foundation`) — Verified **COMPLETE**.
- **Runtime Prerequisites:** Local PostgreSQL instance (or Docker Compose PostgreSQL service for local dev/test) to run Prisma migrations and readiness checks.
- **No Upstream Domain Dependencies:** Module 1 does not depend on Modules 2–18.

---

## 16. Risks and Mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| **Local/CI PostgreSQL availability** | `prisma migrate` and `/health/ready` integration tests fail without a running DB. | Document local Postgres setup (or optional `docker-compose.yml` for dev Postgres) and ensure unit tests can mock DB failures cleanly while integration tests target test DB. |
| **Web/Mobile router package choice** | Adding a heavy router prematurely could conflict with future auth/workspace routing. | Confirm minimal router choice (`react-router-dom` for Web, `@react-navigation/native` or `expo-router` for Mobile) in Open Questions before coding. |
| **Over-building Modules 2–4** | Implementing `User` or `Workspace` models early violates `DB-001`–`DB-006` open decisions. | Strictly limit Prisma schema in Module 1 to connection/generator configuration with zero domain tables. |

---

## 17. Logical Implementation Steps & Proposed Commits

Each step must be independently verified and committed using Conventional Commits:

| Step | Proposed Files / Directories | Purpose | Depends On | Verification | Proposed Commit Message |
|---|---|---|---|---|---|
| **1** | `packages/types/src/*`, `packages/shared/src/*` | Add shared API response/error envelopes, error codes, pagination & UUID Zod schemas | — | `pnpm --filter @bitone/types build && pnpm --filter @bitone/shared test` | `feat(shared): add platform api contracts and validation schemas` |
| **2** | `apps/api/package.json`, `apps/api/prisma/schema.prisma`, `apps/api/.env.example`, `apps/api/src/lib/prisma.ts` | Install Prisma + `@prisma/client`, configure PostgreSQL connection, lifecycle & readiness check | Step 1 | `pnpm --filter @bitone/api exec prisma validate && pnpm --filter @bitone/api typecheck` | `chore(api): configure prisma and postgresql connection lifecycle` |
| **3** | `apps/api/src/config/env.ts`, `apps/api/src/lib/logger.ts`, `apps/api/src/errors/app-error.ts` | Add Zod env validation, redacted structured logger, and `AppError` hierarchy | Step 1 | `pnpm --filter @bitone/api test` | `feat(api): add centralised config, logger, and error classes` |
| **4** | `apps/api/src/middleware/*`, `apps/api/src/routes/*`, `apps/api/src/app.ts`, `apps/api/src/server.ts`, `apps/api/src/*.test.ts` | Add request ID, `helmet`, Zod validation middleware, error handler, `/health/ready`, `/api/v1`, graceful shutdown | Steps 2, 3 | `pnpm --filter @bitone/api test && pnpm --filter @bitone/api build` | `feat(api): add platform middleware, readiness probe, and graceful shutdown` |
| **5** | `apps/web/src/config/env.ts`, `apps/web/src/lib/*`, `apps/web/src/components/*`, `apps/web/src/App.tsx` | Add Web env config, typed API client, `QueryClient` defaults, error boundary, loading/error UI, routing shell | Step 1 | `pnpm --filter @bitone/web test && pnpm --filter @bitone/web build` | `feat(web): add api client, query defaults, error boundary, and routing foundation` |
| **6** | `apps/mobile/src/config/env.ts`, `apps/mobile/src/lib/*`, `apps/mobile/src/components/*`, `apps/mobile/src/App.tsx` | Add Mobile env config, typed API client, `QueryClient` defaults, error boundary, loading/error UI, navigation shell | Step 1 | `pnpm --filter @bitone/mobile test && pnpm --filter @bitone/mobile exec expo config --type public` | `feat(mobile): add api client, query defaults, error boundary, and navigation foundation` |
| **7** | `docs/modules/01-platform-foundation/MODULE_COMPLETION_REPORT.md`, `docs/project/PROJECT_STATUS.md` | Document Module 1 verification results and update project status | Steps 1–6 | Full `pnpm format:check && pnpm typecheck && pnpm lint && pnpm test && pnpm build` | `docs(modules): add module 1 completion report and update status` |

---

## 18. Proposed Conventional Commit Summary

1. `feat(shared): add platform api contracts and validation schemas`
2. `chore(api): configure prisma and postgresql connection lifecycle`
3. `feat(api): add centralised config, logger, and error classes`
4. `feat(api): add platform middleware, readiness probe, and graceful shutdown`
5. `feat(web): add api client, query defaults, error boundary, and routing foundation`
6. `feat(mobile): add api client, query defaults, error boundary, and navigation foundation`
7. `docs(modules): add module 1 completion report and update status`

*(Note: If Step 7 is split into completion report + status update, use `docs(modules): add module 1 completion report` and `docs(project): update project status for module 1`.)*

---

## 19. Module Completion Criteria

Module 1 is complete only when:
- [ ] All 7 logical implementation steps are completed, verified, and committed separately.
- [ ] `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` all pass.
- [ ] `prisma validate` and PostgreSQL readiness check (`/health/ready`) are verified.
- [ ] Expo config validation (`expo config --type public`) passes.
- [ ] No authentication, authorisation, or future domain tables are prematurely added.
- [ ] `docs/modules/01-platform-foundation/MODULE_COMPLETION_REPORT.md` is created and `PROJECT_STATUS.md` is updated.

---

## 20. Open Questions Requiring Approval Before Implementation

1. **Web & Mobile Routing/Navigation Libraries:**
   - *Web:* Approve installing `react-router-dom` in `apps/web` for the routing foundation, or prefer a minimal state-based shell until Module 2?
   - *Mobile:* Approve installing `@react-navigation/native` (or `expo-router`) in `apps/mobile`, or prefer a minimal screen-state shell until Module 2?
2. **Local PostgreSQL Provisioning:**
   - Approve adding a minimal `docker-compose.yml` (PostgreSQL 16/17 for local dev/test) at the repo root, or will developers/CI provide an external `DATABASE_URL`?
3. **Database Decisions (`DB-001` through `DB-007`):**
   - `DB-001` through `DB-007` remain **OPEN** and are **not** required to be decided for Module 1 (since Module 1 creates no domain tables). However, **`DB-003` (PostgreSQL RLS in first release)** is scheduled for technical validation before the first workspace-scoped migration in Module 4. Confirm whether `DB-003` evaluation should remain deferred to Module 4 planning or be prototyped after Module 1.
