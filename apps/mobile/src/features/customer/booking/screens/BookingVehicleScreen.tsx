import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Car } from 'lucide-react-native';
import { useEffect } from 'react';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { StepHeader } from '../../../../components/StepHeader';
import { Button, Card, QueryState, Screen, Text } from '../../../../components/ui';
import { useVehicles } from '../../vehicles/api';
import { formatPlate, vehicleTypeLabel } from '../../vehicles/labels';
import { useBookingStore } from '../store';

export function BookingVehicleScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const vehicles = useVehicles();
  const { serviceId, vehicleId, update } = useBookingStore();

  // Preselect the default vehicle.
  useEffect(() => {
    if (!vehicleId && vehicles.data?.length) {
      const def = vehicles.data.find((v) => v.isDefault) ?? vehicles.data[0];
      if (def) update({ vehicleId: def.id });
    }
  }, [vehicleId, vehicles.data, update]);

  const next = () =>
    serviceId && vehicleId && navigation.navigate('BookingIssue', { serviceId, vehicleId });

  return (
    <Screen
      testID="screen-BookingVehicle"
      footer={
        <Button testID="booking-vehicle-next" label="Next" disabled={!vehicleId} onPress={next} />
      }
    >
      <StepHeader step={2} total={6} title="Which vehicle?" />
      <QueryState
        query={vehicles}
        testID="vehicles"
        empty={{
          icon: Car,
          title: 'Add your vehicle',
          body: 'So the mechanic brings the right tools.',
          actionLabel: 'Add vehicle',
          onAction: () => navigation.navigate('AddVehicle'),
        }}
      >
        {(list) =>
          list.map((v) => (
            <Card
              key={v.id}
              testID={`pick-vehicle-${v.id}`}
              variant={v.id === vehicleId ? 'selected' : 'default'}
              onPress={() => update({ vehicleId: v.id })}
            >
              <Text variant="h3">
                {v.brand} {v.model}
              </Text>
              <Text color="secondary">
                {formatPlate(v.plateNumber)} · {vehicleTypeLabel[v.type]}
              </Text>
            </Card>
          ))
        }
      </QueryState>
      <Button
        label="Add another vehicle"
        variant="ghost"
        onPress={() => navigation.navigate('AddVehicle')}
      />
    </Screen>
  );
}
