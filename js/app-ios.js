/* PintLanza v92.3 — iOS App Store mode. The iPhone app opens pages with ?app=ios.
   We remember that for this tab only (sessionStorage pl_app_ios=1), add html.pl-app-ios and
   body.app-ios, and hide owner sign-up, claim, paid-plan and payment links (App Store 3.1.1).
   ?app=<anything else> (e.g. android) clears it; no parameter keeps whatever the tab had.
   Android and the normal website never set the flag, so nothing changes for them. */
(function () {
  try {
    var s = window.sessionStorage;
    var m = /[?&]app=([A-Za-z]+)/.exec(location.search);
    if (m) { if (m[1].toLowerCase() === "ios") s.setItem("pl_app_ios", "1"); else s.removeItem("pl_app_ios"); }
    if (s.getItem("pl_app_ios") !== "1") return;
    document.documentElement.classList.add("pl-app-ios");
    var p = location.pathname;
    if (/^\/(es\/)?(owner|for-bars|para-bares|terms|condiciones)(\/|$)/.test(p)) {
      location.replace(/^\/es(\/|$)/.test(p) ? "/?lang=es" : "/");
      return;
    }
    var SEL = 'a[href*="#/list"],a[href^="/owner"],a[href*="/for-bars"],a[href*="/para-bares"],a[href*="/terms/"],a[href*="/condiciones/"],a[href*="#/terms"],a[href*="#/loyalty-demo"],.ios-hide';
    var tidy = function () {
      document.body.classList.add("app-ios");
      var els = document.querySelectorAll(SEL);
      for (var i = 0; i < els.length; i++) {
        var a = els[i], prev = a.previousSibling, next = a.nextSibling;
        if (a.tagName === "A") {
          if (prev && prev.nodeType === 3 && /·\s*$/.test(prev.nodeValue)) prev.nodeValue = prev.nodeValue.replace(/\s*·\s*$/, "");
          else if (next && next.nodeType === 3 && /^\s*·/.test(next.nodeValue)) next.nodeValue = next.nodeValue.replace(/^\s*·\s*/, "");
          var li = a.parentNode;
          if (li && li.tagName === "LI" && li.textContent.trim() === a.textContent.trim()) { li.parentNode.removeChild(li); continue; }
        }
        if (a.parentNode) a.parentNode.removeChild(a);
      }
    };
    if (document.body) tidy(); else document.addEventListener("DOMContentLoaded", tidy);
  } catch (err) { /* ignore */ }
})();
