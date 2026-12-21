import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';
import type { ApiError } from '../types';

interface Props {
  error: ApiError;
  onRetry?: () => void;
  retryLabel?: string;
}

export default function ErrorNotice({ error, onRetry, retryLabel = 'Coba Lagi' }: Props) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <View style={styles.headerRow}>
        <View style={styles.codeBadge}>
          <Text style={styles.codeText}>{error.code}</Text>
        </View>
        <Text style={styles.title}>{error.title}</Text>
      </View>
      <Text style={styles.message}>{error.message}</Text>
      <Text style={styles.action}>{error.action}</Text>
      {onRetry ? (
        <TouchableOpacity style={styles.retryButton} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.retryText}>{retryLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  codeBadge: {
    backgroundColor: colors.danger,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  codeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  title: {
    flex: 1,
    color: colors.danger,
    fontSize: 14,
    fontWeight: '800',
  },
  message: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 19,
  },
  action: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.danger,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
