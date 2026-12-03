# BITone — Approved Module Catalog

- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Purpose:** Central product and architectural overview for all 19 approved modules.

> **Planning Scope Note:** This catalog intentionally describes modules at a **product and architectural overview level**. Detailed database schemas, API endpoints, UI screens, components, and implementation workflows are designed just-in-time immediately before each module begins using [MODULE_PLANNING_TEMPLATE.md](MODULE_PLANNING_TEMPLATE.md). Items marked as **Open Item** or **Proposal** require explicit decision during that module's planning phase.

---

## Module 0: Project Foundation

- **Module Number & Name:** `0 — Project Foundation`
- **Purpose:** Establish the TypeScript monorepo, tooling, CI pipeline, shared package structure, and minimal runnable shells for API, Web, and Mobile.
- **Main Objectives:**
  - Configure `pnpm` Workspaces and Turborepo orchestration.
  - Establish shared TypeScript, ESLint, Prettier, and EditorConfig standards.
  - Scaffold minimal structural foundations for `apps/api`, `apps/web`, `apps/mobile`, and `packages/*`.
  - Set up automated CI validation via GitHub Actions.
- **Expected User-Facing Capabilities:** None (internal developer foundation; placeholder health check and shell screens only).
- **Expected Backend Responsibilities:** Express 5 TypeScript application shell with `GET /health` endpoint and baseline error/404 handling.
- **Expected Web Application Responsibilities:** React + Vite + Tailwind CSS shell wired with TanStack Query, Zustand, React Hook Form, Zod, and test runners.
- **Expected Mobile Application Responsibilities:** React Native + Expo shell configured for monorepo resolution and test execution.
- **Conceptual Database Responsibilities:** None (Prisma schema and migrations deferred to later modules).
- **Security & Permission Considerations:** Maintain `.gitignore` hygiene so `.env` secrets are never committed; provide `.env.example` templates only.
- **Important Integration Points:** Turborepo build/test/lint pipeline across `apps/*` and `packages/*`; GitHub Actions CI.
- **Expected Module Dependencies:** None (foundational starting point).
- **High-Level Completion Criteria:** All workspace builds, typechecks, lints, formatting checks, baseline tests, and Expo config validation pass; `MODULE_COMPLETION_REPORT.md` verified. *(Status: Complete)*

---

## Module 1: Platform Foundation

- **Module Number & Name:** `1 — Platform Foundation`
- **Purpose:** Establish shared platform infrastructure, database connectivity, core API conventions, and reusable client/server foundational capabilities.
- **Main Objectives:**
  - Introduce PostgreSQL + Prisma connectivity and migration workflow in `apps/api`.
  - Standardise API request validation, structured error responses, logging, and environment configuration.
  - Establish shared API client/query conventions and base UI primitives across Web and Mobile.
  - Resolve foundational technical decisions (such as RLS evaluation `DB-003` before workspace-scoped migrations).
- **Expected User-Facing Capabilities:** Consistent app shell, loading/error states, and connectivity/environment readiness across Web and Mobile (no business domain features yet).
- **Expected Backend Responsibilities:** Database client lifecycle, migration tooling, standard middleware (validation, error handling, request context), and modular monolith module registration pattern.
- **Expected Web Application Responsibilities:** Base layout shell, shadcn/ui component foundation, TanStack Query provider, and typed API client setup.
- **Expected Mobile Application Responsibilities:** Base navigation/app shell, TanStack Query provider, environment configuration, and typed API client setup.
- **Conceptual Database Responsibilities:** PostgreSQL connection setup, Prisma configuration, and migration baseline (no business domain tables until subsequent modules).
- **Security & Permission Considerations:** Centralised input validation (Zod), safe error serialisation (no stack trace leaks in production), and readiness for `WorkspaceContext` propagation.
- **Important Integration Points:** Consumed by all subsequent modules (`2–18`) across API, Web, and Mobile.
- **Expected Module Dependencies:** Module 0 (`Project Foundation`).
- **High-Level Completion Criteria:** Database connection and migration pipeline verified; shared validation, error handling, and Web/Mobile API client foundations tested end-to-end.

---

## Module 2: Authentication & Identity

- **Module Number & Name:** `2 — Authentication & Identity`
- **Purpose:** Provide global user identity, authentication, session management, and account lifecycle independent of workspace membership.
- **Main Objectives:**
  - Implement global user registration and Email + Password sign-in.
  - Separate authentication (identity verification) from authorisation (workspace roles/permissions).
  - Manage secure sessions/tokens across Web and Mobile clients.
  - Support core account lifecycle flows (sign-out, password management, profile basics).
- **Expected User-Facing Capabilities:**
  - Sign up and sign in with Email + Password on Web and Mobile.
  - View and manage basic global account identity and active session.
  - Sign out cleanly across platforms.
- **Expected Backend Responsibilities:** Password hashing, credential verification, session/token issuance and refresh/revocation, and authenticated user context resolution.
- **Expected Web Application Responsibilities:** Sign-in/sign-up forms (React Hook Form + Zod), authenticated route guards, and secure session handling.
- **Expected Mobile Application Responsibilities:** Sign-in/sign-up screens, secure credential/token storage, and authenticated navigation state.
- **Conceptual Database Responsibilities:** Global `User` identity records and authentication/session credential records (not workspace-scoped).
- **Security & Permission Considerations:**
  - Email + Password is the initial authentication method; Google Sign-in is a future extension.
  - **Open Items (`DB-006`):** Email verification rules, password reset flows, token transport specifics, and account deletion/anonymisation rules must be finalised before implementation.
- **Important Integration Points:** Supplies authenticated `user_id` identity to Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), and all authenticated endpoints.
- **Expected Module Dependencies:** Module 1 (`Platform Foundation`).
- **High-Level Completion Criteria:** Users can register, authenticate, maintain sessions, and sign out on both Web and Mobile with server-verified identity.

---

## Module 3: Roles & Permissions

- **Module Number & Name:** `3 — Roles & Permissions`
- **Purpose:** Establish server-side authorisation, role definitions, permission checks, and resource-level access control across workspaces.
- **Main Objectives:**
  - Separate authorisation cleanly from authentication (Module 2).
  - Model workspace-level roles and permissions while keeping **In-Charge** operational responsibility distinct from **Admin** privileges.
  - Enforce server-side permission guards and workspace-isolation checks.
- **Expected User-Facing Capabilities:** Role visibility within a workspace and clear permission-aware UI states (without relying on UI hiding for security).
- **Expected Backend Responsibilities:** Centralised authorisation middleware/service, role-to-permission evaluation, and resource-level access checks (e.g., public vs. private space access).
- **Expected Web Application Responsibilities:** Permission-aware route and action rendering based on server-provided capabilities.
- **Expected Mobile Application Responsibilities:** Permission-aware navigation and action states matching Web rules.
- **Conceptual Database Responsibilities:** Workspace-scoped role and permission assignment structures linked to workspace membership.
- **Security & Permission Considerations:**
  - Authorisation must always be enforced on the server.
  - **In-Charge** responsibility (Module 6) must not implicitly grant **Admin** privileges.
  - **Open Item:** Exact initial role taxonomy and whether custom roles are supported in v1 vs. fixed baseline roles.
- **Important Integration Points:** Used by Module 4 (`Workspace Management`), Module 5 (`People & Groups`), and every workspace-owned feature module (`6–17`).
- **Expected Module Dependencies:** Module 1 (`Platform Foundation`), Module 2 (`Authentication & Identity`).
- **High-Level Completion Criteria:** Server-side RBAC/permission guards block unauthorised cross-workspace and within-workspace actions in automated tests.

---

## Module 4: Workspace Management

- **Module Number & Name:** `4 — Workspace Management`
- **Purpose:** Manage workspace creation, configuration, membership context, and lifecycle, starting with the initial **PS Core** workspace.
- **Main Objectives:**
  - Support workspace creation, metadata/settings, and active workspace context resolution.
  - Provision and support **PS Core** as the initial workspace.
  - Enforce strict workspace-level isolation across all workspace-owned operations.
- **Expected User-Facing Capabilities:**
  - Access and configure workspace details (for authorised roles).
  - Switch or select active workspace context (subject to `DB-001` multi-workspace decision).
- **Expected Backend Responsibilities:** Workspace CRUD/lifecycle services, `WorkspaceContext` resolution middleware, and workspace membership boundary enforcement.
- **Expected Web Application Responsibilities:** Workspace context provider, workspace settings views, and workspace selection/routing UX.
- **Expected Mobile Application Responsibilities:** Active workspace state management, workspace settings/info screens, and workspace context headers.
- **Conceptual Database Responsibilities:** `Workspace` records and foundational workspace membership linkage, establishing `workspace_id` ownership for downstream tables.
- **Security & Permission Considerations:**
  - Every workspace-owned record must be scoped to its `workspace_id`.
  - **Open Items:** `DB-001` (multi-workspace membership per user), `DB-002` (single vs. multiple workspace owners), and `DB-004` (workspace archival/deletion and retention policy).
- **Important Integration Points:** Provides `WorkspaceContext` to Modules 5–17 and integrates with Module 3 (`Roles & Permissions`).
- **Expected Module Dependencies:** Module 1 (`Platform Foundation`), Module 2 (`Authentication & Identity`), Module 3 (`Roles & Permissions`).
- **High-Level Completion Criteria:** Workspaces (including `PS Core`) can be managed with strict server-enforced workspace isolation verified across API, Web, and Mobile.

---

## Module 5: People & Groups

- **Module Number & Name:** `5 — People & Groups`
- **Purpose:** Manage workspace members (people), workspace directory, and organisational groups (including public and private groups).
- **Main Objectives:**
  - Manage workspace membership (inviting/adding/removing members within a workspace, separate from global user identity).
  - Support creating and managing groups within a workspace.
  - Support public groups and private groups restricted to authorised members.
- **Expected User-Facing Capabilities:**
  - Browse workspace people directory and member profiles.
  - Create, join/leave, or manage groups and group memberships (per permissions).
- **Expected Backend Responsibilities:** Workspace membership management, group CRUD, group membership management, and visibility enforcement for private groups.
- **Expected Web Application Responsibilities:** People directory, member detail/management views, and group directory/management UI.
- **Expected Mobile Application Responsibilities:** People and groups lists, member profiles, and group membership screens.
- **Conceptual Database Responsibilities:** Workspace-scoped `WorkspaceMembership`, `Group`, and `GroupMembership` relationships.
- **Security & Permission Considerations:**
  - Private groups must be restricted to authorised members only.
  - Global user data must not leak across workspaces through people directories.
  - **Open Item / Proposal:** Exact onboarding flow for adding users (invite by email vs. direct add by admin).
- **Important Integration Points:** Provides people and group targets for Responsibilities (Module 6), Projects (Module 7), Availability (Module 10), Communication (Module 11), and Surveys (Module 12).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`).
- **High-Level Completion Criteria:** Authorised users can manage workspace people and public/private groups on Web and Mobile with private group isolation verified.

---

## Module 6: Responsibility Management

- **Module Number & Name:** `6 — Responsibility Management`
- **Purpose:** Enable defining, assigning, and tracking operational responsibilities and **In-Charge** roles within a workspace.
- **Main Objectives:**
  - Model ongoing or domain-specific responsibilities and **In-Charge** assignments.
  - Keep **In-Charge** responsibility clearly distinct from **Admin** privileges.
  - Provide visibility into who is responsible for what across the workspace.
- **Expected User-Facing Capabilities:**
  - Define responsibilities and assign In-Charge owners (people or groups, subject to planning).
  - View assigned responsibilities and In-Charge status across Web and Mobile.
- **Expected Backend Responsibilities:** Responsibility definitions, assignment lifecycle, In-Charge role tracking, and permission checks for managing assignments.
- **Expected Web Application Responsibilities:** Responsibility directory, assignment controls, and In-Charge indicators.
- **Expected Mobile Application Responsibilities:** Responsibility list, detail view, and In-Charge status management.
- **Conceptual Database Responsibilities:** Workspace-scoped responsibility and responsibility-assignment records referencing workspace members/groups.
- **Security & Permission Considerations:**
  - Holding an In-Charge responsibility must not automatically confer Workspace Admin or Platform Admin privileges.
  - **Open Item:** Exact scope of In-Charge authority within linked projects/tasks/groups (to be defined during Module 6 planning).
- **Important Integration Points:** Integrates with People & Groups (Module 5), Projects (Module 7), Contributions & Reports (Module 15), and Notifications (Module 13).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`).
- **High-Level Completion Criteria:** Responsibilities and In-Charge assignments can be created, updated, and queried within a workspace without conflating In-Charge with Admin privileges.

---

## Module 7: Project Management

- **Module Number & Name:** `7 — Project Management`
- **Purpose:** Enable creating, organising, scoping, and managing projects and project memberships within a workspace.
- **Main Objectives:**
  - Support project creation, metadata, status/lifecycle, and member/group association.
  - Support both workspace-visible and private projects restricted to authorised members.
- **Expected User-Facing Capabilities:**
  - Create, view, update, and archive/complete projects.
  - Manage project members and project visibility (public within workspace vs. private).
- **Expected Backend Responsibilities:** Project CRUD, project membership management, lifecycle state transitions, and project-level access enforcement.
- **Expected Web Application Responsibilities:** Project list/board views, project detail workspace, member management, and settings.
- **Expected Mobile Application Responsibilities:** Project list, project overview, and membership/status views.
- **Conceptual Database Responsibilities:** Workspace-scoped `Project` and `ProjectMembership` records, optionally linked to groups or responsibilities.
- **Security & Permission Considerations:**
  - Private projects must be strictly inaccessible to non-members in the same workspace across all API, search, and feed endpoints.
- **Important Integration Points:** Parent container for Task Management (Module 8) and Milestones & Calendar (Module 9); integrates with People & Groups (Module 5) and Responsibilities (Module 6).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`), and optionally Module 6 (`Responsibility Management`).
- **High-Level Completion Criteria:** Projects and private project access controls work consistently across API, Web, and Mobile.

---

## Module 8: Task Management

- **Module Number & Name:** `8 — Task Management`
- **Purpose:** Provide structured task creation, assignment, status tracking, prioritisation, and task-level collaboration within projects and workspaces.
- **Main Objectives:**
  - Support creating, assigning, prioritising, and tracking tasks to completion.
  - Link tasks to projects (Module 7) and workspace members (Module 5).
  - Support task-level collaboration (such as comments or status updates, to be scoped in Module 8 planning).
- **Expected User-Facing Capabilities:**
  - Create, edit, assign, prioritise, filter, and complete tasks on Web and Mobile.
  - View personal task lists and project task lists.
- **Expected Backend Responsibilities:** Task CRUD, assignment validation (assignees must belong to the workspace/project), status/priority workflows, and task access enforcement.
- **Expected Web Application Responsibilities:** Task lists, detail drawer/page, filtering/sorting, and creation/editing forms.
- **Expected Mobile Application Responsibilities:** Mobile task list ("My Tasks" / project tasks), task detail view, and quick status updates.
- **Conceptual Database Responsibilities:** Workspace-scoped `Task` records linked to `Project` (where applicable) and `WorkspaceMembership` assignees.
- **Security & Permission Considerations:**
  - Tasks belonging to private projects must inherit private project access restrictions.
  - **Open Item:** Whether standalone workspace tasks outside a project are permitted in addition to project tasks.
- **Important Integration Points:** Directly depends on Project Management (Module 7); feeds Milestones & Calendar (Module 9), Notifications (Module 13), Activity & Audit (Module 14), Contributions & Reports (Module 15), and Search (Module 16).
- **Expected Module Dependencies:** Module 5 (`People & Groups`), Module 7 (`Project Management`), Module 3 (`Roles & Permissions`).
- **High-Level Completion Criteria:** Full task lifecycle, assignment, and private-project task isolation verified across API, Web, and Mobile.

---

## Module 9: Milestones & Calendar

- **Module Number & Name:** `9 — Milestones & Calendar`
- **Purpose:** Provide milestone tracking, calendar events, and scheduling across workspaces and projects.
- **Main Objectives:**
  - Track key project/workspace milestones and target dates.
  - Manage calendar events and schedules for workspace members and groups.
- **Expected User-Facing Capabilities:**
  - View workspace/project calendars and upcoming milestones on Web and Mobile.
  - Create and manage scheduled events and milestones (per permissions).
- **Expected Backend Responsibilities:** Milestone and calendar event CRUD, date-range querying, project/task linkage, and visibility enforcement.
- **Expected Web Application Responsibilities:** Calendar views, milestone timelines/lists, and event scheduling forms.
- **Expected Mobile Application Responsibilities:** Agenda/schedule views, milestone tracking, and event detail screens.
- **Conceptual Database Responsibilities:** Workspace-scoped `Milestone` and `CalendarEvent` records linked to projects, groups, or workspace members.
- **Security & Permission Considerations:**
  - Milestones/events tied to private projects or private groups must not be exposed to unauthorised workspace members.
- **Important Integration Points:** Connects with Project Management (Module 7), Task Management (Module 8), Availability (Module 10), and Notifications (Module 13).
- **Expected Module Dependencies:** Module 4 (`Workspace Management`), Module 7 (`Project Management`), and optionally Module 8 (`Task Management`).
- **High-Level Completion Criteria:** Milestones and calendar events can be scheduled, queried by date range, and restricted appropriately across Web and Mobile.

---

## Module 10: Availability

- **Module Number & Name:** `10 — Availability`
- **Purpose:** Enable workspace members to declare, update, and view availability for coordination and scheduling.
- **Main Objectives:**
  - Allow members to record their availability/unavailability within a workspace.
  - Provide authorised visibility into member and group availability for planning work and events.
- **Expected User-Facing Capabilities:**
  - Set and update personal availability status or windows on Web and Mobile.
  - View team/group availability when coordinating tasks or events.
- **Expected Backend Responsibilities:** Availability record management, date/window queries, and workspace-scoped visibility rules.
- **Expected Web Application Responsibilities:** Personal availability editor and team availability overview.
- **Expected Mobile Application Responsibilities:** Quick availability status management and mobile team availability view.
- **Conceptual Database Responsibilities:** Workspace-scoped availability records associated with `WorkspaceMembership`.
- **Security & Permission Considerations:**
  - Availability data must remain strictly scoped to the workspace and respect privacy/permission rules.
  - **Open Item:** Granularity of availability (simple status vs. recurring schedules vs. date-range blocks) to be decided in Module 10 planning.
- **Important Integration Points:** Supports Task Management (Module 8), Milestones & Calendar (Module 9), and People & Groups (Module 5).
- **Expected Module Dependencies:** Module 4 (`Workspace Management`), Module 5 (`People & Groups`).
- **High-Level Completion Criteria:** Members can manage availability and authorised coordinators can view workspace availability across Web and Mobile.

---

## Module 11: Communication

- **Module Number & Name:** `11 — Communication`
- **Purpose:** Provide structured workspace communication through public spaces, private spaces, channels, messages, and conversations.
- **Main Objectives:**
  - Support public communication spaces accessible to all members of the relevant workspace.
  - Support private communication spaces/channels restricted to authorised members.
  - Enable messaging and conversations across Web and Mobile.
- **Expected User-Facing Capabilities:**
  - Browse and participate in public workspace channels/spaces.
  - Participate in private channels/conversations when authorised.
  - Send, read, and manage messages across Web and Mobile.
- **Expected Backend Responsibilities:** Channel/space CRUD, membership enforcement for private spaces, message persistence, pagination, and optional real-time delivery evaluation.
- **Expected Web Application Responsibilities:** Channel/conversation sidebar, message thread view, composer, and space management UI.
- **Expected Mobile Application Responsibilities:** Conversation list, message thread view, and mobile message composer.
- **Conceptual Database Responsibilities:** Workspace-scoped `Channel`/`Space`, `SpaceMembership`, and `Message` records.
- **Security & Permission Considerations:**
  - Public communication spaces are accessible to all members of the relevant workspace.
  - Private communication spaces must be strictly restricted to authorised members.
  - **Open Item / Proposal:** Real-time transport (e.g., Socket.IO vs. polling/SSE) to be evaluated during Module 11 planning per ADR-001 deferred tech rules.
- **Important Integration Points:** Integrates with People & Groups (Module 5), Notifications (Module 13), and Search (Module 16).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`).
- **High-Level Completion Criteria:** Public and private communication spaces enforce membership boundaries and deliver reliable messaging on Web and Mobile.

---

## Module 12: Surveys & Polls

- **Module Number & Name:** `12 — Surveys & Polls`
- **Purpose:** Enable creating, distributing, and collecting responses for surveys, polls, and structured feedback within a workspace.
- **Main Objectives:**
  - Support quick polls and structured surveys targeted to workspace members or groups.
  - Collect responses and present results according to visibility rules.
- **Expected User-Facing Capabilities:**
  - Create and publish polls or surveys (per permissions).
  - Respond to active polls/surveys on Web and Mobile and view permitted results.
- **Expected Backend Responsibilities:** Survey/poll definitions, target audience scoping, response submission validation (e.g., duplicate-vote prevention), and result aggregation.
- **Expected Web Application Responsibilities:** Survey/poll builder, response forms, and result summary views.
- **Expected Mobile Application Responsibilities:** Mobile-friendly poll voting, survey completion, and result views.
- **Conceptual Database Responsibilities:** Workspace-scoped `Survey`/`Poll`, question/option definitions, and `Response` records.
- **Security & Permission Considerations:**
  - Surveys targeted to private groups must only be accessible to those group members.
  - **Open Item:** Anonymous vs. attributed response modes to be finalised during Module 12 planning.
- **Important Integration Points:** Uses People & Groups (Module 5) for audience targeting; triggers Notifications (Module 13).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`).
- **High-Level Completion Criteria:** Authorised users can create polls/surveys, members can respond on Web and Mobile, and response/visibility rules are enforced.

---

## Module 13: Notifications

- **Module Number & Name:** `13 — Notifications`
- **Purpose:** Deliver timely in-app and push notifications for relevant workspace events while respecting workspace and private-resource boundaries.
- **Main Objectives:**
  - Provide an in-app notification centre on Web and Mobile.
  - Support mobile push notification delivery (e.g., Expo Notifications when introduced).
  - Allow users to view, mark as read, and manage notification preferences.
- **Expected User-Facing Capabilities:**
  - Receive and review in-app notifications on Web and Mobile.
  - Receive push notifications on Mobile (subject to device permissions and preferences).
  - Mark notifications read/unread and configure preferences.
- **Expected Backend Responsibilities:** Notification event ingestion, recipient resolution, permission filtering, persistence, read-state tracking, and push dispatch integration.
- **Expected Web Application Responsibilities:** Notification bell/inbox, unread badge, and preference settings.
- **Expected Mobile Application Responsibilities:** Notification inbox, push token registration, deep-linking, and preference settings.
- **Conceptual Database Responsibilities:** Workspace-scoped `Notification` records, user notification preferences, and device push-token registrations.
- **Security & Permission Considerations:**
  - Notifications must never leak content from private groups, private projects, or private channels to unauthorised users.
  - Multi-workspace users (if enabled per `DB-001`) must see clear workspace context per notification.
- **Important Integration Points:** Subscribes to events from Tasks (Module 8), Milestones & Calendar (Module 9), Communication (Module 11), Surveys & Polls (Module 12), and Responsibilities (Module 6).
- **Expected Module Dependencies:** Module 2 (`Authentication & Identity`), Module 4 (`Workspace Management`), and event-producing modules (such as Modules 8, 11).
- **High-Level Completion Criteria:** In-app notifications work across Web and Mobile, push delivery is verified (or scoped per ADR), and private-data filtering is tested.

---

## Module 14: Activity & Audit

- **Module Number & Name:** `14 — Activity & Audit`
- **Purpose:** Record and expose workspace activity history and security/administrative audit trails.
- **Main Objectives:**
  - Capture meaningful domain activity feeds (e.g., project, task, responsibility updates).
  - Maintain tamper-evident audit logs for security-sensitive and administrative actions.
- **Expected User-Facing Capabilities:**
  - View activity history for workspaces, projects, or tasks (per permissions).
  - Review audit logs (for authorised Admin roles).
- **Expected Backend Responsibilities:** Append-only activity and audit log recording service, query/filtering APIs, and strict access-control filtering.
- **Expected Web Application Responsibilities:** Activity feed views and Admin audit log viewer with filtering.
- **Expected Mobile Application Responsibilities:** Activity feed views on relevant detail screens.
- **Conceptual Database Responsibilities:** Workspace-scoped `ActivityLog` and `AuditLog` records (plus platform-level audit records where appropriate).
- **Security & Permission Considerations:**
  - Activity feeds must never expose events from private projects/groups/channels to non-members.
  - Audit logs must be protected against unauthorised modification or deletion (`DB-004` retention alignment).
- **Important Integration Points:** Consumes events from Modules 2–13 and surfaces audit visibility to Module 17 (`Administration`).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), and core domain modules.
- **High-Level Completion Criteria:** Activity and audit events are reliably recorded, queryable, and strictly filtered by workspace and resource permissions.

---

## Module 15: Contributions & Reports

- **Module Number & Name:** `15 — Contributions & Reports`
- **Purpose:** Provide visibility into member contributions, workload/activity summaries, and workspace analytics and reports.
- **Main Objectives:**
  - Aggregate task completions, responsibility coverage, and participation metrics within a workspace.
  - Provide actionable reports for coordinators, In-Charge leads, and workspace admins.
- **Expected User-Facing Capabilities:**
  - View contribution summaries and workspace/project reports on Web and Mobile.
  - Filter reports by time range, project, group, or member (per permissions).
- **Expected Backend Responsibilities:** Aggregation queries/services, report generation endpoints, and permission-scoped data filtering.
- **Expected Web Application Responsibilities:** Report dashboards, summary tables/charts, and export/filter controls (Proposal: CSV export to be confirmed in planning).
- **Expected Mobile Application Responsibilities:** Concise contribution summaries and mobile-readable report views.
- **Conceptual Database Responsibilities:** Primarily queries existing workspace-scoped tables (`Tasks`, `Responsibilities`, `Projects`, `Activity`); optional summary views/snapshots if needed.
- **Security & Permission Considerations:**
  - Reports must respect workspace isolation and exclude private project/group data from users lacking access.
  - **Open Item:** Exact metrics and role-based visibility of individual contribution data to be defined in Module 15 planning.
- **Important Integration Points:** Aggregates data from Responsibilities (Module 6), Projects (Module 7), Tasks (Module 8), and Activity (Module 14).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 6 (`Responsibility Management`), Module 7 (`Project Management`), Module 8 (`Task Management`).
- **High-Level Completion Criteria:** Accurate, permission-filtered contribution summaries and reports are verified across API, Web, and Mobile.

---

## Module 16: Search

- **Module Number & Name:** `16 — Search`
- **Purpose:** Provide fast, permission-aware search across workspace entities on Web and Mobile.
- **Main Objectives:**
  - Enable searching across people, groups, projects, tasks, responsibilities, and communication spaces/messages within the active workspace.
  - Guarantee zero leakage of private or cross-workspace data in search results.
- **Expected User-Facing Capabilities:**
  - Global workspace search bar and filtered search results on Web and Mobile.
  - Navigate directly from search results to the target entity.
- **Expected Backend Responsibilities:** Unified search query service, PostgreSQL full-text/indexed search (or evaluated search strategy), ranking/pagination, and strict permission filtering.
- **Expected Web Application Responsibilities:** Global search input/command palette and categorised search results view.
- **Expected Mobile Application Responsibilities:** Mobile search screen with recent/categorised results and navigation.
- **Conceptual Database Responsibilities:** Search indexes/views over workspace-scoped entities (keeping `workspace_id` and visibility filters mandatory on every query).
- **Security & Permission Considerations:**
  - Search results must **never** return records from another workspace or from private groups, projects, or channels the user cannot access.
- **Important Integration Points:** Indexes/queries data from People & Groups (5), Responsibilities (6), Projects (7), Tasks (8), Milestones (9), and Communication (11).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), and searchable domain modules (`5–9`, `11`).
- **High-Level Completion Criteria:** Search returns accurate, workspace-scoped, permission-filtered results across Web and Mobile with automated negative tests for private/cross-workspace data.

---

## Module 17: Administration

- **Module Number & Name:** `17 — Administration`
- **Purpose:** Provide dedicated platform-level and workspace-level administration capabilities, governance controls, and operational management.
- **Main Objectives:**
  - Equip workspace admins with governance tools (member/role oversight, workspace settings, audit review).
  - Provide platform-level administration capabilities (workspace provisioning/oversight, platform health/governance) separate from workspace-level In-Charge roles.
- **Expected User-Facing Capabilities:**
  - Workspace administration console (settings, roles, membership oversight, audit logs).
  - Platform administration views (for authorised platform admins only).
- **Expected Backend Responsibilities:** Administrative endpoints with strict Admin role guards, workspace governance actions, and audit logging of all admin operations.
- **Expected Web Application Responsibilities:** Dedicated Administration section with role-gated navigation and management tables.
- **Expected Mobile Application Responsibilities:** Essential administrative oversight actions and status views where appropriate for mobile admins.
- **Conceptual Database Responsibilities:** Leverages `Workspace`, `User`, `Roles`, and `AuditLogs`; any admin-specific configuration tables scoped appropriately.
- **Security & Permission Considerations:**
  - Strictly enforce separation between **Platform Admin**, **Workspace Admin**, and **In-Charge** operational roles.
  - Every administrative action must be audited in Module 14 (`Activity & Audit`).
- **Important Integration Points:** Integrates with Authentication (2), Roles & Permissions (3), Workspace Management (4), People & Groups (5), and Activity & Audit (14).
- **Expected Module Dependencies:** Module 3 (`Roles & Permissions`), Module 4 (`Workspace Management`), Module 5 (`People & Groups`), Module 14 (`Activity & Audit`).
- **High-Level Completion Criteria:** Admin-only governance features are verified on API, Web, and Mobile, with all privileged actions audited and non-admins strictly blocked.

---

## Module 18: Final Integration & Deployment

- **Module Number & Name:** `18 — Final Integration & Deployment`
- **Purpose:** Validate end-to-end platform integration, security, performance, release readiness, and production deployment across Web, Mobile, API, and PostgreSQL.
- **Main Objectives:**
  - Execute full cross-module integration and E2E test suites across Web, Mobile, and API.
  - Perform comprehensive workspace-isolation and security verification.
  - Finalise production deployment pipelines, environment/secrets management, monitoring, and backup/recovery verification (`DB-005`).
- **Expected User-Facing Capabilities:** Production-ready Web and Mobile applications operating seamlessly against the deployed API and database.
- **Expected Backend Responsibilities:** Production build optimisation, health/readiness probes, migration execution safety, logging/monitoring readiness, and security hardening.
- **Expected Web Application Responsibilities:** Production bundle verification, E2E Playwright suite passing against integrated backend, and deployment configuration.
- **Expected Mobile Application Responsibilities:** Expo production build/release configuration validation and integrated mobile verification.
- **Conceptual Database Responsibilities:** Final migration verification, indexing/performance review, backup/PITR validation, and workspace recovery procedure verification (`DB-005`).
- **Security & Permission Considerations:**
  - Full audit of workspace isolation, private resource boundaries, authentication/session security, and zero secret exposure.
- **Important Integration Points:** Validates all Modules `0–17` working together as a cohesive platform.
- **Expected Module Dependencies:** All prior modules (`0–17`).
- **High-Level Completion Criteria:** All E2E, security, isolation, build, and deployment readiness checks pass; final release verification documented in `MODULE_COMPLETION_REPORT.md` and `PROJECT_STATUS.md`.
