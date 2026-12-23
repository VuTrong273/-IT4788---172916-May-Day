import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { completeFirstIntake, getSession, isFirstIntakePending } from '@/features/auth/session';
import { saveFirstIntakeAnswers, type FirstIntakeAnswers } from '@/features/auth/onboarding-vitals';
import { medicalRecordsApi, type AnswerInput, type MedicalRecordTemplate } from '@/features/doctor/medical-records-api';
import { imageAttachmentsApi, validateImageSelection, type ImageAttachment } from '@/features/records/image-attachments-api';
import { appendImage } from '@/features/records/record-image-workflows';
import { useCenteredKeyboardScroll } from '@/hooks/use-centered-keyboard-scroll';
import { PhotoPreview } from '@/features/records/photo-preview';

type Step = 'lesion' | 'photo' | 'duration' | 'compare' | 'triggers' | 'result';
type Lesion = 'hives' | 'swelling' | 'both';
type Duration = 'long' | 'short';
type Comparison = 'better' | 'same' | 'worse';

const steps: Step[] = ['lesion', 'photo', 'duration', 'compare', 'triggers', 'result'];

function toRecordAnswers(template: MedicalRecordTemplate, intake: FirstIntakeAnswers): AnswerInput[] {
  const questions = template.sections
    .filter((section) => section.filled_by === 'patient' || section.filled_by === 'patdoc')
    .flatMap((section) => section.questions);
  const answers: AnswerInput[] = [];
  const addText = (suffix: string, value: string) => {
    if (!value.trim()) return;
    const question = questions.find((item) =>
      item.question_id.endsWith(`_${suffix}`) && ['text', 'textarea'].includes(item.type_question));
    if (question) answers.push({ question_id: question.question_id, answer_text: value.trim() });
  };

  const lesionLabel = intake.lesion === 'hives' ? 'Mày đay'
    : intake.lesion === 'swelling' ? 'Phù mạch'
    : intake.lesion === 'both' ? 'Mày đay và phù mạch' : '';
  const comparisonLabel = intake.comparison === 'worse' ? 'Tổn thương lan rộng hoặc nặng lên nhanh'
    : intake.comparison === 'better' ? 'Tổn thương đỡ hơn'
    : intake.comparison === 'same' ? 'Tổn thương chưa thay đổi' : '';
  addText('REASON', [lesionLabel, comparisonLabel].filter(Boolean).join('; '));
  addText('DURATION', intake.appearance ?? '');
  addText('TRIGGERS', [
    intake.food && `Thức ăn: ${intake.food}`,
    intake.medicine && `Thuốc: ${intake.medicine}`,
    intake.bite && `Côn trùng: ${intake.bite}`,
    intake.other && `Khác: ${intake.other}`,
    intake.priorReaction && `Từng phản ứng tương tự: ${intake.priorReaction}`,
  ].filter(Boolean).join('; '));

  const symptomQuestion = questions.find((item) =>
    item.question_id.endsWith('_SYMPTOMS') && item.type_question === 'checkbox');
  if (symptomQuestion && intake.lesion) {
    const selected = intake.lesion === 'hives' ? ['wheals', 'itch']
      : intake.lesion === 'swelling' ? ['swelling']
      : ['wheals', 'itch', 'swelling'];
    const available = new Set(symptomQuestion.options.map((option) => option.option_value));
    const values = selected.filter((value) => available.has(value));
    if (values.length) answers.push({ question_id: symptomQuestion.question_id, answer_value: values });
  }
  return answers;
}

export default function FirstIntakeScreen() {
  const { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight } = useCenteredKeyboardScroll();
  const { first } = useLocalSearchParams<{ first?: string }>();
  const [step, setStep] = useState<Step>('lesion');
  const [lesion, setLesion] = useState<Lesion | null>(null);
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  function removePhoto(index: number) {
    setPreviewIndex(null);
    setPhotos(current => current.filter((_, i) => i !== index));
    setError('');
  }
  const [duration, setDuration] = useState<Duration | null>(null);
  const [appearance, setAppearance] = useState<string | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [food, setFood] = useState('');
  const [medicine, setMedicine] = useState('');
  const [bite, setBite] = useState('');
  const [other, setOther] = useState('');
  const [priorReaction, setPriorReaction] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [recordCreated, setRecordCreated] = useState(false);
  const createdRecordId = useRef<number | null>(null);
  const selectedTemplate = useRef<MedicalRecordTemplate | null>(null);
  const uploadedImages = useRef<ImageAttachment[] | null>(null);
  const linkedImages = useRef(new Set<string>());

  const stepIndex = steps.indexOf(step);
  const highRisk = comparison === 'worse';

  async function choosePhoto(source: 'camera' | 'library') {
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { setError('Hãy cho phép truy cập camera để chụp ảnh.'); return; }
      }
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];
        const validation = validateImageSelection([...photos, asset].map((item) => ({
          fileName: item.fileName,
          mimeType: item.mimeType,
          fileSize: item.fileSize,
          uri: item.uri,
        })), 10);
        if (validation) { setError(validation); return; }
        setPhotos((current) => [...current, asset]);
        setError('');
      }
    } catch {
      setError('Không thể mở ảnh. Vui lòng thử lại.');
    }
  }

  async function finishIntake() {
    if (saving) return;
    if (!duration) { setError('Vui lòng chọn thời gian triệu chứng trước khi tạo bệnh án.'); return; }
    const session = await getSession().catch(() => null);
    if (!session) { router.replace('/login'); return; }
    setSaving(true);
    setError('');
    try {
      const intake: FirstIntakeAnswers = {
        lesion, duration, appearance, comparison,
        food, medicine, bite, other, priorReaction,
        photoCount: photos.length,
      };
      await saveFirstIntakeAnswers(session.user.user_id, intake).catch(() => undefined);
      if (!createdRecordId.current) {
        const classification = await medicalRecordsApi.classify(session, [{
          question_id: 'Q_DURATION',
          option_value: duration === 'short' ? 'lt6w' : 'gte6w',
        }]);
        const template = await medicalRecordsApi.template(session, classification.template_id);
        selectedTemplate.current = template;
        const answers = toRecordAnswers(template, intake);
        const created = await medicalRecordsApi.create(session, {
          template_id: classification.template_id,
          ...(answers.length ? { answers } : {}),
        });
        if (!Number.isSafeInteger(created.medical_record_id) || created.medical_record_id < 1) {
          throw new Error('Máy chủ chưa trả về mã bệnh án hợp lệ.');
        }
        createdRecordId.current = created.medical_record_id;
        setRecordCreated(true);
      }
      if (photos.length && selectedTemplate.current) {
        const imageQuestion = selectedTemplate.current.sections
          .filter((section) => section.filled_by === 'patient' || section.filled_by === 'patdoc')
          .flatMap((section) => section.questions)
          .find((question) => question.type_question === 'image');
        if (!imageQuestion) throw new Error('Mẫu bệnh án này chưa có mục tiếp nhận ảnh tổn thương.');
        await medicalRecordsApi.saveAnswers(session, createdRecordId.current, [{
          question_id: imageQuestion.question_id,
          answer_value: [],
        }]);
        const imageAnswer = (await medicalRecordsApi.answers(session, createdRecordId.current))
          .find((answer) => answer.question_id === imageQuestion.question_id);
        if (!imageAnswer) throw new Error('Không tìm thấy mục ảnh trong bệnh án.');
        if (!uploadedImages.current) {
          const form = new FormData();
          form.append('medical_record_id', String(createdRecordId.current));
          form.append('question_id', imageQuestion.question_id);
          for (const asset of photos) await appendImage(form, 'images', asset);
          uploadedImages.current = (await imageAttachmentsApi.uploadMultiple(session, form)).images;
        }
        for (const image of uploadedImages.current) {
          const id = String(image.id);
          if (linkedImages.current.has(id)) continue;
          await imageAttachmentsApi.linkToAnswer(session, {
            answer_id: imageAnswer.id,
            attachment_id: image.id,
          });
          linkedImages.current.add(id);
        }
      }
      if (await isFirstIntakePending(session.user.user_id)) {
        await completeFirstIntake(session.user.user_id).catch(() => undefined);
      }
      router.replace({
        pathname: '/record-form',
        params: { id: String(createdRecordId.current) },
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tạo bệnh án. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  async function openCreatedRecord() {
    const recordId = createdRecordId.current;
    if (!recordId) return;
    const session = await getSession().catch(() => null);
    if (session && await isFirstIntakePending(session.user.user_id)) {
      await completeFirstIntake(session.user.user_id).catch(() => undefined);
    }
    router.replace({ pathname: '/record-form', params: { id: String(recordId) } });
  }

  function goBack() {
    if (stepIndex > 0) {
      setError('');
      setStep(steps[stepIndex - 1]);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    } else if (first === '1') {
      router.replace('/administrative-info');
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  async function continueStep() {
    if (step === 'lesion' && !lesion) { setError('Vui lòng chọn loại tổn thương.'); return; }
    if (step === 'duration' && (!duration || !appearance)) { setError('Vui lòng chọn thời gian triệu chứng.'); return; }
    if (step === 'compare' && !comparison) { setError('Vui lòng chọn mức thay đổi của tổn thương.'); return; }
    setError('');
    if (step === 'result') {
      await finishIntake();
      return;
    }
    setStep(steps[stepIndex + 1]);
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView ref={scrollRef} onFocus={onInputFocus} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          <View style={s.progressTrack}><View style={[s.progressFill, { width: `${Math.round(((stepIndex + 1) / steps.length) * 100)}%` }]} /></View>
          {step === 'lesion' && (
            <>
              <Text style={s.eyebrow}>{first === '1' ? 'BƯỚC 2/4' : 'KHAI BÁO MỚI'} · LOẠI TỔN THƯƠNG</Text>
              <Text style={s.title}>Bạn bị nổi sẩn đỏ ngứa, hay sưng nề da không ngứa, hay cả hai?</Text>
              <Choice selected={lesion === 'hives'} onPress={() => setLesion('hives')} title="Mày đay" detail="Sẩn đỏ, gồ lên, rất ngứa" thumbnail="●" />
              <Choice selected={lesion === 'swelling'} onPress={() => setLesion('swelling')} title="Phù mạch" detail="Sưng nề sâu, căng tức, ít ngứa" thumbnail="◒" />
              <Choice selected={lesion === 'both'} onPress={() => setLesion('both')} title="Cả hai" detail="Vừa sẩn ngứa, vừa sưng nề" thumbnail="◉" />
            </>
          )}

          {step === 'photo' && (
            <>
              <Text style={s.eyebrow}>ẢNH TỔN THƯƠNG</Text>
              <Text style={s.title}>Chụp hoặc tải ảnh tổn thương của bạn lên</Text>
              <Pressable accessibilityRole="button" onPress={() => void choosePhoto('camera')} style={s.photoArea}>
                <View style={s.cameraMark}><Text style={s.cameraMarkText}>▣</Text></View>
                <Text style={s.photoTitle}>Chụp ảnh bằng camera</Text>
                <Text style={s.photoHint}>Chụp vùng gốc, đủ sáng, lấy cả vùng da lành xung quanh để so sánh kích thước.</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void choosePhoto('library')} style={s.outlineButton}><Text style={s.outlineText}>Chọn từ thư viện ảnh</Text></Pressable>
              <View style={s.photoRow}>
                {photos.map((asset, index) => (
                  <View key={`${asset.uri}-${index}`}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Xem ảnh ${index + 1}`} onPress={() => setPreviewIndex(index)}>
                      <Image source={{ uri: asset.uri }} style={s.photoThumb} />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Xóa ảnh ${index + 1}`} hitSlop={5} onPress={() => removePhoto(index)} style={s.removePhoto}>
                      <Text style={s.removeText}>×</Text>
                    </Pressable>
                  </View>
                ))}
                <Pressable accessibilityRole="button" onPress={() => void choosePhoto('library')} style={s.addPhoto}><Text style={s.addPhotoText}>＋</Text></Pressable>
              </View>
            </>
          )}

          {step === 'duration' && (
            <>
              <View style={s.headingRow}><Text style={s.eyebrow}>CẤP / MẠN NHÁNH CHÍNH</Text><Text style={s.badge}>APP</Text></View>
              <Text style={s.title}>Tình trạng của bạn đã kéo dài trên 6 tuần chưa?</Text>
              <View style={s.durationRow}>
                <Pressable accessibilityRole="radio" accessibilityState={{ selected: duration === 'long' }} onPress={() => setDuration('long')} style={[s.durationOption, duration === 'long' && s.selected]}><Text style={s.durationTitle}>Rồi</Text><Text style={s.smallText}>≥ 6 tuần</Text></Pressable>
                <Pressable accessibilityRole="radio" accessibilityState={{ selected: duration === 'short' }} onPress={() => setDuration('short')} style={[s.durationOption, duration === 'short' && s.selected]}><Text style={s.durationTitle}>Chưa</Text><Text style={s.smallText}>&lt; 6 tuần</Text></Pressable>
              </View>
              <Text style={s.question}>Mỗi nốt sẩn phù đơn lẻ thường biến mất trong bao lâu?</Text>
              {['Dưới 1 giờ', '1 – 24 giờ', 'Trên 24 giờ'].map((value) => <Option key={value} value={value} selected={appearance === value} onPress={() => setAppearance(value)} />)}
              {duration && <View style={s.branchNote}><Text style={s.noteText}>Hệ thống ghi nhận: nhánh MÀY ĐAY {duration === 'short' ? 'CẤP' : 'MẠN'} → tiếp tục Bước 3.</Text></View>}
            </>
          )}

          {step === 'compare' && (
            <>
              <View style={s.headingRow}><Text style={s.eyebrow}>ĐỐI CHIẾU ẢNH</Text><Text style={s.newBadge}>MỚI</Text></View>
              <Text style={s.title}>So sánh với ảnh lần trước của bạn</Text>
              <View style={s.compareRow}>
                <View style={s.compareHalf}><Text style={s.compareCaption}>Ảnh trước</Text><View style={s.emptyPrevious}><Text style={s.placeholderText}>Chưa có ảnh trước</Text></View></View>
                <View style={s.compareHalf}>
                  <Text style={s.compareCaption}>Hôm nay</Text>
                  {photos[0] ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Xem ảnh hôm nay" onPress={() => setPreviewIndex(0)}>
                      <Image source={{ uri: photos[0].uri }} style={s.compareImage} />
                    </Pressable>
                  ) : <View style={s.emptyCurrent}><Text style={s.placeholderText}>Chưa thêm ảnh</Text></View>}
                </View>
              </View>
              <View style={s.comparePrompt}><Text style={s.noteText}>Bạn thấy tổn thương hôm nay so với lần trước thế nào?</Text></View>
              <Option value="Đỡ hơn" selected={comparison === 'better'} onPress={() => setComparison('better')} />
              <Option value="Không thay đổi" selected={comparison === 'same'} onPress={() => setComparison('same')} />
              <Option value="Lan rộng / nặng lên nhanh" selected={comparison === 'worse'} onPress={() => setComparison('worse')} danger />
            </>
          )}

          {step === 'triggers' && (
            <>
              <View style={s.headingRow}><Text style={s.eyebrow}>TIỀN SỬ DỊ NGUYÊN</Text><Text style={s.badge}>BA CẤP 3.1</Text></View>
              <Text style={s.title}>Yếu tố nào bạn nghi ngờ gây ra đợt này?</Text>
              <Input label="THỨC ĂN" placeholder="Tôm biển — nổi sau 30 phút" value={food} onChangeText={setFood} onFocus={onInputFocus} maxLength={150} />
              <Input label="THUỐC" placeholder="Tên thuốc và thời gian từ lúc dùng..." value={medicine} onChangeText={setMedicine} onFocus={onInputFocus} maxLength={150} />
              <Input label="CÔN TRÙNG ĐỐT / CHÍCH" placeholder="Loại và thời gian từ lúc bị đốt..." value={bite} onChangeText={setBite} onFocus={onInputFocus} maxLength={150} />
              <Input label="YẾU TỐ KHÁC" placeholder="Mỹ phẩm, hóa chất, phấn hoa..." value={other} onChangeText={setOther} onFocus={onInputFocus} maxLength={150} />
              <View style={s.reactionBox}>
                <Text style={s.reactionQuestion}>Bạn đã từng phản ứng tương tự với yếu tố này chưa?</Text>
                <View style={s.reactionRow}>{['Có', 'Không', 'Không rõ'].map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: priorReaction === value }} onPress={() => setPriorReaction(value)} style={[s.reactionOption, priorReaction === value && s.selected]}><Text style={s.smallText}>{value}</Text></Pressable>)}</View>
              </View>
            </>
          )}

          {step === 'result' && (
            <>
              <View style={[s.resultCard, highRisk ? s.resultDanger : s.resultCalm]}>
                <Text style={s.resultKicker}>TÓM TẮT KHAI BÁO</Text>
                <Text style={s.resultTitle}>{highRisk ? 'Tổn thương có dấu hiệu nặng lên' : 'Đã hoàn thành phần khai báo ban đầu'}</Text>
                <Text style={s.resultText}>{highRisk ? 'Nếu có khó thở, chóng mặt hoặc sưng nhanh vùng mặt và cổ, hãy tìm trợ giúp y tế ngay.' : 'Nhấn Tạo bệnh án để lưu các thông tin đã khai báo và tiếp tục hoàn thiện hồ sơ.'}</Text>
              </View>
              {highRisk && (
                <>
                  <Text style={s.riskLabel}>CĂN CỨ CẢNH BÁO</Text>
                  <View style={s.riskReason}><Text style={s.riskDot}>●</Text><Text style={s.riskReasonText}>Bạn chọn “Lan rộng / nặng lên nhanh”</Text></View>
                  <View style={s.riskReason}><Text style={s.riskDot}>●</Text><Text style={s.riskReasonText}>Tổn thương cần được theo dõi sát</Text></View>
                  <View style={s.branchNote}><Text style={s.noteText}>Hãy liên hệ cơ sở y tế để được đánh giá nếu triệu chứng tiếp tục tiến triển.</Text></View>
                </>
              )}
            </>
          )}
          {error ? <Text style={s.error}>{error}</Text> : null}
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          {error && recordCreated ? (
            <Pressable accessibilityRole="button" onPress={() => void openCreatedRecord()} style={s.recordFallback}>
              <Text style={s.recordFallbackText}>Bệnh án đã được tạo · Điền tiếp và thêm ảnh sau</Text>
            </Pressable>
          ) : null}
        </ScrollView>
        <View style={s.bottom}>
          {step === 'result' && highRisk ? (
            <>
              <Pressable accessibilityRole="button" onPress={() => void Linking.openURL('https://www.google.com/maps/search/?api=1&query=b%E1%BB%87nh+vi%E1%BB%87n+g%E1%BA%A7n+%C4%91%C3%A2y')} style={[s.button, s.dangerButton]}>
                <Text style={s.buttonText}>Xem cơ sở y tế gần nhất</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void finishIntake()} style={s.secondaryAction}><Text style={s.secondaryActionText}>{saving ? 'Đang tạo bệnh án...' : 'Tiếp tục khai báo bệnh án'}</Text></Pressable>
            </>
          ) : (
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void continueStep()} style={s.button}>
              <Text style={s.buttonText}>{saving ? 'Đang tạo bệnh án...' : step === 'result' ? 'Tạo bệnh án' : 'Tiếp tục'}</Text>
            </Pressable>
          )}
          {!recordCreated && (
            <Pressable accessibilityRole="button" disabled={saving} onPress={goBack} style={[s.button, s.backButton]}>
              <Text style={[s.buttonText, s.backButtonText]}>Quay lại</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
      {previewIndex !== null && photos[previewIndex] && (
        <PhotoPreview photo={photos[previewIndex]} onClose={() => setPreviewIndex(null)} />
      )}
    </SafeAreaView>
  );
}

function Choice({ selected, onPress, title, detail, thumbnail }: { selected: boolean; onPress: () => void; title: string; detail: string; thumbnail: string }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[s.choice, selected && s.selected]}><View style={s.choiceThumb}><Text style={s.choiceThumbText}>{thumbnail}</Text></View><View style={s.choiceCopy}><Text style={s.choiceTitle}>{title}</Text><Text style={s.choiceDetail}>{detail}</Text></View></Pressable>;
}

function Option({ value, selected, onPress, danger = false }: { value: string; selected: boolean; onPress: () => void; danger?: boolean }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[s.option, selected && (danger ? s.dangerSelected : s.selected)]}><Text style={s.optionText}>{value}</Text></Pressable>;
}

function Input({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return <View style={s.inputField}><Text style={s.inputLabel}>{label}</Text><TextInput {...props} placeholderTextColor="#697679" style={s.input} /></View>;
}

const teal = '#21828B';
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 20 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#E4E7E6', marginBottom: 20 },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: teal },
  eyebrow: { color: '#197D86', fontSize: 11, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 14 },
  title: { color: '#0E181B', fontSize: 22, lineHeight: 31, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 20 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { color: '#1D6068', backgroundColor: '#E5F2F2', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 5, fontSize: 10, fontFamily: 'BeVietnamPro_700Bold' },
  newBadge: { color: '#C84A40', backgroundColor: '#FCE9E7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 5, fontSize: 10, fontFamily: 'BeVietnamPro_700Bold' },
  choice: { minHeight: 96, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E1E5E3', borderRadius: 14, marginBottom: 10, padding: 10, gap: 14 },
  selected: { borderColor: teal, backgroundColor: '#EFF7F7' },
  choiceThumb: { width: 70, height: 70, borderRadius: 9, backgroundColor: '#D9D8D3', alignItems: 'center', justifyContent: 'center' },
  choiceThumbText: { color: '#7B8989', fontSize: 28 },
  choiceCopy: { flex: 1 },
  choiceTitle: { color: '#11191C', fontSize: 16, fontFamily: 'BeVietnamPro_700Bold' },
  choiceDetail: { color: '#344143', fontSize: 12, lineHeight: 17, marginTop: 3 },
  photoArea: { height: 310, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#9CCFD1', borderRadius: 16, backgroundColor: '#F1F7F7', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  cameraMark: { width: 52, height: 52, borderRadius: 14, backgroundColor: teal, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  cameraMarkText: { color: '#FFFFFF', fontSize: 27 },
  photoTitle: { color: '#11191C', fontSize: 15, fontFamily: 'BeVietnamPro_700Bold' },
  photoHint: { color: '#39484A', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 12 },
  outlineButton: { minHeight: 50, borderWidth: 1, borderColor: '#D8E1E1', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  outlineText: { color: '#172528', fontSize: 14, fontFamily: 'BeVietnamPro_600SemiBold' },
  photoRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  photoThumb: { width: 64, height: 64, borderRadius: 7 },
  removePhoto: {
    position: 'absolute', top: 2, right: 2, width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 26, 0.78)',
    borderWidth: 1, borderColor: '#FFFFFF',
  },
  removeText: { color: '#FFFFFF', fontSize: 18, lineHeight: 20, fontWeight: '600', includeFontPadding: false },
  addPhoto: { width: 64, height: 64, borderRadius: 7, borderWidth: 1, borderStyle: 'dashed', borderColor: '#D8E1E1', alignItems: 'center', justifyContent: 'center' },
  addPhotoText: { fontSize: 25, color: '#183338' },
  durationRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  durationOption: { flex: 1, minHeight: 86, borderWidth: 1, borderColor: '#E0E5E3', borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  durationTitle: { color: '#11191C', fontSize: 16, fontFamily: 'BeVietnamPro_700Bold' },
  smallText: { color: '#152428', fontSize: 12, fontFamily: 'BeVietnamPro_500Medium' },
  question: { color: '#101A1D', fontSize: 16, lineHeight: 23, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 14 },
  option: { minHeight: 52, borderWidth: 1, borderColor: '#E1E6E4', borderRadius: 12, justifyContent: 'center', paddingHorizontal: 15, marginBottom: 9 },
  optionText: { color: '#172528', fontSize: 14, fontFamily: 'BeVietnamPro_500Medium' },
  branchNote: { backgroundColor: '#F4F1EC', borderRadius: 12, padding: 14, marginTop: 20 },
  noteText: { color: '#26383A', fontSize: 13, lineHeight: 19 },
  compareRow: { flexDirection: 'row', gap: 9 },
  compareHalf: { flex: 1 },
  compareCaption: { color: '#197D86', fontSize: 12, fontFamily: 'BeVietnamPro_500Medium', marginBottom: 7 },
  emptyPrevious: { height: 145, borderRadius: 11, backgroundColor: '#D7D6D1', alignItems: 'center', justifyContent: 'center' },
  emptyCurrent: { height: 145, borderRadius: 11, borderWidth: 1, borderColor: teal, backgroundColor: '#D7D6D1', alignItems: 'center', justifyContent: 'center' },
  compareImage: { height: 145, width: '100%', borderRadius: 11, borderWidth: 1, borderColor: teal },
  placeholderText: { color: '#5D6867', fontSize: 11, textAlign: 'center' },
  comparePrompt: { backgroundColor: '#F0F6F6', borderRadius: 12, padding: 14, marginTop: 13, marginBottom: 12 },
  dangerSelected: { borderColor: '#D74236', backgroundColor: '#FFF3F2' },
  inputField: { marginBottom: 13 },
  inputLabel: { color: '#172528', fontSize: 11, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 7 },
  input: { minHeight: 50, borderWidth: 1, borderColor: '#E1E6E4', borderRadius: 12, paddingHorizontal: 14, color: '#182729', fontSize: 13 },
  reactionBox: { backgroundColor: '#F4F1EC', borderRadius: 12, padding: 12, marginTop: 4 },
  reactionQuestion: { color: '#152427', fontSize: 13, lineHeight: 19, marginBottom: 10 },
  reactionRow: { flexDirection: 'row', gap: 7 },
  reactionOption: { flex: 1, minHeight: 37, borderWidth: 1, borderColor: '#E1E6E4', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  resultCard: { borderRadius: 17, padding: 20, marginTop: 10 },
  resultDanger: { backgroundColor: '#C83D2E' },
  resultCalm: { backgroundColor: teal },
  resultKicker: { color: '#FFFFFF', fontSize: 11, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 12 },
  resultTitle: { color: '#FFFFFF', fontSize: 23, lineHeight: 30, fontFamily: 'BeVietnamPro_700Bold', marginBottom: 12 },
  resultText: { color: '#FFFFFF', fontSize: 14, lineHeight: 21 },
  riskLabel: { color: '#243034', fontSize: 11, fontFamily: 'BeVietnamPro_700Bold', marginTop: 22, marginBottom: 9 },
  riskReason: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderWidth: 1, borderColor: '#E3E6E4', borderRadius: 11, marginBottom: 8, paddingHorizontal: 13, gap: 10 },
  riskDot: { color: '#D44235', fontSize: 13 },
  riskReasonText: { color: '#172528', fontSize: 13, flex: 1 },
  error: { color: '#B7392F', marginTop: 12, fontSize: 13 },
  recordFallback: { borderWidth: 1, borderColor: teal, borderRadius: 10, padding: 12, marginTop: 10 },
  recordFallbackText: { color: teal, fontSize: 13, fontFamily: 'BeVietnamPro_600SemiBold' },
  bottom: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, backgroundColor: '#FFFFFF' },
  button: { height: 55, borderRadius: 12, backgroundColor: teal, alignItems: 'center', justifyContent: 'center' },
  dangerButton: { backgroundColor: '#C83D2E' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'BeVietnamPro_700Bold' },
  backButton: { marginTop: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: teal },
  backButtonText: { color: teal },
  secondaryAction: { minHeight: 36, alignItems: 'center', justifyContent: 'center', marginTop: 5 },
  secondaryActionText: { color: '#197D86', fontSize: 13, fontFamily: 'BeVietnamPro_500Medium' },
});
