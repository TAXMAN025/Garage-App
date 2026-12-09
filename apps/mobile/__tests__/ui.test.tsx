import { JobStatus } from '@garage/shared-types';
import { fonts, semanticColors } from '@garage/ui-tokens';
import { NavigationContainer } from '@react-navigation/native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { type ReactNode, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, OtpInput, StatusPill, Text, ToastProvider } from '../src/components/ui';
import { UiKitScreen } from '../src/features/dev/ui-kit/screens/UiKitScreen';
import { ThemeProvider } from '../src/theme';

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const flat = (style: unknown) => StyleSheet.flatten(style as never) ?? {};

describe('Text', () => {
  it('uses Karla from tokens and tabular digits for money', async () => {
    await render(
      <Providers>
        <Text variant="display" tabular>
          ₹1,250
        </Text>
      </Providers>,
    );
    const style = flat(screen.getByText('₹1,250').props.style);
    expect(style.fontFamily).toBe(fonts.bold);
    expect(style.fontSize).toBe(32);
    expect(style.fontVariant).toEqual(['tabular-nums']);
    expect(style.fontWeight).toBeUndefined();
  });
});

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(
      <Providers>
        <Button label="Book" onPress={onPress} />
      </Providers>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Book' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores presses while disabled or loading', async () => {
    const onPress = jest.fn();
    await render(
      <Providers>
        <Button label="Disabled" disabled onPress={onPress} />
        <Button label="Loading" loading onPress={onPress} />
      </Providers>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Disabled' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Loading' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('OtpInput', () => {
  function Harness({ onComplete }: { onComplete: (v: string) => void }) {
    const [value, setValue] = useState('');
    return <OtpInput testID="otp" value={value} onChange={setValue} onComplete={onComplete} />;
  }

  it('keeps digits only, caps at length and reports completion', async () => {
    const onComplete = jest.fn();
    await render(
      <Providers>
        <Harness onComplete={onComplete} />
      </Providers>,
    );
    await fireEvent.changeText(screen.getByTestId('otp'), '12a3-45678');
    expect(screen.getByTestId('otp').props.value).toBe('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
    expect(screen.getByText('6')).toBeTruthy();
  });
});

describe('StatusPill', () => {
  it('labels every job status', async () => {
    await render(
      <Providers>
        {Object.values(JobStatus).map((s) => (
          <StatusPill key={s} status={s} testID={`pill-${s}`} />
        ))}
      </Providers>,
    );
    expect(screen.getByText('Quote pending')).toBeTruthy();
    expect(screen.getByText('Searching')).toBeTruthy();
    expect(screen.getAllByTestId(/^pill-/)).toHaveLength(Object.values(JobStatus).length);
  });
});

describe('UiKitScreen', () => {
  it.each(['light', 'dark'] as const)('renders in %s mode', async (scheme) => {
    await render(
      <Providers>
        <NavigationContainer>
          <UiKitScreen />
        </NavigationContainer>
      </Providers>,
    );
    await fireEvent.press(screen.getByTestId(`ui-kit-scheme-${scheme}`));
    expect(screen.getByText(`Theme · ${scheme}`)).toBeTruthy();
    const bg = flat(screen.getByTestId('screen-ui-kit').props.style).backgroundColor;
    expect(bg).toBe(semanticColors[scheme].bgScreen);
  });
});
