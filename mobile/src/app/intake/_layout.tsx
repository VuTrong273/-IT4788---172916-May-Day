import { Stack } from 'expo-router';

// Khai báo bệnh án trong luồng sàng lọc, trước khi có tài khoản.
export default function IntakeLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
