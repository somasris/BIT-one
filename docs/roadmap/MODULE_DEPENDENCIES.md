# BITone — Module Dependencies & Integration Map

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Purpose:** Documents high-level prerequisite relationships, parallelisable tracks, and critical cross-module integration points across all 19 approved modules.

> **Important Principle:** Module numbering (`0–18`) reflects the planned delivery sequence, **not** a strict linear chain where every module depends solely on `N - 1`. Once core foundations (`0–5`) are in place, several domain modules can progress independently or in parallel provided their specific prerequisites are met.

---

## 1. Dependency Graph

```mermaid
flowchart LR
    M0["0: Project Foundation"] --> M1["1: Platform Foundation"]
    M1 --> M2["2: Authentication & Identity"]
    M1 --> M3["3: Roles & Permissions"]
    M2 --> M3
    M2 --> M4["4: Workspace Management"]
    M3 --> M4
    M3 --> M5["5: People & Groups"]
    M4 --> M5

    M5 --> M6["6: Responsibility Management"]
    M5 --> M7["7: Project Management"]
    M6 -.-> M7
    M7 --> M8["8: Task Management"]
    M5 --> M8
    M7 --> M9["9: Milestones & Calendar"]
    M8 -.-> M9
    M5 --> M10["10: Availability"]
    M4 --> M10

    M5 --> M11["11: Communication"]
    M5 --> M12["12: Surveys & Polls"]

    M2 --> M13["13: Notifications"]
    M4 --> M13
    M8 -.-> M13
    M9 -.-> M13
    M11 -.-> M13
    M12 -.-> M13

    M3 --> M14["14: Activity & Audit"]
    M4 --> M14
    M7 -.-> M14
    M8 -.-> M14

    M6 --> M15["15: Contributions & Reports"]
    M7 --> M15
    M8 --> M15
    M14 -.-> M15

    M3 --> M16["16: Search"]
    M4 --> M16
    M5 -.-> M16
    M7 -.-> M16
    M8 -.-> M16
    M11 -.-> M16

    M3 --> M17["17: Administration"]
    M4 --> M17
    M5 --> M17
    M14 --> M17

    M13 --> M18["18: Final Integration & Deployment"]
    M15 --> M18
    M16 --> M18
    M17 --> M18
```

*(Solid arrows `-->` indicate hard prerequisites; dashed arrows `-.->` indicate integration/event or optional enrichment dependencies.)*

---

## 2. Foundational Capabilities Required First

Before domain modules (`6–17`) can be safely built, the following foundational capabilities must exist:

1. **Monorepo & CI Baseline (Module 0):** TypeScript, Turborepo, `pnpm` workspaces, lint/typecheck/test pipelines across API, Web, and Mobile.
2. **Platform Infrastructure (Module 1):** PostgreSQL + Prisma connectivity, migration workflow, Zod request validation, structured error handling, and shared API client setup.
3. **Global Authentication (Module 2):** User identity and session/token verification must precede any authenticated workspace access.
4. **Authorisation Framework (Module 3):** Server-side RBAC/permission guards must exist to protect all subsequent access-controlled functionality.
5. **Workspace Context & Isolation (Module 4):** Establishes workspace-level ownership (`PS Core` and future workspaces), `WorkspaceContext` propagation, and strict `workspace_id` isolation.
6. **People & Group Membership (Module 5):** Integrates with workspace membership so domain modules can assign work, target communications, and enforce private group boundaries.

---

## 3. Module-by-Module Dependency Matrix

| Module | Name | Hard Prerequisites | Integration / Enrichment Dependencies |
|---|---|---|---|
| 0 | Project Foundation | None | — |
| 1 | Platform Foundation | 0 | — |
| 2 | Authentication & Identity | 1 | — |
| 3 | Roles & Permissions | 1, 2 | — |
| 4 | Workspace Management | 1, 2, 3 | — |
| 5 | People & Groups | 3, 4 | — |
| 6 | Responsibility Management | 3, 4, 5 | — |
| 7 | Project Management | 3, 4, 5 | 6 (In-Charge / responsibility links) |
| 8 | Task Management | 3, 4, 5, 7 | 6 (responsibility alignment) |
| 9 | Milestones & Calendar | 4, 7 | 5, 8 (task due dates), 10 (availability) |
| 10 | Availability | 4, 5 | 9 (scheduling context) |
| 11 | Communication | 3, 4, 5 | 7 (project spaces, if scoped in planning) |
| 12 | Surveys & Polls | 3, 4, 5 | 11 (optional announcement/sharing) |
| 13 | Notifications | 2, 4 | 6, 8, 9, 11, 12 (notification triggers) |
| 14 | Activity & Audit | 3, 4 | 2, 5, 6, 7, 8, 11, 17 (audited/tracked events) |
| 15 | Contributions & Reports | 3, 4, 6, 7, 8 | 14 (activity history) |
| 16 | Search | 3, 4 | 5, 6, 7, 8, 9, 11 (searchable entities) |
| 17 | Administration | 2, 3, 4, 5, 14 | — |
| 18 | Final Integration & Deployment | All (`0–17`) | Full platform validation |

---

## 4. Independent & Parallelisable Tracks

Once **Modules 0–5** are complete and verified, several capability tracks do **not** strictly depend on one another:

- **Responsibility & Project Track (`6 -> 7 -> 8 -> 9`):**
  - Module 6 (`Responsibility Management`) and Module 7 (`Project Management`) both build on Module 5 (`People & Groups`) and can be developed cleanly in sequence or with lightweight integration.
  - Module 8 (`Task Management`) has a **direct dependency** on Module 7 (`Project Management`).
  - Module 9 (`Milestones & Calendar`) builds on Module 7 and integrates with Module 8.
- **Availability Track (`10`):**
  - Module 10 (`Availability`) depends only on Modules 4 and 5; it does not require Projects, Tasks, Communication, or Surveys to exist first.
- **Communication Track (`11`):**
  - Module 11 (`Communication`) depends on Modules 3, 4, and 5 (for workspace membership and private space permissions) and is independent of Modules 6–10.
- **Surveys & Polls Track (`12`):**
  - Module 12 (`Surveys & Polls`) depends on Modules 3, 4, and 5 (for audience targeting and access control) and is independent of Tasks or Communication.

> **Governance Note:** Even when modules are logically independent in the dependency graph, BITone follows a disciplined **one module at a time** planning and delivery cadence unless explicitly parallelised by the project owner.

---

## 5. Key Cross-Module Integrations to Validate Together

The following cross-module boundaries carry the highest functional and security risk and must be explicitly tested together:

1. **Identity + Permissions + Workspace Isolation (`2 + 3 + 4 + 5`):**
   - Verify global `User` identity cannot access workspaces without active `WorkspaceMembership`.
   - Verify private groups are hidden from non-members in the same workspace.
2. **In-Charge vs. Admin Separation (`3 + 6 + 17`):**
   - Verify that holding an In-Charge responsibility in Module 6 never grants Admin privileges in Module 3 or Module 17.
3. **Projects + Tasks + Private Visibility (`3 + 7 + 8`):**
   - Verify that tasks inside a private project inherit the project's access restrictions and cannot be queried directly by non-members.
4. **Milestones/Calendar + Availability (`9 + 10`):**
   - Verify that scheduling views respect workspace boundaries and private event visibility.
5. **Notifications + Event Producers (`8 + 9 + 11 + 12 + 13`):**
   - Verify that notifications are dispatched only to authorised recipients and never leak private message/task/project details to non-members.
6. **Search + Permission Boundaries (`3 + 5 + 7 + 8 + 11 + 16`):**
   - Verify that search queries strictly filter by `workspace_id` and private-resource membership across all indexed entity types.
7. **Administration + Audit Logging (`14 + 17`):**
   - Verify that all workspace and platform admin actions emit immutable audit entries in Module 14.
8. **Full Platform Release Validation (`0–17 -> 18`):**
   - Module 18 (`Final Integration & Deployment`) validates the entire platform end-to-end across Web, Mobile, API, and PostgreSQL.
