import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordFormSchema, type ResetPasswordFormInput } from '@bitone/shared';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ApiClientError } from '../../../lib/api-client';
import { AuthScreenShell, authStyles } from '../components/AuthScreenShell';
import { useMobileResetPasswordMutation } from '../hooks';
import type { UnauthRoute } from './LoginScreen';

export interface ResetPasswordScreenProps {
  onNavigate: (route: UnauthRoute) => void;
}

export function ResetPasswordScreen({ onNavigate }: ResetPasswordScreenProps) {
  const resetMutation = useMobileResetPasswordMutation();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormInput>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { token: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormInput) => {
    try {
      const res = await resetMutation.mutateAsync({
        token: values.token,
        newPassword: values.newPassword,
      });
      setSuccessMessage(res.data.message);
    } catch {
      // Displayed via resetMutation.error
    }
  };

  const serverError =
    resetMutation.error instanceof ApiClientError
      ? resetMutation.error.message
      : resetMutation.error
        ? 'Unable to reset password. Please try again.'
        : null;

  return (
    <AuthScreenShell
      title="Reset password"
      subtitle="Enter your reset token and choose a new password."
    >
      {serverError ? (
        <View style={authStyles.errorBanner}>
          <Text style={authStyles.errorBannerText}>{serverError}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <View style={authStyles.successBanner}>
          <Text style={authStyles.successBannerText}>{successMessage}</Text>
        </View>
      ) : null}

      <View style={authStyles.field}>
        <Text style={authStyles.label}>Reset token</Text>
        <Controller
          control={control}
          name="token"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Paste reset token"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.token ? <Text style={authStyles.fieldError}>{errors.token.message}</Text> : null}
      </View>

      <View style={authStyles.field}>
        <Text style={authStyles.label}>New password</Text>
        <Controller
          control={control}
          name="newPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Minimum 8 characters"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.newPassword ? (
          <Text style={authStyles.fieldError}>{errors.newPassword.message}</Text>
        ) : null}
      </View>

      <View style={authStyles.field}>
        <Text style={authStyles.label}>Confirm new password</Text>
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Confirm new password"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.confirmPassword ? (
          <Text style={authStyles.fieldError}>{errors.confirmPassword.message}</Text>
        ) : null}
      </View>

      <Pressable
        style={[
          authStyles.primaryButton,
          resetMutation.isPending && authStyles.primaryButtonDisabled,
        ]}
        disabled={resetMutation.isPending}
        onPress={() => void handleSubmit(onSubmit)()}
      >
        <Text style={authStyles.primaryButtonText}>
          {resetMutation.isPending ? 'Resetting...' : 'Reset password'}
        </Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('login')}>
        <Text style={authStyles.linkText}>Back to Sign in</Text>
      </Pressable>
    </AuthScreenShell>
  );
}
