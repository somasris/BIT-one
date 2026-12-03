# ADR-001: Approved Technology Stack for BITone

- **Status:** Accepted
- **Date:** 2026-12-03
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`

---

## Context

BITone is a greenfield People & Work Coordination Platform that will be delivered iteratively, module by module, across **Web** and **Mobile** simultaneously, starting with the **PS Core** workspace.

To support rapid, consistent full-stack development without premature infrastructure complexity, the project needs a unified, type-safe, and well-supported technology stack that:

1. Enables shared validation, domain types, and business rules across Web, Mobile, and Backend.
2. Minimizes context switching for a small/focused engineering team building Web + Mobile together.
3. Provides strong relational data integrity and workspace isolation guarantees.
4. Supports an iterative modular monolith initially while remaining adaptable for future growth.

---

## Decision

We adopt a unified **TypeScript** monorepo stack managed with **pnpm Workspaces + Turborepo**:

- **Language:** TypeScript
- **Web:** React + Vite, styled with Tailwind CSS + shadcn/ui
- **Mobile:** React Native + Expo
- **Backend:** Node.js + Express 5
- **Database & ORM:** PostgreSQL + Prisma
- **Client Data & State:** TanStack Query (server state), Zustand (client state), React Hook Form + Zod (forms & validation)
- **Testing:** Vitest, React Testing Library, Playwright, Supertest
- **VCS & CI:** Git + GitHub + GitHub Actions

Optional capabilities—**Socket.IO**, **Expo Notifications (FCM/APNs)**, **Redis + BullMQ**, **S3-compatible object storage**, **OpenAPI/Swagger**, and **Sentry**—are deferred and will only be introduced when specific module requirements justify them.

Full rationale and per-layer details are documented in [TECH_STACK.md](../TECH_STACK.md).

---

## Alternatives Considered

1. **Separate Backend Language (e.g., Go, Python/FastAPI, or Java/Spring Boot):**
   - *Rejected:* Introduces a second language and prevents sharing Zod validation schemas and TypeScript domain contracts directly between frontend and backend.
2. **Next.js Full-Stack Monolith for Web + API:**
   - *Rejected:* Couples the API runtime to a web-focused meta-framework, complicates standalone mobile API boundaries, and adds SSR complexity unnecessary for an authenticated coordination platform.
3. **Flutter for Mobile:**
   - *Rejected:* Requires Dart alongside TypeScript, reducing code/skill reuse between Web and Mobile teams delivering modules together.
4. **Heavy Backend Frameworks (e.g., NestJS) or NoSQL Databases (e.g., MongoDB):**
   - *Rejected:* NestJS adds decorator/DI ceremony we do not need yet; MongoDB lacks the strict relational constraints and foreign-key integrity ideal for multi-workspace coordination and RBAC.

---

## Consequences

### Positive
- End-to-end TypeScript types and Zod schemas shared across Web, Mobile, and Express 5 backend.
- High developer velocity across Web and Mobile using React, TanStack Query, Zustand, and React Hook Form.
- Strong relational modeling and transactional integrity in PostgreSQL via Prisma.
- Clean monorepo build/test orchestration with `pnpm` and Turborepo.
- Lean initial footprint by deferring Redis, queues, WebSockets, and object storage until needed.

### Negative / Trade-offs
- Express 5 is unopinionated, so module boundaries, controller/service separation, and error handling must be enforced by team conventions and code review.
- Metro bundler in Expo requires careful monorepo configuration when consuming shared workspace packages.
- Web UI (`Tailwind + shadcn/ui`) and Mobile UI (`React Native`) cannot share DOM components—only logic, schemas, hooks, and API clients can be shared.

---

## Review Conditions

This ADR should be revisited if any of the following occur:
1. A module requires capabilities not cleanly served by Express 5, Prisma, or PostgreSQL (e.g., specialized search/analytics workloads).
2. Monorepo tooling or React Native/Expo compatibility creates persistent build bottlenecks.
3. Scale or team structure requires extracting an independent service from the modular monolith (which would also trigger a dedicated architecture ADR).
4. Any deferred technology (Socket.IO, Redis/BullMQ, S3, Expo Notifications, OpenAPI, Sentry) is ready to be introduced—each requires its own ADR or explicit architecture update before installation.
