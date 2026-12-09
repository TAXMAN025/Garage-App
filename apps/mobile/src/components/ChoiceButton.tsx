import { space } from '@garage/ui-tokens';
import { StyleSheet } from 'react-native';
import { Card, Text } from './ui';

interface Props {
  label: string;
  description?: string;
  onPress: () => void;
  testID?: string;
}

/** Tappable option card with a title and an optional description (role picker, dev switch). */
export function ChoiceButton({ label, description, onPress, testID }: Props) {
  return (
    <Card testID={testID} onPress={onPress} style={styles.card}>
      <Text variant="h3">{label}</Text>
      {description ? <Text color="secondary">{description}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: space[1] } });
