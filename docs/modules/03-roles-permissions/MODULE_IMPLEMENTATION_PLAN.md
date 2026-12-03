# Module `03`: `Roles & Permissions` — Detailed Implementation Plan

- **Module:** `03 — Roles & Permissions`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Approved (2026-12-03) — Ready for Implementation`
- **Prerequisites:**
  - Module 0: Project Foundation (`COMPLETE`)
  - Module 1: Platform Foundation (`COMPLETE`)
  - Module 2: Authentication & Identity (`COMPLETE`)

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Database Decisions Reference:** [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md)
- **Summary:** Module 3 establishes BITone's centralized, server-side authorization (RBAC + scope/resource-aware permission evaluation) framework across Backend, Database, Shared Packages, Web, and Mobile. It cleanly separates *who* a user is (Module 2 `requireAuth` -> `req.auth`) from *what* they are allowed to do, enforces deny-by-default access control, prevents privilege escalation, and provides a reusable permission engine and UI capability primitives for Modules 4–17 without prematurely implementing Module 4's `Workspace` or `WorkspaceMembership` models.

---

## 2. Objectives

1. **Role Management:** Create, list, view, update, and archive/delete roles within approved scope rules.
2. **Permission Registry:** Centralize canonical permission definitions in `@bitone/shared` / `@bitone/types` so Backend, Web, and Mobile share a single source of truth.
3. **Role-Permission Mapping:** Assign and revoke permissions on roles atomically with delegation/escalation checks.
4. **User-Role Assignment:** Assign and revoke roles for users within approved scope boundaries, preserving global `User` identity.
5. **Permission Evaluation Engine:** Evaluate effective permissions server-side with deny-by-default semantics, avoiding N+1 queries.
6. **Resource-Level & Scope-Based Permissions:** Support extensible scope types (`platform`, `workspace`, `group`, `project`, `task`, `channel`) and resource-ownership / scope-membership checks.
7. **Permission Inheritance Rules:** Define deterministic, auditable inheritance and conflict resolution rules across scopes/roles.
8. **Backend Authorization Middleware:** Provide reusable Express middleware (`requirePermission`, `requireAnyPermission`, `requireScopePermission`) and service-level authorization helpers.
9. **Permission-Aware Web UI:** Role & permission management pages, permission-aware navigation, action gating, reusable hooks/components, and `401`/`403` states.
10. **Permission-Aware Mobile UI:** Permission-aware navigation, screens/actions, reusable hooks, and `401`/`403` states matching Web semantics.
11. **Permission Auditing:** Record security-relevant authorization events (role changes, permission grants/revokes, user-role assignments, and authorization denials).
12. **Future Module Compatibility:** Keep **In-Charge** (Module 6) strictly distinct from **Admin** privileges and keep `DB-001` through `DB-005` and `DB-007` OPEN.

---

## 3. Architectural Principles & Constraints

- **Authentication vs. Authorization:** `requireAuth` (Module 2) sets `req.auth = { userId, sessionId, email }`. Never treat `req.auth` as authorization. Every protected operation must pass an explicit authorization check.
- **Global Identity vs. Workspace Identity:** `User` remains a global identity table (`users`). Do **not** merge `User` and `WorkspaceMembership`, and do **not** add `Workspace` or `WorkspaceMembership` tables in Module 3 (deferred to Module 4).
- **Responsibilities vs. Roles:** An `In-Charge` responsibility (Module 6) is an operational authority construct and must **never** implicitly grant `Admin` privileges. The evaluation engine will expose an extensible `PermissionSubjectContext` / resolver hook for future responsibility-based grants without implementing Module 6.
- **Database Governance:** Preserve `DB-001` through `DB-005` and `DB-007` as `OPEN`. Do not enable PostgreSQL RLS (`DB-003`) in Module 3.

---

## 4. Approved Architectural Decisions

> **Approved on 2026-12-03:** All five architectural decisions below have been explicitly approved by the project owner:
> 1. **Role & Assignment Scope Model:** Option A — Scope-typed polymorphic reference (`scopeType` + nullable `scopeId` on `Role` and `UserRoleAssignment`, with no premature `Workspace` or `WorkspaceMembership` tables).
> 2. **Initial Role Taxonomy & Custom Roles:** Option A — Fixed immutable baseline system roles (`platform_admin`, `workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer`) plus editable custom roles.
> 3. **Permission Inheritance & Conflict Resolution:** Option A — Additive permission union + scope hierarchy inheritance + optional explicit `deny` override (no implicit role-to-role hierarchy).
> 4. **Permission Auditing Storage:** Option A — Dedicated `authorization_audit_logs` PostgreSQL table + structured Pino security logs.
> 5. **Initial Admin Bootstrap:** Option A — Idempotent RBAC seed/bootstrap CLI script (`seed:rbac`) for permission registry, system roles, and optional bootstrap `platform_admin`.

### Decision 1: Role & Assignment Scope Model (Pre-Module 4)
Because `Workspace` and `WorkspaceMembership` belong to Module 4 and must not be prematurely created in Module 3, how should `Role` and `UserRoleAssignment` represent scope in Module 3?

- **Option A (Recommended — Scope-Typed Polymorphic Scope Reference):**
  - `Role` has `scopeType` (`'platform' | 'workspace' | 'group' | 'project'`, etc.) and nullable `scopeId` (`UUID?`, null for global/system role templates).
  - `UserRoleAssignment` has `userId`, `roleId`, `scopeType` (default `'platform'`), and nullable `scopeId` (`UUID?`, null for platform scope; populated with `workspaceId` / `groupId` / `projectId` in Modules 4–7).
  - *Pros:* Satisfies Module 3 scope-based & resource-level permissions now, requires zero breaking schema rewrites when Module 4 adds `Workspace`, and never creates `WorkspaceMembership` prematurely.
  - *Cons:* `scopeId` is a typed UUID without a database FK until/unless Module 4+ adds workspace-specific join tables or FKs.
- **Option B (Platform-Only Tables in Module 3, Workspace Tables in Module 4):**
  - `Role` and `UserRoleAssignment` in Module 3 are strictly platform-level (no `scopeType`/`scopeId` columns in DB; scope engine exists only in TypeScript interfaces).
  - *Pros:* Simplest initial tables.
  - *Cons:* Requires additional DB migration and refactoring in Module 4 to support workspace-scoped roles.

### Decision 2: Initial Role Taxonomy & Custom Roles (`MODULE_CATALOG.md` Open Item)
- **Option A (Recommended — Fixed Baseline System Roles + Custom Roles):**
  - Seed immutable baseline system roles (`isSystem = true`):
    - `platform_admin` (platform-wide administration)
    - `workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer` (workspace-scoped templates ready for Module 4)
  - Allow authorized admins (`role:create`, `role:update`) to create and customize non-system roles (`isSystem = false`) and assign permissions they themselves hold (preventing privilege escalation).
- **Option B (Fixed Baseline Roles Only in v1):**
  - Only seeded system roles exist; role creation/editing endpoints are omitted or read-only.

### Decision 3: Permission Inheritance & Conflict Resolution
- **Option A (Recommended — Additive Permission Union + Scope Hierarchy + Optional Explicit Deny):**
  - A user's effective permissions for `(scopeType, scopeId)` are the union of permissions from all active `UserRoleAssignment`s matching that scope **plus** inherited parent scopes (e.g., `platform` -> `workspace` -> `group` / `project` -> `task`), where `platform` permissions do **not** automatically bypass workspace isolation unless explicitly marked as cross-workspace/platform-admin.
  - No implicit role-to-role hierarchy (e.g., `Admin` does not magically inherit `Member` unless those permissions are mapped in `RolePermission`), keeping grants explicit and auditable.
  - Support optional `effect: 'allow' | 'deny'` (default `'allow'`), where an explicit `deny` overrides `allow`.
- **Option B (Flat Additive-Only `allow` Permissions):**
  - Purely additive `allow` grants with no `deny` override and no scope inheritance.

### Decision 4: Permission Auditing Storage in Module 3
Module 14 is `Activity & Audit` (`AuditLogs`), but Module 3 requires **Permission Auditing**.
- **Option A (Recommended — Dedicated `authorization_audit_logs` Table + Structured Pino Logs):**
  - Create a lightweight, append-only `AuthorizationAuditLog` (`authorization_audit_logs`) table in Module 3 recording `actorUserId`, `action`, `targetType`, `targetId`, `scopeType`, `scopeId`, `metadata` (JSONB), `ipAddress`, `requestId`, and `createdAt`, alongside structured Pino security logs.
- **Option B (Structured Pino Logs Only in Module 3):**
  - Emit structured Pino audit events only, deferring DB persistence to Module 14 (`AuditLogs`).

### Decision 5: Initial Bootstrap of Admin Access
With deny-by-default enabled and no automatic admin assignment on registration:
- **Option A (Recommended — Idempotent CLI / Seed Script + First-Admin Bootstrap):**
  - Provide a dedicated `pnpm --filter @bitone/api seed:rbac` script (and test helper) that seeds the Permission Registry and baseline System Roles, and optionally assigns `platform_admin` to a designated bootstrap email via env/CLI argument.

---

## 5. Planned Data Model (Pending Decision Approval)

*(Assuming Option A above; exact fields will be finalized upon user sign-off.)*

- **`Permission` (`permissions`):**
  - `id` (UUID PK), `key` (unique string, e.g. `role:read`), `resource` (string), `action` (string), `description` (string), `scopeTypes` (string[] / JSON), `isSystem` (boolean, default `true`), `createdAt`, `updatedAt`.
- **`Role` (`roles`):**
  - `id` (UUID PK), `key` (string), `name` (string), `description` (string?), `scopeType` (string), `scopeId` (UUID?), `isSystem` (boolean, default `false`), `isActive` (boolean, default `true`), `createdAt`, `updatedAt`.
  - Unique constraint on `(scopeType, scopeId, key)` (or partial unique index for null `scopeId`).
- **`RolePermission` (`role_permissions`):**
  - `id` (UUID PK), `roleId` (FK -> `roles.id`, Cascade), `permissionId` (FK -> `permissions.id`, Cascade), `effect` (`'allow' | 'deny'`, default `'allow'`), `createdAt`.
  - Unique constraint on `(roleId, permissionId)`.
- **`UserRoleAssignment` (`user_role_assignments`):**
  - `id` (UUID PK), `userId` (FK -> `users.id`, Cascade), `roleId` (FK -> `roles.id`, Cascade), `scopeType` (string), `scopeId` (UUID?), `assignedByUserId` (FK -> `users.id`, SetNull), `expiresAt` (Timestamptz?), `revokedAt` (Timestamptz?), `createdAt`, `updatedAt`.
  - Indexes on `(userId, revokedAt)`, `(scopeType, scopeId)`, `(roleId)`.
- **`AuthorizationAuditLog` (`authorization_audit_logs`)** *(if Decision 4 Option A approved)*:
  - `id` (UUID PK), `actorUserId` (UUID?), `action` (string), `targetType` (string), `targetId` (string?), `scopeType` (string?), `scopeId` (UUID?), `outcome` (`'allowed' | 'denied' | 'mutated'`), `metadata` (Json?), `requestId` (string?), `createdAt` (Timestamptz).

---

## 6. Permission Registry & Naming Convention

Canonical format: `<resource>:<action>` (lowercase, colon-separated).

Initial & future-ready domains:
- **Users:** `user:read`, `user:update`, `user:deactivate`
- **Roles:** `role:read`, `role:create`, `role:update`, `role:delete`, `role:assign`
- **Permissions:** `permission:read`, `permission:assign`
- **Audit:** `audit:read`
- **Reserved Future-Module Domains (registered in registry metadata or ready for Modules 4–17):**
  - `workspace:*` (Module 4)
  - `group:*` (Module 5)
  - `responsibility:*` (Module 6)
  - `project:*` (Module 7)
  - `task:*` (Module 8)
  - `channel:*` / `message:*` (Module 11)
  - `admin:*` (Module 17)

---

## 7. Backend Architecture & APIs

- **Module Location:** `apps/api/src/modules/rbac/` (or `authorization/` + `roles/`)
- **Layering:** `routes` -> `controller` -> `service` -> `repository`
- **Middleware (`apps/api/src/middleware/require-permission.ts`):**
  - `requirePermission(permissionKey, scopeResolver?)`
  - `requireAnyPermission(permissionKeys, scopeResolver?)`
  - `requireAllPermissions(permissionKeys, scopeResolver?)`
  - Attaches resolved authorization context to `req.authz` (effective permissions & active assignments for the request scope) so handlers do not re-query.
- **Planned Endpoints (`/api/v1`):**
  - `GET /api/v1/permissions` — List registered permissions (`requireAuth`, `permission:read`)
  - `GET /api/v1/roles` — List roles (`requireAuth`, `role:read`)
  - `GET /api/v1/roles/:id` — Get role details + mapped permissions (`requireAuth`, `role:read`)
  - `POST /api/v1/roles` — Create custom role (`requireAuth`, `role:create`)
  - `PATCH /api/v1/roles/:id` — Update role metadata (`requireAuth`, `role:update`)
  - `DELETE /api/v1/roles/:id` — Delete/deactivate custom role (`requireAuth`, `role:delete`)
  - `PUT /api/v1/roles/:id/permissions` — Replace/update role permissions (`requireAuth`, `permission:assign`, escalation-checked)
  - `GET /api/v1/users/:userId/roles` — List user's role assignments (`requireAuth`, `role:read` or self-read)
  - `POST /api/v1/users/:userId/roles` — Assign role to user (`requireAuth`, `role:assign`, escalation-checked)
  - `DELETE /api/v1/users/:userId/roles/:assignmentId` — Revoke user role assignment (`requireAuth`, `role:assign`)
  - `GET /api/v1/authz/me` — Get current user's effective permissions & role assignments (`requireAuth`)
  - `GET /api/v1/authz/audit-logs` — List authorization audit logs (`requireAuth`, `audit:read`)

---

## 8. Shared Contracts (`@bitone/types`, `@bitone/shared`)

- **`packages/types`:** `PermissionKey`, `PermissionScopeType`, `PermissionEffect`, `PermissionDefinition`, `RoleDto`, `RoleDetailDto`, `UserRoleAssignmentDto`, `EffectivePermissionsResponse`, `AuthorizationAuditLogDto`.
- **`packages/shared`:** Canonical `PERMISSION_REGISTRY` constant/map, `SYSTEM_ROLE_KEYS`, and Zod schemas (`createRoleSchema`, `updateRoleSchema`, `setRolePermissionsSchema`, `assignUserRoleSchema`, `roleQuerySchema`).

---

## 9. Web & Mobile Requirements

- **Web (`apps/web`):**
  - `usePermissions()` / `useHasPermission(permission, scope?)` hook + `<Can permission="..." fallback={...}>` component.
  - Permission-aware navigation in authenticated shell (`Roles & Permissions` nav item visible only if `role:read` / `permission:read`).
  - Pages: `/roles` (list & create), `/roles/:id` (details & permission matrix editor), `/access/assignments` (user-role assignment UI), `/403` / `ForbiddenState` component.
- **Mobile (`apps/mobile`):**
  - `useMobilePermissions()` / `useHasPermission()` hook + `<Can>` component.
  - Permission-aware navigation & actions in `HomeScreen` / `AccountScreen`.
  - Screens: `RolesListScreen`, `RoleDetailScreen` (read/manage where permitted), `AccessForbiddenState`.
  - Preserve `expo-secure-store`, Expo Go compatibility, and dynamic `EXPO_PUBLIC_API_URL` / `hostUri` config.

---

## 10. Security Controls

- Deny-by-default on all protected routes.
- Privilege escalation prevention:
  - A user cannot create/update a role with permissions they do not possess.
  - A user cannot assign a role containing permissions they do not possess.
  - System roles (`isSystem: true`) cannot be deleted or have their core key mutated.
  - Prevent removing the last active `platform_admin` assignment.
- Single-query / batched permission loading (no N+1 queries per request).
- Consistent `401 UNAUTHORIZED` (unauthenticated) vs `403 FORBIDDEN` (authenticated, lacks permission) responses without leaking internal policy details.

---

## 11. Testing Strategy

- **Shared:** Unit tests for permission registry uniqueness, naming format, and Zod schemas.
- **Backend:** Unit tests for permission evaluation engine (deny-by-default, inheritance, deny override, escalation prevention) + Supertest + real PostgreSQL integration tests for all role/permission/assignment endpoints, `401`/`403` enforcement, and cross-scope isolation.
- **Web:** Vitest + RTL tests for `Can` / `useHasPermission`, role list/detail/assignment pages, forbidden states, and Playwright E2E spec.
- **Mobile:** Vitest tests for permission hooks/screens, `expo config --type public`, `expo-doctor`, and `expo export --platform android`.

---

## 12. Implementation Sequence

1. **Approve Architectural Decisions (Section 4)** — Confirm Decisions 1–5 with user.
2. **Database Schema & Migration** — Add Module 3 models to `apps/api/prisma/schema.prisma`, run `prisma migrate dev`, verify PostgreSQL.
3. **Shared Contracts** — Update `@bitone/types` and `@bitone/shared` with permission registry, DTOs, and Zod schemas + tests.
4. **Backend Evaluation Engine & Middleware** — Implement repository, permission evaluator, `requirePermission` middleware, and seed script + unit tests.
5. **Backend Role & Assignment APIs** — Implement controllers, services, routes, audit logging, and real PostgreSQL integration tests.
6. **Web Implementation** — Implement permission hooks/components, navigation gating, role & assignment pages, and RTL/Playwright tests.
7. **Mobile Implementation** — Implement permission hooks/components, navigation gating, role screens, and Vitest + Expo checks.
8. **Full Verification & Documentation** — Run `format:check`, `typecheck`, `lint`, `test`, `build`, Prisma & Expo checks, and write `MODULE_COMPLETION_REPORT.md`.
