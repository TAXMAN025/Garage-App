import { UserRole } from '@garage/shared-types';
import { phoneSchema } from '@garage/validation';
import { Smartphone, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Input, Screen, Text } from '../../../components/ui';
import { mockAccounts } from '../mockAccounts';
import { useAuthStore } from '../store';

/** Name, plus a phone when the user signed in by email (needed before booking / KYC). */
export function ProfileSetupScreen() {
  const pendingRole = useAuthStore((s) => s.pendingRole);
  const identity = useAuthStore((s) => s.pendingIdentity);
  const signIn = useAuthStore((s) => s.signIn);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const needsPhone = identity?.channel === 'email';

  const finish = () => {
    const next: typeof errors = {};
    if (name.trim().length < 2) next.name = 'Enter your name';
    if (needsPhone && phone && !phoneSchema.safeParse(`+91${phone}`).success)
      next.phone = 'Enter a valid 10-digit number';
    setErrors(next);
    if (Object.keys(next).length) return;
    // Mock signup: a new customer, or a new mechanic who hasn't started KYC yet.
    if (pendingRole === UserRole.Mechanic) {
      signIn({ ...mockAccounts.mechanicPending, kycStatus: 'pending', name: name.trim() });
    } else {
      signIn({ ...mockAccounts.customer, name: name.trim() });
    }
  };

  return (
    <Screen
      testID="screen-ProfileSetup"
      footer={<Button testID="profile-setup-finish" label="Finish" onPress={finish} />}
    >
      <Text variant="h1">Tell us about you</Text>
      <Input
        testID="profile-name"
        label="Full name"
        icon={UserRound}
        placeholder="Riya Patel"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoCapitalize="words"
      />
      {needsPhone ? (
        <Input
          testID="profile-phone"
          label="Mobile number (optional now)"
          icon={Smartphone}
          placeholder="98765 43210"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
          hint="Required before your first booking, for SMS updates and masked calls."
        />
      ) : null}
    </Screen>
  );
}
