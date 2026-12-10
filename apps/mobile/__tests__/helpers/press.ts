import { fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * Find a control and press it once it is enabled. Many buttons stay disabled until their data has
 * loaded; pressing earlier is silently ignored, which made journey tests flaky under load.
 */
export async function press(testID: string, timeout = 3000): Promise<void> {
  await screen.findByTestId(testID, {}, { timeout });
  await waitFor(
    () => {
      const state = screen.getByTestId(testID).props.accessibilityState as
        { disabled?: boolean } | undefined;
      expect(state?.disabled).not.toBe(true);
    },
    { timeout },
  );
  await fireEvent.press(screen.getByTestId(testID));
}
