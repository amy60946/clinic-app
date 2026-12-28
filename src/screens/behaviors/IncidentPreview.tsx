// "Ebeveyn deneyimini önizle" (Davranışlar ve olaylar): ebeveynin aile uygulamasında olay bildirirken göreceği ekranlar
// (rakipteki aile uygulamasına sadık). Ben › Görevlerin › "Çocuğunun davranış olayını bildir" → 1 hangi davranış → 2 ayrıntı: olay tarihi
// ve davranışın seçili bütün kayıt türleri aynı ekranda (sıklık "Kaç kez oldu?", ABC "önce / sonra ne oldu?", süre "Ne kadar sürdü?";
// ortak akislar.md 27.3) → 3 strateji ve çocuğun tepkisi → teşekkür. Yerel; kaydedilmez. Gerçek ekranlar ParentApp penceresinin işi.
// Rapor Aşama 2 (akislar.md 24 "Rapor Aşama 2" 6): uzman tetikleyici / sonuç listesi yazdıysa öncül ve sonuç çiplerle + "Diğer"
// ("Diğer" seçilince serbest metin); liste boşsa bugünkü serbest metin.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import ParentPhone, { MOYO } from '../../components/ParentPhone';
import { Ionicons } from '@expo/vector-icons';
import { radius } from '../../theme';
import { LogType, RESPONSES, missingFields, formOrder, minutesLabel, OTHER_CHOICE } from '../../lib/behaviors';
import { normLogTypes } from '../../lib/behaviorRows';

export type PreviewBehavior = {
  id: string; title: string; strategies: string[]; log_types: LogType[]; parent_logging: boolean;
  antecedent_options?: string[]; consequence_options?: string[];
};
type Step = 'home' | 'pick' | 'details' | 'strategy' | 'thanks';
const NONE = '__none__';

export default function IncidentPreview({ behaviors, childName, onClose }: { behaviors: PreviewBehavior[]; childName?: string; onClose: () => void }) {
  const list = useMemo(() => behaviors.filter((b) => b.parent_logging && b.title.trim()), [behaviors]);
  const [step, setStep] = useState<Step>('home');
  const [pick, setPick] = useState<string | null>(null);
  const [f, setF] = useState({ name: '', count: '', minutes: '', before: '', after: '', tried: '' });
  const [strategy, setStrategy] = useState<string | null>(null);
  const [aCh, setACh] = useState<string | null>(null);   // listeden seçilen öncül (ya da "Diğer")
  const [cCh, setCCh] = useState<string | null>(null);
  const [response, setResponse] = useState<number | null>(null);
  const now = useMemo(() => { const d = new Date(); return `Bugün, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = list.find((x) => x.id === pick);
  const other = pick === NONE;
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const num = (v: string) => v.replace(/[^0-9]/g, '').slice(0, 4);
  const reset = () => { setPick(null); setF({ name: '', count: '', minutes: '', before: '', after: '', tried: '' }); setStrategy(null); setResponse(null); setACh(null); setCCh(null); };

  // Sunucudaki kurallar (family_incident_report): seçili her türün alanı (sıklıkta sayı, ABC'de öncül + sonuç, sürede dakika),
  // diğer olayda davranışın adı
  const types = b ? normLogTypes(b.log_types) : [];
  const aOpts = b?.antecedent_options ?? [];
  const cOpts = b?.consequence_options ?? [];
  // Listeden "Diğer" dışında bir seçim yeter; "Diğer"de ya da liste boşken metin gerekir (sunucudaki abc_required)
  const eff = (opts: string[], ch: string | null, text: string) => (!opts.length ? text : ch && ch !== OTHER_CHOICE ? ch : ch === OTHER_CHOICE ? text : '');
  const detailsOk = other ? !!f.name.trim()
    : !!b && types.length > 0 && missingFields(types, { ...f, before: eff(aOpts, aCh, f.before), after: eff(cOpts, cCh, f.after) }).length === 0;
  const strategyOk = (other || strategy !== null) && response !== null;

  const body = (() => {
    if (step === 'home') {
      return (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.pad}>
          <Text style={s.big}>Ben</Text>
          <Text style={s.sec}>Görevlerin</Text>
          <Pressable onPress={() => { reset(); setStep('pick'); }} style={s.row} accessibilityRole="button">
            <Ionicons name="pulse-outline" size={18} color={MOYO.navy} />
            <Text style={s.rowText}>Çocuğunun davranış olayını bildir</Text>
            <Ionicons name="chevron-forward" size={16} color={MOYO.muted} />
          </Pressable>
        </ScrollView>
      );
    }
    if (step === 'thanks') {
      return (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.pad, { flexGrow: 1, justifyContent: 'center' }]}>
          <View style={s.intro}>
            <Ionicons name="checkmark-circle-outline" size={34} color={MOYO.ok} />
            <Text style={[s.big, { textAlign: 'center' }]}>Bu olayı kaydettiğin için teşekkürler</Text>
            <Text style={[s.p, { textAlign: 'center' }]}>Düzenli kayıt, uzmanının davranışın ne zaman ve neden olduğunu görmesine ve birlikte en işe yarayan stratejiyi bulmanıza yardım eder.</Text>
          </View>
          <Pressable onPress={() => { reset(); setStep('pick'); }} style={s.primary} accessibilityRole="button"><Text style={s.primaryText}>Başka bir olay bildir</Text></Pressable>
          <Pressable onPress={() => { reset(); setStep('home'); }} style={[s.ghost, { marginTop: 4 }]} accessibilityRole="button"><Text style={s.ghostText}>Ana sayfaya dön</Text></Pressable>
        </ScrollView>
      );
    }
    const n = step === 'pick' ? 1 : step === 'details' ? 2 : 3;
    let content: React.ReactNode = null;
    let footer: React.ReactNode = null;
    if (step === 'pick') {
      content = (
        <>
          <Text style={s.h}>Hangi davranış oldu?</Text>
          {[...list.map((x) => ({ id: x.id, title: x.title })), { id: NONE, title: 'Hiçbiri' }].map((o) => (
            <Radio key={o.id} label={o.title} on={pick === o.id} onPress={() => { if (o.id !== pick) reset(); setPick(o.id); }} />
          ))}
        </>
      );
      footer = <Footer back="Vazgeç" onBack={() => setStep('home')} next="İleri" nextDisabled={!pick} onNext={() => setStep('details')} />;
    } else if (step === 'details') {
      const date = <Field label="Olay tarihi" value={now} icon="calendar-outline" />;
      const beforeText = <Field label={aOpts.length ? 'Ne oldu? Kısaca yaz' : 'Bu olaydan önce ne oldu?'} value={f.before} onChange={set('before')} placeholder="ör. Televizyonu kapatması istendi" multiline />;
      const afterText = <Field label={cOpts.length ? 'Ne oldu? Kısaca yaz' : 'Bu olaydan sonra ne oldu?'} value={f.after} onChange={set('after')} placeholder="ör. Bağırdı, bir ayrıcalık kaldırıldı" multiline />;
      const before = !other && aOpts.length
        ? <><Chips label="Bu olaydan önce ne oldu?" options={aOpts} value={aCh} onChange={setACh} />{aCh === OTHER_CHOICE && beforeText}</> : beforeText;
      const after = !other && cOpts.length
        ? <><Chips label="Bu olaydan sonra ne oldu?" options={cOpts} value={cCh} onChange={setCCh} />{cCh === OTHER_CHOICE && afterText}</> : afterText;
      const minutes = <Field label={minutesLabel(f.count, other || types.includes('frequency'))} value={f.minutes} onChange={(v) => set('minutes')(num(v))} placeholder="0" numeric />;
      const count = <Field label="Kaç kez oldu?" value={f.count} onChange={(v) => set('count')(num(v))} placeholder="0" numeric />;
      content = (
        <>
          <Text style={s.tiny}>{other ? 'Diğer olay' : b?.title}</Text>
          {other ? (
            <>
              <Field label="Ne oldu?" value={f.name} onChange={(v) => set('name')(v.slice(0, 120))} placeholder="Davranışın adı" />
              {date}{before}{after}{count}{minutes}
            </>
          ) : (
            <>
              {date}
              {formOrder(types).map((t) => <React.Fragment key={t}>{t === 'frequency' ? count : t === 'abc' ? <>{before}{after}</> : minutes}</React.Fragment>)}
            </>
          )}
        </>
      );
      footer = <Footer back="Geri" onBack={() => setStep('pick')} next="İleri" nextDisabled={!detailsOk} onNext={() => setStep('strategy')} />;
    } else {
      content = (
        <>
          <Text style={s.h}>Hangi stratejiyi denedin?</Text>
          {other ? (
            <Field label="Ne denedin?" value={f.tried} onChange={(v) => set('tried')(v.slice(0, 200))} placeholder="ör. Sakin bir köşeye geçtik" multiline />
          ) : (
            [...(b?.strategies ?? []), NONE].map((x, i) => (
              <Radio key={`${i}:${x}`} label={x === NONE ? 'Hiçbiri' : x} on={strategy === x} onPress={() => setStrategy(x)} />
            ))
          )}
          <Text style={[s.h, { marginTop: 10 }]}>Çocuğun bu uygulamaya ne kadar iyi tepki verdi?</Text>
          <View style={s.scale} accessibilityRole="radiogroup">
            {RESPONSES.map((r) => {
              const on = response === r.value;
              return (
                <Pressable key={r.value} onPress={() => setResponse(r.value)} style={[s.scaleItem, on && s.scaleOn]} accessibilityRole="radio"
                  aria-checked={on} accessibilityLabel={`${r.value}: ${r.label}`}>
                  <Text style={[s.scaleText, on && { color: MOYO.white }]}>{r.value}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={s.scaleEnds}><Text style={s.tiny}>Kötü</Text><Text style={s.tiny}>Çok iyi</Text></View>
        </>
      );
      footer = <Footer back="Geri" onBack={() => setStep('details')} next="Gönder" nextDisabled={!strategyOk} onNext={() => setStep('thanks')} />;
    }
    return (
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[s.title, { flexShrink: 1 }]}>Davranış olayı bildir</Text>
            <View style={{ flexGrow: 1 }} />
            <Text style={[s.tiny, { flexShrink: 0 }]}>{n} / 3</Text>
          </View>
          <View style={s.bar}><View style={[s.fill, { width: `${(n / 3) * 100}%` }]} /></View>
          {!!childName && <Text style={s.tiny}>{childName}</Text>}
        </View>
        <ScrollView contentContainerStyle={[s.pad, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">{content}</ScrollView>
        {footer}
      </View>
    );
  })();

  // Moyo Mercek: 1 (30112026): her boyutta çerçeveli küçük telefon; açıklama ve kapat düğmesi telefonun dışında
  return <ParentPhone onClose={onClose}>{body}</ParentPhone>;
}

// Uzmanın listesi + "Diğer" (tek seçim)
function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string | null; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.chips} accessibilityRole="radiogroup">
        {[...options, OTHER_CHOICE].map((o) => {
          const on = value === o;
          return (
            <Pressable key={o} onPress={() => onChange(o)} style={[s.chip, on && s.chipOn]} accessibilityRole="radio" aria-checked={on}>
              <Text style={[s.chipText, on && { color: MOYO.white }]}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Radio({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.opt, on && s.optOn]} accessibilityRole="radio" aria-checked={on}>
      <Text style={[s.p, { flex: 1 }]}>{label}</Text>
      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? MOYO.navy : MOYO.faint} />
    </Pressable>
  );
}

function Field({ label, value, onChange, placeholder, numeric, multiline, icon }: {
  label: string; value: string; onChange?: (v: string) => void; placeholder?: string; numeric?: boolean; multiline?: boolean; icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      {onChange ? (
        <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={MOYO.muted} accessibilityLabel={label}
          keyboardType={numeric ? 'number-pad' : 'default'} multiline={multiline} style={[s.input, multiline && { minHeight: 72, textAlignVertical: 'top' }]} />
      ) : (
        <View style={[s.input, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          {icon && <Ionicons name={icon} size={16} color={MOYO.navy} />}
          <Text style={[s.p, { flexShrink: 1 }]}>{value}</Text>
        </View>
      )}
    </View>
  );
}

function Footer({ back, onBack, next, onNext, nextDisabled }: { back: string; onBack: () => void; next: string; onNext: () => void; nextDisabled?: boolean }) {
  return (
    <View style={s.footer}>
      <Pressable onPress={onBack} style={s.ghost} accessibilityRole="button"><Text style={s.ghostText}>{back}</Text></Pressable>
      <Pressable onPress={onNext} disabled={nextDisabled} style={[s.primary, { flex: 1, marginTop: 0 }, nextDisabled && { opacity: 0.4 }]}
        accessibilityRole="button" aria-disabled={!!nextDisabled}><Text style={s.primaryText}>{next}</Text></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  scrim: { backgroundColor: MOYO.scrim },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  topTitle: { fontSize: 16, fontWeight: '700', color: MOYO.navy },
  phoneBase: { backgroundColor: MOYO.card, overflow: 'hidden' },
  framed: { width: 390, borderRadius: 34, borderWidth: 8, borderColor: MOYO.navy },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: MOYO.tan, paddingHorizontal: 12, paddingVertical: 6 },
  noteText: { fontSize: 11.5, color: MOYO.tanFg, flexShrink: 1 },
  pad: { padding: 16, gap: 10 },
  big: { fontSize: 20, fontWeight: '700', color: MOYO.navy, flexShrink: 1 },
  title: { fontSize: 16, fontWeight: '700', color: MOYO.navy },
  sec: { fontSize: 13, fontWeight: '700', color: MOYO.muted, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: MOYO.line, borderRadius: 12, padding: 12 },
  rowText: { fontSize: 14, color: MOYO.navy, flex: 1, flexShrink: 1 },
  tiny: { fontSize: 11.5, color: MOYO.muted, fontWeight: '600' },
  h: { fontSize: 16, fontWeight: '700', color: MOYO.navy, flexShrink: 1 },
  p: { fontSize: 14.5, lineHeight: 21, color: MOYO.text, flexShrink: 1 },
  label: { fontSize: 13, fontWeight: '600', color: MOYO.navy },
  input: { borderWidth: 1, borderColor: MOYO.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, fontSize: 14.5, color: MOYO.text },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: MOYO.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11 },
  optOn: { borderColor: MOYO.navy, backgroundColor: MOYO.linkBg },
  bar: { height: 6, borderRadius: 3, backgroundColor: MOYO.soft, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: MOYO.navy, borderRadius: 3 },
  scale: { flexDirection: 'row', gap: 8 },
  scaleItem: { flex: 1, minWidth: 0, height: 44, borderRadius: 10, borderWidth: 1, borderColor: MOYO.line, alignItems: 'center', justifyContent: 'center' },
  scaleOn: { backgroundColor: MOYO.navy, borderColor: MOYO.navy },
  scaleText: { fontSize: 15, fontWeight: '700', color: MOYO.navy },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: MOYO.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, minHeight: 38, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { backgroundColor: MOYO.navy, borderColor: MOYO.navy },
  chipText: { fontSize: 13.5, fontWeight: '600', color: MOYO.navy, flexShrink: 1 },
  primary: { backgroundColor: MOYO.navy, borderRadius: radius.pill, paddingVertical: 13, alignItems: 'center', marginTop: 12 },
  primaryText: { color: MOYO.white, fontWeight: '700', fontSize: 15 },
  ghost: { borderWidth: 1, borderColor: MOYO.line, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center' },
  ghostText: { color: MOYO.navy, fontWeight: '600' },
  footer: { flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: MOYO.line },
  intro: { alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: MOYO.line, borderRadius: 16, padding: 24 },
});
