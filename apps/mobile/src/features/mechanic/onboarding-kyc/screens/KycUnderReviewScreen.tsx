import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Hourglass } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { MechanicOnboardingParamList } from '../../../../app/navigation/types';
import {
  Button,
  Card,
  ListRow,
  QueryState,
  Screen,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { useMechanicProfile } from '../../profile/api';
import { docLabel } from '../store';

const docTone = { pending: 'searching', approved: 'completed', rejected: 'cancelled' } as const;

export function KycUnderReviewScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicOnboardingParamList>>();
  const profile = useMechanicProfile();
  const signOut = useAuthStore((s) => s.signOut);
  const kyc = useAuthStore((s) => (s.session?.role === 'mechanic' ? s.session.kycStatus : null));
  const { colors } = useTheme();
  const rejected = kyc === 'rejected';

  return (
    <Screen testID="screen-KycUnderReview">
      <View style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: colors.warningBg }]}>
          <Hourglass size={40} color={colors.warning} />
        </View>
        <Text variant="h1" align="center">
          {rejected ? 'Some documents need fixing' : 'Your KYC is under review'}
        </Text>
        <Text color="secondary" align="center">
          {rejected
            ? 'Fix the items below and resubmit.'
            : 'This usually takes under 24 hours. We will notify you when you can start taking jobs.'}
        </Text>
      </View>
      <QueryState query={profile} testID="kyc-docs">
        {(p) => (
          <Card style={styles.list}>
            {p.documents.map((d) => (
              <View key={d.id} style={styles.docRow}>
                <ListRow
                  title={docLabel[d.docType]}
                  subtitle={
                    d.rejectionReason ??
                    (d.docNumberMasked ? `•••• ${d.docNumberMasked}` : undefined)
                  }
                  right={<StatusPill tone={docTone[d.status]} label={d.status} />}
                />
              </View>
            ))}
          </Card>
        )}
      </QueryState>
      {profile.data?.documents.some((d) => d.status === 'rejected') ? (
        <Button
          testID="kyc-fix-documents"
          label="Fix documents"
          onPress={() => navigation.navigate('KycDocuments')}
        />
      ) : null}
      <Button testID="logout-KycUnderReview" label="Log out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space[3], paddingVertical: space[4] },
  icon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  list: { gap: space[1], padding: space[1] },
  docRow: {},
});
