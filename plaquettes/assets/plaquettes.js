/* ==========================================================================
   Plaquettes pédagogiques — moteur de rendu et d'impression
   Feuille A4 paysage 297 × 210 mm · 8 cartes 70 × 98 mm
   4 bandes verticales continues de 2 cartes (colonnes), sans espace entre
   cartes → un seul trait de découpe entre deux cartes voisines.
   ========================================================================== */
(function () {
  "use strict";

  /* ───── Gabarit (mm) ───── */
  const GEOM = {
    pageW: 297, pageH: 210,
    cardW: 70, cardH: 98,
    cols: 4, rows: 2,
    holeTop: 8,      // centre du repère à 8 mm du bord haut de la carte
    holeSide: 15     // centre du repère à 15 mm du bord latéral
  };
  GEOM.mx = (GEOM.pageW - GEOM.cols * GEOM.cardW) / 2;   // 8,5 mm
  GEOM.my = (GEOM.pageH - GEOM.rows * GEOM.cardH) / 2;   // 7 mm
  GEOM.perSheet = GEOM.cols * GEOM.rows;                 // 8
  const MM = 96 / 25.4;                                  // px par mm (CSS)

  /* ───── Textes de l'interface ───── */
  const UI = {
    fr: {
      brand: "Plaquettes pédagogiques", allSubjects: "Toutes les matières", animalSeries: "Séries animales",
      print: "Imprimer", guidePrint: "Guide d'impression", guideContent: "Guide pédagogique",
      selection: "Sélection", clear: "Tout retirer", options: "Options d'impression",
      optHole: "Repère de perçage", holeLeft: "En haut à gauche", holeRight: "En haut à droite",
      holeBoth: "Les deux côtés", holeNone: "Aucun", optHoleD: "Diamètre du repère",
      optCover: "Carte couverture avant chaque série", optEn: "Afficher l'anglais (3ᵉ ligne)",
      optCut: "Pointillés de découpe", optNewSheet: "Nouvelle feuille pour chaque série",
      optBlank: "Compléter avec des cartes vierges", optDouble: "Cartes en double (jeu de memory)",
      spec: "Format", specText: "A4 paysage · 8 cartes 70 × 98 mm · 4 bandes de 2 cartes · repère à 8 mm du haut et 15 mm du bord.",
      credits: "Icônes : OpenMoji (CC BY-SA 4.0) — openmoji.org",
      empty: "Aucune série sélectionnée. Choisissez une série animale ou ouvrez « Toutes les matières ».",
      summary: (s, c, p) => `${s} série${s > 1 ? "s" : ""} · ${c} cartes · ${p} feuille${p > 1 ? "s" : ""} A4`,
      sheet: "Feuille", cards: "cartes", remove: "Retirer",
      cut1: "1 = bandes", cut2: "2 = cartes", band: "BANDE", blank: "Carte libre"
    },
    pt: {
      brand: "Cartões pedagógicos", allSubjects: "Todas as matérias", animalSeries: "Séries de animais",
      print: "Imprimir", guidePrint: "Guia de impressão", guideContent: "Guia pedagógico",
      selection: "Seleção", clear: "Remover tudo", options: "Opções de impressão",
      optHole: "Marca de furo", holeLeft: "Em cima à esquerda", holeRight: "Em cima à direita",
      holeBoth: "Dos dois lados", holeNone: "Nenhuma", optHoleD: "Diâmetro da marca",
      optCover: "Cartão de capa antes de cada série", optEn: "Mostrar o inglês (3ª linha)",
      optCut: "Linhas pontilhadas de corte", optNewSheet: "Nova folha para cada série",
      optBlank: "Completar com cartões em branco", optDouble: "Cartões em dobro (jogo da memória)",
      spec: "Formato", specText: "A4 paisagem · 8 cartões 70 × 98 mm · 4 faixas de 2 cartões · furo a 8 mm do topo e 15 mm da borda.",
      credits: "Ícones: OpenMoji (CC BY-SA 4.0) — openmoji.org",
      empty: "Nenhuma série selecionada. Escolha uma série de animais ou abra « Todas as matérias ».",
      summary: (s, c, p) => `${s} série${s > 1 ? "s" : ""} · ${c} cartões · ${p} folha${p > 1 ? "s" : ""} A4`,
      sheet: "Folha", cards: "cartões", remove: "Remover",
      cut1: "1 = faixas", cut2: "2 = cartões", band: "FAIXA", blank: "Cartão livre"
    },
    en: {
      brand: "Learning cards", allSubjects: "All subjects", animalSeries: "Animal series",
      print: "Print", guidePrint: "Printing guide", guideContent: "Teaching guide",
      selection: "Selection", clear: "Remove all", options: "Print options",
      optHole: "Punch mark", holeLeft: "Top left", holeRight: "Top right",
      holeBoth: "Both sides", holeNone: "None", optHoleD: "Mark diameter",
      optCover: "Cover card before each series", optEn: "Show English (3rd line)",
      optCut: "Dotted cutting lines", optNewSheet: "New sheet for each series",
      optBlank: "Fill with blank cards", optDouble: "Duplicate cards (memory game)",
      spec: "Format", specText: "A4 landscape · 8 cards 70 × 98 mm · 4 strips of 2 cards · punch mark 8 mm from top, 15 mm from edge.",
      credits: "Icons: OpenMoji (CC BY-SA 4.0) — openmoji.org",
      empty: "No series selected. Pick an animal series or open “All subjects”.",
      summary: (s, c, p) => `${s} series · ${c} cards · ${p} A4 sheet${p > 1 ? "s" : ""}`,
      sheet: "Sheet", cards: "cards", remove: "Remove",
      cut1: "1 = strips", cut2: "2 = cards", band: "STRIP", blank: "Blank card"
    }
  };

  const ELEMENT_CAT = {
    nm: ["#D9F2D0", "non-métal", "não metal"],
    ng: ["#E4D7F5", "gaz noble", "gás nobre"],
    am: ["#FAD4D4", "métal alcalin", "metal alcalino"],
    ae: ["#FBE3C4", "alcalino-terreux", "alcalino-terroso"],
    md: ["#D6EBE7", "métalloïde", "semimetal"],
    ha: ["#FFF4B8", "halogène", "halogênio"],
    pt: ["#DDE3EA", "métal pauvre", "metal pós-transição"],
    tm: ["#F6D8E6", "métal de transition", "metal de transição"]
  };

  const SHAPES = {
    circle: '<circle cx="50" cy="50" r="42"/>',
    square: '<rect x="12" y="12" width="76" height="76"/>',
    triangle: '<polygon points="50,9 92,85 8,85"/>',
    rectangle: '<rect x="4" y="24" width="92" height="52"/>',
    rhombus: '<polygon points="50,6 86,50 50,94 14,50"/>',
    star: '<polygon points="50,6 61,38 95,38 67,58 78,91 50,71 22,91 33,58 5,38 39,38"/>',
    hexagon: '<polygon points="50,6 88,28 88,72 50,94 12,72 12,28"/>'
  };

  /* ───── Index des données ───── */
  /* global PLQ_DATA, PLQ_ICONS */
  const D = PLQ_DATA;
  const ICONS = typeof PLQ_ICONS !== "undefined" ? PLQ_ICONS : {};
  const SERIES = {};       // id → { s, theme, group }
  D.groups.forEach((g) => g.themes.forEach((t) => t.series.forEach((s) => {
    SERIES[s.id] = { s, theme: t, group: g };
  })));
  const ANIMAL_THEME = D.groups[0].themes.find((t) => t.id === "animaux");

  /* ───── État (mémorisé dans le navigateur) ───── */
  const DEFAULT = {
    lang: "fr", sel: ["ferme"],
    opt: { hole: "left", holed: "5", cover: true, en: true, cut: true, newsheet: true, blank: false, double: false }
  };
  let state = load();

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem("plaquettes-v1") || "null");
      if (raw && Array.isArray(raw.sel)) {
        return { lang: raw.lang || "fr", sel: raw.sel.filter((id) => SERIES[id]), opt: Object.assign({}, DEFAULT.opt, raw.opt) };
      }
    } catch (e) { /* stockage indisponible */ }
    return JSON.parse(JSON.stringify(DEFAULT));
  }
  function save() {
    try { localStorage.setItem("plaquettes-v1", JSON.stringify(state)); } catch (e) { /* ignoré */ }
  }

  /* ───── Outils ───── */
  const $ = (q, el = document) => el.querySelector(q);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const t = (k) => UI[state.lang][k];
  const L = (obj) => obj[state.lang] || obj.fr;

  function shade(hex, amt) {         // amt < 0 assombrit, > 0 éclaircit
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
    r = f(r); g = f(g); b = f(b);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function icon(e, cls) {
    const file = ICONS[e];
    if (file) return `<img class="${cls || "ico"}" src="icons/${file}.svg" alt="" decoding="async">`;
    return `<span class="${cls === "big" ? "emo-big" : "emo"}">${e}</span>`;
  }

  /* ───── Visuel d'une carte ───── */
  function visual(code, color) {
    if (code.startsWith("#")) {
      const nu = [0.55, 0.3, 0, -0.25, -0.45].map((a) => `<i style="background:${a === 0 ? code : shade(code, a)}"></i>`).join("");
      return `<div class="swatch-wrap"><div class="swatch" style="background:${code}"></div><div class="nuances">${nu}</div></div>`;
    }
    if (code.startsWith("shape:")) {
      const k = code.slice(6);
      return `<div class="shape"><svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${shade(color, 0.55)}" stroke="${color}" stroke-width="4" stroke-linejoin="round">${SHAPES[k] || ""}</g></svg></div>`;
    }
    if (code.startsWith("txt:")) {
      const v = code.slice(4); const n = parseInt(v, 10);
      const dots = n > 0 && n <= 20 ? `<div class="dots">${"<i></i>".repeat(n)}</div>` : "";
      return `<div class="digit"><b>${esc(v)}</b>${dots}</div>`;
    }
    if (code.startsWith("el:")) {
      const [, z, sym, mass, cat] = code.split(":");
      const c = ELEMENT_CAT[cat] || ["#eee", "", ""];
      return `<div class="element" style="background:${c[0]}"><span class="z">${z}</span><span class="sym">${esc(sym)}</span><span class="m">${esc(mass)}</span><span class="cat">${c[1]}<br>${c[2]}</span></div>`;
    }
    return icon(code, "big");
  }

  function holes() {
    const h = state.opt.hole;
    return (h === "left" || h === "both" ? '<span class="hole l"></span>' : "") +
           (h === "right" || h === "both" ? '<span class="hole r"></span>' : "");
  }

  function cardItem(it, ctx) {
    const [code, fr, pt, en] = it;
    return `<div class="card item" style="__S__">
      <div class="top">${holes()}</div>
      <div class="visual">${visual(code, ctx.color)}</div>
      <div class="names">
        <div class="fr" data-fit>${esc(fr)}</div>
        <span class="rule"></span>
        <div class="pt">${esc(pt)}</div>
        ${state.opt.en ? `<div class="en">${esc(en)}</div>` : ""}
      </div>
      <div class="foot"><span class="s">${esc(ctx.s.name.fr)}</span><span>${ctx.n}/${ctx.total}</span></div>
    </div>`;
  }

  function cardCover(ctx) {
    const s = ctx.s, g = ctx.group;
    const desc = [["FR", s.desc.fr], ["BR", s.desc.pt]].concat(state.opt.en ? [["EN", s.desc.en]] : []);
    const count = ctx.total;
    return `<div class="card cover" style="__S__">
      <div class="top">${holes()}</div>
      <div class="band"><span class="kicker">${esc(g.name.fr.toUpperCase())}</span><div class="medal">${icon(s.icon, "big")}</div></div>
      <div class="titles">
        <div class="fr" data-fit>${esc(s.name.fr)}</div>
        <span class="rule"></span>
        <div class="pt">${esc(s.name.pt)}</div>
        ${state.opt.en ? `<div class="en">${esc(s.name.en)}</div>` : ""}
      </div>
      <div class="desc">${desc.map(([k, v]) => `<p><b>${k}</b><span>${esc(v)}</span></p>`).join("")}</div>
      <div class="foot"><span class="s">${count} cartes · ${count} cartões${state.opt.en ? ` · ${count} cards` : ""}</span><span>▶</span></div>
    </div>`;
  }

  function cardBlank(ctx) {
    return `<div class="card blank" style="__S__">
      <div class="top">${holes()}</div>
      <div class="visual"></div>
      <div class="lines"><i></i><i></i>${state.opt.en ? "<i></i>" : ""}</div>
      <div class="foot"><span class="s">${esc(ctx ? ctx.s.name.fr : t("blank"))}</span><span></span></div>
    </div>`;
  }

  /* ───── Pagination : liste de cartes → feuilles de 8 ───── */
  function buildCards() {
    const sheets = []; let cur = [];
    const flush = () => { if (cur.length) sheets.push(cur); cur = []; };
    const push = (html) => { cur.push(html); if (cur.length === GEOM.perSheet) flush(); };
    const padBlank = (ctx) => {
      if (!cur.length) return;
      while (cur.length && cur.length < GEOM.perSheet) push(state.opt.blank ? (ctx ? wrap(cardBlank(ctx), ctx) : cardBlank(null)) : "");
    };
    let total = 0;
    state.sel.forEach((id) => {
      const ref = SERIES[id]; if (!ref) return;
      const items = state.opt.double ? ref.s.items.flatMap((i) => [i, i]) : ref.s.items;
      const ctx = { s: ref.s, group: ref.group, color: ref.group.color, total: ref.s.items.length };
      if (state.opt.cover) { push(wrap(cardCover(ctx), ctx)); total++; }
      // en mode memory, les deux cartes d'une paire portent le même numéro
      items.forEach((it, k) => { push(wrap(cardItem(it, Object.assign({}, ctx, { n: state.opt.double ? (k >> 1) + 1 : k + 1 })), ctx)); total++; });
      if (state.opt.newsheet) padBlank(ctx);
    });
    padBlank(null);
    flush();
    return { sheets, total };
  }

  // Couleur de série injectée en variables CSS (la position est ajoutée au placement)
  function wrap(html, ctx) {
    return html.replace("__S__", `--c:${ctx.color};--c-dark:${shade(ctx.color, -0.25)};__S__`);
  }

  function cutLines(n) {
    const { mx, my, cardW, cardH, cols, rows, pageW, pageH } = GEOM;
    let s = `<svg class="cutlines" viewBox="0 0 ${pageW} ${pageH}" aria-hidden="true">`;
    if (state.opt.cut && n) {
      // Une seule ligne par séparation : 5 verticales (bandes) + 3 horizontales (cartes)
      for (let i = 0; i <= cols; i++) {
        const x = mx + i * cardW;
        s += `<line x1="${x}" y1="1.5" x2="${x}" y2="${pageH - 1.5}"/>`;
        s += `<text x="${x + 0.8}" y="${my - 2.4}">✂ 1</text>`;
      }
      for (let j = 0; j <= rows; j++) {
        const y = my + j * cardH;
        s += `<line x1="1.5" y1="${y}" x2="${pageW - 1.5}" y2="${y}"/>`;
        s += `<text x="${mx - 6.2}" y="${y - 0.8}">✂ 2</text>`;
      }
      s += `<text x="${pageW - mx - 1}" y="${pageH - 2.2}" text-anchor="end">✂ ${t("cut1")} · ${t("cut2")}</text>`;
    }
    return s + "</svg>";
  }

  function renderSheets() {
    const { sheets, total } = buildCards();
    const host = $("#sheets");
    $("#summary").textContent = state.sel.length ? t("summary")(state.sel.length, total, sheets.length) : t("empty");
    host.innerHTML = sheets.map((cards, si) => {
      const placed = cards.map((html, i) => {
        if (!html) return "";
        const col = Math.floor(i / GEOM.rows), row = i % GEOM.rows;   // remplissage par bande
        const x = GEOM.mx + col * GEOM.cardW, y = GEOM.my + row * GEOM.cardH;
        return html.replace("__S__", `left:${x}mm;top:${y}mm`);
      }).join("");
      return `<div class="sheet-wrap"><p class="sheet-label">${t("sheet")} ${si + 1} / ${sheets.length}</p>
        <div class="sheet" style="--hd:${state.opt.holed}mm">${placed}${cutLines(cards.filter(Boolean).length)}</div></div>`;
    }).join("");
    scaleSheets();
    fitAll();
  }

  /* Ajuste la taille du nom français : 2 lignes max, aucun mot coupé */
  function fitAll() {
    const run = () => document.querySelectorAll("#sheets [data-fit]").forEach((el) => {
      let size = parseFloat(getComputedStyle(el).fontSize);
      const min = 2.6 * MM;
      const lh = () => parseFloat(getComputedStyle(el).lineHeight) || size * 1.08;
      el.style.whiteSpace = "normal";
      let guard = 40;
      while (guard-- > 0 && size > min && (el.scrollWidth > el.clientWidth + 0.5 || el.offsetHeight > lh() * 2.05)) {
        size -= 0.15 * MM; el.style.fontSize = size + "px";
      }
    });
    run();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  }

  function scaleSheets() {
    const host = $("#sheets");
    const avail = host.clientWidth || window.innerWidth;
    const w = GEOM.pageW * MM, h = GEOM.pageH * MM;
    const s = Math.min(1, avail / w);
    host.querySelectorAll(".sheet-wrap").forEach((wr) => {
      const sh = wr.querySelector(".sheet");
      wr.style.width = w * s + "px";
      sh.style.transform = `scale(${s})`;
      sh.style.transformOrigin = "top left";
      sh.style.marginBottom = -(h * (1 - s)) + "px";
    });
  }

  /* ───── En-tête : séries animales + méga-menu ───── */
  function renderNav() {
    const g0 = D.groups[0];
    $("#animal-chips").innerHTML = ANIMAL_THEME.series.map((s) =>
      `<button class="chip" style="--c:${g0.color}" data-series="${s.id}" aria-pressed="${state.sel.includes(s.id)}">${icon(s.icon)}${esc(L(s.name))}</button>`
    ).join("");

    $("#mega").innerHTML = D.groups.map((g, gi) => `
      <div class="mega-group" style="--c:${g.color}">
        <h3><span class="num">${gi + 1}</span>${esc(L(g.name))}</h3>
        ${g.themes.map((th) => {
          const ids = th.series.map((s) => s.id);
          const all = ids.every((id) => state.sel.includes(id));
          const cards = th.series.reduce((a, s) => a + s.items.length, 0);
          return `<div class="mega-theme">
            <button data-theme="${th.id}" aria-pressed="${all}">${icon(th.icon)}<span>${esc(L(th.name))}</span><span class="count">${cards}</span></button>
            ${th.series.length > 1 ? `<div class="mega-sub">${th.series.map((s) =>
              `<button data-series="${s.id}" aria-pressed="${state.sel.includes(s.id)}">${esc(L(s.name))}</button>`).join("")}</div>` : ""}
          </div>`;
        }).join("")}
      </div>`).join("");
  }

  function renderPanel() {
    const ul = $("#sel-list");
    if (!state.sel.length) ul.innerHTML = `<li class="sel-empty" style="border:0;background:none">—</li>`;
    else ul.innerHTML = state.sel.map((id) => {
      const r = SERIES[id];
      return `<li style="--c:${r.group.color}">${icon(r.s.icon)}<span>${esc(L(r.s.name))}</span><span class="n">${r.s.items.length}</span><button data-remove="${id}" title="${t("remove")}" aria-label="${t("remove")}">×</button></li>`;
    }).join("");
    $("#sel-count").textContent = state.sel.length ? `(${state.sel.length})` : "";

    // Schéma du gabarit
    let g = "";
    for (let i = 0; i < 8; i++) {
      const col = Math.floor(i / 2), row = i % 2;
      const x = GEOM.mx + col * GEOM.cardW, y = GEOM.my + row * GEOM.cardH;
      g += `<rect class="s-card" x="${x}" y="${y}" width="${GEOM.cardW}" height="${GEOM.cardH}"/>`;
      const hs = state.opt.hole;
      if (hs === "left" || hs === "both") g += `<circle class="s-hole" cx="${x + GEOM.holeSide}" cy="${y + GEOM.holeTop}" r="${state.opt.holed / 2}"/>`;
      if (hs === "right" || hs === "both") g += `<circle class="s-hole" cx="${x + GEOM.cardW - GEOM.holeSide}" cy="${y + GEOM.holeTop}" r="${state.opt.holed / 2}"/>`;
      if (row === 1) g += `<text class="s-band" x="${x + GEOM.cardW / 2}" y="${y + GEOM.cardH - 8}" text-anchor="middle">${t("band")} ${col + 1}</text>`;
    }
    $(".s-cards").innerHTML = g;
  }

  function applyI18n() {
    document.documentElement.lang = { fr: "fr", pt: "pt-BR", en: "en" }[state.lang];
    document.querySelectorAll("[data-i18n]").forEach((el) => { const v = t(el.dataset.i18n); if (typeof v === "string") el.textContent = v; });
    document.querySelectorAll(".lang-switch button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === state.lang));
    document.title = t("brand");
  }

  function syncOptions() {
    $("#opt-hole").value = state.opt.hole;
    $("#opt-holed").value = state.opt.holed;
    ["cover", "en", "cut", "newsheet", "blank", "double"].forEach((k) => { $("#opt-" + k).checked = !!state.opt[k]; });
  }

  function renderAll() { applyI18n(); renderNav(); renderPanel(); renderSheets(); save(); }

  /* ───── Sélection ───── */
  function toggleSeries(id) {
    const i = state.sel.indexOf(id);
    if (i >= 0) state.sel.splice(i, 1); else state.sel.push(id);
  }
  function toggleTheme(thId) {
    let th; D.groups.forEach((g) => g.themes.forEach((x) => { if (x.id === thId) th = x; }));
    if (!th) return;
    const ids = th.series.map((s) => s.id);
    if (ids.every((id) => state.sel.includes(id))) state.sel = state.sel.filter((id) => !ids.includes(id));
    else ids.forEach((id) => { if (!state.sel.includes(id)) state.sel.push(id); });
  }

  /* ───── Événements ───── */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button, a");
    const mega = $("#mega"), mb = $("#menu-btn");
    if (b === mb) {
      const open = mega.hidden; mega.hidden = !open; mb.setAttribute("aria-expanded", open); return;
    }
    if (!e.target.closest(".menu-wrap") && !mega.hidden) { mega.hidden = true; mb.setAttribute("aria-expanded", "false"); }
    if (!b) return;
    if (b.dataset.lang) { state.lang = b.dataset.lang; renderAll(); return; }
    if (b.dataset.series) { toggleSeries(b.dataset.series); renderAll(); return; }
    if (b.dataset.theme) { toggleTheme(b.dataset.theme); renderAll(); return; }
    if (b.dataset.remove) { toggleSeries(b.dataset.remove); renderAll(); return; }
    if (b.id === "btn-clear") { state.sel = []; renderAll(); return; }
    if (b.id === "btn-print") { window.print(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { $("#mega").hidden = true; $("#menu-btn").setAttribute("aria-expanded", "false"); }
  });
  $("#opt-hole").addEventListener("change", (e) => { state.opt.hole = e.target.value; renderAll(); });
  $("#opt-holed").addEventListener("change", (e) => { state.opt.holed = e.target.value; renderAll(); });
  ["cover", "en", "cut", "newsheet", "blank", "double"].forEach((k) =>
    $("#opt-" + k).addEventListener("change", (e) => { state.opt[k] = e.target.checked; renderAll(); }));
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(scaleSheets, 120); });

  // Lien direct : index.html#ferme,savane
  if (location.hash.length > 1) {
    const ids = decodeURIComponent(location.hash.slice(1)).split(",").filter((id) => SERIES[id]);
    if (ids.length) state.sel = ids;
  }

  syncOptions();
  renderAll();
  window.PLQ = { GEOM, state, render: renderAll };
})();
