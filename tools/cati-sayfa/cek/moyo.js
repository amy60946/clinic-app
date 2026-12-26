// Çatı sayfa ve Moyo Ebeveyn sayfası için gerçek Moyo (ParentApp) ekranları: 390×844 nokta ×2 → 600×1298 webp, uydurma veri.
// Önce: parent-app'te `bash preview/build.sh`. Kullanım: node tools/cati-sayfa/cek/moyo.js [ad …]   (CEK_DEBUG=1 → ekrandaki yazıyı da basar)
// Deneme verisi ve giriş parent-app `store/capture/prep.js` ile (mağaza görselleriyle aynı uydurma aile); adım sözdizimi `store/capture/capture.js` ile aynı:
//   "Yazı" tam eşleşme · "~Yazı" içeren · "@Etiket" aria-label · "xy:x,y" nokta · "scroll:n" · "wait:ms" · başta "?" = varsa dokun
//   "type:Yer tutucu=metin" alana harf harf yazar · "cb:Ad" adı tam eşleşen onay kutusuna dokunur (önceki ekranlardaki gizli kopyalar atlanır)
// moyo.json: gen = çıktı genişliği (yoksa CEK_GEN; "Neden Moyo" görselleri 780) · bekleyen = {task, saat}: Nazlı'nın bugünkü onay bekleyen adımı bu olur
//   (öteki bekleyen onaylanmış sayılır; açılış sahnesi "Dişlerini fırçala" satırını ve onayını gösterir, 8 Aralık 2026)
// moyo.json: clinic = uzman bağlı kalsın · keep = uzmanın bekleyen önerileri kalsın ("rutin": yalnız rutin paketleri, tek adım önerisi yok)
//   noSessions = randevular görünmesin · sessions = {keep: [kimlik…], fee: TL} yalnız bu randevular kalır, ücretleri yazılır (24 Kasım 2026)
//   invite = bağlanmamış bir uzman daveti eklenir (kod K7M2PA, örnek uzman; "Uzman bağla" onay ekranı için, 19 Kasım 2026)
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const PARENT = process.env.PARENT_APP || path.resolve(__dirname, '../../../../parent-app');
const { prep, anahtar } = require('./moyo-prep.js');   // parent-app store/capture/prep.js'in anahtarı bulan kopyası (8 Aralık 2026)
process.env.PREVIEW_APP_HTML = process.env.PREVIEW_APP_HTML || path.join(PARENT, 'preview/out/app.html');
const IMG = path.resolve(__dirname, '../img');
const TMP = path.join(os.tmpdir(), 'cati-cek');
fs.mkdirSync(TMP, { recursive: true });
const shots = JSON.parse(fs.readFileSync(path.join(__dirname, 'moyo.json'), 'utf8'));
const only = process.argv.slice(2);
// Telefon sürümü (23 Kasım 2026): CEK_H=700 CEK_EK=-m → img/<ad>-m.webp, 820 genişlik (çatı ve Ebeveyn sayfasında telefonda kart genişliğinde, 3 kat ekranda keskin)
const CEK_H = +(process.env.CEK_H || 844), CEK_EK = process.env.CEK_EK || '', CEK_GEN = process.env.CEK_GEN || '600', CEK_DSF = CEK_EK ? 2.2 : 2;
// CEK_SAAT=2026-12-24T21:30:00+03:00 → saat o andan başlar (yalnız birkaç görsel yenilenirken gün ve sayılar ötekilerle aynı kalsın, 26 Aralık 2026)
const KEY_RE = '^pofi-onizleme-v\\d+$';   // deneme deposu (parent-app preview/demo-supabase.ts KEY; sürümü derlemeye göre değişir, tarayıcıda bulunur)
const FONT = [400, 500, 600, 700, 800, 900].map((w, i) => `@font-face{font-family:BlinkMacSystemFont;src:local('${['Inter', 'Inter Medium', 'Inter SemiBold', 'Inter Bold', 'Inter ExtraBold', 'Inter Black'][i]}');font-weight:${w}}`).join('\n');

(async () => {
  const b = await chromium.launch();
  for (const s of shots) {
    if (only.length && !only.includes(s.name)) continue;
    const ctx = await b.newContext({ viewport: { width: 390, height: CEK_H }, deviceScaleFactor: CEK_DSF, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: 'light' });
    const p = await ctx.newPage();
    if (process.env.CEK_SAAT) await p.clock.install({ time: new Date(process.env.CEK_SAAT) });
    p.on('pageerror', (e) => console.log('HATA', s.name, String(e.message).slice(0, 160)));
    await p.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }); }, FONT);
    if (s.keep) await p.addInitScript((K) => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (new RegExp(K).test(k) && !this.getItem('__cek_pending')) { try { const pend = (JSON.parse(v).clinic_task_suggestions || []).filter((x) => x.status === 'pending'); if (pend.length) set.call(this, '__cek_pending', JSON.stringify(pend)); } catch (e) { /* geç */ } }
        return set.call(this, k, v);
      };
    }, KEY_RE);
    await prep(p, { clinic: !!s.clinic });
    const KEY = await anahtar(p);
    if (s.invite) {
      // prep.js davetleri siler: "Uzman bağla" ekranı için bu aileye henüz bağlanmamış bir davet (çocuk önerisi yok) eklenir
      await p.evaluate((K) => {
        const db = JSON.parse(localStorage.getItem(K));
        db.clinic_invites.push({ code: 'K7M2PA', token: 'aa11bb22cc33dd44ee55ff6677889900', kind: 'family', clinic_id: 'demo-clinic', clinician_id: 'demo-clinician', label: '',
          child_name: null, child_age_group: null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 47 * 3600e3).toISOString(),
          used_at: null, used_by: null, claimed_at: null, claimed_family: null, revoked_at: null });
        localStorage.setItem(K, JSON.stringify(db));
      }, KEY);
      await p.reload(); await p.waitForTimeout(2500);
    }
    // Bugünün "Yapamam" kaydı tanıtım ekranlarında yok (satırları kaydırır; yap_m.py SAHNE yerleri ölçülü, 26 Aralık 2026)
    if (await p.evaluate((K) => {
      const db = JSON.parse(localStorage.getItem(K)); const t = new Date();
      const gun = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      const n = db.completions.length; db.completions = db.completions.filter((c) => !(c.date === gun && c.status === 'declined'));
      localStorage.setItem(K, JSON.stringify(db)); return db.completions.length !== n;
    }, KEY)) { await p.reload(); await p.waitForTimeout(2500); }
    if (s.bekleyen) {
      await p.evaluate(({ K, task, saat }) => {
        const db = JSON.parse(localStorage.getItem(K));
        const t = new Date(); const gun = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        const [h, m] = saat.split(':').map(Number); const at = new Date(); at.setHours(h, m, 0, 0);
        db.completions.filter((c) => c.child_id === 'c-nazli' && c.date === gun).forEach((c) => {
          if (c.task_id === task) { c.status = 'pending'; c.child_done_at = at.toISOString(); } else if (c.status === 'pending') c.status = 'approved';
        });
        if (!db.completions.some((c) => c.child_id === 'c-nazli' && c.date === gun && c.task_id === task)) db.completions.push({ id: 'cek-bekleyen', family_id: 'demo-family', task_id: task,
          child_id: 'c-nazli', date: gun, status: 'pending', created_at: at.toISOString(), child_done_at: at.toISOString(), decline_reason: null });
        localStorage.setItem(K, JSON.stringify(db));
      }, { K: KEY, ...s.bekleyen });
      await p.reload(); await p.waitForTimeout(2500);
    }
    if (s.keep || s.noSessions || s.sade || s.sessions) {
      // Uzmanım ekranı: uzmanın bekleyen rutin ve adım önerileri görünsün (değişiklik önerisi hariç); randevular bu çekimde yok
      await p.evaluate(({ K, keep, noSessions, sade, sessions }) => {
        const db = JSON.parse(localStorage.getItem(K));
        if (keep) JSON.parse(localStorage.getItem('__cek_pending') || '[]').filter((x) => x.kind !== 'change' && (keep !== 'rutin' || x.routine_group))
          .forEach((x) => { if (!db.clinic_task_suggestions.some((y) => y.id === x.id)) db.clinic_task_suggestions.push(x); });
        if (noSessions) db.clinic_sessions = [];
        if (sessions) db.clinic_sessions = (db.clinic_sessions || []).filter((x) => (sessions.keep || []).includes(x.id)).map((x) => ({ ...x, fee: sessions.fee ?? x.fee }));
        // sessions.add: önizleme ClinicApp'le ortak depoyla derlendiğinde (SHARED_WITH_CLINIC) randevular Mercek önizlemesinde kurulur, burada boş
        // gelir; yarın 15:00 için tek bir planlı randevu eklenir (8 Aralık 2026)
        if (sessions && sessions.add && !db.clinic_sessions.length) {
          const link = (db.clinic_links || []).find((l) => l.status === 'active');
          const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(15, 0, 0, 0);
          if (link) db.clinic_sessions.push({ id: 'cek-ses-1', link_id: link.id, clinic_id: link.clinic_id, clinician_id: link.clinician_id, title: null, series_id: null,
            starts_at: d.toISOString(), duration_min: 45, kind: 'individual', mode: 'in_person', room_id: null, room: 'Oda 2', location: 'Kadıköy', status: 'planned',
            status_at: null, status_by: null, cancel_reason: null, cancelled_by: null, visible_to_family: true, booked_by: 'clinic', family_response: null, family_note: null,
            family_responded_at: null, package_id: null, waitlist_id: null, offer_expires_at: null, series: true, fee: sessions.fee ?? null,
            created_at: new Date(Date.now() - 9e8).toISOString(), updated_at: new Date(Date.now() - 9e8).toISOString() });
        }
        if (sade) db.parent_training_todos = [];   // sade: Bugün yapılacaklar'da yalnız eğitimin iki uygulama görevi
        localStorage.setItem(K, JSON.stringify(db));
      }, { K: KEY, keep: s.keep || false, noSessions: !!s.noSessions, sade: !!s.sade, sessions: s.sessions || null });
      await p.reload(); await p.waitForTimeout(2500);
    }
    for (const raw of s.steps || []) {
      const opt = raw.startsWith('?'), st = opt ? raw.slice(1) : raw, timeout = opt ? 1500 : 4000;   // "?…": varsa dokun, yoksa sessizce geç
      try {
        if (st.startsWith('wait:')) await p.waitForTimeout(+st.slice(5));
        else if (st.startsWith('@')) await p.getByLabel(st.slice(1)).first().click({ timeout });
        else if (st.startsWith('~')) await p.getByText(st.slice(1)).first().click({ timeout });
        else if (st.startsWith('scroll:')) { await p.mouse.move(195, 500); await p.mouse.wheel(0, +st.slice(7)); }
        else if (st.startsWith('type:')) { const [ph, v] = st.slice(5).split('='); await p.getByPlaceholder(ph).first().pressSequentially(v, { delay: 60, timeout }); }
        else if (st.startsWith('cb:')) await p.getByRole('checkbox', { name: st.slice(3), exact: true }).last().click({ timeout });
        else if (st.startsWith('xy:')) { const [x, y] = st.slice(3).split(',').map(Number); await p.mouse.click(x, y); }
        else await p.getByText(st, { exact: true }).first().click({ timeout });
      } catch (e) { if (!opt) console.log('KAÇTI', s.name, st); }
      await p.waitForTimeout(1100);
    }
    for (const lb of s.dismiss || []) {
      await p.waitForTimeout(900);
      try { await p.getByText(lb, { exact: true }).first().click({ timeout: 1200 }); } catch { try { await p.getByLabel(lb, { exact: true }).first().click({ timeout: 1200 }); } catch { /* yoksa geç */ } }
    }
    // hideBlock "Başlık|İçerik": başlığı tam eşleşen yazıdan yukarı çıkıp içeriği de kapsayan ilk bloğu gizler (ör. boş Randevular bölümü)
    for (const spec of s.hideBlock || []) await p.evaluate(([h, ic]) => {
      // yalnız görünen ekrandaki eşleşme (gezinme önceki ekranları da DOM'da tutar)
      const el = Array.from(document.querySelectorAll('div, span')).find((e) => e.childElementCount === 0 && e.textContent.trim() === h && e.getClientRects().length && e.getBoundingClientRect().width > 0);
      let a = el; while (a && !a.textContent.includes(ic)) a = a.parentElement;
      // yalnız küçük bir blok gizlenir (başlık + içerik); daha büyüğüne çıktıysa bir şey yapma
      const ok = a && a !== document.body && a.textContent.length < h.length + ic.length + 120;
      if (ok) {
        // satırın kendisi (ok simgesi, çizgi): yazısı aynı kalan en üst ataya kadar çık; hemen önündeki yazısız ince çizgiyi de gizle
        const harf = (x) => x.textContent.replace(/[^\p{L}\p{N}]/gu, '');   // ok simgesi yazı tipiyle çizildiği için yalnız harf ve rakam karşılaştırılır
        const t = harf(a);
        while (a.parentElement && a.parentElement !== document.body && harf(a.parentElement) === t) a = a.parentElement;
        a.style.display = 'none';
        const once = a.previousElementSibling;
        if (once && !once.textContent.trim() && once.getBoundingClientRect().height <= 2) once.style.display = 'none';
      }
      return `${h}: ${el ? 'bulundu' : 'yok'}, blok ${a ? a.textContent.length : 0} harf, ${ok ? 'gizlendi' : 'atlandı'}`;
    }, spec.split('|')).then((r) => { if (process.env.CEK_DEBUG) console.log('GİZLE', r); });
    for (const sel of s.hide || []) await p.evaluate((q) => document.querySelectorAll(q).forEach((e) => { e.style.display = 'none'; }), sel);
    // telefon sürümü: yüzen alt menünün üst kenarı bir başlığı ortadan kesmesin diye çekimden önce biraz kaydır (moyo.json "mScroll")
    const kay = CEK_EK ? s.mScroll : s.scroll;   // scroll: büyük sürüm için aynı kaydırma
    if (kay) { await p.mouse.move(195, 400); await p.mouse.wheel(0, kay); await p.waitForTimeout(900); }
    // odak çerçevesi görünmesin (ör. Davranış kaydı formunda son yazılan alan)
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.waitForTimeout(800);
    if (CEK_EK && process.env.CEK_DEBUG) {
      // alt menünün (alttan 22–82 nokta) üst ve alt kenarını kesen yazılar
      const kes = await p.evaluate((H) => {
        const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const t = n.textContent.trim(); if (!t) continue;
          const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect();
          for (const y of [H - 82, H - 22, H]) if (b.top < y && b.bottom > y && b.width > 0) out.push(`${Math.round(b.top)}–${Math.round(b.bottom)} @${y} ${t.slice(0, 40)}`);
        }
        return out;
      }, CEK_H);
      console.log('KESİLEN', s.name, kes.join(' | ') || 'yok');
    }
    // olc: sayfaların büyüttüğü satırların yeri (yap_m.py SAHNE / NZ "cikma"): yazının satırı, nokta ve çıktı pikseli olarak yazılır
    for (const t of s.olc || []) {
      const r = await p.evaluate((re) => {
        const l = [...document.querySelectorAll('div,span')].filter((e) => e.childElementCount === 0 && new RegExp(re).test(e.textContent.trim()) && e.getBoundingClientRect().width > 0
          && e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < innerHeight).pop();
        if (!l) return null;
        const kutu = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
        let o = l; while (o.parentElement && o.parentElement.getBoundingClientRect().height < 160 && o.parentElement.getBoundingClientRect().width < 260) o = o.parentElement;
        let a = l; while (a.parentElement && a.parentElement.getBoundingClientRect().height < 160) a = a.parentElement;
        return { oge: kutu(o), satir: kutu(a) };
      }, t);
      const k = (+(s.gen || CEK_GEN)) / 390, px = (q) => JSON.stringify([q[0] * k, q[1] * k, (q[0] + q[2]) * k, (q[1] + q[3]) * k].map(Math.round));
      console.log('YER', s.name + CEK_EK, t, r ? `öğe nokta ${JSON.stringify(r.oge)} piksel ${px(r.oge)} · satır nokta ${JSON.stringify(r.satir)} piksel ${px(r.satir)}` : 'yok');
    }
    const text = (await p.evaluate(() => document.body.innerText)).replace(/\n{2,}/g, '\n');
    if (process.env.CEK_DEBUG) console.log(`--- ${s.name}\n${text.slice(0, +process.env.CEK_DEBUG > 1 ? +process.env.CEK_DEBUG : 900)}\n---`);
    if (/macera/i.test(text)) console.log('UYARI', s.name, 'ekranda "macera" geçiyor:', (text.match(/.{0,40}macera.{0,30}/i) || [''])[0].replace(/\n/g, ' '));
    if (!s.skip) {
      const png = path.join(TMP, s.name + CEK_EK + '.png');
      await p.screenshot({ path: png });
      console.log(execFileSync('python3', [path.join(__dirname, 'kucult.py'), png, path.join(IMG, s.name + CEK_EK + '.webp'), String(s.gen || CEK_GEN)], { encoding: 'utf8' }).trim());
    }
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
