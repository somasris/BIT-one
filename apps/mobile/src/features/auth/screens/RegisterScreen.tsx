import { zodResolver } from '@hookform/resolvers/zod';
import { registerFormSchema, type RegisterFormInput } from '@bitone/shared';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ApiClientError } from '../../../lib/api-client';
import { AuthScreenShell, authStyles } from '../components/AuthScreenShell';
import { useMobileRegisterMutation } from '../hooks';
import type { UnauthRoute } from './LoginScreen';

export interface RegisterScreenProps {
  onNavigate: (route: UnauthRoute) => void;
}

export function RegisterScreen({ onNavigate }: RegisterScreenProps) {
  const registerMutation = useMobileRegisterMutation();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { displayName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: RegisterFormInput) => {
    try {
      await registerMutation.mutateAsync({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
      });
    } catch {
      // Displayed via registerMutation.error
    }
  };

  const serverError =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error
        ? 'Unable to create account. Please try again.'
        : null;

  return (
    <AuthScreenShell title="Create account" subtitle="Create your global BITone identity.">
      {serverError ? (
        <View style={authStyles.errorBanner}>
          <Text style={authStyles.errorBannerText}>{serverError}</Text>
        </View>
      ) : null}

      <View style={authStyles.field}>
        <Text style={authStyles.label}>Display name</Text>
        <Controller
          control={control}
          name="displayName"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              placeholder="Your name"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.displayName ? (
          <Text style={authStyles.fieldError}>{errors.displayName.message}</Text>
        ) : null}
      </View>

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
        <Text style={authStyles.label}>Password</Text>
        <Controller
          control={control}
          name="password"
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
        {errors.password ? (
          <Text style={authStyles.fieldError}>{errors.password.message}</Text>
        ) : null}
      </View>

      <View style={authStyles.field}>
        <Text style={authStyles.label}>Confirm password</Text>
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={authStyles.input}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Confirm password"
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
          registerMutation.isPending && authStyles.primaryButtonDisabled,
        ]}
        disabled={registerMutation.isPending}
        onPress={() => void handleSubmit(onSubmit)()}
      >
        <Text style={authStyles.primaryButtonText}>
          {registerMutation.isPending ? 'Creating account...' : 'Create account'}
        </Text>
      </Pressable>

      <Pressable style={authStyles.linkButton} onPress={() => onNavigate('login')}>
        <Text style={authStyles.linkText}>Back to Sign in</Text>
      </Pressable>
    </AuthScreenShell>
  );
}
