import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import type { CustomerStackParamList } from '../../../app/navigation/types';
import { useMe } from '../../shared/profile/api';

/**
 * Booking needs a verified phone (SMS updates, masked calls). Wrap the "start booking" action: it
 * runs when the phone is verified, otherwise sends the customer to Add phone first.
 */
export function usePhoneGate() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const me = useMe();
  return useCallback(
    (proceed: () => void) => {
      if (me.data && !me.data.phoneVerifiedAt)
        navigation.navigate('AddPhone', { reason: 'booking' });
      else proceed();
    },
    [me.data, navigation],
  );
}
