import {confirmDiscard, ReviewSection} from '@/components/ui/clinical-controls';
import { useCallback, useEffect, useRef, useState } from "react";
import { usePreventRemove,router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiRequestError } from "@/api/client";
import { appColors } from "@/constants/app-theme";
import type { Session } from "@/features/auth/session";
import {
  medicalRecordsApi,
  type ClassificationQuestion,
} from "@/features/doctor/medical-records-api";
import { getDemoRole } from "@/features/navigation/feature-routes";
import {
  doctorPatientsApi,
  type DoctorPatient,
} from "@/features/doctor/patients-api";
import { typography } from "@/constants/typography";

export function CreateMedicalRecord({ session }: { session: Session }) {
  const isDoctor = getDemoRole(session.user) === "doctor";
  const [questions, setQuestions] = useState<ClassificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientResults, setPatientResults] = useState<DoctorPatient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<DoctorPatient | null>(
    null,
  );
  const [searchingPatient, setSearchingPatient] = useState(false);
  const [patientSearchCompleted, setPatientSearchCompleted] = useState(false);
  const [patientSearchError, setPatientSearchError] = useState<string | null>(
    null,
  );
  const patientSearchSequence = useRef(0);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuestions = useCallback(
    async (active: () => boolean) => {
      setLoading(true);
      setError(null);
      try {
        const result =
          await medicalRecordsApi.getClassificationQuestions(session);
        if (active()) {
          setQuestions(result);
          setActiveQuestionIndex(0);
        }
      } catch (caught) {
        if (active())
          setError(
            caught instanceof Error
              ? caught.message
              : "Không tải được câu hỏi phân loại.",
          );
      } finally {
        if (active()) setLoading(false);
      }
    },
    [session],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadQuestions(() => active);
      return () => {
        active = false;
      };
    }, [loadQuestions]),
  );

  function chooseAnswer(questionId: string, value: string) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
    setError(null);
  }

  const [review,setReview]=useState(false);
  const [returning,setReturning]=useState(false);
  const [leaving,setLeaving]=useState(false);
  const disableGuard=usePreventRemove(!leaving && !!Object.keys(answers).length,({repeat})=>{
    if(!creating)confirmDiscard(()=>{setLeaving(true);repeat()})
  });
  const currentQuestion = questions[activeQuestionIndex];

  function nextQuestion() {
    if (!currentQuestion) return;
    if (!answers[currentQuestion.question_id]) {
      setError(`Vui lòng trả lời: ${currentQuestion.question_text}`);
      return;
    }
    setError(null);
    if(returning || activeQuestionIndex===questions.length-1){setReview(true);setReturning(false);return}
    setActiveQuestionIndex((index) =>
      Math.min(index + 1, questions.length - 1),
    );
  }

  const searchPatients = useCallback(
    async (query: string) => {
      if (!query) return;
      const sequence = ++patientSearchSequence.current;
      setSearchingPatient(true);
      setPatientSearchCompleted(false);
      setPatientSearchError(null);
      setPatientResults([]);
      try {
        const results = await doctorPatientsApi.search(
          session,
          /\d/.test(query) && !/\D/.test(query)
            ? { phone: query }
            : { full_name: query },
        );
        if (sequence === patientSearchSequence.current) {
          setPatientResults(results);
          setPatientSearchCompleted(true);
        }
      } catch (caught) {
        if (sequence === patientSearchSequence.current)
          setPatientSearchError(
            caught instanceof Error
              ? caught.message
              : "Không tìm được bệnh nhân.",
          );
      } finally {
        if (sequence === patientSearchSequence.current)
          setSearchingPatient(false);
      }
    },
    [session],
  );

  useEffect(() => {
    const query = patientQuery.trim();
    if (!isDoctor || selectedPatient || query.length < 2) return;
    const timer = setTimeout(() => {
      void searchPatients(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [patientQuery, selectedPatient, isDoctor, searchPatients]);

  async function classify() {
    if (creating) return;
    if (isDoctor && !selectedPatient) {
      setError("Vui lòng chọn bệnh nhân trước khi tạo bệnh án.");
      return;
    }
    const missing = questions.find(
      (question) => !answers[question.question_id],
    );
    if (missing) {
      setError(`Vui lòng trả lời: ${missing.question_text}`);
      return;
    }
    if (!questions.length) {
      setError(
        "Máy chủ chưa cung cấp câu hỏi phân loại nên chưa thể tạo bệnh án.",
      );
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const result = await medicalRecordsApi.classify(
        session,
        questions.map((question) => ({
          question_id: question.question_id,
          option_value: answers[question.question_id],
        })),
      );
      const created = await medicalRecordsApi.create(session, {
        template_id: result.template_id,
        ...(isDoctor && selectedPatient
          ? { patient_id: selectedPatient.user_id }
          : {}),
      });
      if (
        !Number.isSafeInteger(created.medical_record_id) ||
        created.medical_record_id < 1
      ) {
        throw new ApiRequestError({
          kind: "api",
          operation: "POST /medical_records",
          apiCode: "1001",
          message:
            "Máy chủ xác nhận đã tạo nhưng không trả về mã bệnh án hợp lệ.",
        });
      }
      setLeaving(true);disableGuard();
      router.replace({
        pathname: "/medical-records/[id]",
        params: { id: String(created.medical_record_id) },
      });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không tạo được bệnh án.",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, !isDoctor && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={!isDoctor && styles.patientHeader}>
          {!isDoctor ? (
            <Text style={styles.patientHeaderEyebrow}>HỒ SƠ KHÁM MỚI</Text>
          ) : null}
          <Text style={[styles.title, !isDoctor && styles.patientHeaderTitle]}>
            Tạo bệnh án
          </Text>
          <Text
            style={[styles.subtitle, !isDoctor && styles.patientHeaderText]}
          >
            {isDoctor
              ? "Chọn bệnh nhân và trả lời câu hỏi ban đầu."
              : "Trả lời câu hỏi ban đầu, sau đó hoàn thiện hồ sơ theo từng mục."}
          </Text>
        </View>

        {isDoctor ? (
          <View style={styles.field}>
            <Text style={styles.label}>Chọn bệnh nhân *</Text>
            <TextInput
              accessibilityLabel="Tìm bệnh nhân"
              onChangeText={(value) => {
                patientSearchSequence.current += 1;
                setSearchingPatient(false);
                setPatientSearchCompleted(false);
                setPatientQuery(value);
                setSelectedPatient(null);
                setPatientResults([]);
                setPatientSearchError(null);
              }}
              onSubmitEditing={() => {
                if (!selectedPatient) void searchPatients(patientQuery.trim());
              }}
              placeholder="Tìm theo tên hoặc số điện thoại"
              returnKeyType="search"
              style={styles.input}
              value={selectedPatient ? selectedPatient.full_name : patientQuery}
            />
            {searchingPatient ? (
              <ActivityIndicator color={appColors.primary} />
            ) : null}
            {patientSearchError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {patientSearchError}
              </Text>
            ) : null}
            {patientSearchCompleted &&
            patientResults.length === 0 &&
            !selectedPatient ? (
              <Text style={styles.hint}>Không tìm thấy bệnh nhân phù hợp.</Text>
            ) : null}
            {patientResults.map((patient) => (
              <Pressable
                key={patient.user_id}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: selectedPatient?.user_id === patient.user_id,
                }}
                onPress={() => {
                  Keyboard.dismiss();
                  patientSearchSequence.current += 1;
                  setSelectedPatient(patient);
                  setPatientQuery(patient.full_name);
                  setPatientResults([]);
                  setPatientSearchCompleted(false);
                }}
                style={[
                  styles.patientOption,
                  selectedPatient?.user_id === patient.user_id &&
                    styles.optionSelected,
                ]}
              >
                <Text style={styles.patientName}>{patient.full_name}</Text>
                <Text style={styles.hint}>
                  {patient.phone} · Mã {patient.user_id}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={appColors.primary} style={styles.loading} />
        ) : null}
        {!loading && !error && questions.length === 0 ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>Chưa có câu hỏi phân loại</Text>
            <Text style={styles.hint}>
              Máy chủ trả về danh sách rỗng; không thể chọn mẫu bệnh án.
            </Text>
          </View>
        ) : null}
        {review && <View style={{gap:12}}>
          <Text style={styles.sectionTitle}>Xác nhận thông tin</Text>
          {questions.map((q,i)=><ReviewSection key={q.question_id} title={q.question_text} value={q.options.find(o=>o.option_value===answers[q.question_id])?.option_text??''} edit={creating?undefined:()=>{setReview(false);setReturning(true);setActiveQuestionIndex(i)}}/>)}
        </View>}
        {!loading && currentQuestion && !review ? (
          <View style={styles.progressBlock}>
            <Text style={styles.progressLabel}>
              CÂU HỎI {activeQuestionIndex + 1} / {questions.length}
            </Text>
            <Text style={styles.sectionTitle}>Trả lời câu hỏi ban đầu</Text>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: questions.length,
                now: activeQuestionIndex + 1,
              }}
              style={styles.progressTrack}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${((activeQuestionIndex + 1) / questions.length) * 100}%`,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}
        {!loading && currentQuestion && !review
          ? [currentQuestion].map((question) => (
              <View key={question.question_id} style={styles.question}>
                <Text style={styles.label}>{question.question_text} *</Text>
                {question.options.map((option) => {
                  const selected =
                    answers[question.question_id] === option.option_value;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      key={option.id}
                      onPress={() =>
                        chooseAnswer(question.question_id, option.option_value)
                      }
                      style={[styles.option, selected && styles.optionSelected]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          selected && styles.optionTextSelected,
                        ]}
                      >
                        {selected ? "✓  " : ""}
                        {option.option_text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))
          : null}

        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            {questions.length === 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void loadQuestions(() => true)}
              >
                <Text style={styles.link}>Tải lại câu hỏi</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {currentQuestion ? (
          <View style={styles.actions}>
            {activeQuestionIndex > 0 || review ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setError(null);
                  if(review){setReview(false);setActiveQuestionIndex(questions.length-1);return}
                  setReturning(false);setActiveQuestionIndex((index) => index - 1);
                }}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryText}>← Quay lại</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={loading || creating}
              onPress={() =>
                !review
                  ? nextQuestion()
                  : void classify()
              }
              style={[
                styles.primaryButton,
                styles.actionPrimary,
                (loading || creating) && styles.disabled,
              ]}
            >
              <Text style={styles.primaryText}>
                {creating
                  ? "Đang tạo bệnh án..."
                  : !review
                    ? "Tiếp tục →"
                    : "Tạo bệnh án →"}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F5F7FB" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 44,
  },
  patientHeader: { padding: 16, borderRadius: 16, backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1 },
  patientHeaderEyebrow: {
    color: appColors.primary,
    fontSize: 12,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  patientHeaderTitle: {
    marginTop: 12,
    color: appColors.ink,
    fontFamily: typography.extraBold,
    fontSize: 23,
    lineHeight: 35,
  },
  patientHeaderText: {
    marginTop: 8,
    color: appColors.body,
    fontSize: 15,
    lineHeight: 23,
  },
  title: {
    color: appColors.ink,
    fontSize: 29,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  subtitle: {
    marginTop: 8,
    color: appColors.muted,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.regular,
  },
  progressBlock: { marginTop: 32 },
  progressLabel: {
    color: appColors.primaryDark,
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: typography.bold,
  },
  sectionTitle: {
    marginTop: 8,
    color: appColors.ink,
    fontSize: 19,
    lineHeight: 27,
    fontFamily: typography.bold,
  },
  progressTrack: {
    height: 6,
    marginTop: 16,
    borderRadius: 99,
    overflow: "hidden",
    backgroundColor: appColors.border,
  },
  progressFill: {
    height: 6,
    borderRadius: 99,
    backgroundColor: appColors.primary,
  },
  field: { marginTop: 22, gap: 8 },
  label: {
    color: appColors.ink,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
    fontFamily: typography.medium,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 13,
    backgroundColor: appColors.surface,
    color: appColors.ink,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  patientOption: {
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    backgroundColor: appColors.surface,
    padding: 12,
  },
  patientName: { color: appColors.ink, fontSize: 15, fontWeight: "600" },
  hint: {
    marginTop: 5,
    color: appColors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.medium,
  },
  question: {
    marginTop: 22,
    gap: 12,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  option: {
    minHeight: 54,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  optionSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  optionText: {
    color: appColors.ink,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: typography.medium,
  },
  optionTextSelected: {
    color: appColors.primaryDark,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  notice: {
    marginTop: 20,
    padding: 18,
    borderRadius: 16,
    backgroundColor: appColors.surface,
  },
  noticeTitle: {
    color: appColors.ink,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  errorCard: {
    marginTop: 18,
    padding: 17,
    borderRadius: 15,
    backgroundColor: appColors.surface,
    borderWidth: 1,
    borderColor: "#F3C7CC",
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: typography.medium,
  },
  link: {
    marginTop: 12,
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  primaryButton: {
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
    borderRadius: 14,
    backgroundColor: appColors.primary,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 24,
  },
  actionPrimary: { flex: 1, marginTop: 0 },
  secondaryButton: {
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  secondaryText: {
    color: appColors.ink,
    fontSize: 15,
    fontFamily: typography.semiBold,
  },
  primaryText: {
    color: appColors.surface,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  disabled: { opacity: 0.45 },
  loading: { marginTop: 25 },
});
