import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appColors } from "@/constants/app-theme";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import {
  getDemoRole,
  getFeatureRoute,
  canOpenFeature,
  type FeatureRoute,
} from "@/features/navigation/feature-routes";

import { FeatureCard } from "./feature-card";

type Props = {
  title: string;
  subtitle: string;
  slugs: string[];
};

export function FeatureMenuScreen({ title, subtitle, slugs }: Props) {
  const session = useAuthenticatedSession();
  const role = session ? getDemoRole(session.user) : null;
  const patient = role === "patient";
  const features = slugs
    .map(getFeatureRoute)
    .filter(
      (item): item is FeatureRoute =>
        item !== undefined &&
        role !== null &&
        canOpenFeature(session, item.slug),
    );

  return (
    <SafeAreaView
      style={[styles.safeArea, patient && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {patient ? (
          <View style={styles.patientHeader}>
            <Text style={styles.patientEyebrow}>NHẬT KÝ CỦA BẠN</Text>
            <Text style={styles.patientTitle}>{title}</Text>
            <Text style={styles.patientSubtitle}>{subtitle}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.eyebrow}>MAY DAY / CHỨC NĂNG</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </>
        )}
        {features.length > 0 ? (
          <View style={styles.list}>
            {patient ? (
              <View style={styles.listHeading}>
                <Text style={styles.listEyebrow}>CÔNG CỤ THEO DÕI</Text>
                <Text style={styles.listTitle}>Chọn nội dung cần xem</Text>
              </View>
            ) : null}
            {features.map((feature, index) => (
              <FeatureCard feature={feature} index={index} key={feature.slug} />
            ))}
          </View>
        ) : session ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Chưa có chức năng phù hợp</Text>
            <Text style={styles.emptyText}>
              Mục này không thuộc vai trò của tài khoản đang đăng nhập.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F5F7FB" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 36,
  },
  patientHeader: { padding: 16, borderRadius: 16, backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1 },
  patientEyebrow: {
    color: appColors.primary,
    fontSize: 12,
    letterSpacing: 1.1,
    fontWeight: "600",
  },
  patientTitle: {
    marginTop: 12,
    color: appColors.ink,
    fontSize: 23,
    lineHeight: 35,
    fontWeight: "600",
  },
  patientSubtitle: {
    marginTop: 8,
    color: "#CDDFDB",
    fontSize: 15,
    lineHeight: 23,
  },
  listHeading: { marginBottom: 6 },
  listEyebrow: {
    color: appColors.primaryDark,
    fontSize: 12,
    letterSpacing: 1.1,
    fontWeight: "600",
  },
  listTitle: {
    marginTop: 7,
    color: "#1764C0",
    fontSize: 21,
    lineHeight: 29,
    fontWeight: "600",
  },
  eyebrow: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.1,
  },
  title: {
    marginTop: 12,
    color: appColors.ink,
    fontSize: 30,
    fontWeight: "600",
  },
  subtitle: {
    marginTop: 10,
    color: appColors.muted,
    fontSize: 15,
    lineHeight: 23,
  },
  list: { marginTop: 26, gap: 12 },
  emptyCard: {
    marginTop: 28,
    borderRadius: 18,
    backgroundColor: appColors.surface,
    padding: 20,
  },
  emptyTitle: { color: appColors.ink, fontSize: 16, fontWeight: "600" },
  emptyText: {
    marginTop: 7,
    color: appColors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
});
