import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { DataTable, type DataColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName } from '@/components/ui/icon';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/features/auth/auth-context';
import { roleFromId } from '@/features/auth/auth-types';
import { listMedicalRecords, type MedicalRecord, type RecordStatus } from './medical-records-api';

const tabs: { icon: IconName; label: string; value: RecordStatus | 'all' }[] = [
  { icon: 'records', label: 'Tất cả', value: 'all' },
  { icon: 'clock', label: 'Chờ tiếp nhận', value: 'pending' },
  { icon: 'activity', label: 'Đang khám', value: 'in_progress' },
  { icon: 'check', label: 'Đã hoàn tất', value: 'completed' },
];

export function RecordsPage() {
  const { session } = useAuth();
  const isDoctor = !!session && roleFromId(session.user) === 'doctor';
  const pageRef = useRef<HTMLDivElement>(null);
  const [fittedPageSize, setFittedPageSize] = useState(5);
  const [searchParams, setSearchParams] = useSearchParams();
  const statusValue = searchParams.get('status');
  const status: RecordStatus | 'all' = ['pending', 'in_progress', 'completed'].includes(statusValue ?? '') ? statusValue as RecordStatus : 'all';
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const pageSize = isDoctor ? fittedPageSize : 20;

  useLayoutEffect(() => {
    const pageElement = pageRef.current;
    if (!isDoctor || !pageElement) return;
    const measure = () => {
      if (window.matchMedia('(max-width: 1100px), (max-height: 720px)').matches) {
        setFittedPageSize(10);
        return;
      }
      const header = pageElement.querySelector<HTMLElement>('.page-header');
      const panelHeading = pageElement.querySelector<HTMLElement>('.records-panel-heading');
      const toolbar = pageElement.querySelector<HTMLElement>('.record-filters');
      const tableHeading = pageElement.querySelector<HTMLElement>('.data-table thead');
      const footer = pageElement.querySelector<HTMLElement>('.table-footer');
      const height = (element: HTMLElement | null, fallback: number) => element?.getBoundingClientRect().height ?? fallback;
      const available = pageElement.clientHeight - height(header, 68) - height(panelHeading, 62)
        - height(toolbar, 86) - height(tableHeading, 44) - height(footer, 54) - 32;
      setFittedPageSize(Math.max(3, Math.min(12, Math.floor(available / 76))));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(pageElement);
    measure();
    return () => observer.disconnect();
  }, [isDoctor]);

  const [counts, setCounts] = useState<Partial<Record<RecordStatus, number>>>({});
  const [revision, setRevision] = useState(0);
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      const result = await listMedicalRecords(session, { signal: controller.signal, page, limit: pageSize, status: status === 'all' ? undefined : status });
      if (controller.signal.aborted) return;
      const last = Math.max(1, Math.ceil(result.total / pageSize));
      if (page > last) {
        setPage(last);
        return;
      }
      setRecords(result.data);
      setTotal(result.total);
      if (status !== 'all') setCounts(previous => ({ ...previous, [status]: result.total }));
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : 'Không tải được danh sách bệnh án.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [session, page, status, pageSize]);

  // The selected list already returns its total. Read the other totals only on entry or refresh.
  const initialFilter = useRef(status);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    for (const { value } of tabs) {
      if (value === 'all' || value === initialFilter.current) continue;
      listMedicalRecords(session, { status: value, limit: 1, signal: controller.signal })
        .then(result => {
          if (!controller.signal.aborted) setCounts(previous => ({ ...previous, [value]: result.total }));
        })
        .catch(() => { /* Missing totals stay unavailable without blocking the list. */ });
    }
    return () => controller.abort();
  }, [session, revision]);
  function refresh() {
    initialFilter.current = status;
    setCounts({});
    setRevision(value => value + 1);
    void load();
  }
  const allCount = Object.keys(counts).length === 3
    ? Object.values(counts).reduce((sum, count) => sum + count, 0)
    : undefined;

  useEffect(() => { void load(); return () => request.current?.abort(); }, [load]);
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !target.closest('input, textarea, select, [contenteditable="true"]')) { event.preventDefault(); searchRef.current?.focus(); }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const visibleRecords = useMemo(() => records.filter((record) => {
    const query = search.trim().toLowerCase();
    return !query || String(record.medical_record_id).includes(query) || String(record.patient_id).includes(query) || record.template_id.toLowerCase().includes(query);
  }), [records, search]);

  const columns: DataColumn<MedicalRecord>[] = [
    { key: 'record', header: 'BỆNH ÁN', render: (record) => <Link className="records-record-link" to={`/app/records/${record.medical_record_id}`}><span className="records-file-icon"><Icon name="records" size={19} /></span><span><strong>#{record.medical_record_id}</strong><small>Mã bệnh án</small></span></Link> },
    { key: 'patient', header: 'BỆNH NHÂN', render: (record) => <span className="records-patient-cell"><span className="records-patient-avatar"><Icon name="user" size={15} /></span><span><strong>Bệnh nhân #{record.patient_id}</strong></span></span> },
    { key: 'template', header: 'MẪU PHIẾU', render: (record) => <span className="template-chip">{record.template_id}</span> },
    { key: 'created', header: 'NGÀY TẠO', render: (record) => <span className="records-date"><strong>{new Date(record.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}</strong><small>{new Date(record.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small></span> },
    { key: 'status', header: 'TRẠNG THÁI', render: (record) => <StatusBadge status={record.status} /> },
    { key: 'action', header: '', className: 'data-table__action', render: (record) => <Link className="records-open" aria-label={`Mở bệnh án ${record.medical_record_id}`} to={`/app/records/${record.medical_record_id}`}>Xem hồ sơ<Icon name="arrow" size={15} /></Link> },
  ];

  function chooseStatus(value: RecordStatus | 'all') {
    setPage(1);
    setSearch('');
    setSearchParams(value === 'all' ? {} : { status: value });
  }

  const maxPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="records-page" ref={pageRef}>
      <PageHeader icon="records" eyebrow="QUẢN LÝ KHÁM BỆNH" title="Bệnh án" description="Tra cứu hồ sơ và theo dõi tiến trình khám bệnh." actions={<Button variant="secondary" disabled={loading} icon={<Icon name="refresh" size={16} />} onClick={refresh}>{loading ? 'Đang tải…' : 'Làm mới'}</Button>} />
      <div className="record-filters" role="group" aria-label="Lọc theo trạng thái">
        {tabs.map(tab => {
          const selected = status === tab.value;
          const count = selected ? (loading || error ? undefined : total) :
            tab.value === 'all' ? allCount : counts[tab.value];
          return <button type="button" key={tab.value} aria-pressed={selected}
            className={`record-filter record-filter--${tab.value}`} onClick={() => chooseStatus(tab.value)}>
            <span><Icon name={tab.icon} size={21} /></span>
            <span>{tab.label}<strong>{count?.toLocaleString('vi-VN') ?? '—'}</strong></span>
          </button>;
        })}
      </div>
      <Panel className="records-panel">
        <div className="records-panel-heading">
          <div><h2>Danh sách bệnh án</h2></div>
          <label className="table-search"><Icon name="search" size={17} /><input ref={searchRef} aria-label="Tìm theo mã bệnh án, bệnh nhân hoặc mẫu trong trang hiện tại" placeholder="Tìm mã trong trang này…" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setSearch(''); }} />{search ? <button type="button" aria-label="Xóa tìm kiếm" onClick={() => { setSearch(''); searchRef.current?.focus(); }}><Icon name="close" size={15} /></button> : <kbd>/</kbd>}</label>
        </div>
        {search ? <p className="records-search-caption">{visibleRecords.length} kết quả trong {records.length} hồ sơ của trang hiện tại.</p> : null}
        {error ? <div className="records-empty"><EmptyState icon="alert" title="Không thể tải bệnh án" description={error} action={<Button variant="secondary" onClick={refresh}>Thử lại</Button>} /></div> : loading ? <div className="table-loading" role="status" aria-label="Đang tải bệnh án"><span /><span /><span /><span /></div> : visibleRecords.length ? <DataTable rows={visibleRecords} columns={columns} rowKey={(record) => record.medical_record_id} /> : <div className="records-empty"><EmptyState icon="records" title={search ? 'Không tìm thấy kết quả' : 'Chưa có bệnh án'} description={search ? 'Thử tìm với mã bệnh án, mã bệnh nhân hoặc mẫu phiếu khác.' : 'Khi có hồ sơ phù hợp, danh sách sẽ được cập nhật tại đây.'} action={search ? <Button size="small" variant="quiet" onClick={() => setSearch('')}>Xóa tìm kiếm</Button> : undefined} /></div>}
        <div className="table-footer" hidden={Boolean(error)}><span>{search ? `Hiển thị ${visibleRecords.length} kết quả trên trang ${page}` : <>Hiển thị {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} trong {total.toLocaleString('vi-VN')} hồ sơ</>}</span><div className="pagination"><button className="pagination__button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><Icon name="chevron" size={15} className="pagination__previous" />Trước</button><span>Trang <strong>{page}</strong> / {maxPages}</span><button className="pagination__button" disabled={page >= maxPages || loading} onClick={() => setPage((current) => current + 1)}>Sau<Icon name="chevron" size={15} /></button></div></div>
      </Panel>
    </div>
  );
}
