import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

import { authApi, shouldClearAuthSecrets } from '@/features/auth/auth-api';
import { styles } from '@/features/auth/login-styles';

import { AuthLayout } from '@/features/auth/components/auth-layout';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ role?: string }>();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [resendAfter, setResendAfter] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!resendAfter) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((resendAfter - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [resendAfter]);

  async function resendOtp() {
    if (isSubmitting || Date.now() < resendAfter) return;
    setIsSubmitting(true);
    setError('');
    setNotice('');
    try {
      await authApi.forgotPassword(email.trim().toLowerCase());
      setResendAfter(Date.now() + 60_000);
      setNotice('Nếu email đã được xác minh, mã mới sẽ được gửi đến hộp thư. Hãy kiểm tra cả thư rác.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể gửi lại mã. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submit() {
    if (isSubmitting) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!emailPattern.test(normalizedEmail)) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }

    if (step === 'reset') {
      if (!/^\d{6}$/.test(otp)) {
        setError('Mã OTP phải có 6 chữ số.');
        return;
      }

      if (newPassword.length < 6) {
        setError('Mật khẩu mới cần có ít nhất 6 ký tự.');
        return;
      }

      if (newPassword !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setIsSubmitting(true);
    setError('');
    setNotice('');

    try {
      if (step === 'email') {
        await authApi.forgotPassword(normalizedEmail);
        setStep('reset');
        setResendAfter(Date.now() + 60_000);
        setNotice('Nếu email đã được xác minh, mã OTP sẽ được gửi đến hộp thư. Hãy kiểm tra cả thư rác.');
      } else {
        await authApi.resetPassword({
          email: normalizedEmail,
          otp,
          new_password: newPassword,
          confirm_password: confirmPassword,
        });

        router.replace({
          pathname: '/login',
          params: {
            role: params.role ?? 'patient',
            password_reset: '1',
          },
        });
      }
    } catch (caught) {
      if (step === 'reset' && shouldClearAuthSecrets(caught)) {
        setOtp('');
        setNewPassword('');
        setConfirmPassword('');
      }

      setError(
        caught instanceof Error
          ? caught.message
          : 'Không thể xử lý yêu cầu.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      role={params.role}
      title="QUÊN MẬT KHẨU"
      subtitle={
        step === 'email'
          ? 'Nhập email khôi phục đã xác minh trước đó. Bạn không cần mật khẩu cũ; mã OTP sẽ được gửi đến email này.'
          : 'Nếu email đã được xác minh, hãy nhập mã OTP và mật khẩu mới. Mã có hiệu lực trong 10 phút.'
      }
    >
      <View style={styles.authForm}>
        <View style={styles.authField}>
          <Text style={styles.authLabel}>Email khôi phục</Text>

          <TextInput
            accessibilityLabel="Email khôi phục"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={step === 'email'}
            keyboardType="email-address"
            maxLength={254}
            onChangeText={(value) => {
              setEmail(value);
              setError('');
            }}
            placeholder="Nhập email đã xác minh"
            placeholderTextColor="#8299A9"
            style={styles.authInput}
            value={email}
          />
        </View>

        {step === 'reset' && (
          <>
            <View style={styles.authField}>
              <Text style={styles.authLabel}>Mã OTP</Text>
              <TextInput
                accessibilityLabel="Mã OTP"
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(value) =>
                  setOtp(value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="Nhập mã OTP gồm 6 chữ số"
                placeholderTextColor="#8299A9"
                style={styles.authInput}
                value={otp}
              />
            </View>

            <View style={styles.authField}>
              <Text style={styles.authLabel}>Mật khẩu mới</Text>
              <TextInput
                accessibilityLabel="Mật khẩu mới"
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                onChangeText={setNewPassword}
                placeholder="Nhập mật khẩu mới"
                placeholderTextColor="#8299A9"
                secureTextEntry
                style={styles.authInput}
                value={newPassword}
              />
            </View>

            <View style={styles.authField}>
              <Text style={styles.authLabel}>
                Xác nhận mật khẩu mới
              </Text>
              <TextInput
                accessibilityLabel="Xác nhận mật khẩu mới"
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                onChangeText={setConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
                placeholderTextColor="#8299A9"
                secureTextEntry
                style={styles.authInput}
                value={confirmPassword}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting || secondsLeft > 0 }}
              disabled={isSubmitting || secondsLeft > 0}
              onPress={() => void resendOtp()}
              style={styles.authSecondaryButton}
            >
              <Text style={styles.authSecondaryButtonText}>
                {secondsLeft > 0 ? `Gửi lại mã sau ${secondsLeft}s` : 'Gửi lại mã OTP'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => {
                setStep('email');
                setOtp('');
                setNewPassword('');
                setConfirmPassword('');
                setError('');
                setNotice('');
              }}
              style={styles.authSecondaryButton}
            >
              <Text style={styles.authSecondaryButtonText}>
                Đổi email khôi phục
              </Text>
            </Pressable>
          </>
        )}

        {error ? (
          <Text accessibilityRole="alert" style={styles.authError}>
            {error}
          </Text>
        ) : null}
        {notice ? <Text accessibilityRole="alert" style={styles.authSecondaryButtonText}>{notice}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting }}
          disabled={isSubmitting}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.authPrimaryButton,
            pressed && { opacity: 0.8 },
            isSubmitting && { opacity: 0.6 },
          ]}
        >
          <Text style={styles.authPrimaryButtonText}>
            {isSubmitting
              ? 'ĐANG XỬ LÝ...'
              : step === 'email'
                ? 'GỬI OTP QUA EMAIL'
                : 'ĐẶT LẠI MẬT KHẨU'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace({
            pathname: '/login',
            params: { role: params.role ?? 'patient' },
          })}
          style={styles.authSecondaryButton}
        >
          <Text style={styles.authSecondaryButtonText}>
            ← QUAY LẠI ĐĂNG NHẬP
          </Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}
