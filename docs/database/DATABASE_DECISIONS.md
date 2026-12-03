# BITone Database Decisions Register

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Purpose:** Tracks accepted vs. unresolved database and data-governance decisions. Unresolved items must be explicitly decided before implementing the affected Prisma models or modules.

---

## Accepted Decisions Summary

| ID | Decision | Status | Reference |
|---|---|---|---|
| **DB-000** | Shared PostgreSQL database with shared tables and strict workspace-level data isolation | **ACCEPTED** (2026-12-03) | [ADR-002](../architecture/adr/ADR-002-DATABASE-ARCHITECTURE.md) |

---

## Open / Unresolved Decisions

### DB-001: Multi-Workspace User Membership
- **Question:** Can a single `User` belong to multiple workspaces simultaneously, or is a user restricted to one workspace?
- **Status:** **OPEN (Requires Product Approval)**
- **Impact:** Determines whether `WorkspaceMembership` allows multiple active rows per `user_id`, whether Web/Mobile require a workspace-switcher UI, and how client caches partition workspace state.
- **Resolve By:** Before designing the Core Identity & Workspace Foundation Prisma schema.

### DB-002: Multiple Workspace Owners
- **Question:** Can a workspace have multiple owners, or must there be exactly one primary owner with transferable ownership?
- **Status:** **OPEN (Requires Product Approval)**
- **Impact:** Affects role/constraint design on `WorkspaceMembership` (e.g., partial unique index for single owner vs. guardrails preventing removal of the last owner).
- **Resolve By:** Before designing the Workspace & RBAC module.

### DB-003: PostgreSQL Row-Level Security (RLS) in First Release
- **Question:** Will PostgreSQL RLS be implemented in the first release alongside application-level workspace scoping, or deferred until after initial technical validation?
- **Status:** **PENDING TECHNICAL VALIDATION**
- **Impact:** Affects Prisma transaction wrapping (`SET LOCAL`), connection pooling configuration, PostgreSQL runtime role permissions (`FORCE ROW LEVEL SECURITY` / non-`BYPASSRLS`), and integration test setup.
- **Resolve By:** During technical architecture validation prior to the first workspace-scoped database migration.

### DB-004: Workspace Deletion and Data-Retention Policy
- **Question:** How are workspaces deleted or archived (soft-delete grace period vs. hard delete, export window, legal/audit retention of `AuditLogs`)?
- **Status:** **OPEN (Requires Product & Legal/Compliance Approval)**
- **Impact:** Determines `deleted_at` / archival status columns, foreign-key `ON DELETE` behaviors, and scheduled purge jobs.
- **Resolve By:** Before implementing Workspace lifecycle management.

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
