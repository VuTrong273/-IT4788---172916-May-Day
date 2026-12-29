import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redirectIfSessionExpired } from '@/features/auth/expired-session';
import { useAuthenticatedSession } from '@/features/auth/use-authenticated-session';
import { notificationsApi, type NotificationEvent } from '@/features/notifications/notifications-api';

export default function NotificationsScreen() {
  const session = useAuthenticatedSession();
  const [events, setEvents] = useState<NotificationEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const result = await notificationsApi.list(session);
      setEvents(result.data);
      setUnread(result.unread_count);
      setError('');
    } catch (reason) {
      if (await redirectIfSessionExpired(reason)) return;
      setError(reason instanceof Error ? reason.message : 'Không tải được thông báo.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function openEvent(event: NotificationEvent) {
    if (!session) return;
    if (!event.read) {
      // Do not hold navigation on the network; the next focus reloads the real state.
      void notificationsApi.read(session, event.event_key).catch(() => undefined);
      setEvents((current) => current.map((item) => item.event_key === event.event_key ? { ...item, read: true } : item));
      setUnread((current) => Math.max(0, current - 1));
    }
    router.push({ pathname: '/medical-records/[id]', params: { id: String(event.medical_record_id) } });
  }

  async function readAll() {
    if (!session) return;
    try {
      await notificationsApi.readAll(session);
      setEvents((current) => current.map((event) => ({ ...event, read: true })));
      setUnread(0);
      setError('');
    } catch (reason) {
      if (await redirectIfSessionExpired(reason)) return;
      setError(reason instanceof Error ? reason.message : 'Không đánh dấu được thông báo.');
    }
  }

  return <SafeAreaView style={styles.screen} edges={['bottom']}>
    <ScrollView contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading && events.length > 0} onRefresh={() => void refresh()} tintColor="#1764C0" />}>
      <View style={styles.heading}>
        <View><Text style={styles.title}>Thông báo</Text><Text style={styles.subtitle}>{unread} chưa đọc</Text></View>
        {unread > 0 ? <Pressable accessibilityRole="button" onPress={() => void readAll()}><Text style={styles.action}>Đánh dấu đã đọc</Text></Pressable> : null}
      </View>
      {loading && !events.length ? <ActivityIndicator style={styles.loading} color="#1764C0" /> : null}
      {error ? <View style={styles.message}><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={() => void refresh()}><Text style={styles.action}>Thử lại</Text></Pressable></View> : null}
      {!loading && !error && events.length === 0 ? <View style={styles.message}><Text style={styles.subtitle}>Hiện chưa có thông báo.</Text></View> : null}
      {events.map((event) => <Pressable key={event.event_key} accessibilityRole="button"
        accessibilityLabel={`${event.read ? '' : 'Chưa đọc. '}${event.title}. ${event.body}`}
        onPress={() => openEvent(event)} style={[styles.item, !event.read && styles.unread]}>
        <View style={styles.itemText}><Text style={styles.itemTitle}>{event.title}</Text><Text style={styles.body}>{event.body}</Text><Text style={styles.date}>{new Date(event.occurred_at).toLocaleDateString('vi-VN')}</Text></View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>)}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { padding: 18, paddingBottom: 40 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18 },
  title: { color: '#173447', fontSize: 24, fontWeight: '600' },
  subtitle: { color: '#667C8C', fontSize: 13, marginTop: 4 },
  action: { color: '#1764C0', fontSize: 13, fontWeight: '600' },
  loading: { marginTop: 30 },
  message: { padding: 18, borderRadius: 14, backgroundColor: '#FFFFFF', gap: 10 },
  error: { color: '#B53445', fontSize: 13 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, padding: 16, borderWidth: 1, borderColor: '#DCE7EF', borderRadius: 14, backgroundColor: '#FFFFFF' },
  unread: { borderColor: '#8DC8E7', backgroundColor: '#EFF8FD' },
  itemText: { flex: 1, gap: 4 },
  itemTitle: { color: '#173447', fontSize: 14, fontWeight: '600' },
  body: { color: '#375468', fontSize: 13 },
  date: { color: '#7A8F9D', fontSize: 12 },
  arrow: { color: '#1764C0', fontSize: 24 },
});
