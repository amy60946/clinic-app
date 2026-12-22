// Davranış trendi örnek verisi (ortak sozlesme/rapor.md §8 "Deneme verisi önerisi"): Deniz, 12 hafta, 3 hedef davranış,
// 2 rutin, 5 adım; uydurma, tohumlu (her açılışta aynı). Örnek ailenin raporu, önizleme ve testler (tests/trendReport.test.mjs)
// bunu kullanır. Gerçek kişi ya da kayıt değildir.
import { addDays, isoDow } from './metrics.ts';
import type { Completion } from './metrics.ts';
import { trendWindow, type TrendInput, type TBehavior, type TIncident, type TTask, type TEvent, type TSession, type TPhase, type TNoneDay, type TTarget } from './trendCore.ts';
import { trDay } from './sessionCore.ts';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Türkiye saatiyle gün + "HH:MM" → ISO (UTC+3)
const at = (day: string, hh: number, mm = 0) => new Date(Date.parse(`${day}T00:00:00Z`) + ((hh * 60 + mm) - 180) * 60e3).toISOString();

export const SAMPLE_BEHAVIORS = {
  screen: 'sample-b-screen', hit: 'sample-b-hit', bed: 'sample-b-bed',
};

export function sampleTrendInput(today: string, child = 'Deniz', opts: { phase2?: boolean; latest?: boolean } = {}): TrendInput {
  const r = rng(20261201);
  const w = trendWindow(today, 26);         // 26 haftalık veri: uzman pencereyi büyütünce de görünsün
  const w12 = trendWindow(today, 12);
  const start12 = w12.start;
  const startedAt = at(addDays(start12, -3), 10);
  const behaviors: TBehavior[] = [
    { id: SAMPLE_BEHAVIORS.screen, title: 'Ekranı kapatırken ağlama', description: 'Ekran kapatılması istendiğinde ya da ekran kapandığında başlayan, en az 10 saniye süren sesli ağlama. Mızmızlanma ve sözlü itiraz sayılmaz; 5 dakika içinde yeniden başlarsa aynı olaydır.', strategies: ['Önceden 5 dakika uyarısı', 'Zamanlayıcı', 'Sakin ses', 'Seçenek sunma'],
      parent_logging: true, log_types: ['frequency', 'abc'], started_at: startedAt, archived: false, created_at: at(addDays(start12, -3), 10, 0) },
    { id: SAMPLE_BEHAVIORS.hit, title: 'Kardeşine vurma', description: 'Eliyle, ayağıyla ya da bir eşyayla kardeşinin bedenine temas eden her vuruş. Aynı tartışmadaki vuruşlar tek olaydır; dokunma ve şakalaşma sayılmaz.', strategies: ['Ayırma', 'Sakin ses'],
      parent_logging: true, log_types: ['frequency'], started_at: startedAt, archived: false, created_at: at(addDays(start12, -3), 10, 1) },
    { id: SAMPLE_BEHAVIORS.bed, title: 'Yatma saati direnci', description: '“Yatma zamanı” denmesinden yatakta kalmasına kadar geçen süre. Tuvalet ve su için kalkmalar süreye girer.', strategies: ['Yatma kartı', 'Kum saati'],
      parent_logging: true, log_types: ['duration'], started_at: startedAt, archived: false, created_at: at(addDays(start12, -3), 10, 2) },
  ];
  const incidents: TIncident[] = [];
  const push = (b: string, day: string, hh: number, extra: Partial<TIncident> = {}) => incidents.push({
    behavior_id: b, occurred_at: at(day, hh, Math.floor(r() * 50)), count: 1, duration_min: null, strategy: '', response: null,
    created_at: at(day, Math.min(23, hh + 1), 10), ...extra,
  });
  // Ekran: 12 haftada haftada ~8'den ~3'e iner (66 olay); hafta içi akşam (salı, perşembe) yoğun; strateji ve tepki
  const screenPerWeek = [8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3];
  const strategies = ['Önceden 5 dakika uyarısı', 'Önceden 5 dakika uyarısı', 'Zamanlayıcı', 'Sakin ses', 'Seçenek sunma', ''];
  screenPerWeek.forEach((n, k) => {
    const monday = addDays(start12, k * 7);
    for (let i = 0; i < n; i++) {
      const dow = [1, 3, 1, 3, 0, 2, 4, 5][i % 8];
      const s = strategies[Math.floor(r() * strategies.length)];
      const good = s === 'Önceden 5 dakika uyarısı' ? r() < 0.8 : s === 'Seçenek sunma' ? r() < 0.15 : r() < 0.45;
      push(SAMPLE_BEHAVIORS.screen, addDays(monday, dow), dow >= 5 ? 11 : 18, { strategy: s, response: r() < 0.1 ? null : good ? (r() < 0.5 ? 4 : 5) : (r() < 0.5 ? 2 : 3) });
    }
  });
  // Vurma: önce haftada 2, 8. haftadan sonra artar (35 olay) → R4 olumsuz
  const hitPerWeek = [2, 2, 2, 2, 2, 2, 2, 3, 4, 5, 4, 5];
  hitPerWeek.forEach((n, k) => {
    const monday = addDays(start12, k * 7);
    for (let i = 0; i < n; i++) push(SAMPLE_BEHAVIORS.hit, addDays(monday, (i * 2 + k) % 7), 17, { strategy: r() < 0.5 ? 'Ayırma' : 'Sakin ses', response: 3 });
  });
  // Yatma: süre 25 dk'dan 10 dk'ya kısalır (44 olay), gece
  const bedPerWeek = [5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3];
  bedPerWeek.forEach((n, k) => {
    const monday = addDays(start12, k * 7);
    for (let i = 0; i < n; i++) push(SAMPLE_BEHAVIORS.bed, addDays(monday, (i * 3) % 7), 21, { duration_min: Math.round(26 - k * 1.4 + (r() - 0.5) * 6), strategy: r() < 0.6 ? 'Yatma kartı' : 'Kum saati', response: r() < 0.6 ? 4 : 3 });
  });
  // Diğer bildirilen olay ve eski davranış kaydı (yalnız sayıları yazılır)
  incidents.push({ behavior_id: null, occurred_at: at(addDays(start12, 20), 15), count: 1, duration_min: null, strategy: '', response: null, created_at: at(addDays(start12, 20), 16) });
  const abc = [{ occurred_at: at(addDays(start12, 5), 19), created_at: at(addDays(start12, 5), 20) }];

  // Rutinler: Sabah (3 adım) her gün; Akşam (Pijama + 6. haftada eklenen Yatma kartı)
  const base = { emoji: '⭐', skill: 'self_care', end_date: null, recurring: true, repeat_kind: 'daily' as const, repeat_days: [], requires_review: true };
  const tasks: TTask[] = [
    { ...base, id: 'sample-t-teeth', title: 'Diş fırçalama', start_date: w.start, reminder: '07:30', routine_id: 'sample-r-morning', routine_title: 'Sabah rutini' },
    { ...base, id: 'sample-t-dress', title: 'Giyinme', start_date: w.start, reminder: '07:40', routine_id: 'sample-r-morning', routine_title: 'Sabah rutini' },
    { ...base, id: 'sample-t-bag', title: 'Çanta hazırlama', start_date: w.start, reminder: '07:50', routine_id: 'sample-r-morning', routine_title: 'Sabah rutini' },
    { ...base, id: 'sample-t-pj', title: 'Pijama giyme', start_date: w.start, reminder: '20:30', routine_id: 'sample-r-evening', routine_title: 'Akşam rutini' },
    { ...base, id: 'sample-t-card', title: 'Yatma kartı', start_date: addDays(start12, 35), reminder: '20:45', routine_id: 'sample-r-evening', routine_title: 'Akşam rutini' },
  ];
  const completions: Completion[] = [];
  const end = addDays(today, -1);
  for (let d = w.start; d <= end; d = addDays(d, 1)) {
    const k = Math.floor((Date.parse(d) - Date.parse(start12)) / (7 * 864e5));   // 12 haftalık penceredeki hafta (önce negatif)
    for (const t of tasks) {
      if (d < t.start_date) continue;
      let p = 0.55;
      if (t.id === 'sample-t-teeth') p = 0.7 + Math.max(0, k) * 0.022;
      if (t.id === 'sample-t-dress') p = 0.45 + Math.max(0, k) * 0.035;
      if (t.id === 'sample-t-bag') p = 0.45 + (r() - 0.5) * 0.1;
      if (t.id === 'sample-t-pj') p = k >= 5 && k <= 7 ? 0.45 : 0.7 + Math.max(0, k - 7) * 0.04;
      if (t.id === 'sample-t-card') p = 0.4 + Math.max(0, k - 5) * 0.06;
      const x = r();
      const status = x < p ? 'approved' : x < p + 0.08 ? 'declined' : x < p + 0.12 ? 'rejected' : x < p + 0.15 ? 'pending' : null;
      if (!status) continue;
      const rev = status === 'pending' ? null : at(d, isoDow(d) >= 6 ? 10 : 21, 5);
      completions.push({ task_id: t.id, date: d, status, child_done_at: at(d, 19), reviewed_at: rev, decline_reason: null, parent_note: null });
    }
  }
  const events: TEvent[] = [];
  const sessions: TSession[] = [0, 2, 4, 6, 8, 10].map((k) => ({ id: `sample-s-${k}`, starts_at: at(addDays(start12, k * 7 + 2), 15), status: 'done' }));
  const input: TrendInput = { today, weeks: 12, child, behaviors, incidents, abc, tasks, completions, events, sessions };
  const out = opts.phase2 ? withPhase2(input, start12) : input;
  return opts.latest ? withLatest(out) : out;
}

// "Örnek veri" penceresi (kullanıcı isteği 15 Aralık 2026: "son güncelleme hizasıyla yenileyelim"): G1 ve HD1 gösterimlerinin
// bütün işaretleri örnekte görünsün. Testlerdeki temel örnek değişmez; yalnız uygulamanın örnek kaynağı bunu ister.
// - Son 14 günde ebeveynin hiç işlem yapmadığı 3 gün: hedef davranışta "kayıt yok" çizgisi, rutinde onaysız planlı gün.
// - Yatma saati direnci: son 14 günde süre kısalır (HD1 etiketi "Olumlu · kısalıyor").
// - 17 gün önce eklenen hedef davranış (verisi 4 haftadan az: açılan pencerede haftalık çizgi yok, karşılaştırma yok).
// - Hafta içi "Okul dönüşü" rutini ve hafta sonu adımı (G1'de planlı olmayan gün kısa çizgi).
export const SAMPLE_HOMEWORK = 'sample-b-homework';
function withLatest(x: TrendInput): TrendInput {
  const r = rng(20261215);
  const off = new Set([3, 8, 11].map((k) => addDays(x.today, -k)));
  const inc = x.incidents
    .filter((i) => !off.has(trDay(i.occurred_at)))
    .map((i) => (i.behavior_id === SAMPLE_BEHAVIORS.bed && trDay(i.occurred_at) >= addDays(x.today, -14) && i.duration_min !== null
      ? { ...i, duration_min: Math.max(4, i.duration_min - 4) } : i));
  const hwStart = addDays(x.today, -17);
  const behaviors: TBehavior[] = [...x.behaviors, { id: SAMPLE_HOMEWORK, title: 'Ödev başında masadan kalkma', strategies: ['Kısa mola', 'Zamanlayıcı'],
    parent_logging: true, log_types: ['frequency'], started_at: at(hwStart, 16), archived: false, created_at: at(hwStart, 16, 5),
    ...(x.behaviors[0] && 'direction' in x.behaviors[0] ? { direction: 'decrease' as const, antecedent_options: [], consequence_options: [] } : {}) }];
  for (let d = hwStart; d < x.today; d = addDays(d, 1)) {
    if (off.has(d) || isoDow(d) >= 6) continue;
    const n = r() < 0.35 ? 0 : r() < 0.7 ? 1 : r() < 0.92 ? 2 : 5;
    if (n) inc.push({ behavior_id: SAMPLE_HOMEWORK, occurred_at: at(d, 17, Math.floor(r() * 50)), count: n, duration_min: null,
      strategy: r() < 0.6 ? 'Kısa mola' : 'Zamanlayıcı', response: r() < 0.5 ? 4 : 3, created_at: at(d, 18, 10) });
  }
  const base = { emoji: '⭐', skill: 'self_care', end_date: null, recurring: true, requires_review: true };
  const schoolStart = addDays(x.today, -70);
  const tasks: TTask[] = [...x.tasks,
    { ...base, id: 'sample-t-shoes', title: 'Ayakkabıları dolaba koyma', start_date: schoolStart, reminder: '15:30', repeat_kind: 'weekly', repeat_days: [1, 2, 3, 4, 5], routine_id: 'sample-r-school', routine_title: 'Okul dönüşü' },
    { ...base, id: 'sample-t-snack', title: 'Ara öğün', start_date: schoolStart, reminder: '15:45', repeat_kind: 'weekly', repeat_days: [1, 2, 3, 4, 5], routine_id: 'sample-r-school', routine_title: 'Okul dönüşü' },
    { ...base, id: 'sample-t-room', title: 'Odayı toplama', start_date: schoolStart, reminder: '20:15', repeat_kind: 'weekly', repeat_days: [6, 7], routine_id: 'sample-r-evening', routine_title: 'Akşam rutini' },
  ];
  const added = new Set(['sample-t-shoes', 'sample-t-snack', 'sample-t-room']);
  const completions: Completion[] = x.completions.filter((c) => !off.has(c.date));
  for (let d = schoolStart; d < x.today; d = addDays(d, 1)) {
    if (off.has(d)) continue;
    for (const t of tasks) {
      if (!added.has(t.id) || !t.repeat_days.includes(isoDow(d))) continue;
      const p = t.id === 'sample-t-snack' ? 0.8 : t.id === 'sample-t-shoes' ? 0.5 + Math.min(0.3, (Date.parse(d) - Date.parse(schoolStart)) / 864e5 / 250) : 0.55;
      if (r() >= p) continue;
      completions.push({ task_id: t.id, date: d, status: 'approved', child_done_at: at(d, 16), reviewed_at: at(d, 21, 5), decline_reason: null, parent_note: null });
    }
  }
  const noneDays = (x.noneDays ?? []).filter((n) => !off.has(n.day));
  return { ...x, behaviors, incidents: inc, tasks, completions, ...(x.noneDays ? { noneDays } : {}) };
}

// Aşama 2 (rapor.md §7): yön, tetikleyici / sonuç listeleri ve seçimleri, müdahale işaretleri, "bugün olmadı" günleri.
// Ayrı tohumla eklenir; Aşama 1 örneği aynı kalır.
export const SAMPLE_TRIGGERS = ['Ekran süresi bitti', 'Oyunun ortasında kesildi', 'Yemeğe çağrıldı'];
export const SAMPLE_CONSEQUENCES = ['Ekran süresi uzatıldı', 'Ekran kapandı, sakinleşti', 'Odaya gitti'];
function withPhase2(x: TrendInput, start12: string): TrendInput {
  const r = rng(20261202);
  const screenStart = addDays(start12, 28), cardStart = addDays(start12, 35);
  const behaviors = x.behaviors.map((b) => ({ ...b, direction: 'decrease' as const,
    antecedent_options: b.id === SAMPLE_BEHAVIORS.screen ? SAMPLE_TRIGGERS : [],
    consequence_options: b.id === SAMPLE_BEHAVIORS.screen ? SAMPLE_CONSEQUENCES : [] }));
  const strategies = ['Önceden 5 dakika uyarısı', 'Zamanlayıcı', 'Sakin ses', 'Seçenek sunma', ''];
  let cycle = 0;
  const comp = new Map(x.completions.filter((c) => c.task_id === 'sample-t-card').map((c) => [c.date, c.status]));
  const last4 = addDays(x.today, -28);
  const incidents = x.incidents.map((i) => {
    const day = trDay(i.occurred_at);
    if (i.behavior_id === SAMPLE_BEHAVIORS.screen) {
      const y = r();
      const trig = y < 0.55 ? SAMPLE_TRIGGERS[0] : y < 0.8 ? SAMPLE_TRIGGERS[1] : y < 0.92 ? SAMPLE_TRIGGERS[2] : y < 0.97 ? 'Diğer' : null;
      const after = day >= screenStart, z = r();
      const cons = after ? (z < 0.15 ? SAMPLE_CONSEQUENCES[0] : z < 0.8 ? SAMPLE_CONSEQUENCES[1] : SAMPLE_CONSEQUENCES[2])
        : (z < 0.6 ? SAMPLE_CONSEQUENCES[0] : z < 0.8 ? SAMPLE_CONSEQUENCES[1] : SAMPLE_CONSEQUENCES[2]);
      // "Oyunun ortasında kesildi": stratejiler dağınık, tepki çoğunlukla orta / kötü (veri kitinde en düşük durum)
      if (trig === SAMPLE_TRIGGERS[1]) return { ...i, antecedent_choice: trig, consequence_choice: cons, strategy: strategies[cycle++ % strategies.length], response: r() < 0.2 ? 4 : r() < 0.5 ? 3 : 2 };
      if (trig === SAMPLE_TRIGGERS[2]) return { ...i, antecedent_choice: trig, consequence_choice: cons, response: r() < 0.6 ? 4 : 3 };
      return { ...i, antecedent_choice: trig, consequence_choice: cons };
    }
    // Yatma: son 4 haftada olayların çoğu yatma kartının onaylanmadığı akşamlarda (R15)
    if (i.behavior_id === SAMPLE_BEHAVIORS.bed && day >= last4 && comp.get(day) === 'approved' && r() < 0.75) {
      const monday = addDays(day, 1 - isoDow(day));
      for (let k = 0; k < 7; k++) {
        const d = addDays(monday, k);
        if (d < x.today && comp.get(d) !== 'approved') {
          const shift = Date.parse(d) - Date.parse(day);
          return { ...i, occurred_at: new Date(Date.parse(i.occurred_at) + shift).toISOString(), created_at: new Date(Date.parse(i.created_at) + shift).toISOString() };
        }
      }
    }
    return i;
  });
  const phases: TPhase[] = [
    { behavior_id: SAMPLE_BEHAVIORS.screen, starts_on: screenStart, label: 'Önceden uyarı ve zamanlayıcı başladı', kind: 'intervention', task_id: null },
    { behavior_id: SAMPLE_BEHAVIORS.bed, starts_on: cardStart, label: 'Yatma kartı eklendi', kind: 'intervention', task_id: 'sample-t-card' },
  ];
  // "Bugün olmadı": son 6 haftada ekranla ilgili olaysız günlerin çoğu işaretli
  const noneDays: TNoneDay[] = [];
  const screenDays = new Set(incidents.filter((i) => i.behavior_id === SAMPLE_BEHAVIORS.screen).map((i) => trDay(i.occurred_at)));
  for (let d = addDays(x.today, -42); d < x.today; d = addDays(d, 1)) if (!screenDays.has(d) && r() < 0.7) noneDays.push({ behavior_id: SAMPLE_BEHAVIORS.screen, day: d });
  return { ...x, behaviors, incidents, phases, noneDays };
}

// Sayısal hedef örnekleri (rapor.md §15): uydurma; yalnız örnek ailede ve sunucu destekliyorsa (trendData.ts)
export const sampleTargets = (today: string): TTarget[] => [
  { id: 'sample-g-1', behavior_id: SAMPLE_BEHAVIORS.screen, routine_id: null, measure: 'frequency', bound: 'max', value: 3, streak_weeks: 3, review_on: addDays(today, 40) },
  { id: 'sample-g-2', behavior_id: SAMPLE_BEHAVIORS.hit, routine_id: null, measure: 'frequency', bound: 'max', value: 1, streak_weeks: 4, review_on: addDays(today, 68) },
  { id: 'sample-g-3', behavior_id: null, routine_id: 'sample-r-morning', measure: 'rate', bound: 'min', value: 80, streak_weeks: 3, review_on: addDays(today, 40) },
];
