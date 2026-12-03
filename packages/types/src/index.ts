export const APP_NAME = 'BITone' as const;
export const INITIAL_WORKSPACE_NAME = 'PS Core' as const;

export type HealthStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  workspace: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}
