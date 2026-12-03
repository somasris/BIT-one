import { describe, expect, it } from 'vitest';
import {
  changePasswordFormSchema,
  emailSchema,
  loginSchema,
  normalizeEmail,
  registerFormSchema,
  registerSchema,
  resetPasswordFormSchema,
  updateProfileSchema,
} from './auth.js';

describe('@bitone/shared auth schemas', () => {
  it('normalizes email to lowercase and trims whitespace', () => {
    expect(normalizeEmail('  Alice.Example@BITone.dev  ')).toBe('alice.example@bitone.dev');
    expect(emailSchema.parse('  Alice.Example@BITone.dev  ')).toBe('alice.example@bitone.dev');
    expect(() => emailSchema.parse('not-an-email')).toThrow();
  });

  it('validates registration input and password bounds (8-128)', () => {
    const valid = registerSchema.parse({
      email: 'USER@Example.com',
      password: 'correcthorsebatterystaple',
      displayName: '  Alice  ',
    });
    expect(valid).toEqual({
      email: 'user@example.com',
      password: 'correcthorsebatterystaple',
      displayName: 'Alice',
    });

    expect(() =>
      registerSchema.parse({
        email: 'user@example.com',
        password: 'short',
        displayName: 'Alice',
      }),
    ).toThrow();

    expect(() =>
      registerSchema.parse({
        email: 'user@example.com',
        password: 'a'.repeat(129),
        displayName: 'Alice',
      }),
    ).toThrow();
  });

  it('rejects mismatched confirmation passwords on form schemas', () => {
    expect(() =>
      registerFormSchema.parse({
        email: 'user@example.com',
        displayName: 'Alice',
        password: 'password123',
        confirmPassword: 'password456',
      }),
    ).toThrow(/Passwords do not match/);

    expect(() =>
      resetPasswordFormSchema.parse({
        token: 'abc',
        newPassword: 'password123',
        confirmPassword: 'password456',
      }),
    ).toThrow(/Passwords do not match/);

    expect(() =>
      changePasswordFormSchema.parse({
        currentPassword: 'oldpassword',
        newPassword: 'password123',
        confirmPassword: 'password456',
      }),
    ).toThrow(/Passwords do not match/);
  });

  it('validates login and profile update schemas', () => {
    expect(loginSchema.parse({ email: ' User@Test.com ', password: 'x' })).toEqual({
      email: 'user@test.com',
      password: 'x',
    });

    expect(updateProfileSchema.parse({ displayName: '  Bob Smith  ' })).toEqual({
      displayName: 'Bob Smith',
    });
  });
});
