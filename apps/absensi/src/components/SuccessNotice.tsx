import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  title: string;
  message: string;
  nextLabel?: string;
  onNext: () => void;
}

export default function SuccessNotice({ title, message, nextLabel = 'Selanjutnya', onNext }: Props) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <TouchableOpacity style={styles.button} onPress={onNext} accessibilityRole="button">
        <Text style={styles.buttonText}>{nextLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  title: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '800',
  },
  message: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  button: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.success,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
