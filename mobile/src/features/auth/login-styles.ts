
import { StyleSheet } from 'react-native';
import { typography } from '@/constants/typography';

export const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#EAF5FA',
  },

  keyboardView: {
    flex: 1,
  },

  background: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },

  backgroundOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(234, 245, 250, 0.5)',
  },

  backgroundCircleOne: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#C8E8F5',
    opacity: 0.45,
    top: -130,
    left: -120,
  },

  backgroundCircleTwo: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: '#B9E1F2',
    opacity: 0.35,
    bottom: -100,
    right: -100,
  },

  backgroundCircleThree: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#D7EDF7',
    opacity: 0.7,
    top: '38%',
    left: -100,
  },

  container: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 32,
  },


  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 82,
  },

  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },

  brandMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#0875B5',
    borderWidth: 3,
    borderColor: '#C4E4F4',
    elevation: 4,
  },

  brandMarkText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 36,
  },

  brandName: {
    color: '#07518A',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 1.3,
  },

  brandDescription: {
    color: '#6C91A9',
    fontFamily: typography.regular,
    fontSize: 12,
    letterSpacing: 0.5,
  },

  hospitalHeader: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },

  hospitalNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },

  hospitalPlus: {
    color: '#D93636',
    fontSize: 24,
    fontWeight: '900',
    
  },

  hospitalName: {
    color: '#07518A',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  hospitalEnglish: {
    color: '#66869D',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textAlign: 'center',
    marginTop: 3,
  },

  hospitalSubtitle: {
    color: '#375C78',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 15,
  },

  roleBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#A8D2E8',
    backgroundColor: 'rgba(255,255,255,0.82)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 15,
  },


  roleBadgeText: {
    color: '#07518A',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },

  headerDivider: {
    height: 1,
    backgroundColor: '#BDD8E6',
    marginTop: 14,
    marginBottom: 28,
    opacity: 0.8,
  },


  loginCard: {
    width: '100%',
    maxWidth: 510,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 26,
    borderWidth: 1,
    borderColor: '#E4EEF4',

    shadowColor: '#174D70',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 7,
  },

  cardHeading: {
    alignItems: 'center',
    marginBottom: 22,
  },

  title: {
    color: '#07518A',
    fontFamily: typography.extraBold,
    fontSize: 27,
    letterSpacing: 1.2,
    textAlign: 'center',
  },

  subtitle: {
    marginTop: 7,
    color: '#8299A9',
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },

  form: {
    gap: 18,
  },

  serverAddressTrigger: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },

  serverAddressLink: {
    color: '#07518A',
    fontSize: 14,
    fontWeight: '700',
  },

  serverAddressBox: {
    gap: 10,
    borderWidth: 1,
    borderColor: '#D5E4EF',
    borderRadius: 12,
    backgroundColor: '#F6FAFD',
    padding: 12,
  },

  serverAddressInput: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderColor: '#BDD8E6',
    borderRadius: 10,
    borderWidth: 1,
    color: '#173D55',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  serverAddressSave: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#07518A',
  },

  serverAddressSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  formOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -8,
  },

  roleDescription: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  roleDescriptionIcon: {
    color: '#4C8BAC',
    fontSize: 15,
    fontWeight: '800',
  },

  roleDescriptionText: {
    color: '#849AAA',
    fontSize: 13,
  },

  forgotLink: {
    alignSelf: 'flex-end',
    justifyContent: 'center',
    minHeight: 32,
  },

  forgotLinkText: {
    color: '#07518A',
    fontSize: 13,
    fontWeight: '800',
  },


  messageBox: {
    borderRadius: 10,
    backgroundColor: '#E7F3FA',
    padding: 13,
    borderWidth: 1,
    borderColor: '#C9E3F1',
  },

  messageText: {
    color: '#175B83',
    fontSize: 13,
    lineHeight: 20,
  },

  errorBox: {
    backgroundColor: '#FCEBEC',
    borderColor: '#F2C7CC',
  },

  errorMessage: {
    color: '#A62F3D',
  },

  backButton: {
    width: '100%',
    alignSelf: 'stretch',
    marginTop: 0,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#07518A',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButtonPressed: {
    opacity: 0.7,
  },

  backButtonText: {
    color: '#07518A',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  loginButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 12,
    backgroundColor: '#07518A',
    paddingHorizontal: 20,
    marginTop: 2,

    shadowColor: '#07518A',
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },

  loginButtonPressed: {
    opacity: 0.8,
  },

  loginButtonDisabled: {
    opacity: 0.6,
  },

  loginButtonIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.8,
  },


  patientNotice: {
    backgroundColor: '#F0F6FC',
    borderWidth: 1,
    borderColor: '#D1E2EF',
    borderStyle: 'dashed',
    borderRadius: 9,
    padding: 13,
    gap: 5,
    marginTop: 4,
  },

  patientNoticeTitle: {
    color: '#07518A',
    fontSize: 12,
    fontWeight: '900',
  },

  patientNoticeText: {
    color: '#647E91',
    fontFamily: typography.regular,
    fontSize: 13,
    lineHeight: 20,
  },

  patientNoticeBold: {
    color: '#07518A',
    fontWeight: '800',
  },


  signupRow: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 22,
    gap: 5,
  },

  signupPrompt: {
    color: '#8299A9',
    fontSize: 14,
  },

  signupLink: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },

  signupLinkText: {
    color: '#07518A',
    fontSize: 14,
    fontWeight: '800',
  },


  footer: {
    alignItems: 'center',
    marginTop: 28,
    gap: 8,
  },

  footerDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#C9DDE9',
    marginBottom: 8,
  },

  footerText: {
    color: '#7591A5',
    fontSize: 12,
    textAlign: 'center',
  },

  footerSubtext: {
    color: '#A1B4C1',
    fontSize: 11,
    letterSpacing: 1,
  },

  
  authForm: {
    gap: 18,
  },

  authField: {
    gap: 8,
  },

  authLabel: {
    color: '#174B6D',
    fontSize: 14,
    fontWeight: '700',
  },

  authInput: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#D5E4EF',
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    color: '#174B6D',
    fontSize: 15,
    paddingHorizontal: 16,
  },

  authError: {
    color: '#A62F3D',
    fontSize: 13,
    lineHeight: 20,
  },

  authPrimaryButton: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#07518A',
    paddingHorizontal: 20,
    shadowColor: '#07518A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },

  authPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  authSecondaryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },

  authSecondaryButtonText: {
    color: '#07518A',
    fontSize: 13,
    fontWeight: '800',
  },

  authRoot: {
    flex: 1,
  },

});
