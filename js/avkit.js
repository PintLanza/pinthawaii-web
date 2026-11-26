/* PintHawaii v95.1e avatar kit: layered raster character built from data/avatar-kit.json.
   Body shape x skin base art, fabric fills on the tee/shorts masks, tintable hair (free colour), and item sprites fitted to
   measured anchors (head box, eye line, chest, hands, feet) so every item fits every body shape, hairstyle and skin tone.
   Hats clip the hair above their brim; hoods hide it. No inline styles (CSP): blend modes come from CSS classes. */
(function () {
  "use strict";
  let KIT = null, kp = null, uid = 0;
  function load() {
    if (!kp) kp = fetch("/data/avatar-kit.json?v=960", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null))
      .then((k) => { if (k && k.bodies) { KIT = k; document.dispatchEvent(new CustomEvent("pl951:art")); } return KIT; }).catch(() => null);
    return kp;
  }
  const P = "/img/av/kit/";
  const HAIRCOL = { brown: "#7a4826", chestnut: "#9a5a2c", dark: "#3e2718", black: "#1d1714", blonde: "#f0c75e", platinum: "#f4ecd6", ginger: "#e06a2a", auburn: "#9c3320",
    grey: "#a7a7a7", white: "#f7f7f7", pink: "#ff6eb4", purple: "#9a5cff", blue: "#3a8dff", teal: "#1cc7b4", green: "#5fdc3c", red: "#ec3a2e", orange: "#ff9022", rainbow: "rainbow" };
  const SKIN = { s1: "#fbd2b4", s2: "#f6c49a", s3: "#da9a62", s4: "#ef9a52", s5: "#9a5226", s6: "#6a3518", s7: "#43230f" };
  /* shirts: c = colour, p = fabric tile, pr = chest print, t = chest text */
  const SHIRT = { teeteal: { c: "#19b3a6" }, teeorange: { c: "#ff8a1f" }, vest: { c: "#ffffff", vest: 1 }, stripes: { p: "stripes" }, lanza: { c: "#123a5e", t: "LANZA", tc: "#ffc93c" },
    hawaiian: { p: "hawaiian" }, resident: { c: "#1fb5c9", pr: "island", t: "RESIDENT", tEs: "RESIDENTE", tc: "#ffffff", tb: 1 }, founder: { c: "#f2b632", pr: "star", t: "FOUNDER", tEs: "FUNDADOR", tc: "#3a2a00", tb: 1 },
    polo: { c: "#2c6cb0", collar: 1 }, neontee: { c: "#c6f432" }, camo: { p: "camo" }, surf: { c: "#29a3c9", pr: "wave" }, tiedye: { p: "tiedye", big: 1 }, volcano: { c: "#2a2a33", pr: "volcano" },
    football: { c: "#e8342c", t: "10", tc: "#ffffff", band: "#ffd400", big: 1 }, lovelz: { c: "#ffffff", t: "I \u2665 LZ", tc: "#e8342c" },
    lava: { p: "lava" }, flames: { p: "flames" }, galaxy: { p: "galaxy", big: 1 }, zigzag: { p: "zigzag" }, confetti: { p: "confetti" }, sequins: { p: "sequins" },
    gecko: { c: "#c6f432", pr: "gecko" }, palms: { p: "palmprint" }, tropical: { p: "tropical" }, sunsettee: { c: "#ff7a3d", pr: "sunset" }, cactus: { c: "#f6e7c8", pr: "cactus" }, bolt: { c: "#1d1d26", pr: "bolt" }, camelt: { c: "#ffd27a", pr: "camel" } };
  const SHORTS = { blue: { c: "#2c6cb0" }, khaki: { c: "#c9b27c" }, stripes: { p: "stripes" }, floral: { p: "floral" }, red: { c: "#ec3a2e" }, pink: { c: "#ff7ab8" }, denim: { p: "denim" },
    camo: { p: "camo" }, tropical: { p: "tropical" }, lava: { p: "lava" }, waves: { p: "waves" }, galaxy: { p: "galaxy" }, sequins: { p: "sequins" }, lobster: { p: "lobster" }, hawaiian: { p: "hawaiian" }, flames: { p: "flames" } };
  /* costumes: tee/shorts fills + a head piece (hood behind the head, hat on top, or a face mask) */
  const COS = { banana: { tee: { c: "#ffd84a" }, sho: { c: "#ffd84a" } }, lobster: { tee: { c: "#e23d2a" }, sho: { c: "#c22f1f" } }, dino: { tee: { c: "#5aa83c", belly: "#f3e3a6" }, sho: { c: "#3f8a2c" } },
    flamingo: { tee: { c: "#ff8fc0" }, sho: { c: "#ff8fc0" } }, canarian: { tee: { c: "#f6f2e8", vestc: "#1d1d22" }, sho: { c: "#1d1d22" } }, lucha: { tee: { c: "#e8342c", pr: "bolt" }, sho: { c: "#1d3fa8" }, cape: "cape" },
    pirate: { tee: { p: "stripes" }, sho: { c: "#1d1d22" } }, carnival: { tee: { p: "sequins" }, sho: { p: "confetti" } }, toucan: { tee: { c: "#1d1d22", bib: 1 }, sho: { c: "#1d1d22" } },
    speedo: { tee: "skin", sho: { c: "#e8342c", speedo: 1 }, neck: "whistle" }, mankini: { tee: "skin", sho: { c: "#59d43a", speedo: 1 }, mankini: 1, cape: "cape" } };
  const n1 = (v) => Math.round(v * 10) / 10;
  function img(href, x, y, w, h, extra) { return `<image href="${href}" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"${extra || ""}/>`; }
  function it(name) { return KIT.items[name]; }
  function itemImg(name, x, y, w, extra) { const m = it(name); if (!m) return ""; return img(P + "i/" + name + ".webp?v=" + KIT.v, x, y, w, w * m.ar, extra); }
  function bodyKey(c) { const sex = c.body === "female" ? "female" : "male"; const sh = ["slim", "regular", "athletic", "big"].indexOf(c.shape) >= 0 ? c.shape : "regular"; return sex + "-" + sh; }
  function fill(id, spec, box, defs, lang) {   // a colour rect or a fabric pattern over a box
    if (!spec) return "";
    if (spec.p) {
      const t = n1((box[2] - box[0]) * (spec.big ? 1.15 : 0.55));
      defs.push(`<pattern id="${id}" patternUnits="userSpaceOnUse" x="${box[0]}" y="${box[1]}" width="${t}" height="${t}">${img(P + "p/pat-" + spec.p + ".webp?v=" + KIT.v, 0, 0, t, t)}</pattern>`);
      return `<rect x="0" y="0" width="420" height="512" fill="url(#${id})"/>`;
    }
    return `<rect x="0" y="0" width="420" height="512" fill="${spec.c}"/>`;
  }
  /** SVG for one character. mode "full" (whole body) or "crop" (head and shoulders, for boards). */
  function svg(cIn, mode, lang) {
    if (!KIT) return "";
    const c = cIn || {}, crop = mode === "crop", k = bodyKey(c), b = KIT.bodies[k]; if (!b) return "";
    const F = KIT.fit, id = "pk" + (++uid), v = KIT.v, skin = /^s[1-7]$/.test(c.skin) ? c.skin : "s2";
    const hb = b.head, hw = hb[2] - hb[0], hcx = (hb[0] + hb[2]) / 2, top = b.top, ex = b.eye[0], ey = b.eye[1], ed = b.ed;
    const tee = b.tee, tw = tee[2] - tee[0], tcx = (tee[0] + tee[2]) / 2, sho = b.sho, ft = b.feet;
    const cos = c.outfit && c.outfit !== "none" && COS[c.outfit] ? COS[c.outfit] : null, cosF = cos ? (F.outfit[c.outfit] || {}) : null;
    const defs = [], back = [], mid = [], front = [];
    // --- behind the body: cape, back props, hood
    const capeId = (cos && cos.cape) || (c.cape && c.cape !== "none" ? c.cape : "");
    if (capeId && F.cape[capeId] && !crop) { const f = F.cape[capeId], w = f.w * tw, h = (sho[3] - tee[1]) * f.h; back.push(img(P + "i/cape-" + capeId + ".webp?v=" + v, tcx - w / 2, tee[1] - f.oy * tw, w, h, ' preserveAspectRatio="none"')); }
    const propAt = (name, f) => {   // anchor-based placement for held / worn props
      const m = it(name); if (!m) return ["", false];
      const w = f.w * tw, h = w * m.ar; let x, y, behind = false;
      if (f.a === "rhand") { x = b.hands[1] - w * 0.35 + f.ox * tw; y = b.hands[2] - h * 0.5 + f.oy * tw; }
      else if (f.a === "lhand") { x = b.hands[0] - w * 0.65 + f.ox * tw; y = b.hands[2] - h * 0.25 + f.oy * tw; }
      else if (f.a === "waist") { x = tcx - w / 2 + f.ox * tw; y = sho[1] - h * 0.5 + f.oy * tw; }
      else if (f.a === "neck") { x = hcx - w / 2; y = tee[1] + f.oy * tw; }
      else if (f.a === "lfoot") { x = ft[0] - w * 0.5 + f.ox * tw; y = ft[4] - h + f.oy * tw; }
      else if (f.a === "backR") { x = tee[2] - w * 0.5 + f.ox * tw; y = tee[1] + f.oy * tw; behind = true; }
      else { x = tee[0] - w * 0.5 + f.ox * tw; y = tee[1] + f.oy * tw; behind = true; }
      return [img(P + "i/" + name + ".webp?v=" + v, x, y, w, h), behind];
    };
    if (!crop && c.acc && c.acc !== "none" && F.acc[c.acc]) { const [s, bh] = propAt("acc-" + c.acc, F.acc[c.acc]); (bh ? back : front).push(s); }
    if (!crop && c.bag && c.bag !== "none" && F.bag[c.bag]) { const [s, bh] = propAt("bag-" + c.bag, F.bag[c.bag]); (bh ? back : front).push(s); }
    let hairOn = c.hair !== "bald", clipY = 0;
    if (cos && cosF.m === "hood") { const m = it("cos-" + c.outfit); if (m) { const w = cosF.w * hw, h = w * m.ar; back.push(img(P + "i/cos-" + c.outfit + ".webp?v=" + v, hcx - w / 2 + (cosF.dx || 0) * hw, tee[1] + cosF.oy * hw - h, w, h)); hairOn = false; } }
    // --- base body
    mid.push(img(P + "b/" + k + "-" + skin + ".webp?v=" + v, 0, 0, 420, 512));
    // --- shirt on the tee mask (multiply keeps the folds and outline of the base tee)
    const shirt = cos ? cos.tee : (c.shirt && c.shirt !== "white" ? SHIRT[c.shirt] : null);
    if (shirt) {
      defs.push(`<mask id="${id}t" maskUnits="userSpaceOnUse" x="0" y="0" width="420" height="512">${img(P + "b/" + k + "-tee.webp?v=" + v, 0, 0, 420, 512)}</mask>`);
      const sp = shirt === "skin" ? { c: SKIN[skin] } : shirt;
      let deco = "";
      if (sp.vest || sp.vestc) { const col = sp.vestc || SKIN[skin]; deco += sp.vestc ? `<rect x="${tee[0]}" y="${tee[1]}" width="${n1(tw * 0.3)}" height="${tee[3] - tee[1]}" fill="${col}"/><rect x="${n1(tee[2] - tw * 0.3)}" y="${tee[1]}" width="${n1(tw * 0.3)}" height="${tee[3] - tee[1]}" fill="${col}"/>` : `<ellipse cx="${tee[0]}" cy="${n1(tee[1] + (tee[3] - tee[1]) * 0.18)}" rx="${n1(tw * 0.17)}" ry="${n1((tee[3] - tee[1]) * 0.3)}" fill="${col}"/><ellipse cx="${tee[2]}" cy="${n1(tee[1] + (tee[3] - tee[1]) * 0.18)}" rx="${n1(tw * 0.17)}" ry="${n1((tee[3] - tee[1]) * 0.3)}" fill="${col}"/>`; }
      if (sp.belly) deco += `<ellipse cx="${tcx}" cy="${n1(tee[1] + (tee[3] - tee[1]) * 0.62)}" rx="${n1(tw * 0.26)}" ry="${n1((tee[3] - tee[1]) * 0.34)}" fill="${sp.belly}"/>`;
      if (sp.bib) {   // v95.1e toucan: golden throat bib fading to cream, red under-tail band, blue wing edges
        const th = tee[3] - tee[1], y0 = tee[1];
        defs.push(`<linearGradient id="${id}bib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc21a"/><stop offset=".55" stop-color="#ffe36b"/><stop offset="1" stop-color="#fff7d6"/></linearGradient><linearGradient id="${id}wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1e4fb8"/><stop offset="1" stop-color="#1d1d22" stop-opacity="0"/></linearGradient>`);
        deco += `<rect x="${tee[0]}" y="${y0}" width="${n1(tw * 0.22)}" height="${th}" fill="url(#${id}wing)"/><rect x="${n1(tee[2] - tw * 0.22)}" y="${y0}" width="${n1(tw * 0.22)}" height="${th}" fill="url(#${id}wing)" transform="rotate(180 ${n1(tee[2] - tw * 0.11)} ${n1(y0 + th / 2)})"/>`
          + `<path d="M${n1(tcx - tw * 0.24)} ${y0} C${n1(tcx - tw * 0.3)} ${n1(y0 + th * 0.45)} ${n1(tcx - tw * 0.14)} ${n1(y0 + th * 0.78)} ${tcx} ${n1(y0 + th * 0.8)} C${n1(tcx + tw * 0.14)} ${n1(y0 + th * 0.78)} ${n1(tcx + tw * 0.3)} ${n1(y0 + th * 0.45)} ${n1(tcx + tw * 0.24)} ${y0} Z" fill="url(#${id}bib)"/>`
          + `<ellipse cx="${tcx}" cy="${n1(y0 + th * 0.99)}" rx="${n1(tw * 0.3)}" ry="${n1(th * 0.09)}" fill="#e8452c"/>`;
      }
      if (sp.band) deco += `<rect x="${tee[0]}" y="${n1(tee[1] + (tee[3] - tee[1]) * 0.12)}" width="${tw}" height="${n1((tee[3] - tee[1]) * 0.1)}" fill="${sp.band}"/>`;
      if (sp.collar) deco += `<path d="M${n1(tcx - tw * 0.16)} ${tee[1]} l${n1(tw * 0.16)} ${n1(tw * 0.12)} l${n1(tw * 0.16)} ${n1(-tw * 0.12)} z" fill="#ffffff"/>`;
      if (c.outfit === "mankini") deco += `<path d="M${n1(tee[0] + tw * 0.28)} ${tee[1]} L${n1(tcx - tw * 0.04)} ${tee[3]} M${n1(tee[2] - tw * 0.28)} ${tee[1]} L${n1(tcx + tw * 0.04)} ${tee[3]}" stroke="#59d43a" stroke-width="${n1(tw * 0.05)}" fill="none"/>`;
      let top = "";
      const th = tee[3] - tee[1], cy = tee[1] + th * 0.45;
      if (sp.pr && it("pr-" + sp.pr)) { const w = Math.min(tw * 0.42, th * 0.55) * (sp.t ? 0.8 : 1); top += itemImg("pr-" + sp.pr, tcx - w / 2, cy - w * it("pr-" + sp.pr).ar * (sp.t ? 0.75 : 0.5), w); }
      if (sp.t) { const txt = (lang === "es" && sp.tEs) || sp.t, fs = n1(Math.min(tw * (txt.length > 6 ? 0.13 : 0.17), th * 0.2)); top += `<text x="${tcx}" y="${n1(sp.pr ? cy + th * 0.28 : cy + fs * 0.35)}" text-anchor="middle" font-size="${fs}" font-weight="900" font-family="system-ui,sans-serif" fill="${sp.tc}" stroke="#14213d" stroke-width="${n1(fs * 0.07)}" paint-order="stroke">${txt.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`; }
      mid.push(`<g mask="url(#${id}t)"><g class="pl-av-mul">${fill(id + "tp", sp, tee, defs)}${deco}</g>${top}</g>`);
    }
    // --- shorts: fill the mask, then the measured shading on top
    const shorts = cos ? cos.sho : (c.shorts && c.shorts !== "black" ? SHORTS[c.shorts] : null);
    if (shorts && !crop) {
      defs.push(`<mask id="${id}s" maskUnits="userSpaceOnUse" x="0" y="0" width="420" height="512">${img(P + "b/" + k + "-shorts.webp?v=" + v, 0, 0, 420, 512)}</mask>`);
      let inner = fill(id + "sp", shorts, sho, defs);
      if (shorts.speedo) inner = `<rect x="0" y="0" width="420" height="512" fill="${SKIN[skin]}"/><rect x="0" y="0" width="420" height="${n1(sho[1] + (sho[3] - sho[1]) * 0.42)}" fill="${shorts.c}"/>`;
      mid.push(`<g mask="url(#${id}s)">${inner}</g>` + img(P + "b/" + k + "-sho.webp?v=" + v, 0, 0, 420, 512, ' class="pl-av-mul"'));
    }
    // --- shoes over each foot
    if (!crop && c.shoes && c.shoes !== "none" && F.shoes[c.shoes] && it("sh-" + c.shoes + "-l")) {
      const f = F.shoes[c.shoes];
      [["l", ft[0], ft[1]], ["r", ft[2], ft[3]]].forEach(([s, a0, a1]) => { const m = it("sh-" + c.shoes + "-" + s), fw = a1 - a0, w = fw * f.w * 1.05, h = w * m.ar * f.sq;
        mid.push(img(P + "i/sh-" + c.shoes + "-" + s + ".webp?v=" + v, (a0 + a1) / 2 - w / 2, ft[4] - h + f.oy * fw, w, h, ' preserveAspectRatio="none"')); });
    }
    // --- neck
    const neckId = (cos && cos.neck) || (c.neck && c.neck !== "none" ? c.neck : "");
    if (neckId && F.neck[neckId]) { const f = F.neck[neckId]; front.push(itemImg("nk-" + neckId, hcx - f.w * hw / 2, tee[1] + f.y * hw, f.w * hw)); }
    // --- hair (tinted), clipped under hats
    let hatSvg = "";
    const hatF = cos && cosF.m === "hat" ? cosF : (!cos && c.hat && c.hat !== "none" ? F.hat[c.hat] : null), hatName = cos && cosF.m === "hat" ? "cos-" + c.outfit : "hat-" + c.hat;
    if (hatF && it(hatName)) {
      const m = it(hatName), w = hatF.w * hw, bottom = top + hatF.b * (ey - top);
      if (hatF.crop) {   // costume hat art that came with a hood underneath: keep the top part only
        const h = w * m.ar, vis = h * hatF.crop;
        defs.push(`<clipPath id="${id}hc"><rect x="0" y="${n1(bottom - vis)}" width="420" height="${n1(vis)}"/></clipPath>`);
        hatSvg = `<g clip-path="url(#${id}hc)">${img(P + "i/" + hatName + ".webp?v=" + v, hcx - w / 2 + (hatF.dx || 0) * hw, bottom - vis, w, h)}</g>`;
      } else hatSvg = img(P + "i/" + hatName + ".webp?v=" + v, hcx - w / 2 + (hatF.dx || 0) * hw, bottom - w * m.ar, w, w * m.ar);
      if (hatF.c) clipY = top + hatF.c * (ey - top);
    }
    if (cos && cosF.m === "mask") hairOn = false;
    const hairId = c.hair && KIT.hair[c.hair] ? c.hair : (c.hair === "bald" ? "" : (c.body === "female" ? "bun" : "short"));
    if (hairOn && hairId) {
      const hm = KIT.hair[hairId], w = hm.k * ed, h = w * hm.ar, x = ex + hm.dx * ed, y = ey + hm.dy * ed;
      const col = HAIRCOL[c.haircol] || HAIRCOL.brown;
      let fillS = col;
      if (col === "rainbow") { defs.push(`<linearGradient id="${id}rb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d6d"/><stop offset=".25" stop-color="#ffb02e"/><stop offset=".5" stop-color="#5fdc3c"/><stop offset=".75" stop-color="#3a8dff"/><stop offset="1" stop-color="#b05cff"/></linearGradient>`); fillS = `url(#${id}rb)`; }
      defs.push(`<mask id="${id}h" maskUnits="userSpaceOnUse" x="0" y="0" width="420" height="512">${img(P + "h/" + hairId + "-m.webp?v=" + v, x, y, w, h)}</mask>`);
      if (clipY) defs.push(`<clipPath id="${id}hk"><rect x="0" y="${n1(clipY)}" width="420" height="${n1(512 - clipY)}"/></clipPath>`);
      const hs = `<g mask="url(#${id}h)"><rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${fillS}"/></g>` + img(P + "h/" + hairId + ".webp?v=" + v, x, y, w, h, ' class="pl-av-mul"');
      front.push(clipY ? `<g clip-path="url(#${id}hk)">${hs}</g>` : hs);
    }
    if (cos && cosF.m === "mask" && it("cos-" + c.outfit)) { const m = it("cos-" + c.outfit), w = cosF.w * hw, h = w * m.ar; front.push(img(P + "i/cos-" + c.outfit + ".webp?v=" + v, hcx - w / 2 + (cosF.dx || 0) * hw, ey - h * cosF.ey, w, h)); }
    if (hatSvg) front.push(hatSvg);
    // --- glasses
    if (c.glasses && c.glasses !== "none" && F.glasses[c.glasses] && it("gl-" + c.glasses)) {
      const f = F.glasses[c.glasses], m = it("gl-" + c.glasses), w = f.w * ed, h = w * m.ar;
      front.push(img(P + "i/gl-" + c.glasses + ".webp?v=" + v, ex - w / 2 + (f.dx || 0) * ed, ey - h / 2 + (f.dy || 0) * ed, w, h));
    }
    // --- pet
    if (!crop && c.pet && c.pet !== "none" && it("pet-" + c.pet)) { const f = F.pet, m = it("pet-" + c.pet), w = f.w, h = w * m.ar; front.push(img(P + "i/pet-" + c.pet + ".webp?v=" + v, f.x, f.b - h, w, h)); }
    // viewBox
    let vb;
    if (crop) { const S = hw * 2.1; vb = [n1(hcx - S / 2), n1(ey - S * 0.6), n1(S), n1(S)]; }
    else if (mode === "upper") { const S = Math.max(sho[3] - top + 40, tw * 2.2); vb = [n1(tcx - S / 2), n1(top - 26), n1(S), n1(S)]; }   // shop tiles: zoom on the item area
    else if (mode === "lower") { const S = 512 - tee[3] + 60; vb = [n1(tcx - S / 2), n1(tee[3] - 40), n1(S), n1(S)]; }
    else if (mode === "feet") { const S = Math.max(ft[3] - ft[0] + 70, 150); vb = [n1((ft[0] + ft[3]) / 2 - S / 2), n1(ft[4] + 16 - S), n1(S), n1(S)]; }
    else if (mode === "tall") { vb = [35, n1(top - 80), 350, n1(512 - top + 92)]; }   // try-on stage: tight full figure
    else if (mode === "fig") { const S = 512 - top + 50; vb = [n1(210 - S / 2), n1(top - 40), n1(S), n1(S)]; }
    else { const pad = 30; vb = [0, -pad, 420, 512 + pad]; }
    return `<svg class="pl-av-svg pl-av-img pl-av-kit" viewBox="${vb.join(" ")}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><defs>${defs.join("")}</defs>${back.join("")}${mid.join("")}${front.join("")}</svg>`;
  }
  window.PLAvKit = { load, svg, ready: () => !!KIT, HAIRCOL, SHIRT, SHORTS, COS };
  load();
})();
