
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import {
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiUrl, setApiBaseUrl } from '@/api/client';
import { FormTextInput } from '@/features/auth/components/form-text-input';
import { authApi, shouldClearAuthSecrets } from '@/features/auth/auth-api';
import {
  loginSchema,
  type LoginFormValues,
} from '@/features/auth/login-schema';
import { styles } from '@/features/auth/login-styles';
import { saveSession } from '@/features/auth/session';
import { redFlagStyles } from '@/features/red-flag/red-flag-styles';


export default function LoginScreen() {
  const params = useLocalSearchParams<{
    password_changed?: string;
    registered?: string;
    password_reset?: string;
    session_expired?: string;
    session_cleanup_failed?: string;
  }>();

  const initialMessage = params.password_changed === '1'
    ? 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.'
    : params.session_expired === '1'
    ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    : params.session_cleanup_failed === '1'
      ? 'Mật khẩu đã được đổi trên máy chủ, nhưng phiên cũ chưa thể xóa khỏi thiết bị. Hãy đăng nhập bằng mật khẩu mới.'
      : params.password_reset === '1'
        ? 'Đặt lại mật khẩu thành công. Hãy đăng nhập.'
        : params.registered === '1'
          ? 'Đăng ký thành công. Hãy đăng nhập.'
          : '';

  const [submitMessage, setSubmitMessage] = useState(initialMessage);
  const [submitError, setSubmitError] = useState(
    params.session_expired === '1' || params.session_cleanup_failed === '1',
  );
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [showServerAddress, setShowServerAddress] = useState(false);
  const [serverAddress, setServerAddress] = useState(apiUrl ?? '');

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: { phone: '', password: '' },
    resolver: zodResolver(loginSchema),
  });

  const { width } = useWindowDimensions();
  const showHospitalInfo = width >= 850;

  async function handleLogin(values: LoginFormValues) {
    setSubmitMessage('');
    setSubmitError(false);

    try {
      const response = await authApi.login(values);

      await saveSession({
        token: response.data.token,
        user: response.data.user_info,
      });

      router.replace('/home');
    } catch (error) {
      if (shouldClearAuthSecrets(error)) {
        setValue('password', '');
      }

      setSubmitError(true);
      setSubmitMessage(
        error instanceof Error ? error.message : 'Đăng nhập thất bại.',
      );
    }
  }

  function clearMessage() {
    setSubmitMessage('');
    setSubmitError(false);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ headerShown: false }} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ImageBackground
          source={require('../../assets/images/login-background.jpg')}
          resizeMode="cover"
          style={styles.background}
        >
          <View style={styles.backgroundOverlay} />
        </ImageBackground>

        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable onPress={() => router.push('/teacher')}>
            <Text style={{ color: '#168ACB', textAlign: 'right', padding: 8 }}>Đăng nhập backend thầy →</Text>
          </Pressable>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>+</Text>
              </View>

              <View>
                <Text style={styles.brandName}>MAYDAY</Text>
                <Text style={styles.brandDescription}>
                  Clinical AI Care
                </Text>
              </View>
            </View>

            {showHospitalInfo && (
              <View style={styles.hospitalHeader}>
                <View style={styles.hospitalNameRow}>
                  <Text style={styles.hospitalPlus}>+</Text>
                  <Text
                    style={styles.hospitalName}
                    numberOfLines={1}
                  >
                    BỆNH VIỆN DA LIỄU TRUNG ƯƠNG
                  </Text>
                </View>

                <Text
                  style={styles.hospitalEnglish}
                  numberOfLines={1}
                >
                  NATIONAL HOSPITAL OF DERMATOLOGY AND VENEREOLOGY
                </Text>

                <Text
                  style={styles.hospitalSubtitle}
                  numberOfLines={1}
                >
                  HỆ THỐNG QUẢN LÝ VÀ THEO DÕI ĐIỀU TRỊ BỆNH MÀY ĐAY (MAYDAY)
                </Text>
              </View>
            )}

            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>
                CỔNG ĐĂNG NHẬP
              </Text>
            </View>
          </View>

          <View style={styles.headerDivider} />

          <Pressable
            accessibilityRole="button"
            accessibilityHint="Kiểm tra dấu hiệu phản vệ, không cần đăng nhập"
            onPress={() => router.push('/red-flag')}
            style={({ pressed }) => [
              redFlagStyles.entryCard,
              pressed && redFlagStyles.pressed,
            ]}
          >
            <View style={redFlagStyles.entryIcon}>
              <Text style={redFlagStyles.entryIconText}>!</Text>
            </View>
            <View style={redFlagStyles.entryBody}>
              <Text style={redFlagStyles.entryTitle}>
                Sàng lọc “Báo động đỏ”
              </Text>
              <Text style={redFlagStyles.entryText}>
                Lần đầu đến khám hoặc đang sưng nề, khó thở? Kiểm tra nhanh trong 30 giây, không cần tài khoản.
              </Text>
            </View>
            <Text style={redFlagStyles.entryArrow}>›</Text>
          </Pressable>

          <View style={styles.loginCard}>
            <View style={styles.cardHeading}>
              <Text style={styles.title}>Đăng nhập</Text>
              <Text style={styles.subtitle}>
                Tiếp tục theo dõi sức khỏe của bạn cùng MayDay.
              </Text>
            </View>

            <View style={styles.form}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showServerAddress }}
                onPress={() => setShowServerAddress((visible) => !visible)}
                style={styles.serverAddressTrigger}
              >
                <Text style={styles.serverAddressLink}>Cài đặt địa chỉ máy chủ</Text>
              </Pressable>
              {showServerAddress ? (
                <View style={styles.serverAddressBox}>
                  <TextInput
                    accessibilityLabel="Địa chỉ máy chủ"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    onChangeText={setServerAddress}
                    placeholder="https://mayday.comviser.com"
                    placeholderTextColor="#8499A8"
                    style={styles.serverAddressInput}
                    value={serverAddress}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      try {
                        setServerAddress(setApiBaseUrl(serverAddress));
                        setSubmitError(false);
                        setSubmitMessage('Đã lưu địa chỉ máy chủ.');
                        setShowServerAddress(false);
                      } catch (error) {
                        setSubmitError(true);
                        setSubmitMessage(error instanceof Error ? error.message : 'Không thể lưu địa chỉ máy chủ.');
                      }
                    }}
                    style={styles.serverAddressSave}
                  >
                    <Text style={styles.serverAddressSaveText}>Lưu địa chỉ</Text>
                  </Pressable>
                </View>
              ) : null}
              <FormTextInput
                autoComplete="tel"
                control={control}
                keyboardType="phone-pad"
                label="Tài khoản"
                maxLength={10}
                name="phone"
                onValueChange={clearMessage}
                placeholder="Nhập số điện thoại đăng nhập..."
              />

              <FormTextInput
                autoCapitalize="none"
                autoComplete="current-password"
                accessoryLabel={isPasswordVisible ? 'Ẩn' : 'Hiện'}
                control={control}
                label="Mật khẩu"
                name="password"
                onAccessoryPress={() =>
                  setIsPasswordVisible((value) => !value)
                }
                onSubmitEditing={() => void handleSubmit(handleLogin)()}
                onValueChange={clearMessage}
                placeholder="Nhập mật khẩu..."
                returnKeyType="done"
                secureTextEntry={!isPasswordVisible}
              />

              <View style={styles.formOptions}>
                <View style={styles.roleDescription}>
                  <Text style={styles.roleDescriptionIcon}>✓</Text>
                  <Text style={styles.roleDescriptionText}>
                    Đăng nhập bằng tài khoản của bạn
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push('/forgot-password')
                  }
                  style={styles.forgotLink}
                >
                  <Text style={styles.forgotLinkText}>
                    Quên mật khẩu?
                  </Text>
                </Pressable>
              </View>

              {submitMessage ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.messageBox,
                    submitError && styles.errorBox,
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      submitError && styles.errorMessage,
                    ]}
                  >
                    {submitMessage}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isSubmitting }}
                disabled={isSubmitting}
                onPress={() => void handleSubmit(handleLogin)()}
                style={({ pressed }) => [
                  styles.loginButton,
                  pressed && styles.loginButtonPressed,
                  isSubmitting && styles.loginButtonDisabled,
                ]}
              >
                <Text style={styles.loginButtonText}>
                  {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
                </Text>
              </Pressable>

            </View>

              <View style={styles.signupRow}>
                <Text style={styles.signupPrompt}>
                  Chưa có tài khoản?
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/signup')}
                  style={styles.signupLink}
                >
                  <Text style={styles.signupLinkText}>
                    Đăng ký ngay
                  </Text>
                </Pressable>
              </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerDivider} />
            <Text style={styles.footerText}>
              © 2026 BỆNH VIỆN DA LIỄU TRUNG ƯƠNG
            </Text>
            <Text style={styles.footerSubtext}>
              MAYDAY HEALTHCARE SYSTEM
            </Text>
          </View>
        </ScrollView>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
