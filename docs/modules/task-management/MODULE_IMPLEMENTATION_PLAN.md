# Module 8: Task Management — Detailed Implementation Plan

- **Module:** `08 — Task Management` (`task-management`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one` (`D:\projects\BITONE`)
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Approved & Implemented (OD-8.1–OD-8.8 Implemented as Recommended)`
- **Prerequisites:** Module 0 (`Project Foundation`), Module 1 (`Platform Foundation`), Module 2 (`Authentication & Identity`), Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`), Module 6 (`Responsibility Management`), Module 7 (`Project Management`) — all verified **COMPLETE**.

---

## 1. Module Objectives

Introduce workspace-scoped, project-integrated **Task Management** to BITone so teams can break down project work into actionable units, assign ownership for execution, track priorities, schedules, and lifecycle progress, and surface task views across Web and Mobile:

1. **Actionable Task Lifecycle:** Create, view, edit, transition, archive, and restore tasks with clear titles, descriptions, priorities (`low`, `medium`, `high`, `urgent`), start/due dates, and consistent `completedAt` / `archivedAt` timestamps.
2. **Task Assignment Distinct from Responsibilities:** Track task-execution assignees via a dedicated `TaskAssignment` model (preserving assignment history and enforcing active project membership), while keeping Module 6 `Responsibility` / `ResponsibilityAssignment` strictly for ongoing operational accountability (`In-Charge`).
3. **Strict Project & Workspace Isolation:** Respect Module 7's `public` vs. `private` project boundaries (`404` for non-members, including workspace owners/admins), enforce read-only behaviour on archived projects (`409 Conflict`), and atomically clean up active task assignments when a project or workspace member leaves or is removed.
4. **Actionable Discovery Views:** Deliver Project Task List, My Tasks, Member Assigned Tasks, Created-by-Me, Overdue / Due-Soon filters, and Status/Priority grouping across Web and Mobile without duplicating Module 9 (Calendar/Milestones), Module 11 (Communication), or Module 14 (Activity & Audit).

---

## 2. Existing Architecture Audit

Direct inspection of the repository confirms the following foundations:

- **Database (`apps/api/prisma/schema.prisma`):**
  - 18 existing models: `User`, `AuthSession`, `PasswordResetToken`, `Permission`, `Role`, `RolePermission`, `UserRoleAssignment`, `AuthorizationAuditLog`, `Workspace`, `WorkspaceSettings`, `WorkspaceMembership`, `WorkspaceInvitation`, `Group`, `GroupMembership`, `Responsibility`, `ResponsibilityAssignment`, `Project`, `ProjectMembership`.
  - Composite unique keys `@@unique([workspaceId, id])` on `WorkspaceMembership`, `Group`, `Responsibility`, and `Project` enable PostgreSQL-enforced tenant isolation via composite foreign keys.
- **RBAC (`packages/shared/src/rbac.ts`, `packages/types/src/index.ts`):**
  - `PERMISSION_REGISTRY` **already defines** all five Module 8 task permissions:
    - `task:read` (`['workspace', 'project', 'task']`)
    - `task:create` (`['workspace', 'project']`)
    - `task:update` (`['workspace', 'project', 'task']`)
    - `task:delete` (`['workspace', 'project', 'task']`)
    - `task:assign` (`['workspace', 'project', 'task']`)
  - `SCOPE_INHERITANCE_PARENTS` already defines `task: ['project', 'workspace', 'platform']`.
  - `SYSTEM_ROLE_DEFINITIONS`:
    - `platform_admin`, `workspace_owner`, `workspace_admin`: hold all 5 task permissions.
    - `workspace_member`: holds `task:read`, `task:create`, `task:update` (**does not** hold `task:delete` or `task:assign`).
    - `workspace_viewer`: holds `task:read` only.
- **Backend (`apps/api/src/`):**
  - Express 5 + `requireAuth` + `requireWorkspace()` + `requirePermission(key, { scopeResolver })` + `validateRequest`.
  - `apps/api/src/routes/v1/index.ts` mounts module routers under `/api/v1`.
  - `rbacRepository.createAuditLog` records authorization and mutation events.
- **Web (`apps/web/src/`):**
  - `AppRouter.tsx` uses client-side `window.history.pushState` routing inside `AppShell` (`Sidebar.tsx` + `Topbar.tsx`).
  - `Can` component and `useHasPermission` hook gate UI actions.
  - Established UI primitives: `PageHeader`, `Card`, `DataTable`, `SearchInput`, `Badge`, `Button`, `StatCard`, `ConfirmDialog`, `FormControls`, `FeedbackStates`, `UserAvatar`.
- **Mobile (`apps/mobile/src/`):**
  - `AppNavigator.tsx` + `AuthRoute` union in `HomeScreen.tsx` (lightweight state-based navigation; no Expo Router or React Navigation).
- **Current Test/Build Status (verified during planning):**
  - `@bitone/shared`: `vitest run` — **32/32 tests passed** (7 files).
  - `@bitone/web`: `vitest run` — **29/29 tests passed** (10 files).
  - `@bitone/mobile`: `vitest run` — **16/16 tests passed** (8 files).
  - *Note:* `pnpm.cmd typecheck` via Turborepo could not run in this sandbox due to an `EPERM` read restriction on `C:\Users\Admin\AppData\Roaming\turborepo\config.json`; `apps/api` PostgreSQL integration tests were not executed during this planning-only pass.

---

## 3. Module 7 Integration Audit

Inspection of the actual Module 7 implementation (`apps/api/src/modules/projects/`, `apps/api/src/modules/workspace/workspace.service.ts`, `apps/api/src/modules/responsibilities/responsibilities.service.ts`, `apps/api/prisma/schema.prisma`) confirms alignment with `MODULE_COMPLETION_REPORT.md` and surfaces key integration points for Module 8:

1. **`Project` & `ProjectMembership` Models:**
   - `Project` has `@@unique([workspaceId, id])`, `visibility` (`'public' | 'private'`), `status` (`'planned' | 'active' | 'on_hold' | 'completed'`), `archivedAt`, `completedAt`, `ownerMembershipId`.
   - `ProjectMembership` has `role` (`'lead' | 'member' | 'viewer'`), `status` (`'active' | 'removed'`), and partial unique index `uq_active_project_member` on `(workspace_id, project_id, membership_id) WHERE status = 'active'`.
2. **`ProjectAccessPolicy` (`project-access.policy.ts`):**
   - `assertCanView`: returns `404 NotFoundError` if `project.visibility === 'private' && project.myProjectRole === null`.
   - `assertNotArchived`: throws `409 ConflictError` when `project.archivedAt !== null`.
   - `project.myProjectRole === 'lead'` grants project-level metadata/member management without workspace Admin privileges.
3. **Member Removal & Cleanup Hooks:**
   - `projects.service.ts` (`removeProjectMemberTx`) locks the `projects` row `FOR UPDATE`, marks `ProjectMembership.status = 'removed'`, and atomically ends `ResponsibilityAssignment`s scoped to that project. **Module 8 must extend `removeProjectMemberTx` to also end active `TaskAssignment`s for that project.**
   - `workspace.service.ts` (`removeMember` and `leaveWorkspace`) atomically removes `ProjectMembership` rows, clears `Project.ownerMembershipId`, and ends `ResponsibilityAssignment`s. **Module 8 must extend both methods to also end active `TaskAssignment`s for that workspace member.**
4. **Project-Scoped Responsibilities:**
   - `responsibilities.service.ts` enforces `scopeType === 'project'` rules (`404` on private project non-members, active `ProjectMembership` required for assignees). Task assignments in Module 8 must remain **completely separate** from `Responsibility` / `ResponsibilityAssignment` and must **not** appear in Responsibility directories.
5. **No Discrepancies Found:** Module 7 code matches its completion report; one minor note is that `Project.ownerMembershipId` can become `null` if the owner is removed from the workspace (`workspace.service.ts` sets `ownerMembershipId: null`), which does not affect task ownership since tasks track `createdByMembershipId` / `createdByUserId` and `TaskAssignment`s independently.

---

## 4. Reusable Models, APIs, Services, and Components

| Layer | Existing Asset | Reuse in Module 8 |
|---|---|---|
| **Auth & Tenant** | `requireAuth`, `requireWorkspace()`, `WorkspaceContext` | Resolve `req.workspace` server-side on every task route. |
| **RBAC** | `PERMISSION_REGISTRY` (`task:*`), `requirePermission`, `evaluatePermissions`, `rbacRepository.createAuditLog` | Use existing `task:read`, `task:create`, `task:update`, `task:delete`, `task:assign` permissions with `project` / `task` scope inheritance (`['project', 'workspace', 'platform']`). |
| **Project Boundary** | `Project`, `ProjectMembership`, `projectAccessPolicy` | Validate project existence, `private` visibility (`404`), `archivedAt` read-only (`409`), and active `ProjectMembership` for assignees. |
| **Workspace Cleanup** | `workspace.service.ts` (`removeMember`, `leaveWorkspace`), `projects.service.ts` (`removeProjectMemberTx`) | Hook into existing `$transaction` blocks to end active `TaskAssignment`s atomically. |
| **Web UI** | `AppShell`, `Sidebar`, `Can`, `DataTable`, `Card`, `PageHeader`, `ConfirmDialog`, `SearchInput`, `Badge`, `FeedbackStates`, `UserAvatar` | Build `apps/web/src/features/tasks/` with existing design tokens and components. |
| **Mobile UI** | `AppNavigator.tsx`, `AuthRoute`, `FeedbackStates`, `authStyles`, `apiClient` | Add task screens to `apps/mobile/src/features/tasks/` and wire into `AppNavigator.tsx`, `WorkspaceOverviewScreen`, `ProjectOverviewScreen`, and `MemberProfileScreen`. |

---

## 5. Proposed Database Design

> **Note:** Exact models below depend on `OD-8.1`–`OD-8.7` approvals. Shown below is the **recommended** schema.

### 5.1 `Task` (`tasks`)
```prisma
model Task {
  id                    String    @id @default(uuid()) @db.Uuid
  workspaceId           String    @map("workspace_id") @db.Uuid
  projectId             String    @map("project_id") @db.Uuid
  parentTaskId          String?   @map("parent_task_id") @db.Uuid // Pending OD-8.5
  title                 String
  description           String?
  status                String    @default("todo") // Pending OD-8.2
  priority              String    @default("medium") // 'low' | 'medium' | 'high' | 'urgent'
  startDate             DateTime? @map("start_date") @db.Date
  dueDate               DateTime? @map("due_date") @db.Date
  completedAt           DateTime? @map("completed_at") @db.Timestamptz
  archivedAt            DateTime? @map("archived_at") @db.Timestamptz // Pending OD-8.3
  createdByMembershipId String?   @map("created_by_membership_id") @db.Uuid
  createdByUserId       String?   @map("created_by_user_id") @db.Uuid
  metadata              Json?
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt             DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  workspace           Workspace            @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  project             Project              @relation(fields: [workspaceId, projectId], references: [workspaceId, id], onDelete: Cascade)
  parentTask          Task?                @relation("TaskSubtasks", fields: [workspaceId, projectId, parentTaskId], references: [workspaceId, projectId, id], onDelete: Cascade)
  subtasks            Task[]               @relation("TaskSubtasks")
  createdByMembership WorkspaceMembership? @relation("TaskCreatedByMembership", fields: [workspaceId, createdByMembershipId], references: [workspaceId, id], onDelete: SetNull)
  createdBy           User?                @relation("TaskCreatedBy", fields: [createdByUserId], references: [id], onDelete: SetNull)
  assignments         TaskAssignment[]
  comments            TaskComment[]        // Pending OD-8.7

  @@unique([workspaceId, id])
  @@unique([workspaceId, projectId, id])
  @@index([workspaceId, projectId, status, archivedAt])
  @@index([workspaceId, projectId, priority, archivedAt])
  @@index([workspaceId, projectId, dueDate])
  @@index([workspaceId, projectId, parentTaskId])
  @@index([workspaceId, createdByMembershipId])
  @@map("tasks")
}
```
- **Composite FK Protection:** `[workspaceId, projectId] -> Project [workspaceId, id]` prevents cross-workspace or cross-project task attachment. `[workspaceId, projectId, parentTaskId] -> Task [workspaceId, projectId, id]` guarantees subtasks belong to the exact same workspace and project.
- **PostgreSQL 15+ Column-Level `ON DELETE SET NULL`:** As learned in Module 7 (`20261204123500_fix_project_owner_fk_set_null`), the migration for `created_by_membership_id` must use `ON DELETE SET NULL ("created_by_membership_id")` so `workspace_id` is never nulled.

### 5.2 `TaskAssignment` (`task_assignments`) — Pending `OD-8.4`
```prisma
model TaskAssignment {
  id               String    @id @default(uuid()) @db.Uuid
  workspaceId      String    @map("workspace_id") @db.Uuid
  taskId           String    @map("task_id") @db.Uuid
  membershipId     String    @map("membership_id") @db.Uuid
  status           String    @default("active") // 'active' | 'removed'
  assignedByUserId String?   @map("assigned_by_user_id") @db.Uuid
  removedByUserId  String?   @map("removed_by_user_id") @db.Uuid
  assignedAt       DateTime  @default(now()) @map("assigned_at") @db.Timestamptz
  removedAt        DateTime? @map("removed_at") @db.Timestamptz
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt        DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  task                Task                @relation(fields: [workspaceId, taskId], references: [workspaceId, id], onDelete: Cascade)
  workspaceMembership WorkspaceMembership @relation("TaskAssigneeWorkspaceMembership", fields: [workspaceId, membershipId], references: [workspaceId, id], onDelete: Cascade)
  assignedBy          User?               @relation("TaskAssignmentAssignedBy", fields: [assignedByUserId], references: [id], onDelete: SetNull)
  removedBy           User?               @relation("TaskAssignmentRemovedBy", fields: [removedByUserId], references: [id], onDelete: SetNull)

  @@index([workspaceId, taskId, status])
  @@index([workspaceId, membershipId, status])
  @@map("task_assignments")
}
```
- **Partial Unique Index (SQL Migration):** `uq_active_task_assignee` on `task_assignments("workspace_id", "task_id", "membership_id") WHERE "status" = 'active'` — prevents duplicate active assignees while preserving historical `'removed'` rows and allowing re-assignment via a new `'active'` record.

### 5.3 `TaskComment` (`task_comments`) — Pending `OD-8.7`
```prisma
model TaskComment {
  id                 String    @id @default(uuid()) @db.Uuid
  workspaceId        String    @map("workspace_id") @db.Uuid
  taskId             String    @map("task_id") @db.Uuid
  authorMembershipId String?   @map("author_membership_id") @db.Uuid
  authorUserId       String?   @map("author_user_id") @db.Uuid
  body               String
  editedAt           DateTime? @map("edited_at") @db.Timestamptz
  deletedAt          DateTime? @map("deleted_at") @db.Timestamptz
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt          DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  task             Task                 @relation(fields: [workspaceId, taskId], references: [workspaceId, id], onDelete: Cascade)
  authorMembership WorkspaceMembership? @relation("TaskCommentAuthorMembership", fields: [workspaceId, authorMembershipId], references: [workspaceId, id], onDelete: SetNull)
  author           User?                @relation("TaskCommentAuthor", fields: [authorUserId], references: [id], onDelete: SetNull)

  @@index([workspaceId, taskId, createdAt])
  @@map("task_comments")
}
```

---

## 6. Database & Product Decisions Requiring Approval (`OD-8.1`–`OD-8.8`)

All items below are **OPEN FOR USER APPROVAL**. Recommendations are not treated as approved decisions.

### `OD-8.1` — Project Association Requirement
- **Question:** Must every task belong to a `Project` (`projectId` required), or should Module 8 also allow standalone workspace tasks (`projectId` nullable)?
- **Options:**
  - **Option A (Recommended): Require `projectId` on every task.**
  - **Option B:** Make `projectId` nullable so tasks can exist at workspace level without a project.
- **Pros / Cons:**
  - *Option A:* Cleanly inherits Module 7 visibility (`public`/`private`), membership, and archival rules; matches `SCOPE_INHERITANCE_PARENTS.task = ['project', 'workspace', 'platform']`; avoids building a parallel access policy for standalone tasks. Con: users must pick or create a project (e.g. a general workspace project) before creating a task.
  - *Option B:* Allows quick ad-hoc workspace tasks. Con: requires separate visibility rules, separate assignee validation (any workspace member vs. project member), and complicates "My Tasks" and permission inheritance.
- **Recommendation:** **Option A** (require `projectId`).
- **Consequences:** All tasks are created under `/workspaces/:workspaceId/projects/:projectId/tasks`; `projectId` can be made nullable in a future module if standalone tasks are ever requested.

### `OD-8.2` — Task Status Set and Transition Rules
- **Question:** Which task statuses should Module 8 support, and should transitions be flexible or restricted?
- **Options:**
  - **Option A:** 4 statuses (`todo`, `in_progress`, `completed`, `cancelled`).
  - **Option B:** 5 statuses (`todo`, `in_progress`, `blocked`, `completed`, `cancelled`).
  - **Option C (Recommended):** 6 statuses (`todo`, `in_progress`, `in_review`, `blocked`, `completed`, `cancelled`) with **flexible transitions** between any non-archived statuses.
- **Pros / Cons:**
  - *Option A:* Simplest UI, but cannot distinguish blocked or review-pending work.
  - *Option B:* Captures blockers without review state.
  - *Option C:* Covers real engineering & coordination workflows (`in_review`, `blocked`) while flexible transitions avoid frustrating rigid state-machine errors.
- **Recommendation:** **Option C** (`todo`, `in_progress`, `in_review`, `blocked`, `completed`, `cancelled`), setting `completedAt = now()` when entering `completed` and clearing `completedAt = null` when reopening from `completed` or `cancelled`.
- **Consequences:** Status enum and badge styles across Shared/API/Web/Mobile cover all 6 states; reopening is a single status update.

### `OD-8.3` — Task Deletion vs. Archival (`archivedAt`)
- **Question:** Should deleting a task permanently delete the row, or use `archivedAt` soft-archival + restore (matching Module 7)?
- **Options:**
  - **Option A (Recommended):** Separate `archivedAt` (`DateTime?`) archival + restore (`POST .../archive` & `POST .../restore`), preserving the previous business `status` and making archived tasks read-only (`409 Conflict`).
  - **Option B:** Hard `DELETE` only.
- **Pros / Cons:**
  - *Option A:* Preserves assignment history, subtasks, and future Module 14 audit/activity references; prevents accidental data loss; mirrors `Project.archivedAt` (`OD-7.2`). Con: adds archive/restore endpoints and `archived` filter.
  - *Option B:* Simpler schema, but permanently destroys task and assignment history.
- **Recommendation:** **Option A** (`archivedAt` soft-archival + restore).
- **Consequences:** Archived tasks are hidden by default (`archived = 'active'`) and read-only until restored; `task:delete` (or project `lead`) is required to archive/restore.

### `OD-8.4` — Task Assignment Model (Single vs. Multiple Assignees)
- **Question:** Should a task have a single `assigneeMembershipId` column, or a dedicated `TaskAssignment` table supporting multiple assignees and full history?
- **Options:**
  - **Option A (Recommended):** Dedicated `TaskAssignment` table (`active` / `removed`, partial unique index `uq_active_task_assignee`), supporting one or multiple active assignees and preserving full assignment history.
  - **Option B:** Single nullable `assigneeMembershipId` column on `Task`.
- **Pros / Cons:**
  - *Option A:* Supports collaborative tasks with >1 assignee, preserves who assigned/removed whom and when, and enables clean atomic cleanup on member removal. Con: one extra table and join.
  - *Option B:* Simpler query, but loses history on reassignment and blocks multi-assignee tasks.
- **Recommendation:** **Option A** (dedicated `TaskAssignment` table).
- **Consequences:** Assignees must be active `ProjectMembership` members of the task's project; task assignment remains strictly distinct from Module 6 `ResponsibilityAssignment`.

### `OD-8.5` — Subtasks Scope
- **Question:** Should Module 8 support subtasks, and to what depth?
- **Options:**
  - **Option A:** Defer subtasks to a future enhancement.
  - **Option B (Recommended):** Support **one-level subtasks** via nullable `parentTaskId` on `Task` (depth capped at 1; subtasks cannot have child subtasks; parent completion remains independent with a UI indicator/count of incomplete subtasks; archiving/restoring a parent does not silently mutate child statuses, or blocks archiving if open? — recommend independent archival/completion with clear subtask count).
  - **Option C:** Arbitrary N-level nested subtasks.
- **Pros / Cons:**
  - *Option A:* Fastest delivery, but teams cannot break down larger tasks.
  - *Option B:* High practical value with a single nullable self-FK and zero recursive CTEs.
  - *Option C:* Requires recursive queries, cycle detection, and complex mobile/web tree UIs.
- **Recommendation:** **Option B** (one-level subtasks via `parentTaskId`, independent completion).
- **Consequences:** `Task` includes `parentTaskId` + `subtaskCount` / `completedSubtaskCount` in DTOs; `POST` rejects setting `parentTaskId` to a task that already has a `parentTaskId` (`400 BadRequestError`).

### `OD-8.6` — Task Dependencies Scope
- **Question:** Should Module 8 implement `TaskDependency` (`blocks` / `blocked_by`), or defer it?
- **Options:**
  - **Option A (Recommended):** **Defer `TaskDependency`** to Module 9 (Milestones & Calendar) or a post-Module 8 scheduling phase.
  - **Option B:** Implement `TaskDependency` in Module 8 with cycle detection and status-blocking rules.
- **Pros / Cons:**
  - *Option A:* Keeps Module 8 focused, avoids graph-cycle validation and complex cross-task status locks in the first release (tasks already have `status = 'blocked'` for manual blocker tracking).
  - *Option B:* Adds dependency graph management now, increasing backend/UI/test surface significantly.
- **Recommendation:** **Option A** (Defer `TaskDependency`).
- **Consequences:** No `task_dependencies` table in Module 8; `blocked` status covers manual blocker indication.

### `OD-8.7` — Task Comments & Collaboration Scope
- **Question:** Should Module 8 include minimal `TaskComment` support, or defer all commenting to Module 11 (Communication)?
- **Options:**
  - **Option A (Recommended):** Include **minimal `TaskComment`** (plain-text comments on a task with author, edit own comment, soft-delete own or admin/lead), while deferring `@mentions`, file attachments, watchers, and activity feeds.
  - **Option B:** Defer all task comments to Module 11.
- **Pros / Cons:**
  - *Option A:* Makes `TaskDetailsPage` / `TaskDetailsScreen` genuinely useful for work coordination without building a messaging/channel system.
  - *Option B:* Smaller schema, but users have nowhere on a task to record progress notes or blocker context.
- **Recommendation:** **Option A** (minimal `TaskComment`, no mentions/attachments/watchers/activity feed).
- **Consequences:** Adds `TaskComment` model and 3 lightweight endpoints (`GET/POST .../comments`, `PATCH/DELETE .../comments/:commentId`); blocked on archived tasks/projects (`409`).

### `OD-8.8` — Task Assignment & Viewer Role Authority
- **Question:** Should `workspace_member` (who has `task:update` but NOT `task:assign` in `PERMISSION_REGISTRY`) or active project `member`s be allowed to assign tasks, and should project `viewer`s be restricted from mutating tasks?
- **Options:**
  - **Option A (Recommended):** Enforce `PERMISSION_REGISTRY` strictly:
    - Assigning/unassigning tasks requires `task:assign` (held by `workspace_owner`, `workspace_admin`) **or** active project `lead`.
    - Project `viewer` (`myProjectRole === 'viewer'`) is **read-only** on that project's tasks (cannot create, update, transition, comment, assign, or archive tasks on that project, even if they hold workspace-level `task:create` / `task:update`).
  - **Option B:** Allow any `workspace_member` / project `member` to assign tasks, or allow self-assignment.
- **Pros / Cons:**
  - *Option A:* Honors `PERMISSION_REGISTRY` (`workspace_member` intentionally lacks `task:assign`) and honors Module 7's `viewer` role semantics without modifying `SYSTEM_ROLE_DEFINITIONS`.
  - *Option B:* More permissive, but contradicts existing `PERMISSION_REGISTRY` role definitions and `viewer` role expectations.
- **Recommendation:** **Option A** (strict `task:assign` / project `lead` for assignment; project `viewer` read-only).
- **Consequences:** `TaskAccessPolicy` enforces both RBAC permissions and project-role `viewer` read-only guard.

---

## 7. Task Lifecycle and Status Transitions

- **Business Statuses (`OD-8.2`):** `todo` (default), `in_progress`, `in_review`, `blocked`, `completed`, `cancelled`.
- **Transitions:** Any active/terminal status may transition to any other status while the task and its project are not archived (`archivedAt === null`).
- **`completedAt` Consistency:**
  - Transitioning into `completed` sets `completedAt = now()`.
  - Transitioning out of `completed` (reopening to `todo`, `in_progress`, `in_review`, or `blocked`, or moving to `cancelled`) sets `completedAt = null`.
  - Reopening a `cancelled` task to `todo` / `in_progress` clears `completedAt = null`.
- **Archival (`OD-8.3`):**
  - `archivedAt` is independent of `status`. Archiving sets `archivedAt = now()` and preserves `status`. Restoring clears `archivedAt = null` and restores the task with its previous `status`.
  - Archived tasks (`task.archivedAt !== null`) and tasks in archived projects (`project.archivedAt !== null`) are strictly read-only (`409 Conflict` on update, status change, assign/unassign, comment, or subtask creation).

---

## 8. Assignment Architecture

- **Distinct from Module 6 Responsibilities:**
  - `Responsibility` / `ResponsibilityAssignment` = ongoing operational accountability (`In-Charge`, `responsibility:assign`, `scopeType = 'workspace' | 'group' | 'project'`).
  - `TaskAssignment` = execution assignment on a specific `Task` (`task:assign`, no `isInCharge`, no `slug` or `category`).
- **Invariants:**
  1. Only **active `ProjectMembership` members** of the task's project (who are also active `WorkspaceMembership` members) can be assigned to the task (`400 BadRequestError` otherwise).
  2. Multiple active assignees per task are supported; duplicate active assignment for the same `(workspaceId, taskId, membershipId)` is prevented by `uq_active_task_assignee` (`409 ConflictError`).
  3. Unassigning transitions `TaskAssignment.status` from `'active'` to `'removed'` with `removedAt = now()` and `removedByUserId = actor`, preserving history and allowing re-assignment via a new `'active'` row.
  4. **Automatic Cleanup:** Removing or leaving a project (`projects.service.ts`) or workspace (`workspace.service.ts`) atomically transitions all active `TaskAssignment`s for that `membershipId` (in that project or workspace) to `'removed'`.
  5. **No Privilege Escalation:** Being assigned to a task does **not** grant `task:assign`, `task:delete`, `project:update`, or workspace Admin privileges.

---

## 9. Permission Matrix

| Action | Required RBAC Permission | Project Role / Policy Rules | Private Project Non-Member | Archived Project / Archived Task |
|---|---|---|---|---|
| List / View Project Tasks & Comments | `task:read` | Active `ProjectMembership` required if project is `private` | `404 Not Found` | Allowed (read-only) |
| List My Tasks / Member Tasks | `task:read` | Automatically omits tasks in `private` projects where caller is not an active member | Omitted | Allowed (when `archived` filter includes) |
| Create Task / Subtask | `task:create` | Must be able to view project; project `viewer` blocked (`403`) | `404 Not Found` | `409 Conflict` |
| Edit Task Metadata / Priority / Dates | `task:update` **OR** active Project `lead` | Must be able to view project; project `viewer` blocked (`403`) | `404 Not Found` | `409 Conflict` |
| Transition Task Status | `task:update` **OR** active Project `lead` | Must be able to view project; project `viewer` blocked (`403`) | `404 Not Found` | `409 Conflict` |
| Assign / Unassign Task | `task:assign` **OR** active Project `lead` | Target must be active `ProjectMembership` member; project `viewer` blocked (`403`) | `404 Not Found` | `409 Conflict` |
| Archive / Restore Task | `task:delete` **OR** active Project `lead` | Must be able to view project; project `viewer` blocked (`403`) | `404 Not Found` | `409` if parent project archived; restore allowed on archived task |
| Add Comment | `task:read` + non-viewer (`task:update` or active project `member`/`lead`) | Must be able to view project; project `viewer` blocked (`403`) | `404 Not Found` | `409 Conflict` |
| Edit / Delete Own Comment | Author (or `task:delete` / project `lead` for delete) | Must be able to view project | `404 Not Found` | `409 Conflict` |

---

## 10. Backend Architecture and API Endpoints

- **Shared Contracts:**
  - `packages/types/src/index.ts`: `TaskStatus`, `TaskPriority`, `TaskAssignmentStatus`, `TaskAssigneeSummaryDto`, `TaskSummaryDto`, `TaskDetailDto`, `TaskAssignmentDto`, `TaskCommentDto`.
  - `packages/shared/src/tasks.ts`: `TASK_STATUSES`, `TASK_PRIORITIES`, `TASK_ASSIGNMENT_STATUSES`, `TASK_ARCHIVE_FILTERS`, `createTaskSchema`, `updateTaskSchema`, `transitionTaskStatusSchema`, `listProjectTasksQuerySchema`, `listMyTasksQuerySchema`, `assignTaskMemberSchema`, `createTaskCommentSchema`, `updateTaskCommentSchema`, param schemas.
- **API Module:** `apps/api/src/modules/tasks/`
  - `task-access.policy.ts`
  - `tasks.repository.ts`
  - `tasks.service.ts`
  - `tasks.controller.ts`
  - `tasks.routes.ts` (mounted in `apps/api/src/routes/v1/index.ts`)

### Planned Endpoints (`/api/v1`)

| Method | Path | AuthZ | Behaviour |
|---|---|---|---|
| `GET` | `/workspaces/:workspaceId/projects/:projectId/tasks` | `task:read` (`project` scope) | List project tasks with `q`, `status`, `priority`, `assigneeMembershipId`, `createdByMe`, `overdue`, `dueSoon`, `archived`, `parentTaskId`, pagination & sorting; `404` if private project non-member. |
| `POST` | `/workspaces/:workspaceId/projects/:projectId/tasks` | `task:create` (`project` scope) | Create task (or 1-level subtask via `parentTaskId`, optional initial `assigneeIds` if caller has `task:assign` or is `lead`); `409` if project archived. |
| `GET` | `/workspaces/:workspaceId/tasks/me` | `task:read` (`workspace` scope) | List tasks assigned to caller (or `scope=created` / `scope=all` mine); omits private projects caller is not a member of. |
| `GET` | `/workspaces/:workspaceId/people/:membershipId/tasks` | `task:read` (`workspace` scope) | List active tasks assigned to a workspace member; omits private projects caller cannot view. |
| `GET` | `/workspaces/:workspaceId/tasks/:taskId` | `task:read` (`task` scope) | Get `TaskDetailDto` including subtasks summary & active/historical assignees; `404` if private project non-member. |
| `PATCH` | `/workspaces/:workspaceId/tasks/:taskId` | `task:read` + `TaskAccessPolicy` | Update title, description, priority, dates, or status; maintains `completedAt`; `409` if task or project archived. |
| `POST` | `/workspaces/:workspaceId/tasks/:taskId/status` | `task:read` + `TaskAccessPolicy` | Dedicated lightweight status transition endpoint (maintains `completedAt`). |
| `POST` | `/workspaces/:workspaceId/tasks/:taskId/archive` | `task:read` + `TaskAccessPolicy` | Set `archivedAt = now()`, preserving `status` (`task:delete` or project `lead`). |
| `POST` | `/workspaces/:workspaceId/tasks/:taskId/restore` | `task:read` + `TaskAccessPolicy` | Clear `archivedAt = null`, preserving previous `status` (`task:delete` or project `lead`). |
| `GET` | `/workspaces/:workspaceId/tasks/:taskId/assignments` | `task:read` (`task` scope) | List task assignment records (`active` / `removed` history). |
| `POST` | `/workspaces/:workspaceId/tasks/:taskId/assignments` | `task:read` + `TaskAccessPolicy` | Assign active project member (`task:assign` or project `lead`); `409` if already active or archived. |
| `DELETE` | `/workspaces/:workspaceId/tasks/:taskId/assignments/:membershipId` | `task:read` + `TaskAccessPolicy` | Unassign member (`status = 'removed'`, preserves history). |
| `GET` | `/workspaces/:workspaceId/tasks/:taskId/comments` | `task:read` (`task` scope) | List non-deleted task comments (Pending `OD-8.7`). |
| `POST` | `/workspaces/:workspaceId/tasks/:taskId/comments` | `task:read` + `TaskAccessPolicy` | Add comment (Pending `OD-8.7`). |
| `PATCH` / `DELETE` | `/workspaces/:workspaceId/tasks/:taskId/comments/:commentId` | `task:read` + `TaskAccessPolicy` | Edit own comment / soft-delete comment (Pending `OD-8.7`). |

---

## 11. Web Pages and Components (`apps/web/src/features/tasks/`)

All pages render inside `AppShell`, use `@bitone/shared` Zod schemas + React Hook Form, TanStack Query keys `['workspace', workspaceId, 'tasks', ...]`, and existing UI primitives:

| Page / Component | Route Pattern | Purpose |
|---|---|---|
| `MyTasksPage` | `/workspaces/:workspaceId/tasks` | Workspace-wide "My Tasks" (Assigned to Me / Created by Me), Overdue & Due Soon quick filters, search, status/priority grouping toggle. |
| `ProjectTasksPage` | `/workspaces/:workspaceId/projects/:projectId/tasks` | Project task list with table/grouped view (by Status or Priority), search, filters (`status`, `priority`, `assignee`, `overdue`, `archived`), and Create Task CTA. |
| `CreateTaskPage` | `/workspaces/:workspaceId/projects/:projectId/tasks/new` | Create task (or subtask via `?parentTaskId=`) with title, description, priority, start/due dates, initial status, and initial assignees. |
| `TaskDetailsPage` | `/workspaces/:workspaceId/tasks/:taskId` | Full task detail: status transition control, priority/due-date/overdue badge, assignee management panel, one-level subtasks list (`OD-8.5`), and comments (`OD-8.7`), plus Archive/Restore (`ConfirmDialog`). |
| `EditTaskPage` | `/workspaces/:workspaceId/tasks/:taskId/edit` | Edit task metadata, priority, status, and dates. |

**Cross-Module Web Integration:**
- Add **My Tasks** to `Sidebar.tsx` under `Workspace`.
- Add Task summary counts & link to `ProjectOverviewPage.tsx`.
- Add **Assigned Tasks** section to `MemberProfilePage.tsx` (distinct from Responsibilities).
- Add My Tasks / Overdue summary card to `WorkspaceOverviewPage.tsx`.

---

## 12. Mobile Screens and Navigation (`apps/mobile/src/features/tasks/`)

Integrated into `AppNavigator.tsx` and `AuthRoute` in `HomeScreen.tsx` (no Expo Router or React Navigation):

| Screen | `AuthRoute` Key | Purpose |
|---|---|---|
| `MyTasksScreen` | `'my-tasks'` | Caller's assigned/created tasks with Overdue / Status / Priority filters. |
| `ProjectTasksScreen` | `'project-tasks'` | Project task list with filter chips and Create button. |
| `CreateTaskScreen` | `'task-create'` | Mobile-friendly task creation form. |
| `TaskDetailsScreen` | `'task-details'` | View details, quick status change, assignees, subtasks, comments, archive/restore. |
| `EditTaskScreen` | `'task-edit'` | Edit title, description, priority, dates, and status. |
| `TaskAssignmentsScreen` | `'task-assignments'` | Manage task assignees from active project members. |

**Cross-Module Mobile Integration:**
- Add **My Tasks** button to `WorkspaceOverviewScreen.tsx`.
- Add **Tasks** link to `ProjectOverviewScreen.tsx`.
- Add **Assigned Tasks** section to `MemberProfileScreen.tsx`.

---

## 13. Project and People Integration

- **Private Projects:** Non-members receive `404` on `/projects/:projectId/tasks` and `/tasks/:taskId`; tasks in private projects are excluded from `MyTasks` and `MemberTasks` queries.
- **Archived Projects:** `ProjectTasksPage` / `TaskDetailsPage` display a read-only archived banner; all mutation endpoints return `409 Conflict`.
- **Member Removal / Departure:** `projects.service.ts` (`removeProjectMemberTx`) and `workspace.service.ts` (`removeMember`, `leaveWorkspace`) atomically end active `TaskAssignment`s (`status = 'removed'`, `removedAt = now()`, `removedByUserId = actor`) inside the existing `$transaction`.
- **Member Profile:** Displays active assigned tasks separately from Module 6 Responsibilities.

---

## 14. Workspace Isolation and Security

1. Every `Task`, `TaskAssignment`, and `TaskComment` carries `workspaceId` (`@db.Uuid`).
2. Composite FKs `[workspaceId, projectId] -> Project [workspaceId, id]`, `[workspaceId, taskId] -> Task [workspaceId, id]`, and `[workspaceId, membershipId] -> WorkspaceMembership [workspaceId, id]` enforce tenant integrity in PostgreSQL.
3. All repository queries filter by `workspaceId: context.workspaceId` from `req.workspace`.
4. Cross-workspace IDs return `403` / `404`; never trust client-supplied `workspaceId`, `projectId`, `taskId`, or `membershipId` without server-side validation.

---

## 15. Testing Strategy

- **Shared Unit Tests (`packages/shared/src/tasks.test.ts`):** Title/description limits, `dueDate >= startDate` validation, status/priority enums, query defaults.
- **API Unit Tests (`task-access.policy.test.ts`):** Private project `404`, archived project/task `409`, project `viewer` read-only `403`, `task:assign` vs. `lead` rules.
- **API PostgreSQL Integration Tests (`tasks.integration.test.ts`):**
  - Task CRUD, status transitions, `completedAt` set/clear, archive/restore preserving `status`.
  - One-level subtask creation & depth-1 rejection (`400`) (`OD-8.5`).
  - `TaskAssignment` add/remove/re-assign history (`uq_active_task_assignee`), active project member guard (`400`), `task:assign` permission guard (`403`).
  - Private project `404` isolation & omission from `MyTasks` / `MemberTasks`.
  - Cross-workspace IDOR negative tests (`403` / `404`).
  - Archived project `409` read-only enforcement.
  - Project member removal & workspace member removal/leave atomic cleanup of `TaskAssignment`s.
  - Comments CRUD & archived lock (`OD-8.7`).
- **Web Tests (`apps/web/src/features/tasks/tasks.test.tsx`):** `ProjectTasksPage`, `MyTasksPage`, `TaskDetailsPage` status/assignment/permission-gated controls.
- **Mobile Tests (`apps/mobile/src/features/tasks/tasks.test.ts`):** API client, query keys, and helper logic.
- **Regression:** Full `format:check`, `typecheck`, `lint`, `test`, and `build` across Modules 0–8.

---

## 16. Implementation Phases and Dependencies

1. **Phase 8.1 — Database & Shared Contracts:** Add `Task`, `TaskAssignment`, (and `TaskComment` if `OD-8.7` approved) to `schema.prisma`, create & apply migration (`uq_active_task_assignee`, column-level `ON DELETE SET NULL`), add `@bitone/types` DTOs and `@bitone/shared/src/tasks.ts` + unit tests.
2. **Phase 8.2 — Backend Task Management:** Implement `task-access.policy.ts`, `tasks.repository.ts`, `tasks.service.ts`, `tasks.controller.ts`, `tasks.routes.ts`, and mount in `routes/v1/index.ts`.
3. **Phase 8.3 — Task Assignment, Lifecycle & Cleanup Integration:** Implement assignment endpoints, comments (if approved), `projects.service.ts` & `workspace.service.ts` cleanup hooks, plus unit & PostgreSQL integration tests.
4. **Phase 8.4 — Web Task Management:** Build `apps/web/src/features/tasks/` pages/components, update `AppRouter.tsx`, `Sidebar.tsx`, `WorkspaceOverviewPage.tsx`, `ProjectOverviewPage.tsx`, `MemberProfilePage.tsx`, and add RTL tests.
5. **Phase 8.5 — Mobile Task Management:** Build `apps/mobile/src/features/tasks/` screens, update `AppNavigator.tsx`, `HomeScreen.tsx`, `WorkspaceOverviewScreen.tsx`, `ProjectOverviewScreen.tsx`, `MemberProfileScreen.tsx`, and add Vitest tests.
6. **Phase 8.6 — Integration, Verification & Documentation:** Run full monorepo checks, create `docs/modules/task-management/MODULE_COMPLETION_REPORT.md`, and update `docs/project/PROJECT_STATUS.md`.

---

## 17. Risks and Unresolved Questions

- **Risks:**
  - *Windows Prisma DLL Lock:* Stop dev/test Node processes before running `prisma generate` / `prisma migrate`.
  - *Query Performance on My Tasks:* Filtering private projects across workspaces requires an efficient `EXISTS` / `OR` clause (`visibility = 'public' OR EXISTS active ProjectMembership`); ensure composite indexes on `projects(workspace_id, visibility, status)` and `project_memberships(workspace_id, membership_id, status)` are leveraged.
- **Unresolved Questions:** `OD-8.1` through `OD-8.8` (Section 6) await explicit user approval before implementation begins.

---

## 18. Deferred Features (Out of Scope for Module 8)

- **Calendar Views & Milestones / Timeboxing:** Deferred to **Module 9 — Milestones & Calendar**.
- **Task Dependencies (`TaskDependency`):** Recommended deferred (`OD-8.6`).
- **Rich Messaging, Channels, `@mentions`, File Attachments:** Deferred to **Module 11 — Communication**.
- **Notifications & Task Watchers/Followers:** Deferred to **Module 13 — Notifications**.
- **Task Activity Feed & Audit Timeline UI:** Deferred to **Module 14 — Activity & Audit**.
- **Drag-and-Drop Kanban Board, Story Points, Custom Fields, Recurring Tasks:** Deferred beyond Module 8.

---

## 19. Acceptance Criteria

- [ ] `Task`, `TaskAssignment` (with `uq_active_task_assignee`), and approved optional models migrated cleanly to `bitone` and `bitone_test`.
- [ ] All task CRUD, status transitions (`completedAt` consistency), archive/restore (`archivedAt` preservation), assignment, and discovery endpoints (`ProjectTasks`, `MyTasks`, `MemberTasks`) implemented and verified with Supertest + real PostgreSQL.
- [ ] Private project `404` isolation, archived project `409` read-only enforcement, project `viewer` read-only guard, active-project-member assignment guard, and member-removal cleanup verified via negative tests.
- [ ] Cross-workspace IDOR negative tests pass (`403` / `404`).
- [ ] Web pages and Mobile screens implemented with full parity, permission-aware controls, and tests.
- [ ] `format:check`, `typecheck`, `lint`, `test`, and `build` pass with zero regressions in Modules 0–7.
- [ ] Separate Conventional Commits created per logical change; `MODULE_COMPLETION_REPORT.md` and `PROJECT_STATUS.md` updated upon completion.
