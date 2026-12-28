import React, { useState } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../theme';
import { formatTR, fromISO, toISO } from '../dates';

type Props = {
  mode: 'date' | 'time';
  value?: string; // date: ISO, time: HH:MM
  onChange: (v: string | undefined) => void;
  placeholder: string;
  clearable?: boolean;
  maximumDate?: Date;
  minimumDate?: Date;                  // daha erken gün seçilemez (seans: geçmiş tarih yok)
  minuteInterval?: 1 | 5 | 10 | 15 | 30;   // saat çarkında dakika adımı
  live?: boolean;                      // çark döndükçe değer yazılır; altta tek "Tamam" (Vazgeç / Kaydet yerine)
  format?: (v: string) => string;      // kapalı alandaki yazı (ör. gün adıyla tarih)
};

// Alan çoğunlukla beyaz pencere / kartın içinde: gri dolgu, çerçeve dolguyla aynı renk (açılınca siyah çerçeve, ölçü değişmesin)
// Ortak yazı alanıyla (ui.tsx Input) aynı görünüm: gri dolgu sayfanın zemininde kayboluyordu
const box = {
  backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 14, minHeight: 48,
  borderWidth: 1, borderColor: colors.line,
  flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const,
};

const toDate = (mode: Props['mode'], value?: string): Date => {
  if (!value) {
    const d = new Date();
    if (mode === 'time') d.setHours(19, 0, 0, 0);
    return d;
  }
  if (mode === 'date') return fromISO(value);
  const [h, m] = value.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

const fromDate = (mode: Props['mode'], d: Date) =>
  mode === 'date'
    ? toISO(d)
    : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// iOS: alanın altında açılan seçici + Vazgeç / Kaydet. Telefon karanlık moddaysa
// yazılar beyaz kalıp boş görünmesin diye seçici her zaman açık temada çizilir.
// Android: sistemin kendi tarih/saat penceresi (Tamam/İptal içinde).
export default function DateField({ mode, value, onChange, placeholder, clearable, maximumDate, minimumDate, minuteInterval, live, format }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(() => toDate(mode, value));

  const label = value ? (format ? format(value) : mode === 'date' ? formatTR(value) : value) : placeholder;

  const show = () => {
    const d = toDate(mode, value);
    // çark dakikayı adıma yuvarlayarak gösterir; canlı kipte yazılı değer de aynı olsun (09:07 → 09:05)
    if (mode === 'time' && minuteInterval && minuteInterval > 1) d.setMinutes(Math.floor(d.getMinutes() / minuteInterval) * minuteInterval);
    if (mode === 'date' && maximumDate && d > maximumDate) d.setTime(maximumDate.getTime());
    if (mode === 'date' && minimumDate && d < minimumDate) d.setTime(minimumDate.getTime());
    setDraft(d);
    // Android'de İptal eski değeri korur. Yuvarlanmış değer yalnız Tamam ile yazılır.
    if (Platform.OS !== 'android' && live && value && fromDate(mode, d) !== (mode === 'date' ? value.slice(0, 10) : value)) onChange(fromDate(mode, d));
    setOpen(true);
  };

  return (
    <View>
      <View style={[box, open && { borderColor: colors.ink }]}>
        <Pressable accessibilityRole="button" style={{ flex: 1, paddingVertical: 14 }} onPress={open ? () => setOpen(false) : show}>
          <Text style={{ fontSize: 15, color: value ? colors.text : colors.muted }}>{label}</Text>
        </Pressable>
        {clearable && !!value && !open && (
          <Pressable accessibilityRole="button" onPress={() => onChange(undefined)} hitSlop={10} accessibilityLabel="Temizle">
            <Ionicons name="close-circle" size={20} color={colors.faint} />
          </Pressable>
        )}
        {(!value || live) && <Ionicons name={open ? 'chevron-up' : mode === 'date' ? 'calendar-outline' : 'time-outline'} size={18} color={colors.muted} />}
      </View>

      {open && Platform.OS === 'android' && (
        <DateTimePicker
          value={draft}
          mode={mode}
          is24Hour
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          minuteInterval={minuteInterval}
          onChange={(e, d) => {
            setOpen(false);
            if (e.type === 'set' && d) onChange(fromDate(mode, d));
          }}
        />
      )}

      {open && Platform.OS !== 'android' && (
        <View style={{ backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, marginTop: 8, paddingTop: 4, overflow: 'hidden' }}>
          <DateTimePicker
            value={draft}
            mode={mode}
            is24Hour
            locale="tr-TR"
            display="spinner"
            textColor={colors.text}
            maximumDate={maximumDate}
            minimumDate={minimumDate}
            minuteInterval={minuteInterval}
            onChange={(_, d) => { if (!d) return; setDraft(d); if (live) onChange(fromDate(mode, d)); }}
            // geniş ekranda çark kutunun soluna yapışıyordu; telefonda kutunun tamamı (dar kalınca yıl sütunu kesilir)
            style={{ height: 200, width: '100%', maxWidth: 360, alignSelf: 'center' }}
          />
          {live ? (
            <View style={{ padding: 12 }}>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button"
                style={{ height: 44, borderRadius: radius.pill, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.onInk }}>Tamam</Text>
              </Pressable>
            </View>
          ) : (
          <View style={{ flexDirection: 'row', gap: 10, padding: 12 }}>
            <Pressable accessibilityRole="button"
              onPress={() => setOpen(false)}
              style={{ flex: 1, height: 44, borderRadius: radius.pill, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>Vazgeç</Text>
            </Pressable>
            <Pressable accessibilityRole="button"
              onPress={() => { onChange(fromDate(mode, draft)); setOpen(false); }}
              style={{ flex: 1, height: 44, borderRadius: radius.pill, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.onInk }}>Kaydet</Text>
            </Pressable>
          </View>
          )}
        </View>
      )}
    </View>
  );
}
