// Yük denemesi: çok danışan ve çok kayıtla ekranların açılma süresi ve en uzun kilitlenme (telefon için işlemci 6 kat yavaş).
//   PW_CHANNEL=chrome node tools/qa/yuk.js   (önce: bash preview/build.sh; DANISAN=200 OLAY=2000 CPU=6)
const { chromium } = require('playwright'); const path = require('path'); const KEY = 'pofi-onizleme-v4';
const DANISAN = +(process.env.DANISAN ?? 200), OLAY = +(process.env.OLAY ?? 2000), CPU = +(process.env.CPU ?? 6), SINIR = +(process.env.SINIR ?? 4000);
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}); const c = await b.newContext({ viewport: { width: 393, height: 852 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  const p = await c.newPage(); const hata = []; p.on('pageerror', (e) => hata.push(String(e).slice(0, 200)));
  await p.addInitScript(() => { window.__uzun = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__uzun.push(e.duration); }).observe({ entryTypes: ['longtask'] }); });
  await p.goto(`file://${path.join(__dirname, '../../preview/out/clinic.html')}`); await p.waitForTimeout(1500);
  const n = await p.evaluate(([KEY, DANISAN, OLAY]) => {
    localStorage.setItem('clinicapp.cookie-notice.v1', '1'); const db = JSON.parse(localStorage.getItem(KEY)); db.sessions = {}; const kop = (o) => JSON.parse(JSON.stringify(o));
    for (const u of db.users) for (const f of ['onboarding', 'start.hidden', 'sample.hidden']) localStorage.setItem(`clinic.${f}.v1.${u.id}`, '1');
    const cl = db.clinics.find((x) => db.clinicians.some((k) => k.clinic_id === x.id)); Object.assign(cl, { subscription_status: 'active', plan: 'clinic', status: 'active', period_end: new Date(Date.now() + 90 * 864e5).toISOString() });
    const l = db.clinic_links.find((x) => x.status === 'active' && db.children.find((k) => k.id === x.child_id)?.name === 'Nazlı'), ch = db.children.find((x) => x.id === l.child_id);
    for (let i = 0; i < DANISAN; i++) { const k = { ...kop(ch), id: `yuk-c${i}`, name: `Danışan ${String(i).padStart(3, '0')}` }; db.children.push(k); db.clinic_links.push({ ...kop(l), id: `yuk-l${i}`, child_id: k.id }); }
    const o = db.behavior_incidents.filter((x) => x.child_id === ch.id); for (let i = 0; i < OLAY && o.length; i++) { const x = kop(o[i % o.length]); const t = new Date(Date.now() - (i % 112) * 864e5 - (i % 9) * 36e5).toISOString(); for (const f of ['occurred_at', 'created_at', 'happened_at']) if (f in x) x[f] = t; for (const f of ['day', 'occurred_on', 'date']) if (f in x) x[f] = t.slice(0, 10); x.id = `yuk-o${i}`; db.behavior_incidents.push(x); }
    localStorage.setItem(KEY, JSON.stringify(db)); return { danisan: db.clinic_links.length, olay: db.behavior_incidents.length, mb: +(JSON.stringify(db).length / 1e6).toFixed(2) };
  }, [KEY, DANISAN, OLAY]);
  console.log('veri', JSON.stringify(n)); await p.reload(); await p.waitForTimeout(1500);
  const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU }); let kotu = 0;
  const olc = async (ad, tik, bekle) => { await p.evaluate(() => { window.__uzun = []; }); const t = Date.now(); await tik(); let geldi = true; await p.getByText(bekle).filter({ visible: true }).first().waitFor({ timeout: 30000 }).catch(() => { geldi = false; }); const ms = Date.now() - t; await p.waitForTimeout(600); const u = Math.round(Math.max(0, ...await p.evaluate(() => window.__uzun))); const iyi = geldi && ms <= SINIR; if (!iyi) kotu++; console.log(`${iyi ? '✓' : '✖'} ${ad}: ${geldi ? `${ms} ms` : '30 sn içinde gelmedi'}, en uzun kilitlenme ${u} ms`); };
  const i = p.locator('input'); await i.nth(0).fill('uzman@clinicapp.app'); await i.nth(1).fill('12345678');
  const git = async (k) => { await p.getByTestId('menu-button').filter({ visible: true }).first().click(); await p.getByTestId(`drawer-${k}`).filter({ visible: true }).first().click(); }; const alt = (t) => p.getByText(t, { exact: true }).filter({ visible: true }).last().click();
  await olc('giriş', () => p.getByText('Giriş yap', { exact: true }).filter({ visible: true }).last().click(), /danışan$|Danışan Bilgileri|^Nazlı/); await p.waitForTimeout(1500);
  await olc('danışan listesi', () => git('clients'), /^\d+ danışan$/); await olc('danışan aç', () => p.getByText('Nazlı', { exact: true }).filter({ visible: true }).first().click(), /Önerdiklerin/); await p.waitForTimeout(1500);
  await olc('Davranış', () => alt('Davranış'), 'Hedef davranışlar'); await p.getByText(/^Diğer olaylar/).filter({ visible: true }).first().click().catch(() => {}); await p.waitForTimeout(800);
  await olc('Gelişim', () => alt('Gelişim'), 'Seansta'); await olc('Rapor', () => alt('Rapor'), 'Davranış trendi'); await olc('Notlar', () => alt('Notlar'), 'Notu kaydet'); await olc('takvim', () => git('calendar'), /^Bu hafta/);
  console.log('sayfa hatası', hata.length ? hata : 'yok'); await b.close(); process.exit(kotu || hata.length ? 1 : 0);
})();
