import { describe, expect, it } from 'vitest';
import { redactSensitiveData } from './logger.js';

describe('@bitone/api logger redaction', () => {
  it('redacts sensitive keys recursively', () => {
    const input = {
      requestId: 'req-1',
      headers: {
        authorization: 'Bearer secret-token',
        cookie: 'sid=123',
      },
      payload: {
        password: 'my-password',
        email: 'user@example.com',
      },
    };

    expect(redactSensitiveData(input)).toEqual({
      requestId: 'req-1',
      headers: {
        authorization: '[REDACTED]',
        cookie: '[REDACTED]',
      },
      payload: {
        password: '[REDACTED]',
        email: 'user@example.com',
      },
    });
  });
});
