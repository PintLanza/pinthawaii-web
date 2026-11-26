/* PintHawaii — mark the installed PWA / Play TWA before first paint
   so the top banner can show the short estimated-prices wording
   without a flash of the website "Beta app" text. */
(function () {
  try {
    var standalone = false;
    if (window.navigator && window.navigator.standalone === true) standalone = true;
    if (!standalone && window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) standalone = true;
    var fromPlay = String(document.referrer || "").indexOf("android-app://com.pinthawaii.app") === 0;
    if (standalone || fromPlay) document.documentElement.classList.add("is-installed-app");
  } catch (err) { /* ignore */ }
})();
/* v92.3 iOS App Store mode (same check as js/app-ios.js; app.js does the hiding on this page). */
(function () {
  try {
    var s = window.sessionStorage;
    var m = /[?&]app=([A-Za-z]+)/.exec(location.search);
    if (m) { if (m[1].toLowerCase() === "ios") s.setItem("pl_app_ios", "1"); else s.removeItem("pl_app_ios"); }
    if (s.getItem("pl_app_ios") === "1") document.documentElement.classList.add("pl-app-ios");
  } catch (err) { /* ignore */ }
})();
