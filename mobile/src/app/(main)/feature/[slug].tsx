import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appColors } from '@/constants/app-theme';
import { AccessControlScreen } from '@/features/admin/access-control-screen';
import { AdminUsersScreen } from '@/features/admin/admin-users-screen';
import { useAuthenticatedSession } from '@/features/auth/use-authenticated-session';
import { ClinicStructureScreen } from '@/features/clinic-structure/clinic-structure-screen';
import { MedicalRecordList } from '@/features/doctor/medical-record-list';
import { CreateMedicalRecord } from '@/features/records/create-medical-record';
import { getDemoRole, getFeatureRoute, canOpenFeature } from '@/features/navigation/feature-routes';
import { LesionEpisodeScreen } from '@/features/lesion-tracking/lesion-episode-screen';
import { TemplateCatalogScreen } from '@/features/templates/template-catalog-screen';
import { Uas7Screen } from '@/features/uas7/uas7-screen';
import { typography } from '@/constants/typography';
import { ClinicalWorkspace } from '@/features/clinical/clinical-workspace';

export default function FeatureScreen() {
  const { slug, medicalRecordId } = useLocalSearchParams<{ slug: string; medicalRecordId?: string }>();
  const session = useAuthenticatedSession();
  const feature = getFeatureRoute(slug);
  const role = session ? getDemoRole(session.user) : null;
  const isAllowed = !!feature && !!role && canOpenFeature(session, feature.slug);

  if (!session) return <SafeAreaView style={styles.safeArea} />;

  if (isAllowed && (slug === 'pending-records' || slug === 'in-progress-records')) {
    return <MedicalRecordList session={session} status={slug === 'pending-records' ? 'pending' : 'in_progress'} />;
  }
  if (isAllowed && (slug === 'lab-requests' || slug === 'prescriptions') && role !== 'patient') {
    if (medicalRecordId !== undefined) {
      return <ClinicalWorkspace session={session} recordId={Number(medicalRecordId)} initialMode={slug === 'lab-requests' ? 'lab' : 'prescription'} />;
    }
    return (
      <MedicalRecordList
        clinicalFocus={slug === 'lab-requests' ? 'lab' : 'prescription'}
        session={session}
      />
    );
  }
  if (isAllowed && slug === 'my-results') {
    if (role === 'patient') return <ClinicalWorkspace session={session} />;
    if (medicalRecordId !== undefined) {
      return <ClinicalWorkspace session={session} recordId={Number(medicalRecordId)} />;
    }
    return <MedicalRecordList session={session} clinicalFocus="results" />;
  }
  if (isAllowed && slug === 'clinic-branches' && (role === 'admin' || role === 'doctor')) {
    return <ClinicStructureScreen session={session} role={role} />;
  }
  if (isAllowed && slug === 'admin-medical-records') {
    return <MedicalRecordList session={session} />;
  }
  if (isAllowed && slug === 'create-medical-record') {
    if (role === 'patient') return <Redirect href="/first-intake" />;
    return <CreateMedicalRecord session={session} />;
  }
  if (isAllowed && slug === 'my-medical-records') {
    return <Redirect href="/records" />;
  }
  if (isAllowed && slug === 'patients') {
    return <Redirect href="/patients" />;
  }
  if (isAllowed && slug === 'templates') {
    return <TemplateCatalogScreen />;
  }
  if (isAllowed && slug === 'access-control') {
    return <AccessControlScreen session={session} />;
  }
  if (isAllowed && slug === 'admin-users') {
    return <AdminUsersScreen session={session} />;
  }
  if (isAllowed && slug === 'uas7') {
    return <Uas7Screen />;
  }
  if (isAllowed && slug === 'lesion-tracking') {
    return (
      <LesionEpisodeScreen
        medicalRecordId={medicalRecordId}
        recordLinkedReadOnly={role === 'doctor' || role === 'admin'}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>MAY DAY / CHỨC NĂNG</Text>
        <Text style={styles.title}>{isAllowed ? feature.title : 'Không thể mở trang'}</Text>
        <Text style={styles.description}>
          {isAllowed ? feature.description : 'Mục này không thuộc vai trò của tài khoản đang đăng nhập.'}
        </Text>

        {isAllowed ? (
          <View style={styles.noticeCard}>
            <View style={styles.statusChip}>
              <Text style={styles.statusText}>ĐANG HOÀN THIỆN</Text>
            </View>
            <Text style={styles.noticeTitle}>Chức năng sắp có mặt</Text>
            <Text style={styles.noticeText}>
              Trang đã được đặt trong luồng sử dụng của May Day. Dữ liệu và thao tác sẽ được bổ sung khi phần nghiệp vụ này hoàn thành.
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/home')}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <Text style={styles.backButtonText}>Về trang chủ</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  content: { flexGrow: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 34, paddingBottom: 40 },
  eyebrow: { color: appColors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, fontFamily: typography.medium },
  title: { marginTop: 13, color: appColors.ink, fontSize: 30, fontWeight: '800', fontFamily: typography.medium },
  description: { marginTop: 10, color: appColors.muted, fontSize: 15, lineHeight: 23, fontFamily: typography.medium },
  noticeCard: { marginTop: 30, borderWidth: 1, borderColor: appColors.border, borderRadius: 22, backgroundColor: appColors.surface, padding: 23 },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, backgroundColor: appColors.warm, paddingHorizontal: 11, paddingVertical: 7 },
  statusText: { color: appColors.warmInk, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  noticeTitle: { marginTop: 20, color: appColors.ink, fontSize: 21, fontWeight: '800', fontFamily: typography.medium },
  noticeText: { marginTop: 9, color: appColors.muted, fontSize: 15, lineHeight: 23, fontFamily: typography.medium },
  backButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 25, borderRadius: 15, backgroundColor: appColors.primary },
  backButtonText: { color: appColors.surface, fontSize: 15, fontWeight: '800', fontFamily: typography.medium },
  pressed: { opacity: 0.76 },
});
