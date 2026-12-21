import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  onDone: () => void;
}

export default function IntroScreen({ onDone }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.illustrationWrap}>
        <Image
          source={require('../../assets/nubi-wave.webp')}
          style={styles.illustration}
          resizeMode="contain"
        />
      </View>
      <Text style={styles.halo}>Halo!</Text>
      <Text style={styles.room}>RUANG KARYAWAN</Text>
      <Image source={require('../../assets/nuvora-mark.png')} style={styles.logo} />
      <Text style={styles.welcome}>Selamat datang di ruang kerjamu.</Text>
      <TouchableOpacity
        style={styles.primaryButton}
        onPress={onDone}
        accessibilityRole="button"
        accessibilityLabel="Lewati intro"
      >
        <Text style={styles.primaryButtonText}>Lewati intro</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  illustrationWrap: {
    marginBottom: 8,
  },
  illustration: {
    width: 180,
    height: 180,
  },
  halo: {
    color: colors.text,
    fontSize: 44,
    fontWeight: '900',
  },
  room: {
    color: colors.blue,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: 4,
  },
  logo: {
    width: 56,
    height: 56,
    marginTop: 12,
  },
  welcome: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 16,
    textAlign: 'center',
    maxWidth: 280,
  },
  primaryButton: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 28,
    marginTop: 32,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
