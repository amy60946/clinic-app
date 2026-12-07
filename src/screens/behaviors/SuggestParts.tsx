// Hedef davranış formu › öneriler (7 Aralık 2026, kullanıcı isteği "öneri sistemi"; ortak akislar.md 24.1).
// Uzman "Hedef davranış" alanına yazınca ad cihazda kütüphaneyle eşleşir (src/lib/behaviorSuggest.ts; yapay zekâ ve ağ yok).
// Öneriler ilgili alanın hemen altında, tek bir görünümle (açık leylak kutu, "Öneri" etiketi); hiçbiri kendiliğinden uygulanmaz,
// "Kullan" / "Ekle" ile gelir, uygulanan kaybolur, elle yazmak her zaman açık.
// Alışkanlık gibi görünen adda rutin önerisi: hazır adım kataloğundan uyan en çok 4 adım, standart rutin önerisi sayfasında
// (SuggestWindow, alttan; bu formun penceresinin içinde) seçili gelir; gönderim standart adımlarla.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, Difficulty } from '../../theme';
import { track } from '../../lib/track';
import type { Category } from '../../lib/clinic';
import {
  suggest, cleanName, findSteps, stemsFromText, missingFrom, Library, LibraryEntry, Suggestion, StepTemplate,
} from '../../lib/behaviorSuggest';
import { childBand, type Routine } from '../../lib/routineCore';
import SuggestWindow from '../client/SuggestWindow';
import type { ClientCtx } from '../client/ClientScreen';
import libraryJson from '../../data/behaviorLibrary.json';
import catalogJson from '../../data/taskTemplates.json';

const LIBRARY = libraryJson as unknown as Library;
const TEMPLATES = (catalogJson as { templates: unknown[] }).templates as (StepTemplate & { difficulty: Difficulty; coins: number })[];
export const DEBOUNCE_MS = 350;
// Bir adın kütüphane kaydı (düzenlemede formdaki değerlerin hangi öneriden geldiğini bulmak için; suggestApplied.derive)
export const entryFor = (title: string): LibraryEntry | null => suggest(title, LIBRARY)?.entry ?? null;

const LILAC = '#F1EEFB';
const LILAC_LINE = '#DDD6F5';
const LILAC_INK = '#4B3FA8';

// Yazıyı 350 ms bekleyip eşleştirir. Pencere her açılışta yeni bir kanca: "behavior.suggest" aynı anahtar için bir kez.
export function useBehaviorSuggest(text: string) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    const t = setTimeout(() => setShown(text), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);
  const sug = useMemo(() => suggest(shown, LIBRARY), [shown]);
  const clean = useMemo(() => (shown.trim() ? cleanName(shown) : null), [shown]);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!sug) return;
    const key = sug.entry?.key ?? '_habit';
    if (seen.current.has(key)) return;
    seen.current.add(key);
    track('behavior.suggest', { key, score: sug.score, habit: sug.habit });
  }, [sug]);
  return { sug, clean, text: shown };
}

export const applied = (field: 'name' | 'description' | 'strategy' | 'strategies' | 'antecedents' | 'consequences') =>
  track('behavior.suggest_apply', { field });

// ---------------------------------------------------------------- ortak parçalar

function Box({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <View style={st.box}>
      {label !== undefined && <Text style={st.label}>{label}</Text>}
      {children}
    </View>
  );
}

function TextBtn({ label, onPress, a11y, testID }: { label: string; onPress: () => void; a11y?: string; testID?: string }) {
  return (
    <Pressable onPress={onPress} style={st.btn} accessibilityRole="button" accessibilityLabel={a11y ?? label} hitSlop={4} testID={testID}>
      <Text style={st.btnText}>{label}</Text>
    </Pressable>
  );
}

// "önerilen" rozeti (yön ve kayıt türü seçeneklerinde)
export function SuggestedBadge() {
  return (
    <View style={st.badge}>
      <Text style={st.badgeText}>önerilen</Text>
    </View>
  );
}

// ---------------------------------------------------------------- 1. ad

export function NameSuggest({ sug, clean, current, onUse }: {
  sug: Suggestion | null; clean: string | null; current: string; onUse: (name: string) => void;
}) {
  const same = (a: string) => a.trim().toLocaleLowerCase('tr') === current.trim().toLocaleLowerCase('tr');
  const named = sug?.name && !same(sug.name) ? sug.name : null;
  const cleaned = !named && !sug?.entry && clean && !same(clean) ? clean : null;
  const value = named ?? cleaned;
  if (!value) return null;
  return (
    <Box>
      <View style={st.row}>
        <Text style={st.text}><Text style={st.label}>Öneri  </Text>{named ? `Önerilen ad: ${named}` : `Davranışın kendisini yaz: ${cleaned}`}</Text>
        <TextBtn label="Kullan" a11y={`Kullan: ${value}`} onPress={() => { onUse(value); applied('name'); }} />
      </View>
    </Box>
  );
}

// ---------------------------------------------------------------- 1b. alışkanlık → rutin önerisi

export type RoutineCtx = Pick<ClientCtx, 'client' | 'me' | 'data'>;

// Önerilen adımlardan geçici rutin (standart rutin önerisi penceresinde seçili gelir; çocukta olan ya da bekleyen adımları
// RoutineSheet'in draftOf'u kendisi çıkarır). Şablonun beceri, kategori, zorluk ve incisi katalogdaki gibi taşınır.
function offerRoutine(entry: LibraryEntry | null, text: string, steps: (StepTemplate & { difficulty: Difficulty; coins: number })[]): Routine {
  // Ad: kütüphane kaydının adı (yoksa yazılan metnin sadeleşmişi) + "rutini". "-ma / -me" ile biten ad tek başına olumsuz emir gibi
  // okunabiliyor ("Spor yapma"); "rutini" eki bunu giderir. Sunucu sınırı 60 karakter.
  const base = (entry?.title ?? cleanName(text) ?? text).trim().replace(/[\s.]+$/, '');
  const name = (!base ? 'Önerilen rutin' : /rutini$/i.test(base) ? base : `${base} rutini`).slice(0, 60).trim();
  const key = `suggest:${entry?.key ?? 'habit'}`;
  return {
    id: key, key, source: 'catalog', title: name, subtitle: 'Öneriden', icon: 'sparkles-outline', tint: LILAC, repeat: 'daily', ages: [],
    tasks: steps.map((t) => ({
      id: t.key, title: t.title, emoji: t.emoji, skill: t.skill, category: (t.category as Category) ?? null, template_key: t.key,
      difficulty: t.difficulty, coins: t.coins, time: '',
    })),
  };
}

// "Rutin önerisi hazırla" standart rutin önerisi sayfasını alttan açar (kullanıcı isteği 7 Aralık 2026: hızlı gönderim yok,
// standart adımlar farklılaşmaz); gönderim orada, standart yoldan. Pencere bu formun penceresinin içinde çizilir (iOS kuralı).
export function RoutineOffer({ entry, text, ctx }: { entry: LibraryEntry | null; text: string; ctx: RoutineCtx }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const band = childBand(ctx.data.child);
  const routine = useMemo(() => {
    const steps = findSteps(entry?.routine?.find ?? stemsFromText(text), TEMPLATES, band);
    return steps.length ? offerRoutine(entry, text, steps) : null;
  }, [entry, text, band]);

  return (
    <Box label="Öneri">
      <Text style={st.text}>Bu bir alışkanlık gibi görünüyor. Rutin olarak izlemek daha uygun: çocuk adımı oyunda işaretler, sen onay oranını görürsün.</Text>
      {sent !== null ? (
        <View style={st.row}>
          <Ionicons name="checkmark-circle" size={18} color={colors.ok} />
          <Text style={st.text}>{sent} adım aileye önerildi. Ev Rutinleri › Önerdiklerin'de görünür.</Text>
        </View>
      ) : (
        <TextBtn label={routine ? 'Rutin önerisi hazırla' : 'Rutin öner'} onPress={() => setOpen(true)} testID="routine-offer-open" />
      )}
      <SuggestWindow visible={open} client={ctx.client} me={ctx.me} data={ctx.data} preset={routine}
        onClose={() => setOpen(false)}
        onSent={(n) => { setOpen(false); setSent(n); track('behavior.suggest_routine', { n }); }} />
    </Box>
  );
}

// ---------------------------------------------------------------- 3. açıklama

export function DescSuggest({ entry, onAdd }: { entry: LibraryEntry; onAdd: (text: string) => void }) {
  return (
    <Box label="Öneri">
      <Text style={st.text}>{entry.description}</Text>
      <TextBtn label="Ekle" a11y="Açıklamayı ekle" onPress={() => { onAdd(entry.description); applied('description'); }} />
    </Box>
  );
}

// ---------------------------------------------------------------- 4. stratejiler

export function StrategySuggest({ entry, current, full, onAdd }: {
  entry: LibraryEntry; current: string[]; full: boolean; onAdd: (list: string[]) => void;
}) {
  const left = missingFrom(current, entry.strategies);
  if (!left.length || full) return null;
  return (
    <Box>
      <View style={st.row}>
        <Text style={[st.label, { flex: 1, minWidth: 0 }]}>Öneri</Text>
        {left.length > 1 && <TextBtn label="Hepsini ekle" a11y="Önerilen stratejilerin hepsini ekle" onPress={() => { onAdd(left); applied('strategies'); }} />}
      </View>
      {left.map((s) => (
        <View key={s} style={st.row}>
          <Text style={st.text}>{s}</Text>
          <TextBtn label="+ Ekle" a11y={`Strateji ekle: ${s}`} onPress={() => { onAdd([s]); applied('strategy'); }} />
        </View>
      ))}
    </Box>
  );
}

// ---------------------------------------------------------------- 5. kayıt türü

export function LogWhy({ entry }: { entry: LibraryEntry }) {
  return <Text style={st.why}>{entry.logWhy}</Text>;
}

// ---------------------------------------------------------------- 6. tetikleyici / sonuç

export function OptionSuggest({ items, current, full, field, onAdd }: {
  items: string[]; current: string[]; full: boolean; field: 'antecedents' | 'consequences'; onAdd: (list: string[]) => void;
}) {
  const left = missingFrom(current, items);
  if (!left.length || full) return null;
  return (
    <Box>
      <View style={st.row}>
        <Text style={[st.label, { flex: 1, minWidth: 0 }]}>Önerilen:</Text>
        {left.length > 1 && <TextBtn label="Hepsini ekle" onPress={() => { onAdd(left); applied(field); }} />}
      </View>
      <View style={st.chips}>
        {left.map((s) => (
          <Pressable key={s} onPress={() => { onAdd([s]); applied(field); }} style={st.chip} accessibilityRole="button" accessibilityLabel={`Ekle: ${s}`} hitSlop={4}>
            <Text style={st.chipText}>+ {s}</Text>
          </Pressable>
        ))}
      </View>
    </Box>
  );
}

const st = StyleSheet.create({
  box: { marginTop: -6, backgroundColor: LILAC, borderWidth: 1, borderColor: LILAC_LINE, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  label: { fontSize: 12.5, fontWeight: '700', color: LILAC_INK },
  text: { fontSize: 13.5, color: colors.text, lineHeight: 19, flex: 1, minWidth: 0 },
  small: { fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  why: { fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  error: { fontSize: 13, color: colors.danger, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, alignSelf: 'flex-start', flexShrink: 0 },
  btnText: { fontSize: 13.5, fontWeight: '700', color: LILAC_INK, textDecorationLine: 'underline' },
  badge: { backgroundColor: LILAC, borderWidth: 1, borderColor: LILAC_LINE, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1, alignSelf: 'center' },
  badgeText: { fontSize: 11, fontWeight: '700', color: LILAC_INK },
  panel: { gap: 6, paddingTop: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: 1, borderTopColor: LILAC_LINE },
  emoji: { fontSize: 16, flexShrink: 0 },
  stepTitle: { fontSize: 13.5, color: colors.text, flex: 1, minWidth: 0 },
  cta: { height: 44, marginTop: 4, alignSelf: 'flex-start', paddingHorizontal: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 4 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: LILAC_LINE, backgroundColor: colors.card },
  chipText: { fontSize: 13, fontWeight: '600', color: LILAC_INK },
});
