import { UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Input, Screen, Text } from '../../../components/ui';
import { authErrorMessage, updateMe } from '../api';
import { sessionFromMe } from '../session';
import { useAuthStore } from '../store';

/** Name for a new account. Email signups verify a phone before their first booking (P1.1). */
export function ProfileSetupScreen() {
  const pendingUser = useAuthStore((s) => s.pendingUser);
  const identity = useAuthStore((s) => s.pendingIdentity);
  const signIn = useAuthStore((s) => s.signIn);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const finish = async () => {
    if (name.trim().length < 2) {
      setError('Enter your name');
      return;
    }
    if (!pendingUser) {
      setError('Your session expired. Go back and log in again.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const me = await updateMe(name.trim(), pendingUser);
      signIn(sessionFromMe(me));
    } catch (e) {
      setError(authErrorMessage(e, 'Could not save your name. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      testID="screen-ProfileSetup"
      footer={
        <Button testID="profile-setup-finish" label="Finish" loading={saving} onPress={finish} />
      }
    >
      <Text variant="h1">Tell us about you</Text>
      <Input
        testID="profile-name"
        label="Full name"
        icon={UserRound}
        placeholder="Riya Patel"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError(null);
        }}
        error={error ?? undefined}
        autoCapitalize="words"
      />
      {identity?.channel === 'email' ? (
        <Text variant="caption" color="secondary">
          You'll add and verify a mobile number before your first booking, for SMS updates and
          masked calls.
        </Text>
      ) : null}
    </Screen>
  );
}
