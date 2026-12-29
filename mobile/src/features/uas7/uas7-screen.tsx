import { today as todayAsDate } from '../event-time';
import { shiftDay } from './uas7-trend-data';
import { Accordion, confirmDiscard } from '@/components/ui/clinical-controls';
import { useCallback, useEffect, useRef, useState } from "react";
import { usePreventRemove,useFocusEffect, useLocalSearchParams } from "expo-router";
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
import { getDemoRole } from "@/features/navigation/feature-routes";
import { canAccess } from "@/features/auth/permissions";
import {
  uas7Api,
  type Uas7Eligibility,
  type Uas7Score,
  type Uas7Week,
} from "@/features/uas7/uas7-api";
import {
  isValidUas7Date,
  validateUas7ScoreDraft,
  type Uas7ValidationErrors,
} from "@/features/uas7/uas7-validation";
import { Uas7Photos } from "./uas7-photos";
import { Uas7Trend } from "@/features/uas7/uas7-trend";
import { fontSizes, typography } from "@/constants/typography";
import {
  enableUas7Reminder,
  disableUas7Reminder,
  hasUas7Reminder,
  type ReminderMode,
} from "./daily-reminder";
import { DatePickerField } from "./date-picker-field";

const scoreOptions = ["0", "1", "2", "3"];

function displayDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function ScoreSelector({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.scoreHint}>Chọn một mức điểm phù hợp</Text>
      <View accessibilityRole="radiogroup" style={styles.scoreOptions}>
        {scoreOptions.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={`${label}, ${option}`}
            accessibilityState={{ selected: value === option }}
            onPress={() => onChange(option)}
            style={[
              styles.scoreOption,
              value === option && styles.scoreOptionSelected,
            ]}
          >
            <View
              style={[
                styles.scoreBadge,
                value === option && styles.scoreBadgeSelected,
              ]}
            >
              <Text
                style={[
                  styles.scoreOptionText,
                  value === option && styles.scoreOptionTextSelected,
                ]}
              >
                {option}
              </Text>
            </View>
            <Text
              style={[
                styles.scoreChoiceLabel,
                value === option && styles.scoreChoiceLabelSelected,
              ]}
            >
              {option} điểm
            </Text>
            <View
              style={[
                styles.scoreRadio,
                value === option && styles.scoreRadioSelected,
              ]}
            >
              {value === option ? (
                <View style={styles.scoreRadioCenter} />
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View accessibilityRole="alert" style={styles.errorPanel}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry}>
        <Text style={styles.retryText}>Thử lại</Text>
      </Pressable>
    </View>
  );
}

function RecordRow({ item }: { item: Uas7Score }) {
  return (
    <View style={styles.historyRow}>
      <View style={styles.historyHeading}>
        <Text style={styles.historyDate}>{displayDate(item.score_date)}</Text>
        <Text style={styles.dailyScore}>Điểm ngày: {item.daily_score}</Text>
      </View>
      <Text style={styles.historyDetail}>
        Ngứa: {item.iss7}/3 · Số lượng mề đay: {item.hss7}/3
      </Text>
      {item.note ? <Text style={styles.historyNote}>{item.note}</Text> : null}
    </View>
  );
}

// Shared by the authenticated route and the role-filtered feature destination.
export function Uas7Screen() {
  const session = useAuthenticatedSession();
  const params = useLocalSearchParams<{
    patientId?: string | string[];
    patient_id?: string | string[];
  }>();
  const role = session ? getDemoRole(session.user) : null;
  const patient = role === "patient";
  const [tab, setTab] = useState("Chấm điểm");
  const [historyLimit, setHistoryLimit] = useState(7);
  const routePatientId = params.patientId ?? params.patient_id;
  const rawPatientId = Array.isArray(routePatientId)
    ? routePatientId[0]
    : routePatientId;
  const patientId = patient
    ? session?.user.user_id
    : rawPatientId &&
        /^\d+$/.test(rawPatientId) &&
        Number.isSafeInteger(Number(rawPatientId))
      ? Number(rawPatientId)
      : undefined;
  const hasPatientContext =
    Number.isSafeInteger(patientId) && (patientId ?? 0) > 0;

  const [eligibility, setEligibility] = useState<Uas7Eligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(true);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [scores, setScores] = useState<Uas7Score[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [week, setWeek] = useState<Uas7Week | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);
  const [weekError, setWeekError] = useState<string | null>(null);
  const weekStartDateRef = useRef("");
  const [weekStartDate, setWeekStartDate] = useState("");
  const [weekDateError, setWeekDateError] = useState<string | null>(null);
  const [scoreDate, setScoreDate] = useState(todayAsDate);
  const [iss7, setIss7] = useState("");
  const [hss7, setHss7] = useState("");
  const [note, setNote] = useState("");
  const [validationErrors, setValidationErrors] =
    useState<Uas7ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdScore, setCreatedScore] = useState<Uas7Score | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reminderMode, setReminderMode] = useState<ReminderMode>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId || !patient) return;
    void hasUas7Reminder(patientId)
      .then(setReminderMode)
      .catch(() => undefined);
  }, [patientId, patient]);

  useEffect(() => {
    if (
      !patientId ||
      !patient ||
      eligibility?.eligible !== "false" ||
      !reminderMode
    )
      return;
    void disableUas7Reminder(patientId, session?.token)
      .then(() => setReminderMode(null))
      .catch(() => undefined);
  }, [eligibility?.eligible, patient, patientId, reminderMode, session?.token]);

  async function toggleReminder() {
    if (!patientId || reminderBusy) return;
    setReminderBusy(true);
    setReminderError(null);
    try {
      if (reminderMode) {
        await disableUas7Reminder(patientId, session?.token);
        setReminderMode(null);
      } else {
        const mode = await enableUas7Reminder(session!);
        setReminderMode(mode);
        if (!mode)
          setReminderError("Hãy cho phép thông báo trong cài đặt thiết bị.");
      }
    } catch {
      setReminderError("Không thể cập nhật lời nhắc. Hãy thử lại.");
    } finally {
      setReminderBusy(false);
    }
  }

  const load = useCallback(
    async (active: () => boolean) => {
      const requestedWeekStartDate = weekStartDateRef.current;
      setEligibilityError(null);
      setHistoryError(null);
      setWeekError(null);

      if (!session || !hasPatientContext || !patientId) {
        setEligibilityLoading(false);
        setHistoryLoading(false);
        setWeekLoading(false);
        setEligibility(null);
        setScores(null);
        setWeek(null);
        return;
      }

      if (!requestedWeekStartDate || isValidUas7Date(requestedWeekStartDate)) {
        setWeekDateError(null);
      } else {
        setWeekDateError("Nhập ngày bắt đầu tuần theo định dạng YYYY-MM-DD.");
        setWeekError(null);
      }

      setEligibilityLoading(patient);
      setHistoryLoading(true);
      setWeekLoading(true);
      const [eligibilityResult, historyResult, weekResult] =
        await Promise.allSettled([
          patient ? uas7Api.eligibility(session) : Promise.resolve(null),
          uas7Api.history(session, patientId),
          !requestedWeekStartDate || isValidUas7Date(requestedWeekStartDate)
            ? uas7Api.week(
                session,
                patientId,
                requestedWeekStartDate || undefined,
              )
            : Promise.reject(new Error("Ngày bắt đầu tuần không hợp lệ.")),
        ]);

      if (!active()) return;

      if (patient) {
        if (eligibilityResult.status === "fulfilled") {
          setEligibility(eligibilityResult.value);
        } else {
          setEligibility(null);
          setEligibilityError(
            errorMessage(
              eligibilityResult.reason,
              "Không kiểm tra được điều kiện chấm UAS7.",
            ),
          );
        }
        setEligibilityLoading(false);
      }

      if (historyResult.status === "fulfilled") {
        setScores(historyResult.value);
      } else {
        setScores(null);
        setHistoryError(
          errorMessage(historyResult.reason, "Không tải được lịch sử UAS7."),
        );
      }
      setHistoryLoading(false);

      if (requestedWeekStartDate !== weekStartDateRef.current) {
        setWeekLoading(false);
        return;
      }
      if (weekResult.status === "fulfilled") {
        setWeek(weekResult.value);
        setWeekDateError(null);
      } else {
        setWeek(null);
        if (
          requestedWeekStartDate &&
          !isValidUas7Date(requestedWeekStartDate)
        ) {
          setWeekDateError("Nhập ngày bắt đầu tuần theo định dạng YYYY-MM-DD.");
          setWeekError(null);
        } else {
          setWeekError(
            errorMessage(weekResult.reason, "Không tải được tổng điểm tuần."),
          );
        }
      }
      setWeekLoading(false);
    },
    [hasPatientContext, patient, patientId, session],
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

  usePreventRemove(Boolean(iss7||hss7||note),({repeat})=>{
    if(!submitting)confirmDiscard(()=>{setIss7('');setHss7('');setNote('');repeat()})
  });
  async function submitScore() {
    if (!session || !patient || submitting || eligibility?.eligible !== "true")
      return;
    const errors = validateUas7ScoreDraft({ scoreDate, iss7, hss7 });
    setValidationErrors(errors);
    setSubmitError(null);
    setCreatedScore(null);
    if (Object.keys(errors).length > 0) return;
    if (
      !eligibility.medical_record_id ||
      !/^\d+$/.test(eligibility.medical_record_id)
    ) {
      setSubmitError(
        "Phản hồi điều kiện UAS7 không có mã bệnh án hợp lệ. Hãy tải lại trước khi gửi.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await uas7Api.create(session, {
        medical_record_id: eligibility.medical_record_id,
        score_date: scoreDate,
        iss7,
        hss7,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setCreatedScore(saved);
      setIss7("");
      setHss7("");
      setNote("");
      await load(() => true);
    } catch (error) {
      setSubmitError(
        errorMessage(
          error,
          "Không lưu được điểm UAS7. Dữ liệu nhập vẫn được giữ lại.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!session) return <SafeAreaView style={styles.safeArea} />;
  if (role !== "patient" && role !== "doctor" && role !== "admin") {
    return (
      <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
        <View style={styles.content}>
          <Text style={styles.title}>Không thể mở UAS7</Text>
          <Text style={styles.bodyText}>
            Vai trò của tài khoản không có quyền truy cập chức năng này.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const eligibilityRecordId = eligibility?.medical_record_id;
  const hasEligibilityRecordId =
    !!eligibilityRecordId && /^\d+$/.test(eligibilityRecordId);
  const canSubmit =
    canAccess(session, "POST", "/uas7-scores") &&
    patient &&
    eligibility?.eligible === "true" &&
    hasEligibilityRecordId;
  const alreadyScored =
    scores?.some((item) => item.score_date === scoreDate) ?? false;
  const readOnly = !patient;
  const start=weekStartDate || shiftDay(todayAsDate(),-6);
  const recentDays = Array.from({ length: 7 }, (_, index) => {
    const key=shiftDay(todayAsDate(),index-6);
    const date=new Date(key+'T12:00:00');
    return {
      key,
      label: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][date.getDay()],
      day: date.getDate(),
      scored: scores?.some((item) => item.score_date === key) ?? false,
    };
  });

  return (
    <SafeAreaView
      style={[styles.safeArea, patient && styles.patientSafeArea]}
      edges={["bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {patient ? (
          <View style={styles.patientHeader}>
            <Text style={styles.patientHeaderEyebrow}>NHẬT KÝ SỨC KHỎE</Text>
            <Text style={styles.patientHeaderTitle}>Theo dõi UAS7</Text>
            <Text style={styles.patientHeaderText}>
              Ghi nhận triệu chứng mỗi ngày và xem tiến trình của bạn trong 7
              ngày.
            </Text>
            <View style={styles.patientHeaderTag}>
              <Text style={styles.patientHeaderTagText}>
                ĐIỀN THEO NGÀY · XEM THEO TUẦN
              </Text>
            </View>
          </View>
        ) : (
          <>
            <Text style={styles.eyebrow}>THEO DÕI / UAS7</Text>
            <Text style={styles.title}>Chấm điểm UAS7</Text>
            <Text style={styles.bodyText}>
              Lịch sử điểm của bệnh nhân #{patientId ?? "—"}. Quyền xem do máy
              chủ xác nhận.
            </Text>
          </>
        )}

        {patient && (
            <View accessibilityRole="tablist" style={styles.tabs}>
              {["Chấm điểm", "Lịch sử", "Ảnh cũ"].map((label) => (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === label }}
                  onPress={() => setTab(label)}
                  style={[styles.tab, tab === label && styles.activeTab]}
                >
                  <Text
                    style={[styles.tabText, tab === label && styles.activeText]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
        )}
        {patient && tab === "Ảnh cũ" ? (
          <Uas7Photos key={session.user.user_id} session={session} />
        ) : null}
        {patient && tab === "Chấm điểm" ? (
          <>
        {week && !weekLoading && !weekError && <View style={styles.recentCard}>
          <Text style={styles.recentTitle}>Tuần theo dõi · {displayDate(start)} – {displayDate(shiftDay(start,6))}</Text>
          <Text style={styles.sectionTitle}>{Number(week.completed_days)===0?'Chưa ghi nhận':week.week_score+' / 42 điểm'}</Text>
          <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:7,now:Number(week.completed_days)}} style={{height:8,borderRadius:4,backgroundColor:appColors.border,marginVertical:12}}>
            <View style={{height:8,borderRadius:4,backgroundColor:appColors.primary,width:(Number(week.completed_days)/7*100+'%') as `${number}%`}}/>
          </View>
          <Text style={styles.mutedText}>Đã ghi {week.completed_days}/7 ngày · {Number(week.completed_days)===7?week.severity_label:'Chưa đủ dữ liệu'}</Text>
        </View>}
        {patient ? (
          <View style={styles.recentCard}>
            <Text style={styles.recentTitle}>7 ngày gần đây</Text>
            <Text style={styles.recentHint}>
              {historyLoading || historyError
                ? "Lịch sử điểm đang được cập nhật."
                : "Chọn ngày để ghi điểm; dấu ✓ cho biết ngày đã hoàn thành."}
            </Text>
            <ScrollView horizontal contentContainerStyle={[styles.recentDays,{flexGrow:1}]} showsHorizontalScrollIndicator={false}>
              {recentDays.map((day) => (
                <Pressable
                  key={day.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${day.label} ngày ${displayDate(day.key)}, ${historyLoading || historyError ? "chưa tải trạng thái" : day.scored ? "đã ghi điểm" : "chưa ghi điểm"}`}
                  accessibilityState={{ selected: scoreDate === day.key }}
                  onPress={() => {
                    setScoreDate(day.key);
                    setValidationErrors((current) => ({
                      ...current,
                      scoreDate: undefined,
                    }));
                  }}
                  style={[
                    styles.recentDay,
                    scoreDate === day.key && styles.recentDaySelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.recentDayLabel,
                      scoreDate === day.key && styles.recentDayTextSelected,
                    ]}
                  >
                    {day.label}
                  </Text>
                  <Text
                    style={[
                      styles.recentDayNumber,
                      scoreDate === day.key && styles.recentDayTextSelected,
                    ]}
                  >
                    {day.day}
                  </Text>
                  <Text
                    style={[
                      styles.recentDayState,
                      scoreDate === day.key && styles.recentDayTextSelected,
                    ]}
                  >
                    {historyLoading || historyError
                      ? " "
                      : day.scored
                        ? "✓"
                        : "·"}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {patient && eligibility?.eligible === "true" ? (
          <View style={styles.infoPanel}>
            <Text style={styles.panelTitle}>Nhắc chấm UAS7 lúc 20:00</Text>
            <Text style={styles.mutedText}>
              {reminderMode === "push"
                ? "Push từ máy chủ đã bật."
                : reminderMode === "local"
                  ? "Lời nhắc cục bộ đã bật; push chưa đăng ký được."
                  : "Nhắc mỗi ngày trên thiết bị này."}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={reminderBusy}
              onPress={() => void toggleReminder()}
            >
              <Text style={styles.retryText}>
                {reminderBusy
                  ? "Đang cập nhật…"
                  : reminderMode
                    ? "Tắt lời nhắc"
                    : "Bật lời nhắc"}
              </Text>
            </Pressable>
            {reminderError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {reminderError}
              </Text>
            ) : null}
          </View>
        ) : null}

        {!hasPatientContext ? (
          <View style={styles.infoPanel}>
            <Text style={styles.panelTitle}>Thiếu ngữ cảnh bệnh nhân</Text>
            <Text style={styles.mutedText}>
              Mở màn hình này từ hồ sơ bệnh nhân được phép xem. Không gửi yêu
              cầu tra cứu khi chưa có mã bệnh nhân.
            </Text>
          </View>
        ) : null}

        {patient ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Trạng thái theo dõi</Text>
            {eligibilityLoading ? (
              <ActivityIndicator
                color={appColors.primary}
                style={styles.loading}
              />
            ) : null}
            {eligibilityError ? (
              <ErrorPanel
                message={eligibilityError}
                onRetry={() => void load(() => true)}
              />
            ) : null}
            {!eligibilityLoading &&
            !eligibilityError &&
            eligibility?.eligible === "true" &&
            hasEligibilityRecordId ? (
              <View style={styles.successPanel}>
                <Text style={styles.successTitle}>
                  Bạn có thể ghi điểm hôm nay
                </Text>
                <Text style={styles.mutedText}>
                  Dữ liệu được lưu vào bệnh án đang theo dõi.
                </Text>
              </View>
            ) : null}
            {!eligibilityLoading &&
            !eligibilityError &&
            eligibility?.eligible === "true" &&
            !hasEligibilityRecordId ? (
              <ErrorPanel
                message="Phản hồi đủ điều kiện không có mã bệnh án hợp lệ. Không thể gửi điểm; hãy tải lại để kiểm tra."
                onRetry={() => void load(() => true)}
              />
            ) : null}
            {!eligibilityLoading &&
            !eligibilityError &&
            eligibility?.eligible === "false" ? (
              <View style={styles.infoPanel}>
                <Text style={styles.panelTitle}>Chưa thể ghi nhận</Text>
                <Text style={styles.mutedText}>
                  Dịch vụ xác nhận hiện chưa có bệnh án đang điều trị. Không thể
                  gửi điểm UAS7 lúc này.
                </Text>
              </View>
            ) : null}
            {!eligibilityLoading &&
            !eligibilityError &&
            eligibility === null ? (
              <Text style={styles.mutedText}>
                Chưa nhận được kết quả điều kiện từ máy chủ.
              </Text>
            ) : null}
          </View>
        ) : null}

        {canSubmit ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ghi điểm hôm nay</Text>
            <Accordion icon="records" title="Xem hướng dẫn">
              <Text style={styles.sectionHint}>Chọn ngày, sau đó chọn điểm cho hai triệu chứng. Dấu — là ngày chưa ghi. Điểm 0 là ngày đã ghi nhận. Chạm cột trên biểu đồ để xem chi tiết.</Text>
            </Accordion>
            <View style={styles.card}>
              <DatePickerField
                label="Ngày chấm"
                value={scoreDate}
                onChange={(value) => {
                  setScoreDate(value);
                  setValidationErrors((current) => ({
                    ...current,
                    scoreDate: undefined,
                  }));
                }}
              />
              {validationErrors.scoreDate ? (
                <Text style={styles.fieldError}>
                  {validationErrors.scoreDate}
                </Text>
              ) : null}
              {alreadyScored ? (
                <Text style={styles.weekHint}>
                  Ngày này đã có điểm. Chọn ngày khác để ghi nhận.
                </Text>
              ) : null}
              <ScoreSelector
                label="Mức độ ngứa"
                value={iss7}
                onChange={(value) => {
                  setIss7(value);
                  setValidationErrors((current) => ({
                    ...current,
                    iss7: undefined,
                  }));
                }}
                error={validationErrors.iss7}
              />
              <ScoreSelector
                label="Số lượng mề đay"
                value={hss7}
                onChange={(value) => {
                  setHss7(value);
                  setValidationErrors((current) => ({
                    ...current,
                    hss7: undefined,
                  }));
                }}
                error={validationErrors.hss7}
              />
              <Text style={styles.helperText}>
                Mỗi triệu chứng chọn một điểm từ 0 đến 3.
              </Text>
              <Text style={[styles.fieldLabel, styles.noteLabel]}>
                Ghi chú (không bắt buộc)
              </Text>
              <TextInput
                accessibilityLabel="Ghi chú UAS7 không bắt buộc"
                multiline
                onChangeText={setNote}
                placeholder="Thêm ghi chú về triệu chứng"
                placeholderTextColor={appColors.muted}
                style={[styles.textInput, styles.noteInput]}
                value={note}
              />
              {submitError ? (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {submitError}
                </Text>
              ) : null}
              <Text style={styles.selectionProgress}>
                Đã chọn {Number(iss7 !== "") + Number(hss7 !== "")}/2 triệu
                chứng
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={
                  submitting || alreadyScored || iss7 === "" || hss7 === ""
                }
                onPress={() => void submitScore()}
                style={[
                  styles.primaryButton,
                  (submitting || alreadyScored || iss7 === "" || hss7 === "") &&
                    styles.disabledButton,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={appColors.surface} />
                ) : (
                  <Text style={styles.primaryButtonText}>Gửi điểm UAS7</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}

        {createdScore ? (
          <View accessibilityLiveRegion="polite" style={styles.successPanel}>
            <Text style={styles.successTitle}>Máy chủ đã ghi nhận điểm</Text>
            <Text style={styles.mutedText}>
              {displayDate(createdScore.score_date)} · Ngứa {createdScore.iss7}
              /3 · Mề đay {createdScore.hss7}/3 · Điểm ngày{" "}
              {createdScore.daily_score}
            </Text>
          </View>
        ) : null}

          </>
        ) : null}
        {readOnly || tab === "Lịch sử" ? (
          <>
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Tổng điểm tuần</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void load(() => true)}
            >
              <Text style={styles.retryText}>Làm mới</Text>
            </Pressable>
          </View>
          <View style={styles.card}>
            <DatePickerField
              label="Ngày bắt đầu tuần (không bắt buộc)"
              optional
              value={weekStartDate}
              onChange={(value) => {
                weekStartDateRef.current = value;
                setWeekStartDate(value);
                setWeekDateError(null);
                setWeek(null);
                setWeekError(null);
              }}
            />
            {weekDateError ? (
              <Text style={styles.fieldError}>{weekDateError}</Text>
            ) : null}
            {!week && !weekLoading && !weekError ? (
              <Text style={styles.weekHint}>
                Chọn ngày bắt đầu rồi nhấn “Xem tuần”.
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => void load(() => true)}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Xem tuần</Text>
            </Pressable>
            {weekLoading ? (
              <ActivityIndicator
                color={appColors.primary}
                style={styles.loading}
              />
            ) : null}
            {weekError ? (
              <ErrorPanel
                message={weekError}
                onRetry={() => void load(() => true)}
              />
            ) : null}
            {!weekLoading && !weekError && week ? (
              <View style={styles.weekResult}>
                <Text style={styles.weekPeriod}>
                  {weekStartDate
                    ? `Từ ${displayDate(weekStartDate)}`
                    : "7 ngày gần nhất"}
                </Text>
                <Text style={styles.weekScore}>{Number(week.completed_days)?week.week_score:"—"}</Text>
                <Text style={styles.weekScale}>/ 42</Text>
                {Number(week.completed_days)===7 && <Text style={styles.severity}>{week.severity_label}</Text>}
                <Text style={styles.mutedText}>
                  Số ngày đã chấm: {week.completed_days}/7
                </Text>
                {Number(week.completed_days) < 7 ? (
                  <Text style={styles.mutedText}>
                    Đây là tổng tạm tính; chưa diễn giải mức độ UAS7 cho đến khi
                    đủ 7 ngày.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        {scores && !historyLoading && !historyError ? <Uas7Trend entries={scores} /> : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {readOnly ? "Lịch sử bệnh nhân" : "Lịch sử điểm UAS7"}
          </Text>
          {historyLoading ? (
            <ActivityIndicator
              color={appColors.primary}
              style={styles.loading}
            />
          ) : null}
          {historyError ? (
            <ErrorPanel
              message={historyError}
              onRetry={() => void load(() => true)}
            />
          ) : null}
          {!historyLoading && !historyError && scores?.length === 0 ? (
            <View style={styles.infoPanel}>
              <Text style={styles.panelTitle}>Chưa có điểm UAS7</Text>
              <Text style={styles.mutedText}>
                Máy chủ đã trả về lịch sử rỗng cho bệnh nhân này.
              </Text>
            </View>
          ) : null}
          {!historyLoading &&
            !historyError &&
            scores?.slice(0, historyLimit).map((item) => (
              <RecordRow
                key={`${item.score_date}-${item.medical_record_id}`}
                item={item}
              />
            ))}
              {!historyLoading && !historyError && scores && scores.length > historyLimit ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setHistoryLimit((limit) => limit + 7)}
                  style={styles.secondaryButton}
                >
                  <Text style={styles.secondaryButtonText}>Xem thêm điểm cũ</Text>
                </Pressable>
              ) : null}
        </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export default Uas7Screen;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: appColors.canvas },
  patientSafeArea: { backgroundColor: "#F5F7FB" },
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 30,
    paddingBottom: 44,
  },
  tabs: { flexDirection: "row", gap: 6, marginTop: 16 },
  tab: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: appColors.surface,
    borderWidth: 1,
    borderColor: appColors.border,
  },
  activeTab: {
    backgroundColor: appColors.primary,
    borderColor: appColors.primary,
  },
  tabText: {
    color: appColors.ink,
    fontSize: 15,
    fontFamily: typography.bold,
    textAlign: "center",
  },
  activeText: { color: appColors.surface },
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
  eyebrow: {
    color: appColors.primary,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1,
  },
  title: {
    marginTop: 12,
    color: appColors.ink,
    fontFamily: typography.extraBold,
    fontSize: fontSizes["3xl"],
    lineHeight: 38,
  },
  bodyText: {
    marginTop: 8,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  section: { marginTop: 24 },
  sectionHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  sectionTitle: {
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 19,
  },
  sectionHint: {
    marginTop: 6,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    marginTop: 12,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  field: { marginTop: 20 },
  fieldLabel: {
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 14,
  },
  textInput: {
    minHeight: 48,
    marginTop: 8,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
    color: appColors.ink,
    fontFamily: typography.regular,
    fontSize: 15,
  },
  scoreHint: {
    marginTop: 5,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 13,
  },
  scoreOptions: { gap: 9, marginTop: 13 },
  scoreOption: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  scoreOptionSelected: {
    borderColor: appColors.primary,
    backgroundColor: appColors.primarySoft,
  },
  scoreBadge: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: appColors.canvas,
  },
  scoreBadgeSelected: { backgroundColor: appColors.primary },
  scoreOptionText: { color: appColors.ink, fontSize: 16, fontWeight: "600" },
  scoreOptionTextSelected: { color: appColors.surface },
  scoreChoiceLabel: {
    flex: 1,
    color: appColors.ink,
    fontFamily: typography.medium,
    fontSize: 15,
  },
  scoreChoiceLabelSelected: {
    color: appColors.primaryDark,
    fontFamily: typography.bold,
  },
  scoreRadio: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: appColors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreRadioSelected: { borderColor: appColors.primary },
  scoreRadioCenter: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: appColors.primary,
  },
  helperText: {
    marginTop: 10,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  selectionProgress: {
    marginTop: 18,
    color: appColors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  weekHint: {
    marginTop: 9,
    color: appColors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  noteLabel: { marginTop: 20 },
  noteInput: { minHeight: 88, paddingTop: 12, textAlignVertical: "top" },
  fieldError: { marginTop: 6, color: "#B91C1C", fontSize: 12 },
  errorText: { marginTop: 12, color: "#B91C1C", fontSize: 14, lineHeight: 20 },
  errorPanel: {
    marginTop: 12,
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#F3B7BF",
    backgroundColor: "#FFF5F6",
  },
  retryText: {
    marginTop: 8,
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  primaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    borderRadius: 14,
    backgroundColor: appColors.primary,
  },
  primaryButtonText: {
    color: appColors.surface,
    fontFamily: typography.bold,
    fontSize: 15,
  },
  disabledButton: { opacity: 0.65 },
  secondaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.primary,
    backgroundColor: appColors.surface,
  },
  secondaryButtonText: {
    color: appColors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  loading: { marginVertical: 16 },
  successPanel: {
    marginTop: 15,
    padding: 17,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#A8D9C3",
    backgroundColor: "#F0FBF6",
  },
  successTitle: { color: "#186A48", fontSize: 15, fontWeight: "600" },
  mutedText: {
    marginTop: 7,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  infoPanel: {
    marginTop: 12,
    padding: 17,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  panelTitle: { color: appColors.ink, fontSize: 15, fontWeight: "600" },
  weekResult: { alignItems: "center", paddingTop: 18 },
  weekPeriod: { color: appColors.muted, fontSize: 13, fontWeight: "600" },
  weekScore: { color: appColors.primary, fontSize: 38, fontWeight: "600" },
  weekScale: { color: appColors.muted, fontSize: 13 },
  severity: {
    marginTop: 10,
    color: appColors.ink,
    fontSize: 18,
    fontWeight: "600",
  },
  historyRow: {
    marginTop: 10,
    padding: 16,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  historyHeading: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  historyDate: { color: appColors.ink, fontSize: 14, fontWeight: "600" },
  dailyScore: { color: appColors.primary, fontSize: 14, fontWeight: "600" },
  historyDetail: {
    marginTop: 9,
    color: appColors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  historyNote: {
    marginTop: 8,
    color: appColors.ink,
    fontSize: 13,
    lineHeight: 19,
  },
  recentCard: {
    marginTop: 24,
    padding: 17,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.surface,
  },
  recentTitle: {
    color: appColors.ink,
    fontFamily: typography.bold,
    fontSize: 17,
  },
  recentHint: {
    marginTop: 5,
    color: appColors.muted,
    fontFamily: typography.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  recentDays: { flexDirection: "row", gap: 5, marginTop: 16 },
  recentDay: {
    flex: 1,
    minWidth: 48,
    minHeight: 70,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: appColors.canvas,
  },
  recentDaySelected: { backgroundColor: appColors.primary },
  recentDayLabel: {
    color: appColors.muted,
    fontSize: 12,
    fontFamily: typography.medium,
  },
  recentDayNumber: {
    marginTop: 3,
    color: appColors.ink,
    fontSize: 16,
    fontFamily: typography.bold,
  },
  recentDayState: {
    color: appColors.primary,
    fontSize: 15,
    lineHeight: 17,
    fontFamily: typography.bold,
  },
  recentDayTextSelected: { color: appColors.surface },
});
