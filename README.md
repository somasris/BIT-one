# BITone

**The People & Work Coordination Platform**

## Overview

BITone is a fresh, ground-up platform designed to coordinate people and work across organizations and teams.

- **Repository:** `BIT-one`
- **Current Development Status:** Module 0 — Project Foundation Complete
- **Technology Stack:** Approved TypeScript Monorepo ([TECH_STACK.md](docs/architecture/TECH_STACK.md))
- **Planned Platforms:** Web and Mobile

## Product Vision

BITone aims to provide a unified, structured environment where teams can organize people, align on responsibilities, and coordinate work seamlessly across web and mobile experiences.

## Workspace Concept

BITone is organized around workspaces that encapsulate people, workflows, and coordination domains.

- **First Workspace:** `PS Core`

## Approved Technology Stack

- **Language & Monorepo:** TypeScript, pnpm Workspaces, Turborepo
- **Web:** React + Vite, Tailwind CSS + shadcn/ui
- **Mobile:** React Native + Expo
- **Backend & Database:** Node.js + Express 5, PostgreSQL + Prisma
- **State, Data & Forms:** TanStack Query, Zustand, React Hook Form, Zod
- **Testing & CI:** Vitest, React Testing Library, Playwright, Supertest, GitHub Actions

## Repository Structure

```text
BITone/
├── apps/
│   ├── api/        # Express 5 + TypeScript API foundation
│   ├── web/        # React + Vite + Tailwind web foundation
│   └── mobile/     # React Native + Expo mobile foundation
├── packages/
│   ├── config/     # Shared TypeScript configurations
│   ├── shared/     # Shared Zod schemas and utilities
│   └── types/      # Shared TypeScript domain constants & types
├── docs/           # Architecture, database, module reports & project docs
└── .github/        # GitHub Actions CI workflows
```

## Local Setup & Verification

Prerequisites: **Node.js >= 22**, **pnpm >= 10** (`pnpm@10.32.1`).

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm format:check
```

## Development Approach

- **Iterative, Module-by-Module Delivery:** Features are planned, built, tested, and verified one module at a time.
- **Unified Platform Progression:** Web and Mobile applications are developed together, module by module.
- **Documentation-First Governance:** Architecture decisions, guidelines, and module completion reports are maintained alongside the codebase.

## Documentation

All project documentation is organized under the [`docs/`](docs/) directory:

- [`docs/roadmap/PROJECT_ROADMAP.md`](docs/roadmap/PROJECT_ROADMAP.md) — Master project roadmap, vision, strategy, and 19-module sequence
- [`docs/roadmap/MODULE_CATALOG.md`](docs/roadmap/MODULE_CATALOG.md) — Product and architectural overview for all 19 approved modules
- [`docs/roadmap/MODULE_DEPENDENCIES.md`](docs/roadmap/MODULE_DEPENDENCIES.md) — Cross-module dependencies and integration map
- [`docs/roadmap/MODULE_PLANNING_TEMPLATE.md`](docs/roadmap/MODULE_PLANNING_TEMPLATE.md) — Reusable template for just-in-time module planning
- [`docs/project/DEVELOPMENT_GUIDELINES.md`](docs/project/DEVELOPMENT_GUIDELINES.md) — Mandatory Git, module completion, and workflow rules
- [`docs/project/PROJECT_STATUS.md`](docs/project/PROJECT_STATUS.md) — Current project status and module tracking
- [`docs/architecture/TECH_STACK.md`](docs/architecture/TECH_STACK.md) — Approved technology stack
- [`docs/architecture/SYSTEM_ARCHITECTURE.md`](docs/architecture/SYSTEM_ARCHITECTURE.md) — Proposed system architecture
- [`docs/database/DATABASE_STRUCTURE_PLAN.md`](docs/database/DATABASE_STRUCTURE_PLAN.md) — Database structure blueprint
- [`docs/database/TENANT_ISOLATION_STRATEGY.md`](docs/database/TENANT_ISOLATION_STRATEGY.md) — Workspace tenant isolation strategy
- `docs/modules/` — Per-module completion reports
