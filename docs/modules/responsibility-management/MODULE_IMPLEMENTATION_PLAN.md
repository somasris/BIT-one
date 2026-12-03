# Module 6: Responsibility Management — Detailed Implementation Plan

- **Module:** `06 — Responsibility Management`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one` (`D:\projects\BITone`)
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Draft — Planning Only (Awaiting User Review & Open Decision Approval)`
- **Prerequisites:**
  - Module 0: Project Foundation (`COMPLETE`)
  - Module 1: Platform Foundation (`COMPLETE`)
  - Module 2: Authentication & Identity (`COMPLETE`)
  - Module 3: Roles & Permissions (`COMPLETE`)
  - Module 4: Workspace Management (`COMPLETE`)
  - Module 5: People & Groups (`COMPLETE`)

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md#module-6-responsibility-management)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Summary:** Design and deliver a workspace-scoped **Responsibility Management** system that defines operational responsibilities, tracks **In-Charge** designations and multi-person/multi-responsibility accountability, supports scoped assignments (workspace, group, and future project), handles atomic transfers and lifecycle history, and enforces strict server-side authorization and workspace isolation.

### Central Architectural Distinction

> **A role determines what a user is allowed to do. A responsibility determines what work, function, area, or activity a user is accountable for.**

- **Roles & Permissions (Module 3)** govern *system and workspace authorization* (`workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer`, custom roles).
- **Responsibilities & In-Charge (Module 6)** govern *operational accountability* (e.g., Frontend Development, Backend Development, Team/Area In-Charge, Release Coordinator).
- **Hard Boundary:** Holding an **In-Charge** designation or any responsibility **never** automatically grants `workspace_admin`, `workspace_owner`, `platform_admin`, or `admin:access` privileges.

---

## 2. Review of Existing Foundations (Reuse vs. Extend)

Inspection of Modules 0–5 confirms the following foundations already exist and **must be reused rather than duplicated**:

| Area | Existing Foundation | Reuse / Extend Decision |
|---|---|---|
| **Global Identity & Auth** | `User`, `requireAuth` (`req.auth`) | **Reuse** for actor attribution (`createdByUserId`, `assignedByUserId`, `endedByUserId`). Never attach workspace responsibilities directly to `User`. |
| **Workspace & Tenancy** | `Workspace`, `WorkspaceMembership` (`@@unique([workspaceId, userId])`, `@@unique([workspaceId, id])`), `requireWorkspace()` (`req.workspace: WorkspaceContext`) | **Reuse** `requireWorkspace()` on all Module 6 routes. Anchor all responsibility assignments to `WorkspaceMembership` via composite FK `(workspaceId, membershipId)`. |
| **Member Lifecycle** | `apps/api/src/modules/workspace/workspace.service.ts` (`removeMember`, `leaveWorkspace`, `updateMembershipStatus`) | **Extend** `removeMember` and `leaveWorkspace` transactions to cleanly end active `ResponsibilityAssignment` records while preserving accountability history. |
| **RBAC & Permissions** | `PERMISSION_REGISTRY` in `packages/shared/src/rbac.ts`, `requirePermission()`, `AuthorizationAuditLog` | **Reuse** `requirePermission()`, `AuthorizationAuditLog`, and pre-seeded permissions `responsibility:read` and `responsibility:assign` (scopes: `workspace`, `group`, `project`). Evaluate whether additional permissions are needed (`OD-6.4`). |
| **Groups & Private Isolation** | `Group` (`@@unique([workspaceId, id])`, `visibility`: `public \| private`, `status`: `active \| archived`), `GroupMembership`, `GroupAccessPolicy` (`OD-5.2`) | **Reuse** `Group` as a valid responsibility scope target. Enforce `OD-5.2` so `private` group-scoped responsibilities are never leaked to non-members (including workspace admins). |
| **Web Navigation & UI** | `AppRouter.tsx`, `WorkspaceOverviewPage`, `MemberProfilePage`, `GroupDetailPage`, `Can` component, TanStack Query (`['workspace', workspaceId, ...]`) | **Reuse & Extend** `AppRouter.tsx` and existing workspace/member/group pages with responsibility sections; add dedicated pages under `apps/web/src/features/responsibilities/`. |
| **Mobile Navigation & UI** | `AppNavigator.tsx` (state-based route switcher), `WorkspaceOverviewScreen`, `MemberProfileScreen`, `GroupDetailScreen`, `MobileCan` | **Reuse & Extend** `AppNavigator.tsx` and existing screens; add dedicated screens under `apps/mobile/src/features/responsibilities/`. |
| **In-Charge Concepts** | Mentioned in `PROJECT_ROADMAP.md`, `PROJECT_STATUS.md`, `MODULE_CATALOG.md`, and `rbac.ts` (`responsibility:read` description); **no database models or services exist yet** | **Introduce** in Module 6 as the canonical implementation of In-Charge and operational accountability. |

---

## 3. Objectives and Scope

### Objectives
1. Provide a structured workspace catalog of operational responsibilities categorized by type/category.
2. Allow authorized users to assign responsibilities to active workspace members, supporting multiple responsibilities per person and (subject to `OD-6.1`) shared responsibilities.
3. Model **In-Charge** designations explicitly with clear authority boundaries separate from Admin roles.
4. Support scoped responsibilities (`workspace`, `group`, and extensible to `project` in Module 7) without violating private group isolation.
5. Support atomic responsibility transfers, effective start/end dates, definition archival/deactivation, and an immutable assignment history and audit trail.
6. Deliver parity across Backend API, Shared Contracts, Web UI, and Mobile UI with strict workspace isolation.

### In Scope
- Workspace-scoped `Responsibility` definitions (categories/types, scope targeting, `active` / `inactive` / `archived` lifecycle).
- `ResponsibilityAssignment` records linking responsibilities to `WorkspaceMembership` with `isInCharge`, `startsAt`, `endsAt`, `status`, and audit metadata.
- Atomic transfer/reassignment workflow (`POST .../transfer`) with concurrency protection.
- Member removal/leave lifecycle integration in `workspace.service.ts`.
- Web and Mobile UI for browsing, creating, editing, assigning, transferring, and viewing assignment history.

### Out of Scope (Strictly Deferred)
- **Project Management & Project-FK validation** → Deferred to **Module 7** (Module 6 designs `scopeType` extensibility without creating `Project` tables).
- **Task Management & Task-level Responsibility routing** → Deferred to **Module 8**.
- **In-App / Push Notifications on assignment/transfer** → Deferred to **Module 13**.
- **Cross-Module Activity Feeds** → Deferred to **Module 14** (Module 6 records domain assignment history and `AuthorizationAuditLog` events).
- **Contribution Analytics & Workload Reports** → Deferred to **Module 15**.
- **Global Search Indexing** → Deferred to **Module 16**.

---

## 4. Functional Requirements (18-Point Investigation)

### 4.1 Responsibility Types & Categories (`FR-6.1`)
- **Purpose:** Organize responsibilities consistently (e.g., functional area vs. operational role vs. coordination) so members can filter and understand accountability at a glance.
- **Expected Behaviour:** Each `Responsibility` includes a `category` enum (`functional` | `operational` | `coordination` | `governance` | `other`) and an optional `typeLabel` / `area` tag (e.g., `"Engineering"`, `"Operations"`).
- **Edge Cases:** Changing a responsibility's category must not invalidate existing assignments.
- **Security Implications:** Categories are metadata only and must never imply RBAC permissions.

### 4.2 Creating & Managing Responsibilities (`FR-6.2`)
- **Purpose:** Allow authorized workspace coordinators/admins to define, update, and organize responsibilities within a workspace.
- **Expected Behaviour:** Create a responsibility with `name`, normalized unique `slug` (per workspace), `description`, `category`, `scopeType`, optional `scopeId`, `allowMultipleAssignees` (if enabled per `OD-6.1`), and `requiresInCharge`.
- **Edge Cases:** Slug collisions within the same workspace return `409 Conflict`; identical slugs in different workspaces are allowed. Empty/whitespace-only names are rejected by Zod.
- **Security Implications:** Creating/updating/archiving responsibilities requires server-side permission checks (`OD-6.4`) and active `WorkspaceContext`.

### 4.3 Assigning Responsibilities to Workspace Members (`FR-6.3`)
- **Purpose:** Establish explicit accountability by linking a responsibility to an active `WorkspaceMembership`.
- **Expected Behaviour:** Assign an active `WorkspaceMembership` (never a raw `User` ID from another workspace) to an `active` responsibility, recording `assignedByUserId`, `isInCharge`, `startsAt`, optional `endsAt`, and optional `notes`.
- **Edge Cases:** Reject assigning to `suspended`, `left`, or `removed` memberships (`409` or `400`). Reject assigning to `inactive` or `archived` responsibilities (`409`). If `scopeType === 'group'` and the group is `private`, verify the assignee is a member of that group (or enforce policy) so private group membership isn't bypassed.
- **Security Implications:** Backend must verify `(workspaceId, membershipId)` exists and is `active` within `context.workspaceId`—preventing cross-workspace FK injection.

### 4.4 Multiple Responsibilities per Person (`FR-6.4`)
- **Purpose:** Reflect real-world coordination where one member may be accountable for multiple areas (e.g., Backend Development + Release Coordination).
- **Expected Behaviour:** A single `WorkspaceMembership` may hold multiple concurrent active `ResponsibilityAssignment` records across different responsibilities. Member profile and directory views display all *visible* active responsibilities for that member.
- **Edge Cases:** Prevent duplicate active/overlapping assignments of the **same** responsibility to the **same** `WorkspaceMembership` (`409 Conflict`).
- **Security Implications:** When viewing a member's profile, responsibilities scoped to `private` groups must be filtered out unless the caller is also a member of those private groups (`OD-5.2`).

### 4.5 Multiple People Sharing a Responsibility (`FR-6.5`, Subject to `OD-6.1`)
- **Purpose:** Support shared ownership (e.g., two Frontend Developers, or one Primary In-Charge + co-responsibles) when a single owner is insufficient.
- **Expected Behaviour:** Configurable via `OD-6.1` (recommended: `allowMultipleAssignees` boolean on `Responsibility`, with `isInCharge` distinguishing lead accountability from contributors).
- **Edge Cases:** Toggling `allowMultipleAssignees` from `true` to `false` when `>1` active assignments already exist must be blocked (`409 Conflict`) until excess assignments are ended.
- **Security Implications:** Enforced atomically inside a database transaction to prevent race conditions when two managers assign different people simultaneously.

### 4.6 In-Charge Designation & Authority Boundaries (`FR-6.6`, Subject to `OD-6.2`)
- **Purpose:** Clearly identify who holds primary operational accountability (**In-Charge**) for a team, area, or function.
- **Expected Behaviour:** Assignments carry `isInCharge: boolean`. UI displays distinct **In-Charge** badges separate from workspace role badges (`Admin`, `Owner`, `Member`).
- **Edge Cases:** If a responsibility allows multiple assignees, enforce whether at most one active `isInCharge = true` assignment is allowed per responsibility (partial unique index or transactional check).
- **Security Implications:** **In-Charge never grants Admin privileges.** Any operational capability granted to an In-Charge (`OD-6.2`) must be explicitly scoped to that responsibility/target and checked via `ResponsibilityAccessPolicy`.

### 4.7 Responsibility Scope (`FR-6.7`, Subject to `OD-6.3`)
- **Purpose:** Distinguish workspace-wide responsibilities from group-specific or (future) project-specific responsibilities.
- **Expected Behaviour:** `Responsibility` carries `scopeType` (`'workspace' | 'group' | 'project'`) and nullable `scopeId`.
  - `'workspace'`: `scopeId` is `null` (scoped to `context.workspaceId`).
  - `'group'`: `scopeId` references `Group.id` in the same `workspaceId` (enforced by lookup and optional composite FK).
  - `'project'`: Reserved for Module 7 (`OD-6.3`).
- **Edge Cases:** Archiving a `Group` should surface a warning or prevent new group-scoped responsibility assignments while archived.
- **Security Implications:** Group-scoped responsibilities on a `private` group inherit `GroupAccessPolicy` (`OD-5.2`): non-members receive `404 Not Found` and do not see them in lists or member profiles.

### 4.8 Responsibility Transfer & Reassignment (`FR-6.8`)
- **Purpose:** Hand off accountability cleanly from one member to another without losing historical continuity.
- **Expected Behaviour:** `POST .../assignments/:assignmentId/transfer` atomically:
  1. Verifies the source assignment is `active` (using row-level locking or optimistic version/status check in `$transaction`).
  2. Marks the source assignment `status = 'transferred'`, sets `endedAt = now()`, `endedByUserId = context.userId`, `endReason = 'transferred'`.
  3. Creates the target `ResponsibilityAssignment` for the new active `WorkspaceMembership`, linking `transferredFromAssignmentId` to the source assignment.
- **Edge Cases:** Concurrent transfer requests for the same assignment must allow only one to succeed and return `409 Conflict` to the loser. Transferring to the same member is rejected (`400`).
- **Security Implications:** Requires `responsibility:assign` (and visibility of the responsibility's scope). Target membership must be active in `context.workspaceId`.

### 4.9 Start/End Dates & Assignment Lifecycle (`FR-6.9`)
- **Purpose:** Support planned/time-boxed responsibilities (e.g., Q1 On-Call In-Charge) and clean manual ending/revocation.
- **Expected Behaviour:** Assignments support `startsAt` (defaults to `now()`), optional `endsAt` (planned end date), and `endedAt` (actual end timestamp). Statuses: `'scheduled'` (if `startsAt > now()`), `'active'`, `'ended'`, `'transferred'`, `'revoked'`.
- **Edge Cases:** `endsAt` must be strictly greater than `startsAt`. Past-due `endsAt` handling: queries and evaluations treat `endsAt <= now()` as expired/inactive (or a scheduled transition marks them `'ended'` cleanly).
- **Security Implications:** Expired or revoked assignments must immediately lose any In-Charge operational authority (`OD-6.2`).

### 4.10 Active, Inactive & Archived Responsibilities (`FR-6.10`)
- **Purpose:** Allow workspaces to pause (`inactive`) or retire (`archived`) responsibilities without deleting historical records.
- **Expected Behaviour:** `Responsibility.status`: `'active' | 'inactive' | 'archived'`.
  - `active`: Can receive new assignments and transfers.
  - `inactive`: Paused; visible in management views, cannot receive new assignments.
  - `archived`: Read-only historical record (`archivedAt` set); existing active assignments are either auto-ended (`endReason = 'responsibility_archived'`) or blocked from mutation.
- **Edge Cases:** Prevent archiving an already-archived responsibility (`409`). Support `unarchive` / `reactivate` if authorized.
- **Security Implications:** Only users with update/archive permission may change responsibility status; In-Charge holders cannot archive workspace definitions unless they hold the workspace RBAC permission.

### 4.11 Assignment History & Audit Trail (`FR-6.11`)
- **Purpose:** Provide full traceability of who was responsible for what, when, and who authorized the change.
- **Expected Behaviour:** Assignments are never hard-deleted during normal operations; ending or transferring transitions their status and timestamps. Provide `GET .../responsibilities/:id/history` and `GET .../people/:membershipId/responsibilities` (with `includeHistory=true`). Record security-relevant mutations in `AuthorizationAuditLog` (`responsibility.created`, `responsibility.assigned`, `responsibility.transferred`, `responsibility.ended`, `responsibility.archived`).
- **Edge Cases:** Pagination on history endpoints for long-lived responsibilities.
- **Security Implications:** Audit logs are append-only and strictly scoped to `context.workspaceId`.

### 4.12 Permission Checks & Access-Control Integration (`FR-6.12`)
- **Purpose:** Enforce server-side authorization using Module 3 RBAC + Module 6 `ResponsibilityAccessPolicy`.
- **Expected Behaviour:**
  - Read endpoints require `responsibility:read` at workspace scope + private-group visibility filtering.
  - Mutation endpoints require `responsibility:assign` (or granular permissions per `OD-6.4`).
  - `AuthorizationAuditLog` logs denials automatically via `requirePermission()`.
- **Edge Cases:** `workspace_viewer` has `responsibility:read` but must never be able to assign, transfer, or mutate responsibilities.
- **Security Implications:** Never trust UI hiding; every endpoint enforces `requireAuth` -> `requireWorkspace()` -> `requirePermission()` -> `ResponsibilityAccessPolicy`.

### 4.13 Member Removal & Leave Effects (`FR-6.13`, Subject to `OD-6.5`)
- **Purpose:** Prevent orphaned active responsibilities when a member leaves or is removed from a workspace.
- **Expected Behaviour:** Inside `workspace.service.ts` (`removeMember` and `leaveWorkspace`) `$transaction`:
  - Atomically update all `'active'` and `'scheduled'` `ResponsibilityAssignment` records for `(workspaceId, membershipId)` to `status = 'ended'`, `endedAt = now()`, `endedByUserId = context.userId`, `endReason = 'member_removed' | 'member_left'`.
  - Unlike `GroupMembership` (which is deleted), `ResponsibilityAssignment` records are **preserved** with `ended` status for accountability history.
- **Edge Cases:** If the leaving/removed member was the sole In-Charge of a responsibility, the responsibility remains `active` with `0` active assignees (flagged as **Unassigned** in UI so admins can reassign).
- **Security Implications:** Immediate atomic termination inside the same transaction ensures no window where a removed user retains active assignments.

### 4.14–4.18 UI, API, Database & Future Integrations
Detailed in Sections 5–10 below.

---

## 5. Proposed Database Design (`apps/api/prisma/schema.prisma`)

> **Planning Only:** No schema edits or migrations will be made until approved.

### 5.1 New Models

1. **`Responsibility` (`responsibilities`)**
   - `id`: `String @id @default(uuid()) @db.Uuid`
   - `workspaceId`: `String @map("workspace_id") @db.Uuid`
   - `name`: `String`
   - `slug`: `String`
   - `description`: `String?`
   - `category`: `String @default("operational")` (`functional | operational | coordination | governance | other`)
   - `typeLabel`: `String? @map("type_label")`
   - `scopeType`: `String @default("workspace") @map("scope_type")` (`workspace | group | project`)
   - `scopeId`: `String? @map("scope_id") @db.Uuid`
   - `status`: `String @default("active")` (`active | inactive | archived`)
   - `allowMultipleAssignees`: `Boolean @default(true) @map("allow_multiple_assignees")`
   - `createdByUserId`: `String? @map("created_by_user_id") @db.Uuid`
   - `archivedAt`: `DateTime? @map("archived_at") @db.Timestamptz`
   - `createdAt`, `updatedAt`: `@db.Timestamptz`
   - **Relations:** `workspace` (`onDelete: Cascade`), `createdBy` (`User?`, `onDelete: SetNull`), `assignments` (`ResponsibilityAssignment[]`)
   - **Constraints & Indexes:**
     - `@@unique([workspaceId, slug])`
     - `@@unique([workspaceId, id])` (enables composite FKs)
     - `@@index([workspaceId, status])`
     - `@@index([workspaceId, scopeType, scopeId])`
     - `@@index([workspaceId, category])`

2. **`ResponsibilityAssignment` (`responsibility_assignments`)**
   - `id`: `String @id @default(uuid()) @db.Uuid`
   - `workspaceId`: `String @map("workspace_id") @db.Uuid`
   - `responsibilityId`: `String @map("responsibility_id") @db.Uuid`
   - `membershipId`: `String @map("membership_id") @db.Uuid`
   - `isInCharge`: `Boolean @default(false) @map("is_in_charge")`
   - `status`: `String @default("active")` (`scheduled | active | ended | transferred | revoked`)
   - `startsAt`: `DateTime @default(now()) @map("starts_at") @db.Timestamptz`
   - `endsAt`: `DateTime? @map("ends_at") @db.Timestamptz`
   - `endedAt`: `DateTime? @map("ended_at") @db.Timestamptz`
   - `endReason`: `String? @map("end_reason")` (`manual_end | transferred | revoked | member_removed | member_left | responsibility_archived | expired`)
   - `notes`: `String?`
   - `assignedByUserId`: `String? @map("assigned_by_user_id") @db.Uuid`
   - `endedByUserId`: `String? @map("ended_by_user_id") @db.Uuid`
   - `transferredFromAssignmentId`: `String? @map("transferred_from_assignment_id") @db.Uuid`
   - `createdAt`, `updatedAt`: `@db.Timestamptz`
   - **Relations:**
     - Composite FK to `Responsibility`: `@relation(fields: [workspaceId, responsibilityId], references: [workspaceId, id], onDelete: Cascade)`
     - Composite FK to `WorkspaceMembership`: `@relation(fields: [workspaceId, membershipId], references: [workspaceId, id], onDelete: Cascade)`
     - `assignedBy`, `endedBy` (`User?`, `onDelete: SetNull`)
     - Self-relation `transferredFrom` (`ResponsibilityAssignment?`)
   - **Indexes & Partial Unique Constraints (via SQL in migration):**
     - `@@index([workspaceId, responsibilityId, status])`
     - `@@index([workspaceId, membershipId, status])`
     - `@@index([workspaceId, isInCharge, status])`
     - Partial unique index `uq_active_responsibility_member` on `(workspace_id, responsibility_id, membership_id) WHERE status IN ('active', 'scheduled')` to prevent duplicate active/scheduled assignments for the same person.
     - Optional partial unique index `uq_active_responsibility_in_charge` on `(workspace_id, responsibility_id) WHERE status = 'active' AND is_in_charge = true` (if single In-Charge per responsibility is selected in `OD-6.1` / `OD-6.2`).

### 5.2 Workspace Isolation Check
- Every table carries `workspace_id` (`UUID`, `NOT NULL`).
- Composite FKs `(workspace_id, responsibility_id)` and `(workspace_id, membership_id)` physically prevent cross-workspace links at the PostgreSQL layer.
- Every repository query filters explicitly by `workspaceId: context.workspaceId`.

---

## 6. Shared Contracts (`@bitone/types` & `@bitone/shared`)

### 6.1 `@bitone/types` (`packages/types/src/index.ts`)
- `ResponsibilityCategory`: `'functional' | 'operational' | 'coordination' | 'governance' | 'other'`
- `ResponsibilityScopeType`: `'workspace' | 'group' | 'project'`
- `ResponsibilityStatus`: `'active' | 'inactive' | 'archived'`
- `ResponsibilityAssignmentStatus`: `'scheduled' | 'active' | 'ended' | 'transferred' | 'revoked'`
- `ResponsibilityAssignmentEndReason`: `'manual_end' | 'transferred' | 'revoked' | 'member_removed' | 'member_left' | 'responsibility_archived' | 'expired'`
- `ResponsibilitySummaryDto`, `ResponsibilityDetailDto`, `ResponsibilityAssignmentDto`, `ResponsibilityHistoryItemDto`
- Extend `PersonProfileDto` (or add `PersonResponsibilitySummaryDto`) so member profiles can surface active responsibilities cleanly.

### 6.2 `@bitone/shared` (`packages/shared/src/responsibilities.ts`)
- `normalizeResponsibilitySlug(name)` (matching `normalizeGroupSlug` pattern)
- Zod schemas:
  - `createResponsibilitySchema`
  - `updateResponsibilitySchema`
  - `listResponsibilitiesQuerySchema` (`page`, `limit`, `q`, `category`, `scopeType`, `scopeId`, `status`, `unassignedOnly`, `sortBy`, `sortOrder`)
  - `assignResponsibilitySchema` (`membershipId`, `isInCharge`, `startsAt`, `endsAt`, `notes`)
  - `updateResponsibilityAssignmentSchema` (`isInCharge`, `endsAt`, `notes`)
  - `transferResponsibilitySchema` (`targetMembershipId`, `isInCharge`, `startsAt`, `endsAt`, `notes`)
  - `endResponsibilityAssignmentSchema` (`reason`, `notes`)
  - Param schemas (`responsibilityIdParamSchema`, `responsibilityAssignmentParamsSchema`)

---

## 7. Backend Architecture & API Proposal (`apps/api/src/modules/responsibilities/`)

- **Layering:** `responsibilities.routes.ts` -> `responsibilities.controller.ts` -> `responsibilities.service.ts` + `responsibility-access.policy.ts` -> `responsibilities.repository.ts`
- **Middleware Pipeline:** `requireAuth` -> `validateRequest(...)` -> `requireWorkspace()` -> `requirePermission(...)`

### Planned Endpoints (Mounted under `/api/v1`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/workspaces/:workspaceId/responsibilities` | `responsibility:read` | List/filter responsibilities (excludes private-group-scoped items for non-members) |
| `POST` | `/workspaces/:workspaceId/responsibilities` | `responsibility:assign` *(or `OD-6.4`)* | Create a responsibility definition |
| `GET` | `/workspaces/:workspaceId/responsibilities/:responsibilityId` | `responsibility:read` | Get responsibility detail + active assignees (enforces `OD-5.2` if group-scoped) |
| `PATCH` | `/workspaces/:workspaceId/responsibilities/:responsibilityId` | `responsibility:assign` *(or `OD-6.4`)* | Update metadata or `active`/`inactive` status |
| `POST` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/archive` | `responsibility:assign` *(or `OD-6.4`)* | Archive responsibility (`status = 'archived'`, handles active assignments) |
| `POST` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/unarchive` | `responsibility:assign` *(or `OD-6.4`)* | Reactivate archived responsibility |
| `GET` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments` | `responsibility:read` | List current/historical assignments for a responsibility |
| `POST` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments` | `responsibility:assign` | Assign a workspace member (optionally as In-Charge) |
| `PATCH` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId` | `responsibility:assign` | Update assignment (`isInCharge`, `endsAt`, `notes`) |
| `POST` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId/transfer` | `responsibility:assign` | Atomically transfer assignment to another active member |
| `POST` | `/workspaces/:workspaceId/responsibilities/:responsibilityId/assignments/:assignmentId/end` | `responsibility:assign` | End/revoke an active or scheduled assignment |
| `GET` | `/workspaces/:workspaceId/people/:membershipId/responsibilities` | `responsibility:read` | List a member's active (and optional historical) responsibilities, filtered by caller visibility |

---

## 8. Authorization & Security Matrix

| Action | `workspace_viewer` | `workspace_member` | Group `leader` (non-admin) | `In-Charge` (non-admin) | `workspace_admin` / `workspace_owner` |
|---|---|---|---|---|---|
| View workspace & public-group responsibilities | Yes (`responsibility:read`) | Yes | Yes | Yes | Yes |
| View `private` group-scoped responsibility | **No** (`404`) | **No** (`404`) unless group member | Yes (own group) | Yes (if group member) | **No** (`404`) unless group member |
| Create / edit / archive responsibility | **No** (`403`) | **No** (`403`) | **No** (`403`) | **No** (`403`) *(subject to `OD-6.2`)* | Yes |
| Assign / transfer / end responsibility | **No** (`403`) | **No** (`403`) | **No** (`403`) | **No** (`403`) *(subject to `OD-6.2`)* | Yes (`responsibility:assign`) |
| Access Workspace Admin / RBAC settings | **No** (`403`) | **No** (`403`) | **No** (`403`) | **No** (`403` — **strictly separated**) | Yes |

### Security Invariants
- Never trust client-supplied `workspaceId`, `membershipId`, or `assignedByUserId` in request bodies.
- Verify target `WorkspaceMembership` is `active` and belongs to `context.workspaceId` inside the assignment/transfer transaction.
- Enforce concurrency safety on transfers and single-assignee checks using `$transaction` + conditional `updateMany` / row locking (`SELECT ... FOR UPDATE`) so concurrent requests cannot double-assign or double-transfer.

---

## 9. Web & Mobile UI Plans

### 9.1 Web UI (`apps/web/src/features/responsibilities/` & `AppRouter.tsx`)
- **Routes:**
  - `/workspaces/:workspaceId/responsibilities` — `ResponsibilitiesDirectoryPage` (search, category/scope/status/unassigned filters, In-Charge badges, create button gated by `<Can>`).
  - `/workspaces/:workspaceId/responsibilities/new` — `CreateResponsibilityPage` (React Hook Form + Zod).
  - `/workspaces/:workspaceId/responsibilities/:responsibilityId` — `ResponsibilityDetailPage` (metadata, active assignees & In-Charge indicator, assign modal/panel, transfer modal, end assignment action, history timeline).
  - `/workspaces/:workspaceId/responsibilities/:responsibilityId/edit` — `EditResponsibilityPage`.
- **Existing Page Integration:**
  - `WorkspaceOverviewPage`: Add Responsibilities summary/navigation card.
  - `MemberProfilePage`: Add "Responsibilities & In-Charge" section showing visible active responsibilities.
  - `GroupDetailPage`: Add "Group Responsibilities" section for group-scoped responsibilities.
- **Query Keys:** `['workspace', workspaceId, 'responsibilities', ...]` (strictly workspace-prefixed per `TENANT_ISOLATION_STRATEGY.md`).

### 9.2 Mobile UI (`apps/mobile/src/features/responsibilities/` & `AppNavigator.tsx`)
- **Screens (integrated into `AppNavigator.tsx` state-based navigation):**
  - `ResponsibilitiesDirectoryScreen` (search, category/status filters, In-Charge badges).
  - `CreateResponsibilityScreen`
  - `ResponsibilityDetailScreen` (active assignees, In-Charge badge, assign/transfer/end actions, history tab).
  - `EditResponsibilityScreen`
- **Existing Screen Integration:**
  - `WorkspaceOverviewScreen`: Add Responsibilities navigation card.
  - `MemberProfileScreen`: Display member's visible responsibilities.
  - `GroupDetailScreen`: Display group-scoped responsibilities.

---

## 10. Dependencies & Future Module Integration Points

- **Depends On:**
  - Module 3 (`Roles & Permissions`): `requirePermission`, `PERMISSION_REGISTRY`, `AuthorizationAuditLog`.
  - Module 4 (`Workspace Management`): `requireWorkspace`, `WorkspaceMembership`, `workspace.service.ts` removal/leave hooks.
  - Module 5 (`People & Groups`): `Group`, `GroupAccessPolicy` (`OD-5.2` private group visibility), `MemberProfile`.
- **Integrates With Later Modules (Interfaces Planned, Not Implemented):**
  - **Module 7 (Project Management):** Will enable `scopeType = 'project'` validation and project-level responsibility views.
  - **Module 8 (Task Management):** Tasks can reference responsible areas or suggest In-Charge reviewers.
  - **Module 13 (Notifications):** Will subscribe to assignment, transfer, and upcoming `endsAt` expiry events.
  - **Module 14 (Activity & Audit):** Will surface responsibility lifecycle events in workspace activity streams.
  - **Module 15 (Contributions & Reports):** Will aggregate accountability and In-Charge load per member/group.
  - **Module 16 (Search):** Will index non-private responsibilities with permission-aware filtering.

---

## 11. Proposed Submodule Sequence

| Submodule | Scope | Deliverables |
|---|---|---|
| **6.1 — Database & Shared Contracts** | Schema, migration, types, Zod schemas | `schema.prisma` (`Responsibility`, `ResponsibilityAssignment`), SQL partial unique indexes, `@bitone/types`, `@bitone/shared` + unit tests |
| **6.2 — Backend Services & APIs** | Repository, policy, service, routes, lifecycle hooks | `responsibilities.*`, `responsibility-access.policy.ts`, `workspace.service.ts` member cleanup hook, Supertest integration tests |
| **6.3 — Web UI** | Pages, forms, components, router integration | `features/responsibilities/*`, `WorkspaceOverviewPage` / `MemberProfilePage` / `GroupDetailPage` updates, RTL tests |
| **6.4 — Mobile UI** | Screens, forms, navigator integration | `features/responsibilities/*`, `AppNavigator.tsx` & existing screen updates, Vitest tests |
| **6.5 — Integration, Verification & Docs** | Full-monorepo checks & completion report | `format:check`, `typecheck`, `lint`, `test`, `build`, `MODULE_COMPLETION_REPORT.md`, `PROJECT_STATUS.md` |

---

## 12. Open Decisions (Requiring User Approval)

### `OD-6.1` — Single vs. Multiple Assignees per Responsibility
- **Question:** Can multiple workspace members share the same responsibility at the same time, or should each responsibility have only one assignee?
- **Options:**
  - **Option A (Recommended): Configurable per responsibility (`allowMultipleAssignees` boolean, default `true`), with at most one `isInCharge = true` lead.**
  - **Option B: Strictly single assignee** (1 active assignment per responsibility at a time).
  - **Option C: Unlimited assignees with multiple In-Charges allowed.**
- **Pros / Cons:**
  - *Option A* handles both shared functions (e.g., 3 Frontend Developers with 1 In-Charge) and single-owner roles (e.g., 1 Release Coordinator). Slightly more validation logic.
  - *Option B* is simpler but forces creating duplicate responsibilities ("Frontend Dev 1", "Frontend Dev 2").
  - *Option C* can blur accountability when multiple people are marked In-Charge for the same thing.
- **Recommendation:** **Option A**.
- **Consequences:** Requires a partial unique index for `isInCharge = true` and a transactional guard when toggling `allowMultipleAssignees`.

### `OD-6.2` — In-Charge Operational Authority Boundaries
- **Question:** Does being marked **In-Charge** of a responsibility grant any extra action permissions (such as transferring or ending co-assignments for that responsibility), or is it purely an accountability designation?
- **Options:**
  - **Option A (Recommended): Pure accountability designation in Module 6** (all assignment/transfer mutations require RBAC `responsibility:assign`; In-Charge is explicitly distinct from Admin).
  - **Option B: Scoped operational authority** (an active In-Charge can add/remove/transfer non-In-Charge assignees *only* on their own responsibility).
- **Pros / Cons:**
  - *Option A* keeps authorization 100% centralized in Module 3 RBAC with zero ambiguity.
  - *Option B* is convenient for delegated team leads, but introduces a second authorization path alongside RBAC.
- **Recommendation:** **Option A** for Module 6 (with Option B easy to add later via `ResponsibilityAccessPolicy` if needed).
- **Consequences:** Under Option A, coordinators who need to reassign work must be granted `responsibility:assign` via a workspace role.

### `OD-6.3` — Responsibility Scopes in Module 6
- **Question:** Which scopes should be active in Module 6 before Project Management (Module 7) exists?
- **Options:**
  - **Option A (Recommended): Support `workspace` and `group` scopes now; reserve `project` in the type/enum for Module 7.**
  - **Option B: Support `workspace` scope only in Module 6** (defer `group` and `project`).
- **Pros / Cons:**
  - *Option A* immediately supports "In-Charge of a team/group" using Module 5's `Group` model while avoiding premature `Project` tables.
  - *Option B* is simpler but leaves teams/groups without scoped responsibilities until later.
- **Recommendation:** **Option A**.
- **Consequences:** Requires enforcing `OD-5.2` private-group visibility rules on `group`-scoped responsibilities.

### `OD-6.4` — Permission Granularity for Responsibility Management
- **Question:** Should Module 6 reuse the existing `responsibility:read` and `responsibility:assign` permissions from Module 3, or add new permissions (`responsibility:create`, `responsibility:update`, `responsibility:archive`)?
- **Options:**
  - **Option A (Recommended): Reuse `responsibility:read` and `responsibility:assign` for Module 6** (all create/edit/archive/assign/transfer actions use `responsibility:assign`).
  - **Option B: Add `responsibility:create`, `responsibility:update`, `responsibility:archive` to `PERMISSION_REGISTRY` and seed them.**
- **Pros / Cons:**
  - *Option A* requires zero changes to Module 3's seeded permission registry and keeps RBAC simple.
  - *Option B* allows separating "who can define responsibilities" from "who can assign them", at the cost of updating `PERMISSION_REGISTRY` and re-seeding roles.
- **Recommendation:** **Option A** unless fine-grained separation between definition managers and assigners is needed immediately.
- **Consequences:** Under Option A, anyone with `responsibility:assign` can both define responsibilities and assign them.

### `OD-6.5` — Member Suspension vs. Removal/Leave Effect on Assignments
- **Question:** What should happen to a member's active responsibility assignments when they are **suspended** vs. **removed / leave** the workspace?
- **Options:**
  - **Option A (Recommended): On `removed` or `left`, automatically end all active/scheduled assignments (`endReason = 'member_removed' | 'member_left'`, preserving history). On `suspended`, retain assignments as-is (flagged in UI as suspended) so reactivation restores continuity.**
  - **Option B: End assignments on `suspended` as well as `removed`/`left`.**
- **Pros / Cons:**
  - *Option A* matches Module 5's `GroupMembership` behavior (`removed`/`left` cleans up, `suspended` preserves for reactivation) while keeping responsibility history intact.
  - *Option B* forces manual reassignment after temporary suspension.
- **Recommendation:** **Option A**.
- **Consequences:** UI must display a clear "Member Suspended" indicator on assignments held by suspended members.

### `OD-6.6` — Self-Claiming vs. Manager-Only Assignment
- **Question:** Can regular workspace members claim an unassigned responsibility themselves, or must assignments always be made by someone with `responsibility:assign`?
- **Options:**
  - **Option A (Recommended): Manager/authorized-only assignment (`responsibility:assign` required).**
  - **Option B: Allow non-viewer members to self-claim unassigned `public`/`workspace` responsibilities.**
- **Pros / Cons:**
  - *Option A* prevents unauthorized self-appointment as In-Charge.
  - *Option B* adds self-service convenience but risks accountability disputes.
- **Recommendation:** **Option A**.
- **Consequences:** All assignment mutations go through a single permission-gated path.

---

## 13. Risks & Edge Cases

| Risk / Edge Case | Mitigation |
|---|---|
| **Concurrent assignment or transfer race condition** | Execute transfers and `allowMultipleAssignees = false` checks inside `prisma.$transaction` with row-level locking / conditional updates returning `409 Conflict` on contention. |
| **Private group existence leakage** | Enforce `GroupAccessPolicy` (`OD-5.2`) for `group`-scoped responsibilities across list, detail, and member profile endpoints (return `404` to non-members, including admins). |
| **In-Charge vs. Admin conflation** | Explicit negative integration tests verifying an In-Charge user receives `403` on admin/RBAC/workspace-settings endpoints. |
| **Orphaned active assignments after member removal** | Atomic cleanup inside `workspace.service.ts` `removeMember` and `leaveWorkspace` transactions. |
| **Invalid date ranges (`endsAt <= startsAt`)** | Validate in both `@bitone/shared` Zod schemas and backend service layer. |

---

## 14. Testing & Verification Strategy

- **Shared (`@bitone/shared`):** Vitest unit tests for `normalizeResponsibilitySlug` and all Zod schemas (valid/invalid dates, categories, scopes).
- **Backend (`@bitone/api`):**
  - Unit tests for `ResponsibilityAccessPolicy` and date/lifecycle state helpers.
  - Real PostgreSQL Supertest integration tests (`responsibilities.integration.test.ts`) covering:
    - Cross-workspace isolation (`403`/`404`, body `workspaceId` tampering).
    - Private group-scoped responsibility hiding (`404` even for `workspace_owner` non-members).
    - In-Charge vs. Admin separation (`403` on admin endpoints).
    - Atomic transfer concurrency & history preservation.
    - Member removal/leave auto-ending active assignments.
- **Web (`@bitone/web`):** Vitest + React Testing Library tests for directory, detail, assign/transfer forms, and `<Can>` gating.
- **Mobile (`@bitone/mobile`):** Vitest tests for API client, hooks, and screen logic + Expo config validation.
- **Monorepo Gates:** `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
