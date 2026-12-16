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
    // 16 Aralık 2026: Bak'taki konular veriye göre değişir; ilk görünen konu
    const bak = (await h.has(vis('Kardeşine vurma').last())) ? vis('Kardeşine vurma').last() : p.getByText(/^(Kahvaltını (yap|bitir)|Yüzünü yıka|Rutin dışı adımlar)$/).filter({ visible: true }).first();
    await h.hover(bak, { beat: 'Bak: son günlerde evde olanlar', ms: 900, after: 900 });
    if (await h.has(p.getByText(/^%\d+$/).filter({ visible: true }).nth(1))) await h.hover(p.getByText(/^%\d+$/).filter({ visible: true }).nth(1), { ms: 800, after: 800 });
    if (await h.has(vis('+ Gündem').first())) await h.click(vis('+ Gündem').first(), { beat: 'Sor: soruyu seans gündemine ekle', after: 1300 });
    await h.click(vis('Seans notları').last(), { beat: 'Seans notları: yalnız uzman görür', after: 2000 });
  },
};
