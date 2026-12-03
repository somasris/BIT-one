import { z } from 'zod';

const webEnvSchema = z.object({
  VITE_API_URL: z.string().url().default('http://localhost:4000'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function parseWebEnv(rawEnv: Record<string, unknown>): WebEnv {
  return webEnvSchema.parse({
    VITE_API_URL: rawEnv.VITE_API_URL || undefined,
  });
}

export const webEnv: WebEnv = parseWebEnv(import.meta.env);
