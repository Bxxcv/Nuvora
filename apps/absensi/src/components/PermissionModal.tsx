import { useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function PermissionModal({ visible, onClose }: Props) {
  const [busy, setBusy] = useState(false);

  if (!visible) {
    return null;
  }

  const handlePrepare = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (Platform.OS !== 'web') {
        const Location = require('expo-location');
        const Camera = require('expo-camera');
        await Promise.all([
          Location.requestForegroundPermissionsAsync(),
          Camera.requestCameraPermissionsAsync(),
        ]);
      }
    } catch {
      // Akses hanya diuji saat persiapan; kegagalan izin tidak mengubah data.
    } finally {
      setBusy(false);
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Siapkan akses absensi</Text>
          <Text style={styles.body}>
            Atur kamera dan lokasi sekarang agar kamu bisa langsung absen nanti.
          </Text>

          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Kamera</Text>
              <Text style={styles.rowDesc}>Untuk foto saat absen.</Text>
            </View>
            <Text style={styles.rowHint}>Perlu izin</Text>
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Lokasi</Text>
              <Text style={styles.rowDesc}>Untuk mencatat titik kehadiran.</Text>
            </View>
            <Text style={styles.rowHint}>Perlu izin</Text>
          </View>

          <Text style={styles.note}>Saat persiapan, akses hanya diuji.</Text>
          <Text style={styles.note}>Tidak ada foto atau lokasi yang disimpan.</Text>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={onClose}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryButtonText}>Nanti saja</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, busy && styles.disabledButton]}
              onPress={() => void handlePrepare()}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>Siapkan izin</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(21, 35, 63, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  title: {
    color: colors.navy,
    fontSize: 18,
    fontWeight: '900',
  },
  body: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '800',
  },
  rowDesc: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  rowHint: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  note: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '800',
  },
  primaryButton: {
    flex: 1.3,
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.7,
  },
});
