import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@bitone/types';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from './app-error.js';

describe('@bitone/api AppError hierarchy', () => {
  it('maps status codes and error codes consistently', () => {
    const badRequest = new BadRequestError('Bad input', { field: 'name' });
    expect(badRequest.statusCode).toBe(400);
    expect(badRequest.code).toBe(ERROR_CODES.BAD_REQUEST);
    expect(badRequest.details).toEqual({ field: 'name' });

    expect(new NotFoundError().statusCode).toBe(404);
    expect(new ConflictError().statusCode).toBe(409);
    expect(new ServiceUnavailableError().statusCode).toBe(503);
  });
});
