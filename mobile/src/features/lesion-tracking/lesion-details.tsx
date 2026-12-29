import { Accordion, ImageUploader, ImageThumbnail, ScoreSlider, ReviewSection, confirmDiscard } from '@/components/ui/clinical-controls';
import { EventField } from '@/components/ui/event-field';
import { eventIso, localMinute, eventTimeError } from '../event-time';
import { canAccess } from "@/features/auth/permissions";
import { useCallback, useEffect, useState } from "react";
import type * as ImagePicker from "expo-image-picker";
import {
  ActivityIndicator,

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
  canEdit, onset, onDirty,
}: {
  session: Session;
  episodeId: string;
  canEdit: boolean; onset?:string|null; onDirty:(dirty:boolean)=>void;
}) {
  const [locations, setLocations] = useState<LesionLocation[]>([]);
  const [photos, setPhotos] = useState<LesionPhoto[]>([]);
  const [bodyPart, setBodyPart] = useState("");
  const [editingLocation, setEditingLocation] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [group,setGroup]=useState<Milestone|'all'|null>('all');
  const [step,setStep]=useState(0);
  const [returning,setReturning]=useState(false);
  const [taken,setTaken]=useState(()=>localMinute());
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

  const location=locations.find(l=>l.location_id===locationId);
  const earliest=[onset,location?.occurred_at].filter((d):d is string=>!!d).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
  const timeError=editingPhoto?null:eventTimeError(taken,earliest);
  const latest=photos.at(-1);
  const dirty=Boolean(busy || bodyPart || step || editingLocation);
  useEffect(()=>{onDirty(dirty)},[dirty,onDirty]);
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
      setTaken(localMinute());
      setStep(1);
      setReturning(false);
      setPendingImage(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không chọn được ảnh tổn thương.");
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto() {
    const invalid=editingPhoto?null:eventTimeError(taken,earliest);
    if (invalid) throw new Error(invalid);
    const values: Record<string, number | null> = {};
    for (const [key, value] of Object.entries(scores)) {
      if (
        value !== "" &&
        (!/^\d+$/.test(value) ||
          !Number.isSafeInteger(Number(value)) || Number(value)>2147483647 ||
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
        const asset = selectedAsset;
        if(!asset)throw new Error('Vui lòng thêm ảnh.');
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
        taken_at: eventIso(taken,earliest),
      });
      setPendingImage(null);
      setSelectedAsset(null);
    }
    resetPhoto();
  }
  function resetPhoto(){
    setStep(0);setReturning(false);setEditingPhoto(null);setPendingImage(null);setSelectedAsset(null);setLocationId(null);setError(null);
    setScores({
      itch_score: "",
      pain_score: "",
      burn_score: "",
      hives_count: "",
    });
  }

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
      {error && !step ? button("Thử tải lại", () => void run(async()=>{})) : null}
      {latest && !step && <View style={styles.item}>
        {latest.attachment.file_url && <ImageThumbnail label="ảnh gần nhất" uri={latest.attachment.file_url}/>}
        <Text style={styles.title}>Lần gần nhất · {new Date(latest.taken_at??latest.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</Text>
        <Text>{photos.length} ảnh · Ngứa {latest.itch_score??'—'}/10 · Đau {latest.pain_score??'—'}/10</Text>
      </View>}
      {!step && <Accordion title="Vị trí tổn thương" icon="patients" summary={locations.length?locations.map(l=>l.body_part).join(', '):'Chưa ghi nhận vị trí'}>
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
      </Accordion>}
      {!step && <>
        <Text style={styles.title}>Hình ảnh theo mốc</Text>
        <Text style={styles.meta}>Ảnh toàn đợt không gắn với một vị trí cụ thể.</Text>
        {(['all','start','peak','normal'] as const).map(key=>{
          const items=photos.filter(p=>key==='all'?p.location_id==null:p.milestone===key);
          return <Accordion key={key} title={key==='all'?'Toàn đợt':milestones[key]} summary={items.length?items.length+' ảnh':'Chưa có ảnh'}
            icon="gallery" thumbnail={items.at(-1)?.attachment.file_url} expanded={group===key} toggle={()=>setGroup(group===key?null:key)}>
      {items.map((photo) => (
        <View key={photo.photo_id} style={styles.item}>
          <Text style={styles.title}>
            {milestones[photo.milestone]} ·{" "}
            {locations.find(
              (location) => location.location_id === photo.location_id,
            )?.body_part ?? "Toàn đợt"}
          </Text>
          <Text>
            {new Date(photo.taken_at ?? photo.created_at).toLocaleString(
              "vi-VN",{timeZone:"Asia/Ho_Chi_Minh"},
            )}
          </Text>
          {photo.attachment.file_url ? (
            <ImageThumbnail label={milestones[photo.milestone]} uri={photo.attachment.file_url}/>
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
                    setEditingPhoto(photo.photo_id);setStep(2);setLocationId(photo.location_id);setReturning(false);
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

            {canEdit && canAccess(session,'POST','/lesion-photos') && canAccess(session,'POST','/image-attachments/upload') &&
              <ImageUploader busy={busy} onPick={source=>{setMilestone(key==='all'?'start':key);setLocationId(null);void selectPhoto(source)}}/>}
          </Accordion>
        })}
        {confirmation ? button("Hủy xóa", () => setConfirmation(null)) : null}
        {photos.length>0 && <Accordion title="Lịch sử diễn biến" icon="tracking" summary={photos.length+' ghi nhận'}>
          {[...photos].reverse().map(p=><View key={p.photo_id} style={styles.item}><Text style={styles.title}>{milestones[p.milestone]} · {locations.find(l=>l.location_id===p.location_id)?.body_part??'Toàn đợt'}</Text>
          <Text style={styles.meta}>{new Date(p.taken_at??p.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</Text>
          <Text>Ngứa {p.itch_score??'—'}/10 · Đau {p.pain_score??'—'}/10</Text></View>)}
        </Accordion>}
      </>}
      {!!step && canEdit && <View style={styles.item}>
        <Text style={styles.title}>{editingPhoto?'Chỉnh sửa mốc ảnh':'Ghi nhận diễn biến'} · Bước {editingPhoto?step-1:step}/{editingPhoto?2:3}</Text>
        <View style={{height:5,backgroundColor:appColors.border,borderRadius:4}}><View style={{height:5,borderRadius:4,backgroundColor:appColors.primary,width:editingPhoto?(step===2?'50%':'100%'):step===1?'33%':step===2?'67%':'100%'}}/></View>
        {selectedAsset && <ImageThumbnail uri={selectedAsset.uri} label="ảnh tổn thương" remove={busy?undefined:()=>confirmDiscard(resetPhoto)}/>}
        {step===1 && <>
          <EventField label="Ngày ghi nhận" value={taken} minimum={earliest} onChange={setTaken}/>
          {timeError && <Text style={styles.error}>{timeError}</Text>}
          <Text style={styles.title}>Vị trí tổn thương</Text>
          {button(locationId===null?'✓ Toàn đợt':'Toàn đợt',()=>setLocationId(null))}
          {locations.map(l=>button((locationId===l.location_id?'✓ ':'')+l.body_part,()=>setLocationId(l.location_id),l.location_id))}
        </>}
        {step===2 && <>
          <Text style={styles.title}>Mốc diễn biến</Text>
          {(Object.keys(milestones) as Milestone[]).map(k=>button((milestone===k?'✓ ':'')+milestones[k],()=>setMilestone(k),k))}
          {([['itch_score','Mức ngứa (0–10)'],['pain_score','Mức đau (0–10)'],['burn_score','Mức rát (0–10)']] as const).map(([key,label])=>
            <ScoreSlider key={key} label={label} value={scores[key]} onChange={v=>setScores(old=>({...old,[key]:v}))}/>)}
          <Text>Số sẩn phù</Text>
          <TextInput accessibilityLabel="Số sẩn phù" keyboardType="number-pad" style={styles.input} value={scores.hives_count} onChangeText={v=>setScores(old=>({...old,hives_count:v}))}/>
          {scores.hives_count!=='' && (!/^\d+$/.test(scores.hives_count)||Number(scores.hives_count)>2147483647) && <Text style={styles.error}>Số sẩn phù phải là số nguyên không âm hợp lệ.</Text>}
        </>}
        {step===3 && <>
          <Text style={styles.title}>Xác nhận thông tin</Text>
          {!editingPhoto && <ReviewSection title="Thông tin ghi nhận" value={taken.replace('T',' ')+' · '+(location?.body_part??'Toàn đợt')} edit={busy?undefined:()=>{setReturning(true);setStep(1)}}/>}
          <ReviewSection title={milestones[milestone]} value={'Ngứa: '+(scores.itch_score||'—')+'/10 · Đau: '+(scores.pain_score||'—')+'/10 · Rát: '+(scores.burn_score||'—')+'/10 · Số sẩn phù: '+(scores.hives_count||'—')} edit={busy?undefined:()=>{setReturning(true);setStep(2)}}/>
        </>}
        {busy && <ActivityIndicator color={appColors.primary}/>}
        {step===3 ? button(busy?'Đang lưu…':pendingImage?'Thử gắn lại ảnh đã tải':'Lưu ghi nhận',()=>void run(savePhoto)) :
          button(returning||step===2?'Xác nhận':'Tiếp tục',()=>{
            if(step===1 && timeError)return;
            if(step===2 && scores.hives_count!=='' && (!/^\d+$/.test(scores.hives_count)||Number(scores.hives_count)>2147483647))return;
            setStep(returning?3:step+1);setReturning(false)
          })}
        {step>(editingPhoto?2:1) && button('Quay lại',()=>{setStep(step-1);setReturning(false)})}
        {button('Hủy',()=>confirmDiscard(resetPhoto))}
      </View>}
      {!canEdit && <Text>Chỉ xem dữ liệu theo dõi.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  meta:{fontSize:13,color:appColors.muted},
  container: { marginTop: 8, gap: 12 },
  title: { color: appColors.ink, fontWeight: "700", fontSize: 16 },
  item: {
    borderTopWidth: 1,
    borderColor: appColors.border,
    paddingTop: 12,
    gap: 8,
  },
  button: { backgroundColor:appColors.primarySoft,borderRadius:12,alignItems:"center",justifyContent:"center",padding: 10, minHeight: 48 },
  locationActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  locationForm: { gap: 10 },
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
  action: { color: appColors.primary, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: appColors.border,
    fontSize:16,borderRadius: 12,
    minHeight: 48,
    padding: 10,
    color: appColors.ink,
  },
  image: { width: "100%", height: 220, resizeMode: "contain" },
  error: { color: "#b91c1c" },
});
