export const APP_NAME = 'BITone' as const;
export const INITIAL_WORKSPACE_NAME = 'PS Core' as const;
export const API_VERSION = 'v1' as const;

export type HealthStatus = 'ok' | 'degraded';
export type ReadinessCheckStatus = 'up' | 'down';

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  workspace: string;
  timestamp: string;
}

export interface ReadinessResponse extends HealthResponse {
  checks: {
    database: ReadinessCheckStatus;
  };
}

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ApiErrorResponse {
  code: ErrorCode | string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export interface ApiSuccessResponse<T> {
  data: T;
  requestId?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
  requestId?: string;
}

/**
 * Type-only placeholder for server-resolved workspace context (populated in Modules 2–4).
 * Workspace IDs must always be resolved server-side from authenticated membership.
 */
export interface WorkspaceContext {
  workspaceId: string;
  userId: string;
  membershipId: string;
}

export type AuthClientType = 'web' | 'mobile';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedIdentity {
  userId: string;
  sessionId: string;
  email: string;
}

export interface AuthSessionSummary {
  id: string;
  clientType: AuthClientType | string;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken?: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface AuthMeResponse {
  user: AuthUser;
}

export interface AuthSessionsResponse {
  sessions: AuthSessionSummary[];
}

export interface MessageResponse {
  message: string;
}
