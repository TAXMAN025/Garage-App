import { componentSize, iconSize, radius, space } from '@garage/ui-tokens';
import type { LucideIcon } from 'lucide-react-native';
import { type ComponentRef, type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { textStyle, useTheme } from '../../theme';
import { Text } from './Text';

export interface InputProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: LucideIcon;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function Input({
  label,
  hint,
  error,
  icon: Icon,
  onFocus,
  onBlur,
  editable = true,
  ref,
  ...rest
}: InputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.focus : colors.border;
  const backgroundColor = focused && !error ? colors.focusFill : colors.bgCard;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text variant="label" color="secondary">
          {label}
        </Text>
      ) : null}
      <View style={[styles.field, { borderColor, backgroundColor }, !editable && styles.disabled]}>
        {Icon ? <Icon size={iconSize.inline} color={colors.textSecondary} /> : null}
        <TextInput
          ref={ref}
          {...rest}
          editable={editable}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={colors.textSecondary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, textStyle('body'), { color: colors.textPrimary }]}
        />
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="secondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space[1] },
  field: {
    height: componentSize.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  input: { flex: 1, paddingVertical: 0 },
  disabled: { opacity: 0.6 },
});
