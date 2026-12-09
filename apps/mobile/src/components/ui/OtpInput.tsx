import { componentSize, radius, space } from '@garage/ui-tokens';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTheme } from '../../theme';
import { Text } from './Text';

export interface OtpInputProps {
  length?: 4 | 6;
  value: string;
  onChange: (value: string) => void;
  /** Called once all boxes are filled. */
  onComplete?: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
  testID?: string;
}

/**
 * One hidden TextInput drives the boxes, so typing auto-advances and paste / SMS autofill
 * (Android `sms-otp`, iOS `oneTimeCode`) fill every box at once.
 */
export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  error,
  autoFocus,
  testID,
}: OtpInputProps) {
  const { colors } = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  const handleChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, length);
    onChange(digits);
    if (digits.length === length) onComplete?.(digits);
  };

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={styles.row}
        onPress={() => input.current?.focus()}
        accessibilityLabel={`${length} digit code`}
      >
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(value.length, length - 1);
          const borderColor = error ? colors.danger : active ? colors.focus : colors.border;
          return (
            <View
              key={i}
              style={[
                styles.box,
                {
                  borderColor,
                  backgroundColor: active && !error ? colors.focusFill : colors.bgCard,
                },
              ]}
            >
              <Text variant="h2" tabular>
                {value[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={input}
        testID={testID}
        value={value}
        onChangeText={handleChange}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={styles.hidden}
      />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space[2] },
  row: { flexDirection: 'row', gap: space[2], justifyContent: 'center' },
  box: {
    flex: 1,
    maxWidth: componentSize.otpBox.width,
    height: componentSize.otpBox.height,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
