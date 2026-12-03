# Module 4: Workspace Management — Completion Report

- **Module:** `04-workspace-management`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Date:** 2026-12-03
- **Final Verification Status:** **COMPLETE** (All automated format, typecheck, lint, unit, and PostgreSQL integration tests pass; live browser Playwright E2E and physical-device Expo Go testing noted under Known Limitations)

---

## 1. Objectives

Establish multi-workspace management, workspace membership, email invitations, workspace switching, and strict server-side workspace-level data isolation across Database, Shared Packages, Backend, Web, and Mobile, starting with the `PS Core` initial workspace.

---

## 2. Database & Migration Changes

- Recorded approved decisions `DB-001` through `DB-004` in [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md).
- Updated [schema.prisma](../../../apps/api/prisma/schema.prisma) with:
  - `Workspace` (`workspaces`)
  - `WorkspaceSettings` (`workspace_settings`)
  - `WorkspaceMembership` (`workspace_memberships`, with `@@unique([workspaceId, userId])` and `@@unique([workspaceId, id])`)
  - `WorkspaceInvitation` (`workspace_invitations`, with SHA-256 `tokenHash`)
- Applied Prisma migration `20261203170319_add_workspace_management_tables` against PostgreSQL `bitone`, including partial unique index `uq_workspace_invitations_pending` on `(workspace_id, email) WHERE status = 'pending'`.

---

## 3. Shared Contracts (`@bitone/types`, `@bitone/shared`)

- Added `WorkspaceStatus`, `MembershipStatus`, `InvitationStatus`, `WorkspaceSummaryDto`, `WorkspaceDetailDto`, `WorkspaceSettingsDto`, `WorkspaceMembershipDto`, `WorkspaceInvitationDto`, `UserPendingInvitationDto`, and `WorkspaceSwitchResponse` to `packages/types/src/index.ts`.
- Added Zod schemas (`createWorkspaceSchema`, `updateWorkspaceSchema`, `updateWorkspaceSettingsSchema`, `createWorkspaceInvitationSchema`, `updateWorkspaceMembershipSchema`, `switchWorkspaceSchema`, and param schemas) and `normalizeWorkspaceSlug` to `packages/shared/src/workspace.ts`, plus unit tests in `packages/shared/src/workspace.test.ts`.

---

## 4. Backend (`apps/api`)

- Added `requireWorkspace` middleware (`apps/api/src/middleware/require-workspace.ts`) populating `req.workspace: WorkspaceContext` after verifying active `WorkspaceMembership` and active `Workspace`.
- Extended `EmailSender` (`apps/api/src/lib/email.ts`) with Nodemailer `SmtpEmailSender` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`), HTML + plain-text `buildWorkspaceInvitationEmailContent` containing the raw invitation token and manual entry instructions, and safe error/log handling (`apps/api/src/lib/email.test.ts`).
- Implemented `apps/api/src/modules/workspace/` (`workspace.seed.ts`, `workspace.repository.ts`, `workspace.service.ts`, `workspace.controller.ts`, `workspace.routes.ts`) mounted on `/api/v1`:
  - Idempotent `PS Core` provisioning (`seedInitialWorkspace`).
  - Workspace creation, profile/settings updates, deactivation/reactivation, and switching.
  - Member listing, direct-add, status management, removal, and voluntary leave with last-owner guardrail.
  - Email invitations (create, list, revoke, resend, user pending list, atomic accept/reject) with privilege-escalation protection.
- Added real PostgreSQL Supertest integration tests in `apps/api/src/modules/workspace/workspace.integration.test.ts` covering `PS Core` seeding, cross-workspace isolation (`403`), body `workspaceId` tampering (`400`), invitation security, membership suspension, last-owner guardrail (`409`), and deactivation/reactivation.

---

## 5. Web & Mobile (`apps/web`, `apps/mobile`)

- **Web (`apps/web/src/features/workspace/`):** `useWorkspaceStore`, `WorkspaceSwitcher`, `WorkspacesPage` (including empty state & pending invitations), `CreateWorkspacePage`, `WorkspaceOverviewPage`, `WorkspaceSettingsPage`, `WorkspaceMembersPage`, `WorkspaceInvitationsPage`, `AcceptInvitationPage`, `AppRouter.tsx` routes, and Vitest + RTL tests (`workspace.test.tsx`).
- **Mobile (`apps/mobile/src/features/workspace/`):** `useMobileWorkspaceStore` (persisted via `expo-secure-store`), `WorkspacesScreen`, `CreateWorkspaceScreen`, `WorkspaceOverviewScreen`, `WorkspaceSettingsScreen`, `WorkspaceMembersScreen`, `WorkspaceInvitationsScreen`, `AcceptInvitationScreen`, `AppNavigator.tsx` integration, and Vitest tests (`workspace.test.ts`).

---

## 6. Verification Summary

- `pnpm format:check` — **PASSED**
- `pnpm typecheck` (6 packages / 7 tasks) — **PASSED**
- `pnpm lint` (6 packages / 7 tasks) — **PASSED**
- `pnpm test` (`@bitone/shared`: 18 tests, `@bitone/api`: 44 tests across 11 files, `@bitone/web`: 19 tests across 6 files, `@bitone/mobile`: 11 tests across 5 files) — **PASSED**
- Package builds: `@bitone/types`, `@bitone/shared`, `@bitone/web` (Vite), `@bitone/mobile` (`tsc`), and `@bitone/api` (`tsc` + earlier `prisma generate`) passed. Note: running `prisma generate` again in `turbo run build` encountered a Windows `EPERM` file lock on `query_engine-windows.dll.node` from a running background process; Prisma Client was already generated for the final schema.

---

## 7. Known Limitations & Next Steps

- Live browser Playwright E2E and physical-device Expo Go testing were not run in this automated pass.
- **Next Module:** **Module 5 — People & Groups** (pending explicit planning/approval).
