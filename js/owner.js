/* PintHawaii owner dashboard. Private emailed link or email + password login. Token stored on this device for the My bar button. */
(function () {
  const PREVIEW_URL = document.documentElement.getAttribute("data-owner-preview") || "";
  const READ_ONLY = !!PREVIEW_URL;
  if (READ_ONLY) {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const opts = Object.assign({}, init || {});
      const headers = new Headers(opts.headers || (input && input.headers) || {});
      headers.set("X-PL-Preview", "1");
      opts.headers = headers;
      return originalFetch(input, opts);
    };
  }
  const API = READ_ONLY ? PREVIEW_URL : "/api/community.php";
  const AUTH = READ_ONLY ? PREVIEW_URL : "/api/owner-auth.php";
  const OWNER_KEY = "pinthawaii.owner";
  const FE_INTENT_KEY = "pinthawaii.featureEvent";
  const params = new URLSearchParams(location.search);
  function readStoredOwner() {
    try {
      const o = JSON.parse(localStorage.getItem(OWNER_KEY) || "null");
      if (o && o.token && /^[a-f0-9]{32,128}$/i.test(String(o.token))) return o;
    } catch (e) { /* ignore */ }
    return null;
  }
  function rememberOwner(tok, payload) {
    if (READ_ONLY || !tok || !/^[a-f0-9]{32,128}$/i.test(String(tok))) return;
    try {
      localStorage.setItem(OWNER_KEY, JSON.stringify({
        token: tok,
        barId: payload && payload.barId ? payload.barId : "",
        name: payload && payload.name ? payload.name : ""
      }));
    } catch (e) { /* ignore */ }
  }
  function forgetOwner() {
    try { localStorage.removeItem(OWNER_KEY); } catch (e) { /* ignore */ }
  }
  let token = (params.get("t") || params.get("token") || "").trim();
  if (READ_ONLY) token = "";
  if (!READ_ONLY && !token) {
    const stored = readStoredOwner();
    if (stored) token = stored.token;
  }
  const resetToken = (params.get("reset") || "").trim();
  let authView = resetToken ? "reset" : "login";
  let skipSetPassword = false;
  let lang = window.PL_OWNER_LANG || ((localStorage.getItem("pinthawaii.lang") === "es") ? "es" : "en");
  let data = null;

  function t(key, vars) {
    const pack = (window.PL_I18N && (window.PL_I18N[lang] || window.PL_I18N.en)) || {};
    let s = pack[key] || (window.PL_I18N && window.PL_I18N.en && window.PL_I18N.en[key]) || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replaceAll("{" + k + "}", vars[k]); });
    return s;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function plHttpsUrl(u) {
    const s = String(u || "").trim();
    if (!s) return "";
    try {
      const x = new URL(s);
      if (x.protocol !== "https:") return "";
      if (!x.hostname || !x.hostname.includes(".")) return "";
      return x.href;
    } catch (e) { return ""; }
  }
  function plFacebookUrl(u) {
    const href = plHttpsUrl(u);
    if (!href) return "";
    const host = new URL(href).hostname.replace(/^www\./i, "").toLowerCase();
    if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com" || host.endsWith(".fb.com")) return href;
    return "";
  }
  function fmtExpiry(iso) {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso || "");
      return d.toLocaleTimeString(lang === "es" ? "es-ES" : "en-GB", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return String(iso || "");
    }
  }
  function sizeLabel(id) {
    const map = { cana: "sizeCana", jarra: "sizeJarra", pint: "sizePint", glass: "sizeGlass", bottle: "sizeBottle", shot: "sizeShot", large: "sizeLarge", small: "sizeSmall", serving: "sizeServing", single: "sizeSingle", double: "sizeDouble" };
    return t(map[id] || id);
  }
  function msg(text, isError) {
    const el = document.getElementById("owner-msg");
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || "";
    el.className = "owner-msg" + (isError ? " error" : "");
  }
  function dayKeys() { return [["1", "dayMon"], ["2", "dayTue"], ["3", "dayWed"], ["4", "dayThu"], ["5", "dayFri"], ["6", "daySat"], ["0", "daySun"]]; }
  const EVENT_DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
  const EVENT_DOW_KEYS = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"];
  function todayStamp() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Canary", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }
  function formatEventClock(hm) {
    const m = String(hm || "").match(/^(\d{1,2}):([0-5]\d)/);
    if (!m) return String(hm || "");
    const h = Number(m[1]);
    const min = m[2];
    if (lang === "es") return String(h).padStart(2, "0") + ":" + min;
    const suffix = h >= 12 ? "pm" : "am";
    const h12 = (h % 12) || 12;
    return h12 + ":" + min + suffix;
  }
  function eventRecurWhenFromBlock(block) {
    const days = [...block.querySelectorAll("input[name='recur-day']:checked")].map(function (i) { return Number(i.value); });
    const names = EVENT_DOW_ORDER.filter(function (d) { return days.indexOf(d) !== -1; }).map(function (d) { return t(EVENT_DOW_KEYS[d]); }).join(", ");
    const start = String((block.querySelector("[name=start]") || {}).value || "").slice(0, 5);
    if (!names) return start ? formatEventClock(start) : t("eventsTimeNotSet");
    if (start) return t("eventsEvery", { days: names, time: formatEventClock(start) });
    return t("eventsEveryNoTime", { days: names });
  }
  function ownerEventDayChips() {
    return EVENT_DOW_ORDER.map(function (d) {
      return "<label class='day'><input type='checkbox' name='recur-day' value='" + d + "'> " + esc(t(EVENT_DOW_KEYS[d])) + "</label>";
    }).join("");
  }
  function ownerEventBlockHtml(n, evCats) {
    return "<div class='card event-block' data-event-index='" + n + "'>"
      + "<h2>" + esc(t("eventsEventN", { n: String(n) })) + "</h2>"
      + "<label>" + esc(lang === "es" ? "Título" : "Title") + "</label>"
      + "<input type='text' name='title' required maxlength='80'>"
      + "<label>" + esc(t("eventsDate") !== "eventsDate" ? t("eventsDate") : "Date") + "</label>"
      + "<input type='date' name='date' required min='" + todayStamp() + "'>"
      + "<label>" + esc(t("hhStart")) + "</label>"
      + "<input type='time' name='start'>"
      + "<label>" + esc(t("hhEnd")) + "</label>"
      + "<input type='time' name='end'>"
      + "<label>" + esc(t("eventsDesc") !== "eventsDesc" ? t("eventsDesc") : "Description") + "</label>"
      + "<textarea name='description' required maxlength='280' rows='3'></textarea>"
      + "<div class='chip-label'>" + esc(t("eventsCategory") !== "eventsCategory" ? t("eventsCategory") : "Type") + "</div>"
      + "<div class='chips' data-event-cats>" + evCats.map(function (row) {
        return "<button type='button' class='chip' data-event-cat='" + row[0] + "'>" + esc(t(row[1])) + "</button>";
      }).join("") + "</div>"
      + "<input type='hidden' name='category' value=''>"
      + "<label class='toggle'><span>" + esc(t("ownerWeekly")) + "</span><input type='checkbox' name='recur' value='weekly'></label>"
      + "<div class='event-weekly-extra' hidden>"
      + "<div class='chip-label'>" + esc(t("eventsDays")) + "</div>"
      + "<div class='days weekly-days'>" + ownerEventDayChips() + "</div>"
      + "<p class='event-preview' hidden><span>" + esc(t("eventsShowsAs")) + "</span><br><strong class='event-preview-line'></strong></p>"
      + "</div></div>";
  }
  function updateOwnerEventPreview(block) {
    const extra = block.querySelector(".event-weekly-extra");
    const weekly = block.querySelector("[name=recur]");
    const on = !!(weekly && weekly.checked);
    if (extra) extra.hidden = !on;
    const preview = block.querySelector(".event-preview");
    const line = block.querySelector(".event-preview-line");
    if (!on || !preview || !line) { if (preview) preview.hidden = true; return; }
    const days = block.querySelectorAll("input[name='recur-day']:checked").length;
    if (!days) { preview.hidden = true; return; }
    line.textContent = eventRecurWhenFromBlock(block);
    preview.hidden = false;
  }
  function bindOwnerEventBlock(block) {
    const cats = block.querySelector("[data-event-cats]");
    const catInput = block.querySelector("[name=category]");
    if (cats && catInput && !cats.dataset.bound) {
      cats.dataset.bound = "1";
      cats.addEventListener("click", function (ev) {
        const btn = ev.target.closest("[data-event-cat]");
        if (!btn) return;
        ev.preventDefault();
        const id = btn.getAttribute("data-event-cat") || "";
        const on = catInput.value === id;
        catInput.value = on ? "" : id;
        cats.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("on", c === btn && !on); });
      });
    }
    const weekly = block.querySelector("[name=recur]");
    const dateInput = block.querySelector("[name=date]");
    if (weekly && !weekly.dataset.bound) {
      weekly.dataset.bound = "1";
      weekly.addEventListener("change", function () {
        if (weekly.checked) {
          const checked = block.querySelectorAll("input[name='recur-day']:checked");
          if (!checked.length && dateInput && dateInput.value) {
            try {
              const w = new Date(dateInput.value + "T12:00:00").getDay();
              const box = block.querySelector("input[name='recur-day'][value='" + w + "']");
              if (box) box.checked = true;
            } catch (e) { /* ignore */ }
          }
        }
        updateOwnerEventPreview(block);
      });
    }
    block.querySelectorAll("input[name='recur-day'], [name=start], [name=date]").forEach(function (el) {
      if (el.dataset.previewBound) return;
      el.dataset.previewBound = "1";
      el.addEventListener("change", function () { updateOwnerEventPreview(block); });
      el.addEventListener("input", function () { updateOwnerEventPreview(block); });
    });
    updateOwnerEventPreview(block);
  }
  function ownerEventBlockEmpty(block) {
    const val = function (name) { return String((block.querySelector("[name='" + name + "']") || {}).value || "").trim(); };
    const days = block.querySelectorAll("input[name='recur-day']:checked").length;
    const weekly = block.querySelector("[name=recur]") && block.querySelector("[name=recur]").checked;
    return !val("title") && !val("description") && !val("start") && !val("end") && !val("category") && !weekly && !days;
  }
  function collectOwnerEventBlock(block) {
    const val = function (name) { return String((block.querySelector("[name='" + name + "']") || {}).value || "").trim(); };
    const weekly = !!(block.querySelector("[name=recur]") && block.querySelector("[name=recur]").checked);
    const days = [...block.querySelectorAll("input[name='recur-day']:checked")].map(function (i) { return i.value; });
    return {
      title: val("title"),
      date: val("date"),
      start: val("start").slice(0, 5),
      end: val("end").slice(0, 5),
      description: val("description"),
      category: val("category"),
      recur: weekly ? "weekly" : "",
      recur_days: weekly ? days.join(",") : ""
    };
  }


  function townLabel(tn) {
    if (!tn) return "";
    return lang === "es" ? (tn.nameEs || tn.name) : tn.name;
  }
  function townOptions(selected) {
    const towns = (Array.isArray(data && data.towns) ? data.towns.slice() : []).sort(function (a, b) {
      return townLabel(a).localeCompare(townLabel(b), lang === "es" ? "es" : "en");
    });
    return towns.map(function (tn) {
      return "<option value='" + esc(tn.id) + "'" + (tn.id === selected ? " selected" : "") + ">" + esc(townLabel(tn)) + "</option>";
    }).join("");
  }
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (window.__plOwnerLeaflet) return window.__plOwnerLeaflet;
    window.__plOwnerLeaflet = new Promise(function (resolve, reject) {
      if (!document.querySelector("link[data-pl-leaflet]")) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/vendor/leaflet/leaflet.css?v=35";
        css.setAttribute("data-pl-leaflet", "1");
        document.head.appendChild(css);
      }
      const s = document.createElement("script");
      s.src = "/vendor/leaflet/leaflet.js?v=35";
      s.onload = function () { resolve(window.L); };
      s.onerror = function () { reject(new Error("leaflet")); };
      document.head.appendChild(s);
    });
    return window.__plOwnerLeaflet;
  }
  function initOwnerPin() {
    const el = document.getElementById("owner-pin-map");
    if (!el || !data) return;
    const prof = data.profile || {};
    let lat = Number(prof.lat != null ? prof.lat : data.lat);
    let lng = Number(prof.lng != null ? prof.lng : data.lng);
    const towns = Array.isArray(data.towns) ? data.towns : [];
    const townSel = document.getElementById("owner-town");
    function townCenter(id) {
      const tn = towns.find(function (x) { return x.id === id; });
      if (tn && tn.lat != null) return { lat: Number(tn.lat), lng: Number(tn.lng) };
      return null;
    }
    if (!(lat >= 28.6 && lat <= 29.4 && lng >= -14.2 && lng <= -13.2)) {
      const c = townCenter((prof.townId || data.townId || (townSel && townSel.value) || ""));
      lat = c ? c.lat : 28.96;
      lng = c ? c.lng : -13.60;
    }
    loadLeaflet().then(function (L) {
      if (!document.getElementById("owner-pin-map")) return;
      if (data._pinMap) { try { data._pinMap.remove(); } catch (e) {} data._pinMap = null; }
      const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView([lat, lng], 16);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(map);
      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      function write(ll) {
        const la = document.getElementById("owner-lat");
        const ln = document.getElementById("owner-lng");
        if (la) la.value = String(Math.round(ll.lat * 1e7) / 1e7);
        if (ln) ln.value = String(Math.round(ll.lng * 1e7) / 1e7);
      }
      write(marker.getLatLng());
      marker.on("dragend", function () { write(marker.getLatLng()); });
      map.on("click", function (ev) { marker.setLatLng(ev.latlng); write(ev.latlng); });
      if (townSel) townSel.addEventListener("change", function () {
        const c = townCenter(townSel.value);
        if (!c) return;
        marker.setLatLng([c.lat, c.lng]);
        map.setView([c.lat, c.lng], 14);
        write({ lat: c.lat, lng: c.lng });
      });
      requestAnimationFrame(function () { map.invalidateSize(); });
      setTimeout(function () { map.invalidateSize(); }, 150);
      data._pinMap = map;
    }).catch(function () { /* map optional */ });
  }
  let ui = { period: "all", open: { "owner-sec-details": true } };

  function snapshotUi() {
    const open = {};
    document.querySelectorAll("details.owner-section").forEach(function (d) {
      if (d.id && d.open) open[d.id] = true;
    });
    if (Object.keys(open).length) ui.open = open;
  }
  function isOpen(id, fallback) {
    if (ui.open && Object.prototype.hasOwnProperty.call(ui.open, id)) return !!ui.open[id];
    return !!fallback;
  }
  function section(id, title, bodyHtml, openDefault) {
    return "<details class='card owner-section' id='" + id + "'" + (isOpen(id, openDefault) ? " open" : "") + ">"
      + "<summary>" + esc(title) + "</summary>"
      + "<div class='owner-section-body'>" + bodyHtml + "</div></details>";
  }
  function syncChrome() {
    document.documentElement.lang = lang;
    document.title = t("ownerDashTitle") + " — PintHawaii";
    document.querySelectorAll(".lang-toggle [data-lang]").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-lang") === lang);
    });
    const sub = document.getElementById("owner-brand-sub");
    if (sub) sub.textContent = t("navMyBar");
  }
  function fmtVotes(n) {
    n = Number(n) || 0;
    return n > 0 ? ("+" + n) : String(n);
  }
  function statsForPeriod() {
    const st = (data && data.stats) || {};
    const week = st.week || {};
    const votesAll = (st.votes && st.votes.all) ? st.votes.all : { up: 0, down: 0 };
    const votesWeek = (st.votes && st.votes.week) ? st.votes.week : { up: 0, down: 0 };
    const src = (ui.period === "week") ? week : st;
    const votes = (ui.period === "week")
      ? (Number(votesWeek.up) || 0) - (Number(votesWeek.down) || 0)
      : (Number(votesAll.up) || 0) - (Number(votesAll.down) || 0);
    return {
      impressions: Number(src.impressions) || 0,
      details: Number(src.details) || 0,
      directions: Number(src.directions) || 0,
      website: Number(src.website) || 0,
      votes: votes
    };
  }
  function statCard(key, n, label, caption) {
    return "<div class='owner-stat' data-stat='" + key + "'><div class='owner-stat-n'>" + esc(String(n)) + "</div><div class='owner-stat-l'>" + esc(label) + "</div>"
      + (caption ? "<div class='owner-stat-c'>" + esc(caption) + "</div>" : "") + "</div>";
  }
  function paintStats() {
    if (data && data.canSeeStats === false) return;
    const s = statsForPeriod();
    const map = { impressions: s.impressions, details: s.details, directions: s.directions, website: s.website, votes: fmtVotes(s.votes) };
    Object.keys(map).forEach(function (k) {
      const el = document.querySelector(".owner-stat[data-stat='" + k + "'] .owner-stat-n");
      if (el) el.textContent = String(map[k]);
    });
    document.querySelectorAll("[data-stat-period]").forEach(function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-stat-period") === ui.period);
    });
  }


  function rowHtml(p, i, drinks, sizes) {
    const typeOpts = drinks.map((d) => "<option value='" + esc(d) + "'" + (d === p.drinkType ? " selected" : "") + ">" + esc(t(d) !== d ? t(d) : d) + "</option>").join("");
    const sizeOpts = sizes.map((s) => "<option value='" + esc(s) + "'" + (s === p.size ? " selected" : "") + ">" + esc(sizeLabel(s)) + "</option>").join("");
    return "<div class='owner-price-row' data-i='" + i + "'>"
      + "<input type='hidden' name='pid-" + i + "' value='" + esc(p.id || "") + "'>"
      + "<label class='owner-drink'>" + esc(t("drinkNameBrand"))
      + "<input type='text' name='drink-" + i + "' maxlength='60' required value='" + esc(p.drink || "") + "'></label>"
      + "<label>" + esc(t("fieldDrinkType"))
      + "<select name='type-" + i + "'>" + typeOpts + "</select></label>"
      + "<label>" + esc(t("fieldSize"))
      + "<select name='size-" + i + "'>" + sizeOpts + "</select></label>"
      + "<label>" + esc(t("fieldPrice"))
      + "<input type='number' name='price-" + i + "' min='0.5' max='30' step='0.05' required value='" + (p.price != null && p.price !== "" ? Number(p.price).toFixed(2) : "") + "'></label>"
      + "<label class='toggle'><span>HH</span><input type='checkbox' name='hh-" + i + "'" + (p.happyHour ? " checked" : "") + "></label>"
      + "</div>";
  }

  function authPost(doName, body) {
    return fetch(AUTH + "?do=" + encodeURIComponent(doName), {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body || {})
    }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })));
  }

  function authForm(title, intro, fields, cta, extra) {
    return "<div class='card owner-login-card'><h1>" + esc(title) + "</h1>"
      + (intro ? "<p class='disclaimer'>" + esc(intro) + "</p>" : "")
      + "<form id='owner-auth-form'>" + fields
      + "<div class='form-actions'><button class='btn btn-sun btn-block' type='submit'>" + esc(cta) + "</button></div></form>"
      + (extra || "") + "</div>";
  }

  function authScreenHtml() {
    if (authView === "forgot-sent") {
      return "<div class='card owner-login-card'><h1>" + esc(t("ownerForgotTitle")) + "</h1><p class='disclaimer'>" + esc(t("ownerForgotSent")) + "</p>"
        + "<p><button type='button' class='btn btn-ghost' id='owner-back-login'>" + esc(t("ownerBackToLogin")) + "</button></p></div>";
    }
    if (authView === "forgot") {
      return authForm(t("ownerForgotTitle"), t("ownerForgotIntro"),
        "<label>" + esc(t("ownerLoginEmail")) + "</label><input type='email' name='email' required maxlength='120' autocomplete='email'>",
        t("ownerForgotCta"),
        "<p><button type='button' class='btn btn-ghost' id='owner-back-login'>" + esc(t("ownerBackToLogin")) + "</button></p>");
    }
    if (authView === "reset") {
      return authForm(t("ownerResetTitle"), t("ownerSetPasswordIntro"),
        "<label>" + esc(t("ownerLoginPassword")) + "</label><input type='password' name='password' required minlength='10' maxlength='200' autocomplete='new-password'>"
        + "<label>" + esc(t("ownerPasswordConfirm")) + "</label><input type='password' name='confirm' required minlength='10' maxlength='200' autocomplete='new-password'>",
        t("ownerResetCta"),
        "<p><button type='button' class='btn btn-ghost' id='owner-back-login'>" + esc(t("ownerBackToLogin")) + "</button></p>");
    }
    return authForm(t("ownerLoginTitle"), t("ownerLoginIntro"),
      "<label>" + esc(t("ownerLoginEmail")) + "</label><input type='email' name='email' required maxlength='120' autocomplete='username'>"
      + "<label>" + esc(t("ownerLoginPassword")) + "</label>" + pwField("password", "current-password")
      + "<label class='toggle owner-remember'><span>" + esc(t("ownerRemember")) + "<small class='bar-meta'>" + esc(t("ownerRememberHint")) + "</small></span><input type='checkbox' name='remember' value='1' checked></label>",
      t("ownerLoginCta"),
      "<p class='disclaimer'>" + esc(t("ownerCreateAccountHint")) + "</p>"
      + "<p><a class='btn btn-ghost' id='owner-create-account' href='/#/list'>" + esc(t("ownerCreateAccount")) + "</a></p>"
      + "<p><button type='button' class='btn btn-ghost' id='owner-forgot-link'>" + esc(t("ownerLoginForgot")) + "</button></p>");
  }

  function bindAuth() {
    const back = document.getElementById("owner-back-login");
    if (back) back.addEventListener("click", function () { authView = "login"; msg("", false); render(); });
    const forgot = document.getElementById("owner-forgot-link");
    if (forgot) forgot.addEventListener("click", function () { authView = "forgot"; msg("", false); render(); });
    const form = document.getElementById("owner-auth-form");
    if (!form) return;
    bindPwToggles(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (authView === "forgot") {
        authPost("forgot", { email: (form.email.value || "").trim() }).then(function (res) {
          if (res.status === 429) { msg(t("ownerLoginRate"), true); return; }
          authView = "forgot-sent"; render();
        }).catch(function () { msg(t("formError"), true); });
        return;
      }
      if (authView === "reset") {
        const pw = form.password.value || "";
        const cf = form.confirm.value || "";
        if (pw !== cf) { msg(t("ownerPasswordMismatch"), true); return; }
        if (pw.length < 10) { msg(t("ownerPasswordWeak"), true); return; }
        authPost("set_password", { reset: resetToken, password: pw, confirm: cf }).then(function (res) {
          if (res.data && res.data.ok) { token = ""; loadOwner(""); }
          else if (res.data && res.data.error === "weak_password") msg(t("ownerPasswordWeak"), true);
          else if (res.data && res.data.error === "mismatch") msg(t("ownerPasswordMismatch"), true);
          else msg(t("ownerResetBad"), true);
        }).catch(function () { msg(t("formError"), true); });
        return;
      }
      authPost("login", { email: (form.email.value || "").trim(), password: form.password.value || "", remember: !!(form.remember && form.remember.checked) }).then(function (res) {
        if (res.data && res.data.ok) { token = ""; loadOwner(""); }
        else if (res.status === 429) msg(t("ownerLoginRate"), true);
        else msg(t("ownerLoginBad"), true);
      }).catch(function () { msg(t("formError"), true); });
    });
  }

  function bindAccount() {
    const setForm = document.getElementById("owner-set-password-form");
    if (setForm) setForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const pw = setForm.password.value || "";
      const cf = setForm.confirm.value || "";
      if (pw !== cf) { msg(t("ownerPasswordMismatch"), true); return; }
      if (pw.length < 10) { msg(t("ownerPasswordWeak"), true); return; }
      authPost("set_password", { token: token, password: pw, confirm: cf }).then(function (res) {
        if (res.data && res.data.ok) {
          if (data) { data.needsPassword = false; data.hasPassword = true; }
          msg("", false);
          render();
        } else if (res.data && res.data.error === "weak_password") msg(t("ownerPasswordWeak"), true);
        else if (res.data && res.data.error === "mismatch") msg(t("ownerPasswordMismatch"), true);
        else msg(t("formError"), true);
      }).catch(function () { msg(t("formError"), true); });
    });
    const later = document.getElementById("owner-set-later");
    if (later) later.addEventListener("click", function () { skipSetPassword = true; render(); });
    const logout = document.getElementById("owner-logout");
    if (logout) logout.addEventListener("click", function () {
      authPost("logout", {}).then(function () {
        forgetOwner();
        token = "";
        data = null;
        authView = "login";
        render();
      });
    });
    const dl = document.getElementById("owner-download-data");
    if (dl) dl.addEventListener("click", function () {
      const q = token ? ("?do=download&token=" + encodeURIComponent(token)) : "?do=download";
      window.location.href = AUTH + q;
    });
    const del = document.getElementById("owner-delete-account");
    if (del) del.addEventListener("click", function () {
      const typed = window.prompt(t("ownerDeleteConfirm"), "");
      if (typed == null) return;
      if (String(typed).trim().toUpperCase() !== "DELETE") return;
      authPost("delete", { token: token, confirm: "DELETE" }).then(function (res) {
        if (res.data && res.data.ok) {
          forgetOwner();
          token = "";
          data = null;
          authView = "login";
          render();
        } else msg(t("formError"), true);
      });
    });
  }

  function loadOwner(tok) {
    const q = tok ? ("?do=owner&token=" + encodeURIComponent(tok)) : "?do=owner";
    fetch(READ_ONLY ? PREVIEW_URL : (API + q), { headers: { "Accept": "application/json" }, credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
      .then(({ status, data: resp }) => {
        if (status === 200 && resp && resp.ok && resp.locked && resp.pending) { data = resp; stripOwnerTokenFromUrl(); render(); }
        else if (status === 200 && resp && resp.ok) { data = resp; rememberOwner(tok, data); stripOwnerTokenFromUrl(); applyFeatureIntent(); render(); v93AfterRender(); }
        else if (status === 409 && resp && resp.error === "not_enabled") {
          data = null;
          document.getElementById("owner-main").innerHTML = "<h1>" + esc(t("ownerTitle")) + "</h1><p class='verified-price-note'>" + esc(t("ownerNotEnabled")) + "</p>";
        } else if (!tok) {
          data = null;
          authView = "login";
          render();
        } else { data = null; document.getElementById("owner-main").innerHTML = "<p class='verified-price-note'>" + esc(t("ownerBadLink")) + "</p>"; }
      })
      .catch((err) => {
        try { console.error("owner load/render failed", err); } catch (e2) { /* ignore */ }
        document.getElementById("owner-main").innerHTML = "<p class='verified-price-note'>" + esc(t("formError")) + "</p>";
      });
  }

  function lockAdminPreview(main) {
    const banner = document.createElement("div");
    banner.className = "card owner-admin-preview-banner";
    const title = document.createElement("strong");
    title.textContent = "Admin view of " + ((data.profile && data.profile.name) || data.name || data.barId);
    const note = document.createElement("p");
    note.textContent = "Read-only preview — exactly the owner's layout. Saves, submits, billing, passwords and account actions are disabled. No owner session, bar views or stats are changed.";
    banner.append(title, note);
    main.prepend(banner);
    // Allowed: stats period switch and the vote card tools (browser-only: draw / print / download).
    const allowed = function (el) { return el.hasAttribute("data-stat-period") || !!el.closest(".owner-vote-card"); };
    main.querySelectorAll("input, textarea, select").forEach(function (el) { if (!allowed(el)) el.disabled = true; });
    main.querySelectorAll("button").forEach(function (el) { if (!allowed(el)) el.disabled = true; });
    main.querySelectorAll("a").forEach(function (a) { if (!allowed(a)) { a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); } });
    if (!main._previewLocked) {
      main._previewAllowed = allowed;
      main._previewLocked = true;
      main.addEventListener("submit", function (ev) { ev.preventDefault(); ev.stopImmediatePropagation(); }, true);
      main.addEventListener("click", function (ev) {
        const b = ev.target.closest("button,a");
        if (b && !allowed(b)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
      }, true);
    }
  }

  /* ===== v93: Secure your bar, pending preview, Messages from PintHawaii, referral stamps,
     All-in cover photo, featured events, voting notice, Log out of all devices. ===== */
  const IOS_OWNER = document.documentElement.classList.contains("pl-app-ios");
  const EXTRAS = "/api/extras.php";
  function pwField(name, ac) {
    return "<div class='pw-wrap'><input type='password' name='" + name + "' required minlength='10' maxlength='200' autocomplete='" + ac + "'>"
      + "<button type='button' class='btn btn-ghost btn-sm pw-toggle' data-pw-toggle aria-pressed='false'>" + esc(t("pwShow")) + "</button></div>";
  }
  function bindPwToggles(root) {
    root.querySelectorAll("[data-pw-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        const inp = b.parentNode.querySelector("input");
        if (!inp) return;
        const show = inp.type === "password";
        inp.type = show ? "text" : "password";
        b.textContent = t(show ? "pwHide" : "pwShow");
        b.setAttribute("aria-pressed", show ? "true" : "false");
      });
    });
  }
  function v93Post(doName, body, isForm) {
    const opts = { method: "POST", credentials: "same-origin", headers: { "Accept": "application/json" } };
    if (isForm) {
      if (token) body.append("token", token);
      opts.body = body;
    } else {
      opts.headers["Content-Type"] = "application/json";
      const b = Object.assign({}, body || {});
      if (token) b.token = token;
      opts.body = JSON.stringify(b);
    }
    return fetch(EXTRAS + "?do=" + encodeURIComponent(doName), opts)
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, data: j }; }).catch(function () { return { status: r.status, data: null }; }); });
  }
  function v93Date(iso) {
    if (!iso) return "";
    try {
      const d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
      return d.toLocaleDateString(lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch (e) { return String(iso); }
  }
  function v93Tx(m, key) {
    const es = lang === "es" && m[key + "Es"];
    return String(es || m[key] || "");
  }
  function v93ImgUrl(u) {
    if (!u) return "";
    return token ? (u + (u.indexOf("?") >= 0 ? "&" : "?") + "token=" + encodeURIComponent(token)) : u;
  }
  function v93NoticeHtml() {
    return "<div class='card owner-pinned-notice'><p class='owner-notice-from'>" + esc(t("signoffLiam")) + "</p>"
      + "<p>" + esc(t("votingNotice")) + "</p></div>";
  }
  function v93TopHtml(v) {
    let h = "";
    if (v.votingNotice) h += v93NoticeHtml();
    if (v.votingPaused) h += "<p class='verified-price-note owner-voting-paused'>" + esc(t("ownerVotingPaused")) + "</p>";
    if (v.notices && v.notices.loginBanner && !READ_ONLY) {
      h += "<div class='card owner-login-banner' id='owner-login-banner'><strong>" + esc(t("loginBannerTitle")) + "</strong>"
        + "<p class='disclaimer'>" + esc(t("loginBannerBody")) + "</p>"
        + "<p><button type='button' class='btn btn-ghost btn-sm' id='owner-login-banner-ok'>" + esc(t("loginBannerOk")) + "</button></p></div>";
    }
    h += v951TrialHtml(v.trial, !!v.allinPaid);
    h += v93BoardHtml(v.board);
    return h;
  }
  function v93BoardHtml(b) {
    if (!b) return "";
    const msgs = Array.isArray(b.messages) ? b.messages : [];
    const unread = Number(b.unread) || 0;
    const items = msgs.map(function (m) {
      const title = v93Tx(m, "title");
      const body = v93Tx(m, "body");
      const link = /^https:\/\//.test(m.link || "") || /^\/[^/]/.test(m.link || "") ? m.link : "";
      return "<article class='owner-board-msg" + (m.read ? "" : " is-unread") + (m.kind === "warning" ? " is-warning" : "") + "' data-board-id='" + esc(m.id) + "'>"
        + "<h3>" + esc(title)
        + (m.pinned ? " <span class='tag'>" + esc(t("boardPinned")) + "</span>" : "")
        + (m.kind === "warning" ? " <span class='tag warn'>" + esc(t("boardWarning")) + "</span>" : "")
        + (m.read ? "" : " <span class='tag unread'>" + esc(t("boardUnread")) + "</span>") + "</h3>"
        + "<p class='bar-meta'>" + esc(v93Date(m.date)) + "</p>"
        + "<p class='owner-board-body'>" + esc(body).replace(/\n/g, "<br>") + "</p>"
        + (m.image ? "<img class='owner-board-img' loading='lazy' alt='' src='" + esc(v93ImgUrl(m.image)) + "'>" : "")
        + (link ? "<p><a class='btn btn-ghost btn-sm' href='" + esc(link) + "'" + (/^https:/.test(link) ? " target='_blank' rel='noopener'" : "") + ">" + esc(m.linkLabel || link) + "</a></p>" : "")
        + (m.read ? "" : "<p><button type='button' class='btn btn-ghost btn-sm' data-board-read='" + esc(m.id) + "'>" + esc(t("boardMarkOne")) + "</button></p>")
        + "<p class='owner-board-from'>" + esc(m.from || t("signoffLiam")) + "</p></article>";
    }).join("");
    const head = esc(t("boardTitle")) + (unread ? " <span class='owner-unread-badge' aria-label='" + esc(t("boardUnread")) + "'>" + unread + "</span>" : "");
    const body = "<p class='disclaimer'>" + esc(t("boardPrivate")) + "</p>"
      + (unread ? "<p><button type='button' class='btn btn-ghost btn-sm' id='owner-board-all'>" + esc(t("boardMarkAll")) + "</button></p>" : "")
      + (items || "<p class='bar-meta'>" + esc(t("boardEmpty")) + "</p>");
    return "<details class='card owner-section owner-board' id='owner-sec-board'" + (isOpen("owner-sec-board", unread > 0) ? " open" : "") + ">"
      + "<summary>" + head + "</summary><div class='owner-section-body'>" + body + "</div></details>";
  }
  function v93AllinHtml(pending) {
    if (IOS_OWNER) return "";
    const items = [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return "<li>" + esc(t("allinItem" + i)) + "</li>"; }).join("");
    return "<div class='card owner-allin ios-hide'><span class='tag'>" + esc(t("allinOptional")) + "</span>"
      + "<h2>" + esc(t("allinTitle")) + "</h2><p><strong>" + esc(t("allinTrial")) + "</strong></p><ul>" + items + "</ul>"
      + "<p class='owner-allin-earn'>" + esc(t("allinItem9")) + "</p>"
      + (pending ? "<p class='disclaimer'>" + esc(t("allinAfterApproval")) + "</p>" : "<p><a class='btn btn-sun btn-block' href='/#/list'>" + esc(t("allinCta")) + "</a></p>")
      + "<p class='disclaimer'>" + esc(t("allinSmall")) + "</p></div>";
  }
  function v93LockedTiles(keys, label) {
    return "<div class='owner-lock-tiles'>" + keys.map(function (k) {
      return "<div class='owner-lock-tile'><span>" + esc(t(k)) + "</span>" + (label ? "<span class='tag'>" + esc(label) + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  }
  function v93PendingHtml() {
    return "<div class='owner-hero'><h1>" + esc(data.name || data.bar || "") + "</h1>"
      + (data.town ? "<p class='bar-meta'>" + esc(data.town) + "</p>" : "")
      + "<p class='owner-badges'><span class='tag'>" + esc(t("pendingBadge")) + "</span></p>"
      + "<p class='owner-saved'>" + esc(t("pendingIntro")) + "</p>"
      + "<p class='no-print'><button type='button' class='btn btn-ghost btn-sm' id='owner-logout'>" + esc(t("ownerLogout")) + "</button></p></div>"
      + v93NoticeHtml()
      + "<p class='verified-price-note'>" + esc(t("pendingBanner")) + "</p>"
      + "<div class='card owner-pending-preview' aria-hidden='true'>" + v93LockedTiles(["tileVotes", "tilePrices", "tileEvents", "tileHours", "tileVoteCard", "tileBoard", "tileReferral", "tileAccess"], "") + "</div>"
      + v93AllinHtml(true)
      + "<div class='card owner-account-card no-print'><h2>" + esc(t("ownerAccountTitle")) + "</h2>"
      + "<p class='disclaimer'>" + esc(t("accountSessionsNote")) + "</p>"
      + "<p><button type='button' class='btn btn-ghost btn-block' id='owner-logout-all'>" + esc(t("logoutAll")) + "</button></p></div>";
  }
  function v93SecureHtml() {
    const email = data.accountEmail || "";
    return "<div class='card owner-login-card owner-secure-card'><h1>" + esc(t("secureTitle")) + "</h1>"
      + "<p class='disclaimer'>" + esc(t("secureIntro")) + "</p>"
      + "<form id='owner-secure-form' novalidate>"
      + "<label>" + esc(t("claimEmailReq")) + "</label><input type='email' name='email' required maxlength='120' autocomplete='username' value='" + esc(email) + "'>"
      + "<p class='field-error' data-err='email' hidden></p>"
      + "<label>" + esc(t("claimPassword")) + "</label>" + pwField("password", "new-password")
      + "<p class='disclaimer'>" + esc(t("claimPasswordHint")) + "</p><p class='field-error' data-err='password' hidden></p>"
      + "<label>" + esc(t("claimPasswordConfirm")) + "</label>" + pwField("confirm", "new-password")
      + "<p class='field-error' data-err='confirm' hidden></p>"
      + "<div class='form-actions'><button class='btn btn-sun btn-block' type='submit'>" + esc(t("secureCta")) + "</button></div></form>"
      + (token ? "<p class='disclaimer'>" + esc(t("secureNote")) + "</p>" : "")
      + "</div>" + (data.v93 && data.v93.votingNotice ? v93NoticeHtml() : "");
  }
  function v93FieldErr(form, field, text) {
    const el = form.querySelector("[data-err='" + field + "']");
    if (el) { el.hidden = !text; el.textContent = text || ""; }
  }
  function v93BindSecure(main) {
    const form = document.getElementById("owner-secure-form");
    if (!form) return;
    bindPwToggles(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const email = String(form.email.value || "").trim();
      const pw = form.password.value || "";
      const cf = form.confirm.value || "";
      v93FieldErr(form, "email", email ? "" : t("claimEmailRequired"));
      v93FieldErr(form, "password", pw.length >= 10 ? "" : t("claimPasswordShort"));
      v93FieldErr(form, "confirm", pw === cf ? "" : t("claimPasswordMismatch"));
      if (!email || pw.length < 10 || pw !== cf) return;
      authPost("secure", { token: token, email: email, password: pw, confirm: cf }).then(function (res) {
        if (res.data && res.data.ok) { msg(t("secureDone"), false); loadOwner(token); return; }
        const err = res.data && res.data.error;
        if (err === "email_in_use") v93FieldErr(form, "email", t("secureEmailInUse"));
        else if (err === "validation") {
          const f = (res.data.fields || []);
          if (f.indexOf("email") >= 0) v93FieldErr(form, "email", t("claimEmailRequired"));
          if (f.indexOf("password") >= 0) v93FieldErr(form, "password", t("claimPasswordShort"));
          if (f.indexOf("confirm") >= 0) v93FieldErr(form, "confirm", t("claimPasswordMismatch"));
        } else if (err === "already_secured") loadOwner(token);
        else if (res.status === 429) msg(t("ownerLoginRate"), true);
        else msg(t("formError"), true);
      }).catch(function () { msg(t("formError"), true); });
    });
  }
  function v93BindCommon(main, withLogout) {
    const logout = withLogout ? document.getElementById("owner-logout") : null;
    if (logout) logout.addEventListener("click", function () {
      authPost("logout", {}).then(function () { forgetOwner(); token = ""; data = null; authView = "login"; render(); });
    });
    const all = document.getElementById("owner-logout-all");
    if (all) all.addEventListener("click", function () {
      if (!window.confirm(t("logoutAllConfirm"))) return;
      authPost("logout_all", { token: token }).then(function () {
        authPost("logout", {}).finally(function () { forgetOwner(); token = ""; data = null; authView = "login"; render(); });
      });
    });
  }
  function v93StatusLabel(f) {
    if (!f) return "";
    if (f.status === "live") return t("feStatusLive");
    if (f.status === "awaiting_payment") return t("feStatusAwait");
    if (f.status === "rejected") return t("feStatusRejected");
    return t("feStatusPending");
  }
  function readFeatureIntentIds() {
    const ids = [];
    const seen = {};
    const add = function (id) {
      const s = String(id || "").trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      ids.push(s);
    };
    const q = params.get("feature");
    if (q) String(q).split(",").forEach(add);
    try {
      const j = JSON.parse(sessionStorage.getItem(FE_INTENT_KEY) || "null");
      if (j && Array.isArray(j.ids)) j.ids.forEach(add);
    } catch (e) { /* ignore */ }
    return ids;
  }
  function applyFeatureIntent() {
    if (READ_ONLY) return;
    const ids = readFeatureIntentIds();
    if (!ids.length) return;
    if (!ui.open) ui.open = {};
    ui.open["owner-sec-featured"] = true;
    ui.featureTargetIds = ids;
    try { sessionStorage.removeItem(FE_INTENT_KEY); } catch (e) { /* ignore */ }
    if (params.get("feature")) {
      try { history.replaceState({}, "", "/owner/"); } catch (e) { /* ignore */ }
      params.delete("feature");
    }
  }
  function ownerFeAskHtml(ask, allin) {
    if (!ask || !ask.ids || !ask.ids.length) return "";
    const weekly = !!ask.weekly;
    const yes = allin ? t("feAskYesFree") : (weekly ? t("feAskYesWeekly") : t("feAskYes"));
    const body = allin ? t("feAskBodyAllin") : t("feAskBody");
    const canPay = !IOS_OWNER;
    const id = esc(ask.ids[0]);
    let h = "<div class='card fe-ask' id='owner-fe-ask'>"
      + "<h2>" + esc(t("feAskTitle")) + "</h2>"
      + "<p class='disclaimer'>" + esc(t("feAskSent")) + "</p>"
      + "<p>" + esc(body) + "</p>";
    if (allin || canPay) {
      h += "<label class='owner-fe-photo-label'>" + esc(t("fePhoto")) + "<input type='file' accept='image/jpeg,image/png,image/webp' data-fe-photo></label>"
        + "<div class='fe-ask-actions'>"
        + "<button type='button' class='btn btn-fe' id='owner-fe-ask-yes' data-fe-request='" + id + "'>" + esc(yes) + "</button>"
        + "<button type='button' class='btn btn-ghost btn-block' id='owner-fe-ask-no'>" + esc(t("feAskNo")) + "</button>"
        + "</div>";
    } else {
      h += "<div class='fe-ask-actions'><button type='button' class='btn btn-ghost btn-block' id='owner-fe-ask-no'>" + esc(t("feAskNo")) + "</button></div>";
    }
    h += "</div>";
    return h;
  }
  function v93FeaturedHtml(fe, allin) {
    if (!fe) return "";
    const events = Array.isArray(fe.events) ? fe.events : [];
    const canPay = !IOS_OWNER;
    let body = "<p class='disclaimer'>" + esc(allin ? t("feIntroAllin") : t("feIntroPaid")) + "</p>"
      + "<p class='disclaimer'>" + esc(t("feShowsOn")) + "</p>";
    if (!events.length) body += "<p class='bar-meta'>" + esc(t("feNoEvents")) + "</p>";
    const want = ui.featureTargetIds || [];
    if (want.length && !events.some(function (ev) { return want.indexOf(String(ev.eventId)) !== -1; })) {
      body += "<p class='disclaimer'>" + esc(t("feAskPending")) + "</p>";
    }
    events.forEach(function (ev) {
      const f = ev.feature;
      const active = f && (f.status === "pending" || f.status === "live" || f.status === "awaiting_payment");
      const when = ev.weekly ? t("eventWeekly") : v93Date(ev.date);
      const target = ui.featureTargetIds && ui.featureTargetIds.indexOf(String(ev.eventId)) !== -1;
      body += "<div class='owner-fe-row" + (target ? " is-fe-target" : "") + "' data-fe-event='" + esc(ev.eventId) + "'>"
        + "<p><strong>" + esc(ev.title) + "</strong><br><span class='bar-meta'>" + esc(when) + (ev.start ? " · " + esc(formatEventClock(ev.start)) : "") + "</span></p>";
      if (f) {
        body += "<p><span class='tag" + (f.status === "live" ? " featured" : "") + "'>" + esc(v93StatusLabel(f)) + "</span>"
          + (f.photo === "pending" ? " <span class='tag'>" + esc(t("fePhotoPending")) + "</span>" : "") + "</p>";
        if (f.photoUrl && f.photo !== "rejected") body += "<img class='owner-fe-photo' loading='lazy' alt='' src='" + esc(v93ImgUrl(f.photoUrl)) + "'>";
      }
      if (active) {
        body += "<p><button type='button' class='btn btn-ghost btn-sm' data-fe-cancel='" + esc(f.id) + "'>" + esc(f.plan === "weekly" ? t("feStopWeekly") : t("feStop")) + "</button></p>";
      } else if (allin || canPay) {
        const label = allin ? t("feFeatureFree") : (ev.weekly ? t("feFeatureWeekly") : t("feFeatureOnce"));
        const blocked = allin && fe.allinSlotUsed;
        body += "<label class='owner-fe-photo-label'>" + esc(t("fePhoto")) + "<input type='file' accept='image/jpeg,image/png,image/webp' data-fe-photo></label>"
          + "<p><button type='button' class='btn btn-fe' data-fe-request='" + esc(ev.eventId) + "'" + (blocked ? " disabled" : "") + ">" + esc(label) + "</button></p>"
          + (blocked ? "<p class='disclaimer'>" + esc(t("feOneAtATime")) + "</p>" : "");
      }
      body += "</div>";
    });
    return section("owner-sec-featured", t("feTitle"), body, false);
  }
  function v93CoverHtml(c) {
    c = c || {};
    let body = "<p class='disclaimer'>" + esc(t("coverIntro")) + "</p>";
    if (c.live) body += "<p><span class='tag featured'>" + esc(t("coverLive")) + "</span></p><img class='owner-cover-img' loading='lazy' alt='' src='" + esc(c.live.url) + "'>";
    if (c.pending) body += "<p><span class='tag'>" + esc(t("coverPending")) + "</span></p><img class='owner-cover-img' loading='lazy' alt='' src='" + esc(v93ImgUrl(c.pending.url)) + "'>";
    body += "<label class='btn btn-ghost btn-block owner-file-btn'>" + esc(c.live || c.pending ? t("coverReplace") : t("coverUpload"))
      + "<input type='file' accept='image/jpeg,image/png,image/webp' id='owner-cover-file' hidden></label>";
    return section("owner-sec-cover", t("coverTitle"), body, false);
  }
  function v93ReferralHtml(r) {
    if (!r || !r.code) return "";
    const n = Math.min(Number(r.stamps) || 0, Number(r.need) || 5);
    let dots = "";
    for (let i = 0; i < (Number(r.need) || 5); i++) dots += "<span class='ref-stamp" + (i < n ? " on" : "") + "' aria-hidden='true'>" + (i < n ? "★" : "") + "</span>";
    const list = (r.referrals || []).map(function (x) {
      const st = x.status === "counted" ? t("refCounted") : x.status === "rejected" ? t("refRejected") : t("refPending");
      return "<li>" + esc(x.name) + " <span class='tag'>" + esc(st) + "</span> <span class='bar-meta'>" + esc(v93Date(x.date)) + "</span></li>";
    }).join("");
    const body = "<p class='owner-ref-sub'>" + esc(t("refSub")) + "</p>"
      + "<div class='ref-stamps' role='img' aria-label='" + esc(t("refCount", { n: String(n) })) + "'>" + dots + "</div>"
      + "<p class='bar-meta'>" + esc(t("refCount", { n: String(n) })) + "</p>"
      + (r.comp && r.comp.until ? "<p class='verified-price-note'>" + esc(t("refCompActive", { date: v93Date(r.comp.until) })) + "</p>" : "")
      + "<label>" + esc(t("refCode")) + "</label><p class='owner-ref-code'><code>" + esc(r.code) + "</code></p>"
      + "<label>" + esc(t("refLink")) + "</label><input type='text' readonly value='" + esc(r.link) + "' id='owner-ref-link'>"
      + "<p class='owner-ref-actions'><button type='button' class='btn btn-ghost btn-sm' id='owner-ref-copy'>" + esc(t("refCopy")) + "</button>"
      + (navigator.share ? " <button type='button' class='btn btn-ghost btn-sm' id='owner-ref-share'>" + esc(t("refShare")) + "</button>" : "") + "</p>"
      + "<p class='disclaimer'>" + esc(t("refHow")) + "</p>"
      + (list ? "<div class='chip-label'>" + esc(t("refList")) + "</div><ul class='owner-ref-list'>" + list + "</ul>" : "");
    return section("owner-sec-referral", t("refTitle"), body, false);
  }
  /** v95.1 Invite a bar: 30-day All-in free trial (no card, never auto-charges). The pay button is web-only (hidden in the store apps). */
  function v951TrialHtml(tr, paid) {
    if (!tr || !tr.active) return "";
    if (tr.paid) return "<div class='card owner-trial' id='owner-trial'><p><strong>" + esc(t("trialPaid", { date: v93Date(tr.until) })) + "</strong></p></div>";
    const n = tr.daysLeft;
    const head = n === null || n === undefined ? "" : n <= 0 ? t("trialLastDay") : n === 1 ? t("trialLeft1") : t("trialLeft", { n: n });
    return "<div class='card owner-trial' id='owner-trial'>" + (head ? "<h2>" + esc(head) + "</h2>" : "")
      + "<p class='disclaimer'>" + esc(t("trialNote")) + "</p>"
      + (paid || IOS_OWNER ? "" : "<p class='ios-hide'><a class='btn btn-sun btn-block' href='/#/list' id='owner-trial-keep'>" + esc(t("trialKeep")) + "</a></p>")
      + "</div>";
  }
  function v93SectionsHtml(v) {
    const allin = !!v.allin;
    let h = "";
    if (allin) h += v93CoverHtml(v.cover);
    if (!IOS_OWNER || allin) h += v93FeaturedHtml(v.featured, allin);
    if (!IOS_OWNER) h += v93ReferralHtml(v.referral);
    if (!allin && !IOS_OWNER) {
      h += "<div class='card owner-locked-allin ios-hide'>" + v93LockedTiles(["tileStats", "tilePriceLock", "tileStampCard", "tileFeatured", "tileCover"], t("includedAllin")) + "</div>";
      h += v93AllinHtml(false);
    }
    return h;
  }
  function v93Refresh(patch) {
    if (!data) return;
    data.v93 = Object.assign({}, data.v93 || {}, patch || {});
    snapshotUi(); render();
  }
  function v93ImgError(err) {
    if (err === "bad_type") return t("imgBadType");
    if (err === "too_large") return t("imgTooBig");
    if (err === "bad_size") return t("imgTooSmall");
    if (err === "must_secure") return t("ownerMustSecure");
    if (err === "one_at_a_time") return t("feOneAtATime");
    if (err === "payments_not_configured" || err === "checkout_failed") return t("fePayNotReady");
    return t("formError");
  }
  function v93Bind(main) {
    v93BindCommon(main, false);
    if (READ_ONLY) return;
    const bannerOk = document.getElementById("owner-login-banner-ok");
    if (bannerOk) bannerOk.addEventListener("click", function () {
      v93Post("notice_done", { notice: "login_banner" });
      const v = data.v93 || {}; v.notices = Object.assign({}, v.notices || {}, { loginBanner: false });
      v93Refresh({ notices: v.notices });
    });
    main.querySelectorAll("[data-board-read]").forEach(function (b) {
      b.addEventListener("click", function () {
        const id = b.getAttribute("data-board-read");
        v93Post("board_read", { id: id }).then(function (res) {
          if (!(res.data && res.data.ok)) return;
          const bd = (data.v93 && data.v93.board) || { messages: [] };
          (bd.messages || []).forEach(function (m) { if (m.id === id) m.read = true; });
          bd.unread = res.data.unread;
          if (!ui.open) ui.open = {}; ui.open["owner-sec-board"] = true;
          v93Refresh({ board: bd });
        });
      });
    });
    const allRead = document.getElementById("owner-board-all");
    if (allRead) allRead.addEventListener("click", function () {
      v93Post("board_read", {}).then(function (res) {
        if (!(res.data && res.data.ok)) return;
        const bd = (data.v93 && data.v93.board) || { messages: [] };
        (bd.messages || []).forEach(function (m) { m.read = true; });
        bd.unread = 0;
        v93Refresh({ board: bd });
      });
    });
    const copy = document.getElementById("owner-ref-copy");
    if (copy) copy.addEventListener("click", function () {
      const inp = document.getElementById("owner-ref-link");
      const val = inp ? inp.value : "";
      const done = function () { copy.textContent = t("refCopied"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).then(done).catch(function () { if (inp) { inp.select(); document.execCommand("copy"); done(); } });
      else if (inp) { inp.select(); try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ } }
    });
    const share = document.getElementById("owner-ref-share");
    if (share) share.addEventListener("click", function () {
      const r = (data.v93 && data.v93.referral) || {};
      navigator.share({ text: t("refShareText", { code: r.code || "", link: r.link || "" }) }).catch(function () {});
    });
    const cover = document.getElementById("owner-cover-file");
    if (cover) cover.addEventListener("change", function () {
      const f = cover.files && cover.files[0];
      if (!f) return;
      if (f.size > 8 * 1024 * 1024) { msg(t("imgTooBig"), true); return; }
      const fd = new FormData(); fd.append("photo", f);
      msg("…", false);
      v93Post("cover_upload", fd, true).then(function (res) {
        if (res.data && res.data.ok) { msg(t("coverSent"), false); if (!ui.open) ui.open = {}; ui.open["owner-sec-cover"] = true; v93Refresh({ cover: res.data.cover }); }
        else msg(v93ImgError(res.data && res.data.error), true);
      }).catch(function () { msg(t("formError"), true); });
    });
    main.querySelectorAll("[data-fe-request]").forEach(function (b) {
      b.addEventListener("click", function () {
        const row = b.closest(".owner-fe-row, .fe-ask");
        const file = row && row.querySelector("[data-fe-photo]");
        const f = file && file.files && file.files[0];
        if (f && f.size > 8 * 1024 * 1024) { msg(t("imgTooBig"), true); return; }
        const fd = new FormData();
        fd.append("eventId", b.getAttribute("data-fe-request"));
        if (f) fd.append("photo", f);
        b.disabled = true;
        msg("…", false);
        v93Post("fe_request", fd, true).then(function (res) {
          const d = res.data || {};
          if (d.ok && d.checkoutUrl && /^https:\/\/checkout\.stripe\.com\//.test(d.checkoutUrl)) { ui.askFeature = null; window.location.href = d.checkoutUrl; return; }
          if (d.ok) { ui.askFeature = null; msg(t("feDone"), false); if (!ui.open) ui.open = {}; ui.open["owner-sec-featured"] = true; v93Refresh({ featured: d.featured }); return; }
          b.disabled = false;
          msg(v93ImgError(d.error), true);
          if (d.featured) v93Refresh({ featured: d.featured });
        }).catch(function () { b.disabled = false; msg(t("formError"), true); });
      });
    });
    main.querySelectorAll("[data-fe-cancel]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!window.confirm(t("feStopConfirm"))) return;
        v93Post("fe_cancel", { id: b.getAttribute("data-fe-cancel") }).then(function (res) {
          if (res.data && res.data.featured) v93Refresh({ featured: res.data.featured });
          if (!(res.data && res.data.ok)) msg(t("formError"), true);
        });
      });
    });
  }
  /* Referral pop-ups (stamp earned / reward unlocked) and ?fe=done|cancel return from Stripe. */
  let v93FeNoticeShown = false;
  function v93AfterRender() {
    if (READ_ONLY || !data || !data.v93) return;
    const target = document.querySelector(".owner-fe-row.is-fe-target");
    if (target && typeof target.scrollIntoView === "function") {
      try { target.scrollIntoView({ block: "center" }); } catch (e) { /* ignore */ }
    }
    if (!v93FeNoticeShown) {
      v93FeNoticeShown = true;
      const fe = params.get("fe");
      if (fe === "done") msg(t("feDone"), false);
      else if (fe === "cancel") msg(t("feCancelled"), false);
      if (fe) { try { history.replaceState({}, "", "/owner/"); } catch (e) { /* ignore */ } }
    }
    const r = data.v93.referral;
    const pop = r && Array.isArray(r.popups) && r.popups[0];
    if (!pop || document.getElementById("owner-ref-pop")) return;
    const n = Math.min(Number(r.stamps) || 0, Number(r.need) || 5);
    let title, body;
    if (pop.type === "reward") {
      title = t("refRewardTitle");
      body = (pop.until ? "<p><strong>" + esc(t("refRewardUntil", { date: v93Date(pop.until) })) + "</strong></p>" : "")
        + "<p>" + esc(pop.paid ? t("refRewardPaid") : t("refRewardBody")) + "</p><p class='bar-meta'>" + esc(t("refReset")) + "</p>";
    } else {
      title = t("refStampTitle");
      body = "<p>" + esc(t("refStampBody", { name: pop.name || "", n: String(n), left: String(Math.max(0, (Number(r.need) || 5) - n)) })) + "</p>";
    }
    const wrap = document.createElement("div");
    wrap.innerHTML = "<div class='modal-backdrop' id='owner-ref-pop'><div class='modal' role='dialog' aria-modal='true' aria-labelledby='owner-ref-pop-t'>"
      + "<h2 id='owner-ref-pop-t'>" + esc(title) + "</h2>" + body
      + "<div class='form-actions'><button type='button' class='btn btn-sun btn-block' id='owner-ref-pop-ok'>OK</button></div></div></div>";
    document.body.appendChild(wrap.firstElementChild);
    document.getElementById("owner-ref-pop-ok").addEventListener("click", function () {
      const el = document.getElementById("owner-ref-pop");
      if (el) el.remove();
      v93Post("ref_ack", { id: pop.id });
      r.popups.shift();
      v93AfterRender();
    });
  }

  function render() {
    syncChrome();
    const main = document.getElementById("owner-main");
    if (!data) {
      if (resetToken || !token) {
        main.innerHTML = authScreenHtml();
        bindAuth();
        return;
      }
      main.innerHTML = "<p class='bar-meta'>…</p>";
      return;
    }
    if (data.locked && data.pending) { main.innerHTML = v93PendingHtml(); v93BindCommon(main, true); return; }
    const v93 = data.v93 || {};
    if (v93.mustSecure && !READ_ONLY) { main.innerHTML = v93SecureHtml(); v93BindSecure(main); return; }
    const hh = data.happyHour || {};
    const days = new Set((hh.days || []).map(String));
    const drinks = data.drinks || ["lager", "guinness", "cider", "wine", "spirits", "cocktails", "soft-drinks", "zero"];
    const sizes = data.sizes || ["cana", "jarra", "pint", "glass", "bottle", "shot", "large", "small", "serving", "single", "double"];
    const rows = (data.prices || []).map((p, i) => rowHtml(p, i, drinks, sizes)).join("");
    const dayBtns = dayKeys().map(([d, key]) =>
      "<label class='day'><input type='checkbox' name='hh-day' value='" + d + "'" + (days.has(d) ? " checked" : "") + "> " + esc(t(key)) + "</label>"
    ).join("");
    const canPrices = !!data.canEditPrices;
    const canLoyalty = !!data.loyaltyEnabled;
    const loy = data.loyalty || {};
    const prof = data.profile || {};
    const nameVal = prof.name || data.name || "";
    const addrVal = prof.address || data.address || "";
    const webVal = prof.website || data.website || "";
    const fbVal = prof.facebook || "";
    const showLinks = !!prof.showLinks;
    const tagSet = new Set(Array.isArray(prof.tags) ? prof.tags : (Array.isArray(data.tags) ? data.tags : []));
    const tagOpts = Array.isArray(data.tagOptions) && data.tagOptions.length ? data.tagOptions : ["irish","scottish","sports","sea-view","live-music","cocktail-bar","pub","beach-bar","karaoke","entertainment","family-friendly","craft-beer","tapas","other"];
    const TAG_KEY = {"irish":"irish","scottish":"scottish","sports":"sportsBar","sea-view":"seaView","live-music":"liveMusic","cocktail-bar":"cocktailBar","pub":"pub","beach-bar":"beachBar","karaoke":"karaoke","entertainment":"entertainment","family-friendly":"familyFriendly","craft-beer":"craftBeer","tapas":"tapasBar","other":"otherType"};
    const st = statsForPeriod();
    const badges = (data.featured ? "<span class='tag featured'>" + esc(t("featured")) + "</span>" : "")
      + (data.verified ? "<span class='tag verified'>" + esc(t("verified")) + "</span>" : "")
      + (data.claimed ? "<span class='tag'>" + esc(t("ownerClaimed")) + "</span>" : "")
      + (canLoyalty ? "<span class='tag'>" + esc(t("planLoyalty")) + "</span>" : "");

    const canSeeStats = !!data.canSeeStats;
    const canEditEvents = !!(data.canEditEvents || data.featured || data.claimed);
    const nImp = canSeeStats ? st.impressions : "—";
    const nDet = canSeeStats ? st.details : "—";
    const nDir = canSeeStats ? st.directions : "—";
    const nWeb = canSeeStats ? st.website : "—";
    const nVotes = canSeeStats ? fmtVotes(st.votes) : "—";
    const statsInner = "<div class='owner-period' role='group' aria-label='" + esc(t("ownerStatsTitle")) + "'>"
      + "<button type='button' data-stat-period='week'" + (ui.period === "week" ? " class='on'" : "") + ">" + esc(t("ownerStatWeek")) + "</button>"
      + "<button type='button' data-stat-period='all'" + (ui.period === "all" ? " class='on'" : "") + ">" + esc(t("ownerStatAll")) + "</button>"
      + "</div>"
      + "<div class='owner-stats'>"
      + statCard("impressions", nImp, t("ownerStatViews"), t("ownerStatViewsCaption"))
      + statCard("details", nDet, t("ownerStatDetails"), t("ownerStatDetailsCaption"))
      + statCard("directions", nDir, t("ownerStatDirections"), t("ownerStatDirectionsCaption"))
      + statCard("website", nWeb, t("ownerStatWebsite"), t("ownerStatWebsiteCaption"))
      + statCard("votes", nVotes, t("ownerStatVotes"), t("ownerStatVotesCaption"))
      + "</div>"
      + (canSeeStats ? ("<p class='disclaimer'>" + esc(t("ownerStatsNote")) + "</p>") : "");
    const lockUi = canSeeStats ? "" : ("<div class='owner-stats-lock-ui'>"
      + "<svg class='owner-lock-icon' viewBox='0 0 24 24' fill='none' aria-hidden='true'><rect x='5' y='10' width='14' height='11' rx='2.2' stroke='currentColor' stroke-width='1.8'/><path d='M8 10V7.5a4 4 0 0 1 8 0V10' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/><circle cx='12' cy='15.2' r='1.35' fill='currentColor'/></svg>"
      + "<a class='btn btn-sun' href='/#/list'>" + esc(t("ownerUnlockTrial")) + "</a>"
      + "<p class='owner-lock-price'>" + esc(t("ownerUnlockTrialPrice")) + "</p>"
      + "<p class='owner-lock-card'>" + esc(t("ownerUnlockTrialCard")) + "</p>"
      + "</div>");
    let html = installBannerHtml()
      + "<div class='owner-hero'>"
      + "<h1>" + esc(nameVal || t("ownerDashTitle")) + "</h1>"
      + (data.town ? "<p class='bar-meta'>" + esc(data.town) + "</p>" : "")
      + (badges ? "<p class='owner-badges'>" + badges + "</p>" : "")
      + "<p class='owner-saved'>" + esc(data.hasPassword ? t("ownerOnAnyPhone") : t("ownerOnThisPhone")) + "</p>"
      + "<p class='no-print'><button type='button' class='btn btn-ghost btn-sm' id='owner-logout'>" + esc(t("ownerLogout")) + "</button></p>"
      + "</div>"
      + v93TopHtml(v93)
      + ((data.needsPassword && !skipSetPassword)
        ? ("<div class='card owner-set-password-card'><h2>" + esc(t("ownerSetPasswordTitle")) + "</h2>"
          + "<p class='disclaimer'>" + esc(t("ownerSetPasswordIntro")) + (data.accountEmail ? (" " + esc(data.accountEmail)) : "") + "</p>"
          + "<form id='owner-set-password-form'>"
          + "<label>" + esc(t("ownerLoginPassword")) + "</label><input type='password' name='password' required minlength='10' maxlength='200' autocomplete='new-password'>"
          + "<label>" + esc(t("ownerPasswordConfirm")) + "</label><input type='password' name='confirm' required minlength='10' maxlength='200' autocomplete='new-password'>"
          + "<div class='form-actions'><button class='btn btn-sun btn-block' type='submit'>" + esc(t("ownerSetPasswordCta")) + "</button></div></form>"
          + "<p><button type='button' class='btn btn-ghost btn-sm' id='owner-set-later'>" + esc(t("ownerSetPasswordLater")) + "</button></p></div>")
        : "")
      + "<div class='card owner-stats-card" + (canSeeStats ? "" : " is-locked") + "'>"
      + (canSeeStats ? statsInner : ("<div class='owner-stats-lock-layer'>" + statsInner + "</div>" + lockUi))
      + "</div>";

    html += "<form id='owner-form'>";

    const canFood = !!(data.canEditFood || canPrices || canLoyalty);
    let detailsBody = "<label>" + esc(t("ownerName")) + "</label>"
      + "<input type='text' name='bar-name' maxlength='80' value='" + esc(nameVal) + "'>"
      + "<label>" + esc(t("ownerWebsite")) + "</label>"
      + "<input type='url' name='bar-website' maxlength='200' value='" + esc(webVal) + "' placeholder='https://' inputmode='url'>"
      + "<label>" + esc(t("ownerFacebook")) + "</label>"
      + "<input type='url' name='bar-facebook' maxlength='200' value='" + esc(fbVal) + "' placeholder='https://www.facebook.com/' inputmode='url'>"
      + "<label class='toggle'><span>" + esc(t("showBarLinks")) + "</span><input type='checkbox' name='bar-show-links' value='1'" + (showLinks ? " checked" : "") + "></label>"
      + "<div class='chip-label'>" + esc(t("ownerTagsTitle")) + "</div>"
      + "<div class='owner-tags'>" + tagOpts.map(function (id) {
        return "<label class='toggle'><span>" + esc(t(TAG_KEY[id] || id)) + "</span><input type='checkbox' name='bar-tag' value='" + esc(id) + "'" + (tagSet.has(id) ? " checked" : "") + "></label>";
      }).join("") + "</div>";
    if (canFood) {
      const FOOD = ["snacks","tapas","burgers","pizza","irish-british","full-breakfast","sunday-roast","seafood","canarian","vegetarian"];
      const FOOD_KEY = { "snacks":"foodSnacks","tapas":"foodTapas","burgers":"foodBurgers","pizza":"foodPizza","irish-british":"foodIrishBritish","full-breakfast":"foodFullBreakfast","sunday-roast":"foodSundayRoast","seafood":"foodSeafood","canarian":"foodCanarian","vegetarian":"foodVegetarian" };
      const serves = data.servesFood === "yes" || data.servesFood === "no" ? data.servesFood : "unknown";
      const types = Array.isArray(data.foodTypes) ? data.foodTypes : [];
      const radios = [["unknown", lang === "es" ? "No consta" : "Not set"],["yes", t("servesFood")],["no", lang === "es" ? "No sirve comida" : "Does not serve food"]].map(function (row) {
        return "<label class='toggle'><span>" + esc(row[1]) + "</span><input type='radio' name='food-serves' value='" + row[0] + "'" + (serves === row[0] ? " checked" : "") + "></label>";
      }).join("");
      const boxes = FOOD.map(function (id) {
        return "<label class='toggle'><span>" + esc(t(FOOD_KEY[id])) + "</span><input type='checkbox' name='food-type' value='" + id + "'" + (types.indexOf(id) >= 0 ? " checked" : "") + "></label>";
      }).join("");
      detailsBody += "<div class='chip-label'>" + esc(t("ownerSecFood")) + "</div>"
        + "<p class='disclaimer'>" + esc(lang === "es" ? "Di si el bar sirve comida y qué tipo. No es una carta: solo tipos, sin platos ni precios." : "Say whether the bar serves food and what type. Types only, no dishes or prices.") + "</p>"
        + radios
        + "<div id='owner-food-types'>" + boxes + "</div>";
    }
    html += section("owner-sec-details", t("ownerSecDetails"), detailsBody, true);

    /* v92.2 accessibility: Yes / Limited / No / Not sure. Owner answers show as verified. */
    const acc = data.access || {};
    const ACC_FIELDS = [["wheelchair", "accessWheelchair"], ["accessibleToilet", "accessToilet"], ["babyChanging", "accessBaby"]];
    const ACC_OPTS = [["yes", "accessYes"], ["limited", "accessLimited"], ["no", "accessNo"], ["unknown", "accessNotSure"]];
    let accBody = "<p class='disclaimer'>" + esc(t("ownerAccessHint")) + "</p>";
    ACC_FIELDS.forEach(function (f) {
      const row = acc[f[0]] || {};
      const cur = ["yes", "limited", "no"].indexOf(row.owner) >= 0 ? row.owner : "unknown";
      let listed = "";
      if (cur === "unknown" && row.value && row.status) {
        const word = t(row.value === "yes" ? "accessYes" : row.value === "limited" ? "accessLimited" : "accessNo");
        listed = "<p class='bar-meta access-listed'>" + esc(t("ownerAccessListed", { value: word, status: t(row.status === "verified" ? "accessVerified" : "accessReported") })) + "</p>";
      }
      accBody += "<div class='access-owner-field'><div class='chip-label' id='acc-l-" + f[0] + "'>" + esc(t(f[1])) + "</div>"
        + "<div class='access-opts' role='radiogroup' aria-labelledby='acc-l-" + f[0] + "'>"
        + ACC_OPTS.map(function (o) {
          const on = cur === o[0];
          return "<label class='opt" + (on ? " on" : "") + "'><input type='radio' class='visually-hidden' name='acc-" + f[0] + "' value='" + o[0] + "'" + (on ? " checked" : "") + ">" + esc(t(o[1])) + "</label>";
        }).join("")
        + "</div>" + listed + "</div>";
    });
    html += section("owner-sec-accessibility", t("ownerSecAccess"), accBody, false);

    const cardCur = (data.acceptsCard === "yes" || data.acceptsCard === "no") ? data.acceptsCard : "unknown";
    const cardOpts = [["yes", "acceptsCard"], ["no", "cashOnly"], ["unknown", "accessNotSure"]];
    let cardBody = "<p class='disclaimer'>" + esc(t("ownerAcceptsCardHint")) + "</p>"
      + "<div class='chip-label' id='acc-l-card'>" + esc(t("acceptsCardAsk")) + "</div>"
      + "<div class='access-opts owner-card-opts' role='radiogroup' aria-labelledby='acc-l-card'>"
      + cardOpts.map(function (o) {
          const on = cardCur === o[0];
          return "<label class='opt" + (on ? " on" : "") + "'><input type='radio' class='visually-hidden' name='accepts-card' value='" + o[0] + "'" + (on ? " checked" : "") + ">" + esc(t(o[1])) + "</label>";
        }).join("")
      + "</div>";
    html += section("owner-sec-card", t("payFilterHeading"), cardBody, false);

    const addrBody = "<label>" + esc(t("fixAddressTown")) + "</label>"
      + "<select name='bar-town' id='owner-town'>" + townOptions(prof.townId || data.townId || "") + "</select>"
      + "<label>" + esc(t("ownerAddress")) + "</label>"
      + "<input type='text' name='bar-address' maxlength='160' value='" + esc(addrVal) + "'>"
      + "<label>" + esc(t("ownerPin")) + "</label>"
      + "<p class='disclaimer'>" + esc(t("ownerPinHint")) + "</p>"
      + "<div id='owner-pin-map' class='owner-pin-map'></div>"
      + "<input type='hidden' name='bar-lat' id='owner-lat' value='" + esc(prof.lat != null ? prof.lat : (data.lat != null ? data.lat : "")) + "'>"
      + "<input type='hidden' name='bar-lng' id='owner-lng' value='" + esc(prof.lng != null ? prof.lng : (data.lng != null ? data.lng : "")) + "'>";
    html += section("owner-sec-address", t("ownerSecAddress"), addrBody, false);

    if (canPrices) {
      const priceBody = "<p class='verified-price-note'>" + esc(t("pricesSetByBar")) + "</p>"
        + "<p class='disclaimer'>" + esc(t("ownerIntro")) + "</p>"
        + "<div id='owner-rows'>" + rows + "</div>"
        + "<p><button type='button' class='btn btn-ghost btn-block' id='owner-add'>" + esc(t("ownerAddDrink")) + "</button></p>";
      html += section("owner-sec-prices", t("ownerSecPrices"), priceBody, false);
      const hhBody = "<div class='days'>" + dayBtns + "</div>"
        + "<label>" + esc(t("hhStart")) + "</label>"
        + "<input type='time' name='hh-start' value='" + esc(hh.start || "") + "'>"
        + "<label>" + esc(t("hhEnd")) + "</label>"
        + "<input type='time' name='hh-end' value='" + esc(hh.end || "") + "'>"
        + "<label>" + esc(t("hhDeal")) + "</label>"
        + "<input type='text' name='hh-deal' maxlength='160' value='" + esc(hh.deal || "") + "'>"
        + "<label class='toggle'><span>" + esc(t("ownerClearHH")) + "</span><input type='checkbox' name='hh-clear'" + (hh.start ? "" : " checked") + "></label>";
      html += section("owner-sec-happy", t("ownerSecHappy"), hhBody, false);
    } else if (canLoyalty) {
      html += "<p class='disclaimer'>" + esc(t("ownerPricesLockedNote")) + "</p>";
    }

    if (!canLoyalty) {
      html += "<div class='card owner-loyalty-locked'><h2>" + esc(t("ownerSecLoyalty")) + "</h2>"
        + "<p class='owner-upgrade-note'>" + esc(t("ownerLoyaltyUpgrade")) + "</p>"
        + "<p class='disclaimer'><a href='https://pinthawaii.com/#/list'>" + esc(t("planAllin")) + "</a></p></div>";
    } else {
      let loyBody = "<p class='disclaimer'>" + esc(t("ownerLoyaltyIntro")) + "</p>"
        + "<label>" + esc(t("ownerStampsNeeded")) + "</label>"
        + "<input type='number' name='loy-stamps' min='5' max='10' step='1' value='" + esc(loy.stampsRequired || 6) + "'>"
        + "<label>" + esc(t("ownerLoyaltyReward")) + "</label>"
        + "<input type='text' name='loy-reward' maxlength='120' value='" + esc(loy.reward || "") + "'>"
        + "<label>" + esc(t("ownerLoyaltySmallPrint")) + "</label>"
        + "<input type='text' name='loy-small' maxlength='240' value='" + esc(loy.rewardSmallPrint || "") + "'>"
        + "<div class='chip-label'>" + esc(t("staffPinTitle")) + "</div>"
        + "<p class='disclaimer'>" + esc(t("ownerOtpHint")) + "</p>"
        + (data.otpPin ? ("<p class='owner-otp-code'>" + esc(data.otpPin) + "</p><p class='bar-meta'>" + esc(t("ownerOtpReady")) + "</p>") : "")
        + (loy.otpExpiresAt ? ("<p class='bar-meta'>" + esc(t("ownerOtpExpires").replace("{time}", fmtExpiry(loy.otpExpiresAt))) + "</p>") : "")
        + "<p class='no-print'><button type='button' class='btn btn-sun btn-block' id='owner-otp-gen'>" + esc(t("ownerGeneratePin")) + "</button></p>"
        + "<div class='chip-label'>" + esc(t("ownerQrTitle")) + "</div>"
        + "<p class='disclaimer'>" + esc(t("ownerQrHint")) + "</p>"
        + "<div class='owner-qr-wrap print-qr'><div id='owner-qr'></div><p class='bar-meta'>" + esc(data.loyaltyQrUrl || "") + "</p></div>"
        + "<p class='no-print'><button type='button' class='btn btn-ghost btn-block' id='owner-qr-print'>" + esc(t("ownerQrPrint")) + "</button></p>";
      html += section("owner-sec-loyalty", t("ownerSecLoyalty"), loyBody, false);
    }

    html += "<div class='owner-save-bar no-print'><button class='btn btn-sun btn-block' type='submit'>" + esc(t("ownerSave")) + "</button></div>"
      + "</form>";

    if (canEditEvents) {
      const evCats = [["live-music","eventCatLiveMusic"],["sports","eventCatSports"],["quiz","eventCatQuiz"],["karaoke","eventCatKaraoke"],["dj","eventCatDj"],["other","eventCatOther"]];
      const evBody = (ui.askFeature && !READ_ONLY ? ownerFeAskHtml(ui.askFeature, !!v93.allin) : "")
        + "<form id='owner-event-form'>"
        + "<p class='disclaimer'>" + esc(t("ownerEventsIntro")) + "</p>"
        + "<div id='owner-event-blocks'>" + ownerEventBlockHtml(1, evCats) + "</div>"
        + "<div class='form-actions'>"
        + "<button type='button' class='btn btn-ghost btn-block' id='owner-event-add'>" + esc(t("eventsAddAnother")) + "</button>"
        + "<button class='btn btn-sun btn-block' type='submit'>" + esc(t("ownerEventsTitle")) + "</button>"
        + "</div></form>";
      html += section("owner-sec-events", t("ownerSecEvents"), evBody, false);
    }
    html += v93SectionsHtml(v93);

    html += "<div class='card owner-account-card no-print'><h2>" + esc(t("ownerAccountTitle")) + "</h2>"
      + "<p class='disclaimer'>" + esc(t("ownerOnAnyPhone")) + "</p>"
      + "<p class='disclaimer'>" + esc(t("accountSessionsNote")) + "</p>"
      + "<p><button type='button' class='btn btn-ghost btn-block' id='owner-logout-all'>" + esc(t("logoutAll")) + "</button></p>"
      + "<p><button type='button' class='btn btn-ghost btn-block' id='owner-download-data'>" + esc(t("ownerDownloadData")) + "</button></p>"
      + "<p><button type='button' class='btn btn-ghost btn-block' id='owner-delete-account'>" + esc(t("ownerDeleteAccount")) + "</button></p></div>";
    html += "<p class='disclaimer owner-forget-wrap no-print'><button type='button' class='btn btn-ghost btn-sm' id='owner-forget'>" + esc(t("ownerForget")) + "</button></p>";
    main.innerHTML = html;
    bind();
    bindAccount();
    v93Bind(main);
    if (data.voteCard && window.PLVoteCardOwner) window.PLVoteCardOwner.mount(main, data, lang);
    if (READ_ONLY) lockAdminPreview(main);
    if (canLoyalty && data.loyaltyQrUrl && window.QRCode) {
      const box = document.getElementById("owner-qr");
      if (box) {
        box.innerHTML = "";
        new window.QRCode(box, { text: data.loyaltyQrUrl, width: 180, height: 180, correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0 });
      }
    }
  }


  function collect(form) {
    const rows = [...form.querySelectorAll(".owner-price-row")];
    const prices = rows.map((row) => {
      const i = row.getAttribute("data-i");
      return {
        id: form["pid-" + i] ? form["pid-" + i].value : "",
        drink: String(form["drink-" + i].value || "").trim(),
        drinkType: form["type-" + i].value,
        size: form["size-" + i].value,
        price: Number(form["price-" + i].value),
        happyHour: !!(form["hh-" + i] && form["hh-" + i].checked)
      };
    }).filter((p) => p.drink && p.price >= 0.5 && p.price <= 30);
    const clear = form["hh-clear"] && form["hh-clear"].checked;
    let happyHour = null;
    if (!clear) {
      const days = [...form.querySelectorAll("input[name=hh-day]:checked")].map((i) => Number(i.value));
      const start = form["hh-start"].value;
      const end = form["hh-end"].value;
      if (start && end) {
        happyHour = { days, start, end, deal: String(form["hh-deal"].value || "").trim() };
      } else {
        happyHour = null;
      }
    }
    const out = { prices, happyHour };
    if (form["bar-name"] || form["bar-address"] || form["bar-website"] || form["bar-facebook"] || form["bar-show-links"] || form["bar-town"] || form.querySelector("input[name=bar-tag]")) {
      out.name = form["bar-name"] ? String(form["bar-name"].value || "").trim() : "";
      out.address = form["bar-address"] ? String(form["bar-address"].value || "").trim() : "";
      out.website = form["bar-website"] ? String(form["bar-website"].value || "").trim() : "";
      out.facebook = form["bar-facebook"] ? String(form["bar-facebook"].value || "").trim() : "";
      out.showLinks = !!(form["bar-show-links"] && form["bar-show-links"].checked);
      out.townId = form["bar-town"] ? String(form["bar-town"].value || "").trim() : "";
      if (form["bar-lat"] && form["bar-lng"] && form["bar-lat"].value && form["bar-lng"].value) {
        out.lat = Number(form["bar-lat"].value);
        out.lng = Number(form["bar-lng"].value);
      }
      out.tags = [...form.querySelectorAll("input[name=bar-tag]:checked")].map((el) => el.value);
    }
    if (form.querySelector("input[name=food-serves]")) {
      const picked = form.querySelector("input[name=food-serves]:checked");
      out.servesFood = picked ? picked.value : "unknown";
      out.foodTypes = [...form.querySelectorAll("input[name=food-type]:checked")].map((el) => el.value);
    }
    if (form.querySelector("input[name=acc-wheelchair]")) {
      out.access = {};
      ["wheelchair", "accessibleToilet", "babyChanging"].forEach(function (k) {
        const picked = form.querySelector("input[name=acc-" + k + "]:checked");
        out.access[k] = picked ? picked.value : "unknown";
      });
    }
    if (form.querySelector("input[name=accepts-card]")) {
      const picked = form.querySelector("input[name=accepts-card]:checked");
      out.acceptsCard = picked ? picked.value : "unknown";
    }
    if (data && data.loyaltyEnabled) {
      const stamps = Number(form["loy-stamps"] && form["loy-stamps"].value);
      out.loyalty = {
        stampsRequired: stamps,
        reward: form["loy-reward"] ? String(form["loy-reward"].value || "").trim() : "",
        rewardSmallPrint: form["loy-small"] ? String(form["loy-small"].value || "").trim() : ""
      };
    }
    return out;
  }

  function bind() {
    document.querySelectorAll("[data-stat-period]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ui.period = btn.getAttribute("data-stat-period") || "all";
        paintStats();
      });
    });
    bindOwnerInstall();
    document.querySelectorAll(".access-opts input[type=radio]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        const grp = inp.closest(".access-opts");
        if (!grp) return;
        grp.querySelectorAll(".opt").forEach(function (lab) {
          const r = lab.querySelector("input");
          lab.classList.toggle("on", !!(r && r.checked));
        });
      });
    });
    document.querySelectorAll("details.owner-section").forEach(function (d) {
      d.addEventListener("toggle", function () {
        snapshotUi();
        if (d.id === "owner-sec-address" && d.open) initOwnerPin();
      });
    });
    const forget = document.getElementById("owner-forget");
    if (forget) forget.addEventListener("click", () => {
      forgetOwner();
      msg(t("ownerForgotten"), false);
    });
    const askNo = document.getElementById("owner-fe-ask-no");
    if (askNo) {
      askNo.addEventListener("click", function () {
        const many = ui.askFeature && ui.askFeature.many;
        ui.askFeature = null;
        msg(many ? t("ownerEventsAdded") : t("ownerEventAdded"), false);
        render();
      });
    }
    const evForm = document.getElementById("owner-event-form");
    if (evForm) {
      const evCats = [["live-music","eventCatLiveMusic"],["sports","eventCatSports"],["quiz","eventCatQuiz"],["karaoke","eventCatKaraoke"],["dj","eventCatDj"],["other","eventCatOther"]];
      const blocksRoot = evForm.querySelector("#owner-event-blocks") || evForm;
      const bindAll = function () { evForm.querySelectorAll(".event-block").forEach(bindOwnerEventBlock); };
      bindAll();
      const addBtn = document.getElementById("owner-event-add");
      if (addBtn) addBtn.addEventListener("click", function () {
        const blocks = evForm.querySelectorAll(".event-block");
        if (blocks.length >= 8) return;
        const wrap = document.createElement("div");
        wrap.innerHTML = ownerEventBlockHtml(blocks.length + 1, evCats);
        blocksRoot.appendChild(wrap.firstElementChild);
        bindAll();
      });
      evForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const blocks = [...evForm.querySelectorAll(".event-block")];
        const items = [];
        for (let i = 0; i < blocks.length; i++) {
          const block = blocks[i];
          if (i > 0 && ownerEventBlockEmpty(block)) continue;
          const item = collectOwnerEventBlock(block);
          if (!item.title || !item.date || !item.description) {
            msg(t("eventsNeeded"), true);
            return;
          }
          if (item.recur === "weekly" && !item.recur_days) {
            msg(t("eventsDaysNeeded"), true);
            return;
          }
          items.push(item);
        }
        if (!items.length) { msg(t("eventsNeeded"), true); return; }
        const body = { action: "owner_insert", events: items };
        if (token) body.token = token;
        msg("", false);
        fetch("/api/events.php", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(body)
        }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
          .then(({ status, data: resp }) => {
            if (status === 200 && resp && resp.ok) {
              evForm.reset();
              evForm.querySelectorAll(".chip.on").forEach(function (c) { c.classList.remove("on"); });
              evForm.querySelectorAll(".event-block").forEach(updateOwnerEventPreview);
              const ids = [];
              if (resp.ids && Array.isArray(resp.ids)) resp.ids.forEach(function (id) { if (id) ids.push(String(id)); });
              if (resp.id && ids.indexOf(String(resp.id)) === -1) ids.unshift(String(resp.id));
              if (ids.length && (!IOS_OWNER || (data && data.v93 && data.v93.allin))) {
                ui.askFeature = { ids: ids, weekly: items.some(function (it) { return it.recur === "weekly"; }), many: items.length > 1 };
                if (!ui.open) ui.open = {};
                ui.open["owner-sec-events"] = true;
                render();
                const ask = document.getElementById("owner-fe-ask");
                if (ask && typeof ask.scrollIntoView === "function") ask.scrollIntoView({ block: "start" });
              } else {
                msg(items.length > 1 ? t("ownerEventsAdded") : t("ownerEventAdded"), false);
              }
            } else if (status === 403 && resp && resp.error === "must_secure") {
            msg(t("ownerMustSecure"), true);
          } else if (status === 401 || status === 403) {
              forgetOwner();
              msg(t("ownerBadLink"), true);
            } else if (status === 429) {
              msg(t("rateLimit"), true);
            } else {
              msg(t("ownerEventError"), true);
            }
          })
          .catch(() => msg(t("ownerEventError"), true));
      });
    }
    const form = document.getElementById("owner-form");
    const add = document.getElementById("owner-add");
    const printBtn = document.getElementById("owner-qr-print");
    if (printBtn) printBtn.addEventListener("click", () => window.print());
    const gen = document.getElementById("owner-otp-gen");
    if (gen) gen.addEventListener("click", () => {
      msg("", false);
      fetch(API + "?do=owner_otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ token: token })
      }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(({ status, data: resp }) => {
          if (status === 200 && resp && resp.ok && (resp.pin || resp.code)) {
            data.otpPin = String(resp.pin || resp.code);
            if (!data.loyalty) data.loyalty = {};
            data.loyalty.otpReady = true;
            data.loyalty.otpExpiresAt = resp.expiresAt || null;
            data.loyalty.pinSet = true;
            snapshotUi(); render();
          } else if (status === 422 && resp && (resp.error === "bad_website" || resp.error === "bad_facebook" || resp.error === "bad_url")) {
            msg(t("linkUrlNeed"), true);
          } else if (status === 409 && resp && resp.error === "upgrade_required") {
            msg(t("ownerUpgradeTitle"), true);
          } else if (status === 409 && resp && resp.error === "not_enabled") {
            msg(t("ownerNotEnabled"), true);
          } else if (status === 429) {
            msg(t("rateLimit"), true);
          } else if (status === 403 && resp && resp.error === "must_secure") {
            msg(t("ownerMustSecure"), true);
          } else if (status === 401 || status === 403) {
            msg(t("ownerBadLink"), true);
          } else {
            msg(t("formError"), true);
          }
        })
        .catch(() => msg(t("formError"), true));
    });
    if (add) add.addEventListener("click", () => {
      if (!data.prices) data.prices = [];
      data.prices.push({ id: "", drink: "", drinkType: (data.drinks || ["lager"])[0], size: "pint", price: "", happyHour: false });
      snapshotUi();
      if (!ui.open) ui.open = {}; ui.open["owner-sec-prices"] = true;
      render();
    });
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      const body = collect(form);
      if ((body.website && !plHttpsUrl(body.website)) || (body.facebook && !plFacebookUrl(body.facebook))) {
        msg(t("linkUrlNeed"), true);
        return;
      }
      body.token = token;
      msg("", false);
      fetch(API + "?do=owner_save", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body)
      }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(({ status, data: resp }) => {
          if (status === 200 && resp && resp.ok) {
            data.prices = resp.prices || body.prices;
            data.happyHour = resp.happyHour;
            if (resp.loyalty) data.loyalty = Object.assign({}, data.loyalty || {}, resp.loyalty);
            if (resp.loyaltyEnabled != null) data.loyaltyEnabled = resp.loyaltyEnabled;
            if (resp.servesFood) data.servesFood = resp.servesFood;
            if (resp.foodTypes) data.foodTypes = resp.foodTypes;
            if (resp.access) data.access = resp.access;
            if (resp.canEditPrices != null) data.canEditPrices = resp.canEditPrices;
            if (resp.profile) data.profile = resp.profile;
            else {
              data.profile = Object.assign({}, data.profile || {}, {
                name: body.name, address: body.address, website: body.website, facebook: body.facebook,
                showLinks: body.showLinks, tags: body.tags,
                townId: body.townId, lat: body.lat, lng: body.lng
              });
            }
            if (body.townId) data.townId = body.townId;
            if (body.lat != null) { data.lat = body.lat; data.lng = body.lng; }
            if (resp.stats) data.stats = Object.assign({}, data.stats || {}, resp.stats);
            rememberOwner(token, data);
            msg(t("ownerSaved"), false);
            snapshotUi(); render();
          } else if (status === 422 && resp && (resp.error === "bad_website" || resp.error === "bad_facebook" || resp.error === "bad_url")) {
            msg(t("linkUrlNeed"), true);
          } else if (status === 409 && resp && resp.error === "upgrade_required") {
            msg(t("ownerUpgradeTitle"), true);
          } else if (status === 409 && resp && resp.error === "not_enabled") {
            msg(t("ownerNotEnabled"), true);
          } else if (status === 429) {
            msg(t("rateLimit"), true);
          } else if (status === 403 && resp && resp.error === "must_secure") {
            msg(t("ownerMustSecure"), true);
          } else if (status === 401 || status === 403) {
            msg(t("ownerBadLink"), true);
          } else {
            msg(t("formError"), true);
          }
        })
        .catch(() => msg(t("formError"), true));
    });
    const addr = document.getElementById("owner-sec-address");
    if (addr && addr.open) initOwnerPin();
  }


  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (e) { /* ignore */ }
    return false;
  }
  function isIosDevice() {
    const ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    if (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1) return true;
    return false;
  }
  function isIpadDevice() {
    const ua = navigator.userAgent || "";
    if (/iPad/i.test(ua)) return true;
    if (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1) return true;
    return false;
  }
  function iosBrowserKind() {
    if (!isIosDevice()) return "";
    const ua = navigator.userAgent || "";
    if (/Instagram/i.test(ua)) return "instagram";
    if (/FBAN|FBAV|FBIOS|FB_IAB|FB4A|FBBV|FB_FW/i.test(ua)) return "facebook";
    if (/CriOS/i.test(ua)) return "chrome";
    if (/FxiOS/i.test(ua)) return "firefox";
    if (/EdgiOS|OPiOS|DuckDuckGo|GSA\/|Line\/|Twitter|LinkedInApp|Snapchat|WhatsApp|TikTok|musical_ly/i.test(ua)) return "other";
    if (/Safari/i.test(ua) && /Version\//i.test(ua)) return "safari";
    return "other";
  }
  function isAndroidDevice() {
    return /Android/i.test(navigator.userAgent || "");
  }
  function isAndroidInAppBrowser() {
    const ua = navigator.userAgent || "";
    if (!/Android/i.test(ua)) return false;
    if (/FBAN|FBAV|FB_IAB|FB4A|FBBV|FB_FW|FBIOS/i.test(ua)) return true;
    if (/Instagram/i.test(ua)) return true;
    if (/Messenger/i.test(ua)) return true;
    if (/; wv\)/i.test(ua) || /\bwv\b/i.test(ua)) return true;
    if (/WebView/i.test(ua)) return true;
    return false;
  }
  function androidInstallHomeUrl() {
    var path = "/";
    try {
      if ((localStorage.getItem("pinthawaii.lang") || "") === "es") path = "/es/";
    } catch (e) { /* ignore */ }
    return "https://pinthawaii.com" + path + "?install=android";
  }
  function androidChromeIntentUrl() {
    var url = androidInstallHomeUrl();
    var hostPath = "pinthawaii.com/?install=android";
    try {
      var parsed = new URL(url);
      hostPath = parsed.host + parsed.pathname + parsed.search;
    } catch (err) { /* keep default */ }
    return "intent://" + hostPath + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
  }
  function openInAndroidChrome() {
    window.location.href = androidChromeIntentUrl();
  }
  function tryOpenAndroidChrome(onStay) {
    var left = false;
    function mark() { left = true; }
    try {
      document.addEventListener("visibilitychange", function () { if (document.hidden) mark(); });
      window.addEventListener("pagehide", mark);
      window.addEventListener("blur", mark);
    } catch (err) { /* ignore */ }
    try {
      window.location.href = androidChromeIntentUrl();
    } catch (err) {
      if (typeof onStay === "function") onStay();
      return;
    }
    window.setTimeout(function () {
      var hidden = false;
      try { hidden = !!document.hidden; } catch (err) { hidden = false; }
      if (!left && !hidden && typeof onStay === "function") onStay();
    }, 1400);
  }
  function isPwaInstalled() {
    if (isStandaloneApp() || installInstalled) return Promise.resolve(true);
    if (!navigator.getInstalledRelatedApps) return Promise.resolve(false);
    return navigator.getInstalledRelatedApps().then(function (apps) {
      return Array.isArray(apps) && apps.length > 0;
    }).catch(function () { return false; });
  }
  let deferredInstallPrompt = null;
  let installInstalled = false;
  function installBannerHtml() {
    if (isStandaloneApp() || installInstalled) return "";
    return "<div class='install-banner' data-owner-install-banner>"
      + "<button type='button' class='install-banner-cta' data-owner-install aria-label='" + esc(t("ownerInstallAppAria")) + "'>"
      + "<img class='install-banner-logo' src='/assets/logo.png' width='40' height='40' alt=''>"
      + "<span>" + esc(t("ownerInstallApp")) + "</span></button></div>";
  }
  function installShareSvg() {
    return "<svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path fill='currentColor' d='M12 2.4c.2 0 .4.08.53.22l4.1 4.1a.75.75 0 0 1-1.06 1.06L12.75 5.07V13.5a.75.75 0 0 1-1.5 0V5.07L8.43 7.78A.75.75 0 1 1 7.37 6.72l4.1-4.1A.75.75 0 0 1 12 2.4zM6.75 10.5h2.5a.75.75 0 0 1 0 1.5h-2.5c-.41 0-.75.34-.75.75v7c0 .41.34.75.75.75h10.5c.41 0 .75-.34.75-.75v-7c0-.41-.34-.75-.75-.75h-2.5a.75.75 0 0 1 0-1.5h2.5A2.25 2.25 0 0 1 20.25 12.75v7A2.25 2.25 0 0 1 18 22.25H6A2.25 2.25 0 0 1 3.75 19.75v-7A2.25 2.25 0 0 1 6 10.5h.75z'/></svg>";
  }
  function installAddHomeSvg() {
    return "<svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path fill='currentColor' d='M7 3.75A3.25 3.25 0 0 0 3.75 7v10A3.25 3.25 0 0 0 7 20.25h10A3.25 3.25 0 0 0 20.25 17V7A3.25 3.25 0 0 0 17 3.75H7zM5.25 7c0-.97.78-1.75 1.75-1.75h10c.97 0 1.75.78 1.75 1.75v10c0 .97-.78 1.75-1.75 1.75H7c-.97 0-1.75-.78-1.75-1.75V7zM12 7.75a.75.75 0 0 1 .75.75v2.75H15.5a.75.75 0 0 1 0 1.5h-2.75V15.5a.75.75 0 0 1-1.5 0v-2.75H8.5a.75.75 0 0 1 0-1.5h2.75V8.5A.75.75 0 0 1 12 7.75z'/></svg>";
  }
  function installArrowDownSvg() {
    return "<svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path fill='currentColor' d='M12 3.25a.75.75 0 0 1 .75.75v12.19l4.22-4.22a.75.75 0 1 1 1.06 1.06l-5.5 5.5a.75.75 0 0 1-1.06 0l-5.5-5.5a.75.75 0 0 1 1.06-1.06l4.22 4.22V4A.75.75 0 0 1 12 3.25z'/></svg>";
  }
  function installArrowUpSvg() {
    return "<svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path fill='currentColor' d='M12 20.75a.75.75 0 0 1-.75-.75V7.81L7.03 12.03a.75.75 0 1 1-1.06-1.06l5.5-5.5a.75.75 0 0 1 1.06 0l5.5 5.5a.75.75 0 1 1-1.06 1.06L12.75 7.81V20a.75.75 0 0 1-.75.75z'/></svg>";
  }
  function ownerInstallUrl() {
    return "https://pinthawaii.com/owner/";
  }
  function copyOwnerLink(url) {
    url = url || ownerInstallUrl();
    const done = function () {
      const btn = document.getElementById("install-copy-link");
      if (btn) {
        btn.textContent = t("installIosLinkCopied");
        setTimeout(function () { if (btn) btn.textContent = t("installIosCopyLink"); }, 2000);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () { copyOwnerLinkFallback(url); });
    } else copyOwnerLinkFallback(url);
  }
  function copyOwnerLinkFallback(url) {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.className = "install-copy-temp";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }
  function closeOwnerInstallSheet() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }
  function openOwnerInstallSheet(mode) {
    const root = document.getElementById("modal-root");
    if (!root) {
      msg(mode === "already" ? t("installAlreadyBody") : t("installFallbackBody"), false);
      return;
    }
    const ios = mode === "ios";
    const already = mode === "already";
    const androidInApp = mode === "android-inapp";
    const android = mode === "android";
    let title = t("installFallbackTitle");
    if (ios) title = t("installIosTitle");
    else if (already) title = t("installAlreadyTitle");
    else if (androidInApp) title = t("installAndroidInAppTitle");
    let body = "<p class='install-sheet-note'>" + esc(t("installFallbackBody")) + "</p>";
    if (already) {
      body = "<p class='install-sheet-note'>" + esc(t("installAlreadyBody")) + "</p>";
    } else if (androidInApp) {
      body = "<p class='install-sheet-note'>" + esc(t("installAndroidInAppBody")) + "</p>"
        + "<div class='install-sheet-actions'>"
        + "<button type='button' class='btn btn-sun' id='install-open-chrome'>" + esc(t("installAndroidOpenChrome")) + "</button>"
        + "<button type='button' class='install-copy-btn' id='install-copy-link'>" + esc(t("installIosCopyLink")) + "</button>"
        + "</div>"
        + "<p class='install-sheet-tip'>" + esc(t("installAndroidInAppTip")) + "</p>";
    } else if (android) {
      body = "<ol class='install-steps'>"
        + "<li><span class='install-step-num'>1</span><span class='install-step-ico is-menu' aria-hidden='true'>⋮</span><span class='install-step-body'>" + esc(t("installAndroidStep1")) + "</span></li>"
        + "<li><span class='install-step-num'>2</span><span class='install-step-ico install-step-add' aria-hidden='true'>+</span><span class='install-step-body'>" + esc(t("installAndroidStep2")) + "</span></li>"
        + "<li><span class='install-step-num'>3</span><span class='install-step-ico is-check' aria-hidden='true'>✓</span><span class='install-step-body'>" + esc(t("installAndroidStep3")) + "</span></li>"
        + "</ol>";
    } else if (ios) {
      const kind = iosBrowserKind() || "safari";
      const inSafari = kind === "safari";
      const inSocial = kind === "facebook" || kind === "instagram";
      const ipad = isIpadDevice();
      const step1Text = inSafari ? (ipad ? t("installIosStep1Ipad") : t("installIosStep1")) : t("installIosOpenSafari");
      const step1Icon = inSafari ? "<span class='install-step-ico'>" + installShareSvg() + "</span>" : "<span class='install-step-ico' aria-hidden='true'>Safari</span>";
      const step1Extra = (!inSafari && inSocial) ? "<span class='install-step-extra'>" + esc(t("installIosOpenInBrowser")) + "</span>" : "";
      const step1Copy = inSafari ? "" : "<button type='button' class='install-copy-btn' id='install-copy-link'>" + esc(t("installIosCopyLink")) + "</button>";
      const pointer = inSafari
        ? (ipad
          ? "<div class='install-safari-point is-ipad' aria-hidden='true'><span class='install-safari-arrow'>" + installArrowUpSvg() + "</span><span class='install-safari-share'>" + installShareSvg() + "</span></div>"
          : "<div class='install-safari-point is-iphone' aria-hidden='true'><span class='install-safari-share'>" + installShareSvg() + "</span><span class='install-safari-arrow'>" + installArrowDownSvg() + "</span></div>")
        : "";
      body = "<ol class='install-steps'>"
        + "<li><span class='install-step-num'>1</span>" + step1Icon + "<span class='install-step-body'><span>" + esc(step1Text) + "</span>" + step1Extra + step1Copy + "</span></li>"
        + "<li><span class='install-step-num'>2</span><span class='install-step-ico'>" + installAddHomeSvg() + "</span><span class='install-step-body'>" + esc(t("installIosStep2")) + "</span></li>"
        + "<li><span class='install-step-num'>3</span><span class='install-step-ico install-step-add'>" + esc(t("installIosAdd")) + "</span><span class='install-step-body'>" + esc(t("installIosStep3")) + "</span></li>"
        + "</ol><p class='install-ios-done'>" + esc(t("installIosDone")) + "</p>" + pointer;
    }
    const wide = ios || android || androidInApp || already;
    root.innerHTML = "<div class='modal-backdrop" + (wide ? " install-sheet-backdrop" : "") + "' id='install-sheet-backdrop'>"
      + "<div class='modal install-sheet' role='dialog' aria-modal='true' aria-labelledby='install-sheet-title'>"
      + "<div class='install-sheet-head'><h2 id='install-sheet-title'>" + esc(title) + "</h2>"
      + "<button type='button' class='feedback-close install-sheet-close' id='install-sheet-close' aria-label='" + esc(t("close")) + "'>×</button></div>"
      + body + "</div></div>";
    const close = function () { closeOwnerInstallSheet(); };
    const btn = document.getElementById("install-sheet-close");
    if (btn) btn.addEventListener("click", close);
    const backdrop = document.getElementById("install-sheet-backdrop");
    if (backdrop) backdrop.addEventListener("click", function (e) { if (e.target === backdrop) close(); });
    const copyBtn = document.getElementById("install-copy-link");
    if (copyBtn) copyBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      copyOwnerLink(androidInApp ? androidInstallHomeUrl() : ownerInstallUrl());
    });
    const chromeBtn = document.getElementById("install-open-chrome");
    if (chromeBtn) chromeBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); openInAndroidChrome(); });
  }
  function showOwnerAndroidOrFallbackSheet() {
    openOwnerInstallSheet(isAndroidDevice() && !isIosDevice() ? "android" : "fallback");
  }
  function tryOwnerNativeInstallPrompt() {
    const ev = deferredInstallPrompt;
    if (!ev || typeof ev.prompt !== "function") {
      deferredInstallPrompt = null;
      showOwnerAndroidOrFallbackSheet();
      return;
    }
    deferredInstallPrompt = null;
    Promise.resolve()
      .then(function () { return ev.prompt(); })
      .then(function () { return ev.userChoice; })
      .catch(function () { showOwnerAndroidOrFallbackSheet(); });
  }
  function onOwnerInstallClick() {
    if (isStandaloneApp() || installInstalled) {
      openOwnerInstallSheet("already");
      return;
    }
    if (isIosDevice()) { openOwnerInstallSheet("ios"); return; }
    if (isAndroidInAppBrowser()) {
      openOwnerInstallSheet("android-inapp");
      tryOpenAndroidChrome(function () { openOwnerInstallSheet("android-inapp"); });
      return;
    }
    const proceed = function (installed) {
      if (installed) { openOwnerInstallSheet("already"); return; }
      if (deferredInstallPrompt) { tryOwnerNativeInstallPrompt(); return; }
      showOwnerAndroidOrFallbackSheet();
    };
    isPwaInstalled().then(proceed).catch(function () { proceed(false); });
  }
  function bindOwnerInstall() {
    document.querySelectorAll("[data-owner-install]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        onOwnerInstallClick();
      });
    });
  }
  function stripOwnerTokenFromUrl() {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has("t") && !u.searchParams.has("token")) return;
      history.replaceState({}, "", "/owner/");
    } catch (e) { /* ignore */ }
  }
  function registerOwnerSW() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  window.addEventListener("appinstalled", function () {
    deferredInstallPrompt = null;
    installInstalled = true;
    closeOwnerInstallSheet();
    document.querySelectorAll("[data-owner-install-banner]").forEach(function (el) { el.setAttribute("hidden", ""); });
  });

  function load() {
    if (READ_ONLY) { loadOwner(""); return; }
    if (resetToken) { authView = "reset"; render(); return; }
    if (!token) {
      fetch(AUTH + "?do=session", { headers: { "Accept": "application/json" }, credentials: "same-origin", cache: "no-store" })
        .then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(function (res) {
          if (res.data && res.data.ok && res.data.loggedIn) loadOwner("");
          else render();
        })
        .catch(function () { render(); });
      return;
    }
    loadOwner(token);
  }

  document.querySelectorAll(".lang-toggle [data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      lang = btn.getAttribute("data-lang") === "es" ? "es" : "en";
      try { if (!READ_ONLY) localStorage.setItem("pinthawaii.lang", lang); } catch (e) { /* ignore */ }
      snapshotUi();
      render();
    });
  });

  if (!READ_ONLY) registerOwnerSW();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
  else load();
})();
