# ADR-002: Shared PostgreSQL Database with Shared Tables and Strict Workspace Isolation

- **Status:** ACCEPTED
- **Date:** 2026-12-03
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Related:** [ADR-001](ADR-001-TECHNOLOGY-STACK.md), [SYSTEM_ARCHITECTURE.md](../SYSTEM_ARCHITECTURE.md)

---

## 1. Context and Problem Statement

BITone is a multi-workspace People & Work Coordination Platform starting with the **PS Core** workspace, built on **PostgreSQL** and **Prisma** within a TypeScript modular monolith.

We must choose the foundational multi-tenant database topology before designing data models or migrations. The topology must:
1. Support global platform identities alongside workspace-scoped data.
2. Enforce strict data isolation between workspaces so one workspace can never access another workspace's data.
3. Integrate cleanly with Prisma migrations, connection pooling, and automated testing.
4. Keep operational overhead low during initial module-by-module delivery while preserving a path for future growth.

---

## 2. Considered Alternatives

### Option A: Shared Database and Shared Tables (with Workspace-Level Isolation)
- A single PostgreSQL database with shared tables.
- Global entities (e.g., `User`, `Workspace`) live alongside workspace-owned tables carrying an explicit `workspace_id` foreign key and workspace-scoped indexes/constraints.

### Option B: Separate Database per Workspace
- Provision a dedicated PostgreSQL database instance or logical database per workspace.
- Requires dynamic connection routing, per-tenant connection pools, and orchestrated multi-database schema migrations.

### Option C: Separate Schema per Workspace
- A single PostgreSQL database with a `public` schema for global entities and one PostgreSQL schema per workspace (`ws_<id>`).
- Requires dynamic `search_path` switching per request and custom migration runners across potentially hundreds or thousands of schemas.

---

## 3. Decision

The project owner has explicitly approved **Option A — One Shared PostgreSQL Database with Shared Tables and Strict Workspace-Level Data Isolation**.

> **Scope of Approval:** Only the shared-database / shared-tables topology is **ACCEPTED** by this ADR. Other database design questions—such as PostgreSQL Row-Level Security (RLS) adoption, workspace deletion/retention policies, per-workspace recovery, and multi-workspace user rules—remain **UNRESOLVED / PENDING** and are tracked in [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md).

---

## 4. Why the Shared Database Approach Was Selected

1. **Prisma Compatibility:** Prisma is built around a single canonical schema and migration history; shared tables work natively without custom multi-schema migration orchestration or dynamic client pools.
2. **Cross-Workspace User Identity:** Users, invitations, and workspace switching are straightforward when global identity and workspace memberships reside in one relational database with real foreign keys.
3. **Operational Simplicity:** One database to monitor, tune, pool, back up, and migrate during iterative module-by-module development.
4. **Cost & Resource Efficiency:** Avoids connection pool fragmentation and idle database overhead per workspace.

---

## 5. Benefits and Disadvantages

### Benefits
- Single Prisma schema and deterministic migration pipeline.
- Native relational integrity across global and workspace-owned tables via foreign keys and composite constraints.
- Efficient connection pooling and shared buffer cache.
- Straightforward local development and Supertest/PostgreSQL integration testing.

### Disadvantages
- **Blast Radius of Bugs:** A missing `workspace_id` filter in application code could expose cross-workspace data if not prevented by architecture, composite keys, and automated tests.
- **Noisy Neighbor Risk:** Heavy queries or large data volume in one workspace share CPU, I/O, and storage with other workspaces.
- **Per-Workspace Restore Complexity:** Point-in-time recovery (PITR) restores the entire database rather than a single workspace natively.

---

## 6. Security Implications

- **Workspace Isolation is a Security Boundary:** Every workspace-owned query must be scoped to a server-verified `workspace_id`.
- **Defense in Depth:** Application-level `WorkspaceContext` scoping must be reinforced by composite foreign keys/indexes and automated cross-workspace access tests.
- **PostgreSQL RLS:** Evaluated as a potential additional database-layer safeguard; its adoption in the first release remains **PENDING TECHNICAL VALIDATION**.

---

## 7. Operational and Scaling Implications

- **Indexing:** Composite indexes leading with `workspace_id` (e.g., `(workspace_id, ...)`), are essential so tenant-scoped queries remain fast as total row counts grow.
- **Connection Pooling:** Standard single-pool configuration (e.g., PgBouncer or managed pooler) works cleanly without per-tenant pool exhaustion.
- **Partitioning / Archival:** Large append-only tables (e.g., audit logs, activity records) can be partitioned by time or `workspace_id` later without changing the logical topology.

---

## 8. Backup and Recovery Considerations

- **Database-Level Backups:** Standard PostgreSQL automated snapshots and Write-Ahead Log (WAL) Point-in-Time Recovery (PITR) protect the entire cluster.
- **Single-Workspace Recovery:** Restoring a single workspace's data without rolling back other workspaces requires restoring to a temporary/staging instance and selectively extracting/reconciling that workspace's rows, or maintaining logical export tooling. The exact per-workspace recovery SLA and strategy remain **UNRESOLVED** (see `DATABASE_DECISIONS.md`).

---

## 9. Future Possibility of Dedicated Databases for Enterprise Workspaces

- Adopting a shared database today **does not preclude** offering dedicated databases (or dedicated clusters) for enterprise workspaces in the future.
- Keeping workspace ownership explicit (`workspace_id` on all workspace-owned tables) and isolating data access behind repository interfaces ensures that a future enterprise tier could route specific `workspace_id`s to dedicated database instances if business requirements justify the operational cost.

---

## 10. Consequences

- All future Prisma schemas and module data designs will target a single PostgreSQL database with shared tables.
- Every workspace-owned entity must include `workspace_id` and enforce workspace-scoped queries, indexes, and relationship integrity.
- Automated security tests verifying cross-workspace isolation are mandatory for every workspace-scoped module.

---

## 11. Reconsideration Conditions

This decision should be revisited if:
1. Regulatory, contractual, or data-residency requirements mandate physical database separation for specific customers or regions.
2. A single workspace's scale creates sustained noisy-neighbor contention that cannot be mitigated via indexing, query tuning, or read replicas.
3. Per-workspace backup/restore SLAs become impossible to meet within a shared database architecture.
