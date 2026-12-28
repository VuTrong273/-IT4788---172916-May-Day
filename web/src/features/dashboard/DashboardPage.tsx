import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { canOpenPage, navigationItems } from '@/components/layout/navigation';
import { useApi, message } from '@/features/operations/api';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/features/auth/auth-context';
import { roleFromId } from '@/features/auth/auth-types';
import { listMedicalRecords, type MedicalRecord } from '@/features/medical-records/medical-records-api';

import { ActivityChart, Sparkline, activityWindow } from './ActivityChart';
import './dashboard.css';

const date = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });
const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

function RecordPreview({ record }: { record: MedicalRecord }) {
  const created = new Date(record.created_at);
  return <Link className="record-preview" to={`/app/records/${record.medical_record_id}`}>
    <time dateTime={record.created_at} title={`Ngày tạo · ${created.toLocaleString('vi-VN')}`}><b>{time.format(created)}</b><small>{date.format(created)}</small></time>
    <span className="queue-name"><strong>Bệnh án #{record.medical_record_id}</strong>
      <small>Bệnh nhân #{record.patient_id}</small></span>
    <Icon name="chevron" size={14} />
  </Link>;
}

function RecordRows({ rows, table = false }: { rows?: MedicalRecord[]; table?: boolean }) {
  if (!rows) return <div className="table-loading" role="status" aria-label="Đang tải hồ sơ"><span /><span /><span /></div>;
  if (!rows.length) return <EmptyState icon="records" title="Không có hồ sơ" description="Chưa có bệnh án trong nhóm này." />;
  if (!table) return <div className="timeline">{rows.slice(0, 5).map(record =>
    <RecordPreview key={record.medical_record_id} record={record} />)}</div>;
  return <div className="overview-table" tabIndex={0} role="region" aria-label="Hồ sơ đang khám">
    <table>
      <thead><tr><th>Bệnh án</th><th>Bệnh nhân</th><th>Mẫu phiếu</th><th>Ngày tạo</th><th>Trạng thái</th></tr></thead>
      <tbody>{rows.slice(0, 5).map(record => <tr key={record.medical_record_id}>
        <td><Link to={`/app/records/${record.medical_record_id}`} aria-label={`Mở bệnh án ${record.medical_record_id}`}>
          <Icon name="records" size={16} /> #{record.medical_record_id}
        </Link></td>
        <td>BN #{record.patient_id}</td><td>{record.template_id}</td>
        <td>{new Date(record.created_at).toLocaleDateString('vi-VN')}</td>
        <td><StatusBadge status={record.status} /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

const queues = [
  { status: 'pending', label: 'Chờ tiếp nhận', icon: 'clock', tone: 'pending' },
  { status: 'in_progress', label: 'Đang khám', icon: 'activity', tone: 'progress' },
  { status: 'completed', label: 'Đã hoàn tất', icon: 'check', tone: 'success' },
] as const;

type Snapshot = Awaited<ReturnType<typeof listMedicalRecords>>[];

export function DashboardPage() {
  const { session, can } = useAuth();
  const api = useApi();
  const admin = session && roleFromId(session.user) === 'admin';
  const records = canOpenPage('/app/records', can);
  const users = admin && canOpenPage('/app/users', can);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [accounts, setAccounts] = useState<number>();
  const [error, setError] = useState('');
  const [userError, setUserError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const { signal } = controller;
    setError('');
    setUserError('');
    setSnapshot(undefined);
    setAccounts(undefined);
    if (records) {
      Promise.all(queues.map(({ status }) =>
        listMedicalRecords(session, { signal, status, limit: 30 })
      )).then(data => {
        if (!signal.aborted) setSnapshot(data);
      }).catch(reason => {
        if (!signal.aborted) setError(message(reason));
      });
    }
    if (users) {
      api('/admin/users?page=1&limit=1', 'GET', undefined, signal).then(result => {
        if (signal.aborted) return;
        if (typeof result.total === 'number') setAccounts(result.total);
        else setUserError('Chưa có tổng số tài khoản.');
      }).catch(reason => {
        if (!signal.aborted) setUserError(message(reason));
      });
    }
    return () => controller.abort();
  }, [session, records, users, revision, api]);

  const loading = (records && !snapshot && !error) || (users && accounts === undefined && !userError);
  const shortcuts = navigationItems.filter(item =>
    item.path !== '/app' && item.path !== '/app/records' && canOpenPage(item.path, can));
  if (canOpenPage('/app/profile', can) && shortcuts.length < 4) {
    shortcuts.push({ path: '/app/profile', icon: 'user', label: 'Hồ sơ cá nhân' });
  }

  const metrics = records ? queues.map((queue, index) => ({
    ...queue, value: snapshot?.[index].total, path: '/app/records?status=' + queue.status, failed: !!error,
  })) : [];
  const total = snapshot?.reduce((sum, group) => sum + group.total, 0);
  const extra = users ? {
    label: 'Tổng tài khoản', icon: 'users' as const, tone: 'total', value: accounts,
    path: '/app/users', failed: !!userError,
  } : records ? {
    label: 'Tổng bệnh án', icon: 'records' as const, tone: 'total', value: total,
    path: '/app/records', failed: !!error,
  } : null;

  const sample = snapshot?.flatMap(group => group.data) ?? [];
  const end = sample.reduce((latest, row) => Math.max(latest, Date.parse(row.created_at)), 0);
  const incomplete = snapshot?.some(group => group.total > group.data.length);
  const [days, setDays] = useState(7);
  const series = activityWindow(sample, end, days);
  const allLink = (index: number) => <Link className="panel-link" to={metrics[index].path}>
    Xem tất cả <Icon name="arrow" size={14} />
  </Link>;

  return <div className="overview">
    <PageHeader title={`Xin chào, ${admin ? '' : 'BS. '}${session?.user.full_name ?? ''}`}
      description={admin ? 'Tổng quan vận hành và quản lý hệ thống' : 'Tổng quan công việc khám và điều trị'}
      actions={<div className="overview-tools">
        <span><Icon name="calendar" size={16} />{new Date().toLocaleDateString('vi-VN', {weekday:'long', day:'numeric', month:'long', year:'numeric'})}</span>
        {(records || users) && <Button variant="secondary" disabled={!!loading} aria-label="Làm mới" title="Làm mới"
          icon={<Icon name="refresh" size={16} />} onClick={refresh}><span className="sr-only">Làm mới</span></Button>}
      </div>} />
    {records && error && <div role="alert" className="form-alert page-alert">Bệnh án · {error}</div>}
    {users && userError && <div role="alert" className="form-alert page-alert">Tài khoản · {userError}</div>}
    {(records || users) && <div className="metrics" aria-live="polite">
      {[...metrics, ...(extra ? [extra] : [])].map((card, index) => {
        const account = card.path === '/app/users';
        const points = series.map(point => metrics[index] ? point.counts[metrics[index].status] : point.total);
        return <Link className={`metric tone-${card.tone}`} key={card.path} to={card.path}
          title={account || !snapshot || !end ? card.label :
            `${card.label} · Số hồ sơ theo ngày tạo (${days} ngày, tối đa 30 hồ sơ mỗi trạng thái)`}>
          <span className="metric-icon"><Icon name={card.icon} size={23} /></span>
          <span className="metric-copy">{card.label}
            <strong>{card.failed ? '—' : card.value?.toLocaleString('vi-VN') ?? <span className="value-skeleton" />}</strong>
          </span>
          {account ? <span className="account-link">Quản lý tài khoản <Icon name="arrow" size={15} /></span>
            : snapshot && end > 0 && <Sparkline values={points} />}
        </Link>;
      })}
    </div>}
    <div className="overview-grid">
      {records && !error && <>
        <Panel className="waiting" title="Chờ tiếp nhận" action={allLink(0)}>
          <RecordRows rows={snapshot?.[0].data} />
        </Panel>
        <Panel className="activity" title="Bệnh án mới tạo" action={
          <select aria-label="Khoảng thời gian biểu đồ" value={days} onChange={event => setDays(Number(event.target.value))}>
            <option value="7">7 ngày</option><option value="14">14 ngày</option>
          </select>}>
          {!snapshot ? <RecordRows /> : end > 0 ?
            <ActivityChart series={series} incomplete={!!incomplete} /> :
            <EmptyState icon="chart" title="Chưa có dữ liệu" description="Biểu đồ sẽ hiển thị khi có bệnh án." />}
        </Panel>
      </>}
      {shortcuts.length > 0 && <Panel className="quick-links" title="Thao tác nhanh">
        <div>{shortcuts.map(item => <Link className="shortcut" key={item.path} to={item.path}>
          <span><Icon name={item.icon} size={18} /></span>
          <strong>{item.label}</strong><Icon name="chevron" size={14} />
        </Link>)}</div>
      </Panel>}
      {records && !error && <>
        <Panel className="ongoing" title="Bệnh án đang khám" action={allLink(1)}>
          <RecordRows rows={snapshot?.[1].data} table />
        </Panel>
        <Panel className="completed" title="Đã hoàn tất" action={allLink(2)}>
          <RecordRows rows={snapshot?.[2].data} />
        </Panel>
      </>}
      {!records && !shortcuts.length && <p>Chưa có chức năng được cấp quyền. Vui lòng liên hệ quản trị viên.</p>}
    </div>
  </div>;
}
