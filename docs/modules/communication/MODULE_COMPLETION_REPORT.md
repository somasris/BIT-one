# Module 11: Communication — Completion Report

- **Module:** `11-communication` (`communication`)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Date:** 2026-12-22
- **Status:** **Implemented & Verified** (API/Shared/Mobile unit & PostgreSQL+SSE integration tests, Web `tsc --noEmit`, ESLint, and Vite production build all pass; `@bitone/web` Vitest runner blocked by host Windows `EPERM` lock on `dom-accessibility-api` during `pnpm install`, noted under Known Limitations)

---

## 1. Implemented Features

- **Unified Communication Spaces (`CommunicationChannel`):** Workspace channels (including auto-provisioned default `#general`), Group-scoped channels, and Project-scoped channels with `public`/`private` visibility, `archivedAt` read-only archival, and private channel membership management.
- **Messaging & Threads (`CommunicationMessage`):** Chronological message history with pagination, 1-level threaded replies (`parentMessageId` with same-channel composite FK), message editing (`editedAt`), soft-delete (`[Message deleted]`), and accessible-channel message search.
- **Reactions, Mentions & Attachments:** Duplicate-protected emoji reactions (`MessageReaction`), channel-validated `@mentions` (`MessageMention` ready for Module 13 Notifications), and authenticated/authorized file attachments (`MessageAttachment`, 5 MB max, strict MIME allowlist, stored outside public static roots).
- **Real-Time Delivery:** Native Express Server-Sent Events (`GET .../channels/:channelId/stream`) with authenticated/authorized room subscriptions and automatic stream eviction when channel access is removed, plus HTTP/polling fallback.

---

## 2. Database Changes & Migration

- Updated [schema.prisma](../../../apps/api/prisma/schema.prisma) with `CommunicationChannel`, `CommunicationChannelMember`, `CommunicationMessage`, `MessageReaction`, `MessageMention`, `MessageAttachment`, and `ChannelReadState`.
- Applied migration `20261222175125_add_communication_tables` to PostgreSQL `bitone` and `bitone_test`, including `uq_active_channel_member` partial unique index and column-level `ON DELETE SET NULL` clauses.

---

## 3. Permissions Added (`packages/shared/src/rbac.ts`)

- `communication:read`
- `communication:create`
- `communication:update`
- `communication:delete`
- `communication:manage_members`
- `communication:manage_channels`

Synced to PostgreSQL (`53` total permissions in `seedRbac()`).

---

## 4. Backend APIs (`apps/api/src/modules/communication/`)

- `GET` / `POST /api/v1/workspaces/:workspaceId/communication/channels`
- `GET` / `PATCH /api/v1/workspaces/:workspaceId/communication/channels/:channelId`
- `POST /api/v1/workspaces/:workspaceId/communication/channels/:channelId/{archive,restore}`
- `GET` / `POST /api/v1/workspaces/:workspaceId/communication/channels/:channelId/members` & `DELETE .../members/:membershipId`
- `GET` / `POST /api/v1/workspaces/:workspaceId/communication/channels/:channelId/messages`
- `PATCH` / `DELETE /api/v1/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId`
- `POST` / `DELETE /api/v1/workspaces/:workspaceId/communication/channels/:channelId/messages/:messageId/reactions`
- `GET /api/v1/workspaces/:workspaceId/communication/search`
- `GET /api/v1/workspaces/:workspaceId/communication/attachments/:attachmentId/download`
- `GET /api/v1/workspaces/:workspaceId/communication/channels/:channelId/stream` (SSE)

---

## 5. Web & Mobile Changes

- **Web (`apps/web/src/features/communication/`):** `CommunicationPage` (channel list, unread badges, chronological messages, reactions, `@mentions`, attachments, thread drawer, member management, search, and `EventSource` SSE updates), wired into `Sidebar.tsx` and `AppRouter.tsx`.
- **Mobile (`apps/mobile/src/features/communication/`):** `CommunicationScreen` (channel switcher, create channel, messages, thread replies, `KeyboardAvoidingView` composer), wired into `AppNavigator.tsx`, `HomeScreen.tsx`, and `WorkspaceOverviewScreen.tsx`.

---

## 6. Verification Results

- `@bitone/types` (`tsc -p tsconfig.json`) — **PASSED**
- `@bitone/shared`: `tsc` + `vitest run` — **47/47 tests passed** (11 files)
- `@bitone/api`: `tsc --noEmit` + `eslint src` + `vitest run` — **98/98 tests passed** (27 files, including unit + real PostgreSQL + SSE integration suites across Modules 2–11)
- `@bitone/web`: `tsc --noEmit` + `eslint src` + `vite build` — **PASSED**
- `@bitone/mobile`: `tsc --noEmit` + `eslint src App.tsx` + `vitest run` — **25/25 tests passed** (12 files)

---

## 7. Known Limitations & Manual Verification

- **Web Vitest Runner:** `pnpm --filter @bitone/web test` hit `Cannot find package 'dom-accessibility-api'` after a Windows `EPERM` directory rename lock during `pnpm install` while background watchers were active. Run `pnpm install --frozen-lockfile --offline` with dev servers/watchers stopped, then re-run `pnpm --filter @bitone/web test` and Playwright E2E.
- **Physical Device / Live Browser:** Live browser walkthrough of Web SSE and physical-device Expo Go walkthrough remain for manual QA.

---

## 8. Conventional Commits

- `6ff497a` — `docs(modules): add module 11 communication plan and decisions`
- `3e82927` — `feat(db): add communication channels, messages, reactions, mentions, and attachments`
- `cabbf60` — `feat(shared): add communication types, schemas, and rbac permissions`
- `3554aa0` — `feat(api): implement communication module with sse real-time and attachments`
- `fef9df3` — `test(api): add communication policy and postgresql+sse integration tests`
- `6887aa9` — `feat(web): implement communication page, sse hooks, and navigation`
- `1a603ec` — `feat(mobile): implement communication screen and navigator integration`
