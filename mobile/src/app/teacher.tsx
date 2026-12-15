import { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  clearTeacherSession, getTeacherSession, loginTeacher, logoutTeacher,
  saveTeacherSession, teacherRequest, type TeacherSession,
} from '@/features/teacher/teacher-api';

type RecordItem = Record<string, unknown>;
type RecordPage = { content?: RecordItem[]; items?: RecordItem[]; totalElements?: number; total_items?: number };

export default function TeacherScreen() {
  const [session, setSession] = useState<TeacherSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [patientProfile, setPatientProfile] = useState<Record<string, unknown> | null>(null);
  const [records, setRecords] = useState<RecordPage | null>(null);
  const [history, setHistory] = useState<RecordItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getTeacherSession().then(value => { if (active) setSession(value); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!session) return;
    let active = true;
    void teacherRequest<Record<string, unknown>>('/profile/person', {}, session.accessToken)
      .then(value => { if (active) setProfile(value); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ.'); });
    if (session.user.role_name === 'benh_nhan') {
      void teacherRequest<Record<string, unknown>>('/profile/patient', {}, session.accessToken)
        .then(value => { if (active) setPatientProfile(value); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ bệnh nhân.'); });
    }
    if (session.user.role_name === 'admin' || session.user.role_name === 'bac_si') {
      void teacherRequest<RecordPage>('/medical-records?page=1&size=20', {}, session.accessToken)
        .then(value => { if (active) setRecords(value); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được bệnh án.'); });
    }
    if (session.user.role_name === 'benh_nhan') {
      void teacherRequest<RecordItem[]>(`/patients/${session.user.person_id}/medical-records/history`, {}, session.accessToken)
        .then(value => { if (active) setHistory(value); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được lịch sử khám.'); });
    }
    return () => { active = false; };
  }, [session]);

  async function signIn() {
    setLoading(true); setError('');
    try {
      const next = await loginTeacher(identifier.trim(), password);
      await saveTeacherSession(next);
      setSession(next);
      setPassword('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không đăng nhập được API thầy.'); }
    finally { setLoading(false); }
  }

  async function signOut() {
    const current = session;
    await clearTeacherSession();
    setSession(null); setProfile(null); setPatientProfile(null); setRecords(null); setHistory(null);
    if (current) await logoutTeacher(current).catch(() => undefined);
  }

  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f8fd' }}>
    <Stack.Screen options={{ title: 'Backend thầy' }} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Pressable onPress={() => router.replace('/login')}><Text style={{ color: '#1675b8' }}>← Backend của tôi</Text></Pressable>
      <Text style={{ fontSize: 26, fontWeight: '700' }}>Backend thầy</Text>
      <Text>Dữ liệu và tài khoản ở đây độc lập với backend May Day của bạn.</Text>
      {error ? <Text style={{ color: '#aa2222' }}>{error}</Text> : null}
      {loading ? <ActivityIndicator /> : !session ? <View style={{ gap: 12 }}>
        <TextInput placeholder="Tài khoản hoặc số điện thoại" value={identifier} onChangeText={setIdentifier} autoCapitalize="none" style={{ backgroundColor: 'white', padding: 12, borderRadius: 8 }} />
        <TextInput placeholder="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry style={{ backgroundColor: 'white', padding: 12, borderRadius: 8 }} />
        <Pressable onPress={signIn} style={{ backgroundColor: '#168acb', padding: 14, borderRadius: 8 }}><Text style={{ color: 'white', textAlign: 'center' }}>Đăng nhập backend thầy</Text></Pressable>
      </View> : <View style={{ gap: 14 }}>
        <Text style={{ fontWeight: '700' }}>{session.user.full_name} · {session.user.role_name}</Text>
        <Text>Đã kết nối backend thầy. Dữ liệu bên dưới được tải từ server thầy.</Text>
        <Pressable onPress={signOut}><Text style={{ color: '#1675b8' }}>Đăng xuất backend thầy</Text></Pressable>
        <Text style={{ fontSize: 19, fontWeight: '700' }}>Hồ sơ</Text>
        {profile ? Object.entries(profile).filter(([, value]) => value !== null && typeof value !== 'object').map(([key, value]) =>
          <Text key={key}>{key}: {String(value)}</Text>) : <Text>Đang tải…</Text>}
        {patientProfile && <>
          <Text style={{ fontSize: 19, fontWeight: '700' }}>Thông tin bệnh nhân</Text>
          {Object.entries(patientProfile).filter(([, value]) => value !== null && typeof value !== 'object').map(([key, value]) =>
            <Text key={key}>{key}: {String(value)}</Text>)}
        </>}
        {(session.user.role_name === 'admin' || session.user.role_name === 'bac_si') && <>
          <Text style={{ fontSize: 19, fontWeight: '700' }}>Bệnh án ({records?.totalElements ?? records?.total_items ?? '…'})</Text>
          {(records?.content ?? records?.items ?? []).map((record, index) => <Text key={String(record.record_id ?? index)}>
            #{String(record.record_id ?? index + 1)} · {String(record.full_name ?? '')} · {String(record.status ?? '')}
          </Text>)}
          {records && (records.content ?? records.items ?? []).length === 0 && <Text>Backend thầy chưa có bệnh án.</Text>}
        </>}
        {session.user.role_name === 'benh_nhan' && <>
          <Text style={{ fontSize: 19, fontWeight: '700' }}>Lịch sử khám</Text>
          {(history ?? []).map((item, index) => <Text key={String(item.exam_id ?? index)}>
            Bệnh án #{String(item.record_id ?? '')} · Lần khám {String(item.visit_number ?? '')} · {String(item.exam_date ?? '')}
          </Text>)}
          {history?.length === 0 && <Text>Backend thầy chưa có lịch sử khám cho tài khoản này.</Text>}
        </>}
      </View>}
    </ScrollView>
  </SafeAreaView>;
}
