import { space } from '@garage/ui-tokens';
import { Bell, Languages, Moon, Shield, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Button, Chip, ListRow, Screen, Text, useToast } from '../../../../components/ui';
import { type SchemeOverride, useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';

const LANGUAGES = ['English', 'ગુજરાતી', 'हिन्दी'];

export function SettingsScreen() {
  const signOut = useAuthStore((s) => s.signOut);
  const { colors, override, setOverride } = useTheme();
  const toast = useToast();
  const [push, setPush] = useState(true);
  const [sms, setSms] = useState(true);
  const [language, setLanguage] = useState('English');

  const themes: { value: SchemeOverride; label: string }[] = [
    { value: null, label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  return (
    <Screen testID="screen-Settings">
      <Text variant="overline" color="secondary">
        Notifications
      </Text>
      <ListRow
        icon={Bell}
        title="Push notifications"
        subtitle="Job updates and offers"
        right={
          <Switch
            value={push}
            onValueChange={setPush}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        }
      />
      <ListRow
        icon={Bell}
        title="SMS updates"
        subtitle="When your mechanic is assigned or arrives"
        right={
          <Switch
            value={sms}
            onValueChange={setSms}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        }
      />
      <Text variant="overline" color="secondary">
        Appearance
      </Text>
      <View style={styles.chips}>
        <Moon size={20} color={colors.textSecondary} />
        {themes.map((t) => (
          <Chip
            key={t.label}
            label={t.label}
            selected={override === t.value}
            onPress={() => setOverride(t.value)}
          />
        ))}
      </View>
      <Text variant="overline" color="secondary">
        Language
      </Text>
      <View style={styles.chips}>
        <Languages size={20} color={colors.textSecondary} />
        {LANGUAGES.map((l) => (
          <Chip
            key={l}
            label={l}
            selected={language === l}
            onPress={() => {
              setLanguage(l);
              if (l !== 'English') toast.show('Translations arrive later; showing English for now');
            }}
          />
        ))}
      </View>
      <ListRow
        icon={Shield}
        title="Privacy policy"
        onPress={() => toast.show('Opens garage.app/privacy')}
      />
      <Button
        testID="settings-logout"
        label="Log out"
        icon={LogOut}
        variant="dangerSoft"
        onPress={signOut}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
});
