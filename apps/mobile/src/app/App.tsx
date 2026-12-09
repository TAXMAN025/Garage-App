import { NavigationContainer } from '@react-navigation/native';
import { useMemo } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../components/ui';
import { DevMenu } from '../features/dev/DevMenu';
import { ThemeProvider, useTheme } from '../theme';
import { navigationRef } from './navigation/navigationRef';
import { RootNavigator } from './navigation/RootNavigator';
import { navigationTheme } from './navigation/theme';
import { QueryProvider } from './providers/QueryProvider';

function ThemedApp() {
  const { scheme } = useTheme();
  const theme = useMemo(() => navigationTheme(scheme), [scheme]);
  return (
    <ToastProvider>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <NavigationContainer ref={navigationRef} theme={theme}>
        <RootNavigator />
        <DevMenu />
      </NavigationContainer>
    </ToastProvider>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <ThemeProvider>
          <ThemedApp />
        </ThemeProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}

export default App;
