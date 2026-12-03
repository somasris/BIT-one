import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { createApiErrorResponse } from '@bitone/shared';
import { ERROR_CODES } from '@bitone/types';
import { getEnv } from '../config/env.js';

export interface AuthRateLimiterOptions {
  windowMs: number;
  max: number;
  skipInTest?: boolean;
}

export function createAuthRateLimiter(options: AuthRateLimiterOptions) {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req: Request) => {
      if (options.skipInTest !== false && getEnv().NODE_ENV === 'test') {
        return req.headers['x-test-rate-limit'] !== 'true';
      }
      return false;
    },
    handler: (req: Request, res: Response) => {
      res.status(429).json(
        createApiErrorResponse(
          ERROR_CODES.RATE_LIMITED,
          'Too many requests, please try again later',
          {
            requestId: req.requestId,
          },
        ),
      );
    },
  });
}
