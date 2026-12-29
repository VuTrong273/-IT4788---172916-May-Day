import { router } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { FeatureCard } from "@/components/feature-card";
import { appColors } from "@/constants/app-theme";
import { fontSizes, palette, typography } from "@/constants/typography";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import { DoctorHome } from "@/features/doctor/doctor-home";
import {
  getDemoRole,
  getFeatureRoute,
  canOpenFeature,
  type FeatureRoute,
} from "@/features/navigation/feature-routes";

export default function HomeScreen() {
  const session = useAuthenticatedSession();
  const { width } = useWindowDimensions();

  const role = session ? getDemoRole(session.user) : null;

  const quickSlugs =
    role === "patient"
      ? [
          "create-medical-record",
          "my-medical-records",
          "lesion-tracking",
          "uas7",
          "my-results",
        ]
      : role === "admin"
        ? ["admin-users", "clinic-branches", "templates", "access-control"]
        : [];

  const quickFeatures = quickSlugs
    .map(getFeatureRoute)
    .filter(
      (item): item is NonNullable<typeof item> =>
        item !== undefined && canOpenFeature(session, item.slug),
    );
  const primaryFeature = quickFeatures[0];

  if (!session) {
    return <View style={styles.empty} />;
  }

  if (role === "doctor") {
    return <DoctorHome fullName={session.user.full_name} />;
  }

  const firstName =
    session.user.full_name.trim().split(/\s+/).at(-1) || session.user.full_name;

  if (role === "patient") {
    return <PatientHome firstName={firstName} features={quickFeatures} />;
  }

  const isAdmin = role === "admin";
  const isWide = width >= 900;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>
          {isAdmin ? "QUẢN TRỊ HỆ THỐNG" : "SỨC KHỎE CỦA BẠN"}
        </Text>

        <Text style={styles.greeting}>Xin chào, {firstName}!</Text>

        <Text style={styles.subtitle}>
          {isAdmin
            ? "Các công cụ quản lý bạn được phép sử dụng."
            : "Chọn việc bạn muốn thực hiện hôm nay."}
        </Text>
      </View>

      {primaryFeature ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${primaryFeature.title}. ${primaryFeature.description}`}
          onPress={() =>
            router.push({
              pathname: "/feature/[slug]",
              params: { slug: primaryFeature.slug },
            })
          }
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
        >
          <View style={styles.heroCircle} />

          <View style={styles.heroTop}>
            <Text style={styles.heroEyebrow}>
              {isAdmin ? "QUẢN LÝ NHANH" : "BẮT ĐẦU CHĂM SÓC"}
            </Text>
          </View>

          <Text style={styles.heroTitle}>{primaryFeature.title}</Text>

          <Text style={styles.heroDescription}>
            {primaryFeature.description}
          </Text>
          <View style={styles.heroAction}>
            <Text style={styles.heroActionText}>
              Mở {primaryFeature.title.toLowerCase()}
            </Text>
            <Text style={styles.heroActionArrow}>→</Text>
          </View>
        </Pressable>
      ) : null}

      {quickFeatures.length > 1 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeadingCopy}>
              <Text style={styles.sectionTitle}>
                {isAdmin ? "Khu vực quản lý" : "Theo dõi sức khỏe của bạn"}
              </Text>

              <Text style={styles.sectionSubtitle}>
                {isAdmin
                  ? "Chọn công việc cần xử lý"
                  : "Chọn một việc để tiếp tục"}
              </Text>
            </View>

            <View style={styles.sectionIcon}>
              <Text style={styles.sectionIconText}>✦</Text>
            </View>
          </View>

          <View style={styles.featureList}>
            {quickFeatures.slice(1).map((feature) => (
              <FeatureCard feature={feature} key={feature.slug} />
            ))}
          </View>
        </View>
      ) : !primaryFeature ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/account")}
          style={({ pressed }) => [
            styles.accountCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.accountIcon}>
            <Text style={styles.accountIconText}>♙</Text>
          </View>

          <View style={styles.accountContent}>
            <Text style={styles.accountCardTitle}>Thông tin tài khoản</Text>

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

function PatientHome({
  firstName,
  features,
}: {
  firstName: string;
  features: FeatureRoute[];
}) {
  const createFeature = features.find(
    (item) => item.slug === "create-medical-record",
  );
  const otherFeatures = features.filter(
    (item) => item.slug !== "create-medical-record",
  );

  return (
    <ScrollView
      style={styles.patientRoot}
      contentContainerStyle={styles.patientContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.patientBrandRow}>
        <View style={styles.patientBrandMark}>
          <Text style={styles.patientBrandMarkText}>+</Text>
        </View>
        <Text style={styles.patientBrandName}>MAY DAY</Text>
        <Text style={styles.patientBrandCaption}>SỨC KHỎE CỦA BẠN</Text>
      </View>

      <Text style={styles.patientEyebrow}>KHÔNG GIAN BỆNH NHÂN</Text>
      <Text style={styles.patientGreeting}>Chào {firstName},</Text>
      <Text style={styles.patientHeadline}>Chăm sóc sức khỏe mỗi ngày.</Text>
      <Text style={styles.patientIntro}>
        Bệnh án, hình ảnh tổn thương và nhật ký theo dõi của bạn ở cùng một nơi.
      </Text>

      {createFeature ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tạo bệnh án. ${createFeature.description}`}
          onPress={() =>
            router.push('/first-intake')
          }
          style={({ pressed }) => [
            styles.patientHero,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.patientHeroTop}>
            <Text style={styles.patientHeroKicker}>BẮT ĐẦU TỪ ĐÂY</Text>
            <Text style={styles.patientHeroIndex}>01 / HỒ SƠ KHÁM</Text>
          </View>
          <Text style={styles.patientHeroTitle}>Tạo bệnh án mới</Text>
          <Text style={styles.patientHeroDescription}>
            Khai báo tổn thương, ảnh, thời gian triệu chứng và yếu tố nghi ngờ để tạo bệnh án.
          </Text>
          <View style={styles.patientHeroAction}>
            <Text style={styles.patientHeroActionText}>Bắt đầu khai báo</Text>
            <Text style={styles.patientHeroActionArrow}>→</Text>
          </View>
        </Pressable>
      ) : null}

      {otherFeatures.length > 0 ? (
        <View style={styles.patientSection}>
          <Text style={styles.patientSectionEyebrow}>HỒ SƠ & THEO DÕI</Text>
          <Text style={styles.patientSectionTitle}>Tiếp tục chăm sóc</Text>
          <Text style={styles.patientSectionHint}>
            Chọn mục bạn muốn xem hoặc cập nhật hôm nay.
          </Text>
          <View style={styles.patientFeatureList}>
            {otherFeatures.map((feature) => (
              <FeatureCard feature={feature} key={feature.slug} />
            ))}
          </View>
        </View>
      ) : null}

      {!createFeature && otherFeatures.length === 0 ? (
        <View style={styles.patientEmpty}>
          <Text style={styles.patientEmptyTitle}>
            Chưa có chức năng được cấp quyền
          </Text>
          <Text style={styles.patientSectionHint}>
            Bạn vẫn có thể xem thông tin tài khoản của mình.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/account")}
            style={styles.patientEmptyAction}
          >
            <Text style={styles.patientEmptyActionText}>Mở tài khoản →</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  patientRoot: { flex: 1, backgroundColor: "#F5F7FB" },
  patientContent: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 26,
    paddingBottom: 60,
  },
  patientBrandRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  patientBrandMark: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: appColors.primary,
  },
  patientBrandMarkText: {
    color: "#FFFFFF",
    fontSize: 22,
    lineHeight: 26,
    fontFamily: typography.bold,
  },
  patientBrandName: {
    color: "#172B4D",
    fontSize: 15,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  patientBrandCaption: {
    marginLeft: "auto",
    color: "#6D7C78",
    fontSize: 12,
    letterSpacing: 0.6,
    fontFamily: typography.bold,
  },
  patientEyebrow: {
    marginTop: 38,
    color: appColors.primaryDark,
    fontSize: 12,
    letterSpacing: 1.2,
    fontFamily: typography.bold,
  },
  patientGreeting: {
    marginTop: 10,
    color: "#1764C0",
    fontSize: 24,
    lineHeight: 38,
    fontFamily: typography.extraBold,
  },
  patientHeadline: {
    color: "#172B4D",
    fontSize: 24,
    lineHeight: 39,
    fontFamily: typography.extraBold,
  },
  patientIntro: {
    maxWidth: 560,
    marginTop: 12,
    color: "#5E716E",
    fontSize: 15,
    lineHeight: 24,
    fontFamily: typography.regular,
  },
  patientHero: {
    marginTop: 28,
    padding: 16,
    borderRadius: 16,
    backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1,
  },
  patientHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  patientHeroKicker: {
    color: appColors.primary,
    fontSize: 12,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  patientHeroIndex: {
    color: appColors.primary,
    fontSize: 12,
    fontFamily: typography.medium,
  },
  patientHeroTitle: {
    marginTop: 12,
    color: appColors.ink,
    fontSize: 24,
    lineHeight: 31,
    fontFamily: typography.bold,
  },
  patientHeroDescription: {
    marginTop: 8,
    color: appColors.body,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.regular,
  },
  patientHeroAction: {
    minHeight: 54,
    marginTop: 24,
    paddingHorizontal: 16,
    borderRadius: 13,
    backgroundColor: appColors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  patientHeroActionText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: typography.bold,
  },
  patientHeroActionArrow: { color: appColors.surface, fontSize: 23 },
  patientSection: { marginTop: 34 },
  patientSectionEyebrow: {
    color: appColors.primaryDark,
    fontSize: 12,
    letterSpacing: 1.2,
    fontFamily: typography.bold,
  },
  patientSectionTitle: {
    marginTop: 7,
    color: "#172B4D",
    fontSize: 23,
    lineHeight: 30,
    fontFamily: typography.bold,
  },
  patientSectionHint: {
    marginTop: 5,
    color: "#5E716E",
    fontSize: 14,
    lineHeight: 21,
    fontFamily: typography.regular,
  },
  patientFeatureList: { marginTop: 19, gap: 11 },
  patientEmpty: {
    marginTop: 28,
    padding: 20,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
  },
  patientEmptyTitle: {
    color: "#172B4D",
    fontSize: 17,
    fontFamily: typography.bold,
  },
  patientEmptyAction: {
    minHeight: 48,
    marginTop: 14,
    justifyContent: "center",
  },
  patientEmptyActionText: {
    color: appColors.primaryDark,
    fontSize: 15,
    fontFamily: typography.bold,
  },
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
    width: "100%",
    maxWidth: 820,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 28,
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
    fontSize: fontSizes["3xl"],
    lineHeight: 39,
  },
  subtitle: {
    marginTop: 8,
    color: palette.muted,
    fontFamily: typography.regular,
    fontSize: fontSizes.base,
    lineHeight: 23,
  },
  hero: {
    overflow: "hidden",
    position: "relative",
    marginTop: 28,
    borderRadius: 24,
    backgroundColor: palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 28,
    shadowColor: palette.primary,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.15,
    shadowRadius: 14,
    elevation: 4,
  },
  heroCircle: {
    position: "absolute",
    width: 190,
    height: 190,
    right: -65,
    top: -90,
    borderWidth: 24,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 100,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroEyebrow: {
    color: "#E5F5FF",
    fontFamily: typography.bold,
    fontSize: fontSizes.xs,
    letterSpacing: 1.1,
  },
  heroTitle: {
    marginTop: 18,
    color: "#FFFFFF",
    fontFamily: typography.extraBold,
    fontSize: 24,
    lineHeight: 33,
  },
  heroDescription: {
    maxWidth: 560,
    marginTop: 11,
    color: "#F0FAFF",
    fontFamily: typography.regular,
    fontSize: fontSizes.base,
    lineHeight: 22,
  },
  heroAction: {
    minHeight: 52,
    marginTop: 21,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: palette.primarySoft,
  },
  sectionIconText: {
    color: palette.primary,
    fontSize: 18,
    fontWeight: "600",
  },
  featureList: {
    gap: 12,
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 30,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 17,
    backgroundColor: palette.surface,
    padding: 18,
    shadowColor: "#477C9A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  accountIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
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
