import { z } from 'zod';
import { INITIAL_WORKSPACE_NAME, type HealthResponse } from '@bitone/types';

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string().min(1),
  workspace: z.string().min(1),
  timestamp: z.string().datetime(),
});

export function createHealthResponse(service: string): HealthResponse {
  return {
    status: 'ok',
    service,
    workspace: INITIAL_WORKSPACE_NAME,
    timestamp: new Date().toISOString(),
  };
}
