/* PintHawaii — /android/ and /es/android/ tester pages (kept live).
   Main Get-the-app buttons no longer route here; they install via the Chrome PWA prompt.
   Static-page header/footer CTAs go to /?install=android (or /es/?install=android).
   The Play Store listing URL is used only as step 3 on the tester pages. */
(function (root) {
  "use strict";

  var GROUP_URL = "https://groups.google.com/g/pinthawaii-testers";
  var OPTIN_URL = "https://play.google.com/apps/testing/com.pinthawaii.app";
  var PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.pinthawaii.app";
  var CHROME_WAIT_MS = 1400;

  root.PL_ANDROID_TESTER_GROUP_URL = GROUP_URL;

  var EVENT_URL = "/api/app-event.php";
  var RID_KEY = "pinthawaii.appEventRid";
  var TAP_PREFIX = "pinthawaii.appButtonTap.";
  function canaryDay() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Canary", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  function appEventRid() {
    try {
      var id = root.localStorage.getItem(RID_KEY);
      if (id && id.length >= 16) return id;
      id = (root.crypto && root.crypto.randomUUID) ? root.crypto.randomUUID() : ("pl" + Date.now().toString(16) + Math.random().toString(16).slice(2) + "000000000000");
      root.localStorage.setItem(RID_KEY, id);
      return id;
    } catch (e) { return ""; }
  }
  function sendAppEvent(payload) {
    var body;
    try { body = JSON.stringify(payload); } catch (e) { return; }
    try {
      if (root.navigator && root.navigator.sendBeacon) {
        root.navigator.sendBeacon(EVENT_URL, new Blob([body], { type: "application/json" }));
        return;
      }
    } catch (e) {}
    try {
      if (typeof root.fetch === "function") {
        root.fetch(EVENT_URL, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: body, credentials: "omit", cache: "no-store", keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }
  function pingButtonTap(button, lang) {
    if (button !== "ios_app_store" && button !== "android_tester" && button !== "android_install") return;
    var loc = pageLang(lang);
    var day = canaryDay();
    try {
      var k = TAP_PREFIX + button + "." + day;
      if (root.localStorage.getItem(k) === "1") return;
      root.localStorage.setItem(k, "1");
    } catch (e) {}
    sendAppEvent({ type: "button_tap", button: button, lang: loc, rid: appEventRid() });
  }
  function pingWebviewVisit(platform, source) {
    if (platform !== "ios" && platform !== "android") return;
    var day = canaryDay();
    try {
      var k = "pinthawaii.appWebviewVisit." + platform + "." + day;
      if (root.localStorage.getItem(k) === "1") return;
      root.localStorage.setItem(k, "1");
    } catch (e) {}
    sendAppEvent({ type: "webview_visit", platform: platform, source: source || "", rid: appEventRid() });
  }

  var STR = {
    en: {
      installApp: "Add to home screen (free)",
      installAppAria: "Add PintHawaii to your home screen (it's free)",
      installAndroidOpenChrome: "Open in Chrome",
      installAndroidInAppTitle: "Open in Chrome first",
      installAndroidInAppBody: "This in-app browser usually isn’t signed in to Google, so you may not be able to join the test here. Open this page in Chrome, then follow the three steps.",
      installAndroidInAppTip: "If the button doesn’t work, tap the three-dot menu at the top right, then “Open in browser”.",
      installAndroidOpeningTitle: "Opening Chrome…",
      installAndroidOpeningBody: "Continue in Chrome to join the test and install the app.",
      installIosCopyLink: "Copy link",
      close: "Close"
    },
    es: {
      installApp: "Añadir a pantalla de inicio (gratis)",
      installAppAria: "Añadir PintHawaii a la pantalla de inicio (gratis)",
      installAndroidOpenChrome: "Abrir en Chrome",
      installAndroidInAppTitle: "Ábrelo primero en Chrome",
      installAndroidInAppBody: "Este navegador interno normalmente no tiene sesión de Google, así que puede que no puedas unirte a la prueba aquí. Abre esta página en Chrome y sigue los tres pasos.",
      installAndroidInAppTip: "Si el botón no funciona, pulsa el menú de tres puntos arriba a la derecha y luego “Abrir en el navegador”.",
      installAndroidOpeningTitle: "Abriendo Chrome…",
      installAndroidOpeningBody: "Sigue en Chrome para unirte a la prueba e instalar la app.",
      installIosCopyLink: "Copiar enlace",
      close: "Cerrar"
    }
  };

  function ua() {
    return String((root.navigator && root.navigator.userAgent) || "");
  }
  function isIosAppMode() {
    try {
      if (root.document && root.document.documentElement &&
          root.document.documentElement.classList.contains("pl-app-ios")) return true;
      return root.sessionStorage && root.sessionStorage.getItem("pl_app_ios") === "1";
    } catch (err) { return false; }
  }
  function isIosDevice() {
    var s = ua();
    if (/iPhone|iPad|iPod/i.test(s)) return true;
    try {
      if (root.navigator && root.navigator.platform === "MacIntel" &&
          (root.navigator.maxTouchPoints || 0) > 1) return true;
    } catch (err) { /* ignore */ }
    return false;
  }
  function isAndroidDevice() {
    return /Android/i.test(ua());
  }
  function isAndroidInAppBrowser() {
    var s = ua();
    if (!/Android/i.test(s)) return false;
    if (/FBAN|FBAV|FB_IAB|FB4A|FBBV|FB_FW|FBIOS/i.test(s)) return true;
    if (/Instagram/i.test(s)) return true;
    if (/Messenger/i.test(s)) return true;
    if (/; wv\)/i.test(s) || /\bwv\b/i.test(s)) return true;
    if (/WebView/i.test(s)) return true;
    return false;
  }
  function pageLang(explicit) {
    if (explicit === "es" || explicit === "en") return explicit;
    try {
      var path = (root.location && root.location.pathname) || "";
      if (/^\/es(\/|$)/.test(path)) return "es";
      var q = new URLSearchParams((root.location && root.location.search) || "").get("lang");
      if (q === "es" || q === "en") return q;
      var ls = root.localStorage && root.localStorage.getItem("pinthawaii.lang");
      if (ls === "es" || ls === "en") return ls;
    } catch (err) { /* ignore */ }
    return "en";
  }
  function str(key, lang) {
    var loc = pageLang(lang);
    var table = STR[loc] || STR.en;
    if (root.PL_I18N && root.PL_I18N[loc] && root.PL_I18N[loc][key]) return root.PL_I18N[loc][key];
    return table[key] || (STR.en[key] || key);
  }
  function pagePath(lang) {
    return pageLang(lang) === "es" ? "/es/android/" : "/android/";
  }
  function homeInstallPath(lang) {
    return pageLang(lang) === "es" ? "/es/?install=android" : "/?install=android";
  }
  function isAndroidPage() {
    try {
      var path = ((root.location && root.location.pathname) || "").replace(/\/+$/, "") + "/";
      return path === "/android/" || path === "/es/android/";
    } catch (err) { return false; }
  }
  function pageOrigin() {
    try {
      if (root.location && root.location.origin && /^https?:/.test(root.location.origin)) {
        return root.location.origin;
      }
    } catch (err) { /* ignore */ }
    return "https://pinthawaii.com";
  }
  function pageUrl(lang) {
    return pageOrigin() + pagePath(lang);
  }
  function chromeIntentUrl(lang) {
    var url = pageUrl(lang);
    var parsed;
    try { parsed = new URL(url); } catch (err) { parsed = null; }
    var hostPath = parsed ? (parsed.host + parsed.pathname) : ("pinthawaii.com" + pagePath(lang));
    return "intent://" + hostPath + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
  }
  function tryOpenChrome(onStay, lang) {
    var left = false;
    function mark() { left = true; }
    try {
      if (root.document) {
        root.document.addEventListener("visibilitychange", function () {
          if (root.document.hidden) mark();
        });
      }
      if (root.addEventListener) {
        root.addEventListener("pagehide", mark);
        root.addEventListener("blur", mark);
      }
    } catch (err) { /* ignore */ }
    try {
      root.location.href = chromeIntentUrl(lang);
    } catch (err) {
      if (typeof onStay === "function") onStay();
      return;
    }
    setTimeout(function () {
      var hidden = false;
      try { hidden = !!(root.document && root.document.hidden); } catch (err) { hidden = false; }
      if (!left && !hidden && typeof onStay === "function") onStay();
    }, CHROME_WAIT_MS);
  }
  function copyPageLink(lang, done) {
    var url = pageUrl(lang);
    function ok() { if (typeof done === "function") done(); }
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        root.navigator.clipboard.writeText(url).then(ok).catch(function () { copyFallback(url, ok); });
        return;
      }
    } catch (err) { /* fall through */ }
    copyFallback(url, ok);
  }
  function copyFallback(url, done) {
    try {
      var doc = root.document;
      var ta = doc.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.className = "install-copy-temp";
      doc.body.appendChild(ta);
      ta.select();
      doc.execCommand("copy");
      ta.remove();
    } catch (err) { /* ignore */ }
    if (typeof done === "function") done();
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function showFallbackOverlay(mode, lang) {
    var doc = root.document;
    if (!doc) return;
    var loc = pageLang(lang);
    var box = doc.getElementById("android-chrome-fallback");
    if (!box) {
      box = doc.createElement("div");
      box.id = "android-chrome-fallback";
      box.className = "android-fallback";
      doc.body.appendChild(box);
    }
    var opening = mode === "opening";
    var title = str(opening ? "installAndroidOpeningTitle" : "installAndroidInAppTitle", loc);
    var body = opening
      ? '<p class="install-sheet-note">' + esc(str("installAndroidOpeningBody", loc)) + "</p>"
      : '<p class="install-sheet-note">' + esc(str("installAndroidInAppBody", loc)) + "</p>" +
        '<p class="install-sheet-tip">' + esc(str("installAndroidInAppTip", loc)) + "</p>" +
        '<div class="install-sheet-actions">' +
          '<a class="btn btn-sun" id="install-open-chrome" href="' + esc(chromeIntentUrl(loc)) + '">' + esc(str("installAndroidOpenChrome", loc)) + "</a>" +
          '<button type="button" class="install-copy-btn" id="install-copy-link">' + esc(str("installIosCopyLink", loc)) + "</button>" +
        "</div>";
    box.hidden = false;
    box.innerHTML = '<div class="modal-backdrop install-sheet-backdrop" id="install-sheet-backdrop">' +
      '<div class="modal install-sheet" role="dialog" aria-modal="true" aria-labelledby="android-fallback-title">' +
        '<div class="install-sheet-head">' +
          '<h2 id="android-fallback-title">' + esc(title) + "</h2>" +
          (opening ? "" : '<button type="button" class="feedback-close install-sheet-close" id="android-fallback-close" aria-label="' + esc(str("close", loc)) + '">×</button>') +
        "</div>" + body +
      "</div></div>";
    var closeBtn = doc.getElementById("android-fallback-close");
    if (closeBtn) closeBtn.addEventListener("click", function () { box.hidden = true; });
    var backdrop = doc.getElementById("install-sheet-backdrop");
    if (backdrop && !opening) {
      backdrop.addEventListener("click", function (e) { if (e.target === backdrop) box.hidden = true; });
    }
    var chromeBtn = doc.getElementById("install-open-chrome");
    if (chromeBtn) {
      chromeBtn.addEventListener("click", function (e) {
        e.preventDefault();
        root.location.href = chromeIntentUrl(loc);
      });
    }
    var copyBtn = doc.getElementById("install-copy-link");
    if (copyBtn) {
      copyBtn.addEventListener("click", function (e) {
        e.preventDefault();
        copyPageLink(loc, null);
      });
    }
  }
  function hideFallbackOverlay() {
    var box = root.document && root.document.getElementById("android-chrome-fallback");
    if (box) box.hidden = true;
  }
  function hasSpaOwner() {
    var scripts = (root.document && root.document.querySelectorAll("script[src]")) || [];
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute("src") || "";
      if (/\/js\/app\.js(\?|$)/.test(src) || /\/js\/owner\.js(\?|$)/.test(src)) return true;
    }
    return false;
  }
  function phoneIconSvg() {
    return '<svg class="install-app-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.5 1.75h-9A2.75 2.75 0 0 0 4.75 4.5v15a2.75 2.75 0 0 0 2.75 2.75h9a2.75 2.75 0 0 0 2.75-2.75v-15a2.75 2.75 0 0 0-2.75-2.75zm-9 1.5h9c.69 0 1.25.56 1.25 1.25V18.5H6.25V4.5c0-.69.56-1.25 1.25-1.25zM12 21.15a1.05 1.05 0 1 1 0-2.1 1.05 1.05 0 0 1 0 2.1z"/></svg>';
  }
  function mountHeaderLink(lang) {
    var doc = root.document;
    if (!doc || doc.querySelector("[data-install-app]")) return;
    var actions = doc.querySelector(".header-actions");
    if (!actions) return;
    var loc = pageLang(lang);
    var a = doc.createElement("a");
    a.className = "install-app-btn";
    a.setAttribute("data-install-app", "");
    a.href = homeInstallPath(loc);
    a.setAttribute("aria-label", str("installAppAria", loc));
    a.innerHTML = phoneIconSvg() + "<span>" + esc(str("installApp", loc)) + "</span>";
    a.addEventListener("click", function () { pingButtonTap("android_install", loc); });
    actions.insertBefore(a, actions.firstChild);
  }
  function mountFooterLink(lang) {
    var doc = root.document;
    if (!doc) return;
    var foot = doc.querySelector("p.sources");
    if (!foot || foot.querySelector("[data-install-app]")) return;
    var loc = pageLang(lang);
    var a = doc.createElement("a");
    a.className = "install-foot-btn";
    a.setAttribute("data-install-app", "");
    a.href = homeInstallPath(loc);
    a.textContent = str("installApp", loc);
    a.addEventListener("click", function () { pingButtonTap("android_install", loc); });
    if (foot.firstChild) {
      foot.insertBefore(doc.createTextNode(" · "), foot.firstChild);
      foot.insertBefore(a, foot.firstChild);
    } else {
      foot.appendChild(a);
    }
  }
  function bootOnAndroidPage() {
    if (isIosAppMode() || isIosDevice()) return;
    if (!isAndroidInAppBrowser()) return;
    var loc = pageLang();
    showFallbackOverlay("opening", loc);
    tryOpenChrome(function () { showFallbackOverlay("fallback", loc); }, loc);
  }
  function bootStandalone() {
    if (isIosAppMode() || isIosDevice()) return;
    if (isAndroidPage()) {
      bootOnAndroidPage();
      return;
    }
    if (!isAndroidDevice() || hasSpaOwner()) return;
    mountHeaderLink();
    mountFooterLink();
  }

  var api = {
    GROUP_URL: GROUP_URL,
    OPTIN_URL: OPTIN_URL,
    PLAY_STORE_URL: PLAY_STORE_URL,
    CHROME_WAIT_MS: CHROME_WAIT_MS,
    isIosAppMode: isIosAppMode,
    isIosDevice: isIosDevice,
    isAndroidDevice: isAndroidDevice,
    isAndroidInAppBrowser: isAndroidInAppBrowser,
    isAndroidPage: isAndroidPage,
    pageLang: pageLang,
    pagePath: pagePath,
    pageUrl: pageUrl,
    chromeIntentUrl: chromeIntentUrl,
    tryOpenChrome: tryOpenChrome,
    copyPageLink: copyPageLink,
    showFallbackOverlay: showFallbackOverlay,
    hideFallbackOverlay: hideFallbackOverlay,
    str: str,
    pingButtonTap: pingButtonTap,
    pingWebviewVisit: pingWebviewVisit,
    appEventRid: appEventRid,
    sendAppEvent: sendAppEvent,
    bootStandalone: bootStandalone,
    bootOnAndroidPage: bootOnAndroidPage
  };
  root.PLAndroidTester = api;

  if (root.document) {
    if (root.document.readyState === "loading") {
      root.document.addEventListener("DOMContentLoaded", bootStandalone);
    } else {
      bootStandalone();
    }
  }
})(typeof window !== "undefined" ? window : this);
