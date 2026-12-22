# Module 9: Milestones & Calendar — Completion Report

- **Module:** `09-milestones-calendar` (`milestones-calendar`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Date:** 2026-12-22
- **Final Verification Status:** **COMPLETE** (All `@bitone/types`, `@bitone/shared`, `@bitone/api`, `@bitone/web`, and `@bitone/mobile` typechecks, ESLint checks, unit tests, PostgreSQL Supertest integration tests, and Web production build pass)

---

## 1. Delivered Functionality

Delivered workspace-scoped and project-integrated **Milestone Management**, **Project Timelines**, **Unified Calendar Views**, and **Independent Calendar Events** across Database, Shared Packages, Backend API, Web UI, and Mobile UI, adhering to all approved decisions (`OD-9.1`–`OD-9.9`):

- **Project-Scoped Milestones & Task Linkage (`OD-9.1`, `OD-9.2`, `OD-9.3`, `OD-9.4`):**
  - `Milestone` model (`planned`, `in_progress`, `completed`, `cancelled` + separate `archivedAt` read-only archival preserving previous business status).
  - Optional `Task.milestoneId` (`0..1`) enforced by composite FK `[workspaceId, projectId, milestoneId]` with column-level `ON DELETE SET NULL ("milestone_id")`.
  - Dynamic task-based progress (`completed eligible tasks / total eligible tasks × 100`, excluding archived & `cancelled` tasks; `0%` when empty).
  - Non-blocking schedule conflict warnings (`hasDateConflict`, `outOfBoundsTaskCount`, `isOutOfMilestoneBounds`) when task dates fall outside milestone bounds.
- **RBAC & Access Control (`OD-9.5`, `OD-9.6`):**
  - Added `milestone:{read,create,update,delete}` and `calendar:{read,create,update,delete}` to `PERMISSION_REGISTRY` and system role mappings.
  - Private project `404` isolation and private `CalendarEvent` `404`/owner-only isolation enforced before projecting into `CalendarItemDto`.
- **Unified Calendar & Independent Events (`OD-9.7`, `OD-9.8`, `OD-9.9`):**
  - `CalendarQueryService` aggregates `Task`, `Milestone`, and `CalendarEvent` records across **Workspace Calendar**, **Project Calendar**, **My Calendar**, and **Upcoming Deadlines** without duplicating tasks/milestones.
  - Timed events use `@db.Timestamptz` (`startAt`, `endAt`); all-day events use `@db.Date` (`allDayStartDate`, `allDayEndDate`) as half-open `[start, end)` intervals; `WorkspaceSettings.timezone` + DST-safe `Intl.DateTimeFormat` helpers (`zonedDateStartToUtc`, `getLocalDateInTimezone`).
  - Hard-delete for custom `CalendarEvent`s; recurring events deferred (`OD-9.9`).

---

## 2. Database & Migration Changes

- Updated [schema.prisma](../../../apps/api/prisma/schema.prisma) with `Milestone`, `CalendarEvent`, and `Task.milestoneId`.
- Applied migration `20261222170313_add_milestones_and_calendar_tables` to PostgreSQL `bitone` and `bitone_test` with column-level `ON DELETE SET NULL` on `tasks("milestone_id")`, `milestones("owner_membership_id")`, and `calendar_events("owner_membership_id")`.

---

## 3. Shared Contracts (`@bitone/types`, `@bitone/shared`)

- **`packages/types/src/index.ts`:** Added `milestone:*` and `calendar:*` `PermissionKey`s, `TaskMilestoneSummaryDto`, `MilestoneSummaryDto`, `MilestoneDetailDto`, `ProjectTimelineDto`, `CalendarEventDto`, `CalendarItemDto`, `CalendarFeedDto`.
- **`packages/shared/src/rbac.ts`:** Registered 8 new permissions and updated `platform_admin`, `workspace_owner`, `workspace_admin`, `workspace_member`, and `workspace_viewer`.
- **`packages/shared/src/milestones-calendar.ts` & `tasks.ts`:** Added Zod schemas and DST-safe UTC/timezone date helpers, plus unit tests in `milestones-calendar.test.ts`.

---

## 4. API Endpoints (`apps/api/src/modules/milestones-calendar/`)

- `GET /workspaces/:workspaceId/milestones`
- `GET` / `POST /workspaces/:workspaceId/projects/:projectId/milestones`
- `GET` / `PATCH /workspaces/:workspaceId/milestones/:milestoneId`
- `POST /workspaces/:workspaceId/milestones/:milestoneId/{complete,reopen,archive,restore}`
- `GET /workspaces/:workspaceId/projects/:projectId/timeline`
- `GET /workspaces/:workspaceId/calendar` & `/projects/:projectId/calendar` & `/calendar/upcoming`
- `POST /workspaces/:workspaceId/calendar/events` & `GET` / `PATCH` / `DELETE /workspaces/:workspaceId/calendar/events/:eventId`

---

## 5. Web & Mobile Delivery

- **Web (`apps/web/src/features/milestones-calendar/`):** `CalendarPage` (Month/Week/Day, Workspace/My Calendar, Upcoming Deadlines, Create Event), `CalendarEventDetailPage`, `MilestonesDirectoryPage`, `ProjectTimelinePage`, `MilestoneDetailPage`, `CreateMilestonePage`, `EditMilestonePage`, integrated into `AppRouter.tsx`, `Sidebar.tsx`, `ProjectOverviewPage.tsx`, `CreateTaskPage.tsx`, `EditTaskPage.tsx`, with RTL tests in `milestones-calendar.test.tsx`.
- **Mobile (`apps/mobile/src/features/milestones-calendar/`):** `CalendarScreen`, `CalendarEventDetailScreen`, `MilestonesDirectoryScreen`, `ProjectTimelineScreen`, `MilestoneDetailScreen`, `CreateMilestoneScreen`, integrated into `AppNavigator.tsx`, `HomeScreen.tsx`, `WorkspaceOverviewScreen.tsx`, `ProjectOverviewScreen.tsx`, with Vitest tests in `milestones-calendar.test.ts`.

---

## 6. Verification Results

- `@bitone/types` (`tsc -p tsconfig.json`) — **PASSED**
- `@bitone/shared`: `tsc` + `vitest run` — **40/40 tests passed** (9 files)
- `@bitone/api`: `tsc --noEmit` + `eslint src` + `vitest run` — **88/88 tests passed** (23 files, including real PostgreSQL Supertest integration suites)
- `@bitone/web`: `tsc --noEmit` + `eslint src` + `vitest run` + `vite build` — **34/34 tests passed** (12 files)
- `@bitone/mobile`: `tsc --noEmit` + `eslint src App.tsx` + `vitest run` — **21/21 tests passed** (10 files)
