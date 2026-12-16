import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { componentSize, fonts, radius, space, type SemanticColors } from '@garage/ui-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { shadow } from '../../theme';

/** Floating black pill tab bar; the active tab glows lime. */
export function floatingTabBar(
  colors: SemanticColors,
  insets: EdgeInsets,
): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.tabActive,
    tabBarInactiveTintColor: colors.tabInactive,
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
