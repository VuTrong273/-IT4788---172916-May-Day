import {eventIso,eventTimeError,localMinute,reversedInterval} from '@/features/event-time';
import {validateUas7ScoreDraft} from '@/features/uas7/uas7-validation';
import {trendDays} from '@/features/uas7/uas7-trend-data';
import type {Uas7Score} from '@/features/uas7/uas7-api';

test('Vietnam date rollover, future minutes, invalid dates and onset precision',()=>{
  const now=Date.parse('2026-12-27T17:05:42Z');
  expect(localMinute(now)).toBe('2026-12-28T00:05');
  expect(eventTimeError('2026-12-28T00:06',null,now)).toContain('tương lai');
  expect(eventTimeError('2026-12-29T00:00',null,now)).toContain('hiện tại');
  expect(eventTimeError('2026-02-29T02:20',null,now)).toContain('không hợp lệ');
  const start='2026-12-27T17:05:29.000Z';
  expect(eventTimeError('2026-12-28T00:04',start,now)).toContain('khởi phát');
  expect(eventIso('2026-12-28T00:05',start)).toBe(start);
  expect(eventTimeError('2026-12-28T00:05',start,now)).toBeNull();
});
test('only matches start and end for the same subject',()=>{
  const start={question_id:'1',question_text:'Ngày bắt đầu đợt',answer_text:'2026-11-10'};
  const end={question_id:'2',question_text:'Ngày kết thúc đợt',answer_text:'2026-11-09'};
  expect(reversedInterval([end,start])).toBe('2');
  expect(reversedInterval([start,{...end,answer_text:start.answer_text}])).toBeUndefined();
  expect(reversedInterval([start,{...end,question_text:'Ngày kết thúc điều trị'}])).toBeUndefined();
});
test('UAS7 distinguishes absence, zero, positive and future days',()=>{
  const rows=[{score_date:'2026-01-02',daily_score:'0'},{score_date:'2026-01-03',daily_score:'2'}] as Uas7Score[];
  expect(trendDays(rows,'2026-01-03',3).map(d=>d.score)).toEqual([null,0,2]);
  expect(validateUas7ScoreDraft({scoreDate:'2099-01-01',iss7:'0',hss7:'0'}).scoreDate).toBeTruthy();
});
