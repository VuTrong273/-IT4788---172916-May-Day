import { useEffect } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { AuthLayout } from '@/features/auth/components/auth-layout';
import { INTAKE_BRANCHES } from '@/features/intake/intake-content';
import { useIntakeHydrated, useIntakeStore } from '@/features/intake/intake-store';
import { intakeStyles as s } from '@/features/intake/intake-styles';

const config = INTAKE_BRANCHES.acute;

const WARNING_SIGNS = [
  'Triệu chứng nặng lên hoặc lan rộng nhanh',
  'Xuất hiện khó thở, sưng môi – lưỡi, chóng mặt',
  'Kéo dài quá 6 tuần',
];

/** A.0 · Tư vấn mức độ cho nhánh mày đay cấp, trước khi khai bệnh án. */
export default function AcuteAdviceScreen() {
  const start = useIntakeStore((state) => state.start);
  const hydrated = useIntakeHydrated();
  useEffect(() => {
    // Đợi đọc bản lưu xong, để không xoá câu trả lời nhánh cấp đã điền trước đó.
    if (hydrated) start('acute');
  }, [hydrated, start]);

  return (
    <AuthLayout
      title="Kết quả sàng lọc"
      subtitle="Dựa trên các câu trả lời vừa rồi của bạn."
      role="patient"
    >
      <View style={[s.hero, { backgroundColor: config.accent }]}>
        <Text style={s.heroKicker}>KẾT QUẢ SÀNG LỌC</Text>
        <Text style={s.heroTitle}>Mày đay cấp thông thường</Text>
        <Text style={s.heroText}>
          Bạn có thể theo dõi tại nhà và dùng thuốc theo hướng dẫn nếu đã có đơn trước đó.
        </Text>
      </View>

      <Text style={s.sectionLabel}>HÃY ĐẾN CƠ SỞ Y TẾ NẾU</Text>
      {WARNING_SIGNS.map((sign) => (
        <View key={sign} style={s.warnCard}>
          <View style={s.warnDot} />
          <Text style={s.warnText}>{sign}</Text>
        </View>
      ))}

      <View style={[s.note, { marginTop: 6 }]}>
        <Text style={s.noteText}>Nội dung tư vấn cụ thể đang chờ bác sĩ duyệt câu chữ.</Text>
      </View>

      <View style={s.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: '/intake/[branch]', params: { branch: 'acute' } })
          }
          style={({ pressed }) => [
            s.primary,
            { backgroundColor: config.accent },
            pressed && s.pressed,
          ]}
        >
          <Text style={s.primaryText}>Khai báo chi tiết bệnh án</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/identify', params: { intake: config.duration } })
        }
        style={s.link}
      >
        <Text style={s.linkText}>Để sau — tạo tài khoản ngay</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.link}>
        <Text style={[s.linkText, s.mutedLinkText]}>← Quay lại</Text>
      </Pressable>
    </AuthLayout>
  );
}
