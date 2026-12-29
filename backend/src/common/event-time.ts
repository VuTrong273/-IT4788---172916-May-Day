import { fail } from './database.service.js';

export function vietnamDay(now = Date.now()) {
  return new Date(now + 7 * 3600000).toISOString().slice(0, 10);
}
export function birthYearLimit() { return Number(vietnamDay().slice(0, 4)); }

export function pastTimestamp(value: unknown) {
  if (value === null) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d/.test(value))
    fail('2006', 'Thời gian ghi nhận không hợp lệ.');
  const day = new Date(value.slice(0, 10));
  const time = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + '+07:00');
  if (!Number.isFinite(time) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value.slice(0, 10))
    fail('2006', 'Thời gian ghi nhận không hợp lệ.');
  if (time > Date.now()) fail('2006', 'Thời gian ghi nhận không được nằm trong tương lai.');
  return new Date(time).toISOString();
}

export function assertOnset(time: unknown, onset: unknown) {
  if (time && onset && new Date(time as string).getTime() < new Date(onset as string).getTime())
    fail('2006', 'Thời điểm ghi nhận không được trước thời điểm khởi phát.');
}

// Only pair explicit start/end labels within the same section and subject.
export function reversedInterval(rows: {question_id:string; question_text:string; answer_text?:string|null}[]) {
  const starts=new Map<string,string>();
  const ends=new Map<string,{id:string;date:string}>();
  for(const row of rows){
    if(!row.answer_text)continue;
    const match=/^(?:ngày|thời điểm) (bắt đầu|kết thúc)(.*)$/.exec(row.question_text.trim().toLowerCase());
    if(!match)continue;
    const subject=match[2].trim();
    if(match[1]==='bắt đầu')starts.set(subject,row.answer_text);
    else ends.set(subject,{id:row.question_id,date:row.answer_text});
  }
  for(const [subject,end] of ends){
    const start=starts.get(subject);
    if(start && end.date<start)return end.id;
  }
}
