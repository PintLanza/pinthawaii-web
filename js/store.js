/* PintHawaii community store — votes, atmosphere tags, price updates and confirmations.
   Local-first: every action is applied to localStorage straight away (works offline),
   then sent to the shared endpoint /api/community.php through a small outbox.
   Shared counts from the server are merged in, so rankings and prices reflect everyone:
     shown = server count − what the server holds for this device + what this device holds now.
   Rules (mirrored on the server):
     - one vote per bar per device per day; each day's vote is kept for a rolling
       30 days, then drops out of scores and is purged. "This week" is the last 7 days;
       "all" is the last 30 days. A vote can be undone the same day, but a new or
       switched vote is allowed only once per bar per device per day.
     - one tap per atmosphere tag per bar per device (toggle)
     - no cap on how many price updates a visitor can send. Small changes go
       live for everyone; a change of 30% or more above the lowest, or 30% or
       more below the highest, applied price for that drink in the last 30 days
       is held for approval and is not shown until approved. Featured bars
       keep their price lock.
   Only a random device id is sent (the server stores it hashed). No GPS, no accounts. */
window.PLStore = (function () {
  /* v95.1: was a device id already here before this page load? (IndexedDB backup restore in journey951.js) */
  let HAD_DEVICE = false;
  try { HAD_DEVICE = /^[A-Za-z0-9_-]{8,80}$/.test(localStorage.getItem("pinthawaii.deviceId") || ""); } catch (e) { /* ignore */ }
  const API = "/api/community.php";
  const KEYS = {
    votes: "pinthawaii.votes",
    voteMine: "pinthawaii.voteMine",
    voteDay: "pinthawaii.voteDay",
    tags: "pinthawaii.tags",
    tagMine: "pinthawaii.tagMine",
    foodMine: "pinthawaii.foodMine",
    wheelMine: "pinthawaii.wheelMine",
    cardMine: "pinthawaii.cardMine",
    cardDay: "pinthawaii.cardDay",
    confirms: "pinthawaii.confirms",
    priceUpdates: "pinthawaii.priceUpdates",
    priceMine: "pinthawaii.priceMine",
    priceHeld: "pinthawaii.priceHeld",
    voteHist: "pinthawaii.voteHist",
    device: "pinthawaii.deviceId",
    deviceSig: "pinthawaii.deviceSig",
    server: "pinthawaii.server",
    outbox: "pinthawaii.outbox"
  };
  const TZ = "Pacific/Honolulu";
  const REFRESH_MS = 3 * 60 * 1000;
  const OUTBOX_MAX = 60;
  const OUTBOX_MAX_AGE_MS = 3 * 86400000;
  const TAGS = [
    { id: "lively", key: "atmLively" },
    { id: "quiet", key: "atmQuiet" },
    { id: "cosy", key: "atmCosy" },
    { id: "party", key: "atmParty" },
    { id: "family-friendly", key: "familyFriendly" },
    { id: "live-music", key: "liveMusic" },
    { id: "sports", key: "atmSports" },
    { id: "sea-view", key: "seaView" }
  ];
  const FOOD_TYPES = [
    { id: "snacks", key: "foodSnacks" },
    { id: "tapas", key: "foodTapas" },
    { id: "burgers", key: "foodBurgers" },
    { id: "pizza", key: "foodPizza" },
    { id: "irish-british", key: "foodIrishBritish" },
    { id: "full-breakfast", key: "foodFullBreakfast" },
    { id: "sunday-roast", key: "foodSundayRoast" },
    { id: "seafood", key: "foodSeafood" },
    { id: "canarian", key: "foodCanarian" },
    { id: "vegetarian", key: "foodVegetarian" }
  ];

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; }
    catch { return fallback; }
  }
  /* v91.5: revision stamp for read-only memo caches. Bumped on every save and
     whenever the shared server snapshot is replaced or patched (or another tab
     writes localStorage), so merged maps are rebuilt only after a real change. */
  let rev = 1;
  function bumpRev() { rev++; }
  function save(key, value) {
    rev++;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full / private mode */ }
  }
  try { window.addEventListener("storage", bumpRev); } catch (e) { /* ignore */ }
  const roCache = new Map();
  /* Read-only parsed value of a localStorage key, cached per revision. Never mutate the result. */
  function loadRO(key, fallback) {
    const hit = roCache.get(key);
    if (hit && hit.rev === rev) return hit.value;
    const value = load(key, fallback);
    roCache.set(key, { rev, value });
    return value;
  }

  let todayFmt = null;
  let todayMemo = { at: 0, value: "" };
  function todayStamp() {
    const now = Date.now();
    if (now - todayMemo.at < 1000 && todayMemo.value) return todayMemo.value;
    if (!todayFmt) todayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
    todayMemo = { at: now, value: todayFmt.format(new Date(now)) };
    return todayMemo.value;
  }
  function daySince(daysInclusive) {
    const [y, m, d] = todayStamp().split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - Math.max(0, daysInclusive - 1));
    return dt.toISOString().slice(0, 10);
  }
  function weekStart() { return daySince(7); }
  function since30() { return daySince(30); }

  /* ---------- device id (random, never linked to a person) ---------- */
  function deviceId() {
    let id = localStorage.getItem(KEYS.device);
    if (!id || !/^[A-Za-z0-9_-]{8,80}$/.test(id)) {
      let rnd = "";
      try {
        const a = new Uint8Array(16);
        crypto.getRandomValues(a);
        rnd = Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
      } catch (e) {
        rnd = Math.random().toString(36).slice(2) + Date.now().toString(36);
      }
      id = "pl_" + rnd;
      try { localStorage.setItem(KEYS.device, id); } catch (e) { /* ignore */ }
    }
    return id;
  }

  /* v92.3: server signature for this random id (proves the id was issued/seen by the server). */
  function deviceSig() {
    const v = load(KEYS.deviceSig, null);
    return v && v.id === deviceId() && typeof v.sig === "string" ? v.sig : "";
  }
  function keepSig(data) {
    if (data && typeof data.deviceSig === "string" && /^[a-f0-9]{32}$/.test(data.deviceSig) && data.deviceSig !== deviceSig()) {
      save(KEYS.deviceSig, { id: deviceId(), sig: data.deviceSig });
    }
  }
  function sigHeaders(h) { const sg = deviceSig(); if (sg) h["X-PL-Device-Sig"] = sg; return h; }

  /* ---------- shared server snapshot ---------- */
  let server = load(KEYS.server, null);
  const listeners = [];
  function onChange(fn) { if (typeof fn === "function") listeners.push(fn); }
  function emit(evt) { listeners.forEach((fn) => { try { fn(evt || {}); } catch (e) { console.error(e); } }); }
  function hasServer() { return !!(server && server.bars); }
  function sBar(barId) { return (hasServer() && server.bars[barId]) || null; }
  function sMine() { return (server && server.mine) || { votes: {}, tags: {}, voteDays: {} }; }
  function remoteBar(barId) { return typeof barId === "string" && /^[a-z0-9][a-z0-9-]{0,80}$/.test(barId) && !barId.startsWith("user-"); }

  function patchServer(resp) {
    if (!resp || !resp.barId) return;
    if (!server) server = { bars: {}, mine: { votes: {}, tags: {}, voteDays: {} } };
    if (!server.bars || Array.isArray(server.bars)) server.bars = {};
    const id = resp.barId;
    if (resp.bar) server.bars[id] = resp.bar; else delete server.bars[id];
    const mine = server.mine || (server.mine = { votes: {}, tags: {}, voteDays: {} });
    ["votes", "tags", "voteDays", "card", "cardDays"].forEach((k) => {
      if (!mine[k] || Array.isArray(mine[k])) mine[k] = {};
      const v = resp.mine && resp.mine[k] && resp.mine[k][id];
      if (v !== undefined) mine[k][id] = v; else delete mine[k][id];
    });
    if (resp.weekStart) server.weekStart = resp.weekStart;
    if (resp.flags) server.flags = resp.flags;
    bumpRev();
    save(KEYS.server, server);
  }

  let lastRefresh = 0;
  let refreshing = false;
  function refresh(force) {
    if (refreshing || typeof fetch !== "function") return Promise.resolve(false);
    if (!force && Date.now() - lastRefresh < 30000) return Promise.resolve(false);
    if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.resolve(false);
    refreshing = true;
    lastRefresh = Date.now();
    return fetch(API, { headers: sigHeaders({ "X-PL-Device": deviceId(), "Accept": "application/json" }), cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.ok || !data.bars) return false;
        keepSig(data);
        const before = server ? JSON.stringify([server.bars, server.mine, server.weekStart, server.flags, server.listings]) : "";
        bumpRev();
        server = { bars: Array.isArray(data.bars) ? {} : data.bars, mine: data.mine || {}, day: data.day, weekStart: data.weekStart, flags: data.flags || {}, listings: Array.isArray(data.listings) ? data.listings : [], fetchedAt: Date.now() };
        save(KEYS.server, server);
        if (JSON.stringify([server.bars, server.mine, server.weekStart, server.flags, server.listings]) !== before) emit({ type: "refresh" });
        return true;
      })
      .catch(() => false)
      .finally(() => { refreshing = false; });
  }

  /* ---------- outbox (offline-safe writes) ---------- */
  let flushing = false;
  let retryTimer = null;
  function outbox() { return load(KEYS.outbox, []); }
  function enqueueRemote(kind, payload) {
    if (!payload || !remoteBar(payload.barId)) return; // bars added on this device only stay local
    const body = Object.assign({ action: kind }, payload);
    const list = outbox().filter((x) => Date.now() - (x.ts || 0) < OUTBOX_MAX_AGE_MS);
    list.push({ ts: Date.now(), body });
    save(KEYS.outbox, list.slice(-OUTBOX_MAX));
    flush();
  }
  function scheduleRetry() {
    if (retryTimer) return;
    retryTimer = setTimeout(() => { retryTimer = null; flush(); }, 60000);
  }
  function flush() {
    if (flushing || typeof fetch !== "function") return;
    const list = outbox();
    if (!list.length) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) { scheduleRetry(); return; }
    flushing = true;
    const item = list[0];
    const done = (drop) => {
      flushing = false;
      if (drop) save(KEYS.outbox, outbox().slice(1));
    };
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(Object.assign({ device: deviceId(), deviceSig: deviceSig() || undefined }, item.body)),
      credentials: "same-origin"
    }).then((r) => r.json().catch(() => null).then((data) => ({ status: r.status, data })))
      .then(({ status, data }) => {
        keepSig(data);
        if (status === 200 && data && data.ok) {
          done(true);
          if (item.body.action === "price" && data.pending) holdPrice(item.body);
          if (item.body.action === "price" && !data.pending && !data.ignored && !data.asConfirm) notePriced(item.body, data);
          if (data.pioneer === "pending" || data.pioneerConfirmed) setTimeout(() => fetchMe(true), 400);
          patchServer(data);
          emit({ type: data.pending ? "pending" : "saved", action: item.body.action, barId: item.body.barId, pending: !!data.pending, review: data.review || null });
          if (["price", "confirm", "vote"].indexOf(item.body.action) >= 0 && window.PLJourney && typeof PLJourney.pointsTouched === "function") {
            try { PLJourney.pointsTouched(); } catch (e) { /* ignore */ }
          }
          flush();
        } else if (status === 409 && data) {
          done(true);
          patchServer(data);
          if (data.error === "vote_limit") {
            if (item.body.action === "card") refresh(true);
            else reconcileVote(item.body.barId);
          }
          if (data.error === "vote_rate_limited" || data.error === "device_unverified" || data.error === "voting_paused") {
            if (item.body.action === "card") refresh(true);
            else reconcileVote(item.body.barId, true);
          }
          if (data.error === "prices_locked") revertLockedPrice(item.body);
          if (data.error === "price_daily_limit") revertLockedPrice(item.body); // v94: one price submission per bar per day
          if (item.body.action === "price" && (data.error === "own_price" || data.error === "already_acted")) revertLockedPrice(item.body); // v95.1
          emit({ type: "rejected", reason: data.error, barId: item.body.barId });
          flush();
        } else if (status === 403 && data && data.error === "banned") { // v95.1: suspended device (browsing still works)
          done(true);
          if (item.body.action === "vote") reconcileVote(item.body.barId, true);
          if (item.body.action === "price") revertLockedPrice(item.body);
          emit({ type: "rejected", reason: "banned", barId: item.body.barId, until: data.until || null });
          flush();
        } else if (status === 429 || status >= 500 || !data) {
          done(false);
          scheduleRetry();
        } else {
          done(true); // 400/403/413/422: invalid, never retry
          flush();
        }
      })
      .catch(() => { done(false); scheduleRetry(); });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("online", () => { flush(); refresh(true); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { flush(); refresh(); } });
    setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
  }

  /* ---------- votes (daily, 30-day rolling window) ---------- */
  function pruneHist(h) {
    const cut = since30();
    let changed = false;
    Object.keys(h || {}).forEach((barId) => {
      Object.keys(h[barId] || {}).forEach((day) => {
        if (day < cut) { delete h[barId][day]; changed = true; }
      });
      if (!Object.keys(h[barId] || {}).length) { delete h[barId]; changed = true; }
    });
    if (changed) save(KEYS.voteHist, h);
    return h;
  }
  function voteHist() {
    let h = load(KEYS.voteHist, null);
    if (h) return pruneHist(h);
    h = {};
    migrateVoteMine();
    const mine = load(KEYS.voteMine, {});
    Object.keys(mine).forEach((barId) => {
      const rec = mine[barId];
      if (rec && rec.dir && rec.at) {
        if (!h[barId]) h[barId] = {};
        h[barId][rec.at] = rec.dir;
      }
    });
    const log = load("pinthawaii.voteLog", {});
    Object.keys(log).forEach((key) => {
      const i = key.lastIndexOf("|");
      if (i < 0) return;
      const barId = key.slice(0, i);
      const day = key.slice(i + 1);
      if (!h[barId]) h[barId] = {};
      if (!h[barId][day]) h[barId][day] = log[key];
    });
    save(KEYS.voteHist, h);
    return pruneHist(h);
  }
  function histCounts(barId, bucket) {
    const cut = bucket === "week" ? weekStart() : since30();
    let up = 0, down = 0;
    const days = (voteHist()[barId]) || {};
    Object.keys(days).forEach((day) => {
      if (day >= cut) {
        if (days[day] === "up") up += 1;
        else if (days[day] === "down") down += 1;
      }
    });
    return pack({ x: { up, down } }, "x");
  }

  function votesNormalized() {
    const v = load(KEYS.votes, { all: {}, week: {}, weekStart: weekStart() });
    if (!v.all) v.all = {};
    if (!v.week) v.week = {};
    if (v.weekStart !== weekStart()) {
      v.week = {};
      v.weekStart = weekStart();
      save(KEYS.votes, v);
    }
    return v;
  }

  function migrateVoteMine() {
    if (localStorage.getItem(KEYS.voteMine) != null) return;
    const log = load("pinthawaii.voteLog", {});
    const next = {};
    Object.keys(log).forEach((key) => {
      const i = key.lastIndexOf("|");
      if (i < 0) return;
      const barId = key.slice(0, i);
      const day = key.slice(i + 1);
      if (!next[barId] || day > next[barId].at) {
        next[barId] = { dir: log[key], at: day, weekStart: "" };
      }
    });
    save(KEYS.voteMine, next);
  }

  function pack(map, barId) {
    const p = (map && map[barId]) || {};
    const up = Math.max(0, p.up || 0);
    const down = Math.max(0, p.down || 0);
    return { up, down, score: up - down, total: up + down };
  }
  function inc(map, barId, dir, by) {
    map[barId] = map[barId] || { up: 0, down: 0 };
    map[barId][dir] = Math.max(0, (map[barId][dir] || 0) + by);
  }
  function isTodayVote(rec) {
    return !!(rec && rec.dir && rec.at === todayStamp());
  }

  function counts(barId, bucket) {
    if (!hasServer()) return histCounts(barId, bucket);
    const week = bucket === "week";
    const b = sBar(barId);
    const base = b && b.votes ? (week ? b.votes.week : b.votes.all) : null;
    let up = (base && base.up) || 0;
    let down = (base && base.down) || 0;
    const sm = (sMine().votes || {})[barId];
    if (isTodayVote(sm) && (!week || sm.week)) { if (sm.dir === "up") up -= 1; else if (sm.dir === "down") down -= 1; }
    const lm = load(KEYS.voteMine, {})[barId];
    if (isTodayVote(lm) && (!week || lm.at >= weekStart())) { if (lm.dir === "up") up += 1; else if (lm.dir === "down") down += 1; }
    return pack({ x: { up, down } }, "x");
  }
  function myVote(barId) {
    migrateVoteMine();
    voteHist();
    const mine = load(KEYS.voteMine, {})[barId];
    return isTodayVote(mine) ? mine.dir : null;
  }
  function lastVoteSetDay(barId) {
    const days = load(KEYS.voteDay, {});
    const mine = load(KEYS.voteMine, {})[barId];
    const s = (sMine().voteDays || {})[barId];
    return [days[barId], mine && mine.at, s].filter(Boolean).sort().pop() || null;
  }
  function canVote(barId, dir) {
    const cur = myVote(barId);
    if (cur === dir) return true; // tapping the same direction undoes today's vote
    return lastVoteSetDay(barId) !== todayStamp();
  }
  function writeTodayHist(barId, dir) {
    const h = voteHist();
    if (!h[barId]) h[barId] = {};
    if (dir) h[barId][todayStamp()] = dir;
    else delete h[barId][todayStamp()];
    if (!Object.keys(h[barId]).length) delete h[barId];
    save(KEYS.voteHist, h);
  }
  /* Server refused a vote (already voted today on another device state): mirror the server. */
  function reconcileVote(barId, keepDay) {
    const mine = load(KEYS.voteMine, {});
    const s = (sMine().votes || {})[barId];
    if (isTodayVote(s)) {
      mine[barId] = { dir: s.dir, at: s.at, weekStart: weekStart() };
      writeTodayHist(barId, s.dir);
    } else {
      delete mine[barId];
      writeTodayHist(barId, null);
    }
    if (!keepDay) { const days = load(KEYS.voteDay, {}); days[barId] = todayStamp(); save(KEYS.voteDay, days); }
    save(KEYS.voteMine, mine);
  }

  function vote(barId, dir) {
    if (dir !== "up" && dir !== "down") return counts(barId, "all");
    migrateVoteMine();
    if (!canVote(barId, dir)) return Object.assign(counts(barId, "all"), { limited: true });
    const mine = load(KEYS.voteMine, {});
    const prev = isTodayVote(mine[barId]) ? mine[barId] : null;

    if (prev && prev.dir === dir) {
      delete mine[barId];
      writeTodayHist(barId, null);
      enqueueRemote("vote", { barId, dir: null });
    } else {
      mine[barId] = { dir, at: todayStamp(), weekStart: weekStart() };
      writeTodayHist(barId, dir);
      const days = load(KEYS.voteDay, {}); days[barId] = todayStamp(); save(KEYS.voteDay, days);
      enqueueRemote("vote", { barId, dir });
    }
    save(KEYS.voteMine, mine);
    return counts(barId, "all");
  }

  /* ---------- atmosphere tags ---------- */
  function tagCounts(barId) {
    const out = {};
    if (!hasServer()) {
      const row = load(KEYS.tags, {})[barId] || {};
      TAGS.forEach((tg) => { out[tg.id] = Math.max(0, row[tg.id] || 0); });
      return out;
    }
    const b = sBar(barId);
    const base = (b && b.tags) || {};
    const sm = ((sMine().tags || {})[barId]) || [];
    const lm = myTags(barId);
    TAGS.forEach((tg) => {
      out[tg.id] = Math.max(0, (base[tg.id] || 0) - (sm.indexOf(tg.id) >= 0 ? 1 : 0) + (lm[tg.id] ? 1 : 0));
    });
    return out;
  }
  function myTags(barId) {
    const mine = load(KEYS.tagMine, {});
    return Object.assign({}, mine[barId] || {});
  }
  function tag(barId, tagId) {
    if (!TAGS.some((tg) => tg.id === tagId)) return { counts: tagCounts(barId), mine: myTags(barId) };
    const all = load(KEYS.tags, {});
    const mineAll = load(KEYS.tagMine, {});
    const row = all[barId] || {};
    const mine = Object.assign({}, mineAll[barId] || {});
    if (mine[tagId]) {
      row[tagId] = Math.max(0, (row[tagId] || 0) - 1);
      delete mine[tagId];
      enqueueRemote("tag", { barId, tag: tagId, on: false });
    } else {
      row[tagId] = (row[tagId] || 0) + 1;
      mine[tagId] = true;
      enqueueRemote("tag", { barId, tag: tagId, on: true });
    }
    all[barId] = row;
    mineAll[barId] = mine;
    save(KEYS.tags, all);
    save(KEYS.tagMine, mineAll);
    return { counts: tagCounts(barId), mine };
  }
  function topTags(barId, n) {
    const countsMap = tagCounts(barId);
    return TAGS
      .map((tg) => ({ id: tg.id, key: tg.key, count: countsMap[tg.id] || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
      .slice(0, n == null ? 3 : n);
  }
  function hasTag(barId, tagId) {
    return (tagCounts(barId)[tagId] || 0) > 0;
  }
  function ranked(bucket, townId, bars) {
    const list = (bars || []).map((bar) => {
      const c = counts(bar.id, bucket);
      return { bar, up: c.up, down: c.down, score: c.score, total: c.total };
    }).filter((x) => x.total > 0);
    if (townId && townId !== "all") {
      return list.filter((x) => {
        if (townId === "other") return false;
        return x.bar.townId === townId;
      }).sort((a, b) => b.score - a.score || b.total - a.total || a.bar.name.localeCompare(b.bar.name));
    }
    return list.sort((a, b) => b.score - a.score || b.total - a.total || a.bar.name.localeCompare(b.bar.name));
  }
  function tagKey(id) {
    const row = TAGS.find((tg) => tg.id === id);
    return row ? row.key : id;
  }

  /* ---------- v92 wheelchair reports (one yes/no per bar per device; sourced data always wins in the app) ---------- */
  function myWheelchair(barId) {
    const v = (loadRO(KEYS.wheelMine, {}) || {})[barId];
    return v === "yes" || v === "no" ? v : null;
  }
  function wheelchairCounts(barId) {
    const b = hasServer() ? sBar(barId) : null;
    const base = (b && b.wheelchair) || {};
    const sm = ((sMine().wheelchair || {})[barId]) || null;
    const lm = myWheelchair(barId);
    const out = { yes: Number(base.yes) || 0, no: Number(base.no) || 0 };
    if (sm === "yes" || sm === "no") out[sm] = Math.max(0, out[sm] - 1);
    if (lm) out[lm] += 1;
    return out;
  }
  /* Reported by visitors: at least 3 answers and 70% or more say yes. */
  function wheelchairReported(barId) {
    const c = wheelchairCounts(barId);
    const total = c.yes + c.no;
    return total >= 3 && c.yes / total >= 0.7;
  }
  function setWheelchair(barId, vote) {
    const all = load(KEYS.wheelMine, {});
    const next = (vote === "yes" || vote === "no") && all[barId] !== vote ? vote : null;
    if (next) all[barId] = next; else delete all[barId];
    save(KEYS.wheelMine, all);
    enqueueRemote("wheelchair", { barId, vote: next });
    return { mine: next, counts: wheelchairCounts(barId) };
  }

  /* ---------- v968 accepts-card / cash-only (one vote per venue per device per day; no counts in the UI) ---------- */
  function paymentOf(barId) {
    const f = barFlags(barId) || {};
    if (f.acceptsCard === "yes") return { status: "card", source: "owner", date: "", mine: myCard(barId) };
    if (f.acceptsCard === "no") return { status: "cash", source: "owner", date: "", mine: myCard(barId) };
    const b = hasServer() ? sBar(barId) : null;
    const pay = (b && b.payment) || null;
    let status = "";
    let source = "";
    let date = "";
    if (pay && pay.card) { status = "card"; source = pay.source || "visitors"; date = pay.date || ""; }
    else if (pay && pay.cash_only) { status = "cash"; source = pay.source || "visitors"; date = pay.date || ""; }
    return { status, source, date, mine: myCard(barId) };
  }
  function myCard(barId) {
    const local = (loadRO(KEYS.cardMine, {}) || {})[barId];
    if (local === "yes" || local === "no") return local;
    const v = ((sMine().card || {})[barId]) || null;
    return v === "yes" || v === "no" ? v : "";
  }
  function canCardVote(barId) {
    const today = (server && server.day) || todayStamp();
    const localDay = (loadRO(KEYS.cardDay, {}) || {})[barId];
    if (localDay && localDay === today) return false;
    const day = (sMine().cardDays || {})[barId];
    if (day && day === today) return false;
    return true;
  }
  function setCardVote(barId, vote) {
    const next = (vote === "yes" || vote === "no") ? vote : null;
    const localMine = load(KEYS.cardMine, {});
    const localDays = load(KEYS.cardDay, {});
    const cur = localMine[barId] || ((sMine().card || {})[barId]) || null;
    if (next && cur === next) return paymentOf(barId);
    const today = (server && server.day) || todayStamp();
    if (cur && cur !== next && (localDays[barId] === today || (sMine().cardDays || {})[barId] === today)) {
      return Object.assign(paymentOf(barId), { limited: true });
    }
    if (next) {
      localMine[barId] = next;
      localDays[barId] = today;
    } else {
      delete localMine[barId];
      delete localDays[barId];
    }
    save(KEYS.cardMine, localMine);
    save(KEYS.cardDay, localDays);
    if (server) {
      const mine = server.mine || (server.mine = { votes: {}, tags: {}, voteDays: {}, card: {}, cardDays: {} });
      if (!mine.card || Array.isArray(mine.card)) mine.card = {};
      if (!mine.cardDays || Array.isArray(mine.cardDays)) mine.cardDays = {};
      if (next) { mine.card[barId] = next; mine.cardDays[barId] = today; }
      else { delete mine.card[barId]; delete mine.cardDays[barId]; }
      save(KEYS.server, server);
    }
    enqueueRemote("card", { barId, vote: next });
    emit({ type: "saved", action: "card", barId });
    return paymentOf(barId);
  }

  /* ---------- food suggestions (visitor confirms serves-food + types; official flags win) ---------- */
  function foodTypeCounts(barId) {
    const out = {};
    FOOD_TYPES.forEach((ft) => { out[ft.id] = 0; });
    const b = hasServer() ? sBar(barId) : null;
    const base = (b && b.food && b.food.types) || {};
    const sm = ((sMine().food || {})[barId]) || [];
    const lm = myFood(barId);
    FOOD_TYPES.forEach((ft) => {
      const serverHas = Array.isArray(sm) ? sm.indexOf(ft.id) >= 0 : false;
      const localHas = !!lm[ft.id];
      out[ft.id] = Math.max(0, (base[ft.id] || 0) - (serverHas ? 1 : 0) + (localHas ? 1 : 0));
    });
    if (!hasServer()) {
      // offline: local mine only (no shared counts until sync)
      FOOD_TYPES.forEach((ft) => { out[ft.id] = lm[ft.id] ? 1 : 0; });
    }
    return out;
  }
  function myFood(barId) {
    const mine = load(KEYS.foodMine, {});
    const row = mine[barId];
    if (Array.isArray(row)) {
      const o = {};
      row.forEach((id) => { o[id] = true; });
      return o;
    }
    return Object.assign({}, row || {});
  }
  function suggestFood(barId, typeIds) {
    const allow = {};
    FOOD_TYPES.forEach((ft) => { allow[ft.id] = true; });
    const types = [];
    (typeIds || []).forEach((id) => {
      if (allow[id] && types.indexOf(id) < 0) types.push(id);
    });
    if (!types.length) return { counts: foodTypeCounts(barId), mine: myFood(barId), error: "need_type" };
    const mineAll = load(KEYS.foodMine, {});
    const mine = {};
    types.forEach((id) => { mine[id] = true; });
    mineAll[barId] = mine;
    save(KEYS.foodMine, mineAll);
    enqueueRemote("food", { barId, types });
    return { counts: foodTypeCounts(barId), mine };
  }

  /* ---------- prices (always estimated; user updates labelled user-reported) ---------- */
  function drinkKey(barId, p) {
    const drink = (p && p.drink) || "";
    const type = (p && p.drinkType) || "";
    const size = (p && p.size) || "";
    const hh = p && p.happyHour ? "hh" : "reg";
    const slot = p && p.happyHour && /^\d{2}:\d{2}$/.test(p.hhStart || "") ? p.hhStart : "";
    return slot ? [barId, type, drink, size, hh, slot].join("|") : [barId, type, drink, size, hh].join("|");
  }
  function maxDay() {
    let best = null;
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (v && (best === null || v > best)) best = v;
    }
    return best;
  }
  /* Local confirmations merged with everyone's (latest date wins).
     v91.5: memoised per store revision (was rebuilt on every isFaded() call,
     ~1.4 s of main thread per home render on v91). Treat the result as read-only. */
  let confirmsMemo = null;
  function confirmsMap() {
    if (confirmsMemo && confirmsMemo.rev === rev && confirmsMemo.server === server) return confirmsMemo.value;
    const out = Object.assign({}, load(KEYS.confirms, {}));
    if (hasServer()) {
      Object.keys(server.bars).forEach((barId) => {
        const c = server.bars[barId].confirms || {};
        Object.keys(c).forEach((k) => { out[k] = maxDay(out[k], c[k]); });
      });
    }
    confirmsMemo = { rev, server, value: out };
    return out;
  }
  function revision() { return rev; }
  function priceUpdates() { return load(KEYS.priceUpdates, {}); }
  function priceMine() { return load(KEYS.priceMine, {}); }
  function canUpdatePrice(barId, key) {
    return !isLocked(barId);
  }
  function markPriceMine(key) {
    const mine = priceMine();
    mine[key] = { at: todayStamp() };
    save(KEYS.priceMine, mine);
  }
  function priceHeld() { return load(KEYS.priceHeld, {}); }
  function holdPrice(body) {
    if (!body) return;
    const key = body.drinkKey || drinkKey(body.barId, body);
    const held = priceHeld();
    held[key] = { at: todayStamp(), barId: body.barId, price: body.price };
    save(KEYS.priceHeld, held);
    const updates = priceUpdates();
    if (updates[body.barId]) {
      delete updates[body.barId][key];
      if (body.priceId) delete updates[body.barId][body.priceId];
      save(KEYS.priceUpdates, updates);
    }
  }
  function applyPrice(barId, p) {
    if (!p) return p;
    const key = drinkKey(barId, p);
    const updates = loadRO(KEYS.priceUpdates, {});
    let local = ((updates[barId] || {})[key]) || (p.id && (updates[barId] || {})[p.id]) || null;
    const held = loadRO(KEYS.priceHeld, {})[key];
    if (held && local && Number(local.price) === Number(held.price)) local = null;
    const b = sBar(barId);
    const shared = b && b.prices ? b.prices[key] : null;
    if (isLocked(barId) && local && !(local.source === "venue" || (local.source && local.source.type === "venue"))) local = null;
    let row = local;
    if (shared && (!row || (shared.updatedAt || "") > (row.updatedAt || "") || shared.source === "venue")) row = shared;
    let out = p;
    if (row && row.price != null) {
      const venue = row === shared ? shared.source === "venue" : !!(row.source === "venue" || (row.source && row.source.type === "venue"));
      out = Object.assign({}, p, {
        price: Number(row.price),
        updatedAt: row.updatedAt || p.updatedAt,
        status: venue ? "confirmed" : "estimated",
        source: venue ? { type: "venue", accessed: row.updatedAt || todayStamp() } : { type: "user", accessed: row.updatedAt || todayStamp() },
        userReported: !venue,
        reports: row === shared ? shared.reports : undefined
      });
    }
    const conf = confirmsMap();
    const confAt = maxDay(p.id && conf[p.id], conf[key]);
    if (confAt && confAt >= (out.updatedAt || "")) out = Object.assign({}, out, { updatedAt: confAt, confirmedAt: confAt });
    return out;
  }
  function shortHash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  /* Drinks other people added to a bar (not in the seeded menu). The app skips any
     whose drinkKey it already shows. Always estimated + user-reported. */
  function sharedExtraPrices(barId) {
    const b = sBar(barId);
    if (!b || !b.prices) return [];
    return Object.keys(b.prices).filter((k) => !b.prices[k].priceId).map((k) => {
      const r = b.prices[k];
      return {
        id: "s-" + shortHash(k),
        barId,
        drinkType: r.drinkType,
        drink: r.drink,
        size: r.size,
        price: Number(r.price),
        currency: "EUR",
        happyHour: !!r.happyHour,
        hhStart: r.hhStart || undefined,
        status: r.source === "venue" ? "confirmed" : "estimated",
        source: { type: r.source === "venue" ? "venue" : "user", accessed: r.updatedAt },
        updatedAt: r.updatedAt,
        userReported: r.source !== "venue",
        reports: r.reports
      };
    });
  }
  function remoteDrink(key, meta) {
    const parts = String(key).split("|");
    const m = meta || {};
    const id = m.priceId && !/^(u|s)-/.test(m.priceId) ? m.priceId : null;
    const last = parts[parts.length - 1] || "";
    const slotted = /^\d{2}:\d{2}$/.test(last) && parts[parts.length - 2] === "hh";
    const hhFlag = slotted || last === "hh";
    const sizeIdx = slotted ? parts.length - 3 : parts.length - 2;
    const hhStart = m.hhStart || (slotted ? last : "");
    const out = {
      priceId: id,
      drinkType: m.drinkType || parts[1] || "",
      drink: m.drink || parts.slice(2, sizeIdx).join("|") || "",
      size: m.size || parts[sizeIdx] || "",
      happyHour: m.happyHour != null ? !!m.happyHour : hhFlag
    };
    if (out.happyHour && /^\d{2}:\d{2}$/.test(hhStart)) out.hhStart = hhStart;
    return out;
  }
  function confirm(barId, key, meta) {
    const conf = load(KEYS.confirms, {});
    const today = todayStamp();
    if (meta && meta.priceId) conf[meta.priceId] = today;
    conf[key] = today;
    save(KEYS.confirms, conf);
    markPriceMine(key);
    enqueueRemote("confirm", Object.assign({ barId }, remoteDrink(key, meta)));
    return { ok: true, at: today };
  }
  function revertLockedPrice(body) {
    if (!body || !body.barId) return;
    const key = body.drinkKey || drinkKey(body.barId, body);
    const updates = priceUpdates();
    if (updates[body.barId]) {
      delete updates[body.barId][key];
      if (body.priceId) delete updates[body.barId][body.priceId];
      save(KEYS.priceUpdates, updates);
    }
  }
  /* ---------- v94: this device's accepted prices + Pioneer status (badges; device only) ---------- */
  const V94 = { priced: "pinthawaii.v94.priced", me: "pinthawaii.v94.me" };
  function notePriced(body, data) {
    const log = load(V94.priced, []);
    log.push({ b: body.barId, d: todayStamp(), e: data && data.event === "first_price" ? "f" : "u" });
    save(V94.priced, log.slice(-500));
    emit({ type: "v94" });
  }
  function myStats() {
    const log = loadRO(V94.priced, []);
    const me = loadRO(V94.me, null) || {};
    const pio = Array.isArray(me.pioneer) ? me.pioneer : [];
    return { prices: Math.max(log.length, Number(me.prices) || 0), pending: Number(me.pricesPending) || 0, pioneer: pio, checked: me.at || null };
  }
  let meBusy = false;
  function fetchMe(force) {
    if (meBusy || typeof fetch !== "function") return Promise.resolve(myStats());
    const me = loadRO(V94.me, null);
    if (!force && me && me.ts && Date.now() - me.ts < 120000) return Promise.resolve(myStats());
    meBusy = true;
    return fetch(API + "?do=me", { headers: { "X-PL-Device": deviceId(), "Accept": "application/json" }, cache: "no-store", credentials: "same-origin" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { meBusy = false; if (d && d.ok) { save(V94.me, { prices: d.prices, pricesPending: d.pricesPending, pioneer: d.pioneer, ts: Date.now(), at: todayStamp() }); emit({ type: "v94" }); } return myStats(); })
      .catch(() => { meBusy = false; return myStats(); });
  }
  function newBatch() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  /* v95.1 price-row tick / X: this device's own price and its one action per price (the server enforces both) */
  const PACT = "pinthawaii.v951.pact";
  function pactKey(barId, key, amount) { return barId + "|" + key + "|" + Number(amount).toFixed(2); }
  function priceAction(barId, key, amount) { return (loadRO(PACT, {}) || {})[pactKey(barId, key, amount)] || ""; }
  function markPriceAction(barId, key, amount, kind) { const m = load(PACT, {}) || {}; m[pactKey(barId, key, amount)] = kind; const ks = Object.keys(m); if (ks.length > 800) ks.slice(0, ks.length - 800).forEach((k) => delete m[k]); save(PACT, m); }
  function isMyPrice(barId, key, amount) { const u = priceUpdates()[barId]; const r = u && u[key]; return !!(r && Math.abs(Number(r.price) - Number(amount)) < 0.005); }
  function price(barId, key, value, batch, opts) {
    if (isLocked(barId)) return { ok: false, reason: "locked" };
    const today = todayStamp();
    const amount = Number(value && value.price);
    if (!(amount >= 0.5 && amount <= 30)) return { ok: false, reason: "invalid" };
    const updates = priceUpdates();
    if (!updates[barId]) updates[barId] = {};
    const row = {
      price: amount,
      size: value.size,
      drink: value.drink,
      drinkType: value.drinkType,
      happyHour: !!value.happyHour,
      hhStart: value.hhStart || undefined,
      priceId: value.priceId || null,
      updatedAt: today,
      status: "estimated",
      source: { type: "user", accessed: today }
    };
    updates[barId][key] = row;
    save(KEYS.priceUpdates, updates);
    const conf = load(KEYS.confirms, {});
    if (value.priceId) conf[value.priceId] = today;
    conf[key] = today;
    save(KEYS.confirms, conf);
    markPriceMine(key);
    enqueueRemote("price", Object.assign({ barId, price: amount, batch: /^[a-z0-9]{6,24}$/.test(batch || "") ? batch : newBatch() }, remoteDrink(key, row), opts && opts.wrong ? { wrong: true } : {}));
    return { ok: true, at: today, row };
  }

  function flagsMap() { return (server && server.flags) || {}; }
  function listings() { return (server && Array.isArray(server.listings)) ? server.listings : []; }
  function barFlags(barId) { return flagsMap()[barId] || null; }
  function isLocked(barId) {
    const f = barFlags(barId);
    return !!(f && f.featured);
  }
  function lockedHappyHour(barId) {
    const f = barFlags(barId);
    return (f && f.happyHour) || null;
  }
  function dispute(barId, key, meta) {
    if (!isLocked(barId)) return { ok: false, reason: "not_locked" };
    enqueueRemote("dispute", Object.assign({ barId }, remoteDrink(key, meta)));
    return { ok: true, at: todayStamp() };
  }

  migrateVoteMine();
  deviceId();
  setTimeout(() => { flush(); refresh(true); }, 0);

  return {
    TAGS,
    FOOD_TYPES,
    foodTypeCounts,
    myWheelchair,
    wheelchairCounts,
    wheelchairReported,
    setWheelchair,
    paymentOf,
    myCard,
    canCardVote,
    setCardVote,
    myFood,
    suggestFood,
    tagKey,
    vote,
    canVote,
    tag,
    counts,
    myVote,
    tagCounts,
    myTags,
    topTags,
    hasTag,
    ranked,
    weekStart,
    drinkKey,
    applyPrice,
    sharedExtraPrices,
    canUpdatePrice,
    confirm,
    price,
    dispute,
    priceAction,
    markPriceAction,
    isMyPrice,
    confirmsMap,
    listings,
    barFlags,
    isLocked,
    lockedHappyHour,
    deviceId,
    hadDeviceAtStart: () => HAD_DEVICE,
    myStats,
    fetchMe,
    newBatch,
    refresh,
    flush,
    onChange,
    revision,
    isShared: hasServer
  };
})();
