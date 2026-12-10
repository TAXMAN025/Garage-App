import { componentSize, radius } from '@garage/ui-tokens';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { Text } from './Text';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export function Avatar({
  name,
  uri,
  size = componentSize.avatar,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: radius.full };
  if (uri) return <Image source={{ uri }} style={box} accessibilityIgnoresInvertColors />;
  return (
    <View style={[box, styles.center, { backgroundColor: colors.accentBg }]}>
      <Text variant={size >= 56 ? 'h3' : 'label'} color="primary">
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
