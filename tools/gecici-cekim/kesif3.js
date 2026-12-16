// GEÇİCİ keşif 3: Aileye öner › Sakin bir akşam penceresi
const path = require('path'); const fs = require('fs');
const kit = require('../landing-motion/kit');
const OUT = path.join(__dirname, 'out/kesif3'); fs.mkdirSync(OUT, { recursive: true });
async function dump(p, name) { await p.waitForTimeout(1200);
  try { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), await p.locator('body').ariaSnapshot()); } catch (e) { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), 'HATA ' + e); }
  await p.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 60, scale: 'css' }); console.log('kesif3', name); }
(async () => {
  const s = await kit.open('desktop', { more: true }); const p = s.page;
  try {
    await p.getByText('Mira', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(1800);
    await p.getByText(/Aileye öner$/).filter({ visible: true }).first().click(); await p.waitForTimeout(1500); await dump(p, 'oner');
    await p.getByText('Sakin bir akşam', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(1500); await dump(p, 'aksam');
  } catch (e) { console.log('HATA', e.message.slice(0, 300)); await dump(p, 'hata'); } finally { await s.browser.close(); }
})();
