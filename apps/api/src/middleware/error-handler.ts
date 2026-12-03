import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { createApiErrorResponse } from '@bitone/shared';
import { ERROR_CODES } from '@bitone/types';
import { AppError } from '../errors/app-error.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json(
    createApiErrorResponse(ERROR_CODES.NOT_FOUND, 'Resource not found', {
      requestId: req.requestId,
    }),
  );
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.requestId;

  if (err instanceof ZodError) {
    res.status(400).json(
      createApiErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Request validation failed', {
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
        requestId,
      }),
    );
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json(
      createApiErrorResponse(err.code, err.message, {
        details: err.details,
        requestId,
      }),
    );
    return;
  }

  logger.error('unhandled_error', {
    requestId,
    error: err instanceof Error ? err.message : 'Unknown error',
  });

  res.status(500).json(
    createApiErrorResponse(ERROR_CODES.INTERNAL_SERVER_ERROR, 'An unexpected error occurred', {
      requestId,
    }),
  );
}
