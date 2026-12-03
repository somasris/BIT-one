# BITone Project Status

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Overall Project Status:** **Active — Module 0 Complete; Roadmap & Module Documentation Established; Ready for Module 1 Planning**
- **Development Mode:** Iterative, one module at a time (Web + Mobile + Backend together)
- **Last Verified Code Commit (Module 0):** `65ba039` (`docs(modules): add module 0 completion report` / CI verified at `d7f5d71`)

---

## Approved Roadmap & References

- **Master Project Roadmap:** [PROJECT_ROADMAP.md](../roadmap/PROJECT_ROADMAP.md)
- **Approved Module Catalog (Modules 0–18):** [MODULE_CATALOG.md](../roadmap/MODULE_CATALOG.md)
- **Module Dependencies:** [MODULE_DEPENDENCIES.md](../roadmap/MODULE_DEPENDENCIES.md)
- **Module Planning Template:** [MODULE_PLANNING_TEMPLATE.md](../roadmap/MODULE_PLANNING_TEMPLATE.md)
- **Development Guidelines:** [DEVELOPMENT_GUIDELINES.md](DEVELOPMENT_GUIDELINES.md)

---

## Module Tracking

### Current Module
- **Module 0 — Project Foundation** (`COMPLETE`)
- **Module 1 — Platform Foundation** (`PLANNED — Awaiting Approval`): [MODULE_IMPLEMENTATION_PLAN.md](../modules/01-platform-foundation/MODULE_IMPLEMENTATION_PLAN.md)

### Completed Modules
- **Module 0: Project Foundation** (`00-project-foundation`) — **COMPLETE**
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/00-project-foundation/MODULE_COMPLETION_REPORT.md)
  - Verified: Monorepo (`pnpm` + Turborepo), TypeScript config, ESLint/Prettier, `@bitone/config`, `@bitone/types`, `@bitone/shared`, `apps/api` (Express 5 `/health`), `apps/web` (React + Vite + Tailwind v4), `apps/mobile` (Expo SDK 58), and GitHub Actions CI.

### In-Progress Modules
- None (Module 1 has not started implementation yet).

### Pending Modules
| Module | Name | Status |
|---|---|---|
| 1 | Platform Foundation | Pending (Next to Plan) |
| 2 | Authentication & Identity | Pending |
| 3 | Roles & Permissions | Pending |
| 4 | Workspace Management | Pending |
| 5 | People & Groups | Pending |
| 6 | Responsibility Management | Pending |
| 7 | Project Management | Pending |
| 8 | Task Management | Pending |
| 9 | Milestones & Calendar | Pending |
| 10 | Availability | Pending |
| 11 | Communication | Pending |
| 12 | Surveys & Polls | Pending |
| 13 | Notifications | Pending |
| 14 | Activity & Audit | Pending |
| 15 | Contributions & Reports | Pending |
| 16 | Search | Pending |
| 17 | Administration | Pending |
| 18 | Final Integration & Deployment | Pending |

---

## Accepted Architecture & Product Decisions

1. **Reusable Platform & Initial Workspace:** BITone is a reusable People & Work Coordination Platform; **PS Core** is the initial workspace.
2. **Approved Technology Stack:** TypeScript, React + Vite, React Native + Expo, Node.js + Express 5, PostgreSQL, Prisma, pnpm Workspaces + Turborepo, Tailwind CSS + shadcn/ui, TanStack Query, Zustand, Zod, React Hook Form, Vitest, React Testing Library, Playwright, Supertest, Git + GitHub, GitHub Actions ([ADR-001](../architecture/adr/ADR-001-TECHNOLOGY-STACK.md)).
3. **Database Topology (`DB-000`):** One shared PostgreSQL database with shared tables and strict workspace-level data isolation ([ADR-002](../architecture/adr/ADR-002-DATABASE-ARCHITECTURE.md)). Every workspace-owned record must be scoped to its workspace.
4. **Co-Delivery:** Web and mobile development progress together, module by module.
5. **Identity & Access Principles:**
   - Authentication and authorisation are separate concerns.
   - User identity is global; workspace membership is separate.
   - **In-Charge** responsibility is distinct from **Admin** privileges.
   - Public communication spaces are accessible to all members of the relevant workspace; private groups, projects, and communication spaces are restricted to authorised members.
   - Email + Password is the initial authentication method; Google Sign-in is a future extension.
6. **Just-in-Time Module Planning:** Modules are planned in detail immediately before implementation using [MODULE_PLANNING_TEMPLATE.md](../roadmap/MODULE_PLANNING_TEMPLATE.md).

---

## Open Decisions

Tracked in [DATABASE_DECISIONS.md](../database/DATABASE_DECISIONS.md):

- `DB-001`: Multi-workspace user membership rules (Open — Product Approval)
- `DB-002`: Single vs. multiple workspace owners (Open — Product Approval)
- `DB-003`: PostgreSQL Row-Level Security (RLS) in first release (Pending Technical Validation)
- `DB-004`: Workspace deletion and data-retention policy (Open — Product & Compliance Approval)
- `DB-005`: Individual workspace backup and recovery strategy (Open — DevOps & Product Approval)
- `DB-006`: Global identity and authentication lifecycle details (Open — Product & Security Approval)
- `DB-007`: Future dedicated databases for enterprise workspaces (Open — Future Strategic Decision)

---

## Next Planned Activity

1. Review and approve [Module 1 Implementation Plan](../modules/01-platform-foundation/MODULE_IMPLEMENTATION_PLAN.md) and its open questions (Web/Mobile routing library choice and local PostgreSQL provisioning).
2. Begin **Module 1: Platform Foundation** implementation only after explicit approval.
