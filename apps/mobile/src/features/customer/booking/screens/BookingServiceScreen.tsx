import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { ServiceGrid, ServiceTile } from '../../../../components/ServiceTile';
import { StepHeader } from '../../../../components/StepHeader';
import { QueryState, Screen } from '../../../../components/ui';
import { useServices } from '../../catalogue/api';
import { usePhoneGate } from '../usePhoneGate';
import { useBookingStore } from '../store';

export function BookingServiceScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const phoneGate = usePhoneGate();
  const services = useServices();
  const selected = useBookingStore((s) => s.serviceId);
  const update = useBookingStore((s) => s.update);
  return (
    <Screen testID="screen-BookingService">
      <StepHeader step={1} total={6} title="Choose a service" />
      <QueryState query={services} testID="services">
        {(list) => (
          <ServiceGrid>
            {list.map((s) => (
              <ServiceTile
                key={s.id}
                service={s}
                selected={s.id === selected}
                onPress={() =>
                  phoneGate(() => {
                    update({ serviceId: s.id, answers: {} });
                    navigation.navigate('BookingVehicle', { serviceId: s.id });
                  })
                }
              />
            ))}
          </ServiceGrid>
        )}
      </QueryState>
    </Screen>
  );
}
