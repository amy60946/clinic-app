// Rapor bölüm 2 (rutin adımları) ve bölüm 1 haftalık grafik seçenek sayfası. Hesap ve bugünkü grafikler ürün kodundan gelir.
// node --experimental-strip-types tools/tasarim-alternatif/rapor-rutin-renk/yap.mjs <çıktı.html>
import { writeFileSync } from 'node:fs';
import { buildTrend } from '../../../src/lib/trendCore.ts';
import { sampleTrendInput } from '../../../src/lib/trendSample.ts';
import { behaviorChart, routineChart, chartSvg, routineDash } from '../../../src/lib/trendCharts.ts';

const today = '2026-11-30';
const src = sampleTrendInput(today, 'Deniz', { phase2: true });
// örnek veri: ikinci rutinin adı, üçüncü rutin ve rutin dışı iki adım (kopya kayıtlar, sabit tohumla bir kısmı onaysız)
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
src.tasks = src.tasks.map((t) => (t.routine_title === 'Akşam rutini' ? { ...t, routine_title: 'Sakin bir akşam' } : t));
const base = src.tasks[0];
const add = (id, title, rid, rtitle, p0, p1) => {
  src.tasks.push({ ...base, id, title, routine_id: rid, routine_title: rtitle });
  const rows = src.completions.filter((c) => c.task_id === base.id);
  rows.forEach((c, k) => src.completions.push({ ...c, task_id: id, status: rnd() < p0 + ((p1 - p0) * k) / rows.length ? 'approved' : 'declined' }));
};
add('x1', 'Ödeve başlama', 'r3', 'Okul dönüşü', 0.2, 0.62);
add('x2', 'Çantayı boşaltma', 'r3', 'Okul dönüşü', 0.25, 0.75);
add('x3', 'Kitap okuma', null, null, 0.5, 0.45);
add('x4', 'Oyuncakları toplama', null, null, 0.1, 0.5);
const T = (weeks) => buildTrend({ ...src, weeks });
const t = T(12), t26 = T(26);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HUE = ['#4A3AB0', '#1490C8', '#B83280'], TINT = ['#EEECF8', '#E8F4FA', '#FAEBF3'], OUT = '#6E6E73', OUTT = '#F1F1F3';
const NONE = 'Rutin dışı adımlar';
const named = t.routines.lines.filter((l) => l.title !== NONE);
const look = (title) => { const k = named.findIndex((l) => l.title === title); return k < 0 ? { c: OUT, bg: OUTT } : { c: HUE[k % 3], bg: TINT[k % 3] }; };
const groups = [...named, ...t.routines.lines.filter((l) => l.title === NONE)].map((l) => ({
  l, ...look(l.title), steps: t.routines.steps.filter((s) => s.routine === l.title || (l.title === NONE && s.routine === 'Rutin dışı')) }));

const pct = (a, p) => `%${Math.round((a / p) * 100)}`;
const last4 = (g) => { const a = g.steps.reduce((x, s) => x + s.approved, 0), p = g.steps.reduce((x, s) => x + s.planned, 0); return pct(a, p); };
const dash = (l, c) => `<svg class="ds" viewBox="0 0 30 8" width="30" height="8" aria-hidden="true"><path d="M1 4H29" stroke="${c}" stroke-width="2.6" stroke-linecap="round" ${routineDash(l.style) ? `stroke-dasharray="${routineDash(l.style)}"` : ''}/></svg>`;
const CLS = { 'Yerleşen': 'ok', 'Gelişen': 'ok', 'Desteğe ihtiyaç duyan': 'am', 'Değişmedi': 'no' };
const g1 = (s) => `<div class="g1" role="img" aria-label="${s.weekAP.map((w, k) => `${k + 1}. hafta ${w.p ? `${w.a}/${w.p}` : 'plan yok'}`).join(', ')}">${s.weekAP.map((w) => (w.p ? `<i><b style="height:${(w.a / w.p) * 100}%"></b></i>` : '<i class="yok"></i>')).join('')}</div>`;
const step = (s) => `<div class="st"><div class="top"><div class="ad"><b>${esc(s.title)}</b> ${s.cls ? `<span class="tag ${CLS[s.cls]}">${s.cls}</span>` : '<span class="k">az veri</span>'}</div><b class="n">${pct(s.approved, s.planned)}</b></div>${g1(s)}${
  s.first !== null && s.last !== null ? `<div class="k">ilk 4 hafta %${Math.round(s.first)} → son 4 hafta %${Math.round(s.last)}</div>` : ''}</div>`;
const lej = (color) => `<div class="lej">${t.routines.lines.map((l) => `<span>${dash(l, color ? look(l.title).c : '#4A4670')}${esc(l.title)}</span>`).join('')}</div>`;

// rutin çizgileri: aynı geometri, çizgi rengi rutinin rengi (yazılar mürekkep renginde kalır)
function colored(lines, W) {
  const ch = routineChart(lines, t.weeks, W); let k = 0;
  ch.shapes = ch.shapes.map((x) => (x.t === 'path' ? { ...x, w: 2.6, stroke: look(lines.filter((l) => l.rates.some((v) => v !== null))[k++].title).c } : x));
  // sağdaki son değerlerin soluna rutinin renginde nokta (aynı değerler karışmasın)
  const uc = lines.map((l) => ({ c: look(l.title).c, y: 100 - (l.rates.at(-1) ?? 0) })).sort((a, b) => a.y - b.y);
  ch.shapes.filter((x) => x.t === 'text' && x.size === 11.5).forEach((x, i) => { ch.shapes.push({ t: 'circle', cx: x.x + 3, cy: x.y - 4, r: 3.4, fill: uc[i].c }); x.x += 10; });
  return chartSvg(ch);
}
const adimBas = '<div class="ab"><b>Adımlar · 12 hafta</b><span class="k">son 4 hafta</span></div>';
const kart = (body) => `<div class="tel"><div class="bol"><b>2</b> Rutin adımları</div><div class="kart">${body}</div></div>`;
const W = 326;
const bugun = kart(`${lej(false)}${chartSvg(routineChart(t.routines.lines, t.weeks, W))}${adimBas}${
  groups.map((g) => `<div class="eskibas">${esc(g.l.title === NONE ? 'Rutin dışı' : g.l.title)}</div>${g.steps.map(step).join('')}`).join('')}`);
const kutu = (g, renk) => `<div class="kutu${renk ? ' renk' : ''}${g.l.title === NONE ? ' dis' : ''}" style="--c:${renk ? g.c : '#4A4670'};--b:${renk ? g.bg : '#EFEFF0'}"><div class="kb">${dash(g.l, renk ? g.c : '#4A4670')}<span><b>${esc(g.l.title)}</b><span class="k">${g.steps.length} adım</span></span><b class="n">${last4(g)}</b></div>${g.steps.map(step).join('')}</div>`;
const r1 = (w = W) => `${lej(true)}${colored(t.routines.lines, w)}${adimBas}<div class="kutular">${groups.map((g) => kutu(g, true)).join('')}</div>`;
const r2 = kart(`${lej(false)}${chartSvg(routineChart(t.routines.lines, t.weeks, W))}${adimBas}${groups.map((g) => kutu(g, false)).join('')}`);
const r3 = `<div class="tel"><div class="bol"><b>2</b> Rutin adımları</div>${groups.map((g) => `<div class="kart ayri"><div class="kb3"><i style="background:${g.c}"></i><span><b>${esc(g.l.title)}</b><span class="k">${g.steps.length} adım</span></span><b class="n">${last4(g)}</b></div>${colored([{ ...g.l, style: 'solid' }], W)}${g.steps.map(step).join('')}</div>`).join('')}</div>`;

/* A4: A1 + A3. Kapalı satırda rutinin çizgisi (aynı %0–100 ölçeği), ötekiler arkada soluk gri; dokununca eksenli grafik ve adımlar */
const ab4 = (g, son) => { const w = g.steps.flatMap((s) => (son ? s.weekAP.slice(-4) : s.weekAP.slice(0, 4))); return pct(w.reduce((x, v) => x + v.a, 0), w.reduce((x, v) => x + v.p, 0)); };
const yol = (l, x, y) => { let d = ''; l.rates.forEach((v, k) => { if (v !== null) d += `${d && l.rates[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`; }); return d; };
function vurgu(g, W, H, eksen) {
  const L = eksen ? 34 : 3, R = eksen ? 10 : 6, U = eksen ? 10 : 5, D = eksen ? 34 : 5, n = t.weeks.length;
  const x = (k) => L + (k * (W - L - R)) / (n - 1), y = (v) => U + (H - U - D) * (1 - v / 100);
  let s = '';
  for (const v of eksen ? [0, 50, 100] : [0, 100]) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E6E6EA"/>${eksen ? `<text x="${L - 6}" y="${y(v) + 4}" font-size="10.5" fill="#4A4670" text-anchor="end">%${v}</text>` : ''}`;
  for (const o of groups) if (o !== g) s += `<path d="${yol(o.l, x, y)}" fill="none" stroke="#C9C9D0" stroke-width="1.2"/>`;
  s += `<path d="${yol(g.l, x, y)}" fill="none" stroke="${g.c}" stroke-width="2.8" stroke-linejoin="round"/><circle cx="${x(n - 1)}" cy="${y(g.l.rates.at(-1))}" r="3.8" fill="${g.c}"/>`;
  if (eksen) { for (const k of [0, 3, 7, 11]) s += `<text x="${x(k)}" y="${H - 18}" font-size="10.5" fill="#4A4670" text-anchor="middle">${k + 1}</text>`; s += `<text x="${L}" y="${H - 3}" font-size="10.5" fill="#4A4670">Hafta · gri çizgiler öteki rutinler</text>`;
    for (const a of g.l.adds) s += `<line x1="${x(a.week)}" x2="${x(a.week)}" y1="${U}" y2="${H - D}" stroke="#6E6E73" stroke-dasharray="4 3"/><text x="${x(a.week) + 4}" y="${H - D - 5}" font-size="10.5" fill="#4A4670" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(a.step)} eklendi</text>`; }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(g.l.title)} haftalık onay: ${g.l.rates.map((v, k) => `${k + 1}. hafta ${v === null ? 'plan yok' : `%${Math.round(v)}`}`).join(', ')}">${s}</svg>`;
}
const a4 = (acik) => `<div class="a4b"><span>Rutin</span><span>12 hafta</span><span>ilk 4 → son 4</span></div>${groups.map((g, i) => `<details class="a4${g.l.title === NONE ? ' dis' : ''}" ${acik || i === 0 ? 'open' : ''}><summary><span class="a4ad"><b>${esc(g.l.title)}</b><span class="k">${g.steps.length} adım</span></span><span class="a4c">${vurgu(g, 96, 34, false)}</span><span class="a4n"><span class="k">${ab4(g, false)} →</span> <b>${ab4(g, true)}</b></span><i class="ok4" aria-hidden="true"></i></summary><div class="a4i">${vurgu(g, W, 150, true)}${g.steps.map(step).join('')}</div></details>`).join('')}`;

/* ---------- Bölüm 1: haftalık sütun ---------- */
const niceMax = (m) => (m <= 4 ? 4 : [6, 8, 10, 12, 16, 20, 30, 40].find((v) => m <= v) ?? Math.ceil(m / 10) * 10);
function bars(c, weeks, W) {
  const H = 206, B = H - 46, TOP = 42, L = 30, R = 8, n = weeks.length, slot = (W - L - R) / n;
  const vals = c.values, top = niceMax(Math.max(1, ...vals.filter((v) => v !== null))), bw = Math.min(26, slot * 0.68);
  const x = (k) => L + (k + 0.5) * slot, y = (v) => TOP + (B - TOP) * (1 - v / top);
  const f = (v) => v.toFixed(1), tx = (px, py, s, o = '') => `<text x="${f(px)}" y="${f(py)}" font-size="10.5" fill="#4A4670" ${o}>${esc(s)}</text>`;
  let s = `<defs><pattern id="hc" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff"/><rect width="2" height="5" fill="#6E6E73"/></pattern></defs>`;
  for (const v of [0, top / 2, top]) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E1E0EB"/>${tx(L - 6, y(v) + 4, v, 'text-anchor="end"')}`;
  if (c.band) s += `<rect x="${L}" width="${W - L - R}" y="${f(y(Math.min(top, c.band[1])))}" height="${f(Math.max(1.5, y(c.band[0]) - y(Math.min(top, c.band[1]))))}" fill="#ECEBF2"/>`;
  s += tx(0, 10, 'Haftalık olay sayısı');
  const nums = [];
  vals.forEach((v, k) => {
    if (v === null) s += `<line x1="${f(x(k) - bw / 4)}" x2="${f(x(k) + bw / 4)}" y1="${B - 4}" y2="${B - 4}" stroke="#6E6E73" stroke-width="2"/>`;
    else if (v === 0) s += `<circle cx="${f(x(k))}" cy="${B - 4}" r="3.4" fill="#6E6E73"/>`;
    else { s += `<path d="M${f(x(k) - bw / 2)} ${B}V${f(y(v) + 3)}q0 -3 3 -3h${f(bw - 6)}q3 0 3 3V${B}z" fill="${c.hollow[k] ? 'url(#hc)' : '#6E6E73'}" stroke="#6E6E73"/>`;
      if (n <= 16 || k === n - 1) nums.push([k, v]); }
    if (c.sessions[k]) s += `<polygon points="${f(x(k))},${B + 4} ${f(x(k) + 4)},${B + 11} ${f(x(k) - 4)},${B + 11}" fill="#16113A"/>`;
  });
  const med = c.periods.length ? c.periods : c.medians && c.split !== null ? [{ from: 0, to: c.split, m: c.medians[0] }, { from: c.split + 1, to: n - 1, m: c.medians[1] }] : [];
  for (const p of med) s += `<line x1="${f(x(p.from) - slot / 2 + 2)}" x2="${f(x(p.to) + slot / 2 - 2)}" y1="${f(y(p.m))}" y2="${f(y(p.m))}" stroke="#fff" stroke-width="3.5"/><line x1="${f(x(p.from) - slot / 2 + 2)}" x2="${f(x(p.to) + slot / 2 - 2)}" y1="${f(y(p.m))}" y2="${f(y(p.m))}" stroke="#16113A" stroke-width="2" stroke-dasharray="6 4"/>`;
  // sayı ortanca çizgisine binmesin: çizgi sayının içinden geçiyorsa sayı çizginin üstüne çıkar
  for (const [k, v] of nums) { const m = med.find((p) => k >= p.from && k <= p.to); let ty = y(v) - 4; if (m && y(m.m) > ty - 12 && y(m.m) < ty + 5) ty = y(m.m) - 5;
    s += `<text x="${f(x(k))}" y="${f(ty)}" font-size="11" font-weight="700" fill="#16113A" stroke="#fff" stroke-width="3" paint-order="stroke" text-anchor="middle">${v}</text>`; }
  c.phases.slice(-3).forEach((p, i) => { const px = L + p.index * slot, right = px > W * 0.6, room = Math.floor(((right ? px : W - px) - 4) / 5.1), lb = p.label.length > room ? `${p.label.slice(0, room - 1)}…` : p.label;
    s += `<line x1="${f(px)}" x2="${f(px)}" y1="${17 + (i % 2) * 13}" y2="${B}" stroke="#16113A" stroke-width="1.2" stroke-dasharray="4 3"/>${tx(px + (right ? -4 : 4), 25 + (i % 2) * 13, lb, right ? 'text-anchor="end"' : '')}`; });
  s += `<line x1="${L}" x2="${W - R}" y1="${B}" y2="${B}" stroke="#4A4670"/>${''}`;
  const ev = Math.max(1, Math.ceil(18 / slot));
  for (let k = 0; k < n; k++) if (k === n - 1 || (k % ev === 0 && n - 1 - k >= ev && true)) s += tx(x(k), H - 18, k + 1, 'text-anchor="middle"');
  const gun = (k) => new Date(`${weeks[k].start}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  s += tx(L, H - 4, `Hafta 1: ${gun(0)}`) + tx(W - R, H - 4, `Hafta ${n}: ${gun(n - 1)}`, 'text-anchor="end"');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(c.title)}: ${vals.map((v, k) => `${k + 1}. hafta ${v ?? 'kayıt yok'}`).join(', ')}">${s}</svg>`;
}
const abc = (tr) => { const c = structuredClone(tr.behaviors.find((b) => b.main === 'abc') ?? tr.behaviors[0]); return c; };
const bk = (tr, sutun, w = W) => { const c = abc(tr); if (tr === t) { c.values[2] = null; c.hollow[2] = false; c.values[10] = 0; c.hollow[10] = false; c.hollow[5] = true; }
  return `<div class="tel"><div class="bol"><b>1</b> Hedef davranış</div><div class="kart"><div class="hd"><b>${esc(c.title)}</b><span class="k">son ${tr.n} hafta · haftalık</span></div>${sutun ? bars(c, tr.weeks, w) : chartSvg(behaviorChart(c, tr.weeks, 'u', w))}${
    sutun ? '<div class="lej kk"><span><i class="kd dolu"></i>olay sayısı</span><span><i class="kd tar"></i>eksik kayıt haftası</span><span>• 0 olay</span><span>– kayıt yok</span><span>┅ dönem ortancası</span><span>▲ seans</span></div>' : ''}</div></div>`; };

const fig = (ad, not, body, ek = '') => `<figure class="${ek}"><figcaption><h3>${ad}</h3><p>${not}</p></figcaption>${body}</figure>`;
const css = `
:root{color-scheme:light;--ink:#171717;--mut:#5C5C5C}*{box-sizing:border-box}
body{margin:0;background:#EFEFF2;color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:1240px;margin:0 auto;padding:36px 20px 80px}h1{font-size:28px;line-height:1.2;margin:0 0 8px;text-wrap:balance}h2{font-size:22px;margin:56px 0 6px}h3{font-size:16.5px;margin:0}p{margin:0 0 10px;max-width:70ch}figcaption p{color:var(--mut);font-size:14px;margin:4px 0 12px;min-height:63px}
.sira{display:flex;flex-wrap:wrap;gap:28px;margin-top:22px;align-items:flex-start}figure{margin:0;width:100%;max-width:368px;min-width:0}figure.genis{max-width:760px}
.oner{display:inline-block;background:var(--ink);color:#fff;border-radius:99px;font-size:12px;font-weight:600;padding:2px 10px;margin-left:8px;vertical-align:2px}
.tel{font-size:13.5px;line-height:18px}.bol{font-size:17px;font-weight:700;margin:0 0 10px}.bol b{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:99px;background:#fff;font-size:13px;margin-right:6px}
.kart{background:#fff;border-radius:16px;padding:16px;box-shadow:0 1px 2px rgba(0,0,0,.06)}.kart+.kart,.ayri+.ayri{margin-top:12px}.kart svg{display:block;font-family:inherit;font-variant-numeric:tabular-nums}
.lej{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;margin-bottom:10px}.lej span{display:inline-flex;align-items:center;gap:6px}.lej svg.ds,.kb svg.ds{width:30px;flex:none}.kk{margin:10px 0 0;color:var(--mut);font-size:12px}
.kd{width:10px;height:12px;border-radius:2px;border:1px solid #6E6E73;background:#6E6E73}.kd.tar{background:repeating-linear-gradient(45deg,#6E6E73 0 1.5px,#fff 1.5px 4px)}
.ab{display:flex;justify-content:space-between;margin-top:14px;padding:12px 10px 0;border-top:1px solid #EBEBEC;font-size:12.5px;color:var(--mut)}.k{color:var(--mut);font-size:12px;font-weight:400}
.eskibas{font-size:12px;font-weight:700;padding:10px 10px 2px}.st{padding:6px 10px;border-radius:8px}.eskibas+.st,.st+.st+.st{background:#F7F7F8}.top{display:flex;align-items:center;gap:8px;min-height:30px}.ad{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:2px 6px;align-items:center}.n{font-variant-numeric:tabular-nums}
.tag{border-radius:99px;font-size:10.5px;font-weight:700;padding:1px 7px}.ok{background:#E6F4EA;color:#2F7D4A}.am{background:#FFF3D6;color:#7A5600}.no{background:#EFEFF0;color:#5C5C5C}
.g1{display:flex;gap:3px;height:20px;margin:2px 0 4px}.g1 i{flex:1;max-width:22px;background:#E6E6E9;border-radius:3px;display:flex;align-items:flex-end;overflow:hidden}.g1 b{width:100%;background:#2F7D4A}.g1 i.yok{background:none;border-bottom:2px solid #C9C9CE;border-radius:0}
.kutu{border-radius:12px;margin-top:12px;overflow:hidden;background:#FAFAFB;padding-bottom:6px}.kutu .st{background:none!important}.kutu .st+.st{border-top:1px solid #EBEBEC;border-radius:0}.kb{display:flex;align-items:center;gap:10px;padding:9px 10px;background:var(--b);font-size:14px}.kb>span,.kb3>span{flex:1;min-width:0}.kb .k,.kb3 .k{display:block}
.renk{border:1.5px solid var(--c)}.renk.dis{border-style:dashed}.hd{display:flex;flex-direction:column;margin-bottom:10px}
.a4b,.a4 summary{display:grid;grid-template-columns:minmax(0,1fr) 96px 86px 12px;gap:10px;align-items:center}.a4b{font-size:11.5px;color:var(--mut);padding:0 0 6px}.a4b span:last-child{text-align:right}
.a4{border-top:1px solid #EBEBEC}.a4 summary{list-style:none;cursor:pointer;padding:11px 0;min-height:56px}.a4 summary::-webkit-details-marker{display:none}.a4 summary:focus-visible{outline:2px solid var(--ink);border-radius:8px}.a4ad b,.a4ad .k{display:block}.a4n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.a4n b{font-size:15px}
.ok4{width:7px;height:7px;border:solid #5C5C5C;border-width:0 1.8px 1.8px 0;transform:rotate(45deg);justify-self:center}.a4[open] .ok4{transform:rotate(-135deg)}.a4i{padding:2px 0 14px}.a4i .st{background:none!important;padding:6px 0}.a4[open] .a4c{visibility:hidden}
.kb3{display:flex;gap:10px;align-items:center;font-size:15px;margin-bottom:8px}.kb3 i{width:12px;height:12px;border-radius:4px}
.genis .kutular{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px;align-items:start}.genis .kutu{margin:0}
body.gri .sira{filter:grayscale(1)}.dgm{position:sticky;top:10px;z-index:2;font:600 14px/1 inherit;font-family:inherit;border:0;border-radius:99px;background:var(--ink);color:#fff;padding:13px 18px;margin-top:14px;cursor:pointer}.dgm:focus-visible{outline:3px solid #1490C8;outline-offset:2px}
@media(max-width:700px){.bilg{display:none}.genis .kutular{grid-template-columns:1fr}figcaption p{min-height:0}main{padding:24px 12px 60px}}`;
const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rapor: rutin adımları ve haftalık grafik seçenekleri</title><style>${css}</style></head><body><main>
<h1>Rapor: rutin adımları ve haftalık grafik</h1><p>Aynı örnek veriyle bugünkü ekran ve seçenekler. Sayılar örnektir.</p>
<button class="dgm" type="button" aria-pressed="false">Siyah beyaz baskı gibi göster</button>
<h2>A4. A1 ile A3'ün birleşimi</h2><p>Kapalıyken her rutin tek satır: kendi çizgisi renkli, öteki rutinler arkada soluk gri. Bütün satırlar aynı ölçekte olduğu için karşılaştırma kalır. Satıra dokununca büyük grafiği ve adımları açılır.</p>
<div class="sira">${fig('A4. Telefonda<span class="oner">Önerim</span>', 'İlk rutin açık gelir; ötekilere dokunup deneyin.', kart(a4(false)))}
${fig('A4. Yazdır', 'Baskıda bütün rutinler açık basılır.', kart(a4(true)))}</div>
<h2>A. Önceki seçenekler</h2><p>Her seçenekte adımın durumu (Yerleşen, Desteğe ihtiyaç duyan) ve yeşil onay sütunları aynı kalır.</p>
<div class="sira">${fig('Bugün', 'Rutin adı küçük bir satır; adımlar tek liste gibi akıyor. Çizgiler yalnız deseniyle ayrılıyor.', bugun)}
${fig('A1. Rutine renk ve kutu', 'Her rutinin bir rengi var; grafikteki çizgi, kutunun başlığı ve çerçevesi aynı renkte. Rutin dışı hep gri ve kesikli çerçeveli.', kart(r1()))}
${fig('A2. Yalnız kutu, renk yok', 'Gruplar kutuyla ayrılır, renk eklenmez. En sakin görünüm; grafikte çizgiyi bulmak bugünkü gibi zor.', r2)}
${fig('A3. Her rutin ayrı kart', 'Her rutinin kendi grafiği ve adımları bir arada. En net ayrım; sayfa uzar, rutinler tek grafikte karşılaştırılamaz.', r3)}</div>
<div class="sira">${fig('A1, bilgisayarda', 'Geniş ekranda kutular iki sütun.', `<div class="tel"><div class="kart">${r1(700)}</div></div>`, 'genis bilg')}</div>
<h2>B. Hedef davranış, haftalık görünüm</h2><p>Örnekte 3. hafta kayıt yok, 11. hafta 0 olay: iki grafiğin bunları nasıl gösterdiğine bakın.</p>
<div class="sira">${fig('B1. Çizgi (bugün)', 'Yönü iyi gösterir. Kayıt olmayan haftada çizgi kopar; tek tek haftaların sayısı okunmaz.', bk(t, false))}
${fig('B2. Sütun<span class="oner">Önerim</span>', 'Haftanın sayısı üstünde yazar; 0 olay ile kayıt yok ayrılır. Yönü kesikli dönem ortancaları gösterir. Gün görünümüyle aynı dil.', bk(t, true))}</div>
<div class="sira">${fig('26 hafta, çizgi', 'En uzun dönem, telefonda. Bu örnekte ilk 13 haftada kayıt yok.', bk(t26, false))}${fig('26 hafta, sütun', 'Sütunlar incelir; yalnız son haftanın sayısı yazılır.', bk(t26, true))}</div>
</main><script>const b=document.querySelector('.dgm');b.onclick=()=>{const g=document.body.classList.toggle('gri');b.setAttribute('aria-pressed',g);b.textContent=g?'Renkli göster':'Siyah beyaz baskı gibi göster'}</script></body></html>`;
writeFileSync(process.argv[2], html);
console.log(t.routines.lines.map((l) => `${l.title} ${l.style}`).join(' | '), t.n, t26.n, abc(t).title, abc(t).values.join(' '), abc(t).phases.length);
