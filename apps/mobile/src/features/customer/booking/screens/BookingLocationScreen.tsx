import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocateFixed } from 'lucide-react-native';
import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { JobMap } from '../../../../components/JobMap';
import { StepHeader } from '../../../../components/StepHeader';
import { Button, Chip, Input, Screen, Text } from '../../../../components/ui';
import { useAddresses } from '../../addresses/api';
import { SURAT_CENTRE } from '../../addresses/screens/AddAddressScreen';
import { MOCK_CURRENT } from '../../location';
import { useBookingStore } from '../store';
import { useBookingSelection } from '../useBookingParams';

export function BookingLocationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const addresses = useAddresses();
  const { location, dropAddress, dropPoint, serviceId, vehicleId, update } = useBookingStore();
  const { service } = useBookingSelection();
  const needsDrop = !!service?.needsDropLocation;

  useEffect(() => {
    if (!location) update({ location: { ...MOCK_CURRENT, savedAddressId: null } });
  }, [location, update]);

  // Towing: start the drop pin a little north-east of the pickup until the customer drags it.
  useEffect(() => {
    if (needsDrop && !dropPoint && location) {
      update({ dropPoint: { lat: location.point.lat + 0.02, lng: location.point.lng + 0.02 } });
    }
  }, [needsDrop, dropPoint, location, update]);

  const point = location?.point ?? SURAT_CENTRE;
  const valid =
    !!location &&
    location.address.trim().length >= 6 &&
    (!needsDrop || dropAddress.trim().length >= 6);
  const next = () =>
    serviceId && vehicleId && navigation.navigate('BookingEstimate', { serviceId, vehicleId });

  return (
    <Screen
      testID="screen-BookingLocation"
      footer={
        <Button
          testID="booking-location-next"
          label="Use this location"
          disabled={!valid}
          onPress={next}
        />
      }
    >
      <StepHeader step={4} total={6} title="Where are you?" />
      <JobMap
        pickup={point}
        onPickupChange={(p) =>
          update({ location: { address: location?.address ?? '', point: p, savedAddressId: null } })
        }
        height={220}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="Current location"
          selected={location?.savedAddressId == null && location?.address === MOCK_CURRENT.address}
          onPress={() => update({ location: { ...MOCK_CURRENT, savedAddressId: null } })}
        />
        {addresses.data?.map((a) => (
          <Chip
            key={a.id}
            testID={`pick-address-${a.id}`}
            label={a.label ?? 'Saved'}
            selected={location?.savedAddressId === a.id}
            onPress={() =>
              update({
                location: { address: a.addressLine, point: a.location, savedAddressId: a.id },
              })
            }
          />
        ))}
      </ScrollView>
      <Input
        testID="booking-address"
        label="Address or landmark"
        icon={LocateFixed}
        value={location?.address ?? ''}
        onChangeText={(t) => update({ location: { point, address: t, savedAddressId: null } })}
        multiline
      />
      {needsDrop ? (
        <>
          <Input
            testID="booking-drop"
            label="Tow to"
            placeholder="Garage name or address"
            value={dropAddress}
            onChangeText={(t) => update({ dropAddress: t })}
            hint="Towing is charged per km from your location to here. Drag the pin to the drop spot."
          />
          {dropPoint ? (
            <JobMap
              pickup={dropPoint}
              onPickupChange={(p) => update({ dropPoint: p })}
              height={180}
            />
          ) : null}
        </>
      ) : null}
      <Text variant="caption" color="secondary">
        Drag the pin if it's not exactly where you are. The mechanic sees this spot.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { gap: space[2] } });
