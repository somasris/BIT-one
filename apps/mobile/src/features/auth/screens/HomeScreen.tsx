import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { authStyles } from '../components/AuthScreenShell';
import { useMobileLogoutMutation } from '../hooks';

export type AuthRoute = 'home' | 'account';

export interface HomeScreenProps {
  onNavigate: (route: AuthRoute) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const user = useMobileAuthStore((s) => s.user);
  const logoutMutation = useMobileLogoutMutation();

  return (
    <View style={styles.container}>
      <View style={authStyles.card}>
        <Text style={authStyles.workspace}>{INITIAL_WORKSPACE_NAME}</Text>
        <Text style={authStyles.appTitle}>{APP_NAME}</Text>
        <Text style={styles.welcome}>
          Signed in as {user?.displayName} ({user?.email}).
        </Text>
        <Text style={styles.note}>
          Global User Identity active. Workspace roles and memberships will be added in Modules 3–4.
        </Text>

        <View style={styles.actions}>
          <Pressable style={authStyles.primaryButton} onPress={() => onNavigate('account')}>
            <Text style={authStyles.primaryButtonText}>Account &amp; Sessions</Text>
          </Pressable>

          <Pressable
            style={authStyles.secondaryButton}
            disabled={logoutMutation.isPending}
            onPress={() => logoutMutation.mutate()}
          >
            <Text style={authStyles.secondaryButtonText}>
              {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    padding: 20,
  },
  welcome: {
    marginTop: 14,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  note: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748b',
  },
  actions: {
    marginTop: 20,
    gap: 10,
  },
});
