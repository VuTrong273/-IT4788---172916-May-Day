import { useCallback, useMemo, useState } from "react";
import { usePreventRemove,router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appColors } from "@/constants/app-theme";
import { useAuthenticatedSession } from "@/features/auth/use-authenticated-session";
import { LesionDetails } from "./lesion-details";
import type { PatientHistoryItem } from "@/features/doctor/medical-records-api";
import { medicalRecordsApi } from "@/features/doctor/medical-records-api";
import { getDemoRole } from "@/features/navigation/feature-routes";
import { canAccess } from "@/features/auth/permissions";
import {
  lesionEpisodesApi,
  sortLesionEpisodesChronologically,
  validateLesionEpisodeInput,
  type LesionEpisode,
  type LesionEpisodeInput,
  type LesionEpisodeUpdate,
} from "@/features/lesion-tracking/lesion-episodes-api";
import { fontSizes, typography } from "@/constants/typography";
import { EventField } from '@/components/ui/event-field';
import { Accordion, ReviewSection, confirmDiscard } from '@/components/ui/clinical-controls';
import { localMinute, eventTimeError, eventIso } from '../event-time';

const dangerColor = appColors.danger;
const successColor = appColors.success;
const contextOptions = [
  { value: "sau_an", label: "Sau ăn" },
  { value: "van_dong", label: "Sau vận động" },
  { value: "stress", label: "Căng thẳng" },
  { value: "thoi_tiet", label: "Thời tiết thay đổi" },
  { value: "khong_ro", label: "Không rõ" },
] as const;

type Props = {
  medicalRecordId?: string;
  recordLinkedReadOnly?: boolean;
};

type EpisodeDraft = {
  medicalRecordId: string;
  name: string;
  occurredAt: string;
  contextTags: string;
  contextOther: string;
  medicationName: string;
  medicationTakenAgo: string;
  medicationUnit: "minute" | "hour" | "day" | "";
  description: string;
};

const emptyDraft = (medicalRecordId = ""): EpisodeDraft => ({
  medicalRecordId,
  name: "Theo dõi tổn thương",
  occurredAt: isoInput(new Date().toISOString()),
  contextTags: "",
  contextOther: "",
  medicationName: "",
  medicationTakenAgo: "",
  medicationUnit: "",
  description: "",
});

function displayEpisodeName(name: string): string {
  return name === "Đợt tổn thương" ? "Theo dõi tổn thương" : name;
}

function isoInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return localMinute(date.getTime());
}

function serializeDraft(draft: EpisodeDraft): LesionEpisodeInput {
  const tags = draft.contextTags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  return {
    medical_record_id: draft.medicalRecordId,
    name: draft.name.trim(),
    occurred_at: draft.occurredAt ? eventIso(draft.occurredAt) : null,
    context_tags: tags.length ? JSON.stringify(tags) : null,
    context_other: draft.contextOther.trim() || null,
    medication_name: draft.medicationName.trim() || null,
    medication_taken_ago: draft.medicationTakenAgo.trim() || null,
    medication_unit: draft.medicationUnit || null,
    description: draft.description.trim() || null,
  };
}

function draftFromEpisode(episode: LesionEpisode): EpisodeDraft {
  let contextTags = episode.context_tags ?? "";
  if (contextTags) {
    try {
      const parsed: unknown = JSON.parse(contextTags);
      if (
        Array.isArray(parsed) &&
        parsed.every((tag) => typeof tag === "string")
      ) {
        contextTags = parsed.join(", ");
      }
    } catch {}
  }
  return {
    medicalRecordId: episode.medical_record_id,
    name: displayEpisodeName(episode.name),
    occurredAt: isoInput(episode.occurred_at),
    contextTags,
    contextOther: episode.context_other ?? "",
    medicationName: episode.medication_name ?? "",
    medicationTakenAgo: episode.medication_taken_ago ?? "",
    medicationUnit: episode.medication_unit ?? "",
    description: episode.description ?? "",
  };
}

function dateLabel(value: string | null): string {
  if (!value) return "Chưa chọn ngày";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Không hiển thị được ngày"
    : date.toLocaleString("vi-VN", { timeZone:"Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short" });
}

function displayTags(value: string | null): string {
  if (!value) return "Chưa ghi nhận";
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.every((tag) => typeof tag === "string")
    ) {
      return (
        parsed
          .map(
            (tag) =>
              contextOptions.find((option) => option.value === tag)?.label ??
              tag,
          )
          .join(", ") || "Chưa ghi nhận"
      );
    }
  } catch {}
  return value;
}

export function LesionEpisodeScreen({
  medicalRecordId,
  recordLinkedReadOnly = false,
}: Props) {
  const session = useAuthenticatedSession();
  const role = session ? getDemoRole(session.user) : null;
  const patientView = role === "patient" && !recordLinkedReadOnly;
  const recordIdIsValid = !!medicalRecordId && /^\d+$/.test(medicalRecordId);
  const [records, setRecords] = useState<PatientHistoryItem[]>([]);
  const [selectedRecordId, setSelectedRecordId] = useState(
    medicalRecordId ?? "",
  );
  const [recordSelectedByUser, setRecordSelectedByUser] = useState(false);
  const [episodes, setEpisodes] = useState<LesionEpisode[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<LesionEpisode | null>(
    null,
  );
  const [draft, setDraft] = useState<EpisodeDraft>(() =>
    emptyDraft(medicalRecordId ?? ""),
  );
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(
    async (active: () => boolean) => {
      if (!session) return;
      if (
        recordLinkedReadOnly &&
        (!recordIdIsValid || (role !== "doctor" && role !== "admin"))
      ) {
        setError("Bệnh án hoặc quyền truy cập không hợp lệ.");
        return;
      }
      setLoading(true);
      setError(null);
      setHistoryError(null);
      setSuccess(null);
      const episodeRequest = patientView
        ? selectedRecordId
          ? lesionEpisodesApi.listMine(session, selectedRecordId)
          : Promise.resolve([] as LesionEpisode[])
        : lesionEpisodesApi.listByRecord(session, medicalRecordId ?? "");
      const historyRequest = patientView
        ? medicalRecordsApi.history(session, session.user.user_id)
        : Promise.resolve([] as PatientHistoryItem[]);
      if (patientView) setHistoryLoading(true);

      const [episodeResult, historyResult] = await Promise.allSettled([
        episodeRequest,
        historyRequest,
      ]);
      if (!active()) return;
      if (episodeResult.status === "fulfilled") {
        setEpisodes(sortLesionEpisodesChronologically(episodeResult.value));
        setError(null);
      } else {
        setEpisodes([]);
        setError(
          episodeResult.reason instanceof Error
            ? episodeResult.reason.message
            : "Không tải được các đợt tổn thương từ máy chủ.",
        );
      }
      if (patientView) {
        if (historyResult.status === "fulfilled") {
          setRecords(historyResult.value);
          setSelectedRecordId((current) => {
            if (
              historyResult.value.some(
                (record) => String(record.medical_record_id) === current,
              )
            )
              return current;
            const preferred =
              historyResult.value.find(
                (record) => record.followup_active !== false,
              ) ?? historyResult.value[0];
            return preferred ? String(preferred.medical_record_id) : "";
          });
          setHistoryError(null);
        } else {
          setRecords([]);
          setHistoryError(
            historyResult.reason instanceof Error
              ? historyResult.reason.message
              : "Không tải được danh sách bệnh án.",
          );
        }
        setHistoryLoading(false);
      }
      setLoading(false);
    },
    [
      session,
      role,
      recordLinkedReadOnly,
      recordIdIsValid,
      patientView,
      selectedRecordId,
      medicalRecordId,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load(() => active);
      return () => {
        active = false;
      };
    }, [load]),
  );

  const editableRecordIds = useMemo(
    () =>
      new Set(
        records
          .filter((record) => record.followup_active !== false)
          .map((record) => String(record.medical_record_id)),
      ),
    [records],
  );
  const selectedRecordIsEditable = editableRecordIds.has(draft.medicalRecordId);
  const canCreateForSelectedRecord = editableRecordIds.has(selectedRecordId);

  const [detailDirty,setDetailDirty]=useState(false);
  const dirty=creating || editing || detailDirty;
  usePreventRemove(dirty,({repeat})=>{
    if(!saving)confirmDiscard(()=>{setCreating(false);setEditing(false);setDetailDirty(false);repeat()})
  });

  function updateDraft<K extends keyof EpisodeDraft>(
    key: K,
    value: EpisodeDraft[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setFormError(null);
  }

  function beginEdit() {
    if (!selectedEpisode || !patientView) return;
    setDraft(draftFromEpisode(selectedEpisode));
    setEditing(true);
    setFormError(null);
    setSuccess(null);
  }

  async function openDetails(episode: LesionEpisode) {
    if (!session) return;
    setDetailError(null);
    setSelectedEpisode(null);
    try {
      const detail = await lesionEpisodesApi.get(session, episode.episode_id);
      setSelectedEpisode(detail);
    } catch (requestError) {
      setDetailError(
        requestError instanceof Error
          ? requestError.message
          : "Không tải được chi tiết đợt tổn thương.",
      );
    }
  }

  async function submitCreate() {
    if (!session) return;
    const input = serializeDraft(draft);
    const invalid = validateLesionEpisodeInput(input);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    if (!selectedRecordIsEditable) {
      setFormError("Hãy chọn bệnh án đang được theo dõi để lưu ghi nhận.");
      return;
    }
    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      const created = await lesionEpisodesApi.create(session, input);
      setEpisodes((current) =>
        sortLesionEpisodesChronologically([...current, created]),
      );
      setSelectedEpisode(created);
      setCreating(false);
      setDraft(emptyDraft(selectedRecordId));
      setSuccess("Đã lưu ghi nhận của bạn.");
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : "Chưa lưu được. Nội dung bạn vừa điền vẫn còn ở đây để thử lại.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitUpdate() {
    if (!session || !selectedEpisode) return;
    const input = serializeDraft({
      ...draft,
      medicalRecordId: selectedEpisode.medical_record_id,
    });
    const invalid = validateLesionEpisodeInput(input);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    if (draft.occurredAt===isoInput(selectedEpisode.occurred_at)) input.occurred_at=selectedEpisode.occurred_at;
    const update: LesionEpisodeUpdate = {
      name: input.name,
      ...(input.occurred_at!==selectedEpisode.occurred_at?{occurred_at:input.occurred_at}:{}),
      context_tags: input.context_tags,
      context_other: input.context_other,
      medication_name: input.medication_name,
      medication_taken_ago: input.medication_taken_ago,
      medication_unit: input.medication_unit,
      description: input.description,
    };
    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      const updated = await lesionEpisodesApi.update(
        session,
        selectedEpisode.episode_id,
        update,
      );
      setSelectedEpisode(updated);
      setEpisodes((current) =>
        sortLesionEpisodesChronologically(
          current.map((episode) =>
            episode.episode_id === updated.episode_id ? updated : episode,
          ),
        ),
      );
      setDraft(draftFromEpisode(updated));
      setEditing(false);
      setSuccess("Đã lưu thay đổi.");
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : "Chưa lưu được thay đổi. Nội dung bạn vừa sửa vẫn còn ở đây.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitDelete() {
    if (!session || !selectedEpisode) return;
    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      await lesionEpisodesApi.remove(session, selectedEpisode.episode_id);
      setEpisodes((current) =>
        current.filter(
          (episode) => episode.episode_id !== selectedEpisode.episode_id,
        ),
      );
      setSelectedEpisode(null);
      setEditing(false);
      setConfirmingDelete(false);
      setSuccess("Đã xóa ghi nhận.");
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : "Không thể xóa đợt tổn thương.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!session) return <SafeAreaView style={styles.safeArea} />;
  if (!patientView && role !== "doctor" && role !== "admin") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.title}>Không thể mở trang theo dõi</Text>
          <Text style={styles.body}>
            Tài khoản của bạn chưa được sử dụng tính năng theo dõi tổn thương.
          </Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!patientView && !recordLinkedReadOnly) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.title}>Cần mở từ bệnh án</Text>
          <Text style={styles.body}>
            Hãy mở một bệnh án để xem các ghi nhận tổn thương của người bệnh.
          </Text>
        </View>
      </SafeAreaView>
    );
  }
  if (recordLinkedReadOnly && !recordIdIsValid) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.title}>Mã bệnh án không hợp lệ</Text>
        </View>
      </SafeAreaView>
    );
  }

  const recordsForFilter = records;
  const selectedRecord = records.find(
    (record) => String(record.medical_record_id) === selectedRecordId,
  );
  const canCreate =
    canAccess(session, "POST", "/lesion-episodes") &&
    patientView &&
    canCreateForSelectedRecord;
  const canEditSelected =
    patientView &&
    !!selectedEpisode &&
    records.some(
      (record) =>
        String(record.medical_record_id) ===
          selectedEpisode.medical_record_id && record.followup_active !== false,
    );

  return (
    <SafeAreaView
      style={[styles.safeArea, patientView && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {patientView ? (
          <View style={styles.patientHeader}>
            <Text style={styles.patientHeaderEyebrow}>THEO DÕI SỨC KHỎE</Text>
            <Text style={styles.patientHeaderTitle}>Theo dõi tổn thương</Text>
            <Text style={styles.patientHeaderText}>
              Ghi lại thời điểm và diễn biến để bạn dễ xem lại trong các lần
              khám.
            </Text>
            <View style={styles.patientHeaderTag}>
              <Text style={styles.patientHeaderTagText}>
                GHI NHẬN · HÌNH ẢNH · DIỄN BIẾN
              </Text>
            </View>
          </View>
        ) : (
          <>
            <Text style={styles.eyebrow}>THEO DÕI SỨC KHỎE</Text>
            <Text style={styles.title}>Theo dõi tổn thương</Text>
            <Text style={styles.body}>
              Các ghi nhận của bệnh án #{medicalRecordId}.
            </Text>
          </>
        )}

        {patientView ? (
          <View style={styles.card}>
            <Text style={styles.label}>BỆNH ÁN</Text>
            <Text style={styles.body}>Chọn bệnh án bạn muốn theo dõi.</Text>
            {historyLoading ? (
              <ActivityIndicator
                color={appColors.primary}
                style={styles.spinner}
              />
            ) : null}
            {historyError ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {historyError}
              </Text>
            ) : null}
            {recordsForFilter.map((record) => {
              const value = String(record.medical_record_id);
              const selected = value === selectedRecordId;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={value}
                  disabled={dirty}
                  onPress={() => {
                    setRecordSelectedByUser(true);
                    if (value !== selectedRecordId) {
                      setSelectedRecordId(value);
                      setSelectedEpisode(null);
                      setEpisodes([]);
                    }
                    if (creating) updateDraft("medicalRecordId", value);
                  }}
                  style={[styles.choice, selected && styles.choiceSelected]}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      selected && styles.choiceTextSelected,
                    ]}
                  >
                    Bệnh án #{value} ·{" "}
                    {record.status === "pending"
                      ? "Chờ khám"
                      : record.status === "in_progress"
                        ? "Đang khám"
                        : "Đã hoàn tất"}
                  </Text>
                </Pressable>
              );
            })}
            {!historyLoading && !historyError && records.length === 0 ? (
              <Text style={styles.muted}>Bạn chưa có bệnh án để theo dõi.</Text>
            ) : null}
            {recordSelectedByUser && selectedRecord ? (
              <View style={styles.selectedRecord}>
                <Text style={styles.sectionTitle}>Bệnh án #{selectedRecordId} đã chọn</Text>
                <Text style={styles.body}>
                  Ngày tạo: {dateLabel(selectedRecord.created_at)} ·{" "}
                  {selectedRecord.status === "pending"
                    ? "Chờ khám"
                    : selectedRecord.status === "in_progress"
                      ? "Đang khám"
                      : "Đã hoàn tất"}
                </Text>
                {selectedRecord.instructions ? (
                  <Text style={styles.body}>Dặn dò: {selectedRecord.instructions}</Text>
                ) : null}
                <Text accessibilityLiveRegion="polite" style={styles.body}>
                  {loading
                    ? "Đang tải ghi nhận tổn thương…"
                    : error
                      ? "Chưa tải được ghi nhận tổn thương."
                      : episodes.length > 0
                        ? String(episodes.length) + " ghi nhận tổn thương ở bệnh án này. Xem lịch sử bên dưới."
                        : "Bệnh án này chưa có ghi nhận hoặc ảnh tổn thương."}
                </Text>
                {selectedRecord.followup_active === false ? (
                  <Text style={styles.muted}>Bệnh án đã ngừng theo dõi, chỉ xem dữ liệu cũ.</Text>
                ) : null}
                <ActionButton
                  label="Xem bệnh án chi tiết"
                  onPress={() => router.push({
                    pathname: "/medical-records/[id]",
                    params: { id: selectedRecordId },
                  })}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {patientView ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Ghi nhận đợt mới</Text>
            <Text style={styles.body}>
              Lưu lại khi bạn thấy tổn thương xuất hiện hoặc thay đổi.
            </Text>
            {!creating ? (
              <ActionButton
                label="Ghi nhận đợt mới"
                disabled={!canCreate||editing||detailDirty}
                onPress={() => {
                  setCreating(true);
                  setDraft(emptyDraft(selectedRecordId));
                  setFormError(null);
                }}
              />
            ) : (
              <EpisodeForm
                draft={draft}
                error={formError}
                saving={saving}
                submitLabel="Lưu ghi nhận"
                onChange={updateDraft}
                onCancel={() => {
                  setCreating(false);
                  setFormError(null);
                }}
                onSubmit={() => void submitCreate()}
              />
            )}
            {!canCreate ? (
              <Text style={styles.muted}>
                Hãy chọn bệnh án đang được theo dõi để ghi nhận.
              </Text>
            ) : null}
          </View>
        ) : null}

        {success ? (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {success}
          </Text>
        ) : null}
        {loading ? (
          <ActivityIndicator color={appColors.primary} style={styles.spinner} />
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.message}>
            <Text style={styles.error}>{error}</Text>
            <ActionButton
              label="Thử tải lại"
              onPress={() => void load(() => true)}
            />
          </View>
        ) : null}
        {!loading && !error && episodes.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Chưa có ghi nhận nào</Text>
            <Text style={styles.body}>
              {patientView
                ? "Khi bạn lưu một đợt mới, ghi nhận sẽ xuất hiện ở đây."
                : "Bệnh án này chưa có ghi nhận tổn thương."}
            </Text>
          </View>
        ) : null}
        {episodes.length > 0 ? (
          <View style={styles.timelineHeader}>
            <Text style={styles.sectionTitle}>Lịch sử tổn thương</Text>
            <Text style={styles.timelineCount}>{episodes.length} ghi nhận</Text>
          </View>
        ) : null}
        {episodes.map((episode, index) => (
          <View key={episode.episode_id} style={styles.timelineItem}>
            <View style={styles.timelineRail}>
              <View style={styles.timelineDot} />
              {index < episodes.length - 1 ? (
                <View style={styles.timelineLine} />
              ) : null}
            </View>
            <View style={styles.episodeCard}>
              <Text style={styles.timelineDate}>
                {dateLabel(episode.occurred_at)}
              </Text>
              <Text style={styles.episodeTitle}>{displayEpisodeName(episode.name)}</Text>
              <Text style={styles.muted}>
                Bệnh án #{episode.medical_record_id}
              </Text>
              <ActionButton
                label={selectedEpisode?.episode_id===episode.episode_id?"Thu gọn  ⌃":patientView ? "Xem chi tiết và thêm ảnh  ›" : "Xem chi tiết ghi nhận  ›"}
                disabled={dirty}
                onPress={()=>selectedEpisode?.episode_id===episode.episode_id?setSelectedEpisode(null):void openDetails(episode)}
              />
            </View>
          </View>
        ))}

        {detailError ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {detailError}
          </Text>
        ) : null}
        {selectedEpisode ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{displayEpisodeName(selectedEpisode.name)}</Text>
            <Accordion icon="records" title="Thông tin chung" summary={dateLabel(selectedEpisode.occurred_at)}>
            <Text style={styles.label}>NGÀY XUẤT HIỆN</Text>
            <Text style={styles.body}>
              {dateLabel(selectedEpisode.occurred_at)}
            </Text>
            <Text style={styles.label}>ĐIỀU BẠN NHỚ ĐƯỢC</Text>
            <Text style={styles.body}>
              {displayTags(selectedEpisode.context_tags)}
            </Text>
            {selectedEpisode.context_other ? (
              <Text style={styles.body}>{selectedEpisode.context_other}</Text>
            ) : null}
            <Text style={styles.label}>THUỐC ĐÃ DÙNG</Text>
            <Text style={styles.body}>
              {[
                selectedEpisode.medication_name,
                selectedEpisode.medication_taken_ago,
                selectedEpisode.medication_unit,
              ]
                .filter(Boolean)
                .join(" · ") || "Chưa ghi thuốc đã dùng"}
            </Text>
            </Accordion>
            <Accordion icon="edit" title="Ghi chú" summary={selectedEpisode.description || "Chưa có ghi chú"}>
            <Text style={styles.body}>
              {selectedEpisode.description || "Chưa có ghi chú"}
            </Text>
            </Accordion>
            <LesionDetails
              onset={selectedEpisode.occurred_at}
              onDirty={setDetailDirty}
              key={selectedEpisode.episode_id}
              session={session}
              episodeId={selectedEpisode.episode_id}
              canEdit={canEditSelected && !editing && !creating}
            />
            {canEditSelected && !editing && !creating && !detailDirty ? (
              <>
                {canAccess(
                  session,
                  "PATCH",
                  `/lesion-episodes/${selectedEpisode.episode_id}`,
                ) ? (
                  <ActionButton label="Chỉnh sửa" onPress={beginEdit} />
                ) : null}
                {canAccess(
                  session,
                  "DELETE",
                  `/lesion-episodes/${selectedEpisode.episode_id}`,
                ) &&
                  (confirmingDelete ? (
                    <View style={styles.confirmBox}>
                      <Text style={styles.error}>
                        Xóa ghi nhận này sẽ xóa cả vị trí tổn thương và ảnh đã
                        thêm. Bạn có muốn tiếp tục?
                      </Text>
                      <ActionButton
                        label={saving ? "Đang xóa…" : "Xác nhận xóa"}
                        disabled={saving}
                        destructive
                        onPress={() => void submitDelete()}
                      />
                      <CancelButton
                        label="Hủy"
                        onPress={() => setConfirmingDelete(false)}
                      />
                    </View>
                  ) : (
                    <ActionButton
                      label="Xóa"
                      destructive
                      onPress={() => setConfirmingDelete(true)}
                    />
                  ))}
              </>
            ) : null}
            {canEditSelected && editing ? (
              <EpisodeForm
                draft={draft}
                error={formError}
                saving={saving}
                submitLabel="Lưu thay đổi"
                expandedInitially
                onChange={updateDraft}
                onCancel={() => {
                  setEditing(false);
                  setFormError(null);
                }}
                onSubmit={() => void submitUpdate()}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function EpisodeForm({
  draft,
  error,
  saving,
  submitLabel,
  onChange,
  onCancel,
  onSubmit,
  expandedInitially = false,
}: {
  draft: EpisodeDraft;
  error: string | null;
  saving: boolean;
  submitLabel: string;
  onChange: <K extends keyof EpisodeDraft>(
    key: K,
    value: EpisodeDraft[K],
  ) => void;
  onCancel: () => void;
  onSubmit: () => void;
  expandedInitially?: boolean;
}) {
  const [review,setReview]=useState(false);
  const invalidTime=draft.occurredAt?eventTimeError(draft.occurredAt):null;
  const [showMore, setShowMore] = useState(expandedInitially);
  const input = (
    label: string,
    key: keyof EpisodeDraft,
    options: {
      multiline?: boolean;
      keyboardType?: "default" | "numeric";
      placeholder?: string;
    } = {},
  ) => (
    <View style={styles.field} key={key}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={options.keyboardType ?? "default"}
        multiline={options.multiline}
        onChangeText={(text) => onChange(key, text as EpisodeDraft[typeof key])}
        placeholder={options.placeholder}
        placeholderTextColor={appColors.muted}
        style={[styles.input, options.multiline && styles.multiline]}
        value={draft[key] as string}
      />
    </View>
  );

  return (
    <View style={styles.form}>
      <Text style={styles.sectionTitle}>{review?'Bước 2/2 · Xác nhận thông tin':'Bước 1/2 · Thông tin chung'}</Text>
      {review?<ReviewSection title={draft.name} value={[draft.occurredAt.replace('T',' '),displayTags(draft.contextTags),draft.contextOther,draft.medicationName,draft.description].filter(Boolean).join(' · ')} edit={()=>setReview(false)}/>:<>
      <Text style={styles.formIntro}>
        Chọn ngày và những điều bạn nhớ được. Bạn có thể bỏ qua thông tin không
        chắc chắn.
      </Text>
      <View style={styles.field}>
        <EventField label="Ngày xuất hiện" optional value={draft.occurredAt} onChange={date=>onChange('occurredAt',date)}/>
        {invalidTime && <Text style={styles.error}>{invalidTime}</Text>}
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>
          Trước khi tổn thương xuất hiện, bạn có gặp điều nào sau đây?
        </Text>
        <View style={styles.inlineChoices}>
          {contextOptions.map((option) => {
            const selected = draft.contextTags
              .split(",")
              .map((tag) => tag.trim())
              .includes(option.value);
            return (
              <Pressable
                key={option.value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  const current = draft.contextTags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean);
                  const next = selected
                    ? current.filter((tag) => tag !== option.value)
                    : option.value === "khong_ro"
                      ? ["khong_ro"]
                      : [
                          ...current.filter((tag) => tag !== "khong_ro"),
                          option.value,
                        ];
                  onChange("contextTags", next.join(", "));
                }}
                style={[
                  styles.choice,
                  styles.optionChoice,
                  selected && styles.choiceSelected,
                ]}
              >
                <Text
                  style={[
                    styles.choiceText,
                    selected && styles.choiceTextSelected,
                  ]}
                >
                  {selected ? "✓  " : ""}
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showMore }}
        onPress={() => setShowMore((current) => !current)}
        style={styles.moreToggle}
      >
        <Text style={styles.moreToggleText}>
          {showMore
            ? "Ẩn thông tin bổ sung"
            : "Thêm ghi chú hoặc thuốc đã dùng"}
        </Text>
        <Text style={styles.moreToggleArrow}>{showMore ? "⌃" : "⌄"}</Text>
      </Pressable>
      {showMore ? (
        <View style={styles.moreFields}>
          {input("Ghi chú thêm (nếu cần)", "description", {
            multiline: true,
            placeholder: "Chỉ ghi điều bạn muốn bác sĩ biết thêm",
          })}
          {input("Tên thuốc đã dùng (nếu nhớ chính xác)", "medicationName")}
        </View>
      ) : null}
      </>}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <ActionButton
        label={saving ? "Đang lưu…" : review?submitLabel:"Tiếp tục"}
        disabled={saving || !draft.name.trim() || !!invalidTime}
        onPress={review?onSubmit:()=>setReview(true)}
      />
      {!saving && <CancelButton label={review?"Quay lại":"Hủy"} onPress={()=>review?setReview(false):confirmDiscard(onCancel)} />}
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  disabled = false,
  destructive = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        destructive && styles.destructiveButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function CancelButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles.cancelButton, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, styles.cancelLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F5F7FB" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 850,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 44,
  },
  eyebrow: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1.1,
  },
  patientHeader: { padding: 16, borderRadius: 16, backgroundColor: appColors.surface, borderColor: appColors.border, borderWidth: 1 },
  patientHeaderEyebrow: {
    color: appColors.primary,
    fontSize: 12,
    letterSpacing: 1.1,
    fontFamily: typography.bold,
  },
  patientHeaderTitle: {
    marginTop: 12,
    color: appColors.ink,
    fontSize: 23,
    lineHeight: 35,
    fontFamily: typography.extraBold,
  },
  patientHeaderText: {
    marginTop: 8,
    color: appColors.body,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.regular,
  },
  patientHeaderTag: {
    alignSelf: "flex-start",
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: appColors.primarySoft,
  },
  patientHeaderTagText: {
    color: appColors.body,
    fontSize: 12,
    letterSpacing: 0.5,
    fontFamily: typography.bold,
  },
  title: {
    marginTop: 12,
    color: appColors.ink,
    fontFamily: typography.extraBold,
    fontSize: fontSizes["3xl"],
    lineHeight: 39,
    letterSpacing: -0.5,
  },
  sectionTitle: {
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 19,
  },
  body: {
    marginTop: 8,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  muted: {
    marginTop: 8,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    marginTop: 16,
    gap:8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  selectedRecord: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  episodeCard: {
    flex: 1,
    marginBottom: 14,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  timelineHeader: {
    marginTop: 26,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  timelineCount: {
    color: appColors.primary,
    fontFamily: typography.bold,
    fontSize: 13,
  },
  timelineItem: { flexDirection: "row", gap: 12 },
  timelineRail: { width: 18, alignItems: "center" },
  timelineDot: {
    width: 14,
    height: 14,
    marginTop: 20,
    borderRadius: 7,
    borderWidth: 4,
    borderColor: appColors.primary,
    backgroundColor: appColors.surface,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginTop: 5,
    backgroundColor: appColors.border,
  },
  timelineDate: {
    color: appColors.primaryDark,
    fontFamily: typography.bold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  episodeTitle: {
    marginTop: 7,
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 18,
  },
  label: {
    marginTop: 14,
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  spinner: { marginVertical: 18 },
  choice: {
    alignSelf: "stretch",
    minHeight: 52,
    justifyContent: "center",
    marginTop: 9,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    backgroundColor: appColors.surface,
  },
  choiceSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  choiceText: {
    color: appColors.ink,
    fontFamily: typography.semiBold,
    fontSize: 15,
    lineHeight: 22,
  },
  choiceTextSelected: { color: appColors.primary, fontWeight: "600" },
  form: { marginTop: 14 },
  formIntro: {
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  moreToggle: {
    minHeight: 46,
    marginTop: 16,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: appColors.primarySoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  moreToggleText: {
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  moreToggleArrow: {
    color: appColors.primaryDark,
    fontSize: 20,
    fontWeight: "600",
  },
  moreFields: { marginTop: 4 },
  field: { marginTop: 12 },
  fieldLabel: {
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 14,
  },
  input: {
    minHeight: 52,
    marginTop: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    backgroundColor: appColors.canvas,
    color: appColors.ink,
    fontFamily: typography.regular,
    fontSize: 15,
  },
  multiline: { minHeight: 88, paddingTop: 12, textAlignVertical: "top" },
  inlineChoices: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  optionChoice: { minHeight: 52, justifyContent: "center" },
  button: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: appColors.primary,
  },
  destructiveButton: { backgroundColor: dangerColor },
  disabledButton: { opacity: 0.5 },
  pressed: { opacity: 0.78 },
  buttonText: {
    color: appColors.surface,
    fontFamily: typography.bold,
    fontSize: 15,
  },
  cancelButton: {
    backgroundColor: appColors.surface,
    borderColor: dangerColor,
    borderWidth: 1.5,
  },
  cancelLabel: { color: dangerColor },
  error: {
    marginTop: 10,
    color: dangerColor,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  success: {
    marginTop: 15,
    color: successColor,
    fontSize: 14,
    fontWeight: "600",
  },
  message: {
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: dangerColor,
    backgroundColor: appColors.surface,
  },
  confirmBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.border,
  },
});
