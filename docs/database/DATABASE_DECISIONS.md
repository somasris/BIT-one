# BITone Database Decisions Register

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Purpose:** Tracks accepted vs. unresolved database and data-governance decisions. Unresolved items must be explicitly decided before implementing the affected Prisma models or modules.

---

## Accepted Decisions Summary

| ID | Decision | Status | Reference |
|---|---|---|---|
| **DB-000** | Shared PostgreSQL database with shared tables and strict workspace-level data isolation | **ACCEPTED** (2026-12-03) | [ADR-002](../architecture/adr/ADR-002-DATABASE-ARCHITECTURE.md) |
| **DB-001** | Multi-workspace user membership (`WorkspaceMembership` allows multiple workspaces per `user_id` with `UNIQUE (workspace_id, user_id)`) | **ACCEPTED** (2026-12-03) | [Module 4 Plan](../modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md) |
| **DB-002** | Multiple workspace owners allowed with server-side last-owner guardrail | **ACCEPTED** (2026-12-03) | [Module 4 Plan](../modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md) |
| **DB-003** | Application-layer `WorkspaceContext` + `workspace_id` scoping + composite FKs in v1; PostgreSQL RLS deferred to pre-production hardening | **ACCEPTED FOR V1** (2026-12-03) | [Module 4 Plan](../modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md) |
| **DB-004** | Soft workspace deactivation/archival (`status`, `deactivatedAt`, `deletedAt`) preserving audit logs; hard purge deferred | **ACCEPTED** (2026-12-03) | [Module 4 Plan](../modules/04-workspace-management/MODULE_IMPLEMENTATION_PLAN.md) |

---

## Open / Unresolved Decisions

### DB-001: Multi-Workspace User Membership
- **Question:** Can a single `User` belong to multiple workspaces simultaneously, or is a user restricted to one workspace?
- **Status:** **ACCEPTED (2026-12-03 — Module 4)** — Multi-workspace membership enabled (`UNIQUE (workspace_id, user_id)`).
- **Impact:** Users can belong to `PS Core` and additional workspaces simultaneously; Web/Mobile provide a workspace switcher and `workspaceId`-keyed caches.

### DB-002: Multiple Workspace Owners
- **Question:** Can a workspace have multiple owners, or must there be exactly one primary owner with transferable ownership?
- **Status:** **ACCEPTED (2026-12-03 — Module 4)** — Multiple `workspace_owner` assignments allowed with a last-owner guardrail preventing removal/demotion/leaving of the last active owner.
- **Impact:** Aligns with Module 3 `UserRoleAssignment` and prevents single-owner lockouts.

### DB-003: PostgreSQL Row-Level Security (RLS) in First Release
- **Question:** Will PostgreSQL RLS be implemented in the first release alongside application-level workspace scoping, or deferred until after initial technical validation?
- **Status:** **ACCEPTED FOR V1 (2026-12-03 — Module 4)** — Application-layer `WorkspaceContext` + mandatory `workspace_id` filtering + composite FKs `(workspace_id, id)` enforced in v1; RLS (`SET LOCAL` + Prisma Client Extension) deferred to pre-production hardening (Module 17/18).
- **Impact:** Keeps repository interfaces clean and RLS-ready without transaction-wrapping overhead on every read in early modules.

### DB-004: Workspace Deletion and Data-Retention Policy
- **Question:** How are workspaces deleted or archived (soft-delete grace period vs. hard delete, export window, legal/audit retention of `AuditLogs`)?
- **Status:** **ACCEPTED (2026-12-03 — Module 4)** — Soft deactivation/archival (`status`, `deactivatedAt`, `deletedAt`) blocking member access and preserving audit trails; scheduled hard-purge deferred.
- **Impact:** Prevents accidental data loss and preserves `AuthorizationAuditLog` integrity.

### DB-005: Workspace Backup and Individual Workspace Recovery Strategy
- **Question:** Beyond cluster-level PostgreSQL snapshots and PITR, what is the SLA and mechanism for restoring a single workspace's data without rolling back other workspaces?
- **Status:** **OPEN (Requires DevOps & Product Approval)**
- **Impact:** Determines whether logical per-workspace export tooling or staging-restore extraction scripts are needed before production launch.
- **Resolve By:** Before staging/production deployment planning.

### DB-006: Global Identity and Authentication Lifecycle
- **Question:** What authentication methods (email/password, magic link, OAuth/SSO), email verification rules, password reset flows, and account deletion/anonymization rules apply to global `User` records?
- **Status:** **PARTIALLY RESOLVED (Module 2 Approved 2026-12-03; Account Deletion/Anonymization Deferred)**
- **Accepted for Module 2:** Email + Password authentication (`crypto.scrypt`), immediate activation (`email_verified_at` nullable), JWT access tokens (`15m`) + SHA-256-hashed rotating refresh tokens (`30d`) in `auth_sessions` with reuse family revocation, single-use SHA-256-hashed reset tokens (`15m`) in `password_reset_tokens` with post-reset session revocation, and `HttpOnly` cookies (Web) / `expo-secure-store` (Mobile). Google Sign-In and account deletion/anonymization remain deferred.

### DB-007: Dedicated Databases for Future Enterprise Workspaces
- **Question:** Under what commercial, regulatory, or scale criteria might future enterprise workspaces be offered dedicated PostgreSQL databases or clusters?
- **Status:** **OPEN (Future Strategic Decision)**
- **Impact:** Reinforces the requirement to keep all workspace data access behind clean repository interfaces and `WorkspaceContext`, avoiding cross-workspace SQL joins so future tenant routing remains feasible.
- **Resolve By:** When enterprise tier requirements are defined (does not block initial release).
