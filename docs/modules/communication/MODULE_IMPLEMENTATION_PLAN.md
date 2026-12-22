# Module 11: Communication — Implementation Plan

- **Module:** `11-communication` (`communication`)
- **Project:** BITone — The People & Work Coordination Platform
- **Prerequisites:** Modules 0–10 (`COMPLETE`)
- **Decisions Reference:** [MODULE_DECISIONS.md](MODULE_DECISIONS.md)

---

## 1. Objectives & Scope
Deliver workspace-aware, real-time **Communication** across Database, Shared Contracts, Backend API + Socket.IO, Web, and Mobile:
- Workspace channels (public/private, default `#general`), Group-scoped channels, and Project-scoped channels.
- Chronological messaging with pagination, 1-level threaded replies, editing, soft-deletion, emoji reactions, validated `@mentions`, and secure file attachments.
- Real-time delivery via Socket.IO with authenticated handshakes, server-authorized rooms, and HTTP fallback.

## 2. Database Models (`apps/api/prisma/schema.prisma`)
- `CommunicationChannel` (`communication_channels`)
- `CommunicationChannelMember` (`communication_channel_members` + partial unique index for active members)
- `CommunicationMessage` (`communication_messages` with composite FK `[workspaceId, channelId, parentMessageId]`)
- `MessageReaction` (`message_reactions` with unique `[workspaceId, messageId, membershipId, emoji]`)
- `MessageMention` (`message_mentions` with unique `[workspaceId, messageId, mentionedMembershipId]`)
- `MessageAttachment` (`message_attachments` linked to message and channel)
- `ChannelReadState` (`channel_read_states` tracking `lastReadAt` per member/channel)

## 3. Permission Matrix
- `communication:read`: View accessible channels and messages (`workspace_owner`, `workspace_admin`, `workspace_member`, `workspace_viewer`)
- `communication:create`: Send messages, replies, reactions, attachments (`workspace_owner`, `workspace_admin`, `workspace_member`)
- `communication:update`: Edit own messages or moderate (`workspace_owner`, `workspace_admin`, `workspace_member` for own)
- `communication:delete`: Delete own/accessible messages (`workspace_owner`, `workspace_admin`, `workspace_member` for own)
- `communication:manage_members`: Add/remove private channel members (`workspace_owner`, `workspace_admin`, channel creator/moderator)
- `communication:manage_channels`: Create/edit/archive channels (`workspace_owner`, `workspace_admin`, `workspace_member` for public/private channel creation)

## 4. Implementation Phases
1. Database schema & migration (`bitone` + `bitone_test`)
2. Shared contracts (`@bitone/types`, `@bitone/shared`) & RBAC permissions
3. Backend `communication` module (access policy, repository, service, controller, routes, Socket.IO gateway)
4. Backend unit & PostgreSQL Supertest integration tests (including Socket.IO auth/room isolation)
5. Web UI (`CommunicationPage`, channel list, conversation, threads, search, composer, attachments, Group/Project integration)
6. Mobile UI (`CommunicationScreen`, channel list, conversation, threads, search, composer, `AppNavigator.tsx` integration)
7. Full verification & completion report
