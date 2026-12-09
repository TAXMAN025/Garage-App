import type { GeoPoint } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { JobMap } from '../../../../components/JobMap';
import { Button, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useAddAddress } from '../api';

/** Surat city centre; the pin starts here and the user drags it. */
export const SURAT_CENTRE: GeoPoint = { lat: 21.1702, lng: 72.8311 };
const LABELS = ['Home', 'Work', 'Other'] as const;

export function AddAddressScreen() {
  const navigation = useNavigation();
  const add = useAddAddress();
  const toast = useToast();
  const [point, setPoint] = useState<GeoPoint>(SURAT_CENTRE);
  const [label, setLabel] = useState<(typeof LABELS)[number]>('Home');
  const [line, setLine] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (line.trim().length < 6) return setError('Add house/flat number and area');
    add.mutate(
      { label, addressLine: line.trim(), location: point },
      {
        onSuccess: () => {
          toast.show('Address saved', 'success');
          navigation.goBack();
        },
      },
    );
  };

  return (
    <Screen
      testID="screen-AddAddress"
      footer={
        <Button testID="address-save" label="Save address" loading={add.isPending} onPress={save} />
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
