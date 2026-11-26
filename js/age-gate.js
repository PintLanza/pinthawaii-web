/* PintHawaii 21+ age gate and cookie/privacy notice.
   Accessible: dialog, labelled buttons, focus trap, Escape does not skip the gate. */
(function () {
  var AGE_KEY = "pinthawaii.ageGate.v1";
  var COOKIE_KEY = "pinthawaii.cookieNotice.v1";
  var AGE = (window.PH && window.PH.ageLimit) || 21;

  function acceptedAge() {
    try { return localStorage.getItem(AGE_KEY) === "21plus"; } catch (e) { return false; }
  }
  function acceptedCookies() {
    try { return localStorage.getItem(COOKIE_KEY) === "seen"; } catch (e) { return false; }
  }
  function setAge() {
    try { localStorage.setItem(AGE_KEY, "21plus"); } catch (e) {}
  }
  function setCookies() {
    try { localStorage.setItem(COOKIE_KEY, "seen"); } catch (e) {}
  }

  function trap(root) {
    var focusables = root.querySelectorAll("button, a[href]");
    if (!focusables.length) return;
    focusables[0].focus();
    root.addEventListener("keydown", function (ev) {
      if (ev.key !== "Tab") {
        if (ev.key === "Escape") ev.preventDefault();
        return;
      }
      var list = Array.prototype.slice.call(root.querySelectorAll("button, a[href]"));
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault(); last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault(); first.focus();
      }
    });
  }

  function showCookie() {
    if (acceptedCookies()) return;
    var bar = document.createElement("div");
    bar.className = "ph-cookie";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Privacy and cookies notice");
    bar.innerHTML =
      "<p>PintHawaii stores a 21+ confirmation and a few preferences in your browser (not tracking cookies). " +
      "See the <a href=\"privacy/\">privacy policy</a>. " +
      "Prices can change, check with the venue. Please drink responsibly.</p>" +
      "<button type=\"button\" aria-label=\"Accept privacy notice\">OK</button>";
    document.body.appendChild(bar);
    bar.querySelector("button").addEventListener("click", function () {
      setCookies();
      bar.hidden = true;
    });
  }

  function showDenied(card) {
    card.innerHTML =
      "<div class=\"ph-gate-denied\">" +
      "<h2 id=\"ph-gate-title\">You must be " + AGE + " or over</h2>" +
      "<p>PintHawaii lists drinks and happy hours in Hawaii. You need to be of legal drinking age in the United States (21+) to use this site.</p>" +
      "<p>If you are under 21, please leave this site. Please drink responsibly. Never drink and drive.</p>" +
      "</div>";
  }

  function showGate() {
    var wrap = document.createElement("div");
    wrap.className = "ph-gate";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "ph-gate-title");
    wrap.innerHTML =
      "<div class=\"ph-gate-card\">" +
      "<h2 id=\"ph-gate-title\">Are you " + AGE + " or over?</h2>" +
      "<p>PintHawaii is for adults of legal drinking age in the United States (21+). By continuing you confirm you are " + AGE + " or over.</p>" +
      "<p>Please drink responsibly. Prices can change, check with the venue.</p>" +
      "<div class=\"ph-gate-actions\">" +
      "<button type=\"button\" class=\"ph-gate-yes\">I am " + AGE + " or over</button>" +
      "<button type=\"button\" class=\"ph-gate-no\">I am under " + AGE + "</button>" +
      "</div></div>";
    document.body.appendChild(wrap);
    var yes = wrap.querySelector(".ph-gate-yes");
    var no = wrap.querySelector(".ph-gate-no");
    yes.addEventListener("click", function () {
      setAge();
      wrap.hidden = true;
      wrap.setAttribute("aria-hidden", "true");
      showCookie();
    });
    no.addEventListener("click", function () {
      showDenied(wrap.querySelector(".ph-gate-card"));
    });
    trap(wrap);
  }

  function start() {
    if (acceptedAge()) showCookie();
    else showGate();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
