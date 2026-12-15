import { canOpenMobilePage } from "@/features/navigation/workspace-navigation";
import { useCallback, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { typography } from "@/constants/typography";
import { appColors } from "@/constants/app-theme";
import { clearAuthenticatedSession } from "@/features/auth/sign-out";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import {
  avatarSource,
  uploadAvatar,
  validateAvatar,
} from "@/features/profile/avatar-api";
import { getDemoRole } from "@/features/navigation/feature-routes";

export default function AccountScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  const session = useAuthenticatedSession();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [avatarAvailable, setAvatarAvailable] = useState(true);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [isAvatarSaving, setIsAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState("");

  useFocusEffect(
    useCallback(() => {
      setAvatarVersion(Date.now());
      setAvatarAvailable(true);
    }, []),
  );

  async function changeAvatar() {
    if (!session || isAvatarSaving) return;
    setAvatarError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const validation = validateAvatar(asset);
      if (validation) {
        setAvatarError(validation);
        return;
      }
      setIsAvatarSaving(true);
      await uploadAvatar(session, asset);
      setAvatarAvailable(true);
      setAvatarVersion(Date.now());
    } catch (error) {
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Không cập nhật được ảnh đại diện.",
      );
    } finally {
      setIsAvatarSaving(false);
    }
  }

  async function handleLogout() {
    if (!session || isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      const serverConfirmed = await clearAuthenticatedSession(session);
      router.dismissTo("/");
      if (!serverConfirmed) {
        Alert.alert(
          "Đã đăng xuất trên thiết bị",
          "Máy chủ chưa xác nhận hủy phiên. Hãy kiểm tra kết nối mạng.",
        );
      }
    } catch {
      Alert.alert("Lỗi", "Không thể xóa phiên đăng nhập trên điện thoại.");
      setIsLoggingOut(false);
    }
  }

  if (!session) return <SafeAreaView style={styles.safeArea} />;
  const patientAccount = getDemoRole(session.user) === "patient";

  const links = [
    {
      title: "Hồ sơ cá nhân",
      glyph: "◎",
      description: "Xem và chỉnh sửa thông tin của bạn",
      href: "/profile" as const,
    },
    {
      title: "Email khôi phục",
      glyph: "@",
      description: "Thiết lập email nhận mã xác minh",
      href: "/recovery-email" as const,
    },
    {
      title: "Đổi mật khẩu",
      glyph: "◇",
      description: "Cập nhật mật khẩu đăng nhập",
      href: "/change-password" as const,
    },
  ];

  return (
    <SafeAreaView
      style={[styles.safeArea, patientAccount && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <ScrollView
        contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      >
        {patientAccount ? (
          <Text style={styles.eyebrow}>THÔNG TIN CÁ NHÂN</Text>
        ) : null}
        <Text style={styles.title}>Tài khoản</Text>
        <View
          style={[
            styles.identityCard,
            patientAccount && styles.patientIdentityCard,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thay ảnh đại diện"
            accessibilityState={{ disabled: isAvatarSaving }}
            disabled={isAvatarSaving}
            onPress={() => void changeAvatar()}
            style={styles.avatarControl}
          >
            <View style={styles.avatar}>
              {avatarAvailable && avatarSource(session, avatarVersion) ? (
                <Image
                  source={avatarSource(session, avatarVersion)}
                  style={styles.avatarImage}
                  onError={() => setAvatarAvailable(false)}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {session.user.full_name.trim().charAt(0).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.editBadge}>
              <Text style={styles.editGlyph}>✎</Text>
            </View>
          </Pressable>
          {isAvatarSaving && (
            <ActivityIndicator
              color={appColors.primary}
              style={styles.avatarSpinner}
            />
          )}
          {!!avatarError && (
            <Text style={styles.avatarError}>{avatarError}</Text>
          )}
          {patientAccount ? (
            <View style={styles.patientIdentityCopy}>
              <Text style={styles.patientIdentityName}>
                {session.user.full_name}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Quản lý tài khoản</Text>
        <View style={styles.links}>
          {links
            .filter((link) => canOpenMobilePage(session, link.href))
            .map((link) => (
              <Pressable
                accessibilityRole="button"
                key={link.href}
                onPress={() => router.push(link.href)}
                style={({ pressed }) => [
                  styles.linkCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.linkIcon}>
                  <Text style={styles.linkGlyph}>{link.glyph}</Text>
                </View>
                <View style={styles.linkCopy}>
                  <Text style={styles.linkTitle}>{link.title}</Text>
                  <Text style={styles.linkDescription}>{link.description}</Text>
                </View>
                <Text accessibilityElementsHidden style={styles.arrow}>
                  ›
                </Text>
              </Pressable>
            ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isLoggingOut }}
          disabled={isLoggingOut}
          onPress={() => void handleLogout()}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.logoutText}>
            {isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F7F6F2" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 780,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 32,
    paddingBottom: 40,
  },
  contentWide: { paddingHorizontal: 32 },
  eyebrow: {
    color: appColors.primaryDark,
    fontSize: 11,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  title: {
    marginTop: 0,
    color: appColors.ink,
    fontSize: 30,
    fontWeight: "800",
    fontFamily: typography.extraBold,
  },
  identityCard: {
    marginTop: 18,
    flexDirection: "column",
    alignItems: "center",
    paddingVertical: 14,
  },
  patientIdentityCard: {
    marginTop: 24,
    paddingVertical: 26,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: "#172C2C",
  },
  patientIdentityCopy: { marginTop: 14, alignItems: "center", gap: 4 },
  patientIdentityName: {
    color: "#FFFFFF",
    fontSize: 21,
    lineHeight: 29,
    textAlign: "center",
    fontFamily: typography.bold,
  },
  patientIdentityPhone: {
    color: "#CDDFDB",
    fontSize: 15,
    fontFamily: typography.medium,
  },
  patientIdentityHint: {
    marginTop: 8,
    color: "#8BE1D6",
    fontSize: 13,
    textAlign: "center",
    fontFamily: typography.regular,
  },
  avatarControl: { width: 104, height: 104 },
  avatar: {
    width: 96,
    height: 96,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 48,
    backgroundColor: "#E7F3F5",
    overflow: "hidden",
  },
  avatarImage: { width: 96, height: 96, borderRadius: 48 },
  editBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: appColors.primary,
    borderWidth: 2,
    borderColor: appColors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  editGlyph: { color: appColors.surface, fontSize: 19, lineHeight: 24 },
  avatarSpinner: { marginTop: 4 },
  avatarError: { color: "#B42318", textAlign: "center", fontSize: 13 },
  avatarText: {
    color: appColors.primary,
    fontSize: 22,
    fontWeight: "800",
    fontFamily: typography.extraBold,
  },
  sectionTitle: {
    marginTop: 22,
    marginBottom: 13,
    color: appColors.ink,
    fontSize: 21,
    fontWeight: "800",
    fontFamily: typography.medium,
  },
  links: { gap: 10 },
  linkCard: {
    minHeight: 96,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 18,
    backgroundColor: appColors.surface,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  linkCopy: { flex: 1 },
  linkIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#E8F3F0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  linkGlyph: { color: appColors.primary, fontSize: 24, fontWeight: "700" },
  linkTitle: {
    color: appColors.ink,
    fontFamily: typography.extraBold,
    fontSize: 16,
    lineHeight: 24,
  },
  linkDescription: {
    marginTop: 4,
    color: appColors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  arrow: {
    color: appColors.primary,
    fontSize: 25,
    fontWeight: "800",
    fontFamily: typography.extraBold,
  },
  logoutButton: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 30,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 15,
    backgroundColor: appColors.surface,
  },
  logoutText: {
    color: "#A04440",
    fontSize: 15,
    fontWeight: "800",
    fontFamily: typography.medium,
  },
  pressed: { opacity: 0.75 },
});
