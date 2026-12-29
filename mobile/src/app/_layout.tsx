
import { useEffect } from 'react';
import {
  DefaultTheme,
  Stack,
  ThemeProvider,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';

import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_800ExtraBold,
} from '@expo-google-fonts/be-vietnam-pro';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { subscribeUas7NotificationNavigation } from '@/features/uas7/notification-navigation';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => subscribeUas7NotificationNavigation(), []);


  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
    BeVietnamPro_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={DefaultTheme}>
      <StatusBar style="dark" />
      <AnimatedSplashOverlay />

      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: '#F5F7FB' },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: '#FFFFFF' },
          headerTintColor: '#1764C0',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Đăng nhập' }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="red-flag" options={{ headerShown: false }} />
        <Stack.Screen name="intake" options={{ headerShown: false }} />
        <Stack.Screen name="identify" options={{ headerShown: false }} />
        <Stack.Screen name="administrative-info" options={{ headerShown: false }} />
        <Stack.Screen name="first-intake" options={{ headerShown: false }} />
        <Stack.Screen name="record-form" options={{ headerShown: false }} />
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
        <Stack.Screen name="dashboard" options={{ headerShown: false }} />
        <Stack.Screen name="medical-records/[id]" options={{ title: 'Chi tiết bệnh án' }} />
        <Stack.Screen name="notifications" options={{ title: 'Thông báo' }} />
        <Stack.Screen name="profile" options={{ title: 'Hồ sơ của tôi' }} />
        <Stack.Screen name="change-password" options={{ title: 'Đổi mật khẩu' }} />
        <Stack.Screen name="recovery-email" options={{ title: 'Email khôi phục' }} />
        <Stack.Screen name="forgot-password" options={{ title: 'Quên mật khẩu' }} />
      </Stack>
    </ThemeProvider>
  );
}
