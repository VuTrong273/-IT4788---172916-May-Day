import { StyleSheet } from 'react-native';

import { typography } from '@/constants/typography';

// Dùng lại bảng màu của màn đăng nhập (login-styles.ts):
// đỏ #A62F3D = nguy hiểm/nhấn mạnh, xanh #07518A = thao tác chính an toàn.
const RED = '#A62F3D';
const RED_SOFT = '#FCEBEC';
const RED_BORDER = '#F2C7CC';
const BLUE = '#07518A';
const BLUE_SOFT = '#E7F3FA';
const INK = '#174B6D';
const MUTED = '#71899A';
const BORDER = '#D5E4EF';

export const redFlagStyles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  stepLabel: {
    flexShrink: 1,
    color: RED,
    fontFamily: typography.extraBold,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  stepBadge: {
    borderRadius: 999,
    backgroundColor: BLUE_SOFT,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  stepBadgeText: {
    color: BLUE,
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
    backgroundColor: RED,
  },
  question: {
    color: INK,
    fontFamily: typography.extraBold,
    fontSize: 22,
    lineHeight: 30,
  },
  helper: {
    color: MUTED,
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
    marginBottom: 16,
  },
  options: {
    gap: 10,
  },
  option: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionSelected: {
    borderColor: RED,
    backgroundColor: RED_SOFT,
  },
  checkbox: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#B7CAD8',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  checkboxSelected: {
    borderColor: RED,
    backgroundColor: RED,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 18,
  },
  optionText: {
    flex: 1,
    color: INK,
    fontFamily: typography.medium,
    fontSize: 16,
    lineHeight: 23,
  },
  actions: {
    gap: 12,
    marginTop: 22,
  },
  dangerButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: RED,
    paddingHorizontal: 20,
  },
  dangerButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.8,
  },
  textLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textLinkText: {
    color: BLUE,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  offlineNote: {
    color: MUTED,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
  },

  // Câu phân nhánh cấp / mạn
  durationRow: {
    flexDirection: 'row',
    gap: 10,
  },
  durationCard: {
    flex: 1,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  durationCardSelected: {
    borderColor: BLUE,
    backgroundColor: BLUE_SOFT,
  },
  durationLabel: {
    color: INK,
    fontFamily: typography.extraBold,
    fontSize: 19,
  },
  durationHint: {
    color: MUTED,
    fontSize: 14,
    fontWeight: '700',
  },
  durationHintSelected: {
    color: BLUE,
  },
  branchBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C9E3F1',
    backgroundColor: BLUE_SOFT,
    padding: 14,
    marginTop: 16,
  },
  branchText: {
    color: '#175B83',
    fontSize: 14,
    lineHeight: 21,
  },
  branchStrong: {
    fontWeight: '900',
  },

  // Popup chặn luồng (0.2)
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(23, 35, 45, 0.6)',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    padding: 22,
    gap: 14,
  },
  alertIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: RED,
  },
  alertIconText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
  },
  alertTitle: {
    color: RED,
    fontFamily: typography.extraBold,
    fontSize: 24,
    lineHeight: 32,
  },
  alertMessage: {
    color: INK,
    fontFamily: typography.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  alertPrompt: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: RED_BORDER,
    backgroundColor: RED_SOFT,
    padding: 13,
  },
  alertPromptText: {
    color: RED,
    fontSize: 15,
    lineHeight: 22,
  },

  // Màn hình cấp cứu toàn đỏ (0.3)
  emergencyRoot: {
    flex: 1,
    backgroundColor: RED,
  },
  emergencyContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    justifyContent: 'space-between',
    padding: 24,
    gap: 24,
  },
  emergencyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 40,
  },
  emergencyKicker: {
    color: '#FFE3E6',
    fontFamily: typography.extraBold,
    fontSize: 14,
    letterSpacing: 1.2,
  },
  emergencyNumber: {
    color: '#FFFFFF',
    fontFamily: typography.extraBold,
    fontSize: 72,
    lineHeight: 84,
  },
  emergencyLead: {
    color: '#FFFFFF',
    fontFamily: typography.regular,
    fontSize: 17,
    lineHeight: 26,
    textAlign: 'center',
  },
  firstAidBox: {
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    padding: 16,
  },
  firstAidText: {
    color: '#FFFFFF',
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  emergencyActions: {
    gap: 12,
  },
  whiteButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
  },
  whiteButtonText: {
    color: RED,
    fontSize: 17,
    fontWeight: '900',
  },
  ghostButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.7)',
  },
  ghostButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  callError: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },

  // Lối vào trên màn đăng nhập
  entryCard: {
    width: '100%',
    maxWidth: 510,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: RED_BORDER,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 16,
    marginBottom: 18,
  },
  entryIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: RED,
  },
  entryIconText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  entryBody: {
    flex: 1,
    gap: 2,
  },
  entryTitle: {
    color: RED,
    fontFamily: typography.extraBold,
    fontSize: 16,
  },
  entryText: {
    color: MUTED,
    fontFamily: typography.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  entryArrow: {
    color: RED,
    fontSize: 22,
    fontWeight: '900',
  },

  // Ghi chú kết quả sàng lọc trên màn đăng ký
  screeningNotice: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C9E3F1',
    backgroundColor: BLUE_SOFT,
    padding: 13,
    gap: 4,
  },
  screeningNoticeTitle: {
    color: BLUE,
    fontSize: 13,
    fontWeight: '900',
  },
  screeningNoticeText: {
    color: '#175B83',
    fontSize: 13,
    lineHeight: 20,
  },
});
