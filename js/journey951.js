/* PintHawaii v95.1 — My Hawaii Journey core (loaded after app.js on the app shell).
   Avatar renderer (layered inline SVG, no images), nickname prompt (once per app open until a name exists),
   Home league strip, IndexedDB backup of this device's Journey data, recovery code, penalty warnings.
   Nothing here scores drinking. Only the nickname, avatar choices and badge picks are sent, with the random
   device id; no login, email, IP or location. Body and skin tone are avatar choices only. */
(function () {
  const A = window.PLApp;
  if (!A) return;
  const API = "/api/community.php";
  const K = { profile: "pinthawaii.v94.profile", lbOn: "pinthawaii.v95.lbon", leagues: "pinthawaii.v95.leagues", rc: "pinthawaii.v951.rc",
    av: "pinthawaii.v951.avatar", skipped: "pinthawaii.v951.nickSkipped", me: "pinthawaii.v951.me", games: "pinthawaii.v951.games", tok: "pinthawaii.v951.tok",
    penSeen: "pinthawaii.v951.penSeen", guess: "pinthawaii.v95.guess", been: "pinthawaii.v94.been" };
  const BACKUP = ["pinthawaii.deviceId", "pinthawaii.deviceSig", K.tok, K.profile, K.lbOn, K.leagues, K.rc, K.av, K.skipped, K.games, K.penSeen, K.guess, K.been,
    "pinthawaii.v94.priced", "pinthawaii.confirms", "pinthawaii.v95.bingo", "pinthawaii.v95.wheel", "pinthawaii.v95.plan"];
  const S = {
    en: {
      promptH: "Join the PintHawaii league", promptSub: "Pick a nickname to join the free public league. Skip if you just want prices.",
      promptRules: "Points: +25 first price at a bar (or replacing one 30+ days old), +10 price update, +5 confirm, +5 Been here at a new bar, +1 upvote a bar. Seasons last 5 days. Only your nickname is public. No login, no email.",
      nick: "Your name", nickPh: "e.g. BeachBoss", body: "Choose your character", male: "Male", female: "Female", skin: "Skin tone", save: "Save and join the league",
      skip: "Skip for now", pickH: "Pick your name", pickSub1: "Join the ", pickFun: "fun", pickSub2: ". Claim your spot.", howPoints: "How points work",
      privacy: "No email, no password, no sign-up. Your character stays on this phone; only your nickname shows on leaderboards.", brandSub: "My Hawaii Journey",
      adult: "I'm 21 or over", err_age: "Please tick 'I'm 21 or over' to save a name and join the league.", publicNick: "Your nickname is shown publicly on leaderboards.",
      earnH: "How to earn points", earnClose: "Got it",
      e_new: "+{n} first-ever price at a bar, or replacing a price {d}+ days old", e_update: "+{n} price update", e_confirm: "+{n} tap the green tick (Yes, this is right) on someone else's price", e_been: "+{n} Been here at a new bar", e_vote: "+{n} upvote a bar (a downvote still counts as a vote, for 0 points). One vote per bar per day.", e_x: "Red X (Wrong price): submit the right price for the update points. Sending the same price counts as a confirm. You can't tick or X your own price, and only once per price.",
      e_caps: "Daily limits: {new} first or replaced prices, {update} updates, {confirm} confirms, {been} Been here, {vote} votes.",
      e_pen: "Incorrect prices: a price you added counts as incorrect when someone on another phone taps the red X and sends a different price while yours was still current (under {d} days old), or an admin declines it. Bar verified and menu prices never give anyone a strike. 1st and 2nd: a warning and -{n} each. 3rd: your points reset to 0 (badges and items are kept). 4th: final warning and -{n}. 5th: your account is banned for good.",
      e_barInvite: "Bar recruiter (biggest prize): share your Invite a bar link. When we approve a bar that claimed through it, you earn 1,000 points for your 1st bar, 2,000 for your 2nd, 3,000 for your 3rd and so on, plus one free Shop item of your choice (Lifetime account included), and the bar gets 30 days of All-in free. Bars already on PintHawaii don't count.",
      e_lifetime: "Lifetime account (Shop): keep your nickname for good. Needs {cost} points to spend, {correct} correct prices, {bars}+ different bars priced and no more than {max} declines.",
      e_wallet: "Earned points are your score. Points to spend go down when you buy items in the Shop, but spending never lowers your leaderboard score.",
      e_tiers: "Leaderboard tags go by your all-time points: {list}. Founder is an extra tag on top.",
      e_boards: "Seasons last {s} days, then start fresh. The 30-day board shows everything you earned in the last {b} days.",
      e_quests: "Quests give bonus points ({n} quests, up to +{max} for one). Bonus points count as earned points.",
      e_free: "Points are free. No purchase, no cash-out, no prizes.",
      earnBiggest: "Biggest prize", earnBarPlus: "plus a free Shop item",
      earnGrpPrices: "Prices", earnGrpBars: "Bars", earnGrpFriends: "Friends", earnGrpBonus: "Bonus",
      earnFine: "The small print", earnInfo: "More about this",
      e_new_t: "Add a first price", e_update_t: "Update a price", e_confirm_t: "Tick a price as right", e_x_t: "Correct a wrong price",
      e_vote_t: "Vote for a bar", e_been_t: "Been here at a new bar", e_friend_t: "Invite a friend", e_quests_t: "Complete a quest",
      e_quests_pill: "up to +{max}",
      e_new_d: "First-ever price at a bar, or replacing a price {d}+ days old.",
      e_confirm_d: "Tap the green tick (Yes, this is right) on someone else's price. You can't tick or X your own price, and only once per price.",
      e_x_d: "Red X (Wrong price): submit the right price for the update points (+{u}). Sending the same price counts as a confirm (+{c}). You can't tick or X your own price, and only once per price.",
      e_vote_d: "A downvote still counts as a vote, for 0 points. One vote per bar per day.",
      e_friend_d: "When a friend on a new phone saves a nickname (21+) and adds, updates or confirms a price that isn't declined. Up to {m} every {d} days.",
      e_quests_d: "{n} quests, up to +{max} for one. Bonus points count as earned points.",
      deleteH: "Delete my data", deleteBody: "This removes your nickname, league entries, points, items, quests, badges and recovery code from our server, and clears this phone. Prices you added stay on the site without any link to you. A founder spot that was used is not given back.",
      deleteYes: "Yes, delete my data", deleteNo: "Cancel", deleted: "Your game data was deleted.", err_bad_token: "This phone can't prove it owns this data, so nothing was deleted.", restore: "Restore with code", restoreH: "Restore with your code", codePh: "XXXXX-XXXXX", restoreBtn: "Restore",
      founderLeft: "Founder spots left: {n}/50", compact: "Pick a nickname to join the league", join: "Join", close: "Close",
      err_taken: "Name already taken, choose a new name", err_rude: "Choose a new name",
      err_length: "Use 2 to 20 characters.", err_chars: "Use letters, numbers, spaces, dots or dashes only.",
      err_balance: "You need {n} points to change your name. You have {b}.",
      err_bad_code: "That code doesn't match. Check it and try again.", err_rate_limited: "Too many tries. Please wait a bit.",
      err_network: "No connection. Try again in a moment.", err_other: "Something went wrong. Try again.",
      joined: "You're in the league as {nick}!", restored: "Welcome back, {nick}!", restoredNoName: "Your points and badges are back. Pick a new nickname.",
      stripJoin: "🏆 Join the public league", stripJoinSub: "Free, nickname only. Earn points for prices.",
      stripPick: "Pick a nickname", stripMe: "{nick}, {pts} pts in 30 days", stripRank: "#{rank} this season", stripNoRank: "No season points yet", stripDays: "{n} days left",
      stripDay: "1 day left", seeBoard: "See leaderboard", founder: "Founder member", you: "You",
      pen1: "Warning: a price you added was declined as incorrect (-10). 3 incorrect prices reset your points to 0; 5 mean a permanent ban.",
      pen2: "Second warning: another of your prices was declined as incorrect (-10). One more and your points reset to 0.",
      pen3: "Your points were reset to 0 after 3 incorrect prices. Your badges and items are kept. 2 more incorrect prices and you'll be banned for good.",
      pen4: "One more incorrect price and you'll be banned for good.",
      pen5: "Your account is suspended after 5 incorrect prices.",
      suspH: "Your account is suspended", suspUntil: "Until {d}.", suspPerm: "This suspension is permanent.",
      suspBody: "You can still browse prices, bars, events and the map. My Hawaii Journey, the leagues, quests, shop, games, voting and adding prices are switched off for this phone.",
      fi_h: "Invite a friend", fi_s1: "Send your personal link", fi_s2: "They pick a nickname and add or confirm one price", fi_s3: "You get +{n} points", fi_link: "Your link", fi_share: "Share link", fi_copy: "Copy link", fi_copied: "Link copied",
      fi_joined: "Friends joined: {j} of {m} this month", fi_pending: "Pending", fi_wait: "Waiting for first price", fi_paid: "+{n} paid", fi_rev: "Reward taken back", fi_capped: "Over the monthly limit",
      fi_rules: "You earn +{n} when your friend, on a new phone, saves a nickname, ticks 21+, and adds, updates or confirms a price, as long as it isn't declined. Up to {m} rewards every 30 days. The reward is taken back if that first price is declined.",
      fi_free: "Points are free. No cash, no prizes.", fi_shareText: "Find the best bar prices in Hawaii and play My Hawaii Journey with me: {url}", fi_invitedBy: "Invited by {nick}",
      e_friend: "+{n} Invite a friend: when a friend on a new phone saves a nickname (21+) and adds, updates or confirms a price that isn't declined. Up to {m} every 30 days.",
      rc_h: "Bar recruiter", rc_sub: "The biggest prizes in My Hawaii Journey", rc_next: "Next approved bar: +{n} points + a free item of your choice", rc_count: "Bars recruited: {n}", rc_btn: "Invite a bar",
      rc_freeH: "Choose your free item", rc_freeSub: "{n} free items to choose (one per recruited bar). Keep it forever.", rc_freeBtn: "Choose", rc_freeDone: "Yours to keep!", rc_freeLt: "Lifetime account", rc_freeOpen: "🎁 Choose your free item ({n})",
      seeQuests: "See my quests", sharesL: "Shares", alreadyOn: "Already on PintHawaii", inviteThisBar: "Invite this bar",
      inviteBar: "Invite a bar", inviteBarText: "Is your bar on PintHawaii? Claim it free and get 30 days of All-in free: {url}", inviteBarCopied: "Bar invite link copied",
      lifetime: "Lifetime",
      ok: "OK", nameReset: "Your name resets in {n} days", nameExpired: "Your nickname expired after 30 days. Pick a new one to keep playing."
    },
    es: {
      promptH: "Únete a la liga de PintHawaii", promptSub: "Elige un apodo para unirte gratis a la liga pública. Sáltalo si solo quieres precios.",
      promptRules: "Puntos: +25 primer precio de un bar (o sustituir uno de más de 30 días), +10 actualizar, +5 confirmar, +5 He estado en un bar nuevo, +1 voto positivo a un bar. Las temporadas duran 5 días. Solo tu apodo es público. Sin registro ni email.",
      nick: "Tu nombre", nickPh: "p. ej. ReyDeLaPlaya", body: "Elige tu personaje", male: "Hombre", female: "Mujer", skin: "Tono de piel", save: "Guardar y unirme a la liga",
      skip: "Ahora no", pickH: "Elige tu nombre", pickSub1: "Únete a la ", pickFun: "diversión", pickSub2: ". Consigue tu sitio.", howPoints: "Cómo funcionan los puntos",
      privacy: "Sin email, sin contraseña, sin registro. Tu personaje se queda en este móvil; solo tu apodo aparece en las clasificaciones.", brandSub: "Mi viaje Hawaii",
      adult: "Tengo 21 años o más", err_age: "Marca 'Tengo 21 años o más' para guardar un nombre y unirte a la liga.", publicNick: "Tu apodo se muestra públicamente en las clasificaciones.",
      earnH: "Cómo ganar puntos", earnClose: "Entendido",
      e_new: "+{n} primer precio de un bar, o sustituir un precio de más de {d} días", e_update: "+{n} actualizar un precio", e_confirm: "+{n} toca el tick verde (Sí, es correcto) en el precio de otra persona", e_been: "+{n} He estado en un bar nuevo", e_vote: "+{n} voto positivo a un bar (un voto negativo cuenta como voto, con 0 puntos). Un voto por bar al día.", e_x: "X roja (Precio incorrecto): envía el precio correcto y ganas los puntos de actualizar. Enviar el mismo precio cuenta como confirmar. No puedes marcar con tick ni X tu propio precio, y solo una vez por precio.",
      e_caps: "Límites diarios: {new} precios nuevos o sustituidos, {update} actualizaciones, {confirm} confirmaciones, {been} He estado, {vote} votos.",
      e_pen: "Precios incorrectos: un precio tuyo cuenta como incorrecto si alguien desde otro móvil toca la X roja y envía un precio distinto mientras el tuyo seguía vigente (menos de {d} días), o si lo rechaza un administrador. Los precios verificados por el bar y los de la carta nunca dan avisos a nadie. 1.º y 2.º: un aviso y -{n} cada uno. 3.º: tus puntos vuelven a 0 (conservas insignias y objetos). 4.º: último aviso y -{n}. 5.º: tu cuenta queda bloqueada para siempre.",
      e_barInvite: "Reclutador de bares (el mayor premio): comparte tu enlace Invita a un bar. Cuando aprobamos un bar que lo reclamó con tu enlace, ganas 1.000 puntos por tu 1.er bar, 2.000 por el 2.º, 3.000 por el 3.º y así sucesivamente, más un objeto gratis de la Tienda a tu elección (Cuenta de por vida incluida), y el bar consigue 30 días de All-in gratis. Los bares que ya están en PintHawaii no cuentan.",
      e_lifetime: "Cuenta de por vida (Tienda): conserva tu apodo para siempre. Necesitas {cost} puntos para gastar, {correct} precios correctos, {bars}+ bares distintos con precio y no más de {max} rechazos.",
      e_wallet: "Los puntos ganados son tu marcador. Los puntos para gastar bajan al comprar en la Tienda, pero gastar nunca baja tu puntuación en la clasificación.",
      e_tiers: "Las etiquetas de la clasificación van por tus puntos de siempre: {list}. Fundador es una etiqueta extra.",
      e_boards: "Las temporadas duran {s} días y luego empiezan de cero. La clasificación de 30 días muestra todo lo ganado en los últimos {b} días.",
      e_quests: "Las misiones dan puntos extra ({n} misiones, hasta +{max} por una). Los puntos extra cuentan como puntos ganados.",
      e_free: "Los puntos son gratis. Sin compras, sin canjear por dinero, sin premios.",
      earnBiggest: "El mayor premio", earnBarPlus: "más un objeto gratis de la Tienda",
      earnGrpPrices: "Precios", earnGrpBars: "Bares", earnGrpFriends: "Amigos", earnGrpBonus: "Extra",
      earnFine: "La letra pequeña", earnInfo: "Más información",
      e_new_t: "Añadir un primer precio", e_update_t: "Actualizar un precio", e_confirm_t: "Marcar un precio correcto", e_x_t: "Corregir un precio",
      e_vote_t: "Votar un bar", e_been_t: "He estado en un bar nuevo", e_friend_t: "Invita a un amigo", e_quests_t: "Completar una misión",
      e_quests_pill: "hasta +{max}",
      e_new_d: "Primer precio de un bar, o sustituir un precio de más de {d} días.",
      e_confirm_d: "Toca el tick verde (Sí, es correcto) en el precio de otra persona. No puedes marcar con tick ni X tu propio precio, y solo una vez por precio.",
      e_x_d: "X roja (Precio incorrecto): envía el precio correcto y ganas los puntos de actualizar (+{u}). Enviar el mismo precio cuenta como confirmar (+{c}). No puedes marcar con tick ni X tu propio precio, y solo una vez por precio.",
      e_vote_d: "Un voto negativo cuenta como voto, con 0 puntos. Un voto por bar al día.",
      e_friend_d: "Cuando un amigo, en un teléfono nuevo, guarda un apodo (21+) y añade, actualiza o confirma un precio que no se rechaza. Hasta {m} cada {d} días.",
      e_quests_d: "{n} misiones, hasta +{max} por una. Los puntos extra cuentan como puntos ganados.",
      deleteH: "Borrar mis datos", deleteBody: "Esto elimina de nuestro servidor tu apodo, tus ligas, puntos, objetos, misiones, insignias y código de recuperación, y limpia este móvil. Los precios que añadiste se quedan en la web sin ningún vínculo contigo. Una plaza de fundador ya usada no se devuelve.",
      deleteYes: "Sí, borrar mis datos", deleteNo: "Cancelar", deleted: "Tus datos del juego se han borrado.", err_bad_token: "Este móvil no puede demostrar que estos datos son suyos, así que no se ha borrado nada.", restore: "Recuperar con código", restoreH: "Recupera con tu código", codePh: "XXXXX-XXXXX", restoreBtn: "Recuperar",
      founderLeft: "Plazas de fundador: {n}/50", compact: "Elige un apodo para unirte a la liga", join: "Unirme", close: "Cerrar",
      err_taken: "Ese nombre ya existe, elige otro", err_rude: "Elige otro nombre",
      err_length: "Usa de 2 a 20 caracteres.", err_chars: "Usa solo letras, números, espacios, puntos o guiones.",
      err_balance: "Necesitas {n} puntos para cambiar el nombre. Tienes {b}.",
      err_bad_code: "Ese código no coincide. Revísalo e inténtalo de nuevo.", err_rate_limited: "Demasiados intentos. Espera un poco.",
      err_network: "Sin conexión. Inténtalo en un momento.", err_other: "Algo ha fallado. Inténtalo de nuevo.",
      joined: "¡Ya estás en la liga como {nick}!", restored: "¡Hola de nuevo, {nick}!", restoredNoName: "Tus puntos e insignias han vuelto. Elige un apodo nuevo.",
      stripJoin: "🏆 Únete a la liga pública", stripJoinSub: "Gratis, solo con apodo. Gana puntos con precios.",
      stripPick: "Elige un apodo", stripMe: "{nick}, {pts} pts en 30 días", stripRank: "#{rank} esta temporada", stripNoRank: "Aún sin puntos esta temporada", stripDays: "Quedan {n} días",
      stripDay: "Queda 1 día", seeBoard: "Ver clasificación", founder: "Miembro fundador", you: "Tú",
      pen1: "Aviso: se ha rechazado un precio tuyo por incorrecto (-10). Con 3 precios incorrectos tus puntos vuelven a 0; con 5, bloqueo permanente.",
      pen2: "Segundo aviso: se ha rechazado otro precio tuyo por incorrecto (-10). Uno más y tus puntos vuelven a 0.",
      pen3: "Tus puntos han vuelto a 0 tras 3 precios incorrectos. Conservas tus insignias y objetos. 2 precios incorrectos más y quedarás bloqueado para siempre.",
      pen4: "Un precio incorrecto más y quedarás bloqueado para siempre.",
      pen5: "Tu cuenta está suspendida tras 5 precios incorrectos.",
      suspH: "Tu cuenta está suspendida", suspUntil: "Hasta el {d}.", suspPerm: "Esta suspensión es permanente.",
      suspBody: "Puedes seguir viendo precios, bares, eventos y el mapa. Mi viaje Hawaii, las ligas, misiones, tienda, juegos, votos y añadir precios están desactivados en este móvil.",
      fi_h: "Invita a un amigo", fi_s1: "Envía tu enlace personal", fi_s2: "Tu amigo elige un apodo y añade o confirma un precio", fi_s3: "Tú ganas +{n} puntos", fi_link: "Tu enlace", fi_share: "Compartir enlace", fi_copy: "Copiar enlace", fi_copied: "Enlace copiado",
      fi_joined: "Amigos que se unieron: {j} de {m} este mes", fi_pending: "Pendientes", fi_wait: "Esperando el primer precio", fi_paid: "+{n} pagados", fi_rev: "Recompensa retirada", fi_capped: "Por encima del límite mensual",
      fi_rules: "Ganas +{n} cuando tu amigo, en un teléfono nuevo, guarda un apodo, confirma que tiene 18 años o más y añade, actualiza o confirma un precio, si no es rechazado. Hasta {m} recompensas cada 30 días. Si ese primer precio se rechaza, se retiran los puntos.",
      fi_free: "Los puntos son gratis. Sin dinero ni premios.", fi_shareText: "Encuentra los mejores precios de bares en Hawái y juega a Mi viaje Hawaii conmigo: {url}", fi_invitedBy: "Invitado por {nick}",
      e_friend: "+{n} Invita a un amigo: cuando un amigo, en un teléfono nuevo, guarda un apodo (21+) y añade, actualiza o confirma un precio que no se rechaza. Hasta {m} cada 30 días.",
      rc_h: "Reclutador de bares", rc_sub: "Los mayores premios de Mi viaje Hawaii", rc_next: "Próximo bar aprobado: +{n} puntos + un objeto gratis a tu elección", rc_count: "Bares reclutados: {n}", rc_btn: "Invita a un bar",
      rc_freeH: "Elige tu objeto gratis", rc_freeSub: "{n} objetos gratis para elegir (uno por bar reclutado). Para siempre.", rc_freeBtn: "Elegir", rc_freeDone: "¡Es tuyo para siempre!", rc_freeLt: "Cuenta de por vida", rc_freeOpen: "🎁 Elige tu objeto gratis ({n})",
      seeQuests: "Ver mis misiones", sharesL: "Compartidos", alreadyOn: "Ya está en PintHawaii", inviteThisBar: "Invita a este bar",
      inviteBar: "Invita a un bar", inviteBarText: "¿Tu bar está en PintHawaii? Reclámalo gratis y consigue 30 días de All-in gratis: {url}", inviteBarCopied: "Enlace para bares copiado",
      lifetime: "De por vida",
      ok: "Vale", nameReset: "Tu nombre se reinicia en {n} días", nameExpired: "Tu apodo caducó a los 30 días. Elige uno nuevo para seguir jugando."
    }
  };
  function L(k, v) { const d = S[A.state.lang === "es" ? "es" : "en"]; let s = d[k] != null ? d[k] : (S.en[k] != null ? S.en[k] : k); if (v) Object.keys(v).forEach((x) => { s = s.split("{" + x + "}").join(v[x]); }); return s; }
  const esc = A.esc;
  function lj(k, def) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? def : v; } catch (e) { return def; } }
  function sj(k, v) { A.saveJSON(k, v); backupSoon(); }
  function dev() { return window.PLStore && PLStore.deviceId ? PLStore.deviceId() : ""; }

  /* ---------- catalog ---------- */
  let CAT = null, catP = null;
  let ART = null;   // v95.1 raster avatar art manifest (data/avatar-art.json, built by tools/av_prep.py); SVG is the fallback per file
  function catalog() {
    if (!catP) {
      if (!window.PLAvKit && !document.querySelector('script[src*="avkit.js"]')) { const ks = document.createElement("script"); ks.src = "js/avkit.js?v=960"; ks.defer = true; document.head.appendChild(ks); }   // v95.1e layered avatar kit
      fetch("/data/avatar-art.json?v=960", { credentials: "same-origin" }).then((r) => r.ok ? r.json() : null).then((a) => { if (a && a.files) { ART = a; document.dispatchEvent(new CustomEvent("pl951:art")); } }).catch(() => {});
      catP = fetch("/data/journey951.json?v=960", { credentials: "same-origin" }).then((r) => r.json()).then((c) => { CAT = c; return c; }).catch(() => { catP = null; return null; });
    }
    return catP;
  }
  /* ---------- API ---------- */
  function get(qs) {
    return fetch(API + "?" + qs, { headers: { "X-PL-Device": dev(), Accept: "application/json" }, cache: "no-store", credentials: "same-origin" })
      .then((r) => r.json()).catch(() => ({ ok: false, error: "network" }));
  }
  function post(doName, body) {
    return fetch(API + "?do=" + doName, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, credentials: "same-origin",
      body: JSON.stringify(Object.assign({ device: dev() }, body || {})) }).then((r) => r.json()).catch(() => ({ ok: false, error: "network" }));
  }
  function errText(d) {
    if (!d) return L("err_other");
    if (d.error === "nick_bad") return L("err_" + (["taken", "rude", "length", "chars"].indexOf(d.reason) >= 0 ? d.reason : "rude"));
    if (d.error === "balance") return L("err_balance", { n: d.need || 1000, b: d.balance == null ? 0 : d.balance });
    if (d.error === "banned") { if (ME) { ME.banned = true; ME.ban = { until: d.until || null, permanent: !!d.permanent }; } return L("suspH"); }
    return L("err_" + (["bad_code", "rate_limited", "network", "age", "bad_token"].indexOf(d.error) >= 0 ? d.error : "other"));
  }

  /* ---------- IndexedDB backup (restores whichever copy survives) ---------- */
  function idb() {
    return new Promise((res) => {
      try { const r = indexedDB.open("pinthawaii-journey", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }
      catch (e) { res(null); }
    });
  }
  function idbAll(db) {
    return new Promise((res) => {
      const out = {};
      try { const c = db.transaction("kv", "readonly").objectStore("kv").openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); }; c.onerror = () => res(out); }
      catch (e) { res(out); }
    });
  }
  let bt = null;
  function backupSoon() { clearTimeout(bt); bt = setTimeout(backup, 300); }
  function backup() {
    return idb().then((db) => {
      if (!db) return;
      try { const st = db.transaction("kv", "readwrite").objectStore("kv"); BACKUP.forEach((k) => { const v = localStorage.getItem(k); if (v != null) st.put(v, k); }); } catch (e) { /* ignore */ }
    });
  }
  function restoreLocal() {
    return idb().then((db) => (db ? idbAll(db) : {})).then((all) => {
      const lostDevice = window.PLStore && PLStore.hadDeviceAtStart && !PLStore.hadDeviceAtStart();
      let changed = false;
      BACKUP.forEach((k) => {
        const v = all[k]; if (v == null) return;
        const cur = localStorage.getItem(k);
        const devKey = k === "pinthawaii.deviceId" || k === "pinthawaii.deviceSig";
        if (cur == null || (devKey && lostDevice && cur !== v)) { try { localStorage.setItem(k, v); changed = true; } catch (e) { /* ignore */ } }
      });
      if (changed) A.saveJSON("pinthawaii.v951.restoredAt", Date.now()); // bumps the app's memo generation
      return changed;
    });
  }
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ignore */ } }

  /* ---------- profile + me ---------- */
  function profile() { const p = lj(K.profile, {}) || {}; return { nick: String(p.nick || "").slice(0, 24), colour: Math.min(4, Math.max(0, Number(p.colour) || 0)) }; }
  function setNickLocal(nick) { const p = lj(K.profile, {}) || {}; p.nick = nick; sj(K.profile, p); sj(K.lbOn, !!nick); }
  let ME = lj(K.me, null), meP = null, meTs = 0;
  function pointsTouched() {
    meTs = 0;
    return refreshMe(true).then((d) => {
      refreshStrip();
      if (window.PLNightOut && typeof PLNightOut.invalidateBoard === "function") PLNightOut.invalidateBoard();
      return d;
    });
  }
  function refreshMe(force) {
    if (!force && meP && Date.now() - meTs < 60000) return meP;
    meTs = Date.now();
    const g = lj(K.games, {}) || {};
    meP = get("do=lb_me&bingo=" + Math.max(0, Math.min(8, Number(g.bingoLines) || 0))).then((d) => {
      if (d && d.ok) {
        if (typeof d.gameToken === "string" && /^[a-f0-9]{32}$/.test(d.gameToken)) { sj(K.tok, d.gameToken); delete d.gameToken; }
        const local = profile();
        if (d.nick) { if (local.nick !== d.nick || !lj(K.lbOn, false)) setNickLocal(d.nick); }
        else if (local.nick && lj(K.lbOn, false)) { setNickLocal(""); A.saveJSON("pinthawaii.v951.expiredNote", 1); } // name expired (or freed): ask again
        if (d.wallet && d.wallet.avatar) { const cur = lj(K.av, null); const merged = Object.assign({}, cur || {}, d.wallet.avatar); if (JSON.stringify(merged) !== JSON.stringify(cur)) sj(K.av, merged); }
        ME = d; A.saveJSON(K.me, d);
        if (d.banned) sj(K.penSeen, Math.max(Number(lj(K.penSeen, 0)) || 0, 5)); else checkPenalties(d);
      }
      return ME;
    });
    return meP;
  }
  function banned() { return !!(ME && ME.ok && ME.banned); }
  /** "Your account is suspended" card (EN/ES) with the end date when temporary. */
  function suspendedHtml() {
    const b = (ME && ME.ban) || {};
    const d = b.until ? new Date(b.until).toLocaleDateString(A.state.lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Atlantic/Canary" }) : "";
    return `<div class="card pl-suspended" id="pl-suspended" role="status"><h2>${esc(L("suspH"))}</h2><p>${esc(b.permanent || !b.until ? L("suspPerm") : L("suspUntil", { d }))}</p><p class="bar-meta">${esc(L("suspBody"))}</p><p><a class="pl-btn-ghost" href="#/list">${esc(A.state.lang === "es" ? "Ver bares" : "Browse bars")}</a></p></div>`;
  }
  /** v95.1 Shares (display only, server counts max 5 a day): app, bar, invite, vote. */
  function shareTap(kind) { if (!hasNick() || banned()) return; post("lb_share", { kind }).then((d) => { if (d && d.ok && ME && ME.ok) ME.shares = d.shares; }).catch(() => {}); }
  function shareOrCopy(text, url, copied) {
    if (navigator.share) return navigator.share({ text }).catch(() => {});
    if (navigator.clipboard) return navigator.clipboard.writeText(text).then(() => A.toast(copied)).catch(() => A.toast(url));
    A.toast(url);
  }
  /** v95.1 Invite a friend sheet (approved mockup): 3 steps, personal link, share/copy, monthly progress, pending friends, rules. */
  function inviteFriend() {
    return Promise.all([post("lb_fcode", {}), refreshMe(true)]).then(([d]) => {
      if (!(d && d.ok && d.code)) { A.toast(errText(d)); return d; }
      const url = location.origin + "/?fref=" + encodeURIComponent(d.code);
      const fi = (ME && ME.friendInvites) || { joined30: 0, max: 10, reward: 200, list: [] };
      const n = fi.reward || 200, m = fi.max || 10, j = Math.min(m, fi.joined30 || 0);
      const st = { pending: L("fi_wait"), awarded: L("fi_paid", { n }), reversed: L("fi_rev"), capped: L("fi_capped") };
      const list = (fi.list || []).map((x) => `<li class="pl-fi-friend pl-fi-${esc(x.status)}">${avatarHtml(x.av || null, "mini", x.nick)}<span><strong>${esc(x.nick || "—")}</strong><small>${esc(st[x.status] || x.status)}</small></span></li>`).join("");
      const el = openSheet("pl-earn-sheet", `<button type="button" class="pl-sheet-x" data-pl-close aria-label="${esc(L("close"))}">×</button>
        <h2 class="pl-fi-h">${esc(L("fi_h"))}</h2>
        <ol class="pl-fi-steps"><li><span class="pl-fi-n">1</span>${esc(L("fi_s1"))}</li><li><span class="pl-fi-n">2</span>${esc(L("fi_s2"))}</li><li><span class="pl-fi-n">3</span>${esc(L("fi_s3", { n }))}</li></ol>
        <label class="pl-label" for="pl-fi-link">${esc(L("fi_link"))}</label><input id="pl-fi-link" class="pl-fi-link" readonly value="${esc(url)}">
        <p><button type="button" class="pl-btn-lime pl-btn-big pl-fi-share" id="pl-fi-share">${esc(L("fi_share"))}</button></p>
        <p><button type="button" class="pl-btn-ghost pl-fi-copy" id="pl-fi-copy">${esc(L("fi_copy"))}</button></p>
        <p class="pl-fi-prog"><strong>${esc(L("fi_joined", { j, m }))}</strong><span class="pl-fi-cnt">${j}/${m}</span></p>
        <span class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${j}"><span class="pl-bar-fill" data-pct="${Math.round(j / m * 100)}"></span></span>
        ${list ? `<h3 class="pl-fi-ph">${esc(L("fi_pending"))}</h3><ul class="pl-fi-list">${list}</ul>` : ""}
        <p class="pl-fi-rules">${esc(L("fi_rules", { n, m }))}</p><p class="pl-fi-free">${esc(L("fi_free"))}</p>`);
      el.classList.add("pl-fi-sheet");
      el.querySelectorAll("[data-pct]").forEach((b) => { b.style.width = b.getAttribute("data-pct") + "%"; });
      const text = L("fi_shareText", { url });
      el.querySelector("#pl-fi-share").addEventListener("click", () => { shareTap("invite"); shareOrCopy(text, url, L("fi_copied")); });
      el.querySelector("#pl-fi-copy").addEventListener("click", () => { shareTap("invite"); if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => A.toast(L("fi_copied"))).catch(() => A.toast(url)); else A.toast(url); });
      return d;
    });
  }
  /** v95.1 Bar recruiter: choose one free Shop item per approved recruited bar (Lifetime included). */
  function openRecruitFree(itemsHtml) {
    const n = (ME && ME.recruiter && ME.recruiter.credits) || 0;
    const el = openSheet("pl-earn-sheet", `<button type="button" class="pl-sheet-x" data-pl-close aria-label="${esc(L("close"))}">×</button><h2>🎁 ${esc(L("rc_freeH"))}</h2><p class="bar-meta">${esc(L("rc_freeSub", { n }))}</p><div class="pl-shop-grid pl-rc-grid">${itemsHtml}</div><p class="form-error" id="pl-rc-err" role="alert" hidden></p>`);
    el.classList.add("pl-rc-sheet");
    return el;
  }
  function openCard(html) { const el = openSheet("pl-earn-sheet", html); el.classList.add("pl-pcard-sheet"); return el; }
  function redeemRecruit(item) { return post("lb_recruit", { item }).then((d) => { if (d && d.ok) { meTs = 0; return refreshMe(true).then(() => d); } return d; }); }
  /** Invite a bar: share the bar-claim page tagged with this player's invite code (?pref=, separate from the v93 bar ?ref=). */
  /** v95.1 bar page: Share this bar (counts as a share) + Invite this bar, or "Already on PintHawaii" for claimed bars. */
  function barShareHtml(bar) {
    const claimed = !!(bar.claimed || bar.featured);
    const inv = !hasNick() || banned() ? "" : claimed ? `<span class="pl-already" id="pl-bar-already">✓ ${esc(L("alreadyOn"))}</span>` : `<button type="button" class="pl-btn-ghost pl-btn-sm" id="pl-bar-invite">🏪 ${esc(L("inviteThisBar"))}</button>`;
    return `<p class="pl-bar-share pl-jx-lite"><button type="button" class="pl-btn-ghost pl-btn-sm" id="pl-bar-share">↗ ${esc(A.state.lang === "es" ? "Compartir" : "Share")}</button>${inv}</p>`;
  }
  function bindBarShare(bar) {
    const sh = document.getElementById("pl-bar-share");
    if (sh) sh.addEventListener("click", () => { shareTap("bar"); const url = location.origin + "/#/bar/" + encodeURIComponent(bar.id); shareOrCopy((bar.name || "") + " · PintHawaii " + url, url, L("fi_copied")); });
    const iv = document.getElementById("pl-bar-invite");
    if (iv) iv.addEventListener("click", () => inviteBar(bar.id));
  }
  function inviteBar(barId) {
    return post("lb_prefcode", {}).then((d) => {
      if (!(d && d.ok && d.code)) { A.toast(errText(d)); return d; }
      const url = location.origin + "/?pref=" + encodeURIComponent(d.code) + (barId ? "#/bar/" + encodeURIComponent(barId) : "#/list");
      const text = L("inviteBarText", { url });
      shareTap("invite");
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => A.toast(L("inviteBarCopied"))).catch(() => A.toast(url));
      else A.toast(url);
      return d;
    });
  }
  function hasNick() { return !!(ME && ME.ok ? ME.nick : (lj(K.lbOn, false) && profile().nick)); }

  /* ---------- avatar ---------- */
  const SKIN = { s1: "#f6d2b8", s2: "#e8b48f", s3: "#d99a6c", s4: "#c27c4a", s5: "#a8642f", s6: "#6e3d1c", s7: "#4a2614" };
  const STARTER = { shirt: "white", shorts: "black", shoes: "none", hat: "none", glasses: "none", acc: "none", outfit: "none", bg: "sand" };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /** Starter look for everyone: plain white tee, black shorts, barefoot, nothing else (body + skin from the seed for anonymous rows). */
  function defaultCfg(seed) {
    const h = hash(String(seed || "pl")); const body = h % 2 ? "female" : "male";
    return Object.assign({ body, skin: "s" + (1 + ((h >>> 3) % 7)), hair: body === "female" ? "bun" : "short" }, STARTER);
  }
  function withHair(base, cfg) { cfg = cfg || {}; const o = Object.assign(base, cfg); if (!cfg.hair) o.hair = o.body === "female" ? "bun" : "short"; return o; }   // v95.1e: female starter = curly bun (as the approved art)
  function myCfg() { return withHair(defaultCfg(dev()), lj(K.av, {}) || {}); }
  function fullCfg(cfg, seed) { return withHair(defaultCfg(seed), cfg); }
  const O = 'stroke="#4a2f1f" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
  let uid = 0;
  function limb(d, fill, w) { return `<path d="${d}" fill="none" stroke="#4a2f1f" stroke-width="${w + 3}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`; }
  const TIER = { bronze: "#c8834a", silver: "#c3c9cf", gold: "#e8b21f", diamond: "#6fd3f2" };
  function badgeTier(id) { const b = CAT && (CAT.badges || []).find((x) => x.id === id); return b ? b.tier : "bronze"; }
  function avatarSvg(cfgIn, opts) {
    const c = cfgIn, sk = SKIN[c.skin] || SKIN.s2, fem = c.body === "female", id = "pa" + (++uid), crop = opts && opts.crop;
    const out = []; const of = c.outfit && c.outfit !== "none" ? c.outfit : "";
    const hooded = ["banana", "lobster", "dino", "flamingo"].indexOf(of) >= 0, ownHat = ["canarian", "pirate", "lucha"].indexOf(of) >= 0 || hooded;
    const hairCol = c.hair === "beard" ? "#8a4a22" : (fem ? "#5a3418" : "#6b3f1f");
    // behind body
    if (c.acc === "surfboard" && !crop) out.push(`<ellipse cx="98" cy="110" rx="11" ry="58" transform="rotate(12 98 110)" fill="#7fd6d0" ${O}/><path d="M92 58 L104 162" stroke="#f2b632" stroke-width="3"/>`);
    if (of === "lucha" || of === "pirate") out.push(`<path d="M38 70 Q60 64 82 70 L92 168 Q60 176 28 168 Z" fill="${of === "lucha" ? "#d6322b" : "#3b2a6b"}" ${O}/>`);
    if (!hooded && !ownHat) {
      if (c.hair === "long") out.push(`<path d="M37 36 Q34 72 44 76 L76 76 Q86 72 83 36 Z" fill="${hairCol}" ${O}/>`);
      if (c.hair === "afro") out.push(`<circle cx="60" cy="34" r="30" fill="#2e1b10" ${O}/>`);
      if (c.hair === "mullet") out.push(`<path d="M40 40 Q38 66 48 68 L72 68 Q82 66 80 40 Z" fill="${hairCol}" ${O}/>`);
      if (c.hair === "ponytail") out.push(`<ellipse cx="84" cy="34" rx="7" ry="13" transform="rotate(25 84 34)" fill="${hairCol}" ${O}/>`);
    }
    // legs + shoes + shorts (replaced by outfits)
    const legC = of === "mankini" ? "#1d1d22" : (of === "lobster" ? "#d8412f" : of === "dino" ? "#4f9a3c" : of === "banana" ? "#f6d33c" : of === "flamingo" ? "#f39ac0" : of === "pirate" ? "#f1ece0" : of === "canarian" ? "#f6f2e8" : of === "lucha" ? "#d6322b" : sk);
    out.push(limb("M50 146 L48 180", legC, 11) + limb("M70 146 L72 180", legC, 11));
    if (!of) {
      if (c.shoes === "trainers") out.push(`<rect x="38" y="178" width="17" height="9" rx="4" fill="#fff" ${O}/><rect x="65" y="178" width="17" height="9" rx="4" fill="#fff" ${O}/><path d="M40 184h13M67 184h13" stroke="#e8742c" stroke-width="2"/>`);
      else if (c.shoes === "boots") out.push(`<path d="M41 172h14v16h-17v-5z" fill="#7a4c22" ${O}/><path d="M65 172h14v11l3 5h-17z" fill="#7a4c22" ${O}/>`);
      else if (c.shoes === "sandals") out.push(`<ellipse cx="47" cy="185" rx="9" ry="3.5" fill="#b07a3e" ${O}/><ellipse cx="73" cy="185" rx="9" ry="3.5" fill="#b07a3e" ${O}/><path d="M42 181h10M68 181h10" stroke="#7a4c22" stroke-width="2.5"/>`);
      else if (c.shoes === "flipflops") out.push(`<ellipse cx="47" cy="185" rx="9" ry="3.2" fill="#2c6cb0" ${O}/><ellipse cx="73" cy="185" rx="9" ry="3.2" fill="#2c6cb0" ${O}/><path d="M44 184 L48 179 L51 184M70 184 L74 179 L77 184" fill="none" stroke="#2c6cb0" stroke-width="2"/>`);
      else out.push(`<ellipse cx="46" cy="183.5" rx="7.5" ry="4" fill="${sk}" ${O}/><ellipse cx="74" cy="183.5" rx="7.5" ry="4" fill="${sk}" ${O}/>`); // barefoot
      const sc = { black: "#1f2026", blue: "#2c6cb0", khaki: "#c9b27c", stripes: "#ffffff", floral: "#1f8f8a" }[c.shorts] || "#1f2026";
      out.push(`<path id="${id}sh" d="M38 118 L82 118 L85 150 L63 152 L60 138 L57 152 L35 150 Z" fill="${sc}" ${O}/>`);
      if (c.shorts === "stripes") out.push(`<clipPath id="${id}cs"><path d="M38 118 L82 118 L85 150 L63 152 L60 138 L57 152 L35 150 Z"/></clipPath><g clip-path="url(#${id}cs)" stroke="#e0473c" stroke-width="4">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${30 + i * 8} 115v40"/>`).join("")}</g>`);
      if (c.shorts === "floral") out.push(`<g fill="#f2b632">${[[44, 128], [56, 142], [70, 126], [78, 142], [48, 146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join("")}</g><g fill="#e8742c">${[[64, 134], [42, 138], [76, 120]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join("")}</g>`);
    } else if (of === "pirate") out.push(`<path d="M41 170h14v18h-17v-5z" fill="#1d1d22" ${O}/><path d="M65 170h14v13l3 5h-17z" fill="#1d1d22" ${O}/>`);
    else out.push(`<ellipse cx="47" cy="185" rx="9" ry="3.2" fill="${of === "lobster" ? "#b9301f" : of === "canarian" ? "#b07a3e" : "#2c2c33"}" ${O}/><ellipse cx="73" cy="185" rx="9" ry="3.2" fill="${of === "lobster" ? "#b9301f" : of === "canarian" ? "#b07a3e" : "#2c2c33"}" ${O}/>`);
    // torso + arms
    const torso = fem ? "M43 70 Q60 64 77 70 L79 98 Q76 110 82 122 Q60 128 38 122 Q44 110 41 98 Z" : "M38 70 Q60 62 82 70 Q91 96 85 122 Q60 131 35 122 Q29 96 38 70 Z";
    const armC = of === "mankini" ? "#1d1d22" : of === "lobster" ? "#d8412f" : of === "dino" ? "#4f9a3c" : of === "banana" ? "#f6d33c" : of === "flamingo" ? "#f39ac0" : of === "pirate" ? "#a3262a" : sk;
    out.push(limb("M41 76 L29 116", armC, 10) + limb("M79 76 L91 116", armC, 10));
    out.push(`<circle cx="28" cy="119" r="5.5" fill="${of === "lobster" ? "#d8412f" : sk}" ${O}/><circle cx="92" cy="119" r="5.5" fill="${of === "lobster" ? "#d8412f" : sk}" ${O}/>`);
    if (of === "lobster") out.push(`<path d="M22 112 q-10 6 -2 16 q4 -6 10 -4 q-2 -8 -8 -12z M98 112 q10 6 2 16 q-4 -6 -10 -4 q2 -8 8 -12z" fill="#e2503a" ${O}/>`);
    out.push(`<path d="${torso}" fill="${sk}" ${O}/>`);
    // shirt or outfit body
    const sleeves = (col) => limb("M41 76 L36 90", col, 13) + limb("M79 76 L84 90", col, 13);
    if (!of) {
      const shirt = c.shirt || "white";
      if (shirt === "vest") out.push(`<path d="M46 70 Q60 80 74 70 L81 122 Q60 128 39 122 Z" fill="#ffffff" ${O}/>`);
      else if (shirt === "hawaiian") {
        if (fem) out.push(`<path d="${torso}" fill="#ffffff" ${O}/>`);
        else out.push(`<g fill="#e46a55" opacity=".6"><circle cx="52" cy="92" r="1"/><circle cx="66" cy="96" r="1"/><circle cx="58" cy="104" r="1"/><circle cx="63" cy="86" r="1"/></g>`);
        out.push(sleeves("#1f8f8a") + `<path d="M39 70 Q48 66 55 68 L57 124 Q46 126 37 122 Z" fill="#1f8f8a" ${O}/><path d="M81 70 Q72 66 65 68 L63 124 Q74 126 83 122 Z" fill="#1f8f8a" ${O}/>`);
        out.push(`<g>${[[44, 82, "#f2b632"], [48, 106, "#e8742c"], [74, 84, "#f39ac0"], [72, 108, "#f2b632"], [42, 96, "#f39ac0"], [78, 98, "#e8742c"]].map(([x, y, f]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${f}" stroke="#4a2f1f" stroke-width=".8"/>`).join("")}</g>`);
      } else {
        const col = { white: "#fbfbf8", teeteal: "#127c7a", teeorange: "#e8742c", stripes: "#ffffff", lanza: "#0f4c5c", founder: "#e8b21f", resident: "#1c3f73" }[shirt] || "#fbfbf8";
        out.push(sleeves(col) + `<path d="${torso}" fill="${col}" ${O}/>`);
        if (shirt === "stripes") out.push(`<clipPath id="${id}ct"><path d="${torso}"/></clipPath><g clip-path="url(#${id}ct)" stroke="#2c6cb0" stroke-width="3.5">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M30 ${74 + i * 8}h60"/>`).join("")}</g>`);
        if (shirt === "resident") out.push(`<circle cx="60" cy="86" r="6" fill="#f2b632" stroke="#14213d" stroke-width="1.2"/><path d="M50 98 l5 -7 4 4 3 -5 8 8z" fill="#e8742c" stroke="#14213d" stroke-width="1"/><text x="60" y="108" text-anchor="middle" font-size="6.2" font-weight="900" fill="#fbfbf8" font-family="sans-serif">${A.state.lang === "es" ? "RESIDENTE" : "RESIDENT"}</text>`);   // v95.1 Island resident
        if (shirt === "lanza") out.push(`<text x="60" y="100" text-anchor="middle" font-size="9" font-weight="800" fill="#f2b632" font-family="sans-serif">LANZA</text>`);
        if (shirt === "founder") out.push(`<path d="M52 82 l3 -5 2.6 3.4 2.4 -4.4 2.4 4.4 2.6 -3.4 3 5z" fill="#6b4a00"/><text x="60" y="97" text-anchor="middle" font-size="7" font-weight="900" fill="#3a2a00" font-family="sans-serif">Founder</text><text x="60" y="105" text-anchor="middle" font-size="7" font-weight="900" fill="#3a2a00" font-family="sans-serif">member</text><circle cx="73" cy="78" r="3" fill="#fff3c4" stroke="#6b4a00" stroke-width=".8"/>`);
      }
    } else {
      const OB = {
        banana: `<path d="M36 70 Q60 60 84 70 L86 150 Q60 160 34 150 Z" fill="#f6d33c" ${O}/><path d="M44 80 Q48 120 44 146" stroke="#d9b21f" stroke-width="2" fill="none"/>`,
        lobster: `<path d="M37 70 Q60 62 83 70 L85 148 Q60 156 35 148 Z" fill="#d8412f" ${O}/>${[90, 104, 118, 132].map((y) => `<path d="M40 ${y} Q60 ${y + 6} 80 ${y}" stroke="#a82a1c" stroke-width="2" fill="none"/>`).join("")}`,
        dino: `<path d="M37 70 Q60 62 83 70 L85 148 Q60 156 35 148 Z" fill="#4f9a3c" ${O}/><path d="M48 80 Q60 76 72 80 L74 140 Q60 146 46 140 Z" fill="#cfe8a8" ${O}/>`,
        flamingo: `<path d="M37 70 Q60 62 83 70 L85 146 Q60 154 35 146 Z" fill="#f39ac0" ${O}/><ellipse cx="60" cy="126" rx="31" ry="11" fill="#f7b5d2" ${O}/><path d="M86 124 Q100 100 92 84 Q88 76 96 72" fill="none" stroke="#4a2f1f" stroke-width="8" stroke-linecap="round"/><path d="M86 124 Q100 100 92 84 Q88 76 96 72" fill="none" stroke="#f39ac0" stroke-width="5" stroke-linecap="round"/><circle cx="97" cy="70" r="5" fill="#f39ac0" ${O}/><path d="M101 70 l6 2 -6 3z" fill="#2c2c33"/>`,
        lucha: `<path d="M41 70 Q60 64 79 70 L81 122 Q60 128 39 122 Z" fill="#2c6cb0" ${O}/><path d="M38 118 L82 118 L84 150 L36 150 Z" fill="#d6322b" ${O}/>`,
        canarian: `<path d="M36 72 L84 72 L90 124 Q60 134 30 124 Z" fill="#c8302c" ${O}/>${[84, 96, 108, 118].map((y, i) => `<path d="M${34 + i * .5} ${y} L${86 - i * .5} ${y}" stroke="${i % 2 ? "#f2b632" : "#1f8f8a"}" stroke-width="3"/>`).join("")}<path d="M40 122 L80 122 L83 150 L37 150 Z" fill="#f6f2e8" ${O}/>`,
        speedo: fem ? `<path d="M43 74 Q60 82 77 74 L80 120 Q72 132 60 134 Q48 132 40 120 Z" fill="#1f3f8a" ${O}/>` : `<g fill="#e46a55" opacity=".55"><circle cx="50" cy="90" r="1.1"/><circle cx="69" cy="94" r="1.1"/><circle cx="58" cy="104" r="1.1"/><circle cx="64" cy="84" r="1.1"/><circle cx="54" cy="112" r="1.1"/></g><path d="M40 120 L80 120 L74 134 Q60 138 46 134 Z" fill="#1f3f8a" ${O}/>`,
        mankini: `<path d="${torso}" fill="#1d1d22" ${O}/><path d="M44 120 L80 120 L83 150 L37 150 Z" fill="#1d1d22" ${O}/><path d="M46 70 L58 132 M74 70 L62 132 M54 128 Q60 136 66 128" fill="none" stroke="#9be22b" stroke-width="3.2"/>`,
        pirate: `<path d="M39 70 Q60 63 81 70 L84 152 Q60 158 36 152 Z" fill="#a3262a" ${O}/><path d="M52 70 L60 90 L68 70" fill="#f1ece0" ${O}/>${[96, 108, 120, 132].map((y) => `<circle cx="64" cy="${y}" r="1.8" fill="#f2b632"/>`).join("")}<path d="M38 124 L82 124" stroke="#1d1d22" stroke-width="5"/><rect x="56" y="121" width="9" height="7" rx="1" fill="#f2b632"/>`
      };
      out.push(OB[of] || "");
    }
    // accessories (front body)
    if (c.acc === "float" && !crop) out.push(`<ellipse cx="60" cy="128" rx="30" ry="9" fill="#f05a8a" ${O}/>${[0, 1, 2, 3].map((i) => `<path d="M${38 + i * 15} 121 l3 14" stroke="#fff" stroke-width="4"/>`).join("")}`);
    if (c.acc === "medal") out.push(`<path d="M52 70 L60 90 L68 70" fill="none" stroke="#2c6cb0" stroke-width="3.5"/><circle cx="60" cy="94" r="6" fill="#f2b632" ${O}/>`);
    if (c.acc === "camera") out.push(`<path d="M44 70 L72 104" stroke="#2c2c33" stroke-width="2"/><rect x="64" y="98" width="16" height="11" rx="2" fill="#2c2c33" ${O}/><circle cx="72" cy="103.5" r="3.2" fill="#7fb7e0"/>`);
    if (c.acc === "sunscreen" && !crop) out.push(`<rect x="92" y="104" width="8" height="15" rx="2" fill="#f2a33c" ${O}/><rect x="93.5" y="100" width="5" height="5" fill="#fff" ${O}/><text x="96" y="114" text-anchor="middle" font-size="4" fill="#fff" font-family="sans-serif">50</text>`);
    (Array.isArray(c.pins) ? c.pins.slice(0, 3) : []).forEach((b, i) => {
      const [x, y] = [[49, 86], [45, 97], [52, 106]][i]; const f = TIER[badgeTier(b)] || TIER.bronze;
      out.push(`<circle cx="${x}" cy="${y}" r="4.6" fill="${f}" stroke="#fff" stroke-width="1.4"/><path d="M${x} ${y - 2.6} l.9 1.8 2 .3 -1.4 1.4 .3 2 -1.8 -1 -1.8 1 .3 -2 -1.4 -1.4 2 -.3z" fill="#fff"/>`);
    });
    // head
    out.push(`<rect x="54" y="56" width="12" height="12" fill="${sk}" ${O}/>`);
    if (hooded) {
      const hc = { banana: "#f6d33c", lobster: "#d8412f", dino: "#4f9a3c", flamingo: "#f39ac0" }[of];
      if (of === "banana") out.push(`<path d="M60 4 Q52 2 54 -6" stroke="#6b4a1f" stroke-width="4" fill="none"/>`);
      out.push(`<ellipse cx="60" cy="38" rx="29" ry="31" fill="${hc}" ${O}/>`);
      if (of === "dino") out.push(`<path d="M44 12 l4 -8 4 7 4 -9 4 9 4 -9 4 8 4 -7 3 9" fill="#3a7a2c" ${O}/>`);
      if (of === "lobster") out.push(`<path d="M50 10 Q44 -2 38 2 M70 10 Q76 -2 82 2" stroke="#d8412f" stroke-width="3" fill="none"/><circle cx="38" cy="2" r="3" fill="#2c2c33"/><circle cx="82" cy="2" r="3" fill="#2c2c33"/>`);
      if (of === "flamingo") out.push(`<path d="M60 8 q6 -10 12 -6" stroke="#4a2f1f" stroke-width="2" fill="none"/>`);
    } else {
      out.push(`<circle cx="39" cy="42" r="5" fill="${sk}" ${O}/><circle cx="81" cy="42" r="5" fill="${sk}" ${O}/>`);
    }
    out.push(`<circle cx="60" cy="40" r="21" fill="${sk}" ${O}/>`);
    if (of === "lucha") out.push(`<path d="M39 40 Q39 18 60 18 Q81 18 81 40 Q81 50 74 54 L46 54 Q39 50 39 40 Z" fill="#d6322b" ${O}/><path d="M45 36 Q52 31 57 38 Q50 44 45 36 Z M75 36 Q68 31 63 38 Q70 44 75 36 Z" fill="#ffffff" ${O}/><path d="M60 18 L60 30" stroke="#f2b632" stroke-width="3"/>`);
    // face
    out.push(`<ellipse cx="46" cy="48" rx="4.2" ry="2.6" fill="#ef6f5e" opacity=".55"/><ellipse cx="74" cy="48" rx="4.2" ry="2.6" fill="#ef6f5e" opacity=".55"/>`);
    out.push(`<path d="M49 36 q3 -2 6 0 M65 36 q3 -2 6 0" stroke="#4a2f1f" stroke-width="1.6" fill="none"/><circle cx="52" cy="41" r="2.2" fill="#2a1a10"/><circle cx="68" cy="41" r="2.2" fill="#2a1a10"/>`);
    if (!hooded && !ownHat) {
      const hs = {
        short: `<path d="M39 38 Q40 17 60 17 Q80 17 81 38 Q74 26 60 26 Q46 26 39 38 Z" fill="${hairCol}" ${O}/>`,
        long: `<path d="M39 40 Q38 17 60 17 Q82 17 81 40 Q78 27 66 26 Q58 32 44 30 Q40 34 39 40 Z" fill="${hairCol}" ${O}/>`,
        ponytail: `<path d="M39 38 Q40 17 60 17 Q80 17 81 38 Q74 26 60 26 Q46 26 39 38 Z" fill="${hairCol}" ${O}/>`,
        curly: `<g fill="${hairCol}" ${O}>${[[44, 26], [52, 20], [60, 18], [68, 20], [76, 26], [40, 34], [80, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5"/>`).join("")}</g>`,
        bun: `<circle cx="60" cy="15" r="7" fill="${hairCol}" ${O}/><path d="M39 38 Q40 18 60 18 Q80 18 81 38 Q74 27 60 27 Q46 27 39 38 Z" fill="${hairCol}" ${O}/>`,
        afro: ``, bald: `<path d="M66 24 q5 1 7 5" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`,
        mullet: `<path d="M39 38 Q40 17 60 17 Q80 17 81 38 Q74 26 60 26 Q46 26 39 38 Z" fill="${hairCol}" ${O}/>`,
        beard: `<path d="M39 38 Q40 17 60 17 Q80 17 81 38 Q74 26 60 26 Q46 26 39 38 Z" fill="${hairCol}" ${O}/><path d="M39 42 Q41 66 60 66 Q79 66 81 42 Q75 56 60 56 Q45 56 39 42 Z" fill="#b5562a" ${O}/>`,
        mohawk: `<path d="M55 24 L57 8 L63 8 L65 24 Z" fill="#e8742c" ${O}/>`
      };
      out.push(hs[c.hair] || hs.short);
    }
    // nose + grin
    out.push(`<ellipse cx="60" cy="46" rx="3.2" ry="2.5" fill="#ef7f6a"/>`);
    out.push(`<path d="M50 51 Q60 61 70 51 Q60 55 50 51 Z" fill="#fff" ${O}/>`);
    // hats
    const hat = ownHat ? ({ canarian: "canarian", pirate: "pirate" }[of] || "") : c.hat;
    const H = {
      cap: `<path d="M38 32 Q40 14 60 14 Q80 14 82 32 Z" fill="#2c6cb0" ${O}/><path d="M38 31 Q30 33 24 37 Q36 37 50 33 Z" fill="#2c6cb0" ${O}/><circle cx="60" cy="14" r="2" fill="#e8742c"/>`,
      bucket: `<path d="M41 30 L45 13 L75 13 L79 30 Z" fill="#4f9a3c" ${O}/><ellipse cx="60" cy="30" rx="26" ry="5" fill="#4f9a3c" ${O}/>`,
      straw: `<ellipse cx="60" cy="27" rx="33" ry="7" fill="#e8c46a" ${O}/><path d="M44 27 Q46 9 60 9 Q74 9 76 27 Z" fill="#e8c46a" ${O}/><path d="M45 22 Q60 26 75 22" stroke="#127c7a" stroke-width="3.5" fill="none"/>`,
      sunhat: `<ellipse cx="60" cy="27" rx="38" ry="8.5" fill="#f3e0b0" ${O}/><path d="M43 27 Q45 8 60 8 Q75 8 77 27 Z" fill="#f3e0b0" ${O}/><circle cx="74" cy="20" r="4" fill="#f05a8a" ${O}/>`,
      chef: `<g fill="#fff" ${O}><circle cx="50" cy="12" r="8"/><circle cx="60" cy="8" r="9"/><circle cx="70" cy="12" r="8"/></g><rect x="44" y="14" width="32" height="13" rx="3" fill="#fff" ${O}/>`,
      pirate: `<path d="M30 26 Q60 -6 90 26 Q60 18 30 26 Z" fill="#1d1d22" ${O}/><circle cx="60" cy="16" r="3.2" fill="#fff"/>`,
      crown: `<path d="M44 26 L44 10 L52 18 L60 6 L68 18 L76 10 L76 26 Z" fill="#f2b632" ${O}/><circle cx="60" cy="20" r="2" fill="#e0473c"/>`,
      recruitcap: `<path d="M38 32 Q40 14 60 14 Q80 14 82 32 Z" fill="#e8b21f" ${O}/><path d="M38 31 Q30 33 24 37 Q36 37 50 33 Z" fill="#c8941a" ${O}/><path d="M60 18 l2 4 4.4 .5 -3.2 3 .8 4.3 -4 -2.1 -4 2.1 .8 -4.3 -3.2 -3 4.4 -.5z" fill="#14213d"/>`,
      goldcrown: `<path d="M40 27 L40 6 L50 16 L60 0 L70 16 L80 6 L80 27 Z" fill="#ffd34d" ${O}/><path d="M40 27 L80 27" stroke="#14213d" stroke-width="3"/><circle cx="60" cy="14" r="3" fill="#2bbfa4" stroke="#14213d" stroke-width="1"/><circle cx="48" cy="20" r="2" fill="#e0473c"/><circle cx="72" cy="20" r="2" fill="#e0473c"/>`,
      canarian: `<ellipse cx="60" cy="25" rx="40" ry="9" fill="#efd27e" ${O}/><path d="M42 25 Q44 4 60 4 Q76 4 78 25 Z" fill="#efd27e" ${O}/><path d="M43 19 Q60 24 77 19" stroke="#c8302c" stroke-width="4" fill="none"/><path d="M28 24 Q60 32 92 24" stroke="#d7b45a" stroke-width="1.2" fill="none"/>`
    };
    const G = {
      shades: `<g fill="#1b1b22" stroke="#0d0d12" stroke-width="1.2"><path d="M42 36 h16 v5 q0 7 -8 7 q-8 0 -8 -7z"/><path d="M62 36 h16 v5 q0 7 -8 7 q-8 0 -8 -7z"/></g><path d="M58 38h4" stroke="#0d0d12" stroke-width="2"/><path d="M45 39 l4 -2M65 39 l4 -2" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
      round: `<g fill="none" stroke="#2a1a10" stroke-width="1.8"><circle cx="52" cy="41" r="6"/><circle cx="68" cy="41" r="6"/><path d="M58 41h4"/></g>`,
      aviator: `<g fill="#2a2a33" stroke="#c9a23a" stroke-width="1.2"><path d="M44 37 h14 q0 10 -7 10 q-7 0 -7 -10z"/><path d="M62 37 h14 q0 10 -7 10 q-7 0 -7 -10z"/></g><path d="M58 38h4" stroke="#c9a23a" stroke-width="1.4"/>`,
      heart: `<g fill="#f05a8a" stroke="#4a2f1f" stroke-width="1.1"><path d="M52 47 l-7 -7 a3.6 3.6 0 0 1 7 -3 a3.6 3.6 0 0 1 7 3z"/><path d="M68 47 l-7 -7 a3.6 3.6 0 0 1 7 -3 a3.6 3.6 0 0 1 7 3z"/></g>`,
      goldstar: `<g fill="#ffd34d" stroke="#14213d" stroke-width="1.6"><path d="M52 33 l2.3 5 5.4 .7 -4 3.7 1 5.3 -4.7 -2.6 -4.7 2.6 1 -5.3 -4 -3.7 5.4 -.7z"/><path d="M68 33 l2.3 5 5.4 .7 -4 3.7 1 5.3 -4.7 -2.6 -4.7 2.6 1 -5.3 -4 -3.7 5.4 -.7z"/></g><path d="M58 39h4" stroke="#14213d" stroke-width="1.6"/>`,
      star: `<g fill="#f2b632" stroke="#4a2f1f" stroke-width="1"><path d="M52 34 l2 4.4 4.8 .6 -3.5 3.3 .9 4.7 -4.2 -2.3 -4.2 2.3 .9 -4.7 -3.5 -3.3 4.8 -.6z"/><path d="M68 34 l2 4.4 4.8 .6 -3.5 3.3 .9 4.7 -4.2 -2.3 -4.2 2.3 .9 -4.7 -3.5 -3.3 4.8 -.6z"/></g>`
    };
    if (opts && opts.only) {   // raster overlay: items only (no body), hair-covering items keep their outline
      const it = [];
      if (hat && hat !== "none") it.push(H[hat] || "");
      if (c.glasses && c.glasses !== "none" && G[c.glasses]) it.push(G[c.glasses]);
      if (c.acc === "medal") it.push(`<path d="M52 70 L60 90 L68 70" fill="none" stroke="#2c6cb0" stroke-width="3.5"/><circle cx="60" cy="94" r="6" fill="#f2b632" ${O}/>`);
      if (c.acc === "camera") it.push(`<path d="M44 70 L72 104" stroke="#2c2c33" stroke-width="2"/><rect x="64" y="98" width="16" height="11" rx="2" fill="#2c2c33" ${O}/><circle cx="72" cy="103.5" r="3.4" fill="#7fd6d0"/>`);
      return it.join("");
    }
    if (hat && hat !== "none") out.push(H[hat] || "");
    if (c.glasses && c.glasses !== "none" && of !== "lucha") out.push(G[c.glasses] || "");
    const vb = crop ? "24 4 72 72" : "8 -10 104 204";
    return `<svg class="pl-av-svg" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${out.join("")}</svg>`;
  }
  /* v95.1 raster avatars: base WebP per look/body/skin (full body, or head-and-shoulders crop for boards), Shop items drawn on top:
     shirts/shorts recoloured through a mask of the base tee/shorts (multiply keeps the art's shading), hats/glasses/accessories are
     the outlined SVG items scaled onto the measured eye line. Costumes (outfits) and missing files fall back to the SVG avatar. */
  const SHIRT_COL = { teeteal: "#127c7a", teeorange: "#e8742c", stripes: "#ffffff", lanza: "#0f4c5c", founder: "#e8b21f", resident: "#1c3f73", hawaiian: "#1f8f8a", vest: "#ffffff",
    polo: "#2c6cb0", neontee: "#c6f432", camo: "#6b7b3a", surf: "#29a3c9", tiedye: "#f39ac0", volcano: "#2b2b33", football: "#ffd400", lovelz: "#ffffff" };
  const SHORTS_COL = { blue: "#2c6cb0", khaki: "#b59a62", stripes: "#ffffff", floral: "#127c7a", red: "#d6322b", pink: "#f39ac0", denim: "#4a6fa5", camo: "#6b7b3a", tropical: "#1f8f8a" };
  /* costumes redone for the raster art: tee/shorts tint + head/face/back pieces (no full-body SVG over the character) */
  const COSTUME = {
    banana: { shirt: "#f6d33c", shorts: "#f6d33c", hat: "bananahood" }, speedo: { shirt: "#d6322b", shorts: "#d6322b", text: "LIFEGUARD", neck: "whistle" },
    lobster: { shirt: "#d8412f", shorts: "#b9301f", hat: "lobsterband" }, flamingo: { shirt: "#f39ac0", shorts: "#f39ac0", hat: "flamingohat" },
    canarian: { shirt: "#f6f2e8", shorts: "#1d1d22", hat: "canarian", vestCol: "#1d1d22" }, dino: { shirt: "#4f9a3c", shorts: "#3a7a2c", hat: "dinoband" },
    lucha: { shirt: "#d6322b", shorts: "#1d1d22", face: "luchamask" }, mankini: { shirt: "#2c6cb0", shorts: "#d6322b", text: "★", back: "cape" },
    pirate: { shirt: "#a3262a", shorts: "#1d1d22", hat: "pirate", face: "eyepatch" } };
  const PETS = { fish: "🐠", crab: "🦀", gecko: "🦎", dog: "🐕", cat: "🐈", goat: "🐐", parrot: "🦜", turtle: "🐢", dolphin: "🐬", camel: "🐪" };
  const OL = 'stroke="#14213d" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
  /* new head-space items (same 120-wide space as the SVG avatar: eye line y=41, head centre x=60) */
  const HX = {
    beanie: `<path d="M38 30 Q40 8 60 8 Q80 8 82 30 Z" fill="#d6322b" ${OL}/><rect x="36" y="26" width="48" height="8" rx="3" fill="#f6f2e8" ${OL}/><circle cx="60" cy="7" r="4" fill="#f6f2e8" ${OL}/>`,
    visor: `<path d="M38 28 Q60 22 82 28 L82 32 Q60 27 38 32 Z" fill="#c6f432" ${OL}/><path d="M42 31 Q30 34 26 38 Q44 38 56 32 Z" fill="#c6f432" ${OL}/>`,
    bandana: `<path d="M37 30 Q40 12 60 12 Q80 12 83 30 Q60 24 37 30 Z" fill="#d6322b" ${OL}/><path d="M82 28 l8 4 -6 4z" fill="#d6322b" ${OL}/><g fill="#fff"><circle cx="50" cy="20" r="1.4"/><circle cx="62" cy="17" r="1.4"/><circle cx="72" cy="22" r="1.4"/></g>`,
    party: `<path d="M50 28 L60 -6 L70 28 Z" fill="#f39ac0" ${OL}/><path d="M53 18h14M56 8h8" stroke="#c6f432" stroke-width="3"/><circle cx="60" cy="-7" r="3.5" fill="#ffd34d" ${OL}/>`,
    cowboy: `<ellipse cx="60" cy="27" rx="38" ry="7" fill="#8b5a3c" ${OL}/><path d="M44 27 Q44 6 52 8 Q60 12 68 8 Q76 6 76 27 Z" fill="#8b5a3c" ${OL}/><path d="M45 22 Q60 26 75 22" stroke="#3b2414" stroke-width="3" fill="none"/>`,
    flowercrown: `<path d="M38 28 Q60 20 82 28" fill="none" stroke="#3a7a2c" stroke-width="3"/>${[[40, 27, "#f39ac0"], [50, 23, "#ffd34d"], [60, 22, "#f05a8a"], [70, 23, "#ffd34d"], [80, 27, "#f39ac0"]].map(([x, y, f]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${f}" ${OL}/>`).join("")}`,
    sombrero: `<ellipse cx="60" cy="27" rx="46" ry="9" fill="#e8c46a" ${OL}/><path d="M46 27 Q46 2 60 2 Q74 2 74 27 Z" fill="#e8c46a" ${OL}/><path d="M17 27 Q60 40 103 27" stroke="#d6322b" stroke-width="2.5" fill="none"/><path d="M47 20 Q60 23 73 20" stroke="#127c7a" stroke-width="3" fill="none"/>`,
    timanfaya: `<path d="M40 28 L52 6 L56 12 L62 4 L68 12 L80 28 Z" fill="#b5462b" ${OL}/><path d="M52 6 L56 12 L62 4 L68 12" fill="#e8742c" stroke="none"/><path d="M58 3 q-4 -6 2 -10 q6 -4 2 -10" stroke="#9aa3ad" stroke-width="2.5" fill="none"/><ellipse cx="60" cy="28" rx="26" ry="5" fill="#6b3f2a" ${OL}/>`,
    captain: `<path d="M38 28 Q38 14 60 12 Q82 14 82 28 Z" fill="#fff" ${OL}/><rect x="38" y="24" width="44" height="7" fill="#14213d"/><path d="M40 30 Q60 38 80 30" fill="#14213d" ${OL}/><circle cx="60" cy="19" r="3.5" fill="#ffd34d" ${OL}/>`,
    viking: `<path d="M38 30 Q40 10 60 10 Q80 10 82 30 Z" fill="#9aa3ad" ${OL}/><path d="M40 22 Q26 18 24 4 Q34 14 42 16 Z M80 22 Q94 18 96 4 Q86 14 78 16 Z" fill="#f6f2e8" ${OL}/><rect x="37" y="26" width="46" height="6" rx="2" fill="#8b5a3c" ${OL}/>`,
    bananahood: `<path d="M34 46 Q30 6 60 2 Q90 6 86 46 Q84 26 60 22 Q36 26 34 46 Z" fill="#f6d33c" ${OL}/><path d="M60 2 Q56 -8 62 -12" stroke="#6b4a1f" stroke-width="4" fill="none"/>`,
    lobsterband: `<path d="M40 22 Q60 14 80 22" stroke="#d8412f" stroke-width="4" fill="none"/><path d="M48 18 Q40 2 30 0 M72 18 Q80 2 90 0" stroke="#d8412f" stroke-width="3" fill="none"/><circle cx="30" cy="0" r="4" fill="#d8412f" ${OL}/><circle cx="90" cy="0" r="4" fill="#d8412f" ${OL}/>`,
    flamingohat: `<path d="M44 26 Q42 4 60 6 Q72 8 66 18 Q62 26 76 26 Z" fill="#f39ac0" ${OL}/><circle cx="64" cy="8" r="2" fill="#14213d"/><path d="M70 6 l8 2 -6 4z" fill="#14213d"/>`,
    dinoband: `<path d="M38 26 l5 -12 5 9 5 -13 5 13 5 -13 5 13 5 -9 5 12" fill="#3a7a2c" ${OL}/>`,
    neon: `<g fill="#c6f432" fill-opacity=".55" stroke="#14213d" stroke-width="1.8"><rect x="43" y="35" width="15" height="11" rx="4"/><rect x="62" y="35" width="15" height="11" rx="4"/></g><path d="M58 39h4" stroke="#14213d" stroke-width="1.8"/>`,
    mirror: `<g fill="#9fd8f7" stroke="#14213d" stroke-width="1.8"><path d="M43 36 h15 q0 11 -7.5 11 q-7.5 0 -7.5 -11z"/><path d="M62 36 h15 q0 11 -7.5 11 q-7.5 0 -7.5 -11z"/></g><path d="M46 39l5 -2M65 39l5 -2" stroke="#fff" stroke-width="1.5"/>`,
    snorkel: `<rect x="41" y="33" width="38" height="15" rx="6" fill="#7fd6d0" fill-opacity=".6" ${OL}/><path d="M80 40 Q88 40 88 30 L88 6" stroke="#f2a33c" stroke-width="4" fill="none"/><path d="M36 39h5M79 39h3" stroke="#14213d" stroke-width="2"/>`,
    luchamask: `<path d="M38 40 Q38 16 60 16 Q82 16 82 40 Q82 52 74 56 L46 56 Q38 52 38 40 Z" fill="#d6322b" fill-opacity=".9" ${OL}/><path d="M44 38 q7 -6 14 0 q-7 6 -14 0z M62 38 q7 -6 14 0 q-7 6 -14 0z" fill="#ffd34d" ${OL}/><path d="M60 18 v14" stroke="#ffd34d" stroke-width="3"/>`,
    eyepatch: `<path d="M38 30 L82 46" stroke="#14213d" stroke-width="2"/><ellipse cx="68" cy="41" rx="8" ry="7" fill="#14213d"/>`,
    whistle: `<path d="M50 62 Q60 76 70 62" fill="none" stroke="#d6322b" stroke-width="2.4"/><rect x="56" y="72" width="10" height="6" rx="2" fill="#c3c9cf" ${OL}/>`,
    shells: `<path d="M47 62 Q60 78 73 62" fill="none" stroke="#8b5a3c" stroke-width="1.6"/>${[[49, 66], [54, 71], [60, 73], [66, 71], [71, 66]].map(([x, y]) => `<path d="M${x - 3} ${y} q3 -5 6 0 z" fill="#f6e7c8" ${OL}/>`).join("")}`,
    lei: `${[[46, 62], [50, 68], [55, 72], [60, 74], [65, 72], [70, 68], [74, 62]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${["#f39ac0", "#ffd34d", "#f05a8a", "#c6f432"][i % 4]}" ${OL}/>`).join("")}`,
    silverchain: `<path d="M48 62 Q60 76 72 62" fill="none" stroke="#c3c9cf" stroke-width="2.6" stroke-dasharray="2.2 1.2"/>`,
    goldchain: `<path d="M46 62 Q60 80 74 62" fill="none" stroke="#ffd34d" stroke-width="3.2" stroke-dasharray="2.6 1.2"/><path d="M46 62 Q60 80 74 62" fill="none" stroke="#14213d" stroke-width=".6"/>`,
    bling: `<path d="M45 62 Q60 82 75 62" fill="none" stroke="#ffd34d" stroke-width="3.6" stroke-dasharray="3 1.2"/><circle cx="60" cy="80" r="7" fill="#ffd34d" ${OL}/><text x="60" y="83.5" text-anchor="middle" font-size="9" font-weight="900" font-family="sans-serif" fill="#14213d">L</text>`,
    towel: `<path d="M74 60 Q86 62 90 74 L94 120 L82 122 L78 78 Q76 70 70 66 Z" fill="#29a3c9" ${OL}/><path d="M80 86 L92 84 M81 98 L93 96 M82 110 L94 108" stroke="#fff" stroke-width="3"/>` };
  /* raster-space extras: held/at-the-feet things, bags, pets (tb = tee box, f = art info) */
  function bodyExtras(c, f, W, H, id) {
    const tb = f.tb || [W * .25, H * .3, W * .75, H * .65], tw = tb[2] - tb[0], cx = (tb[0] + tb[2]) / 2, out = [], back = [];
    const u = tw / 10;   // unit
    const a = c.acc;
    if (f.ft && c.shoes && c.shoes !== "none" && !(c.shoes === "flipflops" && ART.items && ART.items["item-flipflops-" + (c.body === "female" ? "female" : "male")])) {   // Shop shoes on the barefoot starter: drawn under/over each foot from the measured feet [lx, rx, sole y, foot width]
      const [lx, rx, fy, fw] = f.ft, rw = fw * .62;
      const SH = { flipflops: ["#2c6cb0", "#c6f432"], sandals: ["#b07a3e", "#7a4c22"], trainers: ["#ffffff", "#e8742c"], boots: ["#7a4c22", "#4a2f1f"] }[c.shoes];
      if (SH) [lx, rx].forEach((x) => {
        if (c.shoes === "flipflops" || c.shoes === "sandals") { back.push(`<ellipse cx="${x}" cy="${fy - fw * .05}" rx="${rw}" ry="${fw * .16}" fill="${SH[0]}" ${OL}/>`); out.push(`<path d="M${x - rw * .55} ${fy - fw * .12} Q${x} ${fy - fw * .55} ${x + rw * .55} ${fy - fw * .12}" fill="none" stroke="${SH[1]}" stroke-width="${fw * .1}" stroke-linecap="round"/>`); }
        else out.push(`<path d="M${x - rw} ${fy} v-${fw * (c.shoes === "boots" ? .75 : .38)} q0 -${fw * .15} ${rw * .5} -${fw * .15} h${rw} q${rw * .5} 0 ${rw * .5} ${fw * .2} v${fw * (c.shoes === "boots" ? .7 : .33)} z" fill="${SH[0]}" ${OL}/><path d="M${x - rw * .9} ${fy - fw * .08} h${rw * 1.8}" stroke="${SH[1]}" stroke-width="${fw * .09}"/>`);
      });
    }
    if (a === "sunscreen") out.push(`<rect x="${tb[2] + u * .2}" y="${tb[3] - u * 1.5}" width="${u * 1.1}" height="${u * 2.2}" rx="${u * .25}" fill="#f2a33c" ${OL}/><rect x="${tb[2] + u * .4}" y="${tb[3] - u * 2}" width="${u * .7}" height="${u * .6}" fill="#fff" ${OL}/>`);
    if (a === "surfboard") back.push(`<ellipse cx="${tb[2] + u * 1.2}" cy="${H * .5}" rx="${u * 1.3}" ry="${H * .36}" transform="rotate(10 ${tb[2] + u * 1.2} ${H * .5})" fill="#7fd6d0" ${OL}/><path d="M${tb[2] + u * .6} ${H * .2} L${tb[2] + u * 2} ${H * .82}" stroke="#f2b632" stroke-width="${u * .3}"/>`);
    if (a === "float") out.push(`<ellipse cx="${cx}" cy="${tb[3] - u * .4}" rx="${tw * .62}" ry="${u * 1.3}" fill="#f05a8a" ${OL}/><ellipse cx="${cx}" cy="${tb[3] - u * .6}" rx="${tw * .4}" ry="${u * .5}" fill="#14213d" fill-opacity=".35"/>`);
    if (a === "umbrella") back.push(`<path d="M${tb[0] - u * 2.6} ${tb[1] - u * 2} Q${tb[0]} ${tb[1] - u * 7} ${tb[0] + u * 2.6} ${tb[1] - u * 2} Z" fill="#e8742c" ${OL}/><path d="M${tb[0] - u * .9} ${tb[1] - u * 2} Q${tb[0]} ${tb[1] - u * 5.5} ${tb[0] + u * .9} ${tb[1] - u * 2} Z" fill="#fff" ${OL}/><path d="M${tb[0]} ${tb[1] - u * 2} L${tb[0]} ${tb[3]}" stroke="#14213d" stroke-width="${u * .25}"/>`);
    if (a === "timple") out.push(`<g transform="rotate(-35 ${cx} ${tb[1] + tw * .55})"><ellipse cx="${cx}" cy="${tb[1] + tw * .55}" rx="${u * 1.6}" ry="${u * 2}" fill="#c8834a" ${OL}/><circle cx="${cx}" cy="${tb[1] + tw * .5}" r="${u * .5}" fill="#3b2414"/><rect x="${cx - u * .3}" y="${tb[1] - u * 1.2}" width="${u * .6}" height="${u * 3.4}" fill="#8b5a3c" ${OL}/></g>`);
    if (a === "bucket") out.push(`<path d="M${tb[0] - u * 2.4} ${H * .84} l${u * 2} 0 l-${u * .3} ${u * 2} l-${u * 1.4} 0 z" fill="#2c6cb0" ${OL}/><path d="M${tb[0] - u * 2.4} ${H * .84} q${u} -${u * 1.4} ${u * 2} 0" fill="none" stroke="#14213d" stroke-width="${u * .15}"/>`);
    if (a === "frisbee") out.push(`<ellipse cx="${tb[2] + u * .8}" cy="${tb[3]}" rx="${u * 1.6}" ry="${u * .6}" fill="#c6f432" ${OL}/>`);
    if (a === "map") out.push(`<g transform="rotate(-8 ${tb[2] + u} ${tb[3] - u})"><rect x="${tb[2] + u * .1}" y="${tb[3] - u * 2.4}" width="${u * 2.2}" height="${u * 2.6}" fill="#f6e7c8" ${OL}/><path d="M${tb[2] + u * .4} ${tb[3] - u * 1.6} q${u * .6} -${u * .4} ${u * 1.6} ${u * .4}" stroke="#d6322b" stroke-width="${u * .12}" fill="none" stroke-dasharray="${u * .2} ${u * .15}"/></g>`);
    const b = c.bag;
    if (b === "backpack") back.push(`<rect x="${tb[2] - u * 1.2}" y="${tb[1] + u * .6}" width="${u * 2.4}" height="${u * 4}" rx="${u * .6}" fill="#e8742c" ${OL}/>`), out.push(`<path d="M${tb[2] - u * 2.4} ${tb[1] + u * .2} L${tb[2] - u * 1.8} ${tb[3] - u * 1.2}" stroke="#b5462b" stroke-width="${u * .45}"/>`);
    if (b === "tote" || b === "beachbag") out.push(`<path d="M${tb[0] - u * .4} ${tb[1] + u * .4} L${tb[0] - u * .4} ${tb[3] - u * .8}" stroke="#14213d" stroke-width="${u * .2}"/><rect x="${tb[0] - u * 2.2}" y="${tb[3] - u * 1.6}" width="${u * 3}" height="${u * 2.6}" rx="${u * .4}" fill="${b === "tote" ? "#f6f2e8" : "#f39ac0"}" ${OL}/>${b === "beachbag" ? `<path d="M${tb[0] - u * 2} ${tb[3] - u * .6}h${u * 2.6}" stroke="#ffd34d" stroke-width="${u * .35}"/>` : `<text x="${tb[0] - u * .7}" y="${tb[3] + u * .4}" text-anchor="middle" font-size="${u * .9}" font-weight="900" font-family="sans-serif" fill="#14213d">LZ</text>`}`);
    if (b === "bumbag") out.push(`<rect x="${cx - u * 1.6}" y="${tb[3] - u * .7}" width="${u * 3.2}" height="${u * 1.4}" rx="${u * .6}" fill="#127c7a" ${OL}/><path d="M${tb[0]} ${tb[3] - u * .1} H${tb[2]}" stroke="#14213d" stroke-width="${u * .25}"/>`);
    if (c.pet && PETS[c.pet]) out.push(`<text x="${W * .13}" y="${H * .97}" text-anchor="middle" font-size="${W * .28}" class="pl-av-pet">${PETS[c.pet]}</text>`);
    return { back, front: out };
  }
  function rasterSvg(c, crop, look) {
    if (!ART || !ART.files) return "";
    const cos = c.outfit && c.outfit !== "none" ? COSTUME[c.outfit] : null;
    if (c.outfit && c.outfit !== "none" && !cos) return "";
    const key = `${look}-${c.body === "female" ? "female" : "male"}-${/^s[1-7]$/.test(c.skin) ? c.skin : "s2"}${crop ? "-head" : ""}`;
    const f = ART.files[key]; if (!f) return "";
    const W = f.w, H = f.h, v = ART.v || "952", id = "pr" + (++uid), base = "/img/av/" + key;
    const out = [`<image href="${base}.webp?v=${v}" x="0" y="0" width="${W}" height="${H}"/>`];
    const ex = look === "starter" && !crop ? bodyExtras(c, f, W, H, id) : { back: [], front: [] };
    if (cos && cos.back === "cape" && !crop) ex.back.push(`<path d="M${W * .3} ${f.ey + H * .12} Q${W * .12} ${H * .7} ${W * .2} ${H * .9} L${W * .8} ${H * .9} Q${W * .88} ${H * .7} ${W * .7} ${f.ey + H * .12} Z" fill="#d6322b" ${OL}/>`);
    out.unshift(...ex.back);
    if (look === "starter") {
      const sh = cos ? "__cos" : (c.shirt || "white");
      if (cos) { SHIRT_COL.__cos = cos.shirt; }
      if (sh !== "white" && f.tee && SHIRT_COL[sh]) {
        const tb = f.tb || [0, 0, W, H], cx = (tb[0] + tb[2]) / 2, cy = tb[1] + (tb[3] - tb[1]) * 0.45, tw = tb[2] - tb[0], th = tb[3] - tb[1];
        let deco = "";
        if (sh === "stripes") deco = Array.from({ length: 14 }, (_, i) => `<rect x="${tb[0]}" y="${tb[1] + i * th / 7}" width="${tw}" height="${th / 15}" fill="#2c6cb0"/>`).join("");
        if (sh === "hawaiian") deco = [[.2, .2, "#f2b632"], [.7, .15, "#f39ac0"], [.45, .45, "#e8742c"], [.15, .65, "#f39ac0"], [.8, .55, "#f2b632"], [.5, .85, "#f2b632"], [.3, .4, "#c6f432"], [.65, .75, "#e8742c"]].map(([x, y, col]) => `<circle cx="${tb[0] + x * tw}" cy="${tb[1] + y * th}" r="${tw * .05}" fill="${col}"/>`).join("");
        if (sh === "__cos" && cos.vestCol) deco = `<rect x="${tb[0]}" y="${tb[1]}" width="${tw * .3}" height="${th}" fill="${cos.vestCol}"/><rect x="${tb[2] - tw * .3}" y="${tb[1]}" width="${tw * .3}" height="${th}" fill="${cos.vestCol}"/>`;
        if (sh === "camo") deco = [[.2, .2], [.6, .15], [.4, .5], [.8, .6], [.15, .7], [.55, .85]].map(([x, y]) => `<ellipse cx="${tb[0] + x * tw}" cy="${tb[1] + y * th}" rx="${tw * .12}" ry="${th * .07}" fill="#3e4a22"/>`).join("");
        if (sh === "tiedye") deco = [["#c6f432", .3], ["#29a3c9", .55], ["#ffd34d", .8]].map(([col, k]) => `<circle cx="${tb[0] + tw / 2}" cy="${tb[1] + th * .45}" r="${tw * (1 - k) * .55}" fill="none" stroke="${col}" stroke-width="${tw * .06}"/>`).join("");
        if (sh === "surf") deco = `<path d="M${tb[0]} ${tb[1] + th * .7} q${tw * .25} -${th * .15} ${tw * .5} 0 t${tw * .5} 0 V${tb[3]} H${tb[0]} Z" fill="#127c7a"/>`;
        if (sh === "polo") deco = `<path d="M${tb[0] + tw * .4} ${tb[1]} l${tw * .1} ${th * .12} l${tw * .1} -${th * .12}" fill="#fff"/>`;
        if (sh === "football") deco = `<rect x="${tb[0]}" y="${tb[1] + th * .1}" width="${tw}" height="${th * .08}" fill="#2c6cb0"/>`;
        if (sh === "vest") { const sk = (SKIN[c.skin] || SKIN.s2); deco = `<ellipse cx="${tb[0] + tw * .06}" cy="${tb[1] + th * .2}" rx="${tw * .17}" ry="${th * .3}" fill="${sk}"/><ellipse cx="${tb[2] - tw * .06}" cy="${tb[1] + th * .2}" rx="${tw * .17}" ry="${th * .3}" fill="${sk}"/>`; }
        const fs = tw * (crop ? .13 : .12);
        const txt = (t, col, dy) => `<text x="${cx}" y="${cy + (dy || 0)}" text-anchor="middle" font-size="${fs}" font-weight="900" font-family="sans-serif" fill="${col}" stroke="#14213d" stroke-width="${fs * .06}">${t}</text>`;
        let top = "";
        if (sh === "lanza") top = txt("LANZA", "#f2b632", fs * .3);
        if (sh === "volcano") top = `<path d="M${cx - fs * 1.6} ${cy + fs * .8} L${cx - fs * .4} ${cy - fs * .9} L${cx + fs * .4} ${cy - fs * .9} L${cx + fs * 1.6} ${cy + fs * .8} Z" fill="#b5462b" stroke="#14213d" stroke-width="${fs * .08}"/><path d="M${cx - fs * .4} ${cy - fs * .9} L${cx + fs * .4} ${cy - fs * .9} L${cx + fs * .2} ${cy - fs * .3} L${cx - fs * .2} ${cy - fs * .4} Z" fill="#e8742c"/>`;
        if (sh === "lovelz") top = txt("I ♥ LZ", "#d6322b", fs * .3);
        if (sh === "__cos" && cos.text) top = txt(cos.text, cos.text === "★" ? "#ffd34d" : "#ffffff", fs * .3);
        if (sh === "founder") top = txt("Founder", "#3a2a00");
        if (sh === "resident") top = `<circle cx="${cx}" cy="${cy - fs * 1.3}" r="${fs * .55}" fill="#f2b632" stroke="#14213d" stroke-width="${fs * .1}"/>` + txt(A.state.lang === "es" ? "RESIDENTE" : "RESIDENT", "#fbfbf8", fs * .4);
        out.push(`<mask id="${id}t" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><image href="${base}-tee.png?v=${v}" x="0" y="0" width="${W}" height="${H}"/></mask>`
          + `<g mask="url(#${id}t)"><g class="pl-av-mul"><rect x="0" y="0" width="${W}" height="${H}" fill="${SHIRT_COL[sh]}"/>${deco}</g>${top}</g>`);
      }
      if (cos) SHORTS_COL.__cos = cos.shorts;
      const so = cos ? "__cos" : (c.shorts || "black");
      if (!crop && so !== "black" && f.shorts && SHORTS_COL[so]) {
        const tb = f.tb || [0, 0, W, H];
        let deco = "";
        if (so === "stripes") deco = Array.from({ length: 10 }, (_, i) => `<rect x="${tb[0] + i * (tb[2] - tb[0]) / 10}" y="${tb[3] - 20}" width="${(tb[2] - tb[0]) / 22}" height="${H * .2}" fill="#2c6cb0"/>`).join("");
        if (so === "floral") deco = [[.25, .1], [.5, .14], [.72, .09], [.35, .18], [.62, .2]].map(([x, y]) => `<circle cx="${tb[0] + x * (tb[2] - tb[0])}" cy="${tb[3] + y * H * .5}" r="${W * .018}" fill="#f2b632"/>`).join("");
        out.push(`<mask id="${id}s" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><image href="${base}-shorts.png?v=${v}" x="0" y="0" width="${W}" height="${H}"/></mask>`
          + `<g mask="url(#${id}s)" class="pl-av-shorts"><rect x="0" y="0" width="${W}" height="${H}" fill="${SHORTS_COL[so]}"/>${deco}</g>`);
      }
      // hats, glasses, accessories: the outlined SVG items, scaled onto the eye line of this base
      const s = f.gw / 40, tx = f.ex - 60 * s, ty = f.ey - 41 * s;
      const hc = Object.assign({}, c, { outfit: "none" });
      const sex = c.body === "female" ? "female" : "male", layer = (k) => ART.items && ART.items["item-" + k + "-" + sex] ? `<image href="/img/av/item-${k}-${sex}.webp?v=${v}" x="0" y="0" width="${W}" height="${H}" class="pl-av-layer"/>` : "";
      if (!crop && c.shoes === "flipflops" && !cos) out.push(layer("flipflops"));   // art-worker layers on the 420x512 body canvas
      if (!crop && c.glasses === "shades") { const g = layer("sunglasses"); if (g) { out.push(g); hc.glasses = "none"; } }
      if (cos && cos.hat) hc.hat = HX[cos.hat] ? "none" : cos.hat;
      let items = avatarSvg(hc, { crop, only: true });
      if (!cos && HX[c.hat]) items += HX[c.hat];
      if (HX[c.glasses]) items += HX[c.glasses];
      if (cos && HX[cos.hat]) items += HX[cos.hat];
      if (cos && cos.face) items += HX[cos.face] || "";
      if (cos && cos.neck) items += HX[cos.neck] || "";
      else if (HX[c.neck]) items += HX[c.neck];
      if (c.acc === "towel" && !crop) items += HX.towel;
      if (items) out.push(`<g class="pl-av-items" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s.toFixed(3)})">${items}</g>`);
    }
    out.push(...ex.front);
    const pad = Math.round(H * (crop ? .06 : .07));   // headroom so tall hats/crowns aren't clipped
    return `<svg class="pl-av-svg pl-av-img" viewBox="0 ${-pad} ${W} ${H + pad}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${out.join("")}</svg>`;
  }
  function rasterUrl(c, crop, look) {
    const body = c.body === "female" ? "female" : "male";
    const skin = /^s[1-7]$/.test(c.skin) ? c.skin : "s2";
    const v = (ART && ART.v) || "952";
    const key = (look === "holiday" ? "holiday" : "starter") + "-" + body + "-" + skin + (crop ? "-head" : "");
    return "/img/av/" + key + ".webp?v=" + v;
  }
  function avatarHtml(cfg, mode, seed, look) {
    const c = fullCfg(cfg, seed);
    const bg = ["sand", "sky", "beach", "sunset", "volcano", "palms", "harbour", "famara", "nightsky", "timanfayabg", "jameos", "neonparty", "none"].indexOf(c.bg) >= 0 ? c.bg : "sand";
    const crop = mode !== "full";
    const useLook = look === "holiday" ? "holiday" : "starter";
    const kit = useLook === "starter" && window.PLAvKit && PLAvKit.ready() ? PLAvKit.svg(c, mode === "crop" || mode === "mini" ? "crop" : /^z-(upper|lower|feet|fig|tall)$/.test(mode) ? mode.slice(2) : "full", A.state.lang) : "";   // v95.1e: every item fitted to every body shape / hairstyle / skin
    if (kit) { const frk = c.frame && c.frame !== "none" && /^f[a-z]+$/.test(c.frame) ? " pl-av-frame pl-av-" + c.frame : ""; return `<span class="pl-av ${mode === "crop" ? "pl-av-crop" : mode === "mini" ? "pl-av-crop pl-av-mini" : "pl-av-full"} pl-av-raster pl-av-kitw${frk} pl-av-bg-${bg}">${kit}</span>`; }
    let ras = rasterSvg(c, crop, useLook);
    if (!ras) ras = `<img class="pl-av-img" src="${rasterUrl(c, crop, useLook)}" alt="" decoding="async">`;   // v95.1d: real raster character, never the SVG cartoon placeholder
    const fr = c.frame && c.frame !== "none" && /^f[a-z]+$/.test(c.frame) ? " pl-av-frame pl-av-" + c.frame : "";
    return `<span class="pl-av ${mode === "crop" ? "pl-av-crop" : mode === "mini" ? "pl-av-crop pl-av-mini" : "pl-av-full"} pl-av-raster${fr} pl-av-bg-${bg}">${ras}</span>`;
  }

  /* ---------- penalties ---------- */
  function checkPenalties(d) {
    const p = d && d.wallet && d.wallet.penalties; if (!p) return;
    const seen = Number(lj(K.penSeen, 0)) || 0;
    if (p.total > seen) {
      const k = "pen" + Math.max(1, Math.min(5, p.total));   // ladder: 1-2 warning, 3 reset, 4 final warning, 5 banned
      sj(K.penSeen, p.total);
      showNotice(L(k));
    }
  }
  function showNotice(msg) {
    closeSheet();
    const el = document.createElement("div");
    el.className = "pl-sheet pl-sheet-compact"; el.id = "pl-journey-sheet"; el.setAttribute("role", "dialog");
    el.innerHTML = `<p class="pl-sheet-msg">${esc(msg)}</p><p class="pl-sheet-actions"><button type="button" class="btn btn-sun btn-sm" data-pl-close>${esc(L("ok"))}</button></p>`;
    document.body.appendChild(el);
    el.querySelector("[data-pl-close]").addEventListener("click", closeSheet);
  }

  /* ---------- nickname prompt ---------- */
  function inStoreApp() { return !!(A.IOS_APP || (A.isAndroidInAppBrowser && A.isAndroidInAppBrowser()) || String(document.referrer || "").indexOf("android-app://") === 0); }
  function closeSheet() { const s = document.getElementById("pl-journey-sheet"); if (s) s.remove(); }
  window.addEventListener("hashchange", () => { closeSheet(); const e = document.getElementById("pl-earn-sheet"); if (e) e.remove(); }); // v95.1: a prompt/earn sheet never stays over another route
  let pick = null;
  /** Journey header: real logo + PintHawaii + My Hawaii Journey (used by the first-open page and every Journey screen). */
  function headHtml(extra) {
    return `<div class="pl-jx-head"><img class="pl-jx-logo" src="assets/logo.png" alt="" width="64" height="64" decoding="async"><div class="pl-jx-titles"><span class="pl-jx-brand">Pint<span>Hawaii</span></span><span class="pl-jx-sub">${esc(L("brandSub"))}</span></div>${extra || ""}</div>`;
  }
  function adultHtml(id) { return `<label class="pl-adult" for="${id}"><input type="checkbox" id="${id}" required> <span>${esc(L("adult"))}</span></label>`; }
  function nickLooksOk(v) { v = String(v || "").trim(); return v.length >= 2 && v.length <= 20 && /^[\p{L}\p{N} ._-]+$/u.test(v); }
  function promptHtml(compact) {
    const c = myCfg(); pick = pick || { body: c.body, skin: c.skin };
    const left = ME && ME.ok && typeof ME.founderLeft === "number" ? ME.founderLeft : null;
    const expired = lj("pinthawaii.v951.expiredNote", 0);
    const nickVal = profile().nick;
    const founderLine = left ? `<p class="pl-founder-left" id="pl-founder-left"><span class="pl-gold-star" aria-hidden="true">★</span> ${esc(L("founderLeft", { n: left }))}</p>` : "";
    const restore = `<details class="pl-restore"><summary>${esc(L("restore"))}</summary><form id="pl-restore-form" class="pl-row"><input id="pl-code" maxlength="11" autocomplete="off" autocapitalize="characters" placeholder="${esc(L("codePh"))}" aria-label="${esc(L("restoreH"))}"><button class="pl-btn-ghost" type="submit">${esc(L("restoreBtn"))}</button></form><p class="form-error" id="pl-code-err" role="alert" hidden></p></details>`;
    const input = `<div class="pl-input-wrap ${nickLooksOk(nickVal) ? "ok" : ""}"><input id="pl-nick" maxlength="20" autocomplete="off" placeholder="${esc(L("nickPh"))}" value="${esc(nickVal)}" aria-describedby="pl-privacy"><span class="pl-input-ok" aria-hidden="true">✓</span></div>`;
    if (compact) return `<button type="button" class="pl-sheet-x" data-pl-skip aria-label="${esc(L("close"))}">×</button>
      <div class="pl-compact-head">${avatarHtml(Object.assign({}, c, pick), "mini")}<strong>${esc(L("compact"))}</strong></div>
      ${founderLine}<form class="pl-nick-form" id="pl-nick-form"><label for="pl-nick" class="sr-only">${esc(L("nick"))}</label><div class="pl-row">${input}<button class="pl-btn-lime pl-btn-sm" type="submit">${esc(L("join"))}</button></div>
      <p class="pl-public-note">${esc(L("publicNick"))}</p>${adultHtml("pl-adult")}
      <p class="form-error" id="pl-nick-err" role="alert" hidden></p></form><p class="pl-privacy-small" id="pl-privacy">${esc(L("privacy"))}</p>${restore}`;
    return `<div class="pl-first-inner">${headHtml()}
      <h2 class="pl-first-h"><span aria-hidden="true">•</span> ${esc(L("pickH"))} <span aria-hidden="true">•</span></h2>
      <p class="pl-first-sub">${esc(expired ? L("nameExpired") : L("pickSub1"))}${expired ? "" : `<b>${esc(L("pickFun"))}</b>${esc(L("pickSub2"))}`}</p>
      ${INVBY && !hasNick() ? `<p class="pl-fi-by" id="pl-fi-by">👫 ${esc(L("fi_invitedBy", { nick: INVBY }))}</p>` : ""}
      <form class="pl-nick-form" id="pl-nick-form"><label for="pl-nick" class="pl-label">${esc(L("nick"))}</label>${input}
        <p class="pl-public-note" id="pl-public-note">${esc(L("publicNick"))}</p>
        <p class="pl-privacy" id="pl-privacy"><span class="pl-check" aria-hidden="true">✓</span><span>${esc(L("privacy"))}</span></p>
        <p class="pl-label" id="pl-body-label">${esc(L("body"))}</p>
        <div class="pl-body-cards" role="radiogroup" aria-labelledby="pl-body-label">${["male", "female"].map((b) => `<button type="button" class="pl-body-card pl-body-${b} ${ART && ART.signupBg ? "pl-scene" : ""} ${pick.body === b ? "on" : ""}" data-pl-body="${b}" role="radio" aria-checked="${pick.body === b}"><span class="pl-body-name">${esc(L(b))}</span>${avatarHtml(Object.assign({}, c, { body: b, skin: pick.skin, outfit: "none", hair: b === "female" ? "long" : "short", bg: "none" }), "full", null, "holiday")}</button>`).join("")}</div>
        <p class="pl-label" id="pl-skin-label">${esc(L("skin"))}</p>
        <div class="pl-skins" role="radiogroup" aria-labelledby="pl-skin-label">${Object.keys(SKIN).map((sk) => `<button type="button" class="pl-skin pl-skin-${sk} ${pick.skin === sk ? "on" : ""}" data-pl-skin="${sk}" role="radio" aria-checked="${pick.skin === sk}" aria-label="${esc(L("skin"))} ${sk.slice(1)}"></button>`).join("")}</div>
        <div class="pl-first-foot">${adultHtml("pl-adult")}${founderLine}
          <p class="form-error" id="pl-nick-err" role="alert" hidden></p>
          <button class="pl-btn-lime pl-btn-big" type="submit"><span>${esc(L("save"))}</span><span class="pl-btn-arrow" aria-hidden="true">›</span></button>
          <p class="pl-first-links"><button type="button" class="pl-link" data-pl-skip>${esc(L("skip"))}</button></p>
        </div></form>
      <details class="pl-howpts"><summary>${esc(L("howPoints"))}</summary><p>${esc(L("promptRules"))}</p></details>${restore}</div>`;
  }
  let INVBY = "";
  function frefStored() { try { const p = JSON.parse(localStorage.getItem("pinthawaii.v951.fref") || "null"); return p && /^F[A-Z2-9]{7}$/.test(p.code) && Date.now() - Number(p.ts) < 7 * 864e5 ? p.code : ""; } catch (e) { return ""; } }
  function openPrompt(opts) {
    if (inStoreApp()) return;
    const fc = frefStored();
    if (fc && !INVBY && !hasNick()) get("do=lb_fpeek&code=" + encodeURIComponent(fc)).then((d) => { if (d && d.ok && d.nick) { INVBY = d.nick; const s0 = document.querySelector("#pl-journey-sheet .pl-first-sub"); if (s0 && !document.getElementById("pl-fi-by")) s0.insertAdjacentHTML("afterend", `<p class="pl-fi-by" id="pl-fi-by">👫 ${esc(L("fi_invitedBy", { nick: INVBY }))}</p>`); } });
    closeSheet();
    const compact = !!(opts && opts.compact);
    const el = document.createElement("div");
    el.className = "pl-jx " + (compact ? "pl-sheet pl-sheet-compact" : "pl-first"); el.id = "pl-journey-sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", L("promptH"));
    el.innerHTML = promptHtml(compact);
    document.body.appendChild(el);
    bindPrompt(el, compact);
  }
  function bindPrompt(el, compact) {
    el.querySelectorAll("[data-pl-skip]").forEach((b) => b.addEventListener("click", () => { sj(K.skipped, Date.now()); closeSheet(); }));
    const redraw = () => { const v = (el.querySelector("#pl-nick") || {}).value; const a = !!(el.querySelector("#pl-adult") || {}).checked; el.innerHTML = promptHtml(compact); const n = el.querySelector("#pl-nick"); if (n && v != null) { n.value = v; const w = n.closest(".pl-input-wrap"); if (w) w.classList.toggle("ok", nickLooksOk(v)); } const a2 = el.querySelector("#pl-adult"); if (a2) a2.checked = a; bindPrompt(el, compact); };
    el.querySelectorAll("[data-pl-body]").forEach((b) => b.addEventListener("click", () => { pick.body = b.getAttribute("data-pl-body"); redraw(); }));
    el.querySelectorAll("[data-pl-skin]").forEach((b) => b.addEventListener("click", () => { pick.skin = b.getAttribute("data-pl-skin"); redraw(); }));
    const ni = el.querySelector("#pl-nick"); if (ni) ni.addEventListener("input", () => { const w = ni.closest(".pl-input-wrap"); if (w) w.classList.toggle("ok", nickLooksOk(ni.value)); });
    const f = el.querySelector("#pl-nick-form");
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const nick = el.querySelector("#pl-nick").value.trim().replace(/\s+/g, " ");
      const err = el.querySelector("#pl-nick-err");
      const ad = el.querySelector("#pl-adult");
      if (!(ad && ad.checked)) { err.textContent = L("err_age"); err.hidden = false; if (ad) ad.focus(); return; }
      saveNick(nick, pick, true).then((d) => {
        if (d && d.ok) { closeSheet(); A.toast(L("joined", { nick: d.nick })); if (window.PLNightOut && document.getElementById("nightout-root")) PLNightOut.refresh(); }
        else { err.textContent = errText(d); err.hidden = false; }
      });
    });
    const rf = el.querySelector("#pl-restore-form");
    rf.addEventListener("submit", (e) => {
      e.preventDefault();
      restoreCode(el.querySelector("#pl-code").value).then((d) => {
        if (d && d.ok) { closeSheet(); A.toast(d.nick ? L("restored", { nick: d.nick }) : L("restoredNoName")); if (!d.nick) setTimeout(() => openPrompt({ compact: true }), 600); }
        else { const er = el.querySelector("#pl-code-err"); er.textContent = errText(d); er.hidden = false; }
      });
    });
  }
  /** Save a nickname (joins the public league), avatar body/skin, recovery code. */
  function saveNick(nick, avPick, adult) {
    const fr = (() => { try { const p = JSON.parse(localStorage.getItem("pinthawaii.v951.fref") || "null"); return p && /^F[A-Z2-9]{7}$/.test(p.code) && Date.now() - Number(p.ts) < 7 * 86400000 ? p.code : ""; } catch (e) { return ""; } })(); // v95.1 Invite a friend
    return post("lb_nick", Object.assign({ nick, adult: adult === true }, fr ? { fref: fr } : {})).then((d) => {
      if (!(d && d.ok)) return d;
      if (fr && d.fref) { try { localStorage.removeItem("pinthawaii.v951.fref"); } catch (e) { /* ignore */ } }
      setNickLocal(d.nick); A.saveJSON("pinthawaii.v951.expiredNote", 0);
      persist();
      const hadHair = !!(lj(K.av, {}) || {}).hair;
      const cfg = Object.assign(myCfg(), avPick || {});
      if (avPick && avPick.body && !hadHair) cfg.hair = avPick.body === "female" ? "long" : "short";
      if (d.founder) cfg.shirt = "founder";
      return saveAvatar(cfg).then(() => (lj(K.rc, "") ? null : post("lb_code", {}).then((c) => { if (c && c.ok) sj(K.rc, c.code); })))
        .then(() => refreshMe(true)).then(() => { refreshStrip(); return d; });
    });
  }
  function saveAvatar(cfg) {
    const clean = {}; Object.keys(cfg || {}).forEach((k) => { if (k === "pins" ? Array.isArray(cfg.pins) : typeof cfg[k] === "string") clean[k] = cfg[k]; });
    sj(K.av, clean);
    return post("lb_avatar", { avatar: clean }).then((d) => { if (d && d.ok && d.avatar) sj(K.av, Object.assign({}, clean, d.avatar)); return d; });
  }
  function restoreCode(raw) {
    return post("lb_restore", { code: String(raw || "").trim() }).then((d) => {
      if (d && d.ok) {
        sj(K.rc, String(raw).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(.{5})(.{5})$/, "$1-$2"));
        setNickLocal(d.nick || ""); if (Array.isArray(d.leagues)) sj(K.leagues, d.leagues.map((x) => ({ code: x.code, name: x.name })));
        persist();
        return refreshMe(true).then(() => { refreshStrip(); return d; });
      }
      return d;
    });
  }
  function leaveLeague() { return post("lb_nick", { nick: "" }).then((d) => { if (d && d.ok) { setNickLocal(""); refreshMe(true).then(refreshStrip); } return d; }); }
  function newCode() { return post("lb_code", {}).then((c) => { if (c && c.ok) sj(K.rc, c.code); return c; }); }
  function been(bar) { return post("lb_been", { bar }).then((d) => { pointsTouched(); return d; }); }

  /* ---------- How to earn points: built from the same config the server scores with (journey951.json) ---------- */
  function earnFmt(n) {   // grouping without relying on ICU locale data (es-ES may omit the thousands sep)
    const es = A.state.lang === "es";
    const num = Math.round(Number(n) || 0);
    const grouped = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, es ? "." : ",");
    return (num < 0 ? "-" : "") + grouped;
  }
  function earnPlus(n) { return "+" + earnFmt(n); }
  function earnInfo(k) { return `<button type="button" class="pl-earn-info" data-earn-toggle="${k}" aria-expanded="false" aria-controls="pl-earn-d-${k}" aria-label="${esc(L("earnInfo"))}">i</button>`; }
  function earnDetail(k, txt) { return `<div class="pl-earn-detail" id="pl-earn-d-${k}" hidden>${esc(txt)}</div>`; }
  function earnRow(k, ico, action, pill, detail, pillLg) {
    const info = detail ? earnInfo(k) : "";
    const has = detail ? " pl-earn-has" : "";
    const lg = pillLg ? " pl-earn-pill-lg" : "";
    return `<div class="pl-earn-row${has}" data-earn="${k}">
      <span class="pl-earn-ico" aria-hidden="true">${ico}</span>
      <span class="pl-earn-action">${esc(action)}${info}</span>
      <span class="pl-earn-pill${lg}">${esc(pill)}</span>
      ${detail ? earnDetail(k, detail) : ""}
    </div>`;
  }
  function earnHtml() {   // v957b compact sheet; every value still comes from this build's rules (journey951.json)
    const c = CAT || {}; const P = c.points || {}; const C = c.caps || {}; const Q = c.quests || [];
    const max = Q.reduce((m, q) => Math.max(m, Number(q.reward) || 0), 0);
    const lt = c.lifetime || {}; const fi = c.friendInvite || {};
    const b0 = Number(P.barInvite) || 0;
    const recruitPts = [b0, b0 * 2, b0 * 3].map(earnPlus).join(", ") + "…";
    const grp = (title, rows) => `<div class="pl-earn-grp"><h3>${esc(title)}</h3>${rows.join("")}</div>`;
    return `<button type="button" class="pl-sheet-x" data-pl-close aria-label="${esc(L("close"))}">×</button>
      <h2>${esc(L("earnH"))}</h2>
      <div class="pl-earn-body">
        <div class="pl-earn-recruit pl-earn-has" data-earn="e_barInvite">
          <span class="pl-earn-ico" aria-hidden="true">🏆</span>
          <div class="pl-earn-recruit-body">
            <span class="pl-earn-badge">${esc(L("earnBiggest"))}</span>
            <div class="pl-earn-recruit-title">${esc(L("inviteBar"))}</div>
            <div class="pl-earn-recruit-pts">${esc(recruitPts)}</div>
            <div class="pl-earn-recruit-plus">${esc(L("earnBarPlus"))}</div>
          </div>
          ${earnInfo("e_barInvite")}
          ${earnDetail("e_barInvite", L("e_barInvite"))}
        </div>
        <div class="pl-earn-groups">
          ${grp(L("earnGrpPrices"), [
            earnRow("e_new", "➕", L("e_new_t"), earnPlus(P.new), L("e_new_d", { d: c.staleDays })),
            earnRow("e_update", "✏️", L("e_update_t"), earnPlus(P.update)),
            earnRow("e_confirm", "✅", L("e_confirm_t"), earnPlus(P.confirm), L("e_confirm_d")),
            earnRow("e_x", "❌", L("e_x_t"), earnPlus(P.update), L("e_x_d", { u: P.update, c: P.confirm }))
          ])}
          ${grp(L("earnGrpBars"), [
            earnRow("e_vote", "👍", L("e_vote_t"), earnPlus(P.vote), L("e_vote_d")),
            earnRow("e_been", "📍", L("e_been_t"), earnPlus(P.been))
          ])}
          ${grp(L("earnGrpFriends"), [
            earnRow("e_friend", "👫", L("e_friend_t"), earnPlus(P.friendInvite || fi.reward), L("e_friend_d", { m: fi.max, d: fi.days }))
          ])}
          ${grp(L("earnGrpBonus"), [
            earnRow("e_quests", "🎯", L("e_quests_t"), L("e_quests_pill", { max: earnFmt(max) }), L("e_quests_d", { n: Q.length, max: earnFmt(max) }), true)
          ])}
        </div>
        <div class="pl-earn-fine pl-earn-has" data-earn="fine">
          <button type="button" class="pl-earn-fine-btn" data-earn-toggle="fine" aria-expanded="false" aria-controls="pl-earn-d-fine">
            <span class="pl-earn-info" aria-hidden="true">i</span>
            <span class="pl-earn-fine-lab">${esc(L("earnFine"))}</span>
            <span class="pl-earn-fine-chev" aria-hidden="true">▾</span>
          </button>
          <div class="pl-earn-fine-body" id="pl-earn-d-fine" hidden>
            <p data-earn="e_caps">${esc(L("e_caps", { new: C.new, update: C.update, confirm: C.confirm, been: C.been, vote: C.vote }))}</p>
            <p data-earn="e_pen" class="pl-earn-pen">${esc(L("e_pen", { n: c.penalty, r: c.resetAt, ban: c.banAt, d: c.staleDays }))}</p>
            <p data-earn="e_lifetime">${esc(L("e_lifetime", { cost: lt.cost, correct: lt.correct, bars: lt.bars, max: lt.maxDeclines }))}</p>
            <p data-earn="e_wallet">${esc(L("e_wallet"))}</p>
            <p data-earn="e_boards">${esc(L("e_boards", { s: c.seasonDays, b: c.boardDays }))}</p>
            <p data-earn="e_tiers">${esc(L("e_tiers", { list: tierList() }))}</p>
          </div>
        </div>
      </div>
      <p data-earn="e_free" class="pl-earn-free">${esc(L("e_free"))}</p>
      <div class="pl-earn-foot">
        <a class="pl-btn-lime pl-earn-quests" href="#/nightout/quests" id="pl-see-quests">🎯 ${esc(L("seeQuests"))}</a>
        <button type="button" class="pl-btn-ghost pl-earn-gotit" data-pl-close>${esc(L("earnClose"))}</button>
      </div>`;
  }
  function bindEarn(el) {
    const toggle = (row) => {
      if (!row) return;
      const open = !row.classList.contains("is-open");
      row.classList.toggle("is-open", open);
      row.querySelectorAll("[data-earn-toggle]").forEach((b) => b.setAttribute("aria-expanded", open ? "true" : "false"));
      const d = row.querySelector(".pl-earn-detail, .pl-earn-fine-body");
      if (d) d.hidden = !open;
    };
    el.addEventListener("click", (ev) => {
      if (ev.target.closest("a, [data-pl-close], .pl-earn-detail, .pl-earn-fine-body")) return;
      const row = ev.target.closest(".pl-earn-has");
      if (!row || !el.contains(row)) return;
      ev.preventDefault();
      toggle(row);
    });
  }
  function openSheet(id, html) {
    closeSheet(); const old = document.getElementById(id); if (old) old.remove();
    const el = document.createElement("div"); el.className = "pl-jx pl-sheet pl-sheet-tall"; el.id = id; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = html; document.body.appendChild(el);
    el.querySelectorAll("[data-pl-close]").forEach((b) => b.addEventListener("click", () => el.remove()));
    const h = el.querySelector("h2"); if (h) { h.tabIndex = -1; h.focus(); }
    return el;
  }
  function tierList() {   // "Rookie 0–499 · Pro 500–1,999 · VIP 2,000+" from the rules config
    const T = ((CAT && CAT.playerTiers) || []).slice().sort((a, b) => a.min - b.min), es = A.state.lang === "es", n = (x) => Number(x).toLocaleString(es ? "es-ES" : "en-GB");
    return T.map((t, i) => `${es ? t.es : t.en} ${n(t.min)}${T[i + 1] ? "–" + n(T[i + 1].min - 1) : "+"}`).join(" · ");
  }
  function tierName(id) { const t = ((CAT && CAT.playerTiers) || []).find((x) => x.id === id); return t ? (A.state.lang === "es" ? t.es : t.en) : ""; }
  function openEarn() {
    return catalog().then(() => {
      const el = openSheet("pl-earn-sheet", earnHtml());
      el.classList.add("pl-howearn");
      bindEarn(el);
      return el;
    });
  }
  function claimQuest(id) { const g = lj(K.games, {}) || {}; return post("lb_quest", { quest: id, bingo: Math.max(0, Math.min(8, Number(g.bingoLines) || 0)) }).then((d) => pointsTouched().then(() => d)); }
  /** Delete my data: server first (needs this phone's secret game token), then this phone's storage + IndexedDB. */
  function deleteMyData() {
    return post("lb_delete", { token: lj(K.tok, "") }).then((d) => {
      if (!(d && d.ok)) return d;
      const keep = { "pinthawaii.lang": localStorage.getItem("pinthawaii.lang") };
      try { Object.keys(localStorage).filter((k) => /^pinthawaii/.test(k)).forEach((k) => localStorage.removeItem(k)); Object.keys(keep).forEach((k) => { if (keep[k] != null) localStorage.setItem(k, keep[k]); }); } catch (e) { /* ignore */ }
      try { sessionStorage.setItem("pl951_prompted", "1"); } catch (e) { /* ignore */ }
      ME = null;
      return new Promise((res) => { try { const r = indexedDB.deleteDatabase("pinthawaii-journey"); r.onsuccess = r.onerror = r.onblocked = () => res(d); } catch (e) { res(d); } });
    });
  }

  /* ---------- Home strip ---------- */
  function stripPts() {
    const m = ME && ME.me30;
    if (!m) return 0;
    const n = m.points != null ? m.points : m.earned;
    return Math.max(0, Number(n) || 0);
  }
  function stripHtml() {
    const ok = ME && ME.ok;
    if (ok && ME.banned) return `<a class="pl-strip-me pl-strip-susp" href="#/nightout" id="pl-strip-susp"><span class="pl-strip-txt"><strong>${esc(L("suspH"))}</strong></span></a>`;
    const nick = String((ok && ME.nick) || profile().nick || "").trim();
    const head = avatarHtml(myCfg(), "mini");
    if (!nick) return `<button type="button" class="pl-strip-me" id="pl-strip-join">${head}<span class="pl-strip-txt"><strong>${esc(L("stripPick"))}</strong><small>${esc(L("stripJoinSub"))}</small></span></button>`;
    const pts = stripPts(), rank = ME && ME.me && ME.me.rank, days = ME && ME.season ? ME.season.daysLeft : 5;
    return `<a class="pl-strip-me" href="#/nightout/leagues" id="pl-strip-me">${head}
      <span class="pl-strip-txt"><strong>${esc(L("stripMe", { nick, pts }))}</strong><small>${esc(rank ? L("stripRank", { rank }) : L("stripNoRank"))} · ${esc(days === 1 ? L("stripDay") : L("stripDays", { n: days }))}</small></span>
      <span class="btn btn-sun btn-sm pl-strip-btn">${esc(L("seeBoard"))}</span></a>`;
  }
  function refreshStrip() {
    const el = document.getElementById("pl-home-league"); if (!el) return;
    el.innerHTML = stripHtml();
    const j = el.querySelector("#pl-strip-join"); if (j) j.addEventListener("click", () => openPrompt({ compact: false }));
    const m = el.querySelector("#pl-strip-me"); if (m) m.addEventListener("click", () => { try { sessionStorage.setItem("pl951_lbview", "public"); } catch (e) { /* ignore */ } });
  }
  let promptTimer = null;
  function maybePrompt(route) {
    if (inStoreApp() || route.path !== "home") return;
    let done = false; try { done = sessionStorage.getItem("pl951_prompted") === "1"; } catch (e) { /* ignore */ }
    if (done) return;
    clearTimeout(promptTimer);
    promptTimer = setTimeout(() => {
      const r = A.parseRoute ? A.parseRoute() : { path: "home" };
      if (r.path !== "home" || document.getElementById("pl-journey-sheet") || document.getElementById("more-filters-sheet") || document.querySelector("#modal-root .modal, #modal-root .sheet, #modal-root .more-filters-backdrop")) return;
      refreshMe(false).then(() => {
        if (hasNick() || banned()) return;
        try { sessionStorage.setItem("pl951_prompted", "1"); } catch (e) { /* ignore */ }
        openPrompt({ compact: !!lj(K.skipped, 0) });
      });
    }, 1400);
  }
  function afterRender(route) {
    route = route || (A.parseRoute ? A.parseRoute() : { path: "home" });
    if (route.path === "home") { refreshStrip(); refreshMe(false).then(refreshStrip); }
    maybePrompt(route);
  }
  document.addEventListener("pl951:art", () => { try { refreshStrip(); } catch (e) { /* ignore */ } });

  window.PLJourney = { tierName, banned, suspendedHtml, inviteBar, barShareHtml, bindBarShare, inviteFriend, openCard, shareTap, openRecruitFree, redeemRecruit, afterRender, headHtml, nickLooksOk, adultHtml, openEarn, earnHtml, claimQuest, deleteMyData, L, catalog, get cat() { return CAT; }, get me() { return ME; }, refreshMe, pointsTouched, avatarSvg, avatarHtml, myCfg, defaultCfg, saveAvatar, saveNick,
    restoreCode, leaveLeague, newCode, been, openPrompt, closeSheet, openSheet, post, get, errText, profile, hasNick, refreshStrip, backup, SKIN, TIER, badgeTier, K };
  catalog();
  restoreLocal().then((changed) => { if (changed) A.render(); backup(); });
  window.addEventListener("pagehide", backup);
  afterRender();
})();
