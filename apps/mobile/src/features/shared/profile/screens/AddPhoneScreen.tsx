import { phoneSchema } from '@garage/validation';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Smartphone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import type {
  CustomerStackParamList,
  MechanicOnboardingParamList,
} from '../../../../app/navigation/types';

// Shared by the customer stack and the mechanic KYC stack; only the KYC branch uses this type.
type KycNav = NativeStackNavigationProp<MechanicOnboardingParamList>;
import { Button, Input, OtpInput, Screen, Text, useToast } from '../../../../components/ui';
import { authErrorMessage, DEV_OTP } from '../../../auth/api';
import { sendPhoneOtp, useMe, useVerifyPhone } from '../api';

/**
 * Add or change the verified phone with an OTP. Customers need one before booking (SMS updates and
 * masked calls), mechanics before KYC.
 */
export function AddPhoneScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { params } = useRoute<RouteProp<CustomerStackParamList, 'AddPhone'>>();
  const me = useMe().data;
  const verify = useVerifyPhone();
  const toast = useToast();
  const [digits, setDigits] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    const parsed = phoneSchema.safeParse(`+91${digits.replace(/\D/g, '')}`);
    if (!parsed.success) return setError('Enter a valid 10-digit mobile number');
    setError(null);
    setSending(true);
    try {
      const r = await sendPhoneOtp(parsed.data);
      setSentTo(parsed.data);
      setWait(r.resendIn);
    } catch (e) {
      setError(authErrorMessage(e, 'Could not send the code. Try again.'));
    } finally {
      setSending(false);
    }
  };

  const confirm = (value: string) => {
    if (!sentTo || value.length < 6 || verify.isPending) return;
    verify.mutate(
      { phone: sentTo, code: value },
      {
        onSuccess: () => {
          toast.show('Mobile number verified', 'success');
          if (params?.reason === 'booking') navigation.replace('BookingService');
          else if (params?.reason === 'kyc') (navigation as unknown as KycNav).replace('KycSkills');
          else navigation.goBack();
        },
        onError: (e) => {
          setError(authErrorMessage(e, 'Wrong code. Try again.'));
          setCode('');
        },
      },
    );
  };

  if (!sentTo) {
    return (
      <Screen
        testID="screen-AddPhone"
        footer={
          <Button testID="add-phone-send" label="Send code" loading={sending} onPress={send} />
        }
      >
        <Text variant="h2">{me?.phone ? 'Change mobile number' : 'Add your mobile number'}</Text>
        <Text color="secondary">
          {params?.reason === 'booking'
            ? 'We need a verified number before your first booking, for SMS updates and masked calls with your mechanic.'
            : params?.reason === 'kyc'
              ? 'We need a verified number before KYC. Customers reach you on it through masked calls.'
              : 'We use it for SMS updates and masked calls with mechanics.'}
        </Text>
        <Input
          testID="add-phone-input"
          label="Mobile number"
          icon={Smartphone}
          placeholder="98765 43210"
          keyboardType="phone-pad"
          maxLength={10}
          value={digits}
          onChangeText={(v) => {
            setDigits(v);
            setError(null);
          }}
          error={error ?? undefined}
          hint="+91 India"
          autoFocus
        />
      </Screen>
    );
  }

  return (
    <Screen
      testID="screen-AddPhone-code"
      footer={
        <Button
          testID="add-phone-verify"
          label="Verify"
          loading={verify.isPending}
          disabled={code.length < 6}
          onPress={() => confirm(code)}
        />
      }
    >
      <Text variant="h2">Enter the code</Text>
      <Text color="secondary">Sent to {sentTo.replace(/^\+91/, '+91 ')}</Text>
      <OtpInput
        testID="add-phone-otp"
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
        }}
        onComplete={confirm}
        error={error ?? undefined}
        autoFocus
      />
      {__DEV__ ? (
        <Text variant="caption" color="secondary" align="center">
          Dev code: {DEV_OTP}
        </Text>
      ) : null}
      <Button
        label={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        variant="ghost"
        disabled={wait > 0}
        onPress={send}
      />
      <Button label="Use a different number" variant="ghost" onPress={() => setSentTo(null)} />
    </Screen>
  );
}
