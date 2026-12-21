/* Seasons and events: the site dresses up on the dates set in Admin → Home → Seasons and events.
   Paskuhan, Roarientation, Baccalaureate Mass or any event can change, while it is on:
   the colors (buttons, small labels, home top, moving band, notice strip, the tiger's prints),
   a hat on the crest in the header, artwork in place of the faded crest on the home page,
   the moving band's lines, the cover picture, the tiger's paw mark, a footer strip,
   and a notice at the top of the page. Every part is optional; empty parts keep the normal site.
   An event can dress the whole site during its dates, or only its own page.
   The artwork is OPRO's own; nothing here is drawn by the site. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const src = u => !u ? "" : /^fsimg:/i.test(u) ? (window.CSC_IMG ? window.CSC_IMG(u) || "" : "") : /^(https:\/\/|data:image\/|assets\/)/i.test(u) ? u : "";
  const okHex = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "";
  const okLink = u => /^(https:\/\/\S+|#[a-z0-9/_-]+)$/i.test(u || "") ? u : "";
  const COLORS = { btn: "--ss-btn", btnText: "--ss-btn-text", label: "--ss-label", heroBg: "--ss-hero", band: "--ss-band", bandText: "--ss-band-text", noticeBg: "--ss-notice", noticeFg: "--ss-notice-text" };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  // the season or event that is on now: one switched on by hand first, then events, then seasons
  // "Preview on the site" in Admin: this browser only, for 30 minutes or until stopped
  function preview() {
    try { const p = JSON.parse(localStorage.getItem("csc-season-preview") || "null");
      if (p && p.exp > Date.now() && p.season && typeof p.season === "object") return p.season;
      if (p) localStorage.removeItem("csc-season-preview"); } catch (e) {}
    return null;
  }
  function current() {
    const pv = preview(); if (pv) { pv.__pv = true; return pv; }
    const list = ((window.CSC_DATA || {}).seasons || []).filter(s => s && s.off !== true);
    const t = today(), hash = location.hash || "#home";
    const inDates = s => s.start && s.end && s.start <= t && t <= s.end;
    const here = s => s.scope !== "page" || (s.page && (hash === s.page || hash.startsWith(s.page + "/")));
    const on = list.filter(s => (s.onNow === true || inDates(s)) && here(s));
    on.sort((a, b) => (b.onNow === true) - (a.onNow === true) || (b.kind === "event") - (a.kind === "event"));
    return on[0] || null;
  }

  let shown = null, saved = null, crestOpacity = null;
  const added = [];
  const add = (el, where, how) => { if (!where) return; how === "prepend" ? where.prepend(el) : where.appendChild(el); added.push(el); };

  function clear() {
    added.splice(0).forEach(e => e.remove());
    const root = document.documentElement;
    root.removeAttribute("data-season"); root.removeAttribute("data-season-art"); root.removeAttribute("data-season-hero");
    Object.values(COLORS).forEach(v => root.style.removeProperty(v));
    window.CSC_PAW_OVERRIDE = null;
    if (saved) {
      const tr = $("#marquee-track"); if (tr && saved.band != null) tr.innerHTML = saved.band;
      const cv = $("#cover-img"); if (cv && saved.cover != null) cv.src = saved.cover;
      const mq = $(".marquee"); if (mq && saved.bandHidden != null) mq.hidden = saved.bandHidden;
      saved = null;
    }
  }

  // the tiger's prints: the season's own mark, or the usual paw in the season's color
  function setPaw(S) {
    const u = src(S.pawMark), col = okHex(S.pawColor);
    const make = (url, tint) => { const im = new Image(); im.crossOrigin = "anonymous";
      im.onload = () => { const c = document.createElement("canvas"); c.width = 120; c.height = Math.max(1, Math.round(120 * im.height / im.width));
        const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
        if (tint) { g.globalCompositeOperation = "source-in"; g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height); }
        if (shown === S) window.CSC_PAW_OVERRIDE = c; };
      im.src = url; };
    if (u) return make(u, "");
    if (col) { const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--paw") || ""); if (m) make(m[1].trim(), col); }
  }

  function fitArt() {
    const a = $(".ss-art"), c = $(".hero-x .hero-crest"), h = $(".hero-x"); if (!a || !c || !h) return;
    const cr = c.getBoundingClientRect(), hr = h.getBoundingClientRect(); if (!cr.width) return;
    Object.assign(a.style, { left: cr.left - hr.left + "px", top: cr.top - hr.top + "px", width: cr.width + "px", height: cr.height + "px" });
  }

  function apply() {
    const S = current();
    if (S && shown && JSON.stringify(S) === JSON.stringify(shown)) { fitArt(); return; }
    clear(); shown = S;
    if (!S) return;
    const root = document.documentElement;
    root.dataset.season = S.kind === "event" ? "event" : "season";
    Object.entries(COLORS).forEach(([k, v]) => { const c = okHex(S[k]); if (c) root.style.setProperty(v, c); });
    if (okHex(S.heroBg)) root.dataset.seasonHero = "1";
    saved = {};
    // hat on the crest in the header
    const hat = src(S.hat);
    if (hat) { const im = document.createElement("img"); im.className = "ss-hat"; im.src = hat; im.alt = ""; add(im, $(".site-header .brand")); }
    // notice at the top of the page
    const msg = String(S.message || "").trim();
    if (msg) {
      const n = document.createElement("div"); n.className = "ss-notice"; n.setAttribute("role", "note");
      const link = okLink(S.link);
      n.innerHTML = `<span>${esc(msg)}</span>${link ? ` <a href="${esc(link)}"${/^https/.test(link) ? ' target="_blank" rel="noopener"' : ""}>Read more</a>` : ""}`;
      add(n, S.scope === "page" ? $(".page:not([hidden])") : $('.page[data-page="home"]'), "prepend");
    }
    // artwork in place of the faded crest on the home page
    const art = src(S.art);
    if (art) { root.dataset.seasonArt = "1"; const im = document.createElement("img"); im.className = "ss-art"; im.src = art; im.alt = ""; add(im, $(".hero-x .bg-layers") || $(".hero-x")); im.onload = fitArt; fitArt(); }
    // the moving band's lines
    const lines = (S.lines || []).map(x => String(x).trim()).filter(Boolean), tr = $("#marquee-track"), mq = $(".marquee");
    if (lines.length && tr) {
      saved.band = tr.innerHTML; saved.bandHidden = mq ? mq.hidden : null; if (mq) mq.hidden = false;
      const once = lines.map(p => `<span>${esc(p)}</span><i>✦</i>`).join("");
      tr.innerHTML = Array(Math.max(2, Math.ceil(8 / lines.length) * 2)).fill(once).join("");
    }
    // the cover picture
    const cover = src(S.cover), cv = $("#cover-img");
    if (cover && cv) { saved.cover = cv.getAttribute("src"); cv.src = cover; }
    // footer strip
    const foot = src(S.footer);
    if (foot) { const f = document.createElement("div"); f.className = "ss-foot"; f.innerHTML = `<img src="${esc(foot)}" alt="">`; add(f, $(".site-footer"), "prepend"); }
    setPaw(S);
    if (S.__pv) {
      const bar = document.createElement("div"); bar.className = "ss-preview-bar";
      bar.innerHTML = `<span>Preview of ${esc(S.name || "this season")}. Only you see this.</span><button type="button">Stop preview</button>`;
      bar.querySelector("button").addEventListener("click", () => { try { localStorage.removeItem("csc-season-preview"); } catch (e) {} shown = null; apply(); });
      add(bar, document.body);
    }
  }

  const css = document.createElement("style");
  css.textContent = `
  html[data-season] .hero-x .eyebrow { color: var(--ss-label, var(--gold)) !important; }
  html[data-season] .btn-primary { background: var(--ss-btn, var(--gold)) !important; border-color: var(--ss-btn, var(--gold)) !important; color: var(--ss-btn-text, var(--navy)) !important; }
  html[data-season-hero] .hero-x { background: radial-gradient(55% 75% at 92% 8%, color-mix(in srgb, var(--ss-label, #f8bc01) 45%, transparent), transparent 72%), linear-gradient(135deg, var(--ss-hero) 0%, color-mix(in srgb, var(--ss-hero) 80%, #ffffff) 100%) !important; }
  html[data-season] .marquee { background: var(--ss-band, var(--gold)) !important; color: var(--ss-band-text, var(--navy)) !important; }
  .ss-notice { padding: .7rem 1rem; text-align: center; font-weight: 600; font-size: .95rem; background: var(--ss-notice, #fff6d6); color: var(--ss-notice-text, var(--navy)); }
  .ss-notice a { color: inherit; text-decoration: underline; margin-left: .35rem; }
  .site-header .brand { position: relative; }
  .ss-hat { position: absolute; left: 30px; top: -14px; width: 38px; height: auto; transform: rotate(24deg); pointer-events: none; z-index: 2; }
  @media (max-width: 760px) { .ss-hat { left: 24px; top: -11px; width: 30px; } }
  html[data-season-art] .hero-x .hero-crest { opacity: 0 !important; }
  .ss-art { position: absolute; z-index: 0; object-fit: contain; pointer-events: none; opacity: .22; }
  .ss-preview-bar { position: fixed; z-index: 9000; left: 50%; top: 12px; transform: translateX(-50%); display: flex; gap: .8rem; align-items: center; padding: .55rem .6rem .55rem 1rem; border-radius: 999px; background: #050342; color: #fff; font: 600 .85rem/1.2 Inter, system-ui, sans-serif; max-width: calc(100% - 24px); }
  .ss-preview-bar button { all: unset; cursor: pointer; padding: .4rem .8rem; border-radius: 999px; background: #f8bc01; color: #050342; }
  .ss-foot { text-align: center; padding: 1rem 1rem 0; } .ss-foot img { max-width: min(1100px, 100%); height: auto; }
  `;
  document.head.appendChild(css);

  window.CSC_SEASON_APPLY = () => { shown = null; apply(); };   // Admin calls this after saving
  document.addEventListener("csc-rendered", () => { shown = null; apply(); });
  document.addEventListener("csc-img", () => { shown = null; apply(); });
  window.addEventListener("hashchange", () => setTimeout(apply, 60));
  window.addEventListener("resize", fitArt);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply); else apply();
})();
