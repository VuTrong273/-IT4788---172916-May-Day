import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { PageHeader } from '@/components/ui/page-header';
import { label, rowId, useApi, useData, type Row } from './api';
import {
  Alert,
  choices,
  Editor,
  Modal,
  ResourcePanel,
  type Field,
} from './shared';
import { accountFields, patientFields } from './fields';
import { useViewportPageSize } from './use-viewport-page-size';

export function UserDetails({
  row,
  onClose,
  path,
}: {
  row: Row;
  onClose: () => void;
  path?: string;
}) {
  const detail = useData<Row>(path ?? null, row);
  const fields = [
    ...patientFields.filter((field) => field.name !== 'password'),
    { name: 'user_id', label: 'Mã tài khoản' },
    { name: 'branch_id', label: 'Mã chi nhánh' },
    { name: 'department_id', label: 'Mã khoa' },
    { name: 'room_id', label: 'Mã phòng' },
  ];
  return (
    <Modal title={path ? 'Thông tin tài khoản' : 'Hồ sơ bệnh nhân'} onClose={onClose}>
      <div className="ops-form">
        <Alert>{detail.error}</Alert>
        {detail.error && <Button variant="secondary" onClick={detail.reload}>Thử lại</Button>}
        {detail.loading ? (
          <p role="status">Đang tải hồ sơ…</p>
        ) : (
          <dl className="ops-details">
            {fields
              .filter(
                (field) =>
                  detail.data[field.name] !== null &&
                  detail.data[field.name] !== undefined,
              )
              .map((field) => (
                <div key={field.name}>
                  <dt>{field.label}</dt>
                  <dd>
                    {field.name === 'gender'
                      ? ({ male: 'Nam', female: 'Nữ', other: 'Khác' }[
                          String(detail.data.gender)
                        ] ?? '—')
                      : label(detail.data[field.name])}
                  </dd>
                </div>
              ))}
          </dl>
        )}
      </div>
    </Modal>
  );
}

export function UsersPage() {
  const { can, session } = useAuth();
  const { pageRef, pageSize } = useViewportPageSize(true, '.ops-toolbar');
  const api = useApi();
  const [revision, setRevision] = useState(0);
  const roles = useData<Row[]>('/roles', []);
  const branches = useData<Row[]>('/branches', []);
  const departments = useData<Row[]>('/departments', []);
  const rooms = useData<Row[]>('/rooms', []);
  const [staff, setStaff] = useState(false);
  const [assign, setAssign] = useState<Row | null>(null);
  const [detail, setDetail] = useState<Row | null>(null);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const roleName = (id: unknown) => {
    const name = roles.data.find((role) => Number(role.id) === Number(id))?.name;
    if (name === 'admin') return 'Quản trị viên';
    if (name === 'doctor') return 'Bác sĩ';
    if (name === 'patient') return 'Bệnh nhân';
    return label(name);
  };
  const isDoctor = (row: Row) => row.base_role === 'doctor';
  const roleField: Field = {
    name: 'role_id',
    label: 'Vai trò',
    type: 'select',
    numeric: true,
    required: true,
    choices: choices(roles.data),
  };
  const assignmentFields: Field[] = [
    {
      name: 'branch_id',
      label: 'Chi nhánh',
      type: 'select',
      required: true,
      numeric: true,
      choices: choices(branches.data),
    },
    {
      name: 'department_id',
      label: 'Khoa',
      type: 'select',
      required: true,
      numeric: true,
      dependsOn: 'branch_id',
      choices: departments.data.map((r) => ({
        value: String(r.id),
        label: String(r.name),
        parent: String(r.branch_id),
      })),
    },
    {
      name: 'room_id',
      label: 'Phòng',
      type: 'select',
      numeric: true,
      nullable: true,
      dependsOn: 'department_id',
      choices: rooms.data.map((r) => ({
        value: String(r.id),
        label: String(r.name),
        parent: String(r.department_id),
      })),
    },
  ];
  const ready = ![roles, branches, departments, rooms].some(
    (data) => data.loading || data.error,
  );
  const fields: Field[] = [
    ...accountFields,
    roleField,
    {
      name: 'is_active',
      label: 'Trạng thái',
      type: 'select',
      numeric: true,
      required: true,
      defaultValue: '1',
      choices: [
        { value: '1', label: 'Hoạt động' },
        { value: '0', label: 'Đã khóa' },
      ],
    },
  ];
  const params = new URLSearchParams();
  if (filter) params.set('role_id', filter);
  if (query) params.set('keyword', query);
  return (
    <div className="users-page" ref={pageRef}>
      <PageHeader icon="users"
        eyebrow="QUẢN TRỊ HỆ THỐNG"
        title="Tài khoản"
        description="Tra cứu tài khoản, cập nhật trạng thái và phân công bác sĩ."
        actions={
          can('POST','/auth/admin/create-staff') ? <Button icon={<Icon name="plus" size={16} />} disabled={!ready} onClick={() => setStaff(true)}>
            Thêm bác sĩ
          </Button> : undefined
        }
      />
      <Alert>
        {roles.error || branches.error || departments.error || rooms.error}
      </Alert>
      <form
        className="ops-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
        }}
      >
        <label className="ops-filter">
          Vai trò
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả vai trò</option>
            {roles.data.map((r) => (
              <option key={String(r.id)} value={String(r.id)}>
                {roleName(r.id)}
              </option>
            ))}
          </select>
        </label>
        <label className="ops-filter">
          Họ tên hoặc điện thoại
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={150}
            placeholder="Nhập tên hoặc số điện thoại"
          />
        </label>
        <Button type="submit" icon={<Icon name="search" size={16} />}>
          Tìm kiếm
        </Button>
        {(filter || query) ? <Button type="button" variant="quiet" onClick={() => { setFilter(''); setSearch(''); setQuery(''); }}>
          Xóa bộ lọc
        </Button> : null}
      </form>
      <ResourcePanel
        key={params.toString()}
        title="Danh sách tài khoản"
        titleIcon={<Icon name="users" size={19} />}
        path="/admin/users"
        listPath={`/admin/users?${params}`}
        emptyMessage={query || filter ? 'Không tìm thấy tài khoản. Thử bỏ bộ lọc hoặc đổi từ khóa.' : 'Chưa có tài khoản.'}
        paginated
        pageSize={pageSize}
        fields={fields}
        refreshKey={revision}
        canCreate={ready}
        createLabel="Thêm tài khoản"
        canDelete={(row) => row.user_id !== session?.user.user_id}
        columns={[
          { key: 'full_name', label: 'HỌ TÊN', render: row => (
            <div className="account-name">
              <span aria-hidden="true">{label(row.full_name).trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase()}</span>
              <div><strong>{label(row.full_name)}</strong><small>Mã tài khoản #{rowId(row)}</small></div>
            </div>
          ) },
          { key: 'phone', label: 'ĐIỆN THOẠI' },
          {
            key: 'role_id',
            label: 'VAI TRÒ',
            render: (row) => <span className="ops-pill role-badge" data-role={String(row.base_role)}>{roleName(row.role_id)}</span>,
          },
          {
            key: 'is_active',
            label: 'TRẠNG THÁI',
            render: (row) => (
              <span
                className={`ops-pill${row.is_active === 1 ? ' ops-pill--green' : ' account-locked'}`}
              >
                {row.is_active === 1 ? 'Hoạt động' : 'Đã khóa'}
              </span>
            ),
          },
        ]}
        actions={(row) => (
          <>
            {can('GET', `/admin/users/${rowId(row)}`) ? <Button variant="quiet" size="small" icon={<Icon name="eye" size={15} />} onClick={() => setDetail(row)}>
              Chi tiết
            </Button> : null}
            {isDoctor(row) && can('PUT', `/admin/users/${rowId(row)}/assign`) ? (
              <Button
                variant="quiet"
                size="small"
                disabled={!ready}
                onClick={() => setAssign(row)}
              >
                Phân công
              </Button>
            ) : null}
          </>
        )}
      />
      {staff ? (
        <Editor
          title="Thêm bác sĩ"
          fields={[
            ...accountFields,
            {
              ...roleField,
              choices: roleField.choices?.filter((option) => {
                const role = roles.data.find((item) => String(item.id) === option.value);
                return role?.name === 'doctor' || role?.actor_type === 'doctor';
              }),
            },
            ...assignmentFields,
          ]}
          onClose={() => setStaff(false)}
          onSave={async (body) => {
            await api('/auth/admin/create-staff', 'POST', body);
            setRevision((v) => v + 1);
          }}
        />
      ) : null}
      {assign ? (
        <Editor
          title={`Phân công · ${label(assign.full_name)}`}
          fields={assignmentFields}
          row={assign}
          onClose={() => setAssign(null)}
          onSave={async (body) => {
            await api(`/admin/users/${rowId(assign)}/assign`, 'PUT', body);
            setRevision((v) => v + 1);
          }}
        />
      ) : null}
      {detail ? (
        <UserDetails
          row={detail}
          path={`/admin/users/${rowId(detail)}`}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </div>
  );
}
