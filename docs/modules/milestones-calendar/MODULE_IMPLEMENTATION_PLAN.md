# Module 9: Milestones & Calendar — Detailed Implementation Plan

- **Module:** `09-milestones-calendar` (`milestones-calendar`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/*`)
- **Status:** `Approved — Ready for Implementation (Pending Explicit Start Approval)`
- **Prerequisites:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`), Module 6 (`Responsibility Management`), Module 7 (`Project Management`), Module 8 (`Task Management`)

---

## 1. Repository Investigation Findings

Inspection of the current repository (`apps/api`, `apps/web`, `apps/mobile`, `packages/types`, `packages/shared`, and `docs/modules/*`) confirms the following baseline:

1. **Database & Schema (`apps/api/prisma/schema.prisma`):**
   - PostgreSQL + Prisma with strict workspace isolation: every workspace-owned table (`Group`, `Responsibility`, `Project`, `ProjectMembership`, `Task`, `TaskAssignment`, `TaskComment`) carries `workspaceId` (`@db.Uuid`), composite unique constraints (`@@unique([workspaceId, id])`), and composite foreign keys referencing `[workspaceId, id]` on parent tables.
   - `WorkspaceSettings` already stores `timezone String @default("UTC")`.
   - `Project` stores `startDate @db.Date`, `targetDate @db.Date`, `status` (`planned`, `active`, `on_hold`, `completed`), `completedAt @db.Timestamptz`, `archivedAt @db.Timestamptz`, `visibility` (`public`, `private`), and `ownerMembershipId`.
   - `Task` stores `projectId`, optional `parentTaskId` (1-level subtasks), `status` (`todo`, `in_progress`, `in_review`, `blocked`, `completed`, `cancelled`), `priority`, `startDate @db.Date`, `dueDate @db.Date`, `completedAt @db.Timestamptz`, and `archivedAt @db.Timestamptz`.
   - PostgreSQL 15+ column-level `ON DELETE SET NULL ("column_name")` is established in migrations (`20261204123500_fix_project_owner_fk_set_null`, `20261222164249_add_task_management_tables`) for nullable membership references within composite workspace FKs.
2. **Date Handling & Dependencies:**
   - No external date/calendar libraries (`date-fns`, `dayjs`, `luxon`, `react-big-calendar`, etc.) are installed in `apps/api`, `apps/web`, `apps/mobile`, or `packages/*`.
   - Date-only fields (`Project.startDate`, `Project.targetDate`, `Task.startDate`, `Task.dueDate`) use `@db.Date` in Prisma, `YYYY-MM-DD` strings in Zod (`ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/`), and UTC midnight `Date` conversion (`new Date(\`\${s}T00:00:00.000Z\`)`) in `tasks.service.ts`.
3. **RBAC & Access Policies (`packages/shared/src/rbac.ts`, `project-access.policy.ts`, `task-access.policy.ts`):**
   - `PERMISSION_SCOPES` supports `'platform' | 'workspace' | 'group' | 'project' | 'task' | 'channel'`, with `SCOPE_INHERITANCE_PARENTS` (`task -> project -> workspace -> platform`).
   - `PERMISSION_REGISTRY` currently has 36 permissions; there are **no** `milestone:*` or `calendar:*` permissions yet.
   - `ProjectAccessPolicy` (`OD-7.1`, `OD-7.2`) enforces that private projects return `404` to non-members (even `workspace_owner` / `workspace_admin`) and archived projects are read-only (`409 Conflict`).
   - `TaskAccessPolicy` inherits private-project `404` visibility, archived-project/task `409` read-only locks, and `viewer` read-only enforcement.
   - `workspace.service.ts` (`removeMember`, `leaveWorkspace`) and `projects.service.ts` (`removeProjectMemberTx`) perform atomic transaction cleanup of `ResponsibilityAssignment` and `TaskAssignment` records when members leave or are removed.
4. **Web & Mobile Navigation (`apps/web`, `apps/mobile`):**
   - **Web:** `apps/web/src/routes/AppRouter.tsx` uses lightweight path-based routing wrapped in `AppShell` (`Sidebar.tsx`, `Topbar.tsx`). `ProjectOverviewPage.tsx` already has action buttons for Members, Tasks, and Responsibilities.
   - **Mobile:** `apps/mobile/src/navigation/AppNavigator.tsx` uses state-based `AuthRoute` switching (`HomeScreen`, `WorkspaceOverviewScreen`, `ProjectOverviewScreen`, `MemberProfileScreen`). No Expo Router or React Navigation is used.
5. **Testing (`apps/api`, `apps/web`, `apps/mobile`):**
   - `apps/api`: Vitest unit tests + Supertest integration tests backed by real PostgreSQL (`bitone_test` via `loadTestEnv` + `seedRbac()`).
   - `apps/web`: Vitest + React Testing Library (`*.test.tsx`) + Playwright.
   - `apps/mobile`: Vitest (`*.test.ts`).

---

## 2. Module Overview & Objectives

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md) (Module 9)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Summary:** Deliver project-scoped **Milestone Management**, **Project Timelines**, **Unified Calendar Views** (Workspace, Project, and My Calendar aggregating Tasks, Milestones, and Custom Events), and **Independent Calendar Events** across Backend, Web, and Mobile, while strictly honoring Module 7 private-project visibility, archival rules, and Module 3 RBAC.

### Objectives
1. Enable creating, editing, completing/reopening, and archiving milestones within projects, with optional ownership and task linkage.
2. Provide dynamic project timelines and milestone-based progress tracking derived from linked tasks.
3. Deliver unified Workspace, Project, and Personal ("My Calendar") views across Month, Week, and Day granularities without duplicating Tasks or Milestones into redundant event rows.
4. Support independent workspace-scoped and project-scoped Calendar Events (timed and all-day) with visibility and ownership controls.
5. Maintain full Web and Mobile feature parity using existing architectural patterns.

---

## 3. Functional Scope

### A. Milestone Management
- Create milestones within an accessible, non-archived project.
- Fields: `title`, `description`, `status` (`planned`, `in_progress`, `completed`, `cancelled` — see `OD-9.2`), `startDate` (`YYYY-MM-DD`, optional), `targetDate` (`YYYY-MM-DD`, optional or required — see `OD-9.3`), `completedAt`, `archivedAt`, `ownerMembershipId` (optional project/workspace member).
- Associate tasks with a milestone (via `Task.milestoneId`, see `OD-9.1`), view tasks belonging to a milestone, and assign/unassign tasks from a milestone.
- Milestone progress calculation (total linked tasks vs. completed linked tasks, see `OD-9.4`).
- Milestone completion, reopening, and archival/restoration (archived milestones become read-only `409 Conflict`, preserving business status).

### B. Project Timeline
- Project-level timeline endpoint and UI (`Project Timeline` view) displaying:
  - Project `startDate` / `targetDate` bounds.
  - Ordered milestones with date ranges, status, overdue flag, and task-based progress.
  - Unassigned/dated tasks or milestone-grouped tasks along the timeline.
  - Upcoming and overdue milestone indicators.
- Dynamic updates: whenever a linked task's status, `dueDate`, `startDate`, or `archivedAt` changes, milestone progress and timeline projections reflect the change automatically on read/invalidation.

### C. Calendar Management (Unified Projection)
- **Three Calendar Scopes:**
  1. **Workspace Calendar:** Aggregates accessible tasks (with `startDate`/`dueDate`), milestones (with `startDate`/`targetDate`), and custom calendar events across the workspace.
  2. **Project Calendar:** Scoped to a single project (enforcing `ProjectAccessPolicy.assertCanView`).
  3. **My Calendar:** Personal schedule for the authenticated member across the active workspace (tasks assigned to me, milestones I own or in projects I belong to / have tasks in, and calendar events I created or am invited/scoped to).
- **Views & Filtering:**
  - Month, Week, and Day views on Web; Agenda / Day / Week / Month selector on Mobile.
  - Date navigation (prev/next period, Today, date-range query `from`..`to`).
  - Upcoming deadlines feed (tasks due soon / overdue + upcoming milestones).
  - Filters: `projectId`, `milestoneId`, item `kind` (`task`, `milestone`, `event`), `status`, `includeArchived` (default `false`).
- **Clean Architecture (No Redundant Duplication):**
  - Tasks and Milestones are **NOT** copied into `calendar_events` rows. Instead, a **Calendar Aggregation / Projection Service** queries `Task`, `Milestone`, and `CalendarEvent` within the requested `[from, to]` date window, applies visibility/archival/permission filters uniformly, and returns a unified `CalendarItemDto[]` response.

### D. Calendar Event Management
- Independent `CalendarEvent` model for meetings, reviews, deadlines, or coordination blocks that are not tasks or milestones.
- Fields: `title`, `description`, `scopeType` (`workspace` | `project`), `projectId` (when `project`-scoped), `isAllDay` (`Boolean`), `startAt` / `endAt` (`@db.Timestamptz` for timed events), `allDayStartDate` / `allDayEndDate` (`@db.Date` half-open `[start, end)` for all-day events), `visibility` (`public` | `private`), `ownerMembershipId` / `createdByUserId`.
- Hard-delete for custom events; editing and deleting restricted to authorized users (owner, or project lead / `calendar:update`/`calendar:delete` for accessible public events).
- Clearly distinguished from Tasks and Milestones in API DTOs (`kind: 'event' | 'task' | 'milestone'`), UI badges, and detail views.

### E. Web Application (`apps/web`)
- **New Feature Module:** `apps/web/src/features/milestones-calendar/` (`api.ts`, `hooks.ts`, `pages/*`, `components/*`).
- **Planned Pages & Routes:**
  - `/workspaces/:workspaceId/calendar` — **Calendar Page** (Workspace Calendar & My Calendar toggle; Month/Week/Day views; filters; Upcoming Deadlines panel; Create Event modal/page).
  - `/workspaces/:workspaceId/calendar/events/new` (or modal) & `/workspaces/:workspaceId/calendar/events/:eventId` — **Calendar Event Details / Edit**.
  - `/workspaces/:workspaceId/milestones` — **Milestones Directory** (workspace-wide accessible milestones with project & status filters).
  - `/workspaces/:workspaceId/projects/:projectId/timeline` — **Project Timeline Page** (milestone progression, progress bars, overdue/upcoming indicators, linked tasks).
  - `/workspaces/:workspaceId/projects/:projectId/milestones/new` — **Create Milestone Page**.
  - `/workspaces/:workspaceId/milestones/:milestoneId` — **Milestone Details Page** (progress, dates, owner, linked tasks list, quick task association/status).
  - `/workspaces/:workspaceId/milestones/:milestoneId/edit` — **Edit Milestone Page**.
- **Integrations:**
  - `Sidebar.tsx`: Add **Calendar** and **Milestones** navigation links under the workspace section.
  - `WorkspaceOverviewPage.tsx`: Add Upcoming Milestones / Deadlines summary card & quick link to Calendar.
  - `ProjectOverviewPage.tsx`: Add **Timeline** / **Milestones** button in header & Milestone Progress summary card.
  - `TaskDetailsPage.tsx` & `CreateTaskPage.tsx` / `EditTaskPage.tsx`: Display and allow selecting/changing the parent Milestone.
  - `MemberProfilePage.tsx`: Optional upcoming milestones/events tab or summary.

### F. Mobile Application (`apps/mobile`)
- **New Feature Module:** `apps/mobile/src/features/milestones-calendar/` (`api.ts`, `hooks.ts`, `screens/*`).
- **Navigation:** Extend `AuthRoute` in `HomeScreen.tsx` and state-based routing in `AppNavigator.tsx` (strictly preserving the lightweight custom navigator; **no** Expo Router or React Navigation).
- **Planned Screens:**
  - `CalendarScreen` (Workspace / My Calendar toggle, Day/Agenda & Month-strip selector, Upcoming Deadlines, Create Event button).
  - `CalendarEventDetailScreen` & `CreateCalendarEventScreen` / `EditCalendarEventScreen`.
  - `MilestonesDirectoryScreen` (workspace-wide accessible milestones).
  - `ProjectTimelineScreen` (project milestones, progress bars, overdue indicators, task drill-down).
  - `MilestoneDetailScreen`, `CreateMilestoneScreen`, `EditMilestoneScreen`.
- **Integrations:**
  - `WorkspaceOverviewScreen.tsx`: Add Calendar & Milestones navigation buttons.
  - `ProjectOverviewScreen.tsx`: Add Timeline & Milestones navigation button.
  - `TaskDetailsScreen.tsx` / `CreateTaskScreen.tsx` / `EditTaskScreen.tsx`: Milestone badge & picker.

---

## 4. Architecture & Integration Analysis (12 Core Questions)

1. **How milestones relate to Projects and Tasks:**
   - A `Milestone` belongs to exactly one `Project` (and `Workspace` via `workspaceId`).
   - Tasks optionally reference a `Milestone` via `Task.milestoneId` (same `workspaceId` and `projectId` enforced by composite foreign key `[workspaceId, projectId, milestoneId]`).
2. **Whether tasks can belong to one milestone or multiple milestones:**
   - **One milestone per task (optional `0..1`)** (`OD-9.1`). A many-to-many relationship complicates progress attribution, timeline rollups, and UI pickers without clear coordination value; a single nullable `milestoneId` on `Task` matches standard project coordination workflows and enforces same-project integrity at the DB level.
3. **How milestone progress should be calculated:**
   - **Derived dynamically from linked tasks** (`OD-9.4`): `completedTasks / totalActiveNonCancelledTasks` (excluding archived and `cancelled` tasks from the denominator, or configurable — see `OD-9.4`). Subtasks (`parentTaskId !== null`) can either be excluded (counting top-level milestone tasks) or included; recommended: count all non-archived, non-cancelled tasks directly linked to the milestone (`milestoneId = milestone.id`).
4. **How date changes affect project timelines:**
   - Changing a task's `startDate`/`dueDate` or a milestone's `startDate`/`targetDate` immediately updates the Project Timeline projection.
   - Milestone `targetDate` vs. linked task `dueDate` mismatches (e.g., task `dueDate > milestone.targetDate`) are surfaced as **schedule warning flags** (`hasDateConflict` / `isOutOfBounds`) rather than hard-blocking task edits (`OD-9.3`).
5. **Whether custom calendar events need separate database models:**
   - **Yes.** Custom calendar events have timed intervals (`startAt`, `endAt`, `isAllDay`), workspace or project scope, and event-specific visibility/ownership that differ from `Task` and `Milestone`. Tasks and Milestones remain in their own tables and are projected onto the calendar at query time.
6. **How workspace, project, and personal calendar filtering should work:**
   - **Workspace Calendar (`scope=workspace`):** Returns all accessible `Task`, `Milestone`, and `CalendarEvent` records in the workspace matching the `[from, to)` window and optional filters (`projectId`, `milestoneId`, `kinds`, `status`).
   - **Project Calendar (`/projects/:projectId/calendar`):** Scoped to a single accessible `projectId`; returns tasks, milestones, and `project`-scoped events for that project (returning `404` for non-members of private projects).
   - **My Calendar (`scope=me`):** Returns tasks assigned to `callerMembershipId`, milestones owned by `callerMembershipId` (or containing tasks assigned to them), and `CalendarEvent`s owned/created by `callerMembershipId` or public events in projects where `callerMembershipId` is an active member.
   - **Authorization Before Projection:** `CalendarQueryService` enforces project/event visibility and RBAC authorization **before** projecting any record into `CalendarItemDto`.
7. **How private project visibility rules from Module 7 apply to calendar entries:**
   - Strictly enforced via the Module 7 rule (`OD-7.1`): any `Task`, `Milestone`, or `project`-scoped `CalendarEvent` belonging to a `private` project is **completely omitted** from Workspace Calendar, My Calendar, Milestones Directory, and Upcoming Deadlines for any user who does not have an `active` `ProjectMembership` (even `workspace_owner` / `workspace_admin`). Direct lookups by ID return `404 Not Found`.
8. **How archived projects, milestones, and tasks affect calendar visibility:**
   - By default (`includeArchived = false`), items belonging to an archived project (`project.archivedAt !== null`), archived milestones (`milestone.archivedAt !== null`), or archived tasks (`task.archivedAt !== null`) are **excluded** from Workspace Calendar, Project Calendar, My Calendar, and Upcoming Deadlines.
   - When `includeArchived = true` is explicitly requested (e.g., in Project Timeline or Milestones Directory, or archived-filter views), archived items are returned as read-only (`isArchived: true`) while still respecting private-project and private-event visibility.
9. **How timezone handling should work:**
   - `WorkspaceSettings.timezone` (IANA timezone string, default `'UTC'`) is used for calendar display and interpreting date-window boundaries (`from`/`to`) when querying timed events.
   - **Timed events (`isAllDay = false`):** Stored in PostgreSQL as `@db.Timestamptz` (`startAt`, `endAt`) in UTC and serialized as ISO-8601 UTC timestamps; DST transitions are handled using IANA `Intl.DateTimeFormat` timezone calculations without external date libraries.
   - **All-day events (`isAllDay = true`) and date-only items (`Task.startDate`/`dueDate`, `Milestone.startDate`/`targetDate`):** Stored as PostgreSQL `@db.Date` (`YYYY-MM-DD`) without time-of-day UTC shifting. All-day events use a consistent half-open interval `[allDayStartDate, allDayEndDate)` (exclusive end date).
10. **How recurring events, if required, should be represented:**
    - **Deferred (`OD-9.9`, Approved):** Recurring events and `RRULE` support are deferred. Module 9 will **not** introduce recurrence fields or recurrence-generation infrastructure.
11. **How permissions should be enforced through the existing Module 3 RBAC system:**
    - Add `milestone:read`, `milestone:create`, `milestone:update`, `milestone:delete` (scopes: `['workspace', 'project']`) and `calendar:read`, `calendar:create`, `calendar:update`, `calendar:delete` (scopes: `['workspace', 'project']`) to `PERMISSION_REGISTRY` in `packages/shared/src/rbac.ts` (`OD-9.5`), synced via `seedRbac()`.
    - Enforce server-side via `evaluatePermissions` + `MilestoneAccessPolicy` / `CalendarAccessPolicy` (mirroring `TaskAccessPolicy`), keeping `project.viewer` strictly read-only and allowing `project.lead` project-level milestone/event management without granting workspace admin privileges.
12. **How workspace isolation and cross-workspace protection should be enforced:**
    - Every route is mounted under `/workspaces/:workspaceId/...` with `requireAuth` + `requireWorkspace` (`WorkspaceContext`).
    - Every Prisma table (`Milestone`, `CalendarEvent`) includes `workspaceId @db.Uuid`, `@@unique([workspaceId, id])`, and composite FKs (`[workspaceId, projectId]`, `[workspaceId, membershipId]`).
    - Every repository query filters by `workspaceId: context.workspaceId`. Cross-workspace IDs return `403` (if not a member of `:workspaceId`) or `404` (if resource is in another workspace).

---

## 5. Approved Decisions (`OD-9.1` – `OD-9.9`)

> **Status:** All decisions below (`OD-9.1`–`OD-9.9`) have been **APPROVED** and are binding for Module 9 implementation.

### `OD-9.1` — Task-to-Milestone Cardinality — **APPROVED (Option A)**
- **Decision:** Each task can belong to zero or one milestone (`0..1`) via an optional `milestoneId` column on `Task`.
- **Rules:**
  - Enforce workspace and project consistency using composite foreign keys (`[workspaceId, projectId, milestoneId]` referencing `Milestone(workspaceId, projectId, id)`).
  - A task and its milestone must belong to the same project and workspace.
- **Impact:**
  - *DB:* Nullable `milestoneId` column + composite FK on `tasks` with column-level `ON DELETE SET NULL ("milestone_id")`.
  - *Backend:* `milestoneId` field on `createTaskSchema`/`updateTaskSchema` & task DTOs; same-project/non-archived validation.
  - *Web/Mobile:* Single milestone selector in Task create/edit/detail.

### `OD-9.2` — Milestone Lifecycle & Statuses — **APPROVED (Option A)**
- **Decision:** Use business statuses `planned`, `in_progress`, `completed`, `cancelled` with separate `archivedAt` for archival.
- **Rules:**
  - Archived milestones (`archivedAt !== null`) are strictly read-only (`409 Conflict` on updates, status transitions, or task-association changes).
  - Restoring an archived milestone preserves its previous business status.
- **Impact:**
  - *DB:* `status` + `completedAt` + `archivedAt` on `milestones`.
  - *Backend:* `POST .../complete`, `POST .../reopen`, `POST .../archive`, `POST .../restore`.
  - *Web/Mobile:* Consistent `StatusBadge` and archive/restore actions.

### `OD-9.3` — Milestone Date Rules & Task Date Bounds — **APPROVED (Option A)**
- **Decision:** Both `startDate` and `targetDate` are optional (`YYYY-MM-DD`); when both are set, `targetDate` must not precede `startDate`.
- **Rules:**
  - Task dates outside milestone date bounds generate non-blocking schedule warnings (`hasDateConflict` / `outOfBoundsTaskCount`).
  - Updating milestone dates must **not** automatically alter linked task dates.
- **Impact:**
  - *DB:* Nullable `startDate @db.Date` and `targetDate @db.Date` on `milestones`.
  - *Backend:* Compute schedule conflict flags on milestone/timeline DTOs.
  - *Web/Mobile:* Warning indicator on out-of-bounds tasks/milestones in Timeline.

### `OD-9.4` — Milestone Progress Calculation — **APPROVED (Option A with Refinements)**
- **Decision:** Calculate progress dynamically from linked eligible tasks using `completed eligible tasks / total eligible tasks × 100`.
- **Rules:**
  - Exclude archived (`archivedAt !== null`) and `cancelled` tasks from eligible tasks.
  - If `0` eligible tasks exist, return/display `0%`.
  - Do **not** store a manually editable progress percentage column.
  - Keep milestone lifecycle status (`planned` / `in_progress` / `completed` / `cancelled`) separate from calculated progress; recalculate dynamically from current task data.
- **Impact:**
  - *DB:* No stored progress column.
  - *Backend:* Aggregate eligible task counts in `milestones.repository.ts`.
  - *Web/Mobile:* Progress bar showing `completedTaskCount / totalTaskCount` (`progressPercent%`).

### `OD-9.5` — RBAC Permissions for Milestones & Calendar — **APPROVED (Option A)**
- **Decision:** Add dedicated `milestone` and `calendar` permission families (`read`, `create`, `update`, `delete`) to `PERMISSION_REGISTRY` and system roles.
- **Rules:**
  - Permissions: `milestone:read`, `milestone:create`, `milestone:update`, `milestone:delete`, `calendar:read`, `calendar:create`, `calendar:update`, `calendar:delete` (scopes: `['workspace', 'project']`).
  - Scope inheritance follows Module 3 (`project` inherits from `workspace` -> `platform`).
  - Role mappings: `platform_admin`, `workspace_owner`, `workspace_admin` receive all 8 permissions; `workspace_member` receives `milestone:read/create/update` and `calendar:read/create/update`; `workspace_viewer` receives `milestone:read` and `calendar:read`.
  - Task-to-milestone association and changes enforce both task (`task:create` / `task:update`) and milestone (`milestone:read` + non-archived project/milestone) permissions, keeping project `viewer`s read-only.
  - Never bypass existing Module 3 authorization middleware (`requirePermission` / `evaluatePermissions`).
- **Impact:**
  - *DB:* `seedRbac()` syncs new permissions.
  - *Shared:* Update `PermissionKey` and `PERMISSION_REGISTRY`.
  - *Backend/Web/Mobile:* `Can` / `useHasPermission` checks.

### `OD-9.6` — Calendar Event Scope & Visibility — **APPROVED (Option A with Explicit Access Rules)**
- **Decision:** Support `workspace`-scoped and `project`-scoped custom `CalendarEvent`s with `public` and `private` visibility.
- **Explicit Access Rules:**
  - **Private Projects:** Project-scoped events inherit Module 7 project access restrictions; private project details must never leak to non-members, including `workspace_owner` and `workspace_admin` (`404` on direct lookup; omitted from all lists).
  - **Private Events:** Private calendar events (`visibility = 'private'`) must not expose their title, description, or other details to unauthorized users (`404` on direct lookup; omitted from all calendar queries). Only the event creator/owner (who remains an active workspace member and, if project-scoped on a private project, an active project member) can view, edit, or delete a private event.
  - **Creator / Viewer / Editor Permissions:**
    - *Viewer:* Public workspace events are viewable by workspace members with `calendar:read`; public project-scoped events are viewable by users who can view the project and have `calendar:read`; private events are viewable **only** by their creator/owner.
    - *Editor / Deleter:* Event creator/owner (with `calendar:update`/`delete` or project non-viewer), project `lead` (for public project-scoped events), or workspace users with `calendar:update`/`delete` (for accessible public events only).
  - **Pre-Projection Enforcement:** `CalendarQueryService` must enforce authorization **before** projecting records into `CalendarItemDto`, never leaking private events through Workspace Calendar, Project Calendar, or My Calendar.
- **Impact:**
  - *DB:* `scopeType`, `projectId`, `visibility` on `calendar_events`.
  - *Backend:* `CalendarAccessPolicy` + pre-projection filtering in `CalendarQueryService`.
  - *Web/Mobile:* Scope & visibility selectors on Create/Edit Event.

### `OD-9.7` — All-Day Events & Timezones — **APPROVED (with Refinements)**
- **Decision:** Separate timed and all-day storage representations and use `WorkspaceSettings.timezone` for display and date-window interpretation.
- **Rules:**
  - **Timed events (`isAllDay = false`):** Use PostgreSQL `@db.Timestamptz` (`startAt`, `endAt`) with `endAt > startAt` validation.
  - **All-day events (`isAllDay = true`):** Use PostgreSQL date-only fields (`@db.Date`: `allDayStartDate`, `allDayEndDate`) with a **consistent half-open interval `[allDayStartDate, allDayEndDate)`** (exclusive `allDayEndDate`, e.g., a single-day event on `2026-12-25` is stored as `2026-12-25` to `2026-12-26`; `allDayEndDate > allDayStartDate` validated).
  - **No UTC Date Shifting:** Avoid UTC conversions that shift all-day event dates across day boundaries.
  - **Timezone & DST:** Use `WorkspaceSettings.timezone` for calendar display and converting `[from, to)` date windows into UTC bounds for timed events; test daylight-saving (DST) transitions (e.g., `America/New_York` / `Europe/London`) in addition to `UTC` and `Asia/Kolkata`.
- **Impact:**
  - *DB:* `isAllDay`, `startAt @db.Timestamptz?`, `endAt @db.Timestamptz?`, `allDayStartDate @db.Date?`, `allDayEndDate @db.Date?` on `calendar_events` (with check constraint or service validation ensuring timed vs. all-day fields are mutually consistent).
  - *Shared:* Discriminated/validated `createCalendarEventSchema` & `updateCalendarEventSchema`.
  - *Web/Mobile:* Date-only inputs for all-day vs. date+time inputs for timed events.

### `OD-9.8` — Calendar Event Deletion Semantics — **APPROVED (Option A)**
- **Decision:** Custom `CalendarEvent`s use hard deletion (`DELETE`); `Milestone`s use `archivedAt`.
- **Rules:**
  - Deleting a custom event must **not** delete or alter any linked Tasks or Milestones.
  - Deletion is strictly restricted to authorized users (`CalendarAccessPolicy.assertCanDelete`).
- **Impact:**
  - *DB:* `archivedAt` on `milestones`; no `archivedAt` on `calendar_events`.
  - *Backend:* `DELETE /workspaces/:workspaceId/calendar/events/:eventId`.
  - *Web/Mobile:* Confirmation dialog on event deletion.

### `OD-9.9` — Recurring Calendar Events — **APPROVED (Option A)**
- **Decision:** Defer recurring events and `RRULE` support.
- **Rules:** Do **not** introduce recurrence fields (`recurrenceRule`, `recurrenceParentId`) or recurrence-generation infrastructure in Module 9.
- **Impact:**
  - *DB/Backend/Web/Mobile:* Single-occurrence and multi-day span events only in Module 9.

---

## 6. Database Changes & Relationships (`apps/api/prisma/schema.prisma`)

1. **New Model: `Milestone` (`milestones`)**
   - `id` (`@id @default(uuid()) @db.Uuid`)
   - `workspaceId` (`@map("workspace_id") @db.Uuid`)
   - `projectId` (`@map("project_id") @db.Uuid`)
   - `title` (`String`)
   - `description` (`String?`)
   - `status` (`String @default("planned")`) — `planned | in_progress | completed | cancelled`
   - `startDate` (`DateTime? @map("start_date") @db.Date`)
   - `targetDate` (`DateTime? @map("target_date") @db.Date`)
   - `completedAt` (`DateTime? @map("completed_at") @db.Timestamptz`)
   - `archivedAt` (`DateTime? @map("archived_at") @db.Timestamptz`)
   - `ownerMembershipId` (`String? @map("owner_membership_id") @db.Uuid`)
   - `createdByUserId` (`String? @map("created_by_user_id") @db.Uuid`)
   - `createdAt`, `updatedAt`
   - **Constraints & Indexes:**
     - `@@unique([workspaceId, id])`
     - `@@unique([workspaceId, projectId, id])` (enables composite FK from `Task`)
     - Composite FKs: `Project` (`[workspaceId, projectId]`), `WorkspaceMembership` (`[workspaceId, ownerMembershipId]` with column-level `ON DELETE SET NULL ("owner_membership_id")`).
     - Indexes: `[workspaceId, projectId, status, archivedAt]`, `[workspaceId, targetDate]`, `[workspaceId, ownerMembershipId]`.

2. **Updated Model: `Task` (`tasks`)**
   - Add `milestoneId String? @map("milestone_id") @db.Uuid`
   - Composite FK to `Milestone` on `[workspaceId, projectId, milestoneId]` with column-level `ON DELETE SET NULL ("milestone_id")` (guarantees a task can only link to a milestone in the same workspace & project).
   - Index: `@@index([workspaceId, projectId, milestoneId])`.

3. **New Model: `CalendarEvent` (`calendar_events`)**
   - `id` (`@id @default(uuid()) @db.Uuid`)
   - `workspaceId` (`@map("workspace_id") @db.Uuid`)
   - `scopeType` (`String @default("workspace") @map("scope_type")`) — `workspace | project`
   - `projectId` (`String? @map("project_id") @db.Uuid`)
   - `title` (`String`)
   - `description` (`String?`)
   - `isAllDay` (`Boolean @default(false) @map("is_all_day")`)
   - `startAt` (`DateTime? @map("start_at") @db.Timestamptz`) — required when `isAllDay = false`
   - `endAt` (`DateTime? @map("end_at") @db.Timestamptz`) — required when `isAllDay = false` (`endAt > startAt`)
   - `allDayStartDate` (`DateTime? @map("all_day_start_date") @db.Date`) — required when `isAllDay = true`
   - `allDayEndDate` (`DateTime? @map("all_day_end_date") @db.Date`) — required when `isAllDay = true`, exclusive half-open `[allDayStartDate, allDayEndDate)`
   - `visibility` (`String @default("public")`) — `public | private`
   - `ownerMembershipId` (`String? @map("owner_membership_id") @db.Uuid`)
   - `createdByUserId` (`String? @map("created_by_user_id") @db.Uuid`)
   - `createdAt`, `updatedAt`
   - **Constraints & Indexes:**
     - `@@unique([workspaceId, id])`
     - Composite FKs to `Workspace`, `Project` (`[workspaceId, projectId]`), `WorkspaceMembership` (`[workspaceId, ownerMembershipId]` with column-level `ON DELETE SET NULL ("owner_membership_id")`).
     - Indexes: `[workspaceId, startAt, endAt]`, `[workspaceId, allDayStartDate, allDayEndDate]`, `[workspaceId, projectId, startAt]`, `[workspaceId, ownerMembershipId]`.

---

## 7. Backend API Design (`apps/api/src/modules/milestones-calendar/`)

Mounted on `/api/v1` (all routes guarded by `requireAuth` + `requireWorkspace`):

### Milestones
- `GET /workspaces/:workspaceId/milestones` — Workspace-wide accessible milestones (supports `projectId`, `status`, `archive`, `overdueOnly`, `from`, `to`, pagination).
- `GET /workspaces/:workspaceId/projects/:projectId/milestones` — Project milestones (`milestone:read` + `assertCanViewProject`).
- `POST /workspaces/:workspaceId/projects/:projectId/milestones` — Create milestone (`milestone:create` or project `lead`).
- `GET /workspaces/:workspaceId/milestones/:milestoneId` — Milestone details + progress + linked tasks (`milestone:read` + private project check).
- `PATCH /workspaces/:workspaceId/milestones/:milestoneId` — Update milestone (`milestone:update` or project `lead`).
- `POST /workspaces/:workspaceId/milestones/:milestoneId/complete` & `/reopen` — Lifecycle transitions.
- `POST /workspaces/:workspaceId/milestones/:milestoneId/archive` & `/restore` — Archival (`milestone:delete` or project `lead`).
- `GET /workspaces/:workspaceId/projects/:projectId/timeline` — Project timeline (project dates, ordered milestones with progress & conflict flags, and milestone/unassigned tasks).

### Calendar & Events
- `GET /workspaces/:workspaceId/calendar` — Unified Workspace Calendar (`from`, `to`, `scope=workspace|me`, `projectId`, `milestoneId`, `kinds`, `status`, `includeArchived`).
- `GET /workspaces/:workspaceId/projects/:projectId/calendar` — Unified Project Calendar.
- `GET /workspaces/:workspaceId/calendar/upcoming` — Upcoming & overdue deadlines (tasks + milestones + events).
- `POST /workspaces/:workspaceId/calendar/events` — Create custom calendar event (`calendar:create`).
- `GET /workspaces/:workspaceId/calendar/events/:eventId` — Event details (`calendar:read` + visibility/private-project check).
- `PATCH /workspaces/:workspaceId/calendar/events/:eventId` — Update event (owner, project lead, or `calendar:update`).
- `DELETE /workspaces/:workspaceId/calendar/events/:eventId` — Delete event (owner, project lead, or `calendar:delete`).

---

## 8. Proposed Implementation Phases

1. **Phase 1 — Database & Shared Contracts:**
   - Add `Milestone`, `CalendarEvent`, and `Task.milestoneId` to `schema.prisma`; create & apply Prisma migration (with column-level `ON DELETE SET NULL`).
   - Add `milestone:*` and `calendar:*` permissions to `packages/shared/src/rbac.ts` & `packages/types/src/index.ts`.
   - Create `packages/shared/src/milestones-calendar.ts` (Zod schemas, DTO types, date-range validators) and update `packages/shared/src/tasks.ts` (`milestoneId`).
2. **Phase 2 — Backend Milestone Management:**
   - Implement `milestone-access.policy.ts`, `milestones.repository.ts`, `milestones.service.ts`, `milestones.controller.ts`.
   - Milestone CRUD, completion/reopen, archive/restore, and dynamic task-based progress calculation.
3. **Phase 3 — Task-Milestone Integration:**
   - Update `tasks.repository.ts` & `tasks.service.ts` to validate and persist `milestoneId` (ensuring same-project, non-archived milestone), return `milestone` summary in `TaskSummaryDto`/`TaskDetailDto`, and support `milestoneId` filter on task lists.
4. **Phase 4 — Backend Calendar Event Management:**
   - Implement `calendar-access.policy.ts`, `calendar-events.repository.ts`, `calendar-events.service.ts`.
   - Support workspace/project-scoped events, all-day vs. timed validation, and private project/event visibility.
5. **Phase 5 — Unified Calendar & Project Timeline APIs:**
   - Implement `calendar-query.service.ts` (aggregating Tasks, Milestones, and CalendarEvents across Workspace, Project, and My Calendar scopes) and `timeline.service.ts` (Project Timeline + upcoming deadlines).
6. **Phase 6 — Web Application (`apps/web`):**
   - Build `apps/web/src/features/milestones-calendar/` (`api.ts`, `hooks.ts`, Calendar Month/Week/Day views, Project Timeline, Milestones Directory, Milestone Create/Detail/Edit, Event Create/Detail/Edit).
   - Integrate into `AppRouter.tsx`, `Sidebar.tsx`, `WorkspaceOverviewPage.tsx`, `ProjectOverviewPage.tsx`, `TaskDetailsPage.tsx`, `CreateTaskPage.tsx`, `EditTaskPage.tsx`.
7. **Phase 7 — Mobile Application (`apps/mobile`):**
   - Build `apps/mobile/src/features/milestones-calendar/` (`api.ts`, `hooks.ts`, CalendarScreen, ProjectTimelineScreen, MilestonesDirectoryScreen, MilestoneDetailScreen, Create/Edit Milestone, Event Detail/Create/Edit).
   - Integrate into `AppNavigator.tsx`, `HomeScreen.tsx`, `WorkspaceOverviewScreen.tsx`, `ProjectOverviewScreen.tsx`, `TaskDetailsScreen.tsx`.
8. **Phase 8 — Integration, Verification & Documentation:**
   - Full Vitest + Supertest PostgreSQL integration suite, Web RTL tests, Mobile Vitest tests, regression checks for Modules 3, 5, 6, 7, 8, and `MODULE_COMPLETION_REPORT.md`.

---

## 9. Testing & Acceptance Criteria

### Automated Test Coverage
1. **Shared Unit Tests (`packages/shared`):** Zod validation for milestone dates (`targetDate >= startDate`), calendar event all-day vs. timed intervals, and RBAC permission registry.
2. **Backend Unit & PostgreSQL Integration Tests (`apps/api`, `bitone_test`):**
   - Milestone CRUD, completion/reopen, archive/restore (`409` on archived mutations).
   - Task-to-milestone association (same-project enforcement, cross-project rejection, dynamic progress recalculation on task status/archive/cancellation changes, `0%` when empty).
   - Calendar date-range filtering (`from`/`to`), Month/Week/Day boundaries, all-day half-open `[allDayStartDate, allDayEndDate)` intervals without UTC day-shifting, and `WorkspaceSettings.timezone` + DST transition boundary tests (`UTC`, `Asia/Kolkata`, `America/New_York`).
   - Permission enforcement (`milestone:*`, `calendar:*`, `viewer` read-only `403`, `project.lead` authority, Module 3 middleware).
   - Private project & private event visibility (`404` for non-members including `workspace_owner`/`workspace_admin`; private event titles/descriptions never leaked via Workspace Calendar, Project Calendar, My Calendar, Milestones Directory, or Upcoming Deadlines).
   - Archived project, milestone, and task exclusion by default (`includeArchived=false`) and read-only behavior when `includeArchived=true`.
   - Hard-delete of custom `CalendarEvent`s verifying linked Tasks and Milestones remain intact.
   - Cross-workspace isolation negative tests (IDOR attempts return `403`/`404`).
   - Regression tests for Modules 3, 5, 6, 7, and 8.
3. **Web & Mobile Tests:**
   - Web Vitest + RTL tests for Calendar views, Timeline rendering, Milestone forms, and Task-Milestone integration.
   - Mobile Vitest tests for `milestones-calendar` API/hooks and route wiring.

### Acceptance Criteria
- [x] All open decisions (`OD-9.1`–`OD-9.9`) explicitly approved before coding.
- [ ] `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass across all workspaces.
- [ ] All PostgreSQL integration tests pass against `bitone_test` without skipped assertions.
- [ ] `docs/modules/milestones-calendar/MODULE_COMPLETION_REPORT.md` created and `PROJECT_STATUS.md` updated upon completion.

---

## 10. Dependencies & Risks

| Risk / Dependency | Impact | Mitigation |
|---|---|---|
| **No external calendar/date library** | Medium | Build clean, well-tested pure TypeScript date-grid & range helpers in `@bitone/shared` (UTC `YYYY-MM-DD` arithmetic) without adding unapproved packages. |
| **Private project leakage in Calendar aggregation** | High | Centralize visibility filtering in `CalendarQueryService` using `ProjectMembership` active status checks; cover with negative Supertest cases for `workspace_owner`/`workspace_admin`. |
| **Timezone off-by-one-day bugs on all-day events** | Medium | Strictly store date-only items (`@db.Date`) and all-day events with UTC date boundaries (`OD-9.7`). |
| **Windows Prisma DLL lock (`EPERM`)** | Low | Known host limitation when Node holds `query_engine-windows.dll.node`; run `prisma migrate` when dev servers are stopped. |

---

## 11. Strict Mode Notice

This document was updated in **Strict Planning-Only Mode** to record all approved decisions (`OD-9.1`–`OD-9.9`). No Prisma schema, migrations, API routes, Web pages, Mobile screens, dependencies, or `PROJECT_STATUS.md` statuses were modified. Implementation will begin only after explicit approval to start Module 9 implementation.
