import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Briefcase, House, MapPin } from 'lucide-react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { Button, ListRow, QueryState, Screen } from '../../../../components/ui';
import { useAddresses } from '../api';

export const addressIcon = (label: string | null) =>
  label?.toLowerCase() === 'home' ? House : label?.toLowerCase() === 'work' ? Briefcase : MapPin;

export function AddressesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const addresses = useAddresses();
  return (
    <Screen
      testID="screen-Addresses"
      footer={
        <Button
          testID="addresses-add"
          label="Add address"
          onPress={() => navigation.navigate('AddAddress')}
        />
      }
    >
      <QueryState
        query={addresses}
        testID="addresses"
        empty={{
          icon: MapPin,
          title: 'No saved addresses',
          body: 'Save home or work to book faster.',
          actionLabel: 'Add address',
          onAction: () => navigation.navigate('AddAddress'),
        }}
      >
        {(list) =>
          list.map((a) => (
            <ListRow
              key={a.id}
              icon={addressIcon(a.label)}
              title={a.label ?? 'Saved place'}
              subtitle={a.addressLine}
            />
          ))
        }
      </QueryState>
    </Screen>
  );
}
