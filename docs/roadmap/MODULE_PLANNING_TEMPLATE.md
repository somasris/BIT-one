# Module `<NN>`: `<Module Name>` — Detailed Implementation Plan

> **How to Use This Template:** Copy this template when preparing to implement the **next** module (`docs/modules/<nn>-<module-slug>/MODULE_PLAN.md` or equivalent planning artifact). Plan **one module at a time**, immediately before implementation begins. Do not pre-fill this template for future modules.

- **Module:** `<NN> — <Module Name>`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/*`)
- **Status:** `Draft / Ready for Review / Approved`
- **Prerequisites:** `<List verified prerequisite modules>`

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](MODULE_CATALOG.md)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](MODULE_DEPENDENCIES.md)
- **Summary:** `<Concise summary of what this module delivers and why it is needed at this stage>`

---

## 2. Objectives

- `<Objective 1>`
- `<Objective 2>`
- `<Objective 3>`

---

## 3. Scope and Out-of-Scope Functionality

### In Scope
- `<Explicitly included capability 1>`
- `<Explicitly included capability 2>`

### Out of Scope (Deferred)
- `<Explicitly excluded or future-module capability 1>`
- `<Explicitly excluded or future-module capability 2>`

---

## 4. User Roles and User Journeys

### Applicable Roles
- `<Role / Persona 1 (e.g., Workspace Member, In-Charge, Workspace Admin, Platform Admin)>`
- `<Role / Persona 2>`

### Key User Journeys
1. **Journey 1 — `<Title>`:** `<Step-by-step user flow across Web and Mobile>`
2. **Journey 2 — `<Title>`:** `<Step-by-step user flow across Web and Mobile>`

---

## 5. Functional Requirements

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-01` | `<Functional requirement description>` | Must | — |
| `FR-02` | `<Functional requirement description>` | Must | — |

---

## 6. Backend Architecture and APIs

- **Module Location:** `apps/api/src/modules/<module-name>/`
- **Layering:** `routes/controllers` -> `services` -> `repositories` (no business logic in controllers)
- **Shared Contracts (`packages/types`, `packages/shared`):** `<Schemas, DTOs, constants to add>`

### Planned Endpoints

| Method | Path | AuthN | AuthZ / Permission | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/...` | Required | `<Permission>` | `<Description>` |
| `POST` | `/api/v1/...` | Required | `<Permission>` | `<Description>` |

---

## 7. Web Application Requirements

- **Location:** `apps/web/src/...`
- **Routes / Pages:** `<List pages/routes>`
- **State & Data Fetching:** TanStack Query keys/hooks, Zustand client state (if needed), React Hook Form + Zod forms
- **Components:** `<Key views and shadcn/ui components>`

---

## 8. Mobile Application Requirements

- **Location:** `apps/mobile/src/...`
- **Screens / Navigation:** `<List screens and navigation flow>`
- **State & Data Fetching:** TanStack Query hooks, Zustand client state (if needed), React Hook Form + Zod forms
- **Platform Considerations:** `<iOS/Android layout, offline/loading behaviour, or Expo capabilities>`

---

## 9. Database Changes and Relationships

- **Prisma Schema Changes (`apps/api/prisma/schema.prisma`):**
  - `<New or updated models>`
  - `<Foreign keys and workspace_id scoping>`
  - `<Indexes and unique constraints>`
- **Migrations:** `<Migration name and data-backfill considerations, if any>`
- **Workspace Isolation Check:** `<Confirm every workspace-owned table carries workspace_id and composite indexes>`

---

## 10. Security and Permissions

- **Authentication:** `<Session/token requirements>`
- **Authorisation:** `<Required roles/permissions; confirm server-side enforcement>`
- **Workspace Isolation:** `<How WorkspaceContext is enforced in every repository query>`
- **Private Resource Protection:** `<Rules for private groups, projects, or channels, if applicable>`
- **In-Charge vs. Admin Separation:** `<Confirm In-Charge does not grant Admin privileges>`

---

## 11. Integrations with Other Modules

- **Consumes From:** `<Prerequisite modules/services used>`
- **Exposes To:** `<Events, service interfaces, or data exposed for downstream modules>`

---

## 12. Validation and Error Handling

- **Shared Zod Schemas:** `<Input validation rules in @bitone/shared>`
- **Domain & HTTP Errors:** `<Expected 400/401/403/404/409 error cases and standard error codes>`
- **Client Handling:** `<Form field errors, toast/banner feedback, empty & retry states on Web and Mobile>`

---

## 13. UI/UX Requirements

- **Web UX:** `<Responsive layout, accessibility, loading/empty/error states>`
- **Mobile UX:** `<Touch ergonomics, navigation parity, loading/empty/error states>`
- **Cross-Platform Consistency:** `<Terminology, status labels, and permission states aligned between Web and Mobile>`

---

## 14. Testing Strategy

- **Unit Tests (Vitest):** `<Shared schemas, service business logic, mobile helpers>`
- **API Integration Tests (Supertest):** `<Happy paths, validation errors, auth/permission denials, cross-workspace isolation negative tests>`
- **Web Component & E2E Tests (RTL + Playwright):** `<Component tests and end-to-end user journeys>`
- **Mobile Tests (Vitest + Expo Config):** `<Unit/component tests and expo config validation>`

---

## 15. Acceptance Criteria

- [ ] All functional requirements (`FR-*`) implemented across Backend, Web, and Mobile.
- [ ] All server-side permission and workspace-isolation tests pass (including negative cross-workspace tests).
- [ ] `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass cleanly.
- [ ] Relevant documentation and `PROJECT_STATUS.md` updated.

---

## 16. Risks and Open Decisions

| ID | Risk / Open Decision | Impact | Resolution Owner / Target |
|---|---|---|---|
| `OD-01` | `<Reference relevant DB-* or module-specific open item>` | `<High/Med/Low>` | `<Resolve before coding>` |

---

## 17. Documentation Updates

- [ ] Update [PROJECT_STATUS.md](../project/PROJECT_STATUS.md) when module starts and completes.
- [ ] Update [DATABASE_DECISIONS.md](../database/DATABASE_DECISIONS.md) or ADRs if any architectural/database decision is resolved.
- [ ] Create `docs/modules/<nn>-<module-slug>/MODULE_COMPLETION_REPORT.md` upon verification.

---

## 18. Implementation Plan

1. **Database & Shared Contracts:** `<Schema, migrations, @bitone/types, @bitone/shared>`
2. **Backend Module:** `<Repositories, services, controllers, routes, Supertest suite>`
3. **Web Implementation:** `<Queries, forms, pages, RTL/Playwright tests>`
4. **Mobile Implementation:** `<Queries, screens, forms, mobile tests>`
5. **Cross-Platform Verification:** `<Full monorepo checks and integration verification>`

---

## 19. Git Commit Plan

Follow Conventional Commits and commit each verified logical change separately (never blindly run `git add .`):

1. `feat(db): ...` (if schema/migration changes apply)
2. `feat(shared): ...`
3. `feat(api): ...`
4. `test(api): ...`
5. `feat(web): ...`
6. `feat(mobile): ...`
7. `docs(modules): add module <NN> completion report`
8. `docs(project): update project status for module <NN>`

---

## 20. Module Completion Checklist

- [ ] All planned commits created cleanly and verified.
- [ ] Full test suite, lint, typecheck, format check, and build passing.
- [ ] Security, authorisation, and workspace-isolation checks verified.
- [ ] `docs/modules/<nn>-<module-slug>/MODULE_COMPLETION_REPORT.md` completed with all 13 required sections.
- [ ] [PROJECT_STATUS.md](../project/PROJECT_STATUS.md) updated to mark Module `<NN>` **COMPLETE**.
