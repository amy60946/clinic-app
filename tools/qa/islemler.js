// İşlem denemesi: uygulamanın yazan her işlemini arayüzden yapar, sonucu deneme veritabanından ve ekrandan okur.
//   PW_CHANNEL=chrome node tools/qa/islemler.js [grup …]   (önce: bash preview/build.sh; W=393 telefon düzeni)
// Bütün gruplar çalışınca koddaki her sunucu çağrısının en az bir kez yapıldığı denetlenir: yeni bir çağrı eklenip burada
// denenmezse betik kırmızı biter. Bilerek denenmeyenler ve nedenleri DENENMEYEN'de.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), os = require('os');
const OUT = process.env.OUT || path.join(os.tmpdir(), 'clinicapp-qa', 'islem'); fs.mkdirSync(OUT, { recursive: true });
const cov = require('./coverage').recorder(OUT); const ROOT = path.join(__dirname, '../..'); const KEY = 'pofi-onizleme-v4';
const GRUP = []; const grup = (ad, o, fn) => GRUP.push({ ad, ...o, fn });
const day = (n) => new Date(Date.now() + 3 * 36e5 + n * 864e5).toISOString().slice(0, 10);

const yardim = (p, sonuc) => {
  const h = { p, day };
  const vis = (l) => l.filter({ visible: true }); const one = (l, n) => (n < 0 ? l.last() : l.nth(n)); const w = (ms) => p.waitForTimeout(ms);
  h.w = w; h.vis = (t) => vis(t instanceof RegExp ? p.getByText(t) : p.getByText(t, { exact: true }));
  h.tap = async (t, n = -1, ms = 600) => { await one(h.vis(t), n).click(); await w(ms); };
  h.btn = async (name, n = -1, ms = 600) => { await one(vis(p.getByRole('button', { name, exact: typeof name === 'string' })), n).click(); await w(ms); };
  h.rol = async (role, name, n = -1, ms = 400) => { await one(vis(p.getByRole(role, name === undefined ? {} : { name, exact: typeof name === 'string' })), n).click(); await w(ms); };
  h.id = async (t, n = 0, ms = 600) => { await one(vis(p.getByTestId(t)), n).click(); await w(ms); };
  // Alan: adıyla (ekran okuyucu adı) ya da örnek yazısıyla; sayı verilirse görünen kaçıncı alan
  h.yaz = async (ad, v, n = -1) => { const o = { exact: typeof ad === 'string' }; await one(typeof ad === 'number' ? vis(p.locator('input,textarea')) : vis(p.getByLabel(ad, o).or(p.getByPlaceholder(ad, o)).and(p.locator('input,textarea'))), typeof ad === 'number' ? ad : n).fill(v); await w(150); };
  h.metin = async () => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  h.db = (f, a) => p.evaluate(([k, f, a]) => new Function('db', 'a', `return ${f}`)(JSON.parse(localStorage.getItem(k)), a), [KEY, f, a]);
  h.dbYaz = async (f, a) => { await p.evaluate(([k, f, a]) => { const db = JSON.parse(localStorage.getItem(k)); new Function('db', 'a', f)(db, a); localStorage.setItem(k, JSON.stringify(db)); }, [KEY, f, a]); };
  h.ok = (iyi, ne, ek) => { sonuc.push({ ne, iyi: !!iyi }); if (!iyi) console.log(`   ✖ ${ne}${ek === undefined ? '' : `: ${JSON.stringify(ek)?.slice(0, 300)}`}`); return !!iyi; };
  h.gor = async (t, ne) => h.ok(t instanceof RegExp ? t.test(await h.metin()) : (await h.metin()).includes(t), ne ?? `ekranda "${t}"`, (await h.metin()).slice(-260));
  h.git = async (key) => { const dar = !(await vis(p.getByTestId(`panel-${key}`)).count()); if (dar) { await h.id('menu-button'); await h.id(`drawer-${key}`, 0, 900); } else await h.id(`panel-${key}`, 0, 900); };
  h.hesap = async (row) => { await h.git('settings'); if (row) await h.btn(row, 0, 700); };
  h.danisan = async (ad, bolum) => { await h.git('clients'); await h.vis(new RegExp(`^${ad}`)).first().click(); await w(1500); if (bolum) await h.tap(bolum, -1, 1200); };
  h.kapat = async () => { await p.keyboard.press('Escape'); await w(400); };
  return h;
};

async function ac(b, g) {
  const ctx = await b.newContext({ viewport: { width: +process.env.W || 1440, height: 900 }, timezoneId: 'Europe/Istanbul', locale: 'tr-TR', hasTouch: true, acceptDownloads: true });
  await ctx.addInitScript(() => { window.__apiLog = []; });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); await cov.start(p);
  p.hata = []; p.kutu = []; p.on('pageerror', (e) => p.hata.push(String(e).slice(0, 200)));
  p.on('dialog', (d) => { p.kutu.push(d.message()); (g.reddet?.test(d.message()) ? d.dismiss() : d.accept()).catch(() => {}); });
  await p.goto('file://' + path.join(ROOT, 'preview/out/clinic.html')); await p.waitForTimeout(1500);
  await p.evaluate(([KEY, flags, once]) => {
    localStorage.setItem('clinicapp.cookie-notice.v1', '1'); const db = JSON.parse(localStorage.getItem(KEY)); db.sessions = {};
    if (flags) localStorage.setItem('demo.client_config', JSON.stringify({ app: {}, flags: { plan_change_suggestions: true, cancel_flow: true, lifecycle_nudges: true, behavior_log_types: true, ...flags } }));
    if (once) new Function('db', once)(db); localStorage.setItem(KEY, JSON.stringify(db));
    for (const u of db.users) for (const f of ['onboarding', 'start.hidden', 'sample.hidden']) localStorage.setItem(`clinic.${f}.v1.${u.id}`, '1');
  }, [KEY, g.flags ?? null, g.once ?? null]);
  await p.reload(); await p.waitForTimeout(1500);
  if (g.kim !== null) { const i = p.locator('input'); await i.nth(0).fill(`${g.kim ?? 'uzman'}@clinicapp.app`); await i.nth(1).fill('12345678'); await p.getByText('Giriş yap', { exact: true }).filter({ visible: true }).last().click(); await p.waitForTimeout(2500); }
  return p;
}

require('./islemler-gruplar')(grup, day);

(async () => {
  const sec = process.argv.slice(2); const b = await chromium.launch({ ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), args: cov.args });
  const cagri = new Set(), sonuc = []; let kotu = 0;
  for (const g of GRUP.filter((x) => !sec.length || sec.includes(x.ad))) {
    const p = await ac(b, g); const h = yardim(p, sonuc); const once = sonuc.length;
    const topla = async () => { for (const x of await p.evaluate(() => (window.__apiLog || []).splice(0))) cagri.add(x.rpc ? `rpc ${x.rpc}` : x.fn ? `fn ${x.fn}` : `${x.table}.${x.op}`); };
    h.topla = topla;
    try { await g.fn(h, p); } catch (e) { h.ok(false, `adım tamamlanmadı: ${e.message.split('\n')[0]} ${(e.message.match(/waiting for (.{0,160})/) || [])[1] ?? ''} ${/intercepts pointer/.test(e.message) ? '(üstünde başka katman)' : ''}`, (await h.metin().catch(() => '')).slice(-300)); await p.screenshot({ path: path.join(OUT, `${g.ad}.png`) }).catch(() => {}); }
    if (p.hata.length) h.ok(false, 'sayfa hatası', p.hata);
    await topla().catch(() => {}); await cov.stop(p); await p.context().close();
    const s = sonuc.slice(once), k = s.filter((x) => !x.iyi).length; kotu += k; console.log(`${k ? '✖' : '✓'} ${g.ad}: ${s.length - k}/${s.length}`);
  }
  await b.close(); fs.writeFileSync(path.join(OUT, 'islemler.json'), JSON.stringify({ sonuc, cagri: [...cagri].sort() }, null, 1));
  if (!sec.length) {
    const oku = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? oku(path.join(d, f.name)) : /\.tsx?$/.test(f.name) ? [fs.readFileSync(path.join(d, f.name), 'utf8')] : []));
    const kod = oku(path.join(ROOT, 'src')).join('\n'); const { DENENMEYEN } = require('./islemler-gruplar');
    const olan = new Set([...kod.matchAll(/\.rpc\(\s*'([a-z_]+)'/g)].map((m) => `rpc ${m[1]}`)); for (const m of kod.matchAll(/from\('([a-z_]+)'\)\s*\.(insert|update|delete|upsert)\(/g)) olan.add(`${m[1]}.${m[2]}`);
    const eksik = [...olan].filter((x) => !cagri.has(x) && !DENENMEYEN[x]).sort(); if (eksik.length) { kotu++; console.log(`✖ hiç denenmeyen sunucu çağrısı (${eksik.length}): ${eksik.join(' · ')}`); }
    console.log(`${olan.size} sunucu çağrısından ${[...olan].filter((x) => cagri.has(x)).length}'i denendi`);
  }
  console.log(`${sonuc.length} denetim, ${kotu} sorun`); process.exit(kotu ? 1 : 0);
})();
