import { today } from '@/features/event-time';
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getSession } from '@/features/auth/session';
import { saveOnboardingVitals } from '@/features/auth/onboarding-vitals';
import { profileApi } from '@/features/profile/profile-api';
import { useCenteredKeyboardScroll } from '@/hooks/use-centered-keyboard-scroll';

type Gender = 'male' | 'female';

export default function AdministrativeInfoScreen() {
  const { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight } = useCenteredKeyboardScroll();
  const params = useLocalSearchParams<{ name?: string; phone?: string; gender?: string; year?: string }>();
  const [name, setName] = useState(params.name ?? '');
  const [phone, setPhone] = useState(params.phone ?? '');
  const [year, setYear] = useState(params.year ?? '');
  const [gender, setGender] = useState<Gender | null>(params.gender === 'male' || params.gender === 'female' ? params.gender : null);
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [career, setCareer] = useState('');
  const [careerTouched, setCareerTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getSession().then(async (session) => {
      if (!session || !active) return;
      setName((current) => current || session.user.full_name);
      setPhone((current) => current || session.user.phone);
      try {
        const profile = await profileApi.getProfile(session);
        if (!active) return;
        setYear((current) => current || profile.year_of_birth?.toString() || '');
        setGender((current) => current || (profile.gender === 'male' || profile.gender === 'female' ? profile.gender : null));
        setCareer((current) => current || profile.career || '');
      } catch { /* User can still complete the form with the available account details. */ }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function saveAndContinue() {
    if (saving) return;
    if (!name.trim()) { setError('Vui lòng nhập họ và tên.'); return; }
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > Number(today().slice(0, 4)))) {
      setError('Năm sinh không hợp lệ.'); return;
    }
    setSaving(true);
    setError('');
    try {
      const session = await getSession();
      if (!session) { router.replace('/login?onboarding=1'); return; }
      await profileApi.updateProfile(session, {
        full_name: name.trim(),
        ...(year ? { year_of_birth: Number(year) } : {}),
        ...(gender ? { gender } : {}),
        ...(careerTouched ? { career: career.trim() || null } : {}),
      });
      await saveOnboardingVitals(session.user.user_id, height, weight);
      router.replace({ pathname: '/first-intake', params: { first: '1' } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu thông tin. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView ref={scrollRef} onFocus={onInputFocus} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          <View style={s.progressTrack}><View style={s.progressFill} /></View>
          <View style={s.headingRow}>
            <Text style={s.eyebrow}>THÔNG TIN HÀNH CHÍNH</Text>
            <Text style={s.stepBadge}>ĐÃ XONG BƯỚC 1</Text>
          </View>

          <Field label="HỌ VÀ TÊN" value={name} onChangeText={setName} onFocus={onInputFocus} placeholder="Nhập họ và tên" />
          <View style={s.row}>
            <View style={s.half}><Field label="NĂM SINH" value={year} onChangeText={setYear} onFocus={onInputFocus} placeholder="YYYY" keyboardType="number-pad" maxLength={4} /></View>
            <View style={s.half}>
              <Text style={s.label}>GIỚI TÍNH</Text>
              <View style={s.genderRow}>
                {(['male', 'female'] as const).map((value) => (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: gender === value }}
                    onPress={() => setGender(value)}
                    style={[s.genderButton, gender === value && s.genderSelected]}
                  >
                    <Text style={s.genderText}>{value === 'male' ? 'Nam' : 'Nữ'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
          <Field label="SỐ ĐIỆN THOẠI LIÊN HỆ" value={phone.length >= 7 ? `${phone.slice(0, 2)} •••• ${phone.slice(-3)}` : phone} editable={false} />
          <View style={s.row}>
            <View style={s.half}><Field label="CHIỀU CAO (cm)" value={height} onChangeText={setHeight} onFocus={onInputFocus} keyboardType="decimal-pad" placeholder="Ví dụ: 158" /></View>
            <View style={s.half}><Field label="CÂN NẶNG (kg)" value={weight} onChangeText={setWeight} onFocus={onInputFocus} keyboardType="decimal-pad" placeholder="Ví dụ: 52" /></View>
          </View>
          <Field label="NGHỀ NGHIỆP" value={career} onChangeText={(value) => { setCareer(value); setCareerTouched(true); }} onFocus={onInputFocus} placeholder="Nhập nghề nghiệp" />
          <View style={s.note}><Text style={s.noteText}>Bạn có thể bổ sung dân tộc, địa chỉ, BHYT và người liên hệ sau trong hồ sơ.</Text></View>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
        </ScrollView>
        <View style={s.bottom}>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} onPress={() => void saveAndContinue()} style={[s.button, saving && s.disabled]}>
            <Text style={s.buttonText}>{saving ? 'Đang lưu...' : 'Lưu và tiếp tục'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, ...inputProps }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput {...inputProps} placeholderTextColor="#829092" style={[s.input, inputProps.editable === false && s.readOnly]} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1, maxWidth:720, alignSelf:'center',width:'100%', paddingHorizontal: 16, paddingTop: 20 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#E7E9E7', marginBottom: 16 },
  progressFill: { width: '33%', height: '100%', borderRadius: 4, backgroundColor: '#1764C0' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  eyebrow: { color: '#1764C0', fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold' },
  stepBadge: { color: '#253538', backgroundColor: '#ECEFEE', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 5, fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, minWidth: 0 },
  field: { marginBottom: 14 },
  label: { color: '#172B4D', fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 7 },
  input: { minHeight: 50, borderWidth: 1, borderColor: '#E1E6E4', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#FFFFFF', color: '#172B4D', fontSize: 14, fontFamily: 'BeVietnamPro_500Medium' },
  readOnly: { backgroundColor: '#F7F9F8', color: '#566467' },
  genderRow: { flexDirection: 'row', gap: 7 },
  genderButton: { flex: 1, minHeight: 50, borderWidth: 1, borderColor: '#E1E6E4', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  genderSelected: { borderColor: '#1764C0', backgroundColor: '#F1F7F7' },
  genderText: { color: '#172B4D', fontSize: 14, fontFamily: 'BeVietnamPro_500Medium' },
  note: { backgroundColor: '#F0F6F6', borderRadius: 12, padding: 13, marginTop: 2 },
  noteText: { color: '#34484A', fontSize: 12, lineHeight: 18, fontFamily: 'BeVietnamPro_400Regular' },
  error: { color: '#B53D32', fontSize: 13, marginTop: 12 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20, backgroundColor: '#FFFFFF' },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1764C0' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'BeVietnamPro_600SemiBold' },
  disabled: { opacity: 0.6 },
});
