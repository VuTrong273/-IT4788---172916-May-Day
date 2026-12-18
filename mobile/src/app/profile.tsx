import { canAccess } from "@/features/auth/permissions";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import { useEffect, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appColors } from "@/constants/app-theme";
import { clinicStructureApi } from "@/features/clinic-structure/clinic-structure-api";
import { clearSession, getSession, saveSession } from "@/features/auth/session";
import { getAuthenticatedRole, roleLabels } from "@/features/auth/roles";
import {
  profileApi,
  SessionExpiredError,
  type Profile,
} from "@/features/profile/profile-api";
import {
  createProfileDraft,
  getProfileChanges,
  validateProfileDraft,
  type ProfileDraft,
} from "@/features/profile/profile-form";
import { typography } from "@/constants/typography";
import {
  avatarSource,
  removeAvatar,
  uploadAvatar,
  validateAvatar,
} from "@/features/profile/avatar-api";

const genderOptions: {
  value: NonNullable<Profile["gender"]>;
  label: string;
}[] = [
  { value: "male", label: "Nam" },
  { value: "female", label: "Nữ" },
  { value: "other", label: "Khác" },
];

const patientTextFields: {
  key: Exclude<keyof ProfileDraft, "full_name" | "gender" | "year_of_birth">;
  label: string;
}[] = [
  { key: "career", label: "Nghề nghiệp" },
  { key: "ethnic", label: "Dân tộc" },
  { key: "hamlet_address", label: "Thôn/xóm/số nhà" },
  { key: "commune_address", label: "Xã/phường" },
  { key: "city_address", label: "Tỉnh/thành phố" },
  { key: "work_place", label: "Nơi làm việc" },
  { key: "health_insurance_number", label: "Số bảo hiểm y tế" },
  { key: "health_insurance_validate", label: "Hạn thẻ BHYT (YYYY-MM-DD)" },
  { key: "next_of_kin_name", label: "Người thân liên hệ" },
  { key: "next_of_kin_phone", label: "Số điện thoại người thân" },
];

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 800;
  const authenticated = useAuthenticatedSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [avatarAvailable, setAvatarAvailable] = useState(true);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [avatarPreview, setAvatarPreview] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [assignmentNames, setAssignmentNames] = useState<{
    branch?: string;
    department?: string;
    room?: string;
  }>({});
  const [assignmentLoaded, setAssignmentLoaded] = useState(false);

  useEffect(() => {
    if (
      !authenticated ||
      !profile ||
      getAuthenticatedRole(profile) !== "doctor"
    )
      return;
    let active = true;
    const session = authenticated;
    const requests = [
      profile.branch_id &&
      canAccess(session, "GET", `/branches/${profile.branch_id}`)
        ? clinicStructureApi
            .getBranch(session, profile.branch_id)
            .then((item) => ({ branch: item.name }))
        : Promise.resolve({}),
      profile.department_id &&
      canAccess(session, "GET", `/departments/${profile.department_id}`)
        ? clinicStructureApi
            .getDepartment(session, profile.department_id)
            .then((item) => ({ department: item.name }))
        : Promise.resolve({}),
      profile.room_id && canAccess(session, "GET", `/rooms/${profile.room_id}`)
        ? clinicStructureApi
            .getRoom(session, profile.room_id)
            .then((item) => ({ room: item.name }))
        : Promise.resolve({}),
    ];
    void Promise.allSettled(requests).then((results) => {
      if (!active) return;
      setAssignmentNames(
        Object.assign(
          {},
          ...results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value),
        ),
      );
      setAssignmentLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [authenticated, profile]);

  useEffect(() => {
    let active = true;
    if (!authenticated) return;

    async function loadProfile() {
      try {
        const session = authenticated;
        if (!active) return;
        if (!session) {
          router.dismissTo("/");
          return;
        }

        if (!canAccess(session, "GET", "/profile"))
          throw new Error("Bạn chưa được cấp quyền xem hồ sơ.");
        const data = await profileApi.getProfile(session);
        if (active) {
          setProfile(data);
          setDraft(createProfileDraft(data));
        }
      } catch (error) {
        if (!active) return;

        if (error instanceof SessionExpiredError) {
          await leaveExpiredSession();
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : "Không thể tải hồ sơ.",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [retryCount, authenticated]);

  async function leaveExpiredSession() {
    try {
      await clearSession();
    } catch {
      // The protected screen is still removed even if local storage is unavailable.
    }
    router.dismissTo({ pathname: "/login", params: { session_expired: "1" } });
  }

  function updateDraft<K extends keyof ProfileDraft>(
    key: K,
    value: ProfileDraft[K],
  ) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setSaveError("");
    setSuccessMessage("");
  }

  async function handleSave() {
    if (!profile || !draft || isSaving) return;
    const validationError = validateProfileDraft(draft);
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    const changes = getProfileChanges(profile, draft);
    if (Object.keys(changes).length === 0) {
      setIsEditing(false);
      setSaveError("");
      return;
    }

    setIsSaving(true);
    setSaveError("");
    setSuccessMessage("");
    try {
      const session = await getSession();
      if (!session) {
        router.dismissTo("/");
        return;
      }

      const updated = await profileApi.updateProfile(session, changes);
      setProfile(updated);
      setDraft(createProfileDraft(updated));
      setIsEditing(false);
      setSuccessMessage("Hồ sơ đã được cập nhật.");

      try {
        await saveSession({
          ...session,
          user: { ...session.user, full_name: updated.full_name },
        });
      } catch {
        setSuccessMessage(
          "Hồ sơ đã được cập nhật trên máy chủ, nhưng tên hiển thị trong phiên chưa đồng bộ.",
        );
      }
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await leaveExpiredSession();
        return;
      }
      setSaveError(
        error instanceof Error ? error.message : "Không thể lưu hồ sơ.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function cancelEdit() {
    if (!profile) return;
    setDraft(createProfileDraft(profile));
    setIsEditing(false);
    setSaveError("");
    setSuccessMessage("");
  }

  async function chooseAvatar() {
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
      const error = validateAvatar(asset);
      if (error) {
        setAvatarError(error);
        return;
      }
      setAvatarPreview(asset);
    } catch {
      setAvatarError("Không mở được thư viện ảnh. Hãy thử lại.");
    }
  }

  async function saveAvatar() {
    if (!authenticated || !avatarPreview || avatarSaving) return;
    setAvatarSaving(true);
    setAvatarError("");
    try {
      await uploadAvatar(authenticated, avatarPreview);
      setAvatarVersion(Date.now());
      setAvatarAvailable(true);
      setAvatarPreview(null);
      setSuccessMessage("Đã cập nhật ảnh đại diện.");
    } catch (error) {
      setAvatarError(
        error instanceof Error ? error.message : "Không lưu được ảnh đại diện.",
      );
    } finally {
      setAvatarSaving(false);
    }
  }

  async function deleteAvatar() {
    if (!authenticated || avatarSaving) return;
    setAvatarSaving(true);
    setAvatarError("");
    try {
      await removeAvatar(authenticated);
      setAvatarAvailable(false);
      setAvatarPreview(null);
      setSuccessMessage("Đã xóa ảnh đại diện.");
    } catch (error) {
      setAvatarError(
        error instanceof Error ? error.message : "Không xóa được ảnh đại diện.",
      );
    } finally {
      setAvatarSaving(false);
    }
  }

  const profileRole = profile ? getAuthenticatedRole(profile) : null;
  const patientAccount =
    !!authenticated && getAuthenticatedRole(authenticated.user) === "patient";

  return (
    <SafeAreaView
      style={[styles.safeArea, patientAccount && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          isWide && styles.containerWide,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Về Tài khoản"
          onPress={() => router.dismissTo("/account")}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>‹ Tài khoản</Text>
        </Pressable>
        {patientAccount ? (
          <Text style={styles.patientEyebrow}>TÀI KHOẢN CỦA BẠN</Text>
        ) : null}
        <Text style={styles.title}>Hồ sơ cá nhân</Text>
        {patientAccount ? (
          <Text style={styles.patientSubtitle}>
            Xem và cập nhật thông tin dùng cho các lần khám.
          </Text>
        ) : null}

        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Đang tải hồ sơ"
            color={appColors.primary}
            style={styles.loading}
          />
        ) : errorMessage ? (
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setIsLoading(true);
                setErrorMessage("");
                setRetryCount((count) => count + 1);
              }}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Thử tải lại</Text>
            </Pressable>
          </View>
        ) : profile && draft ? (
          <View
            style={[styles.profileLayout, isWide && styles.profileLayoutWide]}
          >
            <View
              style={[
                styles.identityCard,
                patientAccount && styles.patientIdentityCard,
                isWide && styles.identityCardWide,
              ]}
            >
              <View style={styles.profileHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chỉnh sửa ảnh đại diện"
                  disabled={avatarSaving}
                  onPress={() => void chooseAvatar()}
                  style={styles.avatarTap}
                >
                  <View style={styles.avatarFrame}>
                    {avatarPreview ? (
                      <Image
                        source={{ uri: avatarPreview.uri }}
                        style={styles.avatarImage}
                      />
                    ) : avatarAvailable &&
                      authenticated &&
                      avatarSource(authenticated, avatarVersion) ? (
                      <Image
                        source={avatarSource(authenticated, avatarVersion)}
                        style={styles.avatarImage}
                        onError={() => setAvatarAvailable(false)}
                      />
                    ) : (
                      <Text style={styles.avatarInitial}>
                        {profile.full_name.trim().charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={styles.avatarEditBadge}>
                    <Text
                      accessibilityElementsHidden
                      style={styles.avatarEditIcon}
                    >
                      ✎
                    </Text>
                  </View>
                </Pressable>
                <View style={styles.identityCopy}>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.identityName,
                      patientAccount && styles.patientIdentityName,
                    ]}
                  >
                    {profile.full_name}
                  </Text>
                  <Text
                    style={[
                      styles.identityMeta,
                      patientAccount && styles.patientIdentityMeta,
                    ]}
                  >
                    {profileRole ? roleLabels[profileRole] : "Tài khoản"}
                  </Text>
                </View>
              </View>
              {avatarPreview || avatarAvailable ? (
                <View style={styles.avatarActions}>
                  {avatarPreview ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        disabled={avatarSaving}
                        onPress={() => void saveAvatar()}
                        style={styles.avatarButton}
                      >
                        <Text style={styles.avatarButtonText}>
                          {avatarSaving ? "Đang lưu…" : "Lưu ảnh"}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={avatarSaving}
                        onPress={() => setAvatarPreview(null)}
                        style={styles.avatarSecondaryButton}
                      >
                        <Text
                          style={[
                            styles.avatarSecondaryText,
                            patientAccount && styles.patientAvatarSecondaryText,
                          ]}
                        >
                          Hủy
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      {avatarAvailable ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={avatarSaving}
                          onPress={() => void deleteAvatar()}
                          style={styles.avatarSecondaryButton}
                        >
                          <Text
                            style={[
                              styles.avatarSecondaryText,
                              patientAccount &&
                                styles.patientAvatarSecondaryText,
                            ]}
                          >
                            Xóa ảnh
                          </Text>
                        </Pressable>
                      ) : null}
                    </>
                  )}
                </View>
              ) : null}
              {avatarError ? (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {avatarError}
                </Text>
              ) : null}
            </View>
            <View style={[styles.card, isWide && styles.cardWide]}>
              <Text style={styles.sectionTitle}>Thông tin tài khoản</Text>
              <View style={[styles.infoGrid, isWide && styles.infoGridWide]}>
                {isEditing ? (
                  <ProfileInput
                    editable={!isSaving}
                    label="Họ tên"
                    onChangeText={(value) => updateDraft("full_name", value)}
                    value={draft.full_name}
                  />
                ) : (
                  <ProfileRow label="Họ tên" value={profile.full_name} />
                )}
                <ProfileRow label="Số điện thoại" value={profile.phone} />
                <ProfileRow
                  label="Email khôi phục"
                  value={profile.recovery_email}
                />
                <View style={[styles.row, isWide && styles.rowWide]}>
                  <Text style={styles.label}>Giới tính</Text>
                  {isEditing ? (
                    <View
                      accessibilityLabel="Chọn giới tính"
                      style={styles.genderOptions}
                    >
                      {genderOptions.map((option) => (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: draft.gender === option.value,
                          }}
                          disabled={isSaving}
                          key={option.value}
                          onPress={() => updateDraft("gender", option.value)}
                          style={[
                            styles.genderOption,
                            draft.gender === option.value &&
                              styles.genderOptionSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.genderOptionText,
                              draft.gender === option.value &&
                                styles.genderOptionTextSelected,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.value}>
                      {genderOptions.find(
                        (option) => option.value === profile.gender,
                      )?.label ?? "Chưa cập nhật"}
                    </Text>
                  )}
                </View>
              </View>

              {profileRole === "doctor" && (
                <>
                  <Text style={styles.sectionTitle}>Nơi công tác</Text>
                  <View
                    style={[styles.infoGrid, isWide && styles.infoGridWide]}
                  >
                    <ProfileRow
                      label="Cơ sở khám"
                      value={
                        profile.branch_id
                          ? (assignmentNames.branch ??
                            (assignmentLoaded
                              ? "Không tải được tên cơ sở"
                              : "Đang tải..."))
                          : "Chưa được phân công"
                      }
                    />
                    <ProfileRow
                      label="Khoa"
                      value={
                        profile.department_id
                          ? (assignmentNames.department ??
                            (assignmentLoaded
                              ? "Không tải được tên khoa"
                              : "Đang tải..."))
                          : "Chưa được phân công"
                      }
                    />
                    <ProfileRow
                      label="Phòng"
                      value={
                        profile.room_id
                          ? (assignmentNames.room ??
                            (assignmentLoaded
                              ? "Không tải được tên phòng"
                              : "Đang tải..."))
                          : "Chưa được phân công"
                      }
                    />
                  </View>
                </>
              )}

              {profileRole === "patient" ? (
                <>
                  <Text style={styles.sectionTitle}>Thông tin bệnh nhân</Text>
                  <View
                    style={[styles.infoGrid, isWide && styles.infoGridWide]}
                  >
                    {isEditing ? (
                      <ProfileInput
                        editable={!isSaving}
                        keyboardType="number-pad"
                        label="Năm sinh"
                        onChangeText={(value) =>
                          updateDraft("year_of_birth", value)
                        }
                        value={draft.year_of_birth}
                      />
                    ) : (
                      <ProfileRow
                        label="Năm sinh"
                        value={profile.year_of_birth?.toString()}
                      />
                    )}

                    {patientTextFields
                      .slice(0, 6)
                      .map(({ key, label }) =>
                        isEditing ? (
                          <ProfileInput
                            editable={!isSaving}
                            key={key}
                            label={label}
                            onChangeText={(value) => updateDraft(key, value)}
                            value={draft[key]}
                          />
                        ) : (
                          <ProfileRow
                            key={key}
                            label={label}
                            value={profile[key]}
                          />
                        ),
                      )}
                  </View>
                  <Text style={styles.sectionTitle}>BHYT và liên hệ</Text>
                  <View
                    style={[styles.infoGrid, isWide && styles.infoGridWide]}
                  >
                    {patientTextFields
                      .slice(6)
                      .map(({ key, label }) =>
                        isEditing ? (
                          <ProfileInput
                            editable={!isSaving}
                            key={key}
                            label={label}
                            onChangeText={(value) => updateDraft(key, value)}
                            value={draft[key]}
                          />
                        ) : (
                          <ProfileRow
                            key={key}
                            label={label}
                            value={profile[key]}
                          />
                        ),
                      )}
                    <ProfileRow
                      label="Lần khám đầu tiên"
                      value={
                        profile.first_visit
                          ? new Date(profile.first_visit).toLocaleDateString(
                              "vi-VN",
                            )
                          : null
                      }
                    />
                  </View>
                </>
              ) : null}

              {successMessage ? (
                <Text accessibilityRole="alert" style={styles.successText}>
                  {successMessage}
                </Text>
              ) : null}
              {saveError ? (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {saveError}
                </Text>
              ) : null}

              {canAccess(authenticated, "PUT", "/profile") ? (
                isEditing ? (
                  <View style={styles.actions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={isSaving}
                      onPress={cancelEdit}
                      style={[
                        styles.secondaryButton,
                        isSaving && styles.disabledButton,
                      ]}
                    >
                      <Text style={styles.secondaryButtonText}>Hủy</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: isSaving }}
                      disabled={isSaving}
                      onPress={() => void handleSave()}
                      style={[
                        styles.primaryButton,
                        isSaving && styles.disabledButton,
                      ]}
                    >
                      <Text style={styles.primaryButtonText}>
                        {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setDraft(createProfileDraft(profile));
                      setSaveError("");
                      setSuccessMessage("");
                      setIsEditing(true);
                    }}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryButtonText}>
                      Chỉnh sửa hồ sơ
                    </Text>
                  </Pressable>
                )
              ) : null}
            </View>
          </View>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ProfileInput({
  editable,
  keyboardType,
  label,
  onChangeText,
  value,
}: {
  editable: boolean;
  keyboardType?: "default" | "number-pad";
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.row, width >= 800 && styles.rowWide]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={label === "Họ tên" ? "words" : "sentences"}
        editable={editable}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder="Chưa cập nhật"
        placeholderTextColor={appColors.muted}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

function ProfileRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  const { width } = useWindowDimensions();
  if (!value) return null;
  return (
    <View style={[styles.row, width >= 800 && styles.rowWide]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F7F6F2" },
  container: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 48,
  },
  containerWide: { paddingHorizontal: 32, paddingTop: 28 },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingRight: 12,
  },
  backButtonText: { color: appColors.primary, fontSize: 15, fontWeight: "700" },
  title: {
    marginTop: 6,
    color: appColors.ink,
    fontSize: 28,
    lineHeight: 38,
    fontFamily: typography.extraBold,
  },
  patientEyebrow: {
    marginTop: 12,
    color: appColors.primaryDark,
    fontSize: 11,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  patientSubtitle: {
    marginTop: 6,
    color: "#5E716E",
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.regular,
  },
  loading: { marginTop: 40 },
  profileLayout: { gap: 12, marginTop: 16 },
  profileLayoutWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 20,
  },
  identityCard: {
    gap: 16,
    borderRadius: 20,
    backgroundColor: appColors.surface,
    padding: 20,
    borderWidth: 1,
    borderColor: appColors.border,
  },
  patientIdentityCard: {
    marginTop: 14,
    backgroundColor: "#A62F3D",
    borderColor: "#A62F3D",
  },
  identityCardWide: { width: 300 },
  profileHeader: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatarTap: { width: 104, height: 104 },
  avatarFrame: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: appColors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 96, height: 96, borderRadius: 48 },
  avatarInitial: {
    color: appColors.primaryDark,
    fontSize: 38,
    fontWeight: "800",
  },
  avatarEditBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: appColors.surface,
    backgroundColor: appColors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEditIcon: {
    color: appColors.surface,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "800",
  },
  identityCopy: { flex: 1, minWidth: 0 },
  identityName: { color: appColors.ink, fontSize: 18, fontWeight: "800" },
  identityMeta: { marginTop: 5, color: appColors.muted, fontSize: 13 },
  patientIdentityName: { color: "#FFFFFF" },
  patientIdentityMeta: { color: "#CDDFDB", fontSize: 14 },
  avatarActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  avatarButton: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: appColors.primarySoft,
  },
  avatarButtonText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "700",
  },
  avatarSecondaryButton: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  avatarSecondaryText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "700",
  },
  patientAvatarSecondaryText: { color: "#CDDFDB" },
  card: {
    minWidth: 0,
    gap: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
    padding: 20,
  },
  cardWide: { flex: 1 },
  sectionTitle: {
    marginTop: 8,
    marginBottom: 4,
    color: appColors.ink,
    fontSize: 16,
    fontWeight: "800",
  },
  infoGrid: { width: "100%" },
  infoGridWide: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
  row: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: appColors.border,
  },
  rowWide: { width: "48%" },
  label: {
    color: appColors.muted,
    fontSize: 14,
    fontFamily: typography.regular,
  },
  value: {
    marginTop: 5,
    color: appColors.ink,
    fontSize: 16,
    fontFamily: typography.semiBold,
  },
  errorText: { color: "#A04440", fontSize: 14, lineHeight: 21 },
  successText: { color: "#176B50", fontSize: 14, lineHeight: 21 },
  input: {
    minHeight: 52,
    marginTop: 7,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: appColors.ink,
    fontSize: 16,
  },
  genderOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  genderOption: {
    minWidth: 68,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  genderOptionSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  genderOptionText: { color: appColors.muted, fontSize: 14, fontWeight: "700" },
  genderOptionTextSelected: {
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  primaryButton: {
    minHeight: 52,
    alignSelf: "flex-start",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: appColors.primary,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: appColors.surface,
    fontSize: 15,
    fontWeight: "800",
    fontFamily: typography.medium,
  },
  secondaryButton: {
    alignSelf: "flex-start",
    minHeight: 42,
    justifyContent: "center",
    marginTop: 10,
    paddingHorizontal: 4,
  },
  secondaryButtonText: {
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "700",
    fontFamily: typography.medium,
  },
  disabledButton: { opacity: 0.6 },
});
