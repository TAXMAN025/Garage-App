import type { FuelType, VehicleType } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useAddVehicle } from '../api';
import { fuelLabel, vehicleTypeLabel } from '../labels';

const PLATE = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/;

export function AddVehicleScreen() {
  const navigation = useNavigation();
  const add = useAddVehicle();
  const toast = useToast();
  const [type, setType] = useState<VehicleType>('2W');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [fuel, setFuel] = useState<FuelType>('petrol');
  const [plate, setPlate] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = () => {
    const plateNumber = plate.replace(/\s/g, '').toUpperCase();
    const next: Record<string, string> = {};
    if (!brand.trim()) next.brand = 'Enter the brand';
    if (!model.trim()) next.model = 'Enter the model';
    if (!PLATE.test(plateNumber)) next.plate = 'Enter a plate like GJ 05 AB 1234';
    setErrors(next);
    if (Object.keys(next).length) return;
    add.mutate(
      { type, brand: brand.trim(), model: model.trim(), fuel, year: null, plateNumber, isDefault },
      {
        onSuccess: () => {
          toast.show('Vehicle added', 'success');
          navigation.goBack();
        },
        onError: (e) => toast.show(e.message, 'danger'),
      },
    );
  };

  return (
    <Screen
      testID="screen-AddVehicle"
      footer={
        <Button testID="vehicle-save" label="Save vehicle" loading={add.isPending} onPress={save} />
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
      <Chip
        label="Make this my default vehicle"
        selected={isDefault}
        onPress={() => setIsDefault(!isDefault)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
