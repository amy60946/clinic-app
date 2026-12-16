// GEÇİCİ keşif: güncel önizlemede ekranların erişilebilirlik ağacını ve görüntüsünü yazar (çekim betiklerini düzeltmek için).
const path = require('path'); const fs = require('fs');
const kit = require('../landing-motion/kit');
const OUT = path.join(__dirname, 'out/kesif'); fs.mkdirSync(OUT, { recursive: true });
kit.DEVICES.tel = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, cursor: 'touch', out: [390, 844], userAgent: kit.DEVICES.phone.userAgent };
async function dump(p, name) {
  await p.waitForTimeout(1200);
  try { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), await p.locator('body').ariaSnapshot()); } catch (e) { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), 'HATA ' + e); }
  await p.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 60, scale: 'css' });
  console.log('kesif', name);
}
const tryClick = async (p, loc, name) => { try { await loc.first().click({ timeout: 5000 }); return true; } catch (e) { console.log('tıklanamadı', name); return false; } };
(async () => {
  for (const dev of ['desktop', 'tel']) {
    const s = await kit.open(dev, { more: true }); const p = s.page;
    try {
      await dump(p, dev + '-00-acilis');
      if (dev === 'desktop') {
        await tryClick(p, p.getByText('Mira', { exact: true }).filter({ visible: true }), 'Mira');
        await dump(p, dev + '-01-danisan');
        const ad = ['Rutin', 'Davranış', 'Gelişim', 'Rapor', 'Seanslar', 'Notlar', 'Danışan Bilgileri'];
        let i = 2;
        for (const a of ad) { if (await tryClick(p, p.getByText(a, { exact: true }).filter({ visible: true }), a)) await dump(p, `${dev}-${String(i).padStart(2, '0')}-${a}`); i++; }
        await tryClick(p, p.getByText('Rutin', { exact: true }).filter({ visible: true }), 'Rutin');
        if (await tryClick(p, p.getByText(/Kahvalt/).filter({ visible: true }), 'kahvalti')) await dump(p, dev + '-20-adim');
      } else {
        await tryClick(p, p.getByText('Mira', { exact: true }).filter({ visible: true }), 'Mira'); await dump(p, dev + '-01-danisan');
        const tabs = await p.getByRole('tab').all(); console.log('sekmeler', await Promise.all(tabs.map((t) => t.getAttribute('aria-label'))));
        let i = 1;
        for (const t of tabs) { try { if (await t.isVisible()) { await t.click({ timeout: 4000 }); await dump(p, `${dev}-${String(i).padStart(2, '0')}-sekme`); } } catch (e) {} i++; }
        if (await tryClick(p, p.locator('[data-testid="menu-button"]').filter({ visible: true }), 'menu')) await dump(p, dev + '-10-cekmece');
      }
    } catch (e) { console.log('HATA', dev, e.message); } finally { await s.browser.close(); }
  }
})();
