import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { inColumn } from '../../lib/pageEdges';
import { colors, radius, shadow, Difficulty, difficultyMeta, MAX_TASK_COINS, glass, pageBg } from '../../theme';
import { IconButton, Segmented, Toggle, Label } from '../../components/ui';
import DateField from '../../components/DateField';
import { categories, Template } from '../../templates';
import { tap } from '../../lib/haptics';
import { SKILL_LABEL, skillOf, normalizeCategory } from '../../skills';
import { DAY_SHORT, fromISO, todayISO } from '../../dates';
import type { Suggestion, SuggestionInput, RepeatKind } from '../../lib/clinic';
import { errorText } from '../../lib/errors';
import { Modal } from '../../components/KeyboardSpace';
import { upperTr } from '../../lib/trCase';
import { currentProps } from '../../lib/a11y';

// Uzmanın görev önerisi: ParentApp "Görev Oluştur" (şablon seçimi) + "Görev ayrıntıları" ekranlarının birebir aynısı.
// Ebeveyn kabul edince ParentApp görevi bu alanlarla açar (ortak/sozlesme/akislar.md 5.4).
// Farklar yalnız uzmana özgü: tek çocuk (danışan), "Ebeveyne not" alanı, "Görevi ata" yerine "Öneriyi gönder".

export default function SuggestionEditor({ visible, childName, editing, start = null, onClose, onSubmit, onWithdraw }: {
  visible: boolean;
  childName: string;
  editing?: Suggestion | null;
  // Aileye öner sayfasında adımlar seçildiyse ("Devam") ya da "Kendi adımını yaz": doğrudan ayrıntılar;
  // "Geri" pencereyi kapatır, seçim o sayfada durur
  start?: { picked: Template[]; custom: boolean } | null;
  onClose: () => void;
  onSubmit: (list: SuggestionInput[]) => Promise<void>;
  onWithdraw?: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && (
        <Details childName={childName} editing={editing ?? undefined} picked={start?.picked ?? []} custom={start?.custom ?? false}
          onBack={onClose} onClose={onClose} onSubmit={onSubmit} onWithdraw={onWithdraw} />
      )}
    </Modal>
  );
}

/* ---------- Görev ayrıntıları (ParentApp TaskDetailsScreen) ---------- */

function Details({ childName, editing, picked, custom, onBack, onClose, onSubmit, onWithdraw }: {
  childName: string; editing?: Suggestion; picked: Template[]; custom: boolean;
  onBack: () => void; onClose: () => void; onSubmit: (list: SuggestionInput[]) => Promise<void>; onWithdraw?: () => void;
}) {
  const { bottom: bottomInset } = useSafeAreaInsets();
  const initialDifficulty: Difficulty = editing?.difficulty ?? picked[0]?.difficulty ?? 'easy';
  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [coins, setCoins] = useState(String(editing?.coins ?? picked[0]?.coins ?? difficultyMeta[initialDifficulty].coins));
  // Kendi yazdığı görevde kategori seçilir; beceri kategoriden gelir (ortak ekonomi.md 5B)
  const [category, setCategory] = useState(normalizeCategory(editing?.category));
  const [startDate, setStartDate] = useState<string>(editing?.start_date || todayISO());
  const [recurring, setRecurring] = useState(editing?.recurring ?? false);
  const [repeatKind, setRepeatKind] = useState<RepeatKind>(editing?.repeat_kind ?? 'daily');
  const [repeatDays, setRepeatDays] = useState<number[]>(editing?.repeat_days ?? []);
  const [endDate, setEndDate] = useState<string | undefined>(editing?.end_date ?? undefined);
  const [reminder, setReminder] = useState<string | undefined>(editing?.reminder ?? undefined);
  const [requiresReview, setRequiresReview] = useState(editing?.requires_review ?? true);
  const [note, setNote] = useState(editing?.note ?? '');
  const [busy, setBusy] = useState(false);

  const isPast = startDate < todayISO();
  const canTitle = !!editing || custom;

  // Haftalık/aylık seçilince gün seçili değilse başlangıç tarihinin gününü öner
  const chooseKind = (k: RepeatKind) => {
    setRepeatKind(k);
    const d = fromISO(startDate);
    if (k === 'weekly') setRepeatDays(repeatKind === 'weekly' && repeatDays.length ? repeatDays : [((d.getDay() + 6) % 7) + 1]);
    else if (k === 'monthly') setRepeatDays(repeatKind === 'monthly' && repeatDays.length ? repeatDays : [d.getDate()]);
    else setRepeatDays([]);
  };
  const toggleDay = (n: number) =>
    setRepeatDays((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n].sort((a, b) => a - b)));

  const submit = async () => {
    if (canTitle && !title.trim()) return Alert.alert('Adımın adı gerekli');
    if (canTitle && !category) return Alert.alert('Kategori seç', 'Adımın becerisi kategoriden gelir.');
    if (recurring && endDate && endDate < startDate) return Alert.alert('Son tarih başlangıçtan önce olamaz');
    if (recurring && repeatKind !== 'daily' && repeatDays.length === 0) {
      return Alert.alert(repeatKind === 'weekly' ? 'Haftanın en az bir gününü seç' : 'Ayın en az bir gününü seç');
    }
    const common = {
      description: description.trim(),
      difficulty,
      coins: Math.min(MAX_TASK_COINS, Math.max(0, parseInt(coins || '0', 10) || 0)),
      start_date: startDate,
      recurring,
      repeat_kind: recurring ? repeatKind : ('daily' as RepeatKind),
      repeat_days: recurring && repeatKind !== 'daily' ? repeatDays : [],
      end_date: recurring ? endDate ?? null : null,
      reminder: reminder ?? null,
      requires_review: requiresReview,
      note: note.trim(),
    };
    const list: SuggestionInput[] = editing
      ? [{ ...common, title: title.trim(), emoji: editing.emoji, skill: skillOf(category!), category, template_key: editing.template_key }]
      : custom
        ? [{ ...common, title: title.trim(), emoji: '⭐', skill: skillOf(category!), category, template_key: null }]
        : picked.map((t) => ({ ...common, title: t.title, emoji: t.emoji, skill: t.skill, category: t.category, template_key: t.id }));
    setBusy(true);
    try {
      await onSubmit(list);
    } catch (e) {
      Alert.alert(editing ? 'Öneri güncellenemedi' : 'Öneri gönderilemedi', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.column}>
      <View style={styles.top}>
        <IconButton name="chevron-back" label="Geri" onPress={onBack} />
        <Text style={styles.topTitle}>{editing ? 'Öneriyi düzenle' : 'Adım ayrıntıları'}</Text>
        <IconButton name="close" label="Kapat" onPress={onClose} />
      </View>

      {isPast && (
        <View style={inColumn(720)}>
        <View style={styles.banner}>
          <Ionicons name="information-circle" size={18} color={colors.medium.fg} />
          <Text style={{ flex: 1, fontSize: 13, color: colors.medium.fg }}>Geçmiş bir gün seçtiniz; ebeveyn kabul ederse adım o gün başlar.</Text>
        </View>
        </View>
      )}

      <ScrollView keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        <View style={{ ...inColumn(720), padding: 20, paddingBottom: 140 }}>
        {canTitle ? (
          <>
            <Label>Adımın adı</Label>
            <TextInput accessibilityLabel="Adımın adı" value={title} onChangeText={setTitle} placeholder="Örn. Çantanı hazırla" placeholderTextColor={colors.muted}
              style={styles.input} maxLength={120} />
            <Label>Kategori</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.map((c) => {
                const on = category === c.id;
                return (
                  <Pressable key={c.id} onPress={() => setCategory(c.id)} accessibilityRole="radio" aria-checked={on}
                    style={[styles.catChip, on && { ...glass.ink, backgroundColor: colors.ink }]}>
                    <Text style={{ fontSize: 13, color: on ? colors.onInk : colors.text, fontWeight: on ? '700' : '500' }}>{c.emoji}  {c.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.skillHint}>
              {category ? `Bu adım çocuğun oyundaki ${SKILL_LABEL[skillOf(category)]} becerisine yıldız kazandırır.` : 'Kategoriyi seç; adımın becerisi kategoriden gelir.'}
            </Text>
          </>
        ) : (
          <>
            <Label>Seçilen adımlar</Label>
            {picked.map((t) => (
              <Text key={t.id} style={{ fontSize: 15, color: colors.text, marginBottom: 4 }}>{t.emoji}  {t.title}</Text>
            ))}
          </>
        )}

        <Label>Açıklama (isteğe bağlı)</Label>
        <TextInput accessibilityLabel="Açıklama (isteğe bağlı)" value={description} onChangeText={setDescription} multiline maxLength={1000}
          placeholder="Çocuğa kısa bir ipucu yaz" placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 76, textAlignVertical: 'top' }]} />

        <Label>Çocuk ve ödül</Label>
        <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 10, ...glass.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.initial}>
              <Text style={{ fontWeight: '700', color: colors.text }}>{upperTr((childName || '?').slice(0, 1))}</Text>
            </View>
            <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: colors.text }}>{childName}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Segmented<Difficulty>
                options={(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => ({ id: d, label: difficultyMeta[d].label }))}
                value={difficulty}
                onChange={(d) => { setDifficulty(d); setCoins(String(difficultyMeta[d].coins)); }}
              />
            </View>
            <View style={styles.coinBox}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.pearl, borderWidth: 1, borderColor: colors.pearlEdge }} />
              <TextInput value={coins} keyboardType="number-pad" maxLength={2} accessibilityLabel="Ödül (inci)"
                onChangeText={(v) => {
                  const digits = v.replace(/[^0-9]/g, '');
                  setCoins(digits && Number(digits) > MAX_TASK_COINS ? String(MAX_TASK_COINS) : digits);
                }}
                style={{ width: 36, fontSize: 14, fontWeight: '700', color: colors.text, padding: 0 }} />
            </View>
          </View>
        </View>

        <Label>Başlangıç tarihi</Label>
        <DateField mode="date" value={startDate} onChange={(v) => v && setStartDate(v)} placeholder="Tarih seç" />

        <Label>Program</Label>
        <Segmented
          options={[{ id: 'once', label: 'Tek seferlik' }, { id: 'repeat', label: 'Tekrarlayan' }]}
          value={recurring ? 'repeat' : 'once'}
          onChange={(v) => setRecurring(v === 'repeat')}
        />
        {recurring && (
          <View style={styles.repeatBox}>
            <Segmented<RepeatKind>
              options={[{ id: 'daily', label: 'Her gün' }, { id: 'weekly', label: 'Haftalık' }, { id: 'monthly', label: 'Aylık' }]}
              value={repeatKind}
              onChange={chooseKind}
            />
            {repeatKind === 'weekly' && (
              <>
                <Text style={styles.repeatHint}>Hangi günler? (birden fazla seçebilirsin)</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  {DAY_SHORT.map((d, i) => <DayDot key={d} label={d} on={repeatDays.includes(i + 1)} onPress={() => toggleDay(i + 1)} size={40} />)}
                </View>
              </>
            )}
            {repeatKind === 'monthly' && (
              <>
                <Text style={styles.repeatHint}>Ayın hangi günleri? (birden fazla seçebilirsin)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {Array.from({ length: 31 }, (_, i) => (
                    <DayDot key={i} label={String(i + 1)} on={repeatDays.includes(i + 1)} onPress={() => toggleDay(i + 1)} size={38} />
                  ))}
                </View>
                {repeatDays.some((x) => x > 28) && <Text style={styles.sub}>29, 30 ve 31 olmayan aylarda adım ayın son gününe atanır.</Text>}
              </>
            )}
            <View style={styles.summary}>
              <Ionicons name="repeat" size={16} color={colors.ink} />
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.text }}>{repeatSummary(repeatKind, repeatDays)}</Text>
            </View>
            <Text style={[styles.sub, { marginTop: 4 }]}>Son tarih (isteğe bağlı · boş bırakırsan sürekli tekrar eder)</Text>
            <DateField mode="date" value={endDate} onChange={setEndDate} placeholder="Son tarih seç" clearable />
          </View>
        )}

        <Label>Hatırlatma saati (isteğe bağlı)</Label>
        <Text style={[styles.sub, { marginTop: -2, marginBottom: 8 }]}>
          Bir saat seçersen adımın günü o saatte çocuğa hatırlatma gider. Boş bırakırsan hatırlatma gönderilmez.
        </Text>
        <DateField mode="time" value={reminder} onChange={setReminder} placeholder="Saat seç (ör. 19:00)" clearable />

        <View style={[styles.switchRow, { marginTop: 20 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>İnceleme gerekli</Text>
            <Text style={styles.sub}>Kapalıysa tamamlanınca otomatik onaylanır</Text>
          </View>
          <Toggle label="İnceleme gerekli" value={requiresReview} onChange={setRequiresReview} />
        </View>

        <Label>Ebeveyne not (isteğe bağlı)</Label>
        <TextInput accessibilityLabel="Ebeveyne not (isteğe bağlı)" value={note} onChangeText={setNote} multiline maxLength={300}
          placeholder="Neden bu sorumluluk, ebeveyn nasıl desteklesin?" placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]} />
        <Text style={styles.sub}>Ebeveyn öneriyi Leikki'de görür; ekleyip eklememek ve ayarları değiştirmek ebeveynin kararıdır.</Text>

        {editing && onWithdraw && (
          <Pressable accessibilityRole="button" onPress={onWithdraw} style={{ marginTop: 32, alignItems: 'center', padding: 12 }}>
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Öneriyi geri çek</Text>
          </Pressable>
        )}
        </View>
      </ScrollView>

      </View>
      <View style={[styles.bottom, { paddingBottom: 12 + Math.max(bottomInset, 12) }]}>
        <Pressable style={[styles.cta, busy && { opacity: 0.7 }]} onPress={() => { tap(); submit(); }} disabled={busy} accessibilityRole="button">
          {busy ? <ActivityIndicator color={colors.onInk} /> : (
            <Text style={styles.ctaText}>{editing ? 'Kaydet' : picked.length > 1 ? `Önerileri gönder · ${picked.length}` : 'Öneriyi gönder'}</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function DayDot({ label, on, onPress, size }: { label: string; on: boolean; onPress: () => void; size: number }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} accessibilityLabel={label} {...currentProps(on)}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', ...(on ? glass.ink : glass.control), backgroundColor: on ? colors.ink : colors.inset }}>
      <Text style={{ fontSize: label.length > 2 ? 11 : 13, fontWeight: '700', color: on ? colors.onInk : colors.text }}>{label}</Text>
    </Pressable>
  );
}

export function repeatSummary(kind: RepeatKind, days: number[]) {
  if (kind === 'daily') return 'Her gün tekrar eder';
  if (!days.length) return 'Gün seçilmedi';
  if (kind === 'weekly') {
    if (days.length === 7) return 'Haftada 7 gün (her gün)';
    return `Haftada ${days.length} gün: ${days.map((d) => DAY_SHORT[d - 1]).join(', ')}`;
  }
  return `Ayda ${days.length} kez: her ayın ${days.join(', ')}. günü`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  // geniş ekranda (web, iPad "Web görünümü") alanlar bütün pencereye yayılmasın: Öner sayfasıyla aynı sütun
  column: { flex: 1 },
  top: { ...inColumn(720), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  topTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, marginHorizontal: 20, marginTop: 14, paddingHorizontal: 14, height: 46, ...glass.card },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, ...shadow.card },
  skillHint: { fontSize: 12, color: colors.muted, marginTop: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.medium.bg, marginHorizontal: 20, marginTop: 12, padding: 12, borderRadius: radius.sm },
  input: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, fontSize: 15, color: colors.text, ...glass.card },
  initial: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  coinBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.inset, borderRadius: radius.sm, paddingHorizontal: 12, height: 40 },
  repeatBox: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginTop: 10, gap: 10, ...glass.card },
  repeatHint: { fontSize: 12, color: colors.muted },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.inset, borderRadius: radius.sm, padding: 10 },
  sub: { fontSize: 12, color: colors.muted, marginTop: 6, marginBottom: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: 14, ...glass.card },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.fadeBg, paddingHorizontal: 20, paddingTop: 10 },
  cta: { width: '100%', maxWidth: 680, alignSelf: 'center', height: 52, borderRadius: radius.pill, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: colors.onInk, fontSize: 15, fontWeight: '700' },
});
