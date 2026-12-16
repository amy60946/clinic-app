// Davranışlar ve Olaylar ("Platform Nasıl Çalışır?" 4. sekme). 8 Aralık 2026'da yeni görünüme göre: üç hap sekme (Hedef davranışlar ·
// Diğer olaylar · Arşiv), genişte solda liste, sağda seçilen davranışın ayrıntısı (stratejiler, dönemler, olay tablosu). Akış: ABC + süre
// kaydı tutulan davranışın olay tablosu (öncül, sonuç; sağa kaydırınca strateji ve çocuğun tepkisi), sonra süre kaydı tutulan bir başkası.
// Dikey çerçevede liste ve ayrıntı alt alta: bölüm menüsü kapatılır, tabloya kaydırılır, sonra listeye dönülür.
const { card, openClient } = require('./_common');

module.exports = {
  id: 'davranis',
  title_tr: 'Davranışlar ve Olaylar: ebeveynin bildirdiği olaylar',
  device: 'desktop',
  seed: 41,
  async prepare(h, s) {
    await openClient(s.page);
    await h.park(700, 600);
  },
  async run(h, s) {
    const p = s.page;
    const vis = (t) => p.getByText(t, { exact: true }).filter({ visible: true }).first();
    const dikey = !!h.d.from;
    await h.sleep(350);
    await h.click(p.getByText('Davranış', { exact: true }).filter({ visible: true }).first(), { beat: 'Davranışlar ve Olaylar', after: 1300 });
    if (dikey) await h.click(p.getByRole('button', { name: 'Menüyü kapat', exact: true }), { beat: 'Menüyü kapat: liste ve ayrıntı tam genişlikte', after: 900 });
    await h.hover(card(p, /^Ekranı kapatırken ağlama/).first(), { fx: 0.3, beat: 'Hedef davranış: stratejiler, dönemler, olaylar', ms: 900, after: 900 });
    h.poster();
    await h.scrollTo(vis('Tarih'), dikey ? 330 : 430, { ms: 1000, after: 700, beat: 'Olay tablosu: öncül, sonuç, süre' });
    await h.hover(vis('Öncül'), { ms: 800, after: 600 });
    await h.scroll(dikey ? 380 : 260, { yatay: true, ms: 900, after: 1100, beat: 'Sağa kaydır: uygulanan strateji, çocuğun tepkisi' });
    if (dikey) await h.scrollTo(card(p, /^Yatma saati direnci/).first(), 360, { ms: 1000, after: 500 });
    await h.click(card(p, /^Yatma saati direnci/).first(), { fx: 0.3, beat: 'Süre kaydı tutulan davranış: sütunlar değişir', after: 1300 });
    if (dikey) await h.scrollTo(vis('Tarih'), 380, { ms: 1000, after: 1300 });
    else await h.hover(vis('Süre'), { ms: 900, after: 1300 });
  },
};
