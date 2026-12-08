// Seans ("Platform Nasıl Çalışır?" 5. sekme). 8 Aralık 2026'da yeni görünüme göre: takvim (web'de Hafta görünümü, sağda Bugün ve
// Bu hafta), danışanın seansı açılır: başlıkta tarih, oda ve ücret; Hazırlık "Bak / Sor / Hatırla" (son 7 günün konuları, seansta
// sorulacaklar, hatırlatıcılar); bir soru "+ Gündem" ile seans gündemine eklenir; "Seans notları" (yalnız uzman görür).
module.exports = {
  id: 'seans',
  title_tr: 'Takvim ve seans hazırlığı: ücret, son haftada evde olanlar, seans gündemi',
  device: 'desktop',
  data: { more: true },
  seed: 61,
  async prepare(h, s) {
    const p = s.page;
    await p.locator('[role="navigation"] [aria-label^="Takvim"]').filter({ visible: true }).first().click();
    await p.waitForTimeout(1800);
    await h.park(1180, 260);
  },
  async run(h, s) {
    const p = s.page;
    const vis = (t) => p.getByText(t, { exact: true }).filter({ visible: true });
    await h.sleep(500);
    h.beat('Takvim: haftanın seansları');
    h.poster();
    await h.hover(vis('Defne').first(), { ms: 1000, after: 500 });
    await h.click(vis('Mira').last(), { beat: 'Seansı aç: ücret, oda, aile gelecek', after: 1700 });
    await h.hover(vis('Kardeşine vurma').last(), { beat: 'Bak: son 7 günde evde olanlar', ms: 900, after: 900 });
    await h.hover(p.getByText(/^%\d+$/).filter({ visible: true }).nth(1), { ms: 800, after: 800 });
    await h.click(vis('+ Gündem').first(), { beat: 'Sor: soruyu seans gündemine ekle', after: 1300 });
    await h.click(vis('Seans notları').last(), { beat: 'Seans notları: yalnız uzman görür', after: 2000 });
  },
};
