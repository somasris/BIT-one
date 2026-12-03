import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PermissionKey, PermissionScopeType } from '@bitone/types';
import { useMobileHasAnyPermission, useMobileHasPermission } from '../hooks';

export interface MobileCanProps {
  permission?: PermissionKey | string;
  anyOf?: readonly (PermissionKey | string)[];
  scopeType?: PermissionScopeType;
  scopeId?: string | null;
  fallback?: ReactNode;
  children: ReactNode;
}

export function MobileCan({
  permission,
  anyOf,
  scopeType = 'platform',
  scopeId,
  fallback = null,
  children,
}: MobileCanProps) {
  const hasSingle = useMobileHasPermission(permission ?? '', scopeType, scopeId);
  const hasAny = useMobileHasAnyPermission(anyOf ?? [], scopeType, scopeId);

  const allowed = permission ? hasSingle : anyOf ? hasAny : false;
  return allowed ? <>{children}</> : <>{fallback}</>;
}

export function MobileForbiddenState({
  title = 'Access Forbidden',
  description = 'You do not have the required permissions to view or perform this action.',
  onBack,
}: {
  title?: string;
  description?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>403 Forbidden</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        {onBack && (
          <Pressable style={styles.button} onPress={onBack}>
            <Text style={styles.buttonText}>Return Home</Text>
          </Pressable>
        )}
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
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecdd3',
    backgroundColor: '#ffffff',
    padding: 20,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff1f2',
    color: '#be123c',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  description: {
    marginTop: 8,
    fontSize: 13,
    color: '#475569',
  },
  button: {
    marginTop: 16,
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
});
