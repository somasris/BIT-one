import { z } from 'zod';

const DEFAULT_API_PORT = '4000';
const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

const mobileEnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.string().url(),
});

export type MobileEnv = z.infer<typeof mobileEnvSchema>;

export interface ParseMobileEnvOptions {
  devHostUri?: string;
}

function extractHostFromUri(uri: string | undefined): string | undefined {
  if (!uri) {
    return undefined;
  }

  const normalized = uri.includes('://') ? uri : `http://${uri}`;
  try {
    const parsed = new URL(normalized);
    return parsed.hostname || undefined;
  } catch {
    return undefined;
  }
}

function getExpoDevHostUri(): string | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-constants') as {
      default?: {
        expoConfig?: { hostUri?: string };
        manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
      };
      expoConfig?: { hostUri?: string };
      manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
    };
    const constants = mod.default ?? mod;
    return constants.expoConfig?.hostUri ?? constants.manifest2?.extra?.expoClient?.hostUri;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the mobile API base URL.
 * When running on a physical device via Expo Go, replaces localhost/127.0.0.1
 * with the Metro dev server's LAN hostname so requests reach the dev machine
 * without hardcoding a machine-specific IP.
 */
export function resolveMobileApiUrl(configuredUrl: unknown, devHostUri?: string): string {
  const rawUrl =
    typeof configuredUrl === 'string' && configuredUrl.trim().length > 0
      ? configuredUrl.trim()
      : `http://localhost:${DEFAULT_API_PORT}`;

  const devHost = extractHostFromUri(devHostUri);
  if (!devHost || LOCALHOST_HOSTS.has(devHost)) {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);
    if (LOCALHOST_HOSTS.has(parsed.hostname)) {
      parsed.hostname = devHost;
      return parsed.toString().replace(/\/$/, '');
    }
  } catch {
    // Preserve invalid input so Zod validation surfaces a clear error
  }

  return rawUrl;
}

export function parseMobileEnv(
  rawEnv: Record<string, unknown>,
  options: ParseMobileEnvOptions = {},
): MobileEnv {
  return mobileEnvSchema.parse({
    EXPO_PUBLIC_API_URL: resolveMobileApiUrl(rawEnv.EXPO_PUBLIC_API_URL, options.devHostUri),
  });
}

export const mobileEnv: MobileEnv = parseMobileEnv(
  {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  },
  { devHostUri: getExpoDevHostUri() },
);
