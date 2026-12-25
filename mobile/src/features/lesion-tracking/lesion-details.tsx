import { canAccess } from "@/features/auth/permissions";
import { useCallback, useEffect, useState } from "react";
import type * as ImagePicker from "expo-image-picker";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { appColors } from "@/constants/app-theme";
import type { Session } from "@/features/auth/session";
import {
  appendImage,
  chooseImages,
} from "@/features/records/record-image-workflows";
import {
  imageAttachmentsApi,
  validateImageSelection,
  type ImageAttachment,
} from "@/features/records/image-attachments-api";
import {
  lesionDetailsApi as api,
  type LesionLocation,
  type LesionPhoto,
  type Milestone,
} from "./lesion-details-api";

const milestones: Record<Milestone, string> = {
  start: "Khởi phát",
  peak: "Nặng nhất",
  normal: "Trở lại bình thường",
};

export function LesionDetails({
  session,
  episodeId,
  canEdit,
}: {
  session: Session;
  episodeId: string;
  canEdit: boolean;
}) {
  const [locations, setLocations] = useState<LesionLocation[]>([]);
  const [photos, setPhotos] = useState<LesionPhoto[]>([]);
  const [bodyPart, setBodyPart] = useState("");
  const [editingLocation, setEditingLocation] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [milestone, setMilestone] = useState<Milestone>("start");
  const [scores, setScores] = useState({
    itch_score: "",
    pain_score: "",
    burn_score: "",
    hives_count: "",
  });
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<ImageAttachment | null>(
    null,
  );
  const [selectedAsset, setSelectedAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [nextLocations, nextPhotos] = await Promise.all([
      canAccess(session, "GET", `/lesion-locations/episode/${episodeId}`)
        ? api.locations(session, episodeId)
        : Promise.resolve([]),
      canAccess(session, "GET", `/lesion-photos/episode/${episodeId}`)
        ? api.photos(session, episodeId)
        : Promise.resolve([]),
    ]);
    setLocations(nextLocations);
    setPhotos(nextPhotos);
  }, [session, episodeId]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      canAccess(session, "GET", `/lesion-locations/episode/${episodeId}`)
        ? api.locations(session, episodeId)
        : Promise.resolve([]),
      canAccess(session, "GET", `/lesion-photos/episode/${episodeId}`)
        ? api.photos(session, episodeId)
        : Promise.resolve([]),
    ])
      .then(([nextLocations, nextPhotos]) => {
        if (active) {
          setLocations(nextLocations);
          setPhotos(nextPhotos);
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Không tải được tổn thương.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session, episodeId]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
      setConfirmation(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Thao tác không thành công.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function selectPhoto(source: "camera" | "library") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await chooseImages(false, source);
      if (!result) return;
      if (result.error) throw new Error(result.error);
      const asset = result.assets[0];
      if (!asset) return;
      const validation = validateImageSelection([asset], 1);
      if (validation) throw new Error(validation);
      setSelectedAsset(asset);
      setPendingImage(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không chọn được ảnh tổn thương.");
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto() {
    const values: Record<string, number | null> = {};
    for (const [key, value] of Object.entries(scores)) {
      if (
        value !== "" &&
        (!/^\d+$/.test(value) ||
          !Number.isSafeInteger(Number(value)) ||
          (key !== "hives_count" && Number(value) > 10))
      )
        throw new Error(
          "Điểm triệu chứng phải là số nguyên từ 0–10; số sẩn phù là số nguyên không âm.",
        );
      values[key] = value === "" ? null : Number(value);
    }
    if (editingPhoto)
      await api.updatePhoto(session, editingPhoto, { milestone, ...values });
    else {
      let image = pendingImage;
      if (!image) {
        let asset = selectedAsset;
        if (!asset) {
          const result = await chooseImages(false);
          if (!result) return;
          if (result.error) throw new Error(result.error);
          asset = result.assets[0] ?? null;
        }
        if (!asset) return;
        const validation = validateImageSelection(
          [asset],
          1,
        );
        if (validation) throw new Error(validation);
        const form = new FormData();
        await appendImage(form, "file", asset);
        image = await imageAttachmentsApi.uploadOne(session, form);
        setPendingImage(image);
      }
      await api.createPhoto(session, {
        episode_id: episodeId,
        location_id: locationId,
        attachment_id: image.id,
        milestone,
        ...values,
        taken_at: new Date().toISOString(),
      });
      setPendingImage(null);
      setSelectedAsset(null);
    }
    setEditingPhoto(null);
    setScores({
      itch_score: "",
      pain_score: "",
      burn_score: "",
      hives_count: "",
    });
  }

  const choice = (key: string, label: string, checked: boolean, select: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: busy }}
      disabled={busy}
      onPress={select}
      style={[styles.choice, checked && styles.checkedChoice]}
    >
      <Text style={[styles.choiceText, checked && styles.checkedText]}>
        {checked ? "✓ " : ""}{label}
      </Text>
    </Pressable>
  );

  const locationButton = (
    variant: "primary" | "secondary" | "delete" | "photo",
    label: string,
    action: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={action}
      style={({ pressed }) => [
        styles.locationButton,
        variant === "photo" && styles.photoButton,
        variant === "primary" && styles.primaryButton,
        variant === "delete" && styles.deleteButton,
        (pressed || busy) && { opacity: 0.6 },
      ]}
    >
      <Text style={[
        styles.locationLabel,
        variant === "primary" && { color: appColors.surface },
        variant === "delete" && { color: appColors.primaryDark },
      ]}>{label}</Text>
    </Pressable>
  );

  const button = (label: string, action: () => void, key?: string) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      disabled={busy}
      onPress={action}
      style={[styles.button, busy && { opacity: 0.5 }]}
    >
      <Text style={styles.action}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Vị trí và diễn biến qua ảnh</Text>
      {loading ? <ActivityIndicator /> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {error ? button("Thử tải lại", () => void run(load)) : null}
      {!loading && locations.length === 0 ? (
        <Text>Chưa ghi nhận vị trí tổn thương.</Text>
      ) : null}
      {locations.map((location) => (
        <View key={location.location_id} style={styles.item}>
          <Text style={styles.title}>{location.body_part}</Text>
          {canEdit ? (
            <View style={styles.locationActions}>
              {canAccess(
                session,
                "PATCH",
                `/lesion-locations/${location.location_id}`,
              )
                ? locationButton("secondary", "Đổi tên vị trí", () => {
                    setEditingLocation(location.location_id);
                    setBodyPart(location.body_part);
                  })
                : null}
              {canAccess(
                session,
                "DELETE",
                `/lesion-locations/${location.location_id}`,
              )
                ? confirmation === `location-${location.location_id}`
                  ? locationButton(
                      "delete",
                      "Xác nhận xóa vị trí và các mốc ảnh liên quan",
                      () =>
                        void run(async () => {
                          await api.removeLocation(
                            session,
                            location.location_id,
                          );
                          if (locationId === location.location_id)
                            setLocationId(null);
                        }),
                    )
                  : locationButton("delete", "Xóa vị trí", () =>
                      setConfirmation(`location-${location.location_id}`),
                    )
                : null}
            </View>
          ) : null}
        </View>
      ))}
      {canEdit &&
      canAccess(
        session,
        editingLocation ? "PATCH" : "POST",
        editingLocation
          ? `/lesion-locations/${editingLocation}`
          : "/lesion-locations",
      ) ? (
        <View style={styles.locationForm}>
          <TextInput
            accessibilityLabel="Tên vị trí tổn thương"
            placeholder="Ví dụ: cẳng tay trái"
            value={bodyPart}
            onChangeText={setBodyPart}
            maxLength={100}
            style={styles.input}
          />
          {locationButton(
            "primary",
            editingLocation ? "Lưu tên vị trí" : "Thêm vị trí",
            () =>
              void run(async () => {
                if (!bodyPart.trim())
                  throw new Error("Nhập tên vị trí tổn thương.");
                if (editingLocation)
                  await api.renameLocation(session, editingLocation, bodyPart);
                else await api.createLocation(session, episodeId, bodyPart);
                setBodyPart("");
                setEditingLocation(null);
              }),
          )}
          {editingLocation
            ? locationButton("secondary", "Hủy đổi tên", () => {
                setEditingLocation(null);
                setBodyPart("");
              })
            : null}
        </View>
      ) : null}
      {photos.map((photo) => (
        <View key={photo.photo_id} style={styles.item}>
          <Text style={styles.title}>
            {milestones[photo.milestone]} ·{" "}
            {locations.find(
              (location) => location.location_id === photo.location_id,
            )?.body_part ?? "Toàn đợt"}
          </Text>
          <Text>
            {new Date(photo.taken_at ?? photo.created_at).toLocaleString(
              "vi-VN",
            )}
          </Text>
          {photo.attachment.file_url ? (
            <Image
              accessibilityLabel={`Ảnh ${milestones[photo.milestone]}`}
              source={{ uri: photo.attachment.file_url }}
              style={styles.image}
            />
          ) : null}
          <Text>
            Ngứa: {photo.itch_score ?? "—"}/10 · Đau: {photo.pain_score ?? "—"}
            /10 · Rát: {photo.burn_score ?? "—"}/10 · Số sẩn phù:{" "}
            {photo.hives_count ?? "—"}
          </Text>
          {canEdit ? (
            <View>
              {canAccess(
                session,
                "PATCH",
                `/lesion-photos/${photo.photo_id}/milestone`,
              )
                ? button("Sửa mốc và điểm", () => {
                    setEditingPhoto(photo.photo_id);
                    setMilestone(photo.milestone);
                    setScores({
                      itch_score: String(photo.itch_score ?? ""),
                      pain_score: String(photo.pain_score ?? ""),
                      burn_score: String(photo.burn_score ?? ""),
                      hives_count: String(photo.hives_count ?? ""),
                    });
                  })
                : null}
              {canAccess(session, "DELETE", `/lesion-photos/${photo.photo_id}`)
                ? confirmation === `photo-${photo.photo_id}`
                  ? button(
                      "Xác nhận gỡ ảnh khỏi đợt",
                      () =>
                        void run(async () => {
                          await api.removePhoto(session, photo.photo_id);
                          if (editingPhoto === photo.photo_id)
                            setEditingPhoto(null);
                        }),
                    )
                  : button("Gỡ ảnh khỏi đợt", () =>
                      setConfirmation(`photo-${photo.photo_id}`),
                    )
                : null}
            </View>
          ) : null}
        </View>
      ))}
      {!loading && photos.length === 0 ? (
        <Text>Chưa có ảnh theo mốc.</Text>
      ) : null}
      {confirmation ? button("Hủy xóa", () => setConfirmation(null)) : null}
      {canEdit &&
      (editingPhoto
        ? canAccess(
            session,
            "PATCH",
            `/lesion-photos/${editingPhoto}/milestone`,
          )
        : canAccess(session, "POST", "/lesion-photos") &&
          canAccess(session, "POST", "/image-attachments/upload")) ? (
        <View style={styles.item}>
          <Text style={styles.title}>
            {editingPhoto ? "Chỉnh sửa mốc ảnh" : "Thêm ảnh theo mốc"}
          </Text>
          {!editingPhoto ? (
            <View style={styles.locationForm}>
              <View style={styles.locationActions}>
                {locationButton("photo", "Chụp ảnh", () => void selectPhoto("camera"))}
                {locationButton("photo", "Chọn ảnh từ thư viện", () => void selectPhoto("library"))}
              </View>
              {selectedAsset ? (
                <Image
                  accessibilityLabel="Ảnh tổn thương vừa chọn"
                  source={{ uri: selectedAsset.uri }}
                  style={styles.image}
                />
              ) : null}
              {!selectedAsset && pendingImage?.file_url ? (
                <Image
                  accessibilityLabel="Ảnh tổn thương chờ lưu"
                  source={{ uri: pendingImage.file_url }}
                  style={styles.image}
                />
              ) : null}
            </View>
          ) : null}
          <View style={styles.choiceGroups}>
            {!editingPhoto ? (
              <View accessibilityRole="radiogroup" accessibilityLabel="Vị trí" style={styles.column}>
                <Text style={styles.groupLabel}>Vị trí</Text>
                {choice("all", "Toàn đợt", locationId === null, () => setLocationId(null))}
                {locations.map(({ location_id, body_part }) =>
                  choice(String(location_id), body_part, locationId === location_id, () => setLocationId(location_id)),
                )}
              </View>
            ) : null}
            <View accessibilityRole="radiogroup" accessibilityLabel="Mốc diễn biến" style={styles.column}>
              <Text style={styles.groupLabel}>Mốc diễn biến</Text>
              {(Object.keys(milestones) as Milestone[]).map((value) =>
                choice(value, milestones[value], milestone === value, () => setMilestone(value)),
              )}
            </View>
          </View>
          {(
            [
              ["itch_score", "Mức ngứa (0–10)"],
              ["pain_score", "Mức đau (0–10)"],
              ["burn_score", "Mức rát (0–10)"],
              ["hives_count", "Số sẩn phù"],
            ] as const
          ).map(([key, label]) => (
            <View key={key}>
              <Text>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                keyboardType="number-pad"
                value={scores[key]}
                onChangeText={(value) =>
                  setScores((current) => ({ ...current, [key]: value }))
                }
                style={styles.input}
              />
            </View>
          ))}
          {locationButton(
            "primary",
            busy
              ? "Đang lưu…"
              : editingPhoto
                ? "Lưu mốc và điểm"
                : pendingImage
                  ? "Thử gắn lại ảnh đã tải"
                  : "Lưu mốc",
            () => void run(savePhoto),
          )}
          {editingPhoto
            ? button("Hủy sửa mốc", () => {
                setEditingPhoto(null);
                setScores({
                  itch_score: "",
                  pain_score: "",
                  burn_score: "",
                  hives_count: "",
                });
              })
            : null}
        </View>
      ) : (
        <Text>Chỉ xem dữ liệu theo dõi.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 20, gap: 12 },
  title: { color: appColors.ink, fontWeight: "700", fontSize: 16 },
  item: {
    borderTopWidth: 1,
    borderColor: appColors.border,
    paddingTop: 12,
    gap: 8,
  },
  button: { padding: 10, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: appColors.primary, backgroundColor: appColors.surface, alignItems: "center", justifyContent: "center" },
  locationActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  locationForm: { gap: 10 },
  choiceGroups: { flexDirection: "row", gap: 10, marginVertical: 8 },
  column: { flex: 1, minWidth: 0, gap: 8 },
  groupLabel: { color: appColors.ink, fontSize: 15, fontWeight: "700" },
  choice: {
    minHeight: 48, justifyContent: "center", padding: 9, borderRadius: 10,
    backgroundColor: appColors.surface, borderWidth: 1, borderColor: appColors.border,
  },
  checkedChoice: { backgroundColor: appColors.primarySoft, borderColor: appColors.primary },
  choiceText: { color: appColors.ink, fontSize: 15, textAlign: "center" },
  checkedText: { color: appColors.primaryDark, fontWeight: "700" },
  locationButton: {
    flexGrow: 1,
    minWidth: 120,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.muted,
    backgroundColor: appColors.surface,
  },
  photoButton: { flexBasis: 0, minWidth: 110, minHeight: 56 },
  primaryButton: { backgroundColor: appColors.primary, borderColor: appColors.primary },
  deleteButton: { backgroundColor: appColors.dangerSoft, borderColor: appColors.danger },
  locationLabel: { fontSize: 16, fontWeight: "700", textAlign: "center", color: appColors.ink },
  action: { color: appColors.primary, fontSize: 16, fontWeight: "700", textAlign: "center" },
  input: {
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 8,
    minHeight: 44,
    padding: 10,
    color: appColors.ink,
  },
  image: { width: "100%", height: 220, resizeMode: "contain" },
  error: { color: "#b91c1c" },
});
