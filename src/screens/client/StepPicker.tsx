// Hazır adım kataloğu: kategori ve yaş süzgeci, çoklu seçim listesi (Moyo Ebeveyn "Rutin ekle" ekranıyla aynı mantık).
// Kendi kaydırması yoktur: çağıranın ScrollView'unda satır içi çizilir. Katalog uzun (~300 adım): telefon yavaşlamasın
// diye ilk 30 satır, sonra "Daha fazla göster". Aileye öner sayfasında (SuggestionsTab) ve SuggestionEditor'ın seçim adımında.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, glass } from '../../theme';
import { ChipBar, DifficultyBadge } from '../../components/ui';
import { categories, templates, Template, ageGroups, AgeGroup, Category } from '../../templates';
import { SKILL_LABEL } from '../../skills';
import { tap, tick } from '../../lib/haptics';
import { lowerTr } from '../../lib/trCase';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Filter = 'all' | Category;
const PAGE = 30;

// Ad karşılaştırması (ailede olan / bekleyen adımı işaretlemek için)
export const titleKey = (s: string) => lowerTr(s.trim());

export default function StepPicker({ query, picked, onToggle, onCustom, takenLabel, defaultAge = null, bleed = 0 }: {
  query: string;
  picked: string[];
  onToggle: (id: string) => void;
  onCustom?: () => void;                       // verilirse listenin sonunda "Kendi adımını yaz" satırı
  takenLabel?: (t: Template) => string | null; // "Ailede var" / "Öneride bekliyor": yalnız işaret, seçim engellenmez
  defaultAge?: AgeGroup | null;                // çocuğun yaş grubu (bilinmiyorsa bütün yaşlar)
  bleed?: number;                              // çip şeritleri çağıranın kenar boşluğuna taşsın
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [age, setAge] = useState<'all' | AgeGroup>(defaultAge ?? 'all');
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    const q = titleKey(query);
    return templates.filter((t) => (filter === 'all' || t.categories.includes(filter))
      && (age === 'all' || t.ages.includes(age))
      && (!q || lowerTr(t.title).includes(q)))
      // seçili kategori ana kategorisi olan şablonlar önce (öbürleri yalnız süzgeç etiketiyle gelir)
      .sort((a, b) => (filter === 'all' ? 0 : Number(b.category === filter) - Number(a.category === filter)));
  }, [filter, age, query]);
  useEffect(() => setLimit(PAGE), [filter, age, query]);

  const shown = list.slice(0, limit);
  const rest = list.length - shown.length;
  const strip = (node: React.ReactNode, h: number) => (
    <View style={{ height: h, justifyContent: 'center', marginHorizontal: -bleed }}>{node}</View>
  );

  return (
    <View>
      {strip(
        <ChipBar<Filter>
          options={[{ id: 'all', label: 'Tüm adımlar', icon: 'apps-outline' }, ...categories.map((c) => ({ id: c.id as Filter, label: `${c.emoji}  ${c.label}` }))]}
          value={filter} onChange={setFilter} inset={bleed}
        />, 56)}
      {strip(
        <ChipBar<'all' | AgeGroup>
          options={[{ id: 'all', label: 'Tüm yaşlar' }, ...ageGroups.map((a) => ({ id: a.id as 'all' | AgeGroup, label: a.label }))]}
          value={age} onChange={setAge} inset={bleed}
        />, 52)}
      <Text style={styles.hint}>Birden fazla adım seçip tek seferde önerebilirsin.</Text>

      <View style={styles.box}>
        {shown.length === 0 && <Text style={styles.empty}>Sonuç bulunamadı.</Text>}
        {shown.map((t, i) => {
          const on = picked.includes(t.id);
          const tag = takenLabel?.(t) ?? null;
          return (
            <Pressable key={t.id} testID="suggest-step" onPress={() => { tick(); onToggle(t.id); }}
              accessibilityRole="checkbox" aria-checked={on}
              accessibilityLabel={`${t.title}${tag ? `, ${tag}` : ''}`}
              style={({ pressed }) => [styles.row, i > 0 && styles.sep, on && { backgroundColor: colors.inset }, pressed && { opacity: 0.85 }]}>
              <Text style={{ fontSize: 22 }}>{t.emoji}</Text>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={styles.title}>{t.title}</Text>
                <View style={styles.metaRow}>
                  <DifficultyBadge d={t.difficulty} coins={t.coins} />
                  <Text style={styles.meta} numberOfLines={1}>{SKILL_LABEL[t.skill]}</Text>
                  {!!tag && <Text style={styles.tag}>{tag}</Text>}
                </View>
              </View>
              <View style={[styles.check, on && styles.checkOn]}>
                {on && <Ionicons name="checkmark" size={15} color={colors.onInk} />}
              </View>
            </Pressable>
          );
        })}
        {rest > 0 && (
          <Pressable onPress={() => setLimit((l) => l + PAGE)} accessibilityRole="button" accessibilityLabel={`Daha fazla göster, ${rest} adım`}
            style={[styles.more, styles.sep]}>
            <Text style={styles.moreText}>Daha fazla göster ({rest})</Text>
          </Pressable>
        )}
      </View>

      {onCustom && (
        <Pressable testID="suggest-custom" onPress={() => { tap(); onCustom(); }} accessibilityRole="button" accessibilityLabel="Kendi adımını yaz"
          style={({ pressed }) => [styles.custom, pressed && { opacity: 0.85 }]}>
          <View style={styles.customIcon}><Ionicons name="create-outline" size={18} color={colors.ink} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title}>Kendi adımını yaz</Text>
            <Text style={styles.meta}>Aradığını bulamadıysan adı ve kategoriyi sen belirle.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

// Seçim yapılınca pencerenin altında yapışık çubuk (çağıranın kabuğu ScrollView'un dışında çizer)
export type PickBarState = { n: number; onContinue: () => void; onClear: () => void };
// `inline`: pencerenin altında değil, sayfanın içinde çizilir; altta ekran çizgisi payı bırakmaz.
export function PickBar({ n, onContinue, onClear, inline }: PickBarState & { inline?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, !inline && { paddingBottom: 12 + bottom }]}>
      <View style={styles.barRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.barCount}>{n} adım seçildi</Text>
        <Pressable onPress={onClear} hitSlop={10} accessibilityRole="button" accessibilityLabel="Seçimi temizle">
          <Text style={styles.barClear}>Temizle</Text>
        </Pressable>
      </View>
      <Pressable testID="suggest-continue" onPress={() => { tap(); onContinue(); }} accessibilityRole="button"
        accessibilityLabel={`Devam, ${n} adım`} style={({ pressed }) => [styles.barBtn, pressed && { opacity: 0.85 }]}>
        <Text style={styles.barBtnText}>Devam</Text>
      </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12, color: colors.muted, marginTop: 4, marginBottom: 10 },
  box: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...glass.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  title: { fontSize: 15, fontWeight: '600', color: colors.text, flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { fontSize: 12, color: colors.muted, flexShrink: 1 },
  tag: { fontSize: 11, fontWeight: '600', color: colors.muted, backgroundColor: colors.inset, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  checkOn: { ...glass.ink, backgroundColor: colors.ink, borderWidth: 0 },
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  custom: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.card, borderRadius: radius.md, ...glass.card },
  customIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  // geniş ekranda çubuk pencere boyunca uzanır, içeriği sayfanın sütununda (720) kalır
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', maxWidth: 680, alignSelf: 'center' },
  bar: { backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, ...shadow.sheet },
  barCount: { fontSize: 15, fontWeight: '700', color: colors.text },
  barClear: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 2 },
  barBtn: { height: 50, paddingHorizontal: 28, borderRadius: radius.pill, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  barBtnText: { color: colors.onInk, fontSize: 15, fontWeight: '700' },
});
