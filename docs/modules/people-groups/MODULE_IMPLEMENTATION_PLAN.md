# Module 5: People & Groups — Detailed Implementation Plan

- **Module:** `05 — People & Groups`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one` (`D:\projects\BITone`)
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Draft — Decisions OD-5.1–OD-5.5 Approved; OD-5.6 Open for Architecture Review (Not Implementation-Approved)`
- **Prerequisites:**
  - Module 0: Project Foundation (`COMPLETE`)
  - Module 1: Platform Foundation (`COMPLETE`)
  - Module 2: Authentication & Identity (`COMPLETE`)
  - Module 3: Roles & Permissions (`COMPLETE`)
  - Module 4: Workspace Management (`COMPLETE`)

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md#module-5-people--groups)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Summary:** Deliver workspace-scoped **People Directory**, **Member Profile & Lifecycle Extensions**, **Organisational Groups** (public and private), **Group Membership & Group Leader Management**, and **Server-Side Group-Level Access Control** across Backend, Shared Packages, Web, and Mobile.

---

## 2. Review of Existing Foundations (Reuse vs. Extend)

Inspection of Modules 0–4 confirms the following foundations already exist and **must be reused rather than duplicated**:

| Area | Existing Foundation | Reuse / Extend Decision |
|---|---|---|
| **Global Identity & Auth** | `User`, `AuthSession`, `PasswordResetToken`, `requireAuth` (`req.auth`) | **Reuse** as global identity. Never store workspace-specific attributes on `User`. |
| **Workspace & Tenancy** | `Workspace`, `WorkspaceSettings`, `WorkspaceMembership` (`@@unique([workspaceId, userId])`, `@@unique([workspaceId, id])`), `requireWorkspace()` (`req.workspace: WorkspaceContext`) | **Reuse** `requireWorkspace()` on every Module 5 route. **Extend** `WorkspaceMembership` with workspace-scoped profile metadata (`jobTitle`, `department`, `bio`, `location`). |
| **Member Lifecycle** | `workspace.service.ts` (`listMembers`, `addMember`, `updateMembershipStatus`, `removeMember`, `leaveWorkspace`, `assertNotLastWorkspaceOwner`) | **Reuse** membership lifecycle & last-owner guardrail. **Extend** `removeMember`, `leaveWorkspace`, and `updateMembershipStatus` (`suspended`) to cleanly handle `GroupMembership` cleanup/retention rules. |
| **RBAC & Permissions** | `Permission`, `Role`, `RolePermission`, `UserRoleAssignment`, `AuthorizationAuditLog`, `requirePermission()`, `evaluatePermissions()`, `SCOPE_INHERITANCE_PARENTS` (`group: ['workspace', 'platform']`) | **Reuse** `requirePermission()` and `AuthorizationAuditLog`. Pre-seeded permissions `user:read`, `user:update`, `group:read`, `group:create`, `group:update`, `group:delete`, `group:manage_members` are already in `PERMISSION_REGISTRY`. |
| **Web Member UI** | `WorkspaceMembersPage` (`/workspaces/:workspaceId/members`), `WorkspaceInvitationsPage`, `WorkspaceSwitcher`, `Can` component | **Reuse & Extend** `WorkspaceMembersPage` with search/filter/profile links instead of creating a duplicate member management table. Add People Directory / Profile and Groups pages under `apps/web/src/features/people-groups/`. |
| **Mobile Navigation & UI** | `AppNavigator.tsx` (state-based route switcher), `WorkspaceMembersScreen`, `MobileCan` component, `useMobileWorkspaceStore` | **Reuse & Extend** `WorkspaceMembersScreen`. Navigation target (`AppNavigator.tsx` vs. `expo-router`) is **OPEN** pending Architecture Review (`OD-5.6`). |
| **Database Decisions** | `DB-000` through `DB-004` accepted in [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md) | **Follow** `DB-000`–`DB-004`: single shared PostgreSQL DB, multi-workspace membership, multiple owners + last-owner guardrail, application-layer `WorkspaceContext` + composite FKs `(workspaceId, id)`, soft archival. |

---

## 3. Scope and Out-of-Scope Functionality

### In Scope
- **People Directory:** Paginated, searchable, filterable, sortable listing of workspace members (`GET /workspaces/:workspaceId/people`).
- **Member Profile:** Workspace-scoped profile viewing and permitted editing (self-edit for own profile fields; admin/permitted edit via `user:update` / `workspace:manage_members`).
- **Member Management Integration:** Seamless integration with existing `WorkspaceMembership` status (`active`, `suspended`, `left`, `removed`), role visibility, and last-owner protection.
- **Groups:** Workspace-scoped `Group` CRUD (create, list/discover, view detail, edit metadata, archive/unarchive), supporting `public` and `private` visibility.
- **Group Membership & Leaders:** Add/remove group members, self-join/leave for public groups, assign/revoke `leader` vs. `member` group role, last-leader protection on active groups (or explicit archival rule).
- **Group-Level Access Control:** Backend-enforced visibility & mutation policies distinguishing workspace-level RBAC from group-level `leader`/`member` capabilities.

### Out of Scope (Strictly Deferred)
- **Responsibility Management & In-Charge Authority** → Deferred to **Module 6**.
- **Project Management & Project Memberships** → Deferred to **Module 7**.
- **Task Management** → Deferred to **Module 8**.
- **Communication Channels / Messaging** → Deferred to **Module 11**.
- **Notifications (in-app / push)** → Deferred to **Module 13**.
- **Global Search / Cross-Entity Search** → Deferred to **Module 16**.

---

## 4. Detailed Functional Requirements

### A. People Directory
| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-5.1` | List workspace members with pagination (`page`, `limit`), search (`q` matching `displayName`, `email`, `jobTitle`, `department`), filtering (`status`, `roleId`, `groupId`), and sorting (`displayName`, `joinedAt`). | Must | Default shows `active` members; viewing `suspended`/`removed` requires `workspace:manage_members`. |
| `FR-5.2` | View a workspace member's profile (`WorkspaceMembership` ID), showing global `displayName` & `email`, workspace `jobTitle`, `department`, `bio`, `location`, `status`, `joinedAt`, workspace roles, and **visible** group memberships (private groups hidden unless caller is also a member of that private group). | Must | Prevents private group leakage via member profiles. |
| `FR-5.3` | Allow a member to update their own workspace profile (`jobTitle`, `department`, `bio`, `location`) and allow users with `user:update` (or `workspace:manage_members`) to update permitted workspace profile fields. | Must | Does not allow editing global `email` or `passwordHash` here. |

### B. Member Management
| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-5.4` | Reuse Module 4 member management (`addMember`, `updateMembershipStatus`, `removeMember`, `leaveWorkspace`) and enforce last-owner guardrail. | Must | Extend `WorkspaceMembersPage` / `WorkspaceMembersScreen` with links to member profile & directory filters. |
| `FR-5.5` | When a workspace member is `removed` or `left`, atomically remove their `GroupMembership` records in that workspace (and audit the cleanup). When `suspended`, retain `GroupMembership` records but block workspace/group access via `requireWorkspace()`. | Must | Prevents orphaned active group memberships and preserves reactivation continuity on suspension. |

### C. Groups
| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-5.6` | Create a group (`name`, optional `slug`, `description`, `visibility`: `public` \| `private`) within the active workspace; creator becomes initial `leader` in `GroupMembership`. | Must | Requires `group:create` at workspace scope. |
| `FR-5.7` | List/discover groups in the workspace with pagination, search (`q`), filtering (`visibility`, `status`: `active` \| `archived`, `membership`: `all` \| `mine`), and sorting (`name`, `createdAt`, `memberCount`). | Must | Returns `public` groups and **only** `private` groups where the caller has a `GroupMembership` (`OD-5.2`). Workspace admins/owners do not see private groups they do not belong to. |
| `FR-5.8` | View group detail (`id`, `name`, `slug`, `description`, `visibility`, `status`, `memberCount`, `leaderCount`, caller's `myGroupRole`, `createdAt`, `updatedAt`). | Must | Returns `404` (not `403`) for non-members attempting to access a `private` group by ID/slug to prevent existence leakage (`OD-5.2`). |
| `FR-5.9` | Update group metadata (`name`, `slug`, `description`, `visibility`) and archive/unarchive a group (`status`: `archived` \| `active`, `archivedAt`). | Must | Metadata update allowed for workspace `group:update` or group `leader`. Archive/unarchive restricted to `group:delete` holders only (`OD-5.4`); archiving preserves `GroupMembership` records as read-only (`OD-5.3`). |
| `FR-5.10` | Manage group memberships: list group members (paginated, searchable), add active workspace members, remove group members, promote/demote `leader` ↔ `member`, and self-join/self-leave for `public` groups. | Must | Target user must have an `active` `WorkspaceMembership`. Self-join blocked for `workspace_viewer` (`OD-5.1`). All membership mutations blocked while group is `archived` (`OD-5.3`). Last `leader` cannot leave or be removed while active (`OD-5.5`). |

### D. Group-Level Access Control
| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-5.11` | Enforce all group visibility and mutation rules server-side in `GroupAccessPolicy` + `GroupService`. | Must | Never rely on UI hiding for security. |
| `FR-5.12` | **Group Leader vs. Admin Separation:** Being a `leader` of Group A grants capabilities **only** within Group A (`update` Group A metadata, `manage_members` in Group A, promote/demote within Group A). It grants **zero** workspace-wide admin permissions and **zero** access to Group B. | Must | Enforced in policy checks; verified by negative tests. |

---

## 5. Group-Level Access Control Matrix

| Action | `workspace_viewer` (non-member) | `workspace_member` (non-member) | Group `member` | Group `leader` | `workspace_admin` / `workspace_owner` (`group:*`) |
|---|---|---|---|---|---|
| Discover `public` group | Yes (`group:read`) | Yes | Yes | Yes | Yes |
| Discover `private` group | **No** | **No** | Yes | Yes | **No** unless member (`OD-5.2`) |
| View `public` group & members | Yes | Yes | Yes | Yes | Yes |
| View `private` group & members | **No** (`404`) | **No** (`404`) | Yes | Yes | **No** (`404`) unless member (`OD-5.2`) |
| Self-join `public` group | **No** (`OD-5.1`) | Yes | N/A | N/A | Yes |
| Self-join `private` group | **No** | **No** | N/A | N/A | **No** (must be added) |
| Leave group (self, active group) | N/A | N/A | Yes | Yes **only if not last leader** (`OD-5.5`) | Yes (if member & not last leader) |
| Create group | **No** | **No** (unless granted `group:create`) | **No** | **No** | Yes (`group:create`) |
| Edit group metadata | **No** | **No** | **No** | **Yes** (own group only) | Yes (`group:update`, if visible/member) |
| Add / remove / promote members (active group) | **No** | **No** | **No** | **Yes** (own group only; last-leader guard `OD-5.5`) | Yes (`group:manage_members`, if visible/member) |
| Modify memberships while `archived` | **No** (`409`) | **No** (`409`) | **No** (`409`) | **No** (`409`) | **No** (`409` — read-only per `OD-5.3`) |
| Archive / unarchive group | **No** | **No** | **No** | **No** (`OD-5.4`) | Yes (`group:delete` only, `OD-5.4`) |

---

## 6. Backend & Database Architecture

### 6.1 Prisma Schema Changes (`apps/api/prisma/schema.prisma`)

1. **Extend `WorkspaceMembership`** (workspace-scoped profile fields):
   - `jobTitle String? @map("job_title")`
   - `department String?`
   - `bio String?`
   - `location String?`
   - Relation: `groupMemberships GroupMembership[]`

2. **Add `Group` (`groups`)**:
   - `id String @id @default(uuid()) @db.Uuid`
   - `workspaceId String @map("workspace_id") @db.Uuid`
   - `name String`
   - `slug String`
   - `description String?`
   - `visibility String @default("public")` (`'public' | 'private'`)
   - `status String @default("active")` (`'active' | 'archived'`)
   - `createdByUserId String? @map("created_by_user_id") @db.Uuid`
   - `archivedAt DateTime? @map("archived_at") @db.Timestamptz`
   - `createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz`
   - `updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz`
   - Constraints & Indexes:
     - `@@unique([workspaceId, slug])`
     - `@@unique([workspaceId, id])` (enables composite FK from child tables)
     - `@@index([workspaceId, status])`
     - `@@index([workspaceId, visibility, status])`
     - `@@map("groups")`

3. **Add `GroupMembership` (`group_memberships`)**:
   - `id String @id @default(uuid()) @db.Uuid`
   - `workspaceId String @map("workspace_id") @db.Uuid`
   - `groupId String @map("group_id") @db.Uuid`
   - `membershipId String @map("membership_id") @db.Uuid`
   - `role String @default("member")` (`'member' | 'leader'`)
   - `addedByUserId String? @map("added_by_user_id") @db.Uuid`
   - `joinedAt DateTime @default(now()) @map("joined_at") @db.Timestamptz`
   - `createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz`
   - `updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz`
   - Composite Foreign Keys (physical cross-workspace prevention):
     - `group Group @relation(fields: [workspaceId, groupId], references: [workspaceId, id], onDelete: Cascade)`
     - `workspaceMembership WorkspaceMembership @relation(fields: [workspaceId, membershipId], references: [workspaceId, id], onDelete: Cascade)`
   - Constraints & Indexes:
     - `@@unique([workspaceId, groupId, membershipId])`
     - `@@index([workspaceId, membershipId])`
     - `@@index([workspaceId, groupId, role])`
     - `@@map("group_memberships")`

### 6.2 Shared Contracts (`packages/types`, `packages/shared`)
- **`@bitone/types`:** `GroupVisibility`, `GroupStatus`, `GroupMemberRole`, `PersonDirectoryItemDto`, `PersonProfileDto`, `GroupSummaryDto`, `GroupDetailDto`, `GroupMembershipDto`.
- **`@bitone/shared` (`packages/shared/src/people-groups.ts`):**
  - `normalizeGroupSlug`, `groupSlugSchema`
  - `peopleDirectoryQuerySchema` (`page`, `limit`, `q`, `status`, `roleId`, `groupId`, `sortBy`, `sortOrder`)
  - `updateMemberProfileSchema` (`jobTitle`, `department`, `bio`, `location`, `.strict()`)
  - `createGroupSchema`, `updateGroupSchema`, `listGroupsQuerySchema`
  - `addGroupMemberSchema`, `updateGroupMemberRoleSchema`, `listGroupMembersQuerySchema`
  - Param schemas: `memberProfileParamsSchema` (`workspaceId`, `membershipId`), `groupIdParamSchema` (`workspaceId`, `groupId`), `groupMembershipParamsSchema` (`workspaceId`, `groupId`, `membershipId`).

### 6.3 Backend Module (`apps/api/src/modules/people-groups/`)
- Layering: `people-groups.routes.ts` → `people-groups.controller.ts` → `people.service.ts` / `groups.service.ts` / `group-access.policy.ts` → `people.repository.ts` / `groups.repository.ts`.
- Every route pipeline: `requireAuth` → `validateRequest(...)` → `requireWorkspace()` → `requirePermission(...)` (workspace scope) → service/policy check.

### 6.4 Planned API Endpoints (`/api/v1/workspaces/:workspaceId/...`)

| Method | Path | AuthZ / Policy | Purpose |
|---|---|---|---|
| `GET` | `/people` | `workspace:read` or `user:read` | Paginated, searchable, filterable People Directory |
| `GET` | `/people/:membershipId` | `user:read` (private groups filtered) | View member profile & visible groups |
| `PATCH` | `/people/:membershipId` | Self (`membershipId === req.workspace.membershipId`) OR `user:update` | Update workspace-scoped member profile |
| `GET` | `/groups` | `group:read` + visibility filter | Paginated, searchable Groups Directory |
| `POST` | `/groups` | `group:create` | Create group (creator becomes `leader`) |
| `GET` | `/groups/:groupId` | `group:read` + `GroupAccessPolicy.canView` | Get group detail (`404` if hidden private group) |
| `PATCH` | `/groups/:groupId` | `GroupAccessPolicy.canUpdate` (`group:update` or group `leader`) | Update group metadata / visibility |
| `POST` | `/groups/:groupId/archive` | `GroupAccessPolicy.canArchive` | Archive active group |
| `POST` | `/groups/:groupId/unarchive` | `GroupAccessPolicy.canArchive` | Restore archived group |
| `GET` | `/groups/:groupId/members` | `GroupAccessPolicy.canView` | Paginated group member list |
| `POST` | `/groups/:groupId/members` | `GroupAccessPolicy.canManageMembers` | Add workspace member(s) to group |
| `POST` | `/groups/:groupId/join` | `GroupAccessPolicy.canSelfJoin` | Self-join a `public` active group |
| `POST` | `/groups/:groupId/leave` | Active `GroupMembership` + last-leader guard | Self-leave a group |
| `PATCH` | `/groups/:groupId/members/:membershipId` | `GroupAccessPolicy.canManageMembers` | Change group member role (`member` ↔ `leader`) |
| `DELETE` | `/groups/:groupId/members/:membershipId` | `GroupAccessPolicy.canManageMembers` + last-leader guard | Remove member from group |

---

## 7. Web & Mobile Application Planning

### 7.1 Web Application (`apps/web/src/features/people-groups/`)
- **Routes in `AppRouter.tsx`:**
  - `/workspaces/:workspaceId/people` → `PeopleDirectoryPage` (search, role/group/status filters, sort, pagination)
  - `/workspaces/:workspaceId/people/:membershipId` → `MemberProfilePage` (profile details, inline/modal edit for self or `user:update`, visible group badges)
  - `/workspaces/:workspaceId/members` → **Reuse & extend** `WorkspaceMembersPage` (link each member to `/people/:membershipId`, keep status/remove/leave actions)
  - `/workspaces/:workspaceId/groups` → `GroupsDirectoryPage` (All / My Groups tabs, search, visibility filter, Create Group CTA gated by `group:create`)
  - `/workspaces/:workspaceId/groups/new` → `CreateGroupPage`
  - `/workspaces/:workspaceId/groups/:groupId` → `GroupDetailPage` (overview, join/leave button, tabs or sections for Members & Settings/Archive gated by `canManageMembers` / `canUpdate`)
  - `/workspaces/:workspaceId/groups/:groupId/edit` → `EditGroupPage` (or inline Settings tab on `GroupDetailPage`)
- **State & Caching:** TanStack Query keys prefixed with `['workspace', workspaceId, 'people', ...]` and `['workspace', workspaceId, 'groups', ...]` to guarantee cache isolation on workspace switch.

### 7.2 Mobile Application (`apps/mobile/src/features/people-groups/`)
> **Pending Architecture Decision (`OD-5.6`):** Screen components and TanStack Query hooks below are platform-agnostic, but route registration (`AppNavigator.tsx` state routes vs. `expo-router` file-based routes) remains **OPEN** pending Architecture Review.

- **Provisional Screens & Entry Points** (from `WorkspaceOverviewScreen`, wired via `AppNavigator.tsx` if Option A is approved, or `app/` routes if Option B is approved):
  - `PeopleDirectoryScreen`
  - `MemberProfileScreen` (param: `membershipId`)
  - `GroupsDirectoryScreen`
  - `CreateGroupScreen`
  - `GroupDetailScreen` (param: `groupId` — overview, join/leave, manage members link, edit/archive actions)
  - `GroupMembersScreen` (param: `groupId` — add member picker from workspace people, promote/demote leader, remove member)
  - `EditGroupScreen` (param: `groupId`)
  - **Reuse & extend** `WorkspaceMembersScreen` with navigation to `MemberProfileScreen`.

---

## 8. Security, Edge Cases & Mandatory Test Boundaries

1. **Private Group Data Leakage:** Non-members (including `workspace_admin` and `workspace_owner` who are not members per `OD-5.2`) must receive `404` on `GET /groups/:groupId` and `GET /groups/:groupId/members`, and must not see private groups in `GET /groups` or on another user's `GET /people/:membershipId` profile.
2. **Cross-Workspace Isolation:** Attempting to access `/workspaces/B/groups/:groupInA`, add a Workspace A user to a Workspace B group, or tamper with `workspaceId` in request bodies must fail (`403`/`404`/`400`), backed by composite FKs in PostgreSQL.
3. **Group Leader & Viewer Privilege Boundaries:** A `leader` of Group 1 cannot modify Group 2, cannot archive/unarchive Group 1 without `group:delete` (`OD-5.4`), cannot create groups (unless holding `group:create`), and cannot manage workspace members or settings. A `workspace_viewer` cannot self-join public groups (`OD-5.1`).
4. **Workspace Member Removal / Suspension:** Removing or leaving a workspace must atomically clean up `GroupMembership` rows; suspending blocks `requireWorkspace()` access immediately.
5. **Last-Leader & Archived Group Guards (`OD-5.3`, `OD-5.5`):** The last `leader` of an active group cannot leave, be removed, or be demoted while the group remains active (`409 Conflict`, enforced atomically in a transaction to prevent concurrent races); leadership must be transferred or the group archived first. Archived groups preserve `GroupMembership` records as read-only and reject all membership additions, self-joins, leaves, removals, and role changes (`409 Conflict`) until unarchived.
6. **Last Workspace Owner Guard:** Preserved from Module 4 (`409 Conflict`).

---

## 9. Sequential Submodule Breakdown

| Submodule | Objectives | Key Deliverables | Dependencies |
|---|---|---|---|
| **5.1: Schema & Shared Contracts** | Add `Group`, `GroupMembership`, `WorkspaceMembership` profile columns, DTOs, and Zod schemas. | Prisma migration, `@bitone/types`, `@bitone/shared` schemas + Vitest unit tests. | Module 4 |
| **5.2: People Directory & Profiles API** | Implement paginated directory, member profile read/update, and group cleanup on member removal. | `people.repository.ts`, `people.service.ts`, `people-groups.controller.ts`, `workspace.service.ts` cleanup hook, Supertest integration tests. | 5.1 |
| **5.3: Groups & Access Control API** | Implement Group CRUD, archival, membership, leader roles, and `GroupAccessPolicy`. | `groups.repository.ts`, `groups.service.ts`, `group-access.policy.ts`, routes, Supertest security & isolation tests. | 5.1, 5.2 |
| **5.4: Web People & Groups UI** | Build Web directory, profile, groups pages, and extend `WorkspaceMembersPage`. | `apps/web/src/features/people-groups/*`, `AppRouter.tsx`, `WorkspaceOverviewPage.tsx`, RTL tests + Playwright E2E specs. | 5.2, 5.3 |
| **5.5: Mobile People & Groups UI** | Build Mobile directory, profile, groups screens, and extend `WorkspaceMembersScreen`. | `apps/mobile/src/features/people-groups/*`, `AppNavigator.tsx`, `WorkspaceOverviewScreen.tsx`, Vitest tests. | 5.2, 5.3 |
| **5.6: Verification & Documentation** | Run full monorepo checks, security verification, and completion docs. | `pnpm format:check`, `typecheck`, `lint`, `test`, `build`, `MODULE_COMPLETION_REPORT.md`, `PROJECT_STATUS.md`. | 5.4, 5.5 |

---

## 10. Decisions & Open Architecture Review

### 10.1 Approved Decisions (`OD-5.1` – `OD-5.5`)

#### `OD-5.1` — Workspace Viewer Self-Joining Public Groups
- **Status: APPROVED**
- **Decision:**
  - Restrict self-joining public groups to active workspace members who are not `workspace_viewer`.
  - Workspace viewers cannot self-join public groups.
  - Enforced server-side in `GroupAccessPolicy.canSelfJoin` / `groups.service.ts` (not only via UI hiding).

#### `OD-5.2` — Workspace Admin / Owner Access to Private Groups
- **Status: APPROVED**
- **Decision:**
  - Private groups are visible **only** to their members (`GroupMembership` holders).
  - Workspace owners and admins do **not** automatically gain visibility into private groups when they are not members.
  - Applied consistently across group directory listings (`GET /groups`), direct group lookups (`GET /groups/:groupId`), group member lists (`GET /groups/:groupId/members`), member profiles (`GET /people/:membershipId`), and all related API access.

#### `OD-5.3` — Group Archive and Membership Preservation
- **Status: APPROVED**
- **Decision:**
  - Archiving a group preserves all existing `GroupMembership` records.
  - Archived groups are read-only for historical membership purposes: block new membership additions, self-joining, leaving, removals, and role changes while `status === 'archived'` (`409 Conflict`).
  - Unarchiving restores the group's `active` state without deleting or recreating historical membership records.

#### `OD-5.4` — Who Can Archive a Group
- **Status: APPROVED**
- **Decision:**
  - Only users with the applicable `group:delete` permission can archive or unarchive groups.
  - Being a group `leader` alone does **not** grant archive/unarchive authority.
  - Group leadership must never implicitly grant workspace Admin privileges.

#### `OD-5.5` — Last Group Leader Leaving
- **Status: APPROVED**
- **Decision:**
  - The last `leader` of an active group cannot leave, be removed, or be demoted while the group remains `active` (`409 Conflict`).
  - Leadership must first be transferred to another eligible member, or the group must be archived (`group:delete`) before the last leader leaves.
  - Enforced atomically inside a Prisma transaction (`prisma.$transaction`) to prevent concurrent operations from leaving an active group without a leader.

---

### 10.2 Open Decisions (`OD-5.6`)

#### `OD-5.6` — Mobile Navigation Architecture
- **Status: OPEN — ARCHITECTURE REVIEW REQUIRED**
- **Module 1 Approved Baseline & Documentation Evidence:**
  - `docs/modules/01-platform-foundation/MODULE_IMPLEMENTATION_PLAN.md` (lines 150, 212, 261–263) listed `@react-navigation/native` vs. `expo-router` vs. a minimal screen-state shell as an Open Question for Module 1.
  - `docs/modules/01-platform-foundation/MODULE_COMPLETION_REPORT.md` (lines 51, 121) explicitly recorded the accepted Module 1 outcome: `apps/mobile/src/navigation/AppNavigator.tsx` was created as a lightweight navigation shell, and *"Web and Mobile use lightweight routing/navigation shells without adding external router packages yet; router libraries can be introduced in Module 2 when authenticated routes are designed."*
  - Modules 2, 3, and 4 (`MODULE_IMPLEMENTATION_PLAN.md` and `MODULE_COMPLETION_REPORT.md`) continued extending `AppNavigator.tsx`. `docs/modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md` (lines 42–45, 373) explicitly noted that `AppNavigator.tsx` uses a custom React `useState` switcher (`unauthRoute` / `authRoute`) and that `expo-router` is not installed.
- **Current Implementation & Package Configuration:**
  - `apps/mobile/package.json`: Neither `expo-router` nor `@react-navigation/native` is installed.
  - `apps/mobile/app.json`: Configures `"scheme": "bitone"` and `"plugins": ["expo-secure-store"]`, with no `expo-router` plugin.
  - `apps/mobile/App.tsx`: Exports `src/App.tsx`, which renders `apps/mobile/src/navigation/AppNavigator.tsx` (145 lines, `useState`-based route switching across 16+ screens).
- **Discrepancy Analysis:**
  - The current `AppNavigator.tsx` is **not** a silent deviation from an implemented Expo Router setup — it reflects Module 1's documented deferral of external router packages, which was carried forward through Modules 2–4.
  - However, the Module 5 planning prompt specifies *"using Expo Router"*, creating an architectural decision point before adding 7 more screens in Module 5 (and upcoming deep-linking needs in Module 13 Notifications).
- **Viable Options & Migration Implications:**
  1. **Option A — Keep `AppNavigator.tsx` for Module 5 (Defer `expo-router` migration):**
     - *Pros:* Zero new dependencies, zero regression risk to existing Auth/RBAC/Workspace screens, fastest delivery for Module 5.
     - *Cons:* No native stack back-button history, no URL/deep-link routing (`bitone://`), and 7 more screens to migrate later when `expo-router` is adopted.
  2. **Option B — Adopt `expo-router` as a Dedicated Prerequisite Before Submodule 5.5:**
     - *Pros:* Establishes file-based routing (`app/`), typed route params, native back-stack UX, and deep-linking (`scheme: "bitone"`) before Module 5–13 scale up.
     - *Cons:* Requires installing `expo-router` + peer dependencies (`react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants`), migrating 16+ existing Auth/RBAC/Workspace screens, changing `package.json` `"main"` to `"expo-router/entry"`, updating `app.json` plugins, and re-verifying all Module 2–4 mobile flows before Module 5 mobile work starts.
- **Recommendation (Technical Justification):**
  - **Recommend Option A for Module 5**, keeping `AppNavigator.tsx` so Module 5 stays strictly scoped to People & Groups without bundling a 16-screen navigation rewrite and dependency upgrade into a domain module; schedule `expo-router` adoption as an explicit, standalone infrastructure task prior to Module 7/13 (when deep-linking is required). If immediate Expo Router adoption is preferred, execute Option B as a separate pre-Module-5 infrastructure milestone before Submodule 5.5 begins.
  - *Decision remains **OPEN** awaiting explicit user approval.*

---

## 11. Module 4 Build Readiness Check

Executed `pnpm build` (`turbo run build`) on `2026-12-04` without modifying any files:
- **Passed (4/5):** `@bitone/types:build`, `@bitone/shared:build`, `@bitone/web:build` (`tsc --noEmit && vite build`), `@bitone/mobile:build` (`tsc --noEmit`).
- **Failed (1/5):** `@bitone/api:build` (`prisma generate && tsc -p tsconfig.json`) failed with:
  `EPERM: operation not permitted, rename 'D:\projects\BITone\node_modules\.prisma\client\query_engine-windows.dll.node.tmp18724' -> 'D:\projects\BITone\node_modules\.prisma\client\query_engine-windows.dll.node'`
- **Blocker Assessment:** The Windows Prisma engine DLL file lock (`EPERM`) persists whenever a running Node/API process or editor language server holds `query_engine-windows.dll.node`. Before running `prisma generate` or `pnpm build` in Module 5 Submodule 5.1, any running `node` / API dev processes locking `.prisma/client` must be stopped (or `tsc -p tsconfig.json` run separately from `prisma generate`).

---

## 12. Git Commit Plan (For Approved Implementation Phase)

1. `feat(db): add group, group_membership, and member profile schema`
2. `feat(shared): add people directory and group contracts and zod schemas`
3. `feat(api): implement people directory and member profile endpoints`
4. `feat(api): implement groups, memberships, and group access control`
5. `test(api): add people and groups security and isolation tests`
6. `feat(web): implement people directory, profiles, and groups ui`
7. `feat(mobile): implement people directory, profiles, and groups screens`
8. `docs(modules): add module 5 completion report and update project status`
