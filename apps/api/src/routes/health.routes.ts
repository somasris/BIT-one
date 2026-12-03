import { Router, type Request, type Response } from 'express';
import { createHealthResponse, createReadinessResponse } from '@bitone/shared';
import { checkDatabaseHealth } from '../lib/prisma.js';

export const healthRouter: Router = Router();

healthRouter.get('/health', (_req: Request, res: Response) => {
  res.status(200).json(createHealthResponse('bitone-api'));
});

healthRouter.get('/health/ready', async (_req: Request, res: Response) => {
  const dbStatus = await checkDatabaseHealth();
  const payload = createReadinessResponse('bitone-api', dbStatus);
  res.status(dbStatus === 'up' ? 200 : 503).json(payload);
});
