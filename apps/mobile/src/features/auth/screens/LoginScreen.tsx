import { type OtpChannel } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { emailSchema, phoneSchema } from '@garage/validation';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Mail, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { Button, Chip, Input, Screen, Text } from '../../../components/ui';

/** Phone (default) or email login. Phone is typed as 10 digits; +91 is added. */
export function LoginScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const [channel, setChannel] = useState<OtpChannel>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = () => {
    const value =
      channel === 'phone' ? `+91${phone.replace(/\D/g, '')}` : email.trim().toLowerCase();
    const parsed = (channel === 'phone' ? phoneSchema : emailSchema).safeParse(value);
    if (!parsed.success) {
      setError(
        channel === 'phone'
          ? 'Enter a valid 10-digit mobile number'
          : 'Enter a valid email address',
      );
      return;
    }
    setError(null);
    setSending(true);
    // Mock: the OTP "send" call. P0.5 calls POST /v1/auth/otp/send here.
    setTimeout(() => {
      setSending(false);
      navigation.navigate('Otp', { channel, value: parsed.data });
    }, 500);
  };

  return (
    <Screen
      testID="screen-Login"
      safeTop
      footer={
        <Button testID="login-continue" label="Send code" loading={sending} onPress={submit} />
      }
    >
      <Text variant="h1">Log in or sign up</Text>
      <Text color="secondary">We'll send you a one-time code. No password needed.</Text>
      <View style={styles.tabs}>
        <Chip
          testID="login-tab-phone"
          label="Phone"
          selected={channel === 'phone'}
          onPress={() => {
            setChannel('phone');
            setError(null);
          }}
        />
        <Chip
          testID="login-tab-email"
          label="Email"
          selected={channel === 'email'}
          onPress={() => {
            setChannel('email');
            setError(null);
          }}
        />
      </View>
      {channel === 'phone' ? (
        <Input
          testID="login-phone"
          label="Mobile number"
          icon={Smartphone}
          placeholder="98765 43210"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={setPhone}
          error={error ?? undefined}
          hint="+91 India"
          autoFocus
        />
      ) : (
        <Input
          testID="login-email"
          label="Email"
          icon={Mail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          error={error ?? undefined}
          hint="You'll still need to verify a phone before your first booking."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ tabs: { flexDirection: 'row', gap: space[2] } });
