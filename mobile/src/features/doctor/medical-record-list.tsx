import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appColors } from '@/constants/app-theme';
import { typography } from '@/constants/typography';
import type { Session } from '@/features/auth/session';
import { AppIcon } from '@/components/ui/app-icon';
import { RecordStatus } from '@/components/ui/record-status';
import {
  medicalRecordsApi,
  receivingDoctorLabel,
  type MedicalRecordListItem,
  type MedicalRecordStatus,
  type PatientHistoryItem,
} from './medical-records-api';
import { getDemoRole , canOpenFeature } from '@/features/navigation/feature-routes';


function dateLabel(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Ngày tạo không hợp lệ'
    : parsed.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function statusLabel(status: MedicalRecordStatus) {
  if (status === 'pending') return 'Chờ tiếp nhận';
  if (status === 'in_progress') return 'Đang khám';
  return 'Đã hoàn tất';
}

function RecordCard({
  id,
  patientId,
  patientName,
  patientPhone,
  templateId,
  status,
  createdAt,
  clinicalFocus,
  compact = false,
  patientView = false,
  doctorLabel,
}: {
  id: number;
  patientId: number;
  patientName?: string | null;
  patientPhone?: string | null;
  templateId?: string;
  status: MedicalRecordStatus;
  createdAt: string;
  clinicalFocus?: 'lab' | 'prescription' | 'results';
  compact?: boolean;
  patientView?: boolean;
  doctorLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở bệnh án ${id}${patientName ? ` của ${patientName}` : ''}, ${statusLabel(status)}${doctorLabel ? ', ' + doctorLabel : ''}`}
      onPress={() => router.push(clinicalFocus
        ? { pathname: '/feature/[slug]', params: { slug: clinicalFocus === 'results' ? 'my-results' : clinicalFocus === 'lab' ? 'lab-requests' : 'prescriptions', medicalRecordId: String(id) } }
        : { pathname: '/medical-records/[id]', params: { id: String(id) } })}
      style={({ pressed }) => [styles.card, compact && styles.compactCard, pressed && styles.pressed]}>
      <View style={styles.cardTop}>
        <View style={styles.recordHeading}><AppIcon name={clinicalFocus === 'prescription' ? 'prescriptions' : clinicalFocus === 'lab' ? 'labs' : 'records'} size={21} /><Text style={styles.cardTitle}>{patientView ? `Bệnh án #${id}` : patientName || `Bệnh nhân #${patientId}`}</Text></View>
        <RecordStatus status={status} />
      </View>
      <Text style={styles.cardDetail}>{patientView ? `Tạo ngày ${dateLabel(createdAt)}` : `Bệnh án #${id}${compact && patientPhone ? ` · ${patientPhone}` : ` · Mã bệnh nhân ${patientId}`}`}</Text>
      {doctorLabel ? <Text style={styles.cardDetail}>{doctorLabel}</Text> : null}
      {!compact && patientPhone ? <Text style={styles.patientIdDetail}>SĐT {patientPhone}</Text> : null}
      {!compact && templateId ? <Text style={styles.templateLabel}>Mẫu phiếu · {templateId}</Text> : null}
      {!compact && !patientView ? <Text style={styles.date}>Tạo lúc {dateLabel(createdAt)}</Text> : null}
      <Text style={[styles.openAction, compact && styles.compactOpenAction]}>{clinicalFocus === 'results' ? 'Xem kết quả và đơn thuốc' : clinicalFocus === 'lab' ? 'Xem xét nghiệm' : clinicalFocus === 'prescription' ? 'Xem đơn thuốc' : 'Xem chi tiết'} ›</Text>
    </Pressable>
  );
}

export function MedicalRecordList({
  session,
  status,
  clinicalFocus,
}: {
  session: Session;
  status?: MedicalRecordStatus;
  clinicalFocus?: 'lab' | 'prescription' | 'results';
}) {
  const [records, setRecords] = useState<MedicalRecordListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageRef = useRef(1);
  const requestSequence = useRef(0);
  const [statusFilter, setStatusFilter] = useState<MedicalRecordStatus | undefined>(status);
  const [patientIdText, setPatientIdText] = useState('');
  const [patientNameText, setPatientNameText] = useState('');
  const [patientPhoneText, setPatientPhoneText] = useState('');
  const [appliedPatientId, setAppliedPatientId] = useState<number | undefined>(undefined);
  const [appliedPatientName, setAppliedPatientName] = useState<string | undefined>(undefined);
  const [appliedPatientPhone, setAppliedPatientPhone] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const load = useCallback(async (
    targetPage: number,
    targetStatus: MedicalRecordStatus | undefined,
    targetPatientId: number | undefined,
    targetPatientName: string | undefined,
    targetPatientPhone: string | undefined,
    active: () => boolean,
  ) => {
    const sequence = ++requestSequence.current;
    const isCurrent = () => active() && sequence === requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await medicalRecordsApi.list(session, {
        status: targetStatus,
        page: targetPage,
        limit: 20,
        patient_id: targetPatientId,
        full_name: targetPatientName,
        phone: targetPatientPhone,
      });
      if (isCurrent()) {
        setRecords(result.data);
        setTotal(result.total);
        setPage(result.page);
        pageRef.current = result.page;
      }
    } catch (caught) {
      if (isCurrent()) setError(caught instanceof Error ? caught.message : 'Không tải được bệnh án.');
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void load(pageRef.current, statusFilter, appliedPatientId, appliedPatientName, appliedPatientPhone, () => active);
    return () => { active = false; };
  }, [load, statusFilter, appliedPatientId, appliedPatientName, appliedPatientPhone]));

  const isPendingQueue = status === 'pending';
  const isInProgressQueue = status === 'in_progress';
  const isDoctor = getDemoRole(session.user) === 'doctor';
  const title = clinicalFocus === 'lab'
    ? 'Xét nghiệm theo bệnh án'
    : clinicalFocus === 'prescription'
      ? 'Đơn thuốc theo bệnh án'
      : clinicalFocus === 'results' ? 'Kết quả và đơn thuốc'
      : isPendingQueue ? 'Bệnh án chờ' : isInProgressQueue ? 'Đang khám' : 'Quản lý bệnh án';

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {clinicalFocus
            ? 'Chọn bệnh án để xem thông tin điều trị.'
            : isPendingQueue
            ? 'Hồ sơ đang chờ bác sĩ tiếp nhận.'
            : isInProgressQueue
              ? 'Các bệnh án đã được tiếp nhận và đang xử lý.'
              : 'Tra cứu bệnh án theo trạng thái và thông tin bệnh nhân.'}
        </Text>
        {isDoctor && canOpenFeature(session, 'create-medical-record') ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/feature/create-medical-record')}
            style={styles.createButton}>
            <Text style={styles.createButtonText}>Tạo bệnh án cho bệnh nhân</Text>
          </Pressable>
        ) : null}

        {status === undefined ? (
          <View style={styles.filters} accessibilityLabel="Lọc trạng thái bệnh án">
            {([
              { label: 'Tất cả', value: undefined },
              { label: 'Chờ', value: 'pending' },
              { label: 'Đang khám', value: 'in_progress' },
              { label: 'Hoàn tất', value: 'completed' },
            ] as const).map((filter) => {
              const selected = statusFilter === filter.value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  key={filter.label}
                  onPress={() => {
                    if (statusFilter !== filter.value) {
                      setStatusFilter(filter.value);
                      setPage(1);
                      pageRef.current = 1;
                    }
                  }}
                  style={[styles.filterButton, selected && styles.filterSelected]}>
                  <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{filter.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: filterOpen }} onPress={() => setFilterOpen((open) => !open)} style={styles.filterToggle}>
          <Text style={styles.filterToggleText}>{appliedPatientId || appliedPatientName || appliedPatientPhone ? 'Đang lọc bệnh nhân' : 'Tìm bệnh nhân theo thông tin'}</Text>
          <Text style={styles.filterToggleArrow}>{filterOpen ? '⌃' : '⌄'}</Text>
        </Pressable>
        {filterOpen ? <View style={styles.patientFilter}>
          <Text style={styles.filterHeading}>Tìm bệnh nhân</Text>
          <Text style={styles.filterHint}>Nhập mã, tên hoặc số điện thoại. Có thể kết hợp các ô.</Text>
          <TextInput
            accessibilityLabel="Lọc theo mã bệnh nhân"
            keyboardType="number-pad"
            onChangeText={(value) => { setPatientIdText(value); setFilterError(null); }}
            placeholder="Mã bệnh nhân (tùy chọn)"
            style={styles.patientInput}
            value={patientIdText}
          />
          <TextInput
            accessibilityLabel="Lọc theo tên bệnh nhân"
            autoCapitalize="words"
            onChangeText={(value) => { setPatientNameText(value); setFilterError(null); }}
            placeholder="Họ tên bệnh nhân"
            returnKeyType="search"
            style={styles.patientInput}
            value={patientNameText}
          />
          <TextInput
            accessibilityLabel="Lọc theo số điện thoại bệnh nhân"
            keyboardType="phone-pad"
            onChangeText={(value) => { setPatientPhoneText(value); setFilterError(null); }}
            placeholder="Số điện thoại (từ 3 số)"
            style={styles.patientInput}
            value={patientPhoneText}
          />
          <View style={styles.filterActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const value = patientIdText.trim();
              const parsed = value ? Number(value) : undefined;
              const name = patientNameText.trim() || undefined;
              const phone = patientPhoneText.trim() || undefined;
              if (value && (!parsed || !Number.isSafeInteger(parsed) || parsed < 1)) {
                setFilterError('Mã bệnh nhân phải là số nguyên dương.');
                return;
              }
              if (name && (name.length < 2 || name.length > 150)) {
                setFilterError('Họ tên cần từ 2 đến 150 ký tự.');
                return;
              }
              if (phone && !/^\d{3,10}$/.test(phone)) {
                setFilterError('Số điện thoại cần từ 3 đến 10 chữ số.');
                return;
              }
              Keyboard.dismiss();
              setFilterError(null);
              const changed = parsed !== appliedPatientId || name !== appliedPatientName || phone !== appliedPatientPhone;
              setAppliedPatientId(parsed);
              setAppliedPatientName(name);
              setAppliedPatientPhone(phone);
              setPage(1);
              pageRef.current = 1;
              if (!changed) void load(1, statusFilter, parsed, name, phone, () => true);
            }}
            style={styles.applyFilterButton}>
            <Text style={styles.applyFilterText}>Tìm kiếm</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => {
            setPatientIdText('');
            setPatientNameText('');
            setPatientPhoneText('');
            setFilterError(null);
            setAppliedPatientId(undefined);
            setAppliedPatientName(undefined);
            setAppliedPatientPhone(undefined);
            setPage(1);
            pageRef.current = 1;
            if (!appliedPatientId && !appliedPatientName && !appliedPatientPhone) void load(1, statusFilter, undefined, undefined, undefined, () => true);
          }} style={styles.clearFilterButton}><Text style={styles.clearFilterText}>Xóa lọc</Text></Pressable>
          </View>
          {filterError ? <Text accessibilityRole="alert" style={styles.filterError}>{filterError}</Text> : null}
        </View> : null}

        {loading ? <ActivityIndicator color={appColors.primary} style={styles.loading} /> : null}
        {!loading && !error ? (
          <View style={styles.summary}>
            <Text style={styles.summaryText}>Tổng cộng: {total}</Text>
            <Text style={styles.pageText}>Trang {page} · 20 mục/trang</Text>
          </View>
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.message}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void load(page, statusFilter, appliedPatientId, appliedPatientName, appliedPatientPhone, () => true)}>
              <Text style={styles.actionText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error && records.length === 0 ? (
          <View style={styles.message}>
            <Text style={styles.emptyTitle}>Không tìm thấy bệnh án</Text>
            <Text style={styles.muted}>Thử tên, số điện thoại hoặc mã bệnh nhân khác.</Text>
          </View>
        ) : null}
        {!loading && !error ? records.map((record) => (
          <RecordCard
            key={record.medical_record_id}
            id={record.medical_record_id}
            patientId={record.patient_id}
            patientName={record.patient_name}
            patientPhone={record.patient_phone}
            templateId={record.template_id}
            status={record.status}
            createdAt={record.created_at}
            clinicalFocus={clinicalFocus}
            compact={isInProgressQueue && !clinicalFocus}
          />
        )) : null}
        {!loading && !error && total > 20 ? (
          <View style={styles.pagination}>
            <Pressable
              accessibilityRole="button"
              disabled={page <= 1}
              onPress={() => void load(page - 1, statusFilter, appliedPatientId, appliedPatientName, appliedPatientPhone, () => true)}>
              <Text style={[styles.actionText, page <= 1 && styles.disabled]}>Trang trước</Text>
            </Pressable>
            <Text style={styles.muted}>{page} / {Math.ceil(total / 20)}</Text>
            <Pressable
              accessibilityRole="button"
              disabled={page * 20 >= total}
              onPress={() => void load(page + 1, statusFilter, appliedPatientId, appliedPatientName, appliedPatientPhone, () => true)}>
              <Text style={[styles.actionText, page * 20 >= total && styles.disabled]}>Trang sau</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export function MedicalRecordHistory({ session }: { session: Session }) {
  const [records, setRecords] = useState<PatientHistoryItem[]>([]);
  const [completedOnly, setCompletedOnly] = useState(false);
  const visibleRecords = completedOnly ? records.filter(record => record.status === 'completed') : records;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (active: () => boolean) => {
    setLoading(true);
    setError(null);
    try {
      const history = await medicalRecordsApi.history(session, session.user.user_id);
      if (active()) setRecords(history);
    } catch (caught) {
      if (active()) setError(caught instanceof Error ? caught.message : 'Không tải được lịch sử bệnh án.');
    } finally {
      if (active()) setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void load(() => active);
    return () => { active = false; };
  }, [load]));

  return (
    <View>
      {loading ? <ActivityIndicator color={appColors.primary} style={styles.loading} /> : null}
      {error ? (
        <View accessibilityLiveRegion="polite" style={styles.message}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load(() => true)}>
            <Text style={styles.actionText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && records.length === 0 ? (
        <View style={styles.message}>
          <Text style={styles.emptyTitle}>Chưa có bệnh án</Text>
          <Text style={styles.muted}>Bệnh án đã được tạo sẽ xuất hiện tại đây.</Text>
        </View>
      ) : null}
      {!loading && !error && records.length > 0 ? (
        <View style={styles.filters}>
          {[false, true].map(completed => (
            <Pressable key={String(completed)} accessibilityRole="button"
              accessibilityState={{ selected: completedOnly === completed }}
              onPress={() => setCompletedOnly(completed)}
              style={[styles.filterButton, completedOnly === completed && styles.filterSelected]}>
              <Text style={[styles.filterText, completedOnly === completed && styles.filterTextSelected]}>
                {completed ? 'Đã hoàn thành' : 'Tất cả'}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!loading && !error && records.length > 0 && !visibleRecords.length ? (
        <View style={styles.message}><Text style={styles.muted}>Chưa có lần khám nào đã hoàn thành.</Text></View>
      ) : null}
      {!loading && !error ? [...visibleRecords].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map((record) => (
        <RecordCard
          key={record.medical_record_id}
          id={record.medical_record_id}
          patientId={session.user.user_id}
          doctorLabel={receivingDoctorLabel(record)}
          status={record.status}
          createdAt={record.created_at}
          patientView
        />
      )) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  content: { flexGrow: 1, width: '100%', maxWidth: 960, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },
  title: { marginTop: 8, color: appColors.ink, fontSize: 26, fontWeight: '700' },
  subtitle: { marginTop: 8, color: appColors.muted, fontSize: 14, lineHeight: 21 },
  summary: { marginTop: 23, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  createButton: { minHeight: 46, alignSelf: 'flex-start', justifyContent: 'center', marginTop: 18, paddingHorizontal: 15, borderRadius: 13, backgroundColor: appColors.primary },
  createButtonText: { color: appColors.surface, fontSize: 13, fontWeight: '800' },
  summaryText: { color: appColors.ink, fontSize: 14, fontWeight: '700' },
  pageText: { color: appColors.muted, fontSize: 12 },
  card: { marginBottom: 12, minHeight: 112, padding: 19, borderRadius: 20, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  compactCard: { padding: 15, borderRadius: 14 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' },
  cardTitle: { color: appColors.ink, fontFamily: typography.bold, fontSize: 17 },
  recordHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  templateLabel: { marginTop: 5, color: appColors.muted, fontSize: 12 },
  status: { color: appColors.primaryDark, fontSize: 12, fontWeight: '700' },
  cardDetail: { marginTop: 10, color: appColors.muted, fontFamily: typography.regular, fontSize: 15, lineHeight: 22 },
  patientIdDetail: { marginTop: 3, color: appColors.muted, fontSize: 12 },
  date: { marginTop: 12, color: appColors.muted, fontSize: 12 },
  openAction: { marginTop: 16, color: appColors.primary, fontFamily: typography.bold, fontSize: 15 },
  compactOpenAction: { marginTop: 10, alignSelf: 'flex-end' },
  message: { marginTop: 15, marginBottom: 12, padding: 22, borderRadius: 18, backgroundColor: appColors.surface },
  emptyTitle: { color: appColors.ink, fontSize: 17, fontWeight: '800', marginBottom: 7 },
  muted: { color: appColors.muted, fontSize: 13, lineHeight: 19 },
  errorText: { color: '#B42336', fontSize: 14, marginBottom: 12, lineHeight: 20 },
  actionText: { color: appColors.primary, fontSize: 14, fontWeight: '800' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  filterToggle: { minHeight: 48, marginTop: 16, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  filterToggleText: { color: appColors.ink, fontFamily: typography.bold, fontSize: 14 },
  filterToggleArrow: { color: appColors.primary, fontSize: 22, fontWeight: '700' },
  patientFilter: { gap: 10, marginTop: 8, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  filterHeading: { color: appColors.ink, fontSize: 15, fontWeight: '800' },
  filterHint: { color: appColors.muted, fontSize: 12, lineHeight: 18 },
  filterError: { color: appColors.danger, fontSize: 13, lineHeight: 19 },
  filterActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  patientInput: { minHeight: 44, flex: 1, minWidth: 140, borderWidth: 1, borderColor: appColors.border, borderRadius: 12, backgroundColor: appColors.surface, color: appColors.ink, paddingHorizontal: 12, fontSize: 14 },
  applyFilterButton: { minHeight: 44, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 17, borderRadius: 12, backgroundColor: appColors.primary },
  applyFilterText: { color: appColors.surface, fontSize: 13, fontWeight: '800' },
  clearFilterButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, borderRadius: 12, backgroundColor: appColors.primarySoft },
  clearFilterText: { color: appColors.primaryDark, fontSize: 13, fontWeight: '800' },
  filterButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  filterSelected: { borderColor: appColors.primary, backgroundColor: appColors.primarySoft },
  filterText: { color: appColors.muted, fontSize: 12, fontWeight: '700' },
  filterTextSelected: { color: appColors.primaryDark },
  disabled: { opacity: 0.35 },
  pagination: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  loading: { marginTop: 30, marginBottom: 18 },
  pressed: { opacity: 0.75 },
});
