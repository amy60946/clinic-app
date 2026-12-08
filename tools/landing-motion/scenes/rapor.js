// Rapor ("Platform Nasıl Çalışır?" 6. sekme). 8 Aralık 2026'da yeni görünüme göre: "Davranış trendi" raporu (Özet ve öneriler,
// hedef davranış grafikleri), "Yazdır / PDF" ile raporun kendisi açılır, kapatılır; sayfanın sonundaki "Aileye gönder" ve onay;
// rapor ailenin Moyo uygulamasına gider, "Gönderilen raporlar"da görünür.
const { openClient } = require('./_common');

module.exports = {
  id: 'rapor',
  title_tr: 'Rapor: davranış trendi ve aileye gönderme',
  device: 'desktop',
  seed: 53,
  async prepare(h, s) {
    await openClient(s.page);
    await h.park(640, 560);
  },
  async run(h, s) {
    const p = s.page;
    const vis = (t) => p.getByText(t, { exact: true }).filter({ visible: true });
    await h.sleep(350);
    await h.click(vis('Rapor').first(), { beat: 'Rapor: davranış trendi', dwell: 380, after: 1600 });
    h.poster();
    await h.hover(p.getByText(/^Özet ve öneriler/).filter({ visible: true }).first(), { ms: 900, after: 700 });
    await h.click(vis('Yazdır / PDF').first(), { beat: 'Yazdır / PDF: raporun kendisi', dwell: 400, after: 1500 });
    await h.moveTo(h.W * 0.55, h.H * 0.6);
    await h.scroll(380, { ms: 900, after: 900 });
    await h.click(vis('Kapat').last(), { after: 700 });
    await h.moveTo(h.W * 0.62, h.H * 0.55);
    await h.scroll(h.d.from ? 420 : 330, { ms: 900, after: 1300, beat: 'Hedef davranış grafiği' });
    const send = vis('Aileye gönder').last();
    await h.scrollTo(send, h.H - (h.d.from ? 300 : 260), { ms: 1300, after: 700 });
    await h.click(send, { beat: 'Aileye gönder', dwell: 400, after: 1200 });
    await h.click(vis('Gönder').last(), { beat: 'Onay: rapor ailenin Moyo uygulamasına gider', dwell: 400, after: 2400 });
  },
};
