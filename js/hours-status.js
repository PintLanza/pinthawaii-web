/* PintLanza — fill "Open now" / "Closed now" on static bar pages in Atlantic/Canary time. */
(function () {
  var DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  function canaryNow() {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Atlantic/Canary", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    var w = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[map.weekday];
    var mins = parseInt(map.hour, 10) * 60 + parseInt(map.minute, 10);
    return { idx: w, mins: mins };
  }
  function toMins(hhmm) {
    if (!hhmm || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm)) return null;
    return parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3, 2 + 3), 10);
  }
  function periodsOf(v) {
    if (v === "closed") return "closed";
    if (Array.isArray(v)) return v.filter(function (p) { return p && p.open; });
    if (v && Array.isArray(v.periods)) return v.periods.filter(function (p) { return p && p.open; });
    if (v && typeof v === "object" && v.open) return [v];
    return null;
  }
  function openNow(days) {
    if (!days) return null;
    var now = canaryNow();
    var known = false;
    for (var back = 0; back <= 1; back++) {
      var i = (now.idx - back + 7) % 7;
      var periods = periodsOf(days[DAYS[i]]);
      if (periods === "closed") { if (back === 0) known = true; continue; }
      if (!periods || !periods.length) continue;
      for (var p = 0; p < periods.length; p++) {
        var per = periods[p];
        var o = toMins(per.open);
        if (o == null) continue;
        if (!per.close) {
          if (back === 0 && now.mins >= o) return true;
          known = true;
          continue;
        }
        var c = toMins(per.close);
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
  function todayIdx() { return canaryNow().idx; }
  document.querySelectorAll("[data-hours-json]").forEach(function (el) {
    var days;
    try { days = JSON.parse(el.getAttribute("data-hours-json") || "null"); } catch (e) { return; }
    var status = el.querySelector(".hours-now");
    if (status) {
      var lang = (document.documentElement.lang || "en").toLowerCase();
      var on = openNow(days);
      if (on === true) { status.textContent = lang === "es" ? "Abierto ahora" : "Open now"; status.hidden = false; }
      else if (on === false) { status.textContent = lang === "es" ? "Cerrado ahora" : "Closed now"; status.hidden = false; }
    }
    var rows = el.querySelectorAll("tr[data-day]");
    var today = DAYS[todayIdx()];
    rows.forEach(function (tr) {
      if (tr.getAttribute("data-day") === today) tr.classList.add("is-today");
    });
  });
})();
