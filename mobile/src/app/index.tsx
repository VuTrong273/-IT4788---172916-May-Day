import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getSession, isFirstIntakePending } from '@/features/auth/session';

export default function EntryScreen() {
  const [checkingSession, setCheckingSession] = useState(true);

  useFocusEffect(useCallback(() => {
    let active = true;
    setCheckingSession(true);
    void getSession()
      .then(async (session) => {
        if (!active) return;
        if (!session) {
          setCheckingSession(false);
          return;
        }
        const firstIntakePending = await isFirstIntakePending(session.user.user_id);
        if (active) router.replace(firstIntakePending ? '/administrative-info' : '/home');
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => { active = false; };
  }, []));

  if (checkingSession) return <SafeAreaView style={styles.screen} edges={['top', 'bottom']} />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.intro}>
        <View style={styles.brandMark} />
        <Text style={styles.title}>Mày đay &amp; Phù mạch</Text>
        <Text style={styles.description}>
          Trước khi bắt đầu, chúng tôi cần kiểm tra nhanh các dấu hiệu nguy hiểm. Mất không quá 30 giây.
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/red-flag')}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
        >
          <Text style={styles.primaryButtonText}>Kiểm tra dấu hiệu nguy hiểm</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/login')}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryButtonText}>Tôi đã có tài khoản</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  intro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 20,
  },
  brandMark: {
    width: 66,
    height: 66,
    borderRadius: 22,
    backgroundColor: '#21858C',
    marginBottom: 30,
  },
  title: {
    color: '#172B4D',
    fontFamily: 'BeVietnamPro_600SemiBold',
    fontSize: 24,
    lineHeight: 34,
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    color: '#475569',
    fontFamily: 'BeVietnamPro_400Regular',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 340,
  },
  actions: {
    gap: 12,
    paddingBottom: 22,
  },
  primaryButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#1764C0',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'BeVietnamPro_600SemiBold',
    fontSize: 15,
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: '#22303A',
    fontFamily: 'BeVietnamPro_500Medium',
    fontSize: 15,
    textAlign: 'center',
  },
  pressed: { opacity: 0.8 },
});
