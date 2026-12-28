import { useState } from 'react';
import { Image, Pressable, Text, TextInput, View } from 'react-native';

import { chooseImages } from '@/features/records/record-image-workflows';
import { DatePickerField } from '@/features/uas7/date-picker-field';

import { parseImageAnswer, type IntakeAnswers, type IntakeQuestion } from './intake-content';
import { intakeStyles as s } from './intake-styles';

type Accent = { accent: string; accentSoft: string };

export function IntakeStepHeader({
  label,
  paperRef,
  progress,
  accent,
}: {
  label: string;
  paperRef?: string;
  progress: number;
  accent: string;
}) {
  return (
    <>
      <View style={s.stepRow}>
        <Text style={[s.stepLabel, { color: accent }]}>{label}</Text>
        {paperRef ? (
          <View style={s.paperBadge}>
            <Text style={s.paperBadgeText}>{paperRef}</Text>
          </View>
        ) : null}
      </View>
      <View style={s.progressTrack}>
        <View
          style={[
            s.progressFill,
            { backgroundColor: accent, width: `${Math.round(progress * 100)}%` },
          ]}
        />
      </View>
    </>
  );
}

/** Ảnh chọn từ thư viện máy; chỉ lưu URI trên máy, chưa tải lên máy chủ. */
function ImageAnswer({
  uris,
  max,
  onChange,
}: {
  uris: string[];
  max: number;
  onChange: (uris: string[]) => void;
}) {
  const [error, setError] = useState('');

  async function add() {
    const picked = await chooseImages(max - uris.length > 1);
    if (!picked) return;
    if (picked.error) {
      setError(picked.error);
      return;
    }
    setError('');
    onChange([...uris, ...picked.assets.map((asset) => asset.uri)].slice(0, max));
  }

  return (
    <>
      <View style={s.imageGrid}>
        {uris.map((uri, index) => (
          <View key={`${uri}-${index}`} style={s.imageTile}>
            <Image source={{ uri }} style={s.imageThumb} accessibilityLabel={`Ảnh ${index + 1}`} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Xoá ảnh ${index + 1}`}
              onPress={() => onChange(uris.filter((_, i) => i !== index))}
              style={s.imageRemove}
            >
              <Text style={s.imageRemoveText}>×</Text>
            </Pressable>
          </View>
        ))}
        {uris.length < max ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void add()}
            style={({ pressed }) => [s.imageTile, s.imageAdd, pressed && s.pressed]}
          >
            <Text style={s.imageAddPlus}>+</Text>
            <Text style={s.imageAddText}>Thêm ảnh</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={s.imageCount}>
        {uris.length}/{max} ảnh
      </Text>
      {error ? (
        <View accessibilityRole="alert" style={s.error}>
          <Text style={s.errorText}>{error}</Text>
        </View>
      ) : null}
    </>
  );
}

/** Vẽ một câu hỏi theo `kind`; giá trị luôn là chuỗi trong `answers`. */
export function IntakeField({
  question,
  answers,
  onChange,
  onClear,
  accent,
  accentSoft,
}: {
  question: IntakeQuestion;
  answers: IntakeAnswers;
  onChange: (id: string, value: string) => void;
  onClear: (id: string) => void;
} & Accent) {
  const value = answers[question.id] ?? '';
  const choose = (next: string) => {
    onChange(question.id, next);
    if ('clears' in question && question.clears) onClear(question.clears);
  };

  switch (question.kind) {
    case 'chips':
      return (
        <View style={s.block}>
          <Text style={s.question}>{question.label}</Text>
          <View style={s.chipRow}>
            {question.options.map((option) => {
              const selected = value === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => choose(option.value)}
                  style={[
                    s.chip,
                    selected && { borderColor: accent, backgroundColor: accentSoft },
                  ]}
                >
                  <Text style={[s.chipText, selected && { color: accent }]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      );

    case 'cards':
      return (
        <View style={s.block}>
          <Text style={s.question}>{question.label}</Text>
          {question.options.map((option) => {
            const selected = value === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => choose(option.value)}
                style={[
                  s.card,
                  selected && { borderColor: accent, backgroundColor: accentSoft },
                ]}
              >
                <Text style={s.cardText}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      );

    case 'date':
      return (
        <View style={s.block}>
          <DatePickerField
            label={question.label}
            value={value}
            onChange={(date) => (date ? choose(date) : onClear(question.id))}
            optional
            emptyLabel="Chọn ngày trên lịch"
            clearLabel="Xoá ngày"
          />
        </View>
      );

    case 'textarea':
      return (
        <View style={s.block}>
          <Text style={s.question}>{question.label}</Text>
          <TextInput
            accessibilityLabel={question.label}
            multiline
            maxLength={1000}
            onChangeText={(text) =>
              text.trim() ? onChange(question.id, text) : onClear(question.id)
            }
            placeholder={question.placeholder}
            placeholderTextColor="#8299A9"
            style={s.textarea}
            value={value}
          />
        </View>
      );

    case 'image':
      return (
        <View style={s.block}>
          <Text style={s.question}>{question.label}</Text>
          <ImageAnswer
            uris={parseImageAnswer(value)}
            max={question.maxImages}
            onChange={(uris) =>
              uris.length ? onChange(question.id, JSON.stringify(uris)) : onClear(question.id)
            }
          />
        </View>
      );

    case 'stepper': {
      const current = Number(value) || question.initial;
      const set = (next: number) =>
        onChange(question.id, String(Math.min(question.max, Math.max(question.min, next))));
      return (
        <View style={s.block}>
          <Text style={s.question}>{question.label}</Text>
          <View style={s.stepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Giảm ${question.unit}`}
              disabled={current <= question.min}
              onPress={() => set(current - 1)}
              style={[s.stepperButton, current <= question.min && { opacity: 0.4 }]}
            >
              <Text style={s.stepperButtonText}>−</Text>
            </Pressable>
            <View
              accessibilityLabel={`${current} ${question.unit}`}
              style={[s.stepperValue, { borderColor: accent }]}
            >
              <Text style={s.stepperNumber}>{current}</Text>
              <Text style={s.stepperUnit}>{question.unit}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tăng ${question.unit}`}
              disabled={current >= question.max}
              onPress={() => set(current + 1)}
              style={[s.stepperButton, current >= question.max && { opacity: 0.4 }]}
            >
              <Text style={s.stepperButtonText}>+</Text>
            </Pressable>
          </View>
        </View>
      );
    }
  }
}
