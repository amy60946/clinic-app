import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass, pageBg } from '../theme';
import { Input } from '../components/ui';
import { ClinicianMe } from '../lib/clinic';
import { PersonalCodeCard } from './TeamCard';
import { SURVEY, SurveyQuestion, SurveyAnswers, Intent, saveSurvey } from '../lib/survey';
import { track } from '../lib/track';
import { FREE_FAMILIES } from '../lib/billing';

// Uzman karşılama anketi (kullanıcı isteği 27 Ekim 2026; ortak sozlesme/akislar.md 15): kayıttan sonraki ilk girişte bir kez
// meslek → zorluklar (çoklu) → işine yarayacaklar (çoklu) → buraya getiren (tek; ekip üyesine sorulmaz) → "Hazırsın".
// Her adımda sağ üstte küçük "Geç" (kullanıcı kararı 20 Kasım 2026, ortak sozlesme/hukuk_notlari.md P.6; 28 Ekim'deki "atlanamaz"
// kararının yerine): o adım yanıtsız geçilir; son adımdan sonra anket kaydedilir ve bir daha sorulmaz. Meslek kurumsal liste (gruplu, radyo).
// Son ekran seçilen nedene göre ilk adımı önerir: aile daveti, ekip koduyla katılma ya da paketler.
export type SurveyAction = 'invite' | 'plans' | 'joined' | null;
type Step = 'profession' | 'challenges' | 'features' | 'intent';

const firstName = (name: string) => name.split(/\s+/).find((w) => w && !w.endsWith('.')) ?? '';

export default function WelcomeSurvey({ me, onFinish }: { me: ClinicianMe; onFinish: (action: SurveyAction) => void }) {
  const { width } = useWindowDimensions();
  const owner = me.role === 'owner';
  const steps: Step[] = owner ? ['profession', 'challenges', 'features', 'intent'] : ['profession', 'challenges', 'features'];
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [profession, setProfession] = useState<string | null>(null);
  const [challenges, setChallenges] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>([]);
  const [intent, setIntent] = useState<Intent | null>(null);
  const step = steps[i];
  const q: SurveyQuestion = SURVEY[step];
  const cols = width >= 720 ? 3 : 2;
  const name = firstName(me.name);

  const valid = step === 'profession' ? !!profession : step === 'challenges' ? challenges.length > 0
    : step === 'features' ? features.length > 0 : !!intent;
  const toggle = (list: string[], set: (v: string[]) => void, key: string) =>
    set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  // Yanıtsız adım: meslek / neden boş, çoklu seçimde hiç seçim yok. Hiçbir adım yanıtlanmadıysa sunucuya "geçti" yazılır
  // (clinician_survey_save p_skipped; yönetim panelindeki toplamda "geçen" sayılır), yoksa verilen yanıtlar. İkisi de bir daha sorulmaz.
  const blank = (a: SurveyAnswers, st: Step) => (st === 'profession' ? !a.profession : st === 'challenges' ? !a.challenges.length
    : st === 'features' ? !a.features.length : !a.intent);
  const finish = async (a: SurveyAnswers) => {
    setBusy(true);
    const skipped = steps.filter((st) => blank(a, st)).length;
    try {
      await saveSurvey(skipped === steps.length ? null : a);
    } catch {
      // kaydedilemese de uzman beklemez; bir sonraki girişte yeniden sorulur
    }
    track('survey.done', { intent: a.intent ?? '', profession: a.profession ?? '', skipped });
    setBusy(false);
    setDone(true);
  };

  const next = () => {
    if (!valid || busy) return;
    if (i < steps.length - 1) { setI(i + 1); return; }
    finish({ profession, challenges, features, intent });
  };

  // Geç: bu adımın (varsa yarım kalmış) seçimi boşalır, sonraki adıma geçilir; son adımda anket biter.
  const skip = () => {
    if (busy) return;
    track('survey.skip', { step, n: i + 1 });
    const a: SurveyAnswers = { profession, challenges, features, intent };
    if (step === 'profession') { a.profession = null; setProfession(null); }
    else if (step === 'challenges') { a.challenges = []; setChallenges([]); }
    else if (step === 'features') { a.features = []; setFeatures([]); }
    else { a.intent = null; setIntent(null); }
    if (i < steps.length - 1) { setI(i + 1); return; }
    finish(a);
  };

  if (done) return <Ready me={me} name={name} intent={owner ? intent : null} onFinish={onFinish} />;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="auto" />
      <View style={styles.column}>
        <View style={styles.top}>
          <Text style={styles.brand}>Moyo Mercek</Text>
          <Pressable onPress={skip} disabled={busy} accessibilityRole="button" accessibilityLabel="Bu soruyu geç"
            style={({ pressed }) => [styles.skip, pressed && { opacity: 0.6 }]}>
            <Text style={styles.skipText}>Geç</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll}>
          {i === 0 && (
            <View style={{ marginBottom: 18 }}>
              <Text style={styles.hello}>{name ? `Hoş geldin, ${name}` : 'Hoş geldin'}</Text>
              <Text style={styles.lead}>{steps.length} kısa soru soracağız. Moyo Mercek'i yanıtlarına göre hazırlarız. Aileler yanıtlarını görmez.</Text>
            </View>
          )}
          <View style={styles.progressRow} accessibilityLabel={`Soru ${i + 1} / ${steps.length}`}>
            {steps.map((s, n) => <View key={s} style={[styles.seg, n <= i && styles.segOn]} />)}
            <Text style={styles.count}>{i + 1} / {steps.length}</Text>
          </View>
          <Text style={styles.title}>{q.title}</Text>
          <Text style={styles.hint}>{q.hint}</Text>

          {step === 'profession' ? (
            <ProfessionList q={q} value={profession} onChange={setProfession} wide={width >= 720} />
          ) : (
            <View style={styles.grid}>
              {q.options.map((o) => {
                const multi = step !== 'intent';
                const on = step === 'challenges' ? challenges.includes(o.key) : step === 'features' ? features.includes(o.key) : intent === o.key;
                const press = () => (step === 'challenges' ? toggle(challenges, setChallenges, o.key)
                  : step === 'features' ? toggle(features, setFeatures, o.key) : setIntent(o.key as Intent));
                return (
                  <Pressable key={o.key} onPress={press} accessibilityRole={multi ? 'checkbox' : 'radio'}
                    accessibilityState={multi ? { checked: on } : { selected: on }}
                    style={({ pressed }) => [styles.card, on ? glass.cardEdge : glass.card, { width: `${100 / cols - 2}%` }, on && styles.cardOn, pressed && { opacity: 0.85 }]}>
                    <View style={styles.cardTop}>
                      <View style={[styles.iconWrap, on && { backgroundColor: colors.card }]}>
                        <Ionicons name={(o.icon ?? 'ellipse-outline') as keyof typeof Ionicons.glyphMap} size={22} color={colors.ink} />
                      </View>
                      <Ionicons name={on ? (multi ? 'checkbox' : 'radio-button-on') : (multi ? 'square-outline' : 'radio-button-off')}
                        size={20} color={on ? colors.ink : colors.faint} />
                    </View>
                    <Text style={styles.cardText}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {i > 0 ? (
            <Pressable onPress={() => setI(i - 1)} hitSlop={8} style={styles.back} accessibilityRole="button">
              <Ionicons name="arrow-back" size={18} color={colors.ink} />
              <Text style={styles.backText}>Geri</Text>
            </Pressable>
          ) : <View />}
          <Pressable onPress={next} disabled={!valid || busy} accessibilityRole="button" accessibilityState={{ disabled: !valid }}
            style={[styles.next, (!valid || busy) && { opacity: 0.4 }]}>
            {busy ? <ActivityIndicator color={colors.onInk} /> : <Text style={styles.nextText}>{i === steps.length - 1 ? 'Bitir' : 'İleri'}</Text>}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Meslek: grup başlıkları altında tek seçimli liste (form görünümü; ilgi alanı etiketi gibi değil). Geniş ekranda iki sütun.
function ProfessionList({ q, value, onChange, wide }: { q: SurveyQuestion; value: string | null; onChange: (k: string) => void; wide: boolean }) {
  const groups = q.groups?.length ? q.groups : [{ key: '', label: '' }];
  const blocks = groups
    .map((g) => ({ ...g, items: q.options.filter((o) => (g.key ? o.group === g.key : true)) }))
    .filter((g) => g.items.length);
  const half = Math.ceil(blocks.reduce((a, b) => a + b.items.length + 1, 0) / 2);
  const cols: (typeof blocks)[] = [[], []];
  let n = 0;
  blocks.forEach((b) => { (wide && n >= half ? cols[1] : cols[0]).push(b); n += b.items.length + 1; });
  return (
    <View style={[styles.profCols, wide && { flexDirection: 'row' }]} accessibilityRole="radiogroup">
      {cols.filter((c) => c.length).map((c, ci) => (
        <View key={ci} style={{ flex: 1, gap: 14 }}>
          {c.map((g) => (
            <View key={g.key}>
              {!!g.label && <Text style={styles.groupLabel}>{g.label}</Text>}
              <View style={styles.listCard}>
                {g.items.map((o, oi) => {
                  const on = value === o.key;
                  return (
                    <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                      style={({ pressed }) => [styles.listRow, oi > 0 && styles.listLine, on && { backgroundColor: colors.inset }, pressed && !on && { backgroundColor: colors.inset }]}>
                      <Text style={[styles.listText, on && { fontWeight: '700' }]}>{o.label}</Text>
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.ink : colors.faint} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// Son ekran: seçilen nedene göre ilk adım
function Ready({ me, name, intent, onFinish }: { me: ClinicianMe; name: string; intent: Intent | null; onFinish: (a: SurveyAction) => void }) {
  const text = intent === 'trial' ? 'Başlamak için ilk aileni davet et. Davet e-postası senin adınla gider. Ebeveyn onaylayınca çocuk panelinde görünür.'
    : intent === 'family' ? 'Çalıştığın aileyi davet et. Ebeveyn e-postadaki kodla bağlanır ve onay verir. Sonra çocuk panelinde görünür.'
    : intent === 'team' ? 'Aşağıdaki kişisel kodunu klinik sahibine ver. Klinik sahibi seni ekibe ekler, onay isteği sana gelir. Kliniğin danışanları ayrı bir ekip hesabında açılır.'
    : intent === 'org' ? 'Klinik paketiyle 10 uzmana kadar ekip kurarsın. Aile takibini tek yerden yürütürsün. Ücretsiz planda ' + FREE_FAMILIES + ' aileye kadar her şey açık.'
    : 'Panelin hazır. Ailelerin seninle paylaştığı çocukları burada görürsün.';
  const primary: { label: string; onPress: () => void } | null =
    intent === 'trial' || intent === 'family' ? { label: 'İlk aileni davet et', onPress: () => onFinish('invite') }
    : intent === 'org' && me.role === 'owner' ? { label: 'Paketleri gör', onPress: () => onFinish('plans') }
    : null;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={[styles.scroll, styles.readyWrap]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={styles.readyCard}>
          <View style={styles.ring}><Ionicons name="checkmark" size={44} color={colors.ink} /></View>
          <Text style={[styles.hello, { textAlign: 'center' }]}>{name ? `Hazırsın, ${name}!` : 'Hazırsın!'}</Text>
          <Text style={[styles.lead, { textAlign: 'center' }]}>{text}</Text>
          {intent === 'team' && (
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
              <PersonalCodeCard compact />
            </View>
          )}
          {primary && (
            <Pressable onPress={primary.onPress} style={[styles.next, styles.wide]} accessibilityRole="button">
              <Text style={styles.nextText}>{primary.label}</Text>
            </Pressable>
          )}
          <Pressable onPress={() => onFinish(null)} hitSlop={8} accessibilityRole="button"
            style={primary || intent === 'team' ? styles.plain : [styles.next, styles.wide]}>
            <Text style={primary || intent === 'team' ? styles.backText : styles.nextText}>Panele geç</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 4 },
  brand: { fontSize: 13, fontWeight: '700', color: colors.muted, letterSpacing: 1 },
  // Geç: köşede, zeminsiz ve küçük yazı; dokunma alanı 44 × 44 pt (Apple HIG). Sağ kenar yazının hizasında kalsın diye iç boşluk dışa taşar.
  skip: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  // ikincil: ilk adımda "İleri" pasifken (soluk) ekranın en koyu öğesi olmasın; lacivertin %72'si zeminde ~6:1 karşıtlık
  skipText: { fontSize: 15, fontWeight: '600', color: colors.ink, opacity: 0.72 },
  scroll: { padding: 24, paddingBottom: 32 },
  hello: { fontSize: 26, fontWeight: '800', color: colors.ink },
  lead: { fontSize: 15, color: colors.text, lineHeight: 22, marginTop: 8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  seg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line },
  segOn: { ...glass.ink, backgroundColor: colors.ink },
  count: { fontSize: 12, fontWeight: '700', color: colors.muted, marginLeft: 6 },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink, lineHeight: 27 },
  hint: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 16 },
  profCols: { gap: 14 },
  groupLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 6, marginLeft: 4 },
  listCard: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...glass.card },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  listLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  listText: { flex: 1, fontSize: 15, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { minHeight: 128, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: 'transparent', gap: 12 },
  cardOn: { borderColor: colors.ink, borderWidth: 2, backgroundColor: colors.inset, padding: 13 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  cardText: { fontSize: 14, fontWeight: '600', color: colors.ink, lineHeight: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: colors.bg },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  next: { minWidth: 140, height: 50, borderRadius: radius.md, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  nextText: { color: colors.onInk, fontSize: 15, fontWeight: '700' },
  wide: { alignSelf: 'stretch', marginTop: 8 },
  plain: { alignSelf: 'center', paddingVertical: 12, marginTop: 4 },
  readyWrap: { flexGrow: 1, justifyContent: 'center' },
  readyCard: { width: '100%', maxWidth: 480, alignSelf: 'center', alignItems: 'center', backgroundColor: colors.card, borderRadius: 22, padding: 28, gap: 10 },
  ring: { width: 96, height: 96, borderRadius: 48, borderWidth: 6, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
