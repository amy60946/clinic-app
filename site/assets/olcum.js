/* Moyo tanıtım siteleri: çerezsiz, toplu ziyaret sayımı (ortak sozlesme/admin.md "Tanıtım siteleri", hukuk_notlari W).
   Çerez, yerel depolama, ziyaretçi kimliği ve tarayıcı izi YOK: her olay sunucuda yalnız günlük bir sayacı artırır.
   Gönderilen: sayfa yolu, olay türü, (girişte) yönlendiren alan adı ve utm etiketleri, (tıklamada) düğme türü, cihaz türü.
   Sayılmaz: davet sayfası, "Do Not Track" / "Global Privacy Control" açık tarayıcı, otomatik tarayıcı, önizleme adresleri.
   Aynı dosya iki sitede: clinic-app site/assets/olcum.js (kaynak) → parent-app site/olcum.js (kopya, eşit tutulur). */
(function () {
  'use strict';
  var URL_ = 'https://uhelhxqgpcjemadhsifx.supabase.co/functions/v1/site-beacon';
  // Ad geçişinde aynı dosya iki alan adında da çalışır; eski adres kapanana kadar ikisi de kalır
  var SITE = /^(www\.|mercek\.)?(moyoapp|leikki)\.com\.tr$/;
  var nav = window.navigator, loc = window.location;
  if (!SITE.test(loc.hostname)) return;
  // Gönderim kapalıysa da düğme olayı yayınlanır: cerez.js onay verilmişse Google Analytics / Meta'ya iletir
  var off = !nav.sendBeacon || nav.webdriver || nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.globalPrivacyControl === true;
  var path = loc.pathname.toLowerCase().replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (/^\/(davet|d)(\/|$)/.test(path)) return;
  // Uzman sitesi ana sitenin altında (/uzman/…): sunucu öneki ayırıp ayrı site sayar. Önceki adresinde (mercek.) yol öneksiz gider
  var uzmanMi = function (h, p) { return /^mercek\./.test(h) || /^\/uzman(\/|$)/.test(p.toLowerCase()); };
  var UZMANDA = uzmanMi(loc.hostname, path);
  if (/^mercek\./.test(loc.hostname)) path = path.replace(/^\/uzman(?=\/|$)/, '') || '/';
  if (path.length > 80) path = path.slice(0, 80);
  var w = window.innerWidth || 0;
  var device = w < 700 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop';

  function send(o) {
    if (off) return;
    o.p = path; o.d = device;
    try { nav.sendBeacon(URL_, JSON.stringify(o)); } catch (e) { /* sayım hiçbir zaman sayfayı bozmaz */ }
  }

  send({ k: 'view' });

  // Giriş: dışarıdan, öteki sitemizden ya da kaynaksız gelinen ilk sayfa (aynı sitenin içinde gezinme sayılmaz)
  var ref = '', refUzman = false;
  try { var ru = new URL(document.referrer); ref = ru.hostname.toLowerCase(); refUzman = uzmanMi(ref, ru.pathname); } catch (e) { ref = ''; }
  if (ref !== loc.hostname || refUzman !== UZMANDA) {
    var q = new URLSearchParams(loc.search);
    var t = function (k) { return (q.get(k) || '').toLowerCase().slice(0, 40); };
    send({ k: 'entry', r: ref.replace(/^www\./, '').slice(0, 80), us: t('utm_source'), um: t('utm_medium'), uc: t('utm_campaign') });
  }

  // Düğme tıklamaları: yalnız türü (adres, metin, kişi yok)
  function cta(href) {
    var u;
    try { u = new URL(href, loc.href); } catch (e) { return ''; }
    var h = u.hostname;
    if (u.protocol === 'mailto:') return 'eposta';
    if (h === 'apps.apple.com') return 'appstore';
    if (h === 'play.google.com') return 'googleplay';
    if (/^uzman\.(moyoapp|leikki)\.com\.tr$/.test(h)) return u.search.indexOf('kayit') >= 0 ? 'mercek-kayit' : u.search.indexOf('kod') >= 0 ? 'mercek-kod' : 'mercek-giris';
    if (h !== loc.hostname && !SITE.test(h)) return '';
    var uz = uzmanMi(h, u.pathname);
    if (uz === UZMANDA && (uz || h === loc.hostname)) return '';   // aynı sitenin içinde
    return uz ? 'mercek' : /^\/ebeveyn/.test(u.pathname) ? 'ebeveyn' : 'moyo';
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var n = cta(a.getAttribute('href'));
    if (!n) return;
    send({ k: 'cta', n: n });
    try { document.dispatchEvent(new CustomEvent('moyo:cta', { detail: n })); } catch (e2) { /* eski tarayıcı */ }
  }, true);
})();
