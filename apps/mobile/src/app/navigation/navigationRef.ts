import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/** Navigate from outside components (push notifications later, tests now). */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
