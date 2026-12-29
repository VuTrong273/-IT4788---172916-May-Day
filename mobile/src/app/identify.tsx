import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCenteredKeyboardScroll } from '@/hooks/use-centered-keyboard-scroll';
import { clearPendingHisCode, savePendingHisCode } from '@/features/auth/onboarding-vitals';

type VisitChoice = 'visited' | 'first';

export default function IdentifyScreen() {
  const { intake } = useLocalSearchParams<{ intake?: string }>();
  const signupParams = { onboarding: '1', ...(intake ? { intake } : {}) };
  const { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight } = useCenteredKeyboardScroll();
  const [choice, setChoice] = useState<VisitChoice>('first');
  const [hisCode, setHisCode] = useState('');
  const [error, setError] = useState('');

  async function continueToNextStep() {
    if (choice === 'visited' && !hisCode.trim()) {
      setError('Vui lòng nhập mã bệnh nhân HIS.');
      return;
    }
    if (choice === 'first') {
      await clearPendingHisCode().catch(() => undefined);
      router.push({ pathname: '/signup', params: signupParams });
    } else {
      try {
        await savePendingHisCode(hisCode);
        router.push({ pathname: '/signup', params: { ...signupParams, fromIdentify: '1' } });
      } catch {
        setError('Không thể lưu mã HIS trên thiết bị. Vui lòng thử lại.');
      }
    }
  }

  async function continueToLogin() {
    if (choice !== 'visited' || !hisCode.trim()) {
      router.push('/login');
      return;
    }
    try {
      await savePendingHisCode(hisCode);
      router.push({ pathname: '/login', params: { fromIdentify: '1' } });
    } catch {
      setError('Không thể lưu mã HIS trên thiết bị. Vui lòng thử lại.');
    }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView ref={scrollRef} onFocus={onInputFocus} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
          <View style={s.progressTrack}><View style={s.progressFill} /></View>
          <Text style={s.eyebrow}>BƯỚC 1/4 · ĐỊNH DANH</Text>
          <Text style={s.title}>Bạn đã từng khám tại viện chưa?</Text>

          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === 'visited' }}
            onPress={() => { setChoice('visited'); setError(''); }}
            style={[s.choice, choice === 'visited' && s.choiceSelected]}
          >
            <View style={[s.radio, choice === 'visited' && s.radioSelected]}>
              {choice === 'visited' && <View style={s.radioCenter} />}
            </View>
            <Text style={s.choiceText}>Đã khám — tôi có mã bệnh nhân HIS</Text>
          </Pressable>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === 'first' }}
            onPress={() => { setChoice('first'); setError(''); }}
            style={[s.choice, choice === 'first' && s.choiceSelected]}
          >
            <View style={[s.radio, choice === 'first' && s.radioSelected]}>
              {choice === 'first' && <View style={s.radioCenter} />}
            </View>
            <Text style={s.choiceText}>Lần đầu — tạo hồ sơ mới</Text>
          </Pressable>

          {choice === 'visited' && (
            <View style={s.field}>
              <Text style={s.label}>MÃ BỆNH NHÂN HIS</Text>
              <TextInput
                onFocus={onInputFocus}
                accessibilityLabel="Mã bệnh nhân HIS"
                autoCapitalize="characters"
                autoCorrect={false}
                onChangeText={(value) => { setHisCode(value); setError(''); }}
                placeholder="DL-2026-0••••"
                placeholderTextColor="#687782"
                style={s.input}
                value={hisCode}
              />
              <Text style={s.hint}>Mã in trên sổ khám hoặc phiếu thu của bạn.</Text>
            </View>
          )}
          {error ? <Text style={s.error}>{error}</Text> : null}
          {keyboardSpacerHeight > 0 ? <View style={{ height: keyboardSpacerHeight }} /> : null}
        </ScrollView>
        <View style={s.bottom}>
          <Pressable accessibilityRole="button" onPress={() => void continueToNextStep()} style={s.button}>
            <Text style={s.buttonText}>Tiếp tục</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void continueToLogin()}
            style={s.loginLink}
          >
            <Text style={s.loginLinkText}>Đã có tài khoản app? Đăng nhập</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { flexGrow: 1, maxWidth:720, alignSelf:'center',width:'100%', paddingHorizontal: 16, paddingTop: 20 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: '#E7E9E7', marginBottom: 18 },
  progressFill: { width: '25%', height: '100%', borderRadius: 4, backgroundColor: '#1764C0' },
  eyebrow: { color: '#1764C0', fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 10 },
  title: { color: '#172B4D', fontSize: 23, lineHeight: 30, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 18 },
  choice: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E4E7E5', borderRadius: 14, marginBottom: 10 },
  choiceSelected: { borderColor: '#16808A', backgroundColor: '#F1F7F7' },
  radio: { width: 27, height: 27, borderRadius: 14, borderWidth: 1.5, borderColor: '#C8D0D0', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderWidth: 3, borderColor: '#1764C0' },
  radioCenter: { width: 13, height: 13, borderRadius: 7, backgroundColor: '#1764C0' },
  choiceText: { flex: 1, color: '#172B4D', fontSize: 15, lineHeight: 22, fontFamily: 'BeVietnamPro_500Medium' },
  field: { marginTop: 13 },
  label: { color: '#19292D', fontSize: 12, fontFamily: 'BeVietnamPro_600SemiBold', marginBottom: 8 },
  input: { height: 54, borderWidth: 1.5, borderColor: '#1764C0', borderRadius: 12, paddingHorizontal: 16, color: '#172B4D', fontSize: 16, fontFamily: 'BeVietnamPro_500Medium' },
  hint: { color: '#39494D', fontSize: 12, marginTop: 8, fontFamily: 'BeVietnamPro_400Regular' },
  error: { color: '#B53D32', fontSize: 13, marginTop: 12 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20, backgroundColor: '#FFFFFF' },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1764C0' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'BeVietnamPro_600SemiBold' },
  loginLink: { minHeight: 42, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  loginLinkText: { color: '#1764C0', fontSize: 13, fontFamily: 'BeVietnamPro_600SemiBold' },
});
