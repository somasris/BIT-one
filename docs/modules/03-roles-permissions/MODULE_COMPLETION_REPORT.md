# Module 3: Roles & Permissions — Completion Report

- **Module:** `03-roles-permissions`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Date:** 2026-12-03
- **Final Verification Status:** **COMPLETE** (Automated checks verified; live browser E2E and physical-device Expo Go testing noted under Known Limitations)

---

## 1. Objectives

Deliver a centralized, server-side RBAC and scope-aware authorization system for BITone across Database, Shared Packages, Backend, Web, and Mobile, while preserving Module 2 global `User` identity, keeping **In-Charge** (Module 6) distinct from **Admin** privileges, and deferring Module 4 `Workspace` / `WorkspaceMembership` models.

---

## 2. Authorization Architecture

Per the approved [MODULE_IMPLEMENTATION_PLAN.md](MODULE_IMPLEMENTATION_PLAN.md):
- **Scope-Typed Polymorphic Scope Model:** `Role` and `UserRoleAssignment` carry `scopeType` (`platform | workspace | group | project | task | channel`) and nullable `scopeId`, enabling Module 3 scope isolation and downward scope inheritance (`platform -> workspace -> group/project -> task`) without prematurely creating Module 4 tables.
- **Role Taxonomy:** 5 immutable baseline system roles (`platform_admin`, `workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer`) plus editable custom roles (`isSystem = false`).
- **Evaluation Rules:** Deny-by-default; additive permission union across active, non-expired, non-revoked role assignments; explicit `deny` overrides `allow`; no implicit role-to-role hierarchy.
- **Single-Query Loading:** `rbacRepository.findActiveUserAssignmentsWithPermissions` loads all active assignments, roles, and permissions in one query (avoiding N+1 queries) and caches the evaluated context on `req.authz`.

---

## 3. Database & Migration Changes

- Updated `apps/api/prisma/schema.prisma` with:
  - `Permission` (`permissions`)
  - `Role` (`roles`)
  - `RolePermission` (`role_permissions`)
  - `UserRoleAssignment` (`user_role_assignments`)
  - `AuthorizationAuditLog` (`authorization_audit_logs`)
- Applied Prisma migration `20261203125515_add_rbac_roles_permissions_audit` against PostgreSQL `bitone`, including partial unique indexes for nullable `scope_id` on `roles` and active `user_role_assignments`.
- Preserved `DB-001` through `DB-005` and `DB-007` as `OPEN`.

---

## 4. Permission Registry & Shared Contracts

- **`packages/types/src/index.ts`:** Added `PermissionScopeType`, `PermissionEffect`, `SystemRoleKey`, `PermissionKey`, `PermissionDefinition`, `PermissionDto`, `RoleSummaryDto`, `RolePermissionDto`, `RoleDetailDto`, `UserRoleAssignmentDto`, `EffectivePermissionsResponse`, and `AuthorizationAuditLogDto`.
- **`packages/shared/src/rbac.ts`:** Added canonical `PERMISSION_REGISTRY` (36 permissions in `<resource>:<action>` format across `user`, `role`, `permission`, `audit`, `workspace`, `group`, `responsibility`, `project`, `task`, `channel`, `message`, `admin`), `SCOPE_INHERITANCE_PARENTS`, `SYSTEM_ROLE_DEFINITIONS`, and Zod schemas (`createRoleSchema`, `updateRoleSchema`, `setRolePermissionsSchema`, `assignUserRoleSchema`, `roleQuerySchema`, `effectivePermissionsQuerySchema`, `auditLogQuerySchema`).

---

## 5. Backend Implementation

- `apps/api/src/modules/rbac/permission-evaluator.ts` — Pure evaluation engine (`evaluatePermissions`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `getUndelegatablePermissions`).
- `apps/api/src/modules/rbac/rbac.repository.ts` — Prisma repository with `$transaction` support for role creation and permission replacement.
- `apps/api/src/modules/rbac/rbac.seed.ts` — Idempotent `seedRbac` and `pnpm --filter @bitone/api seed:rbac` CLI script.
- `apps/api/src/middleware/require-permission.ts` — `requirePermission`, `requireAnyPermission`, `requireAllPermissions` middleware with `req.authz` caching and denial audit logging.
- `apps/api/src/modules/rbac/rbac.service.ts`, `rbac.controller.ts`, `rbac.routes.ts` — Mounted under `/api/v1`:
  - `GET /api/v1/permissions` (`permission:read`)
  - `GET /api/v1/roles`, `GET /api/v1/roles/:id` (`role:read`)
  - `POST /api/v1/roles` (`role:create`, escalation-checked)
  - `PATCH /api/v1/roles/:id` (`role:update`, blocks system roles)
  - `DELETE /api/v1/roles/:id` (`role:delete`, blocks system roles)
  - `PUT /api/v1/roles/:id/permissions` (`permission:assign`, escalation-checked)
  - `GET /api/v1/users/:userId/roles` (`role:read`)
  - `POST /api/v1/users/:userId/roles` (`role:assign`, escalation-checked)
  - `DELETE /api/v1/users/:userId/roles/:assignmentId` (`role:assign`, protects last `platform_admin`)
  - `GET /api/v1/authz/me` (`requireAuth`)
  - `GET /api/v1/authz/audit-logs` (`audit:read`)

---

## 6. Web & Mobile Implementation

- **Web (`apps/web/src/features/rbac/`):**
  - `api.ts` (`/api/v1` paths, `ApiSuccessResponse` envelope unwrapping, object body serialization), `hooks.ts` (`useEffectivePermissionsQuery`, `useHasPermission`, `useHasAnyPermission`, role & assignment mutations).
  - `components/Can.tsx` (`<Can>` and `<ForbiddenState>`).
  - Pages: `RolesPage.tsx` (`/roles`), `RoleDetailPage.tsx` (`/roles/:id` with role editing & category-grouped permissions), `PermissionsPage.tsx` (`/permissions` with search & category filter), `AssignmentsPage.tsx` (`/access/assignments`).
  - Updated `HomePage.tsx` and `AppRouter.tsx` with permission-aware navigation.
- **Mobile (`apps/mobile/src/features/rbac/`):**
  - `api.ts`, `hooks.ts` (`evaluateClientPermission`, `useMobileEffectivePermissionsQuery`, `useMobileHasPermission`, role/permission/assignment queries & mutations).
  - `components/Can.tsx` (`<MobileCan>` and `<MobileForbiddenState>`).
  - Screens: `RolesScreen.tsx`, `RoleDetailScreen.tsx` (with role editing, category-grouped permissions, and permission toggling), `PermissionsScreen.tsx` (with search & category filter), `AssignmentsScreen.tsx`.
  - Updated `HomeScreen.tsx` and `AppNavigator.tsx` with permission-aware navigation.

---

## 7. Security Controls Verified

- Deny-by-default (`401` when unauthenticated, `403` when authenticated without required permission).
- Privilege escalation prevention on role creation, permission assignment, and user-role assignment.
- System role immutability (`403` on update/delete of `isSystem` roles).
- Last `platform_admin` protection (`409` when attempting to revoke the final active holder).
- Cross-scope isolation between distinct `workspace` `scopeId` values.
- Authorization audit trail in `authorization_audit_logs` + structured logs.

---

## 8. Test Results

| Check | Scope | Result |
|---|---|---|
| `pnpm format:check` | Entire monorepo | **Passed** |
| `pnpm typecheck` | 7/7 Turborepo tasks | **Passed** |
| `pnpm lint` | 7/7 Turborepo tasks | **Passed** |
| `pnpm test` | 6/6 Turborepo tasks (`80` tests total: `@bitone/shared` 14, `@bitone/api` 40 including unit + real PostgreSQL integration tests, `@bitone/web` 17, `@bitone/mobile` 9) | **Passed** |
| `prisma validate` & `prisma migrate status` | PostgreSQL `bitone` (`3` migrations) | **Passed** |
| `pnpm --filter @bitone/api exec tsc -p tsconfig.json` | API TypeScript build | **Passed** |
| `pnpm --filter @bitone/web build` | Web Vite production bundle | **Passed** |
| `expo config --type public` & `npx expo-doctor` | Expo SDK 58 config (`20/20` checks) | **Passed** |
| `expo export --platform android` | Android Hermes bundle (`688` modules, `2.1MB` `.hbc`) | **Passed** |

---

## 9. Known Limitations

- **Live Browser E2E & Physical Device Expo Go:** `apps/web/e2e/rbac.spec.ts` and physical-device Expo Go manual walkthroughs were not executed against live dev servers in this automated run; all unit, PostgreSQL integration, Web RTL, build, and Expo export checks passed.
- **Windows `prisma generate` DLL lock:** As in Module 2, `prisma generate` encounters an `EPERM` DLL rename lock on `query_engine-windows.dll.node` when an external host Node process holds the DLL, while Prisma client types and JS outputs update normally.

---

## 10. Commit Hashes

- `65cffe4` — `docs(modules): approve module 3 roles and permissions implementation plan`
- `3edaa6a` — `feat(db): add module 3 roles, permissions, assignments, and audit log models`
- `42fc827` — `feat(shared): add permission registry, rbac types, and zod schemas`
- `0ec2c93` — `feat(api): implement permission evaluation engine, middleware, and rbac seeder`
- `b77c012` — `feat(api): add role management, assignment, and audit endpoints with integration tests`
- `713e3fc` — `feat(web): implement permission-aware navigation, role management UI, and tests`
- `bfae88a` — `feat(mobile): implement permission-aware navigation, role screens, and tests`
- `800ffd6` — `style(rbac): format module 3 files with prettier`
- `b4a83f3` — `docs(modules): add module 3 completion report and update project status`
- `07cb890` — `fix(web): prefix rbac endpoints with /api/v1, unwrap envelopes, and fix body serialization`
- `2515c88` — `feat(web): add permission registry page, role editing, and category grouping`
- `140f9e1` — `feat(mobile): add permission registry, role edit/permissions, and assignments screens`
- `efe4915` — `style(rbac): format updated web and mobile rbac files`

---

## 11. Final Completion Status

**Module 3 — Roles & Permissions: COMPLETE** (awaiting explicit user approval before starting Module 4).
