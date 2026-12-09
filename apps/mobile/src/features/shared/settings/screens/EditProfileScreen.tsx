import { emailSchema } from '@garage/validation';
import { useNavigation } from '@react-navigation/native';
import { Mail, Smartphone, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Input, Screen, Text, useToast } from '../../../../components/ui';
import { customerUser } from '../../../../mocks';
import { useAuthStore } from '../../../auth/store';

/** Shared by both roles. Phone changes go through OTP (P1.1); here it's read-only. */
export function EditProfileScreen() {
  const navigation = useNavigation();
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const [name, setName] = useState(session?.name ?? '');
  const [email, setEmail] = useState(customerUser.email ?? '');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const save = () => {
    const next: typeof errors = {};
    if (name.trim().length < 2) next.name = 'Enter your name';
    if (email && !emailSchema.safeParse(email).success) next.email = 'Enter a valid email';
    setErrors(next);
    if (Object.keys(next).length || !session) return;
    signIn({ ...session, name: name.trim() });
    toast.show('Profile updated', 'success');
    navigation.goBack();
  };

  return (
    <Screen
      testID="screen-EditProfile"
      footer={<Button testID="edit-profile-save" label="Save" onPress={save} />}
    >
      <Input
        testID="edit-name"
        label="Full name"
        icon={UserRound}
        value={name}
        onChangeText={setName}
        error={errors.name}
      />
      <Input
        label="Mobile number"
        icon={Smartphone}
        value={customerUser.phone ?? ''}
        editable={false}
        hint="Verified. Changing it needs a new OTP."
      />
      <Input
        label="Email"
        icon={Mail}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        error={errors.email}
      />
      <Text variant="caption" color="secondary">
        We use your number for SMS updates and masked calls with mechanics.
      </Text>
    </Screen>
  );
}
