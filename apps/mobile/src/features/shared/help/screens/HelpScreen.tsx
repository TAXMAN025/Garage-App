import { space } from '@garage/ui-tokens';
import { ChevronDown, ChevronUp, MessageSquare, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';

const FAQS: Record<'customer' | 'mechanic', { q: string; a: string }[]> = {
  customer: [
    {
      q: 'How is the price decided?',
      a: 'You see a visit fee and a labour range before booking. If the mechanic finds more work, they send a revised quote and nothing starts until you approve it.',
    },
    {
      q: 'What is the start code?',
      a: 'A 4-digit code shown in your app. Share it only when the mechanic is with you; it confirms they arrived and starts the job.',
    },
    {
      q: 'Can I cancel?',
      a: 'Yes. Cancelling before the mechanic arrives is free. After they arrive, the visit fee applies.',
    },
    {
      q: 'When do I pay?',
      a: 'After the work is done, by UPI, card, net banking, wallet or cash.',
    },
  ],
  mechanic: [
    {
      q: 'When do I get paid?',
      a: 'Online payments are paid out weekly to your bank. Commission on cash jobs is adjusted in the payout.',
    },
    {
      q: 'Why was my document rejected?',
      a: 'The reason is shown on the Documents screen. Upload a clearer photo and it goes back for review.',
    },
    {
      q: 'How do offers work?',
      a: 'When you are online, nearby jobs that match your skills pop up for 45 seconds. Accept to take the job.',
    },
  ],
};
const CATEGORIES = ['Payment', 'Quote dispute', 'Safety', 'Refund', 'Other'];

export function HelpScreen() {
  const role = useAuthStore((s) => s.session?.role ?? 'customer');
  const { colors } = useTheme();
  const toast = useToast();
  const [open, setOpen] = useState<number | null>(0);
  const [category, setCategory] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const submit = () => {
    if (!category || message.trim().length < 10)
      return toast.show('Pick a topic and describe the issue', 'warning');
    // Mock: POST /v1/support/tickets
    toast.show('Ticket raised. We reply within 2 hours.', 'success');
    setCategory(null);
    setMessage('');
  };

  return (
    <Screen testID="screen-Help">
      <View style={styles.row}>
        <Button
          label="Call support"
          icon={Phone}
          block={false}
          onPress={() => void Linking.openURL('tel:+912612000000')}
          style={styles.flex}
        />
        <Button
          label="WhatsApp"
          icon={MessageSquare}
          variant="secondary"
          block={false}
          onPress={() => void Linking.openURL('https://wa.me/912612000000')}
          style={styles.flex}
        />
      </View>
      <Text variant="h2">Common questions</Text>
      {FAQS[role].map((f, i) => (
        <Card key={f.q}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open === i }}
            onPress={() => setOpen(open === i ? null : i)}
            style={styles.q}
          >
            <Text variant="bodyStrong" style={styles.flex}>
              {f.q}
            </Text>
            {open === i ? (
              <ChevronUp size={20} color={colors.textSecondary} />
            ) : (
              <ChevronDown size={20} color={colors.textSecondary} />
            )}
          </Pressable>
          {open === i ? <Text color="secondary">{f.a}</Text> : null}
        </Card>
      ))}
      <Text variant="h2">Raise a ticket</Text>
      <View style={styles.chips}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <Input
        testID="help-message"
        label="What happened?"
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={1000}
      />
      <Button testID="help-submit" label="Submit ticket" variant="secondary" onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: space[2] },
  q: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 32 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
