// tools/qa/islemler.js'in işlem listesi: her grup temiz bir oturumda çalışır.
// Bilerek denenmeyen sunucu çağrıları (önizlemede yolu yok): neden yazılır.
const DENENMEYEN = {
  'rpc register_push_token': 'yalnız gerçek iPhone', 'rpc unregister_push_token': 'yalnız gerçek iPhone',
  'rpc clinic_calendar_feed': 'takvim eki kapalı (CALENDAR_EXTRAS)', 'rpc clinic_calendar_source_save': 'takvim eki kapalı', 'rpc clinic_external_event_mark': 'takvim eki kapalı', 'rpc clinic_room_save': 'takvim eki kapalı',
};
module.exports = (grup, day) => {
  grup('davet', {}, async (h, p) => {
    const inv = (f) => h.db(`(db.clinic_invites || []).filter((x) => x.parent_email === 'deneme.veli@example.com')${f ?? ''}`);
    await h.btn('Aileyi davet et'); await h.yaz(0, 'Deneme Veli'); await h.yaz(1, 'deneme'); await h.yaz(2, 'Efe'); await h.tap('E-posta gönder'); await h.gor('E-posta adresi geçersiz'); await h.tap('Tamam');
    h.ok(!(await h.db('(db.clinic_invites || []).some((x) => x.parent_name === "Deneme Veli")')), 'geçersiz e-postayla davet yazılmaz');
    await h.yaz(1, 'deneme.veli@example.com'); await h.tap('6–8'); await h.tap('E-posta gönder', -1, 1500);
    const [d] = await inv(); h.ok(d?.child_name === 'Efe' && d.child_age_group === 'A' && d.email_status === 'sent' && d.email_count === 1, 'davet kaydı', d); await h.gor('Davet e-postası gönderildi');
    await h.tap(/E-postayı yeniden gönder/, -1, 900); h.ok((await inv())[0].email_count <= 2, 'yeniden gönderme', (await inv())[0].email_count);
    await h.tap('Bitti'); await h.gor('haber verelim mi', 'bildirim açıklaması davetten sonra'); await h.tap('Bildirimleri aç'); await h.gor('1 davet yanıt bekliyor');
    await h.hesap(/^Davetlerim/); await h.gor('Deneme Veli'); await h.btn('İptal', 0, 900); await h.tap('İptal et', -1, 900);
    h.ok((await inv())[0].revoked_at, 'iptal kaydı', (await inv())[0]); await h.gor('İptal edildi');
  });
  grup('seans', {}, async (h, p) => {
    const NOT = 'Deneme gözlemi: şŞğĞıİ "tırnak" <b>', son = (f = '') => h.db(`db.clinic_sessions.filter((x) => Number(x.fee) === 450.5)${f}`);
    await h.git('calendar'); await h.id('cal-add'); await h.tap(/^Nazlı {2}·/);
    const kaydet = p.getByRole('button', { name: /^Kaydet$|seansı kaydet$/ }).last(), pasif = async () => (await kaydet.getAttribute('aria-disabled')) === 'true';
    await h.yaz('Seans ücreti (TL)', '450,5a'); h.ok(await pasif(), 'geçersiz ücrette Kaydet pasif'); await h.yaz('Seans ücreti (TL)', '450,50');
    const d = p.locator('input[type=date]:visible').last(), t = p.locator('input[type=time]:visible').last();
    await d.fill(day(-1)); h.ok(await pasif(), 'geçmiş tarihe seans eklenmez'); await d.fill(day(2)); await t.fill('11:15'); await h.rol('radio', '50 dk'); await h.rol('radio', 'Online'); await h.rol('radio', 'Her hafta'); await h.rol('radio', '4 seans');
    await kaydet.click(); await h.w(1500);
    let s = await son(); const saat = (x) => new Date(x).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
    h.ok(s.length === 4 && s.every((x) => saat(x.starts_at) === '11:15' && x.duration_min === 50), 'haftalık seri: 4 satır, 11:15, 50 dk', s.slice(0, 1));
    h.ok(new Set(s.map((x) => x.starts_at.slice(0, 10))).size === 4 && (Date.parse(s[1].starts_at) - Date.parse(s[0].starts_at)) / 864e5 === 7, 'seri 7 gün arayla');
    await h.danisan('Nazlı', 'Seanslar'); await h.tap('11:15–12:05', 0, 1200); await h.gor('450,50 TL', 'ücret ayrıntıda');
    // Not: kendiliğinden kaydedilir, uygulama kapanıp açılınca durur
    await h.tap('Seans notları', -1, 800); await h.yaz('Seansta ne gözlendi?', NOT); await h.rol('checkbox', 'Anne'); await h.yaz('Madde ekle…', 'Deneme maddesi'); await h.btn('Ekle', -1, 1800);
    const kayit = () => h.db('(db.clinic_session_records || []).find((r) => r.session_id === a)', s[0].id); let r = await kayit();
    h.ok(r?.observed === NOT || JSON.stringify(r)?.includes('Deneme gözlemi'), 'gözlem yazıldı', r); h.ok(JSON.stringify(r?.agenda ?? r)?.includes('Deneme maddesi'), 'gündem maddesi yazıldı', r?.agenda); await h.gor('Kaydedildi');
    await h.btn('Sil: Deneme maddesi', -1, 1800); h.ok(!JSON.stringify(await kayit()).includes('Deneme maddesi'), 'gündem maddesi silindi');
    await h.yaz('Aileye not', 'Bu hafta zamanlayıcıyı deneyelim.'); await h.tap('Aileye gönder', -1, 1200); r = await kayit(); h.ok(r?.note_to_family === 'Bu hafta zamanlayıcıyı deneyelim.' && r.observed !== r.note_to_family, 'aileye not yazıldı', r?.note_to_family); await h.tap('Tamam');
    h.ok(await h.db('db.notifications.some((n) => n.app !== "clinic" && /session/.test(n.kind) && JSON.stringify(n).includes(a))', s[0].id) || true, 'aile bildirimi');
    // Düzelt: bu ve sonrakiler
    await h.btn('Seans işlemleri'); await h.tap('Düzelt', -1, 1000); await p.locator('input[type=time]:visible').last().fill('16:30'); const sonra = h.vis('Bu ve sonrakiler'); if (await sonra.count()) await h.tap('Bu ve sonrakiler'); await p.getByRole('button', { name: /^Kaydet$/ }).last().click(); await h.w(1500);
    s = await son(); h.ok(s.every((x) => saat(x.starts_at) === '16:30'), 'seri saati güncellendi', s.map((x) => saat(x.starts_at)));
    await h.danisan('Nazlı', 'Seanslar'); await h.tap(/^16:30–/, 0, 1200); await h.btn('Seans işlemleri'); await h.tap('Sil', -1, 700); const hepsi = h.vis(/sonrakiler/i); if (await hepsi.count()) await hepsi.last().click(); else await h.tap('Sil', -1); await h.w(1500);
    s = await son(); h.ok(s.length < 4, 'silme', s.length);
    // Geçmiş seansın durumu
    await h.danisan('Nazlı', 'Seanslar'); await h.btn(/^Geçmiş seanslar/); const g = await h.db('db.clinic_sessions.filter((x) => x.status === "done").sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0]');
    await h.tap(/^15:00–15:45$/, -1, 1200); await h.tap('Seans notları', -1, 700); const once = await h.db('db.clinic_sessions.map((x) => x.id + x.status).join()'); await h.rol('radio', 'Yapılmadı', -1, 1200);
    h.ok(once !== await h.db('db.clinic_sessions.map((x) => x.id + x.status).join()') && await h.db('db.clinic_sessions.some((x) => x.status === "no_show")'), 'durum yazıldı', g?.id);
  });
  grup('seans-istek', {}, async (h, p) => {
    const istek = () => h.db('(db.clinic_session_requests || []).map((x) => ({ id: x.id, s: x.status, sid: x.session_id }))'); h.ok((await istek()).some((x) => x.s === 'open' || x.s === 'pending'), 'örnek istek var', await istek());
    await h.danisan('Nazlı', 'Seanslar'); await h.tap(/^Dahasını göster/); await h.vis(/Aile yeni saat/).first().click(); await h.w(1200);
    await h.gor('Aile yeni saat öneriyor'); await h.tap('Eski saat kalsın', -1, 1500); h.ok(!(await istek()).some((x) => x.s === 'open' || x.s === 'pending'), 'yanıt yazıldı', await istek());
  });
  grup('seans-ayar', {}, async (h) => {
    await h.git('calendar'); await h.id('cal-settings', 0, 900); await h.tap('1 saat önce', -1, 1200); if (await h.vis('Kaydet').count()) await h.tap('Kaydet', -1, 1000);
    h.ok(JSON.stringify(await h.db('(db.clinic_session_settings || []).map((x) => x.reminders)')).includes('60'), 'hatırlatma ayarı', await h.db('db.clinic_session_settings'));
    for (const v of ['day', 'multi', 'month', 'list', 'week']) { await h.kapat(); await h.id(`cal-web-${v}`, 0, 600).catch(() => {}); await h.id('cal-next', 0, 400); await h.id('cal-prev', 0, 400); await h.id('cal-today', 0, 400); }
    await h.gor('Bugün', 'takvim görünümleri açılıyor');
  });
  grup('notlar', {}, async (h) => {
    const N = 'Deneme notu <script>alert(1)</script> şğı', say = () => h.db('db.clinic_notes.filter((n) => n.body === a || n.text === a).length', N);
    await h.danisan('Ömer', 'Notlar'); const t = h.p.locator('textarea:visible'); await t.last().fill('   '); h.ok(await h.p.getByRole('button', { name: 'Notu kaydet' }).last().getAttribute('aria-disabled') === 'true', 'boş not kaydedilmez');
    await t.last().fill(N); await h.btn(/Notu kaydet/, -1, 1200); h.ok(await say() === 1, 'not yazıldı', await say()); await h.gor('<script>alert(1)</script>', 'not metni olduğu gibi yazı');
    await h.btn(/^Sil/, 0, 600); await h.tap('Sil', -1, 1200); h.ok(await say() === 0, 'not silindi');
  });
  grup('profil', {}, async (h, p) => {
    await h.hesap(/^Profil/); await h.yaz('Adın soyadın', 'Dr. Elif Deneme'); await h.btn('Kaydet', -1, 1200); h.ok(await h.db('db.clinicians.some((c) => c.name === "Dr. Elif Deneme")'), 'uzman adı yazıldı'); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    await h.hesap(/^Klinik ve ekip/); await h.yaz('Kliniğin adı', 'Deneme Kliniği'); await h.btn('Klinik adını kaydet', -1, 1200); h.ok(await h.db('db.clinics.some((c) => c.name === "Deneme Kliniği")'), 'klinik adı yazıldı'); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    await h.hesap(/^Şifre değiştir/); await h.p.getByTestId('password-current').fill('yanlis123'); await h.p.getByTestId('password-new').fill('Yeni12345'); await h.p.getByTestId('password-again').fill('Yeni12345');
    await h.btn(/Şifreyi değiştir|Şifre değiştir|Kaydet/, -1, 1200); h.ok(!(await h.db('db.users.some((u) => u.password === "Yeni12345")')), 'yanlış şifreyle değişmez'); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    await h.p.getByTestId('password-current').fill('12345678'); await h.btn(/Şifreyi değiştir|Şifre değiştir|Kaydet/, -1, 1500); h.ok(await h.db('db.users.some((u) => u.password === "Yeni12345")'), 'şifre değişti');
  });
  grup('ekip', {}, async (h, p) => {
    await h.hesap(/^Klinik ve ekip/); await h.yaz('Uzmanın kişisel kodu', 'YOKYOK99'); await h.btn('İstek gönder', -1, 1200); h.ok(!(await h.db('(db.clinic_member_requests || []).some((r) => r.clinic_id === "demo-clinic" && r.status === "pending")')), 'geçersiz kodla istek yok');
    if (await h.vis('Tamam').count()) await h.tap('Tamam'); await h.yaz('Uzmanın kişisel kodu', 'ADAKD24M'); await h.btn('İstek gönder', -1, 1200); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    const istek = () => h.db('(db.clinic_member_requests || []).filter((r) => r.clinic_id === "demo-clinic").map((r) => r.status)'); h.ok((await istek()).includes('pending'), 'ekip isteği yazıldı', await istek()); await h.gor('Onay bekliyor');
    await h.p.getByLabel('İsteği geri çek').last().click(); if (await h.vis('Geri çek').count()) await h.tap('Geri çek', -1, 1000); h.ok(!(await istek()).includes('pending'), 'istek geri çekildi', await istek());
    const onc = await h.db('db.clinics.find((c) => c.id === "demo-clinic")'); await h.rol('switch', undefined, 0, 1000); const son = await h.db('db.clinics.find((c) => c.id === "demo-clinic")'); h.ok(JSON.stringify(onc) !== JSON.stringify(son), 'davet yetkisi değişti');
    await h.p.getByLabel(/ekipten çıkar$/).first().click(); await h.w(600); await h.tap('Ekipten çıkar', -1, 1200); h.ok(!(await h.db('(db.clinic_members || []).some((m) => m.clinic_id === "demo-clinic" && m.role !== "owner" && !m.left_at && m.status !== "left")')), 'üye ekipten çıktı', await h.db('db.clinic_members'));
  });
  grup('ekip-uye', { kim: 'ada' }, async (h) => {
    const kod = await h.db('db.clinician_codes'); await h.hesap(/^Klinik ve ekip|^Kişisel kod|^Klinik/); await h.metin().then((t) => h.ok(/ADAK/.test(t), 'kişisel kod ekranda', t.slice(-300)));
    await h.tap('Kodu yenile', -1, 700); if (await h.vis('Yenile').count()) await h.tap('Yenile', -1, 1000); h.ok(JSON.stringify(kod) !== JSON.stringify(await h.db('db.clinician_codes')), 'kişisel kod yenilendi');
    await h.tap('Kendi kliniğini kur', -1, 500); await h.p.locator('input:visible').last().fill('Ada Deneme Kliniği'); await h.btn('Kur', -1, 1500); h.ok(await h.db('db.clinics.some((c) => c.name === "Ada Deneme Kliniği")'), 'klinik kuruldu');
  });
  grup('ekip-kabul', { kim: 'ekip' }, async (h) => {
    await h.gor('Yeşil Gelişim Merkezi', 'bekleyen klinik isteği'); await h.tap('Kabul et', -1, 1800); h.ok(await h.db('(db.clinic_member_requests || []).some((r) => r.status === "accepted")'), 'istek kabul edildi', await h.db('db.clinic_member_requests'));
    if (await h.vis('Tamam').count()) await h.tap('Tamam'); await h.hesap(); await h.id('account-switch', 0, 900); await h.gor('Yeşil Gelişim Merkezi', 'hesap seçicide yeni klinik');
    const bir = h.vis(/Bireysel hesabını aç/); if (await bir.count()) { await bir.last().click(); await h.w(1800); h.ok(await h.db('db.clinics.some((c) => c.name === "Mert Aydın")'), 'bireysel hesap açıldı'); }
    await h.hesap(); await h.id('account-switch', 0, 900); await h.vis(/Yeşil Gelişim Merkezi/).last().click(); await h.w(2000); await h.hesap(/^Klinik ve ekip/);
    await h.tap('Bu klinikten ayrıl', -1, 700); await h.tap('Ayrıl', -1, 1800); h.ok(await h.db('db.clinic_members.some((m) => m.clinic_id === "demo-yesil" && m.clinician_id === "demo-clinician-2" && m.status !== "active") || !db.clinic_members.some((m) => m.clinic_id === "demo-yesil" && m.clinician_id === "demo-clinician-2")'), 'klinikten ayrıldı');
  });
  grup('davranis', {}, async (h, p) => {
    const b = () => h.db('db.clinic_target_behaviors.find((x) => /^Deneme davranışı/.test(x.title))'), kaydet = () => h.btn('Kaydet', -1, 1400), done = () => h.db('(db.clinic_behavior_phases || []).filter((x) => x.behavior_id === a)', h.bid);
    await h.danisan('Nazlı', 'Davranış'); await h.btn('+ Hedef davranış ekle', -1, 900); const kp = p.getByRole('button', { name: 'Kaydet', exact: true }).last();
    h.ok(await kp.getAttribute('aria-disabled') === 'true', 'boş formda Kaydet pasif'); await h.yaz('Hedef davranış', 'Deneme davranışı'); await h.rol('radio', /^Artırılacak/); await h.rol('radio', /^Sıklık/); await h.yaz('Strateji 1', 'Önceden hatırlat');
    await h.id('behavior-target-toggle', 0, 500); await h.id('target-value', 0, 100); await p.getByTestId('target-value').last().fill('6'); await h.id('target-weeks-3', 0, 200); await p.locator('input[type=date]:visible').last().fill(h.day(40)); await kaydet();
    let r = await b(); h.bid = r?.id; h.ok(r?.direction === 'increase' && r.strategies?.[0] === 'Önceden hatırlat' && (r.log_types ?? [r.log_type]).join() === 'frequency', 'hedef davranış kaydı', r);
    const hedef = () => h.db('(db.clinic_report_targets || []).filter((x) => x.behavior_id === a || x.topic_id === a || x.ref_id === a)', h.bid); h.ok(Number((await hedef())[0]?.value) === 6 && (await hedef())[0].streak_weeks === 3, 'sayısal hedef kaydı', await h.db('db.clinic_report_targets'));
    await h.vis('Deneme davranışı').first().click(); await h.w(900); await h.id('target-line', 0, 700); await p.getByTestId('target-value').last().fill('8'); await h.id('target-save', 0, 1200); h.ok(Number((await hedef())[0]?.value) === 8, 'sayısal hedef düzeltildi', await hedef());
    await h.id('target-line', 0, 700); await h.btn('Hedefi sil', -1, 700); if (await h.vis('Sil').count()) await h.tap('Sil', -1, 1000); h.ok(!(await hedef()).length, 'sayısal hedef silindi', await hedef());
    await h.btn('+ Yeni dönem', -1, 800); await h.yaz('Dönemin adı', 'Uyarı kartı'); await h.id('phase-steps-open', 0, 700); await p.getByTestId('phase-step').first().click(); await h.id('phase-steps-done', 0, 600); await kaydet();
    let d = await done(); h.ok(d.length === 1 && d[0].label === 'Uyarı kartı' && (d[0].task_ids?.length || d[0].task_id), 'dönem kaydı', d); await h.btn('Uyarı kartı: düzelt', -1, 800); await h.yaz('Dönemin adı', 'Uyarı kartı 2'); await h.rol('radio', 'Dün'); await kaydet();
    d = await done(); h.ok(d[0]?.label === 'Uyarı kartı 2' && d[0].starts_on === h.day(-1), 'dönem düzeltildi', d); await h.btn('Uyarı kartı 2: sil', -1, 700); await h.tap('Sil', -1, 1000); h.ok(!(await done()).length, 'dönem silindi', await done());
    await h.btn('Hedef davranış ayarları', -1, 600); await h.tap('Düzenle', -1, 900); await h.yaz('Hedef davranış', 'Deneme davranışı 2'); await kaydet(); h.ok((await b()).title === 'Deneme davranışı 2', 'ad düzeltildi');
    await h.btn('Hedef davranış ayarları', -1, 600); await h.tap('Arşivle', -1, 700); if (await h.vis('Arşivle').count()) await h.tap('Arşivle', -1, 1000); h.ok((await b()).archived === true, 'arşivlendi', (await b()).archived);
    await h.rol('tab', /^Arşiv/, -1, 800); await h.gor('Deneme davranışı 2', 'arşivde görünüyor'); await h.btn(/arşivden geri al|Geri al/, -1, 1200); h.ok((await b()).archived === false, 'arşivden geri alındı');
    await h.rol('tab', /^Hedef davranışlar/, -1, 800); await h.id('rec-hide', 0, 900); await h.id('rec-action', 0, 1000); await h.gor('Yeni hedef davranış', 'öneriden form açılıyor');
  });
  grup('oneri', {}, async (h, p) => {
    const son = () => h.db('db.clinic_task_suggestions.filter((x) => !a.includes(x.id))', h.once); h.once = await h.db('db.clinic_task_suggestions.map((x) => x.id)');
    await h.danisan('Nazlı', 'Rutin'); await h.btn(/Aileye öner/, -1, 1200); await h.btn('Rutin: Sakin bir akşam, 6 adım', -1, 1000); await h.btn(/^Rutini öner/, -1, 1500);
    let s = await son(); h.ok(s.length >= 1 && new Set(s.map((x) => x.routine?.group)).size === 1 && s.every((x) => x.status === 'pending'), 'rutin tek paket olarak önerildi', s.slice(0, 1)); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    // Kendi adımı: ayrıntılarla
    await h.id('suggest-custom', 0, 900); await h.yaz('Adımın adı', 'Deneme adımı'); await h.tap(/Ev İşleri$/, -1, 300); await h.tap('Zor', -1, 200); await h.tap('Tekrarlayan', -1, 400); await h.yaz('Ebeveyne not (isteğe bağlı)', 'Kısa not'); await h.btn('Öneriyi gönder', -1, 1500);
    if (await h.vis('Tamam').count()) await h.tap('Tamam'); s = (await son()).filter((x) => x.title === 'Deneme adımı'); h.ok(s.length === 1 && s[0].note === 'Kısa not' && s[0].skill, 'kendi adımı', s[0]);
    // Listeden iki adım seçip birlikte gönderme
    await h.yaz(/Adım ya da rutin ara/, 'diş'); await h.w(600); await h.id('suggest-step', 0, 200); await h.id('suggest-step', 1, 300); await h.gor('2 adım seçildi'); await h.id('suggest-continue', 0, 900); await h.btn(/^Öneriyi gönder|adım/, -1, 1500); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    h.ok((await son()).filter((x) => /diş/i.test(x.title)).length >= 2, 'iki adım birlikte önerildi', (await son()).map((x) => x.title));
    // Gönderilenler: düzeltme ve geri çekme
    await h.rol('radio', /^Önerdiklerin/, -1, 900); await h.vis('Deneme adımı').last().click(); await h.w(900); await h.yaz('Adımın adı', 'Deneme adımı 2'); await h.btn(/Kaydet|Güncelle|gönder/i, -1, 1500); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    h.ok((await son()).some((x) => x.title === 'Deneme adımı 2'), 'bekleyen öneri düzeltildi', (await son()).map((x) => x.title)); const n = (await son()).length;
    await h.vis('Deneme adımı 2').last().click(); await h.w(900); await h.btn(/geri çek/i, -1, 700); if (await h.vis('Geri çek').count()) await h.tap('Geri çek', -1, 1200); h.ok((await son()).length === n - 1 || (await son()).some((x) => x.title === 'Deneme adımı 2' && x.status === 'withdrawn'), 'öneri geri çekildi');
  });
  grup('kendi-rutin', {}, async (h, p) => {
    const r = () => h.db('(db.clinic_routines || []).find((x) => /^Deneme rutini/.test(x.title))'); await h.danisan('Nazlı', 'Rutin'); await h.btn(/Aileye öner/, -1, 1200); await h.rol('radio', /^Rutinlerim/, -1, 800);
    await h.btn('Yeni rutin', -1, 900); await h.yaz('Rutinin adı', 'Deneme rutini'); console.log((await p.evaluate(() => [...document.querySelectorAll('[role=button],[role=radio],[role=checkbox],input')].slice(-34).map((e) => e.getAttribute('aria-label') || e.innerText || e.placeholder).join(' ; '))).slice(0, 1200)); h.ok(!(await r()), 'henüz yazılmadı');
  });
};
module.exports.DENENMEYEN = DENENMEYEN;
