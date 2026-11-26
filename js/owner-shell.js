/* Set the owner shell language before the first paint (no flash of English). */
(function () {
  var lang = 'en';
  try { lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem('pinthawaii.lang') || 'en'; } catch (_) {}
  lang = lang === 'es' ? 'es' : 'en';
  document.documentElement.lang = lang;
  document.title = lang === 'es' ? 'Tu bar — PintHawaii' : 'Your bar — PintHawaii';
  var meta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (meta) meta.content = lang === 'es' ? 'Mi bar' : 'My bar';
  window.PL_OWNER_LANG = lang;
})();
