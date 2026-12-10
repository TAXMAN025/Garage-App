import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Mail, Smartphone, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { Button, Input, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { useAuthStore } from '../../../auth/store';
import { useMe, useUpdateName } from '../../profile/api';

/** Shared by both roles: name is editable; the phone changes only through OTP (Add phone). */
export function EditProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const me = useMe();
  const role = useAuthStore((s) => s.session?.role);
  const update = useUpdateName();
  const toast = useToast();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const value = (name ?? me.data?.name ?? '').trim();
    if (value.length < 2) return setError('Enter your name');
    update.mutate(value, {
      onSuccess: () => {
        toast.show('Profile updated', 'success');
        navigation.goBack();
      },
      onError: (e) => toast.show(e.message, 'danger'),
    });
  };

  return (
    <Screen
      testID="screen-EditProfile"
      footer={
        <Button testID="edit-profile-save" label="Save" loading={update.isPending} onPress={save} />
      }
    >
      <QueryState query={me} testID="me">
        {(data) => (
          <>
            <Input
              testID="edit-name"
              label="Full name"
              icon={UserRound}
              value={name ?? data.name ?? ''}
              onChangeText={(v) => {
                setName(v);
                setError(null);
              }}
              error={error ?? undefined}
              autoCapitalize="words"
            />
            <Input
              testID="edit-phone"
              label="Mobile number"
              icon={Smartphone}
              value={data.phone?.replace(/^\+91/, '+91 ') ?? 'Not added'}
              editable={false}
              hint={data.phoneVerifiedAt ? 'Verified' : 'Needed before your first booking'}
            />
            {role === 'customer' ? (
              <Button
                testID="edit-phone-change"
                label={data.phone ? 'Change number' : 'Add mobile number'}
                variant="secondary"
                onPress={() => navigation.navigate('AddPhone')}
              />
            ) : null}
            <Input
              label="Email"
              icon={Mail}
              value={data.email ?? 'Not added'}
              editable={false}
              hint={data.email ? (data.emailVerifiedAt ? 'Verified' : 'Not verified') : undefined}
            />
            <Text variant="caption" color="secondary">
              We use your number for SMS updates and masked calls with mechanics.
            </Text>
          </>
        )}
      </QueryState>
    </Screen>
  );
}
