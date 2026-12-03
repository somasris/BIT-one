import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@bitone/shared';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ApiClientError } from '../../../lib/api-client';
import { AuthScreenShell, authStyles } from '../components/AuthScreenShell';
import { useMobileForgotPasswordMutation } from '../hooks';
import type { UnauthRoute } from './LoginScreen';

export interface ForgotPasswordScreenProps {
  onNavigate: (route: UnauthRoute) => void;
}

export function ForgotPasswordScreen({ onNavigate }: ForgotPasswordScreenProps) {
  const forgotMutation = useMobileForgotPasswordMutation();
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    try {
      const res = await forgotMutation.mutateAsync(values);
      setSubmittedMessage(res.data.message);
    } catch {
      // Displayed via forgotMutation.error
    }
  };

  const serverError =
    forgotMutation.error instanceof ApiClientError
      ? forgotMutation.error.message
      : forgotMutation.error
        ? 'Unable to process request. Please try again.'
        : null;

  return (
    <AuthScreenShell
      title="Forgot password"
      subtitle="Enter your email to receive password reset instructions."
    >
      {serverError ? (
        <View style={authStyles.errorBanner}>
          <Text style={authStyles.errorBannerText}>{serverError}</Text>
        </View>
      ) : null}

      {submittedMessage ? (
        <View style={authStyles.successBanner}>
          <Text style={authStyles.successBannerText}>{submittedMessage}</Text>
        </View>
      ) : null}

      <View style={authStyles.field}>
        <Text style={authStyles.label}>Email</Text>
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="you@example.com"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.email ? <Text style={authStyles.fieldError}>{errors.email.message}</Text> : null}
      </View>

      <Pressable
        style={[
          authStyles.primaryButton,
          forgotMutation.isPending && authStyles.primaryButtonDisabled,
        ]}
        disabled={forgotMutation.isPending}
        onPress={() => void handleSubmit(onSubmit)()}
      >
        <Text style={authStyles.primaryButtonText}>
          {forgotMutation.isPending ? 'Sending...' : 'Send reset link'}
        </Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('reset-password')}>
        <Text style={authStyles.linkText}>Have a reset token?</Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('login')}>
        <Text style={authStyles.linkText}>Back to Sign in</Text>
      </Pressable>
    </AuthScreenShell>
  );
}
