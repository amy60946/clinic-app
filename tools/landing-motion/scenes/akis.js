// Ana sayfa ürün turu (sitede 1-2-3-4 çipleri bu kaydın `beat` saniyelerine bağlı). 8 Aralık 2026'da yeni görünüme göre yeniden kuruldu
// (açık gri zemin, beyaz kart, siyah vurgu; web'de sol yan panel). Kamera yakınlaşması yok, ekran bütün görünür. Dört adım:
// 1 çocuğun ev rutinlerini görür (rutin kartı, bir adımın gün gün geçmişi) → 2 ebeveynin davranış kayıtlarına bakar (hedef davranış
// listesi, stratejiler, olay tablosu) → 3 "+ Hedef davranış ekle": adı yazar, kütüphanenin önerisinden açıklama ve bir strateji ekler,
// kaydeder → 4 "Davranış trendi" raporunu açıp ("Yazdır / PDF") aileye gönderir.
const { card, openClient } = require('./_common');

module.exports = {
  id: 'akis',
  title_tr: 'Uzman ev rutinlerini görür, davranış kayıtlarına bakar, hedef davranış ekler, raporu aileye gönderir',
  device: 'desktop',
  data: { more: true },
  maxBytes: 4e6,
  seed: 14,
  async prepare(h, s) {
    await openClient(s.page);                          // danışan Ev Rutinleri'yle açılır
    await h.park(1120, 620);
  },
  async run(h, s) {
    const p = s.page;
    const vis = (t) => (typeof t === 'string' ? p.getByText(t, { exact: true }) : p.getByText(t)).filter({ visible: true }).first();
    const dikey = !!h.d.from;
    await h.sleep(800);
    h.beat('1 · Ev rutinlerini gör');
    h.poster();                                        // afiş: rutin kartları
    await h.hover(vis(/Yüzünü yıka$/), { dx: dikey ? 230 : 300, force: true, ms: 1000, after: 900 });   // gün kutuları: onaylandı, "Yapamam"
    await h.click(vis(/Kahvaltını bitir$/), { after: 2000 });                    // adımın gün gün geçmişi
    await h.click(p.locator('[aria-label="Kapat"]').filter({ visible: true }).last(), { after: 900 });

    h.beat('2 · Davranış kayıtlarına bak');
    await h.click(vis('Davranış'), { after: 1300 });
    if (dikey) await h.click(p.getByRole('button', { name: 'Menüyü kapat', exact: true }), { after: 900 });
    await h.hover(card(p, /^Ekranı kapatırken ağlama/).first(), { fx: 0.3, ms: 900, after: 900 });
    if (dikey) await h.scrollTo(vis('Stratejiler'), 420, { ms: 900, after: 500 });   // 16 Aralık 2026: "Önerilen" bloğu listeyi aşağı itti
    await h.hover(vis('Stratejiler'), { ms: 900, after: 1000 });
    if (await h.has(vis('Olaylar'))) await h.hover(vis('Olaylar'), { ms: 900, after: 1200 });

    h.beat('3 · Hedef davranış ekle');
    if (dikey) await h.scrollTo(vis('+ Hedef davranış ekle'), 200, { ms: 900, after: 500 });
    await h.click(vis('+ Hedef davranış ekle'), { after: 1200 });
    await h.click(p.getByPlaceholder('ör. Ekranı kapatırken ağlama').filter({ visible: true }), { after: 400 });
    await h.type('Ödeve oturmayı erteleme', { after: 1300 });                   // kütüphane önerisi çıkar
    await h.click(p.getByRole('radio', { name: /^Azaltılacak/ }).filter({ visible: true }).first(), { after: 700 });   // 16 Aralık 2026: Yön seçimi zorunlu
    await h.click(p.getByRole('button', { name: 'Açıklamayı ekle', exact: true }).filter({ visible: true }).first(), { after: 1000 });   // önerilen açıklama
    const zaman = p.getByText('Görsel zamanlayıcı kullan', { exact: true }).filter({ visible: true }).first();
    await h.scrollTo(zaman, h.H * 0.55, { ms: 900, after: 600 });
    await h.click(p.getByRole('button', { name: 'Strateji ekle: Görsel zamanlayıcı kullan', exact: true }).filter({ visible: true }).first(), { after: 1100 });   // önerilen strateji: Görsel zamanlayıcı kullan
    await h.click(p.getByText('Kaydet', { exact: true }).filter({ visible: true }).last(), { after: 900 });
    const yeni = p.getByText(/^Ödeve oturmayı erteleme/).filter({ visible: true }).first();
    await yeni.waitFor({ timeout: 8000 });
    await p.waitForTimeout(600);
    await h.scrollTo(yeni, h.H * 0.45, { ms: 900, after: 300 });   // 16 Aralık 2026: yeni kart listenin altında kalabiliyor
    await h.hover(yeni, { ms: 900, after: 1500, force: true });

    await h.scrollTo(p.getByRole('tablist', { name: 'Davranışlar ve Olaylar' }), 200, { ms: 900, after: 400 });   // 16 Aralık 2026: menüye dönmek için yukarı
    h.beat('4 · Raporu aileye gönder');
    if (dikey) await h.click(p.getByRole('button', { name: /Menüyü aç$/ }).filter({ visible: true }).first(), { after: 900 });
    await h.click(vis('Rapor'), { after: 1700 });
    await h.scrollTo(vis('Yazdır / PDF'), 220, { ms: 700, after: 300 });
    await h.click(vis('Yazdır / PDF'), { after: 2000 });
    await h.click(p.getByText('Kapat', { exact: true }).filter({ visible: true }).last(), { after: 800 });
    const send = p.getByText('Aileye gönder', { exact: true }).filter({ visible: true }).last();
    await h.scrollTo(send, h.H - (dikey ? 300 : 260), { ms: 1300, after: 700 });
    await h.click(send, { after: 1200 });
    await h.click(p.getByText('Gönder', { exact: true }).filter({ visible: true }).last(), { after: 2600 });   // "Rapor gönderildi", Gönderilen raporlar
  },
};
