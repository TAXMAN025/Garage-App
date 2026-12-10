import type { GeoPoint } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useLayoutEffect, useState } from 'react';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { StyleSheet, View } from 'react-native';
import { JobMap } from '../../../../components/JobMap';
import { Button, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useAddAddress, useAddresses, useUpdateAddress } from '../api';

/** Surat city centre; the pin starts here and the user drags it. */
export const SURAT_CENTRE: GeoPoint = { lat: 21.1702, lng: 72.8311 };
const LABELS = ['Home', 'Work', 'Other'] as const;

type Label = (typeof LABELS)[number];
const asLabel = (l: string | null | undefined): Label =>
  LABELS.find((x) => x.toLowerCase() === l?.toLowerCase()) ?? 'Other';

/** Add an address, or edit one when opened with { addressId }. */
export function AddAddressScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<CustomerStackParamList, 'AddAddress'>>();
  const existing = useAddresses().data?.find((a) => a.id === params?.addressId);
  const add = useAddAddress();
  const update = useUpdateAddress();
  const toast = useToast();
  const [point, setPoint] = useState<GeoPoint>(existing?.location ?? SURAT_CENTRE);
  const [label, setLabel] = useState<Label>(existing ? asLabel(existing.label) : 'Home');
  const [line, setLine] = useState(existing?.addressLine ?? '');
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (existing) navigation.setOptions({ title: 'Edit address' });
  }, [existing, navigation]);

  const save = () => {
    if (line.trim().length < 6) return setError('Add house/flat number and area');
    const fields = { label, addressLine: line.trim(), location: point };
    const done = {
      onSuccess: () => {
        toast.show(existing ? 'Address updated' : 'Address saved', 'success');
        navigation.goBack();
      },
      onError: (e: Error) => toast.show(e.message, 'danger'),
    };
    if (existing) update.mutate({ id: existing.id, patch: fields }, done);
    else add.mutate(fields, done);
  };

  return (
    <Screen
      testID="screen-AddAddress"
      footer={
        <Button
          testID="address-save"
          label={existing ? 'Save changes' : 'Save address'}
          loading={add.isPending || update.isPending}
          onPress={save}
        />
      }
    >
      <JobMap pickup={point} onPickupChange={setPoint} height={260} />
      <Text variant="caption" color="secondary" tabular>
        Drag the pin to the exact spot · {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
      </Text>
      <View style={styles.chips}>
        {LABELS.map((l) => (
          <Chip key={l} label={l} selected={label === l} onPress={() => setLabel(l)} />
        ))}
      </View>
      <Input
        testID="address-line"
        label="Address"
        placeholder="12, Shanti Nagar, Adajan"
        value={line}
        onChangeText={(v) => {
          setLine(v);
          setError(null);
        }}
        error={error ?? undefined}
        multiline
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', gap: space[2] } });
