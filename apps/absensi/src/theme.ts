import type { AttendanceStatus } from './types';

export const colors = {
  navy: '#15233F',
  blue: '#2F6FED',
  blueDark: '#3158ED',
  blueSoft: '#D9E4F1',
  bg: '#E8EEF8',
  card: '#FFFFFF',
  border: '#D9E4F1',
  muted: '#526082',
  text: '#282A29',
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
