import type { AttendanceStatus } from './types';

export const colors = {
  navy: '#0B1536',
  blue: '#013EFB',
  blueDark: '#0032CC',
  blueSoft: '#EBF1FF',
  bg: '#F5F8FF',
  card: '#FFFFFF',
  border: '#DCE7FF',
  muted: '#526082',
  success: '#047857',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#B91C1C',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  slate: '#475569',
  slateBg: '#F1F5F9',
  slateBorder: '#E2E8F0',
};

export interface StatusMeta {
  label: string;
  text: string;
  background: string;
  border: string;
}

export function statusMeta(status: AttendanceStatus): StatusMeta {
  switch (status) {
    case 'hadir':
      return { label: 'Hadir', text: colors.success, background: colors.successBg, border: colors.successBorder };
    case 'telat':
      return { label: 'Telat', text: colors.warning, background: colors.warningBg, border: colors.warningBorder };
    case 'belum_checkin':
      return { label: 'Belum Check-in', text: colors.slate, background: colors.slateBg, border: colors.slateBorder };
    case 'dibatalkan':
      return { label: 'Dibatalkan', text: colors.danger, background: colors.dangerBg, border: colors.dangerBorder };
  }
}
