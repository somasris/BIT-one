# Module 11: Communication — Architecture & Technical Decisions

- **Module:** `11-communication` (`communication`)
- **Project:** BITone — The People & Work Coordination Platform
- **Date:** 2026-12-22
- **Status:** **APPROVED & IMPLEMENTED**

---

## 1. Key Technical Decisions

### `CD-11.1` — Unified Communication Space Model (`CommunicationChannel`)
- **Decision:** Use a single workspace-scoped `CommunicationChannel` (`communication_channels`) model with `scopeType` (`'workspace' | 'group' | 'project'`), optional `groupId`, and optional `projectId`, rather than three separate channel tables.
- **Reason:** Prevents duplicating message, thread, reaction, mention, attachment, and Socket.IO room logic across Workspace, Group, and Project spaces while enforcing referential integrity via composite FKs `[workspaceId, groupId]` and `[workspaceId, projectId]`.

### `CD-11.2` — Visibility, Private Resource Isolation, and Archival Rules
- **Workspace Channels:** `visibility`: `'public'` (all active workspace members with `communication:read`) or `'private'` (active `CommunicationChannelMember` only; non-members receive `404`). Default workspace channel `#general` is auto-provisioned or created on demand if absent.
- **Group Communication (`scopeType = 'group'`):** Inherits `GroupAccessPolicy` (`OD-5.2`, `OD-5.3`): private group channels are strictly restricted to active `GroupMembership` holders (`404` to non-members, including `workspace_owner` and `workspace_admin`). Archived groups (`status = 'archived'`) are read-only for messaging, reactions, and membership mutations (`409 Conflict`).
- **Project Communication (`scopeType = 'project'`):** Inherits `ProjectAccessPolicy` (`OD-7.1`, `OD-7.2`): private project channels are strictly restricted to active `ProjectMembership` holders (`404` to non-members, including `workspace_owner` and `workspace_admin`). Archived projects (`archivedAt !== null`) are read-only (`409 Conflict`). Project `viewer`s cannot send, edit, delete, or react.

### `CD-11.3` — Messaging, Threads, Soft-Delete, and Reactions
- **Messages (`CommunicationMessage`):** Chronological cursor/page history; `parentMessageId` (1-level threaded replies, same `[workspaceId, channelId]` enforced by composite FK); `editedAt` timestamp; soft-delete (`deletedAt` replacing displayed body with `"[Message deleted]"` while preserving thread reply integrity).
- **Reactions (`MessageReaction`):** Unique constraint on `[workspaceId, messageId, membershipId, emoji]` preventing duplicate reactions from the same member.
- **Mentions (`MessageMention`):** Validated server-side against active workspace members who have access to the channel (preventing private member leakage) and persisted for Module 13 Notifications integration.

### `CD-11.4` — Secure Attachments
- **Decision:** Accept validated base64 payloads (`MessageAttachment`) with strict MIME allowlist (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `text/plain`, `text/csv`, `application/json`) and 5 MB max size, stored outside web-accessible static directories (`uploads/communication/<workspaceId>/<id>`) and served exclusively through an authenticated, channel-authorized download endpoint (`GET .../attachments/:attachmentId/download`).
- **Reason:** Prevents unauthenticated/guessed-URL access, blocks unsafe executables, and works uniformly on Web and React Native without extra multipart dependencies.

### `CD-11.5` — Real-Time Architecture (Socket.IO)
- **Decision:** Attach Socket.IO to Express's `http.Server` with JWT/HttpOnly-cookie session verification on handshake, server-controlled room names (`ws:<workspaceId>:ch:<channelId>`), channel access verification before `join`, and automatic room eviction on member removal/departure. HTTP REST APIs remain the authoritative source of truth and fallback.

### `CD-11.6` — RBAC Permissions & In-Charge Separation
- Added `communication:read`, `communication:create`, `communication:update`, `communication:delete`, `communication:manage_members`, `communication:manage_channels` to `PERMISSION_REGISTRY`.
- In-Charge responsibility status does **not** grant communication admin privileges.
