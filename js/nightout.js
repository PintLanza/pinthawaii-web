/* PintHawaii v95 Night out tab (v94 profile/badges + v95 Plan, Who's buying?, Leagues, Games) (lazy-loaded). Everything here is stored on this device only:
   nickname, avatar, colour and "Been here" ticks never leave the phone. Price badges count prices
   this device added (nothing is awarded for drinking). Location for "No price yet near you" is used
   in the browser only when tapped, and is never sent or stored. No owner, listing or paid links. */
(function () {
  const A = window.PLApp;
  if (!A) return;
  const K = { profile: "pinthawaii.v94.profile" };
  const COLOURS = ["#0b6e80", "#e8742c", "#5b8c1a", "#b8322a", "#2c3e7a"];
  const tt = (k, v) => A.t("no_" + k, v); // strings live in js/i18n.js (no_* keys)
  const esc = A.esc;
  function profile() { const p = A.loadJSON(K.profile, {}) || {}; return { nick: String(p.nick || "").slice(0, 24), avatar: Math.min(3, Math.max(0, Number(p.avatar) || 0)), colour: Math.min(4, Math.max(0, Number(p.colour) || 0)) }; }
  function avatarSvg(i, size) { return (window.PLJourney && PLJourney.avatarHtml) ? PLJourney.avatarHtml(null, "mini", "pl") : ""; }   // v95.1d: retired pint-glass cartoons; real raster head only
  function applyAccent() {
    const p = profile();
    try { document.documentElement.style.setProperty("--accent94", COLOURS[p.colour]); localStorage.setItem("pinthawaii.v94.accent", COLOURS[p.colour]); } catch (e) { /* ignore */ }
  }
  function townName(id) { const x = A.townById(id); return x ? (A.state.lang === "es" ? (x.nameEs || x.name) : x.name) : ""; }
  function barName(id) { const b = A.barById(id); return b ? b.name : id; }
  let geo = null; // {lat,lng} for this page view only (not stored)
  let huntTown = null;
  function pioneerHtml(st) {
    const pio = st.pioneer || [];
    return `<div class="card no-card" id="no-pioneer"><h2>${esc(tt("pioneerH"))}</h2><p class="bar-meta">${esc(tt("pioneerHint"))}</p>
      ${pio.length ? `<ul class="no-list">${pio.map((x) => `<li data-pioneer="${esc(x.bar)}" data-status="${esc(x.status)}"><a href="#/bar/${encodeURIComponent(x.bar)}">${esc(barName(x.bar))}</a> <span class="tag ${x.status === "confirmed" ? "verified" : "reported"}">${esc(tt(x.status === "confirmed" ? "confirmed" : "pending"))}</span></li>`).join("")}</ul>` : `<p class="bar-meta">${esc(tt("pioneerNone"))}</p>`}
    </div>`;
  }
  function beenHtml() {
    const m = A.beenHere();
    const ids = Object.keys(m).filter((id) => A.barById(id)).sort((a, b) => String(m[b]).localeCompare(String(m[a])));
    return `<div class="card no-card" id="no-been"><h2>${esc(tt("beenH"))}</h2><p class="bar-meta">${esc(tt("beenHint"))}</p>
      ${ids.length ? `<ul class="no-list">${ids.map((id) => `<li data-been-item="${esc(id)}"><a href="#/bar/${encodeURIComponent(id)}">✓ ${esc(barName(id))}</a> <small class="bar-meta">${esc(townName(A.barById(id).townId))}</small> <button type="button" class="btn btn-ghost btn-sm" data-unbeen="${esc(id)}">${esc(tt("clear"))}</button></li>`).join("")}</ul>` : `<p class="bar-meta">${esc(tt("beenNone"))}</p>`}
    </div>`;
  }
  function dist(a, b) { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371; }
  function huntHtml() {
    const st = A.state;
    if (huntTown === null) huntTown = st.townId && st.townId !== "other" ? st.townId : "all";
    let bars = A.listedBars().filter((b) => !b.closed && !b.closureFlag && !A.barHasOwnPrices(b) && !(window.PLStore && PLStore.isLocked(b.id)));
    if (geo) bars = bars.filter((b) => typeof b.lat === "number").map((b) => ({ b, d: dist(geo, b) })).sort((x, y) => x.d - y.d).slice(0, 15).map((x) => x.b);
    else bars = bars.filter((b) => huntTown === "all" || b.townId === huntTown).slice(0, 15);
    return `<div class="card no-card" id="no-hunt"><h2>${esc(tt("huntH"))}</h2><p class="bar-meta">${esc(tt("huntHint"))}</p>
      <p><button type="button" class="btn btn-sea btn-sm" id="no-loc">📍 ${esc(tt("useLoc"))}</button> <small class="bar-meta">${esc(tt("locNote"))}</small></p>
      <label for="no-town">${esc(tt("town"))}</label>
      <select id="no-town"><option value="all">${esc(tt("allTowns"))}</option>${st.data.towns.map((x) => `<option value="${esc(x.id)}" ${!geo && huntTown === x.id ? "selected" : ""}>${esc(townName(x.id))}</option>`).join("")}</select>
      ${geo ? `<p class="chip-label">${esc(tt("nearMe"))}</p>` : ""}
      ${bars.length ? `<ul class="no-list no-hunt-list">${bars.map((b) => `<li data-hunt="${esc(b.id)}"><a href="#/bar/${encodeURIComponent(b.id)}">${esc(b.name)}</a> <small class="bar-meta">${esc(townName(b.townId))}</small> <a class="btn btn-sun btn-sm" href="#/add/${encodeURIComponent(b.id)}">${esc(tt("addPrice"))}</a></li>`).join("")}</ul>` : `<p class="bar-meta">${esc(tt("huntNone"))}</p>`}
    </div>`;
  }
  /* ---------- v95: Plan, Who's buying?, Leagues, Games (all price-only; nothing scores drinking) ----------
     Plan, wheel names, bingo and Guess scores stay on this device (localStorage). Leagues send only an
     optional nickname the user chooses to show; scores come from price adds and confirmations. */
  (function () { if (document.getElementById("no5-css")) return; const l = document.createElement("link"); l.id = "no5-css"; l.rel = "stylesheet"; l.href = "css/nightout95.css?v=960"; document.head.appendChild(l); })();
  (function () { const L = window.PL_I18N; if (!L) return;
    Object.assign(L.en, {
      no5_responsible: "Drink responsibly. PintHawaii is about prices, never about how much you drink.",
      no5_err_taken: "Name already taken, choose a new name",
      no5_src_venue: "the bar's own website or menu",
      no5_src_team: "PintHawaii team",
      no5_src_social: "the bar's social page",
      no5_src_public: "public listing",
      no5_tab_me: "Profile",
      no5_tab_plan: "Group plan",
      no5_tab_wheel: "Who's buying?",
      no5_tab_leagues: "Leagues",
      no5_tab_quests: "Quests",
      no5_tab_guess: "Guess the price",
      no5_tab_bingo: "Crawl bingo",
      no5_planH: "Group night plan",
      no5_planHint: "Pick bars and your group size to see what one round costs at each, from real prices on PintHawaii. Saved on this phone only.",
      no5_groupSize: "Group size",
      no5_drink: "Drink",
      no5_addBar: "Add a bar",
      no5_searchPh: "Bar or town name",
      no5_add: "Add",
      no5_remove: "Remove",
      no5_noPrice: "No price for this drink yet, so it's not in the total.",
      no5_confirmed: "Confirmed",
      no5_estimated: "Reported",
      no5_total: "Cost of one round at each bar",
      no5_totalEst: "Cost of one round at each bar (includes area averages)",
      no5_perPerson: "{v} each",
      no5_missing: "{n} bar(s) have no price for this drink yet, not counted.",
      no5_planNote: "A price guide, not a plan to drink: one round per bar at the listed price. Happy hour prices aren't used. Prices can change, so check at the bar.",
      no5_planEmpty: "No bars yet. Search above to add some.",
      no5_clearPlan: "Clear plan",
      no5_maxBars: "Up to 12 bars per plan",
      no5_wheelH: "Who's buying?",
      no5_wheelHint: "Add the names in your group and spin. Names stay on this phone and are never sent anywhere.",
      no5_name: "Name",
      no5_namePh: "Add a name",
      no5_bought: "paid {n}",
      no5_mode: "Mode",
      no5_mode_fair: "Fair",
      no5_mode_medium: "Medium",
      no5_mode_cruel: "Cruel",
      no5_modeHint_fair: "Fair: only people who have paid for the fewest rounds can come up.",
      no5_modeHint_medium: "Medium: anyone can come up, but people who've paid less often are more likely.",
      no5_modeHint_cruel: "Cruel: pure luck. Anyone, even the last person who paid.",
      no5_spin: "Spin",
      no5_resetCounts: "Reset counts",
      no5_needTwo: "Add at least two names to spin.",
      no5_buying: "{name} pays for the next round!",
      no5_maxNames: "Up to 12 names",
      no5_lbH: "Leaderboards",
      no5_lbHint: "Points come only from adding prices (10 for a bar's first price, 3 for an update) and confirming prices (1). Nothing is about how much anyone drinks. No account needed.",
      no5_lbShow: "Show me on leaderboards as “{nick}”",
      no5_lbNeedNick: "Set a nickname in Profile first.",
      no5_lbPublic: "Public",
      no5_legends: "Town legends",
      no5_legendsHint: "Top price hunter in each town over the last 5 days.",
      no5_fiveDays: "Last 5 days. Only people who chose to show a nickname are listed.",
      no5_lbError: "Couldn't load the leaderboard. Try again later.",
      no5_lbEmpty: "Nobody here yet. Add a price to get on the board!",
      no5_you: "You",
      no5_pts: "{n} pts",
      no5_lbBreak: "{p} prices · {c} confirms",
      no5_privH: "Private leagues",
      no5_privHint: "Make a league for your group and share the 6-letter code. Only nicknames and price points are shown.",
      no5_joinCode: "Join with code",
      no5_join: "Join",
      no5_newLeague: "New league",
      no5_leaguePh: "League name",
      no5_create: "Create",
      no5_codeIs: "Code: {code}",
      no5_leave: "Leave",
      no5_err_nick_bad: "Choose a new name",
      no5_err_rate_limited: "Too many tries. Please wait a bit.",
      no5_err_no_league: "No league with that code.",
      no5_err_league_full: "That league is full.",
      no5_err_too_many: "You're in too many leagues.",
      no5_err_other: "Something went wrong. Try again.",
      no5_chH: "Challenges",
      no5_chHint: "Price-hunting challenges for the last 5 days, counted on this phone.",
      no5_ch_town: "Price {n} bars in {town}",
      no5_ch_towns: "Add prices in {n} different towns",
      no5_ch_pioneer: "Be first to price a bar",
      no5_findNoPrice: "Find bars with no price",
      no5_guessH: "Guess the price",
      no5_guessHint: "Real prices from PintHawaii. Pick the right one. Just for fun, it's all about prices.",
      no5_guessRight: "Spot on!",
      no5_guessWrong: "Not quite: it's {v}.",
      no5_source: "Source",
      no5_community: "PintHawaii user",
      no5_next: "Next",
      no5_seeBar: "See bar",
      no5_wrongPrice: "Price changed?",
      no5_guessScore: "{r}/{p} right · streak {s} · best {b}",
      no5_bingoH: "Crawl bingo",
      no5_bingoHint: "Tap a square when you spot it. Every square is about prices or bars, never about drinking.",
      no5_bingoNote: "Saved on this phone. Get three in a row for bingo.",
      no5_newCard: "New card",
      no5_bingoLines: "Bingo! {n} line(s)",
      no5_fullHouse: "Full house!",
      no5_bg_pint3: "Find a pint under €3",
      no5_bg_confirm: "Confirm a price (Still right?)",
      no5_bg_hh: "A happy hour bar",
      no5_bg_addNone: "Add a price at a bar with none",
      no5_bg_cocktail: "Price a cocktail",
      no5_bg_soft: "Find a soft drink price",
      no5_bg_hours: "Check a bar's opening hours",
      no5_bg_kids: "A kids-welcome bar",
      no5_bg_town: "A bar in a new town",
      no5_bg_cana: "Find a caña price",
      no5_bg_wine: "Price a glass of wine",
      no5_bg_confirmed: "A bar with a confirmed price",
      no5_bg_pioneer: "Be first to price a bar",
      no5_bg_sea: "A bar with a sea view",
      no5_bg_music: "A bar with live music",
      no5_bg_map: "Find a bar on the map"
    });
    if (L.es) Object.assign(L.es, {
      no5_responsible: "Bebe con moderación. PintHawaii va de precios, nunca de cuánto bebes.",
      no5_err_taken: "Ese nombre ya existe, elige otro",
      no5_src_venue: "web o carta del propio bar",
      no5_src_team: "equipo de PintHawaii",
      no5_src_social: "redes del bar",
      no5_src_public: "listado público",
      no5_tab_me: "Perfil",
      no5_tab_plan: "Plan de grupo",
      no5_tab_wheel: "¿Quién paga?",
      no5_tab_leagues: "Ligas",
      no5_tab_quests: "Misiones",
      no5_tab_guess: "Adivina el precio",
      no5_tab_bingo: "Bingo de bares",
      no5_planH: "Plan de grupo",
      no5_planHint: "Elige bares y el tamaño del grupo para ver cuánto cuesta una ronda en cada uno, con precios reales de PintHawaii. Se guarda solo en este móvil.",
      no5_groupSize: "Personas",
      no5_drink: "Bebida",
      no5_addBar: "Añadir un bar",
      no5_searchPh: "Bar o pueblo",
      no5_add: "Añadir",
      no5_remove: "Quitar",
      no5_noPrice: "Aún no hay precio para esta bebida, no entra en el total.",
      no5_confirmed: "Confirmado",
      no5_estimated: "Reportado",
      no5_total: "Coste de una ronda en cada bar",
      no5_totalEst: "Coste de una ronda en cada bar (incluye medias de zona)",
      no5_perPerson: "{v} por persona",
      no5_missing: "{n} bar(es) aún sin precio para esta bebida, no se cuentan.",
      no5_planNote: "Es una guía de precios, no un plan para beber: una ronda por bar al precio publicado. No se usan precios de happy hour. Los precios cambian, compruébalos en el bar.",
      no5_planEmpty: "Aún no hay bares. Busca arriba para añadir.",
      no5_clearPlan: "Borrar plan",
      no5_maxBars: "Máximo 12 bares por plan",
      no5_wheelH: "¿Quién paga?",
      no5_wheelHint: "Añade los nombres del grupo y gira. Los nombres se quedan en este móvil y nunca se envían.",
      no5_name: "Nombre",
      no5_namePh: "Añade un nombre",
      no5_bought: "ha pagado {n}",
      no5_mode: "Modo",
      no5_mode_fair: "Justo",
      no5_mode_medium: "Medio",
      no5_mode_cruel: "Cruel",
      no5_modeHint_fair: "Justo: solo puede salir quien ha pagado menos rondas.",
      no5_modeHint_medium: "Medio: puede salir cualquiera, pero quien ha pagado menos tiene más opciones.",
      no5_modeHint_cruel: "Cruel: pura suerte. Cualquiera, incluso quien pagó la última.",
      no5_spin: "Girar",
      no5_resetCounts: "Reiniciar",
      no5_needTwo: "Añade al menos dos nombres para girar.",
      no5_buying: "¡La próxima ronda la paga {name}!",
      no5_maxNames: "Máximo 12 nombres",
      no5_lbH: "Clasificaciones",
      no5_lbHint: "Los puntos solo vienen de añadir precios (10 por el primer precio de un bar, 3 por actualizar) y confirmar precios (1). Nada tiene que ver con cuánto se bebe. Sin cuenta.",
      no5_lbShow: "Mostrarme en las clasificaciones como “{nick}”",
      no5_lbNeedNick: "Primero pon un apodo en Perfil.",
      no5_lbPublic: "Pública",
      no5_legends: "Leyendas del pueblo",
      no5_legendsHint: "El mejor cazador de precios de cada pueblo en los últimos 5 días.",
      no5_fiveDays: "Últimos 5 días. Solo aparece quien eligió mostrar su apodo.",
      no5_lbError: "No se pudo cargar la clasificación. Inténtalo más tarde.",
      no5_lbEmpty: "Aún no hay nadie. ¡Añade un precio para entrar!",
      no5_you: "Tú",
      no5_pts: "{n} pts",
      no5_lbBreak: "{p} precios · {c} confirmaciones",
      no5_privH: "Ligas privadas",
      no5_privHint: "Crea una liga para tu grupo y comparte el código de 6 letras. Solo se ven apodos y puntos de precios.",
      no5_joinCode: "Unirse con código",
      no5_join: "Unirse",
      no5_newLeague: "Nueva liga",
      no5_leaguePh: "Nombre de la liga",
      no5_create: "Crear",
      no5_codeIs: "Código: {code}",
      no5_leave: "Salir",
      no5_err_nick_bad: "Elige otro nombre",
      no5_err_rate_limited: "Demasiados intentos. Espera un poco.",
      no5_err_no_league: "No hay ninguna liga con ese código.",
      no5_err_league_full: "Esa liga está llena.",
      no5_err_too_many: "Estás en demasiadas ligas.",
      no5_err_other: "Algo salió mal. Inténtalo de nuevo.",
      no5_chH: "Retos",
      no5_chHint: "Retos de cazar precios de los últimos 5 días, contados en este móvil.",
      no5_ch_town: "Pon precio a {n} bares en {town}",
      no5_ch_towns: "Añade precios en {n} pueblos distintos",
      no5_ch_pioneer: "Sé el primero en poner precio a un bar",
      no5_findNoPrice: "Bares sin precio",
      no5_guessH: "Adivina el precio",
      no5_guessHint: "Precios reales de PintHawaii. Elige el correcto. Solo por diversión, todo va de precios.",
      no5_guessRight: "¡Exacto!",
      no5_guessWrong: "Casi: es {v}.",
      no5_source: "Fuente",
      no5_community: "Usuario de PintHawaii",
      no5_next: "Siguiente",
      no5_seeBar: "Ver bar",
      no5_wrongPrice: "¿Ha cambiado?",
      no5_guessScore: "{r}/{p} aciertos · racha {s} · mejor {b}",
      no5_bingoH: "Bingo de bares",
      no5_bingoHint: "Toca una casilla cuando la encuentres. Todas van de precios o bares, nunca de beber.",
      no5_bingoNote: "Se guarda en este móvil. Tres en raya es bingo.",
      no5_newCard: "Nuevo cartón",
      no5_bingoLines: "¡Bingo! {n} línea(s)",
      no5_fullHouse: "¡Cartón completo!",
      no5_bg_pint3: "Una pinta por menos de 3 €",
      no5_bg_confirm: "Confirma un precio (¿Sigue bien?)",
      no5_bg_hh: "Un bar con happy hour",
      no5_bg_addNone: "Pon precio a un bar sin precio",
      no5_bg_cocktail: "Pon precio a un cóctel",
      no5_bg_soft: "Precio de un refresco",
      no5_bg_hours: "Mira el horario de un bar",
      no5_bg_kids: "Un bar apto para niños",
      no5_bg_town: "Un bar en otro pueblo",
      no5_bg_cana: "Precio de una caña",
      no5_bg_wine: "Precio de una copa de vino",
      no5_bg_confirmed: "Un bar con precio confirmado",
      no5_bg_pioneer: "Sé el primero en poner precio",
      no5_bg_sea: "Un bar con vistas al mar",
      no5_bg_music: "Un bar con música en directo",
      no5_bg_map: "Encuentra un bar en el mapa"
    });
  })(); // v95 strings (EN + ES) live here so the home page's i18n.js stays the same size
  const FEATURES = ["me", "leagues", "quests", "bingo", "wheel", "plan", "guess"]; // v95.1: Profile, Leagues, Quests, Crawl bingo, Who's buying?, Group plan, Guess the price
  const TOP_TABS = ["me", "leagues", "bingo", "wheel"];   // the only top tabs: Profile | Leagues | Crawl bingo | Who's buying?
  const TAB_PARENT = { quests: "me", guess: "wheel", plan: "wheel" };
  const t5 = (k, v) => A.t("no5_" + k, v);
  const K5 = { plan: "pinthawaii.v95.plan", wheel: "pinthawaii.v95.wheel", guess: "pinthawaii.v95.guess", bingo: "pinthawaii.v95.bingo", leagues: "pinthawaii.v95.leagues", lbOn: "pinthawaii.v95.lbon" };
  const eur = (n) => "€" + Number(n).toFixed(2);
  function curTab() { const p = (location.hash || "").replace(/^#\/?/, "").split("/"); const x = p[0] === "nightout" ? (p[1] || "me") : "me"; return FEATURES.indexOf(x) >= 0 ? x : "me"; }
  function tabsHtml(tab) {
    const on = TAB_PARENT[tab] || tab;   // v95.1 (Liam 18:11): Quests live inside Profile; Guess the price + Group plan live under Who's buying?
    return `<nav class="no5-tabs" aria-label="${esc(A.t("navNightOut"))}">${TOP_TABS.map((f) => `<a href="#/nightout/${f}" class="no5-tab ${f === on ? "on" : ""}" ${f === on ? 'aria-current="page"' : ""} data-no5-tab="${f}">${esc(t5("tab_" + f))}</a>`).join("")}</nav>`;
  }
  function realPrices(b) {
    const ps = (A.visiblePrices ? A.visiblePrices(b) : (b.prices || [])) || [];
    return ps.filter((p) => p && p.price != null && !p.areaAverage && Number(p.price) > 0 && p.currency !== "x");
  }
  function lbl(p) { return A.priceLabel ? A.priceLabel(p) : t5("estimated"); }
  function isConfirmed(p) { return p.status === "confirmed" || p.status === "verified" || p.verified === true; }
  const PLAN_DRINKS = ["lager", "cider", "guinness", "wine", "cocktails", "soft"];
  const SIZE_PREF = { lager: ["pint", "jarra", "large", "bottle", "cana", "small", "glass"], cider: ["pint", "bottle", "large", "small"], guinness: ["pint", "large", "small"], wine: ["glass", "small", "bottle"], cocktails: ["serving", "glass", "large"], soft: ["serving", "bottle", "glass", "small", "large"] };
  function pickPrice(b, drink) {
    const rows = realPrices(b).filter((p) => p.drinkType === drink || (drink === "soft" && /soft|water|cola/.test(String(p.drinkType))));
    if (!rows.length) return null;
    const reg = rows.filter((p) => !p.happyHour); const pool = reg.length ? reg : rows;
    const pref = SIZE_PREF[drink] || [];
    pool.sort((x, y) => { const a = pref.indexOf(x.size), c = pref.indexOf(y.size); return ((a < 0 ? 99 : a) - (c < 0 ? 99 : c)) || (x.price - y.price); });
    return pool[0];
  }
  function sizeLabel(s) { const v = A.t(s); return v === s ? s : v; }
  function plan() { const p = A.loadJSON(K5.plan, {}) || {}; return { size: Math.min(30, Math.max(1, Number(p.size) || 4)), drink: PLAN_DRINKS.indexOf(p.drink) >= 0 ? p.drink : "lager", bars: (Array.isArray(p.bars) ? p.bars : []).filter((id) => A.barById(id)).slice(0, 12), q: "" }; }
  let planQ = "";
  function planHtml() {
    const p = plan();
    let total = 0, est = false, missing = [];
    const rows = p.bars.map((id, i) => {
      const b = A.barById(id); const pr = pickPrice(b, p.drink);
      if (!pr) { missing.push(b.name); return `<li data-plan-bar="${esc(id)}"><span><strong>${i + 1}. ${esc(b.name)}</strong> <small class="bar-meta">${esc(townName(b.townId))}</small><br><small>${esc(t5("noPrice"))}</small></span> <button type="button" class="btn btn-ghost btn-sm" data-plan-del="${i}" aria-label="${esc(t5("remove"))}">✕</button></li>`; }
      const sub = pr.price * p.size; total += sub; const conf = A.isOwnerPrice ? A.isOwnerPrice(pr) : false; if (pr.areaAverage) est = true;
      return `<li data-plan-bar="${esc(id)}"><span><strong>${i + 1}. ${esc(b.name)}</strong> <small class="bar-meta">${esc(townName(b.townId))}</small><br><small>${esc(pr.drink || "")} ${esc(sizeLabel(pr.size))} ${eur(pr.price)} × ${p.size} = <strong>${eur(sub)}</strong></small> <span class="tag ${conf ? "verified" : "reported"}">${esc(lbl(pr))}</span></span> <button type="button" class="btn btn-ghost btn-sm" data-plan-del="${i}" aria-label="${esc(t5("remove"))}">✕</button></li>`;
    }).join("");
    const q = planQ.trim().toLowerCase();
    const hits = q.length >= 2 ? A.listedBars().filter((b) => !b.closed && b.kind !== "cafe" && p.bars.indexOf(b.id) < 0 && (b.name.toLowerCase().includes(q) || townName(b.townId).toLowerCase().includes(q))).slice(0, 8) : [];
    return `<div class="card no-card" id="no5-plan"><h2>${esc(t5("planH"))}</h2><p class="bar-meta">${esc(t5("planHint"))}</p>
      <div class="no5-row"><label for="no5-size">${esc(t5("groupSize"))}</label> <input id="no5-size" type="number" min="1" max="30" inputmode="numeric" value="${p.size}">
      <label for="no5-drink">${esc(t5("drink"))}</label> <select id="no5-drink">${PLAN_DRINKS.map((d) => `<option value="${d}" ${d === p.drink ? "selected" : ""}>${esc(d === "soft" ? A.t("softDrinks") : A.t(d))}</option>`).join("")}</select></div>
      <label for="no5-q">${esc(t5("addBar"))}</label><input id="no5-q" type="search" autocomplete="off" value="${esc(planQ)}" placeholder="${esc(t5("searchPh"))}">
      ${hits.length ? `<ul class="no-list" id="no5-hits">${hits.map((b) => `<li><span>${esc(b.name)} <small class="bar-meta">${esc(townName(b.townId))}</small></span> <button type="button" class="btn btn-sea btn-sm" data-plan-add="${esc(b.id)}">+ ${esc(t5("add"))}</button></li>`).join("")}</ul>` : ""}
      ${p.bars.length ? `<ol class="no-list no5-plan-list">${rows}</ol>
        <p class="no5-total" id="no5-total"><strong>${esc(t5(est ? "totalEst" : "total"))}: ${eur(total)}</strong> <small class="bar-meta">(${esc(t5("perPerson", { v: eur(total / p.size) }))})</small></p>
        ${missing.length ? `<p class="bar-meta" id="no5-missing">${esc(t5("missing", { n: missing.length }))}</p>` : ""}
        <p class="bar-meta">${esc(t5("planNote"))}</p>
        <p><button type="button" class="btn btn-ghost btn-sm" id="no5-plan-clear">${esc(t5("clearPlan"))}</button> <a class="btn btn-sun btn-sm" href="#/nightout/wheel">🎡 ${esc(t5("tab_wheel"))}</a></p>` : `<p class="bar-meta">${esc(t5("planEmpty"))}</p>`}
    </div>`;
  }
  /* Who's buying? Fair: only people who have bought the fewest rounds. Medium: fewer rounds = more likely. Cruel: anyone, even last time's buyer. */
  function wheel() { const w = A.loadJSON(K5.wheel, {}) || {}; return { names: (Array.isArray(w.names) ? w.names : []).map((x) => String(x).slice(0, 20)).filter(Boolean).slice(0, 12), mode: ["fair", "medium", "cruel"].indexOf(w.mode) >= 0 ? w.mode : "fair", counts: w.counts && typeof w.counts === "object" ? w.counts : {}, last: w.last || null }; }
  function weights(w) {
    const c = w.names.map((n) => Number(w.counts[n]) || 0);
    if (w.mode === "cruel") return c.map(() => 1);
    if (w.mode === "medium") return c.map((x) => 1 / (1 + x));
    const min = Math.min.apply(null, c); return c.map((x) => (x === min ? 1 : 0));
  }
  const WCOL = ["#0b6e80", "#e8742c", "#5b8c1a", "#b8322a", "#2c3e7a", "#c28a12", "#7a3f8a", "#2a8a6e", "#a64d1a", "#3d6fb5", "#8a2a4d", "#4d7a2a"];
  function wheelSvg(names) {
    const n = Math.max(1, names.length), r = 100;
    if (!names.length) return `<circle cx="0" cy="0" r="${r}" fill="#eee"/>`;
    return names.map((nm, i) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2;
      const p = n === 1 ? `<circle cx="0" cy="0" r="${r}" fill="${WCOL[0]}"/>` : `<path d="M0 0L${(r * Math.cos(a0)).toFixed(2)} ${(r * Math.sin(a0)).toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)}Z" fill="${WCOL[i % 12]}"/>`;
      const deg = (am * 180) / Math.PI;
      return p + `<text x="0" y="0" transform="rotate(${deg.toFixed(1)}) translate(56 4)" fill="#fff" font-size="11" text-anchor="middle">${esc(nm.slice(0, 12))}</text>`;
    }).join("");
  }
  let spinDeg = 0, spinning = false, wheelMsg = "";
  function wheelHtml() {
    const w = wheel();
    return `<div class="pl-cta-row pl-cta-small no5-subnav" id="no5-wheel-sub"><a class="pl-btn-ghost pl-btn-sm" href="#/nightout/guess" id="no5-go-guess">🎯 ${esc(t5("tab_guess"))}</a><a class="pl-btn-ghost pl-btn-sm" href="#/nightout/plan" id="no5-go-plan">🗺️ ${esc(t5("tab_plan"))}</a></div><div class="card no-card" id="no5-wheel"><h2>${esc(t5("wheelH"))}</h2><p class="bar-meta">${esc(t5("wheelHint"))}</p>
      <form id="no5-name-form" class="no5-row"><label for="no5-name" class="sr-only">${esc(t5("name"))}</label><input id="no5-name" type="text" maxlength="20" autocomplete="off" placeholder="${esc(t5("namePh"))}"> <button type="submit" class="btn btn-sea btn-sm">+ ${esc(t5("add"))}</button></form>
      ${w.names.length ? `<ul class="no-list">${w.names.map((n, i) => `<li data-wname="${esc(n)}"><span>${esc(n)} <small class="bar-meta">${esc(t5("bought", { n: Number(w.counts[n]) || 0 }))}</small></span> <button type="button" class="btn btn-ghost btn-sm" data-wdel="${i}" aria-label="${esc(t5("remove"))}">✕</button></li>`).join("")}</ul>` : ""}
      <div class="chip-label">${esc(t5("mode"))}</div>
      <div class="no-pick" role="radiogroup" aria-label="${esc(t5("mode"))}">${["fair", "medium", "cruel"].map((m) => `<button type="button" class="chip ${w.mode === m ? "on" : ""}" role="radio" aria-checked="${w.mode === m}" data-wmode="${m}">${esc(t5("mode_" + m))}</button>`).join("")}</div>
      <p class="bar-meta" id="no5-mode-hint">${esc(t5("modeHint_" + w.mode))}</p>
      <div class="no5-wheel-wrap"><div class="no5-pointer" aria-hidden="true">▼</div><svg class="no5-wheel" id="no5-wheel-svg" viewBox="-102 -102 204 204" width="220" height="220" role="img" aria-label="${esc(t5("wheelH"))}"><g>${wheelSvg(w.names)}</g></svg></div>
      <p><button type="button" class="btn btn-sun" id="no5-spin" ${w.names.length < 2 ? "disabled" : ""}>🎡 ${esc(t5("spin"))}</button> <button type="button" class="btn btn-ghost btn-sm" id="no5-wreset">${esc(t5("resetCounts"))}</button></p>
      <p class="no5-result" id="no5-result" aria-live="polite">${esc(wheelMsg || (w.names.length < 2 ? t5("needTwo") : ""))}</p>
    </div>`;
  }
  function spin() {
    const w = wheel(); if (spinning || w.names.length < 2) return;
    const ws = weights(w); const sum = ws.reduce((a, b) => a + b, 0); let r = Math.random() * sum, idx = 0;
    for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) { idx = i; break; } }
    const n = w.names.length, seg = 360 / n;
    const target = 360 - (idx * seg + seg / 2) + (Math.random() - 0.5) * seg * 0.6;
    const base = spinDeg - (spinDeg % 360);
    spinDeg = base + 360 * 5 + target;
    const svg = root.querySelector("#no5-wheel-svg"); const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    spinning = true; const btn = root.querySelector("#no5-spin"); if (btn) btn.disabled = true;
    if (svg) { svg.style.transition = reduce ? "none" : "transform 3.2s cubic-bezier(.17,.67,.2,1)"; svg.style.transform = `rotate(${spinDeg}deg)`; }
    setTimeout(() => {
      spinning = false; const who = w.names[idx];
      w.counts[who] = (Number(w.counts[who]) || 0) + 1; w.last = who; A.saveJSON(K5.wheel, w); gameBump("spins", 1);
      wheelMsg = t5("buying", { name: who }); draw();
    }, reduce ? 50 : 3300);
  }
  /* ---------- Leagues (server: /api/community.php?do=lb...) ---------- */
  const API5 = "/api/community.php";
  let lbCache = {}, lbTown = "all", lbView = "public", lbErr = "", lbJoin = "", lbSeg = "island";
  let profilePaneMode = "";
  function dev() { return window.PLStore && PLStore.deviceId ? PLStore.deviceId() : ""; }
  function lbFetch(qs) {
    return fetch(API5 + "?" + qs, { headers: { "X-PL-Device": dev(), Accept: "application/json" }, cache: "no-store", credentials: "same-origin" }).then((r) => r.json()).catch(() => ({ ok: false, error: "network" }));
  }
  function lbPost(doName, body) {
    return fetch(API5 + "?do=" + doName, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, credentials: "same-origin", body: JSON.stringify(Object.assign({ device: dev() }, body)) }).then((r) => r.json()).catch(() => ({ ok: false, error: "network" }));
  }
  function myLeagues() { const v = A.loadJSON(K5.leagues, []); return Array.isArray(v) ? v.filter((x) => x && /^[A-Z0-9]{6}$/.test(x.code)).slice(0, 10) : []; }
  function invalidateBoard() {
    lbCache = {};
    if (root && !spinning) draw(); // Profile + board both read from the freshly fetched scores
  }
  function loadBoard(key) {
    if (lbCache[key] && lbCache[key].data && Date.now() - lbCache[key].ts < 60000) return;
    lbCache[key] = { ts: Date.now(), loading: true };
    const qs = key === "legends" ? "do=lb_legends" : key.startsWith("code:") ? "do=lb&code=" + encodeURIComponent(key.slice(5)) : key.startsWith("d30:") ? "do=lb&board=30d&town=" + encodeURIComponent(key.slice(4)) : "do=lb&town=" + encodeURIComponent(key.slice(7));
    lbFetch(qs).then((d) => { lbCache[key] = { ts: Date.now(), data: d }; if (curTab() === "leagues") draw(); });
  }
  function boardRows(d) {
    if (!d) return `<p class="bar-meta">…</p>`;
    if (!d.ok) return `<p class="bar-meta">${esc(t5("lbError"))}</p>`;
    const rows = d.rows || [];
    if (!rows.length) return `<p class="bar-meta">${esc(t5("lbEmpty"))}</p>`;
    return `<ol class="no-list no5-board">${rows.map((r, i) => `<li class="${r.me ? "me" : ""}"><span class="no5-rank">${i + 1}</span> ${window.PLJourney ? PLJourney.avatarHtml(r.av || null, "mini", r.nick) : ""} <strong>${esc(r.nick)}</strong>${r.me ? ` <span class="tag verified">${esc(t5("you"))}</span>` : ""} <span class="no5-pts">${esc(t5("pts", { n: r.points }))}</span> <small class="bar-meta">${esc(t5("lbBreak", { p: r.prices, c: r.confirms }))}</small></li>`).join("")}</ol>`;
  }
  /* Challenges: computed on this device from its own price log (store.js) over the last 5 days. */
  function challenges() {
    let log = []; try { log = JSON.parse(localStorage.getItem("pinthawaii.v94.priced") || "[]") || []; } catch (e) { log = []; }
    const since = new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10);
    const recent = log.filter((x) => x && String(x.d) >= since);
    const barsIn = (town) => new Set(recent.filter((x) => { const b = A.barById(x.b); return b && b.townId === town; }).map((x) => x.b)).size;
    const st = window.PLStore ? PLStore.myStats() : { pioneer: [] };
    const towns = new Set(recent.map((x) => (A.barById(x.b) || {}).townId).filter(Boolean)).size;
    return [
      { id: "ct3", n: barsIn("costa-teguise"), goal: 3, label: t5("ch_town", { n: 3, town: townName("costa-teguise") }) },
      { id: "pdc5", n: barsIn("puerto-del-carmen"), goal: 5, label: t5("ch_town", { n: 5, town: townName("puerto-del-carmen") }) },
      { id: "pb3", n: barsIn("playa-blanca"), goal: 3, label: t5("ch_town", { n: 3, town: townName("playa-blanca") }) },
      { id: "towns3", n: towns, goal: 3, label: t5("ch_towns", { n: 3 }) },
      { id: "pioneer1", n: (st.pioneer || []).length ? 1 : 0, goal: 1, label: t5("ch_pioneer") }
    ];
  }
  function lbErrText(e, d) { if (e === "age" && window.PLJourney) return PLJourney.L("err_age"); if (e === "prize_drink") return t6("prizeDrink"); if (e === "prize_rude" || e === "prize_length" || e === "prize_chars") return t6("prizeRude"); if (e === "need_nick") return t6("needNick"); if (e === "banned" && window.PLJourney) return PLJourney.errText ? PLJourney.errText("banned") : t5("err_other"); if (d && d.reason === "taken") return t5("err_taken"); return t5("err_" + (["nick_bad", "rate_limited", "no_league", "league_full", "too_many"].indexOf(e) >= 0 ? e : "other")); }
  /* ---------- Guess the Price (real price rows only) ---------- */
  let gq = null, gAns = null;
  function guessState() { const g = A.loadJSON(K5.guess, {}) || {}; return { right: Number(g.right) || 0, played: Number(g.played) || 0, streak: Number(g.streak) || 0, best: Number(g.best) || 0 }; }
  function newQuestion() {
    const fit = (p) => !p.happyHour && p.drinkType !== "coffee" && !/bucket|cubo|deal|oferta|\d+\s*(x|bottles|botellas|for|por)\b/i.test(String(p.drink || "") + " " + String(p.notes || ""));
    const bars = A.listedBars().filter((b) => !b.closed && realPrices(b).some(fit));
    if (!bars.length) return null;
    const b = bars[Math.floor(Math.random() * bars.length)];
    const rows = realPrices(b).filter(fit);
    const p = rows[Math.floor(Math.random() * rows.length)];
    const real = Math.round(Number(p.price) * 100) / 100;
    const opts = new Set([real.toFixed(2)]); let guard = 0;
    while (opts.size < 4 && guard++ < 50) { const d = (Math.floor(Math.random() * 12) + 2) * 0.1 * (Math.random() < 0.5 ? -1 : 1); const v = Math.round((real + d * Math.max(1, real / 5)) * 10) / 10; if (v >= 0.5) opts.add(v.toFixed(2)); }
    return { bar: b.id, p, real: real.toFixed(2), opts: Array.from(opts).sort((x, y) => x - y) };
  }
  function srcLabel(p) { const s = p.source || {}; const d = s.published || s.accessed || p.updatedAt || ""; const ty = String(s.type || ""); const nt = String(s.notes || ""); const k = /^venue/.test(ty) ? (/facebook/.test(ty) ? "src_social" : "src_venue") : ty === "operator" ? (/facebook/i.test(nt) ? "src_social" : /menu|board|carta/i.test(nt) ? "src_venue" : "src_team") : !ty ? "community" : /facebook|instagram|social/.test(ty) ? "src_social" : "src_public"; return t5(k) + (d ? " · " + d : ""); }
  function guessHtml() {
    if (!gq) { gq = newQuestion(); gAns = null; }
    const g = guessState();
    if (!gq) return `<div class="card no-card" id="no5-guess"><h2>${esc(t5("guessH"))}</h2><p class="bar-meta">${esc(t5("lbEmpty"))}</p></div>`;
    const b = A.barById(gq.bar); const conf = A.isOwnerPrice ? A.isOwnerPrice(gq.p) : false;
    return `<div class="card no-card" id="no5-guess"><h2>${esc(t5("guessH"))}</h2><p class="bar-meta">${esc(t5("guessHint"))}</p>
      <p class="no5-q"><strong>${esc(b.name)}</strong> <small class="bar-meta">${esc(townName(b.townId))}</small><br>${esc(gq.p.drink || A.t(gq.p.drinkType))} · ${esc(sizeLabel(gq.p.size))}</p>
      <div class="no-pick no5-opts">${gq.opts.map((o) => { const cls = gAns ? (o === gq.real ? "right" : o === gAns ? "wrong" : "") : ""; return `<button type="button" class="btn btn-ghost no5-opt ${cls}" data-guess="${o}" ${gAns ? "disabled" : ""}>€${o}</button>`; }).join("")}</div>
      ${gAns ? `<p class="no5-result" aria-live="polite" id="no5-guess-result">${esc(gAns === gq.real ? t5("guessRight") : t5("guessWrong", { v: "€" + gq.real }))}</p>
        <p class="bar-meta" id="no5-guess-src"><span class="tag ${conf ? "verified" : "reported"}">${esc(lbl(gq.p))}</span> ${esc(t5("source"))}: ${esc(srcLabel(gq.p))}</p>
        <p><button type="button" class="btn btn-sun btn-sm" id="no5-next">${esc(t5("next"))}</button> <a class="btn btn-ghost btn-sm" href="#/bar/${encodeURIComponent(b.id)}">${esc(t5("seeBar"))}</a> <a class="btn btn-ghost btn-sm" href="#/add/${encodeURIComponent(b.id)}">${esc(t5("wrongPrice"))}</a></p>` : ""}
      <p class="no-count">${esc(t5("guessScore", { r: g.right, p: g.played, s: g.streak, b: g.best }))}</p>
    </div>`;
  }
  /* ---------- Crawl bingo (price and bar squares; tick by tap) ---------- */
  const BINGO_POOL = ["pint3", "confirm", "hh", "addNone", "cocktail", "soft", "hours", "kids", "town", "cana", "wine", "confirmed", "pioneer", "sea", "music", "map"];
  function bingo() { const v = A.loadJSON(K5.bingo, null); if (v && Array.isArray(v.sq) && v.sq.length === 9) return v; return newCard(); }
  function newCard() { const pool = BINGO_POOL.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } const v = { sq: pool.slice(0, 9), on: [] }; A.saveJSON(K5.bingo, v); return v; }
  function lines(on) { const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]; return L.filter((l) => l.every((i) => on.indexOf(i) >= 0)).length; }
  function bingoHtml() {
    const v = bingo(); const n = lines(v.on);
    return `<div class="card no-card" id="no5-bingo"><h2>${esc(t5("bingoH"))}</h2><p class="bar-meta">${esc(t5("bingoHint"))}</p>
      <div class="no5-grid" role="group" aria-label="${esc(t5("bingoH"))}">${v.sq.map((s, i) => { const on = v.on.indexOf(i) >= 0; return `<button type="button" class="no5-sq ${on ? "on" : ""}" aria-pressed="${on}" data-sq="${i}" data-sqid="${s}">${on ? "✓ " : ""}${esc(t5("bg_" + s))}</button>`; }).join("")}</div>
      <p class="no5-result" aria-live="polite" id="no5-bingo-result">${n ? esc(t5(n >= 8 ? "fullHouse" : "bingoLines", { n })) : ""}</p>
      <p class="bar-meta">${esc(t5("bingoNote"))}</p>
      <p><button type="button" class="btn btn-ghost btn-sm" id="no5-newcard">${esc(t5("newCard"))}</button></p>
    </div>`;
  }
  function bind95(tab) {
    root.querySelectorAll("[data-no5-tab]").forEach((a) => a.addEventListener("click", () => { wheelMsg = ""; }));
    if (tab === "plan") {
      const save = (patch) => { const p = plan(); A.saveJSON(K5.plan, Object.assign({ size: p.size, drink: p.drink, bars: p.bars }, patch)); draw(); };
      const sz = root.querySelector("#no5-size"); if (sz) sz.addEventListener("change", () => save({ size: Math.min(30, Math.max(1, Number(sz.value) || 1)) }));
      const dr = root.querySelector("#no5-drink"); if (dr) dr.addEventListener("change", () => save({ drink: dr.value }));
      const q = root.querySelector("#no5-q"); if (q) q.addEventListener("input", () => { planQ = q.value; const pos = q.selectionStart; draw(); const q2 = root.querySelector("#no5-q"); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } });
      root.querySelectorAll("[data-plan-add]").forEach((b) => b.addEventListener("click", () => { const p = plan(); if (p.bars.length >= 12) { A.toast(t5("maxBars")); return; } planQ = ""; save({ bars: p.bars.concat([b.getAttribute("data-plan-add")]) }); }));
      root.querySelectorAll("[data-plan-del]").forEach((b) => b.addEventListener("click", () => { const p = plan(); p.bars.splice(Number(b.getAttribute("data-plan-del")), 1); save({ bars: p.bars }); }));
      const cl = root.querySelector("#no5-plan-clear"); if (cl) cl.addEventListener("click", () => save({ bars: [] }));
    }
    if (tab === "wheel") {
      const f = root.querySelector("#no5-name-form");
      if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const inp = root.querySelector("#no5-name"); const v = inp.value.trim().replace(/[<>]/g, "").slice(0, 20); if (!v) return; const w = wheel(); if (w.names.length >= 12) { A.toast(t5("maxNames")); return; } if (w.names.indexOf(v) < 0) w.names.push(v); A.saveJSON(K5.wheel, w); wheelMsg = ""; draw(); const i2 = root.querySelector("#no5-name"); if (i2) i2.focus(); });
      root.querySelectorAll("[data-wdel]").forEach((b) => b.addEventListener("click", () => { const w = wheel(); const nm = w.names.splice(Number(b.getAttribute("data-wdel")), 1)[0]; delete w.counts[nm]; A.saveJSON(K5.wheel, w); wheelMsg = ""; draw(); }));
      root.querySelectorAll("[data-wmode]").forEach((b) => b.addEventListener("click", () => { const w = wheel(); w.mode = b.getAttribute("data-wmode"); A.saveJSON(K5.wheel, w); draw(); }));
      const sp = root.querySelector("#no5-spin"); if (sp) sp.addEventListener("click", spin);
      const rs = root.querySelector("#no5-wreset"); if (rs) rs.addEventListener("click", () => { const w = wheel(); w.counts = {}; w.last = null; A.saveJSON(K5.wheel, w); wheelMsg = ""; draw(); });
    }
    if (tab === "leagues") {
      root.querySelectorAll("[data-lbv]").forEach((b) => b.addEventListener("click", () => { lbView = b.getAttribute("data-lbv"); if (lbView.startsWith("code:")) delete lbCache[lbView]; draw(); }));
      const ts = root.querySelector("#no5-lbtown"); if (ts) ts.addEventListener("change", () => { lbTown = ts.value; draw(); });
      const jf = root.querySelector("#no5-join");
      const doJoin = (code) => lbPost("lb_join", { code }).then((d) => { if (d && d.ok) { const l = myLeagues().filter((x) => x.code !== code); l.unshift({ code, name: d.name || code }); A.saveJSON(K5.leagues, l); lbView = "code:" + code; lbErr = ""; lbJoin = ""; delete lbCache["code:" + code]; } else lbErr = lbErrText(d && d.error); draw(); });
      if (jf) jf.addEventListener("submit", (e) => { e.preventDefault(); const code = root.querySelector("#no5-code").value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(code)) { lbErr = t5("err_no_league"); draw(); return; } doJoin(code); });
      const jb = root.querySelector("#no5-joinbtn"); if (jb) jb.addEventListener("click", () => { if (J() && !J().hasNick()) { J().openPrompt({ compact: false }); return; } doJoin(jb.getAttribute("data-code")); });
      const jx = root.querySelector("#no5-joinx"); if (jx) jx.addEventListener("click", () => { lbJoin = ""; draw(); });
      const pf = root.querySelector("#no5-prize-form");
      if (pf) pf.addEventListener("submit", (e) => { e.preventDefault(); const code = pf.getAttribute("data-code"); const prize = root.querySelector("#no5-prize").value.trim().slice(0, 60);
        lbPost("lb_prize", { code, prize }).then((d) => { if (d && d.ok) { lbErr = ""; delete lbCache["code:" + code]; A.saveJSON(K5.leagues, myLeagues().map((x) => x.code === code ? Object.assign({}, x, { prize: d.prize || "" }) : x)); A.toast(t6("prizeSaved")); } else lbErr = lbErrText(d && d.error); draw(); }); });
      const cf = root.querySelector("#no5-create");
      if (cf) cf.addEventListener("submit", (e) => { e.preventDefault(); const name = root.querySelector("#no5-lname").value.trim().slice(0, 24); const prize = ((root.querySelector("#no5-lprize") || {}).value || "").trim().slice(0, 60);
        lbPost("lb_create", { name, prize }).then((d) => { if (d && d.ok) { const l = myLeagues(); l.unshift({ code: d.code, name: d.name, prize: d.prize || "" }); A.saveJSON(K5.leagues, l); lbView = "code:" + d.code; lbErr = ""; } else lbErr = lbErrText(d && d.error); draw(); }); });
      root.querySelectorAll("[data-lbleave]").forEach((b) => b.addEventListener("click", () => { const code = b.getAttribute("data-lbleave"); lbPost("lb_leave", { code }).then(() => { A.saveJSON(K5.leagues, myLeagues().filter((x) => x.code !== code)); lbView = "public"; draw(); }); }));
    }
    if (tab === "guess") {
      root.querySelectorAll("[data-guess]").forEach((b) => b.addEventListener("click", () => { if (gAns) return; gAns = b.getAttribute("data-guess"); const g = guessState(); g.played++; if (gAns === gq.real) { g.right++; g.streak++; g.best = Math.max(g.best, g.streak); } else g.streak = 0; A.saveJSON(K5.guess, g); draw(); }));
      const nx = root.querySelector("#no5-next"); if (nx) nx.addEventListener("click", () => { gq = null; draw(); });
    }
    if (tab === "bingo") {
      root.querySelectorAll("[data-sq]").forEach((b) => b.addEventListener("click", () => { const v = bingo(); const i = Number(b.getAttribute("data-sq")); const k = v.on.indexOf(i); if (k >= 0) v.on.splice(k, 1); else v.on.push(i); A.saveJSON(K5.bingo, v); gameBump("bingoLines", lines(v.on), true); draw(); }));
      const nc = root.querySelector("#no5-newcard"); if (nc) nc.addEventListener("click", () => { newCard(); draw(); });
    }
  }
  /* ---------- v95.1 My Hawaii Journey: profile, avatar builder + shop, badges, leagues ---------- */
  const J = () => window.PLJourney;
  const T6 = {
    en: {
      wallet: "Earned: {e} pts · To spend: {b} pts", founder: "Founder member", nameReset: "Your name resets in {n} days", noName: "No nickname yet",
      changeNick: "Change nickname", saveNick: "Save", leave: "Leave league", joinLeague: "Join the public league", left: "You left the public league.",
      nickEditAria: "Change your name", nickEditH: "Change your name", nickFree: "Your first name change is free.",
      nickPaid: "A name change costs {n} points. You have {b} to spend.", nickCredit: "You have a Name change ready from the Shop.",
      nickSaved: "Name updated to {nick}.", nickCancel: "Cancel",
      shopNickH: "Name change", shopNickSub: "Change the nickname on your profile and the boards. Your first change is free; after that this costs {n} points each time.",
      shopNickBuy: "Buy · {n} pts", shopNickHave: "You have {n} ready", shopNickBought: "Name change ready. Tap your name on Profile to use it.",
      codeH: "Your recovery code", codeHint: "Keep it safe. On a new phone, use 'Restore with code' to get your nickname, points, badges and items back. No login needed.",
      copy: "Copy", copied: "Copied", newCode: "New code", getCode: "Get my code", restore: "Restore with code", restoreBtn: "Restore",
      custH: "Customise your character", custHint: "Free starter items, or spend points in the shop. Spending never lowers your earned points.",
      p_body: "Body", p_skin: "Skin", p_hair: "Hair", p_hat: "Hats", p_glasses: "Glasses", p_shirt: "Shirts", p_shorts: "Shorts", p_shoes: "Shoes",
      p_outfit: "Costumes", p_acc: "Extras", p_neck: "Necklaces", p_bag: "Bags", p_pet: "Pets", p_frame: "Frames", p_bg: "Backgrounds", p_pins: "Badge pins",
      free: "Free", owned: "Owned", wearing: "Wearing", buy: "Buy · {c} pts", need: "{c} pts", founderOnly: "Founder members only",
      bought: "Bought! Now wearing it.", notEnough: "Not enough points to spend yet.", outfitNote: "An outfit replaces the shirt, shorts and shoes while you wear it.",
      pinsHint: "Wear up to 3 earned badges as pins (free). Badges are never sold.", pinsNone: "Earn a badge to wear it as a pin.",
      showH: "Badge under your name", showNone: "None", showHint: "Pick one earned badge to show on leaderboards.",
      badgesH: "Badges", badgesHow: "How badges work: you earn them by adding, updating and confirming prices, checking in (confirming a price at a bar), visiting new towns, playing the league and the games. Nothing is ever about how much anyone drinks. Tiers: bronze, silver, gold and diamond.",
      howTo: "How to get it", progress: "{n}/{g}", deviceOnly: "Game badge (this phone only, can't be shown on boards)",
      tier_bronze: "Bronze", tier_silver: "Silver", tier_gold: "Gold", tier_diamond: "Diamond",
      lgCardH: "Leagues", lgCardJoined: "#{rank} this season · {pts} pts in 30 days", lgCardNoRank: "No points this season yet", lgCardOpen: "Open leagues", lgCardJoin: "Join the public league",
      bSeason: "Season (5 days)", b30: "30 days", modePub: "Public", modePriv: "Private leagues", howScoring: "How scoring works", privNone: "No private leagues yet. Create one or join with a code below.", bLegends: "Town legends", seasonInfo: "Season {n} · {d} left", d1: "1 day", dN: "{n} days",
      lastWinners: "Last season's winners", emptyH: "The board is waiting for its first players", emptyHint: "Add or confirm a price to score the first points of the season.",
      pinnedYou: "You", rulesH: "Public league rules", rulesBtn: "See the rules and join", rulesJoin: "Join the league", rulesCancel: "Not now",
      r_points: "Points: +25 first price at a bar, or replacing a price 30+ days old · +10 update a price · +5 confirm a price · +5 Been here at a new bar · +1 upvote a bar (downvotes count, 0 points).",
      r_caps: "Daily limits per action: 10 new prices, 10 updates, 10 confirms, 10 Been here, 5 votes.",
      r_pen: "Fair play: a price you added is incorrect if someone on another phone taps the red X and sends a different price while yours was under 30 days old, or an admin declines it. 1st and 2nd: a warning and -10 each. 3rd: points reset to 0. 4th: final warning and -10. 5th: permanent ban. Badges and items are kept until then.",
      r_season: "Seasons last 5 days and then start fresh. The 30-day board shows everything you earned in the last 30 days.",
      r_ties: "Ties: same points means alphabetical order by nickname.",
      r_public: "Public: only your nickname, character and points. No login, no email, no location.",
      r_leave: "Leave any time from Profile. Nicknames last 30 days, then you pick a new one. Your points stay with this phone.",
      r_never: "Nothing ever scores how much anyone drinks.",
      share: "Share code", shareText: "Join my PintHawaii league with code {code}", copiedCode: "Code copied",
      prizeL: "Winner gets", prizePh: "Optional, e.g. bragging rights", prizeNote: "Prize is between your group, not from PintHawaii", prizeSave: "Save prize", prizeSaved: "Prize saved", prizeEdit: "Change prize",
      prizeRude: "Choose a different prize", prizeDrink: "Sorry, we can't show drink-related prizes. Please choose another prize", needNick: "Pick a nickname first, then you can join or create leagues",
      joinH: "Join “{name}”", joinMembers: "{n} players", joinBtn: "Join this league", joinNickFirst: "Pick a nickname to join", myLeaguesH: "Your private leagues"
    },
    es: {
      wallet: "Ganados: {e} pts · Para gastar: {b} pts", founder: "Miembro fundador", nameReset: "Tu nombre se reinicia en {n} días", noName: "Aún sin apodo",
      changeNick: "Cambiar apodo", saveNick: "Guardar", leave: "Salir de la liga", joinLeague: "Únete a la liga pública", left: "Has salido de la liga pública.",
      nickEditAria: "Cambiar tu nombre", nickEditH: "Cambia tu nombre", nickFree: "El primer cambio de nombre es gratis.",
      nickPaid: "Cambiar el nombre cuesta {n} puntos. Tienes {b} para gastar.", nickCredit: "Tienes un cambio de nombre listo de la Tienda.",
      nickSaved: "Nombre actualizado a {nick}.", nickCancel: "Cancelar",
      shopNickH: "Cambio de nombre", shopNickSub: "Cambia el apodo de tu perfil y de las clasificaciones. El primer cambio es gratis; después cuesta {n} puntos cada vez.",
      shopNickBuy: "Comprar · {n} pts", shopNickHave: "Tienes {n} listo(s)", shopNickBought: "Cambio de nombre listo. Toca tu nombre en Perfil para usarlo.",
      codeH: "Tu código de recuperación", codeHint: "Guárdalo bien. En un móvil nuevo usa 'Recuperar con código' para recuperar tu apodo, puntos, insignias y objetos. Sin registro.",
      copy: "Copiar", copied: "Copiado", newCode: "Código nuevo", getCode: "Ver mi código", restore: "Recuperar con código", restoreBtn: "Recuperar",
      custH: "Personaliza tu personaje", custHint: "Objetos gratis para empezar, o gasta puntos en la tienda. Gastar nunca baja tus puntos ganados.",
      p_body: "Cuerpo", p_skin: "Piel", p_hair: "Pelo", p_hat: "Sombreros", p_glasses: "Gafas", p_shirt: "Camisetas", p_shorts: "Pantalones", p_shoes: "Calzado",
      p_outfit: "Disfraces", p_acc: "Extras", p_neck: "Collares", p_bag: "Bolsas", p_pet: "Mascotas", p_frame: "Marcos", p_bg: "Fondos", p_pins: "Pines de insignias",
      free: "Gratis", owned: "Tuyo", wearing: "Puesto", buy: "Comprar · {c} pts", need: "{c} pts", founderOnly: "Solo miembros fundadores",
      bought: "¡Comprado! Ya lo llevas puesto.", notEnough: "Aún no tienes puntos suficientes para gastar.", outfitNote: "Un disfraz sustituye la camiseta, el pantalón y el calzado mientras lo llevas.",
      pinsHint: "Lleva hasta 3 insignias ganadas como pines (gratis). Las insignias nunca se venden.", pinsNone: "Gana una insignia para llevarla como pin.",
      showH: "Insignia bajo tu nombre", showNone: "Ninguna", showHint: "Elige una insignia ganada para mostrarla en las clasificaciones.",
      badgesH: "Insignias", badgesHow: "Cómo funcionan: se ganan añadiendo, actualizando y confirmando precios, haciendo check-in (confirmar un precio en un bar), visitando pueblos nuevos, jugando en la liga y en los juegos. Nada tiene que ver con cuánto se bebe. Niveles: bronce, plata, oro y diamante.",
      howTo: "Cómo conseguirla", progress: "{n}/{g}", deviceOnly: "Insignia de juego (solo en este móvil, no se muestra en las clasificaciones)",
      tier_bronze: "Bronce", tier_silver: "Plata", tier_gold: "Oro", tier_diamond: "Diamante",
      lgCardH: "Ligas", lgCardJoined: "#{rank} esta temporada · {pts} pts en 30 días", lgCardNoRank: "Aún sin puntos esta temporada", lgCardOpen: "Abrir ligas", lgCardJoin: "Únete a la liga pública",
      bSeason: "Temporada (5 días)", b30: "30 días", modePub: "Pública", modePriv: "Ligas privadas", howScoring: "Cómo se puntúa", privNone: "Aún no tienes ligas privadas. Crea una o únete con un código abajo.", bLegends: "Leyendas del pueblo", seasonInfo: "Temporada {n} · quedan {d}", d1: "1 día", dN: "{n} días",
      lastWinners: "Ganadores de la temporada pasada", emptyH: "La clasificación espera a sus primeros jugadores", emptyHint: "Añade o confirma un precio para sumar los primeros puntos de la temporada.",
      pinnedYou: "Tú", rulesH: "Normas de la liga pública", rulesBtn: "Ver normas y unirme", rulesJoin: "Unirme a la liga", rulesCancel: "Ahora no",
      r_points: "Puntos: +25 primer precio de un bar, o sustituir un precio de más de 30 días · +10 actualizar un precio · +5 confirmar un precio · +5 He estado en un bar nuevo · +1 voto positivo a un bar (los negativos cuentan, 0 puntos).",
      r_caps: "Límites diarios por acción: 10 precios nuevos, 10 actualizaciones, 10 confirmaciones, 10 He estado, 5 votos.",
      r_pen: "Juego limpio: un precio tuyo es incorrecto si alguien desde otro móvil toca la X roja y envía un precio distinto cuando el tuyo tenía menos de 30 días, o si lo rechaza un administrador. 1.º y 2.º: un aviso y -10 cada uno. 3.º: tus puntos vuelven a 0. 4.º: último aviso y -10. 5.º: bloqueo permanente. Hasta entonces conservas insignias y objetos.",
      r_season: "Las temporadas duran 5 días y luego empiezan de cero. La clasificación de 30 días muestra todo lo ganado en los últimos 30 días.",
      r_ties: "Empates: con los mismos puntos se ordena alfabéticamente por apodo.",
      r_public: "Público: solo tu apodo, tu personaje y tus puntos. Sin registro, sin email, sin ubicación.",
      r_leave: "Sal cuando quieras desde Perfil. Los apodos duran 30 días y luego eliges otro. Tus puntos se quedan en este móvil.",
      r_never: "Nunca se puntúa cuánto bebe nadie.",
      share: "Compartir código", shareText: "Únete a mi liga de PintHawaii con el código {code}", copiedCode: "Código copiado",
      prizeL: "El ganador se lleva", prizePh: "Opcional, p. ej. presumir", prizeNote: "El premio es cosa de tu grupo, no de PintHawaii", prizeSave: "Guardar premio", prizeSaved: "Premio guardado", prizeEdit: "Cambiar premio",
      prizeRude: "Elige otro premio", prizeDrink: "Lo sentimos, no podemos mostrar premios relacionados con bebidas. Elige otro premio", needNick: "Elige un apodo primero y luego podrás unirte a ligas o crearlas",
      joinH: "Únete a «{name}»", joinMembers: "{n} jugadores", joinBtn: "Unirme a esta liga", joinNickFirst: "Elige un apodo para unirte", myLeaguesH: "Tus ligas privadas"
    }
  };
  function t6(k, v) { const d = T6[A.state.lang === "es" ? "es" : "en"]; let s = d[k] != null ? d[k] : (T6.en[k] != null ? T6.en[k] : k); if (v) Object.keys(v).forEach((x) => { s = s.split("{" + x + "}").join(v[x]); }); return s; }
  const ITEM_NAMES = {
    en: { male: "Male", female: "Female", short: "Short", long: "Long", bald: "Bald", ponytail: "Ponytail", curly: "Curly", bun: "Bun", afro: "Afro", mullet: "Mullet", beard: "Ginger beard", mohawk: "Mohawk",
      none: "None", cap: "Cap", bucket: "Bucket hat", straw: "Straw hat", sunhat: "Sun hat", chef: "Chef hat", pirate: "Pirate hat", crown: "Crown",
      round: "Round", aviator: "Aviators", heart: "Hearts", star: "Stars", teeteal: "Teal tee", teeorange: "Orange tee", vest: "Vest", stripes: "Stripes", lanza: "LANZA tee", hawaiian: "Hawaiian", beanie: "Beanie", visor: "Visor", bandana: "Bandana", party: "Party hat", cowboy: "Cowboy hat", flowercrown: "Flower crown", sombrero: "Sombrero", timanfaya: "Timanfaya hat", captain: "Captain hat", viking: "Viking helmet", neon: "Neon shades", mirror: "Mirror shades", snorkel: "Snorkel mask", polo: "Polo shirt", neontee: "Neon tee", camo: "Camo", surf: "Surf tee", tiedye: "Tie-dye tee", volcano: "Volcano tee", football: "Football shirt", lovelz: "I ♥ LZ tee", red: "Red", pink: "Pink", denim: "Denim", tropical: "Tropical", map: "Island map", bucket: "Bucket & spade", towel: "Beach towel", frisbee: "Frisbee", umbrella: "Beach umbrella", timple: "Timple", whistle: "Whistle", shells: "Shell necklace", lei: "Flower lei", silverchain: "Silver chain", goldchain: "Gold chain", bling: "Big bling", tote: "Tote bag", bumbag: "Bum bag", beachbag: "Beach bag", backpack: "Backpack", fish: "Fish", crab: "Crab", gecko: "Gecko", dog: "Dog", cat: "Cat", goat: "Goat", parrot: "Parrot", turtle: "Turtle", dolphin: "Dolphin", camel: "Camel", fwaves: "Waves frame", fneon: "Neon frame", fstars: "Stars frame", fgold: "Gold frame", flava: "Lava frame", fdiamond: "Diamond frame", palms: "Palm beach", harbour: "Harbour", famara: "Famara", nightsky: "Night sky", timanfayabg: "Timanfaya", jameos: "Jameos del Agua", speedo: "Lifeguard", mankini: "Superhero", resident: "Island resident", recruitcap: "Recruiter cap", goldcrown: "Gold recruiter crown", goldstar: "Gold star shades", gold: "Gold", founder: "Founder T-shirt",
      blue: "Blue", khaki: "Khaki", floral: "Floral", flipflops: "Flip-flops", shades: "Sunglasses", trainers: "Trainers", sandals: "Sandals", boots: "Boots",
      sunscreen: "Sun cream", camera: "Camera", float: "Rubber ring", medal: "Medal", surfboard: "Surfboard", sand: "Sand", sky: "Sky", beach: "Beach", sunset: "Sunset", volcano: "Volcano",
      banana: "Banana suit", speedo: "Sunburnt Speedo tourist", lobster: "Lobster costume", flamingo: "Inflatable flamingo", canarian: "Canarian straw hat & poncho", dino: "Dinosaur onesie", lucha: "Lucha mask & cape", mankini: "Mankini over a wetsuit", pirate_o: "Pirate captain" },
    es: { male: "Hombre", female: "Mujer", short: "Corto", long: "Largo", bald: "Calvo", ponytail: "Coleta", curly: "Rizado", bun: "Moño", afro: "Afro", mullet: "Mullet", beard: "Barba pelirroja", mohawk: "Cresta",
      none: "Nada", cap: "Gorra", bucket: "Gorro de pescador", straw: "Sombrero de paja", sunhat: "Pamela", chef: "Gorro de chef", pirate: "Sombrero pirata", crown: "Corona",
      round: "Redondas", aviator: "Aviador", heart: "Corazones", star: "Estrellas", teeteal: "Camiseta turquesa", teeorange: "Camiseta naranja", vest: "Camiseta de tirantes", stripes: "Rayas", lanza: "Camiseta LANZA", hawaiian: "Hawaiana", beanie: "Gorro de lana", visor: "Visera", bandana: "Pañuelo", party: "Gorro de fiesta", cowboy: "Sombrero vaquero", flowercrown: "Corona de flores", sombrero: "Sombrero mexicano", timanfaya: "Gorro Timanfaya", captain: "Gorra de capitán", viking: "Casco vikingo", neon: "Gafas neón", mirror: "Gafas espejo", snorkel: "Gafas de buceo", polo: "Polo", neontee: "Camiseta neón", camo: "Camuflaje", surf: "Camiseta surf", tiedye: "Camiseta tie-dye", volcano: "Camiseta volcán", football: "Camiseta de fútbol", lovelz: "Camiseta I ♥ LZ", red: "Rojo", pink: "Rosa", denim: "Vaquero", tropical: "Tropical", map: "Mapa de la isla", bucket: "Cubo y pala", towel: "Toalla de playa", frisbee: "Frisbi", umbrella: "Sombrilla", timple: "Timple", whistle: "Silbato", shells: "Collar de conchas", lei: "Collar de flores", silverchain: "Cadena de plata", goldchain: "Cadena de oro", bling: "Gran collar dorado", tote: "Bolsa de tela", bumbag: "Riñonera", beachbag: "Bolsa de playa", backpack: "Mochila", fish: "Pez", crab: "Cangrejo", gecko: "Perenquén", dog: "Perro", cat: "Gato", goat: "Cabra", parrot: "Loro", turtle: "Tortuga", dolphin: "Delfín", camel: "Camello", fwaves: "Marco olas", fneon: "Marco neón", fstars: "Marco estrellas", fgold: "Marco dorado", flava: "Marco lava", fdiamond: "Marco diamante", palms: "Playa con palmeras", harbour: "Puerto", famara: "Famara", nightsky: "Cielo nocturno", timanfayabg: "Timanfaya", jameos: "Jameos del Agua", speedo: "Socorrista", mankini: "Superhéroe", resident: "Residente de la isla", recruitcap: "Gorra de reclutador", goldcrown: "Corona dorada de reclutador", goldstar: "Gafas de estrella doradas", gold: "Dorado", founder: "Camiseta de fundador",
      blue: "Azul", khaki: "Caqui", floral: "Flores", flipflops: "Chanclas", shades: "Gafas de sol", trainers: "Zapatillas", sandals: "Sandalias", boots: "Botas",
      sunscreen: "Crema solar", camera: "Cámara", float: "Flotador", medal: "Medalla", surfboard: "Tabla de surf", sand: "Arena", sky: "Cielo", beach: "Playa", sunset: "Atardecer", volcano: "Volcán",
      banana: "Disfraz de plátano", speedo: "Turista quemado en bañador", lobster: "Disfraz de langosta", flamingo: "Flamenco hinchable", canarian: "Sombrero canario y poncho", dino: "Pijama de dinosaurio", lucha: "Máscara y capa de luchador", mankini: "Mankini sobre neopreno", pirate_o: "Capitán pirata" }
  };
  function itemName(part, id) { const d = ITEM_NAMES[A.state.lang === "es" ? "es" : "en"]; const n2 = NAMES2[A.state.lang === "es" ? "es" : "en"][part + ":" + id]; if (n2) return n2; if (part === "skin") return A.t("no_skin") !== "no_skin" ? id : (A.state.lang === "es" ? "Tono " : "Tone ") + id.slice(1); if (part === "outfit" && id === "pirate") return d.pirate_o; return d[id] || id; }
  const PARTS = ["body", "skin", "hair", "hat", "glasses", "shirt", "shorts", "shoes", "outfit", "acc", "neck", "bag", "pet", "frame", "bg", "pins", "shape", "haircol", "cape"];
  let custPart = "hat", rulesOpen = false, codeShown = false, lbBoard = "season", lbMode = "public";
  function wallet() { const m = J() && J().me; return (m && m.ok && m.wallet) || { earned: 0, balance: 0, owned: [], founder: null, badge: null }; }
  function gamesStats() { const g = A.loadJSON("pinthawaii.v951.games", {}) || {}; const gs = guessState(); return { guessRight: gs.right, guessBest: gs.best, bingoLines: Number(g.bingoLines) || 0, spins: Number(g.spins) || 0 }; }
  function badgeStats() {
    const m = J() && J().me; const s = Object.assign({}, (m && m.ok && m.badgeStats) || {});
    if (!m || !m.ok) { const st = window.PLStore ? PLStore.myStats() : { prices: 0, pioneer: [] }; s.prices = st.prices; s.pioneer = (st.pioneer || []).filter((x) => x.status === "confirmed").length; }
    return Object.assign(s, gamesStats());
  }
  function badgeDefs() { const c = J() && J().cat; return (c && c.badges) || []; }
  function earnedServerBadges() { const s = badgeStats(); return badgeDefs().filter((b) => b.server && (Number(s[b.stat]) || 0) >= b.goal).map((b) => b.id); }
  function bName(b) { return A.state.lang === "es" ? b.es : b.en; }
  function founderPill(on) { return on ? ` <span class="pl-star" aria-hidden="true">★</span><span class="pl-founder-pill">${esc(t6("founder"))}</span>` : ""; }
  function badgeChip(id) { const b = badgeDefs().find((x) => x.id === id); return b ? `<span class="pl-badge-chip pl-tier-${b.tier}">${esc(bName(b))}</span>` : ""; }
  function leagueCardHtml() {
    const me = J() && J().me; const joined = !!(J() && J().hasNick());
    return `<a class="card no-card pl-league-card" id="pl-league-card" href="#/nightout/leagues"><span class="pl-league-ico" aria-hidden="true">🏆</span>
      <span><strong>${esc(t6("lgCardH"))}</strong><small>${esc(joined ? (me && me.me && me.me.rank ? t6("lgCardJoined", { rank: me.me.rank, pts: me.me30 ? me.me30.points : 0 }) : t6("lgCardNoRank")) : t6("lgCardJoin"))}</small></span>
      <span class="btn btn-sun btn-sm">${esc(t6("lgCardOpen"))}</span></a>`;
  }
  const T6X = {
    en: { customise: "Customise", shop: "Shop", myProfile: "My profile", toSpend: "to spend", savedNote: "No account needed - saved on this phone", savedNoteCompact: "Saved on this phone, no account needed", myBadges: "My badges", livePlayers: "{n} players in the game · {a} active today", modeIsland: "Island", modeTown: "My town", movedUp: "↑{n} places this week", movedDown: "↓{n} places this week", leagueRank: "League rank #{n}", statsPaneH: "Your stats", paneBack: "Back", badgesTap: "Badges",
      earnedL: "Earned", allBadges: "All badges and how to get them", funnyOutfits: "Funny outfits", curBal: "Current balance", collect: "Collect points. Unlock awesome.", keepGoing: "Keep going! 🔥",
      buyBtn: "Buy 🛒", confirmBuy: "Tap again to buy", saveUp: "Save up", wear: "Wear", wearingL: "Wearing ✓", moreInShop: "More in the Shop", nameCardH: "Your name and recovery",
      shopEmpty: "You own everything here. Nice!", custEmpty: "Nothing here yet. Find more in the Shop.", c_outfit: "Outfits", c_hat: "Hats", c_glasses: "Glasses", c_hair: "Hair", c_shirt: "Shirts", c_shorts: "Shorts", c_shoes: "Shoes", c_acc: "Extras", c_bg: "Backgrounds",
      ptsN: "{n} pts", ltH: "Lifetime account", ltSub: "Keep your nickname for good (no 30-day reset) and get a Lifetime marker on the boards.", ltLocked: "Locked: meet all 4 to unlock",
      ltReqPoints: "{h}/{n} points to spend", ltReqCorrect: "{h}/{n} correct prices (not declined; unchallenged for 7 days or confirmed by someone else)", ltReqBars: "{h}/{n} different bars priced", ltReqDecl: "{h} declines (max {n})",
      ltBuy: "Unlock · {n} pts", ltOwned: "You have a Lifetime account ✓", ltDone: "Lifetime account unlocked! Your nickname is yours for good.", lifetime: "Lifetime",
      earnedPts: "Points earned", pcardOpen: "Player card: {n}", pcPts: "Points", pcPrices: "Prices approved", pcUp: "Upvotes received", pcDown: "Downvotes received", pcBadges: "Badges", pcConfirms: "Prices checked", pcBeen: "Bars visited", pcVotes: "Bar votes", inviteFriend: "Invite a friend", inviteBar: "Invite a bar", qBarInvH: "Invite a bar (repeatable)", qBarInv: "{a} bars approved · {p} pts earned · {w} waiting for approval", pendingPts: "+{n} pending approval" },
    es: { customise: "Personalizar", shop: "Tienda", myProfile: "Mi perfil", toSpend: "para gastar", savedNote: "Sin cuenta: se guarda en este móvil", savedNoteCompact: "Se guarda en este móvil, sin cuenta", myBadges: "Mis insignias", livePlayers: "{n} jugadores en el juego · {a} activos hoy", modeIsland: "Isla", modeTown: "Mi localidad", movedUp: "↑{n} puestos esta semana", movedDown: "↓{n} puestos esta semana", leagueRank: "Puesto en la liga #{n}", statsPaneH: "Tus estadísticas", paneBack: "Volver", badgesTap: "Insignias",
      earnedL: "Ganada", allBadges: "Todas las insignias y cómo conseguirlas", funnyOutfits: "Disfraces divertidos", curBal: "Saldo actual", collect: "Gana puntos. Desbloquea lo mejor.", keepGoing: "¡Sigue así! 🔥",
      buyBtn: "Comprar 🛒", confirmBuy: "Toca otra vez para comprar", saveUp: "Ahorra", wear: "Poner", wearingL: "Puesto ✓", moreInShop: "Más en la Tienda", nameCardH: "Tu nombre y recuperación",
      shopEmpty: "Ya lo tienes todo aquí. ¡Genial!", custEmpty: "Aún no hay nada aquí. Encuentra más en la Tienda.", c_outfit: "Disfraces", c_hat: "Sombreros", c_glasses: "Gafas", c_hair: "Pelo", c_shirt: "Camisetas", c_shorts: "Pantalones", c_shoes: "Calzado", c_acc: "Extras", c_bg: "Fondos",
      ptsN: "{n} pts", ltH: "Cuenta de por vida", ltSub: "Conserva tu apodo para siempre (sin reinicio a los 30 días) y luce la marca De por vida en las clasificaciones.", ltLocked: "Bloqueada: cumple los 4 requisitos",
      ltReqPoints: "{h}/{n} puntos para gastar", ltReqCorrect: "{h}/{n} precios correctos (no rechazados; sin quejas durante 7 días o confirmados por otra persona)", ltReqBars: "{h}/{n} bares distintos con precio", ltReqDecl: "{h} rechazos (máx. {n})",
      ltBuy: "Desbloquear · {n} pts", ltOwned: "Tienes una cuenta de por vida ✓", ltDone: "¡Cuenta de por vida desbloqueada! Tu apodo es tuyo para siempre.", lifetime: "De por vida",
      earnedPts: "Puntos ganados", pcardOpen: "Ficha del jugador: {n}", pcPts: "Puntos", pcPrices: "Precios aprobados", pcUp: "Votos positivos recibidos", pcDown: "Votos negativos recibidos", pcBadges: "Insignias", pcConfirms: "Precios comprobados", pcBeen: "Bares visitados", pcVotes: "Votos a bares", inviteFriend: "Invita a un amigo", inviteBar: "Invita a un bar", qBarInvH: "Invita a un bar (repetible)", qBarInv: "{a} bares aprobados · {p} pts ganados · {w} pendientes de aprobación", pendingPts: "+{n} pendientes de aprobación" }
  };
  Object.keys(T6X).forEach((l) => Object.assign(T6[l], T6X[l]));
  /* v95.1: Shop categories come from data (journey951.json shopCats: id, ico, en/es, parts[], lifetime). Add an item = add it to parts + its art. */
  const SHOP_CATS_DEF = [{ id: "clothes", ico: "👕", en: "Clothes", es: "Ropa", parts: ["shirt", "shorts", "shoes"] }, { id: "hats", ico: "🧢", en: "Hats & hair", es: "Gorros y pelo", parts: ["hat", "hair"] },
    { id: "acc", ico: "🕶️", en: "Accessories", es: "Accesorios", parts: ["glasses", "acc"] }, { id: "bg", ico: "🏝️", en: "Backgrounds", es: "Fondos", parts: ["bg"] }, { id: "special", ico: "⭐", en: "Special", es: "Especial", parts: ["outfit"], lifetime: true }];
  function shopCats() { const c = J() && J().cat; const l = c && Array.isArray(c.shopCats) && c.shopCats.length ? c.shopCats : SHOP_CATS_DEF; return l.filter((x) => x && x.id && Array.isArray(x.parts)); }
  function shopCatDef(id) { return shopCats().find((x) => x.id === id) || shopCats()[0]; }
  function shopCatName(x) { return A.state.lang === "es" ? (x.es || x.en || x.id) : (x.en || x.id); }
  function catOfPart(part) { const x = shopCats().find((c) => c.parts.indexOf(part) >= 0); return x ? x.id : ""; }
  let shopCat = "hot", pendingBuy = "";
  function curSub() { const p = (location.hash || "").replace(/^#\/?/, "").split("/"); return p[0] === "nightout" && p[1] === "me" ? (p[2] || "") : ""; }
  function owns(o, part, w) { return !!(o.free || (o.founder && w.founder) || (w.owned || []).indexOf(part + ":" + o.id) >= 0); }
  function previewCfg(cfg, part, id) { const prev = Object.assign({}, cfg, { [part]: id }); if (["shirt", "shorts", "shoes", "hat", "glasses", "hair", "haircol", "neck", "cape"].indexOf(part) >= 0) prev.outfit = "none"; if (part === "hair" || part === "haircol") prev.hat = "none"; return prev; }   // v95.1e: show the hair, not the hat
  function artMode(part) { return ["bg", "body", "skin", "shorts", "shoes", "outfit", "acc", "shirt", "bag", "pet", "frame", "neck"].indexOf(part) >= 0 ? "full" : "crop"; }
  function nickChangeState() {
    const Jn = J(); const st = Jn && Jn.me && Jn.me.nickChange;
    const cost = (st && st.cost) || ((Jn && Jn.cat && Jn.cat.nameChange && Jn.cat.nameChange.cost) || 1000);
    const balance = st && st.balance != null ? st.balance : wallet().balance;
    return { free: !!(st && st.free), cost, credits: (st && st.credits) || 0, balance };
  }
  function nickChangeNote() {
    const st = nickChangeState();
    if (st.free) return t6("nickFree");
    if (st.credits > 0) return t6("nickCredit");
    return t6("nickPaid", { n: st.cost, b: st.balance });
  }
  function nameChangeHtml(w) {
    const st = nickChangeState(); const key = "nick:change";
    const have = st.credits > 0 ? `<p class="pl-nc-have">${esc(t6("shopNickHave", { n: st.credits }))}</p>` : "";
    const btn = w.balance >= st.cost
      ? `<button type="button" class="pl-sbtn ${pendingBuy === key ? "confirm" : "buy"}" data-buy="${key}" id="pl-nc-buy">${esc(pendingBuy === key ? t6("confirmBuy") : t6("shopNickBuy", { n: st.cost }))}</button>`
      : `<button type="button" class="pl-sbtn saveup" disabled aria-disabled="true" id="pl-nc-buy">${esc(t6("saveUp"))}</button>`;
    return `<div class="card no-card pl-namechange" id="pl-namechange"><h2>${esc(t6("shopNickH"))} <span class="pl-sprice">${esc(t6("ptsN", { n: st.cost }))}</span></h2><p class="bar-meta">${esc(t6("shopNickSub", { n: st.cost }))}</p>${have}${btn}</div>`;
  }
  function openNickSheet() {
    const Jn = J(); if (!Jn || typeof Jn.openSheet !== "function") return;
    const me = Jn.me; const nick = (me && me.ok && me.nick) || profile().nick || "";
    if (!nick) return;
    const el = Jn.openSheet("pl-nick-sheet", `<button type="button" class="pl-sheet-x" data-pl-close aria-label="${esc(Jn.L("close"))}">×</button>
      <h2 id="pl-nick-sheet-h">${esc(t6("nickEditH"))}</h2>
      <p class="pl-sheet-msg">${esc(nickChangeNote())}</p>
      <form id="pl-nick-edit">
        <label for="pl-nick-edit-in">${esc(t6("changeNick"))}</label>
        <input id="pl-nick-edit-in" type="text" maxlength="20" autocomplete="nickname" value="${esc(nick)}" aria-labelledby="pl-nick-sheet-h">
        <p class="form-error" id="pl-nick-edit-err" role="alert" hidden></p>
        <p class="pl-sheet-actions"><button type="submit" class="btn btn-sun btn-block" id="pl-nick-edit-save">${esc(t6("saveNick"))}</button>
        <button type="button" class="btn btn-ghost btn-block" data-pl-close>${esc(t6("nickCancel"))}</button></p>
      </form>`);
    const form = el.querySelector("#pl-nick-edit");
    const err = el.querySelector("#pl-nick-edit-err");
    const inp = el.querySelector("#pl-nick-edit-in");
    if (inp) requestAnimationFrame(() => { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } });
    if (form) form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = (inp && inp.value || "").trim();
      if (err) { err.hidden = true; err.textContent = ""; }
      Jn.saveNick(v, null, !!(Jn.me && Jn.me.adult)).then((d) => {
        if (d && d.ok) { invalidateBoard(); if (Jn.closeSheet) Jn.closeSheet(); A.toast(t6("nickSaved", { nick: d.nick || v })); draw(); }
        else if (err) { err.textContent = Jn.errText(d); err.hidden = false; }
      });
    });
  }
  function profileHtml() {
    const Jn = J(); const me = Jn && Jn.me; const w = wallet(); const p = profile(); const nick = (me && me.ok) ? me.nick : (A.loadJSON(K5.lbOn, false) ? p.nick : "");
    const show = w.badge ? badgeDefs().find((b) => b.id === w.badge) : null;
    const s = badgeStats(); const defs = badgeDefs();
    const star = w.founder ? ' <span class="pl-gold-star" aria-hidden="true">★</span>' : "";
    const nameEl = nick
      ? `<button type="button" class="pl-pname pl-pname-edit" id="pl-edit-nick" aria-label="${esc(t6("nickEditAria"))}">${esc(nick)}${star}<span class="pl-pname-pen" aria-hidden="true">✎</span></button>`
      : `<span class="pl-pname no-nick">${esc(t6("noName"))}${star}</span>`;
    const nameCard = `<div class="card no-card" id="pl-namecard"><h2>${esc(t6("nameCardH"))}</h2>
        ${me && me.ok && me.nickDaysLeft ? `<p class="pl-name-reset" id="pl-name-reset">${esc(t6("nameReset", { n: me.nickDaysLeft }))}</p>` : ""}
        <p class="pl-wallet" id="pl-wallet">${esc(t6("wallet", { e: w.earned, b: w.balance }))}</p>
        <form id="pl-nick-change" class="pl-row-wrap"><label for="no-nick">${esc(nick ? t6("changeNick") : tt("nick"))}</label>
          <div class="pl-row"><input id="no-nick" type="text" maxlength="20" autocomplete="off" value="${esc(nick || p.nick)}" placeholder="${esc(tt("nickPh"))}"><button class="btn btn-sun btn-sm" type="submit">${esc(nick ? t6("saveNick") : t6("joinLeague"))}</button></div>
          <p class="pl-public-note">${Jn ? esc(Jn.L("publicNick")) : ""}</p>
          ${nick ? `<p class="bar-meta" id="pl-nick-price">${esc(nickChangeNote())}</p>` : ""}
          ${me && me.ok && me.adult ? "" : (Jn ? Jn.adultHtml("pl-adult-p") : "")}
          <p class="form-error" id="pl-nick-err" role="alert" hidden></p></form>
        ${nick ? `<p><button type="button" class="btn btn-ghost btn-sm" id="pl-leave">${esc(t6("leave"))}</button></p>` : ""}
        ${codeBoxHtml()}${deleteHtml()}</div>`;
    const st = window.PLStore ? PLStore.myStats() : { prices: 0, pending: 0, pioneer: [] };
    if (profilePaneMode === "badges") {
      return `<div class="pl-pane" id="pl-pane-badges"><button type="button" class="pl-pane-back" id="pl-pane-back"><span aria-hidden="true">←</span> ${esc(t6("paneBack"))}</button>${badgesHtml()}</div>`;
    }
    if (profilePaneMode === "stats") {
      return `<div class="pl-pane" id="pl-pane-stats"><button type="button" class="pl-pane-back" id="pl-pane-back"><span aria-hidden="true">←</span> ${esc(t6("paneBack"))}</button>
        <h2>${esc(t6("statsPaneH"))}</h2>
        ${myStatsHtml(me, w)}${pendingPtsHtml(me)}${profileExtrasHtml()}
        ${leagueCardHtml()}${nameCard}${pioneerHtml(st)}${beenHtml()}${huntHtml()}</div>`;
    }
    const rank = me && me.ok ? ((me.me && me.me.rank) || me.rank) : null;
    const rankLine = rank ? `<span class="pl-league-rank">${esc(t6("leagueRank", { n: rank }))}</span>` : "";
    const earned = defs.filter((b) => (Number(s[b.stat]) || 0) >= b.goal);
    const dots = earned.slice(0, 8).map((b) => `<span class="pl-badge-dot pl-tier-${b.tier}" title="${esc(bName(b))}" aria-hidden="true">${b.tier === "diamond" ? "💎" : "🏅"}</span>`).join("");
    const extra = earned.length > 8 ? `<span class="pl-badges-more">+${earned.length - 8}</span>` : "";
    return `<div class="card no-card pl-pcard pl-pcard-compact" id="pl-profile" data-open-stats="1">
        <div class="pl-hero" id="pl-hero">${Jn ? Jn.avatarHtml(Jn.myCfg(), "full") : ""}</div>
        <div class="pl-pcard-info">
          ${nameEl}
          ${w.founder ? `<span class="pl-founder-pill"><span aria-hidden="true">★</span> ${esc(t6("founder"))}</span>` : ""}
          ${me && me.ok && me.lifetime && me.lifetime.owned ? `<span class="pl-life-pill" id="pl-life-pill">∞ ${esc(t6("lifetime"))}</span>` : ""}
          ${show ? `<span class="pl-show-pill pl-tier-${show.tier}" id="pl-show-pill">${show.tier === "diamond" ? "💎" : "🏅"} ${esc(bName(show))}</span>` : ""}
          <div class="pl-coinrow"><span class="pl-coin" aria-hidden="true">P</span><span class="pl-pts-big" id="pl-balance">${w.balance} <small>pts</small></span></div>
          <span class="pl-pts-label">${esc(t6("toSpend"))}</span>
          ${pendingPtsHtml(me)}
          ${rankLine}
          <span class="pl-saved-note">${esc(t6("savedNoteCompact"))}</span>
        </div>
      </div>
      <div class="pl-cta-row"><a class="pl-btn-green" href="#/nightout/me/customise" id="pl-go-cust">${esc(t6("customise"))}</a><a class="pl-btn-orange" href="#/nightout/me/shop" id="pl-go-shop">${esc(t6("shop"))}</a></div>
      <div class="pl-cta-row pl-qe-row"><button type="button" class="pl-btn-ghost pl-btn-big" data-earn-open id="pl-earn-btn">${esc(t6("earnBtn"))}</button><a class="pl-btn-ghost pl-btn-big" href="#/nightout/quests" id="pl-quests-btn">${esc(t5("tab_quests"))}</a></div>
      <button type="button" class="pl-badges-strip" id="pl-badges-strip" aria-label="${esc(t6("badgesH"))}">
        <span class="pl-badges-lbl">${esc(t6("badgesTap"))}</span>${dots || ""} ${extra}
      </button>`;
  }

  function codeBoxHtml() {
    const rc = A.loadJSON("pinthawaii.v951.rc", "");
    return `<div class="pl-code-box" id="pl-code-box"><strong>${esc(t6("codeH"))}</strong><p class="bar-meta">${esc(t6("codeHint"))}</p>
        ${rc ? `<p class="pl-row"><code class="pl-code" id="pl-code-val">${esc(codeShown ? rc : "•••••" + rc.slice(5))}</code>
          <button type="button" class="btn btn-ghost btn-sm" id="pl-code-show">${esc(codeShown ? t6("copy") : t6("getCode"))}</button></p>` : `<p><button type="button" class="btn btn-ghost btn-sm" id="pl-code-new">${esc(t6("getCode"))}</button></p>`}
        <details class="pl-restore"><summary>${esc(t6("restore"))}</summary><form id="pl-restore2" class="pl-row"><input id="pl-code2" maxlength="11" autocomplete="off" autocapitalize="characters" placeholder="XXXXX-XXXXX" aria-label="${esc(t6("restore"))}"><button class="btn btn-sea btn-sm" type="submit">${esc(t6("restoreBtn"))}</button></form><p class="form-error" id="pl-code2-err" role="alert" hidden></p></details>
      </div>`;
  }
  function subTop() { return `<div class="pl-subtop"><a class="pl-back" href="#/nightout/me" id="pl-back"><span aria-hidden="true">←</span><span>${esc(t6("myProfile"))}</span></a><span class="pl-jx-pts" id="pl-sub-pts">${wallet().balance} pts<small>${esc(t6("toSpend"))}</small></span></div>`; }
  function catsHtml(list, cur, attr) { return `<div class="pl-cats" role="tablist">${list.map(([k, ico]) => `<button type="button" class="pl-cat ${cur === k ? "on" : ""}" ${attr}="${k}" role="tab" aria-selected="${cur === k}"><span class="pl-cat-ico" aria-hidden="true">${ico}</span>${esc(t6(attr === "data-shopcat" ? "c_" + k : "p_" + k))}</button>`).join("")}</div>`; }
  /* ---------- v95.1e Shop + Customise: game-shop look, every item tried on your own character, rarity tiers ---------- */
  const T6K = {
    en: { rar_c: "Common", rar_r: "Rare", rar_e: "Epic", rar_l: "Legendary", newTag: "NEW", equip: "Equip", buyFor: "Buy · {n} pts", needMore: "{n} more pts needed",
      tryHint: "Tap any item to try it on", featuredH: "Featured", newH: "New in", legendH: "Legendary", topPrize: "Top prize", ltReqs: "What you need",
      ltDoneN: "{n}/4 unlocked", hotTab: "Hot", getInShop: "Get it in the Shop", haircolNote: "Hair colour is free. Pick any colour for any hairstyle.",
      shapeH: "Body shape", bodyH: "Character", custTap: "Tap an item to wear it", lockedN: "{n} more in the Shop",
      p_haircol: "Hair colour", p_shape: "Body shape", p_cape: "Capes", p_hair: "Hair" },
    es: { rar_c: "Común", rar_r: "Raro", rar_e: "Épico", rar_l: "Legendario", newTag: "NUEVO", equip: "Poner", buyFor: "Comprar · {n} pts", needMore: "Te faltan {n} pts",
      tryHint: "Toca cualquier artículo para probártelo", featuredH: "Destacados", newH: "Novedades", legendH: "Legendarios", topPrize: "Premio gordo", ltReqs: "Qué necesitas",
      ltDoneN: "{n}/4 conseguidos", hotTab: "Top", getInShop: "Consíguelo en la Tienda", haircolNote: "El color de pelo es gratis. Elige cualquier color para cualquier peinado.",
      shapeH: "Tipo de cuerpo", bodyH: "Personaje", custTap: "Toca un artículo para ponértelo", lockedN: "{n} más en la Tienda",
      p_haircol: "Color de pelo", p_shape: "Tipo de cuerpo", p_cape: "Capas", p_hair: "Pelo" }
  };
  Object.keys(T6K).forEach((l) => Object.assign(T6[l], T6K[l]));
  /* part-aware names (the same id can mean different things in two parts, e.g. hat:bucket vs acc:bucket) */
  const NAMES2 = {
    en: { "hat:bucket": "Bucket hat", "acc:bucket": "Bucket & spade", "hat:shark": "Shark hat", "hat:timanfaya": "Volcano hat", "glasses:pixel": "Pixel shades", "glasses:cinema": "3D glasses", "glasses:cyber": "Cyber visor", "glasses:flame": "Flame shades",
      "shoes:hightops": "Neon high-tops", "shoes:flippers": "Flippers", "shoes:clogs": "Beach clogs", "shoes:goldkicks": "Gold kicks", "shoes:lavaboots": "Lava boots", "acc:kite": "Kite",
      "pet:hoopoe": "Hoopoe", "pet:lavadragon": "Baby lava dragon", "outfit:carnival": "Carnival queen", "outfit:toucan": "Toucan suit", "outfit:pirate": "Pirate captain", "outfit:canarian": "Canarian hat & vest", "outfit:lucha": "Lucha mask & cape", "outfit:mankini": "Superhero mankini", "outfit:speedo": "Lifeguard speedo",
      "bg:neonparty": "Neon party", "cape:cape": "Hero cape", "cape:lavacape": "Lava cape", "cape:none": "None",
      "shirt:lava": "Lava tee", "shirt:flames": "Flame tee", "shirt:galaxy": "Galaxy tee", "shirt:zigzag": "Neon zigzag", "shirt:confetti": "Carnival tee", "shirt:sequins": "Gold sequin tee", "shirt:gecko": "Gecko tee", "shirt:palms": "Palm print", "shirt:tropical": "Tropical leaves", "shirt:sunsettee": "Sunset tee", "shirt:cactus": "Cactus tee", "shirt:bolt": "Lightning tee", "shirt:camelt": "Camel tee", "shirt:white": "White tee",
      "shorts:lava": "Lava shorts", "shorts:waves": "Wave shorts", "shorts:galaxy": "Galaxy shorts", "shorts:sequins": "Gold sequin shorts", "shorts:lobster": "Lobster shorts", "shorts:hawaiian": "Hawaiian shorts", "shorts:flames": "Flame shorts", "shorts:black": "Black shorts", "shorts:stripes": "Striped shorts",
      "hair:buzz": "Buzz cut", "hair:quiff": "Quiff", "hair:spiky": "Spiky", "hair:pigtails": "Pigtails", "hair:braids": "Braids", "hair:dreads": "Dreadlocks", "hair:bob": "Bob", "hair:beachwaves": "Beach waves", "hair:spacebuns": "Space buns", "hair:beard": "Beard", "hair:bun": "Curly bun", "hair:long": "Long curls",
      "shape:regular": "Regular", "shape:slim": "Slim", "shape:big": "Big & cuddly", "shape:athletic": "Athletic",
      "haircol:brown": "Brown", "haircol:chestnut": "Chestnut", "haircol:dark": "Dark brown", "haircol:black": "Black", "haircol:blonde": "Blonde", "haircol:platinum": "Platinum", "haircol:ginger": "Ginger", "haircol:auburn": "Auburn", "haircol:grey": "Grey", "haircol:white": "White", "haircol:pink": "Pink", "haircol:purple": "Purple", "haircol:blue": "Blue", "haircol:teal": "Teal", "haircol:green": "Green", "haircol:red": "Red", "haircol:orange": "Orange", "haircol:rainbow": "Rainbow" },
    es: { "hat:bucket": "Gorro de pescador", "acc:bucket": "Cubo y pala", "hat:shark": "Gorro tiburón", "hat:timanfaya": "Gorro volcán", "glasses:pixel": "Gafas píxel", "glasses:cinema": "Gafas 3D", "glasses:cyber": "Visor cyber", "glasses:flame": "Gafas de llamas",
      "shoes:hightops": "Botas neón", "shoes:flippers": "Aletas", "shoes:clogs": "Zuecos de playa", "shoes:goldkicks": "Zapatillas de oro", "shoes:lavaboots": "Botas de lava", "acc:kite": "Cometa",
      "pet:hoopoe": "Abubilla", "pet:lavadragon": "Dragón de lava bebé", "outfit:carnival": "Reina del carnaval", "outfit:toucan": "Disfraz de tucán", "outfit:pirate": "Capitán pirata", "outfit:canarian": "Sombrero y chaleco canario", "outfit:lucha": "Máscara y capa de luchador", "outfit:mankini": "Mankini de superhéroe", "outfit:speedo": "Bañador de socorrista",
      "bg:neonparty": "Fiesta neón", "cape:cape": "Capa de héroe", "cape:lavacape": "Capa de lava", "cape:none": "Nada",
      "shirt:lava": "Camiseta lava", "shirt:flames": "Camiseta llamas", "shirt:galaxy": "Camiseta galaxia", "shirt:zigzag": "Zigzag neón", "shirt:confetti": "Camiseta carnaval", "shirt:sequins": "Camiseta de lentejuelas", "shirt:gecko": "Camiseta perenquén", "shirt:palms": "Estampado palmeras", "shirt:tropical": "Hojas tropicales", "shirt:sunsettee": "Camiseta atardecer", "shirt:cactus": "Camiseta cactus", "shirt:bolt": "Camiseta rayo", "shirt:camelt": "Camiseta camello", "shirt:white": "Camiseta blanca",
      "shorts:lava": "Pantalón lava", "shorts:waves": "Pantalón olas", "shorts:galaxy": "Pantalón galaxia", "shorts:sequins": "Pantalón de lentejuelas", "shorts:lobster": "Pantalón langostas", "shorts:hawaiian": "Pantalón hawaiano", "shorts:flames": "Pantalón llamas", "shorts:black": "Pantalón negro", "shorts:stripes": "Pantalón de rayas",
      "hair:buzz": "Rapado", "hair:quiff": "Tupé", "hair:spiky": "Pincho", "hair:pigtails": "Coletas", "hair:braids": "Trenzas", "hair:dreads": "Rastas", "hair:bob": "Melena bob", "hair:beachwaves": "Ondas playeras", "hair:spacebuns": "Dos moños", "hair:beard": "Barba", "hair:bun": "Moño rizado", "hair:long": "Rizos largos",
      "shape:regular": "Normal", "shape:slim": "Delgado", "shape:big": "Grande y achuchable", "shape:athletic": "Atlético",
      "haircol:brown": "Castaño", "haircol:chestnut": "Avellana", "haircol:dark": "Castaño oscuro", "haircol:black": "Negro", "haircol:blonde": "Rubio", "haircol:platinum": "Platino", "haircol:ginger": "Pelirrojo", "haircol:auburn": "Caoba", "haircol:grey": "Gris", "haircol:white": "Blanco", "haircol:pink": "Rosa", "haircol:purple": "Morado", "haircol:blue": "Azul", "haircol:teal": "Turquesa", "haircol:green": "Verde", "haircol:red": "Rojo", "haircol:orange": "Naranja", "haircol:rainbow": "Arcoíris" }
  };
  let shopSel = "", popNext = false;
  function rarOf(o) { return o.r || (o.cost >= 300 ? "l" : o.cost >= 150 ? "e" : o.cost >= 60 ? "r" : "c"); }
  function partOpts(part) { const c = J() && J().cat; return (c && c.parts && c.parts[part]) || []; }
  function findOpt(key) { const i = String(key).indexOf(":"); const pt = key.slice(0, i), id = key.slice(i + 1); return { pt, id, o: partOpts(pt).find((x) => x.id === id) }; }
  function tileMode(pt) { return ["hat", "glasses", "hair", "haircol"].indexOf(pt) >= 0 ? "crop" : ["shirt", "neck", "bag", "outfit", "cape"].indexOf(pt) >= 0 ? "upper" : pt === "shorts" ? "lower" : pt === "shoes" ? "feet" : "fig"; }
  function tileHtml(pt, o, cfg, w, cust) {
    const Jn = J(), key = pt + ":" + o.id, own = owns(o, pt, w), on = cfg[pt] === o.id || (pt === "outfit" && o.id === "none" && !cfg.outfit) || ((pt === "cape" || pt === "shape") && !cfg[pt] && (o.id === "none" || o.id === "regular"));
    const r = o.cost || o.founder ? rarOf(o) : "f", locked = !own && !(o.cost && w.balance >= o.cost), m = tileMode(pt);
    const state = on ? `<span class="pl-tile-state on">${esc(t6("wearing"))}</span>` : own ? `<span class="pl-tile-state own">✓ ${esc(o.free ? t6("free") : t6("owned"))}</span>`
      : o.founder ? `<span class="pl-tile-state">${esc(t6("founder"))}</span>` : `<span class="pl-tile-price"><span class="pl-coin-s" aria-hidden="true">P</span>${o.cost}</span>`;
    const act = cust ? (own ? `data-wear="${esc(key)}"` : `data-shopsel="${esc(key)}"`) : `data-try="${esc(key)}"`;
    return `<button type="button" class="pl-tile pl-rar-${r}${on ? " on" : ""}${own ? " own" : ""}${locked ? " locked" : ""}${!cust && shopSel === key ? " sel" : ""}" ${act} aria-pressed="${on}">`
      + `<span class="pl-tile-art pl-tile-${m}">${Jn.avatarHtml(Object.assign(previewCfg(cfg, pt, o.id), pt === "bg" || pt === "frame" ? {} : { bg: "none", frame: "none" }), m === "crop" ? "crop" : "z-" + m, "")}</span>`
      + (r !== "f" ? `<span class="pl-tile-rar">${esc(t6("rar_" + r))}</span>` : "") + (o.new && !own ? `<span class="pl-tile-new">${esc(t6("newTag"))}</span>` : "")
      + (locked && (o.cost || o.founder) ? `<span class="pl-tile-lock" aria-hidden="true">🔒</span>` : "")
      + `<span class="pl-tile-name">${esc(itemName(pt, o.id))}</span>${state}</button>`;
  }
  function stageHtml(cfg, w, mode) {
    const Jn = J(); let prev = cfg, info = "";
    const sel = mode === "shop" && shopSel ? findOpt(shopSel) : null;
    if (sel && sel.o) {
      const { pt, id, o } = sel; prev = previewCfg(cfg, pt, id); const own = owns(o, pt, w), on = cfg[pt] === id, r = o.cost || o.founder ? rarOf(o) : "c";
      const btn = on ? `<button type="button" class="pl-sbtn wearing" disabled>${esc(t6("wearingL"))}</button>`
        : own ? `<button type="button" class="pl-sbtn wear" data-wear="${esc(shopSel)}">${esc(t6("equip"))}</button>`
        : o.founder ? `<button type="button" class="pl-sbtn saveup" disabled aria-disabled="true">${esc(t6("founderOnly"))}</button>`
        : w.balance >= o.cost ? `<button type="button" class="pl-sbtn ${pendingBuy === shopSel ? "confirm" : "buy"}" data-buy="${esc(shopSel)}" data-cost="${o.cost}">${esc(pendingBuy === shopSel ? t6("confirmBuy") : t6("buyFor", { n: o.cost }))}</button>`
        : `<button type="button" class="pl-sbtn saveup" disabled aria-disabled="true">🔒 ${esc(t6("needMore", { n: o.cost - w.balance }))}</button>`;
      info = `<div class="pl-stage-info"><span class="pl-chip-rar pl-rar-${r}">${esc(t6("rar_" + r))}</span><strong class="pl-stage-name">${esc(itemName(pt, id))}</strong>`
        + (o.cost ? `<span class="pl-stage-price"><span class="pl-coin-s" aria-hidden="true">P</span>${o.cost} pts</span>` : "") + btn + `</div>`;
    } else if (mode === "shop") info = `<div class="pl-stage-info pl-stage-hint"><span class="pl-stage-wave" aria-hidden="true">👆</span><strong>${esc(t6("tryHint"))}</strong></div>`;
    else info = `<div class="pl-stage-info pl-stage-hint"><strong>${esc(t6("p_" + custPart))}</strong><small>${esc(custPart === "haircol" ? t6("haircolNote") : t6("custTap"))}</small></div>`;
    const bg = /^[a-z]+$/.test(prev.bg || "") ? prev.bg : "sand";
    return `<div class="pl-stage pl-av-bg-${bg}" id="${mode === "shop" ? "pl-stage" : "pl-cust-preview"}"><span class="pl-stage-floor" aria-hidden="true"></span><div class="pl-stage-av${popNext ? " pl-pop" : ""}">${Jn.avatarHtml(prev, "z-tall")}</div>${info}</div>`;
  }
  function hotHtml(cfg, w) {
    const c = J().cat; const all = [];
    Object.keys(c.parts).forEach((pt) => { if (catOfPart(pt)) (c.parts[pt] || []).forEach((o) => { if (o.cost) all.push({ pt, o }); }); });
    const feat = (c.shopFeatured || []).map(findOpt).filter((x) => x.o).map((x) => ({ pt: x.pt, o: x.o }));
    const neu = all.filter((x) => x.o.new && !(c.shopFeatured || []).includes(x.pt + ":" + x.o.id)).sort((a, b) => b.o.cost - a.o.cost).slice(0, 14);
    const leg = all.filter((x) => rarOf(x.o) === "l" && !x.o.new).sort((a, b) => b.o.cost - a.o.cost).slice(0, 12);
    const row = (h, ico, list, cls) => list.length ? `<h3 class="pl-row-h"><span aria-hidden="true">${ico}</span> ${esc(h)}</h3><div class="pl-hrow ${cls || ""}">${list.map((x) => tileHtml(x.pt, x.o, cfg, w, false)).join("")}</div>` : "";
    return lifetimeHtml(w) + row(t6("featuredH"), "⭐", feat, "pl-hrow-big") + row(t6("newH"), "✨", neu) + row(t6("legendH"), "👑", leg);
  }
  function shopHtml() {
    const Jn = J(); const c = Jn && Jn.cat; if (!c) return `<p class="bar-meta">…</p>`;
    const w = wallet(); const cfg = Jn.myCfg();
    if (shopCat !== "hot" && !shopCats().some((x) => x.id === shopCat)) shopCat = "hot";
    const tabs = [{ id: "hot", ico: "🔥", en: t6("hotTab"), es: t6("hotTab") }].concat(shopCats());
    let body;
    if (shopCat === "hot") body = hotHtml(cfg, w);
    else {
      const cd = shopCatDef(shopCat);
      body = (cd.lifetime ? lifetimeHtml(w) : "") + cd.parts.map((pt) => { const list = (c.parts[pt] || []).filter((o) => o.cost || o.founder).sort((a, b) => (a.cost || 0) - (b.cost || 0));
        return list.length ? `<h3 class="pl-row-h">${esc(t6("p_" + pt))} <small>${list.length}</small></h3><div class="pl-grid">${list.map((o) => tileHtml(pt, o, cfg, w, false)).join("")}</div>` : ""; }).join("");
    }
    return `<div id="pl-shop" class="pl-shop2">${subTop()}${stageHtml(cfg, w, "shop")}
      <div class="pl-tabs2" role="tablist">${tabs.map((x) => `<button type="button" class="pl-tab2${shopCat === x.id ? " on" : ""}" data-shopcat="${esc(x.id)}" role="tab" aria-selected="${shopCat === x.id}"><span aria-hidden="true">${esc(x.ico || "")}</span> ${esc(shopCatName(x))}</button>`).join("")}</div>
      ${(Jn.me && Jn.me.ok && Jn.me.recruiter && Jn.me.recruiter.credits > 0) ? `<p class="pl-rc-banner"><button type="button" class="pl-btn-orange pl-btn-big" id="pl-rc-open">${esc(Jn.L("rc_freeOpen", { n: Jn.me.recruiter.credits }))}</button></p>` : ""}
      <div class="pl-shop-body">${body}</div>
      <div class="card no-card pl-balance" id="pl-shop-balance"><span class="pl-balance-ico" aria-hidden="true">🛡️</span><span class="pl-balance-amt"><small>${esc(t6("curBal"))}</small><strong>${esc(t6("ptsN", { n: w.balance }))}</strong></span><span class="pl-balance-msg">${esc(t6("collect"))}<b>${esc(t6("keepGoing"))}</b></span></div>
      <p class="form-error" id="pl-cust-err" role="alert" hidden></p></div>`;
  }
  function lifetimeHtml(w) {
    const Jn = J(); const lt = Jn && Jn.me && Jn.me.ok && Jn.me.lifetime; if (!lt) return "";
    if (lt.owned) return `<div class="card no-card pl-lifetime pl-lt2 owned" id="pl-lifetime"><div class="pl-lt2-top"><span class="pl-lt2-ico" aria-hidden="true">∞</span><span class="pl-lt2-txt"><small>${esc(t6("topPrize"))}</small><strong>${esc(t6("ltH"))}</strong></span></div><p class="pl-lt2-sub">${esc(t6("ltOwned"))}</p></div>`;
    const R = lt.req; if (!R || !R.points || !R.correct || !R.bars || !R.declines) return ""; const key = "lifetime:account";
    const bar = (id, h, n, txt, okv) => `<li class="pl-lt-req ${okv ? "ok" : ""}" data-req="${id}"><small>${okv ? "✓ " : ""}${esc(txt)}</small><span class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(h, n)}"><span class="pl-bar-fill" data-pct="${Math.round(Math.min(h, n) / Math.max(1, n) * 100)}"></span></span></li>`;
    const ok = [R.points.have >= R.points.need, R.correct.have >= R.correct.need, R.bars.have >= R.bars.need, R.declines.have <= R.declines.max];
    const reqs = bar("points", R.points.have, R.points.need, t6("ltReqPoints", { h: R.points.have, n: R.points.need }), ok[0])
      + bar("correct", R.correct.have, R.correct.need, t6("ltReqCorrect", { h: R.correct.have, n: R.correct.need }), ok[1])
      + bar("bars", R.bars.have, R.bars.need, t6("ltReqBars", { h: R.bars.have, n: R.bars.need }), ok[2])
      + `<li class="pl-lt-req ${ok[3] ? "ok" : ""}" data-req="declines"><small>${ok[3] ? "✓ " : "✗ "}${esc(t6("ltReqDecl", { h: R.declines.have, n: R.declines.max }))}</small></li>`;
    const done = ok.filter(Boolean).length;
    const btn = lt.ready ? `<button type="button" class="pl-sbtn ${pendingBuy === key ? "confirm" : "buy"}" data-buy="${key}" id="pl-lt-buy">${esc(pendingBuy === key ? t6("confirmBuy") : t6("ltBuy", { n: lt.cost }))}</button>`
      : `<button type="button" class="pl-sbtn saveup" disabled aria-disabled="true" id="pl-lt-buy">🔒 ${esc(t6("ltLocked"))}</button>`;
    return `<div class="card no-card pl-lifetime pl-lt2 ${lt.ready ? "ready" : "locked"}" id="pl-lifetime"><span class="pl-shine" aria-hidden="true"></span><div class="pl-lt2-top"><span class="pl-lt2-ico" aria-hidden="true">∞</span><span class="pl-lt2-txt"><small>${esc(t6("topPrize"))} · ${esc(t6("rar_l"))}</small><strong>${esc(t6("ltH"))}</strong></span><span class="pl-lt2-price"><span class="pl-coin-s" aria-hidden="true">P</span>${lt.cost}</span></div>
      <p class="pl-lt2-sub">${esc(t6("ltSub"))}</p><div class="pl-lt2-prog"><span class="pl-bar"><span class="pl-bar-fill" data-pct="${done * 25}"></span></span><small>${esc(t6("ltDoneN", { n: done }))}</small></div>
      <details class="pl-lt2-req"><summary>${esc(t6("ltReqs"))}</summary><ul class="pl-lt-reqs">${reqs}</ul></details>${btn}</div>`;
  }
  const CUST_PARTS = [["body", "🧍"], ["skin", "🎨"], ["hair", "💇"], ["haircol", "🌈"], ["shirt", "👕"], ["shorts", "🩳"], ["shoes", "👟"], ["hat", "🧢"], ["glasses", "🕶️"], ["neck", "📿"], ["bag", "🎒"], ["acc", "🏄"], ["cape", "🦸"], ["pet", "🦎"], ["bg", "🌋"], ["frame", "🖼️"], ["outfit", "🦞"], ["pins", "📍"]];
  function custHtml() {
    const Jn = J(); const c = Jn && Jn.cat; if (!c) return `<p class="bar-meta">…</p>`;
    const w = wallet(); const cfg = Jn.myCfg();
    if (!CUST_PARTS.some((x) => x[0] === custPart)) custPart = "hat";
    let items;
    if (custPart === "pins") {
      const earned = earnedServerBadges(); const pins = Array.isArray(cfg.pins) ? cfg.pins : [];
      const all = badgeDefs().filter((b) => b.server);
      items = `<p class="bar-meta">${esc(t6("pinsHint"))}</p><div class="pl-items">${all.map((b) => { const ok = earned.indexOf(b.id) >= 0; const on = pins.indexOf(b.id) >= 0;
        return `<button type="button" class="pl-item ${on ? "on" : ""} ${ok ? "" : "locked"}" ${ok ? `data-pin="${esc(b.id)}"` : 'disabled aria-disabled="true"'} aria-pressed="${on}"><span class="pl-pin-dot pl-tier-${b.tier}">${ok ? "★" : "🔒"}</span><span class="pl-item-name">${esc(bName(b))}</span><span class="pl-item-state">${esc(on ? t6("wearing") : ok ? t6("free") : t6("howTo"))}</span></button>`; }).join("")}</div>`;
    } else if (custPart === "skin" || custPart === "haircol") {
      const cur = cfg[custPart] || (custPart === "haircol" ? "brown" : "s2");
      items = `<div class="pl-swatches">${(c.parts[custPart] || []).map((o) => { const on = cur === o.id;
        return `<button type="button" class="pl-sw pl-sw-${custPart}-${esc(o.id)}${on ? " on" : ""}" data-wear="${custPart}:${esc(o.id)}" aria-pressed="${on}"><span class="pl-sw-dot" aria-hidden="true"></span><span class="pl-sw-name">${esc(itemName(custPart, o.id))}</span></button>`; }).join("")}</div>`;
    } else {
      const extra = custPart === "body" ? `<h3 class="pl-row-h">${esc(t6("bodyH"))}</h3>` : "";
      const grid = (pt) => { const all = (c.parts[pt] || []); const mine = all.filter((o) => owns(o, pt, w)), rest = all.filter((o) => !owns(o, pt, w) && (o.cost || o.founder));
        return `<div class="pl-grid">${mine.map((o) => tileHtml(pt, o, cfg, w, true)).join("")}${rest.map((o) => tileHtml(pt, o, cfg, w, true)).join("")}</div>`; };
      items = (custPart === "outfit" ? `<p class="bar-meta">${esc(t6("outfitNote"))}</p>` : "") + extra + grid(custPart)
        + (custPart === "body" ? `<h3 class="pl-row-h">${esc(t6("shapeH"))}</h3>` + grid("shape") : "");
    }
    return `<div id="pl-cust" class="pl-cust2">${subTop()}${stageHtml(cfg, w, "cust")}<div class="pl-tabs2 pl-tabs2-cust" role="tablist">${CUST_PARTS.map(([k, ico]) => `<button type="button" class="pl-tab2${custPart === k ? " on" : ""}" data-part="${k}" role="tab" aria-selected="${custPart === k}"><span aria-hidden="true">${ico}</span> ${esc(t6("p_" + k))}</button>`).join("")}</div><div id="pl-items-wrap">${items}</div><p class="form-error" id="pl-cust-err" role="alert" hidden></p></div>`;
  }
  function badgesHtml() {
    const s = badgeStats(); const w = wallet(); const earned = earnedServerBadges();
    const defs = badgeDefs();
    const show = `<div class="pl-show"><label for="pl-show-sel"><strong>${esc(t6("showH"))}</strong></label> <select id="pl-show-sel"><option value="">${esc(t6("showNone"))}</option>${earned.map((id) => `<option value="${esc(id)}" ${w.badge === id ? "selected" : ""}>${esc(bName(defs.find((b) => b.id === id)))}</option>`).join("")}</select><p class="bar-meta">${esc(t6("showHint"))}</p></div>`;
    return `<div class="card no-card" id="pl-badges"><h2>${esc(t6("badgesH"))}</h2><p class="bar-meta pl-badges-how">${esc(t6("badgesHow"))}</p>${show}
      <ul class="no-badges pl-badge-grid">${defs.map((b) => { const n = Math.min(Number(s[b.stat]) || 0, b.goal); const on = n >= b.goal;
        return `<li class="no-badge pl-badge pl-tier-${b.tier} ${on ? "on" : "locked"}" data-badge="${esc(b.id)}"><span class="pl-badge-medal" aria-hidden="true">${on ? (b.tier === "diamond" ? "💎" : "🏅") : "🔒"}</span>
          <span class="pl-badge-body"><strong>${esc(bName(b))}</strong> <small class="pl-tier-label">${esc(t6("tier_" + b.tier))}</small><br><small>${esc(t6("howTo"))}: ${esc(A.state.lang === "es" ? b.howEs : b.howEn)}</small>
          <span class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${b.goal}" aria-valuenow="${n}"><span class="pl-bar-fill" data-pct="${Math.round(n / b.goal * 100)}"></span></span><small class="pl-prog-txt">${esc(t6("progress", { n, g: b.goal }))}</small>
          ${b.server ? "" : `<small class="bar-meta">${esc(t6("deviceOnly"))}</small>`}</span></li>`; }).join("")}</ul></div>`;
  }
  function rulesHtml() {
    return `<div class="card no-card pl-rules" id="pl-rules"><h2>${esc(t6("rulesH"))}</h2><ul class="pl-rules-list">${["r_points", "r_caps", "r_pen", "r_season", "r_ties", "r_public", "r_leave", "r_never"].map((k) => `<li>${esc(t6(k))}</li>`).join("")}</ul>
      <form id="pl-rules-join" class="pl-row-wrap"><label for="pl-rules-nick">${esc(tt("nick"))}</label><div class="pl-row"><input id="pl-rules-nick" maxlength="20" autocomplete="off" value="${esc(profile().nick)}" placeholder="${esc(tt("nickPh"))}"><button class="btn btn-sun" type="submit">${esc(t6("rulesJoin"))}</button></div>
      <p class="pl-public-note">${esc(J().L("publicNick"))}</p>${J().me && J().me.adult ? "" : J().adultHtml("pl-adult-r")}
      <p class="form-error" id="pl-rules-err" role="alert" hidden></p></form><p><button type="button" class="pl-link" id="pl-rules-cancel">${esc(t6("rulesCancel"))}</button></p></div>`;
  }
  const PCARD = {};
  /** v95.1 player card: tap a leaderboard row -> starter avatar + stats grid (points, prices, confirms, been, votes, shares). */
  function openPlayerCard(rank) {
    const r = PCARD[rank]; const Jn = J(); if (!r || !Jn) return;
    const L = Jn.L; const es = A.state.lang === "es";
    const st = [["points", r.points, t6("pcPts")], ["approved", r.prices, t6("pcPrices")], ["up", "…", t6("pcUp")], ["down", "…", t6("pcDown")], ["badges", "…", t6("pcBadges")], ["shares", r.shares, L("sharesL")]];
    const html = `<button type="button" class="pl-sheet-x" data-pl-close aria-label="${esc(L("close"))}">×</button>
      <h2 class="pl-pc-name">${esc(r.nick)}${r.founder ? ' <span class="pl-gold-star" aria-hidden="true">★</span>' : ""}</h2>
      <p class="pl-pc-tags"><span class="pl-pc-rank">#${rank}</span>${r.tier && Jn && Jn.tierName ? `<span class="pl-tier-tag pl-tt-${esc(r.tier)}">${esc(Jn.tierName(r.tier))}</span>` : ""}${r.founder ? `<span class="pl-founder-pill">👑 ${esc(t6("founder"))}</span>` : ""}${r.lifetime ? `<span class="pl-life-pill">∞ ${esc(t6("lifetime"))}</span>` : ""}${r.badge ? badgeChip(r.badge) : ""}</p>
      <div class="pl-pc-hero">${Jn.avatarHtml(r.me ? Jn.myCfg() : (r.av || null), "full", r.nick)}</div>
      <ul class="pl-mystats pl-pc-stats">${st.map(([k, n, l]) => `<li data-stat="${k}"><strong>${n === "…" ? "…" : Number(n) || 0}</strong><small>${esc(l)}</small></li>`).join("")}</ul>
      <p class="bar-meta">${esc(es ? "Solo apodos públicos. Los puntos son gratis, sin dinero ni premios." : "Public nicknames only. Points are free, no cash or prizes.")}</p>`;
    const el = Jn.openCard(html);
    fetch(API5 + "?do=lb_card&nick=" + encodeURIComponent(r.nick), { headers: { Accept: "application/json" }, cache: "no-store", credentials: "same-origin" }).then((x) => x.json()).then((d) => {
      if (!d || !d.ok || !document.body.contains(el)) return;
      const set = (k, v) => { const e = el.querySelector(`[data-stat="${k}"] strong`); if (e) e.textContent = String(v); };
      set("approved", d.approved); set("up", d.up); set("down", d.down); set("badges", (d.badges || []).length); set("shares", d.shares);
    }).catch(() => {});
  }
  function rowHtml(r, i, extra) {
    const Jn = J(); const medal = i < 3 ? ["🥇", "🥈", "🥉"][i] : "";
    PCARD[i + 1] = r;
    return `<li class="pl-lb-row ${r.me ? "me" : ""} ${extra || ""}" data-rank="${i + 1}" data-pcard="${i + 1}" tabindex="0" role="button" aria-label="${esc(t6("pcardOpen", { n: r.nick }))}"><span class="pl-rank pl-rank-${i < 3 ? i + 1 : "n"}">${i === 0 ? '<span class="pl-crown" aria-hidden="true">👑</span>' : ""}${medal ? `<span aria-hidden="true">${medal}</span><span class="sr-only">${i + 1}</span>` : i + 1}</span>
      ${Jn ? Jn.avatarHtml(r.av || null, "crop", r.nick) : ""}
      <span class="pl-lb-name"><strong>${esc(r.nick)}</strong>${r.founder ? ' <span class="pl-star" aria-hidden="true">★</span>' : ""}${r.me ? ` <span class="tag verified">${esc(t5("you"))}</span>` : ""}
        <span class="pl-lb-sub">${r.tier && Jn && Jn.tierName ? `<span class="pl-tier-tag pl-tt-${esc(r.tier)}">${esc(Jn.tierName(r.tier))}</span>` : ""}${r.founder ? `<span class="pl-founder-pill">${esc(t6("founder"))}</span>` : ""}${r.lifetime ? `<span class="pl-life-pill">∞ ${esc(t6("lifetime"))}</span>` : ""}${r.badge ? badgeChip(r.badge) : ""}</span></span>
      <span class="pl-lb-pts">${esc(t5("pts", { n: r.points }))}${r.me ? pendingPtsHtml(J() && J().me, true) : ""}</span></li>`;
  }
  function boardHtml(d) {
    if (!d) return `<p class="bar-meta">…</p>`;
    if (!d.ok) return `<p class="bar-meta">${esc(t5("lbError"))}</p>`;
    const rows = d.rows || [];
    if (!rows.length) return `<div class="pl-lb-empty"><span aria-hidden="true">🏝️</span><strong>${esc(t6("emptyH"))}</strong><small>${esc(t6("emptyHint"))}</small></div>`;
    const Jn = J();
    const top = rows.slice(0, 3);
    const pod = (top.length >= 1 && Jn) ? `<div class="pl-podium">${[1, 0, 2].filter((i) => top[i]).map((i) => {
      const r = top[i];
      return `<button type="button" class="pl-pod pl-pod-${i + 1}" data-pcard="${i + 1}">${Jn.avatarHtml(r.me ? Jn.myCfg() : (r.av || null), "crop", r.nick)}<span class="pl-pod-block"><strong class="pl-pod-nick">${esc(r.nick)}</strong><small>${esc(t5("pts", { n: r.points }))}</small></span></button>`;
    }).join("")}</div>` : "";
    const mid = rows.slice(3, 7).map((r, j) => rowHtml(r, j + 3)).join("");
    const midOl = mid ? `<ol class="pl-lb pl-lb-slim" start="4">${mid}</ol>` : "";
    const meRow = rows.find((r) => r.me) || (d.me && d.me.rank ? { nick: (Jn && Jn.me && Jn.me.nick) || t6("pinnedYou"), points: d.me.points, me: true, av: Jn ? Jn.myCfg() : null, founder: !!wallet().founder, badge: wallet().badge, _rank: d.me.rank } : null);
    let pinned = "";
    if (meRow) {
      const rank = meRow._rank || (rows.findIndex((r) => r.me) + 1);
      const moved = (d.me && typeof d.me.moved === "number") ? d.me.moved : null;
      const moveLine = moved == null || moved === 0 ? "" : `<span class="pl-moved${moved < 0 ? " down" : ""}">${esc(moved > 0 ? t6("movedUp", { n: moved }) : t6("movedDown", { n: Math.abs(moved) }))}</span>`;
      pinned = `<div class="pl-lb-pinned-row" id="pl-you-row" data-pcard="${rank}" tabindex="0" role="button"><span class="pl-you-tag">${esc(t5("you"))} #${rank}</span>${Jn ? Jn.avatarHtml(meRow.av || Jn.myCfg(), "crop", meRow.nick) : ""}<span class="pl-lb-name"><strong>${esc(meRow.nick)}</strong>${moveLine}</span><span class="pl-lb-pts">${esc(t5("pts", { n: meRow.points }))}${pendingPtsHtml(Jn && Jn.me, true)}</span></div>`;
      PCARD[rank] = meRow;
    }
    return `${pod}${midOl}${pinned}`;
  }

  function myTownId() {
    const towns = (A.state.data && A.state.data.towns) || [];
    const match = (name) => {
      const q = String(name || "").trim().toLowerCase();
      if (!q) return "";
      const hit = towns.find((t) => String(t.name || "").toLowerCase() === q || String(t.nameEs || "").toLowerCase() === q || t.id === q);
      return hit ? hit.id : "";
    };
    if (A.state.stayAt) {
      const id = match(A.state.stayAt.town || A.state.stayAt.townId);
      if (id) return id;
    }
    if (A.state.townId && A.state.townId !== "all" && A.state.townId !== "other") return A.state.townId;
    if (lbTown && lbTown !== "all") return lbTown;
    return "";
  }
  function livePillHtml(d) {
    const live = (d && d.live) || {};
    const n = Number(live.players) || 0;
    const a = Number(live.activeToday) || 0;
    return `<div class="pl-live-pill" id="pl-live-pill">${esc(t6("livePlayers", { n: n, a: a }))}</div>`;
  }
  function leaguesHtml() {
    const Jn = J(); const me = Jn && Jn.me; const joined = !!(Jn && Jn.hasNick());
    if (!Jn) return `<div class="card no-card" id="no5-lb"><p class="bar-meta">…</p></div>`;
    try { const v = sessionStorage.getItem("pl951_lbview"); if (v) { lbView = "public"; lbBoard = "season"; sessionStorage.removeItem("pl951_lbview"); } } catch (e) { /* ignore */ }
    try { const jc = sessionStorage.getItem("pl951_lg"); if (jc) { sessionStorage.removeItem("pl951_lg"); if (/^[A-Z0-9]{6}$/.test(jc)) { if (myLeagues().some((x) => x.code === jc)) lbView = "code:" + jc; else lbJoin = jc; } } } catch (e) { /* ignore */ }
    const lg = myLeagues();
    let joinScreen = "";
    if (lbJoin) {
      loadBoard("code:" + lbJoin); const jd = lbCache["code:" + lbJoin] && lbCache["code:" + lbJoin].data;
      if (jd && jd.ok && jd.member) { lbView = "code:" + lbJoin; lbJoin = ""; }
      else joinScreen = `<div class="card no-card pl-join-league" id="no5-joinscreen">${!jd ? `<p class="bar-meta">…</p>` : !jd.ok ? `<p class="form-error">${esc(t5("err_no_league"))}</p>` : `<h2>🔒 ${esc(t6("joinH", { name: jd.name }))}</h2><p class="bar-meta">${esc(t6("joinMembers", { n: jd.members }))}</p>
        ${jd.prize ? `<p class="pl-prize" id="no5-join-prize">🏆 <strong>${esc(t6("prizeL"))}:</strong> ${esc(jd.prize)}</p><p class="bar-meta pl-prize-note">${esc(t6("prizeNote"))}</p>` : ""}
        <p><button type="button" class="btn btn-sun" id="no5-joinbtn" data-code="${esc(lbJoin)}">${esc(joined ? t6("joinBtn") : t6("joinNickFirst"))}</button> <button type="button" class="btn btn-ghost btn-sm" id="no5-joinx" aria-label="${esc(J().L("close"))}">✕</button></p>`}</div>`;
    }
    if (lbView.startsWith("code:")) { lbMode = "private"; lbSeg = "private"; }
    if (lbSeg === "town" && lbMode !== "private") {
      const tid = myTownId();
      if (tid) lbTown = tid;
    }
    if (lbSeg === "island" && lbMode !== "private") lbTown = "all";
    const key = lbView.startsWith("code:") ? lbView : lbBoard === "legends" ? "legends" : lbBoard === "30d" ? "d30:" + lbTown : "public:" + lbTown;
    loadBoard(key); const c = lbCache[key]; const d = c && c.data;
    let board;
    if (key === "legends") board = !d ? `<p class="bar-meta">…</p>` : !d.ok ? `<p class="bar-meta">${esc(t5("lbError"))}</p>` : (d.legends || []).length ? `<ul class="no-list no5-legends">${d.legends.map((x) => `<li data-legend-town="${esc(x.town)}">${Jn ? Jn.avatarHtml(x.av || null, "crop", x.nick) : ""}<span>👑 <strong>${esc(townName(x.town) || x.town)}</strong>: ${esc(x.nick)}${x.me ? ` <span class="tag verified">${esc(t5("you"))}</span>` : ""}</span> <small class="bar-meta">${esc(t5("pts", { n: x.points }))}</small></li>`).join("")}</ul>` : `<div class="pl-lb-empty"><span aria-hidden="true">👑</span><strong>${esc(t6("emptyH"))}</strong><small>${esc(t6("emptyHint"))}</small></div>`;
    else board = boardHtml(d);
    const se = (d && d.season) || (me && me.season);
    const seasonLine = se && lbBoard === "season" && !lbView.startsWith("code:") ? `<p class="pl-season">${esc(t6("seasonInfo", { n: se.number, d: se.daysLeft === 1 ? t6("d1") : t6("dN", { n: se.daysLeft }) }))}</p>` : "";
    const last = d && d.lastSeason && d.lastSeason.length && lbBoard === "season" && !lbView.startsWith("code:") ? `<div class="pl-last"><strong>🏆 ${esc(t6("lastWinners"))}</strong> ${d.lastSeason.map((r, i) => `<span class="pl-last-w">${Jn ? Jn.avatarHtml(r.av || null, "mini", r.nick) : ""}<span>${["🥇", "🥈", "🥉"][i]} ${esc(r.nick)} (${r.points})</span></span>`).join(" ")}</div>` : "";
    const joinCard = joined ? "" : (rulesOpen ? rulesHtml() : `<div class="pl-join-slim" id="no5-lb-join"><button type="button" class="btn btn-sun btn-sm" id="pl-rules-open">${esc(t6("rulesBtn"))}</button></div>`);
    const needTown = lbSeg === "town" && !myTownId();
    const townPick = needTown ? `<div class="pl-town-needed"><label for="no5-lbtown">${esc(tt("town"))}</label><select id="no5-lbtown"><option value="all">${esc(tt("allTowns"))}</option>${(A.state.data.towns || []).map((x) => `<option value="${esc(x.id)}" ${lbTown === x.id ? "selected" : ""}>${esc(townName(x.id))}</option>`).join("")}</select></div>` : "";
    return `${joinScreen}${joinCard}
      ${livePillHtml(d)}
      <div class="pl-lb-toolbar">
        <div class="pl-lbseg" role="tablist">
          <button type="button" class="pl-lbm ${lbSeg === "island" && lbMode !== "private" ? "on" : ""}" data-lbmode="island" role="tab" aria-selected="${lbSeg === "island" && lbMode !== "private"}">${esc(t6("modeIsland"))}</button>
          <button type="button" class="pl-lbm ${lbSeg === "town" && lbMode !== "private" ? "on" : ""}" data-lbmode="town" role="tab" aria-selected="${lbSeg === "town" && lbMode !== "private"}">${esc(t6("modeTown"))}</button>
          <button type="button" class="pl-lbm ${lbMode === "private" ? "on" : ""}" data-lbmode="private" role="tab" aria-selected="${lbMode === "private"}">${esc(t6("modePriv"))}</button>
        </div>
        ${lbMode === "private" ? "" : `<span class="pl-period-pill"><select id="pl-lb-period" aria-label="${esc(t6("bSeason"))}">
          <option value="season"${lbBoard === "season" ? " selected" : ""}>${esc(t6("bSeason"))}</option>
          <option value="30d"${lbBoard === "30d" ? " selected" : ""}>${esc(t6("b30"))}</option>
          <option value="legends"${lbBoard === "legends" ? " selected" : ""}>${esc(t6("bLegends"))}</option>
        </select></span>`}
      </div>
      ${townPick}
      <div class="pl-board-card ${lbMode === "private" && !lg.length && !lbView.startsWith("code:") ? "pl-hidden" : ""}" id="no5-lb">
        ${lbMode === "private" ? `<div class="no-pick pl-board-tabs" role="tablist">${lg.map((x) => `<button type="button" class="chip ${lbView === "code:" + x.code ? "on" : ""}" data-lbv="code:${esc(x.code)}">🔒 ${esc(x.name || x.code)}</button>`).join("")}</div>` : ""}
        ${lbView.startsWith("code:") ? `<p class="bar-meta">${esc(t5("codeIs", { code: lbView.slice(5) }))} <button type="button" class="btn btn-ghost btn-sm" data-lbshare="${esc(lbView.slice(5))}">${esc(t6("share"))}</button> <button type="button" class="btn btn-ghost btn-sm" data-invite-bar>🏪 ${esc(t6("inviteBar"))}</button> <button type="button" class="btn btn-ghost btn-sm" data-lbleave="${esc(lbView.slice(5))}">${esc(t5("leave"))}</button></p>` : ""}
        ${lbView.startsWith("code:") && d && d.ok ? `${d.prize ? `<p class="pl-prize" id="no5-prize-line">🏆 <strong>${esc(t6("prizeL"))}:</strong> ${esc(d.prize)}</p>` : ""}${d.owner ? `<form id="no5-prize-form" class="no5-row" data-code="${esc(d.code)}"><label for="no5-prize">${esc(t6("prizeL"))}</label> <input id="no5-prize" maxlength="60" autocomplete="off" value="${esc(d.prize || "")}" placeholder="${esc(t6("prizePh"))}"> <button class="btn btn-ghost btn-sm" type="submit">${esc(t6("prizeSave"))}</button></form>` : ""}` : ""}
        ${board}
      </div>
      <div class="card no-card ${lbMode === "private" ? "" : "pl-hidden"}" id="no5-private"><h2>${esc(t5("privH"))}</h2><p class="bar-meta">${esc(t5("privHint"))}</p>
        ${lg.length ? `<ul class="no-list pl-my-leagues" aria-label="${esc(t6("myLeaguesH"))}">${lg.map((x) => { const pd = lbCache["code:" + x.code] && lbCache["code:" + x.code].data; const pz = pd && pd.ok ? pd.prize : x.prize; return `<li class="pl-league-item"><button type="button" class="btn btn-ghost btn-sm" data-lbv="code:${esc(x.code)}">🔒 ${esc(x.name || x.code)}</button>${pz ? ` <small class="bar-meta">🏆 ${esc(t6("prizeL"))}: ${esc(pz)}</small>` : ""}</li>`; }).join("")}</ul>` : ""}
        <form id="no5-join" class="no5-row"><label for="no5-code">${esc(t5("joinCode"))}</label> <input id="no5-code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123"> <button class="btn btn-sea btn-sm" type="submit">${esc(t5("join"))}</button></form>
        <form id="no5-create" class="no5-row"><label for="no5-lname">${esc(t5("newLeague"))}</label> <input id="no5-lname" maxlength="24" autocomplete="off" placeholder="${esc(t5("leaguePh"))}"> <label for="no5-lprize">${esc(t6("prizeL"))}</label> <input id="no5-lprize" maxlength="60" autocomplete="off" placeholder="${esc(t6("prizePh"))}"> <button class="btn btn-sun btn-sm" type="submit">${esc(t5("create"))}</button></form>
        ${lbErr ? `<p class="form-error" role="alert">${esc(lbErr)}</p>` : ""}
      </div>
      <details class="pl-lb-more" id="no5-challenges"><summary>${esc(t5("chH"))}</summary>
        <p class="bar-meta">${esc(t5("chHint"))}</p>
        ${seasonLine}${last}
        <p class="pl-howscore-row"><button type="button" class="pl-btn-orange pl-btn-sm" data-earn-open id="pl-howscore">${esc(t6("howScoring"))}</button></p>
        <ul class="no-list">${challenges().map((x) => { const done = x.n >= x.goal; return `<li data-challenge="${x.id}" class="${done ? "done" : ""}"><span>${done ? "✅" : "○"} ${esc(x.label)}</span> <small class="bar-meta">${Math.min(x.n, x.goal)}/${x.goal}</small></li>`; }).join("")}</ul>
        <p><a class="btn btn-sun btn-sm" href="#/nightout/me">${esc(t5("findNoPrice"))}</a></p>
        ${me && me.ok && typeof me.founderLeft === "number" && me.founderLeft > 0 ? `<p class="pl-founder-strip">👑 ${esc(J().L("founderLeft", { n: me.founderLeft }))}</p>` : ""}
      </details>`;
  }

  function bindJourney(tab) {
    const Jn = J(); if (!Jn) return;
    root.querySelectorAll(".pl-bar-fill[data-pct]").forEach((el) => { el.style.width = Math.max(0, Math.min(100, Number(el.getAttribute("data-pct")))) + "%"; });
    const nickErr = (sel, d) => { const e = root.querySelector(sel); if (e) { e.textContent = Jn.errText(d); e.hidden = false; } };
    if (tab === "me") {
      const ed = root.querySelector("#pl-edit-nick"); if (ed) ed.addEventListener("click", (e) => { e.stopPropagation(); openNickSheet(); });
      const pcard = root.querySelector("#pl-profile[data-open-stats]");
      if (pcard) pcard.addEventListener("click", (e) => {
        if (e.target.closest("#pl-edit-nick, a, button, input, select, label")) return;
        profilePaneMode = "stats"; draw();
      });
      const bstrip = root.querySelector("#pl-badges-strip");
      if (bstrip) bstrip.addEventListener("click", () => { profilePaneMode = "badges"; draw(); });
      const pback = root.querySelector("#pl-pane-back");
      if (pback) pback.addEventListener("click", () => { profilePaneMode = ""; draw(); });
      const f = root.querySelector("#pl-nick-change");
      if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const v = root.querySelector("#no-nick").value.trim(); const ad = root.querySelector("#pl-adult-p"); if (ad && !ad.checked) { nickErr("#pl-nick-err", { error: "age" }); return; } const had = !!(Jn.me && Jn.me.nick); Jn.saveNick(v, null, !!ad || !!(Jn.me && Jn.me.adult)).then((d) => { if (d && d.ok) { invalidateBoard(); A.toast(had ? t6("nickSaved", { nick: d.nick }) : Jn.L("joined", { nick: d.nick })); draw(); } else nickErr("#pl-nick-err", d); }); });
      const lv = root.querySelector("#pl-leave"); if (lv) lv.addEventListener("click", () => Jn.leaveLeague().then(() => { A.toast(t6("left")); draw(); }));
      const cs = root.querySelector("#pl-code-show");
      if (cs) cs.addEventListener("click", () => { if (!codeShown) { codeShown = true; draw(); return; } const v = A.loadJSON("pinthawaii.v951.rc", ""); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => A.toast(t6("copied"))).catch(() => A.toast(v)); });
      const cn = root.querySelector("#pl-code-new"); if (cn) cn.addEventListener("click", () => Jn.newCode().then(() => { codeShown = true; draw(); }));
      const rf = root.querySelector("#pl-restore2");
      if (rf) rf.addEventListener("submit", (e) => { e.preventDefault(); Jn.restoreCode(root.querySelector("#pl-code2").value).then((d) => { if (d && d.ok) { A.toast(d.nick ? Jn.L("restored", { nick: d.nick }) : Jn.L("restoredNoName")); draw(); } else nickErr("#pl-code2-err", d); }); });
      const ab = root.querySelector("#pl-all-badges"); if (ab) ab.addEventListener("click", () => { const t = root.querySelector("#pl-badges"); if (t) t.scrollIntoView({ block: "start" }); });
      root.querySelectorAll("[data-part]").forEach((b) => b.addEventListener("click", () => { custPart = b.getAttribute("data-part"); draw(); }));
      const rco = root.querySelector("#pl-rc-open"); if (rco) rco.addEventListener("click", openFree);
      root.querySelectorAll("[data-shopcat]").forEach((b) => b.addEventListener("click", () => { shopCat = b.getAttribute("data-shopcat"); pendingBuy = ""; if (shopSel && catOfPart(shopSel.split(":")[0]) !== shopCat) shopSel = ""; draw(); }));
      root.querySelectorAll("[data-shopjump]").forEach((b) => b.addEventListener("click", () => { const k = b.getAttribute("data-shopjump"); const ck = catOfPart(k) || (shopCats().some((x) => x.id === k) ? k : ""); if (ck) shopCat = ck; }));
      const custErr = (d) => { const e = root.querySelector("#pl-cust-err"); if (e) { e.textContent = Jn.errText(d); e.hidden = false; } };
      const wear = (part, id) => { const c = Jn.myCfg(); c[part] = id; if (["shirt", "shorts", "shoes"].indexOf(part) >= 0) c.outfit = "none"; return Jn.saveAvatar(c).then((d) => { if (!(d && d.ok)) custErr(d); return Jn.refreshMe(true); }).then(() => { popNext = true; draw(); popNext = false; }); };
      const bindWB = (scope) => {   // v95.1e: also re-bound on the try-on stage after a tile tap
      scope.querySelectorAll("[data-wear]").forEach((b) => b.addEventListener("click", () => { const [part, id] = b.getAttribute("data-wear").split(":"); wear(part, id); }));
      scope.querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => {
        const key = b.getAttribute("data-buy");
        if (pendingBuy !== key) { pendingBuy = key; if (b.closest("#pl-stage")) { restage(); return; } draw(); return; }
        pendingBuy = ""; b.disabled = true;
        Jn.post("lb_buy", { item: key }).then((d) => {
          if (d && d.ok && key === "lifetime:account") { A.toast(t6("ltDone")); return Jn.refreshMe(true).then(draw); }
          if (d && d.ok && (key === "nick:change" || key.indexOf("nick:change#") === 0)) { A.toast(t6("shopNickBought")); return Jn.refreshMe(true).then(draw); }
          if (d && d.ok) { A.toast(t6("bought")); const [part, id] = key.split(":"); return Jn.refreshMe(true).then(() => wear(part, id)); }
          A.toast(d && (d.error === "balance" || d.error === "funds") ? t6("notEnough") : Jn.errText(d)); draw();
        });
      }));
      };
      const restage = () => { const st = root.querySelector("#pl-stage"); if (!st) return; const tmp = document.createElement("div"); tmp.innerHTML = stageHtml(Jn.myCfg(), wallet(), "shop"); const ns = tmp.firstElementChild; ns.classList.add("pl-try"); st.replaceWith(ns); bindWB(ns); };
      bindWB(root);
      root.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("click", () => { shopSel = b.getAttribute("data-try"); pendingBuy = ""; root.querySelectorAll(".pl-tile.sel").forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); restage(); }));
      root.querySelectorAll("[data-shopsel]").forEach((b) => b.addEventListener("click", () => { const key = b.getAttribute("data-shopsel"); shopSel = key; pendingBuy = ""; shopCat = catOfPart(key.split(":")[0]) || "hot"; location.hash = "#/nightout/me/shop"; }));
      root.querySelectorAll("[data-pin]").forEach((b) => b.addEventListener("click", () => {
        const c = Jn.myCfg(); let pins = Array.isArray(c.pins) ? c.pins.slice() : []; const id = b.getAttribute("data-pin");
        pins = pins.indexOf(id) >= 0 ? pins.filter((x) => x !== id) : pins.concat([id]).slice(-3); c.pins = pins;
        Jn.saveAvatar(c).then(() => Jn.refreshMe(true)).then(draw);
      }));
      const ss = root.querySelector("#pl-show-sel"); if (ss) ss.addEventListener("change", () => Jn.post("lb_badge", { badge: ss.value }).then(() => Jn.refreshMe(true)).then(draw));
    }
    if (tab === "leagues") {
      const ro = root.querySelector("#pl-rules-open"); if (ro) ro.addEventListener("click", () => { rulesOpen = true; draw(); const r = root.querySelector("#pl-rules"); if (r && r.scrollIntoView) r.scrollIntoView({ block: "start" }); });
      const rc = root.querySelector("#pl-rules-cancel"); if (rc) rc.addEventListener("click", () => { rulesOpen = false; draw(); });
      const rj = root.querySelector("#pl-rules-join");
      if (rj) rj.addEventListener("submit", (e) => { e.preventDefault(); const ad = root.querySelector("#pl-adult-r"); if (ad && !ad.checked) { nickErr("#pl-rules-err", { error: "age" }); return; } Jn.saveNick(root.querySelector("#pl-rules-nick").value.trim(), null, true).then((d) => { if (d && d.ok) { rulesOpen = false; lbCache = {}; A.toast(Jn.L("joined", { nick: d.nick })); draw(); } else nickErr("#pl-rules-err", d); }); });
      root.querySelectorAll("[data-lbb]").forEach((b) => b.addEventListener("click", () => { lbBoard = b.getAttribute("data-lbb"); lbView = "public"; draw(); }));
      const period = root.querySelector("#pl-lb-period");
      if (period) period.addEventListener("change", () => { lbBoard = period.value || "season"; lbView = "public"; draw(); });
      root.querySelectorAll("[data-lbmode]").forEach((b) => b.addEventListener("click", () => {
        const m = b.getAttribute("data-lbmode");
        if (m === "town") { lbSeg = "town"; lbMode = "public"; lbView = "public"; const tid = myTownId(); if (tid) lbTown = tid; }
        else if (m === "island" || m === "public") { lbSeg = "island"; lbMode = "public"; lbView = "public"; lbTown = "all"; }
        else { lbSeg = "private"; lbMode = "private"; const l0 = myLeagues()[0]; lbView = l0 ? "code:" + l0.code : "public"; if (l0) delete lbCache[lbView]; }
        draw();
      }));
      root.querySelectorAll("[data-lbshare]").forEach((b) => b.addEventListener("click", () => { if (J() && J().shareTap) J().shareTap("invite"); const code = b.getAttribute("data-lbshare"); const text = t6("shareText", { code }) + " " + location.origin + "/?lg=" + encodeURIComponent(code) + "#/nightout/leagues";
        if (navigator.share) navigator.share({ text }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => A.toast(t6("copiedCode"))).catch(() => A.toast(code)); else A.toast(code); }));
    }
  }
  const T6Q = {
    en: { earnBtn: "How to earn points", questsBtn: "Quests", qH: "Quests", qHint: "Bonus points for real price actions. Only actions that score points count.",
      q_daily: "Daily", q_dailyNote: "Resets at 00:00 Hawaii time", q_weekly: "Weekly", q_weeklyNote: "Resets Monday 00:00 Hawaii time", q_once: "One-off", q_special: "Hawaii specials",
      claim: "Claim +{n}", claimed: "Claimed ✓", claimedN: "Claimed {c}/{m}", reward: "+{n} pts", claimedToast: "+{n} bonus points!", deviceNote: "Counted on this phone",
      delConfirm: "Are you sure? This can't be undone." },
    es: { earnBtn: "Cómo ganar puntos", questsBtn: "Misiones", qH: "Misiones", qHint: "Puntos extra por acciones reales con precios. Solo cuentan las acciones que suman puntos.",
      q_daily: "Diarias", q_dailyNote: "Se reinician a las 00:00 hora de Hawái", q_weekly: "Semanales", q_weeklyNote: "Se reinician el lunes a las 00:00 hora de Hawái", q_once: "Únicas", q_special: "Especiales de Hawái",
      claim: "Reclamar +{n}", claimed: "Reclamada ✓", claimedN: "Reclamadas {c}/{m}", reward: "+{n} pts", claimedToast: "¡+{n} puntos extra!", deviceNote: "Contado en este móvil",
      delConfirm: "¿Seguro? No se puede deshacer." }
  };
  Object.keys(T6Q).forEach((l) => Object.assign(T6[l], T6Q[l]));
  let delOpen = false;
  function qDef(id) { const c = J() && J().cat; return ((c && c.quests) || []).find((q) => q.id === id); }
  function questsHtml() {
    const Jn = J(); const me = Jn && Jn.me; const c = Jn && Jn.cat;
    if (!c) return `<div class="card no-card" id="pl-quests"><p class="bar-meta">…</p></div>`;
    const server = (me && me.ok && me.quests) || [];
    const byId = {}; server.forEach((q) => { byId[q.id] = q; });
    const rows = c.quests.map((d) => Object.assign({ id: d.id, period: d.period, goal: d.goal, reward: d.reward, progress: 0, claimed: 0, max: d.max || 1, claimable: false, done: false, special: !!d.special }, byId[d.id] || {}));
    const group = (title, note, list) => list.length ? `<div class="card no-card pl-qgroup"><h2>${esc(title)}</h2>${note ? `<p class="bar-meta">${esc(note)}</p>` : ""}<ul class="pl-qlist">${list.map(qRow).join("")}</ul></div>` : "";
    return `<div id="pl-quests"><div class="pl-jx pl-jx-lite">${subTop()}<div class="pl-cta-row pl-qe-row"><span class="pl-btn-lime pl-btn-big pl-qe-here" aria-current="page">🎯 ${esc(t5("tab_quests"))}</span><button type="button" class="pl-btn-orange pl-btn-big" data-earn-open>💡 ${esc(t6("earnBtn"))}</button></div></div><div class="card no-card"><h2>${esc(t6("qH"))}</h2><p class="bar-meta">${esc(t6("qHint"))}</p></div>
      ${barInviteQuestHtml(me)}
      ${group(t6("q_daily"), t6("q_dailyNote"), rows.filter((r) => r.period === "daily"))}
      ${friendQuestHtml(me)}
      ${group(t6("q_weekly"), t6("q_weeklyNote"), rows.filter((r) => r.period === "weekly"))}
      ${group(t6("q_once"), "", rows.filter((r) => r.period === "once" && !r.special))}
      ${group(t6("q_special"), "", rows.filter((r) => r.special))}</div>`;
  }
  function pendingPtsHtml(me, asChip) {   // v95.1e: own held price points, only visible to this device
    const n = Math.max(0, Number(me && me.ok && me.pending) || 0);
    if (!n) return "";
    const txt = esc(t6("pendingPts", { n }));
    return asChip ? `<small class="pl-pending">${txt}</small>` : `<p class="pl-pending" id="pl-pending">${txt}</p>`;
  }
  function myStatsHtml(me, w) {   // v95.1 My stats: Shares (display only) + Bar recruiter count
    const Jn = J(); if (!Jn || !me || !me.ok || !me.nick) return "";
    const rc = me.recruiter || {}; const L = Jn.L;
    const cd = me.card || {};
    const cell = (k, n, l) => `<li data-stat="${k}"><strong>${Number(n) || 0}</strong><small>${esc(l)}</small></li>`;
    return `<ul class="pl-mystats" id="pl-mystats">${cell("points", w.earned, t6("earnedPts"))}${cell("approved", cd.approved, t6("pcPrices"))}${cell("up", cd.up, t6("pcUp"))}${cell("down", cd.down, t6("pcDown"))}${cell("badges", (cd.badges || []).length, t6("pcBadges"))}${cell("shares", me.shares, L("sharesL"))}${cell("recruits", rc.bars, L("rc_h"))}${cell("friends", (me.friendInvites || {}).awarded, Jn.L("fi_h"))}</ul>`;
  }
  function friendQuestHtml(me) {   // v95.1 Invite a friend (approved mockup: Quests > Invites)
    const Jn = J(); const L = Jn.L; const fi = (me && me.ok && me.friendInvites) || { reward: 200, max: 10, joined30: 0 };
    const n = fi.reward || 200, m = fi.max || 10, j = Math.min(m, fi.joined30 || 0);
    return `<div class="card no-card pl-qgroup" id="pl-q-invites"><h2>${esc(A.state.lang === "es" ? "Invitaciones" : "Invites")}</h2><ul class="pl-qlist"><li class="pl-quest pl-fi-quest" data-quest="invite_friend"><div class="pl-qtop"><strong>👫 ${esc(L("fi_h"))}</strong><span class="pl-qreward">+${n}</span></div>
      <small>${esc(L("e_friend", { n, m }))}</small>
      <span class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${j}"><span class="pl-bar-fill" data-pct="${Math.round(j / m * 100)}"></span></span>
      <small class="pl-prog-txt" id="pl-fi-count">${esc(L("fi_joined", { j, m }))}</small>
      <p><button type="button" class="pl-sbtn buy" data-invite-friend>${esc(L("fi_h"))}</button></p></li></ul></div>`;
  }
  function barInviteQuestHtml(me) {   // v95.1 Bar recruiter: Nth approved bar = N x 1000 + one free item each (no cap)
    const Jn = J(); const L = Jn.L; const rc = (me && me.ok && me.recruiter) || { bars: 0, credits: 0, nextPoints: 1000, pending: 0 };
    const bi = (me && me.ok && me.barInvites) || { pending: 0 };
    return `<div class="card no-card pl-qgroup pl-recruit" id="pl-q-barinvite"><div class="pl-qtop"><h2>🏆 ${esc(L("rc_h"))}${rc.bars > 1 ? ` <span class="pl-rc-x">x${rc.bars}</span>` : ""}</h2><span class="pl-qreward">+${rc.nextPoints || 1000}</span></div>
      <p class="pl-rc-sub">${esc(L("rc_sub"))}</p><p>${esc(L("rc_next", { n: (rc.nextPoints || 1000).toLocaleString(A.state.lang === "es" ? "es-ES" : "en-GB") }))}</p>
      <small class="pl-prog-txt" id="pl-barinv-count">${esc(L("rc_count", { n: rc.bars || 0 }))} · ${esc(t6("qBarInv", { a: rc.bars || 0, p: rc.points || 0, w: bi.pending || 0 }))}</small>
      <p class="pl-row"><button type="button" class="pl-btn-lime pl-btn-sm" data-invite-bar>${esc(L("rc_btn"))}</button>${rc.credits > 0 ? `<button type="button" class="pl-btn-orange pl-btn-sm" data-recruit-free id="pl-rc-free">${esc(L("rc_freeOpen", { n: rc.credits }))}</button>` : ""}</p>
      <small>${esc(L("e_barInvite", { n: 1000 }))}</small></div>`;
  }
  function freeItems() {   // every Shop item with a price that the player doesn't own yet, plus the Lifetime account
    const Jn = J(); const c = Jn && Jn.cat; if (!c) return [];
    const w = wallet(); const out = [];
    shopCats().forEach((cd) => (cd.parts || []).forEach((pt) => (c.parts[pt] || []).filter((o) => o.cost && !owns(o, pt, w)).forEach((o) => out.push({ key: pt + ":" + o.id, pt, o }))));
    const lt = Jn.me && Jn.me.ok && Jn.me.lifetime; if (lt && !lt.owned) out.unshift({ key: "lifetime:account", lt: 1 });
    return out;
  }
  function openFree() {
    const Jn = J(); if (!Jn) return; const cfg = Jn.myCfg();
    const html = freeItems().map((x) => x.lt ? `<div class="pl-sitem pl-rc-lt" data-free-item="lifetime:account"><span class="pl-rc-ltico" aria-hidden="true">∞</span><span class="pl-sname">${esc(Jn.L("rc_freeLt"))}</span><button type="button" class="pl-sbtn buy" data-free="lifetime:account">${esc(Jn.L("rc_freeBtn"))}</button></div>`
      : `<div class="pl-sitem" data-free-item="${esc(x.key)}">${Jn.avatarHtml(previewCfg(cfg, x.pt, x.o.id), artMode(x.pt), "")}<span class="pl-sname">${esc(itemName(x.pt, x.o.id))}</span><button type="button" class="pl-sbtn buy" data-free="${esc(x.key)}">${esc(Jn.L("rc_freeBtn"))}</button></div>`).join("");
    const el = Jn.openRecruitFree(html);
    el.querySelectorAll("[data-free]").forEach((b) => b.addEventListener("click", () => {
      const key = b.getAttribute("data-free"); el.querySelectorAll("[data-free]").forEach((x) => { x.disabled = true; });
      Jn.redeemRecruit(key).then((d) => {
        if (d && d.ok) { el.remove(); A.toast(Jn.L("rc_freeDone")); draw(); return; }
        const e = el.querySelector("#pl-rc-err"); if (e) { e.textContent = Jn.errText(d); e.hidden = false; } el.querySelectorAll("[data-free]").forEach((x) => { x.disabled = false; });
      });
    }));
  }
  function qRow(r) {
    const d = qDef(r.id) || {}; const es = A.state.lang === "es";
    const goal = r.max > 1 ? r.max : r.goal; const prog = r.max > 1 ? r.progress : Math.min(r.progress, r.goal);
    const btn = r.claimable ? `<button type="button" class="pl-sbtn buy pl-claim" data-claim="${esc(r.id)}">${esc(t6("claim", { n: r.reward }))}</button>`
      : r.done ? `<span class="pl-qdone">${esc(r.max > 1 ? t6("claimedN", { c: r.claimed, m: r.max }) : t6("claimed"))}</span>`
      : `<span class="pl-qreward">${esc(t6("reward", { n: r.reward }))}</span>`;
    return `<li class="pl-quest ${r.done ? "done" : ""} ${r.claimable ? "ready" : ""}" data-quest="${esc(r.id)}"><div class="pl-qtop"><strong>${esc(es ? d.es : d.en)}</strong>${btn}</div>
      <small>${esc(es ? d.howEs : d.howEn)}${d.kind === "device" ? " · " + esc(t6("deviceNote")) : ""}</small>
      <span class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${prog}"><span class="pl-bar-fill" data-pct="${Math.round(prog / Math.max(1, goal) * 100)}"></span></span>
      <small class="pl-prog-txt">${prog}/${goal}${r.max > 1 && r.claimed ? " · " + esc(t6("claimedN", { c: r.claimed, m: r.max })) : ""}</small></li>`;
  }
  function qeRowHtml() { return `<div class="pl-cta-row pl-qe-row"><a class="pl-btn-lime pl-btn-big" href="#/nightout/quests" id="pl-quests-btn">🎯 ${esc(t5("tab_quests"))}</a><button type="button" class="pl-btn-orange pl-btn-big" data-earn-open id="pl-earn-btn">💡 ${esc(t6("earnBtn"))}</button></div>`; }   // Quests + How to earn points (Liam 18:11: Quests live inside Profile)
  function profileExtrasHtml() {
    return `
      <div class="pl-cta-row pl-cta-small pl-invite-row"><button type="button" class="pl-btn-ghost pl-btn-sm" data-invite-friend id="pl-invite-friend">👫 ${esc(t6("inviteFriend"))}</button><button type="button" class="pl-btn-ghost pl-btn-sm" data-invite-bar id="pl-invite-bar">🏪 ${esc(t6("inviteBar"))}</button></div>`;
  }
  function deleteHtml() {
    const Jn = J();
    return `<div class="pl-delete" id="pl-delete">${delOpen ? `<p class="pl-del-warn"><strong>${esc(Jn.L("deleteH"))}</strong><br>${esc(Jn.L("deleteBody"))}</p><p><strong>${esc(t6("delConfirm"))}</strong></p>
      <p class="pl-row"><button type="button" class="pl-btn-danger" id="pl-del-yes">${esc(Jn.L("deleteYes"))}</button><button type="button" class="pl-btn-ghost pl-btn-sm" id="pl-del-no">${esc(Jn.L("deleteNo"))}</button></p><p class="form-error" id="pl-del-err" role="alert" hidden></p>`
      : `<button type="button" class="pl-link pl-del-link" id="pl-del-open">🗑️ ${esc(Jn.L("deleteH"))}</button>`}</div>`;
  }
  function bindQuests() {
    const Jn = J(); if (!Jn) return;
    root.querySelectorAll("[data-earn-open]").forEach((b) => b.addEventListener("click", () => Jn.openEarn()));
    root.querySelectorAll("[data-invite-bar]").forEach((b) => b.addEventListener("click", () => Jn.inviteBar()));
    root.querySelectorAll("[data-invite-friend]").forEach((b) => b.addEventListener("click", () => Jn.inviteFriend()));
    root.querySelectorAll("[data-recruit-free]").forEach((b) => b.addEventListener("click", () => { location.hash = "#/nightout/me/shop"; setTimeout(openFree, 300); }));
    root.querySelectorAll("[data-claim]").forEach((b) => b.addEventListener("click", () => {
      b.disabled = true; const id = b.getAttribute("data-claim");
      Jn.claimQuest(id).then((d) => { if (d && d.ok) A.toast(t6("claimedToast", { n: d.reward })); else A.toast(Jn.errText(d)); draw(); });
    }));
    const dOpen = root.querySelector("#pl-del-open"); if (dOpen) dOpen.addEventListener("click", () => { delOpen = true; draw(); const y = root.querySelector("#pl-del-yes"); if (y) y.focus(); });
    const dNo = root.querySelector("#pl-del-no"); if (dNo) dNo.addEventListener("click", () => { delOpen = false; draw(); });
    const dYes = root.querySelector("#pl-del-yes");
    if (dYes) dYes.addEventListener("click", () => { dYes.disabled = true; Jn.deleteMyData().then((d) => {
      if (d && d.ok) { A.toast(Jn.L("deleted")); setTimeout(() => { location.hash = "#/"; location.reload(); }, 900); }
      else { const e = root.querySelector("#pl-del-err"); if (e) { e.textContent = Jn.errText(d); e.hidden = false; } dYes.disabled = false; } }); });
  }
  function gameBump(k, n, max) { const g = A.loadJSON("pinthawaii.v951.games", {}) || {}; g[k] = max ? Math.max(Number(g[k]) || 0, n) : (Number(g[k]) || 0) + n; A.saveJSON("pinthawaii.v951.games", g); }
  let root = null;
  document.addEventListener("click", (e) => { const t = e.target && e.target.closest && e.target.closest("[data-pcard]"); if (t && root && root.contains(t)) openPlayerCard(t.getAttribute("data-pcard")); });
  document.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; const t = e.target && e.target.closest && e.target.closest("[data-pcard]"); if (t && root && root.contains(t)) { e.preventDefault(); openPlayerCard(t.getAttribute("data-pcard")); } });
  document.addEventListener("pl951:art", () => { try { draw(); } catch (e) { /* ignore */ } });   // v95.1 raster avatar manifest arrived
  function draw() {
    if (!root || !document.body.contains(root)) return;
    const st = window.PLStore ? PLStore.myStats() : { prices: 0, pending: 0, pioneer: [] };
    const tab = curTab();
    const Jb = J();
    if (Jb && Jb.banned()) {   // suspended: Journey (profile, leagues, quests, shop, games) is off; browsing the rest of the app still works
      root.innerHTML = Jb.suspendedHtml() + `<p class="bar-meta no5-responsible" id="no5-responsible">${esc(t5("responsible"))}</p>`;
      return;
    }
    if (tab !== "me") profilePaneMode = "";
    const body = tab === "plan" ? planHtml() : tab === "wheel" ? wheelHtml() : tab === "leagues" ? leaguesHtml() : tab === "quests" ? questsHtml() : tab === "guess" ? guessHtml() : tab === "bingo" ? bingoHtml() : (curSub() === "shop" ? shopHtml() : curSub() === "customise" ? custHtml() : profileHtml());
    root.innerHTML = tabsHtml(tab) + body + `<p class="bar-meta no5-responsible" id="no5-responsible">${esc(t5("responsible"))}</p>`;
    root.querySelectorAll("[data-bg]").forEach((el) => { el.style.background = el.getAttribute("data-bg"); }); // CSP: no inline style attributes
    const tOn = root.querySelector(".no5-tab.on"); if (tOn && tOn.parentElement) tOn.parentElement.scrollLeft = Math.max(0, tOn.offsetLeft - tOn.parentElement.offsetLeft - 16);   // keep the active tab visible on the one-row strip
    const wsvg = root.querySelector("#no5-wheel-svg"); if (wsvg) wsvg.style.transform = "rotate(" + spinDeg + "deg)";
    if (tab === "me") bind();
    bind95(tab);
    bindJourney(tab);
    bindQuests();
  }
  function saveProfile(patch) { const p = Object.assign(profile(), patch); A.saveJSON(K.profile, p); applyAccent(); }
  function bind() {
    root.querySelectorAll("[data-unbeen]").forEach((b) => b.addEventListener("click", () => { const m = A.beenHere(); delete m[b.getAttribute("data-unbeen")]; A.saveJSON("pinthawaii.v94.been", m); draw(); }));
    const sel = root.querySelector("#no-town");
    if (sel) sel.addEventListener("change", () => { geo = null; huntTown = sel.value; draw(); });
    const loc = root.querySelector("#no-loc");
    if (loc) loc.addEventListener("click", () => {
      if (!navigator.geolocation) { A.toast(tt("locFail")); return; }
      navigator.geolocation.getCurrentPosition((pos) => { geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; draw(); }, () => { A.toast(tt("locFail")); }, { timeout: 8000, maximumAge: 300000 });
    });
  }
  window.PLNightOut = {
    mount(el) { root = el; lbCache = {}; draw(); if (window.PLStore && PLStore.fetchMe) PLStore.fetchMe(true); if (window.PLJourney) { PLJourney.catalog().then(() => PLJourney.refreshMe(true)).then(() => { if (!spinning) draw(); }); } },
    refresh() { if (!spinning) draw(); },
    invalidateBoard,
    applyAccent
  };
})();
