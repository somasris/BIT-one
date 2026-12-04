# Module 7: Project Management — Detailed Implementation Plan

- **Module:** `07 — Project Management` (`project-management`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one` (`D:\projects\BITONE`)
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Approved Planning Decisions — Awaiting Explicit Implementation Approval`
- **Prerequisites:** Module 0 (`Project Foundation`), Module 1 (`Platform Foundation`), Module 2 (`Authentication & Identity`), Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`), Module 6 (`Responsibility Management`) — all verified **COMPLETE**.

---

## 1. Module Objectives

Introduce workspace-scoped **Project Management** to BITone so workspaces (starting with `PS Core`) can organize work initiatives, manage project lifecycles, control project-level membership and visibility (`public` vs. `private`), and connect **Module 6 Responsibilities** to projects:

1. **Project Lifecycle & Metadata:** Create, discover, view, edit, archive, and restore projects with business status tracking (`planned`, `active`, `on_hold`, `completed`), separate archival (`archivedAt`) that preserves the previous business status, `completedAt` consistency, start/target completion dates, descriptions, and designated project ownership.
2. **Project Membership & Roles:** Add active workspace members to projects, manage project-specific roles (`lead`, `member`, `viewer`), track membership lifecycle (`active` / `removed`) with history preservation and re-addition via new records, and enforce workspace membership as a prerequisite.
3. **Project Visibility & Access Control:** Enforce workspace-visible (`public`) and restricted (`private`) project boundaries using Module 3's RBAC permission engine (`requirePermission`, `evaluatePermissions`) and a dedicated `ProjectAccessPolicy` (preventing existence leakage via `404` for private projects).
4. **Project-Level Responsibilities:** Enable `scopeType = 'project'` on Module 6's `Responsibility` and `ResponsibilityAssignment` models while preserving all Module 6 invariants (`responsibility:assign`, no self-claiming, configurable `allowMultipleAssignees`, at most one active `isInCharge`, In-Charge != Admin, full assignment history) and requiring active project membership for project-scoped responsibility assignees.
5. **Cross-Platform Delivery:** Deliver cohesive Backend APIs, Web UI (aligned with the completed Web UI Transformation shell and design system), and Mobile screens (using the existing `AppNavigator.tsx`).

---

## 2. Existing Implementation Audit

Inspection of the current repository confirms the following completed foundations:

- **Database (`apps/api/prisma/schema.prisma`):**
  - Global identity: `User`, `AuthSession`, `PasswordResetToken`.
  - RBAC: `Permission`, `Role`, `RolePermission`, `UserRoleAssignment`, `AuthorizationAuditLog`.
  - Workspace: `Workspace`, `WorkspaceSettings`, `WorkspaceMembership` (with composite `@@unique([workspaceId, id])` and `@@unique([workspaceId, userId])`), `WorkspaceInvitation`.
  - People & Groups: `Group`, `GroupMembership` (composite FKs `[workspaceId, groupId]` and `[workspaceId, membershipId]`).
  - Responsibilities: `Responsibility` (`scopeType` defaults to `'workspace'`, `scopeId` nullable UUID, `@@unique([workspaceId, id])`) and `ResponsibilityAssignment` (composite FKs `[workspaceId, responsibilityId]` and `[workspaceId, membershipId]`, partial unique indexes `uq_active_responsibility_member` and `uq_active_responsibility_in_charge`).
- **Shared Contracts (`packages/types/src/index.ts`, `packages/shared/src/`):**
  - `PERMISSION_REGISTRY` in `packages/shared/src/rbac.ts` defines `project:read` (`['workspace', 'group', 'project']`), `project:create` (`['workspace', 'group']`), `project:update` (`['workspace', 'project']`), `project:delete` (`['workspace', 'project']`), and `responsibility:read` / `responsibility:assign` (`['workspace', 'group', 'project']`).
  - `SCOPE_INHERITANCE_PARENTS` already defines `project: ['workspace', 'platform']`.
  - `MODULE6_RESPONSIBILITY_SCOPES` in `packages/shared/src/responsibilities.ts` currently restricts `scopeType` to `['workspace', 'group']` with a comment reserving `'project'` for Module 7.
  - `project:manage_members` will be added to `PERMISSION_REGISTRY` per approved `OD-7.4`.
- **Backend (`apps/api/src/`):**
  - Middleware: `requireAuth`, `requireWorkspace()`, `requirePermission` / `requireAnyPermission`, `validateRequest`.
  - RBAC: `permission-evaluator.ts` (`evaluatePermissions`, `hasPermission`), `rbacRepository.createAuditLog`, `seedRbac` (idempotent upserts of `PERMISSION_REGISTRY` and `SYSTEM_ROLE_DEFINITIONS`).
  - Patterns: `GroupAccessPolicy` (`group-access.policy.ts`) and `ResponsibilityAccessPolicy` (`responsibility-access.policy.ts`) enforce `404` on private resources for non-members.
  - Lifecycle hooks: `workspace.service.ts` (`removeMember`, `leaveWorkspace`) atomically cleans up `GroupMembership` and ends active/scheduled `ResponsibilityAssignment` rows inside `prisma.$transaction`.
  - Routing: `apps/api/src/routes/v1/index.ts` mounts module routers under `/api/v1`.
- **Web (`apps/web/src/`):**
  - `AppShell`, `Sidebar`, `Topbar`, `PageHeader`, `Card`, `DataTable`, `Badge`, `Button`, `SearchInput`, `StatCard`, `ConfirmDialog`, `FormControls`, `FeedbackStates`, `UserAvatar`.
  - `AppRouter.tsx` uses client-side `window.history.pushState` routing; `Can` component and `useHasPermission` hook guard UI controls.
  - `WorkspaceOverviewPage.tsx` and `GroupDetailPage.tsx` follow a consistent card/stat/list pattern.
- **Mobile (`apps/mobile/src/`):**
  - `AppNavigator.tsx` manages route state (`AuthRoute` defined in `apps/mobile/src/features/auth/screens/HomeScreen.tsx`) without Expo Router or React Navigation.
  - `WorkspaceOverviewScreen.tsx` and `MemberProfileScreen.tsx` provide entry points to workspace features.

---

## 3. Reusable Models, APIs, Services, and Components

Module 7 will **reuse** rather than duplicate:

| Layer | Existing Asset | Reuse in Module 7 |
|---|---|---|
| **Auth & Tenant** | `requireAuth`, `requireWorkspace()`, `WorkspaceContext` | Every project route resolves `req.workspace` server-side; client-supplied workspace/project IDs are never trusted without DB validation. |
| **RBAC** | `PERMISSION_REGISTRY`, `requirePermission`, `evaluatePermissions`, `rbacRepository.createAuditLog` | Gate all endpoints via Module 3 permissions; record project lifecycle, membership, and denied-access events in `AuthorizationAuditLog`. |
| **People** | `WorkspaceMembership`, `people.service.ts`, `GroupAccessPolicy` pattern | Validate project members and owners against active `WorkspaceMembership`; mirror `OD-5.2` `404` private-resource policy. |
| **Workspace Cleanup** | `workspace.service.ts` (`removeMember`, `leaveWorkspace`) | Extend transaction cleanup to transition active `ProjectMembership` rows to `removed`, end active/scheduled project-scoped `ResponsibilityAssignment`s, and handle `ownerMembershipId` atomically. |
| **Responsibilities** | `Responsibility`, `ResponsibilityAssignment`, `responsibilities.service.ts`, `responsibilityAccessPolicy` | Extend scope resolution to `'project'`, hydrate `scopeName` from `Project.name`, require active `ProjectMembership` for assignees, and enforce `404` on private-project responsibilities for non-members. |
| **Web UI** | `AppShell`, `Sidebar`, `Can`, `DataTable`, `Card`, `PageHeader`, `ConfirmDialog`, `SearchInput`, `Badge`, `FeedbackStates` | Build `apps/web/src/features/projects/` using the established design tokens (`--bg-surface`, `--border-subtle`, `--text-*`) and components. |
| **Mobile UI** | `AppNavigator.tsx`, `AuthRoute`, `FeedbackStates`, `authStyles`, `apiClient` | Add project screens to `apps/mobile/src/features/projects/` and wire into `AppNavigator.tsx` and `WorkspaceOverviewScreen.tsx`. |

---

## 4. Proposed Database Design

### 4.1 New Models (`apps/api/prisma/schema.prisma`)

#### `Project` (`projects`)
```prisma
model Project {
  id                String    @id @default(uuid()) @db.Uuid
  workspaceId       String    @map("workspace_id") @db.Uuid
  name              String
  slug              String
  description       String?
  visibility        String    @default("public") // 'public' | 'private'
  status            String    @default("active") // 'planned' | 'active' | 'on_hold' | 'completed'
  startDate         DateTime? @map("start_date") @db.Date
  targetDate        DateTime? @map("target_date") @db.Date
  completedAt       DateTime? @map("completed_at") @db.Timestamptz
  archivedAt        DateTime? @map("archived_at") @db.Timestamptz
  ownerMembershipId String?   @map("owner_membership_id") @db.Uuid
  createdByUserId   String?   @map("created_by_user_id") @db.Uuid
  metadata          Json?
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt         DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  workspace       Workspace            @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  ownerMembership WorkspaceMembership? @relation("ProjectOwnerMembership", fields: [workspaceId, ownerMembershipId], references: [workspaceId, id], onDelete: SetNull)
  createdBy       User?                @relation("ProjectCreatedBy", fields: [createdByUserId], references: [id], onDelete: SetNull)
  memberships     ProjectMembership[]

  @@unique([workspaceId, slug])
  @@unique([workspaceId, id])
  @@index([workspaceId, status])
  @@index([workspaceId, archivedAt])
  @@index([workspaceId, visibility, status])
  @@index([workspaceId, ownerMembershipId])
  @@map("projects")
}
```

#### `ProjectMembership` (`project_memberships`)
```prisma
model ProjectMembership {
  id              String    @id @default(uuid()) @db.Uuid
  workspaceId     String    @map("workspace_id") @db.Uuid
  projectId       String    @map("project_id") @db.Uuid
  membershipId    String    @map("membership_id") @db.Uuid
  role            String    @default("member") // 'lead' | 'member' | 'viewer'
  status          String    @default("active") // 'active' | 'removed'
  addedByUserId   String?   @map("added_by_user_id") @db.Uuid
  removedByUserId String?   @map("removed_by_user_id") @db.Uuid
  joinedAt        DateTime  @default(now()) @map("joined_at") @db.Timestamptz
  removedAt       DateTime? @map("removed_at") @db.Timestamptz
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  project             Project             @relation(fields: [workspaceId, projectId], references: [workspaceId, id], onDelete: Cascade)
  workspaceMembership WorkspaceMembership @relation("ProjectMemberWorkspaceMembership", fields: [workspaceId, membershipId], references: [workspaceId, id], onDelete: Cascade)
  addedBy             User?               @relation("ProjectMembershipAddedBy", fields: [addedByUserId], references: [id], onDelete: SetNull)
  removedBy           User?               @relation("ProjectMembershipRemovedBy", fields: [removedByUserId], references: [id], onDelete: SetNull)

  @@index([workspaceId, projectId, status])
  @@index([workspaceId, membershipId, status])
  @@index([workspaceId, projectId, role, status])
  @@map("project_memberships")
}
```

#### Partial Unique Index (in SQL Migration)
- `uq_active_project_member` on `project_memberships("workspace_id", "project_id", "membership_id") WHERE "status" = 'active'` — guarantees at most one active membership row per member per project while preserving historical `'removed'` rows and allowing re-addition via a new `'active'` record (`OD-7.5`).

#### Composite Foreign Key & Isolation Guarantees
- `Project.@@unique([workspaceId, id])` enables composite FK `[workspaceId, projectId] -> Project [workspaceId, id]` on `ProjectMembership`.
- `ProjectMembership` references `WorkspaceMembership` via `[workspaceId, membershipId] -> WorkspaceMembership [workspaceId, id]`, making cross-workspace project membership **impossible at the database level**.
- `Project.ownerMembership` uses composite FK `[workspaceId, ownerMembershipId] -> WorkspaceMembership [workspaceId, id]`, guaranteeing project owners belong to the same workspace.

### 4.2 Existing Model Updates
- `Workspace`: add `projects Project[]`
- `WorkspaceMembership`: add `ownedProjects Project[] @relation("ProjectOwnerMembership")` and `projectMemberships ProjectMembership[] @relation("ProjectMemberWorkspaceMembership")`
- `User`: add `createdProjects`, `addedProjectMemberships`, `removedProjectMemberships`
- `Group`: **unchanged** (`OD-7.7` deferred; projects remain independent of groups in Module 7).
- `Responsibility` / `ResponsibilityAssignment`: **no schema migration needed** — `scopeType` (`String`) and `scopeId` (`String? @db.Uuid`) already support `'project'` and project UUIDs, and `[workspaceId, scopeType, scopeId]` is already indexed.

---

## 5. Module 7 Architectural Decisions (`OD-7.1`–`OD-7.8`)

All Module 7 design decisions have been reviewed by the user. **None remain pending approval.**

| ID | Topic | Status | Recorded Decision |
|---|---|---|---|
| `OD-7.1` | Project Visibility | **APPROVED** | Support `public` and `private`. Private projects are visible only to active project members. Non-members, including workspace owners and admins, receive `404` for private project resources and private projects are omitted from all lists. |
| `OD-7.2` | Project Lifecycle | **APPROVED** | Business statuses are `planned`, `active`, `on_hold`, `completed`. Archival is represented separately via `archivedAt` (`DateTime?`). Archived projects are read-only (`409 Conflict`). Archive and restore require `project:delete`. Restoring clears `archivedAt` and preserves the previous business status. Maintain `completedAt` consistently (set on transition to `completed`, cleared when leaving `completed`). |
| `OD-7.3` | Ownership and Membership Roles | **APPROVED** | Keep `ownerMembershipId` on `Project`. Membership roles are `lead`, `member`, `viewer`. Creator becomes initial owner and active `lead`. Multiple active `lead`s are allowed. The project owner must remain an active `lead` (cannot be demoted or removed while owner). Ownership transfer is atomic (verifies/promotes target active member to `lead` and updates `ownerMembershipId` in `prisma.$transaction`). The last active `lead` cannot leave, be removed, or be demoted until another `lead` is appointed. |
| `OD-7.4` | Project Membership Permission | **APPROVED** | Add `project:manage_members` (`['workspace', 'project']`) to `PERMISSION_REGISTRY` following `group:manage_members` conventions, including project scope inheritance. Update `seedRbac()` idempotently. Project `lead`s can manage project membership on their project without receiving workspace Admin privileges. |
| `OD-7.5` | Project Membership Lifecycle | **APPROVED** | Membership statuses are `active` and `removed`. Add partial unique index `uq_active_project_member`. Workspace member removal or departure atomically transitions active `ProjectMembership` rows to `removed` and ends associated active/scheduled project responsibilities (and clears `ownerMembershipId` if no replacement or handles ownership atomically). Preserve history and permit re-addition via a new `active` membership record. |
| `OD-7.6` | Project Responsibilities | **APPROVED** | Enable `'project'` scope in the existing Responsibility system. Only active project members can be assigned project responsibilities. Preserve all Module 6 rules (configurable `allowMultipleAssignees`, at most one active In-Charge, In-Charge != Admin, `responsibility:assign` mandatory, no self-claiming, preserve assignment history). Private-project responsibility access follows private-project visibility rules (`404` to non-members). Removing a project member ends their active/scheduled assignments on that project's responsibilities atomically. |
| `OD-7.7` | Group Association | **DEFERRED** | Defer optional `groupId` association. Projects remain independent of groups in Module 7. |
| `OD-7.8` | Project Activity | **DEFERRED** | Defer project activity endpoint and activity feed to Module 14. Do not create a separate project activity system and do not fabricate activity data. |

---

## 6. Shared Contracts and Validation (`@bitone/types`, `@bitone/shared`)

### 6.1 `@bitone/types` (`packages/types/src/index.ts`)
- Add `'project:manage_members'` to `PermissionKey`.
- Add types/DTOs:
  - `ProjectVisibility = 'public' | 'private'`
  - `ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed'`
  - `ProjectMemberRole = 'lead' | 'member' | 'viewer'`
  - `ProjectMembershipStatus = 'active' | 'removed'`
  - `ProjectOwnerSummaryDto` (`membershipId`, `userId`, `displayName`, `email`, `status`)
  - `ProjectSummaryDto` (`id`, `workspaceId`, `name`, `slug`, `description`, `visibility`, `status`, `isArchived`, `startDate`, `targetDate`, `completedAt`, `archivedAt`, `owner`, `memberCount`, `leadCount`, `myProjectRole`, `createdAt`, `updatedAt`)
  - `ProjectDetailDto` (extends `ProjectSummaryDto` with `createdByUserId`, `responsibilityCount`, `inChargeSummary`)

> **Note:** `ProjectSummaryDto` does not include `group` (`OD-7.7` deferred), and no `ProjectActivityItemDto` is added (`OD-7.8` deferred).
  - `ProjectMembershipDto` (`id`, `workspaceId`, `projectId`, `membershipId`, `userId`, `displayName`, `email`, `jobTitle`, `department`, `workspaceMembershipStatus`, `role`, `status`, `joinedAt`, `removedAt`, `createdAt`, `updatedAt`)

### 6.2 `@bitone/shared`
- **`packages/shared/src/rbac.ts`:** Register `project:manage_members` (`['workspace', 'project']`) and include it in `platform_admin`, `workspace_owner`, and `workspace_admin` in `SYSTEM_ROLE_DEFINITIONS`.
- **`packages/shared/src/responsibilities.ts`:** Update `MODULE6_RESPONSIBILITY_SCOPES` -> `RESPONSIBILITY_SCOPES = ['workspace', 'group', 'project'] as const`; update `createResponsibilitySchema` `superRefine` so `scopeType === 'project'` requires `scopeId`.
- **`packages/shared/src/projects.ts` (New):**
  - Constants: `PROJECT_VISIBILITIES`, `PROJECT_STATUSES`, `PROJECT_MEMBER_ROLES`, `PROJECT_MEMBERSHIP_STATUSES`, `PROJECT_SLUG_REGEX`, `normalizeProjectSlug(name)`.
  - Param schemas: `projectIdParamSchema`, `projectMembershipParamsSchema`.
  - Body/Query schemas:
    - `createProjectSchema` (`name`, optional `slug`, optional `description`, `visibility` default `'public'`, `status` in `PROJECT_STATUSES` default `'active'`, optional `startDate`, optional `targetDate` with `targetDate >= startDate` refinement, optional `ownerMembershipId`).
    - `updateProjectSchema` (`name`, `slug`, `description`, `visibility`, `status` in `PROJECT_STATUSES`, `startDate`, `targetDate` with date-order refinement; `.refine` requiring at least one field).
    - `transferProjectOwnershipSchema` (`ownerMembershipId`).
    - `listProjectsQuerySchema` (`page`, `limit`, `q`, `visibility`, `status`, `archived` in `['active', 'archived', 'all']` default `'active'`, `membership` `'all' | 'mine'`, `ownerMembershipId`, `sortBy` `'name' | 'createdAt' | 'targetDate' | 'memberCount'`, `sortOrder`).
    - `addProjectMemberSchema` (`membershipId`, `role` default `'member'`).
    - `updateProjectMemberRoleSchema` (`role`).
    - `listProjectMembersQuerySchema` (`page`, `limit`, `q`, `role`, `status` default `'active'`).

---

## 7. Backend Architecture and API Endpoints

- **Module Location:** `apps/api/src/modules/projects/`
  - `project-access.policy.ts`
  - `projects.repository.ts`
  - `projects.service.ts`
  - `projects.controller.ts`
  - `projects.routes.ts` (mounted in `apps/api/src/routes/v1/index.ts`)

### Planned Endpoints (`/api/v1`)

| Method | Path | Middleware / AuthZ | Policy & Behaviour |
|---|---|---|---|
| `GET` | `/workspaces/:workspaceId/projects` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | Lists workspace projects; omits `private` projects where caller is not an active member; supports `archived` (`active`/`archived`/`all`) & `status` filters. |
| `POST` | `/workspaces/:workspaceId/projects` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:create')` | Creates project; sets `completedAt` if initial `status === 'completed'`; validates `ownerMembershipId` (defaults to creator); atomically adds creator (and distinct owner if specified) as active `lead`. |
| `GET` | `/workspaces/:workspaceId/projects/:projectId` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `ProjectAccessPolicy.assertCanView` (`404` if private & non-member). |
| `PATCH` | `/workspaces/:workspaceId/projects/:projectId` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `ProjectAccessPolicy.assertCanUpdateMetadata` (project `lead` OR `project:update`); blocks archived projects (`409`); maintains `completedAt` on status transitions. |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/transfer-ownership` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `ProjectAccessPolicy.assertCanTransferOwnership` (current owner, project `lead`, OR `project:update`); blocks archived (`409`); atomically ensures target is active workspace & project member (promoting to `lead` if needed) and updates `ownerMembershipId`. |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/archive` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:delete')` | `ProjectAccessPolicy.assertCanView`; sets `archivedAt = now()` while preserving `status` (`409` if already archived). |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/restore` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:delete')` | `ProjectAccessPolicy.assertCanView`; sets `archivedAt = null`, preserving previous business `status` (`409` if not archived). |
| `GET` | `/workspaces/:workspaceId/projects/:projectId/members` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `ProjectAccessPolicy.assertCanView`; paginated member list (`active` by default; `removed` optional). |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/members` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `ProjectAccessPolicy.assertCanManageMembers` (project `lead` OR `project:manage_members`); active (non-archived) project & active workspace member required; creates new `active` row (preserving any prior `removed` history). |
| `PATCH` | `/workspaces/:workspaceId/projects/:projectId/members/:membershipId` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `assertCanManageMembers`; blocks demoting project owner (`409`, must transfer ownership first) and blocks demoting last active `lead` (`409`). |
| `DELETE` | `/workspaces/:workspaceId/projects/:projectId/members/:membershipId` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | `assertCanManageMembers`; blocks removing project owner (`409`) and last active `lead` (`409`); marks `removed` (`removedAt = now()`) and atomically ends active/scheduled project-scoped `ResponsibilityAssignment`s. |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/leave` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | Allows an active project member to leave; blocks project owner (`409`) and last active `lead` (`409`); marks `removed` and ends project-scoped `ResponsibilityAssignment`s. |
| `GET` | `/workspaces/:workspaceId/people/:membershipId/projects` | `requireAuth`, `requireWorkspace()`, `requirePermission('project:read')` | Lists active projects for a workspace member, filtering out `private` projects the caller cannot view. |

*(Note: `GET .../activity` is deferred to Module 14 per `OD-7.8`.)*

---

## 8. Web Pages and UI Components (`apps/web/src/features/projects/`)

All pages render inside `AppShell` (`Sidebar` + `Topbar`), use `@bitone/shared` Zod schemas with React Hook Form, TanStack Query keys `['workspace', workspaceId, 'projects', ...]`, and existing UI primitives (`PageHeader`, `Card`, `DataTable`, `SearchInput`, `Badge`, `Button`, `StatCard`, `ConfirmDialog`, `UserAvatar`, `FeedbackStates`).

| Page / Route | Path Pattern | Purpose |
|---|---|---|
| `ProjectsDirectoryPage` | `/workspaces/:workspaceId/projects` | Searchable, filterable (`status`, `archived`, `visibility`, `mine` vs `all`), sortable project directory with `Create Project` CTA (`Can project:create`). |
| `CreateProjectPage` | `/workspaces/:workspaceId/projects/new` | Form for name, auto-generated slug, description, visibility, initial business status, start/target dates, and initial owner. |
| `ProjectOverviewPage` | `/workspaces/:workspaceId/projects/:projectId` | Overview: business status, archived banner (if `archivedAt` set), visibility badge, description, project owner (with atomic transfer control if authorized), important dates (`startDate`, `targetDate`, `completedAt`), member summary, and **Project Responsibilities** (with In-Charge badge & link to create/manage). *(No fabricated activity feed; activity deferred to Module 14 per `OD-7.8`.)* |
| `EditProjectPage` | `/workspaces/:workspaceId/projects/:projectId/edit` | Edit metadata/dates/business status/visibility; Archive / Restore actions (`Can project:delete` with `ConfirmDialog`). |
| `ProjectMembersPage` | `/workspaces/:workspaceId/projects/:projectId/members` | View active/removed members, add workspace members, change roles (`lead`/`member`/`viewer`), remove members / leave project (`ConfirmDialog`, honoring owner & last-lead guards). |
| `ProjectResponsibilitiesPage` | `/workspaces/:workspaceId/projects/:projectId/responsibilities` | Filtered view of `scopeType = 'project'` responsibilities for the project + quick-create link (`/responsibilities/new?scopeType=project&scopeId=...`). |

**Navigation & Cross-Module Web Integration:**
- Add **Projects** to `Sidebar.tsx` under the `Workspace` section.
- Add Projects summary StatCard & recent projects list to `WorkspaceOverviewPage.tsx`.
- Add Projects section to `MemberProfilePage.tsx`.
- Update `CreateResponsibilityPage.tsx` and `ResponsibilitiesDirectoryPage.tsx` to support `scopeType = 'project'` and project selector.

---

## 9. Mobile Screens and Navigation (`apps/mobile/src/features/projects/`)

Integrated into the existing `AppNavigator.tsx` state-based navigator and `AuthRoute` union in `HomeScreen.tsx` (no Expo Router or React Navigation):

| Screen | `AuthRoute` Key | Purpose |
|---|---|---|
| `ProjectsDirectoryScreen` | `'projects-directory'` | Searchable/filterable project list + Create button (permission-aware). |
| `CreateProjectScreen` | `'project-create'` | Project creation form with visibility, business status, dates, and owner selection. |
| `ProjectOverviewScreen` | `'project-overview'` | Description, business status, archived indicator, owner, dates, quick links to Members, Responsibilities, and Edit. |
| `EditProjectScreen` | `'project-edit'` | Edit metadata/status/dates + Archive/Restore + Ownership Transfer controls. |
| `ProjectMembersScreen` | `'project-members'` | View members, add workspace member, change role, remove member / leave project. |
| `ProjectResponsibilitiesScreen` | `'project-responsibilities'` | List project-scoped responsibilities + In-Charge indicator + navigate to `ResponsibilityDetailScreen` / `CreateResponsibilityScreen`. |

**Cross-Module Mobile Integration:**
- Add **Projects** button to `WorkspaceOverviewScreen.tsx`.
- Add Projects section to `MemberProfileScreen.tsx`.
- Update `CreateResponsibilityScreen.tsx` & `ResponsibilitiesDirectoryScreen.tsx` for `project` scope.

---

## 10. Permission Matrix

| Action | Required RBAC Permission | Project Role / Policy Override | Private Project Non-Member | Archived Project (`archivedAt !== null`) |
|---|---|---|---|---|
| Discover / List Projects | `project:read` | — | Omitted from list | Visible (when `archived` filter includes archived) |
| View Project Overview / Members | `project:read` | Active `ProjectMembership` required if `private` | `404 Not Found` | Allowed (read-only) |
| Create Project | `project:create` | Creator becomes initial owner & active `lead` | N/A | N/A |
| Update Project Metadata / Dates / Status | `project:update` **OR** active Project `lead` | Must be able to view project | `404 Not Found` | `409 Conflict` |
| Transfer Project Ownership | `project:update` **OR** Owner **OR** active Project `lead` | Target must be active workspace & project member (promoted to `lead` if needed) | `404 Not Found` | `409 Conflict` |
| Archive / Restore Project | `project:delete` | Project `lead` alone is **NOT** sufficient | `404 Not Found` | Restore allowed |
| Add / Update Role / Remove Project Member | `project:manage_members` **OR** active Project `lead` | Cannot demote/remove owner or last active `lead` (`409`) | `404 Not Found` | `409 Conflict` |
| Leave Project | `project:read` (must be active member) | Cannot leave if owner or last active `lead` (`409`) | `404 Not Found` | `409 Conflict` |
| View Project Responsibilities | `responsibility:read` | Active `ProjectMembership` required if `private` | `404 Not Found` / omitted | Allowed (read-only) |
| Create / Assign / Transfer Project Responsibility | `responsibility:assign` | Target assignee must be active `ProjectMembership` member; In-Charge != Admin | `404 Not Found` | `409 Conflict` |

---

## 11. Project Visibility and Access Rules

1. **`public` Projects:** Discoverable and readable by all active workspace members who hold `project:read` (including `workspace_viewer`).
2. **`private` Projects:** Discoverable and readable **only** by workspace members who have an `active` `ProjectMembership` row on that project. Non-members (including `workspace_owner` and `workspace_admin`) receive `404 Not Found` on all detail, member, and project-responsibility endpoints, and private projects are excluded from all directory/profile/overview lists.
3. **Workspace Membership Prerequisite:** Only `active` `WorkspaceMembership` records can be added to a project or designated as `ownerMembershipId`.

---

## 12. Project-Level Responsibility Integration

- Extend `responsibilities.service.ts` and `responsibilities.repository.ts` so `resolveScopeContext` handles `scopeType === 'project'`:
  - Looks up `Project` by `(workspaceId, scopeId)`.
  - Checks active `ProjectMembership` for the caller when `project.visibility === 'private'` (returning `404` to non-members).
  - Requires target assignees/transferees to hold an **active `ProjectMembership`** on that project (`400 BadRequestError` otherwise, per `OD-7.6`, for both public and private projects).
  - Hydrates `scopeName` with `Project.name` in directory, detail, and member profile responses.
- Update `responsibilityAccessPolicy.assertCanView` to enforce `404` when `scopeType === 'project' && projectVisibility === 'private' && !callerIsProjectMember`.
- On `ProjectMembership` removal or leave (and workspace member removal/departure), atomically end active/scheduled `ResponsibilityAssignment` rows scoped to that project for that `membershipId` (`status = 'ended'`, `endReason = 'project_member_removed'` / `'member_removed'`, `endedAt = now()`).
- Preserve all Module 6 rules: `responsibility:assign` required, no self-claiming, `allowMultipleAssignees`, single active `isInCharge` enforced by `uq_active_responsibility_in_charge` + `SELECT ... FOR UPDATE`, In-Charge != Admin, full assignment history preserved.

---

## 13. Workspace Isolation Strategy

1. Every `Project` and `ProjectMembership` row carries `workspaceId` (`@db.Uuid`).
2. Composite foreign keys (`[workspaceId, projectId]`, `[workspaceId, membershipId]`, `[workspaceId, ownerMembershipId]`) enforce tenant integrity inside PostgreSQL.
3. All repository queries include `workspaceId: context.workspaceId` from `req.workspace` (set by `requireWorkspace()`).
4. Cross-workspace IDs (e.g., passing a `projectId` or `membershipId` from Workspace B while authenticated in Workspace A) return `404 Not Found` (or `403 Forbidden` if the caller is not a member of Workspace A).

---

## 14. Testing Strategy

- **Shared Unit Tests (`packages/shared/src/projects.test.ts`, `responsibilities.test.ts`, `rbac.test.ts`):** Slug normalization, date range validation (`targetDate >= startDate`), `scopeType = 'project'` validation, `project:manage_members` registry assertions.
- **API Unit Tests (`project-access.policy.test.ts`):** Visibility (`public`/`private`), archived (`archivedAt !== null`) read-only guards, lead vs. RBAC permission checks, `project:delete` archive/restore guard.
- **API PostgreSQL Integration Tests (`projects.integration.test.ts`, `responsibilities.integration.test.ts`):**
  - Project CRUD, slug uniqueness, date validation, `completedAt` consistency, archive/restore preserving previous business status.
  - Project membership add/role-update/remove/leave, owner protection, last-lead protection, `removed` history + re-add via new record, atomic ownership transfer.
  - Private project isolation (`404` to non-member `workspace_owner`/`workspace_admin`).
  - Cross-workspace IDOR negative tests (`403`/`404`).
  - Workspace `removeMember` / `leaveWorkspace` cleanup of `ProjectMembership`, project-scoped `ResponsibilityAssignment`s, and `ownerMembershipId`.
  - Project-scoped responsibilities: create, assign (active project member required), transfer, In-Charge uniqueness, private-project `404` guard, automatic assignment end on project member removal.
- **Web Tests (`apps/web/src/features/projects/projects.test.tsx`):** Directory filtering, create/edit forms, member management, ownership transfer, project overview with responsibilities, permission-gated UI (`Can`).
- **Mobile Tests (`apps/mobile/src/features/projects/projects.test.ts`):** API client calls, query keys, route/helper logic.
- **Regression:** Full `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` across all packages (Modules 0–6).

---

## 15. Implementation Phases and Dependencies

1. **Phase 7.1 — Database & Shared Contracts:**
   - Update `schema.prisma`, create and apply Prisma migration (including `uq_active_project_member` partial unique index).
   - Update `@bitone/types` and `@bitone/shared` (`rbac.ts`, `responsibilities.ts`, `projects.ts`) + unit tests; run `seedRbac()`.
2. **Phase 7.2 — Backend Project Management:**
   - Implement `project-access.policy.ts`, `projects.repository.ts`, `projects.service.ts`, `projects.controller.ts`, `projects.routes.ts`, and `workspace.service.ts` cleanup hooks.
   - Add unit and PostgreSQL integration tests.
3. **Phase 7.3 — Project-Level Responsibility Integration:**
   - Extend `responsibility-access.policy.ts`, `responsibilities.repository.ts`, and `responsibilities.service.ts` for `scopeType = 'project'` (including active project member requirement and member-removal cleanup).
   - Add project-responsibility integration tests.
4. **Phase 7.4 — Web Project Management:**
   - Implement `apps/web/src/features/projects/` (`api.ts`, `hooks.ts`, 6 pages), update `AppRouter.tsx`, `Sidebar.tsx`, `WorkspaceOverviewPage.tsx`, `MemberProfilePage.tsx`, and `responsibilities` pages; add RTL tests.
5. **Phase 7.5 — Mobile Project Management:**
   - Implement `apps/mobile/src/features/projects/` (`api.ts`, `hooks.ts`, 6 screens), update `AppNavigator.tsx`, `HomeScreen.tsx`, `WorkspaceOverviewScreen.tsx`, `MemberProfileScreen.tsx`, and `responsibilities` screens; add Vitest tests.
6. **Phase 7.6 — Integration, Verification & Documentation:**
   - Run full monorepo `format:check`, `typecheck`, `lint`, `test`, `build`.
   - Create `docs/modules/project-management/MODULE_COMPLETION_REPORT.md` and update `docs/project/PROJECT_STATUS.md`.

---

## 16. Risks and Deferred Items

- **Risks:**
  - *Windows Prisma DLL Lock:* `prisma generate` can hit `EPERM` if a Node process holds `query_engine-windows.dll.node`; ensure dev servers are stopped before running migrations.
  - *Private Project Leakage in Future Modules:* Modules 8 (Tasks), 9 (Milestones), 15 (Reports), and 16 (Search) will depend on `ProjectAccessPolicy`; keeping `projectAccessPolicy` centralized and reusable mitigates drift.
- **Deferred Items (Out of Scope for Module 7):**
  - `OD-7.7` — Optional `groupId` association on projects (deferred).
  - `OD-7.8` — Project activity endpoint and feed (deferred to Module 14).

---

## 17. Acceptance Criteria

- [ ] `Project` and `ProjectMembership` models + partial unique index `uq_active_project_member` migrated cleanly to `bitone` and `bitone_test`.
- [ ] `project:manage_members` registered in `PERMISSION_REGISTRY` and synced via `seedRbac()`.
- [ ] All project CRUD, lifecycle (`planned`, `active`, `on_hold`, `completed`, `archivedAt` preservation, `completedAt` consistency), atomic ownership transfer, membership (`active`/`removed`, owner & last-lead guards), and project-scoped responsibility endpoints implemented and verified with Supertest + real PostgreSQL.
- [ ] Private project `404` isolation, active-project-member assignment guard, and cross-workspace isolation verified via negative tests.
- [ ] Web pages and Mobile screens implemented with full parity, permission-aware controls, and tests.
- [ ] `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass with zero regressions in Modules 0–6.
- [ ] Separate Conventional Commits created per logical change; `MODULE_COMPLETION_REPORT.md` and `PROJECT_STATUS.md` updated.
