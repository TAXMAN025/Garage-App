import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { componentSize, fonts, radius, space, type SemanticColors } from '@garage/ui-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { shadow } from '../../theme';

/** Floating, rounded tab bar that sits above the screen with a soft shadow. */
export function floatingTabBar(
  colors: SemanticColors,
  insets: EdgeInsets,
): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
    tabBarItemStyle: { paddingVertical: space[2] },
    tabBarStyle: {
      height: componentSize.tabBarHeight,
      marginHorizontal: space[4],
      marginBottom: insets.bottom + space[2],
      paddingBottom: 0,
      borderRadius: radius.xl,
      borderTopWidth: 0,
      backgroundColor: colors.tabBar,
      ...shadow('float', colors.shadow),
    },
    sceneStyle: { backgroundColor: colors.bgScreen },
  };
}
