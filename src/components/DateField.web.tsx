// Web önizlemesi için tarih/saat alanı (telefonda DateField.tsx kullanılır)
import React from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

type Props = {
  mode: 'date' | 'time';
  value?: string; // date: ISO, time: HH:MM
  onChange: (v: string | undefined) => void;
  placeholder: string;
  clearable?: boolean;
  maximumDate?: Date;
  minimumDate?: Date;
  minuteInterval?: 1 | 5 | 10 | 15 | 30;
  live?: boolean;                      // telefonda çark döndükçe yazar; web'de alan zaten böyle
  format?: (v: string) => string;      // telefonda kapalı alandaki yazı; web'de tarayıcının kendi alanı
};

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function DateField({ mode, value, onChange, clearable, maximumDate, minimumDate, minuteInterval }: Props) {
  const max = maximumDate ? ymd(maximumDate) : undefined;
  const min = minimumDate ? ymd(minimumDate) : undefined;
  return (
    <View style={{
      backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, minHeight: 48,
      flexDirection: 'row', alignItems: 'center', gap: 8,
    }}>
      {React.createElement('input', {
        type: mode,
        lang: 'tr',
        max: mode === 'date' ? max : undefined,
        min: mode === 'date' ? min : undefined,
        step: mode === 'time' && minuteInterval ? minuteInterval * 60 : undefined,
        value: value ?? '',
        onChange: (e: { target: { value: string } }) => onChange(e.target.value || undefined),
        style: {
          flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', padding: '14px 0',
          fontSize: 15, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', color: value ? colors.text : colors.muted,
        },
      })}
      {clearable && !!value && (
        <Pressable accessibilityRole="button" onPress={() => onChange(undefined)} hitSlop={10} accessibilityLabel="Temizle">
          <Ionicons name="close-circle" size={20} color={colors.faint} />
        </Pressable>
      )}
    </View>
  );
}
