import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { Button, OtpInput, Screen, Text } from '../../../components/ui';
import { useAuthStore } from '../store';

/** Dev builds accept 123456 (mirrors OTP_DEV_MODE on the API). */
export const DEV_OTP = '123456';
const RESEND_SECONDS = 30;

export function OtpScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { params } = useRoute<RouteProp<AuthStackParamList, 'Otp'>>();
  const setPendingIdentity = useAuthStore((s) => s.setPendingIdentity);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait === 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = (value: string) => {
    if (value.length < 6) return;
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      if (value !== DEV_OTP) {
        setError('Wrong code. Try again.');
        setCode('');
        return;
      }
      setPendingIdentity(params);
      navigation.navigate('RolePicker');
    }, 400);
  };

  const shown = params.channel === 'phone' ? params.value.replace(/^\+91/, '+91 ') : params.value;

  return (
    <Screen
      testID="screen-Otp"
      footer={
        <Button
          testID="otp-verify"
          label="Verify"
          loading={verifying}
          disabled={code.length < 6}
          onPress={() => verify(code)}
        />
      }
    >
      <Text variant="h1">Enter the code</Text>
      <Text color="secondary">Sent to {shown}</Text>
      <OtpInput
        testID="otp-input"
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
        }}
        onComplete={verify}
        error={error ?? undefined}
        autoFocus
      />
      {__DEV__ ? (
        <Text variant="caption" color="secondary" align="center">
          Dev code: {DEV_OTP}
        </Text>
      ) : null}
      <Button
        testID="otp-resend"
        label={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        variant="ghost"
        disabled={wait > 0}
        onPress={() => setWait(RESEND_SECONDS)}
      />
    </Screen>
  );
}
