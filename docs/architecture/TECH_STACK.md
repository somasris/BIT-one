# BITone Approved Technology Stack

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **First Workspace:** PS Core
- **Delivery Strategy:** Web + Mobile together, module by module
- **Status:** Approved

---

## 1. Approved Technology Decisions

| Layer | Technology |
|---|---|
| Language | TypeScript |
| Web | React + Vite |
| Mobile | React Native + Expo |
| Backend | Node.js + Express 5 |
| Database | PostgreSQL |
| ORM | Prisma |
| Monorepo | pnpm Workspaces + Turborepo |
| Web UI | Tailwind CSS + shadcn/ui |
| Data Fetching | TanStack Query |
| Client State | Zustand |
| Validation | Zod |
| Forms | React Hook Form |
| Testing | Vitest, React Testing Library, Playwright, Supertest |
| Version Control | Git + GitHub |
| CI | GitHub Actions |

---

## 2. Detailed Technology Breakdown

### 2.1 Language: TypeScript
- **Purpose:** Primary programming language across web, mobile, backend, and shared packages.
- **Why Selected:** Enables end-to-end type safety, shared domain types and validation contracts, strong IDE support, and safer refactoring as modules grow.
- **Alternatives Considered:** Plain JavaScript (JSDoc), Go or Python for backend.
- **Advantages:** Catches contract mismatches at compile time; eliminates language-switching overhead across full-stack modules.
- **Limitations:** Build/transpilation step required; overly complex type-level programming can slow down development if not kept pragmatic.

### 2.2 Web: React + Vite
- **Purpose:** Single-page web application client for desktop and browser users.
- **Why Selected:** Fast local HMR and build pipeline via Vite; mature React ecosystem; aligns directly with React Native on mobile and TanStack Query / React Hook Form / Zustand.
- **Alternatives Considered:** Next.js, Remix, Vue + Nuxt.
- **Advantages:** Lightweight, predictable client-side architecture without unnecessary SSR complexity for an authenticated coordination platform; fast developer feedback loop.
- **Limitations:** No built-in SSR/SEO out of the box (acceptable since BITone is a workspace-authenticated platform rather than a public marketing site).

### 2.3 Mobile: React Native + Expo
- **Purpose:** Cross-platform iOS and Android mobile application.
- **Why Selected:** Shares React mental model, TypeScript, Zod schemas, TanStack Query, and Zustand with the web app; Expo simplifies builds, OTA updates, and native module integration.
- **Alternatives Considered:** Flutter, bare React Native CLI, native Swift/Kotlin.
- **Advantages:** Single-team velocity for Web + Mobile together; managed native workflows via Expo EAS.
- **Limitations:** Complex custom native modules may require Expo Development Builds / prebuild; UI components must still be adapted for mobile UX rather than blindly shared with web DOM.

### 2.4 Backend: Node.js + Express 5
- **Purpose:** HTTP API server, authentication/session boundary, business service host, and module orchestrator.
- **Why Selected:** Lightweight, well-understood, native async error handling in Express 5, TypeScript compatibility, and zero friction sharing Zod schemas and types with web and mobile.
- **Alternatives Considered:** NestJS, Fastify, Hono, Go/Gin.
- **Advantages:** Minimal boilerplate, explicit control over middleware, routing, and modular monolith boundaries without heavy framework lock-in.
- **Limitations:** Requires disciplined project structure and conventions (service layer, validation middleware, error handler) because Express does not enforce architecture by itself.

### 2.5 Database: PostgreSQL
- **Purpose:** Primary relational data store for users, workspaces, memberships, roles, work items, and audit trails.
- **Why Selected:** Strong ACID guarantees, relational integrity (foreign keys, constraints), rich indexing, JSONB support when semi-structured metadata is needed, and mature operational tooling.
- **Alternatives Considered:** MySQL/MariaDB, MongoDB, SQLite.
- **Advantages:** Reliable multi-tenant/workspace relational modeling, row-level and query-level isolation capabilities, proven scalability.
- **Limitations:** Schema migrations require careful planning in production; horizontal write scaling is non-trivial (not an issue at initial scale).

### 2.6 ORM: Prisma
- **Purpose:** Type-safe database client, schema definition, and migration management for PostgreSQL.
- **Why Selected:** Generates strongly typed TypeScript queries from schema, integrates cleanly with PostgreSQL, and provides a structured migration workflow.
- **Alternatives Considered:** Drizzle ORM, Knex.js, raw `pg` / Kysely.
- **Advantages:** High developer productivity, clear declarative schema, strong type safety for repository/data-access layers.
- **Limitations:** Complex analytical queries or bulk operations may occasionally require `$queryRaw`; generated client adds a build/generate step.

### 2.7 Monorepo: pnpm Workspaces + Turborepo
- **Purpose:** Manages multiple applications (`web`, `mobile`, `api`) and shared packages (`shared`, `validation`, `types`) in one repository with cached task execution.
- **Why Selected:** `pnpm` provides fast, strict dependency resolution and disk efficiency; Turborepo provides incremental build, lint, and test orchestration.
- **Alternatives Considered:** npm workspaces, Yarn Berry, Nx.
- **Advantages:** Atomic cross-stack changes in a single PR/commit; strict dependency boundaries prevent phantom dependencies; fast CI pipelines.
- **Limitations:** Requires careful workspace configuration for React Native / Expo Metro bundler compatibility.

### 2.8 Web UI: Tailwind CSS + shadcn/ui
- **Purpose:** Utility-first styling and accessible, customizable UI component primitives for the web client.
- **Why Selected:** Rapid, consistent UI development with full ownership of component code (copy-paste/owned primitives via shadcn/ui built on Radix UI) rather than fighting opaque third-party component library overrides.
- **Alternatives Considered:** Material UI (MUI), Chakra UI, Ant Design.
- **Advantages:** Accessible by default, easy to theme, zero runtime CSS-in-JS overhead.
- **Limitations:** Web-only (not directly shared with React Native); requires discipline to maintain a coherent design system.

### 2.9 Data Fetching: TanStack Query
- **Purpose:** Server-state caching, synchronization, pagination, optimistic updates, and background refetching for Web and Mobile.
- **Why Selected:** Industry-standard server-state manager for React and React Native; eliminates manual loading/error/cache boilerplate.
- **Alternatives Considered:** RTK Query, SWR, Apollo Client.
- **Advantages:** Consistent data-fetching patterns across Web and Mobile; built-in request deduplication, cache invalidation, and offline/retry support.
- **Limitations:** Cache key discipline is required to avoid stale cross-workspace data on workspace switch.

### 2.10 Client State: Zustand
- **Purpose:** Lightweight client-side UI and session state (e.g., active workspace context, navigation/UI preferences, modal/drawer state).
- **Why Selected:** Minimal boilerplate, no provider-hell, works identically in React and React Native.
- **Alternatives Considered:** Redux Toolkit, Jotai, React Context.
- **Advantages:** Simple, predictable, easy to test and reset (especially important on logout or workspace switch).
- **Limitations:** Should not be used to duplicate server state managed by TanStack Query.

### 2.11 Validation: Zod
- **Purpose:** Runtime schema validation and TypeScript type inference for API requests, responses, environment variables, and forms.
- **Why Selected:** Single source of truth for validation rules shared between frontend forms, API clients, and backend request middleware.
- **Alternatives Considered:** Joi, Yup, Valibot, class-validator.
- **Advantages:** Eliminates drift between client validation and server validation; first-class TypeScript inference.
- **Limitations:** Large, deeply nested schemas can impact bundle size or type-check speed if overused.

### 2.12 Forms: React Hook Form
- **Purpose:** Performant form state management, field registration, and validation integration for Web and Mobile.
- **Why Selected:** Minimizes re-renders, integrates natively with Zod via `@hookform/resolvers/zod`, and works across React and React Native.
- **Alternatives Considered:** Formik, TanStack Form, uncontrolled native forms.
- **Advantages:** Strong performance on complex forms; consistent form patterns across web and mobile.
- **Limitations:** React Native controlled inputs require `Controller` wrappers.

### 2.13 Testing: Vitest, React Testing Library, Playwright, Supertest
- **Purpose:** Layered automated verification across unit, component, API integration, and end-to-end web flows.
- **Why Selected:**
  - **Vitest:** Fast TypeScript-native unit/integration runner aligned with Vite.
  - **React Testing Library:** Behavior-focused UI component testing.
  - **Playwright:** Reliable cross-browser end-to-end testing for Web.
  - **Supertest:** Express HTTP endpoint and middleware integration testing.
- **Alternatives Considered:** Jest, Cypress, Mocha/Chai.
- **Advantages:** Covers the full testing pyramid with modern, fast tooling.
- **Limitations:** Mobile E2E (e.g., Maestro/Detox) is not yet included in the core web E2E setup and will be evaluated when mobile modules require automated E2E.

### 2.14 Version Control & CI: Git + GitHub + GitHub Actions
- **Purpose:** Source control, code review, branch protection, and automated CI checks (lint, typecheck, test, build).
- **Why Selected:** Standard, tightly integrated ecosystem matching the `BIT-one` GitHub repository.
- **Alternatives Considered:** GitLab + GitLab CI, Bitbucket Pipelines.
- **Advantages:** Native PR checks, Turborepo remote/CI caching support, broad ecosystem of actions.
- **Limitations:** CI minutes and runner concurrency must be managed as the test suite grows.

---

## 3. Optional / Deferred Technologies

These technologies are **approved for future evaluation** when a module's requirements justify them. **Do not install or configure them during initial setup.**

| Technology | Purpose | Trigger to Introduce |
|---|---|---|
| **Socket.IO** | Real-time bidirectional communication (live updates, presence, typing/activity) | When a module requires sub-second live updates beyond TanStack Query polling/refetching |
| **Expo Notifications (FCM / APNs)** | Mobile push notifications | When mobile notification delivery is planned and implemented |
| **Redis + BullMQ** | Distributed cache, rate-limit store, and reliable background job queues | When async jobs (emails, digests, heavy exports, scheduled tasks) or multi-instance coordination are needed |
| **S3-Compatible Object Storage** | Durable storage for user uploads, attachments, and avatars | When the first module requiring file/media uploads is designed |
| **OpenAPI / Swagger** | Machine-readable API specification and interactive API docs | When API surface stabilizes or external/cross-team API consumers need generated docs |
| **Sentry** | Centralized error tracking and performance monitoring | Prior to staging/production release for web, mobile, and backend observability |

---

## 4. Version Management Policy

- **Node.js:** Pin a single active LTS version across local development and CI (via `.nvmrc` / `engines` in root `package.json` when initialized).
- **Package Manager:** Pin `pnpm` version via `packageManager` field in root `package.json` and commit `pnpm-lock.yaml`.
- **Dependency Updates:**
  - Use exact or tightly bounded versions for core runtime and framework packages (`express`, `prisma`, `react`, `react-native`, `expo`, `typescript`).
  - Upgrade major versions intentionally in dedicated chores with full test verification—never mix major dependency upgrades into feature commits.
  - Run security audits (`pnpm audit`) regularly in CI.

---

## 5. Technology Change Approval Policy

- The approved stack in Section 1 is **locked** for the BITone foundation and initial modules.
- Any proposal to:
  - Replace an approved core technology,
  - Add a new database, queue, or infrastructure dependency, or
  - Introduce one of the deferred technologies in Section 3
  requires:
  1. A written **Architecture Decision Record (ADR)** under `docs/architecture/adr/` explaining context, options evaluated, trade-offs, and migration impact.
  2. Explicit review and approval by the Technical Project Lead / Product Owner **before** installing packages or writing code.
