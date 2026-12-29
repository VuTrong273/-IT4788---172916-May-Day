import { useEffect } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { AuthLayout } from '@/features/auth/components/auth-layout';
import {
  INTAKE_BRANCHES,
  isIntakeBranch,
  nextReadySection,
  sectionStates,
  type SectionState,
} from '@/features/intake/intake-content';
import { useIntakeHydrated, useIntakeStore } from '@/features/intake/intake-store';
import { intakeStyles as s } from '@/features/intake/intake-styles';

// Chỉ B.3 / B.4 bị ẩn theo câu trả lời B.2; mọi phần khác đều mở được.
const TAGS: Partial<Record<SectionState, string>> = {
  hidden: 'KHÔNG ÁP DỤNG',
};

/** Bản web (output: static): dựng sẵn /intake/acute và /intake/chronic. */
export async function generateStaticParams(): Promise<Record<string, string>[]> {
  return Object.keys(INTAKE_BRANCHES).map((branch) => ({ branch }));
}

/** A.map / B.map · Bản đồ các phần khai báo, có tiến độ. */
export default function IntakeMapScreen() {
  const params = useLocalSearchParams<{ branch?: string }>();
  const branch = isIntakeBranch(params.branch) ? params.branch : null;
  const { answers, completed, start } = useIntakeStore();
  const hydrated = useIntakeHydrated();

  useEffect(() => {
    if (branch && hydrated) start(branch);
  }, [branch, hydrated, start]);

  if (!branch) return <Redirect href="/red-flag" />;
  const config = INTAKE_BRANCHES[branch];
  if (!hydrated) {
    return (
      <AuthLayout title={config.title} subtitle="Đang mở bản đã lưu…" role="patient">
        <ActivityIndicator color={config.accent} />
      </AuthLayout>
    );
  }
  const rows = sectionStates(config, answers, completed);
  const next = nextReadySection(config, answers, completed);
  const doneCount = rows.filter((row) => row.state === 'done').length;

  const openSection = (slug: string) =>
    router.push({ pathname: '/intake/[branch]/[section]', params: { branch, section: slug } });
  const goSignup = () =>
    router.push({ pathname: '/identify', params: { intake: config.duration } });

  return (
    <AuthLayout
      title={config.title}
      subtitle={`${config.sections.length} phần khai báo`}
      role="patient"
    >
      <Text style={s.mapHint}>{config.mapHint}</Text>

      <View style={s.mapList}>
        {rows.map(({ section, state }, index) => {
          const tappable = state !== 'hidden';
          const muted = !tappable;
          const done = state === 'done';
          const current = state === 'current';
          return (
            <Pressable
              key={section.slug}
              accessibilityRole="button"
              accessibilityState={{ disabled: !tappable, selected: current }}
              accessibilityLabel={`${section.code} ${section.title}${done ? ', đã xong' : ''}${TAGS[state] ? `, ${TAGS[state]?.toLowerCase()}` : ''}`}
              disabled={!tappable}
              onPress={() => openSection(section.slug)}
              style={({ pressed }) => [
                s.mapRow,
                (done || current) && { borderColor: config.accent },
                current && s.mapRowCurrent,
                done && { backgroundColor: config.accentSoft },
                muted && s.mapRowMuted,
                pressed && s.pressed,
              ]}
            >
              <View
                style={[
                  s.mapIndex,
                  (done || current) && { backgroundColor: config.accent },
                ]}
              >
                <Text style={[s.mapIndexText, (done || current) && s.mapIndexTextOn]}>
                  {done ? '✓' : index + 1}
                </Text>
              </View>
              <Text style={[s.mapTitle, muted && s.mapTitleMuted]}>
                {section.code} {section.title}
              </Text>
              {TAGS[state] ? <Text style={s.mapTag}>{TAGS[state]}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={s.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() => (next ? openSection(next.slug) : goSignup())}
          style={({ pressed }) => [
            s.primary,
            { backgroundColor: config.accent },
            pressed && s.pressed,
          ]}
        >
          <Text style={s.primaryText}>
            {next
              ? doneCount
                ? `Tiếp tục phần ${next.code}`
                : `Bắt đầu mục ${next.code}`
              : 'Hoàn tất · tạo tài khoản'}
          </Text>
        </Pressable>
      </View>
      {next ? (
        <Pressable accessibilityRole="button" onPress={goSignup} style={s.link}>
          <Text style={s.linkText}>Tạo tài khoản ngay, khai báo sau</Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.link}>
        <Text style={[s.linkText, s.mutedLinkText]}>← Quay lại</Text>
      </Pressable>
    </AuthLayout>
  );
}
