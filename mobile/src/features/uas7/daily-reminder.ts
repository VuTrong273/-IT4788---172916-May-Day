import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { apiRequest, requireApiCode, type ApiEnvelope } from '@/api/client';
import type { Session } from '@/features/auth/session.shared';

const keyFor = (userId: number) => `mayday.uas7.reminder.${userId}`;
export type ReminderMode = 'push' | 'local' | null;

export async function hasUas7Reminder(userId: number): Promise<ReminderMode> {
  const saved = await Storage.getItem(keyFor(userId));
  return saved ? saved.startsWith('remote:') ? 'push' : 'local' : null;
}

export async function enableUas7Reminder(session: Session): Promise<ReminderMode> {
  const userId = session.user.user_id;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('uas7-daily', {
      name: 'Nhắc chấm UAS7',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return null;
  await disableUas7Reminder(userId, session.token);
  const projectId = Constants.easConfig?.projectId;
  if (projectId) {
    try {
      const expoToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      const response = await apiRequest<ApiEnvelope<unknown>>({
        method: 'post', url: '/push/uas7',
        data: { expo_token: expoToken, timezone_offset_minutes: -new Date().getTimezoneOffset() },
      }, session.token);
      requireApiCode(response, ['1000'], 'POST /push/uas7');
      await Storage.setItem(keyFor(userId), `remote:${expoToken}`);
      return 'push';
    } catch { /* Use a local reminder until remote registration is available. */ }
  }
  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Đến giờ ghi điểm UAS7',
      body: 'Mở May Day để ghi nhận triệu chứng hôm nay.',
      data: { destination: 'uas7' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
      ...(Platform.OS === 'android' ? { channelId: 'uas7-daily' } : {}),
    },
  });
  await Storage.setItem(keyFor(userId), identifier);
  return 'local';
}

export async function disableUas7Reminder(userId: number, accessToken?: string): Promise<void> {
  const key = keyFor(userId);
  const identifier = await Storage.getItem(key);
  if (identifier?.startsWith('remote:')) {
    if (accessToken) {
      await apiRequest({ method: 'delete', url: '/push/uas7', data: { expo_token: identifier.slice(7) }, timeout: 2000 }, accessToken).catch(() => undefined);
    }
  } else if (identifier) await Notifications.cancelScheduledNotificationAsync(identifier);
  await Storage.removeItem(key);
}
