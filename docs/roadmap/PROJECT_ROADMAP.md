# BITone — Master Project Roadmap

- **Project:** BITone
- **Repository:** `BIT-one`
- **Product:** Reusable People & Work Coordination Platform
- **Initial Workspace:** `PS Core`
- **Status:** Active Baseline Roadmap (Module 0 Complete; Ready for Module 1 Planning)

---

## 1. Project Vision

BITone is a reusable **People & Work Coordination Platform** designed to help organisations and teams coordinate people, responsibilities, projects, tasks, communication, activities, and organisational workflows across multiple workspaces.

Starting with **PS Core** as the initial workspace, BITone is engineered from the ground up as a multi-workspace platform with strict workspace-level data isolation, unified web and mobile experiences, and a clean, maintainable modular architecture.

---

## 2. Product Objectives

1. **Unified Coordination:** Bring people, groups, responsibilities, projects, tasks, scheduling, availability, communication, and feedback into one cohesive platform.
2. **Workspace Reusability:** Support multiple independent workspaces on a single shared platform, beginning with **PS Core**.
3. **Strict Isolation & Access Control:** Separate global user identity from workspace membership, and enforce server-side authorisation and workspace-level data isolation across every feature.
4. **Clear Ownership & Accountability:** Distinguish **In-Charge** operational responsibilities from **Admin** system/workspace privileges.
5. **Web & Mobile Parity:** Deliver web and mobile capabilities together, module by module, backed by one authoritative API.
6. **Iterative, Disciplined Delivery:** Plan each module in detail immediately before implementation, verify thoroughly, and document completion before advancing.

---

## 3. Target Platform Overview

BITone comprises four coordinated technical pillars within a single TypeScript monorepo (`BIT-one`):

- **Web Application (`apps/web`):** Browser-based workspace coordination interface built with React, Vite, Tailwind CSS, and shadcn/ui.
- **Mobile Application (`apps/mobile`):** Cross-platform iOS and Android application built with React Native and Expo.
- **Backend API (`apps/api`):** Modular monolith REST API built with Node.js and Express 5, owning all business rules, validation, authorisation, and data access.
- **Shared PostgreSQL Database:** Single PostgreSQL database with shared tables, Prisma ORM, and strict workspace-level data isolation (`workspace_id` scoping).
- **Shared Packages (`packages/*`):** Pure TypeScript packages (`@bitone/config`, `@bitone/types`, `@bitone/shared`) for shared configuration, domain types, constants, and Zod validation schemas.

---

## 4. Web, Mobile, and Backend Development Strategy

- **Module-by-Module Co-Delivery:** Web and mobile applications progress together, module by module, rather than building one client far ahead of the other.
- **Authoritative Backend:** All business rules, authorisation checks, and workspace-isolation enforcement live in `apps/api`. Web and mobile act as thin, responsive clients consuming shared validation contracts (`@bitone/shared`) and domain types (`@bitone/types`).
- **Just-in-Time Module Planning:** Modules are planned in detail using [MODULE_PLANNING_TEMPLATE.md](MODULE_PLANNING_TEMPLATE.md) immediately before their implementation begins, avoiding premature design of all future modules in advance.
- **Deferred Infrastructure:** Optional capabilities (such as real-time sockets, push notification transports, background queues, or object storage) are introduced only when the relevant module requires them and are documented via architecture decisions.

---

## 5. Approved Technology Stack

The following technology stack is the approved project baseline (see [TECH_STACK.md](../architecture/TECH_STACK.md) and [ADR-001](../architecture/adr/ADR-001-TECHNOLOGY-STACK.md)):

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
| API data fetching | TanStack Query |
| Client state | Zustand |
| Validation | Zod |
| Forms | React Hook Form |
| Testing | Vitest, React Testing Library, Playwright, Supertest |
| Version control | Git + GitHub |
| CI | GitHub Actions |

---

## 6. Major Architecture & Product Principles

### 6.1 Approved Product & Architecture Decisions

1. BITone is a reusable People & Work Coordination Platform.
2. **PS Core** is the initial workspace.
3. Web and mobile development progress together, module by module.
4. Authentication and authorisation are separate concerns.
5. User identity is global; workspace membership is separate.
6. **In-Charge** responsibility is distinct from **Admin** privileges.
7. Public communication spaces are accessible to all members of the relevant workspace.
8. Private groups, projects, and communication spaces are restricted to authorised members.
9. Database architecture uses one shared PostgreSQL database with shared tables and strict workspace-level isolation ([ADR-002](../architecture/adr/ADR-002-DATABASE-ARCHITECTURE.md)).
10. Every workspace-owned record must be appropriately scoped to its workspace.
11. Email + Password is the initial authentication method; Google Sign-in is a future extension.
12. PostgreSQL Row-Level Security (RLS) and documented unresolved database decisions remain open in [DATABASE_DECISIONS.md](../database/DATABASE_DECISIONS.md).
13. Modules are planned immediately before their implementation, rather than fully designing every module in advance.

### 6.2 Engineering Architecture Principles

- **Modular Monolith First:** Start with a single deployable backend organized into strict vertical domain modules (`routes/controllers -> services -> repositories`) rather than premature microservices.
- **Server-Side Enforcement:** Never rely on frontend navigation or UI hiding for access control.
- **No Cross-Workspace Leakage:** Prevent private or cross-workspace data leakage across APIs, search, notifications, reports, and activity feeds.
- **Consistent Client Rules:** Keep web and mobile business rules aligned via shared contracts and server-side enforcement.

---

## 7. Complete 19-Module Roadmap

The following 19-module roadmap is the approved project baseline:

| Module | Name | High-Level Scope |
|---|---|---|
| 0 | Project Foundation | Repository foundation, monorepo, tooling, and development conventions |
| 1 | Platform Foundation | Shared platform infrastructure and reusable foundational capabilities |
| 2 | Authentication & Identity | Global user identity, authentication, sessions, and account lifecycle |
| 3 | Roles & Permissions | Roles, permissions, access control, and authorisation |
| 4 | Workspace Management | Workspace creation, configuration, and lifecycle |
| 5 | People & Groups | Workspace people, groups, membership, and group management |
| 6 | Responsibility Management | Responsibility assignments, In-Charge roles, and responsibility tracking |
| 7 | Project Management | Project creation, organisation, membership, and lifecycle |
| 8 | Task Management | Task management, assignment, status, priority, and collaboration |
| 9 | Milestones & Calendar | Milestones, calendar events, and scheduling |
| 10 | Availability | Availability and availability management |
| 11 | Communication | Communication, channels, messages, and conversations |
| 12 | Surveys & Polls | Surveys, polls, and feedback |
| 13 | Notifications | In-app and push notification capabilities |
| 14 | Activity & Audit | Activity history and audit tracking |
| 15 | Contributions & Reports | Contributions, analytics, and reports |
| 16 | Search | Cross-platform search |
| 17 | Administration | Platform and workspace administration |
| 18 | Final Integration & Deployment | Final integration, deployment, release readiness, and production verification |

---

## 8. Implementation Sequence & High-Level Roadmap Diagram

Modules are delivered sequentially in logical capability waves. Detailed dependencies are documented in [MODULE_DEPENDENCIES.md](MODULE_DEPENDENCIES.md).

```mermaid
flowchart TD
    subgraph G1["Phase 1: Repository & Platform Foundation"]
        M0["0: Project Foundation"]
        M1["1: Platform Foundation"]
        M0 --> M1
    end

    subgraph G2["Phase 2: Identity, Access & Workspace Core"]
        M2["2: Authentication & Identity"]
        M3["3: Roles & Permissions"]
        M4["4: Workspace Management"]
        M5["5: People & Groups"]
        M2 --> M3
        M2 --> M4
        M3 --> M4
        M4 --> M5
        M3 --> M5
    end

    subgraph G3["Phase 3: Work & Responsibility Coordination"]
        M6["6: Responsibility Management"]
        M7["7: Project Management"]
        M8["8: Task Management"]
        M9["9: Milestones & Calendar"]
        M10["10: Availability"]
        M6 --> M7
        M7 --> M8
        M7 --> M9
        M8 --> M9
    end

    subgraph G4["Phase 4: Collaboration & Feedback"]
        M11["11: Communication"]
        M12["12: Surveys & Polls"]
        M13["13: Notifications"]
    end

    subgraph G5["Phase 5: Visibility, Insights & Governance"]
        M14["14: Activity & Audit"]
        M15["15: Contributions & Reports"]
        M16["16: Search"]
        M17["17: Administration"]
    end

    subgraph G6["Phase 6: Release Readiness"]
        M18["18: Final Integration & Deployment"]
    end

    M1 --> M2
    M5 --> M6
    M5 --> M7
    M5 --> M10
    M5 --> M11
    M5 --> M12
    M4 --> M13
    M8 --> M13
    M11 --> M13
    M4 --> M14
    M8 --> M15
    M6 --> M15
    M7 --> M16
    M8 --> M16
    M11 --> M16
    M3 --> M17
    M4 --> M17
    M14 --> M17
    M13 --> M18
    M15 --> M18
    M16 --> M18
    M17 --> M18
```

### Sequence Summary

1. **Foundation (Modules 0–1):** Monorepo tooling, CI, shared packages, database connectivity, error/logging conventions, and core platform infrastructure.
2. **Identity, Access & Workspace Core (Modules 2–5):** Global authentication, RBAC/permissions, workspace lifecycle (including PS Core), and people/group membership.
3. **Work & Responsibility Coordination (Modules 6–10):** Responsibilities & In-Charge assignments, projects, tasks, milestones/calendar, and member availability.
4. **Collaboration & Feedback (Modules 11–13):** Public and private communication spaces, surveys/polls, and cross-module in-app/push notifications.
5. **Visibility, Insights & Governance (Modules 14–17):** Activity/audit trails, contributions/reports, permission-aware search, and platform/workspace administration.
6. **Release Readiness (Module 18):** End-to-end integration, security/isolation verification, deployment pipelines, and production readiness.

---

## 9. Major Milestones

Milestones are defined by verified module-group completion rather than arbitrary calendar dates:

- **Milestone 1 — Foundation Ready (Modules 0–1):** Monorepo, CI, shared packages, API/Web/Mobile shells, and platform infrastructure verified.
- **Milestone 2 — Multi-Workspace Identity & Access Ready (Modules 2–5):** Users can authenticate, belong to workspaces (starting with PS Core), operate under enforced permissions, and organise into groups.
- **Milestone 3 — Core Work Coordination Ready (Modules 6–10):** Workspaces can assign responsibilities, run projects and tasks, track milestones/calendars, and coordinate availability.
- **Milestone 4 — Collaboration & Engagement Ready (Modules 11–13):** Teams can communicate in public/private spaces, run surveys/polls, and receive relevant notifications.
- **Milestone 5 — Insights, Search & Governance Ready (Modules 14–17):** Full auditability, contribution reporting, workspace-scoped search, and administrative controls are operational.
- **Milestone 6 — Production Release Ready (Module 18):** Full-platform integration, security validation, and deployment verified.

---

## 10. Cross-Module Integration Strategy

- **Service-Layer Contracts:** Modules interact through explicit service interfaces and shared `@bitone/types` / `@bitone/shared` contracts rather than direct cross-module database table coupling.
- **Context Propagation:** Authenticated user identity and resolved `WorkspaceContext` flow consistently from API middleware into every workspace-scoped service.
- **Incremental Integration Testing:** As each new module lands, integration tests verify both its standalone behavior and its interactions with prerequisite modules (e.g., Tasks + Projects + Permissions; Notifications + Tasks/Communication; Search + Permission boundaries).

---

## 11. Testing and Quality Strategy

- **API (`apps/api`):** Unit tests (Vitest) for services/domain logic and HTTP integration tests (Supertest) for routes, validation, permissions, and workspace isolation.
- **Web (`apps/web`):** Component and hook tests (Vitest + React Testing Library) plus end-to-end user-flow tests (Playwright).
- **Mobile (`apps/mobile`):** Unit and component tests (Vitest) alongside Expo configuration and build validation.
- **Shared Packages (`packages/*`):** Unit tests (Vitest) for Zod schemas and shared utilities.
- **CI Gates (`.github/workflows/ci.yml`):** Every change is validated for formatting (`format:check`), typechecking (`typecheck`), linting (`lint`), automated tests (`test`), and builds (`build`).

---

## 12. Security and Workspace-Isolation Principles

- **Workspace Isolation as a Security Boundary:** Every workspace-owned record must be scoped to its `workspace_id`, and all queries must enforce server-verified workspace membership.
- **Separation of AuthN and AuthZ:** Authentication (Module 2) establishes global identity; Authorisation (Module 3) evaluates workspace membership, roles, permissions, and resource-level access (e.g., private groups/projects/channels).
- **In-Charge vs. Admin Separation:** Operational In-Charge responsibilities (Module 6) do not implicitly grant workspace or platform Admin privileges (Module 17).
- **No Private Data Leakage:** Search (Module 16), Notifications (Module 13), Activity feeds (Module 14), and Reports (Module 15) must strictly respect workspace boundaries and private-resource permissions.
- **Pending Security/Database Decisions:** Open decisions in [DATABASE_DECISIONS.md](../database/DATABASE_DECISIONS.md) (including PostgreSQL RLS evaluation `DB-003`) must be resolved before the affected schemas are implemented.

---

## 13. Documentation Strategy

- **Central Roadmap & Catalog:** `docs/roadmap/PROJECT_ROADMAP.md`, `docs/roadmap/MODULE_CATALOG.md`, and `docs/roadmap/MODULE_DEPENDENCIES.md` serve as the long-term baseline reference.
- **Per-Module Planning (Just-in-Time):** Before starting a module, create its detailed plan using [MODULE_PLANNING_TEMPLATE.md](MODULE_PLANNING_TEMPLATE.md). Do not pre-design all 19 modules in detail upfront.
- **Per-Module Completion Reports:** Upon verifying a module, create `docs/modules/<module-name>/MODULE_COMPLETION_REPORT.md` per [DEVELOPMENT_GUIDELINES.md](../project/DEVELOPMENT_GUIDELINES.md).
- **Status Tracking:** Update [PROJECT_STATUS.md](../project/PROJECT_STATUS.md) after meaningful progress and module transitions.
- **Architecture Decisions:** Record significant technical or structural choices as ADRs under `docs/architecture/adr/`.

---

## 14. Git and Version-Control Strategy

All contributors must follow the mandatory rules in [DEVELOPMENT_GUIDELINES.md](../project/DEVELOPMENT_GUIDELINES.md):

1. Every individual logical change must be verified and followed by its own separate Git commit.
2. Use Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs(scope): ...`, `chore(scope): ...`, `test(scope): ...`, `refactor(scope): ...`).
3. Never combine unrelated changes into one commit.
4. Inspect `git status` and `git diff` before staging; never blindly run `git add .`.
5. Stage only intended files and verify each commit.
6. Never push to remote without explicit authorisation.
7. Preserve existing files and unrelated work.

---

## 15. Release and Deployment Milestone

Module 18 (**Final Integration & Deployment**) serves as the formal release gate for BITone. It consolidates end-to-end cross-module verification across Web, Mobile, API, and PostgreSQL, validates production configuration, backup/recovery readiness, security and tenant-isolation audits, and verifies deployment readiness.

---

## 16. Definition of Project Completion

BITone baseline delivery is complete when:

1. All 19 approved modules (Modules 0–18) have been planned, implemented across Backend, Web, and Mobile (where applicable), and verified.
2. Every module has a verified `MODULE_COMPLETION_REPORT.md` under `docs/modules/`.
3. All open product, database, and security decisions affecting implemented modules have been formally resolved and documented.
4. Cross-module integration, workspace isolation, and role/permission boundaries pass automated and end-to-end verification.
5. Module 18 (**Final Integration & Deployment**) is verified and marked **COMPLETE** in [PROJECT_STATUS.md](../project/PROJECT_STATUS.md).
