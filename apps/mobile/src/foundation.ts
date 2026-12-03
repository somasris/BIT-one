import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';

export function getMobileFoundationInfo() {
  return {
    appName: APP_NAME,
    workspace: INITIAL_WORKSPACE_NAME,
    status: 'Mobile Foundation Ready',
  };
}
