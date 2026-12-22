# BITone Project Status

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Overall Project Status:** **Active — Module 11 Complete; Ready for Module 12 Planning**
- **Development Mode:** Iterative, one module at a time (Web + Mobile + Backend together)
- **Last Verified Code Commit:** `0a22e4a` (`style(projects): format module 7 files and ensure test db cleanup`)
- **Web UI/UX Transformation:** **COMPLETE** — Audit: [WEB_UI_AUDIT.md](WEB_UI_AUDIT.md), Report: [WEB_UI_TRANSFORMATION_REPORT.md](WEB_UI_TRANSFORMATION_REPORT.md)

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
- **Module 11 — Communication** (`COMPLETE`) — Ready to plan **Module 12 — Surveys & Polls** upon approval

### Completed Modules
- **Module 0: Project Foundation** (`00-project-foundation`) — **COMPLETE**
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/00-project-foundation/MODULE_COMPLETION_REPORT.md)
  - Verified: Monorepo (`pnpm` + Turborepo), TypeScript config, ESLint/Prettier, `@bitone/config`, `@bitone/types`, `@bitone/shared`, `apps/api` (Express 5 `/health`), `apps/web` (React + Vite + Tailwind v4), `apps/mobile` (Expo SDK 58), and GitHub Actions CI.
- **Module 1: Platform Foundation** (`01-platform-foundation`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/01-platform-foundation/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/01-platform-foundation/MODULE_COMPLETION_REPORT.md)
  - Verified: Shared API contracts/schemas, Prisma + PostgreSQL lifecycle, API env/logger/errors/middleware/`/health/ready`/`/api/v1`/graceful shutdown, and Web & Mobile API clients, QueryClient defaults, ErrorBoundary, feedback states, and routing/navigation shells.

- **Module 2: Authentication & Identity** (`02-authentication-identity`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/02-authentication-identity/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/02-authentication-identity/MODULE_COMPLETION_REPORT.md)
  - Verified: Global `User`/`AuthSession`/`PasswordResetToken` schema & migration, `crypto.scrypt` hashing, JWT + rotating refresh tokens with reuse detection, `requireAuth`, CSRF/rate-limiting, forgot/reset password, and Web + Mobile auth UI & tests.
- **Module 3: Roles & Permissions** (`03-roles-permissions`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/03-roles-permissions/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/03-roles-permissions/MODULE_COMPLETION_REPORT.md)
  - Verified: Scope-typed `Permission`/`Role`/`RolePermission`/`UserRoleAssignment`/`AuthorizationAuditLog` schema & migration, shared permission registry (36 permissions), evaluation engine, `requirePermission` middleware, privilege-escalation & last-admin guards, Web & Mobile permission-aware UI & tests.
- **Module 4: Workspace Management** (`04-workspace-management`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/04-workspace-management/MODULE_COMPLETION_REPORT.md)
  - Verified: `Workspace`/`WorkspaceSettings`/`WorkspaceMembership`/`WorkspaceInvitation` schema & migration, `PS Core` seeder, `requireWorkspace` middleware, workspace/membership/invitation/switch APIs, Web & Mobile workspace UI, and PostgreSQL isolation tests.
- **Module 5: People & Groups** (`people-groups`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/people-groups/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/people-groups/MODULE_COMPLETION_REPORT.md)
  - Verified: `Group`/`GroupMembership`/`WorkspaceMembership` profile schema & migration, People Directory & Profile APIs, Groups & `GroupAccessPolicy` (`OD-5.1`–`OD-5.5`), Web & Mobile (`AppNavigator.tsx`, `OD-5.6`) UI, and PostgreSQL isolation tests.
- **Module 6: Responsibility Management** (`responsibility-management`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/responsibility-management/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/responsibility-management/MODULE_COMPLETION_REPORT.md)
  - Verified: `Responsibility`/`ResponsibilityAssignment` schema & migration (with partial unique indexes), shared contracts, scoped APIs (`workspace` & `group`), atomic transfer & member-removal/leave cleanup (`OD-6.1`–`OD-6.6`), Web & Mobile UI, and PostgreSQL isolation/concurrency tests.
- **Module 7: Project Management** (`project-management`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/project-management/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/project-management/MODULE_COMPLETION_REPORT.md)
  - Verified: `Project`/`ProjectMembership` schema & migrations (with `uq_active_project_member`), `project:manage_members` permission, lifecycle (`planned`/`active`/`on_hold`/`completed` + `archivedAt`), `ProjectAccessPolicy` (`OD-7.1`–`OD-7.6`), project-scoped responsibilities, Web & Mobile UI, and PostgreSQL isolation tests.
- **Module 8: Task Management** (`task-management`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/task-management/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/task-management/MODULE_COMPLETION_REPORT.md)
  - Verified: `Task`/`TaskAssignment`/`TaskComment` schema & migration (`uq_active_task_assignee`), 6-status lifecycle + `archivedAt` + 1-level subtasks, `TaskAccessPolicy` (`OD-8.1`–`OD-8.8`), member-removal cleanup hooks, Web & Mobile UI, and PostgreSQL isolation tests.
- **Module 9: Milestones & Calendar** (`milestones-calendar`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/milestones-calendar/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/milestones-calendar/MODULE_COMPLETION_REPORT.md)
  - Verified: `Milestone`/`CalendarEvent`/`Task.milestoneId` schema & migration, `milestone:*` and `calendar:*` RBAC permissions, dynamic task-based milestone progress & schedule warnings, unified `CalendarQueryService` (Workspace, Project, My Calendar), all-day half-open intervals & `WorkspaceSettings.timezone` DST helpers, Web & Mobile UI, and PostgreSQL isolation tests.
- **Module 10: Availability** (`availability`) — **COMPLETE**
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/availability/MODULE_COMPLETION_REPORT.md)
  - Verified: `AvailabilityScheduleSlot`/`AvailabilityException` schema & migration, `availability:read` & `availability:manage_own` RBAC permissions, weekly schedule & exception precedence evaluation (`unknown` for unconfigured schedules), private reason redaction, workspace availability calendar & task conflict warnings, Web & Mobile UI, and PostgreSQL isolation tests.
- **Module 11: Communication** (`communication`) — **COMPLETE**
  - Plan: [MODULE_IMPLEMENTATION_PLAN.md](../modules/communication/MODULE_IMPLEMENTATION_PLAN.md)
  - Report: [MODULE_COMPLETION_REPORT.md](../modules/communication/MODULE_COMPLETION_REPORT.md)
  - Verified: `CommunicationChannel`/`CommunicationChannelMember`/`CommunicationMessage`/`MessageReaction`/`MessageMention`/`MessageAttachment`/`ChannelReadState` schema & migration, 6 `communication:*` RBAC permissions, private channel/group/project `404` isolation, SSE real-time stream, Web & Mobile UI, and PostgreSQL+SSE integration tests.

### In-Progress Modules
- None.

### Pending Modules
| Module | Name | Status |
|---|---|---|
| 8 | Task Management | **Complete** |
| 9 | Milestones & Calendar | **Complete** |
| 10 | Availability | **Complete** |
| 11 | Communication | **Complete** |
| 12 | Surveys & Polls | Pending (Next to Plan) |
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

1. Obtain explicit user approval before planning/implementing **Module 12: Surveys & Polls**.
