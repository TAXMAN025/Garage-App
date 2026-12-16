import { ApiError } from '@garage/api-client';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { MechanicStackParamList } from '../../../app/navigation/types';
import { useToast } from '../../../components/ui';
import { isLive } from '../../../services/dataSource';
import { queryKeys } from '../../../services/queryKeys';
import { useAvailability } from '../availability';
import { dispatchApi } from './api';
import { checkAll, REQUIRED } from './permissions';

/**
 * Online/offline switch. Live: checks permissions first (explainer screen if any required one is
 * missing), then tells the API; DispatchController reacts to the store and starts or stops the
 * location service. Mock: just flips the store.
 */
const errorCode = (e: ApiError): string | null =>
  e.body && typeof e.body === 'object' && 'code' in e.body && typeof e.body.code === 'string'
    ? e.body.code
    : null;

export function useOnlineToggle() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const { isOnline, setOnline } = useAvailability();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  const goOnline = async (opts: { skipPermissionCheck?: boolean } = {}): Promise<boolean> => {
    if (!isLive('dispatch')) {
      setOnline(true);
      return true;
    }
    if (!opts.skipPermissionCheck) {
      const perms = await checkAll();
      if (REQUIRED.some((k) => perms[k] !== 'granted')) {
        navigation.navigate('GoOnline');
        return false;
      }
    }
    setBusy(true);
    try {
      const r = await dispatchApi.setAvailability({ online: true });
      setOnline(r.online);
      return r.online;
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'Could not go online. Try again.', 'danger');
      // Plan ended (the server checks it too): take them to renew.
      if (e instanceof ApiError && errorCode(e) === 'subscription_inactive') {
        void qc.invalidateQueries({ queryKey: queryKeys.subscription });
        navigation.navigate('Subscription');
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  const goOffline = async (): Promise<void> => {
    if (!isLive('dispatch')) {
      setOnline(false);
      return;
    }
    setBusy(true);
    try {
      await dispatchApi.setAvailability({ online: false });
      setOnline(false);
    } catch {
      toast.show('Could not go offline. Check your connection.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return {
    isOnline,
    busy,
    goOnline,
    goOffline,
    toggle: (on: boolean) => (on ? goOnline() : goOffline()),
  };
}
