# BITone Database Structure Plan

- **Status:** Proposed Blueprint (Pending Approval — No Prisma Schema or Migrations Yet)
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Database Engine:** PostgreSQL (Accepted via [ADR-002](../architecture/adr/ADR-002-DATABASE-ARCHITECTURE.md))
- **ORM:** Prisma (Accepted via [ADR-001](../architecture/adr/ADR-001-TECHNOLOGY-STACK.md))

---

## A. Database Organisation

### 1. Topology & Table Ownership
- **One PostgreSQL Database:** All platform and workspace data resides in a single PostgreSQL database with shared tables.
- **Global Platform-Level Entities:** Represent identities, top-level workspaces, and authentication/session records that exist independently of any single workspace. They do **not** belong to a single workspace.
- **Workspace-Owned Entities:** Represent memberships, settings, roles, groups, and all coordination domain records belonging to a specific workspace. Every workspace-owned entity carries a non-null `workspace_id` referencing `workspaces.id`.
- **Global-to-Workspace Relationships:** A global `User` connects to a global `Workspace` through workspace-scoped association entities (`WorkspaceMembership`, `WorkspaceInvitation`), ensuring that permissions and visibility are always evaluated in the context of a specific workspace.

### 2. Workspace Ownership Rules
- A workspace-owned record **must** belong to exactly one `Workspace` via `workspace_id`.
- A workspace-owned child entity (e.g., `GroupMembership`) **must** belong to the same workspace as its parent (`Group`), enforced via composite foreign keys where appropriate.
- Cross-workspace foreign-key references between workspace-owned records are forbidden.

### 3. Naming Conventions
- **PostgreSQL Tables:** `snake_case`, plural (e.g., `users`, `workspaces`, `workspace_memberships`).
- **PostgreSQL Columns:** `snake_case` (e.g., `workspace_id`, `created_at`, `updated_at`).
- **Prisma Models (Future):** `PascalCase`, singular (mapped to plural `snake_case` tables via `@@map`).
- **Constraints & Indexes:** Explicit, predictable naming (`pk_`, `fk_`, `uq_`, `idx_`) where custom-named.

### 4. Primary-Key Strategy
- **Recommended Strategy:** UUIDs (`uuid`, e.g., UUIDv4 or time-ordered UUIDv7) for all primary keys.
- **Rationale:** Prevents sequential ID enumeration across workspaces (reducing IDOR reconnaissance risk) and supports client/distributed correlation without collisions.

### 5. Foreign-Key Strategy
- All relationships use explicit database-level foreign keys (`REFERENCES`).
- Workspace-owned parent-child relationships should use **composite foreign keys** `(workspace_id, parent_id)` referencing `(workspace_id, id)` on the parent table whenever practical, guaranteeing at the database level that a child cannot link to a parent in a different workspace.
- Cascading deletes (`ON DELETE CASCADE`) must be used conservatively; workspace deletion/archival rules remain open in [DATABASE_DECISIONS.md](DATABASE_DECISIONS.md).

### 6. Indexing Strategy
- **Tenant-First Composite Indexes:** Every workspace-owned table must index `workspace_id` as the leading column in primary access-path indexes (e.g., `(workspace_id, status)`, `(workspace_id, created_at)`).
- **Foreign-Key Indexes:** All foreign-key columns must be indexed to prevent sequential scans during joins and deletes.

### 7. Unique Constraints
- Global uniqueness (e.g., `users.email`) applies only to truly global platform attributes.
- Workspace-scoped uniqueness (e.g., group name, workspace slug/key, membership per user per workspace) must include `workspace_id` in the composite unique constraint (e.g., `UNIQUE (workspace_id, user_id)`).

### 8. Timestamp and Soft-Deletion Strategy
- **Timestamps:** All tables include `created_at` and `updated_at` (`TIMESTAMPTZ` in PostgreSQL, UTC).
- **Soft Deletion:** Entities requiring audit preservation or reversible removal (such as `Workspace`, `WorkspaceMembership`, and key domain records) may use `deleted_at` (`TIMESTAMPTZ`, nullable) or explicit `status` fields. Exact retention and hard-delete policies are tracked in [DATABASE_DECISIONS.md](DATABASE_DECISIONS.md).

---

## B. Initial Entity Catalogue

### 1. Global Platform Entities

| Entity | Purpose | Scope | Primary Ownership | Key Relationships | `workspace_id` Required? | Uniqueness & Integrity |
|---|---|---|---|---|---|---|
| **User** | Represents a human account on the BITone platform | Global | Platform-owned | Referenced by `WorkspaceMembership`, `WorkspaceInvitation`, and auth/identity records | No | Unique primary email (case-insensitive / normalized) |
| **Workspace** | Top-level coordination boundary (e.g., **PS Core**) | Global (root tenant) | Platform-owned | Owns all workspace-scoped entities (`WorkspaceMembership`, `Groups`, etc.) | No (it *is* the workspace) | Unique workspace `slug` |
| **PlatformIdentity / Account** | Stores authentication credentials, external provider links, and refresh/session tokens | Global | Owned by `User` | Belongs to `User` (`user_id`) | No | Unique `(provider, provider_account_id)`; token hashes unique |

### 2. Workspace-Specific Entities (Foundation)

| Entity | Purpose | Scope | Primary Ownership | Key Relationships | `workspace_id` Required? | Uniqueness & Integrity |
|---|---|---|---|---|---|---|
| **WorkspaceMembership** | Links a `User` to a `Workspace` with status and role assignment | Workspace-scoped | Owned by `Workspace` | References `Workspace` (`workspace_id`), `User` (`user_id`), and conceptual workspace role | **Yes** | Unique `(workspace_id, user_id)` |
| **WorkspaceInvitation** | Tracks pending, accepted, expired, or revoked invitations to join a workspace | Workspace-scoped | Owned by `Workspace` | References `Workspace` (`workspace_id`), inviter `WorkspaceMembership`/`User`, target role | **Yes** | Unique token hash; prevent duplicate active pending invites for same `(workspace_id, email)` |
| **WorkspaceSettings** | Stores workspace-level configuration and feature preferences | Workspace-scoped | Owned by `Workspace` | 1:1 with `Workspace` (`workspace_id`) | **Yes** | Unique `workspace_id` |
| **WorkspaceRole & Permission** *(conceptual)* | Defines workspace-scoped roles and capability grants | Workspace-scoped | Owned by `Workspace` | Referenced by `WorkspaceMembership` and `WorkspaceInvitation` | **Yes** | Unique `(workspace_id, role_key)` |
| **Group** | Represents a team, department, or coordination unit inside a workspace | Workspace-scoped | Owned by `Workspace` | References `Workspace` (`workspace_id`); has many `GroupMembership` records | **Yes** | Unique `(workspace_id, slug/name)`; composite key `(workspace_id, id)` for child integrity |
| **GroupMembership** | Associates a `WorkspaceMembership` with a `Group` and optional group-level role | Workspace-scoped | Owned by `Workspace` & `Group` | References `Group` and `WorkspaceMembership` within the **same** `workspace_id` | **Yes** | Composite FK `(workspace_id, group_id)` and `(workspace_id, membership_id)`; unique `(workspace_id, group_id, membership_id)` |

### 3. Future Module Entities (Reserved Conceptually — Fields Not Finalised)

Detailed fields, constraints, and relationships for these entities will be designed when their respective modules are planned.

| Entity | Purpose | Scope | Primary Ownership | Key Relationships | `workspace_id` Required? | Key Integrity Requirement |
|---|---|---|---|---|---|---|
| **Projects** | Workstreams or initiatives within a workspace | Workspace-scoped | `Workspace` (optionally `Group`) | Belongs to `Workspace`; contains `ProjectMembership`, `Tasks`, `Milestones` | **Yes** | Unique `(workspace_id, key/slug)` |
| **ProjectMembership** | Assigns workspace members to a project with project responsibility | Workspace-scoped | `Workspace` & `Project` | Same-workspace `Project` + `WorkspaceMembership` | **Yes** | Composite FK ensuring same `workspace_id`; unique `(workspace_id, project_id, membership_id)` |
| **Tasks** | Actionable units of work | Workspace-scoped | `Workspace` (and `Project` if applicable) | Same-workspace `Project`, assignee `WorkspaceMembership` | **Yes** | Composite FK to parent `Project` with `workspace_id` |
| **Milestones** | Key target dates or delivery checkpoints | Workspace-scoped | `Workspace` & `Project` | Same-workspace `Project` | **Yes** | Same-workspace integrity with `Project` |
| **CalendarEvents** | Scheduled meetings, deadlines, and coordination events | Workspace-scoped | `Workspace` | Same-workspace creator/participants | **Yes** | All participant links must share `workspace_id` |
| **AvailabilityRecords** | Member capacity, leave, or working-hours status | Workspace-scoped | `Workspace` | Belongs to `WorkspaceMembership` | **Yes** | Scoped to `(workspace_id, membership_id)` |
| **Messages & Channels** | Structured team/project/direct communication | Workspace-scoped | `Workspace` | Channel participants and messages scoped to `workspace_id` | **Yes** | Cross-workspace channel participation prohibited |
| **Surveys & Polls** | Structured team feedback and decision polls | Workspace-scoped | `Workspace` | Creator, options, and responses scoped to `workspace_id` | **Yes** | One vote/response integrity per member per poll where configured |
| **Notifications** | In-app and push notification records | Workspace-scoped | `Workspace` (and recipient `User`/`WorkspaceMembership`) | Links to `Workspace` and target entity | **Yes** | Recipient must belong to `workspace_id` |
| **ActivityRecords** | Human-readable workspace activity feed entries | Workspace-scoped | `Workspace` | Actor `WorkspaceMembership` + target entity | **Yes** | Feed queries strictly filtered by `workspace_id` and visibility |
| **AuditLogs** | Immutable security and administrative event trail | Workspace-scoped (with optional platform-admin scope) | `Workspace` (or Platform) | Actor `User` + `workspace_id` | **Yes** (for workspace events) | Append-only; tamper-evident retention |
| **Contributions & Reports** | Aggregated work summaries and coordination metrics | Workspace-scoped | `Workspace` | Derived from same-workspace entities | **Yes** | Aggregations must never blend rows across `workspace_id` |

---

## C. Initial Conceptual ER Diagram (Foundation Entities)

```mermaid
erDiagram
    USER {
        uuid id PK
        string email UK
        string display_name
        timestamptz created_at
    }

    WORKSPACE {
        uuid id PK
        string name
        string slug UK
        timestamptz created_at
    }

    WORKSPACE_MEMBERSHIP {
        uuid id PK
        uuid workspace_id FK "Workspace-scoped"
        uuid user_id FK "Global User ref"
        string status
        timestamptz created_at
    }

    WORKSPACE_INVITATION {
        uuid id PK
        uuid workspace_id FK "Workspace-scoped"
        uuid invited_by_user_id FK "Global User ref"
        string email
        string status
        timestamptz expires_at
    }

    USER ||--o{ WORKSPACE_MEMBERSHIP : "has memberships"
    WORKSPACE ||--o{ WORKSPACE_MEMBERSHIP : "owns members"
    WORKSPACE ||--o{ WORKSPACE_INVITATION : "owns invitations"
    USER ||--o{ WORKSPACE_INVITATION : "sends"
```

- **Global Entities:** `USER`, `WORKSPACE`
- **Workspace-Scoped Entities:** `WORKSPACE_MEMBERSHIP`, `WORKSPACE_INVITATION` (each requires `workspace_id`)

---

## D. Workspace Isolation Strategy

### Mandatory Principles

1. **Every workspace-owned record must be associated with a valid workspace** (`workspace_id NOT NULL` + FK to `workspaces`).
2. **The backend must verify workspace membership before allowing access** on every workspace-scoped endpoint.
3. **The backend must derive and validate the active workspace context from authenticated server-side information** (authenticated `user_id` + verified `WorkspaceMembership`).
4. **Never trust a client-provided `workspace_id` without validation** against the authenticated user's active membership.
5. **Every workspace-owned database query must be tenant-scoped** with `workspace_id` in the `WHERE` clause.
6. **Workspace-owned relationships must not cross workspace boundaries.**
7. **Workspace-scoped uniqueness constraints must include `workspace_id`** where appropriate.
8. **Background jobs, notifications, search, reports, uploads, and real-time events must preserve workspace isolation.**
9. **Cross-workspace administrative access** (if ever introduced for platform support) **must require explicit authorisation and auditing.**
10. **Automated tests must attempt unauthorised cross-workspace access** for every workspace-scoped module.

### Enforcing Isolation with Composite Foreign Keys and Indexes
- **Composite Foreign Keys:** If `groups` defines a unique constraint on `(workspace_id, id)` and `group_memberships` references `(workspace_id, group_id) -> groups(workspace_id, id)`, PostgreSQL **physically rejects** any insert/update that tries to attach a membership from Workspace A to a group in Workspace B.
- **Composite Indexes:** Leading with `workspace_id` on indexes (e.g., `(workspace_id, id)`, `(workspace_id, created_at)`) ensures PostgreSQL satisfies tenant-scoped lookups via index scans without scanning other workspaces' rows.

---

## E. PostgreSQL Row-Level Security (RLS) Evaluation

> **Status: PENDING TECHNICAL VALIDATION** — RLS is **not** assumed to be enabled or designed yet.

- **What RLS Provides:** Database-enforced row filtering (`CREATE POLICY ... USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)`) as a second line of defense behind application-level authorization.
- **How Workspace Policies Work:** Policies restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on workspace-owned tables to rows matching the active session/transaction workspace setting.
- **Transaction-Scoped Context:** With connection pooling (e.g., PgBouncer in transaction mode), session-level `SET` leaks across pooled requests. Context **must** be set per transaction using `SET LOCAL app.current_workspace_id = '...'` inside an explicit `prisma.$transaction(...)`.
- **Prisma & Pooling Considerations:** Prisma does not natively inject `SET LOCAL` before every query; using RLS requires wrapping workspace-scoped operations in a Prisma Client Extension + `$transaction` helper, which adds latency/complexity for read queries and must be benchmarked.
- **Privilege & Bypass Risks:** PostgreSQL superusers and roles with `BYPASSRLS`, as well as **table owners** (unless `ALTER TABLE ... FORCE ROW LEVEL SECURITY` is applied), bypass RLS policies. The application runtime role must be a non-superuser, non-owner role without `BYPASSRLS`.
- **Independent Testing:** RLS policies must be tested directly via SQL/integration tests using the restricted runtime DB role (verifying both `app.current_workspace_id` set to Workspace A vs. Workspace B vs. unset) independently of Express middleware.

---

## F. Prisma Considerations

- **One Central Prisma Client:** Instantiate a single shared `PrismaClient` instance in `apps/api` (no multiple ad-hoc clients).
- **Consistent Workspace-Aware Query Patterns:** Repository methods for workspace-owned entities must accept a typed `WorkspaceContext` (`{ workspaceId, actorUserId, membershipId }`) rather than raw unvalidated IDs.
- **Transaction Handling:** Use `prisma.$transaction(...)` for multi-step mutations (e.g., accepting an invitation and creating a `WorkspaceMembership`, or writing an entity + audit log).
- **Composite Unique Constraints & Foreign Keys:** Leverage Prisma `@@unique([workspaceId, ...])` and composite relation fields (`fields: [workspaceId, groupId], references: [workspaceId, id]`) to enforce same-workspace integrity.
- **Migration Management:** All schema changes go through versioned `prisma migrate` files reviewed in PRs—never `prisma db push` in staging/production.
- **Avoiding Unscoped Database Access:** Code review and static/test checks must flag any query on a workspace-owned model that omits `workspaceId` in its `where` filter.
