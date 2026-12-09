import type { Vehicle } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bike, Car, Truck } from 'lucide-react-native';
import { View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import {
  Button,
  ListRow,
  QueryState,
  Screen,
  StatusPill,
  useToast,
} from '../../../../components/ui';
import { useDeleteVehicle, useSetDefaultVehicle, useVehicles } from '../api';
import { formatPlate, vehicleTypeLabel } from '../labels';

export const vehicleIcon = (v: Pick<Vehicle, 'type'>) =>
  v.type === '2W' ? Bike : v.type === '4W' ? Car : Truck;

export function VehiclesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const vehicles = useVehicles();
  const setDefault = useSetDefaultVehicle();
  const remove = useDeleteVehicle();
  const toast = useToast();

  return (
    <Screen
      testID="screen-Vehicles"
      footer={
        <Button
          testID="vehicles-add"
          label="Add vehicle"
          onPress={() => navigation.navigate('AddVehicle')}
        />
      }
    >
      <QueryState
        query={vehicles}
        testID="vehicles"
        empty={{
          icon: Car,
          title: 'No vehicles yet',
          body: 'Add your bike or car so mechanics bring the right tools.',
          actionLabel: 'Add vehicle',
          onAction: () => navigation.navigate('AddVehicle'),
        }}
      >
        {(list) =>
          list.map((v) => (
            <View key={v.id} style={{ gap: space[2] }}>
              <ListRow
                testID={`vehicle-${v.id}`}
                icon={vehicleIcon(v)}
                title={`${v.brand} ${v.model}`}
                subtitle={`${formatPlate(v.plateNumber)} · ${vehicleTypeLabel[v.type]}`}
                right={v.isDefault ? <StatusPill tone="completed" label="Default" /> : undefined}
                onPress={
                  v.isDefault
                    ? undefined
                    : () =>
                        setDefault.mutate(v.id, {
                          onSuccess: () => toast.show(`${v.model} is now your default`, 'success'),
                        })
                }
              />
              {!v.isDefault ? (
                <Button
                  label="Remove"
                  variant="ghost"
                  block={false}
                  onPress={() =>
                    remove.mutate(v.id, { onSuccess: () => toast.show('Vehicle removed') })
                  }
                />
              ) : null}
            </View>
          ))
        }
      </QueryState>
    </Screen>
  );
}
