// Ev rutinleri ("Platform Nasıl Çalışır?" 2. sekme). 8 Aralık 2026'da yeni görünüme göre yeniden kuruldu: Ev Rutinleri sekmesiz, kartlı tek
// sayfa (rutin kartı: son 7 gün, 12 haftalık çizgi, adım satırları ve gün kutuları); "Aileye öner" tek sayfa (Hazır rutinler + Adımlar).
// Akış: rutin kartının üstünden geçer → Aileye öner → hazır "Sakin bir akşam" (bir adımı çıkar, saatleri 15 dk kaydır, "Rutini öner")
// → pencere kapanır → Sabah rutininde bir adımın gün gün geçmişi.
const { openClient } = require('./_common');

module.exports = {
  id: 'rutin',
  title_tr: 'Ev rutinleri: rutin kartları, aileye rutin önerisi, adımın gün gün geçmişi',
  device: 'desktop',
  seed: 23,
  async prepare(h, s) {
    await openClient(s.page);                          // danışan Ev Rutinleri'yle açılır
    await h.park(1180, 560);
  },
  async run(h, s) {
    const p = s.page;
    const vis = (t) => (typeof t === 'string' ? p.getByText(t, { exact: true }) : p.getByText(t)).filter({ visible: true }).first();
    await h.sleep(400);
    h.beat('Rutin kartı: son 7 gün, 12 haftalık seyir, adımlar');
    h.poster();
    await h.hover(vis(/Yüzünü yıka$/), { dx: h.d.from ? 230 : 300, force: true, ms: 1000, after: 900 });
    await h.click(vis('Aileye öner'), { beat: 'Aileye öner', after: 1400 });
    await h.click(p.getByRole('button', { name: /^Rutin: Sakin bir akşam/ }).filter({ visible: true }).first(), {   // 16 Aralık 2026: adı "Önerilen" bloğunda da geçiyor
       beat: 'Hazır rutin: Sakin bir akşam', after: 1400 });
    await h.click(vis(/Yatmadan önce kitap oku$/), { fx: 0.3, beat: 'Bir adımı çıkar', after: 800 });
    if (await h.has(vis(/^\+ ?15 dk$/))) await h.click(vis(/^\+ ?15 dk$/), { beat: 'Bütün saatleri 15 dk kaydır', after: 900 });
    const oner = vis(/^Rutini öner/);
    await h.scrollTo(oner, h.H - 140, { ms: 700, after: 500 });
    await h.click(oner, { beat: 'Rutini öner: ebeveyn Moyo Ebeveyn\'de tek kartta görür', after: 1600 });
    await h.click(p.getByText('Tamam', { exact: true }).filter({ visible: true }).last(), { beat: '"Rutin önerildi"', after: 900 });
    await h.click(p.locator('[aria-label="Kapat"]').filter({ visible: true }).last(), { after: 1100 });
    await h.click(vis(/Kahvaltını bitir$/), { beat: 'Adımın gün gün geçmişi: "Yapamam" nedeni, ebeveynin onayı', after: 2200 });
  },
};
