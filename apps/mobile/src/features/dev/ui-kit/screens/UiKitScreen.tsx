import { JobStatus } from '@garage/shared-types';
import { fonts, layout, space, typography, type TypographyVariant } from '@garage/ui-tokens';
import { Phone, Wrench } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Input,
  OtpInput,
  Skeleton,
  StatusPill,
  Text,
  useToast,
} from '../../../../components/ui';
import { EtaGauge } from '../../../../components/EtaGauge';
import { JobProgressGauge } from '../../../../components/JobProgressGauge';
import { MechanicCard } from '../../../../components/MechanicCard';
import { NumberPlate } from '../../../../components/NumberPlate';
import { ProCard } from '../../../../components/ProCard';
import { SlideToConfirm } from '../../../../components/SlideToConfirm';
import { WaitChecklist } from '../../../../components/WaitChecklist';
import { StartCodeCard } from '../../../customer/tracking/StartCodeCard';
import { type SchemeOverride, useTheme } from '../../../../theme';

/** Sample mechanic for the gallery only (dev screen, never shown to customers). */
const sampleMechanic = {
  id: 'ui-kit',
  name: 'Sample Mechanic',
  avatarUrl: null,
  ratingAvg: 4.8,
  ratingCount: 42,
  jobsCompleted: 120,
  vehicleNumber: 'GJ05KM4821',
  maskedPhone: '+91 90000 00000',
};

const schemes: { value: SchemeOverride; label: string }[] = [
  { value: null, label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="overline" color="secondary">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Dev-only gallery of src/components/ui in the current colour scheme. */
export function UiKitScreen() {
  const { colors, scheme, override, setOverride } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [otp, setOtp] = useState('');
  const [phone, setPhone] = useState('');
  const [sheet, setSheet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [eta, setEta] = useState(9);

  return (
    <ScrollView
      testID="screen-ui-kit"
      style={{ backgroundColor: colors.bgScreen }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space[8] }]}
    >
      <Section title="Direction C · signature pieces">
        <NumberPlate plate="GJ05AB1234" size="sm" />
        <NumberPlate plate="GJ05KM4821" />
        <StartCodeCard code="4827" />
        <EtaGauge minutes={eta} progress={(9 - eta) / 8} caption="Sample gauge" />
        <View style={styles.row}>
          <Button label="Closer" block={false} onPress={() => setEta((e) => Math.max(1, e - 1))} />
          <Button label="Reset" variant="secondary" block={false} onPress={() => setEta(9)} />
        </View>
        <JobProgressGauge status={JobStatus.Accepted} />
        <WaitChecklist />
        <ProCard mechanic={sampleMechanic} onCall={() => toast.show('Call')} />
        <MechanicCard
          mechanic={sampleMechanic}
          note="Start code 4827"
          onCall={() => toast.show('Call')}
        />
        <SlideToConfirm
          label="Slide to get help"
          tone="light"
          onConfirm={() => toast.show('Confirmed', 'success')}
        />
        <SlideToConfirm
          label="Slide to approve ₹609"
          doneLabel="Approved · work starts"
          onConfirm={() => toast.show('Approved', 'success')}
        />
      </Section>
      <Section title={`Theme · ${scheme}`}>
        <View style={styles.row}>
          {schemes.map((s) => (
            <Button
              key={s.label}
              testID={`ui-kit-scheme-${s.label.toLowerCase()}`}
              label={s.label}
              variant={override === s.value ? 'primary' : 'secondary'}
              block={false}
              onPress={() => setOverride(s.value)}
            />
          ))}
        </View>
      </Section>

      <Section title="Typography">
        {(Object.keys(typography) as TypographyVariant[]).map((v) => (
          <Text key={v} variant={v}>
            {v} · {fonts[typography[v].font]}
          </Text>
        ))}
        <Text variant="display" tabular>
          ₹1,250
        </Text>
        <Text color="secondary">Secondary text</Text>
      </Section>

      <Section title="Buttons">
        <Button label="Primary" onPress={() => toast.show('Primary pressed')} />
        <Button label="Secondary" variant="secondary" />
        <Button label="Ghost" variant="ghost" />
        <Button label="Cancel job" variant="danger" />
        <Button label="With icon" icon={Phone} variant="secondary" />
        <Button label="Disabled" disabled />
        <Button
          label="Loading"
          loading={loading}
          onPress={() => {
            setLoading(true);
            setTimeout(() => setLoading(false), 1500);
          }}
        />
      </Section>

      <Section title="Inputs">
        <Input
          label="Mobile number"
          placeholder="98765 43210"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          hint="We'll send a 6-digit code"
        />
        <Input label="Vehicle plate" placeholder="GJ 05 AB 1234" error="Enter a valid plate" />
        <Input label="Disabled" value="Surat" editable={false} />
      </Section>

      <Section title="OTP input">
        <OtpInput
          value={otp}
          onChange={setOtp}
          onComplete={(c) => toast.show(`Code ${c}`, 'success')}
        />
        <OtpInput
          length={4}
          value="12"
          onChange={() => undefined}
          error="Wrong code, 4 tries left"
        />
      </Section>

      <Section title="Cards">
        <Card>
          <Text variant="h3">Default card</Text>
          <Text color="secondary">White surface with card elevation.</Text>
        </Card>
        <Card variant="tint">
          <Text variant="bodyStrong">Tint card · info banner surface</Text>
        </Card>
        <Card variant="selected" onPress={() => toast.show('Card pressed')}>
          <Text variant="bodyStrong">Selected card (pressable)</Text>
        </Card>
      </Section>

      <Section title="Status pills">
        <View style={styles.wrap}>
          {Object.values(JobStatus).map((s) => (
            <StatusPill key={s} status={s} />
          ))}
        </View>
      </Section>

      <Section title="Skeleton">
        <Card>
          <View style={styles.skeleton}>
            <Skeleton width={56} height={56} radius={28} />
            <View style={styles.skeletonLines}>
              <Skeleton width="70%" />
              <Skeleton width="40%" height={12} />
            </View>
          </View>
        </Card>
      </Section>

      <Section title="Empty state">
        <Card>
          <EmptyState
            icon={Wrench}
            title="No bookings yet"
            body="When you book a mechanic, it shows up here."
            actionLabel="Book now"
            onAction={() => toast.show('Book now')}
          />
        </Card>
      </Section>

      <Section title="Toast">
        <View style={styles.row}>
          {(['info', 'success', 'warning', 'danger'] as const).map((t) => (
            <Button
              key={t}
              label={t}
              variant="secondary"
              block={false}
              onPress={() => toast.show(`This is a ${t} toast`, t)}
            />
          ))}
        </View>
      </Section>

      <Section title="Bottom sheet">
        <Button label="Open sheet" variant="secondary" onPress={() => setSheet(true)} />
      </Section>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Revised quote">
        <View style={styles.line}>
          <Text>Visit fee</Text>
          <Text tabular>₹199</Text>
        </View>
        <View style={styles.line}>
          <Text>Battery terminal clamp</Text>
          <Text tabular>₹350</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Text variant="display" tabular>
          ₹549
        </Text>
        <Button label="Approve" onPress={() => setSheet(false)} />
        <Button label="Reject" variant="secondary" onPress={() => setSheet(false)} />
      </BottomSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: space[6] },
  section: { gap: space[3] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  skeleton: { flexDirection: 'row', gap: space[3], alignItems: 'center' },
  skeletonLines: { flex: 1, gap: space[2] },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  divider: { height: StyleSheet.hairlineWidth },
});
