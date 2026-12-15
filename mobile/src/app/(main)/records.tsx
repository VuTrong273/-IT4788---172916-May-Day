import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appColors } from "@/constants/app-theme";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import { MedicalRecordHistory } from "@/features/doctor/medical-record-list";
import {
  getDemoRole,
  canOpenFeature,
} from "@/features/navigation/feature-routes";
import { fontSizes, typography } from "@/constants/typography";

export default function RecordsScreen() {
  const session = useAuthenticatedSession();
  const isPatient = !!session && getDemoRole(session.user) === "patient";

  if (!session) return <SafeAreaView style={styles.safeArea} />;
  if (!isPatient) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
        <View style={styles.content}>
          <Text style={styles.eyebrow}>MAY DAY / BỆNH ÁN</Text>
          <Text style={styles.title}>Không thể mở trang</Text>
          <Text style={styles.subtitle}>
            Lịch sử bệnh án này chỉ dành cho bệnh nhân đang đăng nhập.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/home")}
            style={[styles.primaryButton, styles.fallbackButton]}
          >
            <Text style={[styles.primaryText, styles.fallbackText]}>
              Về trang chủ
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>HỒ SƠ CỦA BẠN</Text>
        <Text style={styles.title}>Bệnh án của tôi</Text>
        <Text style={styles.subtitle}>
          Xem lại các lần khám và tiếp tục theo dõi hồ sơ của bạn.
        </Text>
        {canOpenFeature(session, "create-medical-record") ? (
          <View style={styles.introCard}>
            <Text style={styles.introEyebrow}>BẮT ĐẦU LẦN KHÁM MỚI</Text>
            <Text style={styles.introTitle}>
              Khai báo từng bước, dễ theo dõi.
            </Text>
            <Text style={styles.introText}>
              Hồ sơ mới sẽ được lưu cùng các lần khám trước của bạn.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/feature/create-medical-record")}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryText}>Tạo bệnh án mới →</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Các lần khám</Text>
        </View>
        <MedicalRecordHistory session={session} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F7F6F2" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 32,
    paddingBottom: 52,
  },
  eyebrow: {
    color: appColors.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    fontFamily: typography.medium,
  },
  title: {
    marginTop: 12,
    color: "#142727",
    fontFamily: typography.extraBold,
    fontSize: fontSizes["3xl"],
    lineHeight: 38,
  },
  subtitle: {
    marginTop: 8,
    color: appColors.muted,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.regular,
  },
  introCard: {
    marginTop: 28,
    padding: 22,
    borderRadius: 22,
    backgroundColor: "#A62F3D",
  },
  introEyebrow: {
    color: "#8BE1D6",
    fontSize: 11,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  introTitle: {
    marginTop: 26,
    color: "#FFFFFF",
    fontSize: 22,
    lineHeight: 30,
    fontFamily: typography.bold,
  },
  introText: {
    marginTop: 8,
    color: "#CDDFDB",
    fontSize: 15,
    lineHeight: 22,
    fontFamily: typography.regular,
  },
  primaryButton: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  primaryText: { color: "#A62F3D", fontSize: 15, fontFamily: typography.bold },
  fallbackButton: { backgroundColor: appColors.primary },
  fallbackText: { color: "#FFFFFF" },
  sectionHeader: { marginTop: 34, marginBottom: 14 },
  sectionTitle: { color: "#A62F3D", fontSize: 21, fontFamily: typography.bold },
  pressed: { opacity: 0.75 },
});
