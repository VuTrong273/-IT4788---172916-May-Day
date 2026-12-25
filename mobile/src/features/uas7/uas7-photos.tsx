import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { Session } from "@/features/auth/session";
import { appColors } from "@/constants/app-theme";
import {
  imageAttachmentsApi,
  type ImageAttachment,
} from "@/features/records/image-attachments-api";
import { PhotoPreview } from "@/features/records/photo-preview";

type Preview = { uri: string; width: number; height: number };

function PhotoTile({
  image,
  retry,
  open,
}: {
  image: ImageAttachment;
  retry: () => void;
  open: (photo: Preview) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const uri = image.file_url;
  const date = image.created_at
    ? new Date(image.created_at).toLocaleDateString("vi-VN")
    : "";
  const caption = image.medical_record_id
    ? "Bệnh án #" + image.medical_record_id
    : "Ảnh theo dõi";
  return (
    <View style={s.tile}>
      {failed || !uri ? (
        <View style={s.placeholder}>
          <Text style={s.detail}>Ảnh chưa có</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={s.retry}>
            <Text style={s.retryText}>Tải lại</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xem ảnh ${caption} ${date}`}
          disabled={!preview}
          onPress={() => preview && open(preview)}
        >
          <Image
            source={{ uri }}
            style={s.image}
            onLoad={({ nativeEvent: { source } }) =>
              setPreview({ uri, width: source.width, height: source.height })
            }
            onError={() => setFailed(true)}
          />
        </Pressable>
      )}
      <Text style={s.caption}>{caption}</Text>
      {date ? <Text style={s.detail}>Tải lên {date}</Text> : null}
    </View>
  );
}

export function Uas7Photos({ session }: { session: Session }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <PhotoGallery
      key={attempt}
      session={session}
      retry={() => setAttempt((value) => value + 1)}
    />
  );
}

function PhotoGallery({ session, retry }: { session: Session; retry: () => void }) {
  const [images, setImages] = useState<ImageAttachment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setFailed(false);
      setImages(null);
      imageAttachmentsApi
        .listForUser(session, session.user.user_id)
        .then((items) => {
          if (active) setImages(items);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
      return () => {
        active = false;
      };
    }, [session]),
  );

  if (failed)
    return (
      <View style={s.message}>
        <Text style={s.detail}>Không tải được danh sách ảnh.</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={s.retry}>
          <Text style={s.retryText}>Tải lại</Text>
        </Pressable>
      </View>
    );
  if (!images)
    return <ActivityIndicator color={appColors.primary} style={s.message} />;
  if (!images.length)
    return <Text style={s.message}>Bạn chưa tải ảnh nào lên.</Text>;
  return (
    <View style={s.gallery}>
      {images.map((image) => (
        <PhotoTile
          key={image.id}
          image={image}
          retry={retry}
          open={setPreview}
        />
      ))}
      {preview && (
        <PhotoPreview photo={preview} onClose={() => setPreview(null)} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  gallery: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
    marginTop: 20,
  },
  tile: {
    width: "48%",
    backgroundColor: appColors.surface,
    borderRadius: 16,
    padding: 8,
  },
  image: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: appColors.canvas,
  },
  placeholder: {
    minHeight: 116,
    aspectRatio: 1,
    width: "100%",
    backgroundColor: appColors.canvas,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  retry: {
    minHeight: 46,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: appColors.primary,
    marginTop: 8,
  },
  retryText: { color: appColors.surface, fontSize: 15, fontWeight: "700" },
  caption: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "700",
    color: appColors.ink,
  },
  detail: { fontSize: 13, color: appColors.muted, marginTop: 4 },
  message: {
    marginTop: 24,
    alignItems: "center",
    textAlign: "center",
    color: appColors.muted,
  },
});
