import type { AuthenticatedIdentity, PermissionScopeType, WorkspaceContext } from '@bitone/types';

export interface RequestAuthzContext {
  userId: string;
  scopeType: PermissionScopeType;
  scopeId: string | null;
  permissions: Set<string>;
  deniedPermissions: Set<string>;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedIdentity;
      authz?: RequestAuthzContext;
      workspace?: WorkspaceContext;
    }
  }
}
