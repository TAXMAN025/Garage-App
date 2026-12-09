import { type VehicleType } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Camera, CircleCheck, FileUp, Landmark, MapPin, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { MechanicOnboardingParamList } from '../../../../app/navigation/types';
import { Button, Card, Chip, Input, QueryState, Text, useToast } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { vehicleTypeLabel } from '../../../customer/vehicles/labels';
import { useCatalogueOptions } from '../../profile/api';
import { KycStep } from '../KycStep';
import { docLabel, type KycDocType, REQUIRED_DOCS, useKycStore } from '../store';

type Nav = NativeStackNavigationProp<MechanicOnboardingParamList>;
const useNav = () => useNavigation<Nav>();

async function pickImage(source: 'camera' | 'library'): Promise<string | null> {
  const opts = {
    mediaType: 'photo' as const,
    quality: 0.8 as const,
    maxWidth: 2000,
    maxHeight: 2000,
  };
  const res =
    source === 'camera'
      ? await launchCamera({ ...opts, cameraType: 'front' })
      : await launchImageLibrary(opts);
  return res.assets?.[0]?.uri ?? null;
}

// ── 1. Info ──────────────────────────────────────────────────────────────────
export function KycInfoScreen() {
  const navigation = useNav();
  const { name, homeArea, photoUri, update } = useKycStore();
  const sessionName = useAuthStore((s) => s.session?.name ?? '');
  const { colors } = useTheme();
  const displayName = name || sessionName;

  return (
    <KycStep
      testID="screen-KycInfo"
      step={1}
      title="Your details"
      canNext={displayName.trim().length >= 2 && homeArea.trim().length >= 3}
      onNext={() => {
        if (!name) update({ name: sessionName });
        navigation.navigate('KycSkills');
      }}
    >
      <View style={styles.photoRow}>
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={[styles.avatar, { backgroundColor: colors.skeleton }]}
            accessibilityLabel="Profile photo"
          />
        ) : (
          <View style={[styles.avatar, styles.center, { backgroundColor: colors.bgTint }]}>
            <UserRound size={32} color={colors.primary} />
          </View>
        )}
        <Button
          label={photoUri ? 'Change photo' : 'Add profile photo'}
          icon={Camera}
          variant="secondary"
          block={false}
          onPress={async () => {
            const uri = await pickImage('library');
            if (uri) update({ photoUri: uri });
          }}
        />
      </View>
      <Input
        testID="kyc-name"
        label="Full name (as on ID)"
        icon={UserRound}
        value={displayName}
        onChangeText={(t) => update({ name: t })}
      />
      <Input
        testID="kyc-area"
        label="Home area in Surat"
        icon={MapPin}
        placeholder="Adajan, Vesu, Varachha…"
        value={homeArea}
        onChangeText={(t) => update({ homeArea: t })}
        hint="We send you jobs near this area first."
      />
    </KycStep>
  );
}

// ── 2. Skills ────────────────────────────────────────────────────────────────
export function KycSkillsScreen() {
  const navigation = useNav();
  const options = useCatalogueOptions();
  const { skillIds, toggle } = useKycStore();
  return (
    <KycStep
      testID="screen-KycSkills"
      step={2}
      title="What can you fix?"
      canNext={skillIds.length > 0}
      onNext={() => navigation.navigate('KycVehicleTypes')}
    >
      <Text color="secondary">
        Pick everything you're confident doing. Jobs are matched on these.
      </Text>
      <QueryState query={options} testID="skills">
        {(o) => (
          <View style={styles.chips}>
            {o.skills.map((s) => (
              <Chip
                key={s.id}
                testID={`skill-${s.code}`}
                label={s.name}
                selected={skillIds.includes(s.id)}
                onPress={() => toggle('skillIds', s.id)}
              />
            ))}
          </View>
        )}
      </QueryState>
    </KycStep>
  );
}

// ── 3. Vehicle types ─────────────────────────────────────────────────────────
export function KycVehicleTypesScreen() {
  const navigation = useNav();
  const { vehicleTypes, toggleVehicleType } = useKycStore();
  return (
    <KycStep
      testID="screen-KycVehicleTypes"
      step={3}
      title="Which vehicles?"
      canNext={vehicleTypes.length > 0}
      onNext={() => navigation.navigate('KycEquipment')}
    >
      {(Object.keys(vehicleTypeLabel) as VehicleType[]).map((t) => (
        <Card
          key={t}
          testID={`kyc-vt-${t}`}
          variant={vehicleTypes.includes(t) ? 'selected' : 'default'}
          onPress={() => toggleVehicleType(t)}
        >
          <Text variant="h3">{vehicleTypeLabel[t]}</Text>
        </Card>
      ))}
    </KycStep>
  );
}

// ── 4. Equipment ─────────────────────────────────────────────────────────────
export function KycEquipmentScreen() {
  const navigation = useNav();
  const options = useCatalogueOptions();
  const { equipmentIds, toggle } = useKycStore();
  return (
    <KycStep
      testID="screen-KycEquipment"
      step={4}
      title="Your equipment"
      onNext={() => navigation.navigate('KycDocuments')}
    >
      <Text color="secondary">
        Towing and fuel jobs need the right equipment. Skip if you have none.
      </Text>
      <QueryState query={options} testID="equipment">
        {(o) => (
          <View style={styles.chips}>
            {o.equipment.map((e) => (
              <Chip
                key={e.id}
                label={e.name}
                selected={equipmentIds.includes(e.id)}
                onPress={() => toggle('equipmentIds', e.id)}
              />
            ))}
          </View>
        )}
      </QueryState>
    </KycStep>
  );
}

// ── 5. Documents ─────────────────────────────────────────────────────────────
function DocumentRow({ type }: { type: KycDocType }) {
  const doc = useKycStore((s) => s.documents[type]);
  const setDocument = useKycStore((s) => s.setDocument);
  const { colors } = useTheme();
  const needsNumber = type !== 'selfie';
  const [last4, setLast4] = useState(doc?.last4 ?? '');

  const upload = async () => {
    const uri = await pickImage(type === 'selfie' ? 'camera' : 'library');
    if (uri) setDocument(type, { uri, last4: needsNumber ? last4 || null : null });
  };

  return (
    <Card style={styles.doc} testID={`kyc-doc-${type}`}>
      <View style={styles.docHead}>
        <Text variant="h3" style={styles.flex}>
          {docLabel[type]}
          {REQUIRED_DOCS.includes(type) ? '' : ' (optional)'}
        </Text>
        {doc ? <CircleCheck size={22} color={colors.success} /> : null}
      </View>
      {needsNumber ? (
        <Input
          label="Last 4 digits"
          keyboardType="number-pad"
          maxLength={4}
          value={last4}
          onChangeText={(t) => {
            const v = t.replace(/\D/g, '');
            setLast4(v);
            if (doc) setDocument(type, { ...doc, last4: v || null });
          }}
          hint="We never store the full number."
        />
      ) : null}
      <Button
        testID={`kyc-upload-${type}`}
        label={doc ? 'Replace photo' : type === 'selfie' ? 'Take selfie' : 'Upload photo'}
        icon={type === 'selfie' ? Camera : FileUp}
        variant="secondary"
        onPress={() => void upload()}
      />
    </Card>
  );
}

export function KycDocumentsScreen() {
  const navigation = useNav();
  const documents = useKycStore((s) => s.documents);
  const complete = REQUIRED_DOCS.every(
    (t) => documents[t] && (t === 'selfie' || documents[t]?.last4?.length === 4),
  );
  return (
    <KycStep
      testID="screen-KycDocuments"
      step={5}
      title="Documents"
      canNext={complete}
      onNext={() => navigation.navigate('KycBank')}
    >
      <Text color="secondary">
        Clear photos, all four corners visible. Files are stored privately and only seen by our
        verification team.
      </Text>
      {(['aadhaar', 'driving_licence', 'vehicle_rc', 'selfie'] as KycDocType[]).map((t) => (
        <DocumentRow key={t} type={t} />
      ))}
    </KycStep>
  );
}

// ── 6. Bank ──────────────────────────────────────────────────────────────────
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function KycBankScreen() {
  const navigation = useNav();
  const bank = useKycStore((s) => s.bank);
  const update = useKycStore((s) => s.update);
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const [account, setAccount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const hasBank = bank.holder.trim().length > 2 && account.length >= 9 && IFSC.test(bank.ifsc);
  const hasUpi = /^[\w.-]+@[\w]+$/.test(bank.upiId);

  const submit = () => {
    if (!session || session.role !== 'mechanic') return;
    setSubmitting(true);
    // Mock: POST /v1/mechanic/kyc. The full account number goes to the server once; only last 4 are kept.
    update({ bank: { ...bank, accountLast4: account.slice(-4) } });
    setAccount('');
    setTimeout(() => {
      setSubmitting(false);
      signIn({ ...session, kycStatus: 'submitted' });
      navigation.reset({ index: 0, routes: [{ name: 'KycUnderReview' }] });
      toast.show('Submitted for review', 'success');
    }, 600);
  };

  return (
    <KycStep
      testID="screen-KycBank"
      step={6}
      title="Where should we pay you?"
      nextLabel="Submit for review"
      canNext={hasBank || hasUpi}
      loading={submitting}
      onNext={submit}
    >
      <Input
        testID="kyc-holder"
        label="Account holder name"
        icon={Landmark}
        value={bank.holder}
        onChangeText={(t) => update({ bank: { ...bank, holder: t } })}
      />
      <Input
        testID="kyc-account"
        label="Account number"
        keyboardType="number-pad"
        value={account}
        onChangeText={(t) => setAccount(t.replace(/\D/g, '').slice(0, 18))}
        secureTextEntry
      />
      <Input
        testID="kyc-ifsc"
        label="IFSC"
        autoCapitalize="characters"
        placeholder="HDFC0001234"
        value={bank.ifsc}
        onChangeText={(t) => update({ bank: { ...bank, ifsc: t.toUpperCase().trim() } })}
        error={bank.ifsc && !IFSC.test(bank.ifsc) ? 'IFSC looks like HDFC0001234' : undefined}
      />
      <Text color="secondary" align="center">
        or
      </Text>
      <Input
        testID="kyc-upi"
        label="UPI ID"
        placeholder="name@okhdfc"
        autoCapitalize="none"
        value={bank.upiId}
        onChangeText={(t) => update({ bank: { ...bank, upiId: t.trim() } })}
      />
      <Text variant="caption" color="secondary">
        Payouts are weekly. We verify the account with a ₹1 deposit.
      </Text>
    </KycStep>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  avatar: { width: 72, height: 72, borderRadius: radius.full },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  doc: { gap: space[3] },
  docHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
