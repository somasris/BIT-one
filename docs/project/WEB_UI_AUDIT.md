# BITone Web Application — UI/UX Audit

**Date:** 2026-12-04  
**Scope:** `apps/web` (Modules 0–6 implemented: Auth, RBAC, Workspaces, People & Groups, Responsibilities)

## 1. Current Application Layout
- **No Persistent Shell:** `AppRouter.tsx` renders each page directly without a shared `AppShell`, `Sidebar`, or `Topbar`.
- **Disconnected Navigation:** Users rely on ad-hoc `"Back Home"`, `"Back to Workspace"`, and `"All Workspaces"` buttons on individual pages.
- **Landing Experience (`HomePage`):** Renders a centered `max-w-lg` card with flat action buttons instead of a workspace-first SaaS experience.

## 2. Existing Reusable Components
- `src/components/ErrorBoundary.tsx`
- `src/components/ui/FeedbackStates.tsx` (`LoadingState`, `ErrorState`, `EmptyState`)
- `src/features/rbac/components/Can.tsx` (`Can`, `ForbiddenState`)
- `src/features/auth/components/AuthLayout.tsx`
- `src/features/workspace/components/WorkspaceSwitcher.tsx`
- **Gaps:** No shared design system primitives (`Button`, `Card`, `StatCard`, `DataTable`, `Badge`/`StatusBadge`, `PageHeader`, `Breadcrumbs`, `SearchInput`, `FilterBar`, `ConfirmDialog`, `FormSection`, `UserAvatar`, `DropdownMenu`).

## 3. Pages Lacking Proper Layouts
- **Workspace Overview (`WorkspaceOverviewPage`):** Displays only a single summary card and 7 flat navigation buttons. Lacks KPIs, People/Groups/Responsibilities summaries, and structured quick actions.
- **Directories & Detail Pages:** `PeopleDirectoryPage`, `GroupsDirectoryPage`, `ResponsibilitiesDirectoryPage`, `MemberProfilePage`, `GroupDetailPage`, `ResponsibilityDetailPage`, `WorkspaceMembersPage`, `WorkspaceInvitationsPage`, `WorkspaceSettingsPage`, `RolesPage`, `PermissionsPage`, `AssignmentsPage`, and `AccountPage` all use uncoordinated `max-w-*` containers and raw HTML controls.

## 4. Inconsistent Styling & Missing Dark Theme
- `src/index.css` contains only `@import 'tailwindcss';` with no semantic design tokens.
- Hardcoded `slate-*`, `emerald-*`, `red-*`, and `rose-*` utilities are repeated inline across every page.
- No light/dark theme infrastructure or persistence exists.

## 5. Navigation & Responsive Issues
- No collapsible desktop sidebar or mobile drawer navigation.
- No breadcrumbs or persistent workspace context indicator across nested routes.
- Tables and multi-column filter bars lack unified responsive handling for narrow viewports.
- Native `select` and raw `button` elements lack consistent sizing, focus-visible rings, and loading/disabled states.

## 6. Target Transformation Plan
1. Establish BITone semantic design tokens (light & dark), typography, spacing, and reusable UI component library.
2. Build `AppShell` with persistent collapsible `Sidebar`, mobile drawer, `Topbar`, `WorkspaceSwitcher`, `ThemeToggle`, `NotificationPanel` (backed by real pending invitations), and user menu.
3. Transform `WorkspaceOverviewPage` into a full SaaS Workspace Dashboard using real API data (`useWorkspaceDetailQuery`, `usePeopleDirectoryQuery`, `useGroupsDirectoryQuery`, `useResponsibilitiesQuery`).
4. Redesign all Workspace, People & Groups, Responsibilities, Auth, RBAC, and Account pages to use the unified design system while preserving all existing routes, RBAC checks, Zod validation, and test contracts.
