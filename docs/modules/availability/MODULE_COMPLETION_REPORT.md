# Module 10: Availability — Completion Report

- **Module:** `10-availability` (`availability`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Date:** 2026-12-22
- **Final Verification Status:** **COMPLETE** (All `@bitone/types`, `@bitone/shared`, `@bitone/api`, `@bitone/web`, and `@bitone/mobile` typechecks, ESLint checks, unit tests, PostgreSQL Supertest integration tests, and Web production build pass)

---

## 1. Objectives & Delivered Features

Delivered workspace-scoped **Availability Management** across Database, Shared Packages, Backend API, Web UI, and Mobile UI:

- **Personal Weekly Working Schedule:** Members can configure recurring Monday–Sunday working hours with multiple non-overlapping `HH:mm` slots per weekday (`availability_schedule_slots`). Updating the weekly schedule replaces only active schedule slots and preserves all historical `AvailabilityException` records. Unconfigured schedules evaluate as `unknown` rather than assuming availability.
- **Availability Exceptions:** Full-day (`@db.Date` half-open `[allDayStartDate, allDayEndDate)`) and timed (`@db.Timestamptz` `startAt`, `endAt`) exceptions supporting `unavailable`, `available`, and `limited` kinds with optional `reason` and `isReasonPrivate` flag.
- **Exception Precedence & Privacy:** Exceptions override weekly schedules cleanly; private reasons (`isReasonPrivate = true`) are strictly redacted (`reason: null`, `isReasonRedacted: true`) to all other workspace members, including `workspace_owner` and `workspace_admin`.
- **Workspace Availability Calendar & Task Conflict Guidance:** Daily/weekly team availability grid with member, group, department, and status filters, plus non-blocking scheduling conflict detection (`/availability/conflicts`) surfaced as informational warnings on `TaskDetailsPage` without blocking task or responsibility operations.

---

## 2. Database Models & Migration

- Updated [schema.prisma](../../../apps/api/prisma/schema.prisma) with `AvailabilityScheduleSlot` (`availability_schedule_slots`) and `AvailabilityException` (`availability_exceptions`), both workspace-scoped with composite FKs to `WorkspaceMembership` (`onDelete: Cascade`).
- Applied migration `20261222173702_add_availability_tables` to both PostgreSQL `bitone` and `bitone_test`.

---

## 3. Shared Contracts (`@bitone/types`, `@bitone/shared`)

- **`packages/types/src/index.ts`:** Added `'availability:read'` and `'availability:manage_own'` to `PermissionKey`, plus `AvailabilityScheduleSlotDto`, `AvailabilityExceptionDto`, `AvailabilityDayEvaluationDto`, `MemberAvailabilityOverviewDto`, `WorkspaceAvailabilityCalendarDto`, `AvailabilityConflictsResponseDto`.
- **`packages/shared/src/rbac.ts`:** Registered `availability:read` and `availability:manage_own` (`['workspace']`) and assigned them to system roles (`workspace_viewer` gets `availability:read` only).
- **`packages/shared/src/availability.ts`:** Added Zod schemas (overlap detection on weekly slots, all-day half-open vs. timed validation) and `evaluateAvailabilityForRange`, verified in `packages/shared/src/availability.test.ts`.

---

## 4. Backend APIs & Permissions (`apps/api/src/modules/availability/`)

- `GET /api/v1/workspaces/:workspaceId/availability/me` — Personal availability overview & 14-day evaluation
- `PUT /api/v1/workspaces/:workspaceId/availability/me/schedule` (`availability:manage_own`) — Replace personal weekly schedule
- `POST /api/v1/workspaces/:workspaceId/availability/me/exceptions` (`availability:manage_own`) — Create exception
- `PATCH` / `DELETE /api/v1/workspaces/:workspaceId/availability/me/exceptions/:exceptionId` (`availability:manage_own` + owner-only check)
- `GET /api/v1/workspaces/:workspaceId/people/:membershipId/availability` (`availability:read` for others) — Member availability overview with private reason redaction
- `GET /api/v1/workspaces/:workspaceId/availability/calendar` (`availability:read`) — Workspace availability calendar with `membershipId`, `groupId`, `department`, and `status` filters
- `GET /api/v1/workspaces/:workspaceId/availability/conflicts` (`availability:read`) — Non-blocking scheduling conflict detection

---

## 5. Web & Mobile Functionality

- **Web (`apps/web/src/features/availability/`):** `MyAvailabilityPage` (weekly schedule editor + exception CRUD + 14-day overview), `AvailabilityCalendarPage` (week/day team grid with group/department/status filters), `MemberAvailabilityPage` (redacted private reason support), integrated into `Sidebar.tsx`, `AppRouter.tsx`, `MemberProfilePage.tsx`, and `TaskDetailsPage.tsx` (non-blocking conflict warning banner).
- **Mobile (`apps/mobile/src/features/availability/`):** `MyAvailabilityScreen`, `AvailabilityCalendarScreen`, `MemberAvailabilityScreen`, integrated into `AppNavigator.tsx`, `HomeScreen.tsx`, and `WorkspaceOverviewScreen.tsx`.

---

## 6. Calendar Integrations & Security Verification

- Availability is kept distinct from `CalendarEvent` / `Task` / `Milestone` records without duplicating records into `calendar_events`, while reusing Module 9's `WorkspaceSettings.timezone` and `Intl.DateTimeFormat` DST-safe helpers.
- Verified in `availability-access.policy.test.ts` and real PostgreSQL `availability.integration.test.ts`:
  - Cross-workspace isolation (`403` for non-members), owner-only exception modification (`404`), and private reason redaction for non-owners.

---

## 7. Test & Build Results

- `@bitone/types` (`tsc -p tsconfig.json`) — **PASSED**
- `@bitone/shared`: `tsc` + `vitest run` — **44/44 tests passed** (10 files)
- `@bitone/api`: `tsc --noEmit` + `eslint src` + `vitest run` — **93/93 tests passed** (25 files, including real PostgreSQL Supertest integration suites across Modules 2–10)
- `@bitone/web`: `tsc --noEmit` + `eslint src` + `vitest run` + `vite build` — **37/37 tests passed** (13 files)
- `@bitone/mobile`: `tsc --noEmit` + `eslint src App.tsx` + `vitest run` — **23/23 tests passed** (11 files)

---

## 8. Issues Found, Known Limitations & Commit Hashes

- **Issues Fixed:** Adjusted `AvailabilityCalendarPage` to use `useGroupsDirectoryQuery` and updated `availability.test.tsx` to use `findAllByText` where select options shared status labels.
- **Known Limitations:** Live browser Playwright E2E and physical-device Expo Go walkthroughs were not executed in this automated pass; Windows `prisma generate` DLL lock (`EPERM`) occurs if a Node dev server is running, though Prisma Client types and runtime queries remain valid.
- **Conventional Commits:**
  - `80d03e5` — `feat(db): add availability_schedule_slots and availability_exceptions tables`
  - `9ffd2c2` — `feat(shared): add availability types, schemas, evaluator, and rbac permissions`
  - `c65e631` — `feat(api): implement availability module, conflict checks, and reason redaction`
  - `dcd95ac` — `test(api): add availability access policy and postgresql integration tests`
  - `7280f0a` — `feat(web): implement availability pages and task/profile integrations`
  - `0ba1958` — `feat(mobile): implement availability screens and navigator integration`

---

## 9. Final Completion Status

**Module 10 — Availability: COMPLETE** (awaiting explicit user approval before planning/starting Module 11).
