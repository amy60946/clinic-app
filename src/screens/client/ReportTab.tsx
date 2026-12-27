import { createTurn } from '../../lib/serial';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { markReportSeen } from '../SampleTour';
import { CoachTarget, useCoachEmit } from '../../lib/coach';
import { View, Text, TextInput, Alert, Platform, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { colors, radius, glass, shadow } from '../../theme';
import { Card, Label, Cta, SmallButton, Empty, Segmented, Toggle } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet from '../../components/BottomSheet';
import { progressNote } from '../../lib/progressNote';
import { Goal, listGoals } from '../../lib/clinic';
import { contentBytes } from '../../lib/report';
import { loadSentReports, shareReport, type SentReport } from '../../lib/reportShare';
import { buildTrend, buildDayView, dataAge, WEEK_OPTIONS, DEFAULT_WEEKS } from '../../lib/trendCore';
import { getTrendSource, loadSampleSource, peekTrendSource, type TrendSource } from '../../lib/trendData';
import { buildTrendHtml } from '../../lib/trendHtml';
import { trendContent, aiDraft, checkFamilyComment } from '../../lib/trendShare';
import { parseDate } from '../../lib/metrics';
import { ageText, type ClientCtx } from './ClientScreen';
import TrendView from './report/TrendView';
import TargetsCard from './report/TargetsCard';
import SampleDataWindow, { SampleDataButton, SampleReport } from './SampleDataWindow';
import { track } from '../../lib/track';
import { useClientConfig, REPORT_AI_FLAG, REPORT_V2_FLAG } from '../../lib/clientConfig';
import { errorText } from '../../lib/errors';
import { printReport } from '../../lib/printHtml';

// Danışan › Rapor: Rapor 1 · Davranış trendi (ortak sozlesme/rapor.md §3, Aşama 1). Bugünkü "Ev rutini gözlem raporu"nun
// yerine geçer (rapor.md §10.1 önerisi); ilerleme notu altta "Not oluştur" olarak kalır. Hesap cihazda (trendCore.ts),
// yazdırma statik HTML (trendHtml.ts; web'de betiksiz iframe, iPad'de expo-print), aileye içerik biçimi v1, grafiksiz (§6.2).

// Uzman | Aile görünümü seçimi şimdilik gizli (kullanıcı kararı 7 Aralık 2026); true yapınca geri gelir
const FAMILY_VIEW = false;

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dayText = (iso: string, year = true) => {
  const d = iso.length <= 10 ? parseDate(iso) : new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ''}`;
};
const periodText = (a: string, b: string) => `${dayText(a, a.slice(0, 4) !== b.slice(0, 4))} – ${dayText(b)}`;
const sentAt = (iso: string) => {
  const d = new Date(iso);
  return `${dayText(iso, d.getFullYear() !== new Date().getFullYear())}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// Gönderilen raporlar: sunucuda işlev yoksa 'missing' (eski sunucu: gönderme ve liste görünmez)
type Sent = { state: 'loading' } | { state: 'missing' } | { state: 'ok'; rows: SentReport[] } | { state: 'error'; text: string };
type Src = { state: 'loading' } | { state: 'ok'; src: TrendSource } | { state: 'error'; text: string };

export default function ReportTab({ client, me, data, today, scrollTo, refreshTopics }: ClientCtx) {
  const cfg = useClientConfig();
  const ai = cfg.flag(REPORT_AI_FLAG);
  const v2 = cfg.flag(REPORT_V2_FLAG);
  const childLabel = data.child?.name ?? client.child_name;
  // Bellekte kaynak varsa beklemeden çizilir; danışan verisi arkada yenilenince ekran "yükleniyor"a dönmez ("Moyo Mercek: G2")
  const [src, setSrc] = useState<Src>(() => {
    const s = data.sample ? undefined : peekTrendSource(client.link_id, today, data.abc);
    return s ? { state: 'ok', src: s } : { state: 'loading' };
  });
  // Dönem: "Gün" (son 14 gün, gün gün) ya da hafta sayısı. Seçilmediyse veri 4 haftadan azken Gün, değilse 12 hafta
  // (kullanıcı kararı 15 Aralık 2026). Haftalık görünüm 4 haftalık veriyle açılır; o zamana dek hafta seçenekleri soluk.
  const [sel, setSel] = useState<'days' | number | null>(null);
  const [locked, setLocked] = useState(false);
  const [view, setView] = useState<'u' | 'a'>('u');
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [example, setExample] = useState(false);
  const emit = useCoachEmit();

  const [stale, setStale] = useState(false);   // yenilenemedi: ekrandaki eski veri okunur ama yazdırılmaz, aileye gönderilmez
  const [reading, setReading] = useState(!data.sample);   // okuma sürerken yazdırma ve gönderme beklesin
  const [turn] = useState(createTurn);
  const load = useCallback(async (fresh = false) => {
    const mine = turn();
    if (data.sample) { setSrc({ state: 'ok', src: await loadSampleSource(today) }); return; }
    setSrc((s) => (s.state === 'ok' ? s : { state: 'loading' }));
    setReading(true);
    try {
      const got = await getTrendSource(client.link_id, client.child_id, today, data.abc, fresh);
      if (!mine()) return;
      setSrc({ state: 'ok', src: got });
      setStale(false);   // kilit yalnız başarılı okumayla açılır
    } catch (e) {
      if (!mine()) return;
      setStale(true);
      setSrc((s) => (s.state === 'ok' ? s : { state: 'error', text: `Veri okunamadı, rapor gösterilmiyor. ${errorText(e)}` }));
    } finally { if (mine()) setReading(false); }
  }, [client.link_id, client.child_id, today, data]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!data.sample) markReportSeen(me.id); track('report.trend_open', { weeks: DEFAULT_WEEKS }); }, []);

  const age = useMemo(() => (src.state === 'ok' ? dataAge({ today, behaviors: src.src.behaviors, tasks: src.src.tasks }) : null), [src, today]);
  const weeklyOk = !age || age.weeklyOk;
  const mode: 'days' | number = !weeklyOk ? 'days' : sel ?? DEFAULT_WEEKS;
  const weeks = mode === 'days' ? DEFAULT_WEEKS : mode;
  const built = useMemo(() => {
    if (src.state !== 'ok') return { t: null, partial: false };
    if (mode === 'days') { const d = buildDayView({ ...src.src, today, child: childLabel, strategyBehavior: pick }); return { t: d.trend, partial: d.partial }; }
    return { t: buildTrend({ ...src.src, today, weeks: mode, child: childLabel, strategyBehavior: pick }), partial: false };
  }, [src, today, mode, childLabel, pick]);
  const t = built.t;
  const partial = mode === 'days' && built.partial;   // yalnız verisi 4 haftadan az konular (ya da hiçbiri): aileye gönderilmez
  const dayLabel = `${age && age.days < 14 ? Math.max(1, age.days) : 14} gün`;

  // Uzmanın aileye notu ve aile için yorum taslağı (bayrak `report_ai_family_note`, tanımsızsa kapalı; §3.7)
  const [familyNote, setFamilyNote] = useState('');
  // Uzmanın yorumu: yalnız basılan uzman raporuna girer; sunucuya ve cihaza yazılmaz (ekran kapanınca gider)
  const [clinicianNote, setClinicianNote] = useState('');
  const draft = useMemo(() => (t ? aiDraft(t) : ''), [t]);
  const [comment, setComment] = useState<string | null>(null);
  const [addComment, setAddComment] = useState(false);
  const commentText = comment ?? draft;
  const check = useMemo(() => (t && ai ? checkFamilyComment(commentText, t) : null), [t, ai, commentText]);
  useEffect(() => { if (check && !check.ok) setAddComment(false); }, [check?.ok]);

  const insets = useSafeAreaInsets();
  const halted = stale || reading;
  const print = async () => {
    if (!t || halted) return;
    setBusy(true);
    try {
      track('report.print', { report: 'trend', view });
      await printReport(buildTrendHtml(t, {
        view, child: childLabel, age: ageText(data.child?.birthday ?? null), clinician: [me.name, me.title].filter(Boolean).join(', '),
        prepared: today, partial, clinicianNote: clinicianNote.trim() || undefined, familyNote: familyNote.trim() || undefined, aiComment: ai && addComment ? commentText.trim() : null,
      }));
      emit('report_action');
    } catch (e) {
      Alert.alert('Rapor açılamadı', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  // Raporu aileye gönder (ortak akislar.md 27.2): önce ailenin göreceği sürüm açılır, uzman onu görüp gönderir
  const [sent, setSent] = useState<Sent>(data.sample ? { state: 'missing' } : { state: 'loading' });
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const viewKey = `${client.link_id}|${mode}|${today}`;
  const canShare = !data.sample && (sent.state === 'ok' || sent.state === 'error');

  const loadSent = useCallback(async (log = false) => {
    if (data.sample) return;
    try {
      const rows = await loadSentReports(client.link_id);
      if (!rows) { setSent({ state: 'missing' }); return; }
      setSent({ state: 'ok', rows });
      if (log) track('report.sent_list', { n: rows.length });
    } catch (e) {
      setSent({ state: 'error', text: errorText(e) });
    }
  }, [client.link_id, data.sample]);
  useEffect(() => { loadSent(true); }, [loadSent]);
  useEffect(() => { setResult(null); }, [viewKey]);

  const send = async () => {
    setConfirm(false);
    if (!t || halted) return;
    setSending(true);
    setResult(null);
    try {
      const content = trendContent(t, { child: childLabel, familyNote: familyNote.trim() || undefined, aiComment: ai && addComment ? commentText.trim() : null, v2 });
      await shareReport(client.link_id, `Davranış trendi · ${periodText(t.start, t.end)}`, { start: t.start, end: t.end }, content);
      track('report.share', { v: content.v, sections: content.sections.length, bytes: contentBytes(content) });
      if (ai) track('report.ai_note', { on: addComment, edited: comment !== null && comment !== draft });
      setResult({ ok: true, text: 'Rapor gönderildi' });
      await loadSent();
    } catch (e) {
      setResult({ ok: false, text: errorText(e) });
    } finally {
      setSending(false);
    }
  };

  // İlerleme notu (eski "Ev rutini gözlem raporu"nun notu): R1'in altında "Not oluştur"
  const [goals, setGoals] = useState<Goal[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  useEffect(() => {
    if (!noteOpen) return;
    if (data.sample) { setGoals((data.samplePlan?.goals ?? []).map(({ id, title, description, archived, created_at, ratings }) => ({ id, title, description, archived, created_at, ratings }))); return; }
    listGoals(client.link_id).then(setGoals).catch(() => setGoals([]));
  }, [noteOpen, client.link_id, data]);
  // not, danışan verisinin penceresinden (en çok 8 hafta): seçili pencereye yakın olan
  const noteWeeks = mode === 'days' || weeks <= 4 ? 4 : 8;
  const note = useMemo(() => (noteOpen ? progressNote({ childLabel, tasks: data.tasks, completions: data.completions, abc: data.abc, goals, today, weeks: noteWeeks }) : ''),
    [noteOpen, childLabel, data, goals, today, noteWeeks]);
  const [copied, setCopied] = useState(false);
  const copyNote = async () => {
    await Clipboard.setStringAsync(note);
    track('report.note_copy');
    emit('report_action');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Özetteki "bölüm n" bağlantısı: web'de tarayıcı kaydırır, iPhone / iPad'de danışan sayfasının kaydırması (ClientCtx.scrollTo)
  const secs = useRef<Record<number, View | null>>({});
  const jump = (n: number) => {
    if (Platform.OS === 'web') (document.getElementById(`trend-sec-${n}`) as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else { const node = secs.current[n]; if (node) scrollTo?.(node); }
  };

  return (
    <View style={{ gap: 4 }}>
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} accessibilityRole="header">Davranış trendi</Text>
          {t && <Text style={styles.sub}>{`${childLabel}${data.child?.birthday ? ` · ${ageText(data.child.birthday)}` : ''} · ${t.period}`}</Text>}
        </View>
        <View style={styles.headButtons}>
          <CoachTarget id="report.open">{!stale && src.state !== 'error' && <SmallButton label={Platform.OS === 'web' ? 'Yazdır / PDF' : 'Yazdır / paylaş'} onPress={print} busy={busy || reading || (src.state === 'ok' && !t)} />}</CoachTarget>
          {!data.sample && <SampleDataButton where="report" onPress={() => setExample(true)} testID="sample-data-report" />}
        </View>
      </View>

      {!!age && !age.weeklyOk && !data.sample && (
        <Text style={[styles.small, { marginBottom: 10 }]} testID="report-sample-note">Örnek veri: veri biriktiğinde raporun nasıl görüneceğini örnek aileyle gösterir.</Text>
      )}
      <View style={styles.controls}>
        <View style={styles.weekRow} accessibilityRole="radiogroup" accessibilityLabel="Dönem">
          <Pressable onPress={() => { setSel('days'); setLocked(false); track('report.trend_weeks', { weeks: 0 }); }} accessibilityRole="radio" accessibilityLabel={`Son ${dayLabel}, gün gün`}
            accessibilityState={{ selected: mode === 'days' }} style={[styles.week, mode === 'days' && styles.weekOn]} testID="report-days">
            <Text style={[styles.weekText, mode === 'days' && { color: colors.onInk }]}>{dayLabel}</Text>
          </Pressable>
          <View style={styles.divider} />
          {WEEK_OPTIONS.map((w) => (
            <Pressable key={w} onPress={() => { if (!weeklyOk) { setLocked(true); return; } setSel(w); track('report.trend_weeks', { weeks: w }); }}
              accessibilityRole="radio" accessibilityLabel={`${w} hafta`} accessibilityState={{ selected: w === mode }}
              accessibilityHint={weeklyOk ? undefined : `Haftalık görünüm 4 haftalık veriyle açılır, ${age?.left ?? 0} gün kaldı`}
              style={[styles.week, w === mode && styles.weekOn, !weeklyOk && styles.weekDim]} testID={`report-week-${w}`}>
              <Text style={[styles.weekText, w === mode && { color: colors.onInk }]}>{w}</Text>
            </Pressable>
          ))}
          <Text style={[styles.small, !weeklyOk && { opacity: 0.6 }]}>hafta</Text>
        </View>
        {locked && !weeklyOk && (
          <View style={styles.info} accessibilityRole="text" accessibilityLiveRegion="polite" testID="report-weekly-locked">
            <Text style={styles.infoText}>{`Haftalık görünüm 4 haftalık veriyle açılır · ${age?.left ?? 0} gün kaldı.`}</Text>
          </View>
        )}
        {mode !== 'days' && !!t && t.requested > t.n && (
          <Text style={styles.small} testID="report-data-note">{`Veri ${t.n} hafta: grafikler yalnız veri olan haftaları gösterir.`}</Text>
        )}
        {FAMILY_VIEW && <Segmented options={[{ id: 'u', label: 'Uzman' }, { id: 'a', label: 'Aile görünümü' }]} value={view} onChange={setView} />}
      </View>

      {stale && src.state === 'ok' && (
        <Card style={{ gap: 10 }}>
          <Text style={styles.body}>Rapor yenilenemedi; aşağıdaki veri eski olabilir. Yenilenene kadar yazdırma ve aileye gönderme kapalı.</Text>
          <SmallButton label="Yeniden dene" onPress={() => load(true)} />
        </Card>
      )}
      {src.state === 'loading' ? <Card><Text style={styles.body}>Rapor hazırlanıyor…</Text></Card>
        : src.state === 'error' ? <Card style={{ gap: 10 }}><Text style={styles.body}>{src.text}</Text><SmallButton label="Yeniden dene" onPress={() => load(true)} /></Card>
        : !t ? <Card><Text style={styles.body} testID="report-days-empty">Verisi 4 haftadan az rutin ya da hedef davranış yok.</Text></Card>
        : (
          <>
            {partial && <Text style={styles.partial} accessibilityRole="header" testID="report-partial">Verisi 4 haftadan az olan konular</Text>}
            <TrendView t={t} view={view} partial={partial} onJump={jump} onSection={(n, node) => { secs.current[n] = node; }} strategyPick={setPick} />
          </>
        )}

      {t && view === 'u' && src.state === 'ok' && <TargetsCard t={t} link={client} readOnly={data.sample || halted} onChanged={() => { load(true); refreshTopics?.(); }} />}

      {t && view === 'u' && (
        <>
          <Label>Uzman yorumu</Label>
          <Card style={{ gap: 8 }}>
            <TextInput value={clinicianNote} onChangeText={setClinicianNote} multiline maxLength={3000} placeholder="Klinik görüşün ve kararların. Boş bırakırsan raporda elle yazmak için satır kalır."
              placeholderTextColor={colors.muted} accessibilityLabel="Uzman yorumu" testID="report-clinician-note" style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]} />
            <Text style={styles.small}>Yalnız yazdırdığın uzman raporunda yer alır. Kaydedilmez, aileye gitmez.</Text>
          </Card>
        </>
      )}

      {/* Gün görünümünden aileye gönderilmez: içerik haftalıktır, süren haftanın kaydı gitmez ve önizlemeyle uyuşmaz */}
      {t && mode !== 'days' && (
        <>
          {ai && view === 'a' && (
            <>
              <Label>Aile için yorum · taslak</Label>
              <Card style={{ gap: 10 }}>
                <Text style={styles.small}>Taslak, aile görünümündeki cümlelerden kurulur; düzeltebilirsin. Sayılar rapordaki değerlerle, sözcükler yasak listeyle denetlenir.</Text>
                <TextInput value={commentText} onChangeText={setComment} multiline maxLength={2000} accessibilityLabel="Aile için yorum taslağı"
                  style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]} />
                {check && (check.numbers.some((n) => !n.ok) || check.words.length > 0) && (
                  <View style={styles.checkBox} accessibilityLiveRegion="polite">
                    {check.numbers.filter((n) => !n.ok).map((n) => (
                      <Text key={n.value} style={styles.checkText}>{`"${n.value}" raporda yok${n.suggestion ? `; rapordaki değer: ${n.suggestion}` : ''}.`}</Text>
                    ))}
                    {check.words.map((w) => <Text key={w} style={styles.checkText}>{`"${w}" raporda kullanılmaz (sonuç iddiası ya da tanı dili).`}</Text>)}
                  </View>
                )}
                <View style={styles.toggleRow}>
                  <Text style={[styles.body, { flex: 1 }]}>Aileye gönderirken ekle</Text>
                  <Toggle value={addComment} onChange={(v) => { if (!check || check.ok) setAddComment(v); }} />
                </View>
                {check && !check.ok && <Text style={styles.small}>Uyumsuzluk varken eklenemez.</Text>}
              </Card>
            </>
          )}

          <Label>Uzmanın aileye notu</Label>
          <Card style={{ gap: 8 }}>
            <TextInput value={familyNote} onChangeText={setFamilyNote} multiline maxLength={2000} placeholder="Aileye gönderilirse “Uzmanınızın notu” başlığıyla gider."
              placeholderTextColor={colors.muted} accessibilityLabel="Uzmanın aileye notu" style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]} />
            <Text style={styles.small}>{`${familyNote.length} / 2000`}</Text>
          </Card>

          {(data.sample || canShare) && (
            <>
              <Label>Raporu aileye gönder</Label>
              <Card style={{ gap: 12 }}>
                <Text style={styles.body}>
                  {v2
                    ? 'Ailenin Moyo uygulamasına raporun aile sürümü gider: Kısaca, "Bu dönemde" cümleleri ve grafikler. Öneri, Ayrıntı, ısı haritası ve veri kiti hiçbir zaman gitmez.'
                    : 'Ailenin Moyo uygulamasına raporun aile sürümü gider: Kısaca, "Bu dönemde" cümleleri ve haftalık tablolar. Bu sürümde grafikler gitmez; öneri, Ayrıntı ve ısı haritası hiçbir zaman gitmez.'}
                </Text>
                <Cta label="Aileye gönder" onPress={() => { setResult(null); setConfirm(true); }} busy={sending} disabled={!!data.sample || !t || halted} />
                <Text style={styles.small}>{data.sample ? 'Örnek ailede rapor gönderilmez.' : 'Önce ailenin göreceği rapor açılır, oradan gönderirsin.'}</Text>
                {result && (
                  <View style={styles.result} accessibilityLiveRegion="polite">
                    <Ionicons name={result.ok ? 'checkmark-circle' : 'alert-circle'} size={18} color={result.ok ? colors.ok : colors.danger} />
                    <Text style={[styles.resultText, { color: result.ok ? colors.ok : colors.danger }]}>{result.text}</Text>
                  </View>
                )}
              </Card>
            </>
          )}

        </>
      )}

      {t && mode === 'days' && !partial && canShare && (
        <>
          <Label>Raporu aileye gönder</Label>
          <Card><Text style={styles.body} testID="report-share-locked">{`Aileye rapor en az 4 haftalık kayıtla gider · ${age?.left ?? 0} gün kaldı.`}</Text></Card>
        </>
      )}

      {partial && canShare && (
        <>
          <Label>Raporu aileye gönder</Label>
          <Card style={{ gap: 12 }}>
            <Text style={styles.body}>{`${dayLabel} görünümünde yalnız verisi 4 haftadan az olan konular var. Aileye raporun tamamı, en az 4 haftalık dönemle gider.`}</Text>
            <View style={{ alignItems: 'flex-start' }}><SmallButton label="4 haftalık raporu aç" onPress={() => { setSel(4); track('report.trend_weeks', { weeks: 4 }); }} /></View>
          </Card>
        </>
      )}

      {canShare && (
        <>
          <Label>Gönderilen raporlar</Label>
          <Card style={{ gap: 0 }}>
            {sent.state === 'error' ? <Empty text={sent.text} />
              : sent.state === 'ok' && !sent.rows.length ? <Empty text="Henüz rapor göndermedin." />
              : sent.state === 'ok' && sent.rows.map((r, i) => (
                <View key={r.id} style={[styles.sentRow, i > 0 && styles.sentLine]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.sentTitle}>{r.title}</Text>
                    <Text style={styles.small}>
                      {[r.period_start && r.period_end ? periodText(r.period_start, r.period_end) : null, `gönderildi ${sentAt(r.created_at)}`,
                        r.mine ? null : r.clinician_name || null].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  {!!r.seen_at && <View style={styles.seen}><Text style={styles.seenText}>Açıldı</Text></View>}
                </View>
              ))}
          </Card>
        </>
      )}

      <Label>İlerleme notu</Label>
      <Card style={{ gap: 10 }}>
        {!noteOpen ? (
          <View style={{ alignItems: 'flex-start', gap: 8 }}>
            <Text style={styles.small}>{`Son ${noteWeeks} haftanın kayıtlarından kopyalanabilir kısa not${mode !== 'days' && weeks > 8 ? ' (not en çok 8 haftayı kapsar)' : ''}.`}</Text>
            <SmallButton label="Not oluştur" onPress={() => setNoteOpen(true)} />
          </View>
        ) : (
          <>
            <View style={styles.note}><Text selectable style={styles.noteText}>{note}</Text></View>
            <View style={{ alignItems: 'flex-start' }}><SmallButton label={copied ? 'Kopyalandı' : 'Notu kopyala'} onPress={copyNote} /></View>
          </>
        )}
      </Card>

      {!data.sample && (
        <SampleDataWindow visible={example} onClose={() => setExample(false)} what="rapor">
          <SampleReport today={today} />
        </SampleDataWindow>
      )}

      {confirm && (
        <BottomSheet title="Ailenin göreceği rapor" sub={t?.period} onClose={() => setConfirm(false)} testID="report-family-sheet"
          footer={(
            <View style={{ gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={styles.small}>Gönderilen rapor düzeltilemez ve geri çekilemez.</Text>
              <Cta label="Gönder" onPress={send} disabled={!t || halted} />
            </View>
          )}>
          {t && <TrendView t={t} view="a" />}
          {ai && addComment && !!commentText.trim() && <Card><Text style={styles.body}>{commentText.trim()}</Text></Card>}
          {!!familyNote.trim() && <><Label>Uzmanınızın notu</Label><Card><Text style={styles.body}>{familyNote.trim()}</Text></Card></>}
          {!v2 && <Text style={styles.small}>Ailede grafiklerin yerinde haftalık tablolar görünür.</Text>}
        </BottomSheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  headButtons: { alignItems: 'flex-end', gap: 8 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 },
  controls: { gap: 10, marginBottom: 16 },
  weekRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  week: { borderRadius: radius.pill, backgroundColor: colors.card, ...shadow.card, minWidth: 40, paddingHorizontal: 10, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  weekOn: { ...glass.ink, backgroundColor: colors.ink },
  weekDim: { opacity: 0.45 },
  divider: { width: StyleSheet.hairlineWidth * 2, height: 22, backgroundColor: colors.faint, marginHorizontal: 3 },
  info: { backgroundColor: colors.inset, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 9 },
  infoText: { fontSize: 13, color: colors.text, lineHeight: 18 },
  partial: { fontSize: 13.5, fontWeight: '700', color: colors.text, marginBottom: 10 },
  weekText: { fontSize: 13, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18, flexShrink: 1 },
  input: { borderRadius: radius.sm, backgroundColor: colors.inset, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: colors.text },
  checkBox: { backgroundColor: colors.amberBg, borderRadius: radius.sm, padding: 10, gap: 4 },
  checkText: { fontSize: 13, color: colors.amber, lineHeight: 18 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultText: { fontSize: 13.5, fontWeight: '600', flexShrink: 1 },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  sentLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  sentTitle: { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1 },
  seen: { backgroundColor: colors.easy.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  seenText: { fontSize: 12, fontWeight: '700', color: colors.easy.fg },
  note: { backgroundColor: colors.inset, borderRadius: radius.sm, padding: 14 },
  noteText: { fontSize: 13, color: colors.text, lineHeight: 20 },
});
