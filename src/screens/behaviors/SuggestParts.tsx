// Hedef davranış formu › öneriler (7 Aralık 2026, kullanıcı isteği "öneri sistemi"; ortak akislar.md 24.1).
// Uzman "Hedef davranış" alanına yazınca ad cihazda kütüphaneyle eşleşir (src/lib/behaviorSuggest.ts; yapay zekâ ve ağ yok).
// Öneriler ilgili alanın hemen altında, tek bir görünümle (açık leylak kutu, "Öneri" etiketi); hiçbiri kendiliğinden uygulanmaz,
// "Kullan" / "Ekle" ile gelir, uygulanan kaybolur, elle yazmak her zaman açık.
// Alışkanlık gibi görünen adda rutin önerisi: hazır adım kataloğundan uyan en çok 4 adım, aynı pencerenin içinde (iOS'ta açık
// pencerenin üstüne ikinci pencere açılmaz) işaretli satırlar + "Aileye öner (n)" → tek adım önerileri (addSuggestions).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, Difficulty } from '../../theme';
import { Cta } from '../../components/ui';
import { track } from '../../lib/track';
import { todayISO } from '../../dates';
import { addSuggestions, listSuggestions, Client, SuggestionInput, Category } from '../../lib/clinic';
import { errorText } from '../../lib/errors';
import {
  suggest, cleanName, findSteps, stemsFromText, missingFrom, Library, LibraryEntry, Suggestion, StepTemplate,
} from '../../lib/behaviorSuggest';
import libraryJson from '../../data/behaviorLibrary.json';
import catalogJson from '../../data/taskTemplates.json';

const LIBRARY = libraryJson as unknown as Library;
const TEMPLATES = (catalogJson as { templates: unknown[] }).templates as (StepTemplate & { difficulty: Difficulty; coins: number })[];
export const DEBOUNCE_MS = 350;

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

function TextBtn({ label, onPress, a11y }: { label: string; onPress: () => void; a11y?: string }) {
  return (
    <Pressable onPress={onPress} style={st.btn} accessibilityRole="button" accessibilityLabel={a11y ?? label} hitSlop={4}>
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

export type RoutineCtx = { client: Client; by: string; band: string | null; sample: boolean; taken: string[] };

// Hazır adımdan tek adım önerisi: her gün, kategori / beceri / zorluk / inci şablondan, ebeveyn onayıyla
const stepInput = (t: StepTemplate & { difficulty: Difficulty; coins: number }): SuggestionInput => ({
  title: t.title, emoji: t.emoji, skill: t.skill, description: '', category: t.category as Category, template_key: t.key,
  difficulty: t.difficulty, coins: t.coins, start_date: todayISO(), recurring: true, repeat_kind: 'daily', repeat_days: [],
  end_date: null, reminder: null, requires_review: true, note: '',
});

export function RoutineOffer({ entry, text, ctx }: { entry: LibraryEntry | null; text: string; ctx: RoutineCtx }) {
  const [open, setOpen] = useState(false);
  // Ailede karar bekleyen ya da taslaktaki öneriler de "var" sayılır (Ev Rutinleri › Aileye öner'deki kuralla aynı): aynı adım iki kez gitmez
  const [pending, setPending] = useState<string[]>([]);
  useEffect(() => {
    if (!open || ctx.sample) return;
    let live = true;
    listSuggestions(ctx.client.link_id)
      .then((x) => { if (live) setPending(x.filter((y) => y.status === 'pending' || y.status === 'draft').map((y) => y.title)); })
      .catch(() => {});
    return () => { live = false; };
  }, [open, ctx.sample, ctx.client.link_id]);
  const steps = useMemo(() => {
    const taken = new Set([...ctx.taken, ...pending].map((x) => x.trim().toLocaleLowerCase('tr')));
    return findSteps(entry?.routine?.find ?? stemsFromText(text), TEMPLATES, ctx.band)
      .filter((t) => !taken.has(t.title.trim().toLocaleLowerCase('tr')));
  }, [entry, text, ctx.band, ctx.taken, pending]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const picked = steps.filter((t) => !off.has(t.key));
  const toggle = (k: string) => setOff((x) => { const n = new Set(x); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const send = async () => {
    if (!picked.length || busy) return;
    setBusy(true); setError(null);
    try {
      await addSuggestions(ctx.client, ctx.by, picked.map(stepInput));
      track('behavior.suggest_routine', { n: picked.length });
      setSent(picked.length);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box label="Öneri">
      <Text style={st.text}>Bu bir alışkanlık gibi görünüyor. Rutin olarak izlemek daha uygun: çocuk adımı oyunda işaretler, sen onay oranını görürsün.</Text>
      {sent !== null ? (
        <View style={st.row}>
          <Ionicons name="checkmark-circle" size={18} color={colors.ok} />
          <Text style={st.text}>{sent} adım aileye önerildi. Ev Rutinleri › Önerdiklerin'de görünür.</Text>
        </View>
      ) : !open ? (
        <TextBtn label="Rutin önerisi hazırla" onPress={() => setOpen(true)} />
      ) : !steps.length ? (
        <Text style={st.text}>Hazır adım bulunamadı. Ev Rutinleri › Aileye öner'den kendi adımını yazabilirsin.</Text>
      ) : (
        <View style={st.panel}>
          <Text style={st.small}>{picked.length} / {steps.length} adım · her gün · ebeveyn onaylar</Text>
          {steps.map((t) => {
            const on = !off.has(t.key);
            return (
              <Pressable key={t.key} onPress={() => toggle(t.key)} style={st.step} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                aria-checked={on} accessibilityLabel={t.title}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? LILAC_INK : colors.faint} />
                <Text style={st.emoji}>{t.emoji}</Text>
                <Text style={st.stepTitle}>{t.title}</Text>
              </Pressable>
            );
          })}
          {ctx.sample
            ? <Text style={st.small}>Örnek ailede gönderilmez.</Text>
            : <Cta label={`Aileye öner (${picked.length})`} onPress={send} busy={busy} disabled={!picked.length} style={st.cta} />}
          {error && <Text style={st.error}>{error}</Text>}
        </View>
      )}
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
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: LILAC_LINE, backgroundColor: '#fff' },
  chipText: { fontSize: 13, fontWeight: '600', color: LILAC_INK },
});
