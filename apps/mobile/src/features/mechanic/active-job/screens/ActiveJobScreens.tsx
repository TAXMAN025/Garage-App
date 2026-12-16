import { formatPaise, JobStatus } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Camera,
  CircleCheck,
  Hourglass,
  ImagePlus,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { ApiError } from '@garage/api-client';
import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { arrivalProgress, EtaGauge } from '../../../../components/EtaGauge';
import { JobMap } from '../../../../components/JobMap';
import { JobProgressGauge } from '../../../../components/JobProgressGauge';
import { NumberPlate } from '../../../../components/NumberPlate';
import { MoneyRow } from '../../../../components/MoneyRow';
import { PulseRing } from '../../../../components/PulseRing';
import {
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Input,
  OtpInput,
  Screen,
  Skeleton,
  StatusPill,
  Text,
  useToast,
} from '../../../../components/ui';
import { jobsByStatus, useJobSimulator, useMockSettings } from '../../../../mocks';
import { env } from '../../../../config/env';
import { isLive } from '../../../../services/dataSource';
import { queryKeys } from '../../../../services/queryKeys';
import { useTheme } from '../../../../theme';
import { buildQuote, type PartLine, rupeesInputToPaise, useQuoteDraft } from '../quoteDraft';
import { useAvailability } from '../../availability';
import { MOCK_MECHANIC_POINT } from '../../dispatch/DispatchController';
import { mechanicJobApi, mechanicQuoteApi } from '../api';
import { EscalateSheet } from '../EscalateSheet';
import { advanceJob, invalidateMechanicJob, useFollowMechanicJob } from '../useMechanicJob';

type Nav = NativeStackNavigationProp<MechanicStackParamList>;

/** Black job card (service, vehicle, plate) with the fuel-gauge progress under it. */
function JobHeader() {
  const { data: job } = useFollowMechanicJob();
  const { colors } = useTheme();
  if (!job) return <Skeleton height={140} radius={32} />;
  return (
    <>
      <View testID="job-header" style={[styles.header, { backgroundColor: colors.bgInverse }]}>
        <View style={styles.row}>
          <Text variant="overline" color="inverseSecondary">
            Job card · {job.code}
          </Text>
          <StatusPill status={job.status} />
        </View>
        <Text variant="h1" color="inverse">
          {job.service.name}
        </Text>
        <View style={styles.row}>
          <Text color="inverseSecondary" style={styles.flex} numberOfLines={1}>
            {job.vehicle.brand} {job.vehicle.model} · {job.customer.name}
          </Text>
          <NumberPlate plate={job.vehicle.plateNumber} size="sm" />
        </View>
      </View>
      <JobProgressGauge status={job.status} />
    </>
  );
}

async function pickPhotos(source: 'camera' | 'library', limit: number) {
  const opts = {
    mediaType: 'photo' as const,
    quality: 0.7 as const,
    maxWidth: 1600,
    maxHeight: 1600,
    selectionLimit: limit,
  };
  const res = source === 'camera' ? await launchCamera(opts) : await launchImageLibrary(opts);
  return (res.assets ?? []).flatMap((a) => (a.uri ? [{ uri: a.uri }] : []));
}

function PhotoStrip({
  photos,
  onChange,
  max = 4,
}: {
  photos: { uri: string }[];
  onChange: (p: { uri: string }[]) => void;
  max?: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.photos}>
      {photos.map((p) => (
        <View key={p.uri}>
          <Image
            source={{ uri: p.uri }}
            style={[styles.photo, { backgroundColor: colors.skeleton }]}
            accessibilityLabel="Job photo"
          />
          <Pressable
            accessibilityLabel="Remove photo"
            onPress={() => onChange(photos.filter((x) => x.uri !== p.uri))}
            style={[styles.remove, { backgroundColor: colors.overlay }]}
          >
            <X size={14} color={colors.textOnPrimary} />
          </Pressable>
        </View>
      ))}
      {photos.length < max ? (
        <>
          <IconButton
            icon={Camera}
            label="Take a photo"
            onPress={async () =>
              onChange([...photos, ...(await pickPhotos('camera', 1))].slice(0, max))
            }
          />
          <IconButton
            icon={ImagePlus}
            label="Choose from gallery"
            onPress={async () =>
              onChange(
                [...photos, ...(await pickPhotos('library', max - photos.length))].slice(0, max),
              )
            }
          />
        </>
      ) : null}
    </View>
  );
}

// ── Navigate to customer ─────────────────────────────────────────────────────
export function JobNavigateScreen() {
  const { data: job } = useFollowMechanicJob();
  const { colors } = useTheme();
  const live = isLive('dispatch');
  const qc = useQueryClient();
  const toast = useToast();
  const lastFix = useAvailability((s) => s.lastFix);
  const trip = useAvailability((s) => s.trip);
  const setTrip = useAvailability((s) => s.setTrip);
  const [arriving, setArriving] = useState(false);

  // Dev stand-in GPS: start the simulated drive to this customer once.
  useEffect(() => {
    if (!live || !env.mockMechanicLocation || !job || trip?.jobId === job.id) return;
    setTrip({
      jobId: job.id,
      from: useAvailability.getState().lastFix ?? MOCK_MECHANIC_POINT,
      to: job.pickup.location,
      startedAt: Date.now(),
    });
  }, [live, job, trip?.jobId, setTrip]);

  const openMaps = () => {
    if (!job) return;
    const { lat, lng } = job.pickup.location;
    void Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`,
    );
  };

  const arrive = async () => {
    if (!job) return;
    if (!live) {
      advanceJob(JobStatus.Arrived);
      return;
    }
    setArriving(true);
    try {
      await mechanicJobApi.arrived(job.id);
      await invalidateMechanicJob(qc);
    } catch (e) {
      toast.show(
        e instanceof ApiError ? e.message : 'Could not mark arrived. Try again.',
        'warning',
      );
    } finally {
      setArriving(false);
    }
  };

  const me = live
    ? lastFix
    : job
      ? { lat: job.pickup.location.lat + 0.012, lng: job.pickup.location.lng + 0.008 }
      : null;

  return (
    <Screen
      testID="screen-JobNavigate"
      footer={
        <Button
          testID="job-arrived"
          label="I've arrived"
          onPress={() => void arrive()}
          loading={arriving}
          disabled={!job}
        />
      }
    >
      <JobHeader />
      {job ? (
        <EtaGauge
          minutes={job.etaMinutes}
          progress={arrivalProgress(job.id, job.distanceM)}
          caption="The needle moves to Here as you get closer to the customer."
        />
      ) : null}
      {job?.distanceM != null ? (
        <Text variant="label" color="secondary" align="center" testID="navigate-distance">
          {job.etaMinutes != null ? 'MIN TO CUSTOMER · ' : ''}
          {job.distanceM >= 1000 ? `${(job.distanceM / 1000).toFixed(1)} KM` : `${job.distanceM} M`}
        </Text>
      ) : null}
      <View style={[styles.pickup, { backgroundColor: colors.bgCard }]}>
        <View style={[styles.pin, { backgroundColor: colors.bgInverse }]}>
          <MapPin size={18} color={colors.accent} />
        </View>
        <Text variant="bodyStrong" style={styles.flex}>
          {job?.pickup.address}
        </Text>
      </View>
      {job ? <JobMap pickup={job.pickup.location} mechanic={me} height={200} /> : null}
      {job?.issueText ? <Text color="secondary">“{job.issueText}”</Text> : null}
      <View style={styles.row}>
        <Button
          label="Open in Google Maps"
          icon={Navigation}
          block={false}
          onPress={openMaps}
          style={styles.flex}
        />
        <Button
          label="Call"
          icon={Phone}
          variant="secondary"
          block={false}
          onPress={() =>
            job && void Linking.openURL(`tel:${job.customer.maskedPhone.replace(/\s/g, '')}`)
          }
        />
      </View>
      <Text variant="caption" color="secondary">
        Calls are masked: the customer sees a Garage number, not yours.
      </Text>
    </Screen>
  );
}

// ── Arrived: enter customer's start code ─────────────────────────────────────
export function JobArrivedScreen() {
  const { data: job } = useFollowMechanicJob();
  const qc = useQueryClient();
  const live = isLive('dispatch');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const verify = (value: string) => {
    if (live) {
      if (!job || checking) return;
      setChecking(true);
      void mechanicJobApi
        .start(job.id, value)
        .then(() => invalidateMechanicJob(qc))
        .catch((e: unknown) => {
          setError(e instanceof ApiError ? e.message : 'Could not check the code. Try again.');
          setCode('');
        })
        .finally(() => setChecking(false));
      return;
    }
    // Mock check against the customer's code; the API compares hashes (start_otp_hash).
    if (value !== jobsByStatus.accepted.startOtp) {
      setError('That code is wrong. Ask the customer to check their app.');
      setCode('');
      return;
    }
    advanceJob(JobStatus.InDiagnosis);
  };
  return (
    <Screen
      testID="screen-JobArrived"
      footer={
        <Button
          testID="job-start"
          label="Start job"
          loading={checking}
          disabled={code.length < 4}
          onPress={() => verify(code)}
        />
      }
    >
      <JobHeader />
      <Text variant="h2">Ask for the 4-digit start code</Text>
      <Text color="secondary">
        The customer sees it in their app. It confirms you reached them and starts the job.
      </Text>
      <OtpInput
        testID="start-code-input"
        length={4}
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
        }}
        onComplete={verify}
        error={error ?? undefined}
        autoFocus
      />
    </Screen>
  );
}

// ── Diagnosis ────────────────────────────────────────────────────────────────
export function JobDiagnosisScreen() {
  const navigation = useNavigation<Nav>();
  const { data: job } = useFollowMechanicJob();
  const { notes, photos, update } = useQuoteDraft();
  const live = isLive('dispatch');
  const toast = useToast();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [towOpen, setTowOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const latest = useQuery({
    queryKey: [...queryKeys.quote(job?.id ?? ''), 'mechanic'],
    queryFn: () => mechanicQuoteApi.latest(job?.id ?? ''),
    enabled: live && !!job,
  });
  const rejected = latest.data?.status === 'rejected' ? latest.data : null;
  const rejectReason = job?.events.filter((e) => e.from === 'quote_pending').at(-1)?.note;

  const closeVisitFee = async () => {
    if (!job) return;
    setClosing(true);
    try {
      await mechanicQuoteApi.closeWithVisitFee(job.id);
      toast.show('Job closed. The customer pays the visit fee only.', 'success');
      await invalidateMechanicJob(qc);
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'Could not close the job.', 'warning');
    } finally {
      setClosing(false);
    }
  };

  /** Live: upload new photos, save notes + photos on the job, then build the quote. */
  const next = async () => {
    if (!job) return;
    if (!live) {
      navigation.navigate('JobBuildQuote', { jobId: job.id });
      return;
    }
    setSaving(true);
    try {
      const uploaded = await Promise.all(
        photos.map(async (p) => ({
          uri: p.uri,
          key: p.key ?? (await mechanicJobApi.uploadPhoto(job.id, p.uri)),
        })),
      );
      update({ photos: uploaded });
      await mechanicJobApi.saveDiagnosis(job.id, {
        notes: notes.trim(),
        media: uploaded.map((p) => ({ fileKey: p.key })),
      });
      toast.show('Diagnosis saved', 'success');
      navigation.navigate('JobBuildQuote', { jobId: job.id });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not save. Try again.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      testID="screen-JobDiagnosis"
      footer={
        <Button
          testID="job-build-quote"
          label={live ? 'Save and build quote' : 'Build quote'}
          loading={saving}
          disabled={notes.trim().length < 5}
          onPress={() => void next()}
        />
      }
    >
      <JobHeader />
      {rejected ? (
        <Card variant="tint" testID="quote-rejected">
          <Text variant="bodyStrong">The customer rejected quote v{rejected.version}</Text>
          {rejectReason ? <Text color="secondary">“{rejectReason}”</Text> : null}
          <Text color="secondary">
            Revise the quote below, or close the job charging the visit fee only.
          </Text>
          <Button
            testID="close-visit-fee"
            label={`Close with visit fee only${job?.priceBasis ? ` · ${formatPaise(job.priceBasis.visitFee)}` : ''}`}
            variant="secondary"
            loading={closing}
            onPress={() => void closeVisitFee()}
          />
        </Card>
      ) : null}
      <Input
        testID="diagnosis-notes"
        label="What's wrong?"
        placeholder="What you found and what it needs"
        value={notes}
        onChangeText={(t) => update({ notes: t })}
        multiline
        maxLength={500}
      />
      <Text variant="bodyStrong">Photos of the problem</Text>
      <PhotoStrip photos={photos} onChange={(p) => update({ photos: p })} />
      <Text variant="caption" color="secondary">
        The customer sees your notes and photos with the quote.
      </Text>
      {live && job ? (
        <>
          <Button
            testID="job-needs-tow"
            label="Needs a tow"
            variant="ghost"
            onPress={() => setTowOpen(true)}
          />
          <EscalateSheet job={job} visible={towOpen} onClose={() => setTowOpen(false)} />
        </>
      ) : null}
    </Screen>
  );
}

// ── Build quote ──────────────────────────────────────────────────────────────
export function JobBuildQuoteScreen() {
  const { data: job } = useFollowMechanicJob();
  const { notes, labour, parts, update } = useQuoteDraft();
  const qc = useQueryClient();
  const toast = useToast();
  const [labourInput, setLabourInput] = useState(labour ? String(labour / 100) : '');
  const [part, setPart] = useState({ description: '', qty: '1', price: '' });
  const live = isLive('dispatch');
  const [sending, setSending] = useState(false);
  // The booking's visit fee (the API uses the same one from the job's price snapshot).
  const visitFee = job?.priceBasis?.visitFee ?? 19900;
  const surchargeRules = live ? (job?.priceBasis?.surcharges ?? []) : [];
  const [surchargeIds, setSurchargeIds] = useState<string[]>([]);
  const chosenSurcharges = surchargeRules.filter((r) => surchargeIds.includes(r.id));
  const surchargeTotal = chosenSurcharges.reduce((sum, r) => sum + r.min, 0);

  const addPart = () => {
    const unitPrice = rupeesInputToPaise(part.price);
    const quantity = Math.max(1, parseInt(part.qty, 10) || 1);
    if (!part.description.trim() || unitPrice == null || unitPrice <= 0)
      return toast.show('Add a part name and price', 'warning');
    const line: PartLine = {
      id: `part-${Date.now()}`,
      description: part.description.trim(),
      quantity,
      unitPrice,
    };
    update({ parts: [...parts, line] });
    setPart({ description: '', qty: '1', price: '' });
  };

  const labourPaise = rupeesInputToPaise(labourInput) ?? 0;
  const quote = buildQuote(job?.id ?? '', visitFee, labourPaise, parts, notes);

  const send = () => {
    if (!job) return;
    update({ labour: labourPaise });
    if (live) {
      setSending(true);
      void mechanicQuoteApi
        .send(job.id, {
          labour: labourPaise,
          parts: parts.map((p) => ({
            description: p.description,
            quantity: p.quantity,
            unitPrice: p.unitPrice,
          })),
          surcharges: chosenSurcharges.map((r) => ({ id: r.id, amount: r.min })),
        })
        .then(async () => {
          toast.show('Quote sent to customer', 'success');
          await invalidateMechanicJob(qc);
        })
        .catch((e: unknown) =>
          toast.show(e instanceof ApiError ? e.message : 'Could not send the quote.', 'warning'),
        )
        .finally(() => setSending(false));
      return;
    }
    // Mock: POST /v1/mechanic/jobs/:id/quotes → status quote_pending, previous quote superseded.
    qc.setQueryData(queryKeys.quote(job.id), quote);
    advanceJob(JobStatus.QuotePending);
    toast.show('Quote sent to customer', 'success');
  };

  return (
    <Screen
      testID="screen-JobBuildQuote"
      footer={
        <Button
          testID="quote-send"
          label={`Send quote · ${formatPaise(quote.total + surchargeTotal)}`}
          onPress={send}
          loading={sending}
          disabled={!job}
        />
      }
    >
      <Text variant="h2">Quote</Text>
      <Card style={styles.lines}>
        <MoneyRow label="Visit fee" amount={visitFee} />
        <Input
          testID="quote-labour"
          label="Labour (₹)"
          keyboardType="decimal-pad"
          value={labourInput}
          onChangeText={setLabourInput}
          placeholder="150"
        />
        {parts.map((p) => (
          <View key={p.id} style={styles.row}>
            <View style={styles.flex}>
              <MoneyRow
                label={p.quantity > 1 ? `${p.description} × ${p.quantity}` : p.description}
                amount={p.unitPrice * p.quantity}
              />
            </View>
            <IconButton
              icon={Trash2}
              label={`Remove ${p.description}`}
              onPress={() => update({ parts: parts.filter((x) => x.id !== p.id) })}
            />
          </View>
        ))}
        {chosenSurcharges.map((r) => (
          <MoneyRow
            key={r.id}
            label={`${r.type[0]?.toUpperCase()}${r.type.slice(1)} surcharge`}
            amount={r.min}
          />
        ))}
        <Divider />
        <View style={styles.row}>
          <Text variant="bodyStrong" style={styles.flex}>
            Total
          </Text>
          <Text variant="display" tabular testID="quote-builder-total">
            {formatPaise(quote.total + surchargeTotal)}
          </Text>
        </View>
      </Card>
      {surchargeRules.length ? (
        <>
          <Text variant="h3">Surcharges shown at booking</Text>
          <View style={styles.row}>
            {surchargeRules.map((r) => (
              <Chip
                key={r.id}
                label={`${r.type} · ${formatPaise(r.min)}`}
                selected={surchargeIds.includes(r.id)}
                onPress={() =>
                  setSurchargeIds((ids) =>
                    ids.includes(r.id) ? ids.filter((x) => x !== r.id) : [...ids, r.id],
                  )
                }
              />
            ))}
          </View>
        </>
      ) : null}
      <Text variant="h3">Add a part</Text>
      <Input
        testID="part-name"
        label="Part"
        placeholder="Part name"
        value={part.description}
        onChangeText={(t) => setPart({ ...part, description: t })}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Input
            testID="part-qty"
            label="Qty"
            keyboardType="number-pad"
            value={part.qty}
            onChangeText={(t) => setPart({ ...part, qty: t.replace(/\D/g, '') })}
          />
        </View>
        <View style={styles.flex2}>
          <Input
            testID="part-price"
            label="Price each (₹)"
            keyboardType="decimal-pad"
            value={part.price}
            onChangeText={(t) => setPart({ ...part, price: t })}
          />
        </View>
      </View>
      <Button
        testID="part-add"
        label="Add part"
        icon={Plus}
        variant="secondary"
        onPress={addPart}
      />
    </Screen>
  );
}

// ── Waiting for approval ─────────────────────────────────────────────────────
export function JobAwaitingApprovalScreen() {
  const { colors } = useTheme();
  const autoSimulate = useMockSettings((s) => s.autoSimulate);
  const setStatus = useJobSimulator((s) => s.setStatus);
  useFollowMechanicJob();
  return (
    <Screen testID="screen-JobAwaitingApproval">
      <JobHeader />
      <PulseRing>
        <Hourglass size={36} color={colors.textOnPrimary} />
      </PulseRing>
      <Text variant="h2" align="center">
        Waiting for the customer
      </Text>
      <Text color="secondary" align="center">
        Don't start extra work until they approve. If they reject, you can revise the quote or close
        with the visit fee.
      </Text>
      {__DEV__ && !autoSimulate && !isLive('dispatch') ? (
        <Button
          label="(dev) Customer approves"
          variant="ghost"
          onPress={() => setStatus(JobStatus.InProgress)}
        />
      ) : null}
    </Screen>
  );
}

// ── In progress ──────────────────────────────────────────────────────────────
export function JobInProgressScreen() {
  const [photos, setPhotos] = useState<{ uri: string }[]>([]);
  const { colors } = useTheme();
  const { data: job } = useFollowMechanicJob();
  const [towOpen, setTowOpen] = useState(false);
  return (
    <Screen
      testID="screen-JobInProgress"
      footer={
        <Button
          testID="job-complete"
          label="Mark work complete"
          onPress={() => advanceJob(JobStatus.Completed)}
        />
      }
    >
      <JobHeader />
      <View style={[styles.amount, { backgroundColor: colors.accent }]}>
        <Text variant="overline" color="onAccent">
          Approved quote
        </Text>
        <Text variant="hero" color="onAccent" tabular>
          {job?.finalAmount ? formatPaise(job.finalAmount) : '—'}
        </Text>
        <Text variant="caption" color="onAccent">
          Do only the approved work. Anything extra needs a new quote.
        </Text>
      </View>
      <Text variant="bodyStrong">Completion photos (optional)</Text>
      <PhotoStrip photos={photos} onChange={setPhotos} />
      {isLive('dispatch') && job ? (
        <>
          <Button
            testID="job-needs-tow"
            label="Needs a tow"
            variant="ghost"
            onPress={() => setTowOpen(true)}
          />
          <EscalateSheet job={job} visible={towOpen} onClose={() => setTowOpen(false)} />
        </>
      ) : null}
    </Screen>
  );
}

// ── Complete: summary ────────────────────────────────────────────────────────
export function JobCompleteScreen() {
  const navigation = useNavigation<Nav>();
  const { data: job } = useFollowMechanicJob();
  const { colors } = useTheme();
  const commission = job?.finalAmount ? Math.round(job.finalAmount * 0.15) : 0;
  return (
    <Screen
      testID="screen-JobComplete"
      footer={
        <Button
          testID="job-collect"
          label="Collect payment"
          onPress={() => job && navigation.replace('JobCollectPayment', { jobId: job.id })}
        />
      }
    >
      <View style={styles.hero}>
        <View style={[styles.done, { backgroundColor: colors.accent }]}>
          <CircleCheck size={44} color={colors.onAccent} />
        </View>
        <Text variant="display">Job complete</Text>
      </View>
      {job?.finalAmount ? (
        <View style={[styles.earn, { backgroundColor: colors.bgInverse }]}>
          <Text variant="overline" color="inverseSecondary">
            You earn
          </Text>
          <Text variant="hero" color="accent" tabular>
            {formatPaise(job.finalAmount - commission)}
          </Text>
          <View style={[styles.rule, { backgroundColor: colors.bgInverseRaised }]} />
          <View style={styles.row}>
            <Text color="inverseSecondary">Customer pays</Text>
            <Text variant="bodyStrong" color="inverse" tabular>
              {formatPaise(job.finalAmount)}
            </Text>
          </View>
          <View style={styles.row}>
            <Text color="inverseSecondary">Garage commission (15%)</Text>
            <Text variant="bodyStrong" color="inverse" tabular>
              − {formatPaise(commission)}
            </Text>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

// ── Collect payment ──────────────────────────────────────────────────────────
export function JobCollectPaymentScreen() {
  const navigation = useNavigation<Nav>();
  const { data: job } = useFollowMechanicJob();
  const reset = useQuoteDraft((s) => s.reset);
  const setStatus = useJobSimulator((s) => s.setStatus);
  const toast = useToast();
  const { colors } = useTheme();
  const paid = job?.status === JobStatus.Paid;

  const done = () => {
    reset();
    setStatus(null);
    navigation.popToTop();
  };

  return (
    <Screen
      testID="screen-JobCollectPayment"
      footer={
        paid ? (
          <Button testID="job-done" label="Done" onPress={done} />
        ) : (
          <>
            <Button
              testID="job-cash-received"
              label={`Cash received${job?.finalAmount ? ` · ${formatPaise(job.finalAmount)}` : ''}`}
              icon={Banknote}
              onPress={() => {
                // Mock: POST /v1/mechanic/jobs/:id/cash-confirm → payment cash_confirmed, commission owed.
                advanceJob(JobStatus.Paid);
                toast.show('Cash payment recorded', 'success');
              }}
            />
            <Button
              label="Customer will pay online"
              variant="secondary"
              onPress={() => toast.show('Waiting for the payment confirmation…')}
            />
          </>
        )
      }
    >
      <View style={styles.hero}>
        {paid ? (
          <CircleCheck size={56} color={colors.success} />
        ) : (
          <Banknote size={56} color={colors.primary} />
        )}
        <Text variant="h1">{paid ? 'Payment received' : 'Collect payment'}</Text>
        {job?.finalAmount ? (
          <Text variant="display" tabular testID="collect-amount">
            {formatPaise(job.finalAmount)}
          </Text>
        ) : null}
        {!paid ? (
          <Text color="secondary" align="center">
            Online payments confirm automatically. For cash, tap below once you have it; the
            commission is adjusted in your next payout.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex2: { flex: 2 },
  header: { gap: space[2], padding: space[5], borderRadius: radius.xl },
  pickup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.lg,
  },
  pin: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { borderRadius: radius.lg, padding: space[5], gap: space[1] },
  done: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earn: { borderRadius: radius.xl, padding: space[5], gap: space[2] },
  rule: { height: 1, marginVertical: space[1] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    justifyContent: 'space-between',
  },
  lines: { gap: space[3] },
  hero: { alignItems: 'center', gap: space[2], paddingVertical: space[4] },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' },
  photo: { width: 72, height: 72, borderRadius: radius.sm },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
