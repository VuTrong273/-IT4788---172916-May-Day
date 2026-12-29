import { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthLayout } from '@/features/auth/components/auth-layout';
import { branchForDuration } from '@/features/intake/intake-content';
import { hasLoggedInBefore } from '@/features/auth/session';
import { redFlagApi } from '@/features/red-flag/red-flag-api';
import {
  BUNDLED_RED_FLAG_CONFIG,
  INTAKE_DURATION_OPTIONS,
  type IntakeDuration,
  type RedFlagConfig,
} from '@/features/red-flag/red-flag-content';
import { redFlagStyles as s } from '@/features/red-flag/red-flag-styles';

type Stage = 'check' | 'duration' | 'emergency';

/**
 * Sàng lọc "Báo động đỏ" (Bước 0) trước khi đăng ký, không cần đăng nhập.
 * check → (có dấu hiệu) popup đỏ → màn cấp cứu, dừng luồng
 *       → (không có)   câu cấp/mạn → form đăng ký
 */
export default function RedFlagScreen() {
  const [config, setConfig] = useState<RedFlagConfig>(BUNDLED_RED_FLAG_CONFIG);
  const [offline, setOffline] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [stage, setStage] = useState<Stage>('check');
  const [alertVisible, setAlertVisible] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [duration, setDuration] = useState<IntakeDuration | null>(null);
  const [callError, setCallError] = useState('');

  useEffect(() => {
    let active = true;
    void redFlagApi.getConfig().then((loaded) => {
      if (!active) return;
      setConfig(loaded.config);
      setOffline(loaded.source === 'bundled');
    });
    return () => {
      active = false;
    };
  }, []);

  function toggle(code: string) {
    setSelected((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code],
    );
  }

  async function submit(answers: string[]) {
    if (evaluating) return;
    setEvaluating(true);
    try {
      const result = await redFlagApi.evaluate(config, answers);
      if (result.result === 'red_flag') setAlertVisible(true);
      else {
        const returningPatient = await hasLoggedInBefore();
        if (returningPatient) router.replace('/login');
        else setStage('duration');
      }
    } finally {
      setEvaluating(false);
    }
  }

  async function callEmergency() {
    setAlertVisible(false);
    setStage('emergency');
    setCallError('');
    try {
      await Linking.openURL(`tel:${config.emergency_number}`);
    } catch {
      setCallError(
        `Thiết bị không mở được cuộc gọi. Hãy tự bấm số ${config.emergency_number} trên điện thoại.`,
      );
    }
  }

  if (stage === 'emergency') {
    return (
      <EmergencyScreen
        config={config}
        callError={callError}
        onCall={() => void callEmergency()}
      />
    );
  }

  if (stage === 'duration') {
    const chosen = INTAKE_DURATION_OPTIONS.find((option) => option.value === duration);
    return (
      <AuthLayout
        title="Sàng lọc nhanh"
        subtitle="Giúp bác sĩ chọn đúng phiếu khám cho bạn."
        role="patient"
      >
        <StepHeader label="BƯỚC 2/2 · CẤP HAY MẠN" progress={1} />
        <Text style={s.question}>Tình trạng của bạn đã kéo dài trên 6 tuần chưa?</Text>
        <Text style={s.helper}>
          Tính từ lần đầu nổi mày đay hoặc sưng nề trong đợt bệnh này.
        </Text>

        <View style={s.durationRow}>
          {INTAKE_DURATION_OPTIONS.map((option) => {
            const active = duration === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setDuration(option.value)}
                style={[s.durationCard, active && s.durationCardSelected]}
              >
                <Text style={s.durationLabel}>{option.label}</Text>
                <Text style={[s.durationHint, active && s.durationHintSelected]}>
                  {option.hint}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {chosen ? (
          <View style={s.branchBox}>
            <Text style={s.branchText}>
              Hệ thống ghi nhận: <Text style={s.branchStrong}>nhánh {chosen.branch}</Text>
              {' '}→ tiếp tục khai báo. Bác sĩ sẽ xác nhận chẩn đoán khi khám.
            </Text>
          </View>
        ) : null}

        <View style={s.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !duration }}
            disabled={!duration}
            onPress={() => {
              if (!duration) return;
              // Nhánh A: tư vấn mức độ (A.0) trước; nhánh B: vào thẳng bản đồ 10 mục.
              if (branchForDuration(duration) === 'acute') router.push('/intake/acute-advice');
              else router.push({ pathname: '/intake/[branch]', params: { branch: 'chronic' } });
            }}
            style={({ pressed }) => [
              s.dangerButton,
              { backgroundColor: '#07518A' },
              !duration && s.disabled,
              pressed && s.pressed,
            ]}
          >
            <Text style={s.dangerButtonText}>Tiếp tục</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.replace('/identify')} style={s.textLink}>
            <Text style={s.textLinkText}>Bỏ qua khai báo và tiếp tục định danh</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setStage('check')}
            style={s.textLink}
          >
            <Text style={s.textLinkText}>← Quay lại kiểm tra dấu hiệu</Text>
          </Pressable>
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Kiểm tra nhanh"
      subtitle="Kiểm tra vài dấu hiệu nguy hiểm trước khi bắt đầu. Không cần tài khoản."
      role="patient"
    >
      <StepHeader label="BƯỚC 1/2 · BÁO ĐỘNG ĐỎ" progress={0.5} />
      <Text style={s.question}>Bạn có đang gặp phải tình trạng nào sau đây không?</Text>
      <Text style={s.helper}>
        Chọn tất cả nếu có. Nếu không có dấu hiệu nào, bấm “Tôi không có dấu hiệu nào”.
      </Text>

      <View style={s.options}>
        {config.questions.map((question) => {
          const checked = selected.includes(question.code);
          return (
            <Pressable
              key={question.code}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              onPress={() => toggle(question.code)}
              style={[s.option, checked && s.optionSelected]}
            >
              <View style={[s.checkbox, checked && s.checkboxSelected]}>
                {checked ? <Text style={s.checkmark}>✓</Text> : null}
              </View>
              <Text style={s.optionText}>{question.text}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: selected.length === 0 || evaluating }}
          disabled={selected.length === 0 || evaluating}
          onPress={() => void submit(selected)}
          style={({ pressed }) => [
            s.dangerButton,
            (selected.length === 0 || evaluating) && s.disabled,
            pressed && s.pressed,
          ]}
        >
          <Text style={s.dangerButtonText}>
            {evaluating ? 'Đang kiểm tra…' : 'Xác nhận'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={evaluating}
          onPress={() => {
            setSelected([]);
            void submit([]);
          }}
          style={s.textLink}
        >
          <Text style={s.textLinkText}>Tôi không có dấu hiệu nào</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
          style={s.textLink}
        >
          <Text style={[s.textLinkText, { color: '#71899A' }]}>← Quay lại đăng nhập</Text>
        </Pressable>
      </View>

      {offline ? (
        <Text style={s.offlineNote}>
          Chưa kết nối được máy chủ — đang dùng nội dung lưu sẵn trong ứng dụng.
        </Text>
      ) : null}

      <Modal
        animationType="fade"
        transparent
        visible={alertVisible}
        onRequestClose={() => setAlertVisible(false)}
      >
        <View style={s.modalBackdrop}>
          <View accessibilityRole="alert" style={s.modalCard}>
            <View style={s.alertIcon}>
              <Text style={s.alertIconText}>!</Text>
            </View>
            <Text style={s.alertTitle}>{config.alert.title}</Text>
            <Text style={s.alertMessage}>{config.alert.message}</Text>
            <View style={s.alertPrompt}>
              <Text style={s.alertPromptText}>{config.alert.call_prompt}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => void callEmergency()}
              style={({ pressed }) => [s.dangerButton, pressed && s.pressed]}
            >
              <Text style={s.dangerButtonText}>
                GỌI CẤP CỨU {config.emergency_number}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setAlertVisible(false);
                setStage('emergency');
              }}
              style={({ pressed }) => [
                s.dangerButton,
                { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#D5E4EF' },
                pressed && s.pressed,
              ]}
            >
              <Text style={[s.dangerButtonText, { color: '#174B6D', fontWeight: '700' }]}>
                Tôi đã có người hỗ trợ
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </AuthLayout>
  );
}

function StepHeader({ label, progress }: { label: string; progress: number }) {
  return (
    <>
      <View style={s.stepRow}>
        <Text style={s.stepLabel}>{label}</Text>
        <View style={s.stepBadge}>
          <Text style={s.stepBadgeText}>≈ 30 GIÂY</Text>
        </View>
      </View>
      <View style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${progress * 100}%` }]} />
      </View>
    </>
  );
}

function EmergencyScreen({
  config,
  callError,
  onCall,
}: {
  config: RedFlagConfig;
  callError: string;
  onCall: () => void;
}) {
  return (
    <SafeAreaView style={s.emergencyRoot} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={s.emergencyContent}>
        <View style={s.emergencyCenter}>
          <Text style={s.emergencyKicker}>CẤP CỨU NGOẠI VIỆN</Text>
          <Text style={s.emergencyNumber}>{config.emergency_number}</Text>
          <Text style={s.emergencyLead}>
            Giữ điện thoại và nói rõ triệu chứng: sưng nề, khó thở, chóng mặt.
          </Text>
          {callError ? <Text style={s.callError}>{callError}</Text> : null}
        </View>

        <View style={s.emergencyActions}>
          <View style={s.firstAidBox}>
            <Text style={s.firstAidText}>{config.first_aid}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onCall}
            style={({ pressed }) => [s.whiteButton, pressed && s.pressed]}
          >
            <Text style={s.whiteButtonText}>Gọi {config.emergency_number}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/login')}
            style={({ pressed }) => [s.ghostButton, pressed && s.pressed]}
          >
            <Text style={s.ghostButtonText}>Về màn hình đăng nhập</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
