import { useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { AuthLayout } from '@/features/auth/components/auth-layout';
import {
  INTAKE_BRANCHES,
  isIntakeBranch,
  isSectionVisible,
  nextReadySection,
} from '@/features/intake/intake-content';
import { IntakeField, IntakeStepHeader } from '@/features/intake/intake-fields';
import { useIntakeHydrated, useIntakeStore } from '@/features/intake/intake-store';
import { intakeStyles as s } from '@/features/intake/intake-styles';

/** Bản web (output: static): dựng sẵn từng phần, ví dụ /intake/chronic/b2. */
export async function generateStaticParams(): Promise<Record<string, string>[]> {
  return Object.values(INTAKE_BRANCHES).flatMap((config) =>
    config.sections.map((section) => ({ branch: config.branch, section: section.slug })),
  );
}

/** A.1, B.1, B.2… · Một phần khai báo mỗi màn, nút ← và Tiếp tục. */
export default function IntakeSectionScreen() {
  const params = useLocalSearchParams<{ branch?: string; section?: string }>();
  const branch = isIntakeBranch(params.branch) ? params.branch : null;
  const config = branch ? INTAKE_BRANCHES[branch] : null;
  const index = config?.sections.findIndex((item) => item.slug === params.section) ?? -1;
  const section = config && index >= 0 ? config.sections[index] : null;

  const { answers, completed, setAnswer, clearAnswer, complete } = useIntakeStore();
  const hydrated = useIntakeHydrated();
  const [error, setError] = useState('');

  if (!branch || !config || !section) return <Redirect href="/red-flag" />;
  if (!hydrated) {
    return (
      <AuthLayout title={config.title} subtitle="Đang mở bản đã lưu…" role="patient">
        <ActivityIndicator color={config.accent} />
      </AuthLayout>
    );
  }
  // B.3 / B.4 không áp dụng với biểu hiện đã chọn ở B.2 → về bản đồ.
  if (!isSectionVisible(section, answers))
    return <Redirect href={{ pathname: '/intake/[branch]', params: { branch } }} />;

  function next() {
    if (!branch || !config || !section) return;
    // Bộ đếm chưa bấm thì lưu giá trị mặc định đang hiển thị.
    const current = { ...answers };
    for (const question of section.questions) {
      if (question.kind === 'stepper' && !current[question.id]) {
        current[question.id] = String(question.initial);
        setAnswer(question.id, current[question.id]);
      }
    }
    const problem = section.validate?.(current) ?? null;
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    complete(section.slug);
    const following = nextReadySection(config, current, [...completed, section.slug], section.slug);
    if (following) {
      router.replace({
        pathname: '/intake/[branch]/[section]',
        params: { branch, section: following.slug },
      });
    } else {
      router.back();
    }
  }

  const note = section.note?.(answers);

  return (
    <AuthLayout
      title={config.title}
      subtitle={`${config.shortTitle} · phần ${index + 1}/${config.sections.length}`}
      role="patient"
    >
      <IntakeStepHeader
        label={`${section.code} ${section.title.toUpperCase()}`}
        paperRef={section.paperRef}
        progress={(index + 1) / config.sections.length}
        accent={config.accent}
      />

      {section.questions.map((question) => (
        <IntakeField
          key={question.id}
          question={question}
          answers={answers}
          onChange={(id, value) => {
            setAnswer(id, value);
            setError('');
          }}
          onClear={clearAnswer}
          accent={config.accent}
          accentSoft={config.accentSoft}
        />
      ))}

      {note ? (
        <View style={s.note}>
          <Text style={s.noteText}>{note}</Text>
        </View>
      ) : null}

      {error ? (
        <View accessibilityRole="alert" style={s.error}>
          <Text style={s.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={s.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại danh sách phần khai báo"
          onPress={() => router.back()}
          style={({ pressed }) => [s.backSquare, pressed && s.pressed]}
        >
          <Text style={s.backSquareText}>←</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={next}
          style={({ pressed }) => [
            s.primary,
            { backgroundColor: config.accent },
            pressed && s.pressed,
          ]}
        >
          <Text style={s.primaryText}>Tiếp tục</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}
