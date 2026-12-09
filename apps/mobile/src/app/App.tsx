import { NavigationContainer } from '@react-navigation/native';
import { useMemo } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../components/ui';
import { ThemeProvider, useTheme } from '../theme';
import { RootNavigator } from './navigation/RootNavigator';
import { navigationTheme } from './navigation/theme';

function ThemedApp() {
  const { scheme } = useTheme();
  const theme = useMemo(() => navigationTheme(scheme), [scheme]);
  return (
    <ToastProvider>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <NavigationContainer theme={theme}>
        <RootNavigator />
      </NavigationContainer>
    </ToastProvider>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
