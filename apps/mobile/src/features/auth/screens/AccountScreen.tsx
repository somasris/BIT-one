import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordFormSchema,
  updateProfileSchema,
  type ChangePasswordFormInput,
  type UpdateProfileInput,
} from '@bitone/shared';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiClientError } from '../../../lib/api-client';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { authStyles } from '../components/AuthScreenShell';
import {
  useMobileChangePasswordMutation,
  useMobileLogoutAllMutation,
  useMobileRevokeSessionMutation,
  useMobileSessionsQuery,
  useMobileUpdateProfileMutation,
} from '../hooks';
import type { AuthRoute } from './HomeScreen';

export interface AccountScreenProps {
  onNavigate: (route: AuthRoute) => void;
}

export function AccountScreen({ onNavigate }: AccountScreenProps) {
  const user = useMobileAuthStore((s) => s.user);
  const updateProfile = useMobileUpdateProfileMutation();
  const changePassword = useMobileChangePasswordMutation();
  const logoutAll = useMobileLogoutAllMutation();
  const sessionsQuery = useMobileSessionsQuery();
  const revokeSession = useMobileRevokeSessionMutation();

  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { displayName: user?.displayName ?? '' },
  });

  const passwordForm = useForm<ChangePasswordFormInput>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const handleProfileSave = async (values: UpdateProfileInput) => {
    setProfileMessage(null);
    try {
      await updateProfile.mutateAsync(values);
      setProfileMessage('Profile updated.');
    } catch {
      // Displayed via updateProfile.error
    }
  };

  const handlePasswordSave = async (values: ChangePasswordFormInput) => {
    setPasswordMessage(null);
    try {
      const res = await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setPasswordMessage(res.data.message);
      passwordForm.reset();
    } catch {
      // Displayed via changePassword.error
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Account &amp; Security</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>
        <Pressable style={authStyles.secondaryButton} onPress={() => onNavigate('home')}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>Global Profile</Text>
        {profileMessage ? (
          <View style={[authStyles.successBanner, styles.spacer]}>
            <Text style={authStyles.successBannerText}>{profileMessage}</Text>
          </View>
        ) : null}
        {updateProfile.error instanceof ApiClientError ? (
          <View style={[authStyles.errorBanner, styles.spacer]}>
            <Text style={authStyles.errorBannerText}>{updateProfile.error.message}</Text>
          </View>
        ) : null}
        <View style={[authStyles.field, styles.spacer]}>
          <Text style={authStyles.label}>Display name</Text>
          <Controller
            control={profileForm.control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={authStyles.input}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          {profileForm.formState.errors.displayName ? (
            <Text style={authStyles.fieldError}>
              {profileForm.formState.errors.displayName.message}
            </Text>
          ) : null}
        </View>
        <Pressable
          style={[authStyles.primaryButton, styles.spacer]}
          disabled={updateProfile.isPending}
          onPress={() => void profileForm.handleSubmit(handleProfileSave)()}
        >
          <Text style={authStyles.primaryButtonText}>
            {updateProfile.isPending ? 'Saving...' : 'Save profile'}
          </Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>Change Password</Text>
        {passwordMessage ? (
          <View style={[authStyles.successBanner, styles.spacer]}>
            <Text style={authStyles.successBannerText}>{passwordMessage}</Text>
          </View>
        ) : null}
        {changePassword.error instanceof ApiClientError ? (
          <View style={[authStyles.errorBanner, styles.spacer]}>
            <Text style={authStyles.errorBannerText}>{changePassword.error.message}</Text>
          </View>
        ) : null}
        <View style={[authStyles.field, styles.spacer]}>
          <Text style={authStyles.label}>Current password</Text>
          <Controller
            control={passwordForm.control}
            name="currentPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={authStyles.input}
                secureTextEntry
                autoCapitalize="none"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
        </View>
        <View style={[authStyles.field, styles.spacer]}>
          <Text style={authStyles.label}>New password</Text>
          <Controller
            control={passwordForm.control}
            name="newPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={authStyles.input}
                secureTextEntry
                autoCapitalize="none"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          {passwordForm.formState.errors.newPassword ? (
            <Text style={authStyles.fieldError}>
              {passwordForm.formState.errors.newPassword.message}
            </Text>
          ) : null}
        </View>
        <View style={[authStyles.field, styles.spacer]}>
          <Text style={authStyles.label}>Confirm new password</Text>
          <Controller
            control={passwordForm.control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={authStyles.input}
                secureTextEntry
                autoCapitalize="none"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          {passwordForm.formState.errors.confirmPassword ? (
            <Text style={authStyles.fieldError}>
              {passwordForm.formState.errors.confirmPassword.message}
            </Text>
          ) : null}
        </View>
        <Pressable
          style={[authStyles.primaryButton, styles.spacer]}
          disabled={changePassword.isPending}
          onPress={() => void passwordForm.handleSubmit(handlePasswordSave)()}
        >
          <Text style={authStyles.primaryButtonText}>
            {changePassword.isPending ? 'Updating...' : 'Update password'}
          </Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>Active Sessions</Text>
        <View style={styles.sessionList}>
          {sessionsQuery.data?.map((session) => (
            <View key={session.id} style={styles.sessionRow}>
              <View>
                <Text style={styles.sessionTitle}>
                  {session.clientType.toUpperCase()} {session.isCurrent ? '(Current)' : ''}
                </Text>
                <Text style={styles.sessionMeta}>
                  Last used: {new Date(session.lastUsedAt).toLocaleString()}
                </Text>
              </View>
              {!session.isCurrent ? (
                <Pressable
                  style={styles.revokeBtn}
                  onPress={() => revokeSession.mutate(session.id)}
                >
                  <Text style={styles.revokeText}>Revoke</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
        <Pressable
          style={[styles.dangerButton, styles.spacer]}
          disabled={logoutAll.isPending}
          onPress={() => logoutAll.mutate()}
        >
          <Text style={styles.dangerText}>
            {logoutAll.isPending ? 'Signing out...' : 'Sign out all devices'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f8fafc',
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
  },
  email: {
    fontSize: 13,
    color: '#64748b',
  },
  backText: {
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
  },
  spacer: {
    marginTop: 12,
  },
  sessionList: {
    marginTop: 12,
    gap: 8,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 10,
  },
  sessionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  sessionMeta: {
    fontSize: 11,
    color: '#64748b',
  },
  revokeBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  revokeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#334155',
  },
  dangerButton: {
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  dangerText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '600',
  },
});
