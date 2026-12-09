import { formatPaise } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CircleCheck, Download } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { MoneyRow } from '../../../../components/MoneyRow';
import {
  Button,
  Card,
  Divider,
  QueryState,
  Screen,
  Text,
  useToast,
} from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { useInvoice } from '../api';

export function PaymentSuccessScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { data: job } = useFollowJobStatus();
  const invoice = useInvoice(job?.id ?? '');
  const { colors } = useTheme();
  const toast = useToast();

  return (
    <Screen
      testID="screen-PaymentSuccess"
      footer={
        <>
          <Button
            testID="success-rate"
            label={`Rate ${job?.mechanic?.name.split(' ')[0] ?? 'your mechanic'}`}
            onPress={() => job && navigation.navigate('RateMechanic', { jobId: job.id })}
          />
          <Button
            label="Back to home"
            variant="ghost"
            onPress={() =>
              navigation.dispatch(
                CommonActions.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] }),
              )
            }
          />
        </>
      }
    >
      <View style={styles.hero}>
        <CircleCheck size={64} color={colors.success} />
        <Text variant="h1">Payment successful</Text>
        {job?.finalAmount ? (
          <Text variant="display" tabular>
            {formatPaise(job.finalAmount)}
          </Text>
        ) : null}
      </View>
      <QueryState query={invoice} skeletonRows={1} testID="invoice">
        {(inv) => (
          <Card style={styles.card} testID="invoice-card">
            <Text variant="h3">Invoice {inv.invoiceNumber}</Text>
            <MoneyRow label="Taxable amount" amount={inv.taxableAmount} />
            <MoneyRow label="CGST" amount={inv.cgst} />
            <MoneyRow label="SGST" amount={inv.sgst} />
            <Divider />
            <MoneyRow label="Total" amount={inv.total} strong />
            <Button
              label="Download invoice (PDF)"
              icon={Download}
              variant="secondary"
              onPress={() => toast.show('Invoice PDFs arrive with the invoices module', 'info')}
            />
          </Card>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space[2], paddingVertical: space[4] },
  card: { gap: space[3] },
});
