// Rapor 2 · Seans öncesi hazırlık (ortak sozlesme/rapor.md §4). Yalnız uzman okur, aileye gitmez; bir dakikada okunsun diye
// üç sabit blok (kullanıcı seçimi 2 Aralık 2026 "H1"): Bak (look: konu, son dönemin değeri, yön), Sor (ask: en çok 3 soru),
// Hatırla (reminders). Tam durum tablosu (rows, others) ve "seanstan sonra" satırları Ayrıntı'da.
// 12 haftalık kurallar (R4, R8, R11) Rapor 1'in modelinden gelir. Saf hesap; testleri tests/trendReport.test.mjs.
import { occursOn, rated, addDays } from './metrics.ts';
import { trDay } from './sessionCore.ts';
import { NO_CLEAR_CHANGE } from './behaviorStrip.ts';
import { comparePeriods } from './periodCompare.ts';
import { atLeast, buildTrend, markQuiet, mainKind as kindOf, countDir, rateDir, tagOf, TRACE_START, type TrendInput, type TrendReport, type Tag, type Dir, type TBehavior } from './trendCore.ts';
import { andList, cnt, Cnt, poss, possLoc, half, roundHalfUp, q, routineNom, longDate, dayMonth, numCase } from './trendText.ts';
import { byText } from './trCase.ts';

export type PrepExtra = {
  now: string;                                         // ISO: şimdi
  session: { starts_at: string } | null;               // hazırlığı açılan seans (yoksa danışan › Seanslar'dan genel)
  lastNote: { next_step: string | null; observation: string | null } | null;   // son yapılan seansın notu (yalnız uzman)
  pendingSuggestions: { created_at: string; title: string }[];
  pendingRequest: boolean;
  lastReport: { created_at: string; seen_at: string | null } | null;
  lost?: boolean;                                      // hatırlatıcıların bir kısmı okunamadı: "Hatırlatıcı yok" denmez
};
export type PrepRow = { n: number | null; label: string; now: string; prev: string; tag: Tag };
export type PrepCard = { kind: 'behavior' | 'step' | 'strategy' | 'state' | 'silence'; title: string; sub: string; tag: Tag; rows: number[]; link: string | null; question: string; after: string; taskId?: string };
// Bak satırı: ad · son dönemin değeri ("8 olay", "%86", "11 dk") · yön ("↓ %93'ten, olumsuz"). open = açık görünür
// (bakılacak konular ve yönü değişen öteki ölçüler, en çok 5); kalanı "+ n konu" altında.
// ref: satır bir hedef davranışın ya da rutinin bütünüyse konu kimliği ('b:<id>' | 'r:<id>', lib/topics.ts): ortak konu kartı
// 12 haftalık çizgiyi çizer ve dokununca konunun penceresi açılır. Adım, durum, strateji ve kayıt satırlarında yok.
export type PrepLook = { name: string; value: string; change: string; good: boolean | null; open: boolean; topic: boolean; ref?: string };
export type PrepAsk = { text: string; after: string; title: string };
export type PrepReport = {
  title: string; start: string; end: string; days: number; prevStart: string; prevEnd: string;
  look: PrepLook[]; ask: PrepAsk[]; cards: PrepCard[]; rows: PrepRow[]; others: PrepRow[]; note: string;
  reminders: { text: string; private?: boolean }[]; details: string[]; footer: string; empty: boolean;
};

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);

export function buildPrep(r0: TrendInput, x: PrepExtra, trend?: TrendReport): PrepReport {
  const r = { ...r0, tasks: markQuiet(r0) };
  const t = trend ?? buildTrend({ ...r, weeks: 12 });
  const today = r.today;
  const yesterday = addDays(today, -1);
  // Dönem (§2.1): son yapılan seansın günü → dün; seans yoksa son 14 gün; 7'den kısa → 7, 28'den uzun → 28
  const done = r.sessions.filter((s) => s.status === 'done' && s.starts_at < x.now).sort((a, b) => byText(b.starts_at, a.starts_at))[0];
  let start = done ? trDay(done.starts_at) : addDays(yesterday, -13);
  let N = Math.round((Date.parse(yesterday) - Date.parse(start)) / 864e5) + 1;
  const clamped = N < 7 || N > 28;   // dönem son seanstan başlamıyor: başlık gerçek tarihleri yazar
  if (N < 7) { N = 7; start = addDays(yesterday, -6); }
  if (N > 28) { N = 28; start = addDays(yesterday, -27); }
  const end = yesterday;
  const prevEnd = addDays(start, -1), prevStart = addDays(start, -N);
  const inP = (d: string) => d >= start && d <= end;
  const inQ = (d: string) => d >= prevStart && d <= prevEnd;

  // Arşivdeki davranışın olayları hazırlığa girmez; ebeveynin işlem günü (action) sayılırken yine kullanılır.
  // Dönemden sonra (bugün) başlayan davranışın bu dönemde ölçüsü yoktur, "0 olay" yazılmaz.
  const active = r.behaviors.filter((b) => !b.archived);
  const archived = new Set(r.behaviors.filter((b) => b.archived).map((b) => b.id));
  const mine = (id: string | null | undefined) => !id || !archived.has(id);
  const measured = active.filter((b) => trDay(b.started_at) <= end);
  const incP = r.incidents.filter((i) => mine(i.behavior_id) && inP(trDay(i.occurred_at)));
  const incQ = r.incidents.filter((i) => mine(i.behavior_id) && inQ(trDay(i.occurred_at)));
  const action = new Set<string>();
  for (const i of r.incidents) action.add(trDay(i.created_at));
  for (const a of r.abc) if (a.created_at) action.add(trDay(a.created_at));
  for (const c of r.completions) if (c.reviewed_at) action.add(trDay(c.reviewed_at));
  for (const e of r.events ?? []) if (e.actor === 'parent') action.add(trDay(e.at));
  for (const d of r.noneDays ?? []) action.add(d.day);   // Aşama 2 "bugün olmadı"
  const actP = [...action].filter(inP).length;
  const comp = new Map(r.completions.map((c) => [`${c.task_id}|${c.date}`, c]));

  // H1 ölçüleri
  type M = { label: string; now: string; prev: string; tag: Tag; dir: Dir; key: string; name: string; value: string; from: string | null; ref?: string };
  // Bak satırının yön metni: "↓ %93'ten, olumsuz" · "= değişmedi" · "az veri"
  const changeOf = (m: M) => (m.dir === 'few' ? 'az veri' : m.dir === 'same' ? (m.tag.text.includes('yüksek') ? '= değişmedi, yüksek' : m.tag.text.includes(NO_CLEAR_CHANGE) ? '= belirgin değişim yok' : '= değişmedi')
    : `${m.dir === 'up' ? '↑' : '↓'}${m.from ? ` ${m.from}` : ''}${m.tag.good === null ? '' : m.tag.good ? ', olumlu' : ', olumsuz'}`);
  const mainKind = (b: TBehavior) => kindOf(b.log_types);
  // Yön (rapor.md §2.4, Aşama 2): artırılacak davranışta artış olumlu; alan yoksa azaltılacak
  const downGood = (b: TBehavior) => b.direction !== 'increase';
  const behaviorM = (b: TBehavior): M => {
    // İzleme önceki dönemin tamamını kapsamıyorsa karşılaştırma yok (HD1 şeridiyle aynı kural, behaviorStrip.ts): izlenmeyen gün 0 olay değildir
    const hasPrev = trDay(b.started_at) <= prevStart;
    const a = incP.filter((i) => i.behavior_id === b.id), z = hasPrev ? incQ.filter((i) => i.behavior_id === b.id) : [];
    // Yön kararı kartın şeridiyle aynı kural (periodCompare.ts): en az %30 fark, sayımda rastlantı sınaması; en az veri sürede
    // dönem başına 3 olay, sayımda toplam 10 olay. Böylece Bak kartı "Değişmedi" derken Sor bölümüne aynı davranıştan soru düşmez (rapor.md §13.5).
    const dk = mainKind(b) === 'duration';
    const durs = (xs: typeof a) => xs.map((i) => i.duration_min).filter((v): v is number => v !== null && v !== undefined);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((t0, v) => t0 + v, 0) / xs.length : null);
    const sum = (xs: typeof a) => (mainKind(b) === 'frequency' ? xs.reduce((s, i) => s + (i.count ?? 1), 0) : xs.length);
    const na = dk ? mean(durs(a)) : sum(a), nz = !hasPrev ? null : dk ? mean(durs(z)) : sum(z);
    const { dir } = comparePeriods(dk ? 'dk' : 'n', na, nz, dk ? durs(a).length : sum(a), dk ? durs(z).length : sum(z), downGood(b),
      dk ? undefined : sum(a) + sum(z) >= 10);
    const show = (v: number | null) => (v === null ? '—' : `${String(Math.round(v * 10) / 10).replace('.', ',')}${dk ? ' dk' : ''}`);
    // iki sayı eşit değilse "Değişmedi" yanındaki sayılarla çelişir; HD1 kartıyla aynı söz
    const tag = dir === 'same' && show(na) !== show(nz) ? { ...tagOf(dir, downGood(b)), text: `= ${NO_CLEAR_CHANGE}` } : tagOf(dir, downGood(b));
    return { key: b.id, ref: `b:${b.id}`, label: `${b.title}\u00a0· ${dk ? 'olay başına süre' : 'olay'}`, now: show(na), prev: show(nz), dir, tag, name: b.title,
      value: na === null ? '—' : dk ? show(na) : `${na} olay`, from: nz === null ? null : dk ? `${show(nz).replace(' dk', '')} dakikadan` : numCase(String(nz), 'abl') };
  };
  const stepCounts = (id: string, from: string, to: string) => {
    let p = 0, a = 0, dec = 0;
    const task = r.tasks.find((tt) => tt.id === id)!;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (!rated(task, d)) continue;
      p++;
      const c = comp.get(`${id}|${d}`);
      if (c?.status === 'approved') a++;
      if (c?.status === 'declined') dec++;
    }
    // durum izi 1 Aralık 2026'dan beri: dönem ondan önce başlıyorsa "—" (Rapor 1'le aynı kural)
    const undo = r.events && from >= TRACE_START ? r.events.filter((e) => e.task_id === id && e.event === 'undo' && e.old_status === 'pending' && e.day >= from && e.day <= to).length : null;
    return { p, a, dec, undo, rate: pct(a, p) };
  };
  const rateM = (key: string, label: string, ids: string[], name: string): M & { a: number; p: number } => {
    let pa = 0, aa = 0, pz = 0, az = 0;
    for (const id of ids) { const A = stepCounts(id, start, end), Z = stepCounts(id, prevStart, prevEnd); pa += A.p; aa += A.a; pz += Z.p; az += Z.a; }
    const ra = pct(aa, pa), rz = pct(az, pz);
    let dir: Dir = pa < 5 || pz < 5 || ra === null || rz === null ? 'few' : rateDir(rz, ra);
    const tag = tagOf(dir, false);
    if (dir === 'same' && ra !== null && ra >= 80) tag.text = '= Değişmedi, yüksek';
    return { key, label, now: ra === null ? '—' : `%${roundHalfUp(ra)}`, prev: rz === null ? '—' : `%${roundHalfUp(rz)}`, dir, tag, a: aa, p: pa,
      name, value: ra === null ? '—' : `%${roundHalfUp(ra)}`, from: rz === null ? null : numCase(`%${roundHalfUp(rz)}`, 'abl') };
  };

  // Kartlar (§4.3), öncelik sırasıyla, en çok 3
  const cards: PrepCard[] = [];
  const rows: PrepRow[] = [];
  const addRows = (xs: { label: string; now: string; prev: string; tag: Tag }[]) => xs.map((m) => { rows.push({ n: rows.length + 1, label: m.label, now: m.now, prev: m.prev, tag: m.tag }); return rows.length; });
  const look: PrepLook[] = [];
  const used = new Set<string>();
  for (const b of measured) {
    if (cards.length >= 3) break;
    const m = behaviorM(b);
    const card = t.behaviors.find((c) => c.id === b.id);
    const bad = downGood(b) ? 'up' : 'down';
    const r4 = card?.r4?.side === (downGood(b) ? 'above' : 'below');
    if (m.dir !== bad && !r4) continue;
    used.add(b.id);
    const kinds = b.log_types.map((k) => (k === 'frequency' ? 'Sıklık' : k === 'abc' ? 'ABC' : 'Süre')).join(' · ');
    const tag = m.dir === bad ? m.tag : downGood(b) ? { dir: 'up' as Dir, good: false, text: '↑ Başlangıç aralığının üstünde' } : { dir: 'down' as Dir, good: false, text: '↓ Başlangıç aralığının altında' };
    cards.push({ kind: 'behavior', title: b.title, sub: kinds, tag, rows: addRows([{ ...m, tag }]),
      link: `12 haftalık seyir: Rapor 1, bölüm 1`,
      question: `Son haftalarda ${q(b.title)} öncesinde evde ne değişti?`,
      after: b.log_types.includes('abc') ? 'tetikleyiciyi aileyle birlikte yazın.' : 'bu davranış için ABC kaydını açın.' });
    look.push({ name: m.name, value: m.value, good: false, open: true, topic: true, ref: m.ref,
      change: m.dir === bad ? changeOf(m) : `${downGood(b) ? '↑ aralığın üstünde' : '↓ aralığın altında'}, olumsuz` });
  }
  for (const s of r.tasks) {
    if (cards.length >= 3) break;
    const A = stepCounts(s.id, start, end), Z = stepCounts(s.id, prevStart, prevEnd);
    if (!A.p) continue;
    const drop = A.rate !== null && Z.rate !== null && A.p >= 5 && Z.p >= 5 && atLeast(Z.rate - A.rate, 5);
    const support = t.routines?.steps.find((x) => x.id === s.id)?.cls === 'Desteğe ihtiyaç duyan' && (A.dec > 0 || (A.undo ?? 0) > 0);
    if (!drop && !support) continue;
    used.add(s.id);
    const rate = rateM(s.id, `${s.title}\u00a0· onay oranı`, [s.id], s.title);
    const rowNs = addRows([
      rate,
      { label: `${s.title}\u00a0· "Yaptım" geri alındı`, now: A.undo === null ? '—' : String(A.undo), prev: Z.undo === null ? '—' : String(Z.undo), tag: tagOf('few', true) },
      { label: `${s.title}\u00a0· "Yapamam"`, now: String(A.dec), prev: String(Z.dec), tag: tagOf(A.dec + Z.dec < 10 ? 'few' : countDir(Z.dec, A.dec), true) },
    ]);
    cards.push({ kind: 'step', taskId: s.id, title: s.title, sub: s.routine_title ? routineNom(s.routine_title) : 'Rutin dışı adım', tag: drop ? rate.tag : { dir: 'same', good: null, text: 'Desteğe ihtiyaç duyan adım' },
      rows: rowNs, link: '12 haftalık seyir: Rapor 1, bölüm 2',
      question: `${q(s.title)} adımına başlarken mi, bitirirken mi zorlanıyor?`, after: 'adımı küçültmeyi ya da saatini değiştirmeyi konuşun.' });
    look.push({ name: rate.name, value: rate.value, good: drop ? false : null, open: true, topic: true, change: drop ? changeOf(rate) : 'desteğe ihtiyaç duyan adım' });
  }
  // Aşama 2: veri kiti varsa 3. kart durumdur (olumlu tepki payı en düşük durum, hiçbir strateji 5 olaya ulaşmadı)
  const kit = t.strategy?.kit;
  if (kit?.states && kit.focus?.none && cards.length < 3) {
    const st = kit.focus.state;
    const of = (xs: typeof incP) => xs.filter((i) => i.behavior_id === kit.behaviorId && (i.antecedent_choice ?? '').trim() === st);
    const a = of(incP), z = of(incQ);
    cards.push({ kind: 'state', title: st, sub: `${kit.behaviorTitle} · Rapor 1'de işaretlendi: durum başına strateji`, tag: { dir: 'same', good: false, text: 'Olumlu tepki payı en düşük durum' },
      rows: addRows([{ label: `${st}\u00a0· olay (olumlu tepki)`, now: `${a.length} (${a.filter((i) => (i.response ?? 0) >= 4).length})`, prev: String(z.length), tag: tagOf('few', true) }]),
      link: '12 haftalık seyir: Rapor 1, bölüm 4',
      question: `${q(st)} durumunda ne yapıyorsunuz?`, after: 'seçilen stratejiyi listeye ekleyin.' });
    look.push({ name: `${q(st)} durumu`, value: `${a.length} olay`, good: false, open: true, topic: true, change: 'olumlu tepki payı en düşük' });
  }
  const below = kit?.states ? [] : t.strategy?.rows.filter((x) => x.tag === 'below' && !['Strateji yazılmadı', 'Diğer (listede yok)'].includes(x.label)) ?? [];
  for (const s of below) {
    if (cards.length >= 3) break;
    const nP = incP.filter((i) => i.behavior_id === t.strategy?.behaviorId && (i.strategy ?? '').trim() === s.label).length;
    if (nP < 3) continue;
    const pos = incP.filter((i) => i.behavior_id === t.strategy?.behaviorId && (i.strategy ?? '').trim() === s.label && (i.response ?? 0) >= 4).length;
    const nQ = incQ.filter((i) => i.behavior_id === t.strategy?.behaviorId && (i.strategy ?? '').trim() === s.label).length;
    cards.push({ kind: 'strategy', title: s.label, sub: `Strateji · ${t.strategy?.behaviorTitle}`, tag: { dir: 'same', good: false, text: 'Genelin altında' },
      rows: addRows([{ label: `${s.label}\u00a0· olay (olumlu tepki)`, now: `${nP} (${pos})`, prev: String(nQ), tag: tagOf('few', true) }]),
      link: '12 haftalık seyir: Rapor 1, bölüm 4',
      question: `${q(s.label)} hangi durumlarda seçiliyor?`, after: 'uygun durumu aileyle netleştirin.' });
    look.push({ name: `${q(s.label)} stratejisi`, value: `${nP} olay`, good: false, open: true, topic: true, change: 'genelin altında' });
  }
  if (cards.length < 3 && actP < N / 2) {
    cards.push({ kind: 'silence', title: 'Kayıt tutma', sub: 'Ebeveyn işlem günü', tag: { dir: 'down', good: false, text: 'İşlem günü az' },
      rows: addRows([{ label: 'Ebeveyn işlem günü', now: `${actP} / ${N}`, prev: '—', tag: tagOf('few', true) }]), link: null,
      question: 'Kayıt tutmayı ne zorlaştırıyor?', after: 'kayıt saatini aileyle belirleyin.' });
    look.push({ name: 'Kayıt tutma', value: `${actP} / ${N} gün`, good: false, open: true, topic: true, change: 'işlem günü az' });
  }

  // Öteki hedef davranışlar ve rutinler
  const others: PrepRow[] = [];
  const otherMs: M[] = [];
  for (const b of measured) if (!used.has(b.id)) otherMs.push(behaviorM(b));
  const groups = new Map<string, { title: string; ids: string[] }>();
  // Bu dönemde ya da önceki dönemde planlı olan her adım; her dönemin paydası kendi takviminden. Yalnız bugün süren adımlar
  // alınırsa, arada biten zayıf bir adım önceki oranı olduğundan yüksek gösterir. Hafta sonu adımı ve hiç yapılmayan adım da sayılır.
  const plannedIn = (s: TrendInput['tasks'][number], from: string, to: string) => { for (let d = from; d <= to; d = addDays(d, 1)) if (occursOn(s, d)) return true; return false; };
  const live = new Set<string>();   // bu dönemde planı olan rutinler: tamamı bitmiş rutin yazılmaz
  for (const s of r.tasks) {
    const now = plannedIn(s, start, end) || r.completions.some((c) => c.task_id === s.id && inP(c.date));
    if (!now && !plannedIn(s, prevStart, prevEnd)) continue;
    const id = s.routine_id ?? '__none';
    if (now) live.add(id);
    if (!groups.has(id)) groups.set(id, { title: s.routine_id ? routineNom(s.routine_title || 'Rutin') : 'Rutin dışı adımlar', ids: [] });
    groups.get(id)!.ids.push(s.id);
  }
  for (const [id, g] of groups) if (live.has(id)) otherMs.push({ ...rateM(id, `${g.title}\u00a0· onay oranı`, g.ids, g.title), ref: `r:${id}` });
  for (const m of otherMs) others.push({ n: null, label: m.label, now: m.now, prev: m.prev, tag: m.tag });

  const empty = !incP.length && !(r.noneDays ?? []).some((d) => mine(d.behavior_id) && inP(d.day)) && !r.completions.some((c) => inP(c.date) && c.status !== 'pending');
  // Bak: bakılacak konulardan sonra öteki ölçüler; yönü değişenler açık (olumsuz önce), toplam en çok 5 açık satır
  const moved = (m: M) => m.dir === 'up' || m.dir === 'down';
  for (const m of [...otherMs].sort((x, y) => Number(moved(y)) - Number(moved(x)) || Number(x.tag.good === true) - Number(y.tag.good === true))) {
    look.push({ name: m.name, value: m.value, change: changeOf(m), good: moved(m) ? m.tag.good : null, topic: false, ref: m.ref,
      open: moved(m) && look.filter((l) => l.open).length < 5 });
  }

  // Hatırlatıcılar (§4.5)
  const reminders: PrepReport['reminders'] = [];
  if (x.pendingSuggestions.length) {
    const oldest = [...x.pendingSuggestions].sort((a, b) => byText(a.created_at, b.created_at))[0];
    const g = Math.max(1, Math.round((Date.parse(trDay(x.now)) - Date.parse(trDay(oldest.created_at))) / 864e5));
    reminders.push({ text: `${Cnt(x.pendingSuggestions.length)} rutin önerisi ${cnt(g)} gündür ailenin kararını bekliyor (${andList(x.pendingSuggestions.slice(0, 3).map((s) => q(s.title)))}).` });
  }
  const note = (x.lastNote?.next_step || '').trim() || (x.lastNote?.observation || '').trim().slice(0, 200);
  if (note) reminders.push({ text: `Son seans notu: ${note}`, private: true });
  if (x.pendingRequest) reminders.push({ text: 'Ailenin seans değişikliği isteği var.' });
  if (x.lastReport && !x.lastReport.seen_at) reminders.push({ text: `${dayMonth(trDay(x.lastReport.created_at))} tarihinde gönderilen rapor henüz açılmadı.` });
  for (const b of active) {
    if (trDay(b.created_at) >= start && !r.incidents.some((i) => i.behavior_id === b.id) && !(r.noneDays ?? []).some((d) => d.behavior_id === b.id)) reminders.push({ text: `${q(b.title)} ${trDay(b.created_at) > end ? 'bugün' : 'dönemde'} eklendi; henüz kayıt yok.` });
  }

  // Ayrıntı (§4.6)
  const details: string[] = [`Ebeveyn ${N} günün ${possLoc(actP)} işlem ${actP ? 'yaptı' : 'yapmadı'}; dönemde ${incP.length} olay.`];
  for (const c of cards.filter((c) => c.kind === 'step')) {
    if (c.taskId) { const A = stepCounts(c.taskId, start, end); details.push(`${q(c.title)}: ${A.p} planlı günün ${poss(A.a)} onaylı.`); }
  }
  const strat = new Map<string, { n: number; pos: number }>();
  for (const i of incP) { const s = (i.strategy ?? '').trim(); if (!s) continue; const v = strat.get(s) ?? { n: 0, pos: 0 }; v.n++; if ((i.response ?? 0) >= 4) v.pos++; strat.set(s, v); }
  const topS = [...strat.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  if (topS) details.push(`Dönemde en sık strateji ${q(topS[0])}: ${topS[1].n} olay, ${topS[1].pos} olumlu tepki.`);
  if (x.lastReport) details.push(x.lastReport.seen_at ? 'Son gönderilen rapor açıldı.' : 'Son gönderilen rapor açılmadı.');

  const when = x.session ? `${longDate(trDay(x.session.starts_at))}, ${new Date(Date.parse(x.session.starts_at) + 3 * 3600e3).toISOString().slice(11, 16)}` : null;
  const per = done && clamped ? `son ${N} gün (${dayMonth(start)} – ${dayMonth(end)}), önceki ${N} günle`
    : done ? `son seanstan (${dayMonth(trDay(done.starts_at))}) bu yana ${N} gün, önceki ${N} günle` : `son ${N} gün, önceki ${N} günle`;
  return {
    title: `Hazırlık${when ? ` · ${when}` : ''}`, start, end, days: N, prevStart, prevEnd,
    look: empty ? [] : look, ask: empty ? [] : cards.map((c) => ({ text: c.question, after: c.after, title: c.title })),
    cards: empty ? [] : cards, rows: empty ? [] : rows, others,
    note: `Dönem: ${per}. Yön: oranda en az 5 yüzde puan, hedef davranışta en az %30 fark (sayıda ayrıca rastlantı sınaması). Az veri: oranda ${numCase('5', 'abl')} az planlı gün, sayıda iki dönemin toplamı ${numCase('10', 'abl')} az, sürede dönem başına ${numCase('3', 'abl')} az olay.`,
    reminders, details, footer: 'Aileye gitmez. Grafikler ve 12 haftalık seyir: danışan › Rapor › Davranış trendi.', empty,
  };
}
