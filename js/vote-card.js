/* PintHawaii "Vote for [bar]" table card. Drawn client-side on a canvas (A6 at 300 dpi:
   1240 x 1748 px). QR is generated locally by /vendor/qrcode (no third-party API, no tracking
   beyond utm_source=qr&utm_medium=vote_card on the link; no analytics reads them). */
(function () {
  "use strict";
  var W = 1240, H = 1748, S = W / 726; // layout units follow the 726 px wide reference
  var TEAL = "#0b3d4a", GOLD = "#e8a317", GOLD_DARK = "#c8870d", CREAM = "#fffaf1";
  var COPY = {
    en: {
      vote: "VOTE FOR", on: "on PintHawaii", help: "Help us climb Hawaii's bar rankings",
      scan: ["Scan to see our", "happy hour, events", "& vote for us"],
      foot: function (n) { return ["Compare drink prices, happy hours and events", "at " + n + "+ bars across Oahu. Free, no sign-up."]; },
      site: "pinthawaii.com"
    },
    es: {
      vote: "VOTA POR", on: "en PintHawaii", help: "Ayúdanos a subir en el ranking de bares de Hawái",
      scan: ["Escanea para ver", "nuestro happy hour,", "eventos y votarnos"],
      foot: function (n) { return ["Compara precios de bebidas, happy hours y eventos", "en más de " + n + " bares de Hawái. Gratis, sin registro."]; },
      site: "pinthawaii.com"
    }
  };
  function roundDown10(n) { n = Math.floor(Number(n) || 0); return Math.max(10, n - (n % 10)); }
  function barUrl(barId, lang, origin) {
    var base = (origin || "https://pinthawaii.com").replace(/\/$/, "");
    return base + (lang === "es" ? "/es/bars/" : "/bars/") + encodeURIComponent(barId) + "/?utm_source=qr&utm_medium=vote_card";
  }
  // v93.1: the printed QR opens the bar in the app and scrolls to its "Still right?" price check
  // (#/bar/<id>/still). Share/copy links keep the plain bar page (barUrl).
  function qrUrl(barId, lang, origin) {
    var base = (origin || "https://pinthawaii.com").replace(/\/$/, "");
    return base + "/?" + (lang === "es" ? "lang=es&" : "") + "utm_source=qr&utm_medium=vote_card#/bar/" + encodeURIComponent(barId) + "/still";
  }
  // v93.1: "500+ bars" on the card (round down to the hundred once there are 100+).
  function roundCount(n) { n = Math.floor(Number(n) || 0); return n >= 100 ? n - (n % 100) : roundDown10(n); }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function spaced(ctx, text, x, y, spacing, align) {
    // letter-spaced text (canvas letterSpacing where supported, manual fallback)
    if ("letterSpacing" in ctx) {
      ctx.letterSpacing = spacing + "px"; ctx.textAlign = align || "center";
      var w = ctx.measureText(text).width;
      ctx.fillText(text, align === "left" ? x : x + spacing / 2, y); ctx.letterSpacing = "0px"; return w;
    }
    var chars = text.split(""), total = 0, i;
    for (i = 0; i < chars.length; i++) total += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? spacing : 0);
    var cx = align === "left" ? x : x - total / 2; ctx.textAlign = "left";
    for (i = 0; i < chars.length; i++) { ctx.fillText(chars[i], cx, y); cx += ctx.measureText(chars[i]).width + spacing; }
    return total;
  }
  function wrap(ctx, words, maxW) {
    var lines = [], cur = "";
    words.forEach(function (w) {
      var test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width <= maxW || !cur) cur = test; else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  // Bar name auto-fit (v92.1, Liam 16 Nov): try 1-4 lines with balanced breaks and pick the
  // layout that covers most of the name box (about 88% of the card width x 88% of the gap
  // between the ribbon and "on PintHawaii"). Short names grow big and may stack; long names
  // shrink/wrap. Real glyph bounds are used so the space above and below is even.
  var NAME_FONT = function (px) { return "700 " + px + "px Fraunces, Georgia, serif"; };
  function splits(words, k) {
    if (k === 1) return [[words.join(" ")]];
    var out = [];
    for (var i = 1; i <= words.length - k + 1; i++) {
      splits(words.slice(i), k - 1).forEach(function (rest) { out.push([words.slice(0, i).join(" ")].concat(rest)); });
    }
    return out;
  }
  function blockMetrics(ctx, lines, px) {
    ctx.font = NAME_FONT(px);
    var widths = lines.map(function (l) { return ctx.measureText(l).width; });
    var first = ctx.measureText(lines[0]), last = ctx.measureText(lines[lines.length - 1]);
    var asc = first.actualBoundingBoxAscent || px * 0.72, desc = last.actualBoundingBoxDescent || 0;
    var lh = px * 1.06;
    return { w: Math.max.apply(null, widths), asc: asc, desc: desc, lh: lh, h: asc + (lines.length - 1) * lh + desc };
  }
  function fitName(ctx, name, boxW, boxH) {
    var words = String(name).trim().split(/\s+/).filter(Boolean);
    if (!words.length) words = [" "];
    var REF = 100, byK = {};
    for (var k = 1; k <= Math.min(4, words.length); k++) {
      var cands = words.length > 9 ? [null] : splits(words, k);
      cands.forEach(function (lines) {
        if (!lines) { ctx.font = NAME_FONT(REF); lines = wrap(ctx, words, boxW * REF / 200); }
        var m = blockMetrics(ctx, lines, REF);
        var px = Math.min(REF * boxW / m.w, REF * boxH / m.h, 330 * S);
        if (!byK[k] || px > byK[k].px) byK[k] = { px: px, lines: lines };
      });
    }
    var best = byK[1];
    // same rule as the reference build: two lines only when clearly bigger, or when one
    // line would be under 64 units; 3-4 lines only for long names that still need it
    if (byK[2] && (byK[2].px > best.px * 1.08 || best.px < 64 * S)) best = byK[2];
    [3, 4].forEach(function (k) { if (byK[k] && best.px < 64 * S && byK[k].px > best.px * 1.08) best = byK[k]; });
    return { px: best.px, lines: best.lines, m: blockMetrics(ctx, best.lines, best.px) };
  }
  function wrapText(ctx, text, px, spacing, maxW, weight, family) {
    ctx.font = weight + " " + px + "px " + family;
    var words = text.split(/\s+/), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (!cur || measureSpaced(ctx, t, spacing) <= maxW) cur = t; else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (lines.length < 2 || words.length > 14) return lines;
    // same number of lines, but balanced (no one-word orphan)
    var best = lines, bestW = Infinity;
    splits(words, lines.length).forEach(function (cand) {
      var mw = Math.max.apply(null, cand.map(function (l) { return measureSpaced(ctx, l, spacing); }));
      if (mw <= maxW && mw < bestW) { bestW = mw; best = cand; }
    });
    return best;
  }
  function measureSpaced(ctx, text, spacing) {
    if ("letterSpacing" in ctx) { ctx.letterSpacing = spacing + "px"; var w = ctx.measureText(text).width; ctx.letterSpacing = "0px"; return w; }
    return ctx.measureText(text).width + spacing * Math.max(0, text.length - 1);
  }
  // largest font size (reference units, <= base) whose letter-spaced width fits maxW
  function linePx(ctx, text, base, spacing, maxW, weight) {
    for (var px = base; px > 8; px -= 0.5) {
      ctx.font = weight + " " + px * S + "px Outfit, Arial, sans-serif";
      if (measureSpaced(ctx, text, spacing * S * px / base) <= maxW * S) return px;
    }
    return 8;
  }
  function fitLine(ctx, text, x, y, base, spacing, maxW, weight) {
    var px = linePx(ctx, text, base, spacing, maxW, weight);
    ctx.font = weight + " " + px * S + "px Outfit, Arial, sans-serif";
    return spaced(ctx, text, x, y, spacing * S * px / base);
  }
  function loadImage(src) {
    return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
  }
  function qrCanvas(text) {
    if (!window.QRCode) return null;
    var div = document.createElement("div"); div.style.cssText = "position:absolute;left:-9999px;top:0";
    document.body.appendChild(div);
    try {
      new window.QRCode(div, { text: text, width: 600, height: 600, colorDark: TEAL, colorLight: CREAM,
        correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0 });
      var c = div.querySelector("canvas");
      return c;
    } finally { setTimeout(function () { div.remove(); }, 0); }
  }
  function draw(opts) {
    var lang = opts.lang === "es" ? "es" : "en", L = COPY[lang];
    var n = roundCount(opts.count);
    var url = opts.url || qrUrl(opts.barId, lang, opts.origin);
    var canvas = opts.canvas || document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var fontsReady = (document.fonts && document.fonts.load) ? Promise.all([
      document.fonts.load("700 80px Fraunces"), document.fonts.load("500 30px Outfit"), document.fonts.load("600 30px Outfit")
    ]).catch(function () {}) : Promise.resolve();
    return Promise.all([fontsReady, loadImage(opts.logo || "/assets/logo.png")]).then(function (r) {
      var logo = r[1], ctx = canvas.getContext("2d");
      ctx.fillStyle = TEAL; ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = "alphabetic";
      // logo in gold rounded box
      var lx = 303 * S, ly = 44 * S, ls = 119 * S;
      rr(ctx, lx, ly, ls, ls, 10 * S); ctx.fillStyle = TEAL; ctx.fill();
      ctx.lineWidth = 3 * S; ctx.strokeStyle = GOLD; ctx.stroke();
      if (logo) { ctx.save(); rr(ctx, lx + 3 * S, ly + 3 * S, ls - 6 * S, ls - 6 * S, 8 * S); ctx.clip(); ctx.drawImage(logo, lx + 3 * S, ly + 3 * S, ls - 6 * S, ls - 6 * S); ctx.restore(); }
      // ribbon
      var ry = 189 * S, rh = 55 * S, cx = W / 2;
      ctx.fillStyle = GOLD_DARK;
      ctx.beginPath(); ctx.moveTo(250 * S, ry); ctx.lineTo(226 * S, ry + rh / 2); ctx.lineTo(250 * S, ry + rh); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(476 * S, ry); ctx.lineTo(500 * S, ry + rh / 2); ctx.lineTo(476 * S, ry + rh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(262 * S, ry); ctx.lineTo(464 * S, ry); ctx.lineTo(476 * S, ry + rh / 2); ctx.lineTo(464 * S, ry + rh);
      ctx.lineTo(262 * S, ry + rh); ctx.lineTo(250 * S, ry + rh / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = TEAL; fitLine(ctx, L.vote, cx, ry + rh / 2 + 8 * S, 22, 4.5, 190, "400");
      // ---- fixed layout matching marketing/vote-card/motown-vote-card.png (Liam, 16 Nov) ----
      var OUT = "Outfit, Arial, sans-serif", PX1200 = W / 1200; // px specs are given at 1200 wide
      // on PintHawaii
      var onY = 555 * S;
      // help line: 27u, wide tracking like the reference; Spanish may tighten / wrap
      var help = [L.help], helpPx = 27 * S, helpSp = 3.4 * S, helpLh = 34 * S, helpOk = false;
      for (var hu = 27; hu >= 22 && !helpOk; hu -= 0.5) {
        for (var hs = 3.4; hs >= 0.8 && !helpOk; hs -= 0.65) {
          ctx.font = "400 " + hu * S + "px " + OUT;
          if (measureSpaced(ctx, L.help, hs * S) <= 640 * S) { helpOk = true; helpPx = hu * S; helpSp = hs * S; }
        }
      }
      if (!helpOk) { helpPx = 25 * S; helpSp = 1.2 * S; help = wrapText(ctx, L.help, helpPx, helpSp, 640 * S, "400", OUT).slice(0, 2); }
      var helpLast = 595 * S, helpFirst = helpLast - (help.length - 1) * helpLh;
      if (help.length > 1) onY = helpFirst - 40 * S;
      ctx.fillStyle = GOLD; fitLine(ctx, L.on, cx, onY, 19.5, 3, 560, "500");
      ctx.fillStyle = CREAM; ctx.font = "400 " + helpPx + "px " + OUT;
      help.forEach(function (line, i) { spaced(ctx, line, cx, helpFirst + i * helpLh, helpSp); });
      // QR box (nudged up to 612u so the footer clears the gold rule)
      var qx = 97 * S, qy = 612 * S, qw = 263 * S;
      rr(ctx, qx, qy, qw, qw, 22 * S); ctx.fillStyle = GOLD; ctx.fill();
      rr(ctx, qx + 7 * S, qy + 7 * S, qw - 14 * S, qw - 14 * S, 16 * S); ctx.fillStyle = CREAM; ctx.fill();
      var qc = qrCanvas(url);
      if (qc) { ctx.imageSmoothingEnabled = false; ctx.drawImage(qc, 132 * S, qy + 35 * S, 193 * S, 193 * S); ctx.imageSmoothingEnabled = true; }
      // scan text: 32.5u, tracking 1.6u, centred on the QR box
      ctx.fillStyle = CREAM;
      var scanX = 378 * S, scanMax = 726 - 20 - 378;
      var scanPx = Math.min.apply(null, L.scan.map(function (line) { return linePx(ctx, line, 32.5, 1.6, scanMax, "400"); }));
      ctx.font = "400 " + scanPx * S + "px " + OUT;
      var scanLh = 41 * S, sm0 = ctx.measureText(L.scan[0]), sm2 = ctx.measureText(L.scan[L.scan.length - 1]);
      var scanH = (L.scan.length - 1) * scanLh + (sm0.actualBoundingBoxAscent || scanPx * S * 0.72) + (sm2.actualBoundingBoxDescent || 0);
      var scanFirst = qy + qw / 2 - scanH / 2 + (sm0.actualBoundingBoxAscent || scanPx * S * 0.72);
      L.scan.forEach(function (line, i) { spaced(ctx, line, scanX, scanFirst + i * scanLh, 1.6 * S * scanPx / 32.5, "left"); });
      // footer: 25u, normal tracking, two balanced lines, >= 70px side margins and
      // >= 24px clear above (QR box) and below (gold rule), measured at 1200 px wide
      var ruleY = 962 * S, minSide = 70 * PX1200, clear = 24 * PX1200, footMax = W - 2 * minSide;
      var footWords = L.foot(n).join(" ").split(/\s+/), foot = null, footPx = 25 * S, footSp = 0;
      for (var fu = 25; fu >= 20 && !foot; fu -= 0.25) {
        ctx.font = "400 " + fu * S + "px " + OUT;
        var bestSplit = null, bestW = Infinity;
        splits(footWords, 2).forEach(function (cand) {
          var mw = Math.max(ctx.measureText(cand[0]).width, ctx.measureText(cand[1]).width);
          var nat = L.foot(n);
          if (cand[0] === nat[0]) mw -= 0.01; // prefer the written line break on a tie
          if (mw < bestW) { bestW = mw; bestSplit = cand; }
        });
        if (bestW <= footMax) { foot = bestSplit; footPx = fu * S; }
      }
      if (!foot) { footPx = 20 * S; ctx.font = "400 " + footPx + "px " + OUT; foot = L.foot(n); }
      ctx.font = "400 " + footPx + "px " + OUT;
      var footLh = 32 * S * footPx / (25 * S);
      var fm0 = ctx.measureText(foot[0]), fm1 = ctx.measureText(foot[1]);
      var fAsc = fm0.actualBoundingBoxAscent || footPx * 0.72, fDesc = fm1.actualBoundingBoxDescent || footPx * 0.2;
      var footH = footLh + fAsc + fDesc, bandTop = qy + qw + clear, bandBot = ruleY - clear;
      var footFirst = bandTop + (bandBot - bandTop - footH) / 2 + fAsc;
      ctx.fillStyle = CREAM; ctx.textAlign = "center";
      foot.forEach(function (line, i) { ctx.fillText(line, cx, footFirst + i * footLh); });
      ctx.fillStyle = GOLD; ctx.fillRect(70 * S, ruleY, 587 * S, 4 * S);
      ctx.fillStyle = CREAM; fitLine(ctx, L.site, cx, 1001 * S, 20, 4.2, 600, "400");
      // bar name: ~88% of the width, centred between the ribbon and "on PintHawaii" (20u pads)
      var gapTop = ry + rh + 20 * S, gapBot = onY - 19.5 * S * 0.72 - 20 * S;
      var gap = gapBot - gapTop;
      var fit = fitName(ctx, opts.name || "", 0.88 * W, gap);
      ctx.fillStyle = CREAM; ctx.font = NAME_FONT(fit.px); ctx.textAlign = "center";
      var y0 = gapTop + (gap - fit.m.h) / 2 + fit.m.asc;
      fit.lines.forEach(function (line, i) { ctx.fillText(line, cx, y0 + i * fit.m.lh); });
      canvas.dataset.layout = JSON.stringify({ footUnits: +(footPx / S).toFixed(2), footSpacing: 0, footClearAbove1200: Math.round((footFirst - fAsc - (qy + qw)) / PX1200), footClearBelow1200: Math.round((ruleY - (footFirst + footLh + fDesc)) / PX1200), footSide1200: Math.round((W - Math.max(fm0.width, fm1.width)) / 2 / PX1200), helpUnits: +(helpPx / S).toFixed(2), footLines: foot, helpLines: help, nameLines: fit.lines, namePx: Math.round(fit.px) });
      return canvas;
    });
  }
  window.PLVoteCard = { draw: draw, barUrl: barUrl, qrUrl: qrUrl, roundCount: roundCount, roundDown10: roundDown10, size: { w: W, h: H } };
})();
