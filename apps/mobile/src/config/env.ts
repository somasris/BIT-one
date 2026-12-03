import { z } from 'zod';

const mobileEnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
});

export type MobileEnv = z.infer<typeof mobileEnvSchema>;

export function parseMobileEnv(rawEnv: Record<string, unknown>): MobileEnv {
  return mobileEnvSchema.parse({
    EXPO_PUBLIC_API_URL: rawEnv.EXPO_PUBLIC_API_URL || undefined,
  });
}

export const mobileEnv: MobileEnv = parseMobileEnv({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});
