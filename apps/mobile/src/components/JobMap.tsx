import type { GeoPoint } from '@garage/shared-types';
import { colors as palette, radius } from '@garage/ui-tokens';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';

interface Props {
  pickup: GeoPoint;
  mechanic?: GeoPoint | null;
  /** Lets the user drag the pickup pin (add address, booking location). */
  onPickupChange?: (point: GeoPoint) => void;
  height?: number;
  style?: ViewStyle;
}

const delta = { latitudeDelta: 0.03, longitudeDelta: 0.03 };
const toLatLng = (p: GeoPoint) => ({ latitude: p.lat, longitude: p.lng });

/**
 * Google map: customer pin blue-600, mechanic marker blue-900, route line blue-500 width 5.
 * Needs GOOGLE_MAPS_API_KEY in apps/mobile/.env; without it the tiles are blank.
 */
export function JobMap({ pickup, mechanic, onPickupChange, height = 240, style }: Props) {
  return (
    <View testID="job-map" style={[styles.wrap, { height }, style]}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...toLatLng(pickup), ...delta }}
        toolbarEnabled={false}
      >
        <Marker
          coordinate={toLatLng(pickup)}
          pinColor={palette.blue[600]}
          title="Pickup"
          draggable={!!onPickupChange}
          onDragEnd={(e) =>
            onPickupChange?.({
              lat: e.nativeEvent.coordinate.latitude,
              lng: e.nativeEvent.coordinate.longitude,
            })
          }
        />
        {mechanic ? (
          <>
            <Marker coordinate={toLatLng(mechanic)} pinColor={palette.blue[900]} title="Mechanic" />
            <Polyline
              coordinates={[toLatLng(mechanic), toLatLng(pickup)]}
              strokeColor={palette.blue[500]}
              strokeWidth={5}
            />
          </>
        ) : null}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { borderRadius: radius.md, overflow: 'hidden' } });
