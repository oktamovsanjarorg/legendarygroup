/* T-242: Telegram o'z kutish ekranini darhol olib tashlasin — ostida logotipimiz turibdi.
   Ilova kodi (katta) kutilmaydi. Alohida fayl: CSP inline skriptni taqiqlaydi. */
/* global window */
(function () {
  var wa = window.Telegram && window.Telegram.WebApp;
  if (!wa || !wa.initData) return;
  wa.ready();
  wa.expand();
  if (wa.isVersionAtLeast('6.9')) {
    wa.setHeaderColor('#f4f5f7');
    wa.setBackgroundColor('#f4f5f7');
  }
})();
