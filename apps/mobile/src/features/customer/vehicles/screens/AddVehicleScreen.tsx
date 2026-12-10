import type { FuelType, VehicleType } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { plateSchema } from '@garage/validation';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useLayoutEffect, useState } from 'react';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useAddVehicle, useUpdateVehicle, useVehicles } from '../api';
import { fuelLabel, vehicleTypeLabel } from '../labels';

/** Add a vehicle, or edit one when opened with { vehicleId }. */
export function AddVehicleScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<CustomerStackParamList, 'AddVehicle'>>();
  const existing = useVehicles().data?.find((v) => v.id === params?.vehicleId);
  const add = useAddVehicle();
  const update = useUpdateVehicle();
  const toast = useToast();
  const [type, setType] = useState<VehicleType>(existing?.type ?? '2W');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [fuel, setFuel] = useState<FuelType>(existing?.fuel ?? 'petrol');
  const [plate, setPlate] = useState(existing?.plateNumber ?? '');
  const [isDefault, setIsDefault] = useState(existing?.isDefault ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useLayoutEffect(() => {
    if (existing) navigation.setOptions({ title: 'Edit vehicle' });
  }, [existing, navigation]);

  const save = () => {
    const parsedPlate = plateSchema.safeParse(plate);
    const next: Record<string, string> = {};
    if (!brand.trim()) next.brand = 'Enter the brand';
    if (!model.trim()) next.model = 'Enter the model';
    if (!parsedPlate.success) next.plate = 'Enter a plate like GJ 05 AB 1234';
    setErrors(next);
    if (Object.keys(next).length || !parsedPlate.success) return;
    const fields = {
      type,
      brand: brand.trim(),
      model: model.trim(),
      fuel,
      plateNumber: parsedPlate.data,
    };
    const done = {
      onSuccess: () => {
        toast.show(existing ? 'Vehicle updated' : 'Vehicle added', 'success');
        navigation.goBack();
      },
      onError: (e: Error) => toast.show(e.message, 'danger'),
    };
    if (existing) {
      update.mutate(
        {
          id: existing.id,
          patch: { ...fields, ...(isDefault && !existing.isDefault ? { isDefault: true } : {}) },
        },
        done,
      );
    } else {
      add.mutate({ ...fields, year: null, isDefault }, done);
    }
  };

  return (
    <Screen
      testID="screen-AddVehicle"
      footer={
        <Button
          testID="vehicle-save"
          label={existing ? 'Save changes' : 'Save vehicle'}
          loading={add.isPending || update.isPending}
          onPress={save}
        />
      }
    >
      <Text variant="label" color="secondary">
        Type
      </Text>
      <View style={styles.chips}>
        {(Object.keys(vehicleTypeLabel) as VehicleType[]).map((t) => (
          <Chip
            key={t}
            label={vehicleTypeLabel[t]}
            selected={type === t}
            onPress={() => setType(t)}
            testID={`vehicle-type-${t}`}
          />
        ))}
      </View>
      <Input
        testID="vehicle-brand"
        label="Brand"
        placeholder="Honda"
        value={brand}
        onChangeText={setBrand}
        error={errors.brand}
      />
      <Input
        testID="vehicle-model"
        label="Model"
        placeholder="Activa 6G"
        value={model}
        onChangeText={setModel}
        error={errors.model}
      />
      <Text variant="label" color="secondary">
        Fuel
      </Text>
      <View style={styles.chips}>
        {(Object.keys(fuelLabel) as FuelType[]).map((f) => (
          <Chip key={f} label={fuelLabel[f]} selected={fuel === f} onPress={() => setFuel(f)} />
        ))}
      </View>
      <Input
        testID="vehicle-plate"
        label="Number plate"
        placeholder="GJ 05 AB 1234"
        autoCapitalize="characters"
        value={plate}
        onChangeText={setPlate}
        error={errors.plate}
      />
      {existing?.isDefault ? null : (
        <Chip
          testID="vehicle-default"
          label="Make this my default vehicle"
          selected={isDefault}
          onPress={() => setIsDefault(!isDefault)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
