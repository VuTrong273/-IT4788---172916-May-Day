import { StyleSheet } from 'react-native';

import { typography } from '@/constants/typography';

// Cùng bảng màu với login-styles.ts và red-flag-styles.ts.
// Màu nhấn của từng nhánh (xanh = cấp, đậm = mạn) truyền vào lúc render.
const INK = '#174B6D';
const MUTED = '#71899A';
const BORDER = '#D5E4EF';
const GREY_BG = '#F4F7F9';

export const intakeStyles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  stepLabel: {
    flexShrink: 1,
    fontFamily: typography.extraBold,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  paperBadge: {
    borderRadius: 6,
    backgroundColor: '#EEF2F5',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  paperBadgeText: {
    color: '#3D5568',
    fontFamily: typography.extraBold,
    fontSize: 10,
  },
  progressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#E4EEF4',
    marginBottom: 18,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  question: {
    color: INK,
    fontFamily: typography.extraBold,
    fontSize: 20,
    lineHeight: 28,
    marginBottom: 12,
  },
  block: {
    gap: 0,
    marginBottom: 20,
  },

  // Chip chọn một
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  chipText: {
    color: INK,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },

  // Thẻ chọn một
  card: {
    minHeight: 56,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 10,
  },
  cardText: {
    color: INK,
    fontFamily: typography.medium,
    fontSize: 15,
    lineHeight: 22,
  },

  textarea: {
    minHeight: 104,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    color: INK,
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },

  // Bộ đếm −/+
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperButton: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
  },
  stepperButtonText: {
    color: INK,
    fontSize: 24,
    fontWeight: '700',
  },
  stepperValue: {
    flex: 1,
    height: 54,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    paddingTop: 12,
  },
  stepperNumber: {
    color: INK,
    fontFamily: typography.extraBold,
    fontSize: 22,
  },
  stepperUnit: {
    color: MUTED,
    fontSize: 14,
    fontWeight: '700',
  },

  // Ảnh
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imageTile: {
    width: 92,
    height: 92,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#E7EDF1',
  },
  imageThumb: {
    width: '100%',
    height: '100%',
  },
  imageRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: 'rgba(23, 35, 45, 0.7)',
  },
  imageRemoveText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 19,
  },
  imageAdd: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#B7CAD8',
    backgroundColor: '#FFFFFF',
  },
  imageAddPlus: {
    color: INK,
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 28,
  },
  imageAddText: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '700',
  },
  imageCount: {
    color: MUTED,
    fontSize: 13,
    marginTop: 8,
  },

  note: {
    borderRadius: 12,
    backgroundColor: GREY_BG,
    padding: 14,
  },
  noteText: {
    color: '#4A6275',
    fontSize: 14,
    lineHeight: 21,
  },
  error: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F2C7CC',
    backgroundColor: '#FCEBEC',
    padding: 12,
    marginTop: 14,
  },
  errorText: {
    color: '#A62F3D',
    fontSize: 14,
    lineHeight: 21,
  },

  // Hàng nút cuối màn
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  backSquare: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  backSquareText: {
    color: INK,
    fontSize: 22,
    fontWeight: '700',
  },
  primary: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingHorizontal: 18,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  link: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  linkText: {
    color: '#07518A',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  mutedLinkText: {
    color: MUTED,
  },

  // Bản đồ mục
  mapList: {
    gap: 9,
  },
  mapRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  mapRowCurrent: {
    borderWidth: 1.8,
  },
  mapRowMuted: {
    backgroundColor: GREY_BG,
    borderColor: '#E4EBF0',
  },
  mapIndex: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#EEF2F5',
  },
  mapIndexText: {
    color: INK,
    fontFamily: typography.extraBold,
    fontSize: 13,
  },
  mapIndexTextOn: {
    color: '#FFFFFF',
  },
  mapTitle: {
    flex: 1,
    color: INK,
    fontFamily: typography.semiBold,
    fontSize: 15,
    lineHeight: 21,
  },
  mapTitleMuted: {
    color: '#8EA2B0',
  },
  mapTag: {
    color: '#8EA2B0',
    fontSize: 11,
    fontWeight: '800',
  },
  mapHint: {
    color: MUTED,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
  },

  // A.0 kết quả tư vấn
  hero: {
    borderRadius: 18,
    padding: 18,
    gap: 6,
    marginBottom: 18,
  },
  heroKicker: {
    color: 'rgba(255,255,255,0.85)',
    fontFamily: typography.extraBold,
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: typography.extraBold,
    fontSize: 23,
    lineHeight: 30,
  },
  heroText: {
    color: '#FFFFFF',
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  sectionLabel: {
    color: '#3D5568',
    fontFamily: typography.extraBold,
    fontSize: 12,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  warnCard: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    padding: 14,
    marginBottom: 9,
  },
  warnDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#A62F3D',
    marginTop: 7,
  },
  warnText: {
    flex: 1,
    color: INK,
    fontSize: 15,
    lineHeight: 22,
  },
});
