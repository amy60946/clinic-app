/* Moyo tanıtım siteleri: çerez bandı ve onayla yüklenen ölçüm (Google Analytics 4).
   Politika: https://moyoapp.com.tr/cerez-politikasi/ (ortak hukuk/47, hukuk_notlari X). Kurallar:
   - "Kabul et" ve "Reddet" eşit; kategoriler kapalı başlar; çerez duvarı yok; seçim 12 ay (çerez moyo_cerez, .moyoapp.com.tr).
   - Onay yokken Google betiği hiç yüklenmez (yalnız onaydan sonra); geri alınınca çerezleri silinir, sayfa yenilenir.
   - Google sinyalleri ve reklam kişiselleştirmesi kapalı.
   - Pazarlama izni yok (Oguz, 29 Aralık 2026): kullanılmayan araç için izin istenmez. Reklam başlayınca seçenek, betik ve SURUM birlikte
     eklenir, herkese yeniden sorulur; eski kayıttaki pazarlama izni okunmaz.
   - Davet sayfasında çalışmaz. Kimlikler derlemede yazılır (site/build.sh, parent-app site/build-cf.sh); kimlik olmasa da bant ve ayarlar açılır.
   Aynı dosya iki sitede: clinic-app site/assets/cerez.js (kaynak) → parent-app site/cerez.js (kopya, eşit tutulur). */
(function () {
  'use strict';
  var GA = '__GA_ID__';
  var POLITIKA = 'https://moyoapp.com.tr/cerez-politikasi/';
  var loc = window.location, d = document;
  // Ad geçişinde aynı dosya iki alan adında da çalışır; eski adres kapanana kadar ikisi de kalır
  var SITE = /^(www\.|mercek\.)?(moyoapp|leikki)\.com\.tr$/;
  var KOK = '; domain=.' + loc.hostname.replace(/^(www|mercek)\./, '');
  if (!/^G-[A-Z0-9]{4,}$/.test(GA)) GA = '';
  // Araç kümesi değişince yeniden sor. Politika önemli ölçüde değişirse temel sürümü artır.
  var SURUM = '1' + (GA ? 'g' : '');
  var path = loc.pathname.toLowerCase();
  if (/^\/(davet|d)(\/|$)/.test(path)) return;
  var canli = SITE.test(loc.hostname);

  // ---------- tercih ----------
  function oku() {
    var m = d.cookie.match(/(?:^|;\s*)moyo_cerez=([^;]+)/);
    if (!m) return null;
    var p;
    try { p = decodeURIComponent(m[1]).split('.'); } catch (_) { return null; }
    if (p.length !== 4 || p[0] !== SURUM || !/^[01]$/.test(p[1]) || !/^[01]$/.test(p[2]) || !/^\d+$/.test(p[3])) return null;
    return { a: p[1] === '1' };   // üçüncü alan eski pazarlama izni: okunmaz
  }
  function yaz(a) {
    var deger = [SURUM, a ? 1 : 0, 0, Math.floor(Date.now() / 864e5)].join('.');
    var alan = canli ? KOK : '';
    d.cookie = 'moyo_cerez=' + deger + '; max-age=' + 31536000 + '; path=/; SameSite=Lax' + (loc.protocol === 'https:' ? '; Secure' : '') + alan;
  }
  function sil(desen) {
    d.cookie.split(';').forEach(function (c) {
      var ad = c.split('=')[0].trim();
      if (!desen.test(ad)) return;
      ['', '; domain=' + loc.hostname, KOK].forEach(function (a) {
        d.cookie = ad + '=; max-age=0; path=/' + a;
      });
    });
  }

  // ---------- araçlar (yalnız onaydan sonra) ----------
  function betik(src) { var s = d.createElement('script'); s.async = true; s.src = src; d.head.appendChild(s); }
  var gaHazir = false;
  function gaYukle() {
    if (!GA || gaHazir) return; gaHazir = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA, { allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 33696000 });
    betik('https://www.googletagmanager.com/gtag/js?id=' + GA);
  }
  // Onay geri alındı: Google etiketi (sayfa yenilenirken de) yeni istek göndermez, çerezi yeniden yazmaz
  function gaDurdur() { if (GA) window['ga-disable-' + GA] = true; sil(/^_ga/); }
  // Onay başka sekmede (kanal; hiçbir şey saklamaz) ya da öteki sitede (sekmeye dönünce) geri alındıysa bu sekme de durur
  var kanal = typeof BroadcastChannel === 'function' ? new BroadcastChannel('moyo_cerez') : null;
  if (kanal) kanal.onmessage = function () { if (gaHazir) { gaDurdur(); loc.reload(); } };   // yenileme, sırada bekleyen ölçümü de düşürür
  d.addEventListener('visibilitychange', function () { var t = oku(); if (gaHazir && !(t && t.a)) gaDurdur(); });
  function uygula(t) { if (t.a) gaYukle(); }
  // Düğme tıklaması (olcum.js 'moyo:cta' yayınlar): onay varsa Google Analytics'e olay olarak gider
  d.addEventListener('moyo:cta', function (e) {
    var n = e.detail;
    if (gaHazir) window.gtag('event', 'cta_click', { cta: n });
  });

  // ---------- bant ----------
  var STIL = '.mc-bant{position:fixed;left:16px;right:16px;bottom:16px;max-height:calc(100vh - 32px);box-sizing:border-box;overflow-y:auto;z-index:2147483000;max-width:560px;margin:0 auto;background:#fff;color:#171717;'
    + 'border:1px solid #EBEBEC;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.14);padding:18px 18px 16px;font-size:15px;line-height:1.45;font-family:inherit}'
    + '.mc-bant h2{font-size:16px;margin:0 0 6px;font-weight:700}.mc-bant p{margin:0 0 12px;color:#4a4a4f}.mc-bant a{color:inherit;text-decoration:underline}'
    + '.mc-satir{display:flex;gap:8px;flex-wrap:wrap}.mc-satir button{flex:1 1 120px;min-height:44px;border-radius:999px;font:inherit;font-weight:600;cursor:pointer}'
    + '@media (max-width:480px){.mc-satir [data-mc=ayar]{order:1;flex-basis:100%}}'   // dar ekranda Reddet ve Kabul et yan yana, aynı boyda
    + '.mc-ana{background:#171717;color:#fff;border:1px solid #171717}.mc-ikinci{background:#fff;color:#171717;border:1px solid #D5D5D8}'
    + '.mc-kat{border-top:1px solid #EBEBEC;padding:10px 0;display:flex;gap:12px;align-items:flex-start}.mc-kat:last-of-type{margin-bottom:10px}'
    + '.mc-kat input{width:20px;height:20px;margin-top:2px;flex:none;accent-color:#171717}.mc-kat b{display:block}.mc-kat small{color:#6b6b70}'
    + '.mc-bant button:focus-visible,.mc-kat input:focus-visible{outline:2px solid #4C57D9;outline-offset:2px}';
  var bant = null;
  function kapat() { if (bant) { bant.remove(); bant = null; } }
  function kaydet(a) {
    var once = oku();
    yaz(a);
    kapat();
    if (once && once.a && !a) {        // geri alındı: çerezleri sil, betikleri boşaltmak için yenile
      gaDurdur(); if (kanal) kanal.postMessage('geri');
      loc.reload();
      return;
    }
    uygula({ a: a });
  }
  function ac(ayrinti) {
    kapat();
    var t = oku() || { a: false };
    if (!d.getElementById('mc-stil')) { var st = d.createElement('style'); st.id = 'mc-stil'; st.textContent = STIL; d.head.appendChild(st); }
    bant = d.createElement('div');
    bant.className = 'mc-bant';
    bant.setAttribute('role', 'dialog');
    bant.setAttribute('aria-labelledby', 'mc-baslik');
    var kat = function (ad, baslik, aciklama, acik, kilitli) {
      return '<label class="mc-kat"><input type="checkbox" name="' + ad + '"' + (acik ? ' checked' : '') + (kilitli ? ' disabled' : '') + '>'
        + '<span><b>' + baslik + '</b><small>' + aciklama + '</small></span></label>';
    };
    // "Kabul et" bu ilk katmanda da onaydır: yurt dışı aktarım burada da yazar (KVKK md. 9/6-a, bilgilendirilmiş rıza)
    var metin = GA
      ? 'Google Analytics çerezlerini siteyi geliştirmek için yalnız onay verirseniz kullanırız. Onay verirseniz veriler Google\'a, yurt dışına (AB ve ABD) aktarılır; riskleri politikada okuyabilirsiniz. '
      : 'Şu an yalnız zorunlu çerez ve çerezsiz toplu sayım kullanıyoruz. Google Analytics yüklenmiyor; ileride kullanırsak yalnız onayınızla çalışır. ';
    bant.innerHTML = '<h2 id="mc-baslik">Çerez tercihleriniz</h2>'
      + '<p>' + metin
      + 'Reddetmeniz siteyi kullanmanızı etkilemez. <a href="' + POLITIKA + '">Çerez Politikası</a></p>'
      + (ayrinti
        ? kat('z', 'Zorunlu', 'Yalnız çerez seçiminizi hatırlar. Kapatılamaz.', true, true)
          + kat('a', 'Analiz', GA ? 'Google Analytics: ziyaret ve gezinme istatistiği. Onay verirseniz veriler Google\'a, yurt dışına (AB ve ABD) aktarılır; riskler Çerez Politikası 4.3\'te.'
            : 'Google Analytics: ziyaret ve gezinme istatistiği. Şu an yüklenmiyor.', t.a)
          + '<div class="mc-satir"><button type="button" class="mc-ikinci" data-mc="kaydet">Seçimleri kaydet</button>'
          + '<button type="button" class="mc-ana" data-mc="kabul">Tümünü kabul et</button></div>'
        : '<div class="mc-satir"><button type="button" class="mc-ana" data-mc="ret">Reddet</button>'
          + '<button type="button" class="mc-ikinci" data-mc="ayar">Ayarlar</button>'
          + '<button type="button" class="mc-ana" data-mc="kabul">Kabul et</button></div>');
    bant.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-mc]');
      if (!b) return;
      var k = b.getAttribute('data-mc');
      if (k === 'kabul') kaydet(true);
      else if (k === 'ret') kaydet(false);
      else if (k === 'ayar') ac(true);
      else if (k === 'kaydet') {
        var a = bant.querySelector('input[name=a]');
        kaydet(!!(a && a.checked));
      }
    });
    d.body.appendChild(bant);
    var ilk = bant.querySelector('button'); if (ilk && ayrinti) ilk.focus();
  }

  // Alt bilgideki "Çerez ayarları" ([data-cerez-ayar]) her zaman çalışır
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cerez-ayar]');
    if (!b) return;
    e.preventDefault();
    ac(true);
  });

  var t = oku();
  if (t) uygula(t);
  else if (d.body) ac(false);
  else d.addEventListener('DOMContentLoaded', function () { ac(false); });
})();
