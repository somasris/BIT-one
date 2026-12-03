import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { LoadingState } from '../components/FeedbackStates';
import { useMobileAuthHydration } from '../features/auth/hooks';
import { AccountScreen } from '../features/auth/screens/AccountScreen';
import { ForgotPasswordScreen } from '../features/auth/screens/ForgotPasswordScreen';
import { HomeScreen, type AuthRoute } from '../features/auth/screens/HomeScreen';
import { LoginScreen, type UnauthRoute } from '../features/auth/screens/LoginScreen';
import { RegisterScreen } from '../features/auth/screens/RegisterScreen';
import { ResetPasswordScreen } from '../features/auth/screens/ResetPasswordScreen';
import { AssignmentsScreen } from '../features/rbac/screens/AssignmentsScreen';
import { PermissionsScreen } from '../features/rbac/screens/PermissionsScreen';
import { RoleDetailScreen } from '../features/rbac/screens/RoleDetailScreen';
import { RolesScreen } from '../features/rbac/screens/RolesScreen';
import { useMobileAuthStore } from '../stores/auth.store';

export function AppNavigator() {
  useMobileAuthHydration();

  const user = useMobileAuthStore((s) => s.user);
  const isHydrated = useMobileAuthStore((s) => s.isHydrated);
  const [unauthRoute, setUnauthRoute] = useState<UnauthRoute>('login');
  const [authRoute, setAuthRoute] = useState<AuthRoute>('home');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');

  if (!isHydrated) {
    return (
      <>
        <LoadingState label="Checking session..." />
        <StatusBar style="auto" />
      </>
    );
  }

  if (!user) {
    return (
      <>
        {unauthRoute === 'login' && <LoginScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'register' && <RegisterScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'forgot-password' && <ForgotPasswordScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'reset-password' && <ResetPasswordScreen onNavigate={setUnauthRoute} />}
        <StatusBar style="auto" />
      </>
    );
  }

  return (
    <>
      {authRoute === 'home' && <HomeScreen onNavigate={setAuthRoute} />}
      {authRoute === 'account' && <AccountScreen onNavigate={setAuthRoute} />}
      {authRoute === 'roles' && (
        <RolesScreen
          onBack={() => setAuthRoute('home')}
          onSelectRole={(roleId) => {
            setSelectedRoleId(roleId);
            setAuthRoute('role-detail');
          }}
        />
      )}
      {authRoute === 'role-detail' && (
        <RoleDetailScreen roleId={selectedRoleId} onBack={() => setAuthRoute('roles')} />
      )}
      {authRoute === 'permissions' && <PermissionsScreen onBack={() => setAuthRoute('home')} />}
      {authRoute === 'assignments' && <AssignmentsScreen onBack={() => setAuthRoute('home')} />}
      <StatusBar style="auto" />
    </>
  );
}
