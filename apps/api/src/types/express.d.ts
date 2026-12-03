import type { AuthenticatedIdentity } from '@bitone/types';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedIdentity;
    }
  }
}
