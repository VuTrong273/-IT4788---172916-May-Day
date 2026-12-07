
import { router } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { FeatureCard } from '@/components/feature-card';
import { fontSizes, palette, typography } from '@/constants/typography';
import { useAuthenticatedSession } from '@/features/auth/use-authenticated-session';
import { DoctorHome } from '@/features/doctor/doctor-home';
import {
  getDemoRole,
  getFeatureRoute,
  canOpenFeature,
} from '@/features/navigation/feature-routes';

export default function HomeScreen() {
  const session = useAuthenticatedSession();
  const { width } = useWindowDimensions();

  const role = session
    ? getDemoRole(session.user)
    : null;

  const quickSlugs =
    role === 'patient'
      ? ['my-medical-records', 'my-results', 'uas7', 'create-medical-record']
      : role === 'admin'
        ? ['admin-users', 'clinic-branches', 'templates', 'access-control']
        : [];

  const quickFeatures = quickSlugs
    .map(getFeatureRoute)
    .filter((item): item is NonNullable<typeof item> => item !== undefined && canOpenFeature(session, item.slug));
  const primaryFeature = quickFeatures[0];

  if (!session) {
    return <View style={styles.empty} />;
  }

  if (role === 'doctor') {
    return <DoctorHome fullName={session.user.full_name} />;
  }

  const firstName =
    session.user.full_name.trim().split(/\s+/).at(-1) ||
    session.user.full_name;

  const isAdmin = role === 'admin';
  const isWide = width >= 900;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        isWide && styles.contentWide,
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{isAdmin ? 'QUẢN TRỊ HỆ THỐNG' : 'SỨC KHỎE CỦA BẠN'}</Text>

        <Text style={styles.greeting}>
          Xin chào, {firstName}!
        </Text>

        <Text style={styles.subtitle}>
          {isAdmin ? 'Các công cụ quản lý bạn được phép sử dụng.' : 'Chọn việc bạn muốn thực hiện hôm nay.'}
        </Text>
      </View>

      {primaryFeature ? <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${primaryFeature.title}. ${primaryFeature.description}`}
        onPress={() => router.push({ pathname: '/feature/[slug]', params: { slug: primaryFeature.slug } })}
        style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
      >
        <View style={styles.heroCircle} />

        <View style={styles.heroTop}>
          <Text style={styles.heroEyebrow}>{isAdmin ? 'QUẢN LÝ NHANH' : 'HỒ SƠ CỦA BẠN'}</Text>
        </View>

        <Text style={styles.heroTitle}>
          {primaryFeature.title}
        </Text>

        <Text style={styles.heroDescription}>
          {primaryFeature.description}
        </Text>
        <View style={styles.heroAction}><Text style={styles.heroActionText}>Mở {primaryFeature.title.toLowerCase()}</Text><Text style={styles.heroActionArrow}>›</Text></View>
      </Pressable> : null}

      {quickFeatures.length > 1 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeadingCopy}>
              <Text style={styles.sectionTitle}>
                {isAdmin ? 'Khu vực quản lý' : 'Việc bạn có thể làm tiếp'}
              </Text>

              <Text style={styles.sectionSubtitle}>
                {isAdmin
                  ? 'Chọn công việc cần xử lý'
                  : 'Hồ sơ và công cụ theo dõi của bạn'}
              </Text>
            </View>

            <View style={styles.sectionIcon}>
              <Text style={styles.sectionIconText}>✦</Text>
            </View>
          </View>

          <View style={styles.featureList}>
            {quickFeatures.slice(1).map((feature) => (
              <FeatureCard
                feature={feature}
                key={feature.slug}
              />
            ))}
          </View>
        </View>
      ) : !primaryFeature ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/account')}
          style={({ pressed }) => [
            styles.accountCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.accountIcon}>
            <Text style={styles.accountIconText}>♙</Text>
          </View>

          <View style={styles.accountContent}>
            <Text style={styles.accountCardTitle}>
              Thông tin tài khoản
            </Text>

            <Text style={styles.accountCardText}>
              Xem hồ sơ, bảo mật và email khôi phục.
            </Text>
          </View>

          <Text style={styles.accountArrow}>›</Text>
        </Pressable>
      ) : null}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.canvas,
  },
  empty: {
    flex: 1,
    backgroundColor: palette.canvas,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 48,
  },
  contentWide: {
    maxWidth: 1080,
    paddingHorizontal: 32,
  },
  heading: {
    marginBottom: 4,
  },
  eyebrow: {
    color: palette.primary,
    fontFamily: typography.bold,
    fontSize: fontSizes.xs,
    letterSpacing: 1,
  },
  greeting: {
    marginTop: 10,
    color: palette.ink,
    fontFamily: typography.extraBold,
    fontSize: fontSizes['3xl'],
  },
  subtitle: {
    marginTop: 8,
    color: palette.muted,
    fontFamily: typography.regular,
    fontSize: fontSizes.base,
    lineHeight: 23,
  },
  hero: {
    overflow: 'hidden',
    position: 'relative',
    marginTop: 24,
    borderRadius: 22,
    backgroundColor: palette.primary,
    paddingHorizontal: 22,
    paddingVertical: 24,
    shadowColor: palette.primary,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
    elevation: 4,
  },
  heroCircle: {
    position: 'absolute',
    width: 190,
    height: 190,
    right: -65,
    top: -90,
    borderWidth: 24,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 100,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroEyebrow: {
    color: '#E5F5FF',
    fontFamily: typography.bold,
    fontSize: fontSizes.xs,
    letterSpacing: 1.1,
  },
  heroTitle: {
    marginTop: 18,
    color: '#FFFFFF',
    fontFamily: typography.extraBold,
    fontSize: 24,
    lineHeight: 33,
  },
  heroDescription: {
    maxWidth: 560,
    marginTop: 11,
    color: '#F0FAFF',
    fontFamily: typography.regular,
    fontSize: fontSizes.base,
    lineHeight: 22,
  },
  heroAction: {
    minHeight: 46,
    marginTop: 21,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    backgroundColor: palette.surface,
    paddingHorizontal: 16,
  },
  heroActionText: {
    color: palette.primaryDark,
    fontFamily: typography.bold,
    fontSize: fontSizes.base,
  },
  heroActionArrow: { color: palette.primaryDark, fontSize: 24 },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  sectionHeadingCopy: {
    flex: 1,
  },
  sectionTitle: {
    color: palette.ink,
    fontFamily: typography.bold,
    fontSize: fontSizes.xl,
  },
  sectionSubtitle: {
    marginTop: 5,
    color: palette.muted,
    fontFamily: typography.regular,
    fontSize: fontSizes.xs,
  },
  sectionIcon: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: palette.primarySoft,
  },
  sectionIconText: {
    color: palette.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  featureList: {
    gap: 12,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 30,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 17,
    backgroundColor: palette.surface,
    padding: 18,
    shadowColor: '#477C9A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  accountIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: palette.primarySoft,
  },
  accountIconText: {
    color: palette.primary,
    fontSize: 20,
  },
  accountContent: {
    flex: 1,
    minWidth: 0,
  },
  accountCardTitle: {
    color: palette.ink,
    fontFamily: typography.bold,
    fontSize: fontSizes.md,
  },
  accountCardText: {
    marginTop: 6,
    color: palette.muted,
    fontFamily: typography.regular,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
  accountArrow: {
    color: palette.primary,
    fontSize: 24,
  },
  pressed: {
    opacity: 0.78,
  },
});
