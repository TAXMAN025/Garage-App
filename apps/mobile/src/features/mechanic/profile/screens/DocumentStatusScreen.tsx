import type { DocStatus, MechanicDocument } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useQueryClient } from '@tanstack/react-query';
import { FileUp } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Button,
  Card,
  QueryState,
  Screen,
  StatusPill,
  Text,
  useToast,
} from '../../../../components/ui';
import { queryKeys } from '../../../../services/queryKeys';
import { docLabel } from '../../onboarding-kyc/store';
import { useMechanicProfile } from '../api';

const tone: Record<DocStatus, 'searching' | 'completed' | 'cancelled'> = {
  pending: 'searching',
  approved: 'completed',
  rejected: 'cancelled',
};

export function DocumentStatusScreen() {
  const profile = useMechanicProfile();
  const qc = useQueryClient();
  const toast = useToast();

  const reupload = async (doc: MechanicDocument) => {
    const res = await launchImageLibrary({ mediaType: 'photo', quality: 0.8 });
    if (!res.assets?.[0]?.uri) return;
    // Mock: presigned upload, then the document goes back to `pending` for review.
    qc.setQueriesData<{ documents: MechanicDocument[] }>(
      { queryKey: queryKeys.mechanicProfile },
      (p) =>
        p
          ? {
              ...p,
              documents: p.documents.map((d) =>
                d.id === doc.id ? { ...d, status: 'pending', rejectionReason: null } : d,
              ),
            }
          : p,
    );
    toast.show(`${docLabel[doc.docType]} sent for review`, 'success');
  };

  return (
    <Screen testID="screen-DocumentStatus">
      <QueryState query={profile} testID="documents">
        {(p) =>
          p.documents.map((d) => (
            <Card key={d.id} style={styles.card} testID={`doc-${d.docType}`}>
              <Text variant="h3">{docLabel[d.docType]}</Text>
              {d.docNumberMasked ? <Text color="secondary">•••• {d.docNumberMasked}</Text> : null}
              <StatusPill tone={tone[d.status]} label={d.status} />
              {d.rejectionReason ? <Text color="danger">{d.rejectionReason}</Text> : null}
              {d.status === 'rejected' ? (
                <Button
                  testID={`reupload-${d.docType}`}
                  label="Upload again"
                  icon={FileUp}
                  variant="secondary"
                  onPress={() => void reupload(d)}
                />
              ) : null}
            </Card>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space[2] } });
