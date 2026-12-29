import { useState } from 'react';
import type { MedicalRecord } from '@/features/medical-records/medical-records-api';

const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });

// Anchor the window to the newest record, including for historical datasets.
export function activityWindow(rows: MedicalRecord[], end: number, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(end);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - days + 1 + i);
    const next = new Date(date);
    next.setDate(date.getDate() + 1);
    const counts = { pending: 0, in_progress: 0, completed: 0 };
    for (const row of rows) {
      const created = Date.parse(row.created_at);
      if (created >= date.getTime() && created < next.getTime()) counts[row.status]++;
    }
    return { date, counts, total: counts.pending + counts.in_progress + counts.completed };
  });
}

function coordinates(values: number[], height: number, max: number) {
  return values.map((value, index) => ({
    x: index * 300 / (values.length - 1),
    y: height * (1 - value / max),
  }));
}

export function Sparkline({ values }: { values: number[] }) {
  const points = coordinates(values, 24, Math.max(1, ...values));
  const path = points.map(({ x, y }, i) => {
    if (!i) return `M0 ${y}`;
    const mid = (x + points[i - 1].x) / 2;
    return `C${mid} ${points[i - 1].y} ${mid} ${y} ${x} ${y}`;
  }).join(' ');
  return <svg className="spark" viewBox="0 -2 300 30" preserveAspectRatio="none" aria-hidden="true">
    <path d={`${path} V28 H0 Z`} fill="currentColor" opacity=".06" />
    <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function ActivityChart({ series, incomplete }: {
  series: ReturnType<typeof activityWindow>; incomplete: boolean;
}) {
  const [cursor, setCursor] = useState<number>();
  const focused = cursor === undefined ? undefined : series[cursor];
  const values = series.map(day => day.total);
  const max = Math.max(2, Math.ceil(Math.max(...values) / 2) * 2);
  const points = coordinates(values, 100, max);
  const line = points.map(point => `${point.x},${point.y}`).join(' ');
  const last = series[series.length - 1];
  const breakdown = [
    { status: 'pending', label: 'Chờ nhận' },
    { status: 'in_progress', label: 'Đang khám' },
    { status: 'completed', label: 'Hoàn tất' },
  ] as const;
  return <div className="trend">
    <div className="trend-caption">
      <span>{shortDate.format(series[0].date)} – {last.date.toLocaleDateString('vi-VN')}</span>
      <strong>{focused ? shortDate.format(focused.date) : incomplete ? 'Trong mẫu' : 'Tổng'} · {focused?.total ?? values.reduce((sum, n) => sum + n, 0)} hồ sơ</strong>
    </div>
    <div className="plot" onMouseLeave={() => setCursor(undefined)}>
      {[max, max / 2, 0].map(n => <span key={n} className="tick">{n}</span>)}
      <div className="plot-area">
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="activity-fill" x2="0" y2="1">
          <stop stopColor="var(--primary)" stopOpacity=".22"/><stop offset="1" stopColor="var(--primary)" stopOpacity=".015"/>
        </linearGradient></defs>
        <polygon points={`0,100 ${line} 300,100`} fill="url(#activity-fill)" />
        <polyline points={line} stroke="var(--primary)" strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      </div>
      {series.map((day, i) => <button type="button" key={day.date.getTime()}
        aria-label={`${day.date.toLocaleDateString('vi-VN')}, ${day.total} bệnh án`}
        style={{
          left: `calc(12px + (100% - 24px) * ${i / (series.length - 1)})`,
          top: points[i].y + '%',
        }}
        onMouseEnter={() => setCursor(i)} onFocus={() => setCursor(i)} onClick={() => setCursor(i)}
        onBlur={() => setCursor(undefined)} onKeyDown={event => {
          if (event.key === 'Escape') setCursor(undefined);
        }} />)}
    </div>
    <div className="plot-days">{series.map((day, i) =>
      (series.length === 7 || [0, 3, 6, 10, 13].includes(i)) &&
      <span key={i}>{shortDate.format(day.date)}</span>)}</div>
    <div className="trend-totals">
      {breakdown.map(({ status, label }) => <span key={status}>{label}
        <strong>{focused?.counts[status] ?? series.reduce((sum, day) => sum + day.counts[status], 0)}</strong>
      </span>)}
    </div>
    {incomplete && <small>Biểu đồ lấy tối đa 30 hồ sơ mới nhất mỗi trạng thái.</small>}
  </div>;
}
