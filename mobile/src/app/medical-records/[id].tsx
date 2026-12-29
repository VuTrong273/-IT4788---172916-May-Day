import {confirmDiscard} from '@/components/ui/clinical-controls';
import { reversedInterval,scheduledDate } from '@/features/event-time';
import { type ComponentRef,useRef,useCallback, useMemo, useState } from "react";
import { usePreventRemove,router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appColors } from "@/constants/app-theme";
import { ClinicalRecordPanel } from "@/features/clinical/clinical-record-panel";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import {
  QuestionImageWorkflow,
  RecordImageLibrary,
} from "@/features/records/record-image-workflows";
import {
  medicalRecordsApi,
  receivingDoctorLabel,
  type AnswerInput,
  type MedicalRecord,
  type MedicalRecordAnswer,
  type MedicalRecordSummary,
  type MedicalRecordTemplate,
  type MedicalRecordStatus,
  type TemplateQuestion,
} from "@/features/doctor/medical-records-api";
import { getDemoRole } from "@/features/navigation/feature-routes";
import { onsetDateError } from "@/features/records/history-date";
import { canAccess } from "@/features/auth/permissions";
import { DatePickerField } from "@/features/uas7/date-picker-field";
import { validateRecordAnswer } from "@/features/doctor/record-answer-validation";

type QuestionDraft = {
  optionId?: number;
  values: string[];
  text: string;
};

const emptyDraft = (): QuestionDraft => ({ values: [], text: "" });

function dateLabel(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Ngày tạo không hợp lệ"
    : parsed.toLocaleString("vi-VN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function statusLabel(status: MedicalRecordStatus) {
  if (status === "pending") return "Chờ tiếp nhận";
  if (status === "in_progress") return "Đang khám";
  return "Đã hoàn tất";
}

function parseAnswerValue(value: unknown): string[] {
  if (Array.isArray(value))
    return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") return [value];
  return [];
}

function answerDrafts(
  template: MedicalRecordTemplate,
  answers: MedicalRecordAnswer[],
): Record<string, QuestionDraft> {
  const result: Record<string, QuestionDraft> = {};
  for (const section of template.sections) {
    for (const question of section.questions) {
      const answer = answers.find(
        (item) => item.question_id === question.question_id,
      );
      if (!answer) continue;
      result[question.question_id] = {
        optionId: answer.question_option_id ?? undefined,
        values: parseAnswerValue(answer.answer_value),
        text: answer.answer_text ?? "",
      };
    }
  }
  return result;
}

function selectedValue(
  question: TemplateQuestion,
  draft?: QuestionDraft,
): string[] {
  if (!draft) return [];
  const option = question.options?.find((item) => item.id === draft.optionId);
  return [draft.text, ...draft.values, ...(option ? [option.option_value] : [])];
}

function isQuestionVisible(
  question: TemplateQuestion,
  questionsById: Map<string, TemplateQuestion>,
  drafts: Record<string, QuestionDraft>,
  visited = new Set<string>(),
): boolean {
  if (!question.parent_question_id || !question.show_if_answer) return true;
  try {
    const conditions = JSON.parse(question.show_if_answer) as Record<
      string,
      string[]
    >;
    const allowed = conditions[question.parent_question_id];
    if (!Array.isArray(allowed)) return true;
    const parent = questionsById.get(question.parent_question_id);
    if (!parent) return true;
    if(visited.has(question.question_id))return false;
    visited.add(question.question_id);
    if(!isQuestionVisible(parent,questionsById,drafts,visited))return false;
    const parentValues = selectedValue(
      parent,
      drafts[question.parent_question_id],
    );
    return parentValues.some((value) => allowed.includes(value));
  } catch {
    // An invalid display condition must not silently hide clinical questions.
    return true;
  }
}

export default function MedicalRecordDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const session = useAuthenticatedSession();
  const id = Number(rawId);
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [summary, setSummary] = useState<MedicalRecordSummary | null>(null);
  const [answers, setAnswers] = useState<MedicalRecordAnswer[]>([]);
  const [template, setTemplate] = useState<MedicalRecordTemplate | null>(null);
  const [drafts, setDrafts] = useState<Record<string, QuestionDraft>>({});
  const [expandedSectionId, setExpandedSectionId] = useState<number | null>(
    null,
  );
  const [sectionMapExpanded, setSectionMapExpanded] = useState(false);
  const [recordDetailsExpanded, setRecordDetailsExpanded] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [loading, setLoading] = useState(true);
  const [answersLoading, setAnswersLoading] = useState(true);
  const [savingAnswers, setSavingAnswers] = useState(false);
  const [editingAnswers, setEditingAnswers] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [imageRefreshToken, setImageRefreshToken] = useState(0);
  const [confirming, setConfirming] = useState<
    "accept" | "complete" | "delete" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [answersError, setAnswersError] = useState<string | null>(null);
  const [answersReadError, setAnswersReadError] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const scroll=useRef<ComponentRef<typeof ScrollView>>(null);
  const fields=useRef(new Map<string,ComponentRef<typeof View>>());
  const [dirty,setDirty]=useState(false);
  const [fieldError,setFieldError]=useState<string|null>(null);
  const [leaving,setLeaving]=useState(false);
  usePreventRemove(!leaving && dirty,({repeat})=>{
    if(!savingAnswers)confirmDiscard(()=>{setDirty(false);setLeaving(true);repeat()})
  });
  const load = useCallback(
    async (active: () => boolean) => {
      if (!session || !Number.isSafeInteger(id) || id < 1) {
        if (active()) {
          setError("Mã bệnh án không hợp lệ.");
          setLoading(false);
        }
        return;
      }
      if (!canAccess(session, "GET", `/medical_records/${id}`)) {
        if (active()) {
          setRecord(null);
          setError("Bạn chưa được cấp quyền xem bệnh án.");
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setAnswersLoading(true);
      setError(null);
      setSummaryError(null);
      setAnswersError(null);
      setAnswersReadError(null);
      setTemplateError(null);
      setSuccess(null);
      setRecord(null);
      setSummary(null);
      setAnswers([]);
      setTemplate(null);
      setDrafts({});
      setEditingAnswers(false);
      setExpandedSectionId(null);

      const [detailResult, summaryResult] = await Promise.allSettled([
        medicalRecordsApi.get(session, id),
        canAccess(session, "GET", `/medical_records/${id}/summary`)
          ? medicalRecordsApi.summary(session, id)
          : Promise.resolve(null),
      ]);
      if (!active()) return;
      if (detailResult.status === "rejected") {
        setError(
          detailResult.reason instanceof Error
            ? detailResult.reason.message
            : "Không tải được bệnh án.",
        );
        setLoading(false);
        setAnswersLoading(false);
        return;
      }
      const currentRecord = detailResult.value;
      setRecord(currentRecord);
      setInstructions(currentRecord.instructions ?? "");
      if (summaryResult.status === "fulfilled") {
        setSummary(summaryResult.value);
      } else {
        setSummary(null);
        setSummaryError(
          summaryResult.reason instanceof Error
            ? summaryResult.reason.message
            : "Không tải được tóm tắt bệnh án.",
        );
      }
      setLoading(false);

      const [answerResult, templateResult] = await Promise.allSettled([
        canAccess(session, "GET", `/medical_records/${id}/answers`)
          ? medicalRecordsApi.answers(session, id)
          : Promise.resolve([]),
        canAccess(session, "GET", `/templates/${currentRecord.template_id}`)
          ? medicalRecordsApi.template(session, currentRecord.template_id)
          : Promise.resolve(null),
      ]);
      if (!active()) return;
      let currentAnswers: MedicalRecordAnswer[] = [];
      if (answerResult.status === "fulfilled") {
        currentAnswers = answerResult.value;
        setAnswers(currentAnswers);
        setAnswersReadError(null);
      } else {
        setAnswers([]);
        setAnswersReadError(
          answerResult.reason instanceof Error
            ? answerResult.reason.message
            : "Không tải được câu trả lời.",
        );
      }
      if (templateResult.status === "fulfilled" && templateResult.value) {
        setTemplate(templateResult.value);
        setDrafts(answerDrafts(templateResult.value, currentAnswers));
        setTemplateError(null);
      } else {
        setTemplate(null);
        setTemplateError(
          templateResult.status === "rejected" &&
            templateResult.reason instanceof Error
            ? templateResult.reason.message
            : "Bạn chưa được cấp quyền xem mẫu phiếu.",
        );
      }
      setAnswersLoading(false);
    },
    [session, id],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if(!dirty)void load(() => active);
      return () => {
        active = false;
      };
    }, [load,dirty]),
  );

  const role = session ? getDemoRole(session.user) : null;
  const canAccept =
    canAccess(session, "POST", `/medical_records/${id}/accept`) &&
    role === "doctor" &&
    record?.status === "pending" &&
    record.assigned_doctor_id === null;
  const isAssignedDoctor =
    role === "doctor" && record?.assigned_doctor_id === session?.user.user_id;
  const isPatientOwner =
    role === "patient" && record?.patient_id === session?.user.user_id;
  const canComplete =
    canAccess(session, "PUT", `/medical_records/${id}`) &&
    !!isAssignedDoctor &&
    record?.status === "in_progress";
  const canDelete =
    role === "admin" && canAccess(session, "DELETE", `/medical_records/${id}`);
  const canReadClinical =
    role === "admin" || !!isAssignedDoctor || !!isPatientOwner;
  const canViewImages =
    canReadClinical &&
    canAccess(session, "GET", "/image-attachments/user/:user_id");
  const canEditImages =
    canAccess(session, "POST", "/image-attachments/upload-multiple") &&
    record?.status !== "completed" &&
    (!!isAssignedDoctor || !!isPatientOwner);
  const canEditAnswers =
    canAccess(session, "PUT", `/medical_records/${id}/answers`) &&
    record?.status !== "completed" &&
    !answersLoading &&
    !answersReadError &&
    (!!isAssignedDoctor || !!isPatientOwner);

  async function toggleFollowup() {
    if (!session || !record || !isAssignedDoctor || savingAction) return;
    setSavingAction(true);
    setError(null);
    try {
      const updated = await medicalRecordsApi.setFollowup(
        session,
        record.medical_record_id,
        record.followup_active === false,
      );
      setRecord(updated);
      setSuccess(
        updated.followup_active
          ? "Đã mở lại theo dõi tại nhà."
          : "Đã dừng ghi nhật ký tại nhà. Dữ liệu cũ vẫn xem được.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Không cập nhật được theo dõi.",
      );
    } finally {
      setSavingAction(false);
    }
  }

  const questionsById = useMemo(() => {
    const map = new Map<string, TemplateQuestion>();
    for (const section of template?.sections ?? []) {
      for (const question of section.questions)
        map.set(question.question_id, question);
    }
    return map;
  }, [template]);

  function updateDraft(questionId: string, update: Partial<QuestionDraft>) {
    const next={...drafts,[questionId]:{...emptyDraft(),...drafts[questionId],...update}};
    const hidden=Array.from(questionsById.values()).some(q=>{
      const d=next[q.question_id];
      return d && (d.text||d.values.length||d.optionId) && isQuestionVisible(q,questionsById,drafts) && !isQuestionVisible(q,questionsById,next);
    });
    setDirty(true);setFieldError(null);setDrafts(next);
    setSuccess(null);
    setAnswersError(hidden?"Thông tin không còn áp dụng được giữ tạm và không gửi khi lưu.":null);
  }

  function canFillSection(filledBy: "patient" | "doctor" | "patdoc") {
    if (role === "patient")
      return filledBy === "patient" || filledBy === "patdoc";
    if (role === "doctor")
      return filledBy === "doctor" || filledBy === "patdoc";
    return false;
  }

  function answerPayload(): AnswerInput[] {
    if (!template || !record) return [];
    const payload: AnswerInput[] = [];
    for (const section of template.sections) {
      if (!canFillSection(section.filled_by)) continue;
      for (const question of section.questions) {
        if (!isQuestionVisible(question, questionsById, drafts)) continue;
        const draft = drafts[question.question_id] ?? emptyDraft();
        const existing = answers.some(
          (answer) => answer.question_id === question.question_id,
        );
        if (question.type_question === "image") {
          if (!existing)
            payload.push({
              question_id: question.question_id,
              answer_value: [],
            });
          continue;
        }
        if (question.type_question === "checkbox") {
          if (draft.values.length)
            payload.push({
              question_id: question.question_id,
              answer_value: draft.values,
            });
          else if (existing)
            payload.push({ question_id: question.question_id, clear: true });
        } else if (["radio", "select"].includes(question.type_question)) {
          if (draft.optionId !== undefined) {
            payload.push({
              question_id: question.question_id,
              question_option_id: draft.optionId,
            });
          }
        } else if (draft.text.trim()) {
          payload.push({
            question_id: question.question_id,
            answer_text: draft.text.trim(),
          });
        } else if (existing) {
          payload.push({ question_id: question.question_id, clear: true });
        }
      }
    }
    return payload;
  }

  async function saveAnswers() {
    if (!session || !record || !canEditAnswers || savingAnswers || !template)
      return;
    const payload = answerPayload();
    for (const section of template.sections) {
      if (!canFillSection(section.filled_by)) continue;
      const reversed=reversedInterval(section.questions.filter(q=>q.type_question==='date' && isQuestionVisible(q,questionsById,drafts)).map(q=>({...q,answer_text:drafts[q.question_id]?.text})));
      for (const question of section.questions) {
        if (!isQuestionVisible(question, questionsById, drafts)) continue;
        const validationError = question.question_id===reversed?'Thời điểm kết thúc phải sau hoặc bằng thời điểm bắt đầu.':onsetDateError(question.question_id, drafts[question.question_id]?.text) ?? validateRecordAnswer(question,drafts[question.question_id]?.text??'');
        if(validationError){
          setExpandedSectionId(section.section_id);
          setFieldError(question.question_id);
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const node=scroll.current?.getInnerViewRef();
            if(node)fields.current.get(question.question_id)?.measureLayout(node,(_,y)=>scroll.current?.scrollTo({y:Math.max(0,y-16)}));
          }));
          setAnswersError(validationError);
          return;
        }
      }
    }
    if (!payload.length) {
      setAnswersError("Chưa có câu trả lời để lưu.");
      return;
    }
    setSavingAnswers(true);
    setAnswersError(null);
    setSuccess(null);
    try {
      const result = await medicalRecordsApi.saveAnswers(
        session,
        record.medical_record_id,
        payload,
      );
      setSuccess(`Đã lưu ${result.count} câu trả lời từ máy chủ.`);
      try {
        const updated = await medicalRecordsApi.answers(
          session,
          record.medical_record_id,
        );
        setAnswers(updated);
        setDrafts(answerDrafts(template, updated));
        setDirty(false);setEditingAnswers(false);
      } catch (caught) {
        setAnswersReadError(
          `Máy chủ đã xác nhận lưu ${result.count} câu trả lời, nhưng không tải lại được dữ liệu: ${
            caught instanceof Error ? caught.message : "Lỗi đọc dữ liệu."
          }`,
        );
      }
    } catch (caught) {
      setAnswersError(
        caught instanceof Error
          ? caught.message
          : "Không lưu được câu trả lời.",
      );
    } finally {
      setSavingAnswers(false);
    }
  }

  async function runAction() {
    if (!session || !record || !confirming || savingAction) return;
    const action = confirming;
    setSavingAction(true);
    setError(null);
    setSuccess(null);
    try {
      if (action === "accept") {
        await medicalRecordsApi.accept(session, record.medical_record_id);
        setConfirming(null);
        setSuccess("Máy chủ đã tiếp nhận bệnh án.");
        await load(() => true);
      } else if (action === "complete") {
        await medicalRecordsApi.complete(
          session,
          record.medical_record_id,
          instructions,
        );
        setConfirming(null);
        setSuccess("Máy chủ đã hoàn tất bệnh án.");
        await load(() => true);
      } else {
        await medicalRecordsApi.delete(session, record.medical_record_id);
        setConfirming(null);
        router.back();
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Không thể cập nhật bệnh án.",
      );
    } finally {
      setSavingAction(false);
    }
  }

  function renderQuestion(question: TemplateQuestion) {
    const draft = drafts[question.question_id] ?? emptyDraft();
    if (!isQuestionVisible(question, questionsById, drafts)) return null;
    const editable =
      !!canEditAnswers &&
      editingAnswers &&
      !!record &&
      canFillSection(
        template?.sections.find((section) =>
          section.questions.some(
            (item) => item.question_id === question.question_id,
          ),
        )?.filled_by ?? "patdoc",
      );
    const isChoice = ["radio", "select"].includes(question.type_question);
    const isCheckbox = question.type_question === "checkbox";
    const isText = ["text", "textarea", "number", "date"].includes(
      question.type_question,
    );
    const isImage = question.type_question === "image";
    const previousAnswer = answers.find(
      (answer) => answer.question_id === question.question_id,
    );
    const selectedOption = question.options?.find(
      (option) => option.id === draft.optionId,
    );
    const displayValue =
      selectedOption?.option_text ??
      (draft.values.length ? draft.values.join(", ") : draft.text) ??
      previousAnswer?.answer_text ??
      "";

    return (
      <View collapsable={false} ref={el=>{if(el)fields.current.set(question.question_id,el);else fields.current.delete(question.question_id)}} key={question.question_id} style={styles.question}>
        <Text style={styles.questionTitle}>
          {question.question_text}
          {question.is_required === 1 ? " *" : ""}
        </Text>
        {question.help_text ? (
          <Text style={styles.help}>{question.help_text}</Text>
        ) : null}
        {editable && (isChoice || isCheckbox)
          ? question.options?.map((option) => {
              const selected = isCheckbox
                ? draft.values.includes(option.option_value)
                : draft.optionId === option.id;
              return (
                <Pressable
                  accessibilityRole={isCheckbox ? "checkbox" : "radio"}
                  accessibilityState={{ checked: selected, selected }}
                  key={option.id}
                  onPress={() => {
                    if (isCheckbox) {
                      updateDraft(question.question_id, {
                        values: selected
                          ? draft.values.filter(
                              (value) => value !== option.option_value,
                            )
                          : [...draft.values, option.option_value],
                      });
                    } else {
                      updateDraft(question.question_id, {
                        optionId: option.id,
                        values: [],
                        text: "",
                      });
                    }
                  }}
                  style={[
                    styles.answerOption,
                    selected && styles.answerOptionSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.answerOptionText,
                      selected && styles.answerOptionTextSelected,
                    ]}
                  >
                    {selected ? "● " : "○ "}
                    {option.option_text}
                  </Text>
                </Pressable>
              );
            })
          : null}
        {editable && question.type_question === "date" ? (
          <DatePickerField
            label="Chọn ngày"
            value={draft.text}
            onChange={(text) => updateDraft(question.question_id, { text, optionId: undefined, values: [] })}
            optional={question.is_required !== 1}
            emptyLabel="Chọn ngày"
            clearLabel="Xóa ngày"
            allowFuture={scheduledDate(question.question_text)}
          />
        ) : editable && isText ? (
          <TextInput
            accessibilityLabel={question.question_text}
            keyboardType={
              question.type_question === "number" ? "decimal-pad" : "default"
            }
            multiline={question.type_question === "textarea"}
            onChangeText={(text) =>
              updateDraft(question.question_id, {
                text,
                optionId: undefined,
                values: [],
              })
            }
            placeholder={question.placeholder ?? "Nhập câu trả lời"}
            style={[
              styles.answerInput,
              question.type_question === "textarea" && styles.multiline,
            ]}
            value={draft.text}
          />
        ) : null}
        {editable && fieldError===question.question_id && <Text style={styles.error}>{answersError}</Text>}
        {editable && !isChoice && !isCheckbox && !isText && !isImage ? (
          <Text style={styles.help}>
            Loại câu hỏi này cần luồng nhập riêng; chưa gửi dữ liệu không hợp
            lệ.
          </Text>
        ) : null}
        {!editable ? (
          <Text style={styles.answerReadOnly}>
            {displayValue ||
              (previousAnswer?.answer_value
                ? JSON.stringify(previousAnswer.answer_value)
                : "Chưa có câu trả lời được máy chủ trả về.")}
          </Text>
        ) : null}
        {record &&
        (isImage ||
          question.allow_image === 1 ||
          selectedOption?.trigger_image_upload === 1) ? (
          <QuestionImageWorkflow
            answer={previousAnswer}
            canEdit={editable}
            onChanged={() => setImageRefreshToken((value) => value + 1)}
            optionValue={
              selectedOption?.trigger_image_upload === 1
                ? selectedOption.option_value
                : undefined
            }
            question={question}
            recordId={record.medical_record_id}
            refreshToken={imageRefreshToken}
            session={session!}
          />
        ) : null}
      </View>
    );
  }

  const patientSections = (template?.sections??[]).map(section=>({...section,questions:section.questions.filter(q=>isQuestionVisible(q,questionsById,drafts))})).filter(section=>section.questions.length);
  const firstPatientSectionId =
    patientSections.find((section) => section.filled_by !== "doctor")
      ?.section_id ?? patientSections[0]?.section_id;
  const activePatientSectionIndex = Math.max(
    0,
    patientSections.findIndex(
      (section) =>
        section.section_id === (expandedSectionId ?? firstPatientSectionId),
    ),
  );
  const activePatientSection = patientSections[activePatientSectionIndex];

  if (!session) return <SafeAreaView style={styles.safeArea} />;
  return (
    <SafeAreaView
      style={[styles.safeArea, role === "patient" && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <ScrollView ref={scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay về trang chính"
          onPress={() => router.replace("/home")}
          style={styles.homeLink}
        >
          <Text style={styles.homeLinkText}>← Trang chính</Text>
        </Pressable>
        <View style={role === "patient" && styles.patientHeader}>
          <Text
            style={[
              styles.eyebrow,
              role === "patient" && styles.patientHeaderEyebrow,
            ]}
          >
            BỆNH ÁN / CHI TIẾT
          </Text>
          <Text
            style={[
              styles.title,
              role === "patient" && styles.patientHeaderTitle,
            ]}
          >
            Bệnh án #{rawId}
          </Text>
          {role === "patient" ? (
            <Text style={styles.patientHeaderText}>
              {record && isPatientOwner
                ? `${dateLabel(record.created_at)} · ${statusLabel(record.status)}\n${receivingDoctorLabel(record)}`
                : "Điền tiếp hoặc xem lại câu trả lời của bạn."}
            </Text>
          ) : null}
        </View>
        {loading ? (
          <ActivityIndicator color={appColors.primary} style={styles.loading} />
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.message}>
            <Text style={styles.error}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void load(() => true)}
            >
              <Text style={styles.retry}>Tải lại</Text>
            </Pressable>
          </View>
        ) : null}
        {success ? (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {success}
          </Text>
        ) : null}

        {!loading && record ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Câu trả lời</Text>
              <Text style={styles.secondary}>
                {isPatientOwner
                  ? "Câu trả lời được lưu ngay khi bạn bấm Lưu. Bác sĩ điền phần khám sau; bạn có thể sửa hoặc bổ sung khi bệnh án chưa hoàn tất."
                  : "Dữ liệu hiển thị theo mẫu phiếu hiện hành."}
              </Text>
              {isPatientOwner && record.status !== 'completed' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/record-form', params: { id: String(id) } })}
                  style={styles.sectionNavButton}
                >
                  <Text style={styles.sectionNavText}>Bổ sung câu chưa trả lời →</Text>
                </Pressable>
              ) : null}
            </View>
            {answersLoading ? (
              <ActivityIndicator
                color={appColors.primary}
                style={styles.loading}
              />
            ) : null}
            {answersReadError ? (
              <View accessibilityLiveRegion="polite" style={styles.message}>
                <Text style={styles.error}>{answersReadError}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void load(() => true)}
                >
                  <Text style={styles.retry}>Tải lại câu trả lời</Text>
                </Pressable>
              </View>
            ) : null}
            {answersError ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorInline}>
                {answersError}
              </Text>
            ) : null}
            {templateError ? (
              <View style={styles.message}>
                <Text style={styles.error}>
                  Không tải được mẫu phiếu/tóm tắt: {templateError}
                </Text>
                <Text style={styles.secondary}>
                  Câu trả lời chưa được diễn giải theo nhãn câu hỏi; không có dữ
                  liệu giả được hiển thị.
                </Text>
              </View>
            ) : null}
            {isPatientOwner && activePatientSection ? (
              <>
                <View style={styles.sectionMap}>
                  <Text style={styles.mapEyebrow}>SƠ ĐỒ BỆNH ÁN</Text>
                  <View style={styles.mapTitleRow}>
                    <Text style={styles.mapTitle}>
                      {patientSections.length} mục trong mẫu phiếu
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: sectionMapExpanded }}
                      onPress={() =>
                        setSectionMapExpanded((current) => !current)
                      }
                      style={styles.mapToggle}
                    >
                      <Text style={styles.mapToggleText}>
                        {sectionMapExpanded ? "Thu gọn" : "Xem sơ đồ"}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.mapProgress}>
                    Mục {activePatientSectionIndex + 1} /{" "}
                    {patientSections.length}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${((activePatientSectionIndex + 1) / patientSections.length) * 100}%`,
                        },
                      ]}
                    />
                  </View>
                  {sectionMapExpanded ? (
                    patientSections.map((section, index) => {
                      const selected =
                        section.section_id === activePatientSection.section_id;
                      return (
                        <Pressable
                          key={section.section_id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Mục ${index + 1}, ${section.title}, ${section.questions.length} câu hỏi`}
                          onPress={() => {
                            setExpandedSectionId(section.section_id);
                            setSectionMapExpanded(false);
                          }}
                          style={[
                            styles.mapRow,
                            selected && styles.mapRowSelected,
                          ]}
                        >
                          <View
                            style={[
                              styles.sectionNumber,
                              selected && styles.sectionNumberActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.sectionNumberText,
                                selected && styles.sectionNumberTextActive,
                              ]}
                            >
                              {String(index + 1).padStart(2, "0")}
                            </Text>
                          </View>
                          <View style={styles.sectionToggleCopy}>
                            <Text
                              style={[
                                styles.mapRowTitle,
                                selected && styles.mapRowTitleSelected,
                              ]}
                            >
                              {section.title}
                            </Text>
                            <Text style={styles.mapRowMeta}>
                              {section.questions.length} câu hỏi ·{" "}
                              {section.filled_by === "doctor"
                                ? "Bác sĩ điền"
                                : "Bạn có thể điền"}
                            </Text>
                          </View>
                          <Text style={styles.mapArrow}>›</Text>
                        </Pressable>
                      );
                    })
                  ) : (
                    <Text style={styles.mapCollapsedTitle}>
                      {activePatientSection.title}
                    </Text>
                  )}
                </View>
                <View style={styles.sectionCard}>
                  <Text style={styles.mapEyebrow}>
                    MỤC {String(activePatientSectionIndex + 1).padStart(2, "0")}
                  </Text>
                  <Text
                    style={[styles.sectionTitle, styles.activeSectionTitle]}
                  >
                    {activePatientSection.title}
                  </Text>
                  <Text style={styles.help}>
                    {activePatientSection.filled_by === "doctor"
                      ? "Phần này do bác sĩ điền."
                      : "Điền thông tin bạn biết trong mục này."}
                  </Text>
                  {activePatientSection.questions.map(renderQuestion)}
                </View>
                <View style={styles.sectionNavigation}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={activePatientSectionIndex === 0}
                    onPress={() => {
                      setExpandedSectionId(
                        patientSections[activePatientSectionIndex - 1]
                          .section_id,
                      );
                      setSectionMapExpanded(false);
                    }}
                    style={[
                      styles.sectionNavButton,
                      activePatientSectionIndex === 0 && styles.disabled,
                    ]}
                  >
                    <Text style={styles.sectionNavText}>← Mục trước</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={
                      activePatientSectionIndex === patientSections.length - 1
                    }
                    onPress={() => {
                      setExpandedSectionId(
                        patientSections[activePatientSectionIndex + 1]
                          .section_id,
                      );
                      setSectionMapExpanded(false);
                    }}
                    style={[
                      styles.sectionNavButton,
                      activePatientSectionIndex ===
                        patientSections.length - 1 && styles.disabled,
                    ]}
                  >
                    <Text style={styles.sectionNavText}>Mục tiếp →</Text>
                  </Pressable>
                </View>
              </>
            ) : template ? (
              template.sections.map((section) => (
                <View key={section.section_id} style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Text style={styles.help}>
                    {section.filled_by === "patdoc"
                      ? "Bệnh nhân hoặc bác sĩ điền"
                      : section.filled_by === "patient"
                        ? "Bệnh nhân điền"
                        : "Bác sĩ điền"}
                  </Text>
                  {section.questions.map(renderQuestion)}
                </View>
              ))
            ) : null}
            {!answersLoading && !answersError && answers.length === 0 ? (
              <View style={styles.message}>
                <Text style={styles.secondary}>
                  Máy chủ trả về chưa có câu trả lời cho bệnh án này.
                </Text>
              </View>
            ) : null}
            {canEditAnswers && template && editingAnswers ? (
              <ActionButton
                label={savingAnswers ? "Đang lưu..." : "Lưu câu trả lời"}
                disabled={savingAnswers || answersLoading}
                onPress={() => void saveAnswers()}
              />
            ) : canEditAnswers && template ? (
              <ActionButton
                label={answers.length ? "Sửa hoặc bổ sung câu trả lời" : "Điền câu trả lời"}
                disabled={answersLoading}
                onPress={() => setEditingAnswers(true)}
              />
            ) : record.status === "completed" ? (
              <Text style={styles.help}>
                Bệnh án đã hoàn tất và chỉ xem được.
              </Text>
            ) : null}
            {isPatientOwner && canViewImages ? (
              <RecordImageLibrary
                canDelete={false}
                canUpload={!!canEditImages}
                compact
                onChanged={() => setImageRefreshToken((value) => value + 1)}
                patientId={record.patient_id}
                recordId={record.medical_record_id}
                refreshToken={imageRefreshToken}
                session={session}
              />
            ) : null}
            {isPatientOwner ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: recordDetailsExpanded }}
                onPress={() => setRecordDetailsExpanded((current) => !current)}
                style={styles.detailsToggle}
              >
                <Text style={styles.detailsToggleText}>
                  {recordDetailsExpanded
                    ? "Thu gọn thông tin bệnh án"
                    : "Xem thông tin và thao tác khác"}
                </Text>
                <Text style={styles.detailsToggleIcon}>
                  {recordDetailsExpanded ? "⌃" : "⌄"}
                </Text>
              </Pressable>
            ) : null}
            {(!isPatientOwner || recordDetailsExpanded) ? (
              <>
            <View style={styles.card}>
              {!isPatientOwner ? (
                <>
              <Text style={styles.label}>BỆNH NHÂN</Text>
              <Text style={styles.value}>
                {summary?.patient_name || `Bệnh nhân #${record.patient_id}`}
              </Text>
              {summaryError ? (
                <Text style={styles.help}>
                  Không tải được tóm tắt: {summaryError}
                </Text>
              ) : null}
              <Text style={styles.secondary}>
                Mã bệnh nhân: {record.patient_id}
              </Text>
              <View style={styles.divider} />
                </>
              ) : null}
              <Text style={styles.label}>TRẠNG THÁI</Text>
              <Text style={styles.value}>{statusLabel(record.status)}</Text>
              <View style={styles.divider} />
              <Text style={styles.label}>MẪU PHIẾU</Text>
              <Text style={styles.value}>
                {template?.name ?? record.template_id}
              </Text>
              <Text style={styles.secondary}>
                Tạo lúc {dateLabel(record.created_at)}
              </Text>
              <Text style={styles.secondary}>
                Theo dõi tại nhà:{" "}
                {record.followup_active === false ? "Đã dừng" : "Đang mở"}
              </Text>
              {isAssignedDoctor &&
              canAccess(session, "PUT", `/medical_records/${id}`) ? (
                <ActionButton
                  label={
                    record.followup_active === false
                      ? "Mở lại theo dõi tại nhà"
                      : "Dừng theo dõi tại nhà"
                  }
                  onPress={() => void toggleFollowup()}
                  disabled={savingAction}
                />
              ) : null}
              {record.completed_at ? (
                <Text style={styles.secondary}>
                  Hoàn tất lúc {dateLabel(record.completed_at)}
                </Text>
              ) : null}
              {record.instructions ? (
                <Text style={styles.secondary}>
                  Lời dặn: {record.instructions}
                </Text>
              ) : null}
            </View>

            {!isPatientOwner && canViewImages ? (
              <RecordImageLibrary
                canDelete={
                  role === "admin" || role === "doctor" || role === "patient"
                }
                canUpload={!!canEditImages}
                onChanged={() => setImageRefreshToken((value) => value + 1)}
                patientId={record.patient_id}
                recordId={record.medical_record_id}
                refreshToken={imageRefreshToken}
                session={session}
              />
            ) : null}

            {canReadClinical ? (
              <ClinicalRecordPanel
                canWrite={!!isAssignedDoctor && record.status === "in_progress"}
                recordId={record.medical_record_id}
                session={session}
              />
            ) : null}

            {isAssignedDoctor &&
            canAccess(
              session,
              "GET",
              `/uas7-scores/patient/${record.patient_id}`,
            ) &&
            ["in_progress", "completed"].includes(record.status) ? (
              <View style={styles.actionCard}>
                <Text style={styles.actionTitle}>Theo dõi UAS7</Text>
                <Text style={styles.secondary}>
                  Chỉ mở dữ liệu bệnh nhân trong bệnh án đang được phân công;
                  máy chủ sẽ xác nhận quyền truy cập.
                </Text>
                <ActionButton
                  label="Xem điểm UAS7"
                  onPress={() =>
                    router.push({
                      pathname: "/feature/[slug]",
                      params: {
                        slug: "uas7",
                        patientId: String(record.patient_id),
                      },
                    })
                  }
                />
              </View>
            ) : null}

            {(isPatientOwner || isAssignedDoctor || role === "admin") &&
            canAccess(
              session,
              "GET",
              `/lesion-episodes/record/${record.medical_record_id}`,
            ) ? (
              <View style={styles.actionCard}>
                <Text style={styles.actionTitle}>Theo dõi tổn thương</Text>
                <Text style={styles.secondary}>
                  {isPatientOwner
                    ? "Xem các ghi nhận gắn với bệnh án này."
                    : "Chỉ xem dữ liệu do máy chủ cho phép; không chỉnh sửa từ tài khoản nhân viên."}
                </Text>
                <ActionButton
                  label="Mở đợt tổn thương"
                  onPress={() =>
                    router.push({
                      pathname: "/feature/[slug]",
                      params: {
                        slug: "lesion-tracking",
                        medicalRecordId: String(record.medical_record_id),
                      },
                    })
                  }
                />
              </View>
            ) : null}

            {canAccept ? (
              <View style={styles.actionCard}>
                <Text style={styles.actionTitle}>Tiếp nhận bệnh án</Text>
                <Text style={styles.secondary}>
                  Bệnh án sẽ được gán cho bác sĩ đang đăng nhập nếu máy chủ xác
                  nhận.
                </Text>
                {confirming === "accept" ? (
                  <>
                    <Text style={styles.confirmText}>
                      Xác nhận tiếp nhận bệnh án #{record.medical_record_id}?
                    </Text>
                    <ActionButton
                      label={
                        savingAction ? "Đang xử lý..." : "Xác nhận tiếp nhận"
                      }
                      disabled={savingAction}
                      onPress={() => void runAction()}
                    />
                    <TextButton
                      label="Hủy"
                      onPress={() => setConfirming(null)}
                    />
                  </>
                ) : (
                  <ActionButton
                    label="Tiếp nhận"
                    onPress={() => setConfirming("accept")}
                  />
                )}
              </View>
            ) : null}

            {canComplete ? (
              <View style={styles.actionCard}>
                <Text style={styles.actionTitle}>Hoàn tất bệnh án</Text>
                <Text style={styles.secondary}>
                  Chỉ bác sĩ được phân công mới có thể hoàn tất bệnh án đang
                  khám.
                </Text>
                <TextInput
                  accessibilityLabel="Lời dặn hoặc kết luận của bác sĩ"
                  multiline
                  onChangeText={setInstructions}
                  placeholder="Lời dặn hoặc kết luận (không bắt buộc)"
                  style={[styles.answerInput, styles.multiline]}
                  value={instructions}
                />
                {confirming === "complete" ? (
                  <>
                    <Text style={styles.confirmText}>
                      Xác nhận chuyển bệnh án sang trạng thái đã hoàn tất?
                    </Text>
                    <ActionButton
                      label={
                        savingAction ? "Đang xử lý..." : "Xác nhận hoàn tất"
                      }
                      disabled={savingAction}
                      onPress={() => void runAction()}
                    />
                    <TextButton
                      label="Hủy"
                      onPress={() => setConfirming(null)}
                    />
                  </>
                ) : (
                  <ActionButton
                    label="Hoàn tất bệnh án"
                    onPress={() => setConfirming("complete")}
                  />
                )}
              </View>
            ) : null}

            {canDelete ? (
              <View style={styles.actionCard}>
                <Text style={styles.actionTitle}>Xóa bệnh án</Text>
                <Text style={styles.secondary}>
                  Thao tác này có thể xóa các dữ liệu liên quan theo quy tắc của
                  máy chủ.
                </Text>
                {confirming === "delete" ? (
                  <>
                    <Text style={styles.confirmText}>
                      Xác nhận xóa bệnh án #{record.medical_record_id}? Chỉ xóa
                      khi máy chủ trả thành công.
                    </Text>
                    <ActionButton
                      label={savingAction ? "Đang xóa..." : "Xác nhận xóa"}
                      disabled={savingAction}
                      destructive
                      onPress={() => void runAction()}
                    />
                    <TextButton
                      label="Hủy"
                      onPress={() => setConfirming(null)}
                    />
                  </>
                ) : (
                  <ActionButton
                    label="Xóa bệnh án"
                    destructive
                    onPress={() => setConfirming("delete")}
                  />
                )}
              </View>
            ) : null}
              </>
            ) : null}

          </>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ActionButton({
  label,
  disabled,
  destructive,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.primaryButton,
        destructive && styles.destructiveButton,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

function TextButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.primaryButton, styles.cancelButton]}
    >
      <Text style={styles.cancelText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F5F7FB" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 30,
    paddingBottom: 42,
  },
  patientHeader: { padding: 16, borderRadius: 16, backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1 },
  patientHeaderEyebrow: { color: appColors.primary },
  patientHeaderTitle: {
    marginTop: 8,
    color: appColors.ink,
    fontSize: 23,
    lineHeight: 35,
  },
  patientHeaderText: {
    marginTop: 5,
    color: appColors.body,
    fontSize: 15,
    lineHeight: 23,
  },
  homeLink: {
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
    marginBottom: 10,
    paddingRight: 12,
  },
  homeLinkText: { color: appColors.primary, fontSize: 14, fontWeight: "600" },
  eyebrow: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1,
  },
  title: {
    marginTop: 12,
    color: appColors.ink,
    fontSize: 29,
    fontWeight: "600",
  },
  loading: { marginTop: 25, marginBottom: 15 },
  card: {
    marginTop: 24,
    padding: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  label: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  value: {
    marginTop: 7,
    color: appColors.ink,
    fontSize: 18,
    fontWeight: "600",
  },
  secondary: {
    marginTop: 7,
    color: appColors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  divider: { height: 1, backgroundColor: appColors.border, marginVertical: 18 },
  actionCard: {
    marginTop: 16,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  actionTitle: { color: appColors.ink, fontSize: 18, fontWeight: "600" },
  confirmText: {
    marginTop: 15,
    color: appColors.ink,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: appColors.primary,
  },
  destructiveButton: { backgroundColor: "#B91C1C" },
  primaryText: { color: appColors.surface, fontSize: 14, fontWeight: "600" },
  cancelButton: {
    backgroundColor: appColors.surface, borderWidth: 1.5, borderColor: appColors.primary,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  cancelText: { color: appColors.primaryDark, fontSize: 14, fontWeight: "600" },
  sectionHeader: { marginTop: 18, marginBottom: 10 },
  detailsToggle: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 14,
    backgroundColor: appColors.surface,
  },
  detailsToggleText: {
    color: appColors.primaryDark,
    fontSize: 14,
    fontWeight: "600",
  },
  detailsToggleIcon: {
    color: appColors.primaryDark,
    fontSize: 22,
    fontWeight: "600",
  },
  sectionTitle: { color: appColors.ink, fontSize: 18, fontWeight: "600" },
  sectionMap: {
    marginTop: 8,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  mapEyebrow: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.9,
  },
  mapTitleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  mapTitle: {
    flex: 1,
    marginTop: 6,
    color: appColors.ink,
    fontSize: 20,
    fontWeight: "600",
  },
  mapToggle: { minHeight: 48, justifyContent: "center" },
  mapToggleText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  mapCollapsedTitle: { color: appColors.ink, fontSize: 14, fontWeight: "600" },
  mapProgress: {
    marginTop: 13,
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  progressTrack: {
    height: 7,
    marginTop: 8,
    marginBottom: 13,
    borderRadius: 7,
    backgroundColor: appColors.primarySoft,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 7,
    backgroundColor: appColors.primary,
  },
  mapRow: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginTop: 7,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: appColors.border,
  },
  mapRowSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  mapRowTitle: {
    color: appColors.ink,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  mapRowTitleSelected: { color: appColors.primaryDark },
  mapRowMeta: {
    marginTop: 3,
    color: appColors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  mapArrow: { color: appColors.primary, fontSize: 24, lineHeight: 27 },
  activeSectionTitle: { marginTop: 8, fontSize: 21 },
  sectionNavigation: { flexDirection: "row", gap: 10, marginTop: 14 },
  sectionNavButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.primary,
    backgroundColor: appColors.surface,
  },
  sectionNavText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  sectionCard: {
    marginTop: 12,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  sectionToggle: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionNumber: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: appColors.primarySoft,
  },
  sectionNumberActive: { backgroundColor: appColors.primary },
  sectionNumberText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  sectionNumberTextActive: { color: appColors.surface },
  sectionToggleCopy: { flex: 1, minWidth: 0 },
  sectionChevron: { color: appColors.primary, fontSize: 22, lineHeight: 26 },
  question: { marginTop: 18, gap: 9 },
  questionTitle: {
    color: appColors.ink,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 24,
  },
  help: { marginTop: 6, color: appColors.muted, fontSize: 14, lineHeight: 21 },
  answerOption: {
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
  },
  answerOptionSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  answerOptionText: { color: appColors.ink, fontSize: 15, lineHeight: 22 },
  answerOptionTextSelected: { color: appColors.primaryDark, fontWeight: "600" },
  answerInput: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    backgroundColor: appColors.surface,
    color: appColors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 94, textAlignVertical: "top" },
  answerReadOnly: { color: appColors.ink, fontSize: 14, lineHeight: 21 },
  message: {
    marginTop: 16,
    padding: 18,
    borderRadius: 16,
    backgroundColor: appColors.surface,
  },
  error: { color: "#B91C1C", fontSize: 14, lineHeight: 20 },
  errorInline: {
    marginTop: 12,
    color: "#B91C1C",
    fontSize: 14,
    lineHeight: 20,
  },
  retry: {
    marginTop: 11,
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  success: { marginTop: 16, color: "#117447", fontSize: 14, fontWeight: "600" },
  disabled: { opacity: 0.45 },
});
