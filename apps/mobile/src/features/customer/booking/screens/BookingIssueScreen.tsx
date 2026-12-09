import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Camera, ImagePlus, Mic, Square, Trash2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { StepHeader } from '../../../../components/StepHeader';
import {
  Button,
  Card,
  Chip,
  IconButton,
  Input,
  Screen,
  Text,
  useToast,
} from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { MAX_ISSUE_PHOTOS, useBookingStore } from '../store';
import { useBookingSelection } from '../useBookingParams';

const MAX_VOICE_SECONDS = 60;

/** Mock recorder: counts seconds. Real recording + upload comes with the media module. */
function VoiceNote() {
  const { colors } = useTheme();
  const seconds = useBookingStore((s) => s.voiceNoteSeconds);
  const update = useBookingStore((s) => s.update);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Tick once a second; the tick itself stops the recording at the limit.
  useEffect(() => {
    if (!recording) return;
    const t = setTimeout(() => {
      const nextElapsed = elapsed + 1;
      setElapsed(nextElapsed);
      if (nextElapsed >= MAX_VOICE_SECONDS) {
        setRecording(false);
        update({ voiceNoteSeconds: nextElapsed });
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [recording, elapsed, update]);

  if (seconds != null && !recording) {
    return (
      <Card variant="tint" style={styles.voice}>
        <Mic size={20} color={colors.primary} />
        <Text style={styles.flex}>Voice note · {seconds}s</Text>
        <IconButton
          icon={Trash2}
          label="Delete voice note"
          onPress={() => update({ voiceNoteSeconds: null })}
        />
      </Card>
    );
  }
  return (
    <Button
      testID="voice-toggle"
      icon={recording ? Square : Mic}
      label={recording ? `Stop · ${elapsed}s` : 'Record a voice note'}
      variant={recording ? 'danger' : 'secondary'}
      onPress={() => {
        if (recording) {
          setRecording(false);
          update({ voiceNoteSeconds: Math.max(1, elapsed) });
        } else {
          setElapsed(0);
          setRecording(true);
        }
      }}
    />
  );
}

export function BookingIssueScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { service } = useBookingSelection();
  const { issueText, answers, photos, serviceId, vehicleId, update, answer } = useBookingStore();
  const { colors } = useTheme();
  const toast = useToast();

  const addPhoto = async (source: 'camera' | 'library') => {
    const remaining = MAX_ISSUE_PHOTOS - photos.length;
    if (remaining <= 0) return toast.show(`Up to ${MAX_ISSUE_PHOTOS} photos`, 'warning');
    const opts = {
      mediaType: 'photo' as const,
      quality: 0.7 as const,
      maxWidth: 1600,
      maxHeight: 1600,
      selectionLimit: remaining,
    };
    const res = source === 'camera' ? await launchCamera(opts) : await launchImageLibrary(opts);
    if (res.errorMessage) return toast.show(res.errorMessage, 'danger');
    const uris = (res.assets ?? []).flatMap((a) => (a.uri ? [{ uri: a.uri }] : []));
    update({ photos: [...photos, ...uris].slice(0, MAX_ISSUE_PHOTOS) });
  };

  const next = () =>
    serviceId && vehicleId && navigation.navigate('BookingLocation', { serviceId, vehicleId });

  return (
    <Screen
      testID="screen-BookingIssue"
      footer={<Button testID="booking-issue-next" label="Next" onPress={next} />}
    >
      <StepHeader step={3} total={6} title="What happened?" />
      {service?.issueQuestions.map((q) => (
        <View key={q.id} style={styles.question}>
          <Text variant="bodyStrong">{q.label}</Text>
          <View style={styles.chips}>
            {q.options.map((o) => (
              <Chip
                key={o}
                label={o}
                selected={answers[q.id] === o}
                onPress={() => answer(q.id, o)}
                testID={`answer-${q.id}-${o}`}
              />
            ))}
          </View>
        </View>
      ))}
      <Input
        testID="issue-text"
        label="Describe the problem (optional)"
        placeholder="Rear tyre went flat near the signal…"
        value={issueText}
        onChangeText={(t) => update({ issueText: t })}
        multiline
        maxLength={500}
      />
      <Text variant="bodyStrong">
        Photos ({photos.length}/{MAX_ISSUE_PHOTOS})
      </Text>
      <View style={styles.photos}>
        {photos.map((p) => (
          <View key={p.uri}>
            <Image
              source={{ uri: p.uri }}
              style={[styles.photo, { backgroundColor: colors.skeleton }]}
              accessibilityLabel="Issue photo"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              onPress={() => update({ photos: photos.filter((x) => x.uri !== p.uri) })}
              style={[styles.remove, { backgroundColor: colors.overlay }]}
            >
              <X size={14} color={colors.textOnPrimary} />
            </Pressable>
          </View>
        ))}
        {photos.length < MAX_ISSUE_PHOTOS ? (
          <>
            <IconButton
              icon={Camera}
              label="Take a photo"
              onPress={() => void addPhoto('camera')}
            />
            <IconButton
              icon={ImagePlus}
              label="Choose from gallery"
              testID="add-photo"
              onPress={() => void addPhoto('library')}
            />
          </>
        ) : null}
      </View>
      <VoiceNote />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  question: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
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
  voice: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});
