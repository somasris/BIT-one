# Module 04: Workspace Management — Detailed Implementation Plan

- **Module:** `04 — Workspace Management`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Draft — Pending Architectural & Database Decision Approval`
- **Prerequisites:** Module 0 (`Project Foundation`), Module 1 (`Platform Foundation`), Module 2 (`Authentication & Identity`), Module 3 (`Roles & Permissions`)
- **Last Verified Code Commit:** `b768d8a` (`feat(api): support bootstrap admin user creation in rbac seeder and env reference`)

---

## 1. Repository Baseline

Inspection of the actual repository state on branch `master` (ahead of `origin/master` by 2 commits):

- **Uncommitted working-tree state:** `apps/api/.env.example` has an unstaged modification (preserved untouched).
- **Completed Modules:**
  - **Module 0:** `pnpm` + Turborepo monorepo (`@bitone/config`, `@bitone/types`, `@bitone/shared`, `apps/api`, `apps/web`, `apps/mobile`), ESLint, Prettier, TypeScript, Vitest, GitHub Actions CI.
  - **Module 1:** Shared API envelope/error contracts (`ApiSuccessResponse<T>`, `ApiErrorResponse`, `PaginatedResponse<T>`, `ERROR_CODES`), Prisma + PostgreSQL lifecycle (`apps/api/src/lib/prisma.ts`), Zod `validateRequest` middleware, `AppError` hierarchy, Pino logger, `/health` & `/health/ready`, `/api/v1`, Web/Mobile `api-client`, `QueryClient`, `ErrorBoundary`, `FeedbackStates`.
  - **Module 2:** Global `User`, `AuthSession`, `PasswordResetToken` models (`apps/api/prisma/schema.prisma`), `crypto.scrypt` password hashing, JWT access tokens (`15m`) + rotating SHA-256 refresh tokens (`30d`) with reuse-family revocation, `requireAuth` middleware (`req.auth`), CSRF origin check, rate limiting, dev/test `EmailSender` (`apps/api/src/lib/email.ts`), and Web/Mobile auth pages/screens.
  - **Module 3:** `Permission`, `Role`, `RolePermission`, `UserRoleAssignment`, `AuthorizationAuditLog` models, 36 canonical permissions in `PERMISSION_REGISTRY` (`packages/shared/src/rbac.ts`), 5 system roles (`platform_admin`, `workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer`), `evaluatePermissions` engine (`apps/api/src/modules/rbac/permission-evaluator.ts`), `requirePermission` / `requireAnyPermission` / `requireAllPermissions` middleware with `scopeResolver`, privilege-escalation & last-admin guards, `seedRbac`, and Web/Mobile permission-aware UI (`Can` / `MobileCan`).

---

## 2. Existing Architecture

### 2.1 Backend (`apps/api`)
- **Layering:** `routes` -> `controllers` -> `services` -> `repositories` -> Prisma (`prisma`).
- **AuthN & AuthZ Pipeline:**
  - `requireAuth` validates JWT Bearer or `HttpOnly` cookie, verifies `AuthSession` is active/unrevoked/unexpired and `User.isActive`, and attaches `req.auth: AuthenticatedIdentity` (`{ userId, sessionId, email }`).
  - `requirePermission(key, { scopeResolver })` evaluates `UserRoleAssignment` rows for `req.auth.userId` against `EvaluationScopeTarget` (`{ scopeType, scopeId, parentScopes? }`).
  - `SCOPE_INHERITANCE_PARENTS` already models `workspace: ['platform']`, meaning `platform_admin` (`scopeType: 'platform'`, `scopeId: null`) inherits into workspace scopes unless explicitly denied, while workspace-scoped roles (`scopeType: 'workspace'`, `scopeId: workspaceId`) apply only to that specific workspace.
  - `packages/types/src/index.ts` already defines `WorkspaceContext` (`{ workspaceId, userId, membershipId }`) as a placeholder for Module 4.
  - `PERMISSION_REGISTRY` already defines `workspace:read`, `workspace:create`, `workspace:update`, `workspace:delete`, and `workspace:manage_members`.

### 2.2 Web (`apps/web`)
- **Routing:** `apps/web/src/routes/AppRouter.tsx` currently uses a **custom lightweight `window.location.pathname` + `window.history.pushState` + `popstate` router** (`react-router-dom` is **not** installed in `apps/web/package.json`).
- **State & Data:** `useAuthStore` (Zustand) holds `user` and `isHydrated`; `api-client.ts` holds in-memory `accessToken` + cookie refresh; TanStack Query (`@tanstack/react-query`) manages server state (`useEffectivePermissionsQuery`).

### 2.3 Mobile (`apps/mobile`)
- **Navigation:** `apps/mobile/src/navigation/AppNavigator.tsx` currently uses a **custom React state-based navigator** (`unauthRoute` / `authRoute` via `useState`, `expo-router` is **not** installed in `apps/mobile/package.json`).
- **State & Data:** `useMobileAuthStore` (Zustand) + `expo-secure-store` for refresh tokens + TanStack Query.

> **Architecture Note:** Module 4 Web and Mobile plans below follow the **actual** `AppRouter.tsx` and `AppNavigator.tsx` patterns currently in the repository. Adopting `react-router-dom` or `expo-router` is a separate UI-infrastructure decision if desired before or during implementation.

---

## 3. Approved Scope

### In Scope
1. **Workspace Management:**
   - Workspace creation (including initial **PS Core** workspace provisioning/seeding).
   - Workspace profile & details (name, slug, description, status).
   - Workspace editing & workspace settings (`WorkspaceSettings` 1:1 configuration).
   - Workspace activation and deactivation / archival lifecycle (subject to `DB-004`).
2. **Workspace Membership:**
   - `WorkspaceMembership` records linking global `User` to `Workspace`.
   - Adding and managing members (status updates, removal).
   - Membership status (`active`, `suspended`, `removed` / `left`).
   - Joining (via invitation) and leaving workspaces (with last-owner guardrail).
   - Membership lifecycle & server-side validation on every workspace-scoped request.
3. **Workspace Invitations:**
   - Invite users by email (with target workspace role assignment).
   - Create, list, resend, and revoke invitations.
   - Accept and reject invitations (handling both existing users and newly registered/logged-in users matching the invited email).
   - Invitation expiration (`expiresAt`) and single-use cryptographic token hashing (`SHA-256`).
   - Duplicate pending invitation prevention and invalid/expired/revoked invitation handling.
4. **Workspace Switching:**
   - List workspaces accessible to the authenticated user (`GET /api/v1/workspaces`).
   - Switch active workspace and persist/resolve active workspace context across Web and Mobile.
   - Handle users with zero workspace memberships (empty/onboarding/create-or-accept-invite state).
   - Prevent unauthorized workspace switching (server-side membership check + client cache isolation).
5. **Workspace Isolation:**
   - Enforce strict workspace-level data isolation per [TENANT_ISOLATION_STRATEGY.md](../../database/TENANT_ISOLATION_STRATEGY.md).
   - Validate active `WorkspaceMembership` on every workspace-scoped operation via `requireWorkspace` middleware.
   - Never trust client-provided `workspaceId` in request bodies/queries without server-side verification.
   - Preserve global `User` identity separately from `WorkspaceMembership`.

### Out of Scope (Deferred)
- **Module 5 (`People & Groups`):** Workspace member directory profiles beyond membership basics, `Group`, `GroupMembership`, and public/private group visibility.
- **Module 6 (`Responsibility Management`):** Operational `In-Charge` assignments (distinct from workspace roles/admin privileges).
- **Module 14 (`Activity & Audit`):** Full workspace activity feed UI (Module 4 records security/membership audit events via `AuthorizationAuditLog` or workspace audit trail).
- **DB-007:** Dedicated per-enterprise-workspace database routing.

---

## 4. Database Design Proposal

> **Governance:** No Prisma schema changes or migrations will be created until the open decisions in **Section 12** (`DB-001`, `DB-002`, `DB-003`, `DB-004`) are explicitly approved.

### 4.1 Proposed Models (`apps/api/prisma/schema.prisma`)

1. **`Workspace` (`workspaces`):**
   - `id` (`UUID`, PK)
   - `name` (`String`, required)
   - `slug` (`String`, `@unique`, lowercase URL-safe identifier)
   - `description` (`String?`)
   - `status` (`String`, default `"active"` — e.g., `active`, `inactive`, `archived` per `DB-004`)
   - `createdByUserId` (`UUID?`, FK -> `users.id`, `onDelete: SetNull`)
   - `deactivatedAt` (`DateTime?`, `@db.Timestamptz`)
   - `deletedAt` (`DateTime?`, `@db.Timestamptz`, if soft-delete approved under `DB-004`)
   - `createdAt`, `updatedAt` (`@db.Timestamptz`)
   - Indexes: `@@index([status])`, `@@index([createdAt])`

2. **`WorkspaceSettings` (`workspace_settings`):**
   - `id` (`UUID`, PK)
   - `workspaceId` (`UUID`, `@unique`, FK -> `workspaces.id`, `onDelete: Cascade`)
   - `timezone` (`String`, default `"UTC"`)
   - `defaultMemberRoleKey` (`String`, default `"workspace_member"`)
   - `allowMemberInvites` (`Boolean`, default `false`)
   - `metadata` (`Json?` for extensible non-sensitive preferences)
   - `createdAt`, `updatedAt` (`@db.Timestamptz`)

3. **`WorkspaceMembership` (`workspace_memberships`):**
   - `id` (`UUID`, PK)
   - `workspaceId` (`UUID`, FK -> `workspaces.id`, `onDelete: Cascade`)
   - `userId` (`UUID`, FK -> `users.id`, `onDelete: Cascade`)
   - `status` (`String`, default `"active"` — e.g., `active`, `suspended`, `left`, `removed`)
   - `isOwner` (`Boolean`, default `false` — or driven by `workspace_owner` role assignment; see `DB-002` & Section 5.4)
   - `joinedAt` (`DateTime`, default `now()`, `@db.Timestamptz`)
   - `deactivatedAt` (`DateTime?`, `@db.Timestamptz`)
   - `createdAt`, `updatedAt` (`@db.Timestamptz`)
   - Constraints:
     - `@@unique([workspaceId, userId])` (one membership record per user per workspace; reactivation updates existing row or enforces partial unique active index depending on `DB-001`)
     - `@@unique([workspaceId, id])` (enables composite FKs `(workspace_id, membership_id)` in Module 5+)
     - `@@index([workspaceId, status])`, `@@index([userId, status])`

4. **`WorkspaceInvitation` (`workspace_invitations`):**
   - `id` (`UUID`, PK)
   - `workspaceId` (`UUID`, FK -> `workspaces.id`, `onDelete: Cascade`)
   - `email` (`String` — normalized lowercase)
   - `tokenHash` (`String`, `@unique` — SHA-256 of opaque random token; raw token never stored)
   - `roleId` (`UUID`, FK -> `roles.id`, `onDelete: Restrict` — target workspace role to assign on acceptance)
   - `invitedByUserId` (`UUID?`, FK -> `users.id`, `onDelete: SetNull`)
   - `status` (`String`, default `"pending"` — `pending`, `accepted`, `rejected`, `revoked`, `expired`)
   - `expiresAt` (`DateTime`, `@db.Timestamptz`)
   - `acceptedByUserId` (`UUID?`, FK -> `users.id`, `onDelete: SetNull`)
   - `respondedAt` (`DateTime?`, `@db.Timestamptz`)
   - `revokedAt` (`DateTime?`, `@db.Timestamptz`)
   - `createdAt`, `updatedAt` (`@db.Timestamptz`)
   - Constraints:
     - Partial unique index in SQL migration: `CREATE UNIQUE INDEX uq_workspace_invitations_pending ON workspace_invitations (workspace_id, email) WHERE status = 'pending';` (prevents duplicate active pending invites while allowing re-invites after expiry/revocation/rejection).
     - `@@index([workspaceId, status])`, `@@index([email, status])`, `@@index([expiresAt])`

5. **Integration with Module 3 (`Role` & `UserRoleAssignment`):**
   - No breaking change to `Role` or `UserRoleAssignment`.
   - Workspace-level role assignments use `scopeType = 'workspace'` and `scopeId = workspace.id`.
   - When a workspace is created, the creator receives:
     - An active `WorkspaceMembership` in that workspace, AND
     - A `UserRoleAssignment` for `workspace_owner` (`scopeType: 'workspace'`, `scopeId: workspace.id`).
   - When a member's `WorkspaceMembership` is suspended/removed/left, their workspace-scoped `UserRoleAssignment` rows (`scopeType: 'workspace'`, `scopeId: workspace.id`) are revoked in the same transaction.

---

## 5. Backend Implementation

- **Module Location:** `apps/api/src/modules/workspace/`
  - `workspace.routes.ts`
  - `workspace.controller.ts`
  - `workspace.service.ts`
  - `workspace.repository.ts`
  - `invitation.service.ts` (or cohesive sub-service)
  - `workspace.seed.ts` (idempotent `PS Core` initial workspace provisioning)
- **Middleware (`apps/api/src/middleware/require-workspace.ts`):**
  - Runs after `requireAuth` on all `/api/v1/workspaces/:workspaceId/...` routes.
  - Validates `:workspaceId` UUID format.
  - Queries `Workspace` + `WorkspaceMembership` for `(workspaceId, req.auth.userId)`.
  - Verifies workspace exists and is `active` (unless an explicit lifecycle/admin route allows `inactive` for reactivation by owner/platform_admin).
  - Verifies membership exists and `status === 'active'`.
  - Attaches immutable `req.workspace: WorkspaceContext` (`{ workspaceId, userId, membershipId }`) to `Express.Request`.
  - Rejects non-members or inactive memberships with `403 Forbidden` (or `404` where existence leakage must be avoided) and logs security denial.

### 5.1 Planned API Endpoints

#### Global / User-Scoped Workspace & Invitation Endpoints (Require `requireAuth`)
| Method | Path | AuthZ | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/workspaces` | Authenticated user | List workspaces where user has active membership (or all if `platform_admin` with query flag) |
| `POST` | `/api/v1/workspaces` | `workspace:create` (or authenticated user per product rule) | Create a new workspace + default settings + creator's active membership + `workspace_owner` role assignment |
| `POST` | `/api/v1/workspaces/switch` | Active membership in target `workspaceId` | Validate target workspace access and return verified `WorkspaceContext` + effective workspace permissions |
| `GET` | `/api/v1/invitations/me` | Authenticated user | List pending invitations addressed to the authenticated user's verified/registered email |
| `POST` | `/api/v1/invitations/:token/accept` | Authenticated user (email match) | Accept invitation, create/reactivate `WorkspaceMembership`, assign target role, mark invitation `accepted` |
| `POST` | `/api/v1/invitations/:token/reject` | Authenticated user (email match) | Reject pending invitation (`status = 'rejected'`) |

#### Workspace-Scoped Endpoints (Require `requireAuth` + `requireWorkspace`)
| Method | Path | Permission (`scopeType: 'workspace'`) | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/workspaces/:workspaceId` | `workspace:read` | Get workspace profile & details |
| `PATCH` | `/api/v1/workspaces/:workspaceId` | `workspace:update` | Edit workspace profile (name, slug, description) |
| `GET` | `/api/v1/workspaces/:workspaceId/settings` | `workspace:read` | Get workspace settings |
| `PATCH` | `/api/v1/workspaces/:workspaceId/settings` | `workspace:update` | Update workspace settings |
| `POST` | `/api/v1/workspaces/:workspaceId/deactivate` | `workspace:delete` (or `workspace:update`) | Deactivate/archive workspace |
| `POST` | `/api/v1/workspaces/:workspaceId/activate` | `workspace:delete` (or `platform_admin`) | Reactivate deactivated workspace |
| `GET` | `/api/v1/workspaces/:workspaceId/members` | `workspace:read` | List workspace members & their membership status |
| `POST` | `/api/v1/workspaces/:workspaceId/members` | `workspace:manage_members` | Direct-add existing platform user to workspace (if enabled) |
| `PATCH` | `/api/v1/workspaces/:workspaceId/members/:membershipId` | `workspace:manage_members` | Update member status (`active`/`suspended`) |
| `DELETE` | `/api/v1/workspaces/:workspaceId/members/:membershipId` | `workspace:manage_members` | Remove member (with last-owner guardrail) |
| `POST` | `/api/v1/workspaces/:workspaceId/leave` | Active member | Leave workspace voluntarily (blocked if last owner) |
| `GET` | `/api/v1/workspaces/:workspaceId/invitations` | `workspace:manage_members` | List workspace invitations |
| `POST` | `/api/v1/workspaces/:workspaceId/invitations` | `workspace:manage_members` | Create & send email invitation |
| `POST` | `/api/v1/workspaces/:workspaceId/invitations/:invitationId/revoke` | `workspace:manage_members` | Revoke pending invitation |
| `POST` | `/api/v1/workspaces/:workspaceId/invitations/:invitationId/resend` | `workspace:manage_members` | Rotate token/expiry and resend email |

### 5.2 Module 3 Authorization Integration & Role vs. Membership Separation
- **Membership != Role != Responsibility:**
  - `WorkspaceMembership` answers: *"Does this global `User` belong to `Workspace X` and is their membership active?"*
  - `UserRoleAssignment` (Module 3) answers: *"What permissions does this user have inside `scopeType: 'workspace', scopeId: workspaceId`?"*
  - `Responsibility` (Module 6, future) answers: *"Who is operational In-Charge of a group/project?"* — never grants admin permissions.
- **Middleware Order on Workspace Routes:**
  1. `requireAuth` -> resolves `req.auth.userId`.
  2. `requireWorkspace` -> verifies active `WorkspaceMembership` and sets `req.workspace`.
  3. `requirePermission('<key>', { scopeResolver: (req) => ({ scopeType: 'workspace', scopeId: req.workspace!.workspaceId }) })` -> evaluates Module 3 permissions for that workspace.
- **Privilege Escalation Guard:** When inviting or adding a member with a target role, `workspaceService` verifies the actor holds all permissions granted by that target role (reusing `getUndelegatablePermissions` from `permission-evaluator.ts`).

### 5.3 Transactions, Validation & Auditability
- **Transactions (`prisma.$transaction`):**
  - Workspace creation (`Workspace` + `WorkspaceSettings` + `WorkspaceMembership` + `UserRoleAssignment` + `AuthorizationAuditLog`).
  - Invitation acceptance (`WorkspaceInvitation` conditional update `status = 'pending'` -> `WorkspaceMembership` upsert + `UserRoleAssignment` create + audit log).
  - Member removal / leave (last-owner count check + `WorkspaceMembership` update + revoke workspace `UserRoleAssignment` rows + audit log).
- **Email Delivery:** Extend `EmailSender` (`apps/api/src/lib/email.ts`) with `sendWorkspaceInvitationEmail(...)` using the existing `dev` / `test` / `production` provider pattern.
- **Auditability:** Record `workspace.created`, `workspace.updated`, `workspace.deactivated`, `workspace.activated`, `workspace.member_added`, `workspace.member_removed`, `workspace.member_left`, `workspace.invitation_created`, `workspace.invitation_accepted`, `workspace.invitation_revoked` in `AuthorizationAuditLog` (or dedicated workspace audit helper) with `scopeType: 'workspace'`, `scopeId: workspaceId`, `actorUserId`, `requestId`.

---

## 6. Web Implementation

- **Location:** `apps/web/src/features/workspace/` (`api.ts`, `hooks.ts`, `components/`, `pages/`) + `apps/web/src/stores/workspace.store.ts`
- **Routing (`apps/web/src/routes/AppRouter.tsx`):**
  - `/workspaces` — Workspace list / selector & empty state
  - `/workspaces/new` — Workspace creation page
  - `/workspaces/:workspaceId` — Workspace dashboard / overview
  - `/workspaces/:workspaceId/settings` — Workspace profile, settings, and lifecycle (activate/deactivate)
  - `/workspaces/:workspaceId/members` — Member management & leave workspace
  - `/workspaces/:workspaceId/invitations` — Invitation management (send, list, resend, revoke)
  - `/invitations/accept` (with `?token=...`) — Invitation acceptance / rejection flow (redirects unauthenticated users to `/login` or `/register` preserving token)
- **Workspace Context & Switching UI:**
  - `useWorkspaceStore` (Zustand) persists `activeWorkspaceId` (e.g., `localStorage` key scoped or validated on hydration against `GET /api/v1/workspaces`).
  - Header `WorkspaceSwitcher` dropdown lists accessible workspaces, switches active workspace, updates `useEffectivePermissionsQuery('workspace', activeWorkspaceId)`, and invalidates/removes stale non-active workspace queries.
  - **Access-Denied & Empty States:** Clear `403` access-denied view when a user lacks permission or membership, and dedicated empty state when a user has 0 workspaces (prompting to create a workspace or check pending invitations).

---

## 7. Mobile Implementation

- **Location:** `apps/mobile/src/features/workspace/` (`api.ts`, `hooks.ts`, `components/`, `screens/`) + `apps/mobile/src/stores/workspace.store.ts`
- **Navigation (`apps/mobile/src/navigation/AppNavigator.tsx`):**
  - Extend `AuthRoute` union with: `'workspaces'`, `'workspace-create'`, `'workspace-overview'`, `'workspace-settings'`, `'workspace-members'`, `'workspace-invitations'`, `'invitation-accept'`.
  - Persist `activeWorkspaceId` via `expo-secure-store` (or async storage helper) and validate against `GET /api/v1/workspaces` on hydration.
- **Screens:**
  - Workspace selection / switcher screen (plus empty state for users with no memberships)
  - Workspace creation screen (React Hook Form + Zod)
  - Workspace overview screen (active workspace summary + permission-gated navigation via `MobileCan`)
  - Workspace settings screen (profile, settings, activation/deactivation)
  - Member management screen (list, status, remove, leave)
  - Invitation management screen (invite by email, list, revoke, resend)
  - Invitation acceptance screen (accept/reject pending invitations from `/invitations/me` or token entry)
- **Cross-Platform Consistency:** Identical `@bitone/shared` Zod schemas, status labels, error messages, and query-key partitioning (`['workspace', workspaceId, ...]`).

---

## 8. Shared Contracts

- **`packages/types/src/index.ts`:**
  - `WorkspaceStatus`, `MembershipStatus`, `InvitationStatus`
  - `WorkspaceSummaryDto`, `WorkspaceDetailDto`, `WorkspaceSettingsDto`
  - `WorkspaceMembershipDto`, `WorkspaceInvitationDto`, `UserPendingInvitationDto`
  - `WorkspaceSwitchResponse` (verified `WorkspaceContext` + workspace summary + effective permissions)
- **`packages/shared/src/workspace.ts` (exported from `packages/shared/src/index.ts`):**
  - Zod schemas: `createWorkspaceSchema`, `updateWorkspaceSchema`, `updateWorkspaceSettingsSchema`, `createInvitationSchema`, `updateMembershipSchema`, `switchWorkspaceSchema`, `workspaceIdParamSchema`, `invitationTokenParamSchema`.
  - Slug normalization & validation rules (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).

---

## 9. Security Strategy

1. **Strict Server-Side Membership Verification:** Every `/api/v1/workspaces/:workspaceId/...` route enforces `requireAuth` -> `requireWorkspace` -> `requirePermission`.
2. **No Body `workspaceId` Trust:** Zod schemas forbid/strip `workspaceId` in request bodies; services always read `WorkspaceContext.workspaceId`.
3. **No Existence Leakage:** Requests to non-existent or unauthorized `:workspaceId` return `403 Forbidden` (or `404` for nested IDs not belonging to `context.workspaceId`).
4. **Invitation Token Security:** Opaque 32-byte random token sent in email; only `SHA-256(token)` is persisted. Acceptance requires authenticated user email to match `invitation.email` (case-insensitive) and checks `!revokedAt`, `status === 'pending'`, and `expiresAt > now`.
5. **Privilege Escalation & Last-Owner Protection:** Inviting/adding a member cannot assign a role containing permissions the actor lacks; removing/leaving/suspending the last active `workspace_owner` is rejected with `409 Conflict`.
6. **Client Cache Isolation:** TanStack Query keys include `workspaceId`; switching workspaces or logging out clears active workspace state and purges workspace-scoped caches.

---

## 10. Testing Strategy

1. **Unit Tests (Vitest):**
   - `@bitone/shared`: workspace slug/name/invitation Zod validation edge cases.
   - `apps/api`: workspace & invitation business rules (expiration, last-owner guard, privilege-escalation check).
   - `apps/mobile`: workspace store & permission-gated screen helpers.
2. **Real PostgreSQL Integration Tests (`apps/api/src/modules/workspace/workspace.integration.test.ts` via Supertest):**
   - Workspace creation + automatic owner membership & role assignment + `PS Core` seeding idempotency.
   - Cross-workspace isolation negative tests:
     - Non-member receives `403` on Workspace B endpoints.
     - Member of Workspace A cannot read/update/delete Workspace B settings, members, or invitations.
     - Body `workspaceId` tampering cannot override route `WorkspaceContext`.
     - Suspended/removed member immediately loses access.
   - Invitation security: expired token rejected, revoked token rejected, wrong-email user rejected, duplicate pending invite rejected (`409`), concurrent acceptance race condition handled atomically by PostgreSQL transaction.
   - PostgreSQL constraints: unique `(workspace_id, user_id)`, unique pending `(workspace_id, email)`, unique `slug`.
3. **Web Tests (Vitest + RTL & Playwright E2E):**
   - Component tests for `WorkspaceSwitcher`, creation form, member list, invitation acceptance, and empty/access-denied states.
   - Playwright E2E flow: create workspace -> invite member -> switch workspace -> verify isolation.
4. **Mobile Tests (Vitest):**
   - Store hydration/switching/clearing tests and Expo config validation.

---

## 11. Implementation Sequence

1. **Resolve Open Database Decisions** (User approval on `DB-001` through `DB-004` + `DB-005`/`DB-007` confirmation).
2. **Database & Seeding:** Add Prisma models, create & run migration, add `PS Core` idempotent seed.
3. **Shared Contracts:** Add DTOs to `@bitone/types` and Zod schemas to `@bitone/shared`.
4. **Backend (`apps/api`):** Implement `requireWorkspace` middleware, repositories, services, controllers, routes, `EmailSender` extension, and Supertest PostgreSQL integration tests.
5. **Web (`apps/web`):** Implement `useWorkspaceStore`, API/hooks, `WorkspaceSwitcher`, pages, RTL tests, and Playwright E2E tests.
6. **Mobile (`apps/mobile`):** Implement `useMobileWorkspaceStore`, API/hooks, screens, `AppNavigator` integration, and Vitest tests.
7. **Full Verification:** Run `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and create `MODULE_COMPLETION_REPORT.md`.

---

## 12. Open Decisions Requiring Approval

> **Action Required:** The following decisions from [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md) remain **OPEN**. No implementation will begin until you explicitly approve the recommended approach (or specify an alternative).
> Note: `DB-006` remains consistent with the already-approved Module 2 authentication architecture (global `User`, `email_verified_at` nullable, `crypto.scrypt`, JWT + rotating refresh tokens).

### DB-001: Multi-Workspace User Membership *(REQUIRED for Module 4)*
- **Approaches:**
  - **Option A (Multi-Workspace):** A single global `User` can hold `WorkspaceMembership` records in multiple workspaces simultaneously and switch between them.
  - **Option B (Single-Workspace):** A `User` is restricted to at most one active `WorkspaceMembership` at a time.
- **Pros / Cons:** Option A enables users (e.g., coordinators, admins, external collaborators) to belong to `PS Core` and additional workspaces without creating duplicate accounts; requires a workspace switcher UI and `workspaceId`-keyed client caches. Option B is simpler initially but blocks multi-team/multi-workspace growth and forces painful schema/UI rework later.
- **Recommendation:** **Approve Option A (Multi-Workspace Membership)** — `WorkspaceMembership` allows multiple rows per `user_id` with `UNIQUE (workspace_id, user_id)`.
- **Future Module Impact:** Directly enables Workspace Switching (Module 4), cross-workspace-isolated People & Groups (Module 5), and Notifications/Search scoping (Modules 13, 16).

### DB-002: Multiple Workspace Owners *(REQUIRED for Module 4)*
- **Approaches:**
  - **Option A (Multiple Owners + Last-Owner Guardrail):** Multiple members in a workspace may hold the `workspace_owner` role simultaneously; the backend blocks removing, demoting, or leaving if `activeOwnerCount <= 1`.
  - **Option B (Single Primary Owner):** Exactly one owner per workspace enforced by a partial unique index, requiring explicit ownership transfer before leaving.
- **Pros / Cons:** Option A avoids single-point-of-failure lockouts when an owner is unavailable and aligns naturally with Module 3's `UserRoleAssignment` + existing last-admin guardrail pattern. Option B guarantees a single legal/billing owner but adds transfer friction.
- **Recommendation:** **Approve Option A (Multiple Owners with Last-Owner Guardrail)** — consistent with Module 3's `UserRoleAssignment` model.
- **Future Module Impact:** Simplifies Module 17 (`Administration`) and avoids blocking workspace governance if one owner leaves.

### DB-003: PostgreSQL Row-Level Security (RLS) in First Release *(REQUIRED for Module 4)*
- **Approaches:**
  - **Option A (Application-Layer Isolation + Composite FKs in v1; Defer RLS):** Enforce `WorkspaceContext` + mandatory `WHERE workspace_id = ...` + composite FKs `(workspace_id, id)` in Module 4, and defer PostgreSQL RLS (`SET LOCAL` + Prisma Client Extension) to a dedicated technical validation / hardening step before production launch.
  - **Option B (Implement RLS Now in Module 4):** Configure a non-`BYPASSRLS` runtime DB role, `FORCE ROW LEVEL SECURITY` policies, and wrap all workspace-scoped Prisma queries in `$transaction` with `SET LOCAL app.current_workspace_id`.
- **Pros / Cons:** Option A keeps Prisma queries straightforward, avoids connection-pooling/transaction-overhead complexity during rapid module delivery, and still provides strong DB-level relational integrity via composite FKs. Option B adds defense-in-depth at the DB layer immediately, at the cost of wrapping every read/write in a transaction and managing dual DB roles in dev/CI/test.
- **Recommendation:** **Approve Option A for Module 4** (application-layer `WorkspaceContext` + mandatory `workspace_id` scoping + composite FKs + Supertest isolation tests), while keeping RLS scheduled for pre-production hardening (Module 17/18).
- **Future Module Impact:** All repositories in Modules 4–17 accept `WorkspaceContext` cleanly, so enabling RLS later requires only a Prisma Client Extension wrapper without rewriting domain logic.

### DB-004: Workspace Deletion and Data-Retention Policy *(REQUIRED for Module 4)*
- **Approaches:**
  - **Option A (Soft-Deactivate / Archive with Retention Window):** Workspaces transition `active` -> `inactive`/`archived` (`deactivatedAt` / `deletedAt` timestamp), immediately blocking member access and preserving audit logs; permanent hard-delete is deferred to a scheduled purge or Module 17 admin tool.
  - **Option B (Immediate Hard Delete):** `DELETE /workspaces/:id` immediately cascades and erases all workspace rows.
- **Pros / Cons:** Option A prevents catastrophic accidental data loss, preserves `AuthorizationAuditLog` history, and enables workspace reactivation. Option B risks irreversible data loss and destroys audit trails.
- **Recommendation:** **Approve Option A (Soft Deactivation / Archival)** for Module 4 (`status: 'active' | 'inactive' | 'archived'`, `deactivatedAt`).
- **Future Module Impact:** Protects downstream data in Modules 5–15 and aligns with Module 14 (`Activity & Audit`) retention.

### DB-005: Individual Workspace Backup & Recovery *(Can Be Deferred — Not Blocking Module 4 Code)*
- **Approaches:** Rely on PostgreSQL cluster snapshots + PITR for v1, or build custom per-workspace logical export scripts.
- **Recommendation:** **Defer implementation to pre-production / Module 18**, while ensuring all workspace-owned tables carry `workspace_id` so per-workspace logical export remains straightforward.

### DB-007: Dedicated Databases for Future Enterprise Workspaces *(Strategic — Not Blocking Module 4)*
- **Approaches:** Keep single shared PostgreSQL database (`DB-000`), while isolating all data access behind `WorkspaceContext` and repository interfaces with zero cross-workspace SQL joins.
- **Recommendation:** **Keep Deferred** (no Module 4 schema impact; preserved by repository & `WorkspaceContext` discipline).

---

## 13. Dependencies and Risks

| ID | Risk / Dependency | Impact | Mitigation |
|---|---|---|---|
| `R-01` | Unresolved `DB-001`..`DB-004` block schema migration | High | Present options clearly in Section 12 and wait for explicit approval before coding |
| `R-02` | Web (`AppRouter.tsx`) & Mobile (`AppNavigator.tsx`) use custom routers rather than `react-router-dom` / `expo-router` | Medium | Plan routes/screens against actual codebases; confirm whether router migration is desired separately |
| `R-03` | Cross-workspace data leakage or stale client cache on workspace switch | High | Enforce `requireWorkspace` + `WorkspaceContext`, `workspaceId`-prefixed TanStack Query keys, and Supertest negative tests |
| `R-04` | Invitation token interception or race condition on concurrent accept | High | Store SHA-256 hash only, require email match, and use atomic conditional update inside `prisma.$transaction` |
