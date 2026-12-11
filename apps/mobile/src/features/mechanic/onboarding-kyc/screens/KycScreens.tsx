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
import { ifscSchema } from '@garage/validation';
import { authErrorMessage } from '../../../auth/api';
import { useAuthStore } from '../../../auth/store';
import { vehicleTypeLabel } from '../../../customer/vehicles/labels';
import { useMe } from '../../../shared/profile/api';
import { useCatalogueOptions, useMechanicProfile } from '../../profile/api';
import { uploadKycFile, useSubmitKyc } from '../api';
import { KycStep } from '../KycStep';
import { useLeaveSignup } from '../LeaveSignup';
import { docLabel, type KycDocType, REQUIRED_DOCS, useKycStore } from '../store';

type Nav = NativeStackNavigationProp<MechanicOnboardingParamList>;
const useNav = () => useNavigation<Nav>();

type Picked = { uri: string; type?: string } | { error: string } | null;

/** Pick a photo. null = the user backed out; `error` = the camera or gallery couldn't open. */
async function pickImage(source: 'camera' | 'library'): Promise<Picked> {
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
  if (res.errorCode) {
    return {
      error:
        res.errorCode === 'camera_unavailable'
          ? 'No camera available on this phone.'
          : res.errorCode === 'permission'
            ? 'Allow camera and photo access for Garage in Settings, then try again.'
            : (res.errorMessage ?? 'Could not open the camera or gallery.'),
    };
  }
  const asset = res.assets?.[0];
  return asset?.uri ? { uri: asset.uri, type: asset.type } : null;
}

// ── 1. Info ──────────────────────────────────────────────────────────────────
export function KycInfoScreen() {
  const navigation = useNav();
  const { name, homeArea, photoUri, update } = useKycStore();
  const sessionName = useAuthStore((s) => s.session?.name ?? '');
  const me = useMe().data;
  const toast = useToast();
  const { colors } = useTheme();
  const displayName = name || sessionName;
  const { sheet: leaveSheet } = useLeaveSignup();

  return (
    <KycStep
      testID="screen-KycInfo"
      step={1}
      title="Your details"
      canNext={displayName.trim().length >= 2 && homeArea.trim().length >= 3}
      onNext={() => {
        if (!name) update({ name: sessionName });
        // A verified phone is required before KYC (payouts, masked calls).
        if (me && !me.phoneVerifiedAt) navigation.navigate('AddPhone', { reason: 'kyc' });
        else navigation.navigate('KycSkills');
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
            const picked = await pickImage('library');
            if (!picked) return;
            if ('error' in picked) {
              toast.show(picked.error, 'danger');
              return;
            }
            update({ photoUri: picked.uri, avatarKey: null });
            try {
              update({ avatarKey: await uploadKycFile('avatar', picked.uri, picked.type) });
            } catch (e) {
              update({ photoUri: null });
              toast.show(authErrorMessage(e, 'Photo upload failed'), 'danger');
            }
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
      {leaveSheet}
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
  const [cameraFailed, setCameraFailed] = useState(false);
  const toast = useToast();

  const upload = async (
    source: 'camera' | 'library' = type === 'selfie' ? 'camera' : 'library',
  ) => {
    const picked = await pickImage(source);
    if (!picked) return;
    if ('error' in picked) {
      // Don't leave the button silently dead: say why, and let a selfie come from the gallery.
      toast.show(picked.error, 'danger');
      if (source === 'camera') setCameraFailed(true);
      return;
    }
    const base = { uri: picked.uri, last4: needsNumber ? last4 || null : null };
    setDocument(type, { ...base, fileKey: null, upload: 'uploading' });
    try {
      const fileKey = await uploadKycFile(type, picked.uri, picked.type);
      const current = useKycStore.getState().documents[type];
      setDocument(type, { ...base, last4: current?.last4 ?? base.last4, fileKey, upload: 'done' });
    } catch {
      setDocument(type, { ...base, fileKey: null, upload: 'error' });
    }
  };

  return (
    <Card style={styles.doc} testID={`kyc-doc-${type}`}>
      <View style={styles.docHead}>
        <Text variant="h3" style={styles.flex}>
          {docLabel[type]}
          {REQUIRED_DOCS.includes(type) ? '' : ' (optional)'}
        </Text>
        {doc?.upload === 'done' ? <CircleCheck size={22} color={colors.success} /> : null}
      </View>
      {doc?.upload === 'uploading' ? (
        <Text variant="caption" color="secondary" testID={`kyc-uploading-${type}`}>
          Uploading…
        </Text>
      ) : doc?.upload === 'error' ? (
        <Text variant="caption" color="danger">
          Upload failed. Check your connection, then tap Replace photo.
        </Text>
      ) : null}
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
      {type === 'selfie' && cameraFailed ? (
        <Button
          testID="kyc-selfie-gallery"
          label="Choose a selfie from the gallery"
          icon={FileUp}
          variant="ghost"
          onPress={() => void upload('library')}
        />
      ) : null}
    </Card>
  );
}

const draftReady = (
  t: KycDocType,
  d: ReturnType<typeof useKycStore.getState>['documents'][KycDocType],
) => !!d && d.upload === 'done' && !!d.fileKey && (t === 'selfie' || d.last4?.length === 4);

/** Documents picked in this session, ready to send. */
const draftDocuments = (documents: ReturnType<typeof useKycStore.getState>['documents']) =>
  (Object.keys(documents) as KycDocType[]).flatMap((t) => {
    const d = documents[t];
    return d && draftReady(t, d) && d.fileKey
      ? [{ docType: t, fileKey: d.fileKey, last4: t === 'selfie' ? null : d.last4 }]
      : [];
  });

export function KycDocumentsScreen() {
  const navigation = useNav();
  const documents = useKycStore((s) => s.documents);
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const profile = useMechanicProfile();
  const submitKyc = useSubmitKyc();
  const toast = useToast();
  const resubmitting = session?.role === 'mechanic' && session.kycStatus === 'rejected';
  const onFile = (t: KycDocType) =>
    profile.data?.documents.some((d) => d.docType === t && d.status !== 'rejected') ?? false;
  const busy = Object.values(documents).some((d) => d?.upload === 'uploading');
  const complete =
    !busy &&
    REQUIRED_DOCS.every((t) => draftReady(t, documents[t]) || (resubmitting && onFile(t))) &&
    (!resubmitting || draftDocuments(documents).length > 0);
  const missing = REQUIRED_DOCS.filter(
    (t) => !draftReady(t, documents[t]) && !(resubmitting && onFile(t)),
  ).map((t) =>
    documents[t]?.upload === 'done' && t !== 'selfie'
      ? `${docLabel[t]} last 4 digits`
      : docLabel[t],
  );

  // After a rejection, send only the replaced documents with the details already on file.
  const resubmit = () => {
    const p = profile.data;
    if (!p || session?.role !== 'mechanic') return;
    submitKyc.mutate(
      {
        name: p.name,
        homeArea: p.homeArea ?? '',
        avatarKey: null,
        skillIds: p.skills.map((x) => x.id),
        vehicleTypes: p.vehicleTypes,
        equipmentIds: p.equipment.map((x) => x.id),
        documents: draftDocuments(documents),
      },
      {
        onSuccess: (updated) => {
          signIn({ ...session, kycStatus: updated.kycStatus });
          useKycStore.getState().reset();
          navigation.reset({ index: 0, routes: [{ name: 'KycUnderReview' }] });
          toast.show('Resubmitted for review', 'success');
        },
        onError: (e) => toast.show(authErrorMessage(e, 'Could not resubmit'), 'danger'),
      },
    );
  };

  return (
    <KycStep
      testID="screen-KycDocuments"
      step={5}
      title="Documents"
      canNext={complete}
      nextLabel={resubmitting ? 'Submit again' : undefined}
      loading={submitKyc.isPending}
      onNext={() => (resubmitting ? resubmit() : navigation.navigate('KycBank'))}
    >
      <Text color="secondary">
        Clear photos, all four corners visible. Files are stored privately and only seen by our
        verification team.
      </Text>
      {(['aadhaar', 'driving_licence', 'vehicle_rc', 'selfie'] as KycDocType[]).map((t) => (
        <DocumentRow key={t} type={t} />
      ))}
      {!complete && !busy && missing.length ? (
        // Say why Next is disabled instead of leaving the mechanic guessing.
        <Text variant="caption" color="secondary" align="center" testID="kyc-docs-missing">
          Still needed: {missing.join(', ')}
        </Text>
      ) : null}
    </KycStep>
  );
}

// ── 6. Bank ──────────────────────────────────────────────────────────────────

export function KycBankScreen() {
  const navigation = useNav();
  const bank = useKycStore((s) => s.bank);
  const update = useKycStore((s) => s.update);
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const toast = useToast();
  const submitKyc = useSubmitKyc();
  const [account, setAccount] = useState('');
  const ifscOk = ifscSchema.safeParse(bank.ifsc).success;
  const hasBank = bank.holder.trim().length > 2 && account.length >= 9 && ifscOk;
  const hasUpi = /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(bank.upiId);

  const submit = () => {
    if (!session || session.role !== 'mechanic') return;
    const k = useKycStore.getState();
    // The full account number goes to the server once over TLS; only the last 4 digits are kept.
    submitKyc.mutate(
      {
        name: (k.name || session.name).trim(),
        homeArea: k.homeArea.trim(),
        avatarKey: k.avatarKey,
        skillIds: k.skillIds,
        vehicleTypes: k.vehicleTypes,
        equipmentIds: k.equipmentIds,
        documents: draftDocuments(k.documents),
        bank: {
          ...(hasBank
            ? { holder: bank.holder.trim(), accountNumber: account, ifsc: bank.ifsc }
            : {}),
          ...(hasUpi ? { upiId: bank.upiId } : {}),
        },
      },
      {
        onSuccess: (profile) => {
          update({ bank: { ...bank, accountLast4: account.slice(-4) } });
          setAccount('');
          signIn({ ...session, name: profile.name || session.name, kycStatus: profile.kycStatus });
          navigation.reset({ index: 0, routes: [{ name: 'KycUnderReview' }] });
          toast.show('Submitted for review', 'success');
        },
        onError: (e) => toast.show(authErrorMessage(e, 'Could not submit. Try again.'), 'danger'),
      },
    );
  };

  return (
    <KycStep
      testID="screen-KycBank"
      step={6}
      title="Where should we pay you?"
      nextLabel="Submit for review"
      canNext={hasBank || hasUpi}
      loading={submitKyc.isPending}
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
        error={bank.ifsc && !ifscOk ? 'IFSC looks like HDFC0001234' : undefined}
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
