/* PintHawaii — static SPA, hash routes. localStorage first; shared votes, tags and
   price updates sync through js/store.js -> /api/community.php (Hetzner, PHP). */
(function () {
  const STORAGE = {
    lang: "pinthawaii.lang",
    device: "pinthawaii.deviceId",
    prices: "pinthawaii.prices",
    confirms: "pinthawaii.confirms",
    hhEdits: "pinthawaii.hhEdits",
    listings: "pinthawaii.listings",
    rate: "pinthawaii.rate",
    loyalty: "pinthawaii.loyalty",
    featuredLast: "pinthawaii.featuredLast",
    installBanner: "pinthawaii.installBannerDismissed",
    standaloneCounted: "pinthawaii.standaloneCounted",
    appButtonTap: "pinthawaii.appButtonTap",
    appWebviewVisit: "pinthawaii.appWebviewVisit",
    stayAt: "pinthawaii.stayAt",
    eventsArea: "pinthawaii.eventsArea"
  };
  const FEEDBACK_LIMIT = 3;
  const LIST_CHUNK = 24;
  const STAMP_COOLDOWN_MS = 2 * 60 * 60 * 1000;
  const INSTALL_BANNER_MS = 14 * 24 * 60 * 60 * 1000;
  const LOYALTY_DEMO_ID = "loyalty-demo";
  const TZ = (window.PH && window.PH.tz) || "Pacific/Honolulu";
  function paidListingsEnabled() {
    return !!(window.PH && window.PH.paidListingsEnabled);
  }


  /* v95.1d: one page scroller on the phone (document); .screen-body only
     scrolls inside the desktop phone-frame or the map. Always passive. */
  function pageScrollRoot() {
    const body = document.querySelector(".screen-body");
    if (!body) return null;
    const oy = getComputedStyle(body).overflowY;
    if ((oy === "auto" || oy === "scroll") && body.clientHeight > 0 && body.scrollHeight > body.clientHeight + 1) return body;
    return null;
  }
  function pageScrollTop(y) {
    const root = pageScrollRoot();
    if (typeof y === "number") {
      if (root) root.scrollTop = y;
      else window.scrollTo(0, y);
      return y;
    }
    return root ? root.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
  }


  const state = {
    data: null,
    lang: localStorage.getItem(STORAGE.lang) || "en",
    drink: "all",
    townId: "all",
    pubType: "all",
    happyNow: false,
    moreFiltersOpen: false,
    mapFiltersOpen: null,
    map: null,
    markers: [],
    selectedBarId: null,
    topTab: "week",
    topTownId: "all",
    topQ: "",
    listClaimQ: "",
    atmosphere: "all",
    eventTownId: "all",
    eventCatId: "all",
    stayAt: loadSavedStay(),
    /* v91.5: the saved hotel is remembered, but the "Where I'm staying" list only
       takes over Home after the guest taps it in this visit. Never persisted, and
       the Home tab always clears it. */
    stayView: false,
    stayOpen: false,
    stayQ: "",
    stayShowMore: false,
    stayActive: -1,
    stayRadius: null,
    stayRadiusUserSet: false,
    eventDay: null,
    eventsCache: null,
    eventThanks: false,
    eventAskFeature: false,
    eventThanksIds: null,
    eventThanksWeekly: false,
    eventPrefillBar: null,
    listLimit: 24,
    listFilterKey: "",
    _homeList: null,
    _listObs: null,
    _listLoadTimer: null,
    _listLoading: false,
    _listScrollRoot: null,
    _listScrollHandler: null,
    _markerTimer: null,
    _featuredHome: false,
    _featuredAdvance: false,
    searchQ: "",
    searchFilter: "",
    searchOpen: false,
    searchActive: -1,
    foodFilter: "all",
    payFilter: "all",
    access: [],
    vtags: [],
    coffee: false,
    cafes: null,
    /* v961 mock: map type segment; session only, default bars */
    mapType: "bars",
    cafeHasPrice: false,
    coffeeGaugeDrink: "all",
    coffeeDrink: "all",
    topKind: "bars"
  };
  try {
    const langParam = new URLSearchParams(location.search).get("lang");
    if (langParam === "en" || langParam === "es") {
      state.lang = langParam;
      localStorage.setItem(STORAGE.lang, langParam);
    }
    const bootRef = String(new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
    if (/^[A-Z0-9]{2,12}-[A-Z0-9]{3}$/.test(bootRef)) { try { sessionStorage.setItem("pl_ref", bootRef); } catch (e) { /* ignore */ } }
    const bootPref = String(new URLSearchParams(location.search).get("pref") || "").trim().toUpperCase(); // v95.1 Invite a bar (player code, kept 7 days)
    if (/^P[A-Z2-9]{7}$/.test(bootPref)) { try { localStorage.setItem("pinthawaii.v951.pref", JSON.stringify({ code: bootPref, ts: Date.now() })); } catch (e) { /* ignore */ } }
    const bootFref = String(new URLSearchParams(location.search).get("fref") || "").trim().toUpperCase(); // v95.1 Invite a friend (player code, kept 7 days; separate from ?pref= and ?ref=)
    if (/^F[A-Z2-9]{7}$/.test(bootFref)) { try { localStorage.setItem("pinthawaii.v951.fref", JSON.stringify({ code: bootFref, ts: Date.now() })); } catch (e) { /* ignore */ } }
    const bootLg = String(new URLSearchParams(location.search).get("lg") || "").trim().toUpperCase(); // v95.1 private league join link
    if (/^[A-Z0-9]{6}$/.test(bootLg)) { try { sessionStorage.setItem("pl951_lg", bootLg); } catch (e) { /* ignore */ } }
    const bootQ = new URLSearchParams(location.search).get("q");
    if (bootQ) {
      state.searchQ = bootQ;
      state.searchOpen = true;
      state.searchActive = -1;
    }
  } catch (err) { /* ignore */ }

  /* v92.3 iOS App Store mode: ?app=ios (remembered for this tab in sessionStorage) hides owner
     sign-up, claim, paid plans, trials and Stripe. ?app=android or no flag: unchanged. */
  const IOS_APP = (function () {
    try {
      const ss = window.sessionStorage;
      const m = /[?&]app=([A-Za-z]+)/.exec(location.search);
      if (m) { if (m[1].toLowerCase() === "ios") ss.setItem("pl_app_ios", "1"); else ss.removeItem("pl_app_ios"); }
      return ss.getItem("pl_app_ios") === "1";
    } catch (e) { return document.documentElement.classList.contains("pl-app-ios"); }
  })();
  if (IOS_APP) {
    document.documentElement.classList.add("pl-app-ios");
    if (document.body) document.body.classList.add("app-ios");
    else document.addEventListener("DOMContentLoaded", () => document.body.classList.add("app-ios"));
  }
  /* v94: app colour from the on-device pint profile (Night out tab). */
  try { const ac = localStorage.getItem("pinthawaii.v94.accent"); if (ac && /^#[0-9a-f]{6}$/i.test(ac)) document.documentElement.style.setProperty("--accent94", ac); } catch (e) { /* ignore */ }
  /* Neutral wording in the iOS app: a paid placement is still disclosed, as "Sponsored". */
  const IOS_T = {
    en: {
      featured: "Sponsored", featuredDotAria: "Sponsored {n} of {total}: {name}",
      featuredPick: "Sponsored: {name}, {drink} {price}", featuredPickNoPrice: "Sponsored: {name}",
      featuredEventsH: "Sponsored",
      pricesLocked: "Only this bar can change these prices.",
      basicNoLoyalty: "This bar doesn't have a stamp card on PintHawaii.",
      iosUnavailableTitle: "Not available in the app",
      iosUnavailableBody: "This page isn't available in the app.",
      iosUnavailableHome: "Back to the price list"
    },
    es: {
      featured: "Patrocinado", featuredDotAria: "Patrocinado {n} de {total}: {name}",
      featuredPick: "Patrocinado: {name}, {drink} {price}", featuredPickNoPrice: "Patrocinado: {name}",
      featuredEventsH: "Patrocinado",
      pricesLocked: "Solo este bar puede cambiar estos precios.",
      basicNoLoyalty: "Este bar no tiene tarjeta de sellos en PintHawaii.",
      iosUnavailableTitle: "No disponible en la app",
      iosUnavailableBody: "Esta página no está disponible en la app.",
      iosUnavailableHome: "Volver a la lista de precios"
    }
  };
  /* Legal text in the iOS app: paid placement stays disclosed as "Sponsored"; sentences about
     Stripe, All-in or trials are left out (they only apply to bar owners on the website). */
  const IOS_HIDE_RE = /Stripe|All-in|free trial|prueba gratis|d[ií]as gratis|d[ií]as de prueba|card numbers|números de tarjeta/i;
  function iosFilterText(txt) {
    if (!IOS_APP || !txt) return txt;
    let out = String(txt).replace(/“Featured”/g, "“Sponsored”").replace(/“Destacado”/g, "“Patrocinado”")
      .replace("Price corrections, “list your bar”, feedback and payments are website features.", "Price corrections and feedback are website features.")
      .replace("Las correcciones de precio, «añade tu bar», los comentarios y los pagos son funciones de la web.", "Las correcciones de precio y los comentarios son funciones de la web.");
    if (IOS_HIDE_RE.test(out)) {
      const parts = []; const re = /[.!?]\s+(?=[A-ZÁÉÍÓÚÑ¿¡“«"])/g; let last = 0, m;
      while ((m = re.exec(out))) { parts.push(out.slice(last, m.index + 1)); last = re.lastIndex; }
      parts.push(out.slice(last));
      out = parts.filter((x) => x.trim() && !IOS_HIDE_RE.test(x)).join(" ");
    }
    return out;
  }
  const IOS_SKIP_PRIVACY = ["List your bar", "Paid listings for bar owners", "Owner login"];

  function t(key, vars) {
    const table = (window.PL_I18N && (PL_I18N[state.lang] || PL_I18N.en)) || {};
    let s = (IOS_APP && ((IOS_T[state.lang] || IOS_T.en)[key] || IOS_T.en[key])) || table[key] || (PL_I18N && PL_I18N.en[key]) || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.replaceAll("{" + k + "}", vars[k]); });
    return s;
  }
  function featuredTrialDate(unix) {
    const d = (unix && Number(unix) > 0) ? new Date(Number(unix) * 1000) : (() => { const x = new Date(); x.setDate(x.getDate() + 7); return x; })();
    const loc = state.lang === "es" ? "es-ES" : "en-GB";
    return new Intl.DateTimeFormat(loc, { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
  }
  function tTrial(key, extra) {
    return t(key, Object.assign({ date: featuredTrialDate() }, extra || {}));
  }
  function deviceId() {
    return window.PLStore.deviceId();
  }
  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; }
    catch { return fallback; }
  }
  function saveJSON(key, value) { memoGen++; localStorage.setItem(key, JSON.stringify(value)); }
  /* v91.5 memo layer: values derived from the catalog, the shared store and this
     device's saved edits are cached until one of them changes (memoGen bumps on
     every render pass and local save; the store has its own revision). */
  let memoGen = 1;
  const memoBox = new Map();
  function memoStamp(extra) {
    const rev = (window.PLStore && typeof PLStore.revision === "function") ? PLStore.revision() : 0;
    return memoGen + "|" + rev + "|" + (extra || "");
  }
  function memo(key, extra, fn) {
    const stamp = memoStamp(extra);
    const hit = memoBox.get(key);
    if (hit && hit.stamp === stamp && hit.data === state.data) return hit.value;
    const value = fn();
    memoBox.set(key, { stamp, data: state.data, value });
    return value;
  }

  /* v91.5: Intl formatters are built once and the Canary clock is cached for a
     second. nowParts() was constructing a new DateTimeFormat for every bar and
     every price on each render (~0.7 s of main thread per home render on v91). */
  let todayFmt = null;
  let nowFmt = null;
  let todayMemo = { at: 0, value: "" };
  let nowMemo = { at: 0, value: null };
  function todayStamp() {
    const at = Date.now();
    if (at - todayMemo.at < 1000 && todayMemo.value) return todayMemo.value;
    if (!todayFmt) todayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
    todayMemo = { at, value: todayFmt.format(new Date(at)) };
    return todayMemo.value;
  }
  function nowParts() {
    const at = Date.now();
    if (nowMemo.value && at - nowMemo.at < 1000) return nowMemo.value;
    if (!nowFmt) nowFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const parts = nowFmt.formatToParts(new Date(at));
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    const map = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };
    nowMemo = { at, value: { day: map[get("weekday")], hhmm: get("hour") + ":" + get("minute") } };
    return nowMemo.value;
  }
  function daysAgo(iso) {
    if (!iso) return null;
    const a = new Date(iso + (iso.length === 10 ? "T12:00:00Z" : ""));
    const ms = Date.now() - a.getTime();
    return Math.max(0, Math.floor(ms / 86400000));
  }
  function formatAgo(iso) {
    const n = daysAgo(iso);
    if (n === null) return "";
    if (n === 0) return t("updatedToday");
    if (n === 1) return t("updatedYesterday");
    return t("updatedAgo", { n });
  }
  function euro(n) {
    if (n == null || Number.isNaN(n)) return "—";
    return ((window.PH && window.PH.symbol) || "$") + Number(n).toFixed(2).replace(/\.00$/, "");
  }

  function userPrices() { return loadJSON(STORAGE.prices, []); }
  function confirms() { return PLStore.confirmsMap(); }
  function hhEdits() { return memo("hhEdits", "", () => loadJSON(STORAGE.hhEdits, [])); }
  function weekStart() { return window.PLStore.weekStart(); }

  function isVenuePrice(price) {
    return !!(price && (price.status === "confirmed" || (price.source && (price.source === "venue" || price.source.type === "venue"))));
  }
  /* v973 display labels (data fields unchanged): source + date on the main label.
     "estimated" / "estimado" appears only on the info hint (title + accessible mark) and the footer/terms line. */
  function isOwnerPrice(price) {
    return !!(price && price.source && (price.source === "venue" || price.source.type === "venue"));
  }
  function sourceTypeOf(price) {
    const s = price && price.source;
    if (!s) return "";
    if (typeof s === "string") return s.toLowerCase();
    return String(s.type || "").toLowerCase();
  }
  function isoDay(s) {
    if (!s) return "";
    const m = String(s).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : "";
  }
  function isoMonth(s) {
    if (!s) return "";
    const m = String(s).match(/^(\d{4}-\d{2})(?:-\d{2})?/);
    return m ? m[1] : "";
  }
  function priceSourceKind(price) {
    if (!price) return "";
    if (price.areaAverage) return "guide";
    const typ = sourceTypeOf(price);
    if (/^(user|visitor|user-reported|reported|community)$/.test(typ)) return "visitor";
    if (isOwnerPrice(price) || typ === "owner") return "owner";
    if (/^(numbeo|pintprice)$/.test(typ)) return "guide";
    if (typ) return "menu";
    return "";
  }
  function pricePublishedMonth(price) {
    const s = price && price.source;
    if (!s || typeof s !== "object") return "";
    return isoMonth(s.published || "");
  }
  function priceCheckedDay(price) {
    const s = (price && price.source && typeof price.source === "object") ? price.source : {};
    const conf = (price && price.id && confirms()[price.id]) || "";
    return isoDay(s.accessed) || isoDay(price && price.confirmedAt) || isoDay(conf) || isoDay(price && price.updatedAt) || "";
  }
  function formatMonthYear(ymOrDay) {
    const ym = isoMonth(ymOrDay);
    if (!ym) return "";
    const parts = ym.split("-");
    const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, 1));
    const loc = state.lang === "es" ? "es-ES" : "en-GB";
    let month = dt.toLocaleDateString(loc, { month: "short", timeZone: "UTC" }).replace(/\.$/, "");
    month = state.lang === "es" ? month.toLowerCase() : (month.charAt(0).toUpperCase() + month.slice(1));
    return month + " " + parts[0];
  }
  function formatShortDay(iso) {
    const d = isoDay(iso);
    if (!d) return "";
    const parts = d.split("-");
    const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    const loc = state.lang === "es" ? "es-ES" : "en-GB";
    const opts = { day: "numeric", month: "short", timeZone: "UTC" };
    if (parts[0] !== String(todayStamp()).slice(0, 4)) opts.year = "numeric";
    return dt.toLocaleDateString(loc, opts).replace(/\.$/, "");
  }
  function formatPriceAgo(iso) {
    const n = daysAgo(iso);
    if (n === null) return "";
    if (n === 0) return t("priceAgoToday");
    if (n === 1) return t("priceAgoYesterday");
    return t("priceAgoDays", { n });
  }
  function priceLabel(price) {
    /* Dates stay in the data; do not show last-checked / verified / checked-on dates in the UI. */
    if (!price) return t("priceReportedUndated");
    const kind = priceSourceKind(price);
    if (kind === "guide" || price.areaAverage) {
      if (price.areaKind === "town") return t("priceAreaAvgTown") || t("townAvgShort") || t("priceAreaAvgEst");
      if (price.areaKind === "island" || price.areaKind === "island-lager") return t("priceAreaAvgIsland", { place: (currentIsland().name || "") }) || t("islandAvgShort", { place: (currentIsland().name || "") });
      return t("priceAreaAvgEst");
    }
    if (kind === "owner") return t("priceBarVerified");
    if (kind === "visitor") return t("priceReportedUndated");
    return "";
  }
  function priceLabelLc(price) { return priceLabel(price); }
  function priceSrcHtml(price) {
    const hint = t("priceEstimatedHint");
    const owner = isOwnerPrice(price) ? " est-owner" : "";
    return `<span class="price-src${owner}" title="${esc(hint)}">${esc(priceLabel(price))}<span class="price-est-info" tabindex="0" title="${esc(hint)}" aria-label="${esc(hint)}">i</span></span>`;
  }
  function priceTagHtml(price) { return " " + priceSrcHtml(price); }
  function priceStatusLabel(price) { return priceSrcHtml(price); }
  function priceEstimatesFootHtml() {
    const tell = t("priceEstimatesTellUs");
    const body = t("priceEstimatesFoot", { tell });
    return esc(body).replace(esc(tell), `<a href="#/feedback">${esc(tell)}</a>`);
  }
  function isFaded(price) {
    if (isVenuePrice(price)) return false;
    const conf = confirms()[price.id];
    const freshFrom = [conf, price.updatedAt].filter(Boolean).sort().pop();
    const n = daysAgo(freshFrom);
    return n != null && n > (state.data.meta.fadeDays || 30);
  }
  function barVerifiedTick(bar) {
    return (bar && bar.verified) ? `<span class="tag verified">${t("verified")}</span>` : "";
  }
  /* v93.1 closureFlag: a closure report from one public source (data.json closureFlag
     {status, source, sourceUrl, checked, confirmed}). Unconfirmed: the bar stays listed with a
     visible "May be closed" note. Confirmed closures use closed:true (existing handling). */
  function closureFlagOf(bar) {
    const f = bar && bar.closureFlag;
    if (!f || typeof f !== "object" || bar.closed) return null;
    if (f.confirmed && f.status !== "temporarily-closed") return null;
    return f;
  }
  function closureNoteHtml(bar, full) {
    const f = closureFlagOf(bar);
    if (!f) return "";
    const tk = (pre, v) => { const k = pre + String(v || "").replace(/-/g, "_"); const x = t(k); return x === k ? "" : x; };
    const src = tk("closureSrc_", f.source) || t("closureSrc_other");
    const status = tk("closureStatus_", f.status);
    const own = state.lang === "es" ? (f.detailEs || f.detail) : f.detail;
    const line = own ? String(own) : (status ? t("mayBeClosedSrc", { src, status, date: "" }) : "");
    const detail = full && line ? ` <span class="bar-meta">${esc(line)}</span>` : "";
    const label = (f.confirmed && f.status === "temporarily-closed") ? t("tempClosed") : t("mayBeClosed");
    return `<p class="closure-note"><span class="tag closed">${esc(label)}</span>${detail}</p>`;
  }
  /* v93.1: bars with opening hours or a happy hour rank ahead of empty listings in default lists. */
  function barHasListData(bar) {
    const box = memo("barHasListData", "", () => new Map());
    if (box.has(bar.id) && box.get(bar.id).bar === bar) return box.get(bar.id).v;
    const v = !!(barHoursOf(bar) || hhSlots(effectiveHappyHour(bar)).length);
    box.set(bar.id, { bar, v });
    return v;
  }
  function withFlags(bar) {
    if (!bar) return bar;
    const f = PLStore.barFlags(bar.id);
    if (!f) return bar;
    const out = Object.assign({}, bar);
    if (f.verified) out.verified = true;
    if (f.featured) out.featured = true;
    if (f.claimed) out.claimed = true;
    if (f.closed) out.closed = true;
    if (f.votingPaused) out.votingPaused = true;
    if (f.featured && f.cover && typeof f.cover.url === "string" && /^\/api\/extras\.php\?do=cover&id=[a-f0-9]{16}$/.test(f.cover.url)) out.cover = f.cover;
    if (f.happyHour) out.happyHour = f.happyHour;
    if (f.hours && (f.hours.days || f.hours.mon || f.hours.source)) {
      const pub = normalizeBarHours(f.hours, f.hoursSource || f.hours.source, f.hoursAccessed || f.hours.accessed);
      if (pub) {
        out.hours = pub.days;
        out.hoursSource = pub.source;
        if (pub.accessed) out.hoursAccessed = pub.accessed;
      }
    }
    if (f.loyalty && f.loyalty.enabled) {
      out.loyalty = {
        enabled: true,
        stampsRequired: Number(f.loyalty.stampsRequired) || 6,
        reward: f.loyalty.reward || "",
        rewardSmallPrint: f.loyalty.rewardSmallPrint || "",
        pinSet: !!f.loyalty.pinSet
      };
    }
    if (f.profile && typeof f.profile === "object") {
      if (f.profile.name) out.name = f.profile.name;
      if (f.profile.address) out.address = f.profile.address;
      if (f.profile.website) out.website = f.profile.website;
      if (f.profile.facebook) out.facebook = f.profile.facebook;
      if (f.profile.showLinks) out.showLinks = true;
      if (Array.isArray(f.profile.tags) && f.profile.tags.length) out.tags = f.profile.tags;
      if (f.profile.townId) out.townId = f.profile.townId;
      if (f.profile.lat != null && f.profile.lng != null) {
        out.lat = Number(f.profile.lat);
        out.lng = Number(f.profile.lng);
      }
      if (f.profile.locationPrecision) out.locationPrecision = f.profile.locationPrecision;
    }
    return out;
  }
  function isLocked(bar) {
    return !!(bar && (bar.featured || PLStore.isLocked(bar.id)));
  }
  function allBars() {
    return memo("allBars", "", allBarsRaw);
  }
  function allBarsRaw() {
    const extras = loadJSON(STORAGE.listings, []).filter((b) => b.asBar);
    const serverList = ((window.PLStore && typeof PLStore.listings === "function") ? (PLStore.listings() || []) : [])
      .filter((b) => b && b.kind !== "cafe" && !String(b.id || "").startsWith("cafe-"));
    const byId = new Map();
    state.data.bars.concat(serverList).concat(extras).forEach((b) => {
      if (!b || !b.id) return;
      if (!byId.has(b.id)) { byId.set(b.id, b); return; }
      // Approved listings overlay address/prices/happy hour onto a static bar, never contact details.
      const cur = Object.assign({}, byId.get(b.id));
      ["address", "lat", "lng", "locationPrecision", "locationSource", "tags", "happyHour", "prices", "hours", "hoursSource", "hoursAccessed"].forEach((k) => {
        if (b[k] != null && b[k] !== "" && !(Array.isArray(b[k]) && b[k].length === 0)) cur[k] = b[k];
      });
      // Website/Facebook from a listing only when the bar opted in to sharing.
      if (b.showLinks || b.show_links) {
        cur.showLinks = true;
        if (b.website) cur.website = b.website;
        if (b.facebook) cur.facebook = b.facebook;
      }
      byId.set(b.id, cur);
    });
    return [...byId.values()].map(withFlags);
  }
  function isRestaurant(b) {
    return !!(b && b.kind === "restaurant");
  }
  function kindTagHtml(b) {
    if (isCafe(b)) return `<span class="tag kind">${t("kindCafe")}</span>`;
    return isRestaurant(b) ? `<span class="tag kind">${t("kindRestaurant")}</span>` : "";
  }
  /* v93 cafés: a separate, lazily loaded catalog (/data/cafes.json) fetched only when the
     "Serves coffee" chip is on or a café page is opened. Cafés are never part of prices,
     averages, rankings, happy hours, votes or claims. */
  function isCafe(b) { return !!(b && b.kind === "cafe"); }
  function isCafeId(id) { return /^cafe-[a-z0-9-]{1,80}$/.test(String(id || "")); }
  function cafeList(opts) {
    const catalog = Array.isArray(state.cafes) ? state.cafes : [];
    const extras = ((window.PLStore && typeof PLStore.listings === "function") ? (PLStore.listings() || []) : [])
      .filter((b) => b && (b.kind === "cafe" || isCafeId(b.id)));
    const all = (!extras.length ? catalog : (() => {
      const byId = new Map();
      catalog.concat(extras).forEach((c) => { if (c && c.id && !byId.has(c.id)) byId.set(c.id, c); });
      return [...byId.values()];
    })()).map(withFlags);
    if (opts && opts.includeClosed) return all;
    return all.filter((c) => c && !c.closed && !c.hidden && !c.test);
  }
  function cafeById(id) { return cafeList({ includeClosed: true }).find((c) => c.id === id) || null; }
  function loadCafes() {
    if (Array.isArray(state.cafes)) return Promise.resolve(state.cafes);
    if (state._cafesReq) return state._cafesReq;
    state._cafesReq = fetch("/data/cafes.json?v=973", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        state.cafes = (d && Array.isArray(d.cafes) ? d.cafes : []).filter((c) => c && c.id && c.kind === "cafe");
        memoGen++;
        return state.cafes;
      })
      .catch(() => { state.cafes = []; memoGen++; return state.cafes; })
      .finally(() => { state._cafesReq = null; });
    return state._cafesReq;
  }
  function servesCoffee(b) { return !!(b && (b.servesCoffee || isCafe(b))); }
  /* v961: public coffee prices only (drinkType === "coffee"). Never invent prices. */
  function publicCoffeePrices(bar) {
    if (!bar) return [];
    return pricesOf(bar).filter((p) => p && p.drinkType === "coffee" && p.price != null && Number.isFinite(Number(p.price)) && !p.areaAverage);
  }
  function cheapestCafeMenuPrice(bar) {
    const rows = cafeMenuPrices(bar).slice().sort((a, b) => Number(a.price) - Number(b.price));
    return rows[0] || null;
  }
  function cheapestPublicCoffee(bar) {
    const rows = publicCoffeePrices(bar).slice().sort((a, b) => Number(a.price) - Number(b.price));
    return rows[0] || null;
  }
  /* Standard coffee types for the v961 coffee gauge. Alcoholic coffees, tea and chocolate are excluded. */
  const COFFEE_GAUGE_TYPES = [
    { id: "cafe-con-leche", names: ["café con leche", "cafe con leche", "coffee with milk", "white coffee"] },
    { id: "cortado", names: ["cortado"] },
    { id: "americano", names: ["americano", "long coffee"] },
    { id: "espresso", names: ["espresso", "double espresso", "café solo", "cafe solo", "solo", "expresso"] },
    { id: "cappuccino", names: ["cappuccino", "capuccino", "capuchino"] },
    { id: "latte", names: ["latte"] },
    { id: "barraquito", names: ["barraquito"] },
    { id: "leche-y-leche", names: ["leche y leche", "leche leche", "leche & leche"] },
    { id: "tea", names: ["tea", "infusion"] },
    { id: "hot-chocolate", names: ["hot chocolate"] },
    { id: "coffee", names: ["coffee", "coffee xl"] },
    { id: "decaf", names: ["decaf", "descafeinado"] }
  ];
  const COFFEE_CHIP_IDS = ["cafe-con-leche", "cortado", "americano", "espresso", "cappuccino", "latte", "barraquito", "leche-y-leche", "tea", "hot-chocolate", "coffee", "decaf"];
  const COFFEE_HOT_TYPE_IDS = { tea: true, "hot-chocolate": true, barraquito: true };
  function coffeeDrinkNorm(name) {
    return String(name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function coffeeTypeById(id) {
    return COFFEE_GAUGE_TYPES.find((x) => x.id === id) || null;
  }
  function coffeeDrinkId() {
    return state.coffeeDrink || state.coffeeGaugeDrink || "all";
  }
  function isCafeMenuPrice(p) {
    if (!p || p.price == null || !Number.isFinite(Number(p.price)) || p.areaAverage) return false;
    const dt = String(p.drinkType || "");
    if (dt === "cocktails" || dt === "soft" || dt === "wine" || dt === "beer" || dt === "lager" || dt === "cider") return false;
    if (dt === "coffee" || dt === "tea") return true;
    const n = coffeeDrinkNorm(p.drink);
    return n === "tea" || n === "infusion" || n === "hot chocolate" || n.indexOf("tea") === 0;
  }
  function cafeMenuPrices(bar) {
    if (!bar) return [];
    return pricesOf(bar).filter(isCafeMenuPrice);
  }
  function cafeMenuMode(bar) {
    if (!bar) return false;
    if (isCafe(bar)) return true;
    const route = parseRoute();
    return route.path === "bar" && route.extra === "coffee";
  }
  function coffeeTypeOfPrice(p) {
    const n = coffeeDrinkNorm(p && p.drink);
    const exact = COFFEE_GAUGE_TYPES.find((typ) => typ.names.some((nm) => coffeeDrinkNorm(nm) === n));
    if (exact) return exact;
    if (/descafeinado|decaf/.test(n)) return coffeeTypeById("decaf");
    if (/leche\s*(y|&)?\s*leche/.test(n)) return coffeeTypeById("leche-y-leche");
    if (/barraquito/.test(n)) return coffeeTypeById("barraquito");
    return null;
  }
  function isUserReportedCoffee(p) {
    const typ = String((p && p.source && p.source.type) || "").toLowerCase();
    return typ === "user" || typ === "visitor" || typ === "user-reported" || typ === "reported";
  }
  function isAlcoholicOrNonCoffee(p) {
    const n = coffeeDrinkNorm(p && p.drink);
    return /irish|baileys|barraquito|carajillo|calypso|liqueur|frozen|tea|hot chocolate|chocolate|infusion/.test(n);
  }
  function coffeePriceVenuePool() {
    const seen = new Set();
    const out = [];
    listedBars().concat(cafeList()).forEach((bar) => {
      if (!bar || !bar.id || seen.has(bar.id)) return;
      seen.add(bar.id);
      out.push(bar);
    });
    return out;
  }
  function pushUniqueCoffeeRows(out, seenSig, bar, rows) {
    rows.forEach((p) => {
      const url = (p.source && p.source.url) || "";
      const sig = [coffeeDrinkNorm(p.drink), p.size || "", Number(p.price), url || bar.id].join("|");
      if (seenSig.has(sig)) return;
      seenSig.add(sig);
      out.push(Object.assign({ _barId: bar.id, _townId: bar.townId }, p));
    });
  }
  function allPublicCoffeePrices() {
    const out = [];
    const seenSig = new Set();
    coffeePriceVenuePool().forEach((bar) => {
      pushUniqueCoffeeRows(out, seenSig, bar, publicCoffeePrices(bar).filter((p) => !isAlcoholicOrNonCoffee(p)));
    });
    return out;
  }
  function allPublicHotDrinkPrices() {
    const out = [];
    const seenSig = new Set();
    coffeePriceVenuePool().forEach((bar) => {
      pushUniqueCoffeeRows(out, seenSig, bar, cafeMenuPrices(bar));
    });
    return out;
  }
  function coffeePricesForType(typeId, townId) {
    const town = townId || state.townId || "all";
    const inTown = (p) => {
      if (town === "other") {
        const twn = townById(p._townId);
        return !!(twn && twn.group === "other");
      }
      if (town === "all" || town === islandAllId()) {
        const twn = townById(p._townId);
        return townIslandId(twn) === String(currentIslandId()).toLowerCase();
      }
      return p._townId === town;
    };
    if (!typeId || typeId === "all") return allPublicCoffeePrices().filter(inTown);
    if (!coffeeTypeById(typeId)) return [];
    const pool = COFFEE_HOT_TYPE_IDS[typeId] ? allPublicHotDrinkPrices() : allPublicCoffeePrices().concat(
      allPublicHotDrinkPrices().filter((p) => coffeeTypeOfPrice(p) && coffeeTypeOfPrice(p).id === typeId)
    );
    return pool.filter((p) => {
      const typOf = coffeeTypeOfPrice(p);
      return typOf && typOf.id === typeId && inTown(p);
    });
  }
  function coffeePriceAccessed(p) {
    const s = (p && p.source) || {};
    return s.accessed || s.published || p.updatedAt || "";
  }
  function coffeeLatestDate(rows) {
    const dates = rows.map(coffeePriceAccessed).filter(Boolean).sort();
    return dates.length ? dates[dates.length - 1] : "";
  }
  function coffeeAverageFor(typeId, townId) {
    const rows = coffeePricesForType(typeId, townId);
    if (!rows.length) return null;
    const avg = rows.reduce((s, p) => s + Number(p.price), 0) / rows.length;
    const prices = rows.map((p) => Number(p.price));
    return {
      avg,
      n: rows.length,
      min: Math.min.apply(null, prices),
      max: Math.max.apply(null, prices),
      rows,
      userN: rows.filter(isUserReportedCoffee).length,
      menuN: rows.filter((p) => !isUserReportedCoffee(p)).length,
      latest: coffeeLatestDate(rows)
    };
  }
  function coffeeGaugeRange(sample) {
    const all = allPublicCoffeePrices().filter((p) => coffeeTypeOfPrice(p));
    const vals = all.map((p) => Number(p.price)).filter(Number.isFinite);
    let min = vals.length ? Math.min.apply(null, vals) : 1;
    let max = vals.length ? Math.max.apply(null, vals) : 5;
    if (sample) {
      if (sample.min < min) min = sample.min;
      if (sample.max > max) max = sample.max;
    }
    min = Math.max(0, Math.floor(min * 10) / 10 - 0.2);
    max = Math.ceil(max * 10) / 10 + 0.2;
    if (max <= min) max = min + 1;
    return { min, max };
  }
  function coffeeDrinkWord(typeId) {
    const id = (!typeId || typeId === "all") ? "all" : typeId;
    const name = t("coffeeType_" + id);
    if (!name || name === ("coffeeType_" + id)) return "coffee";
    if (id === "all" || id === "coffee") return name.charAt(0).toLowerCase() + name.slice(1);
    return name;
  }
  function coffeeGaugeCaption(sample, place, typeId) {
    const drink = coffeeDrinkWord(typeId);
    const loc = place || (window.PH && window.PH.place) || "Oahu";
    return t("gaugeAvgLabel", { place: loc, drink });
  }
  function coffeeTypeSelectHtml(current, id) {
    const cur = current || state.coffeeGaugeDrink || "cafe-con-leche";
    const opts = COFFEE_GAUGE_TYPES.map((typ) => {
      const n = coffeePricesForType(typ.id, "all").length;
      if (!n) return "";
      return `<option value="${esc(typ.id)}"${typ.id === cur ? " selected" : ""}>${esc(t("coffeeType_" + typ.id))} (${n})</option>`;
    }).join("");
    return `<label class="bar-gauge-drink coffee-gauge-pick"><span class="visually-hidden">${esc(t("coffeeGaugeDrinkAria"))}</span>
      <select id="${esc(id)}" aria-label="${esc(t("coffeeGaugeDrinkAria"))}">${opts}</select>
    </label>`;
  }
  function coffeeHomeGaugeHtml() {
    const typeId = coffeeDrinkId();
    let sample = coffeeAverageFor(typeId, state.townId);
    let usedTown = state.townId;
    if ((!sample || !sample.n) && state.townId !== "all") {
      sample = coffeeAverageFor(typeId, "all");
      usedTown = "all";
    }
    const place = usedTown !== "all" && usedTown !== "other" ? gaugePlaceName() : (window.PH && window.PH.place) || "Oahu";
    if (!sample) {
      return `<div class="card gauge-wrap coffee-gauge">
        <div class="gauge-price">—</div>
        <div class="gauge-avg-label">${esc(t("coffeeGaugeNone"))}</div>
      </div>`;
    }
    const range = coffeeGaugeRange(sample);
    const verdictKey = gaugeVerdictKey(sample.avg, null, range);
    const caption = coffeeGaugeCaption(sample, place, typeId);
    return `<div class="card gauge-wrap coffee-gauge">
      <div class="gauge-dial">
        ${gaugeSVG(sample.avg, range, null)}
        <div class="gauge-ends">
          <span class="gauge-end is-bargain"><span class="gauge-emo" aria-hidden="true">🤑</span> ${t("bargainFun")}</span>
          <span class="gauge-end is-pricey"><span class="gauge-emo" aria-hidden="true">😬</span> ${t("priceyFun")}</span>
        </div>
      </div>
      <div class="gauge-readout">
        <div class="gauge-price">${euro(sample.avg)}</div>
        <div class="gauge-avg-label">${esc(caption)}</div>
        <div class="gauge-verdict ${verdictKey}">${t(verdictKey)}</div>
      </div>
    </div>`;
  }
  function coffeeVenueGaugeHtml(venue) {
    const own = cheapestPublicCoffee(venue);
    const typeId = (own && coffeeTypeOfPrice(own) && coffeeTypeOfPrice(own).id) || state.coffeeGaugeDrink || "cafe-con-leche";
    const island = coffeeAverageFor(typeId, "all");
    const range = coffeeGaugeRange(island);
    const pick = coffeeTypeSelectHtml(typeId, "coffee-venue-gauge-drink");
    if (!own) {
      const avgLine = island ? `${esc(coffeeGaugeCaption(island, (window.PH && window.PH.place) || "Oahu", typeId))} · ${euro(island.avg)}` : esc(t("coffeeGaugeNone"));
      return `<div class="card gauge-wrap coffee-gauge is-empty" id="bar-gauge">
        ${pick}
        <div class="gauge-price">—</div>
        <div class="gauge-avg-label">${esc(t("noPriceYet"))}</div>
        <p class="disclaimer">${avgLine}</p>
        <p class="add-nudge-actions"><a class="btn btn-sun btn-sm" href="#/add/${esc(venue.id)}">${esc(t("addPriceShort"))}</a></p>
      </div>`;
    }
    const islandRef = island ? { currency: ((window.PH && window.PH.currency) || "USD"), price: island.avg, n: island.n } : null;
    const verdictKey = gaugeVerdictKey(own.price, islandRef, range);
    const caption = island ? coffeeGaugeCaption(island, (window.PH && window.PH.place) || "Oahu", typeId) : t("noLocalAvg");
    const islandLine = island ? `${coffeeGaugeCaption(island, (window.PH && window.PH.place) || "Oahu", typeId)} · ${euro(island.avg)}` : "";
    return `<div class="card gauge-wrap coffee-gauge" id="bar-gauge" data-bar="${esc(venue.id)}">
      ${pick}
      <div class="gauge-dial">
        ${gaugeSVG(own.price, range, islandRef)}
        <div class="gauge-ends">
          <span class="gauge-end is-bargain"><span class="gauge-emo" aria-hidden="true">🤑</span> ${t("bargainFun")}</span>
          <span class="gauge-end is-pricey"><span class="gauge-emo" aria-hidden="true">😬</span> ${t("priceyFun")}</span>
        </div>
      </div>
      <div class="gauge-readout">
        <div class="gauge-price">${euro(own.price)}</div>
        <div class="gauge-verdict ${verdictKey}">${t(verdictKey)}</div>
        ${islandLine ? `<div class="gauge-caption">${esc(islandLine)}</div>` : ""}
        <div class="gauge-avg-label">${esc(caption)}</div>
      </div>
    </div>`;
  }
  function bindCoffeeGaugeSelect() {
    ["coffee-gauge-drink", "coffee-venue-gauge-drink"].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.addEventListener("change", () => {
        state.coffeeDrink = sel.value || "all";
        state.coffeeGaugeDrink = state.coffeeDrink;
        const top = pageScrollTop();
        render();
        pageScrollTop(top);
      });
    });
    document.querySelectorAll("[data-coffee-drink]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-coffee-drink") || "all";
        state.coffeeDrink = id;
        state.coffeeGaugeDrink = id;
        const top = pageScrollTop();
        render();
        pageScrollTop(top);
      });
    });
  }
  function venueOnCurrentIsland(bar) {
    if (!bar) return false;
    const town = townById(bar.townId);
    if (!town) return false;
    return townIslandId(town) === String(currentIslandId()).toLowerCase();
  }
  function venueTownOk(b) {
    if (!b || !venueOnCurrentIsland(b)) return false;
    if (state.townId === "other") {
      const town = townById(b.townId);
      return !!(town && town.group === "other");
    }
    return state.townId === "all" || state.townId === islandAllId() || b.townId === state.townId;
  }
  function mapTypeId() {
    return (state.mapType === "restaurants" || state.mapType === "cafes") ? state.mapType : "bars";
  }
  function mapVenues() {
    const typ = mapTypeId();
    if (typ === "restaurants") {
      return listedBars().filter((b) => isRestaurant(b) && venueTownOk(b));
    }
    if (typ === "cafes") {
      if (!Array.isArray(state.cafes)) loadCafes().then(() => { if (parseRoute().path === "map") render(); });
      return listedBars().filter((b) => !!b.servesCoffee && !isCafe(b) && venueTownOk(b))
        .concat(cafeList().filter(venueTownOk));
    }
    return listedBars().filter((b) => !isRestaurant(b) && !isCafe(b) && venueTownOk(b));
  }
  function coffeePageMatchesFilters(bar) {
    if (!venueTownOk(bar)) return false;
    if (state.pubType === "restaurant") { if (!isRestaurant(bar)) return false; }
    else if (state.pubType !== "all" && !(bar.tags || []).includes(state.pubType)) return false;
    if (state.atmosphere !== "all" && !PLStore.hasTag(bar.id, state.atmosphere)) return false;
    for (let i = 0; i < state.vtags.length; i++) { if (!hasVenueTag(bar, state.vtags[i], true)) return false; }
    for (let i = 0; i < state.access.length; i++) { if (!accessMatches(bar, state.access[i])) return false; }
    if (state.foodFilter && state.foodFilter !== "all") {
      const info = foodInfo(bar);
      if (info.serves !== "yes") return false;
      if (state.foodFilter !== "yes" && info.types.indexOf(state.foodFilter) < 0) return false;
    }
    if (!payMatches(bar)) return false;
    return true;
  }
  function coffeePageVenues() {
    if (!Array.isArray(state.cafes)) loadCafes().then(() => { if (parseRoute().path === "cafes") render(); });
    const typeId = coffeeDrinkId();
    const hasType = (b) => {
      if (!typeId || typeId === "all") return true;
      if (!coffeeTypeById(typeId)) return true;
      return cafeMenuPrices(b).some((p) => coffeeTypeOfPrice(p) && coffeeTypeOfPrice(p).id === typeId);
    };
    const cafes = cafeList().filter((b) => coffeePageMatchesFilters(b) && hasType(b));
    const bars = listedBars().filter((b) => !isCafe(b) && coffeePageMatchesFilters(b) && hasType(b) && (!!b.servesCoffee || cafeMenuPrices(b).length));
    const sortBy = (a, b) => {
      const priceOf = (x) => {
        const rows = cafeMenuPrices(x).filter((p) => {
          if (!typeId || typeId === "all") return true;
          const typOf = coffeeTypeOfPrice(p);
          return typOf && typOf.id === typeId;
        }).map((p) => Number(p.price)).filter(Number.isFinite);
        return rows.length ? Math.min.apply(null, rows) : null;
      };
      const pa = priceOf(a), pb = priceOf(b);
      if (pa != null && pb != null && pa !== pb) return pa - pb;
      if (pa != null && pb == null) return -1;
      if (pa == null && pb != null) return 1;
      return nameCmp(a.name, b.name);
    };
    cafes.sort(sortBy);
    bars.sort(sortBy);
    const list = cafes.concat(bars).sort(compareCheapestFirst);
    return { cafes, bars, list };
  }
  /* v92.2 accessibility. Order: the bar owner's answer (verified) > the catalog value
     (verified only when Liam checked it locally; anything else is "reported") > for wheelchair
     only, visitor reports (3+ answers, 70%+ yes). Missing data is unknown, never "no". */
  const ACCESS_FILTERS = [
    { id: "wheelchair", key: "accessWheelchair", field: "wheelchair" },
    { id: "toilet", key: "accessToilet", field: "accessibleToilet" },
    { id: "baby", key: "accessBaby", field: "babyChanging" }
  ];
  const ACCESS_VALUES = ["yes", "limited", "no"];
  function accessOf(b, field) {
    if (!b) return { value: null, status: null };
    const flag = (window.PLStore && PLStore.barFlags) ? (PLStore.barFlags(b.id) || {}) : {};
    if (ACCESS_VALUES.indexOf(flag[field]) >= 0) return { value: flag[field], status: "verified" };
    if (ACCESS_VALUES.indexOf(b[field]) >= 0) {
      const src = b[field + "Source"] || {};
      return { value: b[field], status: src.confidence === "confirmed-local" ? "verified" : "reported" };
    }
    if (field === "wheelchair" && window.PLStore && typeof PLStore.wheelchairReported === "function" && PLStore.wheelchairReported(b.id)) return { value: "yes", status: "visitors" };
    return { value: null, status: null };
  }
  function accessMatches(b, id) {
    const f = ACCESS_FILTERS.find((x) => x.id === id);
    if (!f) return true;
    const v = accessOf(b, f.field).value;
    return v === "yes" || v === "limited";
  }
  function wheelchairOf(b) {
    const a = accessOf(b, "wheelchair");
    if (a.value === "yes" || a.value === "limited") return { level: a.value, visitor: a.status === "visitors" };
    return null;
  }
  function accessCardHtml(bar) {
    const rows = ACCESS_FILTERS.map((f) => {
      const a = accessOf(bar, f.field);
      let val;
      if (!a.value) {
        val = `<span class="access-unknown">${esc(t("accessUnknown"))}</span>`;
      } else {
        const word = t(a.value === "yes" ? "accessYes" : a.value === "limited" ? "accessLimited" : "accessNo");
        const tag = a.status === "verified"
          ? `<span class="tag verified">${esc(t("accessVerified"))}</span>`
          : `<span class="tag reported">${esc(t(a.status === "visitors" ? "accessVisitors" : "accessReported"))}</span>`;
        val = `<span class="access-yes access-${a.value}">${esc(word)}</span>${tag}`;
      }
      return `<div class="access-row"><div class="access-label">${esc(t(f.key))}</div><div class="access-value">${val}</div></div>`;
    }).join("");
    return `<div class="card access-card" id="accessibility"><h2>${esc(t("accessHeading"))}</h2>${rows}</div>`;
  }
  function wheelchairTagHtml(b) {
    const w = wheelchairOf(b);
    if (!w) return "";
    const label = w.level === "limited" ? t("wheelchairLimited") : t("wheelchairYes");
    return `<span class="tag wheel">♿ ${esc(label)}${w.visitor ? ` · ${esc(t("wheelchairVisitors"))}` : ""}</span>`;
  }
  function wheelchairCardHtml(bar) {
    const mine = PLStore.myWheelchair ? PLStore.myWheelchair(bar.id) : null;
    return `<div class="card wheel-card" id="wheel-card">
          <h2>${esc(t("wheelchairAsk"))}</h2>
          <p class="vote-hint">${esc(t("wheelchairHint"))}</p>
          <div class="wheel-btns" role="group" aria-label="${esc(t("wheelchairAsk"))}">
            <button type="button" class="atm-btn ${mine === "yes" ? "on" : ""}" data-wheel="yes" aria-pressed="${mine === "yes"}">${esc(t("wheelchairAnsYes"))}</button>
            <button type="button" class="atm-btn ${mine === "no" ? "on" : ""}" data-wheel="no" aria-pressed="${mine === "no"}">${esc(t("wheelchairAnsNo"))}</button>
          </div>
        </div>`;
  }
  function accessChipButtons() {
    return ACCESS_FILTERS.map((f) => {
      const on = state.access.indexOf(f.id) >= 0;
      return `<button type="button" class="chip ${on ? "on" : ""}" data-access="${f.id}" aria-pressed="${on}">${esc(t(f.key))}</button>`;
    }).join("");
  }
  function accessChips() {
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${esc(t("accessHeading"))}</div><div class="chips">${accessChipButtons()}</div></div>`;
  }
  function mapAccessChipsHtml() {
    return `<div class="chip-row" data-nosnippet><div class="chips">${accessChipButtons()}</div></div>`;
  }
  /* v92.2 filter state in the URL (?drink=&type=&atm=&food=&town=&access=a,b). Survives reloads
     and shared links; other query params (lang, checkout, q…) are left alone. */
  const FILTER_PARAMS = ["drink", "type", "atm", "food", "town", "access", "coffee", "island"];
  function readFilterParams() {
    const q = new URLSearchParams(location.search);
    const pick = (k) => { const v = (q.get(k) || "").trim().toLowerCase(); return /^[a-z0-9-]{1,40}$/.test(v) ? v : ""; };
    if (pick("island")) {
      const id = pick("island");
      if ((window.PH && Array.isArray(window.PH.islands) ? window.PH.islands : []).some((x) => x.id === id) || id === "oahu") state.islandId = id;
    }
    if (pick("drink")) state.drink = pick("drink");
    if (pick("type")) state.pubType = pick("type");
    if (pick("atm")) state.atmosphere = pick("atm");
    if (pick("food")) state.foodFilter = pick("food");
    if (pick("town")) state.townId = pick("town");
    if (pick("coffee") === "1") state.coffee = true;
    const acc = [];
    String(q.get("access") || "").toLowerCase().split(",").forEach((raw) => {
      let id = raw.trim();
      if (id === "accessible" || id === "wheelchair-accessible" || id === "wheel") id = "wheelchair"; // pre-v92.2 names
      if (id === "accessible-toilet") id = "toilet";
      if (id === "baby-changing") id = "baby";
      if (ACCESS_FILTERS.some((f) => f.id === id) && acc.indexOf(id) < 0) acc.push(id);
    });
    // pre-v92.2 "♿ Accessible" chip lived in Pub type (pubType "wheelchair")
    if (state.pubType === "wheelchair" || state.pubType === "accessible") {
      state.pubType = "all";
      if (acc.indexOf("wheelchair") < 0) acc.unshift("wheelchair");
    }
    state.access = ACCESS_FILTERS.map((f) => f.id).filter((id) => acc.indexOf(id) >= 0);
  }
  function validateFilters() {
    if (!state.data) return;
    if (state.pubType === "wheelchair") { state.pubType = "all"; if (state.access.indexOf("wheelchair") < 0) state.access.unshift("wheelchair"); }
    if (state.drink !== "all" && !state.data.drinks.some((d) => d.id === state.drink)) state.drink = "all";
    if (state.drink !== "all") state.gaugeDrink = state.drink;
    const types = state.data.pubTypes.map((p) => p.id).concat(["restaurant"]);
    if (state.pubType !== "all" && types.indexOf(state.pubType) < 0) state.pubType = "all";
    if (state.atmosphere !== "all" && !(window.PLStore && PLStore.TAGS.some((tg) => tg.id === state.atmosphere))) state.atmosphere = "all";
    const foods = ["yes"].concat((window.PLStore && PLStore.FOOD_TYPES) ? PLStore.FOOD_TYPES.map((x) => x.id) : []);
    if (state.foodFilter !== "all" && foods.indexOf(state.foodFilter) < 0) state.foodFilter = "all";
    if (state.townId !== islandAllId() && state.townId !== "other" && !townBelongsToCurrentIsland(state.townId)) state.townId = defaultTownId();
  }
  function syncFilterUrl() {
    if (!state.data || !window.history || !history.replaceState) return;
    try {
      const q = new URLSearchParams(location.search);
      FILTER_PARAMS.forEach((k) => q.delete(k));
      if (state.drink && state.drink !== "all") q.set("drink", state.drink);
      if (state.pubType && state.pubType !== "all") q.set("type", state.pubType);
      if (state.atmosphere && state.atmosphere !== "all") q.set("atm", state.atmosphere);
      if (state.foodFilter && state.foodFilter !== "all") q.set("food", state.foodFilter);
      if (state.townId && state.townId !== defaultTownId()) q.set("town", state.townId);
      if (currentIslandId() && currentIslandId() !== "oahu") q.set("island", currentIslandId());
      if (state.access.length) q.set("access", state.access.join(","));
      if (state.coffee) q.set("coffee", "1");
      const anyFilter = FILTER_PARAMS.some((k) => q.has(k));
      if (q.has("lang") || (anyFilter && state.lang === "es")) q.set("lang", state.lang);
      const qs = q.toString().replace(/%2C/gi, ",");
      const next = location.pathname + (qs ? "?" + qs : "") + location.hash;
      if (next !== location.pathname + location.search + location.hash) history.replaceState(history.state, "", next);
    } catch (err) { /* ignore */ }
  }
  function anyListFilter() {
    return state.pubType !== "all" || state.atmosphere !== "all" || (state.foodFilter && state.foodFilter !== "all") || (state.payFilter && state.payFilter !== "all") || state.townId !== defaultTownId() || state.access.length > 0 || state.vtags.length > 0 || !!state.coffee;
  }
  function clearListFilters() {
    state.pubType = "all";
    state.atmosphere = "all";
    state.foodFilter = "all";
    state.payFilter = "all";
    state.townId = defaultTownId();
    state.access = [];
    state.vtags = [];
    state.coffee = false;
  }
  function pubTypeLabel(id) {
    return id === "all" ? (state.lang === "es" ? "Todos" : "All") : id === "restaurant" ? t("typeRestaurants") : t(id === "sea-view" ? "seaView" : id === "live-music" ? "liveMusic" : id);
  }
  function activeFiltersHtml() {
    if (!anyListFilter()) return "";
    const items = [];
    if (state.pubType !== "all") items.push({ k: "type", label: pubTypeLabel(state.pubType) });
    if (state.atmosphere !== "all") {
      const tg = PLStore.TAGS.find((x) => x.id === state.atmosphere);
      items.push({ k: "atm", label: tg ? t(tg.key) : state.atmosphere });
    }
    if (state.foodFilter && state.foodFilter !== "all") items.push({ k: "food", label: state.foodFilter === "yes" ? t("servesFood") : t(foodTypeKey(state.foodFilter)) });
    if (state.payFilter === "card") items.push({ k: "pay", label: t("acceptsCard") });
    if (state.payFilter === "cash") items.push({ k: "pay", label: t("cashOnly") });
    if (state.coffee) items.push({ k: "coffee", label: t("servesCoffee") });
    state.access.forEach((id) => {
      const f = ACCESS_FILTERS.find((x) => x.id === id);
      if (f) items.push({ k: "access:" + id, label: t(f.key) });
    });
    state.vtags.forEach((id) => { const f = VENUE_TAGS.find((x) => x.id === id); if (f) items.push({ k: "vtag:" + id, label: t(f.key) }); });
    if (state.townId !== defaultTownId()) items.push({ k: "town", label: state.townId === islandAllId() ? islandAllLabel() : (state.townId === "other" ? t("otherTowns") : (townLabel(townById(state.townId)) || state.townId)) });
    const n = filteredBars().length;
    return `<div class="active-filters" data-nosnippet>
          <div class="active-filters-chips">${items.map((it) => `<button type="button" class="chip on" data-clear-filter="${esc(it.k)}" aria-label="${esc(t("removeFilter", { name: it.label }))}">${esc(it.label)} <span aria-hidden="true">×</span></button>`).join("")}</div>
          <div class="active-filters-foot"><span class="active-filters-count" role="status">${esc(n === 1 ? t("filterMatchOne") : t("filterMatches", { n: String(n) }))}</span><button type="button" class="active-filters-clear" data-clear-all>${esc(t("clearAll"))}</button></div>
        </div>`;
  }
  function anyWheelchair() {
    return memo("anyWheel", "", () => listedBars().some((b) => !!wheelchairOf(b)));
  }
  function isPublicBar(b) {
    return !!(b && !b.closed && !b.hidden && !b.test);
  }
  function listedBars() {
    return memo("listedBars", "", () => allBars().filter(isPublicBar));
  }
  function barById(id) {
    const bars = allBars();
    const direct = bars.find((b) => b.id === id);
    if (direct) return direct;
    const former = bars.find((b) => Array.isArray(b.formerIds) && b.formerIds.indexOf(id) !== -1);
    if (former) return former;
    return isCafeId(id) ? cafeById(id) || undefined : undefined;
  }
  function townById(id) { return state.data.towns.find((t) => t.id === id); }
  function pricesOf(bar) {
    if (pricesOfMemo && pricesOfMemo.has(bar.id)) return pricesOfMemo.get(bar.id);
    const added = userPrices().filter((p) => p.barId === bar.id);
    const list = (bar.prices || []).concat(added);
    const seen = new Set(list.map((p) => PLStore.drinkKey(bar.id, p)));
    PLStore.sharedExtraPrices(bar.id).forEach((p) => {
      const k = PLStore.drinkKey(bar.id, p);
      if (!seen.has(k)) { seen.add(k); list.push(p); }
    });
    const out = list.map((p) => PLStore.applyPrice(bar.id, p));
    if (pricesOfMemo) pricesOfMemo.set(bar.id, out);
    return out;
  }
  function visiblePrices(bar) { return pricesOf(bar); }

  const AREA_MIN_TOWN = 2;
  const AREA_MIN_ISLAND = 2;

  function drinkPreferredSize(drinkId) {
    const pref = (state.data.drinks.find((d) => d.id === drinkId) || {}).preferredSizes || [];
    return pref[0] || "pint";
  }

  function listedPublicPrices(bars, drinkId) {
    const values = [];
    bars.forEach((bar) => {
      if (isRestaurant(bar)) return; // v92: restaurants list their own prices but never count in averages
      const p = preferredPrice(bar, drinkId, { allowHappy: false, allowArea: false });
      if (p && p.price != null && !p.happyHour && !p.areaAverage) values.push(Number(p.price));
    });
    return values;
  }

  function meanPrice(values) {
    if (!values.length) return null;
    const sum = values.reduce((a, b) => a + b, 0);
    return Math.round((sum / values.length) * 100) / 100;
  }

  function catalogAreaAverage(drinkId) {
    // Observed official regular averages for the current island only. Never invent a number.
    const av = (state.data && state.data.averages) || {};
    const id = currentIslandId();
    const rec = ((av[id] || av.oahu || av.hawaii || {})[drinkId]);
    if (rec && rec.currency === "USD" && rec.price != null && rec.n >= AREA_MIN_ISLAND) {
      return { price: Number(rec.price), n: rec.n, size: rec.size || drinkPreferredSize(drinkId), kind: "island", source: "observed" };
    }
    return null;
  }
  function gaugeRangeFor(drinkId) {
    const by = (state.data && state.data.gaugeRangeByIsland) || {};
    const id = currentIslandId();
    const pack = by[id] || state.data.gaugeRange || {};
    return pack[drinkId] || { min: 2, max: 8 };
  }

  let priceMemo = null;
  let areaAvgMemo = null;
  let pricesOfMemo = null;

  function beginRenderCache() {
    memoGen++;
    priceMemo = new Map();
    areaAvgMemo = new Map();
    pricesOfMemo = new Map();
  }

  function areaAverages(drinkId) {
    const cacheKey = String(drinkId) + "|" + currentIslandId();
    if (areaAvgMemo && areaAvgMemo.has(cacheKey)) return areaAvgMemo.get(cacheKey);
    const size = drinkPreferredSize(drinkId);
    const byTown = {};
    const islandVals = [];
    listedBars().forEach((bar) => {
      if (isRestaurant(bar) || isCafe(bar)) return; // v92: averages are bars only (v93: never cafés)
      if (!venueOnCurrentIsland(bar)) return;
      const p = preferredPrice(bar, drinkId, { allowHappy: false, allowArea: false });
      // Only count a price whose printed size matches the preferred size — never relabel a serving as a pint.
      if (p && p.price != null && !p.happyHour && !p.areaAverage && p.size === size) {
        const n = Number(p.price);
        islandVals.push(n);
        if (!byTown[bar.townId]) byTown[bar.townId] = [];
        byTown[bar.townId].push(n);
      }
    });
    const towns = {};
    Object.keys(byTown).forEach((id) => {
      const vals = byTown[id];
      towns[id] = { price: meanPrice(vals), n: vals.length, size, kind: "town", townId: id };
    });
    const pack = {
      towns,
      island: islandVals.length ? { price: meanPrice(islandVals), n: islandVals.length, size, kind: "island" } : null,
      catalog: catalogAreaAverage(drinkId),
      lagerIsland: null,
      lagerCatalog: null
    };
    if (drinkId !== "lager") {
      const lager = areaAverages("lager");
      pack.lagerIsland = lager.island
        ? { price: lager.island.price, n: lager.island.n, size: drinkPreferredSize("lager"), kind: "island-lager" }
        : null;
      pack.lagerCatalog = lager.catalog;
    }
    if (!areaAvgMemo) areaAvgMemo = new Map();
    areaAvgMemo.set(String(drinkId) + "|" + currentIslandId(), pack);
    return pack;
  }

  function areaAverageFor(bar, drinkId) {
    if (!bar || !drinkId || !state.data) return null;
    const pack = areaAverages(drinkId);
    const town = pack.towns[bar.townId];
    if (town && town.n >= AREA_MIN_TOWN) return town;
    if (pack.island && pack.island.n >= AREA_MIN_ISLAND) return pack.island;
    if (pack.catalog) return pack.catalog;
    // Do not stand a lager average in for cocktails, wine, or other drinks.
    return null;
  }

  function asAreaPrice(avg, drinkId) {
    if (!avg || avg.price == null) return null;
    return {
      price: avg.price,
      size: avg.size || drinkPreferredSize(drinkId),
      drinkType: drinkId,
      drink: "",
      areaAverage: true,
      areaKind: avg.kind,
      areaN: avg.n,
      areaTownId: avg.townId || null,
      areaSource: avg.source || null,
      status: "estimated",
      happyHour: false
    };
  }

  function areaSourceLine(p) {
    if (!p || !p.areaAverage) return "";
    if (p.areaKind === "town") {
      const town = (townById(p.areaTownId) || {}).name || "";
      return t("areaAvgTown", { n: String(p.areaN || ""), town });
    }
    if (p.areaKind === "island" || p.areaKind === "island-lager") return t("areaAvgIsland", { n: String(p.areaN || ""), place: (currentIsland().name || "") });
    return t("areaAvgGuide", { place: (currentIsland().name || "") });
  }

  /* v92.3: one shared collator; same order as String#localeCompare() with no arguments, much cheaper
     when sorting 500+ bars (many no-price bars tie on the area average and fall back to the name). */
  let nameCollator = null;
  function nameCmp(a, b) {
    if (!nameCollator) { try { nameCollator = new Intl.Collator(); } catch (e) { nameCollator = { compare: (x, y) => String(x).localeCompare(String(y)) }; } }
    return nameCollator.compare(a || "", b || "");
  }
  function preferredPrice(bar, drinkId, opts) {
    if (isCafe(bar)) return null;
    const allowHappy = !!(opts && opts.allowHappy);
    const allowArea = (!opts || opts.allowArea !== false) && drinkId !== "zero";
    const slot = activeHappySlot(bar);
    const now = nowParts();
    const memoKey = bar && bar.id ? (bar.id + "\0" + drinkId + "\0" + (allowHappy ? "1" : "0") + (allowArea ? "1" : "0") + "\0" + now.hhmm + "\0" + (slot ? slot.start : "")) : null;
    if (priceMemo && memoKey && priceMemo.has(memoKey)) return priceMemo.get(memoKey);
    const pref = (state.data.drinks.find((d) => d.id === drinkId) || {}).preferredSizes || [];
    const list = visiblePrices(bar).filter((p) => p.drinkType === drinkId && !isFaded(p) && !p.areaAverage && (!p.happyHour || (allowHappy && slot && priceMatchesHappySlot(p, slot))));
    let result = null;
    if (list.length) {
      list.sort((a, b) => sizeRank(a.size, pref) - sizeRank(b.size, pref) || a.price - b.price);
      result = list[0];
    } else if (allowHappy && slot) {
      const happyOnly = visiblePrices(bar).filter((p) => p.drinkType === drinkId && !isFaded(p) && !p.areaAverage && p.happyHour && priceMatchesHappySlot(p, slot));
      if (happyOnly.length) {
        // If the only prices are happy-hour, still return the best but flag it
        happyOnly.sort((a, b) => sizeRank(a.size, pref) - sizeRank(b.size, pref) || a.price - b.price);
        result = happyOnly[0];
      } else if (allowArea) {
        result = asAreaPrice(areaAverageFor(bar, drinkId), drinkId);
      }
    } else if (allowArea) {
      result = asAreaPrice(areaAverageFor(bar, drinkId), drinkId);
    }
    if (priceMemo && memoKey) priceMemo.set(memoKey, result);
    return result;
  }
  function sizeRank(size, pref) {
    const i = pref.indexOf(size);
    return i === -1 ? 50 : i;
  }
  function sizeLabel(size) { return t("size" + size.charAt(0).toUpperCase() + size.slice(1)) || size; }

  const LIST_DRINK_FALLBACK = ["lager", "cider", "guinness", "craft", "wine", "cocktails", "shots"];
  const LARGEST_SIZE_ORDER = ["jarra", "large", "pint", "bottle", "serving", "glass", "small", "cana", "single", "double", "shot"];

  function isAllDrinkView() {
    return !state.drink || state.drink === "all";
  }
  function largestSizeRank(size) {
    const i = LARGEST_SIZE_ORDER.indexOf(size);
    return i === -1 ? 80 : i;
  }
  function listDrinkLabel(p) {
    if (!p) return "";
    const typed = p.drinkType ? t(p.drinkType) : "";
    if (typed && typed !== p.drinkType) return typed;
    if (p.drinkType === "soft") return t("softDrinks");
    return p.drink || p.drinkType || "";
  }
  function ownTypePrices(bar, drinkType, opts) {
    const includeFaded = !!(opts && opts.includeFaded);
    const includeInactiveHappy = !!(opts && opts.includeInactiveHappy);
    const slot = activeHappySlot(bar);
    return visiblePrices(bar).filter((p) => {
      if (!p || p.price == null || p.areaAverage) return false;
      if (drinkType && p.drinkType !== drinkType) return false;
      if (!includeFaded && isFaded(p)) return false;
      if (p.happyHour) {
        if (slot && priceMatchesHappySlot(p, slot)) return true;
        return !!includeInactiveHappy;
      }
      return true;
    });
  }
  function pickLagerOwnPrice(bar, opts) {
    const list = ownTypePrices(bar, "lager", opts);
    if (!list.length) return null;
    const pints = list.filter((p) => p.size === "pint");
    const use = pints.length ? pints.slice() : list.slice();
    use.sort((a, b) => {
      if (!pints.length) {
        const rs = largestSizeRank(a.size) - largestSizeRank(b.size);
        if (rs) return rs;
      }
      return a.price - b.price;
    });
    return use[0];
  }
  function pickOwnDrinkPrice(bar, drinkType, opts) {
    if (drinkType === "lager") return pickLagerOwnPrice(bar, opts);
    const pref = ((state.data.drinks || []).find((d) => d.id === drinkType) || {}).preferredSizes || [];
    const list = ownTypePrices(bar, drinkType, opts);
    if (!list.length) return null;
    list.sort((a, b) => sizeRank(a.size, pref) - sizeRank(b.size, pref) || a.price - b.price);
    return list[0];
  }
  function pickFallbackOther(bar, opts) {
    const skip = new Set(LIST_DRINK_FALLBACK);
    const list = ownTypePrices(bar, null, opts).filter((p) => !skip.has(p.drinkType));
    if (!list.length) return null;
    list.sort((a, b) => a.price - b.price);
    return list[0];
  }
  function pickOwnListPrice(bar, opts) {
    for (let i = 0; i < LIST_DRINK_FALLBACK.length; i++) {
      const typ = LIST_DRINK_FALLBACK[i];
      const p = pickOwnDrinkPrice(bar, typ, opts);
      if (p) return { price: p, kind: typ === "lager" ? "lager" : "fallback" };
    }
    const other = pickFallbackOther(bar, opts);
    if (other) return { price: other, kind: "fallback" };
    return null;
  }
  function barHasOwnPrices(bar) {
    return visiblePrices(bar).some((p) => p && p.price != null && !p.areaAverage);
  }
  // Default / "All" chip: the bar's own lager (pint, else largest size), then cider,
  // Guinness, craft, wine, cocktails, shots, other. Never a blank slot if the bar has prices.
  // A specific drink chip keeps preferredPrice() (area averages and current hide/no-price behaviour).
  function listPrice(bar) {
    if (isCafe(bar)) return null;
    const n = nowParts();
    const box = memo("listPrice", state.drink + "|" + currentIslandId() + "|" + n.day + " " + n.hhmm, () => new Map());
    if (box.has(bar.id) && box.get(bar.id).bar === bar) return box.get(bar.id).value;
    const value = listPriceRaw(bar);
    box.set(bar.id, { bar, value });
    return value;
  }
  function listPriceRaw(bar) {
    if (!isAllDrinkView()) {
      const p = preferredPrice(bar, state.drink, { allowHappy: true });
      if (!p) return null;
      const kind = p.areaAverage ? "area" : (p.drinkType === "lager" ? "lager" : "filter");
      return { price: p, kind };
    }
    const own = pickOwnListPrice(bar, {})
      || pickOwnListPrice(bar, { includeFaded: true })
      || pickOwnListPrice(bar, { includeFaded: true, includeInactiveHappy: true });
    if (own) return own;
    const avg = asAreaPrice(areaAverageFor(bar, "lager"), "lager");
    return avg ? { price: avg, kind: "area" } : null;
  }
  // Own price that the list/popup/top/map would actually show (All fallback or the selected drink).
  // Area averages are not the bar's own price, so "No price yet" can still appear.
  function displayedOwnListPrice(bar) {
    const p = (listPrice(bar) || {}).price;
    if (!p || p.price == null || p.areaAverage) return null;
    return p;
  }
  /* Cheapest-first (Liam): venues with an own attached price for the selected
     drink first, cheapest to dearest; venues with no own price after them.
     Area averages do not count as a venue price. Stay-near remains distance order. */
  function inCoffeeSortContext() {
    try {
      const path = parseRoute().path;
      if (path === "cafes") return true;
      if (path === "map" && mapTypeId() === "cafes") return true;
    } catch (e) { /* route not ready */ }
    return false;
  }
  function ownSortPrice(bar) {
    if (!bar) return null;
    if (inCoffeeSortContext()) {
      const typeId = (parseRoute().path === "cafes") ? coffeeDrinkId() : "all";
      const rows = cafeMenuPrices(bar).filter((p) => {
        if (!typeId || typeId === "all") return true;
        const typOf = coffeeTypeOfPrice(p);
        return typOf && typOf.id === typeId;
      }).map((p) => Number(p.price)).filter(Number.isFinite);
      return rows.length ? Math.min.apply(null, rows) : null;
    }
    const p = displayedOwnListPrice(bar);
    if (!p || p.price == null) return null;
    const n = Number(p.price);
    return Number.isFinite(n) ? n : null;
  }
  function compareCheapestFirst(a, b) {
    const pa = ownSortPrice(a), pb = ownSortPrice(b);
    if (pa != null && pb != null && pa !== pb) return pa - pb;
    if (pa != null && pb == null) return -1;
    if (pa == null && pb != null) return 1;
    return nameCmp(a.name, b.name);
  }
  function sortVenuesCheapestFirst(list) {
    return (list || []).slice().sort(compareCheapestFirst);
  }

  function effectiveHappyHour(bar) {
    const pending = hhEdits().filter((e) => e.barId === bar.id && e.status === "pending");
    const lockedHh = PLStore.lockedHappyHour(bar.id);
    if (lockedHh) return lockedHh;
    if (isLocked(bar)) return bar.happyHour || null;
    if (bar.verified && bar.happyHour && bar.happyHour.status === "published") return bar.happyHour;
    // Venue-published times take priority over pending user edits (same spirit as verified)
    if (bar.happyHour && bar.happyHour.status === "published" && bar.happyHour.source === "venue-website") {
      return bar.happyHour;
    }
    if (pending.length) return pending[pending.length - 1];
    return bar.happyHour || null;
  }
  function asHhSlot(row) {
    if (!row) return null;
    if (row.start) return row;
    if (row.hhStart) return { start: row.hhStart, end: row.hhEnd, untilClose: row.untilClose, deal: row.deal, dealEs: row.dealEs, days: row.days };
    return row;
  }
  function hhSlots(hh) {
    if (!hh) return [];
    if (Array.isArray(hh.slots) && hh.slots.length) return hh.slots.map(asHhSlot).filter(Boolean);
    if (hh.start) return [hh];
    return [];
  }
  function slotEndsAtClose(slot) {
    if (!slot) return false;
    if (slot.untilClose) return true;
    const end = String(slot.end || "").toLowerCase();
    return end === "close" || end === "until close" || end === "cierre" || end === "hasta el cierre";
  }
  function formatSlotEnd(slot) {
    if (slotEndsAtClose(slot)) return t("untilClose");
    return (slot && slot.end) || "";
  }
  function formatSlotRange(slot) {
    const s = asHhSlot(slot);
    if (!s || !s.start) return "";
    return s.start + "–" + formatSlotEnd(s);
  }
  function slotIsActive(slot, now, days) {
    const s = asHhSlot(slot);
    if (!s || !s.start) return false;
    const daysToUse = (s.days && s.days.length) ? s.days : days;
    if (Array.isArray(daysToUse) && daysToUse.length && !daysToUse.includes(now.day)) return false;
    if (slotEndsAtClose(s)) return now.hhmm >= s.start;
    if (!s.end) return false;
    if (s.start <= s.end) return now.hhmm >= s.start && now.hhmm < s.end;
    return now.hhmm >= s.start || now.hhmm < s.end;
  }
  /* v93.1: "Happy hour now" with nothing on -> the next few upcoming happy hours in the same
     filters/town (next 7 days, Canary time), else a friendly line + Add it. */
  function upcomingHappyHours(limit) {
    const was = state.happyNow;
    state.happyNow = false;
    let pool;
    try { pool = filteredBars(); } finally { state.happyNow = was; }
    const now = nowParts();
    const rows = [];
    (pool || []).forEach((bar) => {
      if (isCafe(bar)) return;
      const hh = effectiveHappyHour(bar);
      if (!hh || hh.status === "pending") return;
      let best = null;
      hhSlots(hh).forEach((sl) => {
        const s0 = asHhSlot(sl);
        if (!s0 || !/^\d{2}:\d{2}$/.test(s0.start || "")) return;
        const days = (s0.days && s0.days.length) ? s0.days : ((hh.days && hh.days.length) ? hh.days : [0, 1, 2, 3, 4, 5, 6]);
        for (let off = 0; off < 7; off++) {
          const d = (now.day + off) % 7;
          if (days.indexOf(d) < 0) continue;
          if (off === 0 && s0.start <= now.hhmm) continue;
          const key = off * 10000 + parseInt(s0.start.replace(":", ""), 10);
          if (!best || key < best.key) best = { key, off, day: d, start: s0.start };
          break;
        }
      });
      if (best) rows.push(Object.assign({ bar }, best));
    });
    rows.sort((a, b) => a.key - b.key || nameCmp(a.bar.name, b.bar.name));
    return rows.slice(0, limit || 5);
  }
  function happyNextHtml() {
    const rows = upcomingHappyHours(5);
    if (!rows.length) {
      return `<div class="empty hh-next-empty"><p>${esc(t("hhNextNone"))}</p><p><a class="btn btn-sun btn-sm" href="#/add">${esc(t("hhNextAdd"))}</a></p></div>`;
    }
    const names = t("hhNextDays").split("|");
    return `<div class="card hh-next"><p class="hh-next-title"><strong>${esc(t("hhNextTitle"))}</strong></p><ul class="hh-next-list">${rows.map((r) => {
      const town = townById(r.bar.townId);
      const when = r.off === 0 ? t("hhNextToday") : (names[r.day] || "");
      return `<li><a href="#/bar/${encodeURIComponent(r.bar.id)}"><strong>${esc(r.bar.name)}</strong></a><span class="bar-meta"> · ${esc(town ? barTownLabel(r.bar) : "")} · ${esc(r.start)} ${esc(when)}</span></li>`;
    }).join("")}</ul></div>`;
  }
  function isHappyNow(bar) {
    return !!activeHappySlot(bar);
  }
  function activeHappySlot(bar) {
    const now = nowParts();
    const box = memo("hhSlot", now.day + " " + now.hhmm, () => new Map());
    const k = bar && bar.id;
    if (k && box.has(k) && box.get(k).bar === bar) return box.get(k).slot;
    const hh = effectiveHappyHour(bar);
    const slot = hh ? (hhSlots(hh).find((s) => slotIsActive(s, now, hh.days)) || null) : null;
    if (k) box.set(k, { bar, slot });
    return slot;
  }
  function priceMatchesHappySlot(p, slot) {
    if (!p || !p.happyHour || !slot) return false;
    if (p.hhStart) return p.hhStart === slot.start;
    return true;
  }
  function slotDealText(slot, hh) {
    const row = slot || hh;
    if (!row) return "";
    if (state.lang === "es" && row.dealEs) return row.dealEs;
    return row.deal || (hh && state.lang === "es" && hh.dealEs ? hh.dealEs : (hh && hh.deal) || "");
  }
  function happyHourPopupLine(hh, hhNow) {
    const slots = hhSlots(hh);
    const times = slots.map((s) => {
      const range = formatSlotRange(s);
      const deal = s.deal || s.dealEs ? slotDealText(s) : "";
      return deal ? range + " " + deal : range;
    }).join("; ");
    const anySlotDeal = slots.some((s) => s.deal || s.dealEs);
    const extra = !anySlotDeal && (hh.deal || hh.dealEs) ? " · " + slotDealText(null, hh) : "";
    return t("happyHour") + ": " + times + extra + (hhNow ? " · " + t("happyHourNow") : "");
  }

  /* v92.3: memoised per render pass and filter state (it was rebuilt ~10 times per home render). */
  function filteredBars() {
    return memo("filteredBars", homeFilterStamp(), filteredBarsRaw);
  }
  function filteredBarsRaw() {
    let base = listedBars();
    if (state.coffee) {
      if (!Array.isArray(state.cafes)) loadCafes().then(() => render());
      base = base.filter((b) => !!b.servesCoffee).concat(cafeList());
    }
    return base.filter((bar) => {
      if (state.townId === "other") {
        const town = townById(bar.townId);
        if (!town || town.group !== "other") return false;
      } else if (state.townId !== "all" && state.townId !== islandAllId() && bar.townId !== state.townId) return false;
      if (!venueOnCurrentIsland(bar)) return false;
      if (state.pubType === "restaurant") { if (!isRestaurant(bar)) return false; }
      else if (state.pubType !== "all" && !(bar.tags || []).includes(state.pubType)) return false;
      if (state.atmosphere !== "all" && !PLStore.hasTag(bar.id, state.atmosphere)) return false;
      for (let i = 0; i < state.vtags.length; i++) { if (!hasVenueTag(bar, state.vtags[i], true)) return false; }
      for (let i = 0; i < state.access.length; i++) { if (!accessMatches(bar, state.access[i])) return false; }
      if (state.happyNow && !isHappyNow(bar)) return false;
      if (state.foodFilter && state.foodFilter !== "all") {
        const info = foodInfo(bar);
        if (info.serves !== "yes") return false;
        if (state.foodFilter !== "yes" && info.types.indexOf(state.foodFilter) < 0) return false;
      }
      if (!payMatches(bar)) return false;
      if (state.searchFilter) {
        const q = foldText(state.searchFilter);
        if (!q) return true;
        const town = townById(bar.townId);
        const hay = foldText([bar.name, bar.address, town && town.name, town && town.nameEs, barTownLabel(bar)].filter(Boolean).join(" "));
        if (!hay.includes(q)) return false;
      }
      if (state.drink === "zero" && !hasZeroAlcohol(bar)) return false;
      return true;
    });
  }

  function homeFilterStamp() {
    const n = nowParts();
    return [currentIslandId(), state.townId, state.pubType, state.atmosphere, state.foodFilter || "all", state.payFilter || "all", state.access.join(",") + "|" + state.vtags.join(","), state.searchFilter || "", state.happyNow ? "1" : "0", state.drink || "all", n.day, n.hhmm, state.coffee ? "c" + cafeList().length : ""].join("|");
  }
  function localAverage(drinkId) {
    return memo("localAvg:" + drinkId, homeFilterStamp(), () => localAverageRaw(drinkId));
  }
  function localAverageRaw(drinkId) {
    const values = [];
    const size = drinkPreferredSize(drinkId);
    filteredBars().forEach((bar) => {
      if (isRestaurant(bar) || isCafe(bar)) return; // v92: averages are bars only (v93: never cafés)
      if (!visiblePrices(bar).some((pr) => pr && pr.drinkType === drinkId)) return;
      const p = preferredPrice(bar, drinkId, { allowHappy: false, allowArea: false });
      // Only the preferred size — never treat an unlabelled serving as a pint average.
      if (p && !p.happyHour && !p.areaAverage && p.size === size) values.push(p);
    });
    if (values.length < AREA_MIN_ISLAND) return null;
    const avg = values.reduce((a, b) => a + Number(b.price), 0) / values.length;
    const dates = values.map((p) => (p.source && (p.source.accessed || p.source.published)) || p.updatedAt || "").filter(Boolean).sort();
    return { avg, n: values.length, latest: dates.length ? dates[dates.length - 1] : "" };
  }
  function islandAverage(drinkId) {
    const av = (state.data && state.data.averages) || {};
    const island = av[currentIslandId()] || av.oahu || av.hawaii || av.lanzarote || {};
    if (!drinkId) return null;
    return island[drinkId] || null;
  }
  function islandAverageForSize(drinkId, size) {
    if (!drinkId || !size) return null;
    // Pint of lager uses the same official island figure as the home gauge.
    if (drinkId === "lager" && size === "pint") {
      const cat = islandAverage("lager") || catalogAreaAverage("lager");
      if (cat && (cat.currency === "USD" || cat.currency === "EUR" || cat.currency == null) && cat.price != null) {
        const latest = (cat.source && (cat.source.accessed || cat.source.published)) || "";
        return { price: Number(cat.price), n: cat.n || null, currency: ((window.PH && window.PH.currency) || "USD"), size: "pint", kind: "catalog", latest, source: cat.source };
      }
    }
    const values = [];
    listedBars().forEach((bar) => {
      if (isRestaurant(bar) || isCafe(bar)) return; // v92: averages are bars only (v93: never cafés)
      const list = visiblePrices(bar).filter((pr) =>
        pr && pr.drinkType === drinkId && pr.size === size && pr.price != null
        && !pr.happyHour && !pr.areaAverage && !isFaded(pr)
      );
      if (!list.length) return;
      const cheapest = Math.min.apply(null, list.map((pr) => Number(pr.price)));
      if (Number.isFinite(cheapest)) {
        const dates = list.map((pr) => (pr.source && (pr.source.accessed || pr.source.published)) || pr.updatedAt || "").filter(Boolean);
        values.push({ price: cheapest, latest: dates.sort().pop() || "" });
      }
    });
    if (values.length) {
      const dates = values.map((v) => v.latest).filter(Boolean).sort();
      return { price: meanPrice(values.map((v) => v.price)), n: values.length, currency: ((window.PH && window.PH.currency) || "USD"), size, kind: "island", latest: dates.length ? dates[dates.length - 1] : "" };
    }
    return null;
  }
  function barOwnPrice(bar, drinkId) {
    if (!bar || !drinkId) return null;
    return preferredPrice(bar, drinkId, { allowHappy: true, allowArea: false });
  }
  function barPricedDrinks(bar) {
    const seen = [];
    const have = new Set();
    visiblePrices(bar).forEach((pr) => {
      if (!pr || pr.areaAverage || isFaded(pr) || pr.price == null || !pr.drinkType) return;
      if (have.has(pr.drinkType)) return;
      have.add(pr.drinkType);
      seen.push(pr.drinkType);
    });
    const order = (state.data.drinks || []).map((d) => d.id);
    seen.sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return seen;
  }

  function rateOk(kind) {
    const day = todayStamp();
    const rate = loadJSON(STORAGE.rate, {});
    if (rate.day !== day) { rate.day = day; rate.adds = 0; rate.feedback = 0; rate.contact = 0; }
    if (kind === "feedback" && (rate.feedback || 0) >= FEEDBACK_LIMIT) return false;
    if (kind === "contact" && (rate.contact || 0) >= FEEDBACK_LIMIT) return false;
    return true;
  }
  function bumpRate(kind) {
    const day = todayStamp();
    const rate = loadJSON(STORAGE.rate, {});
    if (rate.day !== day) { rate.day = day; rate.adds = 0; rate.feedback = 0; rate.contact = 0; }
    if (kind === "add") rate.adds = (rate.adds || 0) + 1;
    if (kind === "feedback") rate.feedback = (rate.feedback || 0) + 1;
    if (kind === "contact") rate.contact = (rate.contact || 0) + 1;
    saveJSON(STORAGE.rate, rate);
  }

  /* ---------- router ---------- */
  function parseRoute() {
    const rawHash = (location.hash || "#/").replace(/^#/, "") || "/";
    const qAt = rawHash.indexOf("?");
    const raw = qAt >= 0 ? rawHash.slice(0, qAt) : rawHash;
    const query = {};
    if (qAt >= 0) {
      rawHash.slice(qAt + 1).split("&").forEach((part) => {
        if (!part) return;
        const eq = part.indexOf("=");
        const k = decodeURIComponent(eq >= 0 ? part.slice(0, eq) : part);
        const v = decodeURIComponent(eq >= 0 ? part.slice(eq + 1) : "");
        if (k) query[k] = v;
      });
    }
    const parts = raw.split("/").filter(Boolean);
    /* Journey is disabled on the live site until Hawaii quests exist.
       #/journey, #/fun and #/nightout must not open Lanzarote leftover quests. */
    if (parts[0] === "fun" || parts[0] === "journey" || parts[0] === "nightout") {
      if (!(window.PH && window.PH.journeyEnabled)) { parts[0] = ""; }
      else if (parts[0] === "fun" || parts[0] === "journey") { parts[0] = "nightout"; }
      try { history.replaceState(null, "", "#/" + parts.join("/")); } catch (e) { /* ignore */ }
    }
    return { path: parts[0] || "home", id: parts[1], extra: parts[2], extra2: parts[3], query };
  }
  function go(path) {
    const hash = path.startsWith("#") ? path : "#/" + path.replace(/^\/+/, "");
    if (location.hash === hash) render();
    else location.hash = hash;
  }
  window.addEventListener("hashchange", render);
  document.addEventListener("click", (ev) => {
    const n = ev.target && ev.target.closest && ev.target.closest("[data-add-bar]");
    if (!n) return;
    ev.preventDefault();
    ev.stopPropagation();
    go("#/add/" + encodeURIComponent(n.getAttribute("data-add-bar") || ""));
  }, true);
  /* v91.5: the Home tab always means the normal home list (not the saved
     "Where I'm staying" view). Runs before the hash changes, so it also works
     when Home is tapped while already on Home. */
  document.addEventListener("click", (ev) => {
    const a = ev.target && ev.target.closest && ev.target.closest("nav.nav a[href='#/'], a.brand[href='#/']");
    if (!a) return;
    const wasStay = state.stayView || state.stayOpen;
    state.stayPickForEvents = false;
    state.stayView = false;
    state.stayOpen = false;
    state.stayQ = "";
    state.stayShowMore = false;
    const r = parseRoute();
    if (wasStay && (r.path === "home" || !r.path)) {
      ev.preventDefault();
      if (location.hash && location.hash !== "#/") location.hash = "#/";
      else render();
      const body = document.querySelector(".screen-body");
      pageScrollTop(0);
    }
  }, true);

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2400);
  }

  let homeRefreshing = false;
  function setHomeRefreshing(on) {
    homeRefreshing = !!on;
    const btn = document.getElementById("home-refresh");
    if (btn) btn.classList.toggle("is-refreshing", homeRefreshing);
  }
  function tryActivateWaitingSW() {
    if (!("serviceWorker" in navigator)) return Promise.resolve(false);
    return navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return false;
      const take = (worker) => {
        if (!worker) return false;
        try {
          sessionStorage.setItem("pinthawaii.swRefresh", "1");
          sessionStorage.setItem("pinthawaii.refreshToast", "1");
        } catch (err) { /* ignore */ }
        worker.postMessage({ type: "SKIP_WAITING" });
        return true;
      };
      return reg.update().catch(() => {}).then(() => {
        if (reg.waiting) return take(reg.waiting);
        if (reg.installing) {
          return new Promise((resolve) => {
            const w = reg.installing;
            const stop = setTimeout(() => resolve(false), 3500);
            w.addEventListener("statechange", () => {
              if (w.state === "installed") { clearTimeout(stop); resolve(take(w)); }
              else if (w.state === "activated" || w.state === "redundant") { clearTimeout(stop); resolve(false); }
            });
          });
        }
        return false;
      });
    }).catch(() => false);
  }
  function refreshHome() {
    if (homeRefreshing) return;
    setHomeRefreshing(true);
    tryActivateWaitingSW().then((updating) => {
      if (updating) return; // page will reload when the new worker takes over
      const dataReq = fetch(DATA_JSON, { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("data"))))
        .then((data) => { if (!data || !data.bars) throw new Error("data"); return data; });
      const storeReq = (window.PLStore && typeof PLStore.refresh === "function")
        ? PLStore.refresh(true).then((ok) => !!ok, () => false)
        : Promise.resolve(false);
      const eventsReq = loadEvents(true).then((items) => !!(items && !state.eventsCache.error), () => false);
      return Promise.all([dataReq.catch(() => null), storeReq, eventsReq]).then(([data, storeOk, evOk]) => {
        if (!data && !storeOk) throw new Error("refresh");
        if (data) state.data = scrubNotes(data, 0);
        pricesOfMemo = null;
        state._homeList = null;
        render();
        toast(t("refreshDone"));
      });
    }).catch(() => {
      setHomeRefreshing(false);
      toast(t("refreshFail"));
    }).then(() => {
      if (!homeRefreshing) return;
      // if we re-rendered, bind will run and the flag should clear unless we are waiting for SW
      setHomeRefreshing(false);
      const btn = document.getElementById("home-refresh");
      if (btn) btn.classList.remove("is-refreshing");
    });
  }
  function bindHomeRefresh() {
    const btn = document.getElementById("home-refresh");
    if (!btn) return;
    btn.addEventListener("click", (ev) => { ev.preventDefault(); refreshHome(); });
  }

  /* ---------- chrome ---------- */

  let deferredInstallPrompt = null;
  let androidInstallAutoTried = false;
  let installInstalled = false;
  let installSheetOpen = false;

  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (err) { /* ignore */ }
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
    if (window.PLAndroidTester) return PLAndroidTester.isAndroidDevice();
    return /Android/i.test(navigator.userAgent || "");
  }
  function isAndroidInAppBrowser() {
    if (window.PLAndroidTester) return PLAndroidTester.isAndroidInAppBrowser();
    const ua = navigator.userAgent || "";
    if (!/Android/i.test(ua)) return false;
    if (/FBAN|FBAV|FB_IAB|FB4A|FBBV|FB_FW|FBIOS/i.test(ua)) return true;
    if (/Instagram/i.test(ua)) return true;
    if (/Messenger/i.test(ua)) return true;
    if (/; wv\)/i.test(ua) || /\bwv\b/i.test(ua)) return true;
    if (/WebView/i.test(ua)) return true;
    return false;
  }
  function androidTesterUrl() {
    return "/android/";
  }
  function androidInstallHomeUrl() {
    return "https://pinthawaii.com/android/";
  }
  function androidChromeIntentUrl() {
    const url = androidInstallHomeUrl();
    let hostPath = "pinthawaii.com/android/";
    try {
      const parsed = new URL(url);
      hostPath = parsed.host + parsed.pathname + parsed.search;
    } catch (err) { /* keep default */ }
    return "intent://" + hostPath + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
  }
  function openInAndroidChrome() {
    window.location.href = androidChromeIntentUrl();
  }
  function tryOpenAndroidChrome(onStay) {
    let left = false;
    const mark = () => { left = true; };
    try {
      document.addEventListener("visibilitychange", () => { if (document.hidden) mark(); });
      window.addEventListener("pagehide", mark);
      window.addEventListener("blur", mark);
    } catch (err) { /* ignore */ }
    try {
      window.location.href = androidChromeIntentUrl();
    } catch (err) {
      if (typeof onStay === "function") onStay();
      return;
    }
    window.setTimeout(() => {
      let hidden = false;
      try { hidden = !!document.hidden; } catch (err) { hidden = false; }
      if (!left && !hidden && typeof onStay === "function") onStay();
    }, 1400);
  }
  function wantsAndroidInstallOnLoad() {
    try { return new URLSearchParams(location.search).get("install") === "android"; }
    catch (err) { return false; }
  }
  function copyAndroidInstallLink() {
    const url = androidInstallHomeUrl();
    const done = () => { try { toast(t("installIosLinkCopied")); } catch (err) { /* ignore */ } };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => copyPintlanzaLinkFallback(url, done));
    } else {
      copyPintlanzaLinkFallback(url, done);
    }
  }
  function maybeAutoAndroidInstall() {
    if (androidInstallAutoTried) return;
    if (!wantsAndroidInstallOnLoad()) return;
    if (isIosDevice()) return;
    androidInstallAutoTried = true;
    window.location.replace(androidTesterUrl());
  }
  const APP_STORE_URL = "#"; // TODO: no store listing yet. Do not use PintLanza app IDs.
  function openAppStore() {
    window.location.href = APP_STORE_URL;
  }
  function pingAppButtonTap(button) {
    if (window.PLAndroidTester && typeof PLAndroidTester.pingButtonTap === "function") {
      PLAndroidTester.pingButtonTap(button, state.lang);
      return;
    }
    try {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const k = (STORAGE.appButtonTap || "pinthawaii.appButtonTap") + "." + button + "." + day;
      if (localStorage.getItem(k) === "1") return;
      localStorage.setItem(k, "1");
    } catch (err) { /* ignore */ }
    const body = JSON.stringify({ type: "button_tap", button: button, lang: state.lang === "es" ? "es" : "en", rid: "" });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/app-event.php", new Blob([body], { type: "application/json" }));
      else fetch("/api/app-event.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, credentials: "omit", cache: "no-store", keepalive: true }).catch(() => {});
    } catch (err) { /* ignore */ }
  }
  function maybeCountNativeAppVisit() {
    let platform = "";
    let source = "";
    try {
      if (IOS_APP || /[?&]app=ios(?:&|$)/.test(location.search) || (sessionStorage.getItem("pl_app_ios") === "1")) {
        platform = "ios";
        source = "app_ios_query";
      }
    } catch (err) { /* ignore */ }
    if (!platform) {
      try {
        if (String(document.referrer || "").indexOf("android-app://com.pinthawaii.app") === 0) {
          platform = "android";
          source = "play_referrer";
        }
      } catch (err) { /* ignore */ }
    }
    if (!platform) return;
    if (window.PLAndroidTester && typeof PLAndroidTester.pingWebviewVisit === "function") {
      PLAndroidTester.pingWebviewVisit(platform, source);
      return;
    }
    try {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const k = (STORAGE.appWebviewVisit || "pinthawaii.appWebviewVisit") + "." + platform + "." + day;
      if (localStorage.getItem(k) === "1") return;
      localStorage.setItem(k, "1");
    } catch (err) { /* ignore */ }
    const body = JSON.stringify({ type: "webview_visit", platform: platform, source: source, rid: "" });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/app-event.php", new Blob([body], { type: "application/json" }));
      else fetch("/api/app-event.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, credentials: "omit", cache: "no-store", keepalive: true }).catch(() => {});
    } catch (err) { /* ignore */ }
  }
  function isPwaInstalled() {
    if (isStandaloneApp() || installInstalled) return Promise.resolve(true);
    if (!navigator.getInstalledRelatedApps) return Promise.resolve(false);
    return navigator.getInstalledRelatedApps().then(function (apps) {
      return Array.isArray(apps) && apps.length > 0;
    }).catch(function () { return false; });
  }
  function pinthawaiiHomeUrl() {
    return "https://pinthawaii.com/";
  }
  function copyPintlanzaLink() {
    const url = pinthawaiiHomeUrl();
    const done = () => { try { toast(t("installIosLinkCopied")); } catch (err) { /* ignore */ } };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => copyPintlanzaLinkFallback(url, done));
    } else {
      copyPintlanzaLinkFallback(url, done);
    }
  }
  function copyPintlanzaLinkFallback(url, done) {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.className = "install-copy-temp";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (err) { /* ignore */ }
    ta.remove();
  }
  function hideInstallChrome() {
    return isStandaloneApp() || installInstalled;
  }
  function installBannerDismissed() {
    try {
      const raw = localStorage.getItem(STORAGE.installBanner);
      if (!raw) return false;
      const ts = Number(raw);
      if (!ts) return false;
      return (Date.now() - ts) < INSTALL_BANNER_MS;
    } catch (err) { return false; }
  }
  function dismissInstallBanner() {
    try { localStorage.setItem(STORAGE.installBanner, String(Date.now())); }
    catch (err) { /* ignore */ }
    document.querySelectorAll("[data-install-foot]").forEach((el) => {
      el.setAttribute("hidden", "");
    });
  }
  function pingInstall(kind) {
    if (typeof fetch !== "function") return;
    if (kind !== "android" && kind !== "iphone" && kind !== "standalone") return;
    try {
      fetch("/api/install.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ kind: kind }),
        credentials: "omit",
        cache: "no-store",
        keepalive: true
      }).catch(() => {});
    } catch (err) { /* ignore: count is best-effort */ }
  }
  function maybeCountStandalone() {
    let fromPlay = false;
    try { fromPlay = String(document.referrer || "").indexOf("android-app://com.pinthawaii.app") === 0; } catch (err) { /* ignore */ }
    if (!fromPlay && !isStandaloneApp()) return;
    try {
      if (localStorage.getItem(STORAGE.standaloneCounted)) return;
      localStorage.setItem(STORAGE.standaloneCounted, "1");
    } catch (err) { return; }
    pingInstall(fromPlay ? "android" : "standalone");
  }
  function installIconSvg() {
    return `<svg class="install-app-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.5 1.75h-9A2.75 2.75 0 0 0 4.75 4.5v15a2.75 2.75 0 0 0 2.75 2.75h9a2.75 2.75 0 0 0 2.75-2.75v-15a2.75 2.75 0 0 0-2.75-2.75zm-9 1.5h9c.69 0 1.25.56 1.25 1.25V18.5H6.25V4.5c0-.69.56-1.25 1.25-1.25zM12 21.15a1.05 1.05 0 1 1 0-2.1 1.05 1.05 0 0 1 0 2.1z"/></svg>`;
  }
  function installShareSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2.4c.2 0 .4.08.53.22l4.1 4.1a.75.75 0 0 1-1.06 1.06L12.75 5.07V13.5a.75.75 0 0 1-1.5 0V5.07L8.43 7.78A.75.75 0 1 1 7.37 6.72l4.1-4.1A.75.75 0 0 1 12 2.4zM6.75 10.5h2.5a.75.75 0 0 1 0 1.5h-2.5c-.41 0-.75.34-.75.75v7c0 .41.34.75.75.75h10.5c.41 0 .75-.34.75-.75v-7c0-.41-.34-.75-.75-.75h-2.5a.75.75 0 0 1 0-1.5h2.5A2.25 2.25 0 0 1 20.25 12.75v7A2.25 2.25 0 0 1 18 22.25H6A2.25 2.25 0 0 1 3.75 19.75v-7A2.25 2.25 0 0 1 6 10.5h.75z"/></svg>`;
  }
  function installAddHomeSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 3.75A3.25 3.25 0 0 0 3.75 7v10A3.25 3.25 0 0 0 7 20.25h10A3.25 3.25 0 0 0 20.25 17V7A3.25 3.25 0 0 0 17 3.75H7zM5.25 7c0-.97.78-1.75 1.75-1.75h10c.97 0 1.75.78 1.75 1.75v10c0 .97-.78 1.75-1.75 1.75H7c-.97 0-1.75-.78-1.75-1.75V7zM12 7.75a.75.75 0 0 1 .75.75v2.75H15.5a.75.75 0 0 1 0 1.5h-2.75V15.5a.75.75 0 0 1-1.5 0v-2.75H8.5a.75.75 0 0 1 0-1.5h2.75V8.5A.75.75 0 0 1 12 7.75z"/></svg>`;
  }
  function installArrowDownSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3.25a.75.75 0 0 1 .75.75v12.19l4.22-4.22a.75.75 0 1 1 1.06 1.06l-5.5 5.5a.75.75 0 0 1-1.06 0l-5.5-5.5a.75.75 0 0 1 1.06-1.06l4.22 4.22V4A.75.75 0 0 1 12 3.25z"/></svg>`;
  }
  function installArrowUpSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 20.75a.75.75 0 0 1-.75-.75V7.81L7.03 12.03a.75.75 0 1 1-1.06-1.06l5.5-5.5a.75.75 0 0 1 1.06 0l5.5 5.5a.75.75 0 1 1-1.06 1.06L12.75 7.81V20a.75.75 0 0 1-.75.75z"/></svg>`;
  }
  function installHeaderButton() {
    if (hideInstallChrome()) return "";
    if (isIosDevice()) {
      return `<a class="install-app-btn" data-install-app href="${esc(APP_STORE_URL)}" target="_blank" rel="noopener" aria-label="${esc(t("installAppStoreAria"))}">${installIconSvg()}<span>${esc(t("installApp"))}</span></a>`;
    }
    if (isAndroidDevice()) {
      return `<a class="install-app-btn" data-install-app href="${esc(androidTesterUrl())}" aria-label="${esc(t("installAppAria"))}">${installIconSvg()}<span>${esc(t("installApp"))}</span></a>`;
    }
    return `<button type="button" class="install-app-btn" data-install-app aria-label="${esc(t("installAndroidAppAria"))}">${installIconSvg()}<span>${esc(t("installAndroidApp"))}</span></button>`;
  }
  function installBannerHtml() {
    if (hideInstallChrome()) return "";
    if (isIosDevice()) {
      return `<div class="install-banner" data-install-banner>
      <a class="install-banner-cta" data-install-app href="${esc(APP_STORE_URL)}" target="_blank" rel="noopener" aria-label="${esc(t("installAppStoreAria"))}"><img class="install-banner-logo" src="/assets/logo.png" width="40" height="40" alt="" loading="lazy" decoding="async"><span>${esc(t("installBanner"))}</span></a>
    </div>`;
    }
    if (isAndroidDevice()) {
      return `<div class="install-banner" data-install-banner>
      <a class="install-banner-cta" data-install-app href="${esc(androidTesterUrl())}" aria-label="${esc(t("installAppAria"))}"><img class="install-banner-logo" src="/assets/logo.png" width="40" height="40" alt="" loading="lazy" decoding="async"><span>${esc(t("installBanner"))}</span></a>
    </div>`;
    }
    return `<div class="install-banner" data-install-banner>
      <button type="button" class="install-banner-cta" data-install-app aria-label="${esc(t("installAndroidAppAria"))}"><img class="install-banner-logo" src="/assets/logo.png" width="40" height="40" alt="" loading="lazy" decoding="async"><span>${esc(t("installAndroidApp"))}</span></button>
    </div>`;
  }
  function closeInstallSheet() {
    installSheetOpen = false;
    const root = document.getElementById("modal-root");
    if (root && root.querySelector(".install-sheet")) root.innerHTML = "";
  }
  function openInstallSheet(mode) {
    const root = document.getElementById("modal-root");
    if (!root) {
      try { toast(t(mode === "already" ? "installAlreadyBody" : "installFallbackBody")); } catch (err) { /* ignore */ }
      return;
    }
    installSheetOpen = true;
    const ios = mode === "ios";
    const already = mode === "already";
    const androidInApp = mode === "android-inapp";
    const androidOpening = mode === "android-opening";
    const android = mode === "android";
    let title = t("installDesktopTitle");
    if (ios) title = t("installIosTitle");
    else if (already) title = t("installAlreadyTitle");
    else if (androidInApp) title = t("installAndroidInAppTitle");
    else if (androidOpening) title = t("installAndroidOpeningTitle");
    else if (android) title = t("installAndroidApp");
    let body = `<p class="install-sheet-lead">${esc(t("installDesktopLead"))}</p>
        <div class="install-sheet-actions">
          <a class="btn btn-sun" data-install-store="ios" href="${esc(APP_STORE_URL)}" target="_blank" rel="noopener">${esc(t("installAppStore"))}</a>
        </div>
        <p class="install-sheet-note">${esc(t("installFallbackBody"))}</p>`;
    if (already) {
      body = `<p class="install-sheet-note">${esc(t("installAlreadyBody"))}</p>`;
    } else if (androidOpening) {
      body = `<p class="install-sheet-note">${esc(t("installAndroidOpeningBody"))}</p>`;
    } else if (androidInApp) {
      body = `<p class="install-sheet-note">${esc(t("installAndroidInAppBody"))}</p>
        <div class="install-sheet-actions">
          <a class="btn btn-sun" id="install-open-chrome" href="${esc(androidChromeIntentUrl())}">${esc(t("installAndroidOpenChrome"))}</a>
          <button type="button" class="install-copy-btn" id="install-copy-link">${esc(t("installIosCopyLink"))}</button>
        </div>
        <p class="install-sheet-tip">${esc(t("installAndroidInAppTip"))}</p>`;
    } else if (android) {
      body = `<ol class="install-steps">
          <li><span class="install-step-num">1</span><span class="install-step-ico is-menu" aria-hidden="true">⋮</span><span class="install-step-body">${esc(t("installAndroidStep1"))}</span></li>
          <li><span class="install-step-num">2</span><span class="install-step-ico install-step-add" aria-hidden="true">+</span><span class="install-step-body">${esc(t("installAndroidStep2"))}</span></li>
          <li><span class="install-step-num">3</span><span class="install-step-ico is-check" aria-hidden="true">✓</span><span class="install-step-body">${esc(t("installAndroidStep3"))}</span></li>
        </ol>`;
    } else if (ios) {
      const kind = iosBrowserKind() || "safari";
      const inSafari = kind === "safari";
      const inSocial = kind === "facebook" || kind === "instagram";
      const ipad = isIpadDevice();
      const step1Text = inSafari
        ? (ipad ? t("installIosStep1Ipad") : t("installIosStep1"))
        : t("installIosOpenSafari");
      const step1Icon = inSafari
        ? `<span class="install-step-ico">${installShareSvg()}</span>`
        : `<span class="install-step-ico" aria-hidden="true">Safari</span>`;
      const step1Extra = (!inSafari && inSocial)
        ? `<span class="install-step-extra">${esc(t("installIosOpenInBrowser"))}</span>`
        : "";
      const step1Copy = inSafari ? "" : `<button type="button" class="install-copy-btn" id="install-copy-link">${esc(t("installIosCopyLink"))}</button>`;
      const pointer = inSafari
        ? (ipad
          ? `<div class="install-safari-point is-ipad" aria-hidden="true"><span class="install-safari-arrow">${installArrowUpSvg()}</span><span class="install-safari-share">${installShareSvg()}</span></div>`
          : `<div class="install-safari-point is-iphone" aria-hidden="true"><span class="install-safari-share">${installShareSvg()}</span><span class="install-safari-arrow">${installArrowDownSvg()}</span></div>`)
        : "";
      body = `<ol class="install-steps">
          <li><span class="install-step-num">1</span>${step1Icon}<span class="install-step-body"><span>${esc(step1Text)}</span>${step1Extra}${step1Copy}</span></li>
          <li><span class="install-step-num">2</span><span class="install-step-ico">${installAddHomeSvg()}</span><span class="install-step-body">${esc(t("installIosStep2"))}</span></li>
          <li><span class="install-step-num">3</span><span class="install-step-ico install-step-add">${esc(t("installIosAdd"))}</span><span class="install-step-body">${esc(t("installIosStep3"))}</span></li>
        </ol>
        <p class="install-ios-done">${esc(t("installIosDone"))}</p>
        ${pointer}`;
    }
    const wide = ios || android || androidInApp || androidOpening || already;
    root.innerHTML = `<div class="modal-backdrop${wide ? " install-sheet-backdrop" : ""}" id="install-sheet-backdrop">
      <div class="modal install-sheet" role="dialog" aria-modal="true" aria-labelledby="install-sheet-title">
        <div class="install-sheet-head">
          <h2 id="install-sheet-title">${esc(title)}</h2>
          <button type="button" class="feedback-close install-sheet-close" id="install-sheet-close" aria-label="${esc(t("close"))}">×</button>
        </div>
        ${body}
      </div>
    </div>`;
    const close = () => closeInstallSheet();
    const btn = document.getElementById("install-sheet-close");
    if (btn) btn.addEventListener("click", close);
    const backdrop = document.getElementById("install-sheet-backdrop");
    if (backdrop) backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    const copyBtn = document.getElementById("install-copy-link");
    if (copyBtn) copyBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (androidInApp || androidOpening) copyAndroidInstallLink();
      else copyPintlanzaLink();
    });
    const chromeBtn = document.getElementById("install-open-chrome");
    if (chromeBtn) chromeBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openInAndroidChrome(); });
    const storeIos = root.querySelector("[data-install-store='ios']");
    if (storeIos) storeIos.addEventListener("click", () => { pingAppButtonTap("ios_app_store"); });
  }
  function showAndroidOrFallbackSheet() {
    openInstallSheet(isAndroidDevice() && !isIosDevice() ? "android" : "fallback");
  }
  function tryNativeInstallPrompt() {
    const ev = deferredInstallPrompt;
    if (!ev || typeof ev.prompt !== "function") {
      deferredInstallPrompt = null;
      showAndroidOrFallbackSheet();
      return;
    }
    deferredInstallPrompt = null;
    Promise.resolve()
      .then(() => ev.prompt())
      .then(() => ev.userChoice)
      .catch(() => { showAndroidOrFallbackSheet(); });
  }
  function startAndroidInAppHandoff() {
    pingAppButtonTap("android_tester");
    window.location.href = androidTesterUrl();
  }
  function onInstallClick() {
    if (isIosDevice()) {
      pingAppButtonTap("ios_app_store");
      openAppStore();
      return;
    }
    if (isAndroidDevice()) {
      pingAppButtonTap("android_tester");
      window.location.href = androidTesterUrl();
      return;
    }
    if (isStandaloneApp() || installInstalled) {
      openInstallSheet("already");
      return;
    }
    const proceed = (installed) => {
      if (installed) {
        openInstallSheet("already");
        return;
      }
      if (deferredInstallPrompt) {
        tryNativeInstallPrompt();
        return;
      }
      showAndroidOrFallbackSheet();
    };
    isPwaInstalled().then(proceed).catch(() => proceed(false));
  }
  function refreshInstallUI() {
    const hideAll = hideInstallChrome();
    document.querySelectorAll("[data-install-app].install-app-btn").forEach((el) => {
      if (hideAll) el.setAttribute("hidden", "");
      else el.removeAttribute("hidden");
    });
    document.querySelectorAll("[data-install-banner]").forEach((el) => {
      if (hideAll) el.setAttribute("hidden", "");
      else el.removeAttribute("hidden");
    });
    const hideSecondary = hideAll || installBannerDismissed();
    document.querySelectorAll("[data-install-foot]").forEach((el) => {
      if (hideSecondary) el.setAttribute("hidden", "");
      else el.removeAttribute("hidden");
    });
    if (hideAll) closeInstallSheet();
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installInstalled = true;
    pingInstall("android");
    closeInstallSheet();
    refreshInstallUI();
  });

  function header(opts) {
    const back = opts && opts.back;
    return `<header class="app-header">
      ${back ? `<button class="back" data-go="${back}">← ${t("back")}</button>` : `
      <a class="brand" aria-label="PintHawaii" href="#/">
        <img src="/assets/logo.png" alt="" width="32" height="32" decoding="async">
        <span class="brand-text">
          <span class="brand-name">PintHawaii</span>
          <span class="brand-sub">${t("subtitle")}</span>
        </span>
      </a>`}
      <div class="header-actions">
        ${opts && opts.title ? `<span class="brand-name brand-name-sm">${opts.title}</span>` : ""}
        ${opts && opts.refresh ? `<button type="button" class="home-refresh-btn${homeRefreshing ? " is-refreshing" : ""}" id="home-refresh" aria-label="${esc(t("refresh"))}" title="${esc(t("refresh"))}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.07 11.26l-1.86-1.14A6 6 0 1 1 12 6c1.66 0 3.14.67 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg></button>` : ""}
        ${installHeaderButton()}
        <div class="lang-toggle" role="group" aria-label="Language">
          <button type="button" data-lang="en" class="${state.lang === "en" ? "on" : ""}">EN</button>
          <button type="button" data-lang="es" class="${state.lang === "es" ? "on" : ""}">ES</button>
        </div>
      </div>
    </header>`;
  }
  function footerKeySvg() {
    return `<svg class="footer-pill-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M14.5 7.75a4.75 4.75 0 1 0-4.18 4.71l-5.07 5.07a.75.75 0 0 0 1.06 1.06l1.22-1.22v1.38a.75.75 0 0 0 1.5 0v-1.38l.72-.72h1.38a.75.75 0 0 0 0-1.5h-1.38l1.47-1.47A4.75 4.75 0 0 0 14.5 7.75zm-6.5 0a2.75 2.75 0 1 1 5.5 0 2.75 2.75 0 0 1-5.5 0z"/></svg>`;
  }
  function ownerLoginLink(chip) {
    const cls = chip ? "feedback-chip footer-pill-login" : "footer-pill footer-pill-login";
    return `<a class="${cls}" href="/owner/" aria-label="${esc(t("ownerLoginAria"))}">${footerKeySvg()}<span>${esc(t("ownerLoginBtn"))}</span></a>`;
  }
  function feedbackBar(opts) {
    const collapsed = opts && opts.collapsed;
    const label = t("feedbackBar");
    if (collapsed) {
      return `<div class="footer-chips"><button type="button" class="feedback-chip" id="open-feedback" aria-haspopup="dialog">${esc(label)}</button></div>`;
    }
    return "";   // v95.1: no fixed strip above the nav any more; bindFeedback() adds a small link at the end of the page
  }
  function ownerSession() {
    try {
      const o = JSON.parse(localStorage.getItem("pinthawaii.owner") || "null");
      if (o && o.token && /^[a-f0-9]{32,128}$/i.test(String(o.token))) return o;
    } catch (e) { /* ignore */ }
    try {
      if (document.cookie.split(";").some((c) => c.trim().indexOf("pl_owner_ui=") === 0)) {
        return { token: "session", via: "cookie" };
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function nav(active, opts) {
    const item = (href, id, icon, label, cls) =>
      `<a href="${href}" class="${[active === id ? "active" : "", cls || ""].join(" ").trim()}"><span class="nav-ico">${icon}</span><span class="nav-label">${label}</span></a>`;
    const mybar = IOS_APP ? "" : ownerSession()
      ? item("/owner/", "mybar", "🏪", t("navMyBar"))
      : `<button type="button" class="${active === "mybar" ? "active" : ""}" id="open-my-bar" aria-haspopup="dialog" aria-label="${t("navMyBar")}"><span class="nav-ico">🏪</span><span class="nav-label">${t("navMyBar")}</span></button>`;
    /* v961: Profile / My Hawaii Journey stood down in the nav (code + data kept). */
    return `${feedbackBar({ collapsed: !!(opts && opts.collapsed) })}<nav class="nav ${IOS_APP ? "nav-5" : "nav-6"}">
      ${item("#/", "home", "⌂", t("navHome"))}
      ${item("#/cafes", "cafes", "☕", t("navCafes"))}
      ${item("#/events", "events", "📅", t("navEvents"))}
      ${item("#/top", "top", "★", t("navTop"))}
      ${item("#/map", "map", "🗺️", t("navMap"))}
      ${mybar}
    </nav>`;
  }
  function drinkChips(current) {
    const onId = current || state.drink || "all";
    const allChip = `<button type="button" class="chip ${onId === "all" ? "on" : ""}" data-drink="all" aria-pressed="${onId === "all" ? "true" : "false"}">${t("drinkAll")}</button>`;
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${t("drinkFilter")}</div>
      <div class="chips">${allChip}${state.data.drinks.map((d) =>
        `<button type="button" class="chip ${onId === d.id ? "on" : ""}" data-drink="${d.id}" aria-pressed="${onId === d.id ? "true" : "false"}">${t(d.id)}</button>`
      ).join("")}</div></div>`;
  }
  function typeChips() {
    const types = [{ id: "all", label: "All" }, ...state.data.pubTypes];
    if (listedBars().some(isRestaurant)) types.push({ id: "restaurant" });
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${t("typeFilter")}</div>
      <div class="chips">${types.map((p) => {
        const label = pubTypeLabel(p.id);
        return `<button type="button" class="chip ${state.pubType === p.id ? "on" : ""}" data-type="${p.id}">${label}</button>`;
      }).join("")}</div></div>`;
  }
  function atmosphereChips() {
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${t("atmosphere")}</div>
      <div class="chips">
        <button type="button" class="chip ${state.atmosphere === "all" ? "on" : ""}" data-atm="all">${t("allAtmospheres")}</button>
        ${PLStore.TAGS.map((tg) =>
          `<button type="button" class="chip ${state.atmosphere === tg.id ? "on" : ""}" data-atm="${tg.id}">${t(tg.key)}</button>`
        ).join("")}
        ${venueTagChipsHtml()}
      </div></div>`;
  }
  /* v94 venue tags from research (data.json bar.venueTags.{kidsWelcome,stepFree,quiet}); a chip shows
     only when at least one listed bar has that tag. */
  const VENUE_TAGS = [{ id: "kidsWelcome", key: "vtagKidsWelcome" }, { id: "stepFree", key: "vtagStepFreeChip" }, { id: "quiet", key: "vtagQuiet" }];
  function hasVenueTag(bar, id, forFilter) {
    const v = bar && bar.venueTags && bar.venueTags[id];
    if (!v) return false;
    if (forFilter && id === "stepFree" && v.status !== "confirmed") return false; // the Step-free chip returns confirmed bars only
    if (id === "stepFree" && bar.wheelchair === "no") return false; // confirmed local accessibility data wins
    return true;
  }
  function venueTagsPresent() {
    return memo("venueTagsPresent", "", () => { const bars = listedBars(); return VENUE_TAGS.filter((x) => bars.some((b) => hasVenueTag(b, x.id, true))).map((x) => x.id); });
  }
  function venueTagChipsHtml() {
    const present = venueTagsPresent();
    return VENUE_TAGS.filter((x) => present.indexOf(x.id) >= 0).map((x) => {
      const on = state.vtags.indexOf(x.id) >= 0;
      return `<button type="button" class="chip ${on ? "on" : ""}" data-vtag="${x.id}" aria-pressed="${on}">${esc(t(x.key))}</button>`;
    }).join("");
  }
  function venueTagsBarHtml(bar) {
    const items = VENUE_TAGS.filter((x) => hasVenueTag(bar, x.id)).map((x) => {
      const v = bar.venueTags[x.id] || {};
      const key = x.id === "stepFree" ? (v.status === "confirmed" ? "vtagStepFree" : "vtagStepFreeUnconf") : x.key;
      return `<span class="tag vtag" data-vtag-shown="${x.id}" data-vtag-status="${esc(v.status || "")}">${esc(t(key))}</span>`;
    });
    return items.length ? `<p class="vtag-row">${items.join(" ")}</p>` : "";
  }

  /* Area chips: first button = the current island's most popular tourist
     destination. The list default is always that first chip, not a hardcoded id. */
  function islandConfigList() {
    const fromData = state.data && state.data.meta && Array.isArray(state.data.meta.islands) ? state.data.meta.islands : null;
    const fromPH = window.PH && Array.isArray(window.PH.islands) ? window.PH.islands : null;
    return fromData || fromPH || [];
  }
  function currentIslandId() {
    if (state.islandId) return state.islandId;
    if (state.data && state.data.meta && state.data.meta.currentIslandId) return state.data.meta.currentIslandId;
    if (window.PH && window.PH.currentIslandId) return window.PH.currentIslandId;
    return "oahu";
  }
  function currentIsland() {
    const id = currentIslandId();
    return islandConfigList().find((x) => x.id === id) || islandConfigList()[0] || {
      id: "oahu", name: "Oahu", featuredTownId: "waikiki", allId: "all", allLabel: "All of Oahu"
    };
  }
  function islandIsLive(isl) {
    return ((isl || currentIsland()).status || "live") === "live";
  }
  function islandAllId(isl) {
    return (isl || currentIsland()).allId || "all";
  }
  function islandAllLabel(isl) {
    isl = isl || currentIsland();
    const key = "allOf" + String(isl.name || "").replace(/\s+/g, "");
    const labeled = t(key);
    if (labeled && labeled !== key) return labeled;
    if (t("allOfIsland") !== "allOfIsland") return t("allOfIsland", { place: isl.name || "" });
    return isl.allLabel || t("allTowns");
  }
  function firstAreaChipId() {
    const isl = currentIsland();
    return isl.featuredTownId || islandAllId(isl);
  }
  function defaultTownId() {
    return firstAreaChipId();
  }
  function townIslandId(town) {
    if (!town) return "";
    return String(town.island || "oahu").toLowerCase();
  }
  function townBelongsToCurrentIsland(id) {
    if (!id) return false;
    if (id === islandAllId() || id === "other") return true;
    if (id === currentIsland().featuredTownId) return true;
    const town = ((state.data && state.data.towns) || []).find((x) => x.id === id);
    if (!town) return false;
    return townIslandId(town) === String(currentIslandId()).toLowerCase();
  }
  function applyDefaultTownIfNeeded() {
    let fromUrl = false;
    try {
      const v = (new URLSearchParams(location.search).get("town") || "").trim().toLowerCase();
      fromUrl = /^[a-z0-9-]{1,40}$/.test(v);
    } catch (e) { /* ignore */ }
    if (!fromUrl) state.townId = defaultTownId();
  }
  function setIsland(id) {
    const isl = islandConfigList().find((x) => x.id === id);
    if (!isl) return;
    state.islandId = isl.id;
    state.townId = defaultTownId();
    if (state.eventTownId && state.eventTownId !== "all" && state.eventTownId !== "stay" && state.eventTownId !== "here" && !townBelongsToCurrentIsland(state.eventTownId)) {
      state.eventTownId = "all";
    }
    render();
  }
  function areaChipItems() {
    const isl = currentIsland();
    const featuredId = isl.featuredTownId;
    const towns = (state.data && state.data.towns) || [];
    const featTown = towns.find((x) => x.id === featuredId);
    const featLabel = isl.featuredTownName || (featTown && (state.lang === "es" ? (featTown.nameEs || featTown.name) : featTown.name)) || featuredId;
    const items = [];
    if (featuredId) {
      items.push({ id: featuredId, label: featLabel, kind: "featured", available: !!featTown });
    }
    items.push({ id: islandAllId(isl), label: islandAllLabel(isl), kind: "all", available: true });
    if (islandIsLive(isl)) {
      towns.forEach((x) => {
        if (x.id === featuredId) return;
        if (townIslandId(x) !== String(isl.id).toLowerCase()) return;
        items.push({
          id: x.id,
          label: state.lang === "es" ? (x.nameEs || x.name) : x.name,
          kind: "town",
          available: true
        });
      });
    }
    return items;
  }
  function areaQuickChipItems() {
    return areaChipItems().filter((x) => x.kind === "featured" || x.kind === "all");
  }
  function islandChipsHtml() {
    const cur = currentIslandId();
    const btns = islandConfigList().map((isl) => {
      const on = cur === isl.id;
      const soon = (isl.status || "live") !== "live";
      const soonBit = soon ? `<span class="island-soon-hint">${esc(t("comingSoonShort"))}</span>` : "";
      return `<button type="button" class="chip${on ? " on" : ""}${soon ? " is-soon" : ""}" data-island="${esc(isl.id)}" aria-pressed="${on ? "true" : "false"}" aria-label="${esc(isl.name)}${soon ? " — " + t("comingSoon") : ""}">${esc(isl.name)}${soonBit}</button>`;
    }).join("");
    return `<div class="home-island-row" role="group" aria-label="${esc(t("islandFilter"))}">${btns}</div>`;
  }
  function comingSoonPanelHtml() {
    const isl = currentIsland();
    return `<div class="card coming-soon-card" role="status">
      <p class="coming-soon-kicker">${esc(t("comingSoon"))}</p>
      <h2>${esc(t("comingSoonIsland", { name: isl.name }))}</h2>
      <p>${esc(t("comingSoonIslandBody", { name: isl.name }))}</p>
    </div>`;
  }

  function townFilterChips(current, attr) {
    const on = current || defaultTownId();
    const name = attr || "data-town";
    const btns = areaChipItems().filter((x) => x.available || x.kind === "all" || x.kind === "featured").map((x) =>
      `<button type="button" class="chip ${on === x.id ? "on" : ""}" ${name}="${esc(x.id)}" aria-pressed="${on === x.id ? "true" : "false"}">${esc(x.label)}</button>`
    ).join("");
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${t("townFilter")}</div>
      <div class="chips">${btns}</div></div>`;
  }
  function townChips() {
    return townFilterChips(state.townId, "data-town");
  }

  function shareIconSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.05 3.05 0 0 0 0-1.4l7.05-4.11A2.99 2.99 0 1 0 14 5a3 3 0 0 0 .07.64L7.02 9.75a3 3 0 1 0 0 4.5l7.13 4.16A2.9 2.9 0 0 0 15 18.92 3 3 0 1 0 18 16.08z"/></svg>`;
  }
  function slidersIconSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 6.75A.75.75 0 0 1 3.75 6h16.5a.75.75 0 0 1 0 1.5H3.75A.75.75 0 0 1 3 6.75zm2 5.5A.75.75 0 0 1 5.75 12h12.5a.75.75 0 0 1 0 1.5H5.75A.75.75 0 0 1 5 12.25zm3 5.5a.75.75 0 0 1 .75-.75h6.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1-.75-.75z"/></svg>`;
  }
  function homeTileIco(kind) {
    if (kind === "stay") return `<svg class="home-tile-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.5 10.2 12 4.5l7.5 5.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.25v-6H9.75v6H5.5A1.5 1.5 0 0 1 4 19z"/></svg>`;
    if (kind === "hh") return `<svg class="home-tile-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 4h9.2l.8 1.2V9a5.5 5.5 0 0 1-4 5.28V16.5h3.25a.75.75 0 0 1 0 1.5H8.75a.75.75 0 0 1 0-1.5H12v-2.22A5.5 5.5 0 0 1 8 9V5.2L6 4zm3.2 1.5V9c0 1.8 1.2 3.3 2.8 3.3S14.8 10.8 14.8 9V5.5z"/></svg>`;
    if (kind === "ev") return `<svg class="home-tile-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3a3.2 3.2 0 0 1 3.2 3.2v6.1a3.2 3.2 0 1 1-6.4 0V6.2A3.2 3.2 0 0 1 12 3zm-1 13.55A7.5 7.5 0 0 0 5.5 9.5a.75.75 0 0 0-1.5 0 9 9 0 0 0 8.25 8.97V20.5H9.75a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5H13.25v-2.03A9 9 0 0 0 20 9.5a.75.75 0 0 0-1.5 0 7.5 7.5 0 0 0-6.5 7.05z"/></svg>`;
    return `<svg class="home-tile-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2.8 13.7 8h5.5l-4.4 3.3 1.7 5.3L12 13.5 7.5 16.6l1.7-5.3L4.8 8h5.5L12 2.8z"/></svg>`;
  }
  function homeTilesHtml() {
    const stayOn = !!(state.stayAt || state.stayOpen);
    const hhOn = !!state.happyNow;
    return `<div class="home-tiles tiles-3" role="navigation" aria-label="${esc(t("navHome"))}">
      <button type="button" class="home-tile tile-stay${stayOn ? " on" : ""}" id="stay-at-open" aria-expanded="${state.stayOpen ? "true" : "false"}" aria-controls="stay-at-panel" aria-label="${esc(t("stayAtAria"))}">${homeTileIco("stay")}<span class="home-tile-lbl">${esc(t("homeTileStay"))}</span></button>
      <button type="button" class="home-tile tile-hh${hhOn ? " on" : ""}" id="hh-now">${homeTileIco("hh")}<span class="home-tile-lbl">${esc(t("homeTileHappy"))}</span></button>
      <a href="#/events" class="home-tile tile-ev">${homeTileIco("ev")}<span class="home-tile-lbl">${esc(t("homeTileEvents"))}</span></a>
    </div>`;
  }
  function shareFriendBtnHtml() {
    return `<button type="button" class="share-friend-btn" id="share-friend" aria-label="${esc(t("shareFriendAria"))}">${shareIconSvg()}<span>${esc(t("shareFriend"))}</span></button>`;
  }
  function sheetFilterCount() {
    let n = 0;
    if (state.pubType !== "all") n += 1;
    if (state.atmosphere !== "all") n += 1;
    if (state.foodFilter && state.foodFilter !== "all") n += 1;
    if (state.payFilter && state.payFilter !== "all") n += 1;
    if (state.coffee) n += 1;
    n += (state.access || []).length;
    n += (state.vtags || []).length;
    return n;
  }
  function compactFilterRowHtml() {
    const n = sheetFilterCount();
    const moreLbl = n ? t("moreFiltersCount", { n: String(n) }) : t("moreFilters");
    const townName = state.townId === islandAllId() ? islandAllLabel() : (state.townId === "other" ? t("otherTowns") : (townLabel(townById(state.townId)) || state.townId));
    const drinks = [{ id: "all", label: t("drinkAll") }].concat((state.data.drinks || []).map((d) => ({ id: d.id, label: t(d.id) })));
    const drinkBtns = drinks.map((d) => `<button type="button" class="chip ${state.drink === d.id ? "on" : ""}" data-drink="${d.id}" aria-pressed="${state.drink === d.id ? "true" : "false"}">${esc(d.label)}</button>`).join("");
    const townOpts = areaChipItems().filter((x) => x.available || x.kind === "all" || x.kind === "featured").map((x) =>
      `<option value="${esc(x.id)}"${state.townId === x.id ? " selected" : ""}>${esc(x.label)}</option>`
    );
    const quickChips = `<div class="home-town-quick" role="group" aria-label="${esc(islandAllLabel())}">
        ${areaQuickChipItems().map((x) => `<button type="button" class="chip ${state.townId === x.id ? "on" : ""}" data-town-quick="${esc(x.id)}" aria-pressed="${state.townId === x.id ? "true" : "false"}">${esc(x.label)}</button>`).join("")}
      </div>`;
    return `<div class="home-filters" data-nosnippet>
      ${islandChipsHtml()}
      ${quickChips}
      <div class="home-filters-drinks-wrap" data-noswipe><div class="home-filters-drinks" data-noswipe role="group" aria-label="Drink type">${drinkBtns}</div></div>
      <div class="home-filters-pills">
        <span class="filter-pill-wrap"><select id="home-town-select" class="filter-pill-select" data-all="${state.townId === islandAllId() ? "1" : "0"}" aria-label="${esc(islandAllLabel())}">${townOpts.join("")}</select></span>
        <button type="button" class="more-filters-btn${n ? " on" : ""}" id="more-filters" aria-expanded="${state.moreFiltersOpen ? "true" : "false"}" aria-controls="more-filters-sheet">${slidersIconSvg()}<span>${esc(moreLbl)}</span></button>
      </div>
    </div>`;
  }
  function moreFiltersSheetHtml() {
    return `<div class="more-filters-backdrop" id="more-filters-sheet" role="dialog" aria-modal="true" aria-labelledby="more-filters-title">
      <div class="more-filters-sheet">
        <div class="feedback-sheet-head">
          <h2 id="more-filters-title">${esc(t("moreFilters"))}</h2>
          <button type="button" class="install-sheet-close" id="more-filters-close" aria-label="${esc(t("moreFiltersClose"))}">×</button>
        </div>
        <div class="more-filters-body">
        ${typeChips()}
        ${atmosphereChips()}
        ${foodFilterChip()}
        ${accessChips()}
        ${payFilterChips()}
        </div>
        <div class="more-filters-actions">
          <button type="button" class="btn btn-sea" id="more-filters-apply">${esc(t("moreFiltersDone"))}</button>
        </div>
      </div>
    </div>`;
  }
  function payFilterChips() {
    const cur = state.payFilter || "all";
    const chips = [["card", t("acceptsCard")], ["cash", t("cashOnly")]]
      .map(([id, label]) => `<button type="button" class="chip ${cur === id ? "on" : ""}" data-pay="${id}">${esc(label)}</button>`)
      .join("");
    return `<p class="chip-label">${esc(t("payFilterHeading"))}</p><div class="chip-row" data-noswipe><div class="chips">${chips}</div></div><p class="pay-filter-hint">${esc(t("payFilterHint"))}</p>`;
  }
  let moreFiltersEsc = null;
  function lockMoreFiltersScroll() {
    document.documentElement.classList.add("pl-sheet-open");
    document.body.classList.add("pl-sheet-open");
  }
  function unlockMoreFiltersScroll() {
    document.documentElement.classList.remove("pl-sheet-open");
    document.body.classList.remove("pl-sheet-open");
  }
  let moreFiltersClosing = false;
  function closeMoreFiltersSheet(opts) {
    if (moreFiltersClosing && !(opts && opts.force)) return;
    moreFiltersClosing = true;
    state.moreFiltersOpen = false;
    const root = document.getElementById("modal-root");
    const sheet = root && root.querySelector("#more-filters-sheet");
    if (sheet) sheet.classList.add("is-closing");
    if (moreFiltersEsc) {
      document.removeEventListener("keydown", moreFiltersEsc);
      moreFiltersEsc = null;
    }
    const finish = () => {
      if (root && root.querySelector("#more-filters-sheet")) root.innerHTML = "";
      unlockMoreFiltersScroll();
      const btn = document.getElementById("more-filters");
      if (btn) btn.setAttribute("aria-expanded", "false");
      moreFiltersClosing = false;
      if (!(opts && opts.skipRender)) render();
    };
    // Delay unmount so the same iOS tap cannot fall through to the page underneath.
    if (opts && opts.immediate) finish();
    else setTimeout(finish, 280);
  }
  function showMoreFiltersSheet() {
    const root = document.getElementById("modal-root");
    if (!root) return;
    if (moreFiltersClosing) return;
    state.moreFiltersOpen = true;
    root.innerHTML = moreFiltersSheetHtml();
    lockMoreFiltersScroll();
    const close = (e) => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      closeMoreFiltersSheet();
    };
    const bindClose = (el) => {
      if (!el) return;
      el.addEventListener("click", close);
      el.addEventListener("pointerdown", close);
      el.addEventListener("touchstart", close, { passive: false });
    };
    const sheet = root.querySelector("#more-filters-sheet");
    if (sheet) sheet.addEventListener("click", (e) => { if (e.target === sheet) close(e); });
    bindClose(root.querySelector("#more-filters-close"));
    bindClose(root.querySelector("#more-filters-apply"));
    if (!moreFiltersEsc) {
      moreFiltersEsc = (e) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
      document.addEventListener("keydown", moreFiltersEsc);
    }
    bindFilterChips(root, { defer: true });
  }
  function afterFilterChip() {
    if (state.moreFiltersOpen && document.getElementById("more-filters-sheet")) {
      showMoreFiltersSheet();
      return;
    }
    render();
  }
  function bindFilterChips(scope, opts) {
    const box = scope || document;
    const go = (opts && opts.defer) ? afterFilterChip : render;
    box.querySelectorAll("[data-drink]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-drink");
      state.drink = id || "all";
      state.gaugeDrink = (state.drink === "all") ? "lager" : state.drink;
      if (parseRoute().path === "home" || !parseRoute().path) {
        state._gaugeFlickResumeAt = Date.now() + GAUGE_FLICK_RESUME_MS;
      }
      go();
    }));
    box.querySelectorAll("[data-type]").forEach((btn) => btn.addEventListener("click", () => { state.pubType = btn.getAttribute("data-type"); go(); }));
    box.querySelectorAll("[data-town]").forEach((btn) => btn.addEventListener("click", () => { state.townId = btn.getAttribute("data-town"); go(); }));
    box.querySelectorAll("[data-atm]").forEach((btn) => btn.addEventListener("click", () => { state.atmosphere = btn.getAttribute("data-atm"); go(); }));
    box.querySelectorAll("[data-vtag]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-vtag"); const i = state.vtags.indexOf(id);
      if (i >= 0) state.vtags.splice(i, 1); else state.vtags.push(id);
      go();
    }));
    box.querySelectorAll("[data-food]").forEach((btn) => btn.addEventListener("click", () => {
      const v = btn.getAttribute("data-food");
      state.foodFilter = (state.foodFilter === v) ? "all" : v;
      go();
    }));
    box.querySelectorAll("[data-coffee]").forEach((btn) => btn.addEventListener("click", () => {
      state.coffee = !state.coffee;
      if (state.coffee && !Array.isArray(state.cafes)) loadCafes().then(() => go());
      go();
    }));
    box.querySelectorAll("[data-pay]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-pay");
      state.payFilter = (state.payFilter === id) ? "all" : id;
      go();
    }));
    box.querySelectorAll("[data-access]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-access");
      const i = state.access.indexOf(id);
      if (i >= 0) state.access.splice(i, 1); else state.access.push(id);
      state.access = ACCESS_FILTERS.map((f) => f.id).filter((x) => state.access.indexOf(x) >= 0);
      go();
    }));
  }
  function openShareSheet(url, text) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const wa = "https://wa.me/?text=" + encodeURIComponent(text);
    root.innerHTML = `<div class="modal-backdrop share-sheet-backdrop" id="share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-sheet-title">
      <div class="modal share-sheet">
        <div class="feedback-sheet-head">
          <h2 id="share-sheet-title">${esc(t("shareFriend"))}</h2>
          <button type="button" class="install-sheet-close" id="share-sheet-close" aria-label="${esc(t("back"))}">×</button>
        </div>
        <div class="share-sheet-actions">
          <button type="button" class="btn btn-sun" id="share-copy">${esc(t("shareCopyLink"))}</button>
          <a class="btn btn-sea" id="share-wa" href="${esc(wa)}" target="_blank" rel="noopener">${esc(t("shareWhatsApp"))}</a>
        </div>
      </div>
    </div>`;
    const close = () => { if (root.querySelector("#share-sheet")) root.innerHTML = ""; };
    const back = root.querySelector("#share-sheet");
    if (back) back.addEventListener("click", (e) => { if (e.target === back) close(); });
    const x = root.querySelector("#share-sheet-close");
    if (x) x.addEventListener("click", close);
    const copy = root.querySelector("#share-copy");
    if (copy) copy.addEventListener("click", () => {
      const done = () => { try { toast(t("shareCopied")); } catch (err) { /* ignore */ } close(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(() => { toast(url); });
      else toast(url);
    });
  }
  function trackExistingShare(device) {
    if (!device || typeof fetch !== "function") return;
    try {
      fetch("/api/community.php?do=lb_share", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ device: device, kind: "invite" })
      }).catch(() => {});
    } catch (err) { /* existing share stat is best-effort */ }
  }
  function shareWithFriend() {
    const textBase = t("shareFriendText");
    const fallback = "https://pinthawaii.com";
    const device = (window.PLStore && typeof PLStore.deviceId === "function") ? PLStore.deviceId() : "";
    const go = (url, track) => {
      const text = textBase + " " + url;
      if (track) trackExistingShare(device);
      if (navigator.share) {
        navigator.share({ title: "PintHawaii", text: text, url: url }).catch(() => openShareSheet(url, text));
        return;
      }
      openShareSheet(url, text);
    };
    if (!device) { go(fallback, false); return; }
    fetch("/api/community.php?do=lb_fcode", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ device: device })
    }).then((r) => r.json()).then((d) => {
      if (d && d.ok && d.code) go((location.origin || fallback) + "/?fref=" + encodeURIComponent(d.code), true);
      else go(fallback, false);
    }).catch(() => go(fallback, false));
  }
  function bindHomeExtras() {
    const townSel = document.getElementById("home-town-select");
    if (townSel) townSel.addEventListener("change", () => { state.townId = townSel.value || defaultTownId(); render(); });
    document.querySelectorAll("[data-town-quick]").forEach((btn) => {
      btn.addEventListener("click", () => { state.townId = btn.getAttribute("data-town-quick") || defaultTownId(); render(); });
    });
    document.querySelectorAll("[data-island]").forEach((btn) => {
      btn.addEventListener("click", () => { setIsland(btn.getAttribute("data-island") || "oahu"); });
    });
    const more = document.getElementById("more-filters");
    if (more) more.addEventListener("click", () => showMoreFiltersSheet());
    const share = document.getElementById("share-friend");
    if (share) share.addEventListener("click", () => shareWithFriend());
    if (state.moreFiltersOpen) showMoreFiltersSheet();
  }

  function clamp01(n) { return Math.max(0, Math.min(1, n)); }
  function gaugeNorm(value, range) {
    const min = range.min, max = range.max;
    if (max <= min) return 0.5;
    return clamp01((value - min) / (max - min));
  }
  function gaugeAngle(tnorm) {
    return -110 + tnorm * 220;
  }
  function gaugeVerdictKey(value, island, range) {
    if (island && (island.currency === "USD" || island.currency === "EUR") && island.price > 0) {
      const ratio = value / island.price;
      if (ratio <= 0.9) return "verdictCheap";
      if (ratio <= 1.15) return "verdictAvg";
      return "verdictHoliday";
    }
    const tnorm = gaugeNorm(value, range);
    if (tnorm < 0.4) return "verdictCheap";
    if (tnorm < 0.7) return "verdictAvg";
    return "verdictHoliday";
  }
  function drinksGaugeLatest(local, island) {
    return (local && local.latest) || (island && island.latest) || (island && island.source && (island.source.accessed || island.source.published)) || "";
  }
  function gaugeCaptionText(local, island, drinkId) {
    const date = drinksGaugeLatest(local, island);
    const place = gaugePlaceName();
    const drink = gaugeDrinkWord(drinkId || homeGaugeDrink());
    return t("gaugeAvgLabel", { place, drink });
  }
  const GAUGE_FLICK_DRINKS = ["lager", "cider", "guinness", "wine", "cocktails", "shots", "craft"];
  const GAUGE_FLICK_MS = 5500;
  const GAUGE_FLICK_RESUME_MS = 15000;
  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function gaugePlaceName() {
    if (state.townId && state.townId !== "all" && state.townId !== "other") {
      const town = townById(state.townId);
      if (town) return state.lang === "es" ? (town.nameEs || town.name) : town.name;
    }
    return (currentIsland() && currentIsland().name) || (window.PH && window.PH.place) || "Oahu";
  }
  function gaugeDrinkWord(drinkId) {
    const name = t(drinkId);
    if (drinkId === "guinness") return name;
    if (!name) return drinkId;
    return name.charAt(0).toLowerCase() + name.slice(1);
  }
  function gaugeAvgLabel(drinkId, date) {
    const place = gaugePlaceName();
    const drink = gaugeDrinkWord(drinkId);
    return t("gaugeAvgLabel", { place, drink });
  }
  function gaugeFlickDrinks() {
    return GAUGE_FLICK_DRINKS.filter((id) => {
      const local = localAverage(id);
      return !!(local && local.n && local.avg != null);
    });
  }
  function homeGaugeDrink() {
    const d = state.gaugeDrink || state.drink || "lager";
    return (!d || d === "all") ? "lager" : d;
  }
  function ensureHomeGaugeDrink() {
    const list = gaugeFlickDrinks();
    const cur = homeGaugeDrink();
    if (list.length && list.indexOf(cur) < 0) {
      // Keep a manually chosen drink (e.g. spirits) even if it is not in the auto-flick set,
      // as long as it has a local or observed island average. Otherwise fall back to the first flickable drink.
      const local = localAverage(cur);
      const island = islandAverage(cur);
      if (!(local && local.avg != null) && !(island && island.price != null)) state.gaugeDrink = list[0];
      else if (!state.gaugeDrink) state.gaugeDrink = cur;
    } else if (!state.gaugeDrink) {
      const lagerIsland = islandAverage("lager");
      if (lagerIsland && lagerIsland.price != null) state.gaugeDrink = "lager";
      else state.gaugeDrink = list[0] || "lager";
    }
    return homeGaugeDrink();
  }
  function nextGaugeFlickDrink() {
    const list = gaugeFlickDrinks();
    if (!list.length) return homeGaugeDrink();
    const i = list.indexOf(homeGaugeDrink());
    return list[(i < 0 ? 0 : i + 1) % list.length];
  }
  function capPoints(rOuter, rInner, n) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      pts.push((r * Math.cos(a)).toFixed(2) + "," + (r * Math.sin(a)).toFixed(2));
    }
    return pts.join(" ");
  }
  function polar(cx, cy, r, angle) {
    const rad = (angle - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }
  function arcPath(cx, cy, r, a0, a1) {
    const p0 = polar(cx, cy, r, a0), p1 = polar(cx, cy, r, a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHex(rgb) {
    return "#" + rgb.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0")).join("");
  }
  function mixHex(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
  }
  function colorAlongArc(t) {
    // Colour follows arc length: green ~25%, gold ~50%, red ~25%, with short blends.
    const stops = [
      [0.00, "#148a48"],
      [0.27, "#1b9a52"],
      [0.335, "#FFD84D"],
      [0.42, "#FFD84D"],
      [0.50, "#F5C518"],
      [0.58, "#FFD84D"],
      [0.665, "#FFD84D"],
      [0.73, "#e25c3a"],
      [1.00, "#c0392b"]
    ];
    if (t <= 0) return stops[0][1];
    if (t >= 1) return stops[stops.length - 1][1];
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const span = stops[i][0] - stops[i - 1][0];
        const u = span === 0 ? 0 : (t - stops[i - 1][0]) / span;
        return mixHex(stops[i - 1][1], stops[i][1], u);
      }
    }
    return stops[stops.length - 1][1];
  }
  function gaugeArcStrokes(cx, cy, r, width, glowId) {
    const a0 = -110, a1 = 110, sweep = a1 - a0;
    const n = 36;
    const overlap = sweep / n * 0.2;
    const parts = [];
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const s = a0 + t0 * sweep - (i === 0 ? 0 : overlap);
      const e = a0 + t1 * sweep + (i === n - 1 ? 0 : overlap);
      const col = colorAlongArc((t0 + t1) / 2);
      parts.push(`<path d="${arcPath(cx, cy, r, s, e)}" fill="none" stroke="${col}" stroke-width="${width}" stroke-linecap="butt"/>`);
    }
    const start = polar(cx, cy, r, a0), end = polar(cx, cy, r, a1);
    const cap = width / 2;
    parts.unshift(`<circle cx="${start.x.toFixed(2)}" cy="${start.y.toFixed(2)}" r="${cap}" fill="${colorAlongArc(0)}"/>`);
    parts.push(`<circle cx="${end.x.toFixed(2)}" cy="${end.y.toFixed(2)}" r="${cap}" fill="${colorAlongArc(1)}"/>`);
    return `<g class="gauge-arc" filter="url(#${glowId})">${parts.join("")}</g>`;
  }
  function gaugeSVG(value, range, island) {
    const tnorm = gaugeNorm(value, range);
    const angle = gaugeAngle(tnorm);
    const cx = 160, cy = 134, r = 102;
    const track = 28;
    const uid = "plg" + Math.round(value * 100) + "-" + Math.round(tnorm * 1000);
    const bubbles = [
      [108, 118, 3.2, 0],
      [128, 96, 2.4, 0.4],
      [150, 78, 3.6, 0.8],
      [178, 72, 2.2, 1.1],
      [204, 90, 3.0, 0.2],
      [226, 112, 2.6, 0.7],
      [118, 140, 2.0, 1.3],
      [210, 138, 2.1, 1.6]
    ].map((b, i) => `<circle class="gauge-bubble b${i}" cx="${b[0]}" cy="${b[1]}" r="${b[2]}"/>`).join("");
    let islandMark = "";
    if (island && (island.currency === "USD" || island.currency === "EUR") && island.price != null) {
      const ia = gaugeAngle(gaugeNorm(island.price, range));
      const pip = polar(cx, cy, r - track / 2 - 8, ia);
      islandMark = `<g class="gauge-island" aria-hidden="true">
        <title>${t("islandAvg")} ${euro(island.price)}</title>
        <circle cx="${pip.x.toFixed(2)}" cy="${pip.y.toFixed(2)}" r="5" fill="#f0c14b" stroke="#fffaf1" stroke-width="2"/>
        <circle cx="${pip.x.toFixed(2)}" cy="${pip.y.toFixed(2)}" r="2" fill="#c8870d"/>
      </g>`;
    }
    return `<svg class="gauge-svg" viewBox="0 0 320 188" role="img" aria-label="${euro(value)} ${t("gaugeAvgLabel", { place: (window.PH && window.PH.place) || "Oahu", drink: "" }).trim()}">
      <defs>
        <linearGradient id="${uid}-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fffaf1" stop-opacity="0.55"/>
          <stop offset="45%" stop-color="#fffaf1" stop-opacity="0.05"/>
          <stop offset="100%" stop-color="#fffaf1" stop-opacity="0"/>
        </linearGradient>
        <filter id="${uid}-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#e8a317" flood-opacity="0.35"/>
        </filter>
      </defs>
      <path class="gauge-track" d="${arcPath(cx, cy, r, -110, 110)}" fill="none" stroke="#e7dcc5" stroke-width="${track + 8}" stroke-linecap="round"/>
      ${gaugeArcStrokes(cx, cy, r, track, uid + "-glow")}
      <path class="gauge-sheen" d="${arcPath(cx, cy, r - 7, -108, 108)}" fill="none" stroke="url(#${uid}-sheen)" stroke-width="6" stroke-linecap="round"/>
      <g class="gauge-bubbles" aria-hidden="true">${bubbles}</g>
      ${islandMark}
      <g class="gauge-needle" data-needle-angle="${angle.toFixed(2)}">
        <path class="gauge-needle-body" d="M ${cx - 7} ${cy + 12}
          L ${cx - 4.6} ${cy - 66}
          Q ${cx - 3.2} ${cy - 80}, ${cx} ${cy - 85}
          Q ${cx + 3.2} ${cy - 80}, ${cx + 4.6} ${cy - 66}
          L ${cx + 7} ${cy + 12} Z"/>
        <g class="gauge-cap" transform="translate(${cx} ${cy})">
          <polygon points="${capPoints(15.5, 13.2, 16)}" fill="#c8870d" stroke="#6d3f0b" stroke-width="0.8" stroke-linejoin="round"/>
          <circle r="11.2" fill="#f0c14b"/>
          <circle r="11.2" fill="none" stroke="#ffe9a3" stroke-width="1.4" opacity="0.8"/>
          <circle r="6.2" fill="#c8870d"/>
          <circle r="2.2" fill="#fff6d0"/>
        </g>
      </g>
    </svg>`;
  }

  function scoreLabel(n) {
    if (n > 0) return "+" + n;
    return String(n);
  }
  function voteScoreClass(n) {
    return n > 0 ? "pos" : n < 0 ? "neg" : "zero";
  }
  let votePop = null;
  function voteCtrlHtml(opts) {
    const barId = String(opts.barId || "");
    const name = String(opts.barName || "");
    const score = Number(opts.score || 0);
    const up = Number(opts.up || 0);
    const down = Number(opts.down || 0);
    const mine = opts.mine || "";
    const variant = opts.variant === "page" ? "page" : "rank";
    const pausedFlag = (window.PLStore && PLStore.barFlags) ? PLStore.barFlags(barId) : null;
    const paused = !!(opts.paused || (pausedFlag && pausedFlag.votingPaused));
    const dataBar = variant === "rank" ? " data-vote-bar=\"" + esc(barId) + "\"" : "";
    const dis = paused ? " disabled" : "";
    const scoreAria = t("voteScoreAria")
      .replace("{score}", scoreLabel(score))
      .replace("{up}", String(up))
      .replace("{down}", String(down));
    const upAria = t("voteUpAria").replace("{bar}", name);
    const downAria = t("voteDownAria").replace("{bar}", name);
    return "<div class=\"vote-ctrl vote-ctrl-" + variant + "\" role=\"group\" aria-label=\"" + esc(scoreAria) + "\">"
      + "<button type=\"button\" class=\"vote-arrow vote-up" + (mine === "up" ? " is-on" : "") + "\" data-vote=\"up\"" + dataBar + dis
      + " aria-label=\"" + esc(upAria) + "\" aria-pressed=\"" + (mine === "up" ? "true" : "false") + "\">"
      + "<span class=\"vote-arrow-icon\" aria-hidden=\"true\">▲</span></button>"
      + "<div class=\"vote-net " + voteScoreClass(score) + "\" aria-hidden=\"true\">" + esc(scoreLabel(score)) + "</div>"
      + "<button type=\"button\" class=\"vote-arrow vote-down" + (mine === "down" ? " is-on" : "") + "\" data-vote=\"down\"" + dataBar + dis
      + " aria-label=\"" + esc(downAria) + "\" aria-pressed=\"" + (mine === "down" ? "true" : "false") + "\">"
      + "<span class=\"vote-arrow-icon\" aria-hidden=\"true\">▼</span></button>"
      + "<div class=\"vote-counts\" aria-hidden=\"true\">"
      + "<span class=\"vote-count-up\">▲ " + up + "</span>"
      + "<span class=\"vote-count-down\">▼ " + down + "</span>"
      + "</div>" + (paused ? "<div class=\"vote-paused-note\">" + esc(t("votingPaused")) + "</div>" : "") + "</div>";
  }
  function barVoteBandHtml(opts) {
    const name = String(opts.barName || "");
    const up = Number(opts.up || 0);
    const down = Number(opts.down || 0);
    const mine = opts.mine || "";
    const score = Number(opts.score || 0);
    const scoreAria = t("voteScoreAria")
      .replace("{score}", scoreLabel(score))
      .replace("{up}", String(up))
      .replace("{down}", String(down));
    const upAria = t("voteLove") + ". " + t("voteUpAria").replace("{bar}", name);
    const downAria = t("voteNotForMe") + ". " + t("voteDownAria").replace("{bar}", name);
    const paused = !!opts.paused;
    const dis = paused ? " disabled" : "";
    return (paused ? "<p class=\"vote-paused-note\">" + esc(t("votingPaused")) + "</p>" : "")
      + "<div class=\"bar-vote-band" + (paused ? " is-paused" : "") + "\" role=\"group\" aria-label=\"" + esc(scoreAria) + "\">"
      + "<button type=\"button\" class=\"bar-vote bar-vote-up" + (mine === "up" ? " is-on" : "") + "\" data-vote=\"up\"" + dis
      + " aria-label=\"" + esc(upAria) + "\" aria-pressed=\"" + (mine === "up" ? "true" : "false") + "\">"
      + "<span class=\"bar-vote-ico\" aria-hidden=\"true\">👍</span>"
      + "<span class=\"bar-vote-label\">" + esc(t("voteLove")) + "</span>"
      + "<span class=\"bar-vote-count\">" + up + "</span></button>"
      + "<button type=\"button\" class=\"bar-vote bar-vote-down" + (mine === "down" ? " is-on" : "") + "\" data-vote=\"down\"" + dis
      + " aria-label=\"" + esc(downAria) + "\" aria-pressed=\"" + (mine === "down" ? "true" : "false") + "\">"
      + "<span class=\"bar-vote-ico\" aria-hidden=\"true\">👎</span>"
      + "<span class=\"bar-vote-label\">" + esc(t("voteNotForMe")) + "</span>"
      + "<span class=\"bar-vote-count\">" + down + "</span></button>"
      + "</div>";
  }
  function barVoteMiniHtml(opts) {
    const name = String(opts.barName || "");
    const score = Number(opts.score || 0);
    const up = Number(opts.up || 0);
    const down = Number(opts.down || 0);
    const mine = opts.mine || "";
    const paused = !!opts.paused;
    const scoreAria = t("voteScoreAria")
      .replace("{score}", scoreLabel(score))
      .replace("{up}", String(up))
      .replace("{down}", String(down));
    const upAria = t("voteLove") + ". " + t("voteUpAria").replace("{bar}", name);
    const downAria = t("voteNotForMe") + ". " + t("voteDownAria").replace("{bar}", name);
    const dis = paused ? " disabled" : "";
    const pausedNote = paused ? "<p class=\"vote-paused-note\">" + esc(t("votingPaused")) + "</p>" : "";
    return pausedNote
      + "<div class=\"score-row\">"
      + "<span class=\"bar-page-score " + voteScoreClass(score) + "\">" + esc(t("score")) + " " + esc(scoreLabel(score)) + "</span>"
      + "<div class=\"vote-mini\" role=\"group\" aria-label=\"" + esc(scoreAria) + "\">"
      + "<button type=\"button\" class=\"vote-mini-btn vote-mini-up" + (mine === "up" ? " is-on" : "") + "\" data-vote=\"up\"" + dis
      + " aria-label=\"" + esc(upAria) + "\" aria-pressed=\"" + (mine === "up" ? "true" : "false") + "\">"
      + "<span aria-hidden=\"true\">👍</span></button>"
      + "<button type=\"button\" class=\"vote-mini-btn vote-mini-down" + (mine === "down" ? " is-on" : "") + "\" data-vote=\"down\"" + dis
      + " aria-label=\"" + esc(downAria) + "\" aria-pressed=\"" + (mine === "down" ? "true" : "false") + "\">"
      + "<span aria-hidden=\"true\">👎</span></button>"
      + "</div></div>";
  }
  function playVotePop() {
    if (!votePop) return;
    const barId = votePop.barId;
    const dir = votePop.dir;
    votePop = null;
    const sel = (document.querySelector(".vote-ctrl-rank")
      ? ".vote-arrow[data-vote=\"" + dir + "\"][data-vote-bar=\"" + barId + "\"]"
      : "[data-vote=\"" + dir + "\"]:not([data-vote-bar])");
    const btn = document.querySelector(sel);
    if (!btn) return;
    btn.classList.remove("is-pop");
    void btn.offsetWidth;
    btn.classList.add("is-pop");
    const clear = () => btn.classList.remove("is-pop");
    btn.addEventListener("animationend", clear, { once: true });
    setTimeout(clear, 500);
  }
  function atmChipsHtml(barId) {
    const top = PLStore.topTags(barId, 3);
    if (!top.length) return "";
    return `<div class="atm-chips">${top.map((tg) => `<span class="atm-chip">${esc(t(tg.key))}</span>`).join("")}</div>`;
  }
  function topRankMaps() {
    return memo("topRankMaps", "", topRankMapsRaw);
  }
  function topRankMapsRaw() {
    const bars = listedBars();
    const islandList = PLStore.ranked("all", "all", bars);
    const island = {};
    islandList.slice(0, 10).forEach((x, i) => { island[x.bar.id] = i + 1; });
    const town = {};
    const byTown = {};
    bars.forEach((b) => {
      const tid = b.townId || "";
      if (!tid || tid === "other") return;
      (byTown[tid] || (byTown[tid] = [])).push(b);
    });
    Object.keys(byTown).forEach((tid) => {
      PLStore.ranked("all", tid, byTown[tid]).slice(0, 10).forEach((x, i) => {
        town[x.bar.id] = i + 1;
      });
    });
    return { island, town };
  }
  function medalTier(n) {
    if (n === 1) return "gold";
    if (n === 2) return "silver";
    if (n === 3) return "bronze";
    return "teal";
  }
  function medalHtml(n, aria) {
    if (!n) return "";
    return `<div class="top-medal top-medal-${medalTier(n)}" aria-label="${esc(aria)}">`
      + `<span class="top-medal-kicker">${esc(t("topBadge"))}</span>`
      + `<span class="top-medal-n">#${n}</span></div>`;
  }
  /* List/home medal: town filter uses town rank; All towns prefers island top 10, else town top 10. */
  function listMedalFor(bar, maps) {
    const townFilter = state.townId && state.townId !== "all" && state.townId !== "other";
    const townN = maps.town[bar.id] || 0;
    const islandN = maps.island[bar.id] || 0;
    const townName = barTownLabel(bar);
    if (townFilter) {
      if (!townN) return { medal: "", line: "" };
      return {
        medal: medalHtml(townN, t("votedMedalTownAria", { n: String(townN), town: townName })),
        line: `<div class="top-rank-line is-${medalTier(townN)}">${esc(t("votedTown", { n: String(townN), town: townName }))}</div>`
      };
    }
    if (islandN) {
      return {
        medal: medalHtml(islandN, t("votedMedalAria", { n: String(islandN) })),
        line: `<div class="top-rank-line is-${medalTier(islandN)}">${esc(t("votedIsland", { n: String(islandN) }))}</div>`
      };
    }
    if (townN) {
      return {
        medal: medalHtml(townN, t("votedMedalTownAria", { n: String(townN), town: townName })),
        line: `<div class="top-rank-line is-${medalTier(townN)}">${esc(t("votedTown", { n: String(townN), town: townName }))}</div>`
      };
    }
    return { medal: "", line: "" };
  }
  function barPageRank(bar, maps) {
    const islandN = maps.island[bar.id] || 0;
    const townN = maps.town[bar.id] || 0;
    const townName = barTownLabel(bar);
    const bits = [];
    if (townN) bits.push(t("rankInTown", { n: String(townN), town: townName }));
    if (islandN) bits.push(t("rankInIsland", { n: String(islandN) }));
    const n = islandN || townN;
    const aria = islandN
      ? t("votedMedalAria", { n: String(islandN) })
      : (townN ? t("votedMedalTownAria", { n: String(townN), town: townName }) : "");
    return {
      medal: n ? medalHtml(n, aria) : "",
      line: bits.length ? `<p class="top-rank-line${n ? " is-" + medalTier(n) : ""}">${esc(bits.join(" · "))}</p>` : ""
    };
  }


  const CARD_TYPE_IDS = ["irish", "scottish", "sports", "cocktail-bar", "pub", "beach-bar", "entertainment", "craft-beer", "other"];
  const CARD_ICON_PREF = ["sports", "sea-view", "live-music", "karaoke", "irish", "scottish", "family-friendly", "lively", "party", "cosy", "quiet", "cocktail-bar", "beach-bar", "craft-beer", "entertainment"];
  const CARD_FOOD_IDS = { tapas: 1, snacks: 1, burgers: 1, pizza: 1, "irish-british": 1, "full-breakfast": 1, "sunday-roast": 1, seafood: 1, canarian: 1, vegetarian: 1 };

  function cardClockSvg() {
    return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.8v4.3l3 1.7"/></svg>`;
  }
  function cardTagSvg(id) {
    if (id === "sports") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="11.5" rx="2"/><path d="M8 20h8M12 17v3"/></svg>`;
    }
    if (id === "sea-view") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 13q3.5-6 7 0 3.5 6 7 0 3.5-6 6 0"/><path d="M2 18q3.5-6 7 0 3.5 6 7 0 3.5-6 6 0"/></svg>`;
    }
    if (id === "karaoke") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.2M8.5 20.7h7"/></svg>`;
    }
    if (id === "live-music") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18.5V7.5l10-2v11"/><circle cx="7" cy="18.5" r="2.4"/><circle cx="17" cy="16.5" r="2.4"/></svg>`;
    }
    if (id === "irish" || id === "scottish") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 20c-3-3-4-6-2.2-8.2C8 9.2 12 12 12 12s4-2.8 6.2-.2C20 13.8 19 17 16 20c-1.3 1.3-2.7 1.8-4 1.8S9.3 21.3 8 20z"/><path d="M12 12c0-3 .5-6.5 0-8"/></svg>`;
    }
    if (id === "accepts-card") {
      return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19"/><path d="M6.5 15h4"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/></svg>`;
  }
  function listRibbonFor(bar, maps) {
    maps = maps || topRankMaps();
    const townFilter = state.townId && state.townId !== "all" && state.townId !== "other";
    const townN = maps.town[bar.id] || 0;
    const islandN = maps.island[bar.id] || 0;
    const townName = barTownLabel(bar);
    let n = 0, place = "";
    if (townFilter) {
      if (!townN) return "";
      n = townN; place = townName;
    } else if (islandN) {
      n = islandN; place = (window.PH && window.PH.place) || "Oahu";
    } else if (townN) {
      n = townN; place = townName;
    }
    if (!n) return "";
    return `<div class="rank-ribbon"><span class="rank-ribbon-star" aria-hidden="true">★</span>${esc(t("topRibbon", { n: String(n), place: place || "" }))}</div>`;
  }
  function cardHhChipHtml(bar) {
    const slot = asHhSlot(activeHappySlot(bar));
    if (!slot) return "";
    const end = String(slot.end || "");
    const label = /^\d{2}:\d{2}$/.test(end) ? t("hhNowTill", { time: end }) : t("happyHourNow");
    return `<div class="hh-live">${cardClockSvg()} ${esc(label)}</div>`;
  }
  function cardPrimaryTypeInfo(bar) {
    if (isCafe(bar)) return { id: "cafe", label: t("kindCafe") };
    if (isRestaurant(bar)) return { id: "restaurant", label: t("kindRestaurant") };
    const tags = bar.tags || [];
    const types = formBarTypes();
    for (let i = 0; i < CARD_TYPE_IDS.length; i++) {
      const id = CARD_TYPE_IDS[i];
      if (tags.indexOf(id) < 0) continue;
      const row = types.find((r) => r[0] === id);
      let label = row ? row[1] : tagLabel(id);
      if (id === "sports") label = t("cardSportsBar");
      return { id, label };
    }
    for (let j = 0; j < tags.length; j++) {
      const id = tags[j];
      if (!id || CARD_FOOD_IDS[id] || id === "sea-view" || id === "live-music" || id === "karaoke" || id === "family-friendly" || id === "featured" || id === "verified" || id === "featured-paid") continue;
      return { id, label: tagLabel(id) };
    }
    return { id: "", label: "" };
  }
  function cardIconItems(bar, skipId) {
    const items = [];
    const seen = Object.create(null);
    if (skipId) seen[skipId] = 1;
    seen.featured = 1;
    seen.verified = 1;
    seen["featured-paid"] = 1;
    function add(id, label) {
      if (!id || seen[id] || CARD_FOOD_IDS[id]) return;
      seen[id] = 1;
      items.push({ id, label: label || tagLabel(id) });
    }
    const tagSet = Object.create(null);
    (bar.tags || []).forEach((id) => { tagSet[id] = 1; });
    const atm = (window.PLStore && PLStore.topTags) ? (PLStore.topTags(bar.id, 99) || []) : [];
    const atmMap = Object.create(null);
    atm.forEach((x) => { atmMap[x.id] = x; });
    function present(id) { return !!(tagSet[id] || atmMap[id]); }
    function labelFor(id) {
      if (id === "sports") return t("sportsOnTv");
      if (atmMap[id] && !tagSet[id]) return t(atmMap[id].key);
      return tagLabel(id);
    }
    CARD_ICON_PREF.forEach((id) => { if (present(id)) add(id, labelFor(id)); });
    (bar.tags || []).forEach((id) => add(id, labelFor(id)));
    atm.forEach((x) => add(x.id, t(x.key)));
    return items;
  }
  function cardPaymentsOf(bar) {
    const raw = (window.PLStore && typeof PLStore.paymentOf === "function") ? PLStore.paymentOf(bar && bar.id) : null;
    if (!raw) return { status: "", owner: false, date: "", mine: "" };
    return {
      status: raw.status || "",
      owner: raw.source === "owner",
      date: raw.date || "",
      mine: raw.mine || ""
    };
  }
  function payMatches(bar) {
    const want = state.payFilter || "all";
    if (want === "all") return true;
    const pay = cardPaymentsOf(bar);
    if (want === "card") return pay.status === "card";
    if (want === "cash") return pay.status === "cash";
    return true;
  }
  function paymentTagHtml(bar) {
    const pay = cardPaymentsOf(bar);
    if (pay.status === "card") return `<span class="icon-tag is-card">${cardTagSvg("accepts-card")} ${esc(t("acceptsCard"))}</span>`;
    if (pay.status === "cash") return `<span class="icon-tag is-cash">${esc(t("cashOnly"))}</span>`;
    return "";
  }
  function acceptsCardRowHtml(bar) {
    const pay = cardPaymentsOf(bar);
    const yesOn = pay.mine === "yes";
    const noOn = pay.mine === "no";
    let caption = "";
    if (pay.status) {
      caption = pay.owner
        ? t("acceptsCardOwner")
        : t("payFilterHint");
    }
    return `<div class="accepts-card-row" data-card-venue="${esc(bar.id)}">
      <div class="accepts-card-head">
        <span class="chip-label">${esc(t("acceptsCardAsk"))}</span>
        <div class="pa-btns" role="group" aria-label="${esc(t("acceptsCardAsk"))}">
          <button type="button" class="pa-btn pa-tick${yesOn ? " on" : ""}" data-card-vote="yes" aria-pressed="${yesOn ? "true" : "false"}" aria-label="${esc(t("acceptsCard"))}">✓</button>
          <button type="button" class="pa-btn pa-x${noOn ? " on" : ""}" data-card-vote="no" aria-pressed="${noOn ? "true" : "false"}" aria-label="${esc(t("cashOnly"))}">✗</button>
        </div>
      </div>
      ${caption ? `<p class="bar-meta">${esc(caption)}</p>` : ""}
    </div>`;
  }
  function cardIconTagsHtml(bar, skipId) {
    const pay = paymentTagHtml(bar);
    const items = cardIconItems(bar, skipId);
    if (!items.length && !pay) return "";
    const show = items.slice(0, 3);
    const more = items.length - show.length;
    const chips = show.map((it) => `<span class="icon-tag">${cardTagSvg(it.id)} ${esc(it.label)}</span>`).join("");
    const extra = more > 0 ? `<span class="more-tag">${esc(t("moreTags", { n: String(more) }))}</span>` : "";
    return `<div class="icon-tags">${pay}${chips}${extra}</div>`;
  }
  function hasZeroAlcohol(bar) {
    if (bar && bar.alcoholFree && bar.alcoholFree.available) return true;
    return visiblePrices(bar).some((p) => p && p.drinkType === "zero" && p.price != null && !p.areaAverage);
  }
  function cardPriceBadgeHtml(p, bar) {
    if ((!p || p.price == null) && bar && state.drink === "zero" && hasZeroAlcohol(bar)) {
      return `<div class="price-badge is-avail"><div class="price-drink">${esc(t("zeroAvailable"))}</div></div>`;
    }
    if (!p || p.price == null) return "";
    const hh = !!p.happyHour;
    const size = sizeLabel(p.size);
    const drinkBit = isAllDrinkView() ? listDrinkLabel(p) : "";
    const sizeLine = drinkBit ? (drinkBit + " · " + size) : size;
    const avgLine = p.areaAverage
      ? (p.areaKind === "town" ? (t("townAvgShort") || "Town avg") : (t("islandAvgShort", { place: (currentIsland().name || "") }) || "Island avg"))
      : "";
    return `<div class="price-badge${hh ? " is-hh" : ""}${p.areaAverage ? " is-area" : ""}">`
      + `<div class="price-amt">${p.areaAverage ? "≈" : ""}${euro(p.price)}</div>`
      + (avgLine ? `<div class="price-avg-line">${esc(avgLine)}</div>` : `<div class="price-drink">${esc(sizeLine)}</div>`)
      + (hh ? `<div class="price-hh-line">${esc(t("happyHour"))}</div>` : "")
      + `</div>`;
  }

  function cafeCard(cafe) {
    cafe = withFlags(cafe) || cafe;
    const town = townById(cafe.townId);
    const type = cardPrimaryTypeInfo(cafe);
    const metaBits = [town ? barTownLabel(cafe) : "", type.label].filter(Boolean);
    const feat = cafe.featured ? `<span class="tag featured">${t("featured")}</span>` : "";
    const coffee = cheapestCafeMenuPrice(cafe);
    const foot = coffee
      ? `<div class="card-foot">${esc(coffee.drink || t("coffee"))} · ${priceSrcHtml(coffee)}</div>`
      : "";
    const cls = "bar-card cafe-card" + (cafe.featured ? " is-featured" : "");
    return `<a class="${cls}" href="#/bar/${esc(cafe.id)}" data-cafe-id="${esc(cafe.id)}">
      <div class="card-main">
        <div class="card-info">
          <div class="name-row"><span class="nm">${esc(cafe.name)}</span> ${kindTagHtml(cafe)} ${feat} ${barVerifiedTick(cafe)}</div>
          ${metaBits.length ? `<div class="meta">${esc(metaBits.join(" · "))}</div>` : ""}
          ${closureNoteHtml(cafe, false)}
        </div>
        ${coffee ? cardPriceBadgeHtml(coffee) : ""}
      </div>
      ${cardIconTagsHtml(cafe, type.id)}
      ${foot}
    </a>`;
  }
  function barCard(bar, maps, opts) {
    if (isCafe(bar)) return cafeCard(bar);
    const picked = (opts && opts.stayList) ? stayListPrice(bar) : listPrice(bar);
    const p = picked && picked.price;
    const town = townById(bar.townId);
    const type = cardPrimaryTypeInfo(bar);
    const metaBits = [town ? barTownLabel(bar) : "", type.label].filter(Boolean);
    const sc = PLStore.counts(bar.id, "all");
    const scoreClass = sc.score > 0 ? "pos" : sc.score < 0 ? "neg" : "";
    const scoreHtml = sc.total
      ? `<span class="bar-score ${scoreClass}">${t("score")} ${scoreLabel(sc.score)}</span>`
      : "";
    const status = p ? priceSrcHtml(p) : "";
    const footBits = [scoreHtml, status].filter(Boolean);
    const foot = footBits.length ? `<div class="card-foot">${footBits.join(" · ")}</div>` : "";
    const ribbon = listRibbonFor(bar, maps || topRankMaps());
    const nudge = (displayedOwnListPrice(bar) || (p && p.areaAverage)) ? "" : ((barHasOwnPrices(bar) || isLocked(bar))
      ? `<div class="no-price-yet">${esc(t("noPriceYet"))} · ${esc(t("updatePrice"))}</div>`
      : `<div class="no-price-yet add-nudge" data-add-bar="${esc(bar.id)}">${esc(t("addNudge"))} →</div>`);
    const feat = bar.featured ? `<span class="tag featured">${t("featured")}</span>` : "";
    const cls = "bar-card" + (ribbon ? " has-ribbon" : "") + (bar.featured ? " is-featured" : "");
    return `<a class="${cls}" href="#/bar/${bar.id}" data-bar-id="${esc(bar.id)}">
      ${ribbon}
      <div class="card-main">
        <div class="card-info">
          <div class="name-row"><span class="nm">${esc(bar.name)}</span> ${kindTagHtml(bar)} ${feat} ${barVerifiedTick(bar)}</div>
          ${opts && opts.metres != null ? `<div class="stay-dist">${esc(formatStayDistance(opts.metres))} <span class="stay-approx">(${esc(t("stayAtWalkApprox"))})</span></div>` : ""}
          ${metaBits.length ? `<div class="meta">${esc(metaBits.join(" · "))}</div>` : ""}
          ${cardHhChipHtml(bar)}
        </div>
        ${cardPriceBadgeHtml(p, bar)}
      </div>
      ${cardIconTagsHtml(bar, type.id)}
      ${closureNoteHtml(bar, false)}
      ${foot}
      ${nudge}
    </a>`;
  }
  function tagLabel(id) {
    const key = String(id || "");
    if (key === "featured" || key === "featured-paid" || key === "featured_paid") return t("featured");
    if (key === "verified") return t("verified");
    if (key === "sea-view") return t("seaView");
    if (key === "live-music") return t("liveMusic");
    const fromTypes = formBarTypes().find((row) => row[0] === key);
    if (fromTypes) return fromTypes[1];
    const mapped = t(key);
    if (mapped && mapped !== key) return mapped;
    return key.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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

  function isPlayTwa() {
    try { return String(document.referrer || "").indexOf("android-app://com.pinthawaii.app") === 0; } catch (err) { return false; }
  }
  function applyBannerText() {
    const web = document.querySelector(".example-banner .banner-web, .example-banner span[data-i18n='banner']");
    const app = document.querySelector(".example-banner .banner-app, .example-banner span[data-i18n='bannerApp']");
    if (web) web.textContent = t("banner");
    if (app) app.textContent = t("banner"); // v93.1: one short line everywhere
    if (!web && !app) {
      const banner = document.querySelector(".example-banner span");
      if (banner) banner.textContent = t("banner");
    }
  }
  function barPublicLinks(bar) {
    if (!bar || !bar.showLinks) return { website: "", facebook: "" };
    let website = plHttpsUrl(bar.website || "");
    let facebook = plFacebookUrl(bar.facebook || "");
    if (website && plFacebookUrl(website)) {
      if (!facebook) facebook = plFacebookUrl(website);
      website = "";
    }
    return { website, facebook };
  }
  function barPublicLinksHtml(bar) {
    const links = barPublicLinks(bar);
    if (!links.facebook && !links.website) return "";
    const id = esc(bar.id);
    let html = '<p class="bar-page-links">';
    if (links.facebook) html += `<a class="bar-page-link" href="${esc(links.facebook)}" data-stat="website" data-bar-id="${id}" target="_blank" rel="noopener nofollow">${t("linkFacebook")}</a>`;
    if (links.website) html += `<a class="bar-page-link" href="${esc(links.website)}" data-stat="website" data-bar-id="${id}" target="_blank" rel="noopener nofollow">${t("linkWebsite")}</a>`;
    html += "</p>";
    return html;
  }

  /* ---------- screens ---------- */

  var HOURS_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  function hoursPeriod(v) {
    if (!v || typeof v !== "object") return null;
    var row = {};
    if (v.open) row.open = String(v.open);
    if (v.close) row.close = String(v.close);
    return (row.open || row.close) ? row : null;
  }
  function hoursPeriodsOf(v) {
    if (v === "closed" || (v && v.closed === true) || (v && v.status === "closed")) return "closed";
    if (Array.isArray(v)) {
      var list = v.map(hoursPeriod).filter(Boolean);
      return list.length ? list : null;
    }
    if (!v || typeof v !== "object") return null;
    if (Array.isArray(v.periods) || Array.isArray(v.slots)) return hoursPeriodsOf(v.periods || v.slots);
    if (v.open || v.close || v.open2 || v.close2) {
      var out = [];
      var p1 = hoursPeriod(v);
      if (p1) out.push(p1);
      var p2 = hoursPeriod({ open: v.open2, close: v.close2 });
      if (p2) out.push(p2);
      return out.length ? out : null;
    }
    return null;
  }
  function normalizeBarHours(hours, source, accessed) {
    if (!hours) return null;
    var daysIn = hours.days && typeof hours.days === "object" ? hours.days : hours;
    var days = {};
    var any = false;
    HOURS_DAYS.forEach(function (d) {
      var parsed = hoursPeriodsOf(daysIn[d]);
      if (parsed === "closed") { days[d] = "closed"; any = true; return; }
      if (parsed && parsed.length === 1) { days[d] = parsed[0]; any = true; return; }
      if (parsed && parsed.length > 1) { days[d] = { periods: parsed }; any = true; return; }
      days[d] = null;
    });
    if (!any) return null;
    var src = String(source || hours.hoursSource || hours.source || "estimated");
    if (src.indexOf("own") === 0 || src === "official-website" || src === "facebook" || src === "owner") src = "own";
    else src = "estimated";
    var when = String(accessed || hours.accessed || hours.hoursAccessed || "").slice(0, 10);
    var out = { source: src, days: days };
    if (/^\d{4}-\d{2}-\d{2}$/.test(when)) out.accessed = when;
    return out;
  }
  function barHoursOf(bar) {
    if (!bar) return null;
    var pub = normalizeBarHours(bar.hours, bar.hoursSource, bar.hoursAccessed);
    if (pub) return pub;
    var extra = state.data && state.data.hoursByBar && bar.id ? state.data.hoursByBar[bar.id] : null;
    return extra ? normalizeBarHours(extra, extra.hoursSource || extra.source, extra.accessed || extra.hoursAccessed) : null;
  }
  function canaryNow() {
    /* v91.5: reuse the cached Canary clock (was a new Intl formatter per bar). */
    var n = nowParts();
    return { idx: (n.day + 6) % 7, mins: parseInt(n.hhmm.slice(0, 2), 10) * 60 + parseInt(n.hhmm.slice(3), 10) };
  }
  function hhmmToMins(hhmm) {
    if (!hhmm || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm)) return null;
    return parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3), 10);
  }
  function hoursOpenNow(days) {
    if (!days) return null;
    var now = canaryNow();
    var known = false;
    for (var back = 0; back <= 1; back++) {
      var i = (now.idx - back + 7) % 7;
      var v = days[HOURS_DAYS[i]];
      if (v === "closed") { if (back === 0) known = true; continue; }
      var periods = hoursPeriodsOf(v);
      if (!periods || periods === "closed") continue;
      for (var p = 0; p < periods.length; p++) {
        var per = periods[p];
        var o = hhmmToMins(per.open);
        if (o == null) continue;
        if (!per.close) {
          if (back === 0 && now.mins >= o) return true;
          known = true;
          continue;
        }
        var c = hhmmToMins(per.close);
        if (c == null) continue;
        var spans = c <= o;
        if (back === 0) {
          known = true;
          if (spans) { if (now.mins >= o) return true; }
          else if (now.mins >= o && now.mins < c) return true;
        } else if (spans && now.mins < c) return true;
      }
    }
    return known ? false : null;
  }
  function formatHoursRange(v) {
    if (v === "closed") return t("hoursClosedDay");
    var periods = hoursPeriodsOf(v);
    if (!periods || periods === "closed" || !periods.length) return "—";
    var joiner = state.lang === "es" ? " y " : " and ";
    return periods.map(function (per) {
      if (!per.open) return "—";
      if (!per.close) return esc(per.open) + "–" + t("hoursLate");
      return esc(per.open) + "–" + esc(per.close);
    }).join(joiner);
  }
  function hoursDayLabel(d) {
    return ({ mon: t("dayMon"), tue: t("dayTue"), wed: t("dayWed"), thu: t("dayThu"), fri: t("dayFri"), sat: t("daySat"), sun: t("daySun") })[d] || d;
  }
  function barHoursCardHtml(bar) {
    const pub = barHoursOf(bar);
    if (!pub) {
      return `<div class="card" id="bar-hours-card"><h2>${t("hoursTitle")}</h2>
        <p><button type="button" class="btn btn-ghost" id="suggest-hours">${t("hoursSuggest")}</button></p>
      </div>`;
    }
    const today = HOURS_DAYS[canaryNow().idx];
    const on = hoursOpenNow(pub.days);
    const nowLine = on === true ? `<p class="hours-now">${t("hoursOpenNow")}</p>` : (on === false ? `<p class="hours-now">${t("hoursClosedNow")}</p>` : "");
    const srcBadge = pub.source === "estimated"
      ? ` <span class="hours-src-tag">${esc(t("hoursFromPublic"))}</span>`
      : "";
    const rows = HOURS_DAYS.map((d) => `<tr data-day="${d}" class="${d === today ? "is-today" : ""}"><th scope="row">${hoursDayLabel(d)}</th><td>${formatHoursRange(pub.days[d])}</td></tr>`).join("");
    return `<div class="card" id="bar-hours-card"><h2>${t("hoursTitle")}${srcBadge}</h2>
      ${nowLine}
      <table class="hours-table"><tbody>${rows}</tbody></table>
    </div>`;
  }
  function niceDate(iso) {
    try {
      const [y, m, d] = String(iso).split("-");
      if (!y || !m || !d) return iso;
      const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
      return dt.toLocaleDateString(state.lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    } catch (e) { return iso; }
  }
  function openHoursSuggest(bar) {
    const root = document.getElementById("modal-root") || document.body;
    const close = () => { const m = document.getElementById("suggest-hours-modal"); if (m) m.remove(); };
    const rows = HOURS_DAYS.map((d) => `<tr>
      <th scope="row">${hoursDayLabel(d)}</th>
      <td><label class="toggle"><span>${t("hoursClosedDay")}</span><input type="checkbox" data-closed="${d}"></label></td>
      <td><input type="time" data-open="${d}" aria-label="${t("hoursOpen")}"></td>
      <td><input type="time" data-close="${d}" aria-label="${t("hoursClose")}"></td>
    </tr>`).join("");
    root.insertAdjacentHTML("beforeend", `<div class="modal-backdrop" id="suggest-hours-modal">
      <div class="modal feedback-sheet" role="dialog" aria-modal="true" aria-labelledby="suggest-hours-title">
        <div class="modal-head">
          <h2 id="suggest-hours-title">${t("hoursSuggestTitle")}</h2>
          <button type="button" class="feedback-close" id="suggest-hours-close" aria-label="${t("close")}">×</button>
        </div>
        <form id="suggest-hours-form" novalidate>
          <p class="disclaimer">${t("hoursSuggestHelp")}</p>
          <table class="hours-suggest-table">
            <thead><tr><th></th><th></th><th>${t("hoursOpen")}</th><th>${t("hoursClose")}</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p class="disclaimer" id="suggest-hours-msg" hidden></p>
          <div class="form-actions"><button type="submit" class="btn btn-sun btn-block" id="suggest-hours-submit">${t("hoursSubmit")}</button></div>
        </form>
      </div>
    </div>`);
    const form = document.getElementById("suggest-hours-form");
    const msg = document.getElementById("suggest-hours-msg");
    const show = (text, err) => { msg.hidden = false; msg.textContent = text; msg.classList.toggle("error", !!err); };
    document.getElementById("suggest-hours-close").addEventListener("click", close);
    document.getElementById("suggest-hours-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "suggest-hours-modal") close();
    });
    form.querySelectorAll("input[data-closed]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const d = cb.getAttribute("data-closed");
        const dis = cb.checked;
        const o = form.querySelector(`[data-open="${d}"]`);
        const c = form.querySelector(`[data-close="${d}"]`);
        if (o) o.disabled = dis;
        if (c) c.disabled = dis;
      });
    });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const days = {};
      let any = false;
      HOURS_DAYS.forEach((d) => {
        if (form.querySelector(`[data-closed="${d}"]`).checked) { days[d] = "closed"; any = true; return; }
        const open = (form.querySelector(`[data-open="${d}"]`).value || "").trim();
        const close = (form.querySelector(`[data-close="${d}"]`).value || "").trim();
        if (open || close) { days[d] = { open: open || undefined, close: close || undefined }; any = true; }
        else days[d] = null;
      });
      if (!any) { show(t("hoursNeedTimes"), true); return; }
      const body = { device: (window.PLStore && PLStore.deviceId && PLStore.deviceId()) || localStorage.getItem("pinthawaii.deviceId") || "", barId: bar.id, days: days };
      const btn = document.getElementById("suggest-hours-submit");
      if (btn) btn.disabled = true;
      fetch("/api/community.php?do=suggest_hours", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then((r) => r.json().then((j) => ({ status: r.status, j })))
        .then(({ status, j }) => {
          if (j && j.ok) { toast(t("hoursThanks")); close(); }
          else if (status === 429 || (j && j.error === "rate_limited")) show(t("hoursRateLimited"), true);
          else show(t("hoursError"), true);
        })
        .catch(() => show(t("hoursError"), true))
        .finally(() => { if (btn) btn.disabled = false; });
    });
  }


  function legalPack() {
    const pack = (window.PLLegal && (window.PLLegal[state.lang] || window.PLLegal.en)) || {};
    return pack;
  }
  function legalText(key) {
    const v = legalPack()[key];
    return v != null ? v : (typeof t === "function" ? t(key) : key);
  }
  function linkFeedback(escapedText) {
    const href = "#/feedback";
    const needles = [
      "the site’s feedback form",
      "the site's feedback form",
      "el formulario de comentarios del sitio",
      "usad el formulario de comentarios del sitio",
      "Tell us",
      "Dínoslo",
    ];
    let out = escapedText;
    for (const n of needles) {
      if (out.includes(n)) {
        out = out.replace(n, `<a href="${href}">${n}</a>`);
        break;
      }
    }
    return out;
  }
  function legalParasHtml(arr) {
    return (arr || []).map((p) => iosFilterText(p)).filter(Boolean).map((p) => `<p>${linkFeedback(esc(p))}</p>`).join("");
  }
  function legalFooter() {
    const installLine = (!hideInstallChrome() && !installBannerDismissed())
      ? (isIosDevice()
          ? `<p class="install-foot" data-install-foot><a class="install-foot-btn" data-install-app href="${esc(APP_STORE_URL)}" target="_blank" rel="noopener">${esc(t("installApp"))}</a></p>`
          : isAndroidDevice()
          ? `<p class="install-foot" data-install-foot><a class="install-foot-btn" data-install-app href="${esc(androidTesterUrl())}">${esc(t("installApp"))}</a></p>`
          : `<p class="install-foot" data-install-foot><button type="button" class="install-foot-btn" data-install-app>${esc(t("installAndroidApp"))}</button></p>`)
      : "";
    return `${installLine}<p class="sources"><a href="#/privacy">${esc(legalText("privacyTitle"))}</a> · <a href="#/disclaimer">${esc(legalText("legalTitle"))}</a> ${IOS_APP ? "" : ` · <a href="#/terms">${esc(legalText("termsTitle"))}</a> · <a href="#/list">${t("listYourBar")}</a>`}</p>
      <p class="price-estimates-foot">${priceEstimatesFootHtml()}</p>
      <p class="legal-foot">${esc(legalText("ageNotice"))} · ${esc(legalText("drinkResp"))}</p>`;
  }
  function priceCheckLine() {
    return `<p class="price-check">${esc(legalText("priceCheck"))}</p>`;
  }
  function contactUsButton(bar) {
    const barId = bar && bar.id ? esc(bar.id) : "";
    const barName = bar && bar.name ? esc(bar.name) : "";
    return `<p class="contact-us-row"><button type="button" class="btn btn-sea btn-block" id="open-contact" data-contact-bar="${barId}" data-contact-bar-name="${barName}">${esc(t("contactUs"))}</button></p>`;
  }

  function featuredPool() {
    const inView = filteredBars().filter((b) => b.featured);
    if (inView.length) return inView;
    if (state.vtags.length) return []; // v95: venue-tag filters on (Kids welcome, Step-free): no fallback to other featured bars
    return listedBars().filter((b) => b.featured);
  }
  function featuredLastId() {
    try { return localStorage.getItem(STORAGE.featuredLast) || ""; }
    catch (err) { return ""; }
  }
  function setFeaturedLastId(id) {
    try { if (id) localStorage.setItem(STORAGE.featuredLast, id); }
    catch (err) { /* ignore: rotation still works for this visit */ }
  }
  function sortFeatured(pool) {
    return (pool || []).slice().sort((a, b) => a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)));
  }
  function rotateFeatured(pool, advance) {
    const list = sortFeatured(pool);
    if (!list.length) return { bar: null, pool: list, index: 0 };
    let idx = list.findIndex((b) => b.id === featuredLastId());
    if (advance) {
      idx = idx < 0 ? 0 : (idx + 1) % list.length;
      setFeaturedLastId(list[idx].id);
    } else if (idx < 0) {
      idx = 0;
    }
    return { bar: list[idx], pool: list, index: idx };
  }
  function featuredDotsHtml(pick) {
    if (!pick || pick.pool.length < 2) return "";
    return `<div class="featured-dots" role="tablist" aria-label="${esc(t("featured"))}">`
      + pick.pool.map((b, i) => {
        const on = i === pick.index;
        const label = t("featuredDotAria", { n: String(i + 1), total: String(pick.pool.length), name: b.name });
        return `<button type="button" class="featured-dot${on ? " is-on" : ""}" role="tab" data-feat-dot="${esc(b.id)}"`
          + ` aria-label="${esc(label)}" aria-selected="${on ? "true" : "false"}"${on ? " aria-current=\"true\"" : ""}></button>`;
      }).join("")
      + `</div>`;
  }

  let featuredShuffleKey = "";
  let featuredShuffleIds = [];
  function shuffledFeaturedPool(pool) {
    const list = (pool || []).filter((b) => b && b.featured);
    const key = list.map((b) => b.id).slice().sort().join("|");
    if (key !== featuredShuffleKey) {
      featuredShuffleKey = key;
      const arr = list.slice();
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      featuredShuffleIds = arr.map((b) => b.id);
    }
    const byId = new Map(list.map((b) => [b.id, b]));
    return featuredShuffleIds.map((id) => byId.get(id)).filter(Boolean);
  }
  function featuredCarouselHtml(maps) {
    const pool = shuffledFeaturedPool(featuredPool());
    if (!pool.length) return "";
    const cards = pool.map((bar) => barCard(bar, maps)).join("");
    const dots = pool.length < 2 ? "" : (`<div class="feat-carousel-dots" role="tablist" aria-label="${esc(t("featuredSection"))}">`
      + pool.map((b, i) => {
        const label = t("featuredDotAria", { n: String(i + 1), total: String(pool.length), name: b.name });
        return `<button type="button" class="feat-dot${i === 0 ? " is-on" : ""}" role="tab" data-feat-slide="${i}" aria-label="${esc(label)}" aria-selected="${i === 0 ? "true" : "false"}"></button>`;
      }).join("")
      + `</div>`);
    return `<section class="feat-carousel" aria-label="${esc(t("featuredSection"))}">`
      + `<h2 class="feat-carousel-title">${esc(t("featuredSection"))}</h2>`
      + `<div class="feat-carousel-track" id="feat-carousel-track" data-noswipe>${cards}</div>`
      + dots
      + `</section>`;
  }
  function featureYourBarCtaHtml() {
    if (IOS_APP || !paidListingsEnabled()) return "";
    return `<a class="feat-cta" href="#/list">${esc(t("featureYourBar"))}<small>${esc(t("featureYourBarPrice"))}</small></a>`;
  }

  let featuredTimer = null;
  function stopFeaturedRotate() {
    if (featuredTimer) { clearInterval(featuredTimer); featuredTimer = null; }
  }
  function bindFeaturedDots() {
    document.querySelectorAll("[data-feat-dot]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute("data-feat-dot");
        if (!id) return;
        setFeaturedLastId(id);
        state._featuredAdvance = false;
        state._featuredHome = true;
        const body = document.querySelector(".screen-body");
        const top = pageScrollTop();
        render();
        const next = document.querySelector(".screen-body");
        pageScrollTop(top);
      });
    });
  }
  function bindFeaturedRotate() {
    bindFeaturedCarousel();
  }
  function bindFeaturedCarousel() {
    stopFeaturedRotate();
    const track = document.getElementById("feat-carousel-track");
    if (!track) return;
    const slides = [...track.querySelectorAll(":scope > a.bar-card")];
    const dots = [...document.querySelectorAll(".feat-carousel-dots [data-feat-slide]")];
    if (!slides.length) return;
    let idx = 0;
    let paused = false;
    let ticking = false;
    const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    function go(i, instant) {
      if (!slides.length) return;
      idx = ((i % slides.length) + slides.length) % slides.length;
      const el = slides[idx];
      const left = el.offsetLeft - track.offsetLeft;
      if (typeof track.scrollTo === "function") {
        track.scrollTo({ left: left, behavior: (instant || reduce) ? "auto" : "smooth" });
      } else {
        track.scrollLeft = left;
      }
      dots.forEach((d, n) => {
        const on = n === idx;
        d.classList.toggle("is-on", on);
        d.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
    function syncFromScroll() {
      let best = 0, bestDist = Infinity;
      const mid = track.scrollLeft + track.clientWidth / 2;
      slides.forEach((el, i) => {
        const c = el.offsetLeft - track.offsetLeft + el.offsetWidth / 2;
        const d = Math.abs(c - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      idx = best;
      dots.forEach((d, n) => {
        const on = n === idx;
        d.classList.toggle("is-on", on);
        d.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
    track.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; syncFromScroll(); });
    }, { passive: true });
    track.addEventListener("pointerdown", () => { paused = true; });
    track.addEventListener("pointerup", () => { paused = false; });
    track.addEventListener("pointercancel", () => { paused = false; });
    track.addEventListener("pointerleave", () => { paused = false; });
    dots.forEach((d) => {
      d.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const n = Number(d.getAttribute("data-feat-slide"));
        if (Number.isFinite(n)) go(n, false);
      });
    });
    if (!reduce && slides.length > 1) {
      featuredTimer = setInterval(() => {
        if (paused || document.hidden) return;
        if (parseRoute().path !== "home") { stopFeaturedRotate(); return; }
        if (state.feedbackOpen || state.priceSheet) return;
        const modal = document.getElementById("modal-root");
        if (modal && modal.children.length) return;
        go(idx + 1, false);
      }, 3500);
    }
  }
  /* v91.5: rotate the featured card (and the featured rows at the top of the
     list) in place. v91 rebuilt the whole of #view every 8 s, which re-ran every
     chip, the gauge, search and loyalty bindings and caused the regular hitch. */
  function softRefreshHome() {
    const route = parseRoute();
    if (route.path !== "home" && route.path) return;
    const body = document.querySelector("#view .screen-body");
    if (!body) { render(); return; }
    beginRenderCache();
    const top = pageScrollTop();
    const tpl = document.createElement("template");
    tpl.innerHTML = screenHome();
    const parts = [".feat-carousel", ".featured-slot", ".featured-card.placeholder-feature", "#featured-pick", ".bar-list", ".home-bar-count", ".active-filters-count"];
    let ok = true;
    parts.forEach((sel) => {
      const n = tpl.content.querySelector(sel);
      const o = body.querySelector(sel);
      if (!n && !o) return;
      if (!n || !o) { ok = false; return; }
      o.replaceWith(n);
    });
    if (!ok) {
      render();
      const nb = document.querySelector(".screen-body");
      pageScrollTop(top);
      return;
    }
    applyDynamicStyles(body);
    pageScrollTop(top);
    bindFeaturedCarousel();
    bindHomeList();
    paintHomeGauge({ animate: false });
  }

  function inCurrentTownFilter(bar) {
    if (!bar) return false;
    if (state.townId === "other") {
      const town = townById(bar.townId);
      return !!(town && town.group === "other");
    }
    if (state.townId !== "all" && state.townId !== islandAllId() && bar.townId !== state.townId) return false;
    return venueOnCurrentIsland(bar);
  }
  function featuredPickPool() {
    return sortFeatured(listedBars().filter((b) => b.featured && inCurrentTownFilter(b)));
  }
  function featuredPickHasPrice(bar, drinkId) {
    const price = barOwnPrice(bar, drinkId);
    return !!(price && price.price != null && !price.areaAverage);
  }
  function featuredPickBar(pool, advance) {
    const list = pool || featuredPickPool();
    if (!list.length) return null;
    const drinkId = homeGaugeDrink();
    let idx = list.findIndex((b) => b.id === state._featuredPickId);
    if (advance) idx = idx < 0 ? 0 : (idx + 1) % list.length;
    else if (idx < 0) idx = 0;
    for (let i = 0; i < list.length; i++) {
      const j = (idx + i) % list.length;
      if (featuredPickHasPrice(list[j], drinkId)) {
        state._featuredPickId = list[j].id;
        return list[j];
      }
    }
    state._featuredPickId = list[idx].id;
    return list[idx];
  }
  function featuredPickTextHtml(bar) {
    if (!bar) return "";
    const drinkId = homeGaugeDrink();
    const price = barOwnPrice(bar, drinkId);
    const happy = isHappyNow(bar) ? ` <span class="featured-pick-hh">${esc(t("featuredPickHappy"))}</span>` : "";
    if (!price || price.price == null || price.areaAverage) {
      return `${esc(t("featuredPickNoPrice", { name: bar.name }))}${happy}`;
    }
    const est = priceTagHtml(price);
    const line = t("featuredPick", {
      name: bar.name,
      drink: t(drinkId),
      price: euro(price.price)
    });
    return `${esc(line)}${est}${happy}`;
  }
  function featuredPickHtml() {
    const pool = featuredPickPool();
    if (!pool.length) return "";
    const bar = featuredPickBar(pool, false);
    if (!bar) return "";
    const label = featuredPickTextHtml(bar).replace(/<[^>]+>/g, "");
    return `<a class="featured-pick" id="featured-pick" href="#/bar/${esc(bar.id)}" aria-label="${esc(label)}">${featuredPickTextHtml(bar)}</a>`;
  }
  let featuredPickTimer = null;
  let featuredPickFadeTimer = null;
  function stopFeaturedPickRotate() {
    if (featuredPickTimer) { clearInterval(featuredPickTimer); featuredPickTimer = null; }
    if (featuredPickFadeTimer) { clearTimeout(featuredPickFadeTimer); featuredPickFadeTimer = null; }
  }
  function paintFeaturedPick(bar) {
    const el = document.getElementById("featured-pick");
    if (!el || !bar) return;
    el.href = "#/bar/" + bar.id;
    el.innerHTML = featuredPickTextHtml(bar);
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    el.classList.remove("is-fading");
  }
  function advanceFeaturedPickLine() {
    const el = document.getElementById("featured-pick");
    const pool = featuredPickPool();
    if (!el || pool.length < 2) return;
    const next = featuredPickBar(pool, true);
    if (!next) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { paintFeaturedPick(next); return; }
    if (featuredPickFadeTimer) { clearTimeout(featuredPickFadeTimer); featuredPickFadeTimer = null; }
    const finish = () => {
      el.removeEventListener("transitionend", finish);
      if (featuredPickFadeTimer) { clearTimeout(featuredPickFadeTimer); featuredPickFadeTimer = null; }
      paintFeaturedPick(next);
    };
    el.addEventListener("transitionend", finish);
    el.classList.add("is-fading");
    featuredPickFadeTimer = setTimeout(finish, 480);
  }
  function bindFeaturedPick() {
    stopFeaturedPickRotate();
  }
  let gaugeFlickTimer = null;
  function stopGaugeFlick() {
    if (gaugeFlickTimer) { clearInterval(gaugeFlickTimer); gaugeFlickTimer = null; }
  }
  function homeGaugeBusy() {
    if (document.hidden) return true;
    if (parseRoute().path !== "home") return true;
    if (state.feedbackOpen || state.priceSheet) return true;
    const modal = document.getElementById("modal-root");
    return !!(modal && modal.children.length);
  }
  function paintHomeGauge(opts) {
    const wrap = document.querySelector(".gauge-wrap");
    if (!wrap) return;
    const drinkId = homeGaugeDrink();
    const local = localAverage(drinkId);
    const island = islandAverage(drinkId);
    const range = gaugeRangeFor(drinkId);
    const gaugeValue = local ? local.avg : (island && (island.currency === "USD" || island.currency === "EUR") ? island.price : null);
    const verdictKey = gaugeValue != null ? gaugeVerdictKey(gaugeValue, island, range) : "";
    const priceEl = wrap.querySelector(".gauge-price");
    if (priceEl) {
      priceEl.textContent = gaugeValue != null ? euro(gaugeValue) : "—";
    }
    const verdictEl = wrap.querySelector(".gauge-verdict");
    if (verdictEl) {
      verdictEl.className = "gauge-verdict " + (verdictKey || "");
      verdictEl.textContent = verdictKey ? t(verdictKey) : "";
    }
    const labelEl = wrap.querySelector(".gauge-avg-label");
    if (labelEl) labelEl.textContent = gaugeValue != null ? gaugeAvgLabel(drinkId, drinksGaugeLatest(local, island)) : t("noLocalAvg");
    const dial = wrap.querySelector(".gauge-dial");
    const needle = wrap.querySelector(".gauge-needle");
    const prevAng = needle ? (needle.style.getPropertyValue("--needle-angle") || (needle.getAttribute("data-needle-angle") + "deg")) : "";
    if (dial && gaugeValue != null) {
      const ends = dial.querySelector(".gauge-ends");
      const endsHtml = ends ? ends.outerHTML : "";
      dial.innerHTML = gaugeSVG(gaugeValue, range, island) + endsHtml;
    }
    const newNeedle = wrap.querySelector(".gauge-needle");
    const nextAng = newNeedle && newNeedle.getAttribute("data-needle-angle") != null
      ? (newNeedle.getAttribute("data-needle-angle") + "deg")
      : "";
    const animate = !!(opts && opts.animate && prevAng && nextAng && prevAng !== nextAng && !prefersReducedMotion());
    if (newNeedle && animate) {
      wrap.classList.add("is-rotating");
      newNeedle.style.animation = "none";
      newNeedle.style.setProperty("--needle-angle", prevAng);
      newNeedle.style.transform = "rotate(" + prevAng + ")";
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          newNeedle.style.setProperty("--needle-angle", nextAng);
          newNeedle.style.transform = "rotate(" + nextAng + ")";
        });
      });
    } else {
      applyDynamicStyles(wrap);
    }
    document.querySelectorAll("[data-drink]").forEach((btn) => {
      btn.classList.toggle("on", btn.getAttribute("data-drink") === drinkId);
    });
    if (opts && opts.advanceFeatured) advanceFeaturedPickLine();
    else {
      const bar = featuredPickBar(featuredPickPool(), false);
      if (bar) paintFeaturedPick(bar);
    }
  }
  function bindGaugeFlick() {
    stopGaugeFlick();
    state._gaugeReady = true;
    if (!document.querySelector(".gauge-wrap")) return;
    if (prefersReducedMotion()) return;
    if (gaugeFlickDrinks().length < 2 && featuredPickPool().length < 2) return;
    gaugeFlickTimer = setInterval(() => {
      if (homeGaugeBusy()) {
        if (parseRoute().path !== "home") stopGaugeFlick();
        return;
      }
      if (state._gaugeFlickResumeAt && Date.now() < state._gaugeFlickResumeAt) return;
      const list = gaugeFlickDrinks();
      if (list.length >= 2) {
        state.gaugeDrink = nextGaugeFlickDrink();
        paintHomeGauge({ animate: true, advanceFeatured: true });
      } else {
        advanceFeaturedPickLine();
      }
    }, GAUGE_FLICK_MS);
  }

  /* ---------- search (client-side only; queries are not stored or sent) ---------- */
  let searchTimer = null;
  const DRINK_ALIASES = {
    lager: ["beer", "cerveza", "pinta", "cana"],
    cider: ["sidra"],
    guinness: [],
    wine: ["vino", "copa"],
    cocktails: ["cocteles", "combinados"],
    shots: ["chupitos", "chupito"],
    spirits: ["destilados", "licores", "licor", "whisky", "whiskey", "gin", "ginebra", "ron", "rum", "vodka", "brandy", "spirit"],
    craft: ["artesanal"],
    zero: ["0%", "0.0", "0,0", "alcohol-free", "alcohol free", "sin alcohol", "mocktail", "non-alcoholic", "non alcoholic", "cero", "sin alco"]
  };
  const FOOD_ALIASES = {
    snacks: ["snack", "tentempies"],
    tapas: ["tapa"],
    burgers: ["burger", "hamburguesa", "hamburguesas"],
    pizza: ["pizzas"],
    "irish-british": ["irish", "british", "irlandesa", "britanica"],
    "full-breakfast": ["breakfast", "desayuno", "full english"],
    "sunday-roast": ["roast", "asado"],
    seafood: ["marisco", "pescado"],
    canarian: ["canaria", "canario"],
    vegetarian: ["vegetariana", "vegetariano", "veggie"]
  };

  function foldText(s) {
    return String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  }
  function foldIndexMap(orig) {
    const s = String(orig || "");
    let folded = "";
    const map = [];
    for (let i = 0; i < s.length; i++) {
      const piece = s[i].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      for (let j = 0; j < piece.length; j++) {
        folded += piece[j];
        map.push(i);
      }
    }
    return { folded, map };
  }
  function highlightMatch(orig, q) {
    const query = foldText(q);
    if (!query) return esc(orig);
    const { folded, map } = foldIndexMap(orig);
    const at = folded.indexOf(query);
    if (at < 0) return esc(orig);
    const start = map[at];
    const endIdx = map[at + query.length - 1];
    const end = endIdx == null ? orig.length : endIdx + 1;
    return esc(orig.slice(0, start)) + "<span class=\"search-hl\">" + esc(orig.slice(start, end)) + "</span>" + esc(orig.slice(end));
  }
  function matchScore(foldedHay, q) {
    if (!q) return -1;
    if (foldedHay.startsWith(q)) return 0;
    const idx = foldedHay.indexOf(q);
    if (idx < 0) return -1;
    if (idx > 0 && /[\s\-\/]/.test(foldedHay[idx - 1])) return 1;
    return 2 + idx / 1000;
  }
  function bestScore(fields, q) {
    let best = -1;
    (fields || []).forEach((f) => {
      const s = matchScore(foldText(f), q);
      if (s >= 0 && (best < 0 || s < best)) best = s;
    });
    return best;
  }
  function barSuggestPrice(bar) {
    const p = displayedOwnListPrice(bar);
    if (!p || p.price == null) return "<span class=\"search-price search-price-none\">" + esc(t("noPriceYet")) + "</span>";
    const est = p.areaAverage ? "" : priceTagHtml(p);
    return "<span class=\"search-price\">" + euro(p.price) + est + "</span>";
  }
  function foodInfo(bar) {
    if (!bar) return { serves: "unknown", types: [], official: false };
    const flag = (window.PLStore && PLStore.barFlags) ? (PLStore.barFlags(bar.id) || {}) : {};
    let serves = flag.servesFood === "yes" || flag.servesFood === "no" ? flag.servesFood : "unknown";
    let types = Array.isArray(flag.foodTypes) ? flag.foodTypes.slice() : [];
    let official = serves === "yes" || serves === "no";
    if (!official) {
      const catServes = bar.servesFood === "yes" || bar.servesFood === "no" ? bar.servesFood : "unknown";
      const catTypes = Array.isArray(bar.foodTypes) ? bar.foodTypes.slice() : [];
      serves = catServes;
      types = catServes === "yes" ? catTypes : [];
      official = serves === "yes" || serves === "no";
    }
    if (serves === "no") return { serves: "no", types: [], official: true };
    if (serves === "yes") {
      const allow = (window.PLStore && PLStore.FOOD_TYPES) ? PLStore.FOOD_TYPES.map((x) => x.id) : types;
      types = types.filter((id) => allow.indexOf(id) >= 0);
      return { serves: "yes", types, official: true };
    }
    const counts = (window.PLStore && PLStore.foodTypeCounts) ? PLStore.foodTypeCounts(bar.id) : {};
    const vis = ((window.PLStore && PLStore.FOOD_TYPES) ? PLStore.FOOD_TYPES : []).filter((ft) => (counts[ft.id] || 0) > 0).map((ft) => ft.id);
    if (vis.length) return { serves: "yes", types: vis, official: false, counts };
    return { serves: "unknown", types: [], official: false };
  }
  function foodTypeKey(id) {
    const row = ((window.PLStore && PLStore.FOOD_TYPES) || []).find((ft) => ft.id === id);
    return row ? row.key : id;
  }
  function foodChipsHtml(bar, compact) {
    const info = foodInfo(bar);
    if (info.serves !== "yes") return "";
    const chips = info.types.length
      ? info.types.map((id) => "<span class=\"tag food\">" + esc(t(foodTypeKey(id))) + "</span>").join(" ")
      : "<span class=\"tag food\">" + esc(t("servesFood")) + "</span>";
    return "<div class=\"food-chips" + (compact ? " food-chips-compact" : "") + "\">" + chips + "</div>";
  }
  function foodFilterChip() {
    const on = state.foodFilter && state.foodFilter !== "all";
    return "<div class=\"chip-row\" data-nosnippet><div class=\"chip-label\">" + t("foodHeading") + "</div>"
      + "<div class=\"chips\">"
      + "<button type=\"button\" class=\"chip" + (on ? " on" : "") + "\" data-food=\"yes\">" + t("servesFood") + "</button>"
      + "<button type=\"button\" class=\"chip" + (state.coffee ? " on" : "") + "\" data-coffee=\"1\" aria-pressed=\"" + (state.coffee ? "true" : "false") + "\">" + t("servesCoffee") + "</button>"
      + "</div></div>";
  }
  function collectSuggestions(qraw) {
    const q = foldText(qraw);
    if (!q) return [];
    const bars = [];
    listedBars().forEach((bar) => {
      const town = townById(bar.townId);
      const fields = [bar.name, bar.address, town && town.name, town && town.nameEs, bar.id];
      const score = bestScore(fields, q);
      if (score < 0) return;
      bars.push({ kind: "bar", id: bar.id, score, bar, label: bar.name, sub: barTownLabel(bar) });
    });
    bars.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    const towns = [];
    (state.data.towns || []).forEach((tn) => {
      const fields = [tn.name, tn.nameEs, tn.id].concat(tn.aliases || []);
      const score = bestScore(fields, q);
      if (score < 0) return;
      towns.push({ kind: "town", id: tn.id, score, label: state.lang === "es" ? (tn.nameEs || tn.name) : tn.name });
    });
    towns.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    const drinks = [];
    (state.data.drinks || []).forEach((d) => {
      const aliases = DRINK_ALIASES[d.id] || [];
      const fields = [d.id, t(d.id)].concat(aliases);
      const score = bestScore(fields, q);
      if (score < 0) return;
      drinks.push({ kind: "drink", id: d.id, score, label: t(d.id) });
    });
    drinks.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    const foods = [];
    const headScore = bestScore(["food", "comida", t("servesFood"), t("foodHeading")], q);
    if (headScore >= 0) foods.push({ kind: "food", id: "yes", score: headScore, label: t("servesFood") });
    ((window.PLStore && PLStore.FOOD_TYPES) ? PLStore.FOOD_TYPES : []).forEach((ft) => {
      const aliases = FOOD_ALIASES[ft.id] || [];
      const fields = [ft.id, t(ft.key)].concat(aliases);
      const score = bestScore(fields, q);
      if (score < 0) return;
      foods.push({ kind: "food", id: ft.id, score, label: t(ft.key) });
    });
    foods.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    const order = { bar: 0, town: 1, drink: 2, food: 3 };
    const picked = bars.concat(towns, drinks, foods).sort((a, b) => a.score - b.score).slice(0, 8);
    picked.sort((a, b) => (order[a.kind] - order[b.kind]) || a.score - b.score || a.label.localeCompare(b.label));
    return picked;
  }
  function homeSearchHtml() {
    const q = state.searchQ || "";
    const open = !!(state.searchOpen && foldText(q));
    return "<div class=\"home-search\" id=\"home-search\">"
      + "<label class=\"visually-hidden\" for=\"home-search-input\">" + esc(t("searchAria")) + "</label>"
      + "<div class=\"home-search-wrap\">"
      + "<input type=\"search\" id=\"home-search-input\" class=\"home-search-input\" autocomplete=\"off\" spellcheck=\"false\""
      + " placeholder=\"" + esc(t("searchPlaceholder")) + "\" value=\"" + esc(q) + "\""
      + " role=\"combobox\" aria-autocomplete=\"list\" aria-expanded=\"" + (open ? "true" : "false") + "\""
      + " aria-controls=\"home-search-list\" aria-haspopup=\"listbox\">"
      + "<button type=\"button\" class=\"home-search-clear\" id=\"home-search-clear\" aria-label=\"" + esc(t("searchClear")) + "\"" + (q ? "" : " hidden") + ">×</button>"
      + "</div>"
      + "<div id=\"home-search-list\" class=\"home-search-list\" role=\"listbox\"" + (open ? "" : " hidden") + "></div>"
      + "</div>";
  }
  function suggestionsHtml(items, q, active) {
    if (!items.length) {
      return "<div class=\"search-empty\" role=\"option\" id=\"home-search-empty\" aria-disabled=\"true\">" + esc(t("searchNoMatches")) + "</div>";
    }
    const labels = { bar: t("searchBars"), town: t("searchTowns"), drink: t("searchDrinks"), food: t("searchFood") };
    let last = "";
    let html = "";
    items.forEach((item, i) => {
      if (item.kind !== last) {
        last = item.kind;
        html += "<div class=\"search-group\" role=\"presentation\">" + esc(labels[item.kind] || item.kind) + "</div>";
      }
      const on = i === active ? " aria-selected=\"true\" class=\"search-opt on\"" : " aria-selected=\"false\" class=\"search-opt\"";
      let body = "<span class=\"search-opt-name\">" + highlightMatch(item.label, q) + "</span>";
      if (item.kind === "bar") {
        body += "<span class=\"search-opt-sub\">" + highlightMatch(item.sub || "", q) + " " + barSuggestPrice(item.bar) + "</span>";
      }
      html += "<div role=\"option\" id=\"home-search-opt-" + i + "\"" + on + " data-sug=\"" + i + "\" data-kind=\"" + item.kind + "\" data-id=\"" + esc(item.id) + "\">" + body + "</div>";
    });
    return html;
  }
  function updateHomeSuggestions() {
    const input = document.getElementById("home-search-input");
    const list = document.getElementById("home-search-list");
    const clear = document.getElementById("home-search-clear");
    if (!input || !list) return;
    const q = input.value;
    state.searchQ = q;
    const items = foldText(q) ? collectSuggestions(q) : [];
    state._searchItems = items;
    if (state.searchActive >= items.length) state.searchActive = items.length ? items.length - 1 : -1;
    const open = !!(state.searchOpen && foldText(q));
    list.hidden = !open;
    input.setAttribute("aria-expanded", open ? "true" : "false");
    if (clear) clear.hidden = !String(q || "").length;
    if (!open) {
      input.removeAttribute("aria-activedescendant");
      list.innerHTML = "";
      return;
    }
    list.innerHTML = suggestionsHtml(items, q, state.searchActive);
    if (state.searchActive >= 0) input.setAttribute("aria-activedescendant", "home-search-opt-" + state.searchActive);
    else input.removeAttribute("aria-activedescendant");
  }
  function applySuggestion(item) {
    if (!item) return;
    state.searchOpen = false;
    state.searchActive = -1;
    if (item.kind === "bar") {
      state.searchQ = "";
      state.searchFilter = "";
      go("#/bar/" + item.id);
      return;
    }
    if (item.kind === "town") {
      state.townId = item.id;
      state.searchQ = "";
      state.searchFilter = "";
      render();
      return;
    }
    if (item.kind === "drink") {
      state.drink = item.id || "all";
      state.gaugeDrink = (state.drink === "all") ? "lager" : state.drink;
      state.searchQ = "";
      state.searchFilter = "";
      render();
      return;
    }
    if (item.kind === "food") {
      state.foodFilter = item.id;
      state.searchQ = "";
      state.searchFilter = "";
      render();
    }
  }
  function applySearchFilter(q) {
    state.searchQ = q;
    state.searchFilter = q;
    state.searchOpen = false;
    state.searchActive = -1;
    render();
  }
  function bindHomeSearch() {
    const input = document.getElementById("home-search-input");
    if (!input) return;
    const clear = document.getElementById("home-search-clear");
    const list = document.getElementById("home-search-list");
    const box = document.getElementById("home-search");
    input.addEventListener("input", () => {
      state.searchQ = input.value;
      state.searchOpen = true;
      state.searchActive = -1;
      if (clear) clear.hidden = !String(input.value || "").length;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(updateHomeSuggestions, 100);
    });
    input.addEventListener("focus", () => {
      state.searchOpen = true;
      updateHomeSuggestions();
    });
    input.addEventListener("keydown", (e) => {
      const items = state._searchItems || [];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        state.searchOpen = true;
        if (!items.length) { updateHomeSuggestions(); return; }
        if (e.key === "ArrowDown") state.searchActive = state.searchActive < items.length - 1 ? state.searchActive + 1 : 0;
        else state.searchActive = state.searchActive <= 0 ? items.length - 1 : state.searchActive - 1;
        updateHomeSuggestions();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        state.searchOpen = false;
        state.searchActive = -1;
        updateHomeSuggestions();
        input.blur();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (state.searchOpen && state.searchActive >= 0 && items[state.searchActive]) applySuggestion(items[state.searchActive]);
        else applySearchFilter(input.value);
      }
    });
    if (list) {
      list.addEventListener("mousedown", (e) => {
        const opt = e.target.closest("[data-sug]");
        if (!opt) return;
        e.preventDefault();
        const items = state._searchItems || [];
        applySuggestion(items[Number(opt.getAttribute("data-sug"))]);
      });
    }
    if (clear) {
      clear.addEventListener("click", () => {
        state.searchQ = "";
        state.searchFilter = "";
        state.searchOpen = false;
        state.searchActive = -1;
        render();
      });
    }
    if (!state._searchDocBound) {
      state._searchDocBound = true;
      document.addEventListener("click", (ev) => {
        const wrap = document.getElementById("home-search");
        if (!wrap || wrap.contains(ev.target)) return;
        if (state.searchOpen) {
          state.searchOpen = false;
          state.searchActive = -1;
          updateHomeSuggestions();
        }
      });
    }
    if (state.searchOpen && state.searchQ) updateHomeSuggestions();
    if (state.searchQ && state.searchOpen) {
      try { input.focus(); } catch (err) { /* ignore */ }
    }
  }
  function bindFoodSuggest() {
    const tick = document.getElementById("food-serves");
    const wrap = document.getElementById("food-types-wrap");
    const submit = document.getElementById("food-submit");
    if (tick && wrap) {
      tick.addEventListener("change", () => { wrap.hidden = !tick.checked; });
    }
    if (submit) {
      submit.addEventListener("click", () => {
        if (!tick || !tick.checked) return;
        const types = [...document.querySelectorAll("#food-types-wrap input[name=food-type]:checked")].map((el) => el.value);
        if (!types.length) { toast(t("foodNeedType")); return; }
        const route = parseRoute();
        const res = PLStore.suggestFood(route.id, types);
        if (res && res.error === "need_type") { toast(t("foodNeedType")); return; }
        toast(t("foodThanks"));
        render();
      });
    }
  }

  function homeBarCountHtml() {
    const townId = state.townId;
    if (townId && townId !== "all") {
      const townBars = listedBars().filter((bar) => {
        if (townId === "other") {
          const town = townById(bar.townId);
          return !!(town && town.group === "other");
        }
        return bar.townId === townId;
      });
      const n = townBars.length;
      const townName = townId === "other" ? t("otherTowns") : (townLabel(townById(townId)) || townId);
      const key = n === 1 ? "barsListedTownOne" : (townBars.some(isRestaurant) ? "placesListedTown" : "barsListedTown");
      return `<p class="home-bar-count">${esc(t(key, { n: String(n), town: townName }))}</p>`;
    }
    const all = listedBars().filter(venueOnCurrentIsland);
    const n = all.length;
    const key = n === 1 ? "barsListedIslandOne" : (all.some(isRestaurant) ? "placesListedIsland" : "barsListedIsland");
    return `<p class="home-bar-count">${esc(t(key, { n: String(n), place: currentIsland().name || "" }))}</p>`;
  }


  function stayListPrice(bar) {
    const prev = state.drink;
    state.drink = "all";
    try { return listPrice(bar); }
    finally { state.drink = prev; }
  }
  function loadSavedStay() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE.stayAt) || "null");
      if (raw && raw.id && raw.lat != null && (raw.lon != null || raw.lng != null)) {
        return {
          id: String(raw.id),
          name: raw.name || String(raw.id),
          town: raw.town || "",
          lat: Number(raw.lat),
          lon: Number(raw.lon != null ? raw.lon : raw.lng)
        };
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function saveStay(place) {
    state.stayAt = place;
    state.stayShowMore = false;
    state.stayOpen = false;
    state.stayQ = "";
    state.stayActive = -1;
    state.stayRadius = null;
    state.stayRadiusUserSet = false;
    try {
      if (place) localStorage.setItem(STORAGE.stayAt, JSON.stringify(place));
      else localStorage.removeItem(STORAGE.stayAt);
    } catch (e) { /* ignore */ }
  }
  function haversineMetres(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
      + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function formatStayDistance(metres, opts) {
    const m = Math.max(0, Number(metres) || 0);
    const walk = Math.max(1, Math.round(m / 80));
    const short = !!(opts && opts.short);
    let dist;
    if (m < 2000) dist = t("stayAtMetres", { n: String(Math.round(m)) });
    else {
      const km = (m / 1000).toFixed(1);
      dist = t("stayAtKm", { n: state.lang === "es" ? km.replace(".", ",") : km });
    }
    return dist + " · " + t(short ? "stayAtWalkShort" : "stayAtWalk", { n: String(walk) });
  }
  function stayNorm(s) {
    return foldText(s)
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\b(the|el|la|los|las|hotel|hotels|hoteles|apartahotel|apartahoteles|apartamento|apartamentos|apartment|apartments|resort|resorts|suite|suites|hostal|hostales|hostel|hostels|guesthouse|guest house|pension|pensiones)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  let stayResorts = null;
  let stayResortsPromise = null;
  function loadStayResorts() {
    if (stayResorts) return Promise.resolve(stayResorts);
    if (stayResortsPromise) return stayResortsPromise;
    stayResortsPromise = fetch("data/resorts.json?v=91", { credentials: "same-origin" })
      .then((r) => r.ok ? r.json() : [])
      .then((data) => {
        stayResorts = Array.isArray(data) ? data : [];
        return stayResorts;
      })
      .catch(() => {
        stayResortsPromise = null;
        return [];
      });
    return stayResortsPromise;
  }
  function stayMatches(q) {
    const query = stayNorm(q);
    if (query.length < 1) return [];
    const rawFold = foldText(q).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const list = stayResorts || [];
    const scored = [];
    list.forEach((place) => {
      const nameN = stayNorm(place.name);
      const nameF = foldText(place.name).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
      const townN = stayNorm(place.town || "");
      let score = -1;
      if (nameN === query || nameF === rawFold) score = 100;
      else if (nameN.startsWith(query) || nameF.startsWith(rawFold)) score = 80;
      else if (nameN.includes(" " + query) || nameN.includes(query)) score = 60;
      else if (townN === query) score = 40;
      else if (townN.startsWith(query) || (place.town && foldText(place.town).includes(rawFold))) score = 20;
      if (score >= 0) scored.push({ place, score });
    });
    scored.sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));
    return scored.slice(0, 12).map((r) => r.place);
  }
  const STAY_RADII = [
    { metres: 250, key: "stayAtChip250" },
    { metres: 500, key: "stayAtChip500" },
    { metres: 1000, key: "stayAtChip1km" },
    { metres: 2000, key: "stayAtChip2km" },
    { metres: Infinity, key: "stayAtChipAny" }
  ];
  function stayRadiusLabel(metres) {
    const row = STAY_RADII.find((r) => r.metres === metres);
    return row ? t(row.key) : "";
  }
  function stayCountWithin(rows, metres) {
    if (!isFinite(metres)) return rows.length;
    return rows.filter((r) => r.metres <= metres).length;
  }
  function defaultStayRadius(rows) {
    if (stayCountWithin(rows, 1000) > 0) return 1000;
    if (stayCountWithin(rows, 2000) > 0) return 2000;
    return Infinity;
  }
  function stayActiveRadius(rows) {
    if (state.stayRadiusUserSet && state.stayRadius != null) return state.stayRadius;
    return defaultStayRadius(rows);
  }
  function stayBeerPrice(bar) {
    const own = pickLagerOwnPrice(bar, {}) || pickLagerOwnPrice(bar, { includeFaded: true });
    if (own) return own;
    const area = asAreaPrice(areaAverageFor(bar, "lager"), "lager");
    if (area) return area;
    const fallback = pickOwnListPrice(bar, {}) || pickOwnListPrice(bar, { includeFaded: true });
    return fallback && fallback.price ? fallback.price : null;
  }
  function stayResultsFor(place) {
    if (!place || place.lat == null || place.lon == null) {
      return { rows: [], all: [], canMore: false, radius: 1000, total: 0 };
    }
    const all = listedBars().filter((b) => b.lat != null && (b.lng != null || b.lon != null)).map((b) => ({
      bar: b,
      metres: haversineMetres(place.lat, place.lon, b.lat, b.lng != null ? b.lng : b.lon)
    })).sort((a, b) => a.metres - b.metres || a.bar.name.localeCompare(b.bar.name));
    const radius = stayActiveRadius(all);
    const within = all.filter((r) => !isFinite(radius) || r.metres <= radius);
    const limit = state.stayShowMore ? within.length : Math.min(10, within.length);
    return {
      rows: within.slice(0, limit),
      all: within,
      canMore: within.length > 10 && !state.stayShowMore,
      radius,
      total: within.length
    };
  }
  function stayPickerListHtml() {
    const q = state.stayQ || "";
    const items = q ? stayMatches(q) : [];
    if (!q) return "";
    if (!items.length) return `<div class="search-empty" role="option" aria-disabled="true">${esc(t("stayAtNoMatches"))}</div>`;
    return items.map((item, i) => {
      const on = i === state.stayActive ? " aria-selected=\"true\" class=\"search-opt on\"" : " aria-selected=\"false\" class=\"search-opt\"";
      return `<div class="search-opt" role="option" id="stay-opt-${i}" data-stay-id="${esc(item.id)}"${on}><span class="search-opt-name">${esc(item.name)}</span><span class="search-opt-sub">${esc(item.town || "")}</span></div>`;
    }).join("");
  }
  function stayPanelHtml() {
    if (!state.stayOpen) return "";
    const q = state.stayQ || "";
    const clear = state.stayAt
      ? `<p class="stay-at-credit"><button type="button" class="linkish" id="stay-at-clear">${esc(t("stayAtClear"))}</button></p>`
      : "";
    return `<div class="stay-at-panel" id="stay-at-panel">
        <label class="visually-hidden" for="stay-at-input">${esc(t("stayAtAria"))}</label>
        <input type="search" id="stay-at-input" class="stay-at-input" autocomplete="off" spellcheck="false"
          placeholder="${esc(t("stayAtPlaceholder"))}" value="${esc(q)}"
          role="combobox" aria-autocomplete="list" aria-expanded="${q ? "true" : "false"}"
          aria-controls="stay-at-list">
        <div id="stay-at-list" class="home-search-list stay-at-list" role="listbox"${q ? "" : " hidden"}>${stayPickerListHtml()}</div>
        ${clear}
        <p class="sources stay-at-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(t("stayAtCredit"))}</a></p>
      </div>`;
  }
  function stayAtHtml() {
    const place = state.stayAt;
    const open = !!state.stayOpen;
    const panel = stayPanelHtml();
    if (place) {
      const town = place.town || "";
      return `<div class="stay-at" id="stay-at">
        <div class="ws-card">
          <div>
            <div class="ws-card-kicker">🏨 ${esc(t("stayAtYouAre"))}</div>
            <div class="ws-card-name">${esc(place.name)}</div>
            ${town ? `<div class="ws-card-town">${esc(town)}</div>` : ""}
          </div>
          <button type="button" class="ws-chg" id="stay-at-change">${esc(t("stayAtChange"))}</button>
        </div>
        ${state.stayView
          ? `<p class="ws-toggle-row"><button type="button" class="btn btn-ghost btn-sm btn-block" id="stay-at-hide">${esc(t("stayAtShowAll"))}</button></p>`
          : `<p class="ws-toggle-row"><button type="button" class="btn btn-sea btn-block" id="stay-at-show">🏨 ${esc(t("stayAtShowNearest"))}</button></p>`}
        ${panel}
      </div>`;
    }
    if (!open && !panel) return "";
    return `<div class="stay-at" id="stay-at">${panel}</div>`;
  }
  function stayCaptionHtml(info) {
    const any = !isFinite(info.radius);
    const radius = stayRadiusLabel(info.radius);
    const n = info.total;
    const showingTen = !state.stayShowMore && n > 10;
    if (n === 0) return esc(t("stayAtCaptionNone", { radius }));
    if (any) {
      if (showingTen) return esc(t("stayAtCaption10Any"));
      if (n === 1) return esc(t("stayAtCaptionOneAny"));
      return esc(t("stayAtCaptionNAny", { n: String(n) }));
    }
    if (showingTen) return esc(t("stayAtCaption10", { radius }));
    if (n === 1) return esc(t("stayAtCaptionOne", { radius }));
    return esc(t("stayAtCaptionN", { n: String(n), radius }));
  }
  function stayRowHtml(row) {
    const b = row.bar;
    const p = stayBeerPrice(b);
    const hh = isHappyNow(b);
    let priceCol = "";
    if (p && p.price != null) {
      priceCol = `<div class="ws-price-col"><div class="ws-pr">${euro(p.price)}</div><div class="ws-est">${priceSrcHtml(p)}</div></div>`;
    }
    return `<a class="ws-row" href="#/bar/${b.id}" data-bar-id="${esc(b.id)}">
      <div>
        <div class="ws-bn">${esc(b.name)}${hh ? ` <span class="tag hh ws-hh">${esc(t("happyHour"))}</span>` : ""}</div>
        <div class="ws-sub">${esc(formatStayDistance(row.metres, { short: true }))}</div>
      </div>
      ${priceCol}
    </a>`;
  }
  function stayResultsHtml(info) {
    if (!info) return "";
    const chips = STAY_RADII.map((r) => {
      const on = r.metres === info.radius ? " on" : "";
      const val = isFinite(r.metres) ? String(r.metres) : "any";
      return `<button type="button" class="chip${on}" data-stay-radius="${val}">${esc(t(r.key))}</button>`;
    }).join("");
    const more = info.canMore
      ? `<button type="button" class="ws-more" id="stay-at-more">${esc(t("stayAtShowMoreAll", { n: String(info.total), radius: stayRadiusLabel(info.radius) }))}</button>`
      : "";
    const empty = info.total === 0 ? `<div class="empty">${esc(t("stayAtCaptionNone", { radius: stayRadiusLabel(info.radius) }))}</div>` : "";
    return `<div class="chip-label">${esc(t("stayAtDistance"))}</div>
      <div class="stay-radius-row chips" role="group" aria-label="${esc(t("stayAtDistance"))}">${chips}</div>
      <p class="home-bar-count ws-caption">${stayCaptionHtml(info)}</p>
      <div class="ws-list">
        ${info.rows.map(stayRowHtml).join("")}
        ${more}
        ${empty}
      </div>
      <p class="sources stay-at-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(t("stayAtCredit"))}</a></p>`;
  }
  function bindStayAt() {
    const openBtn = document.getElementById("stay-at-open");
    const changeBtn = document.getElementById("stay-at-change");
    const clearBtn = document.getElementById("stay-at-clear");
    const input = document.getElementById("stay-at-input");
    const list = document.getElementById("stay-at-list");
    function pickPlace(place) {
      if (!place) return;
      saveStay({
        id: place.id,
        name: place.name,
        town: place.town || "",
        lat: Number(place.lat),
        lon: Number(place.lon != null ? place.lon : place.lng)
      });
      if (state.stayPickForEvents) {
        state.stayPickForEvents = false;
        setEventArea("stay");
        go("#/events");
        return;
      }
      state.stayView = true;
      render();
    }
    function openPicker() {
      state.stayOpen = true;
      loadStayResorts().then(() => {
        state.stayOpen = true;
        render();
        const later = document.getElementById("stay-at-input");
        if (later) later.focus();
      });
      render();
      const next = document.getElementById("stay-at-input");
      if (next) next.focus();
    }
    if (openBtn) {
      openBtn.addEventListener("click", () => {
        if (state.stayOpen) {
          state.stayOpen = false;
          render();
          return;
        }
        openPicker();
      });
    }
    if (changeBtn) {
      changeBtn.addEventListener("click", () => {
        if (state.stayOpen) {
          state.stayOpen = false;
          render();
          return;
        }
        openPicker();
      });
    }
    const showBtn = document.getElementById("stay-at-show");
    if (showBtn) {
      showBtn.addEventListener("click", () => {
        state.stayView = true;
        state.stayOpen = false;
        state.stayShowMore = false;
        render();
        const body = document.querySelector(".screen-body");
        const card = document.getElementById("stay-at");
        if (card) pageScrollTop(Math.max(0, card.offsetTop - 12));
      });
    }
    const hideBtn = document.getElementById("stay-at-hide");
    if (hideBtn) {
      hideBtn.addEventListener("click", () => {
        state.stayView = false;
        state.stayOpen = false;
        render();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        saveStay(null);
        state.stayView = false;
        render();
      });
    }
    if (input) {
      input.addEventListener("input", () => {
        state.stayQ = input.value;
        state.stayActive = -1;
        const items = stayMatches(state.stayQ);
        if (list) {
          list.hidden = !state.stayQ;
          if (!state.stayQ) list.innerHTML = "";
          else if (!items.length) list.innerHTML = `<div class="search-empty" role="option" aria-disabled="true">${esc(t("stayAtNoMatches"))}</div>`;
          else list.innerHTML = items.map((item, i) => {
            return `<div class="search-opt" role="option" id="stay-opt-${i}" data-stay-id="${esc(item.id)}" aria-selected="false" class="search-opt"><span class="search-opt-name">${esc(item.name)}</span><span class="search-opt-sub">${esc(item.town || "")}</span></div>`;
          }).join("");
        }
      });
      input.addEventListener("keydown", (e) => {
        const items = stayMatches(state.stayQ);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (!items.length) return;
          if (e.key === "ArrowDown") state.stayActive = state.stayActive < items.length - 1 ? state.stayActive + 1 : 0;
          else state.stayActive = state.stayActive <= 0 ? items.length - 1 : state.stayActive - 1;
          if (list) {
            list.querySelectorAll(".search-opt").forEach((el, i) => {
              el.classList.toggle("on", i === state.stayActive);
              el.setAttribute("aria-selected", i === state.stayActive ? "true" : "false");
            });
          }
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          state.stayOpen = false;
          render();
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          const choice = items[state.stayActive] || (items.length === 1 ? items[0] : null);
          if (choice) pickPlace(choice);
        }
      });
    }
    if (list) {
      list.addEventListener("mousedown", (e) => {
        const opt = e.target.closest("[data-stay-id]");
        if (!opt) return;
        e.preventDefault();
        const id = opt.getAttribute("data-stay-id");
        const place = (stayResorts || []).find((r) => r.id === id);
        if (place) pickPlace(place);
      });
    }
    document.querySelectorAll("[data-stay-radius]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const raw = btn.getAttribute("data-stay-radius");
        state.stayRadius = raw === "any" ? Infinity : Number(raw);
        state.stayRadiusUserSet = true;
        state.stayShowMore = false;
        render();
      });
    });
    const more = document.getElementById("stay-at-more");
    if (more) {
      more.addEventListener("click", () => {
        state.stayShowMore = true;
        render();
      });
    }
  }

  function homeSectionTabsHtml(active) {
    const drinksOn = active === "drinks";
    return `<div class="home-section-tabs" role="tablist" aria-label="${esc(t("homeTabListAria"))}">
      <a href="#/" role="tab" aria-selected="${drinksOn ? "true" : "false"}" class="home-section-tab${drinksOn ? " on" : ""}">${esc(t("navHome"))}</a>
      <a href="#/cafes" role="tab" aria-selected="${drinksOn ? "false" : "true"}" class="home-section-tab${!drinksOn ? " on" : ""}">${esc(t("homeTabCafes"))}</a>
    </div>`;
  }
  function bindHomeSectionSwipe() {
    const el = document.querySelector(".screen-body");
    if (!el || !el.querySelector(".home-section-tabs")) return;
    if (el.dataset.plSwipeBound === "1") return;
    el.dataset.plSwipeBound = "1";
    const noSwipeSel = "[data-noswipe], .chips, .chip-row, .home-filters-drinks, .home-filters-drinks-wrap, .feat-carousel, .feat-carousel-track, .stay-radius-row, .filters, .more-filters-sheet, .more-filters-body";
    let x0 = 0, y0 = 0, ignore = false;
    const fromNoSwipe = (target) => {
      if (!target || !target.closest) return false;
      if (state.moreFiltersOpen) return true;
      if (document.getElementById("more-filters-sheet")) return true;
      return !!target.closest(noSwipeSel);
    };
    el.addEventListener("touchstart", (e) => {
      const tch = e.changedTouches && e.changedTouches[0];
      if (!tch) return;
      ignore = fromNoSwipe(e.target || tch.target);
      if (ignore) { x0 = 0; y0 = 0; return; }
      x0 = tch.clientX; y0 = tch.clientY;
    }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (ignore) { ignore = false; return; }
      const tch = e.changedTouches && e.changedTouches[0];
      if (!tch) return;
      const dx = tch.clientX - x0, dy = tch.clientY - y0;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      const onCafes = parseRoute().path === "cafes";
      if (dx < 0 && !onCafes) go("#/cafes");
      if (dx > 0 && onCafes) go("#/");
    }, { passive: true });
  }
  function coffeeFilterRowHtml() {
    const typeId = coffeeDrinkId();
    const chips = [`<button type="button" class="chip ${typeId === "all" ? "on" : ""}" data-coffee-drink="all">${esc(t("drinkAll"))}</button>`]
      .concat(COFFEE_CHIP_IDS.map((id) => {
        const typ = coffeeTypeById(id);
        if (!typ) return "";
        const n = coffeePricesForType(id, "all").length;
        if (!n && id !== "cafe-con-leche") return "";
        return `<button type="button" class="chip ${typeId === id ? "on" : ""}" data-coffee-drink="${esc(id)}">${esc(t("coffeeType_" + id))}</button>`;
      }));
    const n = sheetFilterCount();
    const moreLbl = n ? t("moreFiltersCount", { n: String(n) }) : t("moreFilters");
    const townOpts = areaChipItems().filter((x) => x.available || x.kind === "all" || x.kind === "featured").map((x) =>
      `<option value="${esc(x.id)}"${state.townId === x.id ? " selected" : ""}>${esc(x.label)}</option>`
    );
    return `<div class="home-filters" data-nosnippet>
      ${islandChipsHtml()}
      <div class="home-town-quick" role="group" aria-label="${esc(islandAllLabel())}">
        ${areaQuickChipItems().map((x) => `<button type="button" class="chip ${state.townId === x.id ? "on" : ""}" data-town-quick="${esc(x.id)}" aria-pressed="${state.townId === x.id ? "true" : "false"}">${esc(x.label)}</button>`).join("")}
      </div>
      <div class="home-filters-drinks-wrap" data-noswipe><div class="home-filters-drinks" data-noswipe role="group" aria-label="Drink type">${chips.join("")}</div></div>
      <div class="home-filters-pills">
        <span class="filter-pill-wrap"><select id="home-town-select" class="filter-pill-select" data-all="${state.townId === islandAllId() ? "1" : "0"}" aria-label="${esc(islandAllLabel())}">${townOpts.join("")}</select></span>
        <button type="button" class="more-filters-btn${n ? " on" : ""}" id="more-filters" aria-expanded="${state.moreFiltersOpen ? "true" : "false"}" aria-controls="more-filters-sheet">${slidersIconSvg()}<span>${esc(moreLbl)}</span></button>
      </div>
    </div>`;
  }
  function coffeeBarCard(bar) {
    if (isCafe(bar)) return cafeCard(bar);
    const coffee = cheapestCafeMenuPrice(bar) || cheapestPublicCoffee(bar);
    const town = townById(bar.townId);
    const metaBits = [town ? barTownLabel(bar) : ""].filter(Boolean);
    const foot = coffee ? `<div class="card-foot">${esc(coffee.drink || t("coffee"))} · ${priceSrcHtml(coffee)}</div>` : "";
    return `<a class="bar-card coffee-bar-card" href="#/bar/${esc(bar.id)}/coffee" data-bar-id="${esc(bar.id)}">
      <div class="card-main">
        <div class="card-info">
          <div class="name-row"><span class="nm">${esc(bar.name)}</span> ${kindTagHtml(bar)} <span class="tag kind">${esc(t("servesCoffee"))}</span></div>
          ${metaBits.length ? `<div class="meta">${esc(metaBits.join(" · "))}</div>` : ""}
          ${closureNoteHtml(bar, false)}
        </div>
        ${coffee ? cardPriceBadgeHtml(coffee) : ""}
      </div>
      ${cardIconTagsHtml(bar, "cafe")}
      ${foot}
    </a>`;
  }

  function addMissingPlaceBtnHtml() {
    return `<p class="add-missing-wrap"><a class="btn btn-sea btn-block" href="#/add-place" id="add-missing-place">${esc(t("addMissingPlace"))}</a></p>`;
  }
  function screenAddPlace() {
    const towns = ((state.data && state.data.towns) || []).map((x) => {
      const label = state.lang === "es" ? (x.nameEs || x.name) : x.name;
      return `<option value="${esc(x.id || x.name)}">${esc(label)}</option>`;
    }).join("");
    return `${header({ back: "#/" })}
      <div class="screen-body">
        <h1>${esc(t("addMissingPlace"))}</h1>
        <p class="disclaimer">${esc(t("addMissingPlaceIntro"))}</p>
        <form id="add-place-form" novalidate>
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <label for="add-place-name">${esc(t("addMissingPlaceName"))}</label>
          <input type="text" id="add-place-name" name="name" required maxlength="80" autocomplete="off">
          <p class="chip-label">${esc(t("addMissingPlaceType"))}</p>
          <div class="add-place-types" role="radiogroup" aria-label="${esc(t("addMissingPlaceType"))}">
            <label class="add-place-type"><input type="radio" name="kind" value="bar" checked> ${esc(t("addMissingPlaceTypeBar"))}</label>
            <label class="add-place-type"><input type="radio" name="kind" value="restaurant"> ${esc(t("addMissingPlaceTypeRestaurant"))}</label>
            <label class="add-place-type"><input type="radio" name="kind" value="cafe"> ${esc(t("addMissingPlaceTypeCafe"))}</label>
          </div>
          <label for="add-place-town">${esc(t("addMissingPlaceTown"))}</label>
          <select id="add-place-town" name="town" required><option value="">${esc(t("addMissingPlaceTownChoose"))}</option>${towns}</select>
          <label for="add-place-address">${esc(t("addMissingPlaceAddress"))}</label>
          <input type="text" id="add-place-address" name="address" maxlength="160" placeholder="${esc(t("addMissingPlaceAddressHint"))}">
          <label for="add-place-hours">${esc(t("addMissingPlaceHours"))}</label>
          <input type="text" id="add-place-hours" name="hours" maxlength="80" placeholder="${esc(t("addMissingPlaceHoursHint"))}">
          <label for="add-place-note">${esc(t("addMissingPlaceNote"))}</label>
          <textarea id="add-place-note" name="note" rows="2" maxlength="400"></textarea>
          <p class="disclaimer">${esc(t("addMissingPlacePrivacy"))}</p>
          <button type="submit" class="btn btn-sun btn-block" id="add-place-submit">${esc(t("addMissingPlaceSubmit"))}</button>
        </form>
      </div>`;
  }
  function addPlaceThanksHtml() {
    return `${header({ back: "#/" })}
      <div class="screen-body">
        <h1>${esc(t("addMissingPlaceThanksTitle"))}</h1>
        <p class="disclaimer">${esc(t("addMissingPlaceThanksBody"))}</p>
        <p><a class="btn btn-sea btn-block" href="#/">${esc(t("navHome") || "Drinks")}</a></p>
      </div>
      ${nav("home")}`;
  }
  function bindAddPlaceForm() {
    const form = document.getElementById("add-place-form");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = String((form.querySelector("[name=name]") || {}).value || "").trim();
      const town = String((form.querySelector("[name=town]") || {}).value || "").trim();
      if (!name) { toast(t("addMissingPlaceName")); return; }
      if (!town) { toast(t("addMissingPlaceTownChoose")); return; }
      const kindEl = form.querySelector("[name=kind]:checked");
      const body = {
        device: (window.PLStore && typeof PLStore.deviceId === "function") ? PLStore.deviceId() : "",
        name,
        kind: kindEl ? kindEl.value : "bar",
        town,
        address: String((form.querySelector("[name=address]") || {}).value || "").trim(),
        hours: String((form.querySelector("[name=hours]") || {}).value || "").trim(),
        note: String((form.querySelector("[name=note]") || {}).value || "").trim(),
        "bot-field": String((form.querySelector("[name=bot-field]") || {}).value || "")
      };
      const btn = document.getElementById("add-place-submit");
      if (btn) btn.disabled = true;
      const headers = { "Content-Type": "application/json", "Accept": "application/json" };
      if (body.device) headers["X-PL-Device"] = body.device;
      fetch("/api/suggest-place.php", { method: "POST", credentials: "same-origin", headers, body: JSON.stringify(body) })
        .then((r) => r.json().catch(() => null).then((d) => ({ ok: r.ok, status: r.status, data: d })))
        .then((res) => {
          if (res && res.data && res.data.ok) {
            const view = document.getElementById("view");
            if (view) view.innerHTML = addPlaceThanksHtml();
            bindCommon();
            return;
          }
          if (btn) btn.disabled = false;
          if (res && (res.status === 429 || (res.data && res.data.error === "rate_limited"))) toast(t("addMissingPlaceRate"));
          else toast(t("addMissingPlaceError"));
        })
        .catch(() => { if (btn) btn.disabled = false; toast(t("addMissingPlaceError")); });
    });
  }

  function screenCafes() {
    if (!islandIsLive()) {
      return `${header({ refresh: true })}
      <div class="screen-body cafe-list-page">
        ${homeSectionTabsHtml("cafes")}
        ${coffeeFilterRowHtml()}
        ${comingSoonPanelHtml()}
        ${legalFooter()}
      </div>
      ${nav("cafes")}`;
    }
    const packed = coffeePageVenues();
    const list = packed.list;
    const n = list.length;
    const cardFn = (b) => isCafe(b) ? cafeCard(b) : coffeeBarCard(b);
    return `${header({ refresh: true })}
      <div class="screen-body cafe-list-page">
        ${homeSectionTabsHtml("cafes")}
        <div class="home-count-row"><p class="home-bar-count">${esc(t("cafesListed", { n: String(n) }))}</p>${shareFriendBtnHtml()}</div>
        ${coffeeFilterRowHtml()}
        ${coffeeHomeGaugeHtml()}
        ${activeFiltersHtml()}
        ${addMissingPlaceBtnHtml()}
        ${n ? `<div class="home-list-head"><div class="chip-label">${esc(t("cheapestFirst"))}</div></div><div class="bar-list">${list.map(cardFn).join("")}</div>` : `<div class="empty">${esc(t("noCafes"))}</div>`}
        <p class="view-map-row"><a class="btn btn-sea btn-block" href="#/map">${t("viewOnMap")}</a></p>
        ${priceCheckLine()}
        ${contactUsButton()}
        ${legalFooter()}
      </div>
      ${nav("cafes")}`;
  }
  function venueClaimCtaHtml(bar) {
    if (IOS_APP || !bar || bar.claimed || bar.featured) return "";
    const label = isCafe(bar) ? t("claimCafeCta") : t("claimBarOrRestaurant");
    return `<p class="venue-claim-wrap"><button type="button" class="btn btn-sea btn-block" id="claim-bar">${esc(label)}</button></p>`;
  }
  function mapTypeSegHtml() {
    const typ = mapTypeId();
    const btn = (id, label) => `<button type="button" class="map-type-btn${typ === id ? " on" : ""}" data-map-type="${id}" aria-pressed="${typ === id ? "true" : "false"}">${esc(label)}</button>`;
    return `<div class="map-type-seg" role="tablist" aria-label="${esc(t("mapTypeAria"))}">
      ${btn("bars", t("mapTypeBars"))}
      ${btn("restaurants", t("mapTypeRestaurants"))}
      ${btn("cafes", t("mapTypeCafes"))}
    </div>`;
  }
  function bindMapTypeSeg() {
    document.querySelectorAll("[data-map-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-map-type") || "bars";
        state.mapType = next;
        if (next === "cafes" && !Array.isArray(state.cafes)) {
          loadCafes().then(() => { if (parseRoute().path === "map") render(); });
        }
        render();
      });
    });
  }
  function screenHome() {
    if (!islandIsLive()) {
      return `${header({ refresh: true })}
      <div class="screen-body">
        ${homeSectionTabsHtml("drinks")}
        ${homeSearchHtml()}
        ${homeTilesHtml()}
        ${compactFilterRowHtml()}
        ${comingSoonPanelHtml()}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
    }
    const gaugeDrink = ensureHomeGaugeDrink();
    const local = localAverage(gaugeDrink);
    /* refresh button is added via header({ refresh: true }) */
    const island = islandAverage(gaugeDrink);
    const range = gaugeRangeFor(gaugeDrink);
    const gaugeValue = local ? local.avg : (island && (island.currency === "USD" || island.currency === "EUR") ? island.price : null);
    const rankMaps = topRankMaps();
    const stayMode = !!(state.stayView && state.stayAt && state.stayAt.lat != null && !state.searchFilter);
    const stayInfo = stayMode ? stayResultsFor(state.stayAt) : null;
    /* Cheapest first: own attached prices for the selected drink, low to high, then no-price venues. */
    const list = stayInfo ? stayInfo.rows.map((r) => r.bar) : sortVenuesCheapestFirst(filteredBars());
    const stayMetres = stayInfo ? new Map(stayInfo.rows.map((r) => [r.bar.id, r.metres])) : null;
    const filterKey = stayInfo
      ? ["stay", state.stayAt.id, String(stayInfo.radius), state.stayShowMore ? "more" : "10"].join("|")
      : [state.drink, state.townId, state.pubType, state.atmosphere, state.foodFilter || "all", state.access.join(",") + "|" + state.vtags.join(","), state.searchFilter || "", state.happyNow ? "1" : "0"].join("|");
    if (state.listFilterKey !== filterKey) {
      state.listFilterKey = filterKey;
      state.listLimit = stayInfo ? list.length : LIST_CHUNK;
    }
    state._homeList = list;
    const shown = stayInfo ? list : list.slice(0, state.listLimit);
    const remaining = stayInfo ? 0 : (list.length - shown.length);
    const caption = gaugeValue != null ? gaugeAvgLabel(gaugeDrink, drinksGaugeLatest(local, island)) : t("noLocalAvg");
    const verdictKey = gaugeValue != null ? gaugeVerdictKey(gaugeValue, island, range) : "";
    const pintprice = state.data.averages;
    const ppTown = state.townId !== "all" && state.townId !== "other" ? (pintprice.towns[state.townId] || {}).lager : null;

    const stayBlock = `${stayAtHtml()}${stayMode ? stayResultsHtml(stayInfo) : ""}`;
    if (stayMode) {
      return `${header({ refresh: true })}
      <div class="screen-body">
        ${homeSectionTabsHtml("drinks")}
        ${homeSearchHtml()}
        <div class="home-count-row">${homeBarCountHtml()}${shareFriendBtnHtml()}</div>
        ${homeTilesHtml()}
        ${stayBlock}
        ${nearEventsBoxHtml("stay")}
        ${priceCheckLine()}
        ${contactUsButton()}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
    }

    return `${header({ refresh: true })}
      <div class="screen-body">
        ${homeSectionTabsHtml("drinks")}
        ${homeSearchHtml()}
        <div class="home-count-row">${homeBarCountHtml()}${shareFriendBtnHtml()}</div>
        ${homeTilesHtml()}
        ${stayAtHtml()}
        ${compactFilterRowHtml()}
        <div class="card gauge-wrap${state._gaugeReady ? " is-rotating" : ""}">
          ${gaugeValue != null ? `
          <div class="gauge-dial">
            ${gaugeSVG(gaugeValue, range, island)}
            <div class="gauge-ends">
              <span class="gauge-end is-bargain"><span class="gauge-emo" aria-hidden="true">🤑</span> ${t("bargainFun")}</span>
              <span class="gauge-end is-pricey"><span class="gauge-emo" aria-hidden="true">😬</span> ${t("priceyFun")}</span>
            </div>
          </div>
          <div class="gauge-readout">
            <div class="gauge-price">${euro(gaugeValue)}</div>
            <div class="gauge-avg-label">${esc(caption)}</div>
            <div class="gauge-verdict ${verdictKey}">${t(verdictKey)}</div>
          </div>` : `
          <div class="gauge-price">—</div>
          <div class="gauge-avg-label">${esc(caption)}</div>`}
          ${""}
        </div>
        ${activeFiltersHtml()}
        ${addMissingPlaceBtnHtml()}
        ${featuredCarouselHtml(rankMaps)}
        ${featureYourBarCtaHtml()}
        <div class="home-list-head">
          <div class="chip-label">${stayInfo && state.stayAt ? esc(t("stayAtNearest", { name: state.stayAt.name })) : t("cheapestFirst")}</div>
          <a class="home-add-price" href="#/add">${t("addPriceHome")}</a>
        </div>
        <div class="bar-list">
          ${shown.length ? shown.map((b) => barCard(b, rankMaps, stayMetres ? { stayList: true, metres: stayMetres.get(b.id) } : undefined)).join("") : (state.happyNow ? happyNextHtml() : `<div class="empty">${t("noBars")}</div>`)}
          ${stayInfo && stayInfo.canMore ? `<p class="stay-more"><button type="button" class="btn btn-sea btn-block" id="stay-at-more">${esc(t("stayAtShowMore"))}</button></p>` : ""}
          ${remaining > 0 ? `<div id="list-sentinel" class="list-sentinel list-loader" role="status" aria-live="polite"><span class="list-spinner" aria-hidden="true"></span><span class="list-loader-text">${esc(t("loadingMoreBars"))}</span></div>` : (!stayInfo && shown.length ? `<div class="list-end" role="status">${esc(t("allBarsShown"))}</div>` : "")}
        </div>
        <p class="view-map-row"><a class="btn btn-sea btn-block" href="#/map">${t("viewOnMap")}</a></p>
        ${myLoyaltyHomeHtml()}
        ${(false && !IOS_APP) ? `<div id="pl-home-league" class="pl-strip mt-12" aria-live="polite"></div>` : ""}
        ${""}
        ${priceCheckLine()}
        ${contactUsButton()}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
  }

  function mapFiltersOpenDefault() {
    try { return !window.matchMedia("(max-width: 700px)").matches; } catch (e) { return false; }
  }
  function mapFiltersAreOpen() {
    if (state.mapFiltersOpen == null) state.mapFiltersOpen = mapFiltersOpenDefault();
    return !!state.mapFiltersOpen;
  }
  function mapFilterActiveCount() {
    let n = 0;
    if (state.townId && state.townId !== islandAllId() && state.townId !== defaultTownId()) n += 1;
    if (mapTypeId() !== "bars") n += 1;
    if (mapTypeId() === "bars" && state.drink && state.drink !== "all") n += 1;
    n += (state.access || []).length;
    return n;
  }
  function mapFiltersSummaryText() {
    const bits = [currentIsland().name];
    const typ = mapTypeId();
    bits.push(typ === "cafes" ? t("mapTypeCafes") : typ === "restaurants" ? t("mapTypeRestaurants") : t("mapTypeBars"));
    if (state.townId && state.townId !== islandAllId()) {
      const town = state.townId === currentIsland().featuredTownId
        ? (currentIsland().featuredTownName || townLabel(townById(state.townId)))
        : (townLabel(townById(state.townId)) || state.townId);
      if (town) bits.push(town);
    } else {
      bits.push(islandAllLabel());
    }
    return bits.filter(Boolean).join(" · ");
  }
  function bindMapFiltersToggle() {
    const btn = document.getElementById("map-filters-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      state.mapFiltersOpen = !mapFiltersAreOpen();
      const wrap = document.querySelector(".map-filters");
      if (wrap) {
        wrap.classList.toggle("is-collapsed", !state.mapFiltersOpen);
        btn.setAttribute("aria-expanded", state.mapFiltersOpen ? "true" : "false");
        const lbl = btn.querySelector(".map-filters-toggle-label");
        if (lbl) lbl.textContent = state.mapFiltersOpen ? (t("mapFiltersHide") || t("mapFilters")) : (t("mapFiltersShow") || t("mapFilters"));
      }
      if (state.map && typeof state.map.invalidateSize === "function") {
        setTimeout(() => { try { state.map.invalidateSize(); } catch (e) { /* ignore */ } }, 50);
      }
    });
  }
  function mapFiltersHtml(inner) {
    const open = mapFiltersAreOpen();
    const n = mapFilterActiveCount();
    const count = n ? `<span class="map-filters-count" aria-label="${n}">${n}</span>` : "";
    const chevron = `<svg class="map-filters-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7.4 9.6 12 14.2l4.6-4.6 1.4 1.4-6 6-6-6z"/></svg>`;
    return `<div class="map-filters${open ? "" : " is-collapsed"}">
      <div class="map-filters-bar">
        <button type="button" class="map-filters-toggle" id="map-filters-toggle" aria-expanded="${open ? "true" : "false"}" aria-controls="map-filters-panel">
          <span class="map-filters-toggle-label">${esc(open ? (t("mapFiltersHide") || t("mapFilters")) : (t("mapFiltersShow") || t("mapFilters")))}</span>
          ${count}
          ${chevron}
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="locate-me">${t("locateMe")}</button>
      </div>
      <p class="map-filters-summary">${esc(mapFiltersSummaryText())}</p>
      <div class="map-filters-panel" id="map-filters-panel">${inner}</div>
    </div>`;
  }
  function screenMap() {
    const body = islandIsLive()
      ? (islandChipsHtml() + mapTypeSegHtml() + (mapTypeId() === "bars" ? drinkChips() : "") + townChips() + (mapTypeId() === "bars" ? mapAccessChipsHtml() : "") + activeFiltersHtml())
      : (islandChipsHtml() + townChips());
    return `${header({ back: "#/" })}
      <div class="screen map-screen">
        <div id="map-wrap">
          ${mapFiltersHtml(body + (islandIsLive() ? "" : comingSoonPanelHtml()))}
          ${islandIsLive() ? `<div id="map" role="application" aria-label="${esc((currentIsland().name) || (window.PH && window.PH.place) || "Hawaii")}"></div>
          <div id="map-error" class="map-error" hidden>${t("mapUnavailable")}</div>
          <div id="map-sheet" class="map-sheet" hidden></div>` : ""}
        </div>
        ${nav("map", { collapsed: true })}
      </div>`;
  }
  function mapsUrl(bar) {
    const q = encodeURIComponent([bar.name, bar.address, (window.PH && window.PH.place) || "Oahu"].filter(Boolean).join(", "));
    return "https://www.openstreetmap.org/search?query=" + q;
  }

  function trackSiteView() {
    if (!state.data) return;
    const r = parseRoute();
    const key = (r.path || "home") + "/" + (r.id || "") + "/" + (r.extra || "");
    if (state._visitKey === key) return;
    state._visitKey = key;
    const device = (window.PLStore && typeof PLStore.deviceId === "function") ? PLStore.deviceId() : "";
    fetch("/api/community.php?do=visit", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ device: device }),
      keepalive: true
    }).catch(() => {});
  }
  function trackBarStat(barId, kind) {
    if (!barId || !kind) return;
    fetch("/api/community.php?do=stat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ bar: barId, kind: kind }),
      keepalive: true
    }).catch(() => {});
  }
  function trackBarView(barId) {
    if (!barId) return;
    try {
      const key = "pinthawaii.statView." + barId;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch (e) { /* still count once this run */ }
    trackBarStat(barId, "views");
  }
  function trackMapView(barId) {
    if (!barId) return;
    try {
      const key = "pinthawaii.statMap." + barId;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch (e) { /* still count once this run */ }
    trackBarStat(barId, "map");
  }
  function plStatDay() {
    try {
      return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  const IMPR_STORE = "pinthawaii.imprDay";
  let impressionQueue = [];
  let impressionFlushTimer = null;
  function impressionAlreadyCounted(barId) {
    const day = plStatDay();
    let rec = { day: day, ids: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(IMPR_STORE) || "null");
      if (raw && raw.day === day && raw.ids && typeof raw.ids === "object") rec = raw;
    } catch (e) { /* ignore */ }
    if (rec.ids[barId]) return true;
    rec.day = day;
    rec.ids[barId] = 1;
    try { localStorage.setItem(IMPR_STORE, JSON.stringify(rec)); } catch (e) { /* ignore */ }
    return false;
  }
  function queueHomeImpression(barId) {
    if (!barId || impressionAlreadyCounted(barId)) return;
    if (impressionQueue.indexOf(barId) === -1) impressionQueue.push(barId);
    if (impressionFlushTimer) return;
    impressionFlushTimer = setTimeout(flushHomeImpressions, 1500);
  }
  function flushHomeImpressions() {
    if (impressionFlushTimer) {
      clearTimeout(impressionFlushTimer);
      impressionFlushTimer = null;
    }
    if (!impressionQueue.length) return;
    const bars = impressionQueue.slice(0, 80);
    impressionQueue = impressionQueue.slice(80);
    fetch("/api/community.php?do=stat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ kind: "impressions", bars: bars }),
      keepalive: true
    }).catch(() => {});
    if (impressionQueue.length) impressionFlushTimer = setTimeout(flushHomeImpressions, 1500);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) flushHomeImpressions(); });
  window.addEventListener("pagehide", flushHomeImpressions);

  function unbindHomeImpressions() {
    if (state._imprObs) {
      try { state._imprObs.disconnect(); } catch (e) { /* ignore */ }
      state._imprObs = null;
    }
  }
  function bindHomeImpressions() {
    unbindHomeImpressions();
    const list = document.querySelector("#view .bar-list");
    if (!list) return;
    const root = pageScrollRoot();
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute("data-bar-id");
        if (id) queueHomeImpression(id);
        obs.unobserve(entry.target);
      });
    }, { root: root || null, threshold: 0.35 });
    state._imprObs = obs;
    list.querySelectorAll("a.bar-card[data-bar-id]").forEach((el) => obs.observe(el));
  }

  function townLabel(tn) {
    if (!tn) return "";
    return state.lang === "es" ? (tn.nameEs || tn.name) : tn.name;
  }
  function townSelectHtml(selected, name) {
    const towns = ((state.data && state.data.towns) || []).slice().sort((a, b) => townLabel(a).localeCompare(townLabel(b), state.lang === "es" ? "es" : "en"));
    return `<select name="${name || "townId"}" id="fix-address-town">${towns.map((tn) => `<option value="${esc(tn.id)}"${tn.id === selected ? " selected" : ""}>${esc(townLabel(tn))}</option>`).join("")}</select>`;
  }

  function closeClaimBar() {
    const modal = document.getElementById("claim-bar-modal");
    if (modal) modal.remove();
  }
  function claimRefPrefill() {
    try { const v = String(sessionStorage.getItem("pl_ref") || ""); return /^[A-Z0-9]{2,12}-[A-Z0-9]{3}$/.test(v) ? v : ""; } catch (e) { return ""; }
  }
  function bindClaimAccountFields(form) {
    if (!form) return;
    form.querySelectorAll("[data-pw-toggle]").forEach((b) => b.addEventListener("click", () => {
      const inp = b.parentNode.querySelector("input");
      if (!inp) return;
      const showIt = inp.type === "password";
      inp.type = showIt ? "text" : "password";
      b.textContent = t(showIt ? "pwHide" : "pwShow");
      b.setAttribute("aria-pressed", showIt ? "true" : "false");
    }));
    const ref = form.querySelector("#claim-ref");
    const by = document.getElementById("claim-ref-by");
    let timer = 0;
    let last = "";
    const lookup = () => {
      const code = String(ref.value || "").trim().toUpperCase();
      if (code === last) return;
      last = code;
      if (!by) return;
      if (!code) { by.hidden = true; return; }
      if (!/^[A-Z0-9]{2,12}-[A-Z0-9]{3}$/.test(code)) { by.hidden = true; return; }
      fetch("/api/extras.php?do=ref&code=" + encodeURIComponent(code), { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(({ status, data }) => {
          if (String(ref.value || "").trim().toUpperCase() !== code) return;
          by.hidden = false;
          by.textContent = status === 200 && data && data.ok && data.name ? t("claimRefBy", { name: data.name }) : t("claimRefUnknown");
          by.classList.toggle("error", !(status === 200 && data && data.ok));
        }).catch(() => { by.hidden = true; });
    };
    if (ref) {
      ref.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(lookup, 400); });
      if (ref.value) lookup();
    }
  }
  function openClaimBar(bar) {
    if (IOS_APP) return;
    closeClaimBar();
    const root = document.createElement("div");
    root.innerHTML = `<div class="modal-backdrop" id="claim-bar-modal">
      <div class="modal feedback-sheet claim-sheet" role="dialog" aria-modal="true" aria-labelledby="claim-bar-title">
        <div class="feedback-sheet-head">
          <h2 id="claim-bar-title">${t(isCafe(bar) ? "claimPlaceTitle" : "claimBarTitle")}</h2>
          <button type="button" class="feedback-close" id="claim-bar-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="disclaimer">${t(isCafe(bar) ? "claimPlaceIntro" : "claimBarIntro")}</p>
        <p class="claim-verified-note">${t("approvedVerifiedNote")}</p>
        <p class="claim-plan-note">${t("claimBarPlanNote")}</p>
        <form id="claim-bar-form" novalidate>
          <label for="claim-name">${t("claimBarName")}</label>
          <input type="text" id="claim-name" name="name" maxlength="80" required autocomplete="name">
          <label for="claim-email">${t("claimEmailReq")}</label>
          <input type="email" id="claim-email" name="email" maxlength="120" required autocomplete="username" inputmode="email">
          <p class="field-error" data-err="email" hidden></p>
          <label for="claim-password">${t("claimPassword")}</label>
          <div class="pw-wrap"><input type="password" id="claim-password" name="password" minlength="10" maxlength="200" required autocomplete="new-password" aria-describedby="claim-pw-hint"><button type="button" class="btn btn-ghost btn-sm pw-toggle" data-pw-toggle aria-pressed="false">${t("pwShow")}</button></div>
          <p class="disclaimer" id="claim-pw-hint">${t("claimPasswordHint")}</p>
          <p class="field-error" data-err="password" hidden></p>
          <label for="claim-password2">${t("claimPasswordConfirm")}</label>
          <div class="pw-wrap"><input type="password" id="claim-password2" name="passwordConfirm" minlength="10" maxlength="200" required autocomplete="new-password"><button type="button" class="btn btn-ghost btn-sm pw-toggle" data-pw-toggle aria-pressed="false">${t("pwShow")}</button></div>
          <p class="field-error" data-err="passwordConfirm" hidden></p>
          <label for="claim-phone">${t("claimBarPhone")}</label>
          <input type="text" id="claim-phone" name="phone" maxlength="40" autocomplete="tel">
          <label for="claim-role">${t("claimBarRole")}</label>
          <select id="claim-role" name="role" required>
            <option value=""></option>
            <option value="owner">${t("claimBarRoleOwner")}</option>
            <option value="manager">${t("claimBarRoleManager")}</option>
            <option value="staff">${t("claimBarRoleStaff")}</option>
          </select>
          <label for="claim-website">${t("fieldWebsite")}</label>
          <input type="url" id="claim-website" name="website" maxlength="200" placeholder="https://" inputmode="url" autocomplete="url">
          <label for="claim-facebook">${t("fieldFacebook")}</label>
          <input type="url" id="claim-facebook" name="facebook" maxlength="200" placeholder="https://www.facebook.com/" inputmode="url">
          <label class="toggle"><span>${t("showBarLinks")}</span><input type="checkbox" name="showLinks" value="1"></label>
          <div class="claim-prices">
            <div class="chip-label">${t("claimPricesTitle")}</div>
            <p class="disclaimer">${t("claimPricesIntro")}</p>
            <div class="price-rows" id="claim-price-rows">${(() => { const pre = claimPricePrefills(bar); return (pre.length ? pre.map((r) => priceRowHtml(r)).join("") : priceRowHtml()); })()}</div>
            <button type="button" class="btn btn-ghost btn-sm mt-8" id="claim-add-price-row">${t("addPriceRow")}</button>
          </div>
          <label for="claim-ref">${t("claimRefLabel")}</label>
          <input type="text" id="claim-ref" name="ref" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(claimRefPrefill())}">
          <p class="disclaimer" id="claim-ref-note"${claimRefPrefill() ? "" : " hidden"}>${t("claimRefHint")}</p>
          <p class="claim-ref-by" id="claim-ref-by" hidden></p>
          <label class="toggle"><span>${t("consentLabel")}</span><input type="checkbox" name="consent" required></label>
          <p class="disclaimer">${t("listPrivacy")} <a href="#/privacy">${esc(legalText("privacyTitle"))}</a>.</p>
          <p class="disclaimer" id="claim-bar-msg" hidden></p>
          <div class="form-actions"><button type="submit" class="btn btn-sun btn-block" id="claim-bar-submit">${t("claimBarSubmit")}</button></div>
        </form>
      </div>
    </div>`;
    document.body.appendChild(root.firstElementChild);
    bindPriceRows(document.getElementById("claim-price-rows"), document.getElementById("claim-add-price-row"));
    bindClaimAccountFields(document.getElementById("claim-bar-form"));
    document.getElementById("claim-bar-close").addEventListener("click", closeClaimBar);
    document.getElementById("claim-bar-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "claim-bar-modal") closeClaimBar();
    });
    document.getElementById("claim-bar-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const name = String(form.name.value || "").trim();
      const email = String(form.email.value || "").trim();
      const phone = String(form.phone.value || "").trim();
      const role = String(form.role.value || "").trim();
      const websiteRaw = String(form.website && form.website.value || "").trim();
      const facebookRaw = String(form.facebook && form.facebook.value || "").trim();
      const website = websiteRaw ? plHttpsUrl(websiteRaw) : "";
      const facebook = facebookRaw ? plFacebookUrl(facebookRaw) : "";
      const showLinks = !!(form.showLinks && form.showLinks.checked);
      const consent = !!(form.consent && form.consent.checked);
      const password = String(form.password && form.password.value || "");
      const passwordConfirm = String(form.passwordConfirm && form.passwordConfirm.value || "");
      const refCode = String(form.ref && form.ref.value || "").trim().toUpperCase();
      const fieldErr = (f, text) => { const el = form.querySelector("[data-err='" + f + "']"); if (el) { el.hidden = !text; el.textContent = text || ""; } };
      const msgEl = document.getElementById("claim-bar-msg");
      const show = (text, err) => {
        if (!msgEl) return;
        msgEl.hidden = !text;
        msgEl.textContent = text || "";
        msgEl.classList.toggle("error", !!err);
      };
      fieldErr("email", email ? "" : t("claimEmailRequired"));
      fieldErr("password", password.length >= 10 ? "" : t("claimPasswordShort"));
      fieldErr("passwordConfirm", password === passwordConfirm ? "" : t("claimPasswordMismatch"));
      if (!email || password.length < 10 || password !== passwordConfirm) {
        show(t("claimNeedAccount"), true);
        return;
      }
      if (name.length < 2 || !role || !consent) {
        show(t("claimBarNeed"), true);
        return;
      }
      if ((websiteRaw && !website) || (facebookRaw && !facebook)) {
        show(t("linkUrlNeed"), true);
        return;
      }
      const pricePack = collectPriceRows(form);
      if (!pricePack.ok) {
        show(t("claimPricesInvalid"), true);
        return;
      }
      const btn = document.getElementById("claim-bar-submit");
      if (btn) btn.disabled = true;
      show("", false);
      fetch("/api/community.php?do=claim_bar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          bar: bar.id,
          barId: bar.id,
          name,
          email,
          phone,
          role,
          consent: true,
          lang: state.lang === "es" ? "es" : "en",
          website,
          facebook,
          showLinks,
          prices: pricePack.prices,
          password,
          passwordConfirm,
          ref: /^[A-Z0-9]{2,12}-[A-Z0-9]{3}$/.test(refCode) ? refCode : "",
          refSource: refCode && refCode === claimRefPrefill() ? "link" : "code",
          playerRef: (() => { try { const p = JSON.parse(localStorage.getItem("pinthawaii.v951.pref") || "null"); return p && /^P[A-Z2-9]{7}$/.test(p.code) && Date.now() - Number(p.ts) < 7 * 86400000 ? p.code : ""; } catch (e) { return ""; } })(),
          device: (window.PLStore && PLStore.deviceId()) || ""
        })
      }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(({ status, data }) => {
          if (status === 200 && data && data.ok) {
            try { sessionStorage.removeItem("pl_ref"); } catch (e) { /* ignore */ }
            const sheet = document.querySelector("#claim-bar-modal .claim-sheet");
            if (sheet) {
              sheet.innerHTML = `<div class="feedback-sheet-head"><h2 id="claim-bar-title">${t("claimSentTitle")}</h2>
                <button type="button" class="feedback-close" id="claim-bar-close" aria-label="${t("close")}">×</button></div>
                <p>${t("claimSentBody")}</p><p class="disclaimer">${t("claimSentLocked")}</p>
                <div class="form-actions"><a class="btn btn-sun btn-block" href="/owner/">${t("claimSentLogin")}</a></div>`;
              const c = document.getElementById("claim-bar-close");
              if (c) c.addEventListener("click", closeClaimBar);
            } else show(t("claimBarThanks"), false);
          } else if (status === 429) {
            show(t("claimBarRate"), true);
            if (btn) btn.disabled = false;
          } else if (status === 409 && data && data.error === "email_in_use") {
            fieldErr("email", t("claimEmailInUse"));
            show(t("claimEmailInUse"), true);
            if (btn) btn.disabled = false;
          } else if (status === 422 && data && Array.isArray(data.fields) && (data.fields.indexOf("password") >= 0 || data.fields.indexOf("passwordConfirm") >= 0 || data.fields.indexOf("email") >= 0)) {
            if (data.fields.indexOf("email") >= 0) fieldErr("email", t("claimEmailRequired"));
            if (data.fields.indexOf("password") >= 0) fieldErr("password", t("claimPasswordShort"));
            if (data.fields.indexOf("passwordConfirm") >= 0) fieldErr("passwordConfirm", t("claimPasswordMismatch"));
            show(t("claimNeedAccount"), true);
            if (btn) btn.disabled = false;
          } else if (status === 409) {
            show(t(isCafe(bar) ? "claimPlaceAlready" : "claimBarAlready"), true);
            if (btn) btn.disabled = false;
          } else if (status === 422 && data && (data.error === "bad_website" || data.error === "bad_facebook")) {
            show(t("linkUrlNeed"), true);
            if (btn) btn.disabled = false;
          } else if (status === 422 && data && data.error === "bad_prices") {
            show(t("claimPricesInvalid"), true);
            if (btn) btn.disabled = false;
          } else if (status === 422) {
            show(t("claimBarNeed"), true);
            if (btn) btn.disabled = false;
          } else {
            show(t("formError"), true);
            if (btn) btn.disabled = false;
          }
        })
        .catch(() => {
          show(t("formError"), true);
          if (btn) btn.disabled = false;
        });
    });
  }
  function closeFixAddress() {
    if (state.fixMap) {
      try { state.fixMap.remove(); } catch (e) { /* ignore */ }
      state.fixMap = null;
      state.fixMarker = null;
    }
    const modal = document.getElementById("fix-address-modal");
    if (modal) modal.remove();
  }
  function initDraggablePin(elId, startLat, startLng, onMove) {
    const el = document.getElementById(elId);
    if (!el) return;
    const lat = startLat != null ? Number(startLat) : 28.96;
    const lng = startLng != null ? Number(startLng) : -13.60;
    const zoom = (startLat != null) ? 16 : 10;
    const boot = () => {
      if (typeof L === "undefined" || !document.getElementById(elId)) return;
      try {
        const map = L.map(el, { zoomControl: true, attributionControl: true, dragging: true, scrollWheelZoom: false }).setView([lat, lng], zoom);
        addOsmTiles(map);
        const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
        const emit = () => {
          const ll = marker.getLatLng();
          if (onMove) onMove(ll.lat, ll.lng);
        };
        marker.on("dragend", emit);
        map.on("click", (ev) => { marker.setLatLng(ev.latlng); emit(); });
        emit();
        requestAnimationFrame(() => map.invalidateSize());
        setTimeout(() => map.invalidateSize(), 150);
        state.fixMap = map;
        state.fixMarker = marker;
      } catch (e) { /* map optional */ }
    };
    ensureLeaflet().then(boot).catch(() => {});
  }
  function openFixAddress(bar) {
    closeFixAddress();
    const root = document.createElement("div");
    root.innerHTML = `<div class="modal-backdrop" id="fix-address-modal">
      <div class="modal feedback-sheet fix-address-sheet" role="dialog" aria-modal="true" aria-labelledby="fix-address-title">
        <div class="feedback-sheet-head">
          <h2 id="fix-address-title">${t("fixAddressTitle")}</h2>
          <button type="button" class="feedback-close" id="fix-address-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="disclaimer">${t("fixAddressIntro")}</p>
        <form id="fix-address-form">
          <div class="field"><label for="fix-address-town">${t("fixAddressTown")}</label>${townSelectHtml(bar.townId, "townId")}</div>
          <div class="field"><label for="fix-address-street">${t("fixAddressStreet")}</label>
            <input type="text" id="fix-address-street" name="address" maxlength="160" required value="${esc(bar.address || "")}">
          </div>
          <p class="disclaimer">${t("fixAddressPin")}</p>
          <div id="fix-address-map" class="fix-address-map" aria-label="${t("ownerPin")}"></div>
          <input type="hidden" name="lat" id="fix-address-lat" value="">
          <input type="hidden" name="lng" id="fix-address-lng" value="">
          <p class="disclaimer" id="fix-address-msg" hidden></p>
          <div class="admin-actions"><button type="submit" class="btn btn-sun" id="fix-address-submit">${t("fixAddressSubmit")}</button></div>
        </form>
      </div>
    </div>`;
    document.body.appendChild(root.firstElementChild);
    document.getElementById("fix-address-close").addEventListener("click", closeFixAddress);
    document.getElementById("fix-address-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "fix-address-modal") closeFixAddress();
    });
    let pinMoved = false;
    initDraggablePin("fix-address-map", bar.lat, bar.lng, (lat, lng) => {
      pinMoved = true;
      const la = document.getElementById("fix-address-lat");
      const ln = document.getElementById("fix-address-lng");
      if (la) la.value = String(Math.round(lat * 1e7) / 1e7);
      if (ln) ln.value = String(Math.round(lng * 1e7) / 1e7);
    });
    document.getElementById("fix-address-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const townId = String(form.townId.value || "").trim();
      const address = String(form.address.value || "").trim();
      const msgEl = document.getElementById("fix-address-msg");
      const show = (text, err) => {
        if (!msgEl) return;
        msgEl.hidden = !text;
        msgEl.textContent = text || "";
        msgEl.classList.toggle("error", !!err);
      };
      if (!townId || address.length < 4) { show(t("fixAddressNeed"), true); return; }
      const body = { bar: bar.id, barId: bar.id, townId, address, device: (window.PLStore && PLStore.deviceId()) || "" };
      if (pinMoved && form.lat.value && form.lng.value) {
        body.lat = Number(form.lat.value);
        body.lng = Number(form.lng.value);
      }
      const btn = document.getElementById("fix-address-submit");
      if (btn) btn.disabled = true;
      show("", false);
      fetch("/api/community.php?do=suggest_address", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      }).then((r) => r.json().then((j) => ({ status: r.status, data: j })).catch(() => ({ status: r.status, data: null })))
        .then(({ status, data: resp }) => {
          if (status === 200 && resp && resp.ok) {
            closeFixAddress();
            toast(t("fixAddressThanks"));
          } else if (status === 429) {
            show(t("fixAddressRate"), true);
          } else {
            show(t("fixAddressError"), true);
          }
        })
        .catch(() => show(t("fixAddressError"), true))
        .finally(() => { if (btn) btn.disabled = false; });
    });
  }
  function directionsHref(bar) {
    const q = encodeURIComponent([bar.name, bar.address, (window.PH && window.PH.place) || "Oahu"].filter(Boolean).join(", "));
    // Opens the device maps app / a maps site from the address. User GPS is never read or stored.
    return "https://maps.apple.com/?q=" + q;
  }
  function popupHtml(bar) {
    const picked = listPrice(bar);
    const p = picked && picked.price;
    const hh = effectiveHappyHour(bar);
    const hhNow = isHappyNow(bar);
    const price = p
      ? (p.areaAverage
          ? `<div class="pop-price area-avg">${euro(p.price)}${priceTagHtml(p)}</div>`
          : `<div class="pop-price">${euro(p.price)}${priceTagHtml(p)}</div>
         <div class="bar-meta">${esc(isAllDrinkView() ? listDrinkLabel(p) : p.drink)} · ${sizeLabel(p.size)}${p.happyHour ? " · HH" : ""}</div>`)
      : "";
    const hhLine = isCafe(bar) ? `<div class="bar-meta">${t("kindCafe")}</div>` : hh
      ? `<div class="bar-meta">${esc(happyHourPopupLine(hh, hhNow))}</div>`
      : `<div class="bar-meta">${t("noHappyHour")}</div>`;
    const approx = bar.locationPrecision === "town" ? `<div class="bar-meta">${t("clusterTown")}</div>` : "";
    return `<div class="pop-name">${esc(bar.name)} ${barVerifiedTick(bar)} ${bar.featured ? "★" : ""}</div>
      ${price}${hhLine}${approx}
      <p class="pop-link"><a href="#/bar/${bar.id}">${esc(bar.name)} →</a></p>`;
  }
  function addOsmTiles(map) {
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19
    }).addTo(map);
  }
  let leafletP = null;
  function ensureLeaflet() {
    if (typeof L !== "undefined") return Promise.resolve();
    if (leafletP) return leafletP;
    leafletP = new Promise((resolve, reject) => {
      if (!document.querySelector("link[data-pl-leaflet]")) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "vendor/leaflet/leaflet.css?v=35";
        css.setAttribute("data-pl-leaflet", "1");
        document.head.appendChild(css);
      }
      const s = document.createElement("script");
      s.src = "vendor/leaflet/leaflet.js?v=35";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("leaflet"));
      document.body.appendChild(s);
    }).catch((e) => { console.error(e); });
    return leafletP;
  }
  /* v92.3 pin clustering: supercluster 8 (ISC, self-hosted, ~9 KB). Loaded only when the Map tab
     opens, never on Home. If it fails to load, the old grid grouping below is used instead. */
  let superclusterP = null;
  function ensureSupercluster() {
    if (typeof Supercluster !== "undefined") return Promise.resolve(true);
    if (superclusterP) return superclusterP;
    superclusterP = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "vendor/supercluster/supercluster.min.js?v=940";
      s.onload = () => resolve(typeof Supercluster !== "undefined");
      s.onerror = () => { superclusterP = null; resolve(false); };
      document.body.appendChild(s);
    });
    return superclusterP;
  }
  const CLUSTER_MAX_ZOOM = 15; // from zoom 16 every pin is on its own
  function coordKey(bar) { return bar.lat.toFixed(5) + "," + bar.lng.toFixed(5); }
  /* One index per filtered list (rebuilt when filters change). Bars on the exact same spot share
     one point, exactly as the old single-pin grouping did; cluster bubbles count bars, not points. */
  function mapClusterIndex(bars) {
    if (typeof Supercluster === "undefined") return null;
    const key = bars.map((b) => b.id).join("|");
    if (state._sc && state._scKey === key) return state._sc;
    const groups = new Map();
    bars.forEach((bar) => {
      if (bar.lat == null || bar.lng == null) return;
      const k = coordKey(bar);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(bar);
    });
    const pts = [];
    groups.forEach((list, k) => {
      pts.push({ type: "Feature", properties: { k, n: list.length, f: list.some((b) => b.featured) ? 1 : 0 },
        geometry: { type: "Point", coordinates: [list[0].lng, list[0].lat] } });
    });
    const idx = new Supercluster({
      radius: 52, maxZoom: CLUSTER_MAX_ZOOM, minPoints: 2,
      map: (p) => ({ n: p.n, f: p.f }),
      reduce: (acc, p) => { acc.n += p.n; acc.f = acc.f || p.f; }
    });
    idx.load(pts);
    state._sc = { idx, groups };
    state._scKey = key;
    return state._sc;
  }
  function clusterIcon(n, feat) {
    const d = n < 10 ? 34 : (n < 50 ? 40 : 46);
    return L.divIcon({
      className: "",
      html: `<div class="map-cluster mc-${d}${feat ? " has-feat" : ""}"><span>${n}</span></div>`,   // CSP: size via class, no style=""
      iconSize: [d, d],
      iconAnchor: [d / 2, d / 2]
    });
  }
  function initMap() {
    const el = document.getElementById("map");
    const err = document.getElementById("map-error");
    if (!el) return;
    const start = () => {
      if (typeof L === "undefined") {
        if (err) err.hidden = false;
        return;
      }
      if (!document.getElementById("map")) return;
      if (el.clientHeight < 80) {
        state._mapTries = (state._mapTries || 0) + 1;
        if (state._mapTries < 20) {
          requestAnimationFrame(start);
          return;
        }
      }
      state._mapTries = 0;
      const isl = currentIsland();
      const view = (isl && isl.map) || (state.data.meta && state.data.meta.maps && state.data.meta.maps[currentIslandId()]) || (state.data.meta && state.data.meta.map) || { lat: 21.2869, lng: -157.8318, zoom: 10 };
      try {
        if (state.map) { state.map.remove(); state.map = null; }
        const map = L.map(el, { zoomControl: false, attributionControl: true, scrollWheelZoom: true })
          .setView([view.lat, view.lng], view.zoom || 10);
        L.control.zoom({ position: "bottomright" }).addTo(map);
        addOsmTiles(map);
        state.map = map;
        refreshMarkers();
        const fit = () => {
          if (state.map !== map) return; // map was removed by a re-render
          map.invalidateSize();
          const pinned = mapVenues().filter((b) => b.lat != null && b.lng != null);
          if (pinned.length) {
            map.fitBounds(L.latLngBounds(pinned.map((b) => [b.lat, b.lng])).pad(0.18), { maxZoom: 13 });
          }
          const focusId = parseRoute().id;
          if (focusId) {
            const bar = barById(focusId);
            if (bar && bar.lat != null) {
              map.setView([bar.lat, bar.lng], focusZoomFor(bar), { animate: false });
              refreshMarkers();
              state.markers.forEach((m) => {
                if (m._plBars && m._plBars.some((b) => b.id === focusId)) m.openPopup();
              });
            }
          }
        };
        requestAnimationFrame(() => {
          fit();
          setTimeout(fit, 120);
          setTimeout(fit, 400);
        });
        map.whenReady(fit);
        map.on("zoomend moveend", () => {
          if (state.map !== map) return;
          if (state._markerTimer) clearTimeout(state._markerTimer);
          state._markerTimer = setTimeout(() => {
            if (state.map === map) refreshMarkers();
          }, 80);
        });
      } catch (e) {
        if (err) err.hidden = false;
        console.error(e);
      }
    };
    Promise.all([ensureLeaflet(), ensureSupercluster()]).then(() => requestAnimationFrame(start)).catch(() => { if (err) err.hidden = false; });
    const locate = document.getElementById("locate-me");
    if (locate) locate.addEventListener("click", locateMe);
  }
  function locateMe() {
    if (!navigator.geolocation || !state.map) {
      toast(t("locateDenied"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        // In-memory only: never written to localStorage or sent anywhere.
        if (state.locateMarker && state.map) state.map.removeLayer(state.locateMarker);
        state.locateMarker = L.circleMarker([lat, lng], {
          radius: 9, color: "#0b3d4a", weight: 2, fillColor: "#e8a317", fillOpacity: 0.9
        }).addTo(state.map).bindPopup(t("locateMe"));
        state.map.setView([lat, lng], 14);
        state.locateMarker = state.locateMarker; // kept only for this map session
        state.eventHere = { lat, lng }; // in memory only, for "Events near you today"
        showMapNearEvents();
      },
      () => toast(t("locateDenied")),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
    );
  }
  function showMapNearEvents() {
    const wrap = document.getElementById("map-wrap");
    if (!wrap) return;
    let box = document.getElementById("map-near-events");
    if (!box) {
      box = document.createElement("div");
      box.id = "map-near-events";
      box.className = "map-near-events card";
      wrap.appendChild(box);
    }
    box.innerHTML = `<button type="button" class="map-near-close" aria-label="${esc(t("close"))}">×</button>${nearEventsBoxHtml("here")}`;
    box.querySelector(".map-near-close").addEventListener("click", () => box.remove());
    fillNearEvents();
  }
  function pinIconFor(bars, clustered) {
    const cheapest = bars.map((b) => ({ b, p: (listPrice(b) || {}).price }))
      .sort((a, c) => {
        if (!a.p && !c.p) return 0;
        if (!a.p) return 1;
        if (!c.p) return -1;
        if (a.p.price !== c.p.price) return a.p.price - c.p.price;
        return (a.p.areaAverage ? 1 : 0) - (c.p.areaAverage ? 1 : 0);
      })[0];
    const anyHH = bars.some(isHappyNow);
    const anyFeat = bars.some((b) => b.featured);
    const n = bars.length;
    const countHtml = (clustered && n > 1) ? `<span class="pin-n">${n}</span>` : "";
    if (cheapest && cheapest.p) {
      const area = cheapest.p.areaAverage;
      const label = (area ? "~" : "") + euro(cheapest.p.price);
      return L.divIcon({
        className: "",
        html: `<div class="price-pin ${anyHH && !area ? "hh" : ""} ${anyFeat ? "featured" : ""} ${area ? "area-avg" : ""} ${clustered && n > 1 ? "cluster" : ""}">${anyFeat ? "★ " : ""}${anyHH && !area ? "🕒 " : ""}${label}${countHtml}</div>`,
        iconSize: [clustered && n > 1 ? 86 : 72, 28],
        iconAnchor: [20, 28],
        popupAnchor: [16, -24]
      });
    }
    return L.divIcon({
      className: "",
      html: `<div class="dot-pin ${anyFeat ? "featured" : ""} ${clustered && n > 1 ? "cluster" : ""}" aria-hidden="true">${countHtml}</div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      popupAnchor: [0, -8]
    });
  }
  function clusterCellSize(zoom) {
    if (zoom < 11) return 0.05;
    if (zoom < 12) return 0.03;
    if (zoom < 13) return 0.015;
    return 0.008;
  }
  /* Lowest zoom (15 or more) at which this bar is a single pin, not inside a bubble. */
  function focusZoomFor(bar) {
    const sc = mapClusterIndex(mapVenues());
    if (!sc) return 15;
    const k = coordKey(bar);
    const d = 0.0005;
    for (let z = 15; z <= CLUSTER_MAX_ZOOM; z++) {
      const hit = sc.idx.getClusters([bar.lng - d, bar.lat - d, bar.lng + d, bar.lat + d], z)
        .some((f) => !f.properties.cluster && f.properties.k === k);
      if (hit) return z;
    }
    return CLUSTER_MAX_ZOOM + 1;
  }
  function clearMarkers() {
    state.markers.forEach((m) => m.remove());
    state.markers = [];
    state._markerByKey = new Map();
  }
  function refreshMarkers() {
    if (!state.map || typeof L === "undefined") return;
    beginRenderCache();
    const sc = mapClusterIndex(mapVenues());
    if (!sc) { refreshMarkersGrid(); return; }
    // Pins carry the happy-hour clock, so rebuild them when the minute changes (cheap).
    const minute = Math.floor(Date.now() / 60000);
    if (state._markerMap !== state.map || state._markerSc !== sc || state._markerMinute !== minute || !state._markerByKey) {
      clearMarkers();
      state._markerMap = state.map;
      state._markerSc = sc;
      state._markerMinute = minute;
    }
    const map = state.map;
    const zoom = Math.round(map.getZoom());
    const b = map.getBounds().pad(0.35);
    const bbox = [Math.max(-180, b.getWest()), Math.max(-85, b.getSouth()), Math.min(180, b.getEast()), Math.min(85, b.getNorth())];
    const feats = sc.idx.getClusters(bbox, zoom);
    const prev = state._markerByKey;
    const next = new Map();
    feats.forEach((f) => {
      const [lng, lat] = f.geometry.coordinates;
      const p = f.properties;
      const key = p.cluster ? ("c" + p.cluster_id) : ("p" + p.k);
      let marker = prev.get(key);
      if (!marker) {
        if (p.cluster) {
          const n = p.n || p.point_count;
          marker = L.marker([lat, lng], { icon: clusterIcon(n, !!p.f), title: t("mapClusterLabel", { n: String(n) }), alt: t("mapClusterLabel", { n: String(n) }), riseOnHover: true });
          const cid = p.cluster_id;
          marker.on("click", () => {
            const z = Math.min(sc.idx.getClusterExpansionZoom(cid), CLUSTER_MAX_ZOOM + 1);
            map.setView([lat, lng], Math.max(z, zoom + 1), { animate: true });
          });
        } else {
          const bars = sc.groups.get(p.k) || [];
          marker = L.marker([lat, lng], { icon: pinIconFor(bars, false) });
          marker._plBars = bars;
          marker.bindPopup(sortVenuesCheapestFirst(bars).map(popupHtml).join("<hr class='pop-sep'>"), { maxWidth: 260, autoPan: true, autoPanPadding: [16, 72] });
          marker.on("popupopen", () => { (marker._plBars || []).forEach((x) => { if (x && x.id) trackMapView(x.id); }); });
        }
        marker.addTo(map);
      }
      next.set(key, marker);
    });
    prev.forEach((m, key) => { if (!next.has(key)) m.remove(); });
    state._markerByKey = next;
    state.markers = Array.from(next.values());
  }
  /* Fallback (supercluster failed to load): the pre-v92.3 grid grouping. */
  function refreshMarkersGrid() {
    if (!state.map || typeof L === "undefined") return;
    state.markers.forEach((m) => m.remove());
    state.markers = [];
    const zoom = state.map.getZoom();
    const clustered = zoom < 14;
    const groups = new Map();
    const bounds = clustered ? null : state.map.getBounds().pad(0.4);
    mapVenues().forEach((bar) => {
      if (bar.lat == null) return;
      if (bounds && !bounds.contains([bar.lat, bar.lng])) return;
      let gkey;
      if (clustered) {
        const cell = clusterCellSize(zoom);
        gkey = "c:" + Math.round(bar.lat / cell) + "," + Math.round(bar.lng / cell);
      } else {
        gkey = bar.lat.toFixed(5) + "," + bar.lng.toFixed(5);
      }
      if (!groups.has(gkey)) groups.set(gkey, []);
      groups.get(gkey).push(bar);
    });
    groups.forEach((bars) => {
      const lat = bars.reduce((s, b) => s + b.lat, 0) / bars.length;
      const lng = bars.reduce((s, b) => s + b.lng, 0) / bars.length;
      const icon = pinIconFor(bars, clustered);
      const marker = L.marker([lat, lng], { icon }).addTo(state.map);
      marker._plBars = bars;
      if (clustered && bars.length > 8) {
        marker.on("click", () => openMapSheet(sortVenuesCheapestFirst(bars)));
      } else {
        marker.bindPopup(sortVenuesCheapestFirst(bars).map(popupHtml).join("<hr class='pop-sep'>"), { maxWidth: 260, autoPan: true, autoPanPadding: [16, 72] });
        marker.on("popupopen", () => { (marker._plBars || []).forEach((b) => { if (b && b.id) trackMapView(b.id); }); });
      }
      state.markers.push(marker);
    });
  }
  function openMapSheet(bars) {
    const el = document.getElementById("map-sheet");
    if (!el) return;
    el.hidden = false;
    (bars || []).forEach((b) => { if (b && b.id) trackMapView(b.id); });
    const maps = topRankMaps();
    bars = sortVenuesCheapestFirst(bars);
    el.innerHTML = bars.map((bar) => {
      const approx = (bar.locationPrecision === "town") ? `<div class="bar-meta">${t("clusterTown")}</div>` : "";
      return barCard(bar, maps).replace("</a>", approx + "</a>");
    }).join("") + `<button type="button" class="btn btn-ghost btn-sm btn-block" id="close-sheet">${t("close")}</button>`;
    el.querySelector("#close-sheet").addEventListener("click", () => { el.hidden = true; });
  }


  function foodSuggestCardHtml(bar) {
    const info = foodInfo(bar);
    const mine = (window.PLStore && PLStore.myFood) ? PLStore.myFood(bar.id) : {};
    const mineOn = Object.keys(mine).length > 0;
    const types = (window.PLStore && PLStore.FOOD_TYPES) ? PLStore.FOOD_TYPES : [];
    let body = "";
    if (info.serves === "yes") {
      body += foodChipsHtml(bar, false);
      if (info.official) body += "<p class=\"vote-hint\">" + esc(t("foodSetByBar")) + "</p>";
    }
    // Official yes/no: still no unknown label. Visitors can confirm types only when official is not set.
    if (!info.official) {
      body += "<p class=\"vote-hint\">" + esc(t("foodSuggestHint")) + "</p>"
        + "<label class=\"toggle\"><span>" + esc(t("servesFoodQ")) + "</span>"
        + "<input type=\"checkbox\" id=\"food-serves\"" + (mineOn ? " checked" : "") + "></label>"
        + "<div id=\"food-types-wrap\"" + (mineOn ? "" : " hidden") + ">"
        + "<div class=\"atm-grid\">"
        + types.map((ft) => {
            const on = !!mine[ft.id];
            return "<label class=\"atm-btn" + (on ? " on" : "") + "\"><input type=\"checkbox\" name=\"food-type\" value=\"" + ft.id + "\"" + (on ? " checked" : "") + "> " + esc(t(ft.key)) + "</label>";
          }).join("")
        + "</div>"
        + "<button type=\"button\" class=\"btn btn-sea btn-sm mt-8\" id=\"food-submit\">" + esc(t("foodSubmit")) + "</button>"
        + "</div>";
    }
    if (!body) return "";
    return "<div class=\"card\" id=\"food-card\"><h2>" + esc(t("foodHeading")) + "</h2>" + body + "</div>";
  }

  function barGaugeDrinkId(bar) {
    const ids = barPricedDrinks(bar);
    if (!ids.length) return null;
    if (state._barGaugeDrink && state._barGaugeDrink.barId === bar.id && ids.indexOf(state._barGaugeDrink.drinkId) >= 0) {
      return state._barGaugeDrink.drinkId;
    }
    if (ids.indexOf(state.drink) >= 0) return state.drink;
    if (ids.indexOf("lager") >= 0) return "lager";
    return ids[0];
  }
  function barGaugeRange(drinkId, barPrice, islandPrice) {
    const base = gaugeRangeFor(drinkId);
    let min = base.min, max = base.max;
    [barPrice, islandPrice].forEach((v) => {
      if (v == null || Number.isNaN(v)) return;
      if (v < min) min = Math.max(0, Math.floor(v * 10) / 10 - 0.2);
      if (v > max) max = Math.ceil(v * 10) / 10 + 0.2;
    });
    if (max <= min) max = min + 1;
    return { min, max };
  }
  function barGaugeHtml(bar, size) {
    const drinkId = barGaugeDrinkId(bar);
    const drinks = barPricedDrinks(bar);
    if (!drinkId || !drinks.length) return "";
    const price = barOwnPrice(bar, drinkId);
    if (!price || price.price == null || price.areaAverage) return "";
    const island = islandAverageForSize(drinkId, price.size);
    const range = barGaugeRange(drinkId, price.price, island && island.price);
    const verdictKey = gaugeVerdictKey(price.price, island, range);
    const est = priceTagHtml(price);
    const islandLine = (island && (island.currency === "USD" || island.currency === "EUR") && island.price != null)
      ? gaugeAvgLabel(drinkId, island.latest || drinksGaugeLatest(null, island))
      : "";
    const sizeClass = size === "lg" ? "is-lg" : "is-sm";
    const opts = drinks.map((id) => {
      const on = id === drinkId ? " selected" : "";
      return `<option value="${esc(id)}"${on}>${esc(t(id))}</option>`;
    }).join("");
    return `<div class="card bar-gauge-card bar-gauge ${sizeClass}" id="bar-gauge" data-bar="${esc(bar.id)}">
      <label class="bar-gauge-drink">
        <span class="visually-hidden">${esc(t("barGaugeDrink"))}</span>
        <select id="bar-gauge-drink" aria-label="${esc(t("barGaugeDrink"))}">${opts}</select>
      </label>
      <div class="gauge-dial">
        ${gaugeSVG(price.price, range, island)}
        <div class="gauge-ends">
          <span class="gauge-end is-bargain"><span class="gauge-emo" aria-hidden="true">🤑</span> ${t("bargainFun")}</span>
          <span class="gauge-end is-pricey"><span class="gauge-emo" aria-hidden="true">😬</span> ${t("priceyFun")}</span>
        </div>
      </div>
      <div class="gauge-readout">
        <div class="gauge-price">${euro(price.price)}${est}</div>
        <div class="gauge-verdict ${verdictKey}">${t(verdictKey)}</div>
        ${islandLine ? `<div class="gauge-caption">${esc(islandLine)}</div>` : ""}
      </div>
    </div>`;
  }
  function bindBarGauge() {
    const sel = document.getElementById("bar-gauge-drink");
    const wrap = document.getElementById("bar-gauge");
    if (!sel || !wrap) return;
    sel.addEventListener("change", () => {
      const barId = wrap.getAttribute("data-bar");
      const bar = barById(barId);
      if (!bar) return;
      state._barGaugeDrink = { barId: bar.id, drinkId: sel.value };
      const body = document.querySelector(".screen-body");
      const top = pageScrollTop();
      render();
      const next = document.querySelector(".screen-body");
      pageScrollTop(top);
    });
  }
  function screenCafe(id) {
    const cafe = cafeById(id);
    if (!cafe) {
      if (!Array.isArray(state.cafes)) {
        loadCafes().then(() => { if (parseRoute().id === id) render(); });
        return `${header({ back: "#/" })}<div class="screen-body"><p class="bar-meta">${esc(t("cafeLoading"))}</p></div>${nav("home")}`;
      }
      return `${header({ back: "#/" })}<div class="screen-body"><p class="empty">Not found</p></div>${nav("home")}`;
    }
    const town = townById(cafe.townId);
    const web = plHttpsUrl(cafe.website || "");
    const hours = barHoursOf(cafe) ? barHoursCardHtml(cafe) : "";
    const claimedNote = (cafe.claimed || cafe.featured)
      ? ` <span class="owner-verified-note">${t("ownerVerifiedNote")}</span>`
      : "";
    return `${header({ back: "#/cafes" })}
      <div class="screen-body cafe-page">
        <div class="bar-page-head"><div class="bar-page-head-body">
          <h1>${esc(cafe.name)} ${kindTagHtml(cafe)}</h1>
          <p class="bar-meta">${esc(cafe.address || "")}${town ? " · " + esc(barTownLabel(cafe)) : ""}${claimedNote}</p>
        </div></div>
        ${venueClaimCtaHtml(cafe)}
        ${coffeeVenueGaugeHtml(cafe)}
        <p class="disclaimer">${esc(t("cafeNote"))}</p>
        ${hours}
        ${cafe.lat != null ? `<div class="card card-tight"><h2>${t("viewOnMap")}</h2><div id="bar-mini-map"></div></div>` : ""}
        <a class="btn btn-block" target="_blank" rel="noopener" href="${directionsHref(cafe)}">${t("directions")}</a>
        ${web ? `<p class="mt-8"><a class="btn btn-ghost btn-block" target="_blank" rel="noopener nofollow" href="${esc(web)}">${esc(t("cafeWebsite"))}</a></p>` : ""}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
  }
  function screenBar(id) {
    let bar = barById(id);
    if ((!bar || (isCafeId(id) && !bar)) && !Array.isArray(state.cafes)) {
      loadCafes().then(() => { if (parseRoute().id === id) render(); });
      return `${header({ back: "#/cafes" })}<div class="screen-body"><p class="bar-meta">${esc(t("cafeLoading"))}</p></div>${nav("cafes")}`;
    }
    if (!bar || bar.hidden || bar.test) return `${header({ back: "#/" })}<div class="screen-body"><p class="empty">Not found</p></div>${nav("home")}`;
    trackBarView(bar.id);
    const town = townById(bar.townId);
    const cafeMode = cafeMenuMode(bar);
    const hh = cafeMode ? null : effectiveHappyHour(bar);
    const pending = hh && hh.status === "pending";
    const pricePool = cafeMode ? cafeMenuPrices(bar) : visiblePrices(bar);
    const prices = pricePool.slice().sort((a, b) => {
      const pa = Number(a.price), pb = Number(b.price);
      if (pa !== pb) return pa - pb;
      const da = String(a.drink || ""), db = String(b.drink || "");
      if (da !== db) return da.localeCompare(db);
      return String(a.drinkType || "").localeCompare(String(b.drinkType || ""));
    });
    const compareDrink = cafeMode ? null : (barGaugeDrinkId(bar) || (isAllDrinkView() ? null : state.drink));
    const areaP = (compareDrink) ? asAreaPrice(areaAverageFor(bar, compareDrink), compareDrink) : null;
    const all = PLStore.counts(bar.id, "all");
    const mine = PLStore.myVote(bar.id);
    const mineTags = PLStore.myTags(bar.id);
    const tagCounts = PLStore.tagCounts(bar.id);
    const maps = topRankMaps();
    const ribbon = listRibbonFor(bar, maps);
    const type = cardPrimaryTypeInfo(bar);
    const metaBits = [town ? barTownLabel(bar) : "", type.label].filter(Boolean);
    const claimBit = (bar.claimed || bar.featured)
      ? ` <span class="owner-verified-note">${t("ownerVerifiedNote")}</span>`
      : "";
    const backHref = cafeMode ? "#/cafes" : "#/";
    const emptyMenu = cafeMode
      ? `<div class="add-nudge-card">
            <p><strong>${esc(t("noPricesYetAdd"))}</strong></p>
            <p class="add-nudge-actions"><a class="btn btn-sun btn-sm" href="#/add/${esc(bar.id)}">${esc(t("addPriceShort"))}</a></p>
          </div>`
      : (isLocked(bar) ? `<p class="bar-meta">${t("noPriceYet")} · <a href="#/add/${bar.id}">${t("updatePrice")}</a></p>` : `<div class="add-nudge-card">
            <p><strong>${esc(t("addNudge"))}</strong></p>
            <p class="bar-meta">${esc(t("addNudgeHint"))}</p>
            <p class="add-nudge-actions"><a class="btn btn-sun btn-sm" href="#/add/${esc(bar.id)}">${esc(t("addNudgePrice"))}</a> <a class="btn btn-ghost btn-sm" href="#/bar/${esc(bar.id)}/happy">${esc(t("editHappyHour"))}</a></p>
          </div>`);
    return `${header({ back: backHref })}
      <div class="screen-body bar-page">
        <div class="bar-page-head${bar.featured ? " is-featured" : " is-plain"}${ribbon ? " has-ribbon" : ""}">
          ${ribbon}
          <div class="bar-page-head-body">
            <h1>${esc(bar.name)} ${kindTagHtml(bar)} ${barVerifiedTick(bar)} ${bar.featured ? `<span class="tag featured">${t("featured")}</span>` : ""}</h1>
            ${bar.closed ? `<p class="closed-banner"><span class="tag closed">${esc(t("closed"))}</span> ${esc(t("closedNote"))}</p>` : closureNoteHtml(bar, true)}
            ${metaBits.length ? `<p class="bar-meta">${esc(metaBits.join(" · "))}</p>` : ""}
            ${barVoteMiniHtml({ barName: bar.name, score: all.score, up: all.up, down: all.down, mine, paused: !!bar.votingPaused })}
          </div>
        </div>
        ${venueClaimCtaHtml(bar)}
        ${addMissingPlaceBtnHtml()}
        ${cafeMode ? "" : cardHhChipHtml(bar)}
        ${cardIconTagsHtml(bar, type.id)}
        ${acceptsCardRowHtml(bar)}
        <div class="card price-menu-card" id="still-right">
          <h2>${t("pricesTitle")}</h2>
          ${isLocked(bar) ? `<p class="verified-price-note">${t("pricesSetByBar")}</p>` : ""}
          ${prices.length ? prices.map((p) => menuRow(bar, p, cafeMode)).join("") : emptyMenu}
          ${areaP && areaP.areaAverage ? `<div class="area-avg-card area-avg-block">
            <div class="area-avg-price">${euro(areaP.price)}</div>
            <p class="bar-meta">${t("areaAvg")} · ${sizeLabel(areaP.size)}</p>
            <p class="bar-meta">${esc(areaSourceLine(areaP))}</p>
            ${isLocked(bar) ? "" : `<p><a class="btn btn-ghost btn-sm" href="#/add/${esc(bar.id)}" id="area-add-price">${t("addPriceShort")}</a></p>`}
          </div>` : ""}
        </div>
        <section class="bar-events-strip" id="bar-events-strip" hidden>
          <h2>${t("barEvents")}</h2>
          <div id="bar-events-strip-list"></div>
        </section>
        <div class="bar-page-actions">
          <a class="bar-action" data-stat="directions" data-bar-id="${esc(bar.id)}" target="_blank" rel="noopener" href="${directionsHref(bar)}">${t("directions")}</a>
          <a class="bar-action" href="#/add/${bar.id}">${t("updatePrice")}</a>
        </div>
        ${bar.cover && bar.featured ? `<img class="bar-cover" src="${esc(bar.cover.url)}" alt="${esc(bar.name)}" width="${Number(bar.cover.w) || 1600}" height="${Number(bar.cover.h) || 1000}" loading="lazy" decoding="async">` : ""}
        <div class="bar-page-extras">
          <p class="been-row">${beenHereBtnHtml(bar)}</p>
          ${window.PLJourney && PLJourney.barShareHtml ? PLJourney.barShareHtml(bar) : ""}
          ${bar.address ? `<p class="bar-meta bar-address">${esc(bar.address)}${town ? " · " + esc(barTownLabel(bar)) : ""}</p>` : ""}
          <p class="sources"><button type="button" class="fix-address-link" id="fix-address">${t("fixAddress")}</button>${claimBit}</p>
        </div>
        ${venueTagsBarHtml(bar)}
        ${cafeMode ? barHoursCardHtml(bar) : ""}
        ${cafeMode ? (prices.length ? coffeeVenueGaugeHtml(bar) : "") : (barPricedDrinks(bar).length ? barGaugeHtml(bar, bar.featured ? "lg" : "sm") : "")}
        ${cafeMode ? "" : fullMenuHtml(bar)}
        <div class="card">
          <h2>${t("atmosphere")}</h2>
          <p class="vote-hint">${t("tagHint")}</p>
          <div class="atm-grid">
            ${PLStore.TAGS.map((tg) => {
              const on = !!mineTags[tg.id];
              const n = tagCounts[tg.id] || 0;
              return `<button type="button" class="atm-btn ${on ? "on" : ""}" data-tag="${tg.id}">${esc(t(tg.key))} <span class="count">${n}</span></button>`;
            }).join("")}
          </div>
        </div>
        ${foodSuggestCardHtml(bar)}
        ${bar.loyalty && bar.loyalty.enabled ? loyaltyCardHtml(bar) : ""}
        ${cafeMode ? "" : `<div class="card">
          <h2>${t("happyHour")}</h2>
          ${hh ? (function () {
                    const slots = hhSlots(hh);
                    const tags = `${pending && !isLocked(bar) ? `<span class="tag pending">${t("pending")}</span>` : ((hh.source === "venue-website" || hh.source === "venue" || isLocked(bar)) ? `<span class="tag area">${t("venueHours")}</span>` : "")}`;
                    if (slots.length > 1) {
                      return slots.map((s) => `<p><strong>${esc(formatSlotRange(s))}</strong> ${daysLabel(s.days || hh.days)} ${s === slots[0] ? tags : ""} ${esc(slotDealText(s, null) || "")}</p>`).join("");
                    }
                    const s = slots[0] || hh;
                    return `<p><strong>${esc(formatSlotRange(s))}</strong> ${daysLabel(hh.days)} ${tags}</p>
                  <p>${esc(slotDealText(s, hh) || "")}</p>`;
                  })() : `<p class="bar-meta">${t("noHappyHour")}</p>`}
          ${isLocked(bar) ? "" : `<a class="btn btn-ghost btn-sm" href="#/bar/${bar.id}/happy">${t("editHappyHour")}</a>`}
        </div>`}
        ${cafeMode ? "" : barHoursCardHtml(bar)}
        <div class="card" id="bar-events-card">
          <h2>${t("barEvents")}</h2>
          <div id="bar-events-list"><p class="bar-meta">${t("barEventsEmpty")}</p></div>
          <div class="bar-events-actions">
            <a class="btn btn-ghost btn-sm" href="#/events/add/${bar.id}">${t("barEventsAdd")}</a>
            ${(IOS_APP || !paidListingsEnabled()) ? "" : `<a class="btn btn-fe" href="/owner/">${t("featureYours")}</a>`}
          </div>
        </div>
        ${accessCardHtml(bar)}
        ${wheelchairCardHtml(bar)}
        ${bar.lat != null ? `<div class="card card-tight">
          <h2>${t("viewOnMap")}</h2>
          <div id="bar-mini-map"></div>
          <a class="btn btn-sea btn-block" href="#/map/${bar.id}">${t("viewOnMap")}</a>
        </div>` : ""}
        ${barPublicLinksHtml(bar)}
        <p class="report-bar"><a href="#/feedback">${esc(legalText("reportBar"))}</a></p>
        <p class="disclaimer">${esc(t("priceDisclaimer"))}</p>
        ${priceCheckLine()}
        ${contactUsButton(bar)}
        ${legalFooter()}
      </div>
      ${nav(cafeMode ? "cafes" : "home")}`;
  }

  function daysLabel(days) {
    if (!days || days.length === 7) return state.lang === "es" ? "todos los días" : "daily";
    const names = { 1: t("dayMon"), 2: t("dayTue"), 3: t("dayWed"), 4: t("dayThu"), 5: t("dayFri"), 6: t("daySat"), 0: t("daySun") };
    return (days || []).map((d) => names[d]).join(" ");
  }
  /* v92.3 "Full menu": every other drink on the bar's own menu (bar.menu.sections), collapsed below the
     main price menu. Display only: never used by the gauge, rankings, cheapest sorting or search. */
  const MENU_SRC_KEYS = { "menu board photo (Liam)": "menuSrc_liamPhoto" };
  function fullMenuHtml(bar) {
    const m = bar && bar.menu;
    const secs = m && Array.isArray(m.sections) ? m.sections.filter((x) => x && Array.isArray(x.items) && x.items.length) : [];
    if (!secs.length) return "";
    const n = secs.reduce((a, x) => a + x.items.length, 0);
    const cat = (c) => { const k = "menuCat_" + c; const v = t(k); return v === k ? t("menuCat_other") : v; };
    const src = m.source ? (MENU_SRC_KEYS[m.source] ? t(MENU_SRC_KEYS[m.source]) : m.source) : "";
    const body = secs.map((sec) => {
      const two = sec.items.some((it) => it.mixed != null);
      const head = two ? `<th class="num">${esc(t("menuGlass"))}</th><th class="num">${esc(t("menuMixed"))}</th>` : `<th class="num">${esc(t("menuPrice"))}</th>`;
      const rows = sec.items.map((it) => {
        const name = `<td>${esc(it.name || "")}${it.note ? `<br><span class="bar-meta">${esc(it.note)}</span>` : ""}</td>`;
        return two
          ? `<tr>${name}<td class="num">${it.glass != null ? euro(it.glass) : (it.price != null ? euro(it.price) : "—")}</td><td class="num">${it.mixed != null ? euro(it.mixed) : "—"}</td></tr>`
          : `<tr>${name}<td class="num">${euro(it.price != null ? it.price : it.glass)}</td></tr>`;
      }).join("");
      return `<h3>${esc(cat(sec.cat))}</h3><table class="full-menu-table"><thead><tr><th>&nbsp;</th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    }).join("");
    return `<details class="card full-menu"><summary><span class="full-menu-title">${esc(t("fullMenu"))}</span> <span class="bar-meta">${esc(t("fullMenuCount", { n }))}</span></summary>
      ${src ? `<p class="updated">${esc(t("fullMenuSource", { src }))}</p>` : ""}
      <p class="bar-meta">${esc(t("fullMenuNote"))}</p>${body}</details>`;
  }
  /* v95.1 green tick (Yes, this is right = a confirm) and red X (Wrong price = the Update price sheet) on every price row.
     Hidden on your own price and for a suspended device; one action per price (server-enforced). */
  function priceActionsHtml(bar, p) {
    if (p.areaAverage) return `<a class="btn btn-ghost btn-sm" href="#/add/${esc(bar.id)}">${t("addPriceShort")}</a>`;
    if (window.PLJourney && PLJourney.banned()) return "";
    const key = PLStore.drinkKey(bar.id, p);
    if (PLStore.isMyPrice && PLStore.isMyPrice(bar.id, key, p.price)) return `<span class="pa-own">${esc(t("paYours"))}</span>`;
    const done = PLStore.priceAction ? PLStore.priceAction(bar.id, key, p.price) : "";
    if (done) return `<span class="pa-done">${esc(done === "x" ? t("paSentX") : t("paSentTick"))}</span>`;
    return `<span class="pa-btns"><button type="button" class="pa-btn pa-tick" data-pa-tick="${esc(p.id)}" aria-label="${esc(t("paTick"))}" title="${esc(t("paTick"))}"><span aria-hidden="true">✓</span></button><button type="button" class="pa-btn pa-x" data-pa-x="${esc(p.id)}" aria-label="${esc(t("paX"))}" title="${esc(t("paX"))}"><span aria-hidden="true">✕</span></button></span>`;
  }
  function menuRow(bar, p, cafeMode) {
    const srcUrl = p.source && p.source.url;
    const hhBits = (!cafeMode && p.happyHour) ? ` <span class="tag hh">HH</span>${formatSlotRange(p) ? ` <span class="bar-meta">${esc(formatSlotRange(p))}</span>` : ""}` : "";
    const metaBits = [priceSrcHtml(p), srcUrl ? `<a href="${esc(srcUrl)}" target="_blank" rel="noopener">${t("sources")}</a>` : (cafeMode ? esc(t("sources")) : "")].filter(Boolean);
    return `<div class="menu-row">
      <div class="menu-row-info">
        <div class="what"><strong>${esc(p.drink)}</strong> · ${esc(sizeLabel(p.size))}${hhBits}</div>
        ${p.igicExcluded ? `<div class="bar-meta igic-note">${esc(t("igicNote"))}</div>` : ""}
        ${metaBits.length ? `<div class="meta">${metaBits.join(" · ")}</div>` : ""}
      </div>
      <div class="text-right">
        <div class="bar-price">${euro(p.price)}</div>
        ${priceActionsHtml(bar, p)}
      </div>
    </div>`;
  }

  function screenHappy(id) {
    const bar = barById(id);
    if (!bar) return screenBar(id);
    if (isLocked(bar)) {
      return `${header({ back: "#/bar/" + id, title: t("editHappyHour") })}
      <div class="screen-body">
        <p class="verified-price-note">${t("hhLocked")}</p>
        <p class="disclaimer">${t("pricesSetByBar")}</p>
      </div>
      ${nav("home")}`;
    }
    const existing = effectiveHappyHour(bar) || {};
    const days = new Set(existing.days || []);
    const dayBtns = [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const key = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"][d];
      return `<label class="day"><input type="checkbox" name="day" value="${d}" ${days.has(d) ? "checked" : ""}> ${t(key)}</label>`;
    }).join("");
    return `${header({ back: "#/bar/" + id, title: t("editHappyHour") })}
      <div class="screen-body">
        <p class="disclaimer">${t("hhPendingNote")}</p>
        <form id="hh-form" data-bar="${id}">
          <label>${t("hhDays")}</label>
          <div class="days">${dayBtns}</div>
          <label>${t("hhStart")}</label>
          <input type="time" name="start" value="${esc(existing.start || "16:00")}" required>
          <label>${t("hhEnd")}</label>
          <input type="time" name="end" value="${esc(existing.end || "19:00")}" required>
          <label>${t("hhDeal")}</label>
          <input type="text" name="deal" value="${esc(existing.deal || "")}" maxlength="160">
          <label>${t("hhDrinks")}</label>
          <input type="text" name="drinks" value="${esc((existing.drinks || []).join(", "))}" placeholder="lager, cider…">
          <div class="form-actions"><button class="btn btn-sun btn-block" type="submit">${t("hhSubmit")}</button></div>
        </form>
      </div>
      ${nav("home")}`;
  }

  function screenAdd(prefillId) {
    const preBar = prefillId ? barById(prefillId) : null;
    let bars = listedBars().slice();
    if (preBar && isCafe(preBar) && !bars.some((b) => b.id === preBar.id)) bars.push(preBar);
    bars.sort((a, b) => a.name.localeCompare(b.name));
    const defaultType = (preBar && cafeMenuMode(preBar)) ? "coffee" : (isAllDrinkView() ? "lager" : state.drink);
    const addBack = (preBar && cafeMenuMode(preBar)) ? "#/bar/" + preBar.id : "#/";
    return `${header({ back: addBack })}
      <div class="screen-body">
        <h1>${t("addTitle")}</h1>
        <p class="disclaimer">${t("addHint")}</p>
        ${prefillId && isLocked(barById(prefillId)) ? `<p class="verified-price-note">${t("pricesLocked")}</p>` : ""}
        <form id="add-form">
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <label>${t("fieldBar")}</label>
          <select name="barId">
            <option value="">${t("pickBar")}</option>
            ${bars.map((b) => `<option value="${b.id}" ${b.id === prefillId && !isLocked(b) ? "selected" : ""}>${esc(b.name)}${isLocked(b) ? " ✓" : ""}</option>`).join("")}
            <option value="__new">${t("newBar")}</option>
          </select>
          <div id="new-bar-wrap" hidden>
            <label>${t("newBarName")}</label>
            <input type="text" name="newName" maxlength="80">
            <label>${t("fieldTown") === "fieldTown" ? t("townFilter") : t("townFilter")}</label>
            <select name="newTown">${state.data.towns.map((x) => `<option value="${x.id}">${x.name}</option>`).join("")}</select>
          </div>
          <div class="price-rows" id="add-price-rows">${priceRowHtml({ drinkType: defaultType })}</div>
          <button type="button" class="btn btn-ghost btn-sm mt-8" id="add-price-row-add">${t("addPriceRow")}</button>
          <div class="form-actions"><button class="btn btn-sun btn-block" type="submit">${t("submitPrice")}</button></div>
        </form>
      </div>
      ${nav("add")}`;
  }

  function shortAreaLine(bar) {
    const raw = String((bar && bar.address) || "").trim();
    if (!raw) return "";
    const town = townById(bar.townId);
    const drop = [];
    const addDrop = (s) => { if (s) drop.push(String(s).toLowerCase()); };
    if (town) {
      addDrop(town.name);
      addDrop(town.nameEs);
      (town.aliases || []).forEach(addDrop);
    }
    [(window.PH && window.PH.place) || "Oahu", "Hawaii", "Hawái", "Hawaii", "Hawái"].forEach(addDrop);
    const parts = raw.split(",").map((part) => part.replace(/\b\d{5}\b/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const keep = parts.filter((part) => {
      const low = part.toLowerCase();
      return !drop.some((n) => low === n || low.endsWith(" " + n) || low.startsWith(n + " "));
    });
    let line = keep.join(", ");
    if (!line) return "";
    if (line.length > 52) line = line.slice(0, 49).trim() + "…";
    return line;
  }
  function cheapestListedPrice(bar) {
    const slot = activeHappySlot(bar);
    const list = visiblePrices(bar).filter((p) => p && p.price != null && !p.areaAverage && !isFaded(p) && (!p.happyHour || (slot && priceMatchesHappySlot(p, slot))));
    if (!list.length) return null;
    list.sort((a, b) => a.price - b.price || (a.happyHour ? 1 : 0) - (b.happyHour ? 1 : 0));
    return list[0];
  }
  function rankDrinkLabel(p) {
    if (!p) return "";
    const typed = p.drinkType ? t(p.drinkType) : "";
    if (typed && typed !== p.drinkType) return typed;
    if (p.drinkType === "soft") return t("softDrinks");
    return p.drink || p.drinkType || "";
  }
  function rankPriceHtml(bar) {
    const picked = listPrice(bar);
    const p = picked && picked.price;
    if (!p) return `<div class="rank-price is-none">${esc(t("noPriceYet"))}</div>`;
    const head = t("fromPrice", { price: euro(p.price) });
    const detail = t("fromPriceDrink", { drink: listDrinkLabel(p), size: sizeLabel(p.size) });
    const est = p.areaAverage ? "" : priceTagHtml(p);
    const hh = p.happyHour ? ` <span class="tag hh">HH</span>` : "";
    return `<div class="rank-price">${esc(head)} <span class="rank-price-detail">${esc(detail)}</span>${hh}${est}</div>`;
  }
  function rankPlaceHtml(bar) {
    const town = barTownLabel(bar);
    const area = shortAreaLine(bar);
    const bits = [];
    if (town) bits.push(esc(town));
    if (area) bits.push(esc(area));
    if (!bits.length) return "";
    return `<div class="rank-place"><span class="rank-pin" aria-hidden="true">📍</span> ${bits.join(" · ")}</div>`;
  }
  function rankDirsHtml(bar) {
    return `<a class="rank-dirs" data-stat="directions" data-bar-id="${esc(bar.id)}" target="_blank" rel="noopener" href="${esc(directionsHref(bar))}"><span aria-hidden="true">➜</span> ${esc(t("directions"))}</a>`;
  }


  function topMatchBars(qRaw, opts) {
    const q = foldText(qRaw);
    let bars = topKindVenues();
    if (!(opts && opts.allTowns) && state.topTownId && state.topTownId !== "all") {
      bars = bars.filter((b) => b.townId === state.topTownId);
    }
    if (!q) return null;
    const out = [];
    bars.forEach((bar) => {
      const town = townById(bar.townId);
      const hay = foldText([bar.name, bar.address, town && town.name, town && town.nameEs, barTownLabel(bar)].filter(Boolean).join(" "));
      const s = matchScore(hay, q);
      if (s >= 0) out.push({ bar, s });
    });
    out.sort((a, b) => a.s - b.s || a.bar.name.localeCompare(b.bar.name));
    return out;
  }
  function topBarCardHtml(bar, rank) {
    const counts = PLStore.counts(bar.id, state.topTab);
    const mine = PLStore.myVote(bar.id);
    const n = rank;
    const townName = barTownLabel(bar) || (window.PH && window.PH.place) || "Oahu";
    const ribbon = (n != null)
      ? `<div class="rank-ribbon"><span class="rank-ribbon-star" aria-hidden="true">★</span>${esc(t("topRibbon", { n: String(n), place: townName }))}</div>`
      : "";
    const coffee = state.topKind === "cafes" ? cheapestPublicCoffee(bar) : null;
    const picked = state.topKind === "cafes" ? coffee : listPrice(bar);
    const p = picked && picked.price;
    const type = cardPrimaryTypeInfo(bar);
    const metaBits = [townName, type.label].filter(Boolean);
    const feat = bar.featured ? `<span class="tag featured">${t("featured")}</span>` : "";
    const name = state.topQ ? highlightMatch(bar.name, state.topQ) : esc(bar.name);
    const scoreClass = counts.score > 0 ? "pos" : counts.score < 0 ? "neg" : "";
    const scoreHtml = counts.total
      ? `<span class="bar-score ${scoreClass}">${t("score")} ${scoreLabel(counts.score)}</span>`
      : "";
    const status = p ? priceSrcHtml(p) : "";
    const footLeft = [scoreHtml, status].filter(Boolean).join(" · ");
    return `<div class="card rank-card${ribbon ? " has-ribbon" : ""}${bar.featured ? " is-featured" : ""}">
      ${ribbon}
      <div class="card-main">
        <div class="card-info">
          <div class="name-row"><a class="rank-name nm" href="#/bar/${bar.id}">${name}</a> ${barVerifiedTick(bar)} ${feat}</div>
          ${metaBits.length ? `<div class="meta">${esc(metaBits.join(" · "))}</div>` : ""}
          ${state.topKind === "cafes" ? "" : cardHhChipHtml(bar)}
        </div>
        ${cardPriceBadgeHtml(p, bar)}
      </div>
      ${cardIconTagsHtml(bar, type.id)}
      ${closureNoteHtml(bar, false)}
      <div class="card-foot card-foot-rank">
        <div class="card-foot-text">${footLeft}</div>
        ${voteCtrlHtml({ barId: bar.id, barName: bar.name, score: counts.score, up: counts.up, down: counts.down, mine, variant: "rank" })}
      </div>
      ${rankDirsHtml(bar)}
    </div>`;
  }
  function topKindVenues() {
    if (state.topKind === "cafes") {
      if (!Array.isArray(state.cafes)) loadCafes().then(() => { if (parseRoute().path === "top") render(); });
      return cafeList();
    }
    return listedBars().filter((b) => !isCafe(b));
  }
  function topResultsHtml() {
    const q = String(state.topQ || "").trim();
    if (q) {
      const hits = topMatchBars(q) || [];
      if (!hits.length) return `<p class="empty">${t("topSearchNone")}</p>`;
      return hits.map((x) => topBarCardHtml(x.bar, null)).join("");
    }
    const pool = topKindVenues();
    const scored = PLStore.ranked(state.topTab, state.topTownId, pool);
    const seen = new Set(scored.map((x) => x.bar.id));
    const zeros = pool.filter((b) => {
      if (seen.has(b.id)) return false;
      if (state.topTownId && state.topTownId !== "all") {
        if (state.topTownId === "other") {
          const town = townById(b.townId);
          if (!(town && town.group === "other")) return false;
        } else if (b.townId !== state.topTownId) return false;
      }
      return true;
    }).sort((a, b) => nameCmp(a.name, b.name)).map((bar) => ({ bar, score: 0, total: 0 }));
    const list = scored.concat(state.topKind === "cafes" ? zeros : []);
    if (!list.length) return `<p class="empty">${t(state.topKind === "cafes" ? "noCafeVotes" : "noVotes")}</p>`;
    return list.map((x, i) => topBarCardHtml(x.bar, x.total ? (scored.indexOf(x) + 1) : null)).join("");
  }
  function topSearchHtml(opts) {
    const o = opts || {};
    const id = o.id || "top-search-input";
    const clearId = o.clearId || "top-search-clear";
    const q = String(o.q != null ? o.q : (state.topQ || ""));
    const ph = o.placeholder || t(state.topKind === "cafes" ? "topSearchCafes" : "topSearch");
    return `<div class="top-search home-search-wrap">
          <label class="visually-hidden" for="${esc(id)}">${esc(ph)}</label>
          <input type="search" id="${esc(id)}" class="home-search-input" autocomplete="off" spellcheck="false" placeholder="${esc(ph)}" value="${esc(q)}">
          <button type="button" class="home-search-clear" id="${esc(clearId)}" aria-label="${esc(t("searchClear"))}"${q ? "" : " hidden"}>×</button>
        </div>`;
  }
  function claimablePlaces() {
    const seen = new Set();
    const out = [];
    listedBars().concat(cafeList()).forEach((b) => {
      if (!b || !b.id || seen.has(b.id) || b.hidden || b.test || b.closed) return;
      seen.add(b.id);
      out.push(b);
    });
    return out;
  }
  function listClaimMatchBars(qRaw) {
    const q = foldText(qRaw);
    if (!q) return [];
    const out = [];
    claimablePlaces().forEach((bar) => {
      const town = townById(bar.townId);
      const hay = foldText([bar.name, bar.address, town && town.name, town && town.nameEs, barTownLabel(bar)].filter(Boolean).join(" "));
      const s = matchScore(hay, q);
      if (s >= 0) out.push({ bar, s });
    });
    out.sort((a, b) => a.s - b.s || a.bar.name.localeCompare(b.bar.name));
    return out;
  }
  function listClaimResultsHtml() {
    const q = String(state.listClaimQ || "").trim();
    if (!q) return "";
    const hits = listClaimMatchBars(q).slice(0, 12);
    if (!hits.length) return `<p class="empty">${t("topSearchNone")}</p>`;
    return `<ul class="list-claim-results">${hits.map(({ bar }) => {
      const claimed = !!(bar.claimed || bar.featured);
      const town = barTownLabel(bar);
      const name = highlightMatch(bar.name, q);
      const meta = town ? `<span class="bar-pick-meta">${esc(town)}</span>` : "";
      if (claimed) {
        return `<li class="list-claim-row is-verified"><span class="list-claim-name">${name}</span>${meta}<span class="owner-verified-note">${esc(t("ownerVerifiedNote"))}</span></li>`;
      }
      return `<li><button type="button" class="list-claim-row" data-claim-bar="${esc(bar.id)}"><span class="list-claim-name">${name}</span>${meta}</button></li>`;
    }).join("")}</ul>`;
  }
  /* v94 Night out tab (profile, price badges, Pioneer, Been here, No price yet near you).
     Code lazy-loads from js/nightout.js; everything is stored on this device only. */
  function screenNightOut() {
    /* v95.1: My Hawaii Journey has its own dark navy + neon look, scoped under .pl-jx (css/journey951.css) */
    return `${header()}
      <div class="screen-body pl-jx pl-jx-screen">
        <div class="pl-jx-head pl-jx-head-slim"><img class="pl-jx-logo" src="assets/logo.png" alt="" width="32" height="32" decoding="async"><h1 class="pl-jx-sub">${esc(t("navNightOut"))}</h1><a class="pl-back-prices" href="#/" id="pl-back-prices">${esc(t("backToPrices"))}</a></div>
        <div id="nightout-root" class="nightout-root"><p class="bar-meta">…</p></div>
      </div>
      ${nav("nightout")}`;
  }
  let journeyLoading = null;
  function journeyEnabled() {
    return !!(window.PH && window.PH.journeyEnabled);
  }
  function loadJourney() {
    if (!journeyEnabled()) return Promise.resolve();
    if (window.PLJourney) return Promise.resolve();
    if (journeyLoading) return journeyLoading;
    journeyLoading = new Promise((resolve, reject) => {
      const done = () => { if (window.PLJourney) resolve(); else reject(new Error("journey")); };
      const existing = document.querySelector('script[src*="journey951.js"]');
      if (existing) {
        if (window.PLJourney) { resolve(); return; }
        existing.addEventListener("load", done);
        existing.addEventListener("error", () => { journeyLoading = null; reject(new Error("journey")); });
        return;
      }
      const sc = document.createElement("script");
      sc.src = "js/journey951.js?v=971";
      sc.onload = done;
      sc.onerror = () => { journeyLoading = null; reject(new Error("journey")); };
      document.head.appendChild(sc);
    }).catch((e) => { journeyLoading = null; throw e; });
    return journeyLoading;
  }
  let nightOutLoading = null;
  function loadNightOut() {
    const run = () => { if (parseRoute().path === "nightout" && window.PLNightOut) window.PLNightOut.mount(document.getElementById("nightout-root")); };
    if (window.PLNightOut) { run(); return; }
    if (!nightOutLoading) {
      nightOutLoading = new Promise((resolve, reject) => {
        const sc = document.createElement("script");
        sc.src = "js/nightout.js?v=960";
        sc.onload = resolve; sc.onerror = reject;
        document.head.appendChild(sc);
      }).catch(() => { nightOutLoading = null; });
    }
    nightOutLoading.then(run);
  }
  function beenHere() { const v = loadJSON("pinthawaii.v94.been", {}); return v && typeof v === "object" ? v : {}; }
  function beenHereBtnHtml(bar) {
    const on = !!beenHere()[bar.id];
    return `<button type="button" class="been-btn ${on ? "on" : ""}" id="been-here" data-been="${esc(bar.id)}" aria-pressed="${on}">${on ? "✓ " : ""}${esc(t(on ? "beenHereOn" : "beenHere"))}</button>`;
  }
  function bindBeenHere() {
    const b = document.getElementById("been-here");
    if (!b) return;
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-been");
      const m = beenHere();
      if (m[id]) delete m[id]; else m[id] = todayStamp();
      saveJSON("pinthawaii.v94.been", m);
      const on = !!m[id];
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
      b.textContent = (on ? "✓ " : "") + t(on ? "beenHereOn" : "beenHere");
      if (on && window.PLJourney) PLJourney.been(id); // v95.1: +5 Journey points for a new bar (server keeps the first tick only)
    });
  }
  window.PLApp = {
    get state() { return state; }, t, esc, go, toast, barById, townById, listedBars, barHasOwnPrices,
    barTownLabel: (b) => barTownLabel(b), beenHere, saveJSON, loadJSON, todayStamp, IOS_APP, render, priceLabel, isOwnerPrice,
    visiblePrices, // v95: Night out plan/games read the same prices the bar page shows
    isAndroidInAppBrowser, parseRoute
  };
  function screenTop() {
    const tab = state.topTab;
    const kind = state.topKind === "cafes" ? "cafes" : "bars";
    return `${header()}
      <div class="screen-body">
        <h1>${t("navTop")}</h1>
        <div class="home-section-tabs" role="tablist" aria-label="${esc(t("topKindAria"))}">
          <button type="button" role="tab" class="home-section-tab${kind === "bars" ? " on" : ""}" data-top-kind="bars" aria-selected="${kind === "bars" ? "true" : "false"}">${esc(t("mapTypeBars"))}</button>
          <button type="button" role="tab" class="home-section-tab${kind === "cafes" ? " on" : ""}" data-top-kind="cafes" aria-selected="${kind === "cafes" ? "true" : "false"}">${esc(t("homeTabCafes"))}</button>
        </div>
        ${topSearchHtml()}
        <div class="tabs">
          <button type="button" data-tab="week" class="${tab === "week" ? "on" : ""}">${t("thisWeek")}</button>
          <button type="button" data-tab="all" class="${tab === "all" ? "on" : ""}">${t("allTime")}</button>
        </div>
        ${townFilterChips(state.topTownId, "data-top-town")}
        <p class="disclaimer voting-notice">${esc(t("votingNotice"))}</p>
        <div id="top-results">${topResultsHtml()}</div>
      </div>
      ${nav("top")}`;
  }

  function formDrinkTypes() {
    return [
      ["lager", t("lager")],
      ["cider", t("cider")],
      ["guinness", t("guinness")],
      ["wine", t("wine")],
      ["cocktails", t("cocktails")],
      ["shots", t("shots")],
      ["spirits", t("spirits")],
      ["craft", t("craft")],
      ["zero", t("zero")],
      ["soft", t("softDrinks")],
      ["coffee", t("coffee")],
      ["tea", t("coffeeType_tea")]
    ];
  }
  function sizeOptions(drinkId) {
    const pref = ((state.data.drinks || []).find((d) => d.id === drinkId) || {}).preferredSizes;
    if (pref && pref.length) return pref.slice();
    return (state.data.sizes && state.data.sizes.length)
      ? state.data.sizes.slice()
      : ["cana","jarra","pint","glass","bottle","shot","large","small","serving"];
  }
  function sizeSelectHtml(name, drinkId, selected) {
    const opts = sizeOptions(drinkId);
    const sel = selected && opts.indexOf(selected) >= 0 ? selected : opts[0];
    return opts.map((s) => `<option value="${s}" ${s === sel ? "selected" : ""}>${sizeLabel(s)}</option>`).join("");
  }
  function syncSizeSelect(sizeEl, drinkId, keep) {
    if (!sizeEl) return;
    const prev = keep || sizeEl.value;
    sizeEl.innerHTML = sizeSelectHtml("size", drinkId, prev);
  }
  function formBarTypes() {
    return [
      ["irish", t("irish")],
      ["scottish", t("scottish")],
      ["sports", t("sportsBar")],
      ["sea-view", t("seaView")],
      ["live-music", t("liveMusic")],
      ["cocktail-bar", t("cocktailBar")],
      ["pub", t("pub")],
      ["beach-bar", t("beachBar")],
      ["karaoke", t("karaoke")],
      ["entertainment", t("entertainment")],
      ["family-friendly", t("familyFriendly")],
      ["craft-beer", t("craftBeer")],
      ["tapas", t("tapasBar")],
      ["other", t("otherType")]
    ];
  }
  function priceRowHtml(pre) {
    const typ = (pre && pre.drinkType) || "lager";
    const types = formDrinkTypes().map(([id, label]) =>
      `<option value="${id}"${id === typ ? " selected" : ""}>${label}</option>`
    ).join("");
    const sizes = sizeOptions(typ).concat(["other"]).map((sz) =>
      `<option value="${sz}"${pre && pre.size === sz ? " selected" : ""}>${sz === "other" ? t("sizeOther") : sizeLabel(sz)}</option>`
    ).join("");
    const drinkVal = pre && pre.drink ? esc(String(pre.drink)) : "";
    const priceVal = pre && pre.price != null && pre.price !== "" ? Number(pre.price).toFixed(2) : "";
    const hhVal = pre && pre.hhPrice != null && pre.hhPrice !== "" ? Number(pre.hhPrice).toFixed(2) : "";
    return `<div class="price-row">
      <label>${t("fieldDrinkType")}<select name="row-type" class="row-type">${types}</select></label>
      <label>${t("drinkNameBrand")}<input type="text" name="row-drink" maxlength="80" placeholder="${t("drinkNameBrand")}" value="${drinkVal}"></label>
      <label>${t("fieldSize")}<select name="row-size">${sizes}</select></label>
      <label>${t("fieldPrice")}<input type="number" name="row-price" min="0" max="40" step="0.05" placeholder="$" value="${priceVal}"></label>
      <label class="hh-price-field">${t("hhPriceOptional")}<input type="number" name="row-hh-price" min="0" max="40" step="0.05" placeholder="$" value="${hhVal}"></label>
      <button type="button" class="btn btn-ghost btn-sm remove-row">${t("removeRow")}</button>
    </div>`;
  }
  function claimPricePrefills(bar) {
    const list = (pricesOf(bar) || []).filter((p) => p && !p.areaAverage && p.price != null && Number(p.price) > 0);
    const groups = new Map();
    list.forEach((p) => {
      const k = [p.drinkType || "", p.drink || "", p.size || ""].join("|");
      const g = groups.get(k) || { drinkType: p.drinkType || "lager", drink: p.drink || "", size: p.size || "", price: "", hhPrice: "" };
      if (p.happyHour) g.hhPrice = p.price;
      else g.price = p.price;
      groups.set(k, g);
    });
    return [...groups.values()];
  }
  function collectPriceRows(root) {
    const rows = [...(root || document).querySelectorAll(".price-row")].map((row) => {
      const drink = String((row.querySelector("[name=row-drink]") || {}).value || "").trim();
      const typ = String((row.querySelector("[name=row-type]") || {}).value || "").trim();
      const size = String((row.querySelector("[name=row-size]") || {}).value || "").trim();
      const price = String((row.querySelector("[name=row-price]") || {}).value || "").trim();
      const hh = String((row.querySelector("[name=row-hh-price]") || {}).value || "").trim();
      if (!drink && !price && !hh) return { empty: true };
      const pn = price === "" ? null : Number(price);
      const hn = hh === "" ? null : Number(hh);
      const okP = pn == null || (Number.isFinite(pn) && pn >= 0.5 && pn <= 40);
      const okH = hn == null || (Number.isFinite(hn) && hn >= 0.5 && hn <= 40);
      if (!drink || !typ || !size || (pn == null && hn == null) || !okP || !okH) return { invalid: true };
      return { drinkType: typ, drink, size, price: pn, hhPrice: hn };
    });
    if (rows.some((r) => r.invalid)) return { ok: false, prices: [] };
    return { ok: true, prices: rows.filter((r) => !r.empty) };
  }
  function bindPriceRows(rows, addBtn) {
    if (!rows) return;
    if (addBtn) {
      addBtn.addEventListener("click", () => { rows.insertAdjacentHTML("beforeend", priceRowHtml()); });
    }
    rows.addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-row");
      if (!btn) return;
      const row = btn.closest(".price-row");
      if (row && rows.querySelectorAll(".price-row").length > 1) row.remove();
    });
    rows.addEventListener("change", (e) => {
      const typ = e.target.closest("[name=row-type]");
      if (!typ) return;
      const row = typ.closest(".price-row");
      const sizeEl = row && row.querySelector("[name=row-size]");
      if (!sizeEl) return;
      const prev = sizeEl.value;
      const opts = sizeOptions(typ.value).concat(["other"]);
      sizeEl.innerHTML = opts.map((sz) =>
        `<option value="${sz}" ${sz === prev ? "selected" : ""}>${sz === "other" ? t("sizeOther") : sizeLabel(sz)}</option>`
      ).join("");
    });
  }

  function loyaltyDemoBar() {
    return {
      id: LOYALTY_DEMO_ID,
      name: t("loyaltyDemoName"),
      isDemo: true,
      loyalty: {
        enabled: true,
        stampsRequired: 6,
        reward: t("loyaltyDemoReward"),
        rewardSmallPrint: "",
        staffPin: "1234"
      }
    };
  }
  function loyaltySubject(id) {
    if (id === LOYALTY_DEMO_ID) return loyaltyDemoBar();
    const bar = barById(id);
    if (bar && bar.loyalty && bar.loyalty.enabled) return bar;
    return null;
  }
  function loyaltyStore() { return loadJSON(STORAGE.loyalty, {}); }
  function loyaltyEntry(id) {
    const row = loyaltyStore()[id] || {};
    return { stamps: Number(row.stamps) || 0, lastStampAt: Number(row.lastStampAt) || 0 };
  }
  function saveLoyaltyEntry(id, entry) {
    const all = loyaltyStore();
    all[id] = { stamps: entry.stamps || 0, lastStampAt: entry.lastStampAt || 0 };
    saveJSON(STORAGE.loyalty, all);
  }
  function loyaltyCooldownMs(subject, entry) {
    if (subject.isDemo) return 0;
    if (!entry.lastStampAt) return 0;
    return Math.max(0, STAMP_COOLDOWN_MS - (Date.now() - entry.lastStampAt));
  }
  function myLoyaltyEntries() {
    const store = loyaltyStore();
    return Object.keys(store).map((id) => {
      const subject = loyaltySubject(id);
      if (!subject) return null;
      const entry = store[id] || {};
      const stamps = Number(entry.stamps) || 0;
      if (stamps <= 0) return null;
      const need = subject.loyalty.stampsRequired;
      return { subject, stamps, need, ready: stamps >= need };
    }).filter(Boolean);
  }
  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
    if (!state.moreFiltersOpen) {
      unlockMoreFiltersScroll();
      if (moreFiltersEsc) {
        document.removeEventListener("keydown", moreFiltersEsc);
        moreFiltersEsc = null;
      }
    }
  }
  function loyaltyCardHtml(subject, opts) {
    const isDemo = !!subject.isDemo;
    const need = subject.loyalty.stampsRequired;
    const reward = subject.loyalty.reward || t("loyaltyDemoReward");
    const small = subject.loyalty.rewardSmallPrint || "";
    const entry = loyaltyEntry(subject.id);
    const stamps = Math.min(entry.stamps, need);
    const ready = stamps >= need;
    const cells = Array.from({ length: need }, (_, i) =>
      `<div class="stamp ${i < stamps ? "filled" : ""}" aria-hidden="true">${i < stamps ? "✓" : ""}</div>`
    ).join("");
    const qr = isDemo ? `<div class="loyalty-qr">
        <img src="assets/loyalty-demo-qr.png" width="140" height="140" alt="">
        <p class="bar-meta">${t("loyaltyQrHint")}</p>
      </div>` : "";
    return `<section class="loyalty-card ${isDemo ? "demo" : ""}" data-loyalty-id="${esc(subject.id)}">
      ${isDemo ? `<div class="loyalty-demo-banner">${t("loyaltyDemoBanner")}</div>` : ""}
      <h2>${t("loyaltyCard")}</h2>
      ${isDemo ? `<p class="disclaimer">${t("loyaltyDemoNote")}</p>` : ""}
      <p><strong>${t("loyaltyReward")}:</strong> ${esc(reward)}</p>
      ${small ? `<p class="bar-meta">${esc(small)}</p>` : ""}
      ${ready ? `<div class="reward-ready"><h3>${t("rewardReady")}</h3><p>${t("rewardReadyBody", { reward: esc(reward) })}</p></div>` : ""}
      <div class="stamp-grid" role="img" aria-label="${t("loyaltyProgress", { n: String(stamps), total: String(need) })}">${cells}</div>
      <p class="loyalty-progress">${t("loyaltyProgress", { n: String(stamps), total: String(need) })}</p>
      <p class="bar-meta text-center">${t("loyaltyOnDevice")}</p>
      ${ready
        ? `<button type="button" class="btn btn-sun btn-block" data-loyalty-redeem="${esc(subject.id)}">${t("redeemReward")}</button>`
        : `<button type="button" class="btn btn-sea btn-block" data-loyalty-stamp="${esc(subject.id)}">${t("getStamp")}</button>`}
      ${isDemo ? `<p class="loyalty-pin">${t("loyaltyDemoPin")}</p>${qr}` : ""}
    </section>`;
  }
  function loyaltyCardId() {
    const key = "pinthawaii.loyaltyCardId";
    try {
      let id = localStorage.getItem(key);
      if (id && /^[A-Za-z0-9_-]{16,128}$/.test(id)) return id;
      const buf = new Uint8Array(24);
      (window.crypto || window.msCrypto).getRandomValues(buf);
      id = Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(key, id);
      return id;
    } catch (e) {
      return "";
    }
  }
  function applyServerLoyaltyCard(barId, card) {
    if (!card) return;
    const last = card.lastStampAt ? Date.parse(card.lastStampAt) : 0;
    saveLoyaltyEntry(barId, { stamps: Number(card.stamps) || 0, lastStampAt: Number.isFinite(last) ? last : 0 });
  }
  function postLoyalty(action, subject, pin) {
    return fetch("/api/loyalty.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ action: action, barId: subject.id, cardId: loyaltyCardId(), pin: pin })
    }).then((r) => r.json().then((d) => ({ r, d })).catch(() => ({ r, d: null })));
  }
  let loyaltySyncedAt = 0;
  function syncLoyaltyFromServer(force) {
    const id = loyaltyCardId();
    if (!id) return Promise.resolve();
    /* v91.5: was refetched on every render (6 hits per home load on v90/v91). */
    if (!force && Date.now() - loyaltySyncedAt < 60000) return Promise.resolve();
    loyaltySyncedAt = Date.now();
    return fetch("/api/loyalty.php?card=" + encodeURIComponent(id), {
      credentials: "same-origin",
      headers: { "Accept": "application/json" },
      cache: "no-store"
    }).then((r) => r.json()).then((d) => {
      if (!d || !d.ok || !d.bars) return;
      Object.keys(d.bars).forEach((barId) => applyServerLoyaltyCard(barId, d.bars[barId]));
    }).catch(() => {});
  }
  function openStaffPin(subject, mode) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    if (!subject.isDemo && subject.loyalty && subject.loyalty.pinSet === false) {
      toast(t("staffPinNotSet"));
      return;
    }
    const hint = mode === "redeem" ? t("staffPinRedeemHint") : t("staffPinStampHint");
    root.innerHTML = `<div class="modal-backdrop" id="pin-modal">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="pin-title">
        <h2 id="pin-title">${t("staffPinTitle")}</h2>
        <p class="bar-meta">${hint}</p>
        ${subject.isDemo ? `<p class="loyalty-pin">${t("loyaltyDemoPin")}</p>` : ""}
        <div class="pin-dots" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <div class="pin-pad">
          ${[1,2,3,4,5,6,7,8,9].map((n) => `<button type="button" data-pin-digit="${n}">${n}</button>`).join("")}
          <button type="button" class="pin-action" data-pin-cancel>${t("close")}</button>
          <button type="button" data-pin-digit="0">0</button>
          <button type="button" class="pin-action" data-pin-del>⌫</button>
        </div>
        <p class="form-actions"><button type="button" class="btn btn-sun btn-block" data-pin-ok>${t("staffPinConfirm")}</button></p>
      </div>
    </div>`;
    let pin = "";
    const dots = () => {
      root.querySelectorAll(".pin-dots span").forEach((el, i) => el.classList.toggle("on", i < pin.length));
    };
    const submit = () => {
      if (pin.length < 4) return;
      if (subject.isDemo) {
        const expected = (subject.loyalty && subject.loyalty.staffPin) || "";
        if (pin !== expected) {
          pin = "";
          dots();
          toast(t("staffPinWrong"));
          return;
        }
        closeModal();
        if (mode === "redeem") redeemLoyalty(subject);
        else addLoyaltyStamp(subject);
        return;
      }
      const okBtn = root.querySelector("[data-pin-ok]");
      if (okBtn) okBtn.disabled = true;
      postLoyalty(mode === "redeem" ? "redeem" : "stamp", subject, pin).then(({ r, d }) => {
        if (d && d.ok && d.card) {
          applyServerLoyaltyCard(subject.id, d.card);
          closeModal();
          toast(mode === "redeem" ? t("stampRedeemed") : t("stampOk"));
          leaveStampRoute();
          return;
        }
        if (okBtn) okBtn.disabled = false;
        pin = "";
        dots();
        const err = d && d.error;
        toast(err === "stamp_wait" ? t("stampWait") : err === "pin_locked" ? t("staffPinLocked") : err === "pin_not_set" ? t("staffPinNotSet") : err === "not_ready" ? t("loyaltySetupPending") : t("staffPinWrong"));
        if (d && d.card) applyServerLoyaltyCard(subject.id, d.card);
      }).catch(() => {
        if (okBtn) okBtn.disabled = false;
        toast(t("formError"));
      });
    };
    const backdrop = root.querySelector("#pin-modal");
    backdrop.addEventListener("click", (e) => {
      const dig = e.target.closest("[data-pin-digit]");
      if (dig) {
        if (pin.length < 6) pin += dig.getAttribute("data-pin-digit");
        dots();
        if (subject.isDemo && pin.length === 4) submit();
        return;
      }
      if (e.target.closest("[data-pin-ok]")) { submit(); return; }
      if (e.target.closest("[data-pin-del]")) { pin = pin.slice(0, -1); dots(); return; }
      if (e.target.closest("[data-pin-cancel]") || e.target === backdrop) closeModal();
    });
  }
  function addLoyaltyStamp(subject) {
    const entry = loyaltyEntry(subject.id);
    const need = subject.loyalty.stampsRequired;
    if (entry.stamps >= need) { toast(t("rewardReady")); render(); return; }
    if (loyaltyCooldownMs(subject, entry) > 0) { toast(t("stampWait")); return; }
    entry.stamps += 1;
    entry.lastStampAt = Date.now();
    saveLoyaltyEntry(subject.id, entry);
    toast(t("stampOk"));
    leaveStampRoute();
  }
  function redeemLoyalty(subject) {
    saveLoyaltyEntry(subject.id, { stamps: 0, lastStampAt: loyaltyEntry(subject.id).lastStampAt });
    toast(t("stampRedeemed"));
    leaveStampRoute();
  }
  function leaveStampRoute() {
    const route = parseRoute();
    if (route.path === "loyalty-demo" && route.id === "stamp") go("#/loyalty-demo");
    else if (route.path === "stamp") go(route.id === LOYALTY_DEMO_ID ? "#/loyalty-demo" : "#/bar/" + route.id);
    else if (route.path === "bar" && route.extra === "stamp") go("#/bar/" + route.id);
    else render();
  }
  function bindLoyalty(autoStampId) {
    syncLoyaltyFromServer(!!autoStampId).then(() => {
      const rows = document.querySelector(".my-loyalty-list");
      if (rows && myLoyaltyEntries().length) {
        /* local copy may have updated; leave as-is unless empty home needs a refresh */
      }
    }).catch(() => {});
    document.querySelectorAll("[data-loyalty-stamp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const subject = loyaltySubject(btn.getAttribute("data-loyalty-stamp"));
        if (!subject) return;
        const entry = loyaltyEntry(subject.id);
        if (loyaltyCooldownMs(subject, entry) > 0) { toast(t("stampWait")); return; }
        openStaffPin(subject, "stamp");
      });
    });
    document.querySelectorAll("[data-loyalty-redeem]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const subject = loyaltySubject(btn.getAttribute("data-loyalty-redeem"));
        if (!subject) return;
        openStaffPin(subject, "redeem");
      });
    });
    if (autoStampId) {
      const subject = loyaltySubject(autoStampId);
      const btn = document.querySelector("[data-loyalty-stamp=\"" + autoStampId + "\"]");
      if (subject && btn) {
        const entry = loyaltyEntry(subject.id);
        if (loyaltyCooldownMs(subject, entry) > 0) toast(t("stampWait"));
        else openStaffPin(subject, "stamp");
      }
    }
  }
  function screenLoyaltyDemo(autoStamp) {
    const subject = loyaltyDemoBar();
    return `${header({ back: "#/list", title: t("loyaltyDemoName") })}
      <div class="screen-body">
        ${loyaltyCardHtml(subject)}
      </div>
      ${nav("mybar")}`;
  }
  function myLoyaltyHomeHtml() {
    const rows = myLoyaltyEntries();
    if (!rows.length) return "";
    return `<div class="card my-loyalty">
      <h2>${t("myLoyaltyCards")}</h2>
      <div class="my-loyalty-list">
        ${rows.map((row) => {
          const href = row.subject.isDemo ? "#/loyalty-demo" : "#/bar/" + row.subject.id;
          const name = row.subject.isDemo ? t("loyaltyDemoName") : row.subject.name;
          const meta = row.ready ? t("rewardReady") : t("myLoyaltyProgress", { n: String(row.stamps), total: String(row.need) });
          const tag = row.subject.isDemo ? ` <span class="loyalty-demo-banner">${t("loyaltyDemoBanner")}</span>` : "";
          return `<a href="${href}"><span>${esc(name)}${tag}</span><span>${meta}</span></a>`;
        }).join("")}
      </div>
    </div>`;
  }


  const EVENT_CATS = [
    ["live-music", "eventCatLiveMusic"],
    ["sports", "eventCatSports"],
    ["quiz", "eventCatQuiz"],
    ["karaoke", "eventCatKaraoke"],
    ["dj", "eventCatDj"],
    ["other", "eventCatOther"]
  ];
  function eventCatLabel(id) {
    const mapped = id === "music" ? "live-music" : id === "party" ? "dj" : id;
    const row = EVENT_CATS.find((x) => x[0] === mapped);
    return row ? t(row[1]) : id;
  }
  function eventCatId(ev) {
    const id = ev && ev.category;
    if (id === "music") return "live-music";
    if (id === "party") return "dj";
    return id || "";
  }
  function addDaysIso(iso, n) {
    const parts = (iso || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((x) => !x && x !== 0)) return iso;
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + n));
    return dt.toISOString().slice(0, 10);
  }
  function eventDayStamp() {
    const today = todayStamp();
    if (!state.eventDay || state.eventDay < today) state.eventDay = today;
    return state.eventDay;
  }
  const dtfCache = new Map();
  function cachedDtf(opts) {
    const loc = state.lang === "es" ? "es-ES" : "en-GB";
    const k = loc + JSON.stringify(opts);
    if (!dtfCache.has(k)) dtfCache.set(k, new Intl.DateTimeFormat(loc, opts));
    return dtfCache.get(k);
  }
  function formatCalDow(iso) {
    try {
      return cachedDtf({ timeZone: TZ, weekday: "short" }).format(new Date(iso + "T12:00:00"));
    } catch { return iso; }
  }
  function formatCalMonth(iso) {
    try {
      return cachedDtf({ timeZone: TZ, month: "short", year: "numeric" }).format(new Date(iso + "T12:00:00"));
    } catch { return iso; }
  }
  function eventCalDays(items) {
    const today = todayStamp();
    let last = addDaysIso(today, 84);
    (items || []).forEach((ev) => {
      if (ev && ev.date && ev.date > last) last = ev.date;
    });
    const days = [];
    for (let d = today; d <= last; d = addDaysIso(d, 1)) days.push(d);
    return days;
  }
  function formatEventDate(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso + "T12:00:00");
      return cachedDtf({ timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(d);
    } catch { return iso; }
  }
  const EVENT_DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
  const EVENT_DOW_KEYS = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"];
  function eventDowName(d) {
    return t(EVENT_DOW_KEYS[Number(d)] || "daySun");
  }
  function formatEventClock(hm) {
    const m = String(hm || "").match(/^(\d{1,2}):([0-5]\d)/);
    if (!m) return String(hm || "");
    const h = Number(m[1]);
    const min = m[2];
    if (state.lang === "es") {
      return String(h).padStart(2, "0") + ":" + min;
    }
    const suffix = h >= 12 ? "pm" : "am";
    const h12 = (h % 12) || 12;
    return h12 + ":" + min + suffix;
  }
  function eventRecurDays(ev) {
    let days = ev && ev.recurDays;
    if (typeof ev.recur_days === "string" && ev.recur_days && (!Array.isArray(days) || !days.length)) {
      days = ev.recur_days.split(",");
    }
    if (Array.isArray(days) && days.length) {
      return EVENT_DOW_ORDER.filter((d) => days.map(Number).includes(d));
    }
    if (ev && ev.date) {
      try {
        const w = new Date(ev.date + "T12:00:00").getDay();
        return [w];
      } catch (e) { /* ignore */ }
    }
    return [];
  }
  function eventRecurWhen(ev) {
    const names = eventRecurDays(ev).map(eventDowName).join(", ");
    if (!names) return ev.start ? formatEventClock(ev.start) : t("eventsTimeNotSet");
    if (ev.start) return t("eventsEvery", { days: names, time: formatEventClock(ev.start) });
    return t("eventsEveryNoTime", { days: names });
  }
  function eventWhen(ev) {
    if (ev && ev.recur === "weekly") return eventRecurWhen(ev);
    const day = formatEventDate(ev.date);
    const time = ev.start ? (ev.end ? ev.start + "–" + ev.end : ev.start) : t("eventsTimeNotSet");
    return day + " · " + time;
  }
  function eventInterestLabel(n) {
    const num = Number(n) || 0;
    if (num <= 0) return "";
    if (num === 1) return t("eventInterestCountOne");
    return t("eventInterestCount", { n: String(num) });
  }
  const EVENT_INTEREST_KEY = "pinthawaii.eventInterest";
  function loadLocalEventInterest() {
    try { return JSON.parse(localStorage.getItem(EVENT_INTEREST_KEY) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function saveLocalEventInterest(map) {
    try { localStorage.setItem(EVENT_INTEREST_KEY, JSON.stringify(map || {})); } catch (e) { /* ignore */ }
  }
  function applyLocalEventInterest(ev) {
    if (!ev || !ev.id) return ev;
    const row = loadLocalEventInterest()[ev.id];
    if (row && row.interested) {
      ev.interested = true;
      ev.interestCount = Math.max(Number(ev.interestCount) || 0, Number(row.count) || 1);
    }
    return ev;
  }
  function setLocalEventInterest(id, interested, count) {
    const map = loadLocalEventInterest();
    if (interested) map[id] = { interested: true, count: count, at: Date.now() };
    else delete map[id];
    saveLocalEventInterest(map);
  }
  function paintEventInterest(id, interested, n) {
    document.querySelectorAll("[data-event-interest=\"" + id + "\"]").forEach((btn) => {
      btn.classList.toggle("on", !!interested);
      btn.disabled = false;
      btn.setAttribute("aria-pressed", interested ? "true" : "false");
    });
    const el = document.querySelector("[data-event-interest-count=\"" + id + "\"]");
    if (el) el.textContent = eventInterestLabel(n);
    if (state.eventsCache && Array.isArray(state.eventsCache.items)) {
      state.eventsCache.items.forEach((ev) => {
        if (ev.id === id) { ev.interestCount = n; ev.interested = !!interested; }
      });
    }
  }
  function bindEventInterest(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-event-interest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-event-interest");
        if (!id) return;
        const ev = ((state.eventsCache && state.eventsCache.items) || []).find((x) => x.id === id) || {};
        const was = !!ev.interested;
        const next = !was;
        const n = Math.max(0, (Number(ev.interestCount) || 0) + (next ? 1 : -1));
        setLocalEventInterest(id, next, n);
        paintEventInterest(id, next, n);
        btn.disabled = true;
        fetch("/api/events.php", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ action: "interest", eventId: id, device: deviceId(), on: next })
        }).then((r) => r.json().catch(() => null)).then((d) => {
          if (d && d.ok) {
            const count = (d.interestCount != null) ? d.interestCount : n;
            const flag = d.interested != null ? !!d.interested : next;
            setLocalEventInterest(id, flag, count);
            paintEventInterest(id, flag, count);
          }
        }).catch(() => {}).finally(() => { btn.disabled = false; });
      });
    });
  }
  /* v92: research notes ("Last seen 16 Nov 2026.") are not shown to guests. */
  const EVENT_SEEN_RE = /\s*\(?\b(?:last\s+seen|vist[oa]\s+por\s+[uú]ltima\s+vez)\b[^.!?)]*[.!?)]?/gi;
  function eventDesc(ev) {
    const raw = (state.lang === "es" && ev && ev.descriptionEs) ? ev.descriptionEs : ((ev && ev.description) || "");
    return String(raw).replace(EVENT_SEEN_RE, "").trim();
  }
  /* v92: events near a hotel or a one-off map position. Venues with a real pin
     use distance; town-level venues fall back to their town (no fake pins). */
  const EVENT_NEAR_METRES = 3000;
  function nearestTownId(lat, lng) {
    let best = null;
    let bestM = Infinity;
    (state.data.towns || []).forEach((tw) => {
      if (tw.lat == null || tw.lng == null) return;
      const m = haversineMetres(lat, lng, tw.lat, tw.lng);
      if (m < bestM) { bestM = m; best = tw.id; }
    });
    return best;
  }
  function eventAreaOrigin(area) {
    let lat = null;
    let lng = null;
    let label = "";
    if (area === "stay" && state.stayAt && state.stayAt.lat != null) {
      lat = state.stayAt.lat; lng = state.stayAt.lon; label = state.stayAt.name;
    } else if (area === "here" && state.eventHere) {
      lat = state.eventHere.lat; lng = state.eventHere.lng; label = t("eventsNearHere");
    } else return null;
    return { lat, lng, label, townId: nearestTownId(lat, lng) };
  }
  function eventVenuePoint(ev) {
    const bar = barById(ev.barId);
    if (!bar || bar.lat == null || bar.lng == null) return null;
    const prec = String(bar.locationPrecision || "");
    if (prec === "town" || prec === "approximate") return null;
    return { lat: Number(bar.lat), lng: Number(bar.lng) };
  }
  function eventNearInfo(ev, origin) {
    const pt = eventVenuePoint(ev);
    if (pt) {
      const m = haversineMetres(origin.lat, origin.lng, pt.lat, pt.lng);
      return m <= EVENT_NEAR_METRES ? { metres: m } : null;
    }
    const bar = barById(ev.barId);
    const tid = ev.townId || (bar && bar.townId);
    return tid && tid === origin.townId ? { metres: null, townId: tid } : null;
  }
  function sortNearEvents(rows) {
    return rows.sort((a, b) => {
      const ma = a.near.metres == null ? Infinity : a.near.metres;
      const mb = b.near.metres == null ? Infinity : b.near.metres;
      if (ma !== mb) return ma - mb;
      const sa = a.ev.start || "99:99";
      const sb = b.ev.start || "99:99";
      if (sa !== sb) return sa < sb ? -1 : 1;
      return String(a.ev.title || "").localeCompare(String(b.ev.title || ""));
    });
  }
  function eventsNearToday(items, origin, limit) {
    const today = todayStamp();
    const hm = nowParts().hhmm;
    const rows = [];
    const seen = new Set();
    (items || []).forEach((ev) => {
      if (ev.date !== today || seen.has(ev.id)) return;
      if (ev.start && ev.end && ev.end > ev.start && ev.end <= hm) return;
      const near = eventNearInfo(ev, origin);
      if (!near) return;
      seen.add(ev.id);
      rows.push({ ev, near });
    });
    return sortNearEvents(rows).slice(0, limit || 3);
  }
  function eventNearLabel(near) {
    if (!near) return "";
    if (near.metres != null) return formatStayDistance(near.metres, { short: true });
    const tw = townById(near.townId);
    return t("eventsInTown", { town: tw ? townLabel(tw) : near.townId });
  }
  function nearEventRowHtml(row) {
    const ev = row.ev;
    const bar = barById(ev.barId);
    const title = (state.lang === "es" && ev.titleEs) ? ev.titleEs : ev.title;
    const time = ev.start ? (ev.end ? ev.start + "–" + ev.end : ev.start) : t("eventsTimeNotSet");
    const venue = (bar && bar.name) || ev.barName || "";
    const body = `<div>
        <div class="ws-bn">${esc(title)}</div>
        <div class="ws-sub">${esc(time)} · ${esc(venue)} · ${esc(eventNearLabel(row.near))}</div>
      </div>`;
    return bar
      ? `<a class="near-ev-row" href="#/bar/${encodeURIComponent(ev.barId)}">${body}</a>`
      : `<div class="near-ev-row">${body}</div>`;
  }
  function nearEventsBoxHtml(area) {
    return `<section class="near-events" id="near-events" data-near-area="${esc(area)}" aria-live="polite">
      <div class="chip-label">${esc(t("nearEventsTitle"))}</div>
      <div class="near-events-body"><p class="bar-meta">${esc(t("nearEventsLoading"))}</p></div>
    </section>`;
  }
  function fillNearEvents() {
    const box = document.getElementById("near-events");
    if (!box) return;
    const area = box.getAttribute("data-near-area") || "stay";
    loadEvents().then((items) => {
      const cur = document.getElementById("near-events");
      if (!cur) return;
      const origin = eventAreaOrigin(area);
      const body = cur.querySelector(".near-events-body");
      if (!origin || !body) return;
      const rows = eventsNearToday(items, origin, 3);
      body.innerHTML = (rows.length ? rows.map(nearEventRowHtml).join("") : `<p class="bar-meta">${esc(t("nearEventsNone"))}</p>`)
        + `<p class="near-events-all"><a href="#/events" class="btn btn-ghost btn-sm btn-block" data-near-all="${esc(area)}">${esc(t("nearEventsSeeAll"))}</a></p>`;
      const all = body.querySelector("[data-near-all]");
      if (all) all.addEventListener("click", () => setEventArea(area));
    });
  }
  function loadEventArea() {
    try {
      const v = localStorage.getItem(STORAGE.eventsArea) || "all";
      if (v === "stay") return state.stayAt ? "stay" : "all";
      if (v === "all" || (state.data && townById(v))) return v;
    } catch (e) { /* ignore */ }
    return "all";
  }
  function setEventArea(area) {
    state.eventTownId = area || "all";
    // GPS ("here") is never stored; only "all", a town id or "stay".
    if (area === "here") return;
    try { localStorage.setItem(STORAGE.eventsArea, state.eventTownId); } catch (e) { /* ignore */ }
  }
  function eventIslandId(ev) {
    if (!ev) return "";
    if (ev.townId && townById(ev.townId)) return townIslandId(townById(ev.townId));
    const bar = ev.barId ? barById(ev.barId) : null;
    if (bar && townById(bar.townId)) return townIslandId(townById(bar.townId));
    const name = String(ev.island || ev.townName || "").toLowerCase();
    if (name.indexOf("maui") >= 0) return "maui";
    if (name.indexOf("kauai") >= 0) return "kauai";
    if (name.indexOf("big") >= 0 || name.indexOf("hawaii") >= 0) return "big-island";
    if (name.indexOf("oahu") >= 0) return "oahu";
    return "";
  }
  function eventAreaChipsHtml(area) {
    const chip = (id, label) => `<button type="button" class="chip ${area === id ? "on" : ""}" data-event-town="${esc(id)}">${esc(label)}</button>`;
    const extra = (state.stayAt ? chip("stay", t("eventsNearStay", { name: state.stayAt.name })) : `<button type="button" class="chip" id="events-pick-stay">${esc(t("eventsAddStay"))}</button>`)
      + (state.eventHere ? chip("here", t("eventsNearHere")) : "");
    const towns = ((state.data && state.data.towns) || []).filter((x) => townIslandId(x) === String(currentIslandId()).toLowerCase());
    return `<div class="chip-row" data-nosnippet><div class="chip-label">${t("eventsAreaLabel")}</div>
      ${islandChipsHtml()}
      <div class="chips">
        ${chip("all", islandAllLabel())}${extra}
        ${towns.map((x) => chip(x.id, state.lang === "es" ? (x.nameEs || x.name) : x.name)).join("")}
      </div></div>`;
  }
  function eventCard(ev, opts) {
    const hideBar = opts && opts.hideBar;
    const bar = barById(ev.barId);
    const town = townById(ev.townId || (bar && bar.townId));
    const townName = town ? (state.lang === "es" ? (town.nameEs || town.name) : town.name) : ev.townName;
    const barName = (bar && bar.name) || ev.barName || ev.barId;
    const title = (state.lang === "es" && ev.titleEs) ? ev.titleEs : ev.title;
    const unverified = ev && ev.verified === false;
    return `<article class="card event-card">
      ${ev.category ? `<span class="event-cat">${esc(eventCatLabel(ev.category))}</span>` : ""}
      ${unverified ? `<span class="tag event-unverified">${esc(t("eventUnverified"))}</span>` : ""}
      <h3>${esc(title)}</h3>
      <p class="event-when">${esc(eventWhen(ev))}${townName ? " · " + esc(townName) : ""}</p>
      ${hideBar ? "" : (bar ? `<p><a class="event-bar" href="#/bar/${encodeURIComponent(ev.barId)}">${esc(barName)}</a></p>` : `<p class="event-bar">${esc(barName)}</p>`)}
      ${opts && opts.near ? `<p class="event-near">${esc(eventNearLabel(opts.near))}</p>` : ""}
      <p>${esc(eventDesc(ev))}</p>
      ${unverified ? `<p class="event-time-note">${esc(t("eventUnverifiedHint"))}</p>` : ""}
      ${ev.timeNote === "facebook-check" ? `<p class="event-time-note">${esc(t("eventTimesCheck"))}</p>` : ev.timeNote === "website-check" ? `<p class="event-time-note">${esc(t("eventTimesCheckWeb"))}</p>` : ev.timeNote === "fixtures-may-change" ? `<p class="event-time-note">${esc(t("eventFixturesMayChange"))}</p>` : ""}
      ${ev.sourceUrl ? `<p class="event-source"><a href="${esc(ev.sourceUrl)}" target="_blank" rel="noopener">${t("eventSource")}</a></p>` : ""}
      <p class="event-interest">
        <button type="button" class="btn btn-sun btn-sm event-interest-btn ${ev.interested ? "on" : ""}" data-event-interest="${esc(ev.id)}" aria-pressed="${ev.interested ? "true" : "false"}">${t("interestBtn")}</button>
        <span class="event-interest-count" data-event-interest-count="${esc(ev.id)}">${eventInterestLabel(ev.interestCount || 0)}</span>
      </p>
    </article>`;
  }
  /* v91.5: events.php?view=series sends one row per event (88 rows instead of
     1,325 dated rows). Weekly events are expanded here, the same way the server
     does it (pl_event_occurrences: yesterday .. +84 days, Canary time), only when
     the events screen, a bar page or a refresh needs them. */
  const EVENT_HORIZON_DAYS = 84;
  function eventIsUpcoming(ev, nowDay, nowHm) {
    const day = ev.date;
    const end = ev.end || "";
    const start = ev.start || "";
    const overnight = end !== "" && start !== "" && end < start;
    if (day > nowDay) return true;
    if (day < nowDay) {
      if (overnight) return addDaysIso(day, 1) === nowDay && nowHm <= end;
      return false;
    }
    if (overnight) return start === "" || nowHm >= start;
    if (end !== "") return end >= nowHm;
    return true;
  }
  function isoWeekday(iso) {
    return new Date(iso + "T12:00:00Z").getUTCDay();
  }
  function expandEventSeries(series) {
    const nowDay = todayStamp();
    const nowHm = nowParts().hhmm;
    const out = [];
    (series || []).forEach((ev) => {
      if (!ev || !ev.date) return;
      if (ev.recur !== "weekly") { out.push(ev); return; }
      const days = Array.isArray(ev.recurDays) && ev.recurDays.length ? ev.recurDays.map(Number) : [isoWeekday(ev.date)];
      for (let i = -1; i <= EVENT_HORIZON_DAYS; i++) {
        const d = addDaysIso(nowDay, i);
        if (days.indexOf(isoWeekday(d)) < 0) continue;
        const cand = Object.assign({}, ev, { date: d });
        if (eventIsUpcoming(cand, nowDay, nowHm)) out.push(cand);
      }
    });
    const key = (e) => e.date + " " + (e.start || "00:00") + " " + e.id;
    out.sort((a, b) => { const ka = key(a), kb = key(b); return ka < kb ? -1 : ka > kb ? 1 : 0; });
    return out;
  }
  function loadEvents(force) {
    if (!force && state.eventsCache && Array.isArray(state.eventsCache.items)) {
      return Promise.resolve(state.eventsCache.items);
    }
    if (!force && state._eventsReq) return state._eventsReq;
    const ingest = (d, fromSeries) => {
      const raw = (d && Array.isArray(d.events)) ? d.events : (Array.isArray(d) ? d : []);
      const items = (fromSeries ? expandEventSeries(raw) : raw).map(applyLocalEventInterest);
      state.eventsFeatured = new Map((d && Array.isArray(d.featured) ? d.featured : []).filter((f) => f && f.eventId).map((f) => [String(f.eventId), f]));
      state.eventsCache = { items: items, at: Date.now() };
      return items;
    };
    const loadStatic = () => fetch("/data/events.json?v=6", { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => ingest(d || { events: [] }, false));
    state._eventsReq = fetch("/api/events.php?view=series&device=" + encodeURIComponent(deviceId()), { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((r) => r.json())
      .then((d) => {
        if (d && d.ok && Array.isArray(d.events) && d.events.length) return ingest(d, d.view === "series");
        return loadStatic();
      })
      .catch(() => loadStatic().catch(() => {
        state.eventsCache = { items: [], at: Date.now(), error: true };
        return [];
      }))
      .finally(() => { state._eventsReq = null; });
    return state._eventsReq;
  }
  function upcomingForBar(barId, items) {
    const out = [];
    const seen = new Set();
    (items || []).forEach((ev) => {
      if (ev.barId !== barId) return;
      if (ev.recur === "weekly") {
        if (seen.has(ev.id)) return;
        seen.add(ev.id);
      }
      if (out.length < 12) out.push(ev);
    });
    return out;
  }
  function barEventStripHtml(ev, feMap) {
    const title = (state.lang === "es" && ev.titleEs) ? ev.titleEs : ev.title;
    const featured = !!(feMap && feMap.get(String(ev.id)));
    const when = eventWhen(ev);
    return `<article class="bar-ev-chip${featured ? " is-featured" : ""}">`
      + (featured ? `<span class="tag featured">${t("featured")}</span>` : "")
      + `<strong class="bar-ev-title">${esc(title)}</strong>`
      + (when ? `<span class="bar-ev-when">${esc(when)}</span>` : "")
      + `</article>`;
  }
  function fillBarEvents(barId) {
    const box = document.getElementById("bar-events-list");
    const strip = document.getElementById("bar-events-strip");
    const stripList = document.getElementById("bar-events-strip-list");
    if (!box && !strip) return;
    loadEvents().then((items) => {
      const list = upcomingForBar(barId, items);
      const feMap = state.eventsFeatured || new Map();
      if (strip && stripList) {
        if (!list.length) {
          strip.hidden = true;
          stripList.innerHTML = "";
        } else {
          strip.hidden = false;
          stripList.innerHTML = list.slice(0, 4).map((ev) => barEventStripHtml(ev, feMap)).join("");
        }
      }
      if (box) {
        box.innerHTML = list.length
          ? list.map((ev) => eventCard(ev, { hideBar: true })).join("")
          : `<p class="bar-meta">${t("barEventsEmpty")}</p>`;
        if (list.length) bindEventInterest(box);
      }
    });
  }
  function barSelectOptions(selected) {
    // Use listedBars() so approved listings (e.g. The Hot Spot) appear, not just the static catalog.
    const listed = listedBars();
    const used = new Set();
    const groups = state.data.towns.map((town) => {
      const bars = listed.filter((b) => b.townId === town.id).slice().sort((a, b) => a.name.localeCompare(b.name));
      if (!bars.length) return "";
      used.add(town.id);
      const label = state.lang === "es" ? (town.nameEs || town.name) : town.name;
      return `<optgroup label="${esc(label)}">${bars.map((b) =>
        `<option value="${esc(b.id)}" ${b.id === selected ? "selected" : ""}>${esc(b.name)}</option>`
      ).join("")}</optgroup>`;
    });
    const rest = listed.filter((b) => !used.has(b.townId)).slice().sort((a, b) => a.name.localeCompare(b.name));
    if (rest.length) {
      const label = t("otherTowns");
      groups.push(`<optgroup label="${esc(label)}">${rest.map((b) =>
        `<option value="${esc(b.id)}" ${b.id === selected ? "selected" : ""}>${esc(b.name)}</option>`
      ).join("")}</optgroup>`);
    }
    return groups.join("");
  }
  const FE_EMOJI = { "live-music": "🎸", sports: "⚽", quiz: "❓", karaoke: "🎤", dj: "🎧" };
  function featuredEventsHtml(list, feMap) {
    if (!list.length && IOS_APP) return "";
    const cards = list.map((ev) => {
      const f = feMap.get(String(ev.id)) || {};
      const bar = barById(ev.barId);
      const title = (state.lang === "es" && ev.titleEs) ? ev.titleEs : ev.title;
      const photo = typeof f.photo === "string" && /^\/api\/extras\.php\?do=fe_img&id=[a-f0-9]{16}$/.test(f.photo) ? f.photo : "";
      const cat = eventCatId(ev);
      const media = photo
        ? `<img class="fe-photo" src="${esc(photo)}" alt="${esc(t("featuredEventPhotoAlt", { title: title }))}" width="1200" height="900" loading="lazy" decoding="async">`
        : `<span class="fe-emoji" aria-hidden="true">${FE_EMOJI[cat] || "★"}</span>`;
      const venue = (bar && bar.name) || ev.barName || "";
      const inner = `${media}
        <span class="fe-body">
          <span class="fe-tags"><span class="tag featured">${t("featured")}</span>${ev.category ? ` <span class="tag">${esc(eventCatLabel(ev.category))}</span>` : ""}${f.weekly || ev.recur === "weekly" ? ` <span class="tag">${t("eventWeekly")}</span>` : ""}</span>
          <strong class="fe-title">${esc(title)}</strong>
          <span class="bar-meta">${esc(eventWhen(ev))} · ${esc(venue)}</span>
        </span>`;
      return bar
        ? `<a class="card fe-card" href="#/bar/${encodeURIComponent(ev.barId)}">${inner}</a>`
        : `<div class="card fe-card">${inner}</div>`;
    }).join("");
    return `<section class="fe-section" aria-labelledby="fe-h">
      <div class="fe-head"><h2 id="fe-h">★ ${t("featuredEventsH")}</h2>${(IOS_APP || !paidListingsEnabled()) ? "" : `<a class="btn btn-fe" href="/owner/">${t("featureYours")}</a>`}</div>
      ${cards}
    </section>`;
  }
  function screenEvents() {
    if (!state._eventAreaLoaded) { state._eventAreaLoaded = true; state.eventTownId = loadEventArea(); }
    const items = (state.eventsCache && state.eventsCache.items) || [];
    let townId = state.eventTownId || "all";
    if ((townId === "stay" && !state.stayAt) || (townId === "here" && !state.eventHere)) townId = state.eventTownId = "all";
    const catId = state.eventCatId || "all";
    const day = eventDayStamp();
    const today = todayStamp();
    const origin = eventAreaOrigin(townId);
    const nearOf = new Map();
    const filtered = items.filter((ev) => {
      if (origin) {
        const near = eventNearInfo(ev, origin);
        if (!near) return false;
        nearOf.set(ev, near);
      } else if (townId !== "all") {
        const bar = barById(ev.barId);
        if ((ev.townId || (bar && bar.townId)) !== townId) return false;
      } else if (eventIslandId(ev) && eventIslandId(ev) !== currentIslandId()) {
        return false;
      }
      if (catId !== "all" && eventCatId(ev) !== catId) return false;
      return true;
    });
    const marked = new Set(filtered.map((ev) => ev.date));
    let shown = filtered.filter((ev) => ev.date === day);
    /* v93 featured events: only on the day they're on (weekly: each matching weekday). */
    const feMap = state.eventsFeatured || new Map();
    const featuredToday = shown.filter((ev) => feMap.has(String(ev.id)));
    if (featuredToday.length) shown = shown.filter((ev) => !feMap.has(String(ev.id)));
    if (origin) shown = sortNearEvents(shown.map((ev) => ({ ev, near: nearOf.get(ev) }))).map((r) => r.ev);
    const days = eventCalDays(items);
    let lastMonth = "";
    const calDays = days.map((iso) => {
      const month = formatCalMonth(iso);
      const sep = month !== lastMonth ? `<div class="cal-month">${esc(month)}</div>` : "";
      lastMonth = month;
      const cls = ["cal-day"];
      if (iso === day) cls.push("is-on");
      if (iso === today) cls.push("is-today");
      if (marked.has(iso)) cls.push("has-events");
      const todayLbl = iso === today ? ` ${t("eventsToday")}` : "";
      return `${sep}<button type="button" class="${cls.join(" ")}" data-event-day="${iso}" aria-pressed="${iso === day ? "true" : "false"}" aria-label="${esc(formatEventDate(iso) + todayLbl)}"><span class="cal-dow">${esc(formatCalDow(iso))}</span><span class="cal-num">${Number(iso.slice(8, 10))}</span><span class="cal-dot" aria-hidden="true"></span></button>`;
    }).join("");
    const empty = !items.length
      ? t("eventsEmpty")
      : t("eventsEmptyDay");
    return `${header()}
      <div class="screen-body">
        <div class="events-head">
          <h1>${t("eventsTitle")}</h1>
          <a class="btn btn-sun btn-sm" href="#/events/add">${t("eventsAdd")}</a>
        </div>
        <p class="disclaimer">${t("eventsIntro")}</p>
        <div class="events-cal-label" id="events-cal-label">${t("eventsCalLabel")}</div>
        <div class="events-cal" role="listbox" aria-labelledby="events-cal-label">
          <div class="events-cal-scroll">${calDays}</div>
        </div>
        <div class="events-filters">
          ${eventAreaChipsHtml(townId)}
          <div class="chip-row" data-nosnippet>
          <div class="chip-label">${t("eventsTypeFilter")}</div>
          <div class="chips">
            <button type="button" class="chip ${catId === "all" ? "on" : ""}" data-event-type="all">${t("eventsAllTypes")}</button>
            ${EVENT_CATS.map(([id, key]) => `<button type="button" class="chip ${catId === id ? "on" : ""}" data-event-type="${id}">${t(key)}</button>`).join("")}
          </div>
          </div>
        </div>
        ${featuredEventsHtml(featuredToday, feMap)}
        ${shown.length ? shown.map((ev) => eventCard(ev, origin ? { near: nearOf.get(ev) } : undefined)).join("") : (featuredToday.length ? "" : `<p class="empty">${empty}</p>`)}
        ${legalFooter()}
      </div>
      ${nav("events")}`;
  }
  function eventFormDayChips(name) {
    return EVENT_DOW_ORDER.map((d) => {
      const key = EVENT_DOW_KEYS[d];
      return `<label class="day"><input type="checkbox" name="${name}" value="${d}"> ${t(key)}</label>`;
    }).join("");
  }
  function eventFormBlockHtml(n, opts) {
    const showBar = !opts || opts.showBar !== false;
    const barId = (opts && opts.barId) || "";
    const barField = showBar ? `<label>${t("eventsBar")}</label>
          <select name="barId" required>
            <option value="">${t("eventsBarPlaceholder")}</option>
            ${barSelectOptions(barId)}
          </select>` : "";
    const catName = "event-cats-" + n;
    return `<div class="card event-block" data-event-index="${n}">
          <h2>${t("eventsEventN", { n: String(n) })}</h2>
          ${barField}
          <label>${t("eventsName")}</label>
          <input type="text" name="title" required maxlength="80" placeholder="${t("eventsNamePlaceholder")}">
          <label>${t("eventsDate")}</label>
          <input type="date" name="date" required min="${todayStamp()}">
          <label>${t("eventsStart")}</label>
          <input type="time" name="start">
          <label>${t("eventsEnd")}</label>
          <input type="time" name="end">
          <label>${t("eventsDesc")}</label>
          <textarea name="description" required maxlength="280" rows="3" placeholder="${t("eventsDescPlaceholder")}"></textarea>
          <div class="chip-label">${t("eventsCategory")}</div>
          <div class="chips" data-event-cats>
            ${EVENT_CATS.map(([id, key]) => `<button type="button" class="chip" data-event-cat="${id}">${t(key)}</button>`).join("")}
          </div>
          <input type="hidden" name="category" value="">
          <label class="toggle"><span>${t("ownerWeekly")}</span><input type="checkbox" name="recur" value="weekly"></label>
          <div class="event-weekly-extra" hidden>
            <div class="chip-label">${t("eventsDays")}</div>
            <div class="days weekly-days">${eventFormDayChips("recur-day")}</div>
            <p class="event-preview" hidden><span>${t("eventsShowsAs")}</span><br><strong class="event-preview-line"></strong></p>
          </div>
        </div>`;
  }
  function eventBlockIsEmpty(block) {
    const val = (name) => String((block.querySelector("[name='" + name + "']") || {}).value || "").trim();
    const days = block.querySelectorAll("[name='recur-day']:checked").length;
    const weekly = block.querySelector("[name=recur]") && block.querySelector("[name=recur]").checked;
    return !val("title") && !val("description") && !val("start") && !val("end") && !val("category") && !weekly && !days;
  }
  function collectEventBlock(block, opts) {
    const val = (name) => String((block.querySelector("[name='" + name + "']") || {}).value || "").trim();
    const start = val("start").slice(0, 5);
    const end = val("end").slice(0, 5);
    const weekly = !!(block.querySelector("[name=recur]") && block.querySelector("[name=recur]").checked);
    const days = [...block.querySelectorAll("[name='recur-day']:checked")].map((i) => i.value);
    const item = {
      title: val("title"),
      date: val("date"),
      start,
      end,
      description: val("description"),
      category: val("category"),
      recur: weekly ? "weekly" : "",
      recur_days: weekly ? days.join(",") : ""
    };
    if (!opts || opts.requireBar !== false) item.barId = val("barId");
    return item;
  }
  function updateEventBlockPreview(block) {
    const extra = block.querySelector(".event-weekly-extra");
    const weekly = block.querySelector("[name=recur]");
    const on = !!(weekly && weekly.checked);
    if (extra) extra.hidden = !on;
    const preview = block.querySelector(".event-preview");
    const line = block.querySelector(".event-preview-line");
    if (!on || !preview || !line) {
      if (preview) preview.hidden = true;
      return;
    }
    const days = [...block.querySelectorAll("[name='recur-day']:checked")].map((i) => Number(i.value));
    const ev = { recur: "weekly", recurDays: days, start: String((block.querySelector("[name=start]") || {}).value || "").slice(0, 5) };
    if (!days.length) {
      preview.hidden = true;
      return;
    }
    line.textContent = eventRecurWhen(ev);
    preview.hidden = false;
  }
  function bindEventBlock(block) {
    const cats = block.querySelector("[data-event-cats]");
    const catInput = block.querySelector("[name=category]");
    if (cats && catInput && !cats.dataset.bound) {
      cats.dataset.bound = "1";
      cats.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-event-cat]");
        if (!btn) return;
        ev.preventDefault();
        const id = btn.getAttribute("data-event-cat") || "";
        const on = catInput.value === id;
        catInput.value = on ? "" : id;
        cats.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === btn && !on));
      });
    }
    const weekly = block.querySelector("[name=recur]");
    const dateInput = block.querySelector("[name=date]");
    if (weekly && !weekly.dataset.bound) {
      weekly.dataset.bound = "1";
      weekly.addEventListener("change", () => {
        if (weekly.checked) {
          const checked = block.querySelectorAll("[name='recur-day']:checked");
          if (!checked.length && dateInput && dateInput.value) {
            try {
              const w = new Date(dateInput.value + "T12:00:00").getDay();
              const box = block.querySelector("[name='recur-day'][value='" + w + "']");
              if (box) box.checked = true;
            } catch (e) { /* ignore */ }
          }
        }
        updateEventBlockPreview(block);
      });
    }
    block.querySelectorAll("[name='recur-day'], [name=start], [name=date]").forEach((el) => {
      if (el.dataset.previewBound) return;
      el.dataset.previewBound = "1";
      el.addEventListener("change", () => updateEventBlockPreview(block));
      el.addEventListener("input", () => updateEventBlockPreview(block));
    });
    updateEventBlockPreview(block);
  }
  function renumberEventBlocks(root) {
    [...root.querySelectorAll(".event-block")].forEach((block, i) => {
      block.setAttribute("data-event-index", String(i + 1));
      const h = block.querySelector("h2");
      if (h) h.textContent = t("eventsEventN", { n: String(i + 1) });
    });
  }


  function eventIdsFromResponse(data) {
    const ids = [];
    if (data && Array.isArray(data.ids)) {
      data.ids.forEach((id) => { if (id) ids.push(String(id)); });
    }
    if (data && data.id && ids.indexOf(String(data.id)) === -1) ids.unshift(String(data.id));
    return ids;
  }
  function eventFeAskHref(ids) {
    const id = (ids && ids[0]) ? String(ids[0]) : "";
    return "/owner/" + (id ? ("?feature=" + encodeURIComponent(id)) : "");
  }
  function eventFeAskHtml() {
    const weekly = !!state.eventThanksWeekly;
    const yes = weekly ? t("feAskYesWeekly") : t("feAskYes");
    const href = eventFeAskHref(state.eventThanksIds);
    return `<div class="card fe-ask" id="fe-ask">
        <h2>${t("feAskTitle")}</h2>
        <p class="disclaimer">${t("feAskSent")}</p>
        <p>${t("feAskBody")}</p>
        <p class="disclaimer">${t("feAskOwnerNote")}</p>
        <div class="fe-ask-actions">
          <a class="btn btn-fe" id="fe-ask-yes" href="${esc(href)}">${yes}</a>
          <button type="button" class="btn btn-ghost btn-block" id="fe-ask-no">${t("feAskNo")}</button>
        </div>
      </div>`;
  }

  function screenEventAdd(prefillId) {
    const selected = prefillId || state.eventPrefillBar || "";
    if (state.eventThanks && state.eventAskFeature) {
      return `${header({ back: "#/events", title: t("eventsAddTitle") })}
        <div class="screen-body">
          ${eventFeAskHtml()}
        </div>
        ${nav("events")}`;
    }
    if (state.eventThanks) {
      return `${header({ back: "#/events", title: t("eventsAddTitle") })}
        <div class="screen-body">
          <div class="card thanks-card">
            <h2>${t("eventsThanksTitle")}</h2>
            <p>${t("eventsThanksBody")}</p>
            <p class="form-actions"><a class="btn btn-sea btn-block" href="#/events">${t("eventsTitle")}</a></p>
          </div>
        </div>
        ${nav("events")}`;
    }
    return `${header({ back: "#/events", title: t("eventsAddTitle") })}
      <div class="screen-body">
        <h1>${t("eventsAddTitle")}</h1>
        <p class="disclaimer">${t("eventsAddHint")}</p>
        <form id="event-form" novalidate>
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <div id="event-blocks">${eventFormBlockHtml(1, { barId: selected, showBar: true })}</div>
          <p class="disclaimer">${esc(legalText("contributeConfirm"))} <a href="#/privacy">${esc(legalText("privacyTitle"))}</a></p>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost btn-block" id="event-add-another">${t("eventsAddAnother")}</button>
            <button class="btn btn-sun btn-block" type="submit">${t("eventsSubmit")}</button>
          </div>
        </form>
      </div>
      ${nav("events")}`;
  }

  function screenList() {
    const dayBtns = [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const key = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"][d];
      return `<label class="day"><input type="checkbox" name="hh-day" value="${d}"> ${t(key)}</label>`;
    }).join("");
    const tags = formBarTypes().map(([id, label]) =>
      `<label><input type="checkbox" name="tag" value="${id}"> ${label}</label>`
    ).join("");
    const isNew = parseRoute().id === "new";
    if (!isNew) {
      return `${header()}
      <div class="screen-body">
        <h1>${t("listClaimTitle")}</h1>
        <p class="disclaimer">${t("listClaimIntro")}</p>
        <p class="disclaimer">${t("listClaimPasswordNote")}</p>
        <p class="list-verified-note">${t("approvedVerifiedNote")}</p>
        <div class="card list-claim-box" id="list-claim-box">
          ${topSearchHtml({ id: "list-claim-search", clearId: "list-claim-clear", q: state.listClaimQ || "", placeholder: t("listClaimSearch") })}
          <div id="list-claim-results">${listClaimResultsHtml()}</div>
        </div>
        <p class="mt-16"><a class="btn btn-ghost btn-block" href="#/list/new" id="list-not-listed">${esc(t("listNotListedCta"))}</a></p>
      </div>
      ${nav("mybar")}`;
    }
    return `${header({ back: "#/list" })}
      <div class="screen-body">
        <h1>${t("myBarList")}</h1>
        <p class="disclaimer">${t("listIntro")}</p>
        <p class="list-verified-note">${t("approvedVerifiedNote")}</p>
        ${paidListingsEnabled() ? `<div class="list-trial-banner" role="status">${t("listTrialBanner")}</div>` : ""}
        <div class="plan">
          <h3>${t("planBasic")}</h3>
          <div class="price">${t("planFree")}</div>
          <p>${t("planBasicItems")}</p>
          <p class="interest-btn"><button type="button" class="btn btn-sun" id="plan-basic-start">${t("planBasicCta")}</button></p>
        </div>
        ${paidListingsEnabled() ? `<div class="plan featured-plan allin-plan">
          <h3>${t("planAllin")}</h3>
          <div class="price">${t("planAllinPrice")}</div>
          <p>${t("planAllinItems")}</p>
          <p class="plan-perk plan-perk-lock"><span class="plan-perk-icon" aria-hidden="true">🔒</span> <strong>${t("planFeaturedPerk")}</strong></p>
          <p class="plan-perk plan-perk-dash"><span class="plan-perk-icon" aria-hidden="true">📊</span> <strong>${t("planFeaturedDashboardPerk")}</strong></p>
          <p class="pay-total">${t("allinPayTotal")}</p>
          <p class="disclaimer">${t("allinOwnerLoginNote")}</p>
          <p class="interest-btn"><button type="button" class="btn btn-sun" id="allin-pay">${t("allinPay")}</button></p>
        </div>` : ""}
        <div id="loyalty-demo-preview">
          <p class="mt-16"><a class="btn btn-ghost btn-sm" href="#/loyalty-demo">${t("openLoyaltyDemo")}</a></p>
          ${loyaltyCardHtml(loyaltyDemoBar())}
        </div>
        <form id="list-form" novalidate>
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <h2 class="mt-18">${t("listTitle")}</h2>
          <label>${t("ownerName")}</label>
          <input type="text" name="bar-name" required maxlength="80">
          <label>${t("fieldStreet")}</label>
          <input type="text" name="street" required maxlength="160" placeholder="${t("fieldStreet")}">
          <label>${t("ownerTown")}</label>
          <select name="town" required>${state.data.towns.map((x) => `<option value="${x.name}">${state.lang === "es" ? (x.nameEs || x.name) : x.name}</option>`).join("")}</select>
          <label>${t("fieldPostcode")}</label>
          <input type="text" name="postcode" required maxlength="12" placeholder="35510">
          <label>${t("contactName")}</label>
          <input type="text" name="contact-name" required maxlength="80">
          <label>${t("fieldEmail")}</label>
          <input type="email" name="email" required maxlength="120">
          <label>${t("fieldPhone")}</label>
          <input type="text" name="phone" maxlength="40">
          <label>${t("fieldWebsite")}</label>
          <input type="url" name="website" maxlength="200" placeholder="https://" inputmode="url">
          <label>${t("fieldFacebook")}</label>
          <input type="url" name="facebook" maxlength="200" placeholder="https://www.facebook.com/" inputmode="url">
          <label class="toggle"><span>${t("showBarLinks")}</span><input type="checkbox" name="show-links" value="yes"></label>
          <div class="chip-label">${t("barType")}</div>
          <div class="tag-picks">${tags}</div>
          <div class="chip-label">${t("hhOptional")}</div>
          <div class="days">${dayBtns}</div>
          <label>${t("hhStart")}</label>
          <input type="time" name="hh-start">
          <label>${t("hhEnd")}</label>
          <input type="time" name="hh-end">
          <label>${t("hhDeal")}</label>
          <input type="text" name="hh-deal" maxlength="160">
          <div class="chip-label">${t("pricesHeading")}</div>
          <p class="bar-meta">${t("noPricesYet")}</p>
          <div class="price-rows" id="price-rows">${priceRowHtml()}</div>
          <button type="button" class="btn btn-ghost btn-sm mt-8" id="add-price-row">${t("addPriceRow")}</button>
          ${paidListingsEnabled() ? `<div class="chip-label">${t("planChoose")}</div>
          <div class="plan-pick">
            <label><input type="radio" name="plan" value="basic" checked> <span><strong>${t("planBasic")}</strong> — ${t("planFree")}</span></label>
            <label><input type="radio" name="plan" value="allin"> <span><strong>${t("planAllin")}</strong> — ${t("planAllinPrice")}</span></label>
          </div>
          <div id="basic-loyalty-wrap">
            <p class="disclaimer" id="basic-loyalty-note">${t("basicNoLoyalty")}</p>
          </div>` : `<input type="hidden" name="plan" value="basic">`}
          <div id="loyalty-fields" hidden>
            <div class="chip-label">${t("loyaltySetup")}</div>
            <label>${t("stampsRequired")}</label>
            <input type="number" name="loyalty-stamps" min="5" max="12" step="1" value="6" placeholder="6">
            <label>${t("loyaltyReward")}</label>
            <input type="text" name="loyalty-reward" maxlength="80" placeholder="${t("loyaltyRewardPlaceholder")}">
            <label>${t("loyaltySmallPrint")}</label>
            <input type="text" name="loyalty-small-print" maxlength="160">
          </div>
          <label class="toggle"><span>${t("consentLabel")}</span><input type="checkbox" name="consent" required></label>
          <label class="toggle"><span>${t("marketingOptIn")}</span><input type="checkbox" name="marketing-opt-in"></label>
          <p class="disclaimer">${t("listPrivacy")} <a href="#/privacy">${esc(legalText("privacyTitle"))}</a>. ${esc(legalText("contributeConfirm"))}</p>
          <div class="form-actions"><button class="btn btn-sun btn-block" type="submit">${t("submitListing")}</button></div>
        </form>
        <div id="list-thanks" class="card thanks-card" hidden>
          <h2>${t("listThanksTitle")}</h2>
          <p>${t("listThanksBody")}</p>
          <p class="disclaimer">${t("listPrivacy")}</p>
        </div>
      </div>
      ${nav("mybar")}`;
  }

  function screenPrivacy() {
    const pack = legalPack();
    const enSecs = (window.PLLegal && PLLegal.en && PLLegal.en.privacySections) || [];
    const sections = (pack.privacySections || []).map((s, i) => {
      if (IOS_APP && enSecs[i] && IOS_SKIP_PRIVACY.indexOf(enSecs[i].h) !== -1) return "";
      const p = iosFilterText(s.p);
      return p ? `<h2>${esc(s.h)}</h2><p>${linkFeedback(esc(p))}</p>` : "";
    }).join("");
    return `${header({ back: "#/" })}
      <div class="screen-body legal-page">
        <h1>${esc(legalText("privacyTitle"))}</h1>
        ${sections}
        <h2 id="cookies">${esc(legalText("cookiesTitle"))}</h2>
        <p>${esc(pack.cookiesBody || "")}</p>
        ${legalFooter()}
      </div>
      ${nav("home")}`;
  }
  function screenLegal() {
    const pack = legalPack();
    const contact = state.lang === "es"
      ? `Para contactarnos, usa el <a href="#/feedback">formulario de comentarios</a> del sitio. No publicamos teléfono ni un correo personal.`
      : `To contact us, use the site’s <a href="#/feedback">feedback form</a>. We do not publish a phone number or personal email address.`;
    return `${header({ back: "#/" })}
      <div class="screen-body legal-page">
        <h1>${esc(legalText("legalTitle"))}</h1>
        <p><strong>${esc(legalText("legalOwner"))}</strong></p>
        <p>${contact}</p>
        ${legalParasHtml(pack.legalParas)}
        <h2>${esc(state.lang === "es" ? "Mapas y nombres de lugares" : "Maps and place names")}</h2>
        <p>${esc(state.lang === "es"
          ? "Los nombres y las ubicaciones de hoteles y resorts en «Dónde me alojo» proceden de OpenStreetMap. © OpenStreetMap contributors (ODbL). Consulta https://www.openstreetmap.org/copyright."
          : "Resort and hotel names and locations in the “Where I’m staying” picker come from OpenStreetMap. © OpenStreetMap contributors (ODbL). See https://www.openstreetmap.org/copyright.")} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">openstreetmap.org/copyright</a></p>
        ${IOS_APP ? "" : `<p class="sources"><a href="#/terms">${esc(legalText("termsTitle"))}</a></p>`}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
  }
  function screenIosUnavailable() {
    return `${header({ back: "#/" })}
      <div class="screen-body">
        <div class="card ios-unavailable">
          <h1>${esc(t("iosUnavailableTitle"))}</h1>
          <p>${esc(t("iosUnavailableBody"))}</p>
          <p><a class="btn btn-sun btn-block" href="#/">${esc(t("iosUnavailableHome"))}</a></p>
        </div>
      </div>
      ${nav("")}`;
  }
  function screenTerms() {
    const pack = legalPack();
    return `${header({ back: "#/" })}
      <div class="screen-body legal-page">
        <h1>${esc(legalText("termsTitle"))}</h1>
        ${legalParasHtml(pack.termsParas)}
        ${legalFooter()}
      </div>
      ${nav("home")}`;
  }

  function closePriceSheet() {
    const barId = state.priceSheet && state.priceSheet.barId;
    state.priceSheet = null;
    closeModal();
    const route = parseRoute();
    if (route.path === "bar" && route.extra === "still") go("#/bar/" + (barId || route.id));
  }
  function openPriceSheet(bar, price, opts) {
    const wrongX = !!(opts && opts.wrong);   // v95.1 red X: nothing is recorded unless the sheet is submitted
    const root = document.getElementById("modal-root");
    if (!root || !bar || !price) return;
    const key = PLStore.drinkKey(bar.id, price);
    state.priceSheet = { barId: bar.id, priceId: price.id };
    const locked = isLocked(bar);
    root.innerHTML = `<div class="modal-backdrop" id="price-modal">
      <div class="modal price-sheet" role="dialog" aria-modal="true" aria-labelledby="price-sheet-title">
        <div class="feedback-sheet-head">
          <h2 id="price-sheet-title">${wrongX && !isLocked(bar) ? t("paXTitle") : t("stillRightTitle")}</h2>
          <button type="button" class="feedback-close" id="price-sheet-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="feedback-hint">${locked ? t("stillRightLockedHint") : t("stillRightHint")}</p>
        <p class="price-sheet-drink"><strong>${esc(price.drink || t(price.drinkType || "lager"))}</strong>
          · ${esc(sizeLabel(price.size))}
          ${price.happyHour ? `<span class="tag hh">HH</span>` : ""}
          ${priceStatusLabel(price)}
        </p>
        <form id="price-sheet-form">
          ${locked ? "" : `<label>${t("fieldPrice")}</label>
          <input type="number" id="price-sheet-amount" name="price" min="0.5" max="30" step="0.05" required value="${Number(price.price).toFixed(2)}">
          <label>${t("fieldSize")}</label>
          <input type="text" value="${esc(sizeLabel(price.size))}" readonly>`}
          <div class="form-actions">
            <button class="btn btn-sun btn-block" type="button" id="price-still-right">${t("stillRightYes")}</button>
            ${locked
              ? `<button class="btn btn-sea btn-block" type="button" id="price-looks-wrong">${t("stillRightNo")}</button>`
              : `<button class="btn btn-sea btn-block" type="submit">${t("stillRightSave")}</button>`}
          </div>
        </form>
      </div>
    </div>`;
    const finish = (result, okMsg) => {
      if (!result.ok) {
        toast(result.reason === "invalid" ? t("fieldPrice") : result.reason === "locked" ? t("pricesLocked") : t("serverRateLimit"));
        return;
      }
      closePriceSheet();
      toast(okMsg);
      render();
    };
    root.querySelector("#price-sheet-close").addEventListener("click", closePriceSheet);
    root.querySelector("#price-modal").addEventListener("click", (e) => {
      if (e.target.id === "price-modal") closePriceSheet();
    });
    root.querySelector("#price-still-right").addEventListener("click", () => {
      finish(PLStore.confirm(bar.id, key, { priceId: price.id }), t("confirmOk"));
    });
    const wrong = root.querySelector("#price-looks-wrong");
    if (wrong) {
      wrong.addEventListener("click", () => {
        finish(PLStore.dispute(bar.id, key, { priceId: price.id, drink: price.drink, drinkType: price.drinkType, size: price.size, happyHour: !!price.happyHour, hhStart: price.hhStart || null }), t("stillRightNoSaved"));
      });
    }
    root.querySelector("#price-sheet-form").addEventListener("submit", (e) => {
      if (locked) { e.preventDefault(); return; }
      e.preventDefault();
      const amount = Number(root.querySelector("#price-sheet-amount").value);
      if (!(amount >= 0.5 && amount <= 30)) { toast(t("stillRightInvalid")); return; }
      if (Number(amount) === Number(price.price)) {   // same price = a confirm, not a decline
        const rc = PLStore.confirm(bar.id, key, { priceId: price.id });
        if (wrongX && rc && rc.ok) PLStore.markPriceAction(bar.id, key, price.price, "t");
        finish(rc, t("confirmOk"));
        return;
      }
      if (wrongX) PLStore.markPriceAction(bar.id, key, price.price, "x");
      finish(PLStore.price(bar.id, key, {
        price: amount,
        size: price.size,
        drink: price.drink,
        drinkType: price.drinkType,
        happyHour: !!price.happyHour,
        hhStart: price.hhStart || null,
        priceId: price.id
      }, undefined, wrongX ? { wrong: true } : undefined), t("stillRightSaved"));
    });
    const box = root.querySelector("#price-sheet-amount");
    if (box && !locked) box.focus();
  }

  function closeFeedbackSheet() {
    state.feedbackOpen = false;
    closeModal();
    if (parseRoute().path === "feedback") go("#/");
  }
  function openFeedbackSheet() {
    const root = document.getElementById("modal-root");
    if (!root) return;
    state.feedbackOpen = true;
    const cats = [
      ["bug", "feedbackCatBug"],
      ["idea", "feedbackCatIdea"],
      ["missing-bar", "feedbackCatMissingBar"],
      ["wrong-price", "feedbackCatWrongPrice"],
      ["other", "feedbackCatOther"]
    ];
    root.innerHTML = `<div class="modal-backdrop" id="feedback-modal">
      <div class="modal feedback-sheet" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
        <div class="feedback-sheet-head">
          <h2 id="feedback-title">${t("feedbackTitle")}</h2>
          <button type="button" class="feedback-close" id="feedback-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="feedback-hint">${t("feedbackHint")}</p>
        <form id="feedback-form">
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <div class="chip-label">${t("feedbackAbout")}</div>
          <div class="chips feedback-cats" role="group">
            ${cats.map(([id, key]) => `<button type="button" class="chip" data-feedback-cat="${id}">${t(key)}</button>`).join("")}
          </div>
          <input type="hidden" name="category" value="">
          <label class="visually-hidden" for="feedback-message">${t("feedbackPlaceholder")}</label>
          <textarea id="feedback-message" name="message" maxlength="1000" rows="5" required placeholder="${t("feedbackPlaceholder")}"></textarea>
          <p class="disclaimer"><a href="#/privacy">${esc(legalText("privacyTitle"))}</a></p>
          <div class="form-actions">
            <button class="btn btn-sun btn-block" type="submit">${t("feedbackSend")}</button>
          </div>
        </form>
      </div>
    </div>`;
    const form = root.querySelector("#feedback-form");
    const catInput = form.querySelector("[name=category]");
    root.querySelector("#feedback-close").addEventListener("click", closeFeedbackSheet);
    root.querySelector("#feedback-modal").addEventListener("click", (e) => {
      if (e.target.id === "feedback-modal") closeFeedbackSheet();
    });
    root.querySelectorAll("[data-feedback-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-feedback-cat");
        const on = catInput.value === id;
        catInput.value = on ? "" : id;
        root.querySelectorAll("[data-feedback-cat]").forEach((b) => b.classList.toggle("on", b === btn && !on));
      });
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!rateOk("feedback")) { toast(t("feedbackRateLimit")); return; }
      const fd = new FormData(form);
      const message = String(fd.get("message") || "").trim().slice(0, 1000);
      if (!message) { toast(t("feedbackNeeded")); return; }
      const payload = {
        "form": "app-feedback",
        "bot-field": String(fd.get("bot-field") || ""),
        message,
        category: String(fd.get("category") || "").trim(),
        page: location.hash || "#/",
        language: state.lang
      };
      const btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      postContact(payload).then(() => {
        bumpRate("feedback");
        closeFeedbackSheet();
        toast(t("feedbackThanks"));
      }).catch((err) => {
        if (btn) btn.disabled = false;
        toast(contactErrorText(err));
      });
    });
    const box = root.querySelector("#feedback-message");
    if (box) box.focus();
  }
  /* Both forms POST to the PHP mail handler, which answers with JSON. */
  function postContact(payload) {
    return fetch("/api/contact.php", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: new URLSearchParams(payload).toString(),
      credentials: "same-origin"
    }).then((res) => res.json().catch(() => ({})).then((data) => {
      if (res.ok && data && data.ok) return data;
      const err = new Error((data && data.error) || "form");
      err.status = res.status;
      err.fields = (data && data.fields) || [];
      throw err;
    }));
  }
  function contactErrorText(err) {
    if (err && err.status === 429) return t("serverRateLimit");
    if (err && err.status === 422) return t("formInvalid");
    return t("formError");
  }
  function bindFeedback() {
    if (!document.getElementById("open-feedback")) {   // v95.1: footer link inside the scrolling page, never stacked on the nav
      const body = document.querySelector(".screen .screen-body");
      if (body && !body.classList.contains("no-nav")) {
        const p = document.createElement("p"); p.className = "feedback-foot";
        p.innerHTML = `<button type="button" class="feedback-link" id="open-feedback" aria-haspopup="dialog">${esc(t("feedbackBar"))}</button>`;
        body.appendChild(p);
      }
    }
    const btn = document.getElementById("open-feedback");
    if (btn) btn.addEventListener("click", openFeedbackSheet);
  }
  function openMyBarSheet(opts) {
    if (IOS_APP) return;
    const root = document.getElementById("modal-root");
    if (!root) return;
    const venue = opts && opts.venue;
    const claimHref = venue && venue.id ? ("#/list/" + encodeURIComponent(venue.id)) : "#/list";
    const claimLbl = venue
      ? (isCafe(venue) ? t("claimCafeCta") : t("claimBarOrRestaurant"))
      : t("myBarClaim");
    const venueLine = venue
      ? `<p class="feedback-hint">${esc(t("myBusinessClaimHint", { name: venue.name }))}</p>`
      : `<p class="feedback-hint">${esc(t("myBusinessHint"))}</p>`;
    root.innerHTML = `<div class="modal-backdrop" id="mybar-modal">
      <div class="modal feedback-sheet mybar-sheet" role="dialog" aria-modal="true" aria-labelledby="mybar-title">
        <div class="feedback-sheet-head">
          <h2 id="mybar-title">${esc(t("navMyBar"))}</h2>
          <button type="button" class="feedback-close" id="mybar-close" aria-label="${esc(t("close"))}">×</button>
        </div>
        ${venueLine}
        <div class="mybar-sheet-actions">
          <a class="btn btn-sun btn-block" href="/owner/">${esc(t("myBarLogin"))}</a>
          <a class="btn btn-ghost btn-block" href="${esc(claimHref)}">${esc(t("myBarClaim"))}</a>
        </div>
      </div>
    </div>`;
    const close = () => closeModal();
    document.getElementById("mybar-close").addEventListener("click", close);
    document.getElementById("mybar-modal").addEventListener("click", (e) => {
      if (e.target.id === "mybar-modal") close();
    });
  }
  function bindMyBar() {
    const btn = document.getElementById("open-my-bar");
    if (btn) btn.addEventListener("click", openMyBarSheet);
  }
  function closeContactSheet() {
    state.contactOpen = false;
    closeModal();
  }
  function openContactSheet(opts) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const barId = (opts && opts.barId) || "";
    const barName = (opts && opts.barName) || "";
    state.contactOpen = true;
    const topics = [
      ["problem-app", "contactTopicProblemApp"],
      ["wrong-info", "contactTopicWrongInfo"],
      ["bar-owner", "contactTopicBarOwner"],
      ["other", "contactTopicOther"]
    ];
    root.innerHTML = `<div class="modal-backdrop" id="contact-modal">
      <div class="modal feedback-sheet contact-sheet" role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <div class="feedback-sheet-head">
          <h2 id="contact-title">${esc(t("contactTitle"))}</h2>
          <button type="button" class="feedback-close" id="contact-close" aria-label="${esc(t("close"))}">×</button>
        </div>
        <p class="feedback-hint">${esc(t("contactHint"))}${barName ? " · " + esc(barName) : ""}</p>
        <form id="contact-form">
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <input type="hidden" name="bar-id" value="${esc(barId)}">
          <input type="hidden" name="bar-name" value="${esc(barName)}">
          <label for="contact-topic">${esc(t("contactTopic"))}</label>
          <select id="contact-topic" name="topic" required>
            <option value="">${esc(t("contactTopicPick"))}</option>
            ${topics.map(([id, key]) => `<option value="${id}">${esc(t(key))}</option>`).join("")}
          </select>
          <label for="contact-message">${esc(t("contactMessage"))}</label>
          <textarea id="contact-message" name="message" maxlength="1000" rows="5" required></textarea>
          <label for="contact-name">${esc(t("contactName"))}</label>
          <input id="contact-name" type="text" name="name" maxlength="80" autocomplete="name">
          <label for="contact-email">${esc(t("contactEmail"))}</label>
          <input id="contact-email" type="email" name="email" maxlength="120" autocomplete="email" placeholder="${esc(t("contactEmailHint"))}">
          <p class="contact-email-hint">${esc(t("contactEmailHint"))}</p>
          <p class="contact-email-needed">${esc(t("contactEmailNeeded"))}</p>
          <label class="toggle contact-consent" id="contact-consent-row" hidden>
            <span>${esc(t("contactConsent"))}</span>
            <input type="checkbox" name="consent" id="contact-consent" value="yes">
          </label>
          <p class="disclaimer"><a href="#/privacy">${esc(legalText("privacyTitle"))}</a></p>
          <div class="form-actions">
            <button class="btn btn-sun btn-block" type="submit">${esc(t("contactSend"))}</button>
          </div>
        </form>
      </div>
    </div>`;
    const form = root.querySelector("#contact-form");
    const emailBox = root.querySelector("#contact-email");
    const consentRow = root.querySelector("#contact-consent-row");
    const consentBox = root.querySelector("#contact-consent");
    const syncConsent = () => {
      const hasEmail = !!(emailBox && emailBox.value.trim());
      if (consentRow) consentRow.hidden = !hasEmail;
      if (!hasEmail && consentBox) consentBox.checked = false;
    };
    if (emailBox) {
      emailBox.addEventListener("input", syncConsent);
      emailBox.addEventListener("change", syncConsent);
    }
    syncConsent();
    root.querySelector("#contact-close").addEventListener("click", closeContactSheet);
    root.querySelector("#contact-modal").addEventListener("click", (e) => {
      if (e.target.id === "contact-modal") closeContactSheet();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!rateOk("contact")) { toast(t("contactRateLimit")); return; }
      const fd = new FormData(form);
      const message = String(fd.get("message") || "").trim().slice(0, 1000);
      const topic = String(fd.get("topic") || "").trim();
      const name = String(fd.get("name") || "").trim().slice(0, 80);
      const email = String(fd.get("email") || "").trim().slice(0, 120);
      if (!topic) { toast(t("contactTopicNeeded")); return; }
      if (!message) { toast(t("contactNeeded")); return; }
      if (email && !(consentBox && consentBox.checked)) { toast(t("contactConsentNeeded")); return; }
      const device = (window.PLStore && typeof PLStore.deviceId === "function") ? PLStore.deviceId() : "";
      const payload = {
        "form": "contact-us",
        "bot-field": String(fd.get("bot-field") || ""),
        message,
        topic,
        name,
        email,
        consent: email && consentBox && consentBox.checked ? "yes" : "",
        "bar-id": String(fd.get("bar-id") || ""),
        "bar-name": String(fd.get("bar-name") || ""),
        page: location.hash || "#/",
        language: state.lang,
        device
      };
      const btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      postContact(payload).then(() => {
        bumpRate("contact");
        closeContactSheet();
        toast(email ? t("contactThanks") : t("contactThanksNoEmail"));
      }).catch((err) => {
        if (btn) btn.disabled = false;
        toast(contactErrorText(err));
      });
    });
    const box = root.querySelector("#contact-message");
    if (box) box.focus();
  }
  function bindContact() {
    const btn = document.getElementById("open-contact");
    if (!btn) return;
    btn.addEventListener("click", () => {
      openContactSheet({
        barId: btn.getAttribute("data-contact-bar") || "",
        barName: btn.getAttribute("data-contact-bar-name") || ""
      });
    });
  }

  /* ---------- bind / render ---------- */
  function bindCommon() {
    document.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.getAttribute("data-lang");
        localStorage.setItem(STORAGE.lang, state.lang);
        document.documentElement.lang = state.lang;
        applyBannerText();
        render();
      });
    });
    document.querySelectorAll("[data-go]").forEach((btn) => btn.addEventListener("click", () => go(btn.getAttribute("data-go"))));
    document.querySelectorAll("[data-card-vote]").forEach((btn) => btn.addEventListener("click", () => {
      const row = btn.closest("[data-card-venue]");
      const id = row && row.getAttribute("data-card-venue");
      const val = btn.getAttribute("data-card-vote");
      if (!id || (val !== "yes" && val !== "no") || !window.PLStore || typeof PLStore.setCardVote !== "function") return;
      const res = PLStore.setCardVote(id, val);
      if (res && res.limited) { toast(t("voteLimit") || "Already voted today"); return; }
      render();
    }));
    document.querySelectorAll("[data-drink]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-drink");
      state.drink = id || "all";
      state.gaugeDrink = (state.drink === "all") ? "lager" : state.drink;
      if (parseRoute().path === "home" || !parseRoute().path) {
        state._gaugeFlickResumeAt = Date.now() + GAUGE_FLICK_RESUME_MS;
      }
      render();
    }));
    document.querySelectorAll("[data-type]").forEach((btn) => btn.addEventListener("click", () => { state.pubType = btn.getAttribute("data-type"); render(); }));
    document.querySelectorAll("[data-town]").forEach((btn) => btn.addEventListener("click", () => { state.townId = btn.getAttribute("data-town"); render(); }));
    document.querySelectorAll("[data-atm]").forEach((btn) => btn.addEventListener("click", () => { state.atmosphere = btn.getAttribute("data-atm"); render(); }));
    document.querySelectorAll("[data-vtag]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-vtag"); const i = state.vtags.indexOf(id);
      if (i >= 0) state.vtags.splice(i, 1); else state.vtags.push(id);
      render();
    }));
    document.querySelectorAll("[data-food]").forEach((btn) => btn.addEventListener("click", () => {
      const v = btn.getAttribute("data-food");
      state.foodFilter = (state.foodFilter === v) ? "all" : v;
      render();
    }));
    document.querySelectorAll("[data-coffee]").forEach((btn) => btn.addEventListener("click", () => {
      state.coffee = !state.coffee;
      if (state.coffee && !Array.isArray(state.cafes)) loadCafes().then(() => render());
      render();
    }));
    document.querySelectorAll("[data-pay]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-pay");
      state.payFilter = (state.payFilter === id) ? "all" : id;
      render();
    }));
    document.querySelectorAll("[data-access]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-access");
      const i = state.access.indexOf(id);
      if (i >= 0) state.access.splice(i, 1); else state.access.push(id);
      state.access = ACCESS_FILTERS.map((f) => f.id).filter((x) => state.access.indexOf(x) >= 0);
      render();
    }));
    document.querySelectorAll("[data-clear-filter]").forEach((btn) => btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-clear-filter") || "";
      if (k === "type") state.pubType = "all";
      else if (k === "atm") state.atmosphere = "all";
      else if (k === "food") state.foodFilter = "all";
      else if (k === "pay") state.payFilter = "all";
      else if (k === "town") state.townId = defaultTownId();
      else if (k === "coffee") state.coffee = false;
      else if (k.indexOf("access:") === 0) state.access = state.access.filter((x) => x !== k.slice(7));
      else if (k.indexOf("vtag:") === 0) state.vtags = state.vtags.filter((x) => x !== k.slice(5));
      render();
    }));
    document.querySelectorAll("[data-clear-all]").forEach((btn) => btn.addEventListener("click", () => { clearListFilters(); render(); }));
    document.querySelectorAll("[data-top-town]").forEach((btn) => btn.addEventListener("click", () => { state.topTownId = btn.getAttribute("data-top-town"); render(); }));
    const hh = document.getElementById("hh-now");
    if (hh) hh.addEventListener("click", () => { state.happyNow = !state.happyNow; go(state.happyNow ? "#/" : "#/"); render(); });
    document.querySelectorAll("[data-install-app]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (isIosDevice()) {
          pingAppButtonTap("ios_app_store");
          if (btn.tagName === "A" && btn.getAttribute("href")) return;
          e.preventDefault();
          openAppStore();
          return;
        }
        if (isAndroidDevice()) {
          pingAppButtonTap("android_tester");
          if (btn.tagName === "A" && btn.getAttribute("href")) return;
          e.preventDefault();
          window.location.href = androidTesterUrl();
          return;
        }
        e.preventDefault();
        onInstallClick();
      });
    });
    document.querySelectorAll("[data-install-dismiss]").forEach((btn) => {
      btn.addEventListener("click", (e) => { e.preventDefault(); dismissInstallBanner(); });
    });
    bindHomeExtras();
  }

  function castVote(barId, direction) {
    const pf = (window.PLStore && PLStore.barFlags) ? PLStore.barFlags(barId) : null;
    if (pf && pf.votingPaused) { toast(t("votingPaused")); return; }
    const res = PLStore.vote(barId, direction);
    if (res && res.limited) { toast(t("voteLimit")); return; }
    votePop = { barId: String(barId || ""), dir: direction };
    render();
  }

  function bindBar() {
    document.querySelectorAll("[data-vote]").forEach((btn) => {
      if (btn.hasAttribute("data-vote-bar")) return;
      const route = parseRoute();
      btn.addEventListener("click", () => castVote(route.id, btn.getAttribute("data-vote")));
    });
    document.querySelectorAll("[data-wheel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const route = parseRoute();
        if (!PLStore.setWheelchair) return;
        PLStore.setWheelchair(route.id, btn.getAttribute("data-wheel"));
        toast(t("wheelchairThanks"));
        render();
      });
    });
    document.querySelectorAll("[data-tag]").forEach((btn) => {
      const route = parseRoute();
      btn.addEventListener("click", () => { PLStore.tag(route.id, btn.getAttribute("data-tag")); render(); });
    });
    document.querySelectorAll("[data-pa-tick]").forEach((btn) => btn.addEventListener("click", () => {
      const bar = barById(parseRoute().id); if (!bar) return;
      const price = pricesOf(bar).find((p) => p.id === btn.getAttribute("data-pa-tick")); if (!price) return;
      const key = PLStore.drinkKey(bar.id, price);
      const r = PLStore.confirm(bar.id, key, { priceId: price.id, drink: price.drink, drinkType: price.drinkType, size: price.size, happyHour: !!price.happyHour, hhStart: price.hhStart || null });
      if (r && r.ok) { PLStore.markPriceAction(bar.id, key, price.price, "t"); toast(t("confirmOk")); render(); }
    }));
    document.querySelectorAll("[data-pa-x]").forEach((btn) => btn.addEventListener("click", () => {
      const bar = barById(parseRoute().id); if (!bar) return;
      const price = pricesOf(bar).find((p) => p.id === btn.getAttribute("data-pa-x")); if (!price) return;
      openPriceSheet(bar, price, { wrong: true });
    }));
    document.querySelectorAll("[data-confirm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const route = parseRoute();
        const bar = barById(route.id);
        if (!bar) return;
        const price = pricesOf(bar).find((p) => p.id === btn.getAttribute("data-confirm"));
        if (!price) return;
        openPriceSheet(bar, price);
      });
    });
    playVotePop();
    const suggestHours = document.getElementById("suggest-hours");
    if (suggestHours) suggestHours.addEventListener("click", () => {
      const route = parseRoute();
      const bar = barById(route.id);
      if (bar) openHoursSuggest(bar);
    });
    const fix = document.getElementById("fix-address");
    if (fix) fix.addEventListener("click", () => {
      const route = parseRoute();
      const bar = barById(route.id);
      if (bar) openFixAddress(bar);
    });
    if (window.PLJourney && PLJourney.bindBarShare) { const route0 = parseRoute(); const bar0 = barById(route0.id); if (bar0) PLJourney.bindBarShare(bar0); }
    bindClaimButton();
  }
  function bindClaimButton() {
    const claim = document.getElementById("claim-bar");
    if (claim) claim.addEventListener("click", () => {
      const route = parseRoute();
      const bar = barById(route.id) || cafeById(route.id);
      if (bar) openMyBarSheet({ venue: bar });
    });
  }
  function claimDeepLink(route) {
    if (!route) return false;
    if (route.extra === "claim") return true;
    const v = route.query && route.query.claim;
    return v === "1" || v === "true";
  }
  function maybeOpenClaimFromRoute(route) {
    if (IOS_APP || !claimDeepLink(route)) return;
    const bar = barById(route.id);
    if (!bar || bar.claimed || bar.featured) return;
    openClaimBar(bar);
    try { history.replaceState(null, "", "#/bar/" + encodeURIComponent(bar.id)); } catch (e) { /* ignore */ }
  }
  function bindTop() {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => { state.topTab = btn.getAttribute("data-tab"); render(); });
    });
    const input = document.getElementById("top-search-input");
    const clear = document.getElementById("top-search-clear");
    const results = document.getElementById("top-results");
    const paint = () => {
      if (results) results.innerHTML = topResultsHtml();
      if (clear) clear.hidden = !String(state.topQ || "").trim();
      document.querySelectorAll("[data-vote-bar]").forEach((btn) => {
        btn.addEventListener("click", () => castVote(btn.getAttribute("data-vote-bar"), btn.getAttribute("data-vote")));
      });
      playVotePop();
    };
    if (input) {
      input.addEventListener("input", () => { state.topQ = input.value; paint(); });
      input.addEventListener("search", () => { state.topQ = input.value; paint(); });
    }
    if (clear) clear.addEventListener("click", () => {
      state.topQ = "";
      if (input) { input.value = ""; input.focus(); }
      paint();
    });
    document.querySelectorAll("[data-vote-bar]").forEach((btn) => {
      btn.addEventListener("click", () => castVote(btn.getAttribute("data-vote-bar"), btn.getAttribute("data-vote")));
    });
    playVotePop();
  }
  function bindAdd() {
    const form = document.getElementById("add-form");
    if (!form) return;
    const sel = form.barId;
    const wrap = document.getElementById("new-bar-wrap");
    sel.addEventListener("change", () => { wrap.hidden = sel.value !== "__new"; });
    bindPriceRows(form.querySelector("#add-price-rows"), document.getElementById("add-price-row-add"));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      if (String(fd.get("bot-field") || "").trim()) { toast(t("thanks")); return; }
      let barId = fd.get("barId");
      if (barId === "__new") {
        const name = String(fd.get("newName") || "").trim();
        if (!name) return;
        barId = "user-" + Date.now().toString(36);
        const listings = loadJSON(STORAGE.listings, []);
        const town = townById(fd.get("newTown")) || state.data.towns[0];
        listings.push({
          asBar: true, id: barId, name, townId: town.id, address: town.name,
          lat: town.lat, lng: town.lng, locationPrecision: "town",
          tags: [], verified: false, featured: false, prices: [], happyHour: null, userAdded: true
        });
        saveJSON(STORAGE.listings, listings);
      }
      if (!barId) return;
      if (!String(barId).startsWith("user-") && isLocked(barById(barId))) { toast(t("pricesLocked")); return; }
      const pack = collectPriceRows(form);
      if (!pack.ok) { toast(t("fieldPrice")); return; }
      const rows = pack.prices || [];
      if (!rows.length) { toast(t("fieldPrice")); return; }
      const list = userPrices();
      const batch94 = PLStore.newBatch ? PLStore.newBatch() : ""; // v94: one submission (several drinks) per bar per day
      let held = false;
      let failed = null;
      rows.forEach((row, i) => {
        const pushOne = (amount, happyHour) => {
          if (!(amount >= 0.5 && amount <= 30)) { failed = "range"; return; }
          const added = {
            id: "u-" + Date.now().toString(36) + i + (happyHour ? "h" : "r"),
            barId,
            drinkType: row.drinkType,
            drink: row.drink,
            size: row.size,
            price: amount,
            currency: ((window.PH && window.PH.currency) || "USD"),
            happyHour: !!happyHour,
            status: "estimated",
            source: { type: "user", accessed: todayStamp() },
            updatedAt: todayStamp()
          };
          list.push(added);
          if (!String(barId).startsWith("user-")) {
            const res = PLStore.price(barId, PLStore.drinkKey(barId, added), {
              price: amount, size: added.size, drink: added.drink, drinkType: added.drinkType, happyHour: added.happyHour, priceId: null
            }, batch94);
            if (!res.ok) failed = res.reason || "fail";
          }
        };
        if (row.price != null) pushOne(row.price, false);
        if (row.hhPrice != null) pushOne(row.hhPrice, true);
      });
      saveJSON(STORAGE.prices, list);
      if (failed === "locked") { toast(t("pricesLocked")); return; }
      if (failed === "invalid" || failed === "range") { toast(t("fieldPrice")); return; }
      // Listen once for a held swing on this submit; default thanks is fine if none pending yet
      toast(t("thanks"));
      go("#/bar/" + barId);
    });
  }
  function bindHappy() {
    const form = document.getElementById("hh-form");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const days = [...form.querySelectorAll("input[name=day]:checked")].map((i) => Number(i.value));
      const edits = hhEdits();
      edits.push({
        barId: form.getAttribute("data-bar"),
        status: "pending",
        source: "user",
        days,
        start: fd.get("start"),
        end: fd.get("end"),
        deal: String(fd.get("deal") || "").trim(),
        drinks: String(fd.get("drinks") || "").split(",").map((s) => s.trim()).filter(Boolean),
        updatedAt: todayStamp()
      });
      saveJSON(STORAGE.hhEdits, edits);
      toast(t("hhSaved"));
      go("#/bar/" + form.getAttribute("data-bar"));
    });
  }

  function bindEventsList() {
    document.querySelectorAll("[data-event-town]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setEventArea(btn.getAttribute("data-event-town") || "all");
        render();
      });
    });
    const pickStay = document.getElementById("events-pick-stay");
    if (pickStay) pickStay.addEventListener("click", () => {
      state.stayPickForEvents = true;
      state.stayOpen = true;
      go("#/");
      loadStayResorts().then(() => { if (state.stayOpen) { render(); const i = document.getElementById("stay-at-input"); if (i) i.focus(); } });
    });
    document.querySelectorAll("[data-event-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.eventCatId = btn.getAttribute("data-event-type") || "all";
        render();
      });
    });
    document.querySelectorAll("[data-event-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.eventDay = btn.getAttribute("data-event-day");
        render();
      });
    });
    const on = document.querySelector(".cal-day.is-on");
    if (on && typeof on.scrollIntoView === "function") {
      on.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
    }
    bindEventInterest();
    const had = !!(state.eventsCache && Array.isArray(state.eventsCache.items));
    loadEvents().then(() => { if (!had) render(); });
  }
  function bindEventForm() {
    const form = document.getElementById("event-form");
    if (!form) return;
    const blocksRoot = form.querySelector("#event-blocks") || form;
    const bindAll = () => form.querySelectorAll(".event-block").forEach(bindEventBlock);
    bindAll();
    const addBtn = document.getElementById("event-add-another");
    if (addBtn && !addBtn.dataset.bound) {
      addBtn.dataset.bound = "1";
      addBtn.addEventListener("click", () => {
        const blocks = [...form.querySelectorAll(".event-block")];
        if (blocks.length >= 8) return;
        const last = blocks[blocks.length - 1];
        const lastBar = last && last.querySelector("[name=barId]") ? last.querySelector("[name=barId]").value : (state.eventPrefillBar || "");
        const wrap = document.createElement("div");
        wrap.innerHTML = eventFormBlockHtml(blocks.length + 1, { barId: lastBar, showBar: true });
        blocksRoot.appendChild(wrap.firstElementChild);
        bindAll();
      });
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const blocks = [...form.querySelectorAll(".event-block")];
      const items = [];
      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        if (i > 0 && eventBlockIsEmpty(block)) continue;
        const item = collectEventBlock(block, { requireBar: true });
        if (!item.barId || !item.title || !item.date || !item.description) {
          toast(t("eventsNeeded"));
          block.querySelector("[name=title], [name=barId], [name=date], [name=description]") && (block.querySelector("[name=title]") || block).scrollIntoView({ block: "center" });
          return;
        }
        if (item.recur === "weekly" && !item.recur_days) {
          toast(t("eventsDaysNeeded"));
          return;
        }
        items.push(item);
      }
      if (!items.length) { toast(t("eventsNeeded")); return; }
      if (!form.reportValidity()) { toast(t("eventsNeeded")); return; }
      const payload = {
        device: deviceId(),
        "bot-field": String((form.querySelector("[name='bot-field']") || {}).value || ""),
        events: items
      };
      const btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      fetch("/api/events.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      }).then((res) => res.json().catch(() => ({})).then((data) => {
        if (res.ok && data && data.ok) return data;
        const err = new Error((data && data.error) || "form");
        err.status = res.status;
        err.fields = (data && data.fields) || [];
        throw err;
      })).then((data) => {
        state.eventThanks = true;
        state.eventAskFeature = true;
        state.eventThanksIds = eventIdsFromResponse(data);
        state.eventThanksWeekly = items.some((it) => it.recur === "weekly");
        render();
      }).catch((err) => {
        if (btn) btn.disabled = false;
        toast(err && err.status === 429 ? t("eventsRateLimit") : contactErrorText(err));
      });
    });
  }
  function bindEventAsk() {
    const no = document.getElementById("fe-ask-no");
    if (no) {
      no.addEventListener("click", () => {
        state.eventAskFeature = false;
        render();
      });
    }
    const yes = document.getElementById("fe-ask-yes");
    if (yes) {
      yes.addEventListener("click", () => {
        try {
          sessionStorage.setItem("pinthawaii.featureEvent", JSON.stringify({
            ids: state.eventThanksIds || [],
            weekly: !!state.eventThanksWeekly
          }));
        } catch (e) { /* ignore */ }
      });
    }
  }

  function stripCheckoutQuery() {
    if (window.history && history.replaceState) {
      history.replaceState({}, "", location.pathname + (location.hash || "#/list"));
    }
  }
  let checkoutOwnerStarted = false;
  function maybeCheckoutToast() {
    const q = new URLSearchParams(location.search);
    const flag = q.get("checkout");
    if (IOS_APP || (flag !== "success" && flag !== "cancel")) return;
    const plan = q.get("plan") === "loyalty" ? "loyalty" : (q.get("plan") === "featured" ? "featured" : "");
    if (flag === "cancel") {
      toast(t("checkoutCancel"));
      stripCheckoutQuery();
      return;
    }
    const sessionId = (q.get("session_id") || q.get("sessionId") || "").trim();
    if (!sessionId) {
      if (plan === "allin") {
        showCheckoutThanksNote(tTrial("checkoutSuccessAllin"), "allin");
      } else if (plan === "loyalty") {
        showCheckoutThanksNote(tTrial("checkoutSuccessLoyalty"), "loyalty");
      } else {
        showCheckoutThanksNote(tTrial("checkoutSuccess"), "featured");
      }
      stripCheckoutQuery();
      return;
    }
    if (checkoutOwnerStarted) return;
    checkoutOwnerStarted = true;
    showCheckoutOwnerPanel(sessionId, plan);
  }
  function showCheckoutThanksNote(heading, plan) {
    const existing = document.getElementById("checkout-owner-modal");
    if (existing) existing.remove();
    const root = document.createElement("div");
    root.innerHTML = `<div class="modal-backdrop" id="checkout-owner-modal">
      <div class="modal feedback-sheet checkout-owner-sheet" role="dialog" aria-modal="true" aria-labelledby="checkout-thanks-title">
        <div class="feedback-sheet-head">
          <h2 id="checkout-thanks-title">${t("checkoutOwnerTitle")}</h2>
          <button type="button" class="feedback-close" id="checkout-owner-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="disclaimer">${heading}</p>
        ${plan === "loyalty" ? "" : `<p class="disclaimer">${t(plan === "allin" ? "allinOwnerLoginNote" : "featuredOwnerLoginNote")}</p>`}
      </div>
    </div>`;
    document.body.appendChild(root.firstElementChild);
    const close = () => {
      const modal = document.getElementById("checkout-owner-modal");
      if (modal) modal.remove();
    };
    document.getElementById("checkout-owner-close").addEventListener("click", close);
    document.getElementById("checkout-owner-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "checkout-owner-modal") close();
    });
  }
  function showCheckoutOwnerPanel(sessionId, plan) {
    const existing = document.getElementById("checkout-owner-modal");
    if (existing) existing.remove();
    const root = document.createElement("div");
    root.innerHTML = `<div class="modal-backdrop" id="checkout-owner-modal">
      <div class="modal feedback-sheet checkout-owner-sheet" role="dialog" aria-modal="true" aria-labelledby="checkout-owner-title">
        <div class="feedback-sheet-head">
          <h2 id="checkout-owner-title">${t("checkoutOwnerTitle")}</h2>
          <button type="button" class="feedback-close" id="checkout-owner-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="disclaimer" id="checkout-owner-status">${tTrial("checkoutOwnerWaitFeatured")}</p>
        ${plan === "loyalty" ? "" : `<p class="disclaimer" id="checkout-owner-login-note">${t(plan === "allin" ? "allinOwnerLoginNote" : "featuredOwnerLoginNote")}</p>`}
        <div id="checkout-owner-body"></div>
      </div>
    </div>`;
    document.body.appendChild(root.firstElementChild);
    const statusEl = document.getElementById("checkout-owner-status");
    const bodyEl = document.getElementById("checkout-owner-body");
    const close = () => {
      const modal = document.getElementById("checkout-owner-modal");
      if (modal) modal.remove();
      stripCheckoutQuery();
    };
    document.getElementById("checkout-owner-close").addEventListener("click", close);
    document.getElementById("checkout-owner-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "checkout-owner-modal") close();
    });
    let tries = 0;
    const maxTries = 20;
    const poll = () => {
      fetch("/api/checkout.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ do: "owner_link", session_id: sessionId })
      }).then((r) => r.json().then((d) => ({ r, d })).catch(() => ({ r, d: null }))).then(({ r, d }) => {
        if (d && d.ok && d.url && /^https:\/\/[^\s]+\/owner\/\?t=/.test(d.url)) {
          const ready = (d.plan === "loyalty" || plan === "loyalty") ? tTrial("checkoutOwnerReadyLoyalty") : tTrial("checkoutOwnerReady");
          statusEl.textContent = ready;
          const url = d.url;
          bodyEl.innerHTML = `<p class="disclaimer">${t("checkoutOwnerOnce")}</p>
            <p class="disclaimer">${t("checkoutOwnerHint")}</p>
            <input class="owner-link-input" id="checkout-owner-url" type="text" readonly value="">
            <p class="interest-btn">
              <button type="button" class="btn btn-ghost" id="checkout-owner-copy">${t("checkoutOwnerCopy")}</button>
              <a class="btn btn-sun" id="checkout-owner-open" href="#">${t("checkoutOwnerOpen")}</a>
            </p>`;
          const input = document.getElementById("checkout-owner-url");
          input.value = url;
          document.getElementById("checkout-owner-open").setAttribute("href", url);
          document.getElementById("checkout-owner-copy").addEventListener("click", () => {
            const btn = document.getElementById("checkout-owner-copy");
            const done = () => { if (btn) btn.textContent = t("checkoutOwnerCopied"); };
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(url).then(done).catch(() => {
                input.select();
                try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
              });
            } else {
              input.select();
              try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
            }
          });
          return;
        }
        if (d && d.ok && d.already) {
          statusEl.textContent = t("checkoutOwnerAlready");
          return;
        }
        if (d && d.ok && d.pending && tries < maxTries) {
          tries += 1;
          setTimeout(poll, 1500);
          return;
        }
        statusEl.textContent = t("checkoutOwnerTimeout");
      }).catch(() => {
        if (tries < maxTries) {
          tries += 1;
          setTimeout(poll, 1500);
          return;
        }
        statusEl.textContent = t("checkoutOwnerTimeout");
      });
    };
    poll();
  }
  function barTownLabel(bar) {
    const town = townById(bar && bar.townId);
    if (!town) return "";
    return state.lang === "es" ? (town.nameEs || town.name) : town.name;
  }
  function featuredBarQuery(bar, q) {
    const hay = [bar.name, bar.nameEs, bar.address, barTownLabel(bar)].filter(Boolean).join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }
  function payEmailOk(value) {
    const e = String(value || "").trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  }
  function startFeaturedCheckout(barId, contact, payBtn, plan) {
    const name = String((contact && contact.name) || "").trim();
    const email = String((contact && contact.email) || "").trim();
    if (!name || name.replace(/[^\p{L}\p{N}]+/gu, "").length < 2) {
      toast(t("featuredPayNeedName"));
      return;
    }
    if (!email) { toast(t("featuredPayNeedEmail")); return; }
    if (!payEmailOk(email)) { toast(t("featuredPayBadEmail")); return; }
    const body = { plan: (plan === "loyalty" || plan === "featured" || plan === "allin") ? plan : "allin", barId: barId, ownerName: name, email: email };
    if (payBtn) payBtn.disabled = true;
    fetch("/api/checkout.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body)
    }).then((r) => r.json().then((d) => ({ r, d }))).then(({ r, d }) => {
      if (d && d.ok && d.url && /^https:\/\/checkout\.stripe\.com\//.test(d.url)) {
        location.href = d.url;
        return;
      }
      if (payBtn) payBtn.disabled = false;
      const err = d && d.error;
      toast(err === "bar_required" ? t("featuredPayNeedBar")
        : err === "already_claimed" ? t("featuredPayClaimed")
        : err === "name_required" ? t("featuredPayNeedName")
        : err === "email_required" ? t("featuredPayNeedEmail")
        : err === "bad_email" ? t("featuredPayBadEmail")
        : t("featuredPayError"));
    }).catch(() => {
      if (payBtn) payBtn.disabled = false;
      toast(t("featuredPayError"));
    });
  }
  function closeFeaturedPaySheet() {
    const modal = document.getElementById("featured-pay-modal");
    if (modal && modal.parentNode) modal.parentNode.innerHTML = "";
  }
  let claimedBarIds = {};
  function isBarClaimed(id) {
    return !!(id && claimedBarIds[id]);
  }
  function loadClaimedBars(plan) {
    const q = plan ? ("&plan=" + encodeURIComponent(plan)) : "";
    return fetch("/api/checkout.php?claimed=1" + q, {
      credentials: "same-origin",
      headers: { "Accept": "application/json" },
      cache: "no-store"
    }).then((r) => r.json()).then((d) => {
      const map = {};
      if (d && d.ok && Array.isArray(d.claimed)) d.claimed.forEach((id) => { if (id) map[id] = true; });
      claimedBarIds = map;
    }).catch(() => {});
  }
  function renderFeaturedBarResults(q, selectedId) {
    const list = document.getElementById("featured-bar-results");
    if (!list) return;
    const query = (q || "").trim().toLowerCase();
    let bars = listedBars().slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    if (query) bars = bars.filter((b) => featuredBarQuery(b, query));
    bars = bars.slice(0, 20);
    if (!bars.length) {
      list.innerHTML = `<li><p class="disclaimer">${t("featuredPayNoMatch")}</p></li>`;
      return;
    }
    list.innerHTML = bars.map((b) => {
      const town = barTownLabel(b);
      const claimed = isBarClaimed(b.id);
      const on = !claimed && b.id === selectedId ? " on" : "";
      const sel = !claimed && b.id === selectedId ? ` aria-selected="true"` : "";
      return `<li><button type="button" class="bar-pick${on}${claimed ? " is-claimed" : ""}" data-bar-id="${esc(b.id)}"${sel}${claimed ? " disabled aria-disabled=\"true\"" : ""}><span>${esc(b.name || b.id)}</span>${town ? `<span class="bar-pick-meta">${esc(town)}</span>` : ""}${claimed ? `<span class="bar-pick-claimed">${esc(t("alreadyClaimed"))}</span>` : ""}</button></li>`;
    }).join("");
  }
  function openFeaturedPaySheet(plan) {
    if (!paidListingsEnabled()) { toast(t("paidListingsSoon") || "Paid listings are not available yet."); return; }

    if (IOS_APP) return;
    plan = "allin"; // v92: All-in is the only paid plan; server maps old plans too
    const root = document.getElementById("modal-root");
    if (!root) return;
    const isLoyalty = plan === "loyalty";
    const isAllin = plan === "allin" || (!isLoyalty && plan !== "featured");
    root.innerHTML = `<div class="modal-backdrop" id="featured-pay-modal">
      <div class="modal feedback-sheet interest-sheet featured-pay-sheet" role="dialog" aria-modal="true" aria-labelledby="featured-pay-title">
        <div class="feedback-sheet-head">
          <h2 id="featured-pay-title">${t("featuredPayPickBar")}</h2>
          <button type="button" class="feedback-close" id="featured-pay-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="pay-total">${isAllin ? t("allinPayTotal") : (isLoyalty ? t("loyaltyPayTotal") : t("featuredPayTotal"))}</p>
        <form id="featured-pay-form">
          <label>${t("featuredPaySearch")}</label>
          <input type="search" id="featured-bar-search" maxlength="80" placeholder="${t("featuredPaySearchPh")}" autocomplete="off">
          <ul class="bar-pick-list" id="featured-bar-results"></ul>
          <p><button type="button" class="btn btn-ghost btn-sm" id="featured-bar-unlisted">${t("featuredPayNotListed")}</button></p>
          <label>${t("featuredPayOwnerName")}</label>
          <input type="text" id="featured-pay-name" required maxlength="80" autocomplete="name" autocapitalize="words">
          <label>${t("featuredPayEmail")}</label>
          <input type="email" id="featured-pay-email" required maxlength="120" autocomplete="email">
          <p class="disclaimer">${t("featuredPayConsent")}</p>
          ${isLoyalty ? "" : `<p class="disclaimer">${t(isAllin ? "allinOwnerLoginNote" : "featuredOwnerLoginNote")}</p>`}
          <input type="hidden" id="featured-bar-id" value="">
          <div class="form-actions">
            <button class="btn btn-sun btn-block" type="submit" id="featured-pay-continue">${isLoyalty ? t("loyaltyPayContinue") : (isAllin ? t("allinPay") : t("featuredPayContinue"))}</button>
          </div>
        </form>
      </div>
    </div>`;
    let selectedId = "";
    const search = document.getElementById("featured-bar-search");
    const hidden = document.getElementById("featured-bar-id");
    const form = document.getElementById("featured-pay-form");
    const close = () => closeFeaturedPaySheet();
    document.getElementById("featured-pay-close").addEventListener("click", close);
    document.getElementById("featured-pay-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "featured-pay-modal") close();
    });
    renderFeaturedBarResults("", selectedId);
    loadClaimedBars(isAllin ? "allin" : (isLoyalty ? "loyalty" : "featured")).then(() => renderFeaturedBarResults(search.value, selectedId));
    search.addEventListener("input", () => renderFeaturedBarResults(search.value, selectedId));
    document.getElementById("featured-bar-results").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-bar-id]");
      if (!btn || btn.disabled || btn.classList.contains("is-claimed")) return;
      ev.preventDefault();
      const id = btn.getAttribute("data-bar-id") || "";
      if (isBarClaimed(id)) { toast(t("featuredPayClaimed")); return; }
      selectedId = id;
      hidden.value = selectedId;
      renderFeaturedBarResults(search.value, selectedId);
    });
    document.getElementById("featured-bar-unlisted").addEventListener("click", () => {
      close();
      const listForm = document.getElementById("list-form");
      if (listForm && listForm.scrollIntoView) listForm.scrollIntoView({ behavior: "smooth", block: "start" });
      toast(t("featuredPayListFirst"));
    });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const barId = hidden.value || selectedId;
      if (!barId) { toast(t("featuredPayNeedBar")); return; }
      if (isBarClaimed(barId)) { toast(t("featuredPayClaimed")); return; }
      const name = (document.getElementById("featured-pay-name").value || "").trim();
      const email = (document.getElementById("featured-pay-email").value || "").trim();
      if (!name) { toast(t("featuredPayNeedName")); return; }
      if (!email) { toast(t("featuredPayNeedEmail")); return; }
      if (!payEmailOk(email)) { toast(t("featuredPayBadEmail")); return; }
      startFeaturedCheckout(barId, { name, email }, document.getElementById("featured-pay-continue"), plan);
    });
    if (search && search.focus) search.focus();
  }
  function closeFindBarSheet() {
    const modal = document.getElementById("find-bar-modal");
    if (modal) modal.remove();
  }
  function goToAddBarBasic() {
    closeFindBarSheet();
    const apply = () => {
      const form = document.getElementById("list-form");
      if (!form) return;
      const basic = form.querySelector("input[name=plan][value=basic]");
      if (basic) {
        basic.checked = true;
        basic.dispatchEvent(new Event("change", { bubbles: true }));
      }
      form.scrollIntoView({ behavior: "smooth", block: "start" });
      const name = form.querySelector("[name=bar-name]");
      if (name) name.focus();
    };
    if (parseRoute().path !== "list") {
      go("#/list");
      setTimeout(apply, 80);
    } else apply();
  }
  function openFindBarSheet() {
    if (!Array.isArray(state.cafes)) loadCafes().then(() => {
      const search = document.getElementById("find-bar-search");
      if (search) search.dispatchEvent(new Event("input"));
    });
    closeFindBarSheet();
    const root = document.createElement("div");
    root.innerHTML = `<div class="modal-backdrop" id="find-bar-modal">
      <div class="modal feedback-sheet interest-sheet" role="dialog" aria-modal="true" aria-labelledby="find-bar-title">
        <div class="feedback-sheet-head">
          <h2 id="find-bar-title">${t("listClaimSearch")}</h2>
          <button type="button" class="feedback-close" id="find-bar-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="disclaimer">${t("listClaimIntro")}</p>
        <label class="visually-hidden" for="find-bar-search">${t("listClaimSearch")}</label>
        <input type="search" id="find-bar-search" maxlength="80" placeholder="${t("listClaimSearch")}" autocomplete="off">
        <div id="find-bar-results"></div>
        <p><button type="button" class="btn btn-ghost btn-sm" id="find-bar-unlisted">${t("listBarNotListed")}</button></p>
      </div>
    </div>`;
    document.body.appendChild(root.firstElementChild);
    const search = document.getElementById("find-bar-search");
    const results = document.getElementById("find-bar-results");
    const paint = () => {
      const q = String((search && search.value) || "").trim();
      if (!q) { results.innerHTML = ""; return; }
      const hits = listClaimMatchBars(q).slice(0, 12);
      if (!hits.length) { results.innerHTML = `<p class="empty">${t("topSearchNone")}</p>`; return; }
      results.innerHTML = `<ul class="list-claim-results">${hits.map(({ bar }) => {
        const claimed = !!(bar.claimed || bar.featured);
        const town = barTownLabel(bar);
        const name = highlightMatch(bar.name, q);
        const meta = town ? `<span class="bar-pick-meta">${esc(town)}</span>` : "";
        if (claimed) {
          return `<li class="list-claim-row is-verified"><span class="list-claim-name">${name}</span>${meta}<span class="owner-verified-note">${esc(t("ownerVerifiedNote"))}</span></li>`;
        }
        return `<li><button type="button" class="list-claim-row" data-find-bar="${esc(bar.id)}"><span class="list-claim-name">${name}</span>${meta}</button></li>`;
      }).join("")}</ul>`;
      results.querySelectorAll("[data-find-bar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = barById(btn.getAttribute("data-find-bar"));
          if (found && !found.claimed && !found.featured) {
            closeFindBarSheet();
            openClaimBar(found);
          }
        });
      });
    };
    document.getElementById("find-bar-close").addEventListener("click", closeFindBarSheet);
    document.getElementById("find-bar-modal").addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "find-bar-modal") closeFindBarSheet();
    });
    document.getElementById("find-bar-unlisted").addEventListener("click", goToAddBarBasic);
    if (search) {
      search.addEventListener("input", paint);
      search.addEventListener("search", paint);
      search.focus();
    }
  }
  function bindFeaturedPay() {
    const featured = document.getElementById("featured-pay");
    const basicStart = document.getElementById("plan-basic-start");
    if (basicStart) basicStart.addEventListener("click", openFindBarSheet);
    if (featured) featured.addEventListener("click", () => openFeaturedPaySheet("featured"));
    const loyalty = document.getElementById("loyalty-pay");
    if (loyalty) loyalty.addEventListener("click", () => openFeaturedPaySheet("loyalty"));
    const allin = document.getElementById("allin-pay");
    if (allin) allin.addEventListener("click", () => openFeaturedPaySheet("allin"));
  }
  function bindInterestButtons() {
    document.querySelectorAll("[data-interest]").forEach((btn) => {
      btn.addEventListener("click", () => openInterestSheet(btn.getAttribute("data-interest")));
    });
  }
  function openInterestSheet(plan) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const planName = plan === "featured" ? t("planFeatured") : t("planLoyalty");
    const planPrice = plan === "featured" ? t("planPrice") : t("planLoyaltyPrice");
    const planLabel = planName + " — " + planPrice;
    root.innerHTML = `<div class="modal-backdrop" id="interest-modal">
      <div class="modal feedback-sheet interest-sheet" role="dialog" aria-modal="true" aria-labelledby="interest-title">
        <div class="feedback-sheet-head">
          <h2 id="interest-title">${t("interestTitle", { plan: planLabel })}</h2>
          <button type="button" class="feedback-close" id="interest-close" aria-label="${t("close")}">×</button>
        </div>
        <p class="feedback-hint">${t("interestHint")}</p>
        <form id="interest-form">
          <label class="hp-field">If you are human, leave this blank<input type="text" name="bot-field" tabindex="-1" autocomplete="off"></label>
          <input type="hidden" name="plan" value="${esc(plan)}">
          <label>${t("interestBar")}</label>
          <input type="text" name="bar-name" required maxlength="80">
          <label>${t("interestContact")}</label>
          <input type="text" name="contact-name" required maxlength="80">
          <p class="or-line">${t("interestEmailOrPhone")}</p>
          <label>${t("interestEmail")}</label>
          <input type="email" name="email" maxlength="120">
          <label>${t("interestPhone")}</label>
          <input type="text" name="phone" maxlength="40">
          <label>${t("interestMessage")}</label>
          <textarea name="message" maxlength="1000" rows="3" placeholder="${t("interestMessagePlaceholder")}"></textarea>
          <label class="toggle"><span>${esc(legalText("privacyRead"))} — <a href="#/privacy">${esc(legalText("privacyTitle"))}</a></span><input type="checkbox" name="privacy" required></label>
          <p class="disclaimer">${esc(legalText("contributeConfirm"))}</p>
          <div class="form-actions">
            <button class="btn btn-sun btn-block" type="submit">${t("interestSend")}</button>
          </div>
        </form>
        <div id="interest-thanks" class="interest-thanks" hidden>
          <h2>${t("interestThanksTitle")}</h2>
          <p>${t("interestThanksBody", { plan: planLabel })}</p>
        </div>
      </div>
    </div>`;
    const close = () => closeModal();
    root.querySelector("#interest-close").addEventListener("click", close);
    root.querySelector("#interest-modal").addEventListener("click", (e) => {
      if (e.target.id === "interest-modal") close();
    });
    const form = root.querySelector("#interest-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get("email") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      if (!email && !phone) { toast(t("interestNeedContact")); return; }
      if (!form.reportValidity()) return;
      const payload = {
        form: "plan-interest",
        "bot-field": String(fd.get("bot-field") || ""),
        plan: plan,
        "bar-name": String(fd.get("bar-name") || "").trim(),
        "contact-name": String(fd.get("contact-name") || "").trim(),
        email,
        phone,
        message: String(fd.get("message") || "").trim(),
        language: state.lang
      };
      const btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      postContact(payload).then(() => {
        form.hidden = true;
        const thanks = root.querySelector("#interest-thanks");
        if (thanks) thanks.hidden = false;
        const hint = root.querySelector(".feedback-hint");
        if (hint) hint.hidden = true;
        toast(t("interestThanksTitle"));
      }).catch((err) => {
        if (btn) btn.disabled = false;
        toast(contactErrorText(err));
      });
    });
    const first = form.querySelector("[name=bar-name]");
    if (first) first.focus();
  }

  function bindList() {
    const input = document.getElementById("list-claim-search");
    const clear = document.getElementById("list-claim-clear");
    const results = document.getElementById("list-claim-results");
    const paintClaim = () => {
      if (results) results.innerHTML = listClaimResultsHtml();
      if (clear) clear.hidden = !String(state.listClaimQ || "").trim();
      bindListClaimPicks();
    };
    const bindListClaimPicks = () => {
      document.querySelectorAll("[data-claim-bar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bar = barById(btn.getAttribute("data-claim-bar"));
          if (bar && !bar.claimed && !bar.featured) openClaimBar(bar);
        });
      });
    };
    if (input) {
      input.addEventListener("input", () => { state.listClaimQ = input.value; paintClaim(); });
      input.addEventListener("search", () => { state.listClaimQ = input.value; paintClaim(); });
    }
    if (clear) clear.addEventListener("click", () => {
      state.listClaimQ = "";
      if (input) { input.value = ""; input.focus(); }
      paintClaim();
    });
    bindListClaimPicks();
    const form = document.getElementById("list-form");
    if (!form) return;
    const rows = document.getElementById("price-rows");
    const addBtn = document.getElementById("add-price-row");
    const syncLoyaltyFields = () => {
      const box = document.getElementById("loyalty-fields");
      const basicWrap = document.getElementById("basic-loyalty-wrap");
      const plan = (form.querySelector("input[name=plan]:checked") || {}).value || "basic";
      const on = plan === "loyalty" || plan === "featured" || plan === "allin";
      if (box) {
        box.hidden = !on;
        const stamps = box.querySelector("[name=loyalty-stamps]");
        const reward = box.querySelector("[name=loyalty-reward]");
        if (stamps) { stamps.required = on; stamps.disabled = !on; }
        if (reward) { reward.required = on; reward.disabled = !on; }
        const small = box.querySelector("[name=loyalty-small-print]");
        if (small) small.disabled = !on;
      }
      if (basicWrap) basicWrap.hidden = on;
    };
    form.querySelectorAll("input[name=plan]").forEach((r) => r.addEventListener("change", syncLoyaltyFields));
    syncLoyaltyFields();
    bindPriceRows(rows, addBtn);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const websiteRaw = String(form.website && form.website.value || "").trim();
      const facebookRaw = String(form.facebook && form.facebook.value || "").trim();
      if ((websiteRaw && !plHttpsUrl(websiteRaw)) || (facebookRaw && !plFacebookUrl(facebookRaw))) {
        const box = document.getElementById("list-thanks") || form.querySelector(".disclaimer");
        toast(t("linkUrlNeed"));
        return;
      }
      const fd = new FormData(form);
      const tags = [...form.querySelectorAll("input[name=tag]:checked")].map((i) => i.value).join(", ");
      const days = [...form.querySelectorAll("input[name=hh-day]:checked")].map((i) => i.value).join(",");
      const street = String(fd.get("street") || "").trim();
      const town = String(fd.get("town") || "").trim();
      const postcode = String(fd.get("postcode") || "").trim();
      const address = [street, town, postcode].filter(Boolean).join(", ");
      const prices = [...form.querySelectorAll(".price-row")].map((row, i) => {
        const drink = String((row.querySelector("[name=row-drink]") || {}).value || "").trim();
        const price = String((row.querySelector("[name=row-price]") || {}).value || "").trim();
        const typ = String((row.querySelector("[name=row-type]") || {}).value || "").trim();
        const size = String((row.querySelector("[name=row-size]") || {}).value || "").trim();
        const hh = String((row.querySelector("[name=row-hh-price]") || {}).value || "").trim();
        if (!drink && !price && !hh) return null;
        return (i + 1) + ") " + typ + " | " + drink + " | " + size + " | $" + price + (hh ? " | happy-hour $" + hh : "");
      }).filter(Boolean).join("\n");
      const payload = {
        "form": "list-your-bar",
        "bot-field": String(fd.get("bot-field") || ""),
        "bar-name": String(fd.get("bar-name") || "").trim(),
        "street": street,
        "town": town,
        "postcode": postcode,
        "address": address,
        "contact-name": String(fd.get("contact-name") || "").trim(),
        "email": String(fd.get("email") || "").trim(),
        "phone": String(fd.get("phone") || "").trim(),
        "website": String(fd.get("website") || "").trim(),
        "facebook": String(fd.get("facebook") || "").trim(),
        "show-links": fd.get("show-links") ? "yes" : "no",
        "tags": tags,
        "hh-days": days,
        "hh-start": String(fd.get("hh-start") || ""),
        "hh-end": String(fd.get("hh-end") || ""),
        "hh-deal": String(fd.get("hh-deal") || "").trim(),
        "prices": prices,
        "plan": String(fd.get("plan") || "basic"),
        "loyalty-stamps": (String(fd.get("plan") || "basic") === "basic") ? "" : String(fd.get("loyalty-stamps") || "").trim(),
        "loyalty-reward": (String(fd.get("plan") || "basic") === "basic") ? "" : String(fd.get("loyalty-reward") || "").trim(),
        "loyalty-small-print": (String(fd.get("plan") || "basic") === "basic") ? "" : String(fd.get("loyalty-small-print") || "").trim(),
        "loyalty-interest": "",
        "marketing-opt-in": fd.get("marketing-opt-in") ? "yes" : "",
        "consent": fd.get("consent") ? "yes" : ""
      };
      const btn = form.querySelector("[type=submit]");
      if (btn) btn.disabled = true;
      postContact(payload).then(() => {
        form.hidden = true;
        const thanks = document.getElementById("list-thanks");
        if (thanks) thanks.hidden = false;
        toast(t("listThanksTitle"));
      }).catch((err) => {
        if (btn) btn.disabled = false;
        toast(contactErrorText(err));
      });
    });
  }
  function initMiniMap(bar) {
    const el = document.getElementById("bar-mini-map");
    if (!el || bar.lat == null) return;
    const start = () => {
      if (typeof L === "undefined") return;
      if (!document.getElementById("bar-mini-map")) return;
      if (el.clientHeight < 40) {
        state._miniTries = (state._miniTries || 0) + 1;
        if (state._miniTries < 16) { requestAnimationFrame(start); return; }
      }
      state._miniTries = 0;
      try {
        if (state.miniMap) { state.miniMap.remove(); state.miniMap = null; }
        const map = L.map(el, { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: false })
          .setView([bar.lat, bar.lng], 15);
        addOsmTiles(map);
        const p = (listPrice(bar) || {}).price;
        let icon;
        if (p) {
          const area = p.areaAverage;
          const label = (area ? "~" : "") + euro(p.price);
          icon = L.divIcon({
            className: "",
            html: `<div class="price-pin ${bar.featured ? "featured" : ""} ${area ? "area-avg" : ""}">${bar.featured ? "★ " : ""}${label}</div>`,
            iconSize: [72, 28],
            iconAnchor: [20, 28]
          });
        } else {
          icon = L.divIcon({
            className: "",
            html: `<div class="dot-pin ${bar.featured ? "featured" : ""}" aria-hidden="true"></div>`,
            iconSize: [14, 14],
            iconAnchor: [7, 7]
          });
        }
        L.marker([bar.lat, bar.lng], { icon }).addTo(map);
        state.miniMap = map;
        const fit = () => { if (state.miniMap === map) map.invalidateSize(); };
        requestAnimationFrame(fit);
        setTimeout(fit, 150);
        setTimeout(fit, 400);
      } catch (e) { console.error(e); }
    };
    ensureLeaflet().then(() => requestAnimationFrame(start));
  }

  /* CSP-safe: set dynamic CSS values through the CSSOM instead of style="" attributes. */
  function applyDynamicStyles(root) {
    (root || document).querySelectorAll("[data-needle-angle]").forEach((el) => {
      el.style.setProperty("--needle-angle", el.getAttribute("data-needle-angle") + "deg");
    });
  }

  function unbindHomeList() {
    unbindHomeImpressions();
    if (state._listObs) { try { state._listObs.disconnect(); } catch (e) { /* ignore */ } state._listObs = null; }
    if (state._listLoadTimer) { clearTimeout(state._listLoadTimer); state._listLoadTimer = null; }
    if (state._listScrollRoot && state._listScrollHandler) {
      try { state._listScrollRoot.removeEventListener("scroll", state._listScrollHandler); } catch (e) { /* ignore */ }
    }
    state._listScrollRoot = null;
    state._listScrollHandler = null;
    state._listLoading = false;
  }

  function finishHomeList(sentinel) {
    if (!sentinel || !sentinel.isConnected) return;
    const end = document.createElement("div");
    end.className = "list-end";
    end.setAttribute("role", "status");
    end.textContent = t("allBarsShown");
    sentinel.replaceWith(end);
  }

  function bindHomeList() {
    unbindHomeList();
    const sentinel = document.getElementById("list-sentinel");
    if (!sentinel) return;
    const root = pageScrollRoot();
    const LIST_LOAD_MS = 0; /* v91.5: was a deliberate 300 ms spinner delay */

    const loadMore = () => {
      if (state._listLoading) return;
      const list = state._homeList || [];
      if (state.listLimit >= list.length) {
        finishHomeList(sentinel);
        return;
      }
      state._listLoading = true;
      if (state._listObs) { try { state._listObs.disconnect(); } catch (e) { /* ignore */ } state._listObs = null; }
      /* Keep the spinner on screen even when the next chunk is instant. */
      state._listLoadTimer = setTimeout(() => {
        state._listLoadTimer = null;
        const prev = state.listLimit;
        state.listLimit = Math.min(list.length, prev + LIST_CHUNK);
        const add = list.slice(prev, state.listLimit);
        if (!add.length) {
          state._listLoading = false;
          finishHomeList(sentinel);
          return;
        }
        beginRenderCache();
        const maps = topRankMaps();
        sentinel.insertAdjacentHTML("beforebegin", add.map((b) => barCard(b, maps)).join(""));
        bindHomeImpressions();
        state._listLoading = false;
        if (state.listLimit >= list.length) finishHomeList(sentinel);
        else bindHomeList();
      }, LIST_LOAD_MS);
    };

    const nearViewport = () => {
      if (!sentinel.isConnected || state._listLoading) return false;
      const sRect = sentinel.getBoundingClientRect();
      const rRect = root ? root.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      /* Trigger a little before the loader reaches the fold, including a
         slightly larger margin so mobile overscroll still counts. */
      return sRect.top < rRect.bottom + 140;
    };

    const obs = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      loadMore();
    }, { root: root || null, rootMargin: "140px 0px 80px 0px", threshold: 0 });
    state._listObs = obs;
    obs.observe(sentinel);

    /* Fallback for mobile WebViews where a short sentinel can miss IO. */
    const onScroll = () => { if (nearViewport()) loadMore(); };
    const scrollEl = root || window;
    scrollEl.addEventListener("scroll", onScroll, { passive: true });
    state._listScrollRoot = scrollEl;
    state._listScrollHandler = onScroll;
    bindHomeImpressions();
    requestAnimationFrame(() => { if (nearViewport()) loadMore(); });
  }

  function render() {
    const route = parseRoute();
    const onFilterHome = route.path === "home" || route.path === "cafes" || !route.path;
    if (state.moreFiltersOpen && !onFilterHome) {
      closeMoreFiltersSheet({ skipRender: true, immediate: true, force: true });
    }
    /* v95.1d: the document is the phone scroller, so a new screen must start at the top.
       Soft refresh saves pageScrollTop() and restores it after render(). */
    pageScrollTop(0);
    if (route.path !== "home") {
      state._featuredHome = false;
      stopFeaturedRotate();
      stopFeaturedPickRotate();
      stopGaugeFlick();
    }
    beginRenderCache();
    unbindHomeList();
    syncFilterUrl();
    if (route.path === "town") {
      // deep link from the static town pages: /#/town/<id> opens Home filtered to that town
      if (state.data.towns.some((x) => x.id === route.id)) state.townId = route.id;
      go("#/");
      return;
    }
    const view = document.getElementById("view");
    applyBannerText();
    document.documentElement.lang = state.lang;
    if (route.path === "feedback") state.feedbackOpen = true;
    closeModal();
    if (state.map) { state.map.remove(); state.map = null; state.markers = []; state._markerByKey = null; state.locateMarker = null; }
    if (state.miniMap) { state.miniMap.remove(); state.miniMap = null; }
    const stampId = route.path === "stamp" ? route.id : (route.path === "loyalty-demo" && route.id === "stamp" ? LOYALTY_DEMO_ID : (route.path === "bar" && route.extra === "stamp" ? route.id : null));
    if (IOS_APP && (route.path === "list" || route.path === "terms" || route.path === "condiciones" || route.path === "loyalty-demo" || (route.path === "stamp" && route.id === LOYALTY_DEMO_ID) || route.path === "owner")) view.innerHTML = screenIosUnavailable();
    else if (route.path === "map") view.innerHTML = screenMap();
    else if (route.path === "bar" && route.extra === "happy") {
      const canon = barById(route.id);
      if (canon && canon.id !== route.id) { location.replace("#/bar/" + encodeURIComponent(canon.id) + "/happy"); return; }
      view.innerHTML = screenHappy(route.id);
    }
    else if (route.path === "loyalty-demo" || (route.path === "stamp" && route.id === LOYALTY_DEMO_ID)) view.innerHTML = screenLoyaltyDemo();
    else if (route.path === "bar") {
      const canon = barById(route.id);
      if (canon && canon.id !== route.id) {
        const extra = route.extra ? "/" + route.extra : "";
        location.replace("#/bar/" + encodeURIComponent(canon.id) + extra);
        return;
      }
      view.innerHTML = screenBar(route.id);
    }
    else if (route.path === "add") view.innerHTML = screenAdd(route.id);
    else if (route.path === "events" && route.id === "add") view.innerHTML = screenEventAdd(route.extra);
    else if (route.path === "events") { state.eventThanks = false; state.eventAskFeature = false; view.innerHTML = screenEvents(); }
    else if (route.path === "cafes") view.innerHTML = screenCafes();
    else if (route.path === "top") view.innerHTML = screenTop();
    else if (route.path === "nightout") view.innerHTML = screenNightOut();
    else if (route.path === "add-place") { view.innerHTML = screenAddPlace(); bindAddPlaceForm(); }
    else if (route.path === "list") view.innerHTML = screenList();
    else if (route.path === "privacy" || route.path === "privacidad") view.innerHTML = screenPrivacy();
    else if (route.path === "disclaimer" || route.path === "aviso-legal") view.innerHTML = screenLegal();
    else if (route.path === "terms" || route.path === "condiciones") view.innerHTML = screenTerms();
    else view.innerHTML = screenHome();
    applyDynamicStyles(view);
    bindCommon();
    bindFeedback();
    bindMyBar();
    bindContact();
    bindHomeSectionSwipe();
    bindMapTypeSeg();
    bindMapFiltersToggle();
    bindCoffeeGaugeSelect();
    document.querySelectorAll("[data-top-kind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.topKind = btn.getAttribute("data-top-kind") === "cafes" ? "cafes" : "bars";
        if (state.topKind === "cafes" && !Array.isArray(state.cafes)) loadCafes().then(() => { if (parseRoute().path === "top") render(); });
        render();
      });
    });
    if (state.feedbackOpen) openFeedbackSheet();
    if (state.contactOpen) {
      const btn = document.getElementById("open-contact");
      openContactSheet({
        barId: btn ? (btn.getAttribute("data-contact-bar") || "") : "",
        barName: btn ? (btn.getAttribute("data-contact-bar-name") || "") : ""
      });
    }
    if (journeyEnabled()) {
      const afterJourney = () => { if (window.PLJourney && parseRoute().path === route.path) PLJourney.afterRender(parseRoute()); };
      if (window.PLJourney) afterJourney();
      else loadJourney().then(afterJourney).catch(() => {});
    }
    if (route.path === "map") { initMap(); }
    if (route.path === "bar" && route.extra !== "happy") {
      bindBar();
      maybeOpenClaimFromRoute(route);
      bindBeenHere();
      bindBarGauge();
      bindFoodSuggest();
      fillBarEvents(route.id);
      const bar = barById(route.id);
      if (bar) initMiniMap(bar);
      bindLoyalty(stampId);
      if (route.extra === "still" && route.extra2) {
        const price = bar && pricesOf(bar).find((p) => p.id === route.extra2);
        if (bar && price) openPriceSheet(bar, price);
      } else if (route.extra === "still") {
        // v93.1 table-card QR: #/bar/<id>/still scrolls to the price card's "Still right?" check
        const card = document.getElementById("still-right");
        if (card) {
          card.classList.add("still-focus");
          const h = card.querySelector("h2");
          if (h && !card.querySelector(".still-hint")) h.insertAdjacentHTML("afterend", `<p class="still-hint">${esc(t("stillCheckHint"))}</p>`);
          requestAnimationFrame(() => card.scrollIntoView({ block: "start" }));
        }
      } else if (state.priceSheet && state.priceSheet.barId === route.id) {
        const price = bar && pricesOf(bar).find((p) => p.id === state.priceSheet.priceId);
        if (bar && price) openPriceSheet(bar, price);
      }
    }
    if (route.path === "bar" && route.extra === "happy") bindHappy();
    if (route.path === "add") bindAdd();
    if (route.path === "top") bindTop();
    if (route.path === "nightout") loadNightOut();
    if (route.path === "list" && !IOS_APP) {
      if (!Array.isArray(state.cafes)) loadCafes().then(() => { if (parseRoute().path === "list") render(); });
      bindList(); bindLoyalty(); bindInterestButtons(); bindFeaturedPay(); maybeCheckoutToast();
      if (route.id === "new") {
        const form = document.getElementById("list-form");
        if (form) requestAnimationFrame(() => form.scrollIntoView({ block: "start", behavior: "smooth" }));
      }
    }
    if (route.path === "events" && route.id === "add") { bindEventForm(); bindEventAsk(); }
    if (route.path === "events" && route.id !== "add") bindEventsList();
    if (!IOS_APP && (route.path === "loyalty-demo" || (route.path === "stamp" && route.id === LOYALTY_DEMO_ID))) bindLoyalty(stampId);
    if (route.path === "home" || !route.path) { bindLoyalty(); bindHomeList(); bindFeaturedRotate(); bindFeaturedPick(); bindGaugeFlick(); bindHomeSearch(); bindStayAt(); bindHomeRefresh(); fillNearEvents(); }
    trackSiteView();
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    const start = () => {
      let reloading = false;
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        try {
          if (sessionStorage.getItem("pinthawaii.swRefresh") === "1") {
            sessionStorage.removeItem("pinthawaii.swRefresh");
            reloading = true;
            location.reload();
            return;
          }
        } catch (err) { /* ignore */ }
        if (!hadController) return;
        if (sessionStorage.getItem("pinthawaii.swReloaded") === "v951b") return;
        sessionStorage.setItem("pinthawaii.swReloaded", "v951b");
        reloading = true;
        location.reload();
      });
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") requestIdleCallback(start, { timeout: 4000 });
    else setTimeout(start, 2000);
  }

  /* Shared counts arrive in the background: re-render quiet screens only, never
     while someone is typing or has a sheet open, and keep the scroll position. */
  PLStore.onChange((evt) => {
    if (evt && evt.type === "rejected" && evt.reason === "vote_limit") toast(t("voteLimit"));
    if (evt && evt.type === "rejected" && evt.reason === "prices_locked") toast(t("pricesLocked"));
    if (evt && evt.type === "rejected" && evt.reason === "own_price") toast(t("paOwnErr"));
    if (evt && evt.type === "rejected" && evt.reason === "already_acted") toast(t("paDoneErr"));
    if (evt && evt.type === "rejected" && evt.reason === "own_bar") toast(t("voteOwnBar"));
    if (evt && evt.type === "rejected" && evt.reason === "banned") toast(window.PLJourney ? PLJourney.L("suspH") : (state.lang === "es" ? "Tu cuenta está suspendida" : "Your account is suspended"));
    if (evt && evt.type === "rejected" && evt.reason === "price_daily_limit") toast(t("priceDailyLimit"));
    if (evt && evt.type === "v94" && parseRoute().path === "nightout" && window.PLNightOut && !document.getElementById("modal-root").children.length) { const a0 = document.activeElement; if (!(a0 && /^(INPUT|SELECT|TEXTAREA)$/.test(a0.tagName))) window.PLNightOut.refresh(); }
    if (evt && evt.type === "rejected" && (evt.reason === "vote_rate_limited" || evt.reason === "device_unverified")) toast(t("voteRateLimited"));
    if (evt && evt.type === "pending") toast(t(evt.action === "vote" ? "voteHeld" : evt.review === "out_of_range" ? "priceHeldReview" : "priceHeld"));
    if (!state.data) return;
    const r = parseRoute();
    const quiet = (r.path === "home" || r.path === "top" || r.path === "events" || (r.path === "bar" && !r.extra));
    if (!quiet || state.feedbackOpen || state.priceSheet || document.getElementById("modal-root").children.length || document.getElementById("fix-address-modal") || document.getElementById("claim-bar-modal") || document.getElementById("find-bar-modal")) return;
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
    if (r.path === "home" || !r.path) { softRefreshHome(); return; }
    const top = pageScrollTop();
    render();
    pageScrollTop(top);
  });

  deviceId();
  if (/^#\/(map|bar)\b/.test(location.hash || "")) ensureLeaflet();
  if (/^#\/map\b/.test(location.hash || "")) ensureSupercluster();
  /* v95.1: research notes in data.json still say "marked estimated" (data unchanged for the store apps);
     reword them for display only. */
  function scrubNoteText(v) {
    return String(v).replace(/Venue-posted, marked estimated\./g, "Venue-posted.")
      .replace(/Prices marked estimated (from [^.]*)\./g, "Prices $1.")
      .replace(/\s*(Prices )?[Mm]arked estimated\./g, "")
      .replace(/so they are marked estimated/g, "so they are shown as reported");
  }
  function scrubNotes(o, depth) {
    if (!o || typeof o !== "object" || depth > 6) return o;
    if (Array.isArray(o)) { o.forEach((x) => scrubNotes(x, depth + 1)); return o; }
    Object.keys(o).forEach((k) => { const v = o[k]; if (typeof v === "string") { if (/^(notes|deal|dealEs|note)$/.test(k) && /arked estimated/.test(v)) o[k] = scrubNoteText(v); } else if (v && typeof v === "object") scrubNotes(v, depth + 1); });
    return o;
  }
  const DATA_JSON = "data/data.json?v=974";
  fetch(DATA_JSON)
    .then((r) => r.json())
    .then((data) => {
      state.data = scrubNotes(data, 0);
      try { readFilterParams(); } catch (err) { /* ignore bad params */ }
      applyDefaultTownIfNeeded();
      validateFilters();
      maybeCountStandalone();
      maybeCountNativeAppVisit();
      render();
      maybeAutoAndroidInstall();
      registerSW();
      try {
        if (sessionStorage.getItem("pinthawaii.refreshToast") === "1") {
          sessionStorage.removeItem("pinthawaii.refreshToast");
          toast(t("refreshDone"));
        }
      } catch (err) { /* ignore */ }
    })
    .catch((err) => {
      document.getElementById("view").innerHTML = "<p class='empty'>Could not load data/data.json</p>";
      console.error(err);
    });

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("[data-stat][data-bar-id]");
    if (!a) return;
    const kind = a.getAttribute("data-stat");
    const id = a.getAttribute("data-bar-id");
    if (kind && id) trackBarStat(id, kind);
  });

})();
