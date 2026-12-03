# Module 2: Authentication & Identity — Completion Report

- **Module:** `02-authentication-identity`
- **Project:** BITone — The People & Work Coordination Platform
- **Repository:** `BIT-one`
- **Initial Workspace:** `PS Core`
- **Date:** 2026-12-03
- **Final Verification Status:** **COMPLETE** (Automated checks verified; physical-device Expo Go & live Playwright browser run noted below)

---

## 1. Module Objectives

Implement the global user identity and authentication lifecycle for BITone across Database, Shared Packages, Backend, Web, and Mobile, keeping global `User` identity strictly separate from `WorkspaceMembership` (Module 4) and authorisation/RBAC (Module 3):
- Email + Password registration and login with normalized lowercase email uniqueness.
- Password hashing using Node.js built-in `crypto.scrypt` with unique random salts.
- Short-lived JWT access tokens (`15m`) + opaque SHA-256-hashed refresh tokens (`30d`) with rotation, concurrent-refresh safety, and family-wide reuse detection.
- Logout, logout-all, individual session listing/revocation, and session-revocation enforcement in `requireAuth`.
- Forgot-password and single-use password-reset flows (`15m` expiry) with anti-enumeration responses and post-reset session revocation.
- Consistent Web (`HttpOnly` cookies + memory access token) and Mobile (`expo-secure-store` + Bearer) authentication UI and protected routing/navigation.

---

## 2. Implemented Functionality

- **Shared Contracts (`@bitone/types`, `@bitone/shared`):**
  - Added `RATE_LIMITED` error code, `AuthClientType`, `AuthUser`, `AuthenticatedIdentity`, `AuthSessionSummary`, `AuthTokens`, `AuthSessionResponse`, `AuthMeResponse`, `AuthSessionsResponse`, and `MessageResponse` in `packages/types/src/index.ts`.
  - Added `emailSchema`, `passwordSchema`, `displayNameSchema`, `registerSchema`, `registerFormSchema`, `loginSchema`, `refreshTokenBodySchema`, `logoutBodySchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `resetPasswordFormSchema`, `changePasswordSchema`, `changePasswordFormSchema`, and `updateProfileSchema` in `packages/shared/src/auth.ts`.

---

## 3. Web Implementation

- `apps/web/src/lib/api-client.ts` — In-memory access token support, `credentials: 'include'`, and single-flight `401` refresh-and-retry interceptor.
- `apps/web/src/stores/auth.store.ts` — Zustand `useAuthStore` (no `localStorage` refresh token persistence).
- `apps/web/src/features/auth/api.ts` & `hooks.ts` — TanStack Query hooks and `useAuthHydration()`.
- `apps/web/src/features/auth/pages/` — `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `HomePage`, and `AccountPage` (profile update, password change, active session management, logout-all).
- `apps/web/src/routes/AppRouter.tsx` — `ProtectedRoute` and `PublicOnlyRoute` guards.

---

## 4. Mobile Implementation

- Installed Expo SDK 58 compatible `expo-secure-store@~58.0.3`.
- `apps/mobile/src/lib/token-storage.ts` — `Expo SecureStore` wrapper (`bitone.auth.refresh_token`).
- `apps/mobile/src/lib/api-client.ts` — `X-Client-Platform: mobile`, `Authorization: Bearer <token>`, and single-flight `401` refresh interceptor with rotated token persistence.
- `apps/mobile/src/stores/auth.store.ts` & `apps/mobile/src/features/auth/` — Auth hydration (renders Login safely when backend is unreachable), TanStack Query hooks, and screens (`LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`, `HomeScreen`, `AccountScreen`).
- `apps/mobile/src/navigation/AppNavigator.tsx` — Conditional unauthenticated vs. authenticated navigation stacks.
- Preserved `apps/mobile/src/config/env.ts` `EXPO_PUBLIC_API_URL` and Expo `hostUri` resolution without hardcoding any machine IP.

---

## 5. Backend Changes

- `apps/api/src/config/env.ts` — Added `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL_SECONDS` (`900`), `REFRESH_TOKEN_TTL_DAYS` (`30`), `PASSWORD_RESET_TTL_MINUTES` (`15`), `WEB_APP_URL`, and `EMAIL_PROVIDER`.
- `apps/api/src/errors/app-error.ts` — Added `UnauthorizedError` (`401`), `ForbiddenError` (`403`), and `TooManyRequestsError` (`429`).
- `apps/api/src/lib/logger.ts` — Extended redaction for `passwordHash`, `currentPassword`, `newPassword`, `tokenHash`, `resetToken`, `accessToken`, `refreshToken`, `set-cookie`, `jwt_access_secret`.
- `apps/api/src/lib/password.ts` — `crypto.scrypt` (`N=16384,r=8,p=1`, 16-byte random salt, 64-byte key, `timingSafeEqual`) + dummy verification for unknown emails.
- `apps/api/src/lib/tokens.ts` — `jose` HS256 JWT signing/verification + SHA-256 opaque token hashing.
- `apps/api/src/lib/cookies.ts` — `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie helpers.
- `apps/api/src/lib/email.ts` — `EmailSender` interface with `DevEmailSender`, `TestEmailSender`, and `ProductionEmailSenderGuard`.
- `apps/api/src/middleware/` — `requireAuth` (JWT + DB session revocation check), `csrfOriginCheck`, and `createAuthRateLimiter` (`express-rate-limit`).
- `apps/api/src/modules/auth/` — `auth.repository.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts` mounted at `/api/v1/auth`.

---

## 6. Database Changes

- Updated `apps/api/prisma/schema.prisma` with global models:
  - `User` (`users`)
  - `AuthSession` (`auth_sessions`)
  - `PasswordResetToken` (`password_reset_tokens`)
- Created and applied Prisma migration `20261203120641_add_auth_identity_tables` against local PostgreSQL `bitone`.
- Preserved `DB-001` through `DB-005` and `DB-007` as OPEN; updated `DB-006` in `DATABASE_DECISIONS.md` with the approved Module 2 decisions.

---

## 7. API Changes

Mounted under `/api/v1/auth`:
- `POST /register` (`201`)
- `POST /login` (`200`)
- `POST /refresh` (`200`, atomic rotation + reuse family revocation)
- `POST /logout` (`200`)
- `POST /logout-all` (`200`, `requireAuth`)
- `GET /me` (`200`, `requireAuth`)
- `PATCH /me` (`200`, `requireAuth`)
- `POST /change-password` (`200`, `requireAuth`)
- `POST /forgot-password` (`200`, anti-enumeration)
- `POST /reset-password` (`200`, single-use token + revokes all sessions)
- `GET /sessions` (`200`, `requireAuth`)
- `DELETE /sessions/:id` (`200`, `requireAuth`, ownership enforced with `403`)

---

## 8. Tests Executed and Results

| Check | Scope | Result |
|---|---|---|
| `pnpm format:check` | Entire monorepo | **Passed** |
| `pnpm typecheck` | 7/7 Turborepo tasks | **Passed** |
| `pnpm lint` | 7/7 Turborepo tasks | **Passed** |
| `pnpm test` | 6/6 Turborepo tasks (`50` tests total: `@bitone/shared` 9, `@bitone/api` 27 including 8 real PostgreSQL integration tests, `@bitone/web` 8, `@bitone/mobile` 6) | **Passed** |
| `pnpm --filter @bitone/web build` | Typecheck + Vite production bundle | **Passed** |
| `pnpm --filter @bitone/api exec tsc -p tsconfig.json` | API TypeScript build | **Passed** *(Note: `prisma generate` inside `pnpm build` hit a Windows `EPERM` DLL lock from an external running Node process; Prisma client types/JS were already generated)* |
| `pnpm --filter @bitone/mobile exec expo config --type public` | Expo SDK 58 config | **Passed** |
| `pnpm --filter @bitone/mobile exec npx expo-doctor` | Expo SDK 58 project health | **Passed** (`20/20` checks) |
| `pnpm --filter @bitone/mobile exec expo export --platform android` | Android Hermes bundle export (`680` modules, `2.1MB` `.hbc`) | **Passed** |

---

## 9. Security and Permission Verification

- Verified `crypto.scrypt` hashing with unique per-password salts and `timingSafeEqual`.
- Verified refresh-token rotation, concurrent refresh safety (`[200, 401]`), and family-wide revocation on token reuse (`401`).
- Verified `requireAuth` rejects revoked DB sessions (`401`).
- Verified cross-user session revocation returns `403 FORBIDDEN`.
- Verified `forgot-password` anti-enumeration (`200` identical message), single-use reset token invalidation (`400` on reuse), and post-reset session revocation.
- Verified CSRF `Origin` validation (`403`) on cookie requests and rate limiting (`429 RATE_LIMITED`).

---

## 10. Issues Fixed

- Updated `apps/web/vitest.config.ts` to exclude `e2e/**` Playwright specs from Vitest runs.
- Added React Native `Pressable` `onPress` wrappers for `react-hook-form` `handleSubmit` and mocked `expo-secure-store` in Mobile Vitest tests.
- Fixed `LoadingState` prop name (`label`) in `apps/web/src/routes/AppRouter.tsx`.

---

## 11. Known Limitations

- **Physical Device & Live Browser E2E:** Playwright E2E spec (`apps/web/e2e/auth.spec.ts`) and physical-device Expo Go testing were not executed against live running dev servers in this automated run; all API/Web/Mobile unit, integration, build, and Expo export checks passed.
- **Production Email Delivery:** `EMAIL_PROVIDER=smtp` requires configuring a real email-delivery provider before enabling production password-reset emails (`ProductionEmailSenderGuard` blocks unconfigured production delivery).
- **Windows `prisma generate` DLL lock:** An external running `node` process on the host machine locked `query_engine-windows.dll.node` during `prisma generate` inside `pnpm build`.

---

## 12. Relevant Commit Hashes

- `a1e25c6` — `docs(modules): add module 2 authentication and identity implementation plan`
- `8f62eee` — `docs(project): update project status for module 2 planning`
- `eb48fdf` — `feat(db): add global user, auth session, and password reset models`
- `3e84426` — `feat(shared): add authentication types and zod validation schemas`
- `eb963e3` — `feat(api): add scrypt password, jwt token, cookie, and email utilities`
- `3527995` — `feat(api): implement auth module, middleware, rotation, and password reset`
- `5d3c0fc` — `test(api): add real postgres integration and security tests for auth`
- `4e27271` — `feat(web): implement authentication flows, protected routing, and tests`
- `d8294b9` — `fix(web): exclude playwright e2e directory from vitest`
- `3dfc534` — `feat(mobile): implement auth screens, SecureStore, and token refresh`
- `80ca602` — `style(mobile): format app.json with prettier`

---

## 13. Final Verification Status

**Module 2 — Authentication & Identity: COMPLETE** (awaiting user approval before starting Module 3).

*(Follow-up 2026-12-03: Upgraded `SmtpEmailSender.sendPasswordResetEmail` in `apps/api/src/lib/email.ts` with branded HTML + plain-text `buildPasswordResetEmailContent`, verified `auth.integration.test.ts` uses `EMAIL_PROVIDER=test`, added unit/integration tests for SMTP password-reset delivery and expiry, and verified live SMTP delivery via configured Nodemailer transport.)*

*(Follow-up 2026-12-04: Investigated intermittent `Invalid email or password` failures after prior successful logins. Root cause: API integration tests (`auth.integration.test.ts`, `rbac.integration.test.ts`, `workspace.integration.test.ts`) fell back to loading `apps/api/.env` when `DATABASE_URL` was unset and ran `deleteMany()` against the development `bitone` database, wiping registered user records. Isolated tests to `bitone_test` via `apps/api/src/test/test-db.ts` and `vitest.setup.ts` with a non-test DB guard, added shared `normalizeEmail` enforcement across auth service/repository, hardened `verifyPassword` parameter/length checks, ensured `server.ts` loads `.env` outside test mode when `DATABASE_URL` is unset, and added comprehensive login lifecycle integration tests.)*
