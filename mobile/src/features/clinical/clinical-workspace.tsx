import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appColors } from '@/constants/app-theme';
import { typography } from '@/constants/typography';
import type { Session } from '@/features/auth/session';
import { canAccess } from '@/features/auth/permissions';
import { getDemoRole } from '@/features/navigation/feature-routes';
import { AppIcon } from '@/components/ui/app-icon';
import { medicalRecordsApi, type MedicalRecord, type PatientHistoryItem } from '@/features/doctor/medical-records-api';
import { ClinicalRecordPanel } from './clinical-record-panel';

type Mode = 'lab' | 'prescription';

export function ClinicalWorkspace({ session, recordId, initialMode = 'lab' }: {
  session: Session;
  recordId?: number;
  initialMode?: Mode;
}) {
  const [history, setHistory] = useState<PatientHistoryItem[]>([]);
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [showAllVisits, setShowAllVisits] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    setRecord(null);
    async function load() {
      if (recordId !== undefined) {
        if (!Number.isSafeInteger(recordId) || recordId < 1) throw new Error('Mã bệnh án không hợp lệ.');
        if (!canAccess(session, 'GET', `/medical_records/${recordId}`)) throw new Error('Bạn chưa được cấp quyền xem bệnh án.');
        const data = await medicalRecordsApi.get(session, recordId);
        if (active) setRecord(data);
      } else {
        const data = await medicalRecordsApi.history(session, session.user.user_id);
        if (active) {
          const sorted = [...data].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
          setHistory(sorted);
          setSelectedId((current) => sorted.some((item) => item.medical_record_id === current) ? current : sorted[0]?.medical_record_id ?? null);
        }
      }
    }
    void load().catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Không tải được thông tin điều trị.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  // The retry counter intentionally restarts the focused request.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, recordId, revision]));

  const id = recordId ?? selectedId;
  const selected = record ?? history.find((item) => item.medical_record_id === selectedId);
  const modes: { value: Mode; label: string; allowed: boolean }[] = [
    { value: 'lab', label: 'Kết quả xét nghiệm', allowed: !!id && canAccess(session, 'GET', `/lab-results/${id}`) },
    { value: 'prescription', label: 'Đơn thuốc', allowed: !!id && canAccess(session, 'GET', `/prescriptions/${id}`) },
  ];
  const available = modes.filter((item) => item.allowed);
  const activeMode = available.find((item) => item.value === mode)?.value ?? available[0]?.value;
  const canWrite = !!record && getDemoRole(session.user) === 'doctor' &&
    record.assigned_doctor_id === session.user.user_id && record.status === 'in_progress';
  const patientView = getDemoRole(session.user) === 'patient';

  return (
    <SafeAreaView style={[styles.safeArea, patientView && styles.patientSafeArea]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={patientView && styles.patientHeader}>
          <Text style={[styles.eyebrow, patientView && styles.patientEyebrow]}>THÔNG TIN ĐIỀU TRỊ</Text>
          <Text style={[styles.title, patientView && styles.patientTitle]}>{recordId ? initialMode === 'lab' ? 'Xét nghiệm' : 'Đơn thuốc' : 'Kết quả và đơn thuốc'}</Text>
          <Text style={[styles.description, patientView && styles.patientDescription]}>{recordId ? `Bệnh án #${recordId}` : 'Xem thông tin bác sĩ đã ghi nhận theo từng lần khám.'}</Text>
        </View>
        {loading ? <ActivityIndicator accessibilityLabel="Đang tải thông tin điều trị" color={appColors.primary} style={styles.loading} /> : null}
        {error ? <View style={styles.card} accessibilityLiveRegion="polite"><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" style={styles.action} onPress={() => setRevision((value) => value + 1)}><Text style={styles.link}>Thử lại</Text></Pressable></View> : null}
        {!loading && !error ? <>
          {!recordId && history.length === 0 ? <View style={styles.card}><Text style={styles.cardTitle}>Chưa có lịch sử khám</Text><Text style={styles.description}>Kết quả xét nghiệm và đơn thuốc sẽ xuất hiện theo từng bệnh án sau khi bác sĩ ghi nhận.</Text></View> : null}
          {!recordId && history.length ? <View style={styles.selector}>
            <Text style={styles.selectorEyebrow}>LỊCH SỬ KHÁM</Text>
            <Text style={styles.selectorTitle}>Chọn lần khám</Text>
            <View style={styles.recordOptions}>{history.slice(0, showAllVisits ? undefined : 3).map((item, index) => <Pressable key={item.medical_record_id} accessibilityRole="radio" accessibilityState={{ selected: selectedId === item.medical_record_id }} onPress={() => setSelectedId(item.medical_record_id)} style={[styles.recordOption, selectedId === item.medical_record_id && styles.selected]}>
              <View style={styles.visitCopy}>
                <Text style={[styles.visitNumber, selectedId === item.medical_record_id && styles.visitNumberSelected]}>LẦN KHÁM {history.length - index}</Text>
                <Text style={styles.recordLabel}>{new Date(item.created_at).toLocaleDateString('vi-VN')}</Text>
                <Text style={styles.date}>Bệnh án #{item.medical_record_id}</Text>
              </View>
              <View style={[styles.visitRadio, selectedId === item.medical_record_id && styles.visitRadioSelected]}>{selectedId === item.medical_record_id ? <Text style={styles.visitRadioCheck}>✓</Text> : null}</View>
            </Pressable>)}</View>
            {history.length > 3 ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAllVisits }} onPress={() => setShowAllVisits((current) => !current)} style={styles.showVisitsButton}><Text style={styles.showVisitsText}>{showAllVisits ? 'Thu gọn các lần khám' : `Xem thêm ${history.length - 3} lần khám`}</Text></Pressable> : null}
          </View> : null}
          {id && selected ? <>
            {selected.instructions ? <View style={styles.instructionsCard}><Text style={styles.instructionsEyebrow}>LỜI DẶN CỦA BÁC SĨ</Text><Text style={styles.instructions}>{selected.instructions}</Text></View> : null}
            <View style={styles.tabs}>{available.map((item) => <Pressable key={item.value} accessibilityRole="tab" accessibilityState={{ selected: activeMode === item.value }} onPress={() => setMode(item.value)} style={[styles.tab, activeMode === item.value && styles.activeTab]}><AppIcon name={item.value === 'lab' ? 'labs' : 'prescriptions'} size={23} color={activeMode === item.value ? appColors.surface : appColors.primary} /><Text style={[styles.tabText, activeMode === item.value && styles.activeText]}>{item.label}</Text></Pressable>)}</View>
            {activeMode ? <ClinicalRecordPanel key={`${id}-${activeMode}`} session={session} recordId={id} mode={activeMode} canWrite={canWrite} /> : <View style={styles.card}><Text style={styles.description}>Bạn chưa được cấp quyền xem kết quả hoặc đơn thuốc của bệnh án này.</Text></View>}
            {canAccess(session, 'GET', `/medical_records/${id}`) ? <Pressable accessibilityRole="button" style={styles.action} onPress={() => router.push({ pathname: '/medical-records/[id]', params: { id: String(id) } })}><Text style={styles.link}>Xem đầy đủ bệnh án #{id} ›</Text></Pressable> : null}
          </> : null}
        </> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: '#FFFFFF' },
  content: { paddingHorizontal: 16, paddingTop: 28, paddingBottom: 44, width: '100%', maxWidth: 760, alignSelf: 'center' },
  patientHeader: { padding: 16, borderRadius: 16, backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1 },
  patientEyebrow: { color: appColors.primary, fontSize: 13 },
  patientTitle: { color: appColors.ink, fontSize: 23, lineHeight: 42, marginTop: 16 },
  patientDescription: { color: appColors.body, fontSize: 17, lineHeight: 26 },
  eyebrow: { color: appColors.primary, fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  title: { color: appColors.ink, fontFamily: typography.extraBold, fontSize: 28, lineHeight: 38, marginTop: 10 },
  description: { color: appColors.muted, fontFamily: typography.regular, fontSize: 17, lineHeight: 26, marginTop: 6 },
  loading: { marginVertical: 28 },
  card: { padding: 20, marginTop: 18, borderRadius: 18, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  instructionsCard: { padding: 20, marginTop: 20, borderRadius: 18, borderWidth: 1, borderColor: appColors.primary, backgroundColor: appColors.primarySoft },
  instructionsEyebrow: { color: appColors.primaryDark, fontFamily: typography.bold, fontSize: 12, letterSpacing: 0.8 },
  cardTitle: { color: appColors.ink, fontFamily: typography.bold, fontSize: 16 },
  selector: { marginTop: 26, gap: 10 },
  selectorEyebrow: { color: appColors.primary, fontFamily: typography.bold, fontSize: 13, letterSpacing: 0.8 },
  selectorTitle: { color: appColors.ink, fontFamily: typography.bold, fontSize: 22 },
  recordOptions: { gap: 10 },
  recordOption: { minHeight: 82, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderWidth: 1.5, borderColor: appColors.border, borderRadius: 16, backgroundColor: appColors.surface },
  visitCopy: { flex: 1, gap: 3 },
  visitRadio: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: appColors.border, alignItems: 'center', justifyContent: 'center' },
  visitRadioSelected: { borderColor: appColors.primary, backgroundColor: appColors.primary },
  visitRadioCheck: { color: appColors.surface, fontSize: 17, fontWeight: '600' },
  showVisitsButton: { minHeight: 56, justifyContent: 'center', alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: appColors.border },
  showVisitsText: { color: appColors.primaryDark, fontFamily: typography.bold, fontSize: 16 },
  selected: { borderColor: appColors.primary, backgroundColor: appColors.primarySoft },
  visitNumber: { color: appColors.muted, fontFamily: typography.bold, fontSize: 12, letterSpacing: 0.5 },
  visitNumberSelected: { color: appColors.primaryDark },
  recordLabel: { color: appColors.ink, fontSize: 18, fontWeight: '600' },
  date: { color: appColors.muted, fontSize: 15 },
  tabs: { marginTop: 24, flexDirection: 'row', gap: 10 },
  tab: { flex: 1, minHeight: 88, padding: 13, alignItems: 'flex-start', justifyContent: 'space-between', borderRadius: 16, borderWidth: 1.5, borderColor: appColors.border, backgroundColor: appColors.surface },
  activeTab: { borderColor: appColors.primaryDark, backgroundColor: appColors.primaryDark },
  tabText: { color: appColors.ink, fontFamily: typography.bold, fontSize: 16, lineHeight: 23 },
  activeText: { color: appColors.surface },
  instructions: { marginTop: 8, color: appColors.ink, fontFamily: typography.regular, fontSize: 17, lineHeight: 26 },
  error: { color: '#B91C1C', fontSize: 14, lineHeight: 21 },
  action: { minHeight: 56, justifyContent: 'center', marginTop: 12 },
  link: { color: appColors.primary, fontSize: 16, fontWeight: '600' },
});
