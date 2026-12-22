// ClinicApp önizlemesini (preview/out/clinic.html) verilen genişlikte gezer: her adımda iOS (Yoga) taklidi + ezilen/taşan/
// kesilen/üst üste metin denetimi, ekran görüntüsü ve veritabanı istek kaydı (api.json). Kullanım: README.md
const { chromium } = require('playwright');
const fs = require('fs');
const emu = require('./yoga-emu');
const path = require('path');
const URL = 'file://' + (process.env.PREVIEW || path.resolve(__dirname, '../../preview/out/clinic.html'));
const W = +(process.env.W || 393), H = +(process.env.H || 1400);
const THEME = process.env.THEME === 'dark' ? 'dark' : 'light';   // THEME=dark: tarayıcı koyu görünüm ister (uygulama varsayılanı "Sistem")
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'clinicapp-qa', `out-${W}-${THEME}`);
fs.mkdirSync(OUT, { recursive: true });
const report = []; const api = [];
// A11Y=1: her adımda axe-core ile WCAG 2.1 A/AA erişilebilirlik denetimi (kurulum: npm i -g axe-core). Bulgular rapora ve sona özet olarak.
const AXE = process.env.A11Y ? require('axe-core').source : null;
const axeRun = () => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] })
  .then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: (v.nodes[0]?.target || []).join(' ').slice(0, 80) })));
const detect = () => {
  const vw = innerWidth; const res = { overflow: [], overlap: [] };
  const leaves = [...document.querySelectorAll('div,span')].filter((e) => !e.childElementCount && (e.textContent || '').trim().length >= 2)
    .map((e) => ({ e, r: e.getBoundingClientRect(), t: e.textContent.trim().slice(0, 30) })).filter((x) => x.r.width > 0 && x.r.height > 0 && x.r.bottom > 0 && x.r.top < innerHeight);
  const scrollsX = (el) => { for (let c = el.parentElement; c; c = c.parentElement) { const s = getComputedStyle(c); if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && c.scrollWidth > c.clientWidth) return true; } return false; };
  for (const x of leaves) if (x.r.right > vw + 1 && !scrollsX(x.e)) res.overflow.push({ t: x.t, right: Math.round(x.r.right) });
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i].r, b = leaves[j].r;
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 4 && oy > 4) { // görünür üst üste: ikisi de aynı katmanda (modal arkası değil)
      const hit = (x) => { const h = document.elementFromPoint(x.r.left + x.r.width / 2, x.r.top + x.r.height / 2); return !!h && (h === x.e || x.e.contains(h) || h.contains(x.e)); };
      if (hit(leaves[i]) && hit(leaves[j])) res.overlap.push(`${leaves[i].t} × ${leaves[j].t}`);
    }
  }
  return res;
};
async function snap(p, name) {
  await p.waitForTimeout(900);
  if (!process.env.NOEMU) await p.evaluate(emu.apply);
  await p.waitForTimeout(150);
  const sq = await p.evaluate(emu.squeezed);
  const d = await p.evaluate(detect);
  let a11y = [];
  if (AXE) { if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(AXE); a11y = await p.evaluate(axeRun).catch((e) => [{ id: 'axe-hata', impact: '-', n: 0, ex: String(e).slice(0, 80) }]); }
  const file = `${OUT}/${String(report.length).padStart(2, '0')}-${name}.png`;
  await p.screenshot({ path: file });
  const calls = await p.evaluate(() => { const l = window.__apiLog || []; window.__apiLog = []; return l; });
  api.push(...calls.map((c) => ({ ...c, at: name })));
  const text = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 260));
  // RECTS=1: her görünür öğenin yeri ve boyutu (yalnız görsel değişikliklerde önce / sonra birebir karşılaştırma için)
  const rects = process.env.RECTS ? await p.evaluate(() => [...document.querySelectorAll('body *')].map((e) => {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null;
    return [e.tagName, e.getAttribute('data-testid') || e.getAttribute('aria-label') || '', Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join('|');
  }).filter(Boolean)) : undefined;
  report.push({ name, file, text, squeezed: sq, overflow: d.overflow.slice(0, 6), overlap: d.overlap.slice(0, 6), errors: p.errs.splice(0), a11y, rects });
  if (process.env.RECTS) fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report));   // yarıda kalırsa da karşılaştırılabilsin
}
const visible = (p, text) => p.getByText(text, { exact: true }).filter({ visible: true });
const onTop = (el) => { const r = el.getBoundingClientRect(); if (!r.width) return false; const h = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 10)); return !!h && (el === h || el.contains(h) || h.contains(el)); };
async function clickTop(p, l, wait, preferLast) {
  const n = await l.count(); if (!n) return false;
  const order = [...Array(n).keys()]; if (preferLast) order.reverse();
  for (const i of order) {
    const el = l.nth(i);
    const top = await el.evaluate((e, f) => { const fn = new Function('return ' + f)(); for (let x = e; x; x = x.parentElement) if (fn(x)) return true; return false; }, onTop.toString()).catch(() => false);
    if (!top) continue;
    await el.click({ timeout: 2500, force: true }).catch(() => el.dispatchEvent('click'));
    await p.waitForTimeout(wait ?? 1200); return true;
  }
  return false;
}
async function tap(p, text, opt = {}) {
  const l = typeof text === 'string' ? visible(p, text) : text;
  if (!(await l.count())) throw new Error(`yok: ${text}`);
  if (!(await clickTop(p, l, opt.wait, opt.last))) throw new Error(`üstte değil: ${text}`);
}
// Danışan bölümleri: telefonda ve iPad görünümünde (< 900) alt çubukta (30112026, Moyo Mercek: 4); Rapor Gelişim'in içinde (eski adı Özet; 2 Aralık 2026),
// Danışan Bilgileri çocuğun adına dokununca. Genişte sol menüde yazıyla.
const BAR = W < 900;
const BAR_LABEL = { 'Ev Rutinleri': 'Rutin', 'Davranışlar ve Olaylar': 'Davranış', 'Ebeveyn Eğitimi': 'Eğitim', 'Takip Planı': 'Plan', Notlar: 'Notlar', 'Gelişim': 'Gelişim' };
const barTab = (p, label) => p.locator(`[role="tab"][aria-label^="${label}"]`).filter({ visible: true });
async function sec(p, label, opt = {}) {
  if (!BAR) return tap(p, { 'Ev Rutinleri': 'Rutin', 'Davranışlar ve Olaylar': 'Davranış' }[label] || label, opt);   // web menüsü 12 Aralık 2026'dan beri uygulamanın adlarıyla
  if (label === 'Danışan Bilgileri') return tap(p, p.locator('[aria-label$="Danışan Bilgileri"]').filter({ visible: true }), opt);
  if (label === 'Rapor') { await tap(p, barTab(p, 'Gelişim'), opt); return tap(p, 'Rapor', opt); }
  // Seanslar dar düzende çubukta değil: "Sıradaki seans" şeridi alttan pencere açar (5.b A)
  if (label === 'Seanslar') return tap(p, p.locator('[aria-label$=". Seanslar"]').filter({ visible: true }), opt);
  return tap(p, barTab(p, BAR_LABEL[label] || label), opt);
}
// Kabuk (yeni görünüm, 7 Aralık 2026): dar düzende (< 900) alt ana menü yok; sol üstteki yuvarlak düğme (menu-button) çekmeceyi açar
// (Danışanlar · Takvim · Hızlı erişim · Davetlerim · Nasıl kullanılır? · altta hesap hapı + "+"). Genişte sol panel (240, 64'e daralır).
const PHONE = W < 900;
const tid = (p, id) => p.locator(`[data-testid="${id}"]`).filter({ visible: true });
const NAV_LABEL = { clients: 'Danışanlar', calendar: 'Takvim', library: 'Kütüphane', settings: 'Hesap' };
async function openMenu(p) {
  // alt sayfalarda (Hesap › Görünüm, Üyelik) menü düğmesi yok: önce kendi geri düğmesiyle üst sayfaya
  for (let i = 0; i < 3 && !(await tid(p, 'menu-button').count()); i++) {
    if (!(await clickTop(p, p.locator('[aria-label="Hesap\'a dön"],[aria-label="Geri"],[aria-label="Kapat"]').filter({ visible: true }), 800, true))) break;
  }
  await tap(p, tid(p, 'menu-button'), { wait: 700 });
}
async function closeMenu(p) { if (await tid(p, 'drawer-close').count()) await clickTop(p, tid(p, 'drawer-close'), 700); }
async function go(p, key) {
  if (PHONE) { await openMenu(p); return tap(p, tid(p, key === 'settings' ? 'drawer-account' : `drawer-${key}`), { wait: 1500 }); }
  if (await tid(p, `panel-${key}`).count()) return tap(p, tid(p, `panel-${key}`), { wait: 1500 });
  // daralmış şerit: düğmeler yalnız simge, ad aria-label'da
  return tap(p, p.locator(`[role="navigation"] [aria-label^="${NAV_LABEL[key]}"]`).filter({ visible: true }), { wait: 1500 });
}
// Danışanın sayfası: Danışanlar listesinden (iki düzende de)
async function openClient(p, re = /^Nazlı/) { await go(p, 'clients'); await tap(p, p.getByText(re).filter({ visible: true }), { wait: 2500 }); }
// Hesap (7 Aralık 2026'ya kadar "Ayarlar"): gruplu satırlar, her satır bir alt sayfa ("Hesap'a dön"); çekmecenin / panelin hesap hapından
const account = (p) => go(p, 'settings');
// son eşleşen: genişte sol panelde de "Danışanlar" düğmesi var (DOM'da önce)
const accountRow = (p, name) => tap(p, p.getByRole('button', { name: new RegExp(`^${name}`) }).filter({ visible: true }), { wait: 1500, last: true });
const hasSec = async (p, label) => (BAR ? barTab(p, BAR_LABEL[label] || label).count() : visible(p, label).count());
async function closeTop(p, back) {
  for (const lab of back ? ['Kapat', 'Önizlemeyi kapat', 'Geri', 'Vazgeç'] : ['Kapat', 'Önizlemeyi kapat', 'Vazgeç']) {
    if (await clickTop(p, p.locator(`[aria-label="${lab}"]`).filter({ visible: true }), 900, true)) return;
  }
  for (const t of ['Vazgeç', 'Tamam']) if (await clickTop(p, visible(p, t), 800, true)) return;
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
}
async function ensureClosed(p) {
  for (let i = 0; i < 4; i++) {
    const open = await p.evaluate((f) => { const fn = new Function('return ' + f)(); return [...document.querySelectorAll('[aria-label="Kapat"],[aria-label="Vazgeç"],[aria-label="Önizlemeyi kapat"]'), ...[...document.querySelectorAll('div')].filter((d) => !d.childElementCount && ['Tamam', 'Vazgeç'].includes(d.textContent.trim()))].some((e) => e.getBoundingClientRect().width && fn(e)); }, onTop.toString());
    if (!open) return; await closeTop(p);
  }
}
async function step(p, name, fn, marker) {
  try {
    await fn();
    if (marker) { await p.waitForTimeout(600); const ok = await p.evaluate((m) => (m instanceof RegExp ? m.test(document.body.innerText) : document.body.innerText.includes(m)), marker); if (!ok) throw new Error(`ekran açılmadı (beklenen: ${marker})`); }
    await snap(p, name);
  } catch (e) { const text = await p.evaluate(() => { const t = document.body.innerText.replace(/\n+/g, ' | '); const i = t.indexOf('Danışan Bilgileri'); return t.slice(i, i + 160) + ' ... ' + t.slice(-200); }).catch(() => ''); report.push({ name, text, fail: String(e.message || e).split('\n')[0] }); }
}
async function login(b, who) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: THEME, deviceScaleFactor: +process.env.DSF || 1, isMobile: W < 700, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await ctx.addInitScript(([plan, training]) => { window.__apiLog = []; window.__plan = plan; window.__training = training; }, [!!process.env.PLAN, !!process.env.TRAINING]);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e).slice(0, 160)));
  p.on('dialog', (d) => { p.errs.push(`uyarı: ${d.message().slice(0, 160)}`); d.dismiss().catch(() => {}); });
  await p.goto(URL); await p.waitForTimeout(2500);
  await p.evaluate(() => {
    localStorage.setItem('clinicapp.cookie-notice.v1', '1');
    if (window.__plan) localStorage.setItem('demo.client_config', JSON.stringify({ app: {}, flags: { plan_change_suggestions: true, care_plan: true, parent_training: !!window.__training } }));
    else if (window.__training) localStorage.setItem('demo.client_config', JSON.stringify({ app: {}, flags: { plan_change_suggestions: true, cancel_flow: true, lifecycle_nudges: true, parent_training: true } }));
    else localStorage.removeItem('demo.client_config');
    const k = 'pofi-onizleme-v4'; const db = JSON.parse(localStorage.getItem(k)); db.sessions = {}; localStorage.setItem(k, JSON.stringify(db));
    for (const u of db.users) {
      for (const f of ['onboarding', 'start.hidden', 'sample.hidden']) localStorage.setItem(`clinic.${f}.v1.${u.id}`, '1');
      localStorage.setItem(`clinic.sample.seen.v1.${u.id}`, new Date().toISOString());
    }
  });
  await p.reload(); await p.waitForTimeout(2500);
  const inputs = p.locator('input'); await inputs.nth(0).fill(`${who}@clinicapp.app`); await inputs.nth(1).fill('12345678');
  await visible(p, 'Giriş yap').last().click(); await p.waitForTimeout(3500);
  return { ctx, p };
}
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});   // PW_CHANNEL=chrome: kurulu Google Chrome (Playwright tarayıcısı yoksa)
  // 1) klinik sahibi, dolu hesap
  let { ctx, p } = await login(b, 'uzman');
  const subTab = (n) => p.getByRole('tab', { name: n }).filter({ visible: true });
  const ONLY = process.env.ONLY === 'training';   // ONLY=training: yalnız kütüphane, ebeveyn eğitimi, davranışlar ve olaylar
  const PLAN = !!process.env.PLAN;                // PLAN=1: Takip Planı bayrağı açık (varsayılan kapalı: lansman odağı "A")
  const TRAINING = !!process.env.TRAINING;        // TRAINING=1: ebeveyn eğitimi bayrağı açık (varsayılan kapalı, 23 Kasım 2026); ONLY=training bunu ister
  // Açılış: telefonda son açılan danışan, yoksa tek danışan (uzman@'ın bir danışanı var: Nazlı), birden çoksa liste; geniş düzen hep Danışanlar
  await step(p, 'home', async () => { if (PHONE && !(await tid(p, 'menu-button').count())) throw new Error('menü düğmesi yok'); if (await p.locator('[role="tab"][aria-label^="Takvim"]').filter({ visible: true }).count()) throw new Error('alt ana menü duruyor'); }, PHONE ? 'Nazlı' : 'Danışanlar');
  if (!ONLY) {
  if (PHONE) {
    await step(p, 'drawer', async () => { await openMenu(p); }, 'Hızlı erişim');
    await step(p, 'drawer-quick-collapsed', async () => { await tap(p, tid(p, 'drawer-quick'), { wait: 500 }); if (await tid(p, 'drawer-client').count()) throw new Error('Hızlı erişim kapanmadı'); });
    await step(p, 'drawer-quick-open', async () => { await tap(p, tid(p, 'drawer-quick'), { wait: 500 }); if (!(await tid(p, 'drawer-client').count())) throw new Error('Hızlı erişim açılmadı'); });
    await step(p, 'drawer-closed', async () => { await closeMenu(p); if (await tid(p, 'drawer-close').count()) throw new Error('çekmece kapanmadı'); });
    await step(p, 'drawer-client', async () => { await openMenu(p); await tap(p, tid(p, 'drawer-client').first(), { wait: 2500 }); if (!(await tid(p, 'menu-button').count())) throw new Error('danışan sayfasında menü düğmesi yok'); });
    await step(p, 'drawer-calendar', async () => { await go(p, 'calendar'); if (!(await tid(p, 'cal-view').count())) throw new Error('takvim açılmadı'); });
    await step(p, 'drawer-account', async () => { await go(p, 'settings'); }, 'Davetlerim');
    await step(p, 'drawer-invites', async () => { await openMenu(p); await tap(p, p.locator('[aria-label^="Davetlerim"]').filter({ visible: true }), { wait: 1500 }); });
    await step(p, 'drawer-clients', async () => { await go(p, 'clients'); }, 'Danışanlar');
  } else {
    // Pencere 1180'den darsa panel simge şeridi olarak gelir (HomeScreen PANEL_AUTO_RAIL); genişse açık gelir, düğmeyle daralır.
    if (W < 1180) await step(p, 'panel-narrow-rail', async () => { if (await tid(p, 'panel-clients').count()) throw new Error('dar pencerede panel açık geldi'); });
    else await step(p, 'panel-collapsed', async () => { await tap(p, tid(p, 'panel-toggle'), { wait: 700 }); if (await tid(p, 'panel-clients').count()) throw new Error('panel daralmadı'); });
    await step(p, 'panel-rail-calendar', async () => { await go(p, 'calendar'); if (!(await tid(p, 'cal-add').count())) throw new Error('takvim açılmadı'); });
    await step(p, 'panel-expanded', async () => { await tap(p, tid(p, 'panel-toggle'), { wait: 700 }); if (!(await tid(p, 'panel-clients').count())) throw new Error('panel genişlemedi'); });
    await step(p, 'panel-quick-collapsed', async () => { await tap(p, p.locator('[role="navigation"] [aria-label="Hızlı erişim"]').filter({ visible: true }), { wait: 500 }); });
    await tap(p, p.locator('[role="navigation"] [aria-label="Hızlı erişim"]').filter({ visible: true }), { wait: 500 }).catch(() => {});
    await step(p, 'panel-client', async () => { await tap(p, p.locator('[role="navigation"] [aria-label^="Nazlı"]').filter({ visible: true }), { wait: 2500 }); }, 'Nazlı');
    await step(p, 'panel-account', async () => { await go(p, 'settings'); }, 'Davetlerim');
    await step(p, 'panel-clients', async () => { await go(p, 'clients'); }, 'Danışanlar');
    if (W < 1180) await step(p, 'panel-narrow-back', async () => { await tap(p, tid(p, 'panel-toggle'), { wait: 700 }); if (await tid(p, 'panel-clients').count()) throw new Error('panel daralmadı'); });   // kalan adımlar varsayılan (dar) durumda
  }
  await step(p, 'bell', async () => { await tap(p, p.getByRole('button', { name: /Bildirim/ })); });
  await closeTop(p);
  await step(p, 'invite', async () => { await tap(p, p.locator('[aria-label="Aileyi davet et"]').filter({ visible: true }), { last: true }); }, 'E-posta gönder');
  await closeTop(p);
  await step(p, 'account-switch', async () => { await account(p); await tap(p, tid(p, 'account-switch')); });
  await closeTop(p);
  // Görünüm: Renk (Sistem · Açık · Koyu); koyuya geç ve geri dön
  await step(p, 'appearance', async () => { await accountRow(p, 'Görünüm'); }, 'Renk');
  await step(p, 'appearance-dark', async () => { await tap(p, tid(p, 'appearance-dark'), { wait: 600 }); });
  await step(p, 'appearance-light', async () => { await tap(p, tid(p, 'appearance-light'), { wait: 600 }); });
  await tap(p, tid(p, 'appearance-system'), { wait: 400 }).catch(() => {});
  await go(p, 'clients');
  await step(p, 'help', async () => { if (PHONE) { await openMenu(p); await tap(p, 'Nasıl kullanılır?'); } else { await account(p); await accountRow(p, 'Yardım'); await tap(p, 'Nasıl kullanılır?'); } });
  // Danışan ekranını çizen adımlar (3, 4, 6): geniş düzende sol menü, dar düzende altta yüzen çubuk.
  // 4. adım: hap sekmeler; telefonda yüzen "+", geniş ekranda sekme satırındaki düğme
  const next = async (n) => { for (let i = 0; i < n; i += 1) await tap(p, 'İleri', { wait: 500 }); };
  // Yedi adımın hepsi: help (1) · help-2 · help-routine (3) · help-behavior (4) · help-5 · help-report (6) · help-7
  await step(p, 'help-2', () => next(1), 'Kimde ne var?');
  await step(p, 'help-routine', () => next(1), 'Rutin öner');
  await step(p, 'help-behavior', () => next(1), 'Hedef davranış ekle');
  await step(p, 'help-5', () => next(1), 'Seans planla');
  await step(p, 'help-report', () => next(1), 'Raporu aileye gönder');
  await step(p, 'help-7', () => next(1), 'Hazırsın');
  await closeTop(p);
  if (process.env.ONLY === 'help') { await ctx.close(); await finish(b); return; }   // ONLY=help: yalnız yardım turu
  // Örnek klinik 1 Aralık 2026'dan beri ücretsiz planda (Moyo Mercek 17): üyelik satırı "Premium · sınırsız aile"
  await step(p, 'home-no-plan-row', async () => { if (await p.getByText(/· sınırsız aile|^Ücretsiz plan ·/).filter({ visible: true }).count()) throw new Error('üyelik satırı ana ekranda duruyor'); });
  await step(p, 'membership', async () => { await account(p); await accountRow(p, 'Üyelik'); }, 'Neler var');
  await closeTop(p); await closeTop(p, true);
  // İptal öncesi akış (uzaktan ayar `cancel_flow`: önizlemede açık, PLAN=1 geçişinde kapalı): Üyeliğin → soru → seçenek → çıkış.
  // Önizlemede mağaza taklit (preview/demo-store.ts, demo.membership); ücretsiz planda abonelik olmadığı için taklit Premium'la açılır.
  if (!PLAN) {
  await p.evaluate(() => localStorage.setItem('demo.membership', JSON.stringify({ plan: 'clinic', period: 'monthly', state: 'active' })));
  await p.reload(); await p.waitForTimeout(2500);
  await step(p, 'membership-premium', async () => { await account(p); await accountRow(p, 'Üyelik'); }, 'Aboneliği yönet');
  await step(p, 'manage-summary', async () => { await tap(p, 'Aboneliği yönet'); }, 'Planı değiştir');
  await step(p, 'manage-reason', async () => { await tap(p, 'Aboneliği iptal et', { last: true }); }, 'Yanıtlamadan iptale git');
  await step(p, 'manage-alt', async () => { await tap(p, 'Aileler uygulamayı kullanmıyor'); await tap(p, 'Devam', { last: true }); if (!(await visible(p, 'Aboneliği iptal et').count())) throw new Error('seçenek ekranında "Aboneliği iptal et" yok'); }, 'Bize yaz');
  await step(p, 'manage-exit', async () => { await tap(p, 'Aboneliği iptal et', { last: true }); }, /aboneliklerini aç|mağazanın abonelikler bölümünden/);
  await closeTop(p);
  await p.evaluate(() => localStorage.removeItem('demo.membership'));
  }
  await closeTop(p); await closeTop(p, true);
  // Kurum paketi (ortak sozlesme/kurumsal.md §3; önizlemede demo.kurum): paket adı + uzman sayısı + bitiş, satın alma yok.
  // Önce iPhone mağaza taklidiyle (demo.store_ios) satın alma düğmesinin normalde göründüğü doğrulanır, sonra kurumda yok olduğu.
  await p.evaluate(() => localStorage.setItem('demo.store_ios', '1'));
  await p.reload(); await p.waitForTimeout(2500);
  await step(p, 'membership-ios', async () => { await account(p); await accountRow(p, 'Üyelik'); await p.waitForTimeout(1200); }, 'Pro\'ya geç');
  await closeTop(p); await closeTop(p, true);
  await p.evaluate(() => localStorage.setItem('demo.kurum', '1'));
  await p.reload(); await p.waitForTimeout(2500);
  await step(p, 'membership-kurum', async () => {
    await account(p); await accountRow(p, 'Üyelik'); await p.waitForTimeout(1500);
    for (const t of ['Örnek Gelişim Merkezi', 'Anlaşma bitişi']) if (!(await visible(p, t).count())) throw new Error(`kurum paketinde "${t}" yok`);
    if (!(await p.getByText(/^\d+ \/ 25$/).filter({ visible: true }).count())) throw new Error('uzman kullanımı (n / 25) yok');
    for (const t of ['Pro\'ya geç', 'Satın alımları geri yükle', 'Aboneliği yönet']) if (await visible(p, t).count()) throw new Error(`kurum paketinde "${t}" görünüyor`);
  }, 'Kurum paketi · 25 uzman');
  await closeTop(p); await closeTop(p, true);
  await p.evaluate(() => { localStorage.removeItem('demo.kurum'); localStorage.removeItem('demo.store_ios'); });
  await p.reload(); await p.waitForTimeout(2500);
  await step(p, 'calendar', async () => { await go(p, 'calendar'); });
  // Görünümler: telefonda tek düğmeli menü (Liste · Gün · Çoklu gün · Ay; Liste ile açılır), genişte dörtlü seçici
  for (const v of PHONE ? ['day', 'multi', 'month', 'list'] : ['day', 'week', 'month', 'list']) {
    await step(p, `calendar-${v}`, async () => {
      if (PHONE) { await tap(p, tid(p, 'cal-view'), { wait: 600 }); await tap(p, tid(p, `cal-view-${v}`), { wait: 1200 }); }
      else await tap(p, tid(p, `cal-web-${v}`), { wait: 1200 });
    });
  }
  await step(p, 'calendar-next', async () => { await tap(p, tid(p, 'cal-next').first()); });
  await step(p, 'calendar-today', async () => { await tap(p, tid(p, 'cal-today').first()); });
  await step(p, 'calendar-new', async () => { await tap(p, tid(p, 'cal-add').first()); });
  await closeTop(p); await ensureClosed(p);
  await step(p, 'calendar-settings', async () => { if (PHONE) await tap(p, tid(p, 'cal-view'), { wait: 600 }); await tap(p, tid(p, 'cal-settings').last()); });
  await closeTop(p); await ensureClosed(p);
  // Hesap: ana sayfa (profil başlığı + gruplu satırlar) ve alt sayfalar
  await step(p, 'settings', async () => { await account(p); }, 'Davetlerim');
  for (const [row, mark] of [['Profil', 'Kaydet'], ['Davetlerim', null], ['Danışanlar', null], ['Yardım', 'Örnek aileyi aç']]) {
    await step(p, `settings-${row.toLowerCase()}`, async () => { await accountRow(p, row); }, mark || undefined);
    await tap(p, p.locator('[aria-label="Hesap\'a dön"]').filter({ visible: true }), { wait: 800 }).catch(() => {});
  }
  await closeTop(p, true);
  }
  if (TRAINING) {
  // Kaynak kütüphanesi (ebeveyn eğitimi, 9 Kasım 2026)
  // dar düzende kütüphane alt ana menüde (17 Kasım 2026); geniş düzende ana ekrandaki satır
  await step(p, 'library', async () => { await go(p, 'library'); }, 'Ebeveyn eğitimi kaynak kütüphanesi');
  await step(p, 'library-item', async () => { await tap(p, p.getByRole('button', { name: 'Uzmanınla eğitime başlarken', exact: true }).filter({ visible: true })); }, 'Ebeveyn eğitimi olarak ata');
  await step(p, 'library-assign', async () => { await tap(p, 'Ebeveyn eğitimi olarak ata', { last: true }); }, 'Danışan seç');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'library-back', async () => { await go(p, 'clients'); });
  }
  // danışan
  await step(p, 'client-open', async () => { await openClient(p); }, PLAN ? 'Dönem' : TRAINING ? 'Ebeveyn eğitimleri' : 'son 7 gün');
  await step(p, 'training-menu-state', async () => { const n = await hasSec(p, 'Ebeveyn Eğitimi'); if (TRAINING ? !n : n) throw new Error(TRAINING ? 'Ebeveyn Eğitimi menüde yok' : 'Ebeveyn Eğitimi menüde duruyor'); });
  await step(p, 'plan-menu-state', async () => { const n = await hasSec(p, 'Takip Planı'); if (PLAN ? !n : n) throw new Error(PLAN ? 'Takip Planı menüde yok' : 'Takip Planı menüde duruyor'); });
  if (!BAR) {
  await step(p, 'menu-closed', async () => { await tap(p, p.locator('[aria-label="Menüyü kapat"]').filter({ visible: true })); if (await visible(p, 'Danışan Bilgileri').count()) throw new Error('menü kapanmadı'); });
  await step(p, 'menu-open', async () => { await tap(p, p.locator('[aria-label="Menüyü aç"]').filter({ visible: true }).first()); }, 'Danışan Bilgileri');
  }
  if (!ONLY && PLAN) {
  await step(p, 'client-plan', async () => { await sec(p, 'Takip Planı', { wait: 2000 }); });
  await step(p, 'plan-goal-tab', async () => { await tap(p, 'Davranış hedefi'); });
  if (W < 1000) await step(p, 'plan-program-tab', async () => { await tap(p, p.getByText(/^Program \d/).filter({ visible: true })); });
  await step(p, 'plan-goal-menu', async () => { await tap(p, p.locator('[aria-label="Diğer işlemler"]').filter({ visible: true })); });
  await closeTop(p);
  await step(p, 'plan-add-goal', async () => { await tap(p, '+ Davranış hedefi'); });
  await closeTop(p);
  await step(p, 'plan-publish', async () => { await tap(p, p.getByText(/^Aileye gönder/).filter({ visible: true })); });
  await closeTop(p);
  await ensureClosed(p); await step(p, 'plan-evaluate', async () => { await tap(p, 'Davranış hedefi'); await tap(p, p.getByText(/^Değerlendir/).filter({ visible: true })); });
  await closeTop(p);
  await step(p, 'plan-library', async () => { await tap(p, p.getByText(/^Kitaplık/).filter({ visible: true })); });
  await closeTop(p);
  }
  if (TRAINING) {
  // Ebeveyn eğitimi (danışan › Planla)
  await ensureClosed(p);
  const T = 'Ebeveyn zorlayıcı davranışları ABC ile kaydeder ve tetikleyicileri tanır';
  await step(p, 'training', async () => { await sec(p, 'Ebeveyn Eğitimi', { wait: 2000 }); }, 'Ebeveyn eğitimleri');
  await step(p, 'training-create', async () => { await tap(p, '+ Eğitim ekle'); }, 'Bu eğitim kimin için?');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-detail', async () => { await tap(p, p.getByRole('button', { name: T, exact: true }).filter({ visible: true }), { wait: 1500 }); }, 'Tüm eğitimler');
  await step(p, 'training-status', async () => { await tap(p, 'Etkin', { last: true }); }, 'Ustalaştı');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-modules', async () => { await tap(p, subTab('Öğrenme modülleri'), { last: true }); }, 'etkin modül');
  await step(p, 'training-module-review', async () => { await tap(p, p.getByRole('button', { name: / incele$/ }).filter({ visible: true })); }, 'Etkileşimli modülü incele');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-module-pick', async () => { await tap(p, '+ Daha fazla ekle'); }, 'Modülleri ekle');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-tasks', async () => { await tap(p, subTab('Uygulama görevleri'), { last: true }); });
  await step(p, 'training-task-add', async () => { await tap(p, '+ Uygulama görevi', { last: true }); }, 'Nasıl ölçülecek?');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-task-example', async () => {
    if (!(await visible(p, 'Uygulama görevi nedir?').count())) await tap(p, p.getByText(/^Uygulama görevi nedir\? Örnekleri gör/).filter({ visible: true }));
    // örnek satırı ekranın altında, yüzen çubuğun arkasında kalabiliyor (tıklama çubuğa gider): önce ortaya kaydır
    const ex = p.getByRole('button', { name: 'Örnek: Günde 5 kez adıyla öv' }).filter({ visible: true });
    await ex.first().evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {}); await p.waitForTimeout(300);
    await tap(p, ex);
    const v = await p.locator('input').filter({ visible: true }).last().inputValue().catch(() => '');
    if (!/adıyla öv/.test(v)) throw new Error(`örnek formu doldurmadı: "${v}" · ${JSON.stringify(await p.locator('input, textarea').filter({ visible: true }).evaluateAll((els) => els.map((e) => `${e.tagName}:${e.getAttribute('aria-label') || e.placeholder}=${e.value}`.slice(0, 60))))}`);
  }, 'Nasıl ölçülecek?');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-todos', async () => { await tap(p, subTab('Hızlı yapılacaklar'), { last: true }); }, 'Hızlı yapılacak nedir?');
  await step(p, 'training-todo-example', async () => { await tap(p, p.getByRole('button', { name: 'Örnek: Görünür bir zamanlayıcı hazırla' }).filter({ visible: true })); }, 'Yapılacağı ekle');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-summary', async () => { await tap(p, subTab('Özet'), { last: true }); }, 'Ustalık ölçütüne doğru');
  await step(p, 'training-note', async () => { await tap(p, 'Not oluştur'); }, 'Başlangıç tarihi');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-gear', async () => { await tap(p, p.locator('[aria-label="Eğitim ayarları"]').filter({ visible: true })); }, 'Ayrıntıları düzenle');
  await step(p, 'training-preview', async () => { await tap(p, 'Ebeveyn deneyimini önizle', { last: true }); }, 'Derslere devam et');
  await step(p, 'training-preview-page', async () => { await tap(p, p.getByRole('button', { name: T, exact: true }).filter({ visible: true }), { last: true }); }, 'Tüm dersler');
  await step(p, 'training-preview-player', async () => { await tap(p, 'Başla', { last: true }); });
  await closeTop(p); await ensureClosed(p);
  await step(p, 'training-back', async () => { await tap(p, 'Tüm eğitimler'); }, 'Ebeveyn eğitimleri');
  }
  // Davranışlar ve Olaylar (danışan › İzle)
  const B = 'Ekranı kapatırken ağlama';
  // 3 Aralık 2026 düzeni: üç hap sekme (Hedef davranışlar · Diğer olaylar · Arşiv); ayrıntı telefonda alttan pencerede, genişte sağdaki
  // alanda (ilk davranış seçili, satırlar açık); "+" telefonda yüzen düğme, genişte sekme satırının sağında
  const btab = (name) => p.locator(`[role="tab"][aria-label^="${name}"]`).filter({ visible: true });
  // Hedef davranış satırı 7 Aralık 2026'dan beri konu kartı (testID behavior-row); arşivdekiler eski satır
  // HD1 (15 Aralık 2026): kartın ortasında gün şeridi var (sütuna dokunmak ipucu gösterir, kartı açmaz); başlık düğmesine dokunulur
  const brow = (name) => p.locator('[data-testid="behavior-row"]').filter({ hasText: name }).locator('[role="button"]').first().or(p.getByRole('button', { name, exact: true })).filter({ visible: true });
  const fold = (name) => p.locator(`[aria-label^="${name},"]`).filter({ visible: true });
  const shut = async () => { if (BAR) { await closeTop(p); await ensureClosed(p); } };
  await step(p, 'behaviors', async () => { await sec(p, 'Davranışlar ve Olaylar', { wait: 2000 }); }, 'Hedef davranışlar');
  await step(p, 'no-abc-menu', async () => { if (await visible(p, 'Davranış Kayıtları').count()) throw new Error('Davranış Kayıtları menüde duruyor'); });
  await step(p, 'behavior-no-title', async () => { if (await visible(p, 'Hedef davranışlar ve bildirilen olaylar').count()) throw new Error('büyük başlık duruyor'); });
  // Dar düzende olaylar kart (7 Aralık 2026, madde 10), genişte tablo
  const incidents = async () => { if (BAR && !(await p.locator('[data-testid="incident-card"]').filter({ visible: true }).count())) throw new Error('olay kartı yok'); };
  await step(p, 'behavior-abc', async () => { await tap(p, brow(B)); await incidents(); }, BAR ? undefined : 'Öncül');
  // Telefonda Stratejiler ve Müdahale işaretleri kapalı gelir (özet satırı); genişte açık
  await step(p, 'behavior-folds', async () => { if (BAR) { await tap(p, fold('Stratejiler'), { last: true }); await tap(p, fold('Dönemler'), { last: true }); } }, '+ Yeni dönem');
  // Rapor Aşama 2 (önizleme şemasız: yön, listeler ve müdahale işaretleri hep açık): işaret listesi, "Müdahale başlat" penceresi
  await step(p, 'behavior-phases', async () => {}, 'Önceden uyarı ve zamanlayıcı');
  await step(p, 'behavior-phase-new', async () => { await tap(p, '+ Yeni dönem', { last: true }); }, 'Rapor bu günün öncesini ve sonrasını karşılaştırır.');
  // "Adım bağla" (7 Aralık 2026, üçüncü tur): ailede olan adımlardan birkaçı aynı pencerenin içindeki seçim görünümünde seçilir
  const ptid = (id) => p.locator(`[data-testid="${id}"]`).filter({ visible: true });
  await step(p, 'behavior-phase-steps', async () => { await tap(p, ptid('phase-steps-open'), { last: true, wait: 1500 }); if (!(await ptid('phase-step').count())) throw new Error('ailedeki adımlar yok'); }, 'Adım bağla');
  await step(p, 'behavior-phase-steps-picked', async () => {
    await tap(p, ptid('phase-step').nth(0)); await tap(p, ptid('phase-step').nth(1));
    if ((await p.locator('[data-testid="phase-step"][aria-checked="true"]').filter({ visible: true }).count()) < 2) throw new Error('iki adım seçilmedi');
  }, 'Bağla (2)');
  await step(p, 'behavior-phase-linked', async () => { await tap(p, ptid('phase-steps-done'), { wait: 800 }); if ((await ptid('phase-step-remove').count()) !== 2) throw new Error('formda iki adım yok'); }, 'Adımları değiştir');
  // Dün: bugün işaretlenirse aşağıdaki "Yeni bir dönem mi başlıyor?" sorusu çıkmaz (bir günde tek dönem)
  await step(p, 'behavior-phase-saved', async () => { await tap(p, 'Dün', { last: true }); await tap(p, 'Kaydet', { last: true, wait: 1500 }); }, 'Adımlar:');
  if (await ptid('phase-steps-open').count()) await closeTop(p);
  await step(p, 'behavior-gear', async () => { await tap(p, p.locator('[aria-label="Hedef davranış ayarları"]').filter({ visible: true }), { last: true }); }, 'Arşivle');
  await step(p, 'behavior-edit', async () => { await tap(p, 'Düzenle', { last: true }); }, 'Tetikleyiciler');
  await step(p, 'behavior-edit-period', async () => { await p.getByPlaceholder('Strateji 1').filter({ visible: true }).last().fill('Zamanlayıcıyı birlikte kur'); }, 'Yeni bir dönem mi başlıyor?');
  await closeTop(p); await ensureClosed(p);
  await step(p, 'behavior-freq', async () => { await tap(p, brow('Kardeşine vurma')); await incidents(); }, BAR ? undefined : 'Sayı');
  await shut();
  await step(p, 'behavior-duration', async () => { await tap(p, brow('Yatma saati direnci')); }, 'Süre');
  await shut();
  await step(p, 'behavior-other', async () => { await tap(p, btab('Diğer olaylar')); }, 'Davranış kaydı');
  await step(p, 'behavior-archive', async () => {
    await tap(p, btab('Arşiv'));
    const ok = await p.evaluate(() => /Geri al|Arşivlenen hedef davranış yok/.test(document.body.innerText));
    if (!ok) throw new Error('Arşiv sekmesi açılmadı');
  });
  if (BAR) {
    // parmakla kaydırma: Arşiv → sağa kaydır → Diğer olaylar → sağa kaydır → Hedef davranışlar; tablonun üstünde kaydırma sekme değiştirmez
    const sel = (name) => btab(name).first().getAttribute('aria-selected');
    const swipe = async (dx, on) => {
      const box = await (on ? p.locator(on).filter({ visible: true }).first() : btab('Arşiv').first()).boundingBox();
      // tablo dışı: sekmelerin hemen altındaki açıklama satırı (Diğer olaylar'da alanın çoğu tablo; tabloda kaydırma tabloyu kaydırır)
      const y = on ? box.y + box.height / 2 : box.y + box.height + 30, x0 = dx < 0 ? 300 : 80;
      const c = await p.context().newCDPSession(p);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
      for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (dx * i) / 8, y }] }); await p.waitForTimeout(16); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await c.detach(); await p.waitForTimeout(600);
    };
    await step(p, 'behavior-swipe-right', async () => { await swipe(180); if ((await sel('Diğer olaylar')) !== 'true') throw new Error('sağa kaydırma sekme değiştirmedi'); }, 'Davranış kaydı');
    // Dar düzende olaylar kart (7 Aralık 2026, madde 10): yana kayan tablo yok
    await step(p, 'behavior-no-table', async () => { if (await p.locator('[data-testid="table-scroll"]').filter({ visible: true }).count()) throw new Error('dar düzende yana kayan tablo duruyor'); });
    await step(p, 'behavior-swipe-right-2', async () => { await swipe(180); if ((await sel('Hedef davranışlar')) !== 'true') throw new Error('ikinci kaydırma sekme değiştirmedi'); });
    await step(p, 'behavior-swipe-left', async () => { await swipe(-180); if ((await sel('Diğer olaylar')) !== 'true') throw new Error('sola kaydırma sekme değiştirmedi'); });
  }
  await step(p, 'behavior-tab-back', async () => { await tap(p, btab('Hedef davranışlar')); }, 'Ebeveyn deneyimini önizle');
  await step(p, 'behavior-new', async () => { await tap(p, BAR ? p.locator('[data-testid="fab"]').filter({ visible: true }) : visible(p, '+ Hedef davranış ekle')); }, 'Kayıt türünü seç');
  // Öneri sistemi (7 Aralık 2026): ad yazılınca kütüphaneden öneri (ad, yön, açıklama, strateji, kayıt türü); alışkanlıkta rutin önerisi
  const nameField = () => p.locator('input[aria-label="Hedef davranış"]').filter({ visible: true }).last();
  await step(p, 'behavior-suggest', async () => { await nameField().fill('ekranı kapatınca ağlıyor'); await p.waitForTimeout(900); }, 'Önerilen ad');
  await step(p, 'behavior-suggest-use', async () => { await tap(p, 'Kullan', { last: true }); }, 'önerilen');
  await step(p, 'behavior-suggest-habit', async () => { await nameField().fill('spor yapma alışkanlığı kazandırmak'); await p.waitForTimeout(900); }, 'Rutin önerisi hazırla');
  // Alışkanlıkta öneri oradan gönderilmez: standart öneri sayfası alttan açılır, önerilen rutin seçili gelir (7 Aralık 2026)
  await step(p, 'behavior-suggest-routine', async () => { await tap(p, p.locator('[data-testid="routine-offer-open"]').filter({ visible: true }), { last: true, wait: 2500 }); if (!(await p.locator('[data-testid="suggest-window"]').filter({ visible: true }).count())) throw new Error('öneri penceresi yok'); }, 'Rutini öner');
  await step(p, 'behavior-suggest-standard', async () => { await closeTop(p); }, 'Kendi adımını yaz');
  await closeTop(p);
  // Ad başka bir konuya dönünce öneriden eklenenler için küçük onay penceresi
  await step(p, 'behavior-realign-apply', async () => { await nameField().fill('ekranı kapatınca ağlıyor'); await p.waitForTimeout(900); await tap(p, 'Ekle', { last: true }); }, 'Kayıt türünü seç');
  await step(p, 'behavior-realign', async () => { await nameField().fill('kardeşine vuruyor'); await p.waitForTimeout(900); await nameField().blur(); await p.waitForTimeout(700); if (!(await p.locator('[data-testid="realign-dialog"]').filter({ visible: true }).count())) throw new Error('onay penceresi yok'); }, 'Hedef davranış değişti');
  await step(p, 'behavior-realign-remove', async () => { await tap(p, 'Kaldır', { last: true }); if (await p.locator('[data-testid="realign-dialog"]').filter({ visible: true }).count()) throw new Error('onay penceresi kapanmadı'); });
  await closeTop(p); await ensureClosed(p);
  await step(p, 'behavior-preview', async () => { await p.getByText('Ebeveyn deneyimini önizle').filter({ visible: true }).last().evaluate((e) => e.scrollIntoView({ block: 'center' })); /* telefonda bağlantı listenin sonunda, yüzen çubuğun altında kalıyor */ await tap(p, 'Ebeveyn deneyimini önizle'); }, 'Çocuğunun davranış olayını bildir');
  await step(p, 'behavior-preview-pick', async () => { await tap(p, 'Çocuğunun davranış olayını bildir'); }, 'Hangi davranış oldu?');
  await step(p, 'behavior-preview-details', async () => { await tap(p, B, { last: true }); await tap(p, 'İleri', { last: true }); }, 'Bu olaydan önce ne oldu?');
  // Örnek davranış ABC + süre; uzmanın listesi olduğu için öncül ve sonuç çiplerle (Aşama 2)
  await step(p, 'behavior-preview-strategy', async () => {
    for (const chip of ['Tablet ya da televizyon kapatıldı', 'Sakinleşti, devam etti']) await tap(p, p.getByRole('radio', { name: chip }).filter({ visible: true }), { last: true });
    await p.getByPlaceholder('0').filter({ visible: true }).last().fill('5');
    await tap(p, 'İleri', { last: true });
  }, 'Hangi stratejiyi denedin?');
  await step(p, 'behavior-preview-thanks', async () => { await tap(p, 'Hiçbiri', { last: true }); await tap(p, p.getByRole('radio', { name: /^4:/ }).filter({ visible: true })); await tap(p, 'Gönder', { last: true }); }, 'teşekkürler');
  await closeTop(p); await ensureClosed(p);
  if (!ONLY) {
  const MARK = { sessions: 'Seans yapıldı', summary: 'Dönem', routines: 'son 7 gün', notes: 'Not', report: 'Özet ve öneriler', details: 'Paylaşımı sonlandır' };
  for (const [tab, name] of [['Seanslar', 'sessions'], ['Gelişim', 'summary'], ['Ev Rutinleri', 'routines'], ['Notlar', 'notes'], ['Rapor', 'report'], ['Danışan Bilgileri', 'details']]) {
    await ensureClosed(p);
    await step(p, name, async () => { await sec(p, tab, { wait: 2000 }); }, MARK[name]);
    if (name === 'report') {
      await step(p, 'report-sample-data', async () => { await tap(p, p.locator('[data-testid="sample-data-report"]').filter({ visible: true }), { wait: 3000 }); if (!(await p.locator('[data-testid="sample-data-window"]').filter({ visible: true }).count())) throw new Error('örnek veri penceresi yok'); }, 'Örnek veri · Deniz');
      await closeTop(p);
    }
    if (name === 'sessions') {
      // Seans ayrıntısı › Hazırlık (2 Aralık 2026, H1): Bak · Sor · Hatırla; "+ Gündem" soruyu seans gündemine ekler
      await step(p, 'session-prep', async () => { await tap(p, p.getByText('Bireysel seans', { exact: true }).filter({ visible: true }).first(), { wait: 2500 }); }, 'BAK');
      // Bak satırları konu kartı (7 Aralık 2026); iğnelenen konu seans penceresinin altında da durur (T2)
      await step(p, 'session-prep-look', async () => { if (!(await p.locator('[data-testid="prep-look"]').filter({ visible: true }).count())) throw new Error('Bak kartı yok'); });
      // Deneme verisinde o gün öne çıkan konu yoksa soru da yok: ekleme adımı atlanır
      if (!(await visible(p, 'Bu dönemde öne çıkan konu yok.').count())) await step(p, 'session-prep-agenda', async () => { await tap(p, p.getByRole('button', { name: /^Gündeme ekle/ }).filter({ visible: true }).first()); }, 'Gündemde');
      await closeTop(p);
    }
    if (name === 'summary') {
      // İzleme listesi (7 Aralık 2026, T1 C): hedef davranış ve rutinler tek kart standardıyla; telefonda karta dokununca alttan pencere,
      // "İğnele" ile konu danışanın bütün bölümlerinde alt çubuğun üstünde hap olur; genişte liste solda, grafik sağda (hap yok)
      const tid = (id) => p.locator(`[data-testid="${id}"]`).filter({ visible: true });
      await step(p, 'summary-watch', async () => { if (!(await tid('topic-behavior').count())) throw new Error('konu kartı yok'); }, 'Hedef davranışlar');
      if (BAR) {
        await step(p, 'topic-sheet', async () => { await tap(p, tid('topic-behavior').first().locator('[role="button"]').first(), { wait: 1500 }); }, 'İğnele');   // başlık: kartın ortası gün şeridi (HD1)
        await step(p, 'topic-pin', async () => { await tap(p, tid('topic-pin'), { last: true }); if (!(await p.locator('[aria-label="İğneyi kaldır"]').filter({ visible: true }).count())) throw new Error('iğne açılmadı'); });
        await closeTop(p); await ensureClosed(p);
        await step(p, 'topic-pill', async () => { if (!(await tid('topic-pill').count())) throw new Error('hap yok'); });
        await step(p, 'topic-pill-routines', async () => { await sec(p, 'Ev Rutinleri', { wait: 1500 }); if (!(await tid('topic-pill').count())) throw new Error('hap Ev Rutinleri\'nde yok'); });
        await step(p, 'topic-pill-open', async () => { await tap(p, tid('topic-pill'), { wait: 1500 }); }, 'İğneli');
        await closeTop(p); await ensureClosed(p);
        // T2: iğnelenen konu seans penceresinde de altta; dokununca grafik pencerenin içinde açılır ("Seansa dön")
        await step(p, 'session-pill', async () => { await sec(p, 'Seanslar', { wait: 2000 }); await tap(p, p.getByText('Bireysel seans', { exact: true }).filter({ visible: true }).first(), { wait: 2500 }); if (!(await tid('topic-pill').count())) throw new Error('seans penceresinde hap yok'); });
        await step(p, 'session-pill-open', async () => { await tap(p, tid('topic-pill'), { last: true, wait: 1500 }); }, 'Seansa dön');
        await tap(p, p.locator('[aria-label="Seansa dön"]').filter({ visible: true }), { wait: 800 }).catch(() => {});
        await closeTop(p); await closeTop(p); await ensureClosed(p);
      } else {
        await step(p, 'topic-wide', async () => { await tap(p, tid('topic-routine').first(), { wait: 1200 }); });
      }
    }
    if (name === 'routines') {
      // Rutin kartları (2 Aralık 2026, R2): adıma dokununca gün gün geçmiş; altta kapalı gelen eski "Oranlar" içeriği
      await step(p, 'routines-step', async () => { await tap(p, p.getByRole('button', { name: /Ayrıntıyı aç$/ }).filter({ visible: true }).first()); }, 'gün gün');
      await closeTop(p);
      // Kart sadeleşti (7 Aralık 2026): "Kutular …" paragrafı ve "Raporda aç" yok; "Bugün sayılmaz" açık kartın göstergelerinde
      await step(p, 'routines-legend', async () => { for (const t of [/Raporda aç/, /^Kutular /]) if (await p.getByText(t).filter({ visible: true }).count()) throw new Error(`duruyor: ${t}`); }, /Planlı değil|Planlı gün yok/);
      // "Örnek veri": örnek danışan Deniz'in rutinleri pencerede (örnek gösterim satırlarının yerine)
      await step(p, 'routines-sample-data', async () => { await tap(p, p.locator('[data-testid="sample-data-routines"]').filter({ visible: true }), { wait: 2500 }); if (!(await p.locator('[data-testid="sample-data-window"]').filter({ visible: true }).count())) throw new Error('örnek veri penceresi yok'); }, 'Örnek veri · Deniz');
      await closeTop(p);
      // Rutin analizi (7 Aralık 2026): bulgu + öneri satırları
      await step(p, 'routines-insights', async () => { const r = p.locator('[data-testid="insight-row"]').filter({ visible: true }); if (await r.count()) await tap(p, r.first()); }, 'Rutin analizi');
      await step(p, 'routines-no-csv', async () => { if (await p.getByText(/İndir \(CSV\)/).filter({ visible: true }).count()) throw new Error('CSV düğmesi duruyor'); });
      await step(p, 'routines-sent', async () => { await tap(p, p.getByText(/^Önerdiklerin/).filter({ visible: true })); });
      await step(p, 'routines-suggest', async () => { await tap(p, 'Öner', { last: true }); });
      // Öner tek sayfa (G5, 7 Aralık 2026): arama + rutinler + adım kataloğu; seçince altta "n adım seçildi" + Devam
      const tid = (id) => p.locator(`[data-testid="${id}"]`).filter({ visible: true });
      await step(p, 'suggest-search', async () => { await tid('suggest-search').first().fill('diş'); await p.waitForTimeout(500); }, 'Adımlar');
      await step(p, 'suggest-pick', async () => { await tid('suggest-search').first().fill(''); await tap(p, tid('suggest-step').first()); }, 'adım seçildi');
      await step(p, 'suggestion-editor', async () => { await tap(p, tid('suggest-continue'), { wait: 1500 }); }, 'Adım ayrıntıları');
      await closeTop(p);
      await step(p, 'suggest-picked-kept', async () => { if (!(await tid('suggest-continue').count())) throw new Error('seçim korunmadı'); });
      await step(p, 'suggest-custom', async () => { await tap(p, tid('suggest-custom'), { wait: 1500 }); }, 'Adımın adı');
      await closeTop(p); await closeTop(p);
    }
  }
  }
  // Örnek aile + kısa tur (Takip Planı ve ebeveyn eğitimi kapalıyken, 23 Kasım 2026): Ev Rutinleri ile başlar
  if (!PLAN && !TRAINING) {
  await ensureClosed(p);
  await step(p, 'home-again', async () => { await go(p, 'clients'); }, 'Danışanlar');
  await step(p, 'tour-intro', async () => { await account(p); await accountRow(p, 'Yardım'); await tap(p, 'Örnek aileyi aç', { wait: 2000 }); }, 'Deniz’le dene');
  await step(p, 'tour-routine', async () => { await tap(p, 'Başla', { last: true }); }, 'Ailenin kaydı');
  // Örnek ailede rutin kartları (iki rutin, dikkat satırı) ve raporun "Özet ve öneriler"i (2 Aralık 2026)
  await step(p, 'sample-routines', async () => { await tap(p, 'Atla', { last: true }); }, 'Desteğe ihtiyaç duyan');
  await step(p, 'sample-support', async () => { await tap(p, p.getByRole('link', { name: 'Çanta hazırlama' }).filter({ visible: true }).first()); }, 'gün gün');
  await closeTop(p);
  await step(p, 'sample-report', async () => { await sec(p, 'Rapor', { wait: 2500 }); }, 'Özet ve öneriler');
  }
  // Örnek aile + eğitim turu (lansman odağı "A"; Takip Planı kapalı, ebeveyn eğitimi açıkken): Ayarlar › Örnek aileyi aç
  if (!PLAN && TRAINING) {
  await ensureClosed(p);
  await step(p, 'home-again', async () => { await go(p, 'clients'); }, 'Danışanlar');
  await step(p, 'tour-intro', async () => { await account(p); await accountRow(p, 'Yardım'); await tap(p, 'Örnek aileyi aç', { wait: 2000 }); }, 'Deniz’le dene');
  await step(p, 'tour-open', async () => { await tap(p, 'Başla', { last: true }); }, 'Eğitimi aç');
  await step(p, 'tour-modules', async () => { await tap(p, p.getByRole('button', { name: /^Ebeveyn zor geçişlerden/ }).filter({ visible: true })); }, 'Ebeveynin okuduğu ve yanıtladığı içerik');
  await step(p, 'tour-tasks', async () => { await tap(p, subTab('Öğrenme modülleri'), { last: true }); }, 'Evde tekrarlanan beceri');
  await step(p, 'tour-tasks-look', async () => { await tap(p, subTab('Uygulama görevleri'), { last: true }); }, 'Ebeveyn her uyguladığında kayıt girer.');
  await step(p, 'tour-todos', async () => { await tap(p, 'İleri', { last: true }); }, 'Bir kez yapılıp işaretlenen iş');
  await step(p, 'tour-todos-look', async () => { await tap(p, subTab('Hızlı yapılacaklar'), { last: true }); }, 'bir örneğe dokun');
  await step(p, 'tour-done', async () => { await tap(p, 'İleri', { last: true }); }, 'Hazırsın');
  await step(p, 'tour-closed', async () => { await tap(p, 'Kapat', { last: true }); }, 'hızlı yapılacak');
  }
  // App Store durumu (önizlemede taklit, tarayıcı deposunda demo.membership): ödeme alınamadı (ana ekran + üyelik), yenileme kapatıldı
  if (!ONLY && !PLAN) {
    for (const [state, mark] of [['billing', 'Ödeme yöntemini güncelle'], ['cancelled', 'Aboneliği sürdür']]) {
      await p.evaluate((s) => localStorage.setItem('demo.membership', JSON.stringify({ plan: 'clinic', period: 'monthly', state: s })), state);
      await p.reload(); await p.waitForTimeout(3000);
      if (state === 'billing') await step(p, 'store-billing-home', async () => { await go(p, 'clients'); }, mark);
      await step(p, `store-${state}`, async () => { await account(p); await accountRow(p, 'Üyelik'); }, mark);
      await closeTop(p); await closeTop(p, true);
    }
    await p.evaluate(() => localStorage.removeItem('demo.membership'));
  }
  // Ücretsiz plan sınırı (önizlemede 3 aile; uzman@'ın tek ailesi var): sınır 1 yapılınca örnek kilitli aile "Kilitli" altında
  if (!ONLY) {
    await p.evaluate(() => localStorage.setItem('demo.family_limit', '1')); await p.reload(); await p.waitForTimeout(3000);
    await step(p, 'locked-row', async () => { await go(p, 'clients'); await p.getByText('Kilitli').filter({ visible: true }).first().scrollIntoViewIfNeeded().catch(() => {}); }, 'Kilitli');
    await p.evaluate(() => localStorage.removeItem('demo.family_limit'));
  }
  fs.writeFileSync(`${OUT}/api.json`, JSON.stringify(api)); 
  await ctx.close();
  // 2) ekip üyesi, 3) bireysel boş hesap, 4) süresi biten
  for (const who of ONLY ? [] : ['ekip', 'ada', 'bitti']) {
    ({ ctx, p } = await login(b, who));
    await step(p, `${who}-home`, async () => {});
    // Danışanı olmayan hesap telefonda örnek aileyle (Deniz) açılır: başta mor "Bu bir örnek aile" kartı
    if (who === 'ada' && PHONE) {
      await step(p, 'ada-starter', async () => { if (!(await tid(p, 'starter-invite').count())) throw new Error('örnek aile kartı yok'); }, 'Deniz');
      await step(p, 'ada-drawer', async () => { await openMenu(p); }, 'Örnek');
      await closeMenu(p);
    }
    if (who !== 'bitti') {
      await step(p, `${who}-settings`, async () => { await account(p); });
      await step(p, `${who}-account`, async () => { await tap(p, tid(p, 'account-switch')); });
      await closeTop(p);
    }
    fs.writeFileSync(`${OUT}/api-${who}.json`, JSON.stringify(api));
    await ctx.close();
  }
  await finish(b);
})();
async function finish(b) {
  fs.writeFileSync(`${OUT}/api.json`, JSON.stringify(api));
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
  await b.close();
  for (const r of report) {
    const flags = r.fail ? `BAŞARISIZ: ${r.fail}` : [r.squeezed.length && `ezik ${JSON.stringify(r.squeezed)}`, r.overflow.length && `taşma ${JSON.stringify(r.overflow)}`,
      r.overlap.length && `üst üste ${JSON.stringify(r.overlap)}`, r.errors.length && `hata ${JSON.stringify(r.errors)}`,
      r.a11y?.length && `erişilebilirlik ${r.a11y.map((v) => `${v.id}×${v.n}`).join(' ')}`].filter(Boolean).join(' | ');
    console.log(`${r.name}: ${flags || 'temiz'}`);
  }
  if (AXE) { // kural başına: kaç adımda, toplam kaç öğe, önem, bir örnek
    const sum = {};
    for (const r of report) for (const v of r.a11y || []) { const s = (sum[v.id] ||= { impact: v.impact, steps: 0, nodes: 0, ex: v.ex, at: r.name }); s.steps++; s.nodes += v.n; }
    console.log('\nErişilebilirlik özeti (WCAG 2.1 A/AA, axe-core):');
    for (const [id, s] of Object.entries(sum).sort((a, b) => b[1].nodes - a[1].nodes)) console.log(`  ${id} [${s.impact}]: ${s.steps} adım, ${s.nodes} öğe · örnek ${s.at}: ${s.ex}`);
    if (!Object.keys(sum).length) console.log('  bulgu yok');
  }
}
