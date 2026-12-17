/* T-242: Telegram o'z kutish ekranini darhol olib tashlasin — ostida logotipimiz turibdi.
   Ilova kodi (katta) kutilmaydi. Alohida fayl: CSP inline skriptni taqiqlaydi. */
/* global window */
(function () {
  var wa = window.Telegram && window.Telegram.WebApp;
  if (!wa || !wa.initData) return;

  /* Kirish so'rovi ilova kodi yuklanishini kutmaydi: sekin tarmoqda JS ~1-2 s keladi, so'rov
     shu vaqtda serverga borib keladi. `src/api.ts` (`bootAuth`) javobni faqat tanasi aynan bir
     xil bo'lsa oladi (shu initData + `lg_role`), aks holda e'tiborsiz qoladi. Rollar —
     `@lg/contracts` ROLES bilan bir xil (`boot-auth.test.ts`). */
  try {
    var ROLES = ['director', 'admin', 'teacher', 'guardian', 'student'];
    var role;
    try {
      role = window.localStorage.getItem('lg_role');
    } catch {
      role = null;
    }
    var body = JSON.stringify({
      initData: wa.initData,
      role: ROLES.indexOf(role) >= 0 ? role : undefined,
    });
    var res = window.fetch('/api/auth/telegram', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body,
      credentials: 'same-origin',
    });
    res.catch(function () {});
    window.__lgBootAuth = { body: body, res: res };
  } catch {
    /* bo'lmasa — ilova o'zi so'raydi */
  }

  wa.ready();
  wa.expand();
  if (wa.isVersionAtLeast('6.9')) {
    wa.setHeaderColor('#f4f5f7');
    wa.setBackgroundColor('#f4f5f7');
  }
})();
