import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  clearTeacherSession, getTeacherSession, loginTeacher, logoutTeacher,
  saveTeacherSession, teacherRequest, type TeacherSession,
} from './teacher-api';

type RecordItem = Record<string, unknown>;
type RecordPage = { content?: RecordItem[]; items?: RecordItem[]; totalElements?: number; total_items?: number };

export function TeacherPage() {
  const [session, setSession] = useState<TeacherSession | null>(getTeacherSession);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [patientProfile, setPatientProfile] = useState<Record<string, unknown> | null>(null);
  const [records, setRecords] = useState<RecordPage | null>(null);
  const [history, setHistory] = useState<RecordItem[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void teacherRequest<Record<string, unknown>>('/profile/person', {}, session.accessToken)
      .then((value) => { if (active) setProfile(value); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ.'); });
    if (session.user.role_name === 'benh_nhan') {
      void teacherRequest<Record<string, unknown>>('/profile/patient', {}, session.accessToken)
        .then((value) => { if (active) setPatientProfile(value); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được hồ sơ bệnh nhân.'); });
    }
    if (session.user.role_name === 'admin' || session.user.role_name === 'bac_si') {
      void teacherRequest<RecordPage>('/medical-records?page=1&size=20', {}, session.accessToken)
        .then((value) => { if (active) setRecords(value); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được bệnh án.'); });
    }
    if (session.user.role_name === 'benh_nhan') {
      void teacherRequest<RecordItem[]>(`/patients/${session.user.person_id}/medical-records/history`, {}, session.accessToken)
        .then((value) => { if (active) setHistory(value); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Không tải được lịch sử khám.'); });
    }
    return () => { active = false; };
  }, [session]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const next = await loginTeacher(identifier.trim(), password);
      saveTeacherSession(next);
      setSession(next);
      setPassword('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không đăng nhập được API thầy.');
    } finally { setBusy(false); }
  }

  async function signOut() {
    const current = session;
    clearTeacherSession();
    setSession(null);
    setProfile(null);
    setPatientProfile(null);
    setRecords(null);
    setHistory(null);
    if (current) await logoutTeacher(current).catch(() => undefined);
  }

  return <main style={{ maxWidth: 900, margin: '32px auto', padding: 24 }}>
    <p><Link to="/login">← Không gian backend của tôi</Link></p>
    <h1>Backend thầy</h1>
    <p>Dữ liệu và phiên đăng nhập ở đây độc lập với backend May Day của bạn.</p>
    {error && <p role="alert" style={{ color: '#a72020' }}>{error}</p>}
    {!session ? <form onSubmit={signIn} style={{ display: 'grid', gap: 12, maxWidth: 400 }}>
      <label>Tài khoản hoặc số điện thoại<input value={identifier} onChange={event => setIdentifier(event.target.value)} required autoComplete="username" /></label>
      <label>Mật khẩu<input type="password" value={password} onChange={event => setPassword(event.target.value)} required autoComplete="current-password" /></label>
      <button type="submit" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập backend thầy'}</button>
    </form> : <>
      <p><strong>{session.user.full_name}</strong> · {session.user.role_name} · {session.user.phone_number}</p>
      <p role="status">Đã kết nối backend thầy. Dữ liệu bên dưới được tải từ server thầy.</p>
      <button type="button" onClick={signOut}>Đăng xuất backend thầy</button>
      <section><h2>Hồ sơ</h2>{profile ? <dl>
        {Object.entries(profile).filter(([, value]) => value !== null && typeof value !== 'object').map(([key, value]) => <div key={key} style={{ display: 'flex', gap: 12, padding: 5 }}><dt style={{ minWidth: 220 }}>{key}</dt><dd>{String(value)}</dd></div>)}
      </dl> : 'Đang tải…'}</section>
      {patientProfile && <section><h2>Thông tin bệnh nhân</h2><dl>
        {Object.entries(patientProfile).filter(([, value]) => value !== null && typeof value !== 'object').map(([key, value]) => <div key={key} style={{ display: 'flex', gap: 12, padding: 5 }}><dt style={{ minWidth: 220 }}>{key}</dt><dd>{String(value)}</dd></div>)}
      </dl></section>}
      {(session.user.role_name === 'admin' || session.user.role_name === 'bac_si') && <section>
        <h2>Bệnh án</h2>
        <p>Tổng: {records?.totalElements ?? records?.total_items ?? '…'}</p>
        <ul>{(records?.content ?? records?.items ?? []).map((record, index) => <li key={String(record.record_id ?? index)}>
          #{String(record.record_id ?? index + 1)} · {String(record.full_name ?? '')} · {String(record.status ?? '')}
        </li>)}</ul>
        {records && (records.content ?? records.items ?? []).length === 0 && <p>Backend thầy chưa có bệnh án.</p>}
      </section>}
      {session.user.role_name === 'benh_nhan' && <section><h2>Lịch sử khám</h2>
        <ul>{(history ?? []).map((item, index) => <li key={String(item.exam_id ?? index)}>
          Bệnh án #{String(item.record_id ?? '')} · Lần khám {String(item.visit_number ?? '')} · {String(item.exam_date ?? '')}
        </li>)}</ul>
        {history?.length === 0 && <p>Backend thầy chưa có lịch sử khám cho tài khoản này.</p>}
      </section>}
      <p>Các chức năng chỉ có ở backend của bạn vẫn nằm trong không gian backend của bạn.</p>
    </>}
  </main>;
}
