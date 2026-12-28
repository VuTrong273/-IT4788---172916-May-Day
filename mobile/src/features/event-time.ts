// Calendar dates use the same UTC+7 day boundary as the monitoring service.
export function localMinute(now = Date.now()) {
  return new Date(now + 7 * 3600000).toISOString().slice(0, 16);
}
export function today() { return localMinute().slice(0, 10); }
export function eventTimeError(value: string, onset?: string | null, now = Date.now()) {
  const time = Date.parse(value + ':00+07:00');
  if (!Number.isFinite(time) || localMinute(time) !== value) return 'Ngày hoặc giờ không hợp lệ.';
  if (value.slice(0, 10) > localMinute(now).slice(0, 10)) return 'Ngày ghi nhận không được vượt quá ngày hiện tại.';
  if (time > now) return 'Thời gian ghi nhận không được nằm trong tương lai.';
  if (onset && value < localMinute(Date.parse(onset))) return 'Thời điểm ghi nhận không được trước thời điểm khởi phát.';
  return null;
}
export function eventIso(value: string, onset?: string | null) {
  // The picker has minute precision. Preserve seconds when recording the onset minute.
  if (onset && localMinute(Date.parse(onset)) === value) return onset;
  return new Date(value + ':00+07:00').toISOString();
}
export function scheduledDate(title: string) {
  return /tái khám|lịch hẹn|ngày hẹn|dự kiến|kế hoạch|hết hạn|hiệu lực|dự sinh/i.test(title);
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
