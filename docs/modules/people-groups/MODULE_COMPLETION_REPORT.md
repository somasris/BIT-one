# Module 5: People & Groups — Completion Report

- **Module:** `05-people-groups` (`people-groups`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Date:** 2026-12-04
- **Final Verification Status:** **COMPLETE** (All automated format, typecheck, lint, unit, and PostgreSQL integration tests pass; live browser Playwright E2E and physical-device Expo Go testing noted under Manual Verification & Known Limitations)

---

## 1. Objectives & Delivered Functionality

Deliver workspace-scoped **People Directory**, **Member Profiles**, **Organisational Groups** (`public` and `private`), **Group Memberships & Group Leaders**, and **Server-Side Group-Level Access Control** across Database, Shared Packages, Backend, Web, and Mobile, respecting all approved decisions `OD-5.1` through `OD-5.6`:
- **People Directory & Profiles:** Paginated, searchable, filterable, sortable workspace member directory and member profile view/edit (self-edit or `user:update`/`workspace:manage_members`), filtering private groups by caller membership.
- **Member Lifecycle Cleanup:** Removing or leaving a workspace atomically deletes `GroupMembership` records in that workspace (`workspace.service.ts`).
- **Groups & Leaders:** Group CRUD, `public`/`private` visibility, `active`/`archived` lifecycle, self-join/leave for public groups, leader-scoped metadata & member management, and atomic last-leader protection (`OD-5.5`).
- **Access Control:** Server-side `GroupAccessPolicy` enforcing `OD-5.1` (block `workspace_viewer` self-join), `OD-5.2` (strict member-only private group visibility even from workspace owners/admins, returning `404`), `OD-5.3` (archived groups read-only for memberships), and `OD-5.4` (archive/unarchive requires `group:delete`).

---

## 2. Database / Schema & Migration Changes

- Updated [schema.prisma](../../../apps/api/prisma/schema.prisma):
  - Extended `WorkspaceMembership` with `jobTitle`, `department`, `bio`, `location`, and `groupMemberships` relation.
  - Added `Group` (`groups`, `@@unique([workspaceId, slug])`, `@@unique([workspaceId, id])`, indexes on `[workspaceId, status]` and `[workspaceId, visibility, status]`).
  - Added `GroupMembership` (`group_memberships`, composite FKs `[workspaceId, groupId]` and `[workspaceId, membershipId]`, `@@unique([workspaceId, groupId, membershipId])`).
- Applied Prisma migration `20261203185941_add_people_groups_tables` to PostgreSQL `bitone` and `bitone_test`.

---

## 3. Shared Contracts (`@bitone/types`, `@bitone/shared`)

- Added `GroupVisibility`, `GroupStatus`, `GroupMemberRole`, `PersonRoleSummaryDto`, `PersonGroupSummaryDto`, `PersonDirectoryItemDto`, `PersonProfileDto`, `GroupSummaryDto`, `GroupDetailDto`, and `GroupMembershipDto` to `packages/types/src/index.ts`.
- Added Zod schemas (`peopleDirectoryQuerySchema`, `updateMemberProfileSchema`, `createGroupSchema`, `updateGroupSchema`, `listGroupsQuerySchema`, `addGroupMemberSchema`, `updateGroupMemberRoleSchema`, `listGroupMembersQuerySchema`, param schemas) and `normalizeGroupSlug` to `packages/shared/src/people-groups.ts`, plus unit tests in `packages/shared/src/people-groups.test.ts`.

---

## 4. API Endpoints & Authorization (`apps/api`)

Mounted on `/api/v1` via `apps/api/src/modules/people-groups/` (`people.repository.ts`, `people.service.ts`, `groups.repository.ts`, `groups.service.ts`, `group-access.policy.ts`, `people-groups.controller.ts`, `people-groups.routes.ts`):
- `GET /workspaces/:workspaceId/people` (`workspace:read` or `user:read`; non-active status requires `workspace:manage_members`)
- `GET /workspaces/:workspaceId/people/:membershipId` (`user:read`; private groups filtered by caller membership)
- `PATCH /workspaces/:workspaceId/people/:membershipId` (self or `user:update` / `workspace:manage_members`)
- `GET /workspaces/:workspaceId/groups` (`group:read` + visibility filter)
- `POST /workspaces/:workspaceId/groups` (`group:create`)
- `GET /workspaces/:workspaceId/groups/:groupId` (`group:read` + `GroupAccessPolicy.assertCanView`)
- `PATCH /workspaces/:workspaceId/groups/:groupId` (`group:update` or group `leader`)
- `POST /workspaces/:workspaceId/groups/:groupId/archive` & `/unarchive` (`group:delete` only per `OD-5.4`)
- `GET /workspaces/:workspaceId/groups/:groupId/members` (`group:read` + `assertCanView`)
- `POST /workspaces/:workspaceId/groups/:groupId/members` (`group:manage_members` or group `leader`, active group only)
- `POST /workspaces/:workspaceId/groups/:groupId/join` (`OD-5.1` non-viewer active member, public active group)
- `POST /workspaces/:workspaceId/groups/:groupId/leave` (`OD-5.3` active group + `OD-5.5` atomic last-leader guard)
- `PATCH /workspaces/:workspaceId/groups/:groupId/members/:membershipId` & `DELETE .../members/:membershipId` (`group:manage_members` or group `leader` + `OD-5.3` + `OD-5.5`)

---

## 5. Web & Mobile Implementation

- **Web (`apps/web/src/features/people-groups/`):** `api.ts`, `hooks.ts` (`['workspace', workspaceId, ...]` keys), `PeopleDirectoryPage`, `MemberProfilePage`, `GroupsDirectoryPage`, `CreateGroupPage`, `GroupDetailPage`, `EditGroupPage`, `AppRouter.tsx` routes, `WorkspaceOverviewPage` & `WorkspaceMembersPage` integration, and Vitest + RTL tests (`people-groups.test.tsx`).
- **Mobile (`apps/mobile/src/features/people-groups/`):** `api.ts`, `hooks.ts`, `PeopleDirectoryScreen`, `MemberProfileScreen`, `GroupsDirectoryScreen`, `CreateGroupScreen`, `GroupDetailScreen`, `GroupMembersScreen`, `EditGroupScreen`, `AppNavigator.tsx` integration (per approved `OD-5.6`), `WorkspaceOverviewScreen` & `WorkspaceMembersScreen` integration, and Vitest tests (`people-groups.test.ts`).

---

## 6. Security & Workspace-Isolation Verification

Verified in real PostgreSQL Supertest integration suites (`people.integration.test.ts` and `groups.integration.test.ts`):
- Cross-workspace member profile lookups (`404`) and cross-workspace group member additions (`404`) blocked; non-member workspace access blocked (`403`).
- `OD-5.1`: `workspace_viewer` blocked from self-joining public groups (`403`).
- `OD-5.2`: Private groups hidden (`404` on detail/members, omitted from directory and profiles) even from `workspace_owner` and `workspace_admin` non-members.
- `OD-5.3`: Archived groups preserve memberships and return `409` on join/leave/add/remove/role-change until unarchived.
- `OD-5.4`: Group `leader` blocked from archiving (`403`) and blocked from modifying other groups (`403`).
- `OD-5.5`: Last `leader` blocked from leaving or being demoted in an active group (`409`).
- Workspace member removal atomically deletes `GroupMembership` records.

---

## 7. Test & Build Results

- `pnpm format:check` — **PASSED**
- `pnpm typecheck` (7/7 tasks) — **PASSED**
- `pnpm lint` (7/7 tasks) — **PASSED**
- `pnpm test` (6/6 tasks) — **PASSED**:
  - `@bitone/shared`: 23 tests across 5 files
  - `@bitone/api`: 59 tests across 15 files
  - `@bitone/web`: 23 tests across 7 files
  - `@bitone/mobile`: 12 tests across 6 files
- Package builds: `@bitone/types` (`tsc`), `@bitone/shared` (`tsc`), `@bitone/web` (`tsc --noEmit && vite build`), `@bitone/mobile` (`tsc --noEmit`), and `@bitone/api` (`tsc -p tsconfig.json`) — **PASSED**. (Note: `prisma generate` inside `pnpm build` still encounters Windows `EPERM` DLL lock on `query_engine-windows.dll.node` when a Node process holds the DLL; `index.d.ts` client types were generated during `prisma migrate dev`.)

---

## 8. Manual Verification Status & Known Limitations

- Automated unit, RTL component, and real PostgreSQL Supertest integration tests all ran and passed after final edits.
- Live browser Playwright E2E and physical-device Expo Go testing were not executed in this automated pass.

---

## 9. Commit Hashes

- `0359a00` — `docs(modules): add module 5 people and groups plan with approved decisions`
- `3b4bf07` — `docs(modules): finalize OD-5.6 and approve module 5 implementation plan`
- `3cb7580` — `feat(db): add group, group_membership, and member profile schema`
- `f5ed776` — `feat(shared): add people directory and group contracts and zod schemas`
- `db741d1` — `feat(api): implement people directory and member profile endpoints`
- `e855b68` — `feat(api): implement groups, memberships, and group access control`
- `a483569` — `test(api): add groups access control and isolation integration tests`
- `5eba45c` — `feat(web): implement people directory, profiles, and groups ui`
- `d9f8bfe` — `feat(mobile): implement people directory, profiles, and groups screens`
- `d78ae51` — `style(people-groups): format module 5 files with prettier`
