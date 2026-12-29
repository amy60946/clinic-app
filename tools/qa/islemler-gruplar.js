// tools/qa/islemler.js'in işlem listesi: her grup temiz bir oturumda çalışır.
// Bilerek denenmeyen sunucu çağrıları (önizlemede yolu yok): neden yazılır.
const DENENMEYEN = {
  'rpc register_push_token': 'yalnız gerçek telefon', 'rpc unregister_push_token': 'yalnız gerçek telefon',
  'rpc clinic_session_record_save': 'eski sunucu yolu (clinic_session_record_patch yoksa)', 'rpc track_app_errors': 'bayrak app_errors; kayıt mantığı tests/errorLog.test.mjs, sunucuya yazma burada denenmez',
};
module.exports = (grup, day) => {
  grup('davet', {}, async (h, p) => {
    const inv = (f) => h.db(`(db.clinic_invites || []).filter((x) => x.parent_email === 'deneme.veli@example.com')${f ?? ''}`);
    await h.btn('Aileyi davet et'); await h.yaz(0, 'Deneme Veli'); await h.yaz(1, 'deneme'); await h.yaz(2, 'Efe'); await h.tap('E-posta gönder'); await h.gor('E-posta adresi geçersiz'); await h.tap('Tamam');
    h.ok(!(await h.db('(db.clinic_invites || []).some((x) => x.parent_name === "Deneme Veli")')), 'geçersiz e-postayla davet yazılmaz');
    await h.yaz(1, 'deneme.veli@example.com'); await h.tap('6–8'); await h.tap('E-posta gönder', -1, 1500);
    const [d] = await inv(); h.ok(d?.child_name === 'Efe' && d.child_age_group === 'A' && d.email_status === 'sent' && d.email_count === 1, 'davet kaydı', d); await h.gor('Davet e-postası gönderildi');
    await h.tap(/E-postayı yeniden gönder/, -1, 900); h.ok((await inv())[0].email_count <= 2, 'yeniden gönderme', (await inv())[0].email_count);
    await h.tap('Bitti'); await h.gor('1 davet yanıt bekliyor');
    await h.hesap(/^Davetlerim/); await h.gor('Deneme Veli');
    // listedeki "Yeniden gönder" e-postayı gerçekten gönderir; bir dakika dolmadıysa nedenini söyler, "gönderildi" demez
    const kac = async () => (await inv())[0].email_count; const once = await kac();
    await h.btn('Yeniden gönder', 0, 1200); await h.gor('Aynı davete bir dakika içinde yeniden e-posta gönderilemez.'); h.ok(await kac() === once, 'bir dakika dolmadan gitmez', await kac()); await h.tap('Bitti');
    await p.evaluate(() => { const n = Date.now; window.__saat = n; Date.now = () => n() + 120e3; });   // iki dakika sonrası
    await h.btn('Yeniden gönder', 0, 1200); await h.gor('Davet e-postası yeniden gönderildi'); h.ok(await kac() === once + 1, 'yeniden gönderme kaydı', await kac()); await h.tap('Bitti'); await p.evaluate(() => { Date.now = window.__saat; });
    await h.btn('İptal', 0, 900); await h.tap('İptal et', -1, 900);
    h.ok((await inv())[0].revoked_at, 'iptal kaydı', (await inv())[0]); await h.gor('İptal edildi');
  });
  grup('seans', {}, async (h, p) => {
    const NOT = 'Deneme gözlemi: şŞğĞıİ "tırnak" <b>', son = (f = '') => h.db(`db.clinic_sessions.filter((x) => Number(x.fee) === 450.5)${f}`);
    await h.git('calendar'); await h.id('cal-add');
    const kaydet = p.getByRole('button', { name: /^Kaydet$|seansı kaydet$/ }).last(), pasif = async () => (await kaydet.getAttribute('aria-disabled')) === 'true';
    h.ok(await pasif(), 'danışan seçilmeden seans kaydedilmez (yanlış aileye randevu gitmesin)');
    // Blok seçip vazgeçince "Diğer" türü danışana taşınmaz
    await h.tap(/^Danışansız blok/); h.ok(await pasif(), 'başlıksız blok kaydedilmez'); await h.btn(/Değiştir$/); await h.tap(/^Nazlı {2}·/);
    h.ok((await p.getByRole('radio', { name: 'Bireysel seans' }).last().getAttribute('aria-checked')) === 'true', 'bloktan danışana dönünce tür Bireysel seans');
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
    h.ok(await h.db('db.notifications.some((n) => n.kind === "session_note" && JSON.stringify(n).includes(a))', s[0].id), 'aileye not bildirimi yazıldı');
    // Düzelt: bu ve sonrakiler
    await h.btn('Seans işlemleri'); await h.tap('Düzelt', -1, 1000); await p.locator('input[type=time]:visible').last().fill('16:30'); await p.getByRole('button', { name: /^Kaydet$/ }).last().click(); await h.w(700); await h.tap('Bu ve sonrakiler', -1, 1500);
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
    await h.danisan('Nazlı', 'Ev Rutinleri'); await h.gor('Aile yeni saat öneriyor', 'üst şerit saat önerisini söylüyor'); await h.tap('Aile yeni saat öneriyor', 0, 1200);
    const sira = await h.db('db.clinic_sessions.filter((x) => x.status === "planned" && x.link_id && x.starts_at > new Date().toISOString()).sort((x, y) => x.starts_at.localeCompare(y.starts_at)).findIndex((x) => (db.clinic_session_requests || []).some((r) => r.session_id === x.id))');
    const satir = h.vis(/^Aile yeni saat öneriyor$/); h.ok(await satir.count() >= 1, 'seans listesinde öneri satırda yazıyor, "Dahasını göster"e dokunmadan', await satir.count());
    h.ok(!(await h.vis('Aile gelecek').count()), 'öneri açıkken satırda eski yanıt ("Aile gelecek") yazmıyor');
    if (await h.vis(/^Dahasını göster/).count()) await h.tap(/^Dahasını göster/); await h.tap(/^15:00–15:45$/, sira, 1200);
    await h.gor('Aile yeni saat öneriyor'); await h.tap('Eski saat kalsın', -1, 1500); h.ok(!(await istek()).some((x) => x.s === 'open' || x.s === 'pending'), 'yanıt yazıldı', await istek());
  });
  // Sunucu kuralları (ortak proposed/20261228171000): seçilen bölümün dışındaki saat kabul değil öneridir; notu olan geçmiş seans silinmez
  grup('seans-kural', {}, async (h, p) => {
    await h.danisan('Nazlı', 'Ev Rutinleri'); await h.tap('Aile yeni saat öneriyor', 0, 1200);
    const sira = await h.db('db.clinic_sessions.filter((x) => x.status === "planned" && x.link_id && x.starts_at > new Date().toISOString()).sort((x, y) => x.starts_at.localeCompare(y.starts_at)).findIndex((x) => (db.clinic_session_requests || []).some((r) => r.session_id === x.id))');
    if (await h.vis(/^Dahasını göster/).count()) await h.tap(/^Dahasını göster/); await h.tap(/^15:00–15:45$/, sira, 1200);
    await h.tap(/Öğleden sonra$/, -1, 600); await p.locator('input[type=time]:visible').last().fill('09:30'); await h.btn(/^Kabul et/, -1, 1200);
    await h.gor('Bu saat ailenin seçtiği zamanın dışında', 'bölüm dışı saat ailenin yanıtını bekler'); await h.tap('Tamam');
    h.ok(await h.db('db.clinic_session_requests.some((x) => x.status === "rescheduled") && db.clinic_sessions.some((x) => x.status === "planned" && x.family_response == null && x.starts_at.includes("T06:30"))'), 'kayıt: saat değişikliği, aile yanıtı boş');

    const dun = await h.db('(() => { const s = db.clinic_sessions.filter((x) => x.status === "done" && x.link_id).sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0]; return s.id; })()');
    await h.dbYaz('db.clinic_sessions.find((x) => x.id === a).status = "planned"; if (!db.clinic_session_records.some((r) => r.session_id === a)) db.clinic_session_records.push({ session_id: a, observed: "x" });', dun);
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Seanslar'); await h.btn(/^Geçmiş seanslar/); await h.tap(/^15:00–15:45$/, -1, 1200);
    await h.btn('Seans işlemleri', -1, 700); await h.gor('Danışanı aç'); h.ok(!(await h.vis(/^Sil$/).count()), 'notu olan geçmiş seansta Sil yok');
  });
  // Çalınamayan ses kaydı söylenir ve yeniden denenir
  grup('ses', {}, async (h, p) => {
    const yol = await h.db('db.abc_events.find((e) => e.audio_path).audio_path'), saglam = await h.db('db.blobs[a]', yol);
    await h.dbYaz('db.blobs[a] = "data:audio/wav;base64,AAAA"', yol); await p.reload(); await h.w(2500);
    await h.danisan('Nazlı', 'Davranış'); await h.tap(/^Diğer olaylar/, -1, 1500); await h.gor('Ses kaydı açılamadı.', 'bozuk ses kaydı söylenir');
    await h.dbYaz('db.blobs[a[0]] = a[1]', [yol, saglam]); await h.btn('Yeniden dene', -1, 1500); h.ok(await p.getByRole('button', { name: 'Ses kaydını dinle' }).count() >= 1, 'yeniden denenince dinleme düğmesi gelir');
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
  // Bir davranışta birden çok kayıt türü: form → kayıt → ebeveyn önizlemesi → olay tablosu → rapor (ortak rapor.md §2.3)
  grup('kayit-turleri', { flags: { behavior_log_types: true } }, async (h, p) => {
    const b = () => h.db('db.clinic_target_behaviors.find((x) => x.title === "Çok türlü")'), secili = (ad) => p.getByRole('checkbox', { name: ad }).last().getAttribute('aria-checked');
    await h.danisan('Nazlı', 'Davranış'); if (await p.getByTestId('fab').filter({ visible: true }).count()) await h.id('fab', 0, 900); else await h.btn('+ Hedef davranış ekle', -1, 900); await h.yaz('Hedef davranış', 'Çok türlü'); await h.rol('radio', /^Azaltılacak/);
    if (await secili(/^ABC/) !== 'true') await h.rol('checkbox', /^ABC/); if (await secili(/^Sıklık/) === 'true') await h.rol('checkbox', /^Sıklık/);
    await h.rol('checkbox', /^ABC/); h.ok(await secili(/^ABC/) === 'true', 'son tür kaldırılamaz'); await h.btn('Kaydet', -1, 1400);
    let r = await b(); h.ok(r?.log_types?.join() === 'abc', 'yalnız ABC kaydı', r?.log_types);
    await p.evaluate(([id, gun]) => { const k = 'pofi-onizleme-v4', db = JSON.parse(localStorage.getItem(k)), t = db.clinic_target_behaviors.find((x) => x.id === id), o = db.behavior_incidents.find((x) => x.link_id === t.link_id);
      t.started_at = t.created_at = `${gun[0]}T08:00:00Z`;
      gun.forEach((d, i) => db.behavior_incidents.push({ ...o, id: `tur-${i}`, behavior_id: id, behavior_title: t.title, other_behavior: null, log_type: 'abc', log_types: ['abc'], occurred_at: `${d}T09:00:00Z`, created_at: `${d}T09:05:00Z`, count: null, duration_min: null, antecedent: 'Oyun bitti', consequence: 'Mola verildi' }));
      localStorage.setItem(k, JSON.stringify(db)); }, [r.id, Array.from({ length: 10 }, (_, i) => h.day(-65 + i * 7))]);
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.vis('Çok türlü').first().click(); await h.w(900);
    await h.btn('Hedef davranış ayarları', -1, 600); await h.tap('Düzenle', -1, 900); await h.rol('checkbox', /^Süre/); await h.rol('checkbox', /^Sıklık/); await h.rol('checkbox', /^Sıklık/); await h.btn('Kaydet', -1, 1400);
    r = await b(); h.ok(r.log_types.join() === 'abc,duration', 'süre eklendi', r.log_types);
    await p.evaluate(([id, d]) => { const k = 'pofi-onizleme-v4', db = JSON.parse(localStorage.getItem(k)), o = db.behavior_incidents.find((x) => x.id === 'tur-0');
      db.behavior_incidents.push({ ...o, id: 'tur-sure', behavior_id: id, log_types: ['abc', 'duration'], occurred_at: `${d}T10:00:00Z`, created_at: `${d}T10:05:00Z`, duration_min: 7 }); localStorage.setItem(k, JSON.stringify(db)); }, [r.id, h.day(-1)]);
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.vis('Çok türlü').first().click(); await h.w(900);
    await h.gor(/7 dk/, 'olayda süre'); await h.gor(/Oyun bitti/, 'olayda öncesi'); await h.gor(/Mola verildi/, 'olayda sonrası'); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-olay.png` });
    if (await h.vis('Kapat').count()) await h.tap('Kapat', -1, 700); else await p.keyboard.press('Escape');
    // Ebeveyn önizlemesi seçili türlerin hepsini sorar; süre yazılmadan ilerlenmez
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.tap(/Ebeveyn deneyimini önizle/, -1, 900); await h.tap(/davranış olayını bildir/, -1, 700); await h.tap('Çok türlü', -1, 700);
    if (await h.vis('İleri').count()) await h.tap('İleri', -1, 700); const on = await h.metin(); h.ok(/dakika|sürdü|Süre/i.test(on.slice(-900)) && /önce/i.test(on.slice(-900)) && /sonra/i.test(on.slice(-900)), 'önizleme önce, sonra ve süreyi sorar', on.slice(-500));
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-onizleme.png` });
    // Leikki'deki sıra (akislar.md 27.3): sayı, süre, önce / sonra; sayı birden büyükse süre tek olay için sorulur
    await h.dbYaz("db.clinic_target_behaviors.find((x) => x.id === a).log_types = ['frequency', 'abc', 'duration']", r.id); await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.tap(/Ebeveyn deneyimini önizle/, -1, 900); await h.tap(/davranış olayını bildir/, -1, 700); await h.tap('Çok türlü', -1, 700);
    if (await h.vis('İleri').count()) await h.tap('İleri', -1, 700); let m = await h.metin(); const yer = ['Kaç kez oldu?', 'Ne kadar sürdü? (dakika)', 'Bu olaydan önce ne oldu?', 'Bu olaydan sonra ne oldu?'].map((t) => m.lastIndexOf(t)); h.ok(yer.every((y, k) => y > (k ? yer[k - 1] : 0)), 'önizleme sırası sayı, süre, önce, sonra', yer);
    await h.yaz('Kaç kez oldu?', '3'); await h.gor('Her biri yaklaşık kaç dakika sürdü?', 'sayı birden büyükse süre tek olay için'); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-onizleme3.png` });
    await h.dbYaz("db.clinic_target_behaviors.find((x) => x.id === a).log_types = ['abc', 'duration']", r.id);
    // Süreyle yazılmış sayısal hedef, ana değer olay sayısına geçince sessizce kaybolmaz
    await h.dbYaz(`const t = db.clinic_target_behaviors.find((x) => x.id === a[0]); (db.clinic_report_targets ||= []).push({ id: 'tur-hedef', link_id: t.link_id, behavior_id: t.id, routine_id: null, task_id: null, measure: 'duration', bound: 'max', value: 5, streak_weeks: 3, review_on: a[1], created_at: new Date().toISOString() });`, [r.id, h.day(40)]);
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.vis('Çok türlü').first().click(); await h.w(900); await h.gor(/Hedefi yenileyin/, 'eski ölçümlü hedef "yenileyin" der');
    await p.reload(); await h.w(2500); await h.danisan('Nazlı'); if (!(await h.vis('Rapor').count())) await h.tap('Gelişim', -1, 1000); await h.tap('Rapor', -1, 1200); await h.id('report-week-12', 0, 1500);
    if (process.env.FOTO) { await h.vis('Çok türlü').last().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.FOTO}-rapor.png` }); }
    const say = await p.evaluate(() => document.body.innerText); h.ok(/Çok türlü/.test(say), 'raporda davranış'); h.ok(/Çok türlü\n[\s\S]{0,220}Haftalık olay sayısı/.test(say), 'rapor olay sayısıyla sürüyor', say.slice(say.indexOf('Çok türlü'), say.indexOf('Çok türlü') + 300));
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
    await h.rol('tab', /^Arşiv/, -1, 800); await h.gor('Deneme davranışı 2', 'arşivde görünüyor'); await h.tap('Deneme davranışı 2', 0, 700); await h.btn(/^Deneme davranışı 2: arşivden geri al/, -1, 1200); h.ok((await b()).archived === false, 'arşivden geri alındı');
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
    await h.yaz(/Adım ya da rutin ara/, 'diş'); await h.w(600); await h.id('suggest-step', 0, 200); await h.id('suggest-step', 1, 300); await h.gor('2 adım seçildi'); await h.id('suggest-continue', 0, 900); await h.btn(/^Önerileri gönder/, -1, 1500); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    h.ok((await son()).filter((x) => /diş/i.test(x.title)).length >= 2, 'iki adım birlikte önerildi', (await son()).map((x) => x.title));
    // Gönderilenler: düzeltme ve geri çekme
    await h.rol('radio', /^Önerdiklerin/, -1, 900); await h.vis('Deneme adımı').last().click(); await h.w(900); await h.yaz('Adımın adı', 'Deneme adımı 2'); await h.btn(/Kaydet|Güncelle|gönder/i, -1, 1500); if (await h.vis('Tamam').count()) await h.tap('Tamam');
    h.ok((await son()).some((x) => x.title === 'Deneme adımı 2'), 'bekleyen öneri düzeltildi', (await son()).map((x) => x.title)); const n = (await son()).length;
    await h.vis('Deneme adımı 2').last().click(); await h.w(900); await h.btn(/geri çek/i, -1, 700); if (await h.vis('Geri çek').count()) await h.tap('Geri çek', -1, 1200); h.ok((await son()).length === n - 1 || (await son()).some((x) => x.title === 'Deneme adımı 2' && x.status === 'withdrawn'), 'öneri geri çekildi');
  });
  grup('kendi-rutin', {}, async (h, p) => {
    const r = () => h.db('(db.clinic_routines || []).find((x) => /^Deneme rutini/.test(x.title))'); await h.danisan('Nazlı', 'Rutin'); await h.btn(/Aileye öner/, -1, 1200); await h.rol('radio', /^Rutinlerim/, -1, 800);
    await h.btn('Yeni rutin', -1, 900); await h.yaz('Rutinin adı', 'Deneme rutini'); h.ok(!(await r()), 'kaydetmeden yazılmaz');
    await h.yaz(/Adım ara/, 'diş'); await h.w(500); await h.btn(/[Dd]iş/, 0, 500); await h.btn(/^(Rutini kaydet|Kaydet)/, -1, 1500); const x = await r(); h.ok(x && JSON.stringify(x).includes('iş'), 'rutin yazıldı', x && Object.keys(x)); await h.gor('Deneme rutini', 'listede görünüyor');
    await h.btn(/^Deneme rutini rutinini düzenle/, -1, 900); await h.yaz('Rutinin adı', 'Deneme rutini iki'); await h.btn(/^(Rutini kaydet|Kaydet)/, -1, 1500); h.ok((await r())?.title === 'Deneme rutini iki', 'rutin düzeltildi', (await r())?.title);
    await h.btn(/^Deneme rutini iki rutinini düzenle/, -1, 900); await h.tap(/^(Rutini sil|Sil)$/, -1, 800); if (await r()) { h.ok(true, 'silmeden önce sorar'); await h.tap(/^(Sil|Rutini sil)$/, -1, 1300); } h.ok(!(await r()), 'rutin silindi');
  });
  grup('cikis', {}, async (h, p) => {
    await h.hesap(); await h.tap('Çıkış yap', -1, 900); if (await h.vis('Çıkış yap').count() && !(await h.vis('Giriş yap').count())) await h.tap('Çıkış yap', -1, 1200);
    await h.gor('Uzman girişi', 'çıkınca giriş ekranı'); h.ok(!(await h.db('db.sessions.clinic')), 'oturum silindi'); h.ok(!/Nazlı/.test(await h.metin()), 'çıkınca danışan adı ekranda kalmaz');
    await p.reload(); await h.w(1800); await h.gor('Uzman girişi', 'yeniden açınca da giriş ekranı');
  });
  // Koddan çıkan özelliklerin ve öteki eski bildirimlerin satırına dokununca: çökme ve boş sayfa yok
  grup('eski-bildirim', { once: `const u = db.users.find((x) => x.email === 'uzman@clinicapp.app'), l = db.clinic_links.find((x) => x.clinic_id && x.status === 'active'); let i = 0;
    for (const kind of ['training_activity', 'verification_approved', 'verification_rejected', 'abc_event', 'suggestion_decided', 'behavior_incident', 'invite_claimed', 'bilinmeyen_tur'])
      db.notifications.push({ id: 'eski-' + kind, user_id: u.id, app: 'clinic', kind, title: 'Eski ' + kind, body: 'deneme', child_id: l.child_id, clinic_id: l.clinic_id, ref: null, data: { link_id: l.id, child_id: l.child_id }, created_at: new Date(Date.now() - ++i * 1000).toISOString(), read_at: null });` }, async (h, p) => {
    for (const kind of ['training_activity', 'verification_approved', 'verification_rejected', 'abc_event', 'suggestion_decided', 'behavior_incident', 'invite_claimed', 'bilinmeyen_tur']) {
      await h.git('clients'); await h.btn(/^Bildirimler/, 0, 900); const satir = h.vis('Eski ' + kind); if (!h.ok(await satir.count(), `${kind}: listede`)) { await h.kapat(); continue; }
      await satir.first().click(); await h.w(1600); const m = await h.metin(); h.ok(m.length > 200 && !/Bir sorun oluştu|undefined|\[object/.test(m), `${kind}: dolu bir ekran açıldı`, m.slice(0, 160)); await h.kapat();
    }
  });
  grup('bildirim-sil', {}, async (h, p) => {
    const n = () => h.db('db.notifications.filter((x) => x.app === "clinic").length'); await h.btn(/^Bildirimler/, 0, 900); const a = await n(); const r = h.vis(/davranış kaydı|bildirdi|paylaştı/i).last(); const k = await r.boundingBox(); await p.mouse.move(k.x + 20, k.y + 5); await p.mouse.down(); await h.w(900); await p.mouse.up(); await h.w(900); h.ok((await n()) === a - 1, 'uzun basınca bir bildirim silindi', [a, await n()]);
  });
  grup('erisim', {}, async (h, p) => {
    const say = (t) => h.db(`(db.${t} || []).length`); await h.danisan('Nazlı', 'Danışan Bilgileri'); const once = await say('clinic_link_access');
    await h.tap('Ekip erişimini yönet', -1, 900); await h.rol('switch', /bu danışanı görsün/, 0, 1000); h.ok((await say('clinic_link_access')) !== once, 'erişim yazıldı', [once, await say('clinic_link_access')]);
    const sorumlu = await h.db('JSON.stringify(db.clinic_links.map((x) => x.responsible_id ?? x.clinician_id ?? null))'); h.ok(await p.getByRole('button', { name: 'Sorumlu yap' }).count(), 'Sorumlu yap düğmesi var'); { await h.btn('Sorumlu yap', 0, 700); await h.gor('sorumlu olsun mu?', 'sorumlu yapmadan önce sorar'); await h.tap('Sorumlu yap', -1, 1200); h.ok(sorumlu !== await h.db('JSON.stringify(db.clinic_links.map((x) => x.responsible_id ?? x.clinician_id ?? null))'), 'sorumlu değişti', sorumlu); }
    await h.btn('Kapat', -1, 800); await h.danisan('Nazlı', 'Danışan Bilgileri'); await h.tap('Paylaşımı sonlandır', -1, 800); await h.gor('için erişimin hemen biter'); await h.tap('Vazgeç', -1, 600); const l = () => h.db('db.clinic_links.filter((x) => x.status === "active").length'); const n = await l();
    await h.tap('Paylaşımı sonlandır', -1, 800); await h.tap('Sonlandır', -1, 1800); h.ok((await l()) === n - 1, 'paylaşım bitti', [n, await l()]); await h.git('clients'); h.ok(!/Nazlı/.test(await h.metin()), 'danışan listeden çıktı');
  });
  grup('rapor', {}, async (h, p) => {
    const son = () => h.db('(db.clinic_shared_reports || []).length'); const a = await son();
    await h.danisan('Nazlı', 'Rapor'); await h.w(1800); await h.yaz(/Uzmanınızın notu|Aileye not/, 'Bu ay sabah rutini oturdu.'); const yorum = h.p.getByLabel(/^Uzman yorumu/).filter({ visible: true }); h.ok(await yorum.count(), 'uzman yorumu alanı'); if (await yorum.count()) await yorum.last().fill('GIZLI-YORUM yalnız baskıda'); await h.btn(/^Aileye gönder/, -1, 900); h.ok((await son()) === a, 'onaydan önce gönderilmez');
    await h.btn('Gönder', -1, 2000); h.ok((await son()) === a + 1, 'tek rapor kaydı', [a, await son()]); h.ok(await h.db('JSON.stringify(db.clinic_shared_reports.slice(-1)[0]).includes("sabah rutini oturdu")'), 'aileye not raporla gitti'); h.ok(!(await h.db('JSON.stringify([db.clinic_shared_reports, db.notifications]).includes("GIZLI-YORUM")')), 'uzman yorumu aileye gitmez'); await h.gor(/Gönderilen raporlar/, 'gönderilenler listesi');
  });
  grup('yasal', {}, async (h, p) => {
    const say = () => h.db('(db.kvkk_requests || []).length'); const n = await say(); await h.hesap(/^Yasal ve gizlilik/); await h.gor('KVKK'); const tur = p.getByRole('radio').filter({ visible: true }); if (!(await tur.count()) && await h.vis(/KVKK başvurusu|Başvuru yap/).count()) await h.tap(/KVKK başvurusu|Başvuru yap/, -1, 900);
    h.ok(await tur.count(), 'başvuru türleri'); await tur.first().click(); await h.w(400); const alan = p.locator('textarea:visible'); if (await alan.count()) await alan.last().fill('Hesabımdaki bilgilerin listesini istiyorum.');
    await h.btn(/^Başvuruyu gönder/, -1, 1500); h.ok((await say()) === n + 1, 'başvuru yazıldı', [n, await say()]);
  });
  grup('kayit', { kim: null }, async (h, p) => {
    const u = () => h.db('db.users.find((x) => x.email === "yeni.uzman@example.com")'); await h.tap(/Kayıt ol/, -1, 900); await h.yaz(/^Adın soyadın/, 'Deneme Uzman'); await h.yaz(/^Unvanın/, 'Psikolog'); await h.yaz('E-posta', 'yeni.uzman@example.com'); await h.yaz(/^Şifre/, 'Deneme1234');
    const onay = p.getByRole('checkbox').filter({ visible: true }); if (await onay.count()) { h.ok(!(await onay.first().isChecked()), 'sözleşme kutusu önceden işaretli değil'); await h.btn('Kayıt ol', -1, 600).catch(() => {}); h.ok(!(await u()), 'onay verilmeden hesap açılmaz'); await onay.first().click(); await h.w(300); }
    await h.btn('Kayıt ol', -1, 2500); if (await h.vis('Tamam').count()) await h.tap('Tamam', -1, 1200); h.ok(await u(), 'hesap açıldı');
    if (!(await h.db('db.sessions.clinic'))) { const l = p.locator('input:visible'); await l.nth(0).fill('yeni.uzman@example.com'); await l.nth(1).fill('Deneme1234'); await h.btn('Giriş yap', -1, 2500); }
    const m = await h.metin(); h.ok(/Geç|İleri/.test(m), 'karşılama anketi açıldı', m.slice(0, 200)); for (let n = 0; n < 6 && await h.vis('Geç').count(); n++) await h.tap('Geç', -1, 700);
    const x = await h.db('(() => { const u = db.users.find((k) => k.email === "yeni.uzman@example.com"); return db.clinician_surveys.find((k) => k.clinician_id === u.id); })()'); h.ok(x && x.skipped === true && !x.profession, 'anket "geçti" diye yazıldı', x);
    await h.tap('Panele geç', -1, 1800); if (await h.vis('Kapat').count()) await h.kapat(); await h.git('clients'); const son = await h.metin(); h.ok(!/Nazlı|Mert Aydın/.test(son) && /davet et/i.test(son), 'yeni hesabın paneli boş, başka uzmanın danışanı yok', son.slice(0, 260));
  });
  grup('bildirim-ayar', { flags: { nudges_server_clinic: true }, once: `const u = db.users.find((x) => x.email === 'uzman@clinicapp.app'); localStorage.setItem('demo.marketing', '1');` }, async (h, p) => {
    const tercih = () => h.db('JSON.stringify(db.clinician_notification_prefs || db.notification_prefs || null)'); const a = await tercih(); await h.hesap(/^Bildirimler/); await h.w(700); await h.gor('Hatırlatmalar ve ipuçları');
    await h.rol('switch', undefined, 0, 1200); const b = await tercih(); h.ok(a !== b, 'hatırlatma tercihi sunucuya yazıldı', [a, b]); await p.reload(); await h.w(2500); await h.hesap(/^Bildirimler/); await h.w(900);
    h.ok(!(await p.getByRole('switch').filter({ visible: true }).first().isChecked()), 'yeniden açınca kapalı kalıyor');
    await h.rol('switch', undefined, 0, 1200); h.ok(JSON.stringify(await tercih()) !== JSON.stringify(b), 'geri açılınca yeniden yazıldı', await tercih());
    const izin = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('demo.marketing.')).map((k) => localStorage.getItem(k)).join()); const once = await izin(); const n = await p.getByRole('switch').filter({ visible: true }).count(); h.ok(n === 2, 'tanıtım e-postası izni ayrı anahtar', n);
    if (n === 2) { h.ok(!(await p.getByRole('switch').filter({ visible: true }).last().isChecked()), 'tanıtım izni kapalı başlar'); await h.rol('switch', undefined, -1, 1200); h.ok((await izin()) === '1' && once !== '1', 'tanıtım izni yazıldı', [once, await izin()]); await h.rol('switch', undefined, -1, 1200); h.ok((await izin()) === '0', 'tanıtım izni geri alındı', await izin()); }
  });
  grup('google-kayit', { kim: null }, async (h, p) => {
    const say = () => h.db('[db.users.length, db.clinicians.length].join()'); const a = await say(); await h.btn(/Google ile devam et/, -1, 2500); const m = await h.metin(); h.ok(/Hesabımı aç/.test(m), 'yeni kişide hesap tamamlama ekranı', m.slice(0, 260)); h.ok((await h.db('db.clinicians.length')) === +a.split(',')[1], 'tamamlanmadan uzman hesabı açılmaz');
    await h.yaz(/^Adın soyadın/, 'Google Uzmanı'); await h.yaz(/^Unvanın/, 'Psikolog'); const o = p.getByRole('checkbox').filter({ visible: true }); if (await o.count()) await o.first().click(); await h.btn('Hesabımı aç', -1, 2500); h.ok(await h.db('db.clinicians.some((x) => x.full_name === "Google Uzmanı" || x.name === "Google Uzmanı")'), 'uzman hesabı açıldı');
  });
  grup('google-vazgec', { kim: null }, async (h, p) => {
    const a = await h.db('db.clinicians.length'); await h.btn(/Google ile devam et/, -1, 2500); await h.btn('Geri', 0, 1500); if (await h.vis(/^(Vazgeç|Evet, vazgeç|Çık)$/).count()) await h.vis(/^(Evet, vazgeç|Çık|Vazgeç)$/).last().click(); await h.w(1200);
    h.ok((await h.db('db.clinicians.length')) === a && !(await h.db('db.sessions.clinic')), 'vazgeçince hesap ve oturum kalmaz', [a, await h.db('db.clinicians.length'), await h.db('db.sessions.clinic')]); await h.gor(/Uzman girişi|Giriş yap/, 'giriş ekranına döndü');
  });
  grup('hesap-sil', { kim: 'ada' }, async (h, p) => {
    const var_ = () => h.db('db.users.some((x) => x.email === "ada@clinicapp.app")'); await h.hesap(); await h.tap('Hesabı sil', -1, 900); await h.tap('Devam et', -1, 900);
    await h.yaz('Şifre', 'yanlis123'); await h.tap('Hesabı sil', -1, 1500); await h.gor('Şifre yanlış'); h.ok(await var_(), 'yanlış şifreyle silinmez');
    if (await h.vis('Tamam').count()) await h.tap('Tamam'); await h.yaz('Şifre', '12345678'); await h.tap('Hesabı sil', -1, 2500); h.ok(!(await var_()), 'hesap silindi'); await h.gor(/Uzman girişi|Giriş yap/, 'silince giriş ekranı');
  });
  // Klinik sahibi hesabını silince klinik en eski üyeye geçer; üye girince paneli açılır ve sahip olur
  grup('sahip-sil', {}, async (h, p) => {
    await h.hesap(); await h.tap('Hesabı sil', -1, 900); await h.gor('sahiplik ekibin en eski üyesine geçer'); await h.tap('Devam et', -1, 900);
    await h.yaz('Şifre', '12345678'); await h.tap('Hesabı sil', -1, 2500);
    await p.locator('input').nth(0).fill('ekip@clinicapp.app'); await p.locator('input').nth(1).fill('12345678'); await p.keyboard.press('Enter'); await h.w(3500);
    h.ok(!(await h.metin()).includes('Yüklenemedi'), 'üyenin paneli açılır'); await h.hesap(/^Klinik ve ekip/); await h.gor(/Sahip/, 'üye artık sahip');
  });
  // Açılışta liste okunamazsa kullanıcı çıkmaza girmez
  grup('acilis-hata', { kim: null }, async (h, p) => {
    const gir = async () => { await p.locator('input').nth(0).fill('uzman@clinicapp.app'); await p.locator('input').nth(1).fill('12345678'); };
    await gir(); await p.evaluate(() => { window.__fail = ['clinician_me']; }); await p.keyboard.press('Enter'); await h.w(2500);
    await h.gor('Yüklenemedi'); await p.evaluate(() => { window.__fail = []; }); await h.tap('Yeniden dene', -1, 2500);
    h.ok(!(await h.metin()).includes('Yüklenemedi') && (await h.metin()).includes('Nazlı'), '"Yeniden dene" paneli açar', (await h.metin()).slice(0, 200));
  });

  // Klavyeyle kullanım: boşluk tuşu seçenek, onay kutusu ve anahtarda işaretler (react-native-web bunu yalnız düğmede yapıyor)
  // Bölüm ya da konu değişince yeni içerik baştan görünür (önceki bölümün kaydığı yerde açılmaz). Dar düzen: W=393
  grup('bolum-basi', {}, async (h, p) => {
    const kaydir = (sec, son) => p.evaluate(([s, d]) => { const kok = s ? document.querySelector(`[data-testid="${s}"]`) : document; const l = [...kok.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 250 && r.height > 200 && e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY); }).sort((x, y) => y.scrollHeight - x.scrollHeight); const e = l[0]; if (!e) return -1; if (d) e.scrollTop = e.scrollHeight; return Math.round(e.scrollTop); }, [sec, son]);
    await h.danisan('Nazlı', 'Gelişim'); for (const [ilk, sonra] of [['Notlar', 'Rutin'], ['Gelişim', 'Davranış'], ['Rutin', 'Gelişim']]) { await h.tap(ilk, -1, 1200); if (ilk === 'Gelişim' && (await h.vis(/^Rapor$/).count())) await h.tap('Rapor', -1, 1800); const alt = await kaydir('', true); await h.w(300); await h.tap(sonra, -1, 1200); const y = await kaydir('', false); h.ok(y <= 0, `${ilk} › ${sonra}: baştan açılır`, [alt, y]); }
    if (+process.env.W < 700) { await h.tap('Gelişim', -1, 1200); if (await h.vis(/^Özet$/).count()) await h.tap('Özet', -1, 1200); await p.locator('[data-testid^="topic-"] [role="button"]').filter({ visible: true }).first().click(); await h.w(1200); const alt = await kaydir('topic-sheet', true); await h.w(300); await p.getByRole('button', { name: /^Sonraki konu/ }).last().click(); await h.w(900); const y = await kaydir('topic-sheet', false); h.ok(y <= 0, 'sonraki konu baştan açılır', [alt, y]); }
  });
  grup('bosluk', {}, async (h, p) => {
    const dene = async (rol, ad) => {
      const l = p.getByRole(rol, { name: ad }).filter({ visible: true }).first(); const oku = () => l.getAttribute('aria-checked');
      await l.focus(); const once = await oku(); await p.keyboard.press('Space'); await h.w(500); h.ok(once !== null && (await oku()) !== once, `boşluk tuşu: ${rol} ${ad}`, [once, await oku()]);
    };
    await dene('radio', 'Benim'); await h.danisan('Nazlı'); await h.btn(/Aileye öner/, 0, 1000); await dene('checkbox', /Banyo çöp/);
    await p.reload(); await h.w(2500); await h.danisan('Nazlı', 'Davranış'); await h.btn(/Hedef davranış ekle/, 0, 900); await dene('switch', /Ebeveyn davranış kaydı/);
  });
  // Okunamayan veri "yok" gibi görünmesin: tabloyu / işlevi boz, ekranı aç, uyarı görünsün, "yok" yazmasın; düzelince "Yeniden dene" açsın.
  // Üç parça: aynı anda çalışabilsin. [bozulan, danışan bölümü ya da adım, uyarı, yazmaması gereken]
  const OKUMA = {
    'okuma-hata-1': [['clinic_target_behaviors', 'Davranış', 'Davranışlar okunamadı', /Henüz hedef davranış yok/], ['behavior_incidents', 'Davranış', 'Davranışlar okunamadı', /Henüz hedef davranış yok/],
      ['clinic_behavior_phases', 'Davranış', 'Dönemler okunamadı', /Henüz hedef davranış yok/], ['completion_events', 'Rapor', 'Veri okunamadı, rapor gösterilmiyor', /Geri alma kaydı/],
      ['clinic_report_targets', 'Rapor', 'Veri okunamadı, rapor gösterilmiyor', /Eylem planı/]],
    'okuma-hata-2': [['clinic_notes', 'Notlar', 'Notlar yüklenemedi', /Henüz not yok/], ['clinic_inherited_records', 'Notlar', 'önceki uzmanın notları okunamadı', /^$/],
      ['clinic_sessions', 'Seanslar', 'Yüklenemedi', /Seans yok|Henüz seans/], ['clinic_session_records', 'Seanslar', null, /Not yok|notu bekliyor/], ['completions', 'Rutin', 'Yüklenemedi', /Henüz rutin/]],
    'okuma-hata-3': [['notifications', 'zil', 'Bildirimler okunamadı', /Henüz bildirim yok/], ['clinic_invites_list', 'davet', 'Davetlerin okunamadı', /Henüz davet göndermedin/],
      ['clinic_attention_summary', 'pano', 'yeni kayıtlar okunamadı', /Ebeveynden yeni/], ['clinician_workspaces', 'hesap', 'Hesapların okunamadı', /Bireysel hesabını aç/], ['my_kvkk_requests', 'kvkk', 'Önceki başvuruların okunamadı', /^$/]],
  };
  for (const [ad, liste] of Object.entries(OKUMA)) grup(ad, {}, async (h, p) => {
    await p.addInitScript(() => { const f = sessionStorage.getItem('qa.boz'); if (f) window.__fail = [f]; });   // açılıştaki okumalar da bozulsun
    for (const [boz, yer, uyari, yazmaz] of liste) {
      await p.evaluate((b) => sessionStorage.setItem('qa.boz', b), boz); await p.reload(); await p.getByTestId('panel-settings').waitFor(); await h.w(2000);
      if (yer === 'zil') await h.btn(/^Bildirimler/, 0, 900);
      else if (yer === 'davet') await h.hesap(/^Davetlerim/);
      else if (yer === 'hesap') { await h.hesap(); await h.id('account-switch', 0, 900); }
      else if (yer === 'kvkk') { await h.hesap(/^Yasal ve gizlilik/); await h.tap(/KVKK başvurusu/, -1, 900); }
      else if (yer === 'pano') await h.git('clients');
      else await h.danisan('Nazlı', yer);
      let m = ''; for (let i = 0; i < 12; i++) { await h.w(500); m = await h.metin(); if (!uyari || m.includes(uyari) || p.kutu.length) break; }   // yavaş makinede bekle
      if (uyari) h.ok(m.includes(uyari) || p.kutu.some((k) => k.includes(uyari)), `${boz} okunamayınca ${yer}: "${uyari}"`, m.slice(0, 500));
      h.ok(!yazmaz.test(m), `${boz} okunamayınca ${yer} "yok" demez`, (m.match(yazmaz) || [])[0]);
      const tekrar = h.vis('Yeniden dene');
      if (uyari && await tekrar.count()) { await p.evaluate(() => { window.__fail = []; }); await tekrar.first().click(); await h.w(1500); h.ok(!(await h.metin()).includes(uyari), `${boz}: "Yeniden dene" düzeltir`, (await h.metin()).slice(0, 300)); }
      p.kutu.length = 0;
    }
  });
};
module.exports.DENENMEYEN = DENENMEYEN;
