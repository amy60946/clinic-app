// Dar ekranda (≤ 920 px) üst çubuktaki menü düğmesi: bağlantıya ya da dışarıya dokununca kapanır.
(function () {
  var d = document.querySelector('.dar-menu'); if (!d) return;
  d.addEventListener('click', function (e) { if (e.target.closest('nav a')) d.removeAttribute('open'); });
  document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.removeAttribute('open'); });
  addEventListener('scroll', function () { if (d.open && scrollY > 40) d.removeAttribute('open'); }, { passive: true });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') d.removeAttribute('open'); });
})();

/* Kopyalama engeli (kullanıcı isteği 8 Aralık 2026, Koordinatör iletisi): sağ tık menüsü, görsel sürükleme ve
   metin kopyalama kapalı; form alanları çalışır. Ekran görüntüsünü ve geliştirici araçlarını engellemez, caydırıcıdır. */
(function () {
  var serbest = 'input, textarea, select, [contenteditable]';
  function alan(t) { return t && t.closest && t.closest(serbest); }
  document.addEventListener('contextmenu', function (e) { if (!alan(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { if (!alan(e.target)) e.preventDefault(); });
  document.addEventListener('copy', function (e) { if (!alan(document.activeElement)) e.preventDefault(); });
  document.addEventListener('cut', function (e) { if (!alan(document.activeElement)) e.preventDefault(); });
})();
