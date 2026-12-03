import { Router } from 'express';
import { healthRouter } from '../health.routes.js';

export const v1Router: Router = Router();

// Platform health routes under /api/v1; domain module routers mount here in Modules 2+
v1Router.use(healthRouter);
