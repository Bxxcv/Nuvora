import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorNotice from '../components/ErrorNotice';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';
import { colors } from '../theme';
import type { ApiError } from '../types';

const CONFIG_ERROR: ApiError = {
  code: 'SYS-00',
  title: 'Konfigurasi Aplikasi Belum Lengkap',
  message: 'Alamat Supabase dan kunci anon belum diatur untuk aplikasi Absensi Nuvora.',
  action: 'Hubungi admin Nuvora untuk melengkapi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY.',
};

function mapLoginError(error: { message?: string; status?: number }): ApiError {
  const text = String(error.message || '').toLowerCase();
  if (text.includes('invalid login credentials') || text.includes('invalid_credentials')) {
    return {
      code: 'LOGIN-01',
      title: 'Email atau Kata Sandi Salah',
      message: 'Email atau kata sandi yang dimasukkan tidak cocok dengan akun Nuvora Anda.',
      action: 'Periksa kembali penulisan email dan kata sandi, lalu coba masuk lagi.',
    };
  }
  if (text.includes('email not confirmed')) {
    return {
      code: 'LOGIN-01',
      title: 'Email Belum Dikonfirmasi',
      message: 'Akun belum dapat dipakai karena alamat email belum dikonfirmasi.',
      action: 'Minta Pemilik usaha mengirim ulang undangan atau tautan reset dari Panel Merchant.',
    };
  }
  if (text.includes('rate limit') || text.includes('too many') || error.status === 429) {
    return {
      code: 'LOGIN-02',
      title: 'Terlalu Banyak Percobaan Masuk',
      message: 'Permintaan masuk dilakukan terlalu sering dalam waktu singkat.',
      action: 'Tunggu beberapa menit lalu coba masuk lagi dengan kata sandi yang benar.',
    };
  }
  if (text.includes('network') || text.includes('fetch')) {
    return {
      code: 'SYNC-01',
      title: 'Koneksi ke Server Gagal',
      message: 'Aplikasi tidak dapat terhubung ke layanan login Nuvora.',
      action: 'Periksa koneksi internet Anda lalu tekan Masuk kembali.',
    };
  }
  return {
    code: 'SYS-00',
    title: 'Gagal Masuk ke Aplikasi',
    message: 'Layanan login Nuvora menolak permintaan masuk karena kendala yang belum dikenali.',
    action: 'Coba beberapa saat lagi; bila berulang hubungi admin Nuvora.',
  };
}

export default function LoginScreen() {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(configured ? null : CONFIG_ERROR);

  const handleSubmit = async () => {
    if (loading) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError({
        code: 'LOGIN-01',
        title: 'Email dan Kata Sandi Wajib Diisi',
        message: 'Kedua kolom harus diisi untuk masuk ke Ruang Karyawan.',
        action: 'Lengkapi email dan kata sandi Anda lalu tekan Masuk.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError({
        code: 'LOGIN-01',
        title: 'Format Email Tidak Valid',
        message: 'Alamat email yang dimasukkan tidak sesuai format standar.',
        action: 'Perbaiki penulisan email (contoh: nama@usahaku.id) lalu coba lagi.',
      });
      return;
    }
    if (!configured) {
      setError(CONFIG_ERROR);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (authError) {
        setError(mapLoginError(authError));
      }
    } catch (err) {
      setError(mapLoginError({ message: err instanceof Error ? err.message : String(err) }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBlock}>
          <Text style={styles.brand}>NUVORA</Text>
          <Text style={styles.brandSub}>RUANG KARYAWAN</Text>
          <Text style={styles.headline}>Masuk kerja, check-in, dan lihat jadwal shift dalam satu tempat.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masuk Akun Karyawan</Text>
          <Text style={styles.cardDesc}>
            Gunakan email dan kata sandi akun yang dibuat Pemilik usaha untuk Anda.
          </Text>

          {error ? <ErrorNotice error={error} /> : null}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="nama@usahaku.id"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={!loading}
            accessibilityLabel="Email"
          />

          <Text style={styles.label}>Kata Sandi</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Masukkan kata sandi"
            placeholderTextColor="#94A3B8"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
            editable={!loading}
            onSubmitEditing={() => void handleSubmit()}
            accessibilityLabel="Kata Sandi"
          />

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.disabledButton]}
            onPress={() => void handleSubmit()}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Masuk"
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Masuk</Text>
            )}
          </TouchableOpacity>

          <View style={styles.helpBox}>
            <Text style={styles.helpTitle}>Belum bisa masuk?</Text>
            <Text style={styles.helpText}>
              Akun karyawan dibuat oleh Pemilik usaha melalui Panel Merchant. Lupa kata sandi? Minta
              tautan reset dikirim ulang kepada Pemilik usaha.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>Data kehadiran dipakai hanya untuk jadwal dan rekap kerja.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 32,
  },
  brandBlock: {
    marginBottom: 28,
  },
  brand: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 2,
  },
  brandSub: {
    color: '#8FB3FF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.4,
    marginTop: 2,
  },
  headline: {
    color: '#D7E4FF',
    fontSize: 15,
    lineHeight: 23,
    marginTop: 16,
    maxWidth: 360,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
  },
  cardTitle: {
    color: colors.navy,
    fontSize: 20,
    fontWeight: '800',
  },
  cardDesc: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 16,
  },
  label: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.navy,
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 48,
  },
  disabledButton: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  helpBox: {
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: colors.bg,
    padding: 12,
  },
  helpTitle: {
    color: colors.navy,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  helpText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  footer: {
    color: '#9DB7EC',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 20,
  },
});
