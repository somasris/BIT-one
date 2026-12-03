import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@bitone/shared';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiClientError } from '../../../lib/api-client';
import { AuthScreenShell, authStyles } from '../components/AuthScreenShell';
import { useMobileLoginMutation } from '../hooks';

export type UnauthRoute = 'login' | 'register' | 'forgot-password' | 'reset-password';

export interface LoginScreenProps {
  onNavigate: (route: UnauthRoute) => void;
}

export function LoginScreen({ onNavigate }: LoginScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  const loginMutation = useMobileLoginMutation();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    try {
      await loginMutation.mutateAsync(values);
    } catch {
      // Displayed via loginMutation.error
    }
  };

  const serverError =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'Unable to sign in. Please try again.'
        : null;

  return (
    <AuthScreenShell title="Sign in" subtitle="Sign in to your global BITone account.">
      {serverError ? (
        <View style={authStyles.errorBanner}>
          <Text style={authStyles.errorBannerText}>{serverError}</Text>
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

      <View style={authStyles.field}>
        <View style={styles.passwordHeader}>
          <Text style={authStyles.label}>Password</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((prev) => !prev)}
          >
            <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              placeholder="Enter password"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.password ? (
          <Text style={authStyles.fieldError}>{errors.password.message}</Text>
        ) : null}
      </View>

      <Pressable
        style={[
          authStyles.primaryButton,
          loginMutation.isPending && authStyles.primaryButtonDisabled,
        ]}
        disabled={loginMutation.isPending}
        onPress={() => void handleSubmit(onSubmit)()}
      >
        <Text style={authStyles.primaryButtonText}>
          {loginMutation.isPending ? 'Signing in...' : 'Sign in'}
        </Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('forgot-password')}>
        <Text style={authStyles.linkText}>Forgot password?</Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('register')}>
        <Text style={authStyles.linkText}>Create account</Text>
      </Pressable>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
});
