// Rapor denemesi için tohumlu, uydurma çocuk (gerçek veri yok) ve beklenen sayıların bağımsız hesabı. reportOracle.test.mjs ve
// tools/qa/rapor-ekran.js kullanır; Moyo'nun aile raporu da aynı çocukla denenebilir.
/* ---------- Bağımsız hesap (uygulamadan hiçbir yardımcı alınmaz) ---------- */
const DAY = 864e5, TR = 3 * 36e5;
const n2d = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const d2n = (d) => Date.parse(`${d}T00:00:00Z`) / DAY;
export const add = (d, k) => n2d(d2n(d) + k);
const dow = (d) => ((d2n(d) + 3) % 7 + 7) % 7;                 // 0 = pazartesi (1 Ocak 1970 perşembe)
const monday = (d) => add(d, -dow(d));
export const trDate = (iso) => new Date(Date.parse(iso) + TR).toISOString().slice(0, 10);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const planned = (t, d) => {
  if (d < t.start_date || (t.end_date && d > t.end_date)) return false;
  if (!t.recurring) return d === t.start_date;
  if (t.repeat_kind === 'daily') return true;
  if (t.repeat_kind === 'weekly') return t.repeat_days.includes(dow(d) + 1);
  const g = +d.slice(8), last = +add(`${add(`${d.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1).slice(8);
  return t.repeat_days.some((x) => Math.min(x, last) === g);
};
export const half = (v) => String(Math.round(v * 2) / 2).replace('.', ',');
export const pct = (v) => Math.floor(v + 0.5 + 1e-9);

/* ---------- Tohumlu deneme çocuğu ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// o.today / o.weeks: önizlemede ve Moyo'da aynı çocuğu bugüne göre kurmak için
export function child(seed, o = {}) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const day0 = add('2026-09-01', int(0, 500)), w0 = pick([4, 8, 12, 16, 26]), today = o.today ?? day0, weeks = o.weeks ?? w0;
  const at = (d, min) => new Date(Date.parse(`${d}T00:00:00+03:00`) + min * 6e4).toISOString();
  const kinds = [['frequency'], ['abc'], ['duration'], ['frequency', 'duration'], ['abc', 'duration'], ['frequency', 'abc', 'duration']];
  const behaviors = [], incidents = [], tasks = [], completions = [], events = [], noneDays = [];
  for (let b = 0, n = int(1, 4); b < n; b++) {
    const back = pick([5, 12, 30, 70, 120, 200]), start = add(today, -back), log_types = pick(kinds), rate = pick([0.05, 0.3, 0.8, 1.6]);
    behaviors.push({ id: `b${b}`, title: `Davranış ${b}`, strategies: ['Uyarı', 'Mola'], parent_logging: true, log_types, started_at: at(start, 600), created_at: at(start, 600), archived: false, direction: pick(['decrease', 'increase']) });
    for (let d = start; d <= today; d = add(d, 1)) {
      if (r() < 0.15) continue;
      for (let k = 0; r() < rate / (1 + k) && k < 5; k++) {
        const m = pick([1, 90, 700, 1300, 1439]);   // gece yarısının iki yanı da var
        incidents.push({ behavior_id: `b${b}`, occurred_at: at(d, m), created_at: at(d, m), count: log_types.includes('frequency') ? pick([null, 1, 2, 5]) : null,
          duration_min: log_types.includes('duration') ? pick([null, 1, 7, 12.5, 40]) : null, strategy: pick([null, 'Uyarı', 'Mola']), response: pick([null, 1, 2, 3, 4, 5]) });
      }
    }
  }
  for (let t = 0, n = int(1, 7); t < n; t++) {
    const start = add(today, -pick([3, 10, 25, 60, 130, 210])), kind = pick(['daily', 'daily', 'weekly', 'monthly']), rec = r() > 0.1;
    const task = { id: `t${t}`, title: `Adım ${t}`, emoji: '', skill: '', start_date: start, end_date: r() < 0.2 ? add(start, int(5, 90)) : null, recurring: rec, repeat_kind: kind,
      repeat_days: kind === 'weekly' ? [1, 3, 5, 6].filter(() => r() < 0.6).concat(7) : kind === 'monthly' ? [pick([1, 15, 30, 31])] : [], reminder: null, requires_review: true,
      routine_id: pick(['r0', 'r1', null]), routine_title: null };
    task.routine_title = task.routine_id ? `Rutin ${task.routine_id}` : null;
    tasks.push(task);
    const p = r();
    for (let d = start; d <= today; d = add(d, 1)) {
      if (!planned(task, d) || r() < 0.12) continue;
      const status = r() < p ? 'approved' : pick(['pending', 'declined', 'rejected', 'retry']);
      completions.push({ task_id: task.id, date: d, status, child_done_at: at(d, 500), reviewed_at: status === 'pending' ? null : at(d, 1200), decline_reason: null, parent_note: null });
      if (r() < 0.05) events.push({ task_id: task.id, day: d, event: 'undo', actor: 'child', old_status: 'pending', at: at(d, 510) });
    }
  }
  // Her üçüncü çocukta iki hafta ebeveyn hiç işlem yapmaz (hafta tümden silinir; önceki haftanın geç onayı da olmasın diye onaylar gün içinde)
  const out = { today, weeks, child: 'Deniz', behaviors, incidents, abc: [], tasks, completions, events, sessions: [], phases: [], noneDays };
  if (seed % 3) return out;
  const gone = new Set([2, 3 + (seed % 5)].map((k) => add(monday(today), -7 * k))), keep = (d) => !gone.has(monday(d));
  return { ...out, incidents: incidents.filter((i) => keep(trDate(i.created_at)) && keep(trDate(i.occurred_at))), completions: completions.filter((c) => keep(c.date)),
    events: events.filter((e) => keep(trDate(e.at))), noneDays: noneDays.filter((n) => keep(n.day)) };
}

/* ---------- Beklenen değerler ---------- */
export function expected(x) {
  let end = add(x.today, -1); while (dow(end) !== 6) end = add(end, -1);
  const start = add(end, -7 * x.weeks + 1), W = Array.from({ length: x.weeks }, (_, k) => [add(start, 7 * k), add(start, 7 * k + 6)]);
  const acts = new Set([...x.incidents.map((i) => trDate(i.created_at)), ...x.completions.filter((c) => c.reviewed_at).map((c) => trDate(c.reviewed_at)),
    ...x.events.filter((e) => e.actor === 'parent').map((e) => trDate(e.at)), ...x.noneDays.map((n) => n.day)]);
  const actN = W.map(([a, b]) => [...acts].filter((d) => d >= a && d <= b).length);
  // Kayıtsız hafta (rapor.md §18): bitmiş hafta, o hafta ne ebeveyn işlemi ne de o haftanın adımlarına ebeveyn kararı var
  const live = new Set([...acts, ...x.completions.filter((c) => ['approved', 'rejected', 'retry'].includes(c.status)).map((c) => c.date)].map(monday));
  const silent = (d) => add(monday(d), 6) < x.today && !live.has(monday(d));
  const ap = (ts, a, b) => { let A = 0, P = 0; for (let d = a; d <= b; d = add(d, 1)) for (const t of ts) if (planned(t, d) && !silent(d)) { P++; if (x.completions.some((c) => c.task_id === t.id && c.date === d && c.status === 'approved')) A++; } return { a: A, p: P }; };
  const beh = Object.fromEntries(x.behaviors.map((b) => {
    const first = monday(trDate(b.started_at)), mine = x.incidents.filter((i) => i.behavior_id === b.id);
    const main = b.log_types.includes('frequency') ? 'frequency' : b.log_types.includes('duration') ? 'duration' : 'abc';
    const vals = W.map(([a, z], k) => {
      const w = mine.filter((i) => { const d = trDate(i.occurred_at); return d >= a && d <= z; });
      if (a < first || (!w.length && !actN[k])) return null;
      if (main === 'frequency') return w.reduce((s, i) => s + (i.count ?? 1), 0);
      if (main === 'abc') return w.length;
      const m = w.map((i) => i.duration_min).filter((v) => v !== null); return m.length ? median(m) : null;
    });
    return [b.id, { main, vals }];
  }));
  return { start, end, W, actN, ap, beh, silent };
}
