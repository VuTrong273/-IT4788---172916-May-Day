import { ReviewSection, confirmDiscard } from '@/components/ui/clinical-controls';
import { visibleQuestions } from '@/features/doctor/question-flow';
import { scheduledDate,reversedInterval } from '@/features/event-time';
import { useEffect, useMemo, useState } from 'react';
import { usePreventRemove, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCenteredKeyboardScroll } from '@/hooks/use-centered-keyboard-scroll';
import { onsetDateError } from '@/features/records/history-date';

import { useAuthenticatedSession } from '@/features/auth/use-authenticated-session';
import { medicalRecordsApi, type AnswerInput, type MedicalRecordAnswer, type TemplateQuestion } from '@/features/doctor/medical-records-api';
import { DatePickerField } from '@/features/uas7/date-picker-field';
import { validateRecordAnswer } from '@/features/doctor/record-answer-validation';

type Page = { sectionTitle: string; question: TemplateQuestion };
type Draft = { text: string; optionId: number | null; values: string[] };

const emptyDraft = (): Draft => ({ text: '', optionId: null, values: [] });

function hasAnswer(answer: MedicalRecordAnswer): boolean {
  return Boolean(answer.answer_text?.trim() || answer.question_option_id ||
    (Array.isArray(answer.answer_value) && answer.answer_value.length));
}

function payloadForQuestion(question: TemplateQuestion, draft: Draft): AnswerInput | null {
  const question_id = question.question_id;
  if (question.type_question === 'checkbox') return draft.values.length ? {question_id, answer_value:draft.values} : null;
  if (['radio','select'].includes(question.type_question)) return draft.optionId ? {question_id,question_option_id:draft.optionId} : null;
  return draft.text.trim() ? {question_id,answer_text:draft.text.trim()} : null;
}

export default function RecordFormScreen() {
  const { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight } = useCenteredKeyboardScroll();
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const recordId = Number(rawId);
  const session = useAuthenticatedSession();
  const [candidates, setPages] = useState<Page[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sections,setSections]=useState<Map<string,number>>(new Map());
  const [stored,setStored] = useState<MedicalRecordAnswer[]>([]);
  const [questions,setQuestions] = useState<TemplateQuestion[]>([]);
  const [review,setReview] = useState(false);
  const [returnToReview,setReturnToReview] = useState(false);
  const [visited,setVisited] = useState(new Set<string>());
  const [leaving,setLeaving] = useState(false);
  const disableGuard=usePreventRemove(!leaving && Object.keys(drafts).length>0,({repeat})=>{
    if (!saving) confirmDiscard(()=>{setLeaving(true);repeat()});
  });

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
            !answers.some((answer) => answer.question_id === question.question_id && hasAnswer(answer)));
        visibleQuestions(allQuestions, answers);
        setSections(new Map(template.sections.flatMap(section=>section.questions.map(q=>[q.question_id,section.section_id] as const))));
        setQuestions(allQuestions);
        setStored(answers);
        setPages(unanswered);
        setIndex(0);
        setError('');
        setVisited(new Set());
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Không tải được biểu mẫu bệnh án.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [session, recordId]);

  const {pages,hidden} = useMemo(()=>{
    const proposed = candidates.flatMap(({question})=>payloadForQuestion(question,drafts[question.question_id] ?? emptyDraft()) ?? []);
    const visible = visibleQuestions(questions,[...stored,...proposed]);
    return {pages:candidates.filter(({question})=>visible.has(question.question_id)),hidden:proposed.some(a=>!visible.has(a.question_id))};
  },[candidates,drafts,questions,stored]);
  const page = review ? undefined : pages[index];
  const draft = useMemo(() => page ? drafts[page.question.question_id] ?? emptyDraft() : emptyDraft(), [drafts, page]);

  function updateDraft(change: Partial<Draft>) {
    if (!page) return;
    setDrafts((current) => ({
      ...current,
      [page.question.question_id]: { ...(current[page.question.question_id] ?? emptyDraft()), ...change },
    }));
    setError('');

  }

  function go(position:number,checking=false) {
    setIndex(position);setReview(checking);setError('');
    scrollRef.current?.scrollTo({y:0,animated:false});
  }

  function check(q:TemplateQuestion){
    const d=drafts[q.question_id] ?? emptyDraft();
    if (q.is_required===1 && !payloadForQuestion(q,d)) return 'Vui lòng trả lời câu hỏi này trước khi tiếp tục.';
    const invalid = onsetDateError(q.question_id, d.text) ?? validateRecordAnswer(q,d.text);
    if(invalid)return invalid;
    if(q.type_question==='date'){
      const dates=questions.filter(other=>other.type_question==='date' && !other.parent_question_id && sections.get(other.question_id)===sections.get(q.question_id)).map(other=>({...other,answer_text:drafts[other.question_id]?.text??stored.find(a=>a.question_id===other.question_id)?.answer_text}));
      if(reversedInterval(dates)===q.question_id)return 'Thời điểm kết thúc phải sau hoặc bằng thời điểm bắt đầu.';
    }
    return null;
  }

  async function next(skip = false) {
    if (!session || saving) return;
    if (page) {
      const skipping = skip && page.question.is_required !== 1;
      if (skipping) updateDraft(emptyDraft());
      const problem = skipping ? null : check(page.question);
      if(problem){setError(problem);requestAnimationFrame(()=>scrollRef.current?.scrollToEnd());return}
      const seen=new Set(visited).add(page.question.question_id);
      setVisited(seen);
      const position=returnToReview ? pages.findIndex(p=>!seen.has(p.question.question_id)) : index+1;
      if(position<0 || position>=pages.length){setReturnToReview(false);go(0,true)}
      else go(position);
      return;
    }
    if(!review)return;
    const payload:AnswerInput[]=[];
    for(const [i,{question}] of pages.entries()){
      const problem=check(question);
      if(problem){go(i);setError(problem);return}
      const answer=payloadForQuestion(question,drafts[question.question_id]??emptyDraft());
      if(answer)payload.push(answer);
    }
    setSaving(true);
    try{
      if(payload.length) await medicalRecordsApi.saveAnswers(session,recordId,payload);
      setLeaving(true);disableGuard();
      router.replace({pathname:'/medical-records/[id]',params:{id:String(recordId)}});
    }catch(cause){setError(cause instanceof Error?cause.message:'Không lưu được câu trả lời.');setSaving(false)}
  }

  if (!Number.isSafeInteger(recordId) || recordId < 1) {
    return <SafeAreaView style={s.screen}><Text style={s.error}>Mã bệnh án không hợp lệ.</Text></SafeAreaView>;
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView ref={scrollRef} onFocus={onInputFocus} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          {loading ? <ActivityIndicator color="#1764C0" style={s.loader} /> : null}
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
              ) : page.question.type_question === 'date' ? (
                <DatePickerField
                  label="Chọn ngày"
                  value={draft.text}
                  onChange={(text) => updateDraft({ text })}
                  optional={page.question.is_required !== 1}
                  emptyLabel="Chọn ngày"
                  clearLabel="Xóa ngày"
                  allowFuture={scheduledDate(page.question.question_text)}
                />
              ) : ['text', 'textarea', 'number'].includes(page.question.type_question) ? (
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
          {hidden && <Text accessibilityLiveRegion="polite" style={s.help}>Câu trả lời phụ không còn áp dụng sẽ được giữ tạm khi chỉnh sửa và không gửi khi lưu.</Text>}
          {review && <>
            <Text style={s.title}>Xác nhận thông tin</Text>
            {pages.map(({question:q},i)=>{
              const d=drafts[q.question_id]??emptyDraft();
              const value=d.text || q.options.filter(o=>o.id===d.optionId || d.values.includes(o.option_value)).map(o=>o.option_text).join(', ');
              return <ReviewSection key={q.question_id} title={q.question_text} value={value} edit={saving?undefined:()=>{setReturnToReview(true);go(i)}}/>;
            })}
          </>}
          {!loading && !page && !review && !error ? (
            <View style={s.emptyBox}><Text style={s.title}>Đã hoàn tất phần khai báo</Text><Text style={s.help}>Các câu trả lời đã được lưu vào bệnh án.</Text></View>
          ) : null}
          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
        </ScrollView>
        {!loading ? (
          <View style={s.bottom}>
            {(page || review) && <Pressable accessibilityRole="button" disabled={saving} onPress={()=>{setReturnToReview(false);if(review)go(pages.length-1);else if(index)go(index-1);else if(router.canGoBack())router.back();else router.replace('/')}} style={s.back}><Text style={s.backText}>{!review && !index?'Thoát':'← Quay lại'}</Text></Pressable>}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={page || review ? () => void next() : () => router.replace({ pathname: '/medical-records/[id]', params: { id: String(recordId) } })}
              style={[s.button, saving && s.disabled]}
            >
              <Text style={s.buttonText}>{saving ? 'Đang lưu...' : review ? 'Lưu và hoàn tất' : !page ? 'Xem bệnh án' : index === pages.length - 1 || returnToReview ? 'Xác nhận' : 'Tiếp tục'}</Text>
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
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1, maxWidth:720, alignSelf:'center',width:'100%', paddingHorizontal: 16, paddingTop: 20 },
  loader: { marginTop: 40 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#E3E8E7', marginBottom: 20 },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#1764C0' },
  eyebrow: { color: '#1764C0', fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 14 },
  title: { color: '#172B4D', fontSize: 23, lineHeight: 31, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 12 },
  help: { color: '#475569', fontSize: 14, lineHeight: 21, marginBottom: 18 },
  option: { minHeight: 62, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, marginBottom: 10 },
  optionSelected: { borderColor: '#1764C0', backgroundColor: '#EDF5FF' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#BCCACB', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: '#1764C0', borderWidth: 2 },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#1764C0' },
  optionText: { flex: 1, color: '#172B4D', fontSize: 15, fontFamily: 'BeVietnamPro_500Medium' },
  input: { minHeight: 56, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 15, color: '#172B4D', fontSize: 16, fontFamily: 'BeVietnamPro_400Regular' },
  multiline: { minHeight: 145, paddingTop: 14, textAlignVertical: 'top' },
  secondaryButton: { marginTop: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#21828B' },
  secondaryText: { color: '#21828B' },
  error: { color: '#B7392F', fontSize: 13, lineHeight: 19, marginTop: 14 },
  emptyBox: { paddingTop: 30 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20, backgroundColor: '#FFFFFF' },
  back: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  backText: { color: '#1764C0', fontSize: 13, fontFamily: 'BeVietnamPro_600SemiBold' },
  button: { minHeight: 50, borderRadius: 12, backgroundColor: '#1764C0', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'BeVietnamPro_600SemiBold' },
  disabled: { opacity: 0.6 },
});
