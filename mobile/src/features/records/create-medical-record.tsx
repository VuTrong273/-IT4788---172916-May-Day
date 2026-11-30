import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiRequestError } from '@/api/client';
import { appColors } from '@/constants/app-theme';
import type { Session } from '@/features/auth/session';
import {
  medicalRecordsApi,
  type ClassificationQuestion,
} from '@/features/doctor/medical-records-api';
import { getDemoRole } from '@/features/navigation/feature-routes';
import { doctorPatientsApi, type DoctorPatient } from '@/features/doctor/patients-api';
import { typography } from '@/constants/typography';

export function CreateMedicalRecord({ session }: { session: Session }) {
  const isDoctor = getDemoRole(session.user) === 'doctor';
  const [questions, setQuestions] = useState<ClassificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [patientQuery, setPatientQuery] = useState('');
  const [patientResults, setPatientResults] = useState<DoctorPatient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<DoctorPatient | null>(null);
  const [searchingPatient, setSearchingPatient] = useState(false);
  const [patientSearchCompleted, setPatientSearchCompleted] = useState(false);
  const [patientSearchError, setPatientSearchError] = useState<string | null>(null);
  const patientSearchSequence = useRef(0);
  const [template, setTemplate] = useState<{ template_id: string; template_name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [classifying, setClassifying] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuestions = useCallback(async (active: () => boolean) => {
    setLoading(true);
    setError(null);
    try {
      const result = await medicalRecordsApi.getClassificationQuestions(session);
      if (active()) {
        setQuestions(result);
        setTemplate(null);
      }
    } catch (caught) {
      if (active()) setError(caught instanceof Error ? caught.message : 'Không tải được câu hỏi phân loại.');
    } finally {
      if (active()) setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void loadQuestions(() => active);
    return () => { active = false; };
  }, [loadQuestions]));

  function chooseAnswer(questionId: string, value: string) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
    setTemplate(null);
    setError(null);
  }

  const searchPatients = useCallback(async (query: string) => {
    if (!query) return;
    const sequence = ++patientSearchSequence.current;
    setSearchingPatient(true);
    setPatientSearchCompleted(false);
    setPatientSearchError(null);
    setPatientResults([]);
    try {
      const results = await doctorPatientsApi.search(session, /\d/.test(query) && !/\D/.test(query)
        ? { phone: query }
        : { full_name: query });
      if (sequence === patientSearchSequence.current) {
        setPatientResults(results);
        setPatientSearchCompleted(true);
      }
    } catch (caught) {
      if (sequence === patientSearchSequence.current) setPatientSearchError(caught instanceof Error ? caught.message : 'Không tìm được bệnh nhân.');
    } finally {
      if (sequence === patientSearchSequence.current) setSearchingPatient(false);
    }
  }, [session]);

  useEffect(() => {
    const query = patientQuery.trim();
    if (!isDoctor || selectedPatient || query.length < 2) return;
    const timer = setTimeout(() => { void searchPatients(query); }, 300);
    return () => clearTimeout(timer);
  }, [patientQuery, selectedPatient, isDoctor, searchPatients]);

  async function classify() {
    if (classifying) return;
    const missing = questions.find((question) => !answers[question.question_id]);
    if (missing) {
      setError(`Vui lòng trả lời: ${missing.question_text}`);
      return;
    }
    if (!questions.length) {
      setError('Máy chủ chưa cung cấp câu hỏi phân loại nên chưa thể tạo bệnh án.');
      return;
    }

    setClassifying(true);
    setError(null);
    try {
      const result = await medicalRecordsApi.classify(
        session,
        questions.map((question) => ({
          question_id: question.question_id,
          option_value: answers[question.question_id],
        })),
      );
      setTemplate(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không phân loại được bệnh án.');
    } finally {
      setClassifying(false);
    }
  }

  async function createRecord() {
    if (!template || creating) return;
    const parsedPatientId = selectedPatient?.user_id;
    if (isDoctor && !parsedPatientId) {
      setError('Vui lòng chọn bệnh nhân trước khi tạo bệnh án.');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const created = await medicalRecordsApi.create(session, {
        template_id: template.template_id,
        ...(isDoctor && parsedPatientId ? { patient_id: parsedPatientId } : {}),
      });
      if (!Number.isSafeInteger(created.medical_record_id) || created.medical_record_id < 1) {
        throw new ApiRequestError({
          kind: 'api',
          operation: 'POST /medical_records',
          apiCode: '1001',
          message: 'Máy chủ xác nhận đã tạo nhưng không trả về mã bệnh án hợp lệ.',
        });
      }
      router.replace({
        pathname: '/medical-records/[id]',
        params: { id: String(created.medical_record_id) },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không tạo được bệnh án.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>BỆNH ÁN / TẠO MỚI</Text>
        <Text style={styles.title}>Tạo bệnh án</Text>
        <Text style={styles.subtitle}>
          Trả lời câu hỏi về thời gian xuất hiện triệu chứng để chọn phiếu khai thác phù hợp. Bác sĩ sẽ khám và xác nhận chẩn đoán.
        </Text>

        {isDoctor ? (
          <View style={styles.field}>
            <Text style={styles.label}>Bệnh nhân *</Text>
            <TextInput
              accessibilityLabel="Tìm bệnh nhân"
              onChangeText={(value) => { patientSearchSequence.current += 1; setSearchingPatient(false); setPatientSearchCompleted(false); setPatientQuery(value); setSelectedPatient(null); setPatientResults([]); setPatientSearchError(null); }}
              onSubmitEditing={() => { if (!selectedPatient) void searchPatients(patientQuery.trim()); }}
              placeholder="Tìm theo tên hoặc số điện thoại"
              returnKeyType="search"
              style={styles.input}
              value={selectedPatient ? selectedPatient.full_name : patientQuery}
            />
            {searchingPatient ? <ActivityIndicator color={appColors.primary} /> : null}
            {patientSearchError ? <Text accessibilityRole="alert" style={styles.errorText}>{patientSearchError}</Text> : null}
            {patientSearchCompleted && patientResults.length === 0 && !selectedPatient ? <Text style={styles.hint}>Không tìm thấy bệnh nhân phù hợp.</Text> : null}
            {patientResults.map((patient) => (
              <Pressable key={patient.user_id} accessibilityRole="radio" accessibilityState={{ selected: selectedPatient?.user_id === patient.user_id }} onPress={() => { Keyboard.dismiss(); patientSearchSequence.current += 1; setSelectedPatient(patient); setPatientQuery(patient.full_name); setPatientResults([]); setPatientSearchCompleted(false); }} style={[styles.patientOption, selectedPatient?.user_id === patient.user_id && styles.optionSelected]}>
                <Text style={styles.patientName}>{patient.full_name}</Text>
                <Text style={styles.hint}>{patient.phone} · Mã {patient.user_id}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {loading ? <ActivityIndicator color={appColors.primary} style={styles.loading} /> : null}
        {!loading && !error && questions.length === 0 ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>Chưa có câu hỏi phân loại</Text>
            <Text style={styles.hint}>Máy chủ trả về danh sách rỗng; không thể chọn mẫu bệnh án.</Text>
          </View>
        ) : null}
        {!loading ? questions.map((question) => (
          <View key={question.question_id} style={styles.question}>
            <Text style={styles.label}>{question.question_text} *</Text>
            {question.options.map((option) => {
              const selected = answers[question.question_id] === option.option_value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  key={option.id}
                  onPress={() => chooseAnswer(question.question_id, option.option_value)}
                  style={[styles.option, selected && styles.optionSelected]}>
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                    {selected ? '● ' : '○ '}{option.option_text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )) : null}

        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadQuestions(() => true)}>
              <Text style={styles.link}>Tải lại câu hỏi</Text>
            </Pressable>
          </View>
        ) : null}

        {template ? (
          <View style={styles.templateCard}>
            <Text style={styles.templateLabel}>MẪU PHIẾU ĐƯỢC ĐỀ XUẤT</Text>
            <Text style={styles.templateName}>{template.template_name}</Text>
            <Text style={styles.hint}>Mã mẫu: {template.template_id}</Text>
          </View>
        ) : null}

        {template ? (
          <Pressable
            accessibilityRole="button"
            disabled={creating}
            onPress={() => void createRecord()}
            style={[styles.primaryButton, creating && styles.disabled]}>
            <Text style={styles.primaryText}>{creating ? 'Đang tạo...' : 'Tạo bệnh án'}</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={loading || classifying || questions.length === 0}
            onPress={() => void classify()}
            style={[styles.primaryButton, (loading || classifying || questions.length === 0) && styles.disabled]}>
            <Text style={styles.primaryText}>{classifying ? 'Đang xác nhận...' : 'Xác nhận mẫu phiếu'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  content: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 28, paddingBottom: 44 },
  eyebrow: { color: appColors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1, fontFamily: typography.medium },
  title: { marginTop: 12, color: appColors.ink, fontSize: 29, fontWeight: '800', fontFamily: typography.medium },
  subtitle: { marginTop: 8, color: appColors.muted, fontSize: 14, lineHeight: 21 },
  field: { marginTop: 22, gap: 8 },
  label: { color: appColors.ink, fontSize: 15, fontWeight: '700', lineHeight: 22, fontFamily: typography.medium },
  input: { minHeight: 50, borderWidth: 1, borderColor: appColors.border, borderRadius: 13, backgroundColor: appColors.surface, color: appColors.ink, paddingHorizontal: 14, fontSize: 16 },
  patientOption: { borderWidth: 1, borderColor: appColors.border, borderRadius: 12, backgroundColor: appColors.surface, padding: 12 },
  patientName: { color: appColors.ink, fontSize: 15, fontWeight: '700' },
  hint: { marginTop: 5, color: appColors.muted, fontSize: 13, lineHeight: 19, fontFamily: typography.medium },
  question: { marginTop: 22, gap: 9, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface },
  option: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 11, borderWidth: 1, borderColor: appColors.border },
  optionSelected: { borderColor: appColors.primary, backgroundColor: appColors.primarySoft },
  optionText: { color: appColors.ink, fontSize: 14, fontFamily: typography.medium },
  optionTextSelected: { color: appColors.primaryDark, fontWeight: '700', fontFamily: typography.medium },
  templateCard: { marginTop: 22, padding: 19, borderRadius: 16, backgroundColor: appColors.primarySoft },
  templateLabel: { color: appColors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  templateName: { marginTop: 8, color: appColors.ink, fontSize: 18, fontWeight: '800', fontFamily: typography.medium },
  notice: { marginTop: 20, padding: 18, borderRadius: 16, backgroundColor: appColors.surface },
  noticeTitle: { color: appColors.ink, fontSize: 16, fontWeight: '800', fontFamily: typography.medium },
  errorCard: { marginTop: 18, padding: 17, borderRadius: 15, backgroundColor: appColors.surface, borderWidth: 1, borderColor: '#F3C7CC' },
  errorText: { color: '#A62F3D', fontSize: 14, lineHeight: 20, fontFamily: typography.medium },
  link: { marginTop: 12, color: appColors.primary, fontSize: 14, fontWeight: '800', fontFamily: typography.medium },
  primaryButton: { minHeight: 52, justifyContent: 'center', alignItems: 'center', marginTop: 24, borderRadius: 14, backgroundColor: appColors.primary },
  primaryText: { color: appColors.surface, fontSize: 15, fontWeight: '800', fontFamily: typography.medium },
  disabled: { opacity: 0.45 },
  loading: { marginTop: 25 },
});
