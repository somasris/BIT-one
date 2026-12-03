# BITone Proposed System Architecture

- **Status:** Proposed (Architecture Specification — Pending Approval)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **First Workspace:** PS Core
- **Technology Stack:** [TECH_STACK.md](TECH_STACK.md) / [ADR-001](adr/ADR-001-TECHNOLOGY-STACK.md)

> **Note:** This document defines the proposed system architecture for BITone. It is a planning specification, not an implementation. Unresolved product and technical decisions are explicitly marked and require approval before implementation begins.

---

## 1. Mandatory Architecture Principles

1. **Start with a modular monolith, not premature microservices.**
2. **Maintain clear module boundaries.**
3. **Keep business logic out of HTTP controllers.**
4. **Use service-layer business logic.**
5. **Use consistent validation and error handling.**
6. **Enforce authorisation on the server.**
7. **Treat workspace isolation as a security boundary.**
8. **Do not rely on frontend navigation hiding for access control.**
9. **Prevent private data leakage through APIs, search, notifications, and activity feeds.**
10. **Keep web and mobile business rules consistent.**
11. **Avoid unnecessary abstraction and overengineering.**
12. **Design for future scalability without implementing speculative infrastructure.**

---

## 2. Architectural Evaluations & Decisions

### 2.1 Modular Monolith vs. Microservices
- **Problem:** How should backend capabilities be structured and deployed so the team can iterate rapidly module by module while preserving clean domain boundaries?
- **Alternatives:**
  - *Option A: Modular Monolith* — Single deployable Node.js/Express 5 service organized into strict internal domain modules with explicit interfaces.
  - *Option B: Microservices* — Separate deployable services per domain (auth, workspaces, tasks, notifications) communicating over HTTP/gRPC/queues.
- **Recommendation:** **Option A — Modular Monolith.**
- **Trade-offs:** Eliminates distributed transactions, network latency, and multi-service deployment overhead during early product delivery; requires strict discipline (enforced module boundaries, no cross-module direct table reach-through) to avoid turning into a coupled monolith.
- **Unresolved Decisions:** None at this stage; extraction criteria will be defined via ADR if a module ever requires independent scaling.

### 2.2 Monorepo Application Organisation
- **Problem:** How should Web, Mobile, Backend, and shared code be organized in `BIT-one` using pnpm Workspaces and Turborepo?
- **Alternatives:**
  - *Option A: `apps/` + `packages/` layout* — `apps/web`, `apps/mobile`, `apps/api`, and `packages/*` for shared code.
  - *Option B: Flat top-level folders or multi-repo.*
- **Recommendation:** **Option A — `apps/` + `packages/` layout** (`apps/web`, `apps/mobile`, `apps/api`, plus focused `packages/`).
- **Trade-offs:** Standard Turborepo convention with clear dependency direction (`apps/*` depend on `packages/*`, never the reverse). Requires Metro bundler configuration in `apps/mobile` to resolve workspace packages cleanly.
- **Unresolved Decisions:** Exact package naming scope (e.g., `@bitone/*`) and Metro/Expo monorepo config details to be finalized during workspace scaffolding.

### 2.3 Web / Mobile / Backend Boundaries
- **Problem:** How should responsibilities be divided between `apps/web`, `apps/mobile`, and `apps/api`?
- **Alternatives:**
  - *Option A: Thin Clients + Authoritative Backend* — Web and Mobile handle presentation, local UI state, form UX, and TanStack Query caching; Backend owns all business rules, validation, authorization, and persistence.
  - *Option B: Client-heavy logic / BFF per client* — Separate Backend-for-Frontend services for Web and Mobile.
- **Recommendation:** **Option A — Thin Clients + Single Authoritative REST API.**
- **Trade-offs:** Guarantees identical business rules and security enforcement across Web and Mobile without maintaining two BFFs. If Web and Mobile ever diverge significantly in payload shape, view-specific endpoints can be added without duplicating domain services.
- **Unresolved Decisions:** Whether any mobile-specific payload optimization (e.g., compact list projections) is needed for early modules.

### 2.4 Shared Package Responsibilities
- **Problem:** What code should live in `packages/` vs. staying inside `apps/web`, `apps/mobile`, or `apps/api`?
- **Alternatives:**
  - *Option A: Minimal, pure-TypeScript shared packages* — e.g., `packages/contracts` (Zod schemas, DTO types, error codes, role/permission constants) and `packages/config` (shared TS/ESLint config).
  - *Option B: Heavy shared package including UI, hooks, and API client.*
- **Recommendation:** **Option A — Minimal, pure-TypeScript shared packages**, optionally adding a platform-agnostic `packages/api-client` (typed fetch wrapper) once auth/token handling is settled.
- **Trade-offs:** Keeps shared packages free of DOM (`react-dom`) or React Native (`react-native`) runtime dependencies, avoiding bundler conflicts and overengineering.
- **Unresolved Decisions:** Whether TanStack Query hooks should be shared in a `packages/queries` package or kept per-app initially.

### 2.5 Backend Module Boundaries
- **Problem:** How should `apps/api` prevent controllers from accumulating business logic and modules from tangling?
- **Alternatives:**
  - *Option A: Vertical Feature Modules with Layered Internals* — Each domain module (e.g., `auth`, `workspaces`, `memberships`, `groups`, etc.) contains `routes/controllers` (HTTP transport only) -> `services` (business logic & authorization checks) -> `repositories` (Prisma data access). Cross-module calls go through exported module service interfaces.
  - *Option B: Global horizontal layers* (`controllers/`, `services/`, `models/` across the whole app).
- **Recommendation:** **Option A — Vertical Feature Modules with Controller -> Service -> Repository separation.**
- **Trade-offs:** Scales cleanly as modules are added one by one and aligns directly with `docs/modules/<module-name>/MODULE_COMPLETION_REPORT.md`. Slightly more directory structure upfront, but prevents cross-domain spaghetti.
- **Unresolved Decisions:** Exact naming of core foundation modules (e.g., `identity`/`auth` vs. `users`, `workspaces`, `membership`).

### 2.6 Database Architecture
- **Problem:** How should PostgreSQL and Prisma be structured to support multi-workspace coordination cleanly?
- **Alternatives:**
  - *Option A: Single PostgreSQL database, shared schema with `workspaceId` foreign keys* on workspace-owned tables.
  - *Option B: Schema-per-workspace or database-per-workspace.*
- **Recommendation:** **Option A — Shared PostgreSQL schema with explicit `workspaceId` scoping.**
- **Trade-offs:** Simple Prisma migrations, easy cross-workspace user membership queries, and low operational overhead. Requires strict query-level workspace scoping in every repository/service (see Section 3).
- **Unresolved Decisions:** Global vs. workspace-scoped entity boundaries for future modules (e.g., whether user profiles have workspace-specific overrides).

### 2.7 Workspace Data Isolation
- **Problem:** How do we ensure a user in Workspace A can never read, mutate, search, or receive events from Workspace B?
- **Alternatives:**
  - *Option A: Explicit Context + Repository-Level Scoping* — Every workspace-scoped request resolves `workspaceId` + membership on the server, passes a typed `WorkspaceContext` to services/repositories, and requires `workspaceId` in all queries.
  - *Option B: PostgreSQL Row-Level Security (RLS) only, or Prisma middleware/extensions only.*
- **Recommendation:** **Option A as the mandatory baseline**, optionally reinforced later by Prisma Client Extensions or PostgreSQL RLS as defense-in-depth.
- **Trade-offs:** Explicit `workspaceId` parameters in repository methods are transparent, testable, and impossible to silently bypass; RLS can be evaluated later if compliance demands database-level enforcement.
- **Unresolved Decisions:** Whether to add Prisma Client Extensions for automatic tenant filtering in Phase 1 or keep explicit repository parameters.

### 2.8 Authentication and Session Architecture
- **Problem:** Both Web (browser) and Mobile (React Native/Expo) must authenticate securely against the same Express 5 API.
- **Alternatives:**
  - *Option A: HttpOnly Secure Cookie sessions (Web) + Bearer Token / Refresh Token (Mobile)* — Dual-transport auth in Express.
  - *Option B: Unified JWT Access + Refresh Tokens* — Short-lived access token + rotating refresh token (stored in `HttpOnly` cookie on Web or `expo-secure-store` on Mobile, or Bearer for both).
- **Recommendation:** **Unified short-lived Access Token + Refresh Token rotation**, using `HttpOnly; Secure; SameSite` cookies for Web and `expo-secure-store` + `Authorization: Bearer` for Mobile (or unified Bearer with secure storage—see unresolved decision).
- **Trade-offs:** Supports both browser CSRF protection and native mobile securely. Slightly more auth middleware logic than a single-client cookie session.
- **Unresolved Decisions:**
  - Exact token transport for Web (HttpOnly cookie vs. Bearer in memory + HttpOnly refresh cookie).
  - Session lifetime, refresh token rotation/revocation strategy, and password/SSO/OTP login methods (requires product approval).

### 2.9 RBAC and Responsibility-Based Authorisation
- **Problem:** BITone is a People & Work Coordination Platform where access depends on both workspace role and contextual responsibility (e.g., workspace admin, group lead, project member, task assignee).
- **Alternatives:**
  - *Option A: Hybrid RBAC + Resource/Responsibility Policy Checks* — Coarse workspace roles combined with server-side policy functions checking group/project membership and ownership/responsibility.
  - *Option B: Flat global roles only, or full dynamic ABAC policy engine.*
- **Recommendation:** **Option A — Workspace-scoped RBAC + Explicit Server-Side Policy Checks** per module.
- **Trade-offs:** Expressive enough for real coordination workflows without building a complex, premature ABAC engine.
- **Unresolved Decisions:** Exact workspace role catalog (e.g., Owner, Admin, Member, Guest), permission matrix, and whether custom roles are needed in v1 (requires product approval).

### 2.10 REST API Design
- **Problem:** How should endpoints be structured for clarity, consistency, and workspace isolation across Web and Mobile?
- **Alternatives:**
  - *Option A: Versioned REST (`/api/v1/...`) with explicit workspace scoping* (either `/api/v1/workspaces/:workspaceId/...` or `X-Workspace-Id` header for workspace-scoped resources, plus `/api/v1/auth/*` and `/api/v1/me/*` for user-scoped routes).
  - *Option B: Unversioned RPC-style endpoints.*
- **Recommendation:** **Option A — `/api/v1/...` RESTful resources** with explicit `/workspaces/:workspaceId/...` path scoping for workspace-owned resources.
- **Trade-offs:** Path-based `:workspaceId` makes workspace context unambiguous in logs, caches, and URLs, and pairs cleanly with server-side membership middleware.
- **Unresolved Decisions:** Pagination standard (cursor-based vs. offset-based), response envelope format (`{ data, meta }` vs. direct payload), and OpenAPI generation timing.

### 2.11 Real-Time Communication
- **Problem:** Some coordination features (live status, comments, presence) may eventually need real-time updates, but Socket.IO is deferred for now.
- **Alternatives:**
  - *Option A: TanStack Query polling/refetch-on-focus initially; introduce Socket.IO later* behind a domain event emitter abstraction.
  - *Option B: Install and wire Socket.IO immediately.*
- **Recommendation:** **Option A — Start with TanStack Query refetching; design services to emit domain events internally** so Socket.IO can subscribe later without rewriting business logic.
- **Trade-offs:** Avoids premature WebSocket infrastructure (sticky sessions/Redis adapter) while keeping the upgrade path clean.
- **Unresolved Decisions:** Which module will first require real-time push updates.

### 2.12 File Storage
- **Problem:** Future modules may need avatars, attachments, or documents, but object storage is deferred.
- **Alternatives:**
  - *Option A: Defer storage implementation; design a `StorageProvider` interface* when the first upload-requiring module is planned, targeting S3-compatible pre-signed URLs.
  - *Option B: Store files on local server disk or in PostgreSQL.*
- **Recommendation:** **Option A — Defer until needed, then use S3-compatible object storage with pre-signed URLs** (never local disk in production, never binary blobs in PostgreSQL).
- **Trade-offs:** Prevents ephemeral container disk loss and keeps API memory usage low.
- **Unresolved Decisions:** S3 provider choice, max file sizes, virus/MIME scanning, and workspace storage quotas.

### 2.13 Notifications
- **Problem:** Users will need in-app, email, and mobile push notifications across workspaces without leaking private data.
- **Alternatives:**
  - *Option A: Synchronous in-app notification records initially; introduce BullMQ + Redis and Expo Notifications (FCM/APNs) when async/push delivery is required.*
  - *Option B: Immediate Kafka/RabbitMQ + microservice notification pipeline.*
- **Recommendation:** **Option A — Module-scoped notification service** with deferred BullMQ/Redis and Expo Notifications.
- **Trade-offs:** Keeps initial architecture simple while ensuring every notification payload is filtered by recipient permissions and workspace membership.
- **Unresolved Decisions:** Notification channels per event type, digest preferences, and push token lifecycle rules.

### 2.14 Logging and Monitoring
- **Problem:** How should the system provide actionable diagnostics without leaking sensitive user/workspace data?
- **Alternatives:**
  - *Option A: Structured JSON logging (e.g., Pino) with request correlation IDs + health check endpoints; defer Sentry until staging/production.*
  - *Option B: `console.log` debugging or full APM suite upfront.*
- **Recommendation:** **Option A — Structured JSON logging with correlation IDs and strict PII/secret redaction**, adding Sentry prior to staging/production.
- **Trade-offs:** Makes local and CI debugging clean and production-ready without premature SaaS dependencies.
- **Unresolved Decisions:** Log retention target and Sentry project structure (web/mobile/api).

### 2.15 Error Handling
- **Problem:** Errors must be consistent, safe (no stack traces or internal details leaked to clients), and machine-readable across Web, Mobile, and API.
- **Alternatives:**
  - *Option A: Centralized Express 5 error-handling middleware + typed `AppError` hierarchy + standardized JSON error response* (`code`, `message`, `details`, `requestId`).
  - *Option B: Ad-hoc `res.status(...).json(...)` per controller.*
- **Recommendation:** **Option A — Centralized Express 5 error middleware** with Zod validation error mapping and shared error codes in `packages/contracts`.
- **Trade-offs:** Express 5 automatically forwards rejected async promises to error middleware, eliminating try/catch boilerplate in controllers.
- **Unresolved Decisions:** Finalize the canonical error response schema and error code naming convention.

### 2.16 Testing Architecture
- **Problem:** Every logical change and module must be verified across Web, Mobile, and Backend.
- **Alternatives:**
  - *Option A: Testing Pyramid with approved tools* — Unit tests (Vitest) for services/validators/utils, Component tests (React Testing Library), API integration tests (Supertest + test PostgreSQL DB), and Web E2E (Playwright).
  - *Option B: Manual testing or E2E-only.*
- **Recommendation:** **Option A — Automated layered testing** integrated into Turborepo and GitHub Actions.
- **Trade-offs:** Supertest against a real PostgreSQL test instance catches Prisma/constraint bugs early; requires test database lifecycle setup in CI.
- **Unresolved Decisions:** Mobile automated E2E tooling (e.g., Maestro) when mobile UI flows grow beyond unit/component tests.

### 2.17 Deployment Architecture
- **Problem:** How will `apps/api`, `apps/web`, `apps/mobile`, and PostgreSQL be deployed?
- **Alternatives:**
  - *Option A: Managed container/PaaS for Express API + Managed PostgreSQL + Static CDN for Vite Web + Expo EAS for Mobile.*
  - *Option B: Self-managed Kubernetes cluster.*
- **Recommendation:** **Option A — Simple managed hosting (API container + Managed PostgreSQL + Static Web CDN + Expo EAS).**
- **Trade-offs:** Minimizes DevOps overhead for a small team while remaining portable (Dockerized Node.js API can move anywhere later).
- **Unresolved Decisions:** Specific cloud/PaaS vendor selection, staging vs. production environment topology, and CI/CD deployment triggers.

---

## 3. Workspace Isolation Analysis

BITone is designed as a multi-workspace platform (starting with **PS Core**). Workspace isolation is a **hard security boundary**, not merely a UI filter.

### 3.1 Multi-Workspace User Model
- A single user identity (`User`) may belong to **zero, one, or multiple workspaces**.
- Global user data (e.g., authentication credentials, primary email) is separated from workspace-scoped data (`WorkspaceMember`).
- Switching workspaces in Web or Mobile must **reset/partition client caches** (TanStack Query cache keys scoped by `workspaceId`, Zustand workspace state reset) so stale data from Workspace A never renders in Workspace B.

### 3.2 Workspace-Scoped Membership, Roles, and Permissions
- Membership is always scoped to a specific `workspaceId`.
- A user's role in Workspace A (e.g., Admin) grants **zero** privileges in Workspace B (where they may be a standard Member or not a member at all).
- Every workspace-scoped API request must verify active membership in that `workspaceId` on the server before any service logic runs.

### 3.3 Group and Project Membership
- Groups, teams, and projects exist **inside** a workspace (`workspaceId`).
- Group or project membership is a further authorization layer *within* the workspace—it must never grant access to entities outside the parent workspace, and cross-workspace group/project references must be rejected at validation/service boundaries.

### 3.4 Cross-Workspace Data Leakage Prevention
Leakage risks exist beyond primary CRUD endpoints and must be explicitly guarded:
- **Search & Autocomplete:** Queries must filter by `workspaceId` *and* caller visibility permissions.
- **Activity Feeds & Audit Logs:** Never aggregate events across workspaces in a single workspace feed.
- **Notifications:** Notification records must carry `workspaceId`; recipients must still be active members with permission to view the target resource at read time.
- **Error Responses (IDOR Prevention):** Accessing a resource ID belonging to another workspace must return `403` or `404` consistently without confirming existence across workspaces.

### 3.5 Query-Level Workspace Scoping
- Repository methods for workspace-owned entities must require `workspaceId` (e.g., `WorkspaceContext`) as an explicit parameter.
- Unique constraints on workspace-scoped identifiers (slugs, codes, display keys) must be composite with `workspaceId` (e.g., `@@unique([workspaceId, slug])`).

### 3.6 Background Job Workspace Context
- When Redis/BullMQ is introduced, every job payload must explicitly include `workspaceId` and `actorUserId` (if user-triggered).
- Workers must re-validate workspace and actor permissions if the job acts on behalf of a user, and must never process batch queries across workspaces without explicit tenant partitioning.

### 3.7 Real-Time Event Workspace Isolation
- When Socket.IO is introduced, socket connections must authenticate the user and authorize room joins per `workspaceId` (and per private group/channel).
- Events must only be broadcast to verified workspace/resource rooms—never to global rooms—and membership revocation must disconnect or evict the user from the workspace's rooms.

### 3.8 Unresolved Membership & Role Decisions (Requiring Product Approval)
The following rules are **not assumed** and require explicit product sign-off before schema or module design:
1. **Workspace Creation & Limits:** Can any authenticated user create a workspace, or is workspace creation restricted (e.g., admin-only / organization-provisioned)?
2. **Invitation & Onboarding Flow:** How do users join a workspace (email invite, invite link, domain auto-join, admin provisioning)?
3. **Role Hierarchy & Matrix:** What are the exact workspace roles (e.g., Owner, Admin, Member, Viewer/Guest) and their permissions?
4. **Private vs. Public Groups/Projects:** Can groups/projects within a workspace be private (invite-only) vs. workspace-visible?
5. **Deactivation / Removal:** What happens to a user's assigned work, comments, and audit history when their workspace membership is suspended or removed?
6. **Personal Workspace vs. Shared Workspaces:** Is a personal default workspace created on signup, or do users only access assigned workspaces (such as PS Core)?
