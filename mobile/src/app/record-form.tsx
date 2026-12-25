import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCenteredKeyboardScroll } from '@/hooks/use-centered-keyboard-scroll';
import { DatePickerField } from '@/features/uas7/date-picker-field';
import { onsetDateError } from '@/features/records/history-date';

import { useAuthenticatedSession } from '@/features/auth/use-authenticated-session';
import { medicalRecordsApi, type AnswerInput, type MedicalRecordAnswer, type TemplateQuestion } from '@/features/doctor/medical-records-api';

type Page = { sectionTitle: string; question: TemplateQuestion };
type Draft = { text: string; optionId: number | null; values: string[] };

const emptyDraft = (): Draft => ({ text: '', optionId: null, values: [] });

function hasAnswer(answer: MedicalRecordAnswer): boolean {
  return Boolean(answer.answer_text?.trim() || answer.question_option_id ||
    (Array.isArray(answer.answer_value) && answer.answer_value.length));
}

function isVisible(question: TemplateQuestion, answers: MedicalRecordAnswer[], allQuestions: TemplateQuestion[]): boolean {
  if (!question.parent_question_id || !question.show_if_answer) return true;
  try {
    const rule = JSON.parse(question.show_if_answer) as Record<string, string[]>;
    const allowed = rule[question.parent_question_id];
    if (!Array.isArray(allowed)) return true;
    const parent = answers.find((answer) => answer.question_id === question.parent_question_id);
    if (!parent) return true;
    const parentQuestion = allQuestions.find((item) => item.question_id === question.parent_question_id);
    const selectedOption = parentQuestion?.options.find((option) => option.id === parent.question_option_id);
    const values = [
      ...(Array.isArray(parent.answer_value) ? parent.answer_value : [parent.answer_value]),
      parent.answer_text,
      selectedOption?.option_value,
    ];
    return values.some((value) => typeof value === 'string' && allowed.includes(value));
  } catch {
    return true;
  }
}

export default function RecordFormScreen() {
  const { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight } = useCenteredKeyboardScroll();
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const recordId = Number(rawId);
  const session = useAuthenticatedSession();
  const [pages, setPages] = useState<Page[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    let active = true;
    if (!Number.isSafeInteger(recordId) || recordId < 1) return;
    void (async () => {
      try {
        const record = await medicalRecordsApi.get(session, recordId);
        const [template, answers] = await Promise.all([
          medicalRecordsApi.template(session, record.template_id),
          medicalRecordsApi.answers(session, recordId),
        ]);
        if (!active) return;
        const allQuestions = template.sections.flatMap((section) => section.questions);
        const supportedTypes = new Set(['text', 'textarea', 'number', 'date', 'radio', 'select', 'checkbox']);
        const unanswered = template.sections
          .filter((section) => section.filled_by === 'patient' || section.filled_by === 'patdoc')
          .flatMap((section) => section.questions.map((question) => ({ sectionTitle: section.title, question })))
          .filter(({ question }) => supportedTypes.has(question.type_question) &&
            !answers.some((answer) => answer.question_id === question.question_id && hasAnswer(answer)) &&
            isVisible(question, answers, allQuestions));
        setPages(unanswered);
        setDrafts({});
        setIndex(0);
        setError('');
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Không tải được biểu mẫu bệnh án.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [session, recordId]);

  const page = pages[index];
  const draft = useMemo(() => page ? drafts[page.question.question_id] ?? emptyDraft() : emptyDraft(), [drafts, page]);

  function updateDraft(change: Partial<Draft>) {
    if (!page) return;
    setDrafts((current) => ({
      ...current,
      [page.question.question_id]: { ...(current[page.question.question_id] ?? emptyDraft()), ...change },
    }));
    setError('');
  }

  function payloadForQuestion(question: TemplateQuestion): AnswerInput | null {
    if (question.type_question === 'checkbox') {
      return draft.values.length ? { question_id: question.question_id, answer_value: draft.values } : null;
    }
    if (question.type_question === 'radio' || question.type_question === 'select') {
      return draft.optionId ? { question_id: question.question_id, question_option_id: draft.optionId } : null;
    }
    if (['text', 'textarea', 'number', 'date'].includes(question.type_question)) {
      return draft.text.trim() ? { question_id: question.question_id, answer_text: draft.text.trim() } : null;
    }
    return null;
  }

  async function next(skip = false) {
    if (!page || !session || saving) return;
    const payload = skip ? null : payloadForQuestion(page.question);
    const dateError = onsetDateError(page.question.question_id, payload?.answer_text);
    if (dateError) {
      setError(dateError);
      return;
    }
    if (page.question.is_required === 1 && !payload) {
      setError('Vui lòng trả lời câu hỏi này trước khi tiếp tục.');
      return;
    }
    setError('');
    if (payload) {
      setSaving(true);
      try {
        await medicalRecordsApi.saveAnswers(session, recordId, [payload]);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không lưu được câu trả lời.');
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    if (index === pages.length - 1) {
      router.replace({ pathname: '/medical-records/[id]', params: { id: String(recordId) } });
    } else {
      setIndex((current) => current + 1);
    }
  }

  if (!Number.isSafeInteger(recordId) || recordId < 1) {
    return <SafeAreaView style={s.screen}><Text style={s.error}>Mã bệnh án không hợp lệ.</Text></SafeAreaView>;
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView ref={scrollRef} onFocus={onInputFocus} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          {loading ? <ActivityIndicator color="#21828B" style={s.loader} /> : null}
          {!loading && page ? (
            <>
              <View style={s.progressTrack}><View style={[s.progressFill, { width: `${((index + 1) / pages.length) * 100}%` }]} /></View>
              <Text style={s.eyebrow}>CÂU HỎI {index + 1}/{pages.length} · {page.sectionTitle.toUpperCase()}</Text>
              <Text style={s.title}>{page.question.question_text}</Text>
              {page.question.help_text ? <Text style={s.help}>{page.question.help_text}</Text> : null}
              {['radio', 'select', 'checkbox'].includes(page.question.type_question) ? (
                page.question.options.map((option) => {
                  const checkbox = page.question.type_question === 'checkbox';
                  const selected = checkbox ? draft.values.includes(option.option_value) : draft.optionId === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole={checkbox ? 'checkbox' : 'radio'}
                      accessibilityState={{ checked: selected, selected }}
                      onPress={() => checkbox
                        ? updateDraft({ values: selected ? draft.values.filter((value) => value !== option.option_value) : [...draft.values, option.option_value] })
                        : updateDraft({ optionId: option.id })}
                      style={[s.option, selected && s.optionSelected]}
                    >
                      <View style={[s.radio, selected && s.radioSelected]}>{selected ? <View style={s.radioDot} /> : null}</View>
                      <Text style={s.optionText}>{option.option_text}</Text>
                    </Pressable>
                  );
                })
              ) : page.question.type_question === 'date' && page.question.question_id.endsWith('_ONSET') ? (
                <DatePickerField
                  label="Ngày khởi phát"
                  emptyLabel="Chọn ngày"
                  value={draft.text}
                  onChange={(text) => updateDraft({ text })}
                />
              ) : ['text', 'textarea', 'number', 'date'].includes(page.question.type_question) ? (
                <TextInput
                  onFocus={onInputFocus}
                  accessibilityLabel={page.question.question_text}
                  keyboardType={page.question.type_question === 'number' ? 'decimal-pad' : 'default'}
                  multiline={page.question.type_question === 'textarea'}
                  onChangeText={(text) => updateDraft({ text })}
                  placeholder={page.question.placeholder ?? (page.question.type_question === 'date' ? 'YYYY-MM-DD' : 'Nhập câu trả lời')}
                  placeholderTextColor="#7B8B8D"
                  style={[s.input, page.question.type_question === 'textarea' && s.multiline]}
                  value={draft.text}
                />
              ) : <Text style={s.help}>Câu hỏi này cần nhập trong trang chi tiết bệnh án.</Text>}
            </>
          ) : null}
          {!loading && !page && !error ? (
            <View style={s.emptyBox}><Text style={s.title}>Đã hoàn tất phần khai báo</Text><Text style={s.help}>Các câu trả lời đã được lưu vào bệnh án.</Text></View>
          ) : null}
          {error ? <Text style={s.error}>{error}</Text> : null}
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
        </ScrollView>
        {!loading ? (
          <View style={s.bottom}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={page ? () => void next() : () => router.replace({ pathname: '/medical-records/[id]', params: { id: String(recordId) } })}
              style={[s.button, saving && s.disabled]}
            >
              <Text style={s.buttonText}>{saving ? 'Đang lưu...' : !page ? 'Xem bệnh án' : index === pages.length - 1 ? 'Lưu và hoàn tất' : 'Lưu và tiếp tục'}</Text>
            </Pressable>
            {page && page.question.is_required !== 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                disabled={saving}
                onPress={() => void next(true)}
                style={[s.button, s.secondaryButton, saving && s.disabled]}
              >
                <Text style={[s.buttonText, s.secondaryText]}>Bỏ qua câu hỏi</Text>
              </Pressable>
            ) : null}
            {page && index > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => { setIndex((current) => current - 1); setError(''); }}
                style={[s.button, s.secondaryButton, saving && s.disabled]}
              >
                <Text style={[s.buttonText, s.secondaryText]}>Quay lại</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20 },
  loader: { marginTop: 40 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#E3E8E7', marginBottom: 20 },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#21828B' },
  eyebrow: { color: '#197D86', fontSize: 11, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 14 },
  title: { color: '#111B1E', fontSize: 23, lineHeight: 31, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 12 },
  help: { color: '#435356', fontSize: 14, lineHeight: 21, marginBottom: 18 },
  option: { minHeight: 62, borderWidth: 1, borderColor: '#E0E6E4', borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, marginBottom: 10 },
  optionSelected: { borderColor: '#21828B', backgroundColor: '#EFF7F7' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#BCCACB', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: '#21828B', borderWidth: 2 },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#21828B' },
  optionText: { flex: 1, color: '#182629', fontSize: 15, fontFamily: 'BeVietnamPro_500Medium' },
  input: { minHeight: 56, borderWidth: 1, borderColor: '#DCE5E3', borderRadius: 12, paddingHorizontal: 15, color: '#172528', fontSize: 15, fontFamily: 'BeVietnamPro_400Regular' },
  multiline: { minHeight: 145, paddingTop: 14, textAlignVertical: 'top' },
  secondaryButton: { marginTop: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#21828B' },
  secondaryText: { color: '#21828B' },
  error: { color: '#B7392F', fontSize: 13, lineHeight: 19, marginTop: 14 },
  emptyBox: { paddingTop: 30 },
  bottom: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, backgroundColor: '#FFFFFF' },
  button: { minHeight: 56, borderRadius: 12, backgroundColor: '#21828B', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'BeVietnamPro_700Bold' },
  disabled: { opacity: 0.6 },
});
