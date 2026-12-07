import type * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { apiRequest, apiUrl, requireApiCode, type ApiEnvelope } from '@/api/client';
import type { Session } from '@/features/auth/session';

export function avatarSource(session: Session, version: number) {
  if (!apiUrl) return undefined;
  return {
    uri: `${apiUrl}/profile/avatar?v=${version}`,
    headers: { Authorization: `Bearer ${session.token}` },
  };
}

export function validateAvatar(asset: ImagePicker.ImagePickerAsset): string | null {
  if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) return 'Ảnh đại diện tối đa 2 MB.';
  if (asset.mimeType && !['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType)) {
    return 'Chọn ảnh JPG, PNG hoặc WebP.';
  }
  return null;
}

export async function uploadAvatar(session: Session, asset: ImagePicker.ImagePickerAsset) {
  const form = new FormData();
  const name = asset.fileName ?? 'avatar.jpg';
  if (Platform.OS === 'web') {
    const file = asset.file ?? await (await fetch(asset.uri)).blob();
    form.append('file', file, name);
  } else {
    form.append('file', { uri: asset.uri, name, type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  }
  const response = await apiRequest<ApiEnvelope<Record<string, never>>>(
    { method: 'post', url: '/profile/avatar', data: form }, session.token,
  );
  requireApiCode(response, ['1000'], 'POST /profile/avatar');
}

export async function removeAvatar(session: Session) {
  const response = await apiRequest<ApiEnvelope<Record<string, never>>>(
    { method: 'delete', url: '/profile/avatar' }, session.token,
  );
  requireApiCode(response, ['1000'], 'DELETE /profile/avatar');
}
