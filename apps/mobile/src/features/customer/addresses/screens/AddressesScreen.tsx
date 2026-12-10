import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Briefcase, House, MapPin } from 'lucide-react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { space } from '@garage/ui-tokens';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, ListRow, QueryState, Screen, useToast } from '../../../../components/ui';
import { useAddresses, useDeleteAddress } from '../api';

export const addressIcon = (label: string | null) =>
  label?.toLowerCase() === 'home' ? House : label?.toLowerCase() === 'work' ? Briefcase : MapPin;

export function AddressesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const addresses = useAddresses();
  const remove = useDeleteAddress();
  const toast = useToast();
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
            <View key={a.id} style={styles.item}>
              <ListRow
                testID={`address-${a.id}`}
                icon={addressIcon(a.label)}
                title={a.label ?? 'Saved place'}
                subtitle={a.addressLine}
                onPress={() => navigation.navigate('AddAddress', { addressId: a.id })}
              />
              <Button
                testID={`address-remove-${a.id}`}
                label="Remove"
                variant="ghost"
                block={false}
                onPress={() =>
                  Alert.alert('Remove address?', a.addressLine, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () =>
                        remove.mutate(a.id, {
                          onSuccess: () => toast.show('Address removed'),
                          onError: (e) => toast.show(e.message, 'danger'),
                        }),
                    },
                  ])
                }
              />
            </View>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ item: { gap: space[2] } });
