// Raporun uçtan uca denemesi: tohumlu çocuğun kayıtları önizlemenin deneme veritabanına yazılır; ekrandaki grafik, yazdırılan
// sayfa ve aileye gönderilen satır, tests/yardim/raporCocugu.mjs'in bağımsız hesabıyla karşılaştırılır.
//   PW_CHANNEL=chrome node tools/qa/rapor-ekran.js [tohum …]   (önce: bash preview/build.sh)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), os = require('os');
const cov = require('./coverage').recorder(process.env.OUT || path.join(os.tmpdir(), 'clinicapp-qa', 'rapor'));
const URL_ = 'file://' + path.join(__dirname, '../../preview/out/clinic.html');
(async () => {
  const { child, expected, half, pct } = await import('../../tests/yardim/raporCocugu.mjs');
  const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
  const seeds = process.argv.slice(2).map(Number).filter(Boolean); let bad = 0, checked = 0;
  // Haftalık rapor için en az 4 haftalık veri: ilk uygun çocuklar
  const list = seeds.length ? seeds : Array.from({ length: 400 }, (_, k) => k + 1).filter((s) => { const x = child(s, { today, weeks: 12 });
    return x.behaviors.some((b) => b.started_at.slice(0, 10) < x.today && Date.parse(today) - Date.parse(b.started_at) > 65 * 864e5) && x.tasks.length > 2; }).slice(0, 8);
  const b = await chromium.launch({ ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), args: cov.args });
  for (const seed of list) for (const v2 of [false, true]) {
    const x = child(seed, { today, weeks: 12 }), who = `çocuk ${seed} ${v2 ? 'v2' : 'v1'}`;
    const say = (ok, what, got, want) => { checked++; if (!ok) { bad++; console.log(`✖ ${who} · ${what}: ${JSON.stringify(got)?.slice(0, 200)} ≠ ${JSON.stringify(want)?.slice(0, 200)}`); } };
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Istanbul', locale: 'tr-TR' })).newPage(); await cov.start(p);
    const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); p.setDefaultTimeout(15000);
    await p.goto(URL_); await p.waitForTimeout(2000);
    await p.evaluate(([x, v2]) => {
      const k = 'pofi-onizleme-v4', db = JSON.parse(localStorage.getItem(k)); db.sessions = {};
      const link = db.clinic_links.find((l) => l.status === 'active' && l.child_id === 'c-nazli'); const row = db.tasks[0], beh = db.clinic_target_behaviors[0], inc = db.behavior_incidents[0], asg = db.task_assignments[0];
      const uid = (p, i) => `${p}-${i}`;
      const own = new Set(db.task_assignments.filter((a) => a.child_id === link.child_id).map((a) => a.task_id));
      db.tasks = db.tasks.filter((t) => !own.has(t.id)).concat(x.tasks.map((t, i) => ({ ...row, ...t, created_at: `${t.start_date}T08:00:00Z`, sort_order: i })));
      db.task_assignments = db.task_assignments.filter((a) => a.child_id !== link.child_id).concat(x.tasks.map((t) => ({ ...asg, ...(asg.id ? { id: uid('a', t.id) } : {}), task_id: t.id, child_id: link.child_id })));
      db.completions = db.completions.filter((c) => c.child_id !== link.child_id).concat(x.completions.map((c, i) => ({ ...c, id: uid('c', i), family_id: link.family_id, child_id: link.child_id, created_at: c.child_done_at })));
      db.clinic_target_behaviors = db.clinic_target_behaviors.filter((t) => t.link_id !== link.id).concat(x.behaviors.map((t) => ({ ...beh, ...t, link_id: link.id, log_type: t.log_types[0], antecedent_options: [], consequence_options: [] })));
      db.behavior_incidents = db.behavior_incidents.filter((t) => t.link_id !== link.id).concat(x.incidents.map((t, i) => ({ ...inc, ...t, id: uid('i', i), link_id: link.id, child_id: link.child_id, antecedent_choice: null, consequence_choice: null })));
      db.completion_events = x.events.map((e, i) => ({ id: i + 1, child_id: link.child_id, ...e })); db.abc_events = []; db.clinic_behavior_phases = []; db.behavior_none_days = []; db.clinic_sessions = [];
      localStorage.setItem('clinicapp.cookie-notice.v1', '1');
      localStorage.setItem('demo.client_config', JSON.stringify({ app: {}, flags: { report_content_v2: v2, behavior_log_types: true } }));
      for (const u of db.users) for (const f of ['onboarding', 'start.hidden', 'sample.hidden']) localStorage.setItem(`clinic.${f}.v1.${u.id}`, '1');
      localStorage.setItem(k, JSON.stringify(db));
    }, [x, v2]);
    await p.addInitScript(() => { window.__print = []; const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'srcdoc'); Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', { ...d, set(v) { window.__print.push(v); d.set.call(this, '<p>deneme</p>'); } }); window.print = () => {}; });
    await p.reload(); await p.waitForTimeout(2000);
    const i = p.locator('input'); await i.nth(0).fill('uzman@clinicapp.app'); await i.nth(1).fill('12345678');
    const vis = (l) => l.filter({ visible: true });
    await vis(p.getByText('Giriş yap', { exact: true })).last().click(); await p.waitForTimeout(3000);
    try {
      await vis(p.getByText(/^Nazlı/)).first().click(); await p.waitForTimeout(1500);
      await vis(p.getByText('Rapor', { exact: true })).last().click(); await p.waitForTimeout(2500);
      await vis(p.getByTestId('report-week-12')).click().catch(() => {}); await p.waitForTimeout(1200);
      // Beklenen: veri kadar hafta (rapor, izleme başlamadan önceki haftaları göstermez)
      const e = expected(x), firstWeek = Math.min(...[...x.behaviors.map((t) => Date.parse(t.started_at)), ...x.tasks.map((t) => Date.parse(t.start_date))]);
      const n = Math.min(12, Math.max(4, e.W.filter(([, z]) => Date.parse(z) >= firstWeek).length)), W = e.W.slice(-n);
      const vals = (id) => e.beh[id].vals.slice(-n);
      const read = (doc) => { let last = null; return [...doc.querySelectorAll('svg')].map((s) => {
        const size = `${s.getAttribute('width')}x${s.getAttribute('height')}`;   // ekranda eksen ve sütunlar iki ayrı katman (aynı boyda, art arda)
        let ax = [...s.querySelectorAll('text')].filter((t) => (t.getAttribute('text-anchor') || getComputedStyle(t).textAnchor) === 'end').map((t) => [+(t.getAttribute('y')) - 4, parseFloat(t.textContent.replace(',', '.'))]).filter((q) => !Number.isNaN(q[1]));
        if (ax.length > 1) last = { size, ax }; else if (last?.size === size) ax = last.ax;
        if (ax.length < 2) return null; const a = ax[0], z = ax[ax.length - 1]; const v = (y) => a[1] + ((y - a[0]) * (z[1] - a[1])) / (z[0] - a[0]);
        const bars = [...s.querySelectorAll('path')].map((q) => (q.getAttribute('d') || '').match(/^M[\d.]+ [\d.]+V([\d.]+)q0 (-[\d.]+)/)).filter(Boolean).map((m) => v(+m[1] + +m[2]));
        return bars.length ? { bars, top: Math.max(a[1], z[1]) } : null;
      }).filter(Boolean); };
      // Kısa izlenen davranışta uzman görünümü gün sütunudur; haftalık sütunu olanlar karşılaştırılır
      const match = (charts, where, all) => {
        const want = x.behaviors.map((t) => vals(t.id).filter((v) => v !== null && v > 0)).filter((w) => w.length);
        const near = (c, w) => c.bars.length === w.length && c.bars.every((q, k) => Math.abs(q - w[k]) <= 0.03 * c.top + 0.02);
        charts.forEach((c) => say(want.some((w) => near(c, w)), `${where} grafiği kayıtla uyuşmuyor`, c.bars.map((q) => +q.toFixed(1)), want));
        if (all) say(charts.length === want.length, `${where} grafik sayısı`, charts.length, want.length); return charts.length;
      };
      const seenN = match(await p.evaluate(`(${read})(document)`), 'ekran', false); say(seenN > 0, 'ekranda haftalık grafik yok', seenN, '> 0');
      await vis(p.getByText('Yazdır / PDF', { exact: true })).first().click(); await p.waitForTimeout(1500);
      const html = await p.evaluate(() => window.__print.pop() || ''); await vis(p.getByText('Kapat', { exact: true })).last().click(); await p.waitForTimeout(500);
      say(html.length > 2000, 'yazdırma içeriği boş', html.length, '> 2000');
      match(await p.evaluate(`(${read})(new DOMParser().parseFromString(${JSON.stringify(html)}, 'text/html'))`), 'PDF', false);
      say(!/NaN|undefined|Infinity/.test(html), 'PDF bozuk metin', (html.match(/.{20}(NaN|undefined|Infinity).{20}/) || [])[0], 'yok');
      await vis(p.getByText('Aileye gönder', { exact: true })).last().click(); await p.waitForTimeout(900);
      const btn = vis(p.getByRole('button', { name: 'Gönder', exact: true })); if (await btn.count()) await btn.last().click(); else await vis(p.getByText('Gönder', { exact: true })).last().click();
      await p.waitForTimeout(1500);
      const sent = await p.evaluate(() => (JSON.parse(localStorage.getItem('pofi-onizleme-v4')).clinic_shared_reports || []).pop());
      say(!!sent, 'aileye giden satır yok', null, 'satır');
      if (sent) {
        const S = sent.content.sections; say(sent.content.v === (v2 ? 2 : 1), 'biçim', sent.content.v, v2 ? 2 : 1); say(sent.period_start === W[0][0] && sent.period_end === e.end, 'dönem', [sent.period_start, sent.period_end], [W[0][0], e.end]);
        for (const t of x.behaviors) {
          const k = S.findIndex((s) => s.type === 'text' && s.title === t.title); if (k < 0) { say(vals(t.id).every((v) => v === null || v === 0), `${t.title} gitmemiş`, null, vals(t.id)); continue; }
          const g = S[k + 1];
          if (v2) say(JSON.stringify(g.lines?.[0].values) === JSON.stringify(vals(t.id).map((v) => (v === null ? null : Math.round(v * 2) / 2))), `${t.title} giden sayılar`, g.lines?.[0].values, vals(t.id));
          else { const w = vals(t.id).filter((v) => v !== null).map(half); if (w.length) say(JSON.stringify(g.rows?.map((r) => r[1])) === JSON.stringify(w), `${t.title} giden sayılar`, g.rows?.map((r) => r[1]), w); }
        }
        const pr = v2 && S.find((s) => s.type === 'series' && s.unit === '%');
        if (pr) for (const l of pr.lines) { const id = /^Rutin (r\d)$/.exec(l.name)?.[1] ?? null; const ts = x.tasks.filter((t) => t.routine_id === id);
          say(JSON.stringify(l.values) === JSON.stringify(W.map(([a, z]) => { const q = e.ap(ts, a, z); return q.p ? pct((100 * q.a) / q.p) : null; })), `${l.name} giden oran`, l.values, 'kayıt'); }
      }
      say(!errs.length, 'sayfa hatası', errs, []);
    } catch (err) { bad++; console.log(`✖ ${who} · adım tamamlanmadı: ${err.message.split('\n')[0]}`); await p.screenshot({ path: path.join(os.tmpdir(), `rapor-${seed}.png`) }); console.log((await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(-500)); }
    await cov.stop(p); await p.context().close();
  }
  await b.close(); console.log(`${list.length} çocuk, ${checked} karşılaştırma, ${bad} fark`); process.exit(bad ? 1 : 0);
})();
