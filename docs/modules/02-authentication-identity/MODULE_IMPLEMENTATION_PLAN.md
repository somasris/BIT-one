# Module `02`: `Authentication & Identity` — Detailed Implementation Plan

- **Module:** `02 — Authentication & Identity`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Target Platforms:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`), Shared (`packages/types`, `packages/shared`)
- **Status:** `Draft — Pending Approval (No Implementation Started)`
- **Prerequisites:**
  - Module 0: Project Foundation (`COMPLETE`)
  - Module 1: Platform Foundation (`COMPLETE`)

---

## 1. Module Overview

- **Catalog Reference:** [MODULE_CATALOG.md](../../roadmap/MODULE_CATALOG.md)
- **Dependency Reference:** [MODULE_DEPENDENCIES.md](../../roadmap/MODULE_DEPENDENCIES.md)
- **Summary:** Module 2 establishes the global `User` identity and authentication lifecycle for BITone across Backend, Database, Shared Packages, Web, and Mobile. It provides Email + Password registration and login, secure password hashing, dual-transport session/token management (`HttpOnly` cookies for Web, `Bearer` + `expo-secure-store` for Mobile) with refresh-token rotation and reuse detection, logout/session revocation, forgot-password and password-reset flows, and protected routing/navigation. Global `User` identity is kept strictly separate from `WorkspaceMembership` (Module 4) and authorisation/RBAC (Module 3).

---

## 2. Objectives

- Implement global Email + Password user registration and sign-in with normalized, case-insensitive email uniqueness.
- Establish secure password hashing (`Argon2id` or `scrypt`) and constant-time verification.
- Implement a secure access + refresh token lifecycle with opaque, hashed refresh tokens stored in PostgreSQL (`auth_sessions`), refresh-token rotation, and token-family reuse detection.
- Support clean logout (single-session revocation) and global sign-out (revoke all sessions).
- Implement forgot-password and password-reset flows with hashed single-use expiring tokens, anti-enumeration responses, and post-reset session revocation.
- Provide backend authentication middleware (`requireAuth`) that resolves `req.auth` (`userId`, `sessionId`, `email`) without coupling to workspace membership or permissions.
- Deliver consistent authentication UI, form validation, protected routing/navigation, and silent token-refresh handling across Web and Mobile.
- Keep `DB-001` through `DB-007` open until explicitly approved, and surface `DB-006` open decisions for sign-off before implementation.

---

## 3. Scope and Out-of-Scope Functionality

### In Scope
- **Global Identity Models:** `User`, `AuthSession`, `PasswordResetToken` (global platform tables; no `workspace_id`).
- **Authentication Endpoints (`/api/v1/auth/*`):**
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/refresh`
  - `POST /api/v1/auth/logout`
  - `POST /api/v1/auth/logout-all`
  - `GET /api/v1/auth/me`
  - `PATCH /api/v1/auth/me` (basic global profile: `displayName`)
  - `POST /api/v1/auth/change-password`
  - `POST /api/v1/auth/forgot-password`
  - `POST /api/v1/auth/reset-password`
  - `GET /api/v1/auth/sessions` & `DELETE /api/v1/auth/sessions/:id` (view/revoke active sessions)
- **Backend Middleware & Security:** `requireAuth`, `optionalAuth` (if needed), auth rate limiting, CSRF/Origin protection for cookie-based Web requests, and `AUTH_*` env configuration.
- **Shared Contracts:** `@bitone/types` auth DTOs (`AuthUser`, `AuthSessionInfo`, `AuthTokens`, `AuthResponse`) and `@bitone/shared` Zod schemas (`registerSchema`, `loginSchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `changePasswordSchema`, `updateProfileSchema`).
- **Web Application:** `/login`, `/register`, `/forgot-password`, `/reset-password`, protected `/` home shell, `/account` profile & session management, `ProtectedRoute` / `PublicOnlyRoute` guards, and single-flight 401 refresh interceptor.
- **Mobile Application:** `LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`, authenticated `HomeScreen` shell, `AccountScreen`, `expo-secure-store` token persistence, and single-flight 401 refresh interceptor.

### Out of Scope (Deferred)
- **Google Sign-In / OAuth / SSO:** Future extension; not part of initial Module 2 implementation unless separately approved.
- **Workspace Membership & Switching:** Deferred to Module 4 (`Workspace Management`).
- **Roles, Permissions & RBAC Guards:** Deferred to Module 3 (`Roles & Permissions`).
- **Email Verification Blocking / Magic Links:** Pending `DB-006` approval (schema/abstraction can be prepared cleanly without blocking core flows unless approved).
- **Production SMTP / Redis + BullMQ Email Queue:** Deferred per `TECH_STACK.md` Section 3; Module 2 uses an `EmailService` interface with a safe dev/test adapter unless an email provider is approved.
- **MFA / Passkeys / Account Deletion:** Future extensions; account deletion/anonymisation rules remain tracked under `DB-006`.

---

## 4. User Roles and User Journeys

### Applicable Roles
- **Unauthenticated Visitor:** Can access public auth routes/screens (`/login`, `/register`, `/forgot-password`, `/reset-password`).
- **Authenticated Global User:** Has a verified global `User` identity (`userId`, `email`, `displayName`) and can access protected account/home views, manage active sessions, and change their password. *(Workspace roles do not exist yet in Module 2.)*

### Key User Journeys
1. **Journey 1 — Registration & Initial Sign-In:** User opens Web or Mobile, navigates to Register, submits `displayName`, `email`, and `password` (validated by shared Zod schemas). API hashes password, creates `User` + `AuthSession`, and returns `AuthUser` (plus `HttpOnly` cookies on Web or `{ accessToken, refreshToken }` on Mobile). User is routed to the protected Home shell.
2. **Journey 2 — Returning Login & Silent Token Refresh:** User signs in with Email + Password. When the short-lived access token expires (15m), the Web/Mobile API client intercepts `401 UNAUTHORIZED`, performs a single-flight `POST /api/v1/auth/refresh` (rotating the refresh token), and retries the original request seamlessly.
3. **Journey 3 — Logout & Session Revocation:** User clicks Sign Out on Web or Mobile. Client calls `POST /api/v1/auth/logout`, API revokes the `AuthSession` in PostgreSQL, clears Web cookies or deletes Mobile `expo-secure-store` tokens, clears TanStack Query cache & Zustand `authStore`, and redirects to Login.
4. **Journey 4 — Forgot Password & Password Reset:** User requests a reset via `POST /api/v1/auth/forgot-password` (always receives generic `200 OK`). Using the reset token, user submits `POST /api/v1/auth/reset-password` with a new password. API verifies the hashed token, updates `passwordHash`, marks the token used, and revokes all active `AuthSession` records for that user.

---

## 5. Functional Requirements

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| `FR-01` | Register a new global `User` with `email`, `password`, and `displayName` | Must | Email normalized (`trim().toLowerCase()`); reject duplicate with `409 CONFLICT` |
| `FR-02` | Sign in with Email + Password and issue access + refresh credentials | Must | Constant-time password verification; generic `401` on invalid credentials |
| `FR-03` | Refresh access token using a valid, non-revoked refresh token with rotation | Must | Reuse of a revoked refresh token invalidates the entire session family |
| `FR-04` | Sign out current session (`logout`) and all sessions (`logout-all`) | Must | Clears Web cookies / Mobile secure store and resets client caches |
| `FR-05` | Fetch and update authenticated user's global profile (`GET/PATCH /auth/me`) | Must | Global identity only (`id`, `email`, `displayName`, `createdAt`) |
| `FR-06` | Change password while authenticated (`POST /auth/change-password`) | Must | Requires `currentPassword`; revokes other active sessions |
| `FR-07` | Request password reset (`POST /auth/forgot-password`) | Must | Anti-enumeration `200 OK` response; single-use hashed token |
| `FR-08` | Complete password reset (`POST /auth/reset-password`) | Must | Validates token, updates password hash, revokes all active sessions |
| `FR-09` | List and revoke individual active sessions (`GET /auth/sessions`, `DELETE /auth/sessions/:id`) | Should | Allows users to inspect and terminate other devices |
| `FR-10` | Protect Web routes and Mobile navigation stacks based on verified server session | Must | Never rely solely on client flags for API security |

---

## 6. Backend Architecture and APIs

- **Module Location:** `apps/api/src/modules/auth/`
- **Layering:** `auth.routes.ts` -> `auth.controller.ts` -> `auth.service.ts` -> `auth.repository.ts` (no business logic or Prisma calls in controllers).
- **Supporting Utilities:**
  - `apps/api/src/lib/password.ts` — Password hashing and verification.
  - `apps/api/src/lib/jwt.ts` — Access token signing/verification (`JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`).
  - `apps/api/src/lib/cookies.ts` — `HttpOnly` cookie helpers for Web transport.
  - `apps/api/src/lib/email.ts` — `EmailSender` interface + dev/test adapter (no external SMTP dependency required in Module 2).
  - `apps/api/src/middleware/require-auth.ts` — Extracts access token from `HttpOnly` cookie or `Authorization: Bearer` header, verifies JWT, populates `req.auth = { userId, sessionId, email }`.
  - `apps/api/src/middleware/rate-limit.ts` — Endpoint-specific rate limiters for auth routes.
- **Shared Contracts (`packages/types`, `packages/shared`):**
  - `@bitone/types`: `AuthUser`, `AuthSessionSummary`, `AuthTokens`, `AuthLoginResponse`, `AuthRefreshResponse`, `AuthenticatedIdentity` (`{ userId, sessionId, email }`).
  - `@bitone/shared`: `emailSchema`, `passwordSchema`, `registerSchema`, `loginSchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `changePasswordSchema`, `updateProfileSchema`.

### Planned Endpoints

| Method | Path | AuthN | AuthZ / Permission | Purpose |
|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | None | Create global `User` and initial `AuthSession` |
| `POST` | `/api/v1/auth/login` | Public | None | Verify credentials and create `AuthSession` |
| `POST` | `/api/v1/auth/refresh` | Refresh Token | Session ownership | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/auth/logout` | Optional/Refresh | Session ownership | Revoke current `AuthSession` and clear cookies |
| `POST` | `/api/v1/auth/logout-all` | Required | Self (`req.auth.userId`) | Revoke all `AuthSession` records for current user |
| `GET` | `/api/v1/auth/me` | Required | Self (`req.auth.userId`) | Return authenticated `AuthUser` |
| `PATCH` | `/api/v1/auth/me` | Required | Self (`req.auth.userId`) | Update global `displayName` |
| `POST` | `/api/v1/auth/change-password` | Required | Self (`req.auth.userId`) | Verify current password, set new hash, revoke other sessions |
| `POST` | `/api/v1/auth/forgot-password` | Public | None | Issue hashed `PasswordResetToken` (anti-enumeration response) |
| `POST` | `/api/v1/auth/reset-password` | Public | Valid reset token | Reset password and revoke all active sessions |
| `GET` | `/api/v1/auth/sessions` | Required | Self (`req.auth.userId`) | List active sessions for current user |
| `DELETE` | `/api/v1/auth/sessions/:id` | Required | Self (`req.auth.userId`) | Revoke a specific session belonging to current user |

---

## 7. Web Application Requirements

- **Location:** `apps/web/src/`
- **Routes / Pages:**
  - `/login` — Email + Password sign-in form, link to `/register` and `/forgot-password`.
  - `/register` — Display name, Email, Password, Confirm Password form.
  - `/forgot-password` — Request password reset form with generic confirmation state.
  - `/reset-password` — Reads `?token=` query param, submits new password.
  - `/` — Protected authenticated home shell (replaces Module 1 placeholder when signed in; redirects to `/login` when unauthenticated).
  - `/account` — Global profile (`displayName`, `email`), Change Password form, Active Sessions list, Sign Out / Sign Out All Devices.
- **State & Data Fetching:**
  - `apps/web/src/features/auth/api.ts` — Typed calls using `apiRequest` (`credentials: 'include'`).
  - `apps/web/src/features/auth/hooks.ts` — TanStack Query `useCurrentUserQuery()`, `useLoginMutation()`, `useRegisterMutation()`, `useLogoutMutation()`, etc.
  - `apps/web/src/stores/auth.store.ts` — Minimal Zustand store for auth hydration status (`isInitialized`) and session reset helper (`queryClient.clear()` on logout).
  - `apps/web/src/lib/api-client.ts` — Add single-flight `401` refresh-and-retry interceptor (excluding `/auth/login`, `/auth/register`, `/auth/refresh`).
- **Components:** `AuthLayout`, `ProtectedRoute`, `PublicOnlyRoute`, and accessible form primitives (`Input`, `Label`, `Button`, `Card`, `Alert`) built with Tailwind CSS.

---

## 8. Mobile Application Requirements

- **Location:** `apps/mobile/src/`
- **Screens / Navigation:**
  - Unauthenticated Stack: `LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`.
  - Authenticated Stack: `HomeScreen` (authenticated shell), `AccountScreen` (profile, change password, active sessions, sign out).
  - `AppNavigator.tsx`: Conditional root rendering based on auth hydration state (`LoadingState` while reading `expo-secure-store` + validating `/auth/me`).
- **State & Data Fetching:**
  - `apps/mobile/src/lib/token-storage.ts` — Secure wrapper around `expo-secure-store` for `accessToken` and `refreshToken` (never `AsyncStorage`).
  - `apps/mobile/src/lib/api-client.ts` — Attach `Authorization: Bearer <accessToken>` and `X-Client-Platform: mobile`; single-flight `401` refresh interceptor calling `POST /api/v1/auth/refresh` with stored `refreshToken` and persisting rotated tokens.
  - `apps/mobile/src/features/auth/` — Shared Zod schemas via React Hook Form `Controller`, TanStack Query hooks, and Zustand `auth.store.ts`.
- **Platform Considerations:**
  - Install `expo-secure-store` via `npx expo install expo-secure-store` to guarantee Expo SDK 58 compatibility.
  - Keyboard-avoiding views, secure password input (`secureTextEntry`), and accessible error/loading feedback matching Web terminology.

---

## 9. Database Changes and Relationships

- **Prisma Schema Changes (`apps/api/prisma/schema.prisma`):**
  - **`User` (`users`):**
    - `id` (`String @id @default(uuid()) @db.Uuid`)
    - `email` (`String @unique`) — stored normalized lowercase
    - `displayName` (`String @map("display_name")`)
    - `passwordHash` (`String @map("password_hash")`)
    - `isActive` (`Boolean @default(true) @map("is_active")`)
    - `emailVerifiedAt` (`DateTime? @map("email_verified_at") @db.Timestamptz`) — nullable, ready for `DB-006`
    - `createdAt` (`DateTime @default(now()) @map("created_at") @db.Timestamptz`)
    - `updatedAt` (`DateTime @updatedAt @map("updated_at") @db.Timestamptz`)
  - **`AuthSession` (`auth_sessions`):**
    - `id` (`String @id @default(uuid()) @db.Uuid`)
    - `userId` (`String @map("user_id") @db.Uuid`) -> FK to `users.id` (`onDelete: Cascade`)
    - `familyId` (`String @map("family_id") @db.Uuid`) — groups rotated refresh tokens
    - `tokenHash` (`String @unique @map("token_hash")`) — SHA-256 hex digest
    - `clientType` (`String @map("client_type")`) — `'web' | 'mobile'`
    - `userAgent` (`String? @map("user_agent")`)
    - `ipAddress` (`String? @map("ip_address")`)
    - `expiresAt` (`DateTime @map("expires_at") @db.Timestamptz`)
    - `revokedAt` (`DateTime? @map("revoked_at") @db.Timestamptz`)
    - `replacedBySessionId` (`String? @map("replaced_by_session_id") @db.Uuid`)
    - `lastUsedAt` (`DateTime @default(now()) @map("last_used_at") @db.Timestamptz`)
    - `createdAt` (`DateTime @default(now()) @map("created_at") @db.Timestamptz`)
    - Indexes: `@@index([userId])`, `@@index([familyId])`, `@@index([expiresAt])`
  - **`PasswordResetToken` (`password_reset_tokens`):**
    - `id` (`String @id @default(uuid()) @db.Uuid`)
    - `userId` (`String @map("user_id") @db.Uuid`) -> FK to `users.id` (`onDelete: Cascade`)
    - `tokenHash` (`String @unique @map("token_hash")`) — SHA-256 hex digest
    - `expiresAt` (`DateTime @map("expires_at") @db.Timestamptz`)
    - `usedAt` (`DateTime? @map("used_at") @db.Timestamptz`)
    - `createdAt` (`DateTime @default(now()) @map("created_at") @db.Timestamptz`)
    - Indexes: `@@index([userId])`, `@@index([expiresAt])`
- **Migrations:** Single migration `add_auth_identity_tables` created via `prisma migrate dev` **only after** plan approval.
- **Workspace Isolation Check:** All three tables are **global platform entities** per [DATABASE_STRUCTURE_PLAN.md](../../database/DATABASE_STRUCTURE_PLAN.md) Section B.1. They intentionally do **not** carry `workspace_id`, and no `WorkspaceMembership` or workspace-scoped tables are introduced in Module 2.

---

## 10. Security and Permissions

- **Authentication:**
  - Short-lived JWT access tokens (15m TTL, HS256, `sub = userId`, `sid = sessionId`, `jti`).
  - Opaque 64-byte random refresh tokens (30d TTL) hashed with SHA-256 before DB storage; rotated on every refresh with family-wide revocation on reuse detection.
  - `requireAuth` checks JWT signature/expiry AND verifies `isActive` / non-revoked session where appropriate (or short 15m window + explicit revocation on sensitive actions).
- **Authorisation:**
  - Module 2 enforces **authentication and self-ownership only** (e.g., a user can only view/revoke their own `AuthSession` records).
  - Workspace-level roles, RBAC permissions, and `WorkspaceContext` remain strictly separate and will be implemented in Modules 3 and 4.
- **Token Transport & CSRF:**
  - Web: `HttpOnly`, `SameSite=Lax`, `Secure` (when `NODE_ENV=production`) cookies; state-changing endpoints validate `Origin`/`Referer` against `CORS_ORIGIN` (and/or require custom header `X-Requested-With: BITone`) to mitigate CSRF.
  - Mobile: `Authorization: Bearer <accessToken>` header + `expo-secure-store`; no cookies.
- **Password & Secret Hygiene:**
  - `Argon2id` (or `crypto.scrypt` if zero-native-build is preferred) with per-user random salt.
  - Minimum password policy: 8–128 chars (exact complexity rules confirmed in `DB-006`).
  - Existing `logger.ts` redacts `password`, `token`, `access_token`, `refresh_token`, `authorization`, `cookie`, `secret` — extend redaction set with `passwordHash`, `currentPassword`, `newPassword`, `tokenHash`.
  - Rate limiting on `/login`, `/register`, `/forgot-password`, `/reset-password`, `/refresh`.

---

## 11. Integrations with Other Modules

- **Consumes From:** Module 1 (`Platform Foundation` — Prisma client, `env.ts`, `logger.ts`, `AppError`, `validateRequest`, Web/Mobile `apiRequest`, `QueryClient`).
- **Exposes To:**
  - Module 3 (`Roles & Permissions`): Provides `requireAuth` middleware and `req.auth.userId`.
  - Module 4 (`Workspace Management`): Provides global `User` model for `WorkspaceMembership.userId` foreign key and authenticated user identity.
  - Module 13 (`Notifications`): Provides `User.email` and `User.id` for notification delivery.

---

## 12. Validation and Error Handling

- **Shared Zod Schemas (`@bitone/shared`):**
  - `emailSchema`: `z.string().trim().toLowerCase().email().max(255)`
  - `passwordSchema`: `z.string().min(8).max(128)` (plus complexity rules if approved)
  - `displayNameSchema`: `z.string().trim().min(2).max(100)`
- **Domain & HTTP Errors (`apps/api/src/errors/app-error.ts`):**
  - Add `UnauthorizedError` (`401`, `ERROR_CODES.UNAUTHORIZED`) and `ForbiddenError` (`403`, `ERROR_CODES.FORBIDDEN`) and `TooManyRequestsError` (`429`, `RATE_LIMITED`).
  - `409 CONFLICT` on duplicate registration email.
  - `401 UNAUTHORIZED` on invalid credentials, expired/revoked refresh token, or missing/invalid access token.
  - `400 BAD_REQUEST` / `VALIDATION_ERROR` on invalid/expired password reset token or malformed input.
- **Client Handling:** Inline React Hook Form field errors, banner/alert feedback for server errors, and automatic redirect to login on unrecoverable `401`.

---

## 13. UI/UX Requirements

- **Web UX:** Centered, responsive auth cards (`max-w-md`) matching the Module 1 Tailwind aesthetic; keyboard-accessible forms, `aria-invalid` / `aria-describedby` error states, loading spinners on submit buttons, and clear password-visibility toggle.
- **Mobile UX:** Native `KeyboardAvoidingView` + `ScrollView`, `autoCapitalize="none"` and `keyboardType="email-address"` on email inputs, `secureTextEntry` on password inputs, loading/error states via `FeedbackStates.tsx`.
- **Cross-Platform Consistency:** Identical validation messages (sourced from `@bitone/shared`), identical terminology (`Sign in`, `Create account`, `Forgot password`, `Reset password`, `Sign out`), and identical error handling.

---

## 14. Testing Strategy

- **Unit Tests (Vitest):**
  - `@bitone/shared`: Auth Zod schemas (email normalization, password bounds, confirm-password matching).
  - `@bitone/api`: Password hashing/verification, JWT sign/verify, token hashing, `auth.service` unit tests (including refresh-token reuse detection).
  - `@bitone/mobile`: Secure token storage wrapper, `api-client` Bearer attachment and single-flight refresh logic.
- **API Integration Tests (Supertest + PostgreSQL):**
  - Full lifecycle against test DB: register -> duplicate email `409` -> login -> `GET /auth/me` -> refresh rotation -> reuse detection revoking token family -> logout -> `401` on revoked session -> forgot/reset password -> all sessions revoked.
  - Rate-limit `429` verification and cookie vs. Bearer transport tests.
- **Web Component & E2E Tests (RTL + Playwright):**
  - RTL: Form validation, error banners, `ProtectedRoute` redirect behavior.
  - Playwright: End-to-end register, login, protected route access, refresh persistence, and logout against running API + DB.
- **Mobile Tests (Vitest + Expo Config):**
  - Auth store & API client unit tests + `expo config --type public` + `expo-doctor` + `expo export --platform android`.

---

## 15. Acceptance Criteria

- [ ] All functional requirements (`FR-01` through `FR-10`) implemented across Backend, Web, and Mobile.
- [ ] Global `User` identity remains strictly decoupled from `WorkspaceMembership` and RBAC.
- [ ] Refresh-token rotation, reuse detection, session revocation, and password-reset token invalidation verified by automated tests.
- [ ] `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass cleanly.
- [ ] Expo config/doctor/export checks pass cleanly.
- [ ] `MODULE_COMPLETION_REPORT.md` and `PROJECT_STATUS.md` updated.

---

## 16. Risks and Open Decisions

| ID | Risk / Open Decision | Impact | Resolution Owner / Target |
|---|---|---|---|
| `DB-006` | **Email Verification on Sign-Up:** Should new users be active immediately (`emailVerifiedAt` optional) or blocked until email verification? | High (UX & schema) | Product/User Approval before implementation |
| `DB-006` | **Password Reset Token Delivery (No SMTP/Redis yet):** In v1/dev without SMTP configured, should reset tokens be logged via a dev `EmailSender` adapter (or returned only in `NODE_ENV=test`/dev logs), or should an SMTP provider (e.g. Resend/Nodemailer) be configured now? | High (Reset flow) | Product/User Approval before implementation |
| `DB-006` | **Password Hashing Library:** `argon2` (OWASP #1, native addon) vs. Node built-in `crypto.scrypt` (zero native dependencies on Windows/CI). | Medium (Build/Security) | Technical Approval before implementation |
| `DB-006` | **Password Policy & Session TTLs:** Confirm minimum length (8 chars + complexity?), access token TTL (15m), refresh token TTL (30d), and reset token TTL (15m). | Medium (Security) | Product/User Approval before implementation |
| `DB-001`–`DB-005`, `DB-007` | Workspace membership, ownership, RLS, retention, backup, and dedicated DB decisions. | None on Module 2 | **Preserved as OPEN** (not touched in Module 2) |

---

## 17. Documentation Updates

- [x] Create `docs/modules/02-authentication-identity/MODULE_IMPLEMENTATION_PLAN.md`.
- [ ] Update [PROJECT_STATUS.md](../../project/PROJECT_STATUS.md) to reflect Module 2 is **In Planning / Pending Approval**.
- [ ] Update [DATABASE_DECISIONS.md](../../database/DATABASE_DECISIONS.md) (`DB-006`) once the user approves the Module 2 auth lifecycle decisions.
- [ ] Create `docs/modules/02-authentication-identity/MODULE_COMPLETION_REPORT.md` upon implementation verification.

---

## 18. Implementation Plan

1. **Decision Sign-Off:** Resolve `DB-006` open questions with the user.
2. **Database & Shared Contracts:** Add `User`, `AuthSession`, `PasswordResetToken` to `schema.prisma`, run `prisma migrate dev`, add `@bitone/types` and `@bitone/shared` auth contracts/schemas.
3. **Backend Auth Module:** Implement `password`, `jwt`, `cookies`, `email`, `requireAuth`, `rate-limit`, `auth.repository`, `auth.service`, `auth.controller`, `auth.routes`, and Supertest integration tests.
4. **Web Auth Implementation:** Implement `authStore`, `api-client` refresh interceptor, `ProtectedRoute`/`PublicOnlyRoute`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account`, RTL & Playwright tests.
5. **Mobile Auth Implementation:** Install `expo-secure-store`, implement `token-storage`, `api-client` Bearer + refresh interceptor, `authStore`, auth screens, `AppNavigator` protected stack, and mobile unit + Expo checks.
6. **Cross-Platform Verification:** Run full monorepo `format:check`, `typecheck`, `lint`, `test`, `build`, and Expo checks; write `MODULE_COMPLETION_REPORT.md`.

---

## 19. Git Commit Plan

Each verified logical change will be committed separately with Conventional Commits:
1. `feat(db): add global user, auth session, and password reset models`
2. `feat(shared): add authentication types and zod validation schemas`
3. `feat(api): implement authentication service, routes, and auth middleware`
4. `test(api): add authentication unit and supertest integration tests`
5. `feat(web): implement authentication pages, protected routing, and token refresh`
6. `test(web): add web auth component and playwright e2e tests`
7. `feat(mobile): implement mobile authentication screens and secure token storage`
8. `docs(modules): add module 2 completion report`
9. `docs(project): update project status for module 2`

---

## 20. Module Completion Checklist

- [ ] Explicit user approval received for this plan and `DB-006` decisions before coding begins.
- [ ] All planned commits created cleanly and verified.
- [ ] Full test suite, lint, typecheck, format check, build, and Expo checks passing.
- [ ] `docs/modules/02-authentication-identity/MODULE_COMPLETION_REPORT.md` completed with all 13 required sections.
- [ ] [PROJECT_STATUS.md](../../project/PROJECT_STATUS.md) updated to mark Module `02` **COMPLETE**.
