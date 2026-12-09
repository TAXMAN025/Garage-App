import { elevation } from '@garage/ui-tokens';
import type { ViewStyle } from 'react-native';

export function shadow(level: keyof typeof elevation, color: string): ViewStyle {
  const e = elevation[level];
  return {
    shadowColor: color,
    shadowOpacity: e.shadowOpacity,
    shadowOffset: { width: 0, height: e.offsetY },
    shadowRadius: e.blur / 2,
    elevation: e.androidElevation,
  };
}
