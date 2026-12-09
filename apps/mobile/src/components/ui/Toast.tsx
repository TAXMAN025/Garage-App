import { duration, iconSize, layout, radius, space } from '@garage/ui-tokens';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react-native';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion, useTheme } from '../../theme';
import { Text } from './Text';

export type ToastType = 'info' | 'success' | 'warning' | 'danger';

interface ToastMessage {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastApi {
  show: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const VISIBLE_MS = 3000;

/** Mount once near the root. `useToast().show('Saved', 'success')` anywhere below. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const nextId = useRef(1);

  const show = useCallback((message: string, type: ToastType = 'info') => {
    setToast({ id: nextId.current++, type, message });
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} onDone={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

function ToastView({ toast, onDone }: { toast: ToastMessage; onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const fade = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: reducedMotion ? 0 : duration.sheet,
        useNativeDriver: true,
      });
    fade(1).start();
    const timer = setTimeout(() => fade(0).start(() => onDone()), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [opacity, reducedMotion, onDone]);

  const tone = {
    info: { bg: colors.bgTint, fg: colors.primary, Icon: Info },
    success: { bg: colors.successBg, fg: colors.success, Icon: CircleCheck },
    warning: { bg: colors.warningBg, fg: colors.warning, Icon: TriangleAlert },
    danger: { bg: colors.dangerBg, fg: colors.danger, Icon: CircleAlert },
  }[toast.type];
  const textColor = toast.type === 'info' ? colors.textPrimary : colors.onStatusBg;

  return (
    <View pointerEvents="none" style={[styles.host, { top: insets.top + space[2] }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.toast, { backgroundColor: tone.bg, opacity }]}
      >
        <tone.Icon size={iconSize.inline} color={tone.fg} />
        <Text style={[styles.message, { color: textColor }]}>{toast.message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding },
  toast: {
    borderRadius: radius.md,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  message: { flex: 1 },
});
