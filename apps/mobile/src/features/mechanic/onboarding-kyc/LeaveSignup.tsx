import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { ArrowLeft, LogOut, UserX } from 'lucide-react-native';
import { useCallback, useLayoutEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { BottomSheet, Button, IconButton, Text, useToast } from '../../../components/ui';
import { authErrorMessage } from '../../auth/api';
import { useAuthStore } from '../../auth/store';
import { cancelMechanicSignup } from './api';
import { useKycStore } from './store';

/**
 * Step 1 of mechanic sign-up has nothing to go back to, so Back (header arrow or the phone's
 * button) opens a choice instead of doing nothing: cancel the sign-up, finish later, or stay.
 */
export function useLeaveSignup() {
  const navigation = useNavigation();
  const signOut = useAuthStore((s) => s.signOut);
  const resetDraft = useKycStore((s) => s.reset);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <IconButton
          icon={ArrowLeft}
          label="Leave mechanic sign-up"
          testID="kyc-leave"
          onPress={() => setOpen(true)}
        />
      ),
    });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setOpen(true);
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  const cancelSignup = async () => {
    setBusy(true);
    try {
      await cancelMechanicSignup();
      resetDraft();
      setOpen(false);
      toast.show('Mechanic sign-up cancelled', 'success');
      signOut();
    } catch (e) {
      toast.show(authErrorMessage(e, 'Could not cancel the sign-up. Try again.'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const sheet = (
    <BottomSheet visible={open} onClose={() => setOpen(false)} title="Leave mechanic sign-up?">
      <Text color="secondary">
        Cancel removes this mechanic account, so you can use this number to book help instead. Or
        log out and finish your details later.
      </Text>
      <Button
        testID="kyc-cancel-signup"
        label="Cancel mechanic sign-up"
        icon={UserX}
        variant="dangerSoft"
        loading={busy}
        onPress={() => void cancelSignup()}
      />
      <Button
        testID="kyc-logout-later"
        label="Log out, finish later"
        icon={LogOut}
        variant="secondary"
        disabled={busy}
        onPress={() => {
          setOpen(false);
          signOut();
        }}
      />
      <Button label="Keep going" variant="ghost" disabled={busy} onPress={() => setOpen(false)} />
    </BottomSheet>
  );

  return { sheet };
}
