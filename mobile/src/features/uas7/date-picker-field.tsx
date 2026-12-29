import { today as currentDay } from '@/features/event-time';
import { useState } from 'react';
import { Modal, ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { appColors } from '@/constants/app-theme';
import { typography } from '@/constants/typography';

type Props = {
  label: string;
  value: string;
  onChange: (date: string) => void;
  optional?: boolean;
  emptyLabel?: string;
  clearLabel?: string;
  minimum?: string;
  allowFuture?: boolean;
};

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function formatDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function displayDate(value: string) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export function DatePickerField({ label, value, onChange, minimum, optional = false, emptyLabel = '7 ngày gần nhất', clearLabel = '7 ngày gần nhất', allowFuture = false }: Props) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const date = value ? new Date(`${value}T12:00:00`) : new Date(currentDay() + 'T12:00:00');
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const today = currentDay();
  const firstWeekday = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, index) => index < firstWeekday || index >= firstWeekday + daysInMonth ? null : index - firstWeekday + 1);

  function openCalendar() {
    const date = value ? new Date(`${value}T12:00:00`) : new Date(currentDay() + 'T12:00:00');
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setOpen(true);
  }

  function moveMonth(amount: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  return <>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? displayDate(value) : emptyLabel}. Chọn ngày`} onPress={openCalendar} style={styles.input}>
      <Text style={[styles.value, !value && styles.placeholder]}>{value ? displayDate(value) : emptyLabel}</Text>
      <Text style={styles.calendarIcon}>▦</Text>
    </Pressable>
    <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
      <View style={styles.root}>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng lịch" style={styles.backdrop} onPress={() => setOpen(false)} />
        <ScrollView style={{maxHeight:"92%",flexGrow:0}} contentContainerStyle={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <Text style={styles.title}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng lịch" onPress={() => setOpen(false)} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
          </View>
          <View style={styles.monthRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Tháng trước" onPress={() => moveMonth(-1)} style={styles.monthButton}><Text style={styles.monthArrow}>‹</Text></Pressable>
            <Text style={styles.monthTitle}>Tháng {month.getMonth() + 1}/{month.getFullYear()}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tháng sau" disabled={!allowFuture && formatDate(new Date(month.getFullYear(), month.getMonth() + 1, 1)) > today} onPress={() => moveMonth(1)} style={styles.monthButton}><Text style={styles.monthArrow}>›</Text></Pressable>
          </View>
          <View style={styles.grid}>{weekdays.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
            {cells.map((day, index) => {
              if (day === null) return <View key={`empty-${index}`} style={styles.dayCell} />;
              const date = formatDate(new Date(month.getFullYear(), month.getMonth(), day));
              const disabled = (!allowFuture && date > today) || (!!minimum && date < minimum);
              return <Pressable key={date} accessibilityRole="button" accessibilityLabel={displayDate(date)} accessibilityState={{ selected: date === value, disabled }} disabled={disabled} onPress={() => { onChange(date); setOpen(false); }} style={styles.dayCell}>
                <View style={[styles.dayCircle, date === today && date !== value && styles.today, date === value && styles.selectedDay]}><Text style={[styles.dayText, date === value && styles.selectedDayText, disabled && styles.disabledDay]}>{day}</Text></View>
              </Pressable>;
            })}
          </View>
          <View style={styles.actions}>
            {optional ? <Pressable accessibilityRole="button" onPress={() => { onChange(''); setOpen(false); }} style={styles.action}><Text style={styles.actionText}>{clearLabel}</Text></Pressable> : null}
            <Pressable accessibilityRole="button" onPress={() => { onChange(today); setOpen(false); }} style={styles.action}><Text style={styles.actionText}>Hôm nay</Text></Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  label: { color: appColors.ink, fontFamily: typography.bold, fontSize: 14 },
  input: { minHeight: 48, marginTop: 8, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: appColors.border, backgroundColor: appColors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { color: appColors.ink, fontFamily: typography.regular, fontSize: 16 },
  placeholder: { color: appColors.muted },
  calendarIcon: { color: appColors.primary, fontSize: 23 },
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 35, 50, 0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: appColors.surface, paddingHorizontal: 8, paddingTop: 10, paddingBottom: 28 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: appColors.border, alignSelf: 'center', marginBottom: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, color: appColors.ink, fontFamily: typography.bold, fontSize: 18 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: appColors.muted, fontSize: 27 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 14 },
  monthButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  monthArrow: { color: appColors.primary, fontSize: 30 },
  monthTitle: { color: appColors.ink, fontFamily: typography.bold, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', textAlign: 'center', color: appColors.muted, fontSize: 12, fontWeight: '700', paddingVertical: 8 },
  dayCell: { width: '14.2857%', height: 48, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: appColors.primary },
  selectedDay: { backgroundColor: appColors.primary },
  dayText: { color: appColors.ink, fontSize: 14 },
  selectedDayText: { color: appColors.surface, fontWeight: '800' },
  disabledDay: { color: appColors.border },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, gap: 8 },
  action: { flex: 1, minHeight: 48, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: appColors.primary },
  actionText: { color: appColors.primary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
