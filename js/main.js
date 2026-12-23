/* UST CSC Website - rendering and interactions. Content lives in data.js. */
(function () {
  "use strict";
  const D = window.CSC_DATA;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- page text: Admin (Page text) can change the site's fixed text in English and Filipino ----------
     The fixed text in index.html is noted here before anything renders, keyed by its original English. */
  const TXT_SKIP = '.page[data-page="members"], .page[data-page="admin"], .page[data-page="profile"], .page[data-page="requests"], .page[data-page="request-form"], .page[data-page="inbox"], .page[data-page="message"], script, style, textarea, select, noscript, [data-no-fil], [data-no-edit], .te-ui';
  const txtNorm = s => String(s == null ? "" : s).trim().replace(/\s+/g, " ");
  const TXT_NODES = [];
  (() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const k = txtNorm(n.nodeValue);
      if (!/[A-Za-z]/.test(k) || !n.parentElement || n.parentElement.closest(TXT_SKIP)) continue;
      n._k = k; n._pre = n.nodeValue.match(/^\s*/)[0]; n._post = n.nodeValue.match(/\s*$/)[0];
      TXT_NODES.push(n);
    }
  })();
  const txtMap = lang => { const m = (D.texts || {})[lang]; return m && typeof m === "object" && !Array.isArray(m) ? m : {}; };
  window.CSC_TXT = { nodes: TXT_NODES, norm: txtNorm, map: txtMap, skip: TXT_SKIP };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = iso => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return String(iso || "");
    const [y, m, d] = String(iso).split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[m - 1]} ${d}, ${y}`;
  };
  // a post's dates: one day, or a range like "Nov 27-29, 2026"
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const endOf = p => (p && ISO.test(p.endDate || "") && ISO.test(p.date || "") && p.endDate > p.date ? p.endDate : "");
  const fmtRange = p => {
    if (!p || !p.date) return "";
    const e = endOf(p); if (!e) return fmtDate(p.date);
    const [y1, m1, d1] = p.date.split("-").map(Number), [y2, m2, d2] = e.split("-").map(Number);
    const mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (y1 === y2 && m1 === m2) return `${mo[m1 - 1]} ${d1}-${d2}, ${y1}`;
    if (y1 === y2) return `${mo[m1 - 1]} ${d1} - ${mo[m2 - 1]} ${d2}, ${y1}`;
    return `${fmtDate(p.date)} - ${fmtDate(e)}`;
  };
  const timeHtml = p => p.date ? `<time datetime="${esc(p.date)}">${esc(fmtRange(p))}</time>` : "";
  // initials skip titles like Asst. Prof. and anything after a comma (MA, CSASS)
  const initials = name => { if (name.startsWith("[")) return "?"; const w = name.split(",")[0].split(/\s+/).filter(Boolean); const core = w.filter(x => !/^(asst|assoc|prof|dr|engr|atty|arch|mr|mrs|ms|fr|sr|rev)\.?$/i.test(x)); return (core.length ? core : w).map(x => x[0]).slice(0, 2).join("").toUpperCase() || "?"; };
  // only allow links that are safe to put in an href
  const safeUrl = u => {
    u = String(u || "").trim();
    if (/^\/_blob\/[A-Za-z0-9_-]+$/.test(u)) return u;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(u)) return u;
    return /^(https:\/\/|mailto:|#|assets\/)/i.test(u) ? u : "";
  };
  // videos: turn a YouTube, Vimeo, Facebook or Google Drive link into a safe embed address
  const videoInfo = raw => {
    const u = String(raw || "").trim(); if (!/^https:\/\//i.test(u)) return null;
    let url; try { url = new URL(u); } catch (err) { return null; }
    const host = url.hostname.replace(/^(www\.|m\.)/, "").toLowerCase(), path = url.pathname;
    const ok = id => /^[A-Za-z0-9_-]{6,20}$/.test(id || "");
    let id;
    if (host === "youtu.be") id = path.slice(1).split("/")[0];
    else if (/(^|\.)youtube\.com$/.test(host)) id = url.searchParams.get("v") || (path.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/) || [])[1];
    if (ok(id)) return { kind: "YouTube", embed: `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&modestbranding=1`, link: u, tall: /\/shorts\//.test(path), thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
    const vm = host === "vimeo.com" && (path.match(/^\/(\d{5,12})/) || [])[1];
    if (vm) return { kind: "Vimeo", embed: `https://player.vimeo.com/video/${vm}`, link: u };
    const dv = host === "drive.google.com" && (path.match(/^\/file\/d\/([A-Za-z0-9_-]{10,})/) || [])[1];
    if (dv) return { kind: "Google Drive", embed: `https://drive.google.com/file/d/${dv}/preview`, link: u };
    if ((host === "facebook.com" || host === "fb.watch") && (host === "fb.watch" || /\/(videos|reel|watch)\b/.test(path) || url.searchParams.get("v")))
      return { kind: "Facebook", embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false`, link: u, tall: /\/reel\//.test(path) };
    return { kind: "", embed: "", link: u };
  };
  const videoHtml = (raw, title, cls, play = true) => {
    const v = videoInfo(raw); if (!v) return "";
    if (!play) return `<div class="video-block video-linkout ${cls || ""}"><a class="btn btn-primary" href="${esc(v.link)}" target="_blank" rel="noopener">▶ ${title ? esc(title) : "Watch the video"}${v.kind ? ` on ${esc(v.kind)}` : ""} ↗</a></div>`;
    const label = title ? String(title) : "Video";
    const open = `<a class="video-open" href="${esc(v.link)}" target="_blank" rel="noopener">Watch${v.kind ? ` on ${esc(v.kind)}` : ""} ↗</a>`;
    if (!v.embed) return `<div class="video-block ${cls || ""}"><a class="btn btn-primary" href="${esc(v.link)}" target="_blank" rel="noopener">▶ Watch the video ↗</a></div>`;
    // the Claude preview copy can't play videos from other sites inside the page, so it shows a poster that opens the video
    if (window.claude && typeof window.claude.use === "function") return `<figure class="video-block ${cls || ""}">
        <a class="video-frame video-poster${v.tall ? " is-tall" : ""}" href="${esc(v.link)}" target="_blank" rel="noopener" aria-label="Play ${esc(label)} on ${esc(v.kind || "the video site")} (opens in a new tab)">
          ${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="video-play" aria-hidden="true">▶</span></a>
        <figcaption>${title ? `<span>${esc(title)}</span>` : ""}${open}</figcaption>
      </figure>`;
    return `<figure class="video-block ${cls || ""}">
        <div class="video-frame${v.tall ? " is-tall" : ""}"><iframe src="${esc(v.embed)}" title="${esc(label)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
        <figcaption>${title ? `<span>${esc(title)}</span>` : ""}${open}</figcaption>
      </figure>`;
  };
  window.CSC_VIDEO_INFO = videoInfo;
  /* Formatted text, written in Admin with the text toolbar:
       **bold**  *italic*  [words](https://link)  plain https:// links
       ## Heading   - list item   1. numbered item   > quote
       a line that is only a video link becomes a player (or a Watch button) */
  const linkTag = (href, label) => {
    const u = safeUrl(href); if (!u || /^(data:|\/_blob\/|assets\/)/i.test(u)) return esc(label);
    const ext = /^https:/i.test(u);
    return `<a href="${esc(u)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${label}${ext ? '<span class="sr-only"> (opens in a new tab)</span>' : ""}</a>`;
  };
  const inline = (raw, noLinks) => {
    const re = noLinks ? /\*\*([^*]+?)\*\*|\*([^*\s][^*]*?)\*/g : /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*]+?)\*\*|\*([^*\s][^*]*?)\*|(https:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;
    let out = "", last = 0, m;
    while ((m = re.exec(raw))) {
      out += esc(raw.slice(last, m.index)); last = re.lastIndex;
      if (noLinks) out += m[1] != null ? `<strong>${esc(m[1])}</strong>` : `<em>${esc(m[2])}</em>`;
      else if (m[1] != null) out += linkTag(m[2], inline(m[1], true));
      else if (m[3] != null) out += `<strong>${inline(m[3], true)}</strong>`;
      else if (m[4] != null) out += `<em>${esc(m[4])}</em>`;
      else out += linkTag(m[5], esc(m[5].replace(/^https:\/\/(www\.)?/, "")));
    }
    return out + esc(raw.slice(last));
  };
  const richText = (text, opts = {}) => String(text || "").replace(/\r/g, "").split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const lines = b.split("\n").map(l => l.trim());
    if (lines.length === 1 && /^https:\/\/\S+$/.test(b) && videoInfo(b) && videoInfo(b).embed) return videoHtml(b, "", "rich-video", opts.play !== false);
    if (/^#{2,3}\s/.test(b) && lines.length === 1) return b.startsWith("###") ? `<h4>${inline(b.replace(/^###\s*/, ""))}</h4>` : `<h3>${inline(b.replace(/^##\s*/, ""))}</h3>`;
    if (lines.every(l => /^[-*•]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.replace(/^[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
    if (lines.every(l => /^\d+[.)]\s+/.test(l))) return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
    if (lines.every(l => /^>\s?/.test(l))) return `<blockquote>${lines.map(l => inline(l.replace(/^>\s?/, ""))).join("<br>")}</blockquote>`;
    return `<p>${lines.map(l => inline(l)).join("<br>")}</p>`;
  }).join("");
  // plain text for cards and search (formatting marks removed)
  const plainText = t => String(t || "").replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*\s][^*]*)\*/g, "$1").replace(/^#{2,3}\s*|^[-*•]\s+|^>\s?/gm, "");
  window.CSC_RICH = richText;
  const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const daysUntil = iso => { const [y, m, d] = String(iso).split("-").map(Number); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, d) - t) / 864e5); };
  const ASSETS = window.CSC_ASSETS || {};
  // photos kept in the site's database on GitHub Pages ("fsimg:…") load a moment later
  const src = u => ASSETS[u] || (/^fsimg:[a-z0-9]{6,40}$/i.test(String(u || "")) ? (window.CSC_IMG ? window.CSC_IMG(u) : "") : safeUrl(u));
  const GALLERY_MAX = 4;   // plus the main photo: 5 photos per story
  const gal = it => ((it && it.gallery) || []).slice(0, GALLERY_MAX);
  const dp = path => ` data-path="${path}"`;
  // A.Y. tag on posts from earlier terms (the academic year runs August to July)
  const ayOf = it => {
    const d = String((it && (it.date || (it.month ? it.month + "-01" : ""))) || ""), m = d.match(/^(\d{4})-(\d{2})/);
    if (!m) return "";
    const y = +m[1], start = +m[2] >= 8 ? y : y - 1;
    return `A.Y. ${start}-${start + 1}`;
  };
  const ayNow = () => {
    const m = String(D.term || "").match(/(\d{4})\D+(\d{4})/);
    if (m) return `A.Y. ${m[1]}-${m[2]}`;
    const t = new Date(); return ayOf({ date: `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-01` });
  };
  const sampleTag = it => { const a = ayOf(it); return a && a !== ayNow() ? `<span class="tag tag-ay" title="Posted by the council of ${a}">${a}</span>` : ""; };

  /* ---------- simple bindings ---------- */
  const renderBinds = () => {
  const binds = {
    term: D.term,
    termComma: D.term ? ", " + D.term : "",
    tagline: D.tagline,
    hashtags: D.hashtags.join("  "),
    mission: D.about.mission,
    vision: D.about.vision,
    ebAbout: D.about.ebAbout || "",
    cbAbout: D.about.cbAbout || "",
    gpoaMotto: D.about.gpoa.motto,
    ustLatin: D.about.ustMotto.latin,
    ustMeaning: `“${D.about.ustMotto.meaning}”`,
    ustSource: D.about.ustMotto.source
  };
  const bindPath = { term: "term", tagline: "tagline", mission: "about.mission", vision: "about.vision", ebAbout: "about.ebAbout", cbAbout: "about.cbAbout",
    gpoaMotto: "about.gpoa.motto", ustLatin: "about.ustMotto.latin", ustSource: "about.ustMotto.source" };
  // Admin → Home page → Look of the site
  { const H = D.home || {}, L = D.look || {}, R = document.documentElement.dataset;
    const get = (k, hk) => L[k] !== undefined && L[k] !== "" ? L[k] : (H[hk || k] || "");
    const put = (k, v) => { if (v) R[k] = v; else delete R[k]; };
    put("look", get("style", "look") === "timeless" ? "timeless" : ""); put("fontHead", get("fontHead")); put("fontBody", get("fontBody"));
    put("textSize", get("textSize") === "larger" ? "larger" : ""); put("motion", get("motion") === "calm" ? "calm" : ""); }
  // the council's own font: used only once it has loaded, so text never disappears
  window.CSC_OWN_FONT = async u => {
    if (!u) return false;
    const F = window.CSC_FIRE;
    const data = /^data:font\//.test(u) ? u : (F && F.fonts ? await F.fonts.get(u).catch(() => "") : "");
    if (!data) return false;
    if (!window.__cscFonts) window.__cscFonts = {};
    if (!window.__cscFonts[u]) { const ff = new FontFace("CSC Own Font", `url(${data})`, { display: "swap" }); window.__cscFonts[u] = ff.load().then(f => { document.fonts.add(f); return true; }).catch(() => false); }
    return window.__cscFonts[u];
  };
  // colors, logo, tab icon, top of the home page, order, menu links, reading and dark mode
  { const L = D.look || {}, R = document.documentElement.dataset, hex = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "";
    const put = (k, v) => { if (v) R[k] = v; else delete R[k]; };
    put("leading", L.lineSpacing === "open" ? "open" : ""); put("align", L.textAlign === "left" ? "left" : "");
    put("dark", L.darkMode === "off" ? "off" : ""); if (L.darkMode === "off" && R.theme === "dark") R.theme = "light";
    put("heroBg", ["plain", "photo"].includes(L.heroBg) ? L.heroBg : "");
    const main = hex(L.mainColor), acc = hex(L.accentColor);
    let st = document.getElementById("csc-look-colors"); if (!st) { st = document.createElement("style"); st.id = "csc-look-colors"; document.head.appendChild(st); }
    const mix = (h, t, w) => { const n = x => parseInt(h.slice(x, x + 2), 16), m = x => Math.round(n(x) + (t - n(x)) * w).toString(16).padStart(2, "0"); return "#" + m(1) + m(3) + m(5); };
    st.textContent = (main ? `:root:not([data-theme="dark"]) { --navy: ${main}; --navy-mid: ${mix(main, 255, .18)}; --blue-deep: ${mix(main, 0, .4)}; }
      :root:not([data-theme="dark"]) .hero-x:not([data-x]) { background: radial-gradient(55% 75% at 92% 8%, ${acc || "#f8bc01"}8c, transparent 72%), linear-gradient(135deg, ${main} 0%, ${mix(main, 255, .1)} 55%, ${mix(main, 255, .2)} 100%); }` : "")
      + (acc ? `:root { --gold: ${acc}; --gold-soft: ${mix(acc, 255, .65)}; }` : "");
    const hp = L.heroBg === "photo" && L.heroPhoto ? src(L.heroPhoto) : "", hx = $(".hero-x");
    if (hx) { if (hp) hx.style.setProperty("--hero-photo", `url("${hp}")`); else hx.style.removeProperty("--hero-photo"); }
    // logo in the header
    const brand = $(".site-header .brand"), crest = brand && brand.querySelector("img.logo");
    if (brand && crest) {
      if (!crest.dataset.crest) crest.dataset.crest = crest.getAttribute("src");
      const gp = (D.about.gpoa || {}).logo ? src(D.about.gpoa.logo) : "", mode = gp ? (L.headerLogo || "") : "";
      crest.src = mode === "gpoa" ? gp : crest.dataset.crest; crest.classList.toggle("is-gpoa", mode === "gpoa");
      let second = brand.querySelector("img.logo-2");
      if (mode === "both") { if (!second) { second = document.createElement("img"); second.className = "logo logo-2"; second.alt = ""; crest.after(second); } second.src = gp; }
      else if (second) second.remove();
    }
    // faded logo behind headings, in the footer and on the home page: the term's GPOA logo when there is one
    { const gp = (D.about.gpoa || {}).logo ? src(D.about.gpoa.logo) : "", use = gp && L.bgLogo !== "crest" && !/^data:image\/gif/.test(gp);
      const rs = document.documentElement.style, hc = $(".hero-x .hero-crest");
      if (hc && !hc.dataset.crest) hc.dataset.crest = hc.getAttribute("src");
      const fg = $("#footer-gpoa"), fgi = $("#footer-gpoa-img");
      if (fg && fgi) { fg.hidden = !use; if (use && fgi.getAttribute("src") !== gp) fgi.src = gp; }
      if (use) {
        R.wm = "gpoa"; rs.setProperty("--wm-img", `url("${gp}")`);
        if (R.wmFor !== gp) { R.wmFor = gp; const im = new Image(); im.onload = () => { if (im.naturalHeight) rs.setProperty("--wm-ratio", String(im.naturalWidth / im.naturalHeight)); }; im.src = gp; }
      } else {
        delete R.wm; delete R.wmFor; rs.removeProperty("--wm-img"); rs.removeProperty("--wm-ratio");
      }
    }
    // the GPOA logo can be a photo kept in the database (fsimg:…): it arrives a moment after the page, so paint it again then.
    // A saved logo that can't load (a removed photo, a link that isn't an image) falls back to the one that comes with the site.
    { const DEF = "assets/gpoa-logo.png";
      const paintGpoa = useDef => {
        const raw = (D.about.gpoa || {}).logo || ""; if (!raw) return;
        let gp = useDef ? src(DEF) : src(raw);
        if (!gp) gp = src(DEF);                       // the photo couldn't be found
        if (!/^(data:|blob:|https?:)/.test(gp)) { try { gp = new URL(gp, location.href).href; } catch (err) {} }
        if (/^data:image\/gif/.test(gp)) return;     // still loading: wait for csc-img
        const rs = document.documentElement.style, ds = document.documentElement.dataset;
        if (L.bgLogo !== "crest") {
          ds.wm = "gpoa"; rs.setProperty("--wm-img", `url("${gp}")`);
          const im = new Image(); im.onload = () => { if (im.naturalHeight) rs.setProperty("--wm-ratio", String(im.naturalWidth / im.naturalHeight)); }; im.src = gp;
          const fg = $("#footer-gpoa"), fgi = $("#footer-gpoa-img"); if (fg && fgi) { if (fgi.getAttribute("src") !== gp) fgi.src = gp; fg.hidden = false; }
        }
        const lg = $("#gpoa-logo"); if (lg) { lg.hidden = false; if (lg.getAttribute("src") !== gp) lg.src = gp; }
        const crest = $(".brand img.logo:not(.logo-2)"), mode = L.headerLogo || "";
        if (crest && mode === "gpoa") { crest.src = gp; crest.classList.add("is-gpoa"); }
        const second = $(".brand img.logo-2"); if (second && mode === "both") second.src = gp;
        if (!useDef && gp !== src(DEF) && !/^data:/.test(gp) && !/assets\/gpoa-logo\.png$/.test(gp)) { const t = new Image(); t.onerror = () => paintGpoa(true); t.src = gp; }
      };
      paintGpoa(false);
      document.addEventListener("csc-img", () => paintGpoa(false));
    }
    // browser tab icon
    const ic = L.tabIcon ? src(L.tabIcon) : "", fav = document.querySelector('link[rel="icon"]');
    if (fav) { if (!fav.dataset.orig) fav.dataset.orig = fav.getAttribute("href"); fav.href = ic || fav.dataset.orig; }
    // home page order (the top and the moving band stay first)
    const home = $('[data-page="home"]');
    if (home) {
      const B = { cover: $("#cover-scrub"), video: $("#home-video"), help: $('[data-sec="homeHelp"]', home), trace: $('[data-sec="homeTrace"]', home), latest: $(".latest-band", home), writings: $("#home-writings-wrap"), listen: $(".listen", home) };
      const keys = Object.keys(B), want = [...new Set([...(L.homeOrder || []).filter(k => keys.includes(k)), ...keys])];
      const anchor = $(".marquee", home) || $(".hero-x", home);
      if (anchor) { let after = anchor; want.forEach(k => { const el = B[k]; if (el && el.parentNode === home) { if (after.nextElementSibling !== el) after.after(el); after = el; } }); }
    }
    // menu order and extra links
    const nav = $("#site-nav");
    if (nav) {
      const first = nav.querySelector('a[data-route="home"]'), stop = nav.querySelector(".lang-menu");
      const pages = [...nav.querySelectorAll("a[data-route]")].filter(a => a !== first);
      const keys = pages.map(a => a.dataset.route), want = [...new Set([...(L.menuOrder || []).filter(k => keys.includes(k)), ...keys])];
      let after = first; want.forEach(k => { const a = pages.find(x => x.dataset.route === k); if (a && after) { if (after.nextElementSibling !== a) after.after(a); after = a; } });
      nav.querySelectorAll("a.nav-extra").forEach(a => a.remove());
      (L.menuLinks || []).slice(0, 3).forEach(l => { if (!l || !/^https:\/\//i.test(l.url || "")) return;
        const a = document.createElement("a"); a.className = "nav-extra"; a.href = l.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = l.label || l.url.replace(/^https:\/\/(www\.)?/i, "").split("/")[0];
        if (stop) stop.before(a); else nav.appendChild(a); });
    }
  }
  { const L = D.look || {}, R = document.documentElement.dataset, wants = R.fontHead === "own" || R.fontBody === "own";
    if (wants) { R.ownFont = "loading"; window.CSC_OWN_FONT(L.ownFont).then(ok => { if (ok) R.ownFont = "ready"; else delete R.ownFont; }); } else delete R.ownFont; }
  $$("[data-bind]").forEach(el => {
    el.textContent = binds[el.dataset.bind] ?? "";
    if (bindPath[el.dataset.bind]) el.dataset.path = bindPath[el.dataset.bind];
  });
  // nothing filled in yet: hide the label and heading instead of showing them bare
  const noMotto = !String(D.about.gpoa.motto || "").trim();
  $$("[data-motto-part]").forEach(el => { el.hidden = noMotto; });
  };
  renderBinds();

  /* ---------- social links ---------- */
  // round icon buttons with each network's own mark (from Simple Icons, CC0), one size and colour;
  // any other network falls back to its first letter
  const I = d => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
  const SOCIAL_ICONS = {
    facebook: I("M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"),
    instagram: I("M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"),
    x: I("M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"),
    threads: I("M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z"),
    tiktok: I("M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"),
    youtube: I("M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z")
  };
  SOCIAL_ICONS.twitter = SOCIAL_ICONS.x;
  const renderSocial = () => {
  $("#social-links").innerHTML = (D.social || []).filter(s => s && s.url).map((s, i) => {
    const key = String(s.name || "").toLowerCase().replace(/[^a-z]/g, "");
    const icon = SOCIAL_ICONS[key] || `<span aria-hidden="true">${esc(String(s.name || "?").slice(0, 1))}</span>`;
    return `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" aria-label="UST CSC on ${esc(s.name)} (${esc(s.handle)})" title="${esc(s.name)} · ${esc(s.handle)}">${icon}</a></li>`;
  }).join("");
  };
  renderSocial();

  // documentation: the full photo album or post on social media
  const DOC_NETS = [[/facebook\.com|fb\.com|fb\.watch/i, "Facebook", "facebook"], [/instagram\.com/i, "Instagram", "instagram"], [/tiktok\.com/i, "TikTok", "tiktok"],
    [/youtube\.com|youtu\.be/i, "YouTube", "youtube"], [/threads\.(net|com)/i, "Threads", "threads"], [/(^|\/\/)(www\.)?(x|twitter)\.com/i, "X", "x"], [/drive\.google\.com|photos\.google\.com|photos\.app\.goo\.gl/i, "Google Drive", ""]];
  const docLinks = it => (Array.isArray(it.docs) ? it.docs : []).map(u => safeUrl(String(u || "").trim())).filter(u => /^https:/i.test(u)).slice(0, 4);
  // "More links": other postings about the same event (Admin → More links)
  const moreLinksHtml = it => {
    const L = (Array.isArray(it.links) ? it.links : []).map(x => ({ label: String((x && x.label) || "").trim(), url: safeUrl(String((x && x.url) || "").trim()) }))
      .filter(x => x.url && (/^https:\/\//i.test(x.url) || /^#/.test(x.url))).slice(0, 8);
    if (!L.length) return "";
    const name = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (err) { const n = document.querySelector(`.site-nav a[href="${u.split("/")[0]}"], .site-footer a[href="${u.split("/")[0]}"]`); return n ? n.textContent.trim() : u.replace(/^#/, ""); } };
    return `<section class="reader-links" aria-label="More links">
      <h3>More About This</h3>
      <ul>${L.map(x => { const ext = /^https:/i.test(x.url); return `<li><a href="${esc(x.url)}"${ext ? ' target="_blank" rel="noopener"' : ""}><span>${esc(x.label || name(x.url))}</span><small>${esc(ext ? name(x.url) : "On this site")} ${ext ? "↗" : "→"}</small></a></li>`; }).join("")}</ul>
    </section>`;
  };
  const docsHtml = it => {
    const links = docLinks(it); if (!links.length) return "";
    return `<section class="reader-docs" aria-label="Documentation">
      <h3>Documentation</h3>
      <p>See the full coverage on the council's pages.</p>
      <div class="reader-docs-links">${links.map(u => {
        const n = DOC_NETS.find(([re]) => re.test(u)) || [null, "the full album", ""];
        const icon = n[2] && SOCIAL_ICONS[n[2]] ? SOCIAL_ICONS[n[2]] : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 7h3l2-2.5h6L17 7h3v12H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7"/></svg>';
        return `<a class="doc-link" href="${esc(u)}" target="_blank" rel="noopener">${icon}<span>See it on ${esc(n[1])}</span><span aria-hidden="true">↗</span></a>`;
      }).join("")}</div>
    </section>`;
  };
  /* ---------- mottos ---------- */
  const renderAbout = () => {
  const pillars = D.about.gpoa.pillars.map((p, i) => `<li${dp(`about.gpoa.pillars.${i}`)}>${esc(p)}</li>`).join("");
  $("#pillars").innerHTML = pillars;
  { const lg = $("#gpoa-logo"), u = D.about.gpoa.logo || "", fs = /^fsimg:/i.test(u);
    if (lg) { lg.hidden = !u; if (u) { lg.src = src(u); if (fs) lg.dataset.fsimg = u; else delete lg.dataset.fsimg; } } }
  if ($("#hero-pillars")) $("#hero-pillars").innerHTML = pillars;
  $("#gpoa-text").innerHTML = D.about.gpoa.paragraphs.map((p, i) => `<p${dp(`about.gpoa.paragraphs.${i}`)}>${esc(p)}</p>`).join("");
  };
  renderAbout();

  /* ---------- contact ---------- */
  /* ---------- Local student councils page (#councils): logo, name, email, Facebook ---------- */
  const lcLabel = n => /council/i.test(n) ? n : n + " Student Council";
  const lcInit = n => n.replace(/^(AMV|UST)\s*-?\s*/i, "").split(/[\s-]+/).filter(w => /^[A-Za-z]/.test(w) && !/^(of|and|the|for|in)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "SC";
  const FB_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z"/></svg>';
  const MAIL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const renderCouncils = () => {
    const grid = $("#lc-grid"); if (!grid) return;
    const q = ($("#lc-find") || {}).value ? $("#lc-find").value.trim().toLowerCase() : "";
    const all = (D.lscDirectory || []).filter(c => c && c.name).slice().sort((a, b) => a.name.localeCompare(b.name));
    const list = q ? all.filter(c => (c.name + " " + (c.email || "")).toLowerCase().includes(q)) : all;
    grid.innerHTML = list.map(c => {
      const lg = c.logo || (D.lscLogos || {})[c.name] || "", img = lg ? src(lg) : "";
      const fb = safeUrl(String(c.facebook || "").trim()), hasFb = /^https:\/\//i.test(fb);
      return `<li class="lc-card">
        <div class="lc-top">${img ? `<img class="lc-logo" src="${esc(img)}" alt=""${/^fsimg:/i.test(lg) ? ` data-fsimg="${esc(lg)}"` : ""} loading="lazy">` : `<span class="lc-logo lc-init" aria-hidden="true">${esc(lcInit(c.name))}</span>`}
          <h2 class="lc-name">${esc(lcLabel(c.name))}</h2></div>
        <div class="lc-links">
          ${c.email ? `<a class="lc-btn" href="mailto:${esc(c.email)}">${MAIL_SVG}<span>${esc(c.email).replace("@", "<wbr>@")}</span></a>
          <button type="button" class="copy" data-email="${esc(c.email)}" aria-label="Copy the ${esc(lcLabel(c.name))} email">Copy</button>` : ""}
          ${hasFb ? `<a class="lc-btn lc-fb" href="${esc(fb)}" target="_blank" rel="noopener">${FB_SVG}<span>Facebook page</span><span aria-hidden="true">↗</span></a>` : ""}
        </div>
      </li>`;
    }).join("");
    $("#lc-empty").hidden = !!list.length || !all.length;
  };
  document.addEventListener("input", e => { if (e.target && e.target.id === "lc-find") renderCouncils(); });
  const renderContact = () => {
  const C = D.contact;
  // blank details stay off the footer
  [["#footer-email", C.main], ["#footer-location", C.location]].forEach(([id, v]) => { const li = $(id) && $(id).closest("li"); if (li) li.hidden = !String(v || "").trim(); });
  $("#contact-lead").innerHTML = `<span${dp("contact.lead")}>${esc(C.lead)}</span> <span${dp("contact.location")}>${esc(C.location)}</span>.`;
  const fe = $("#footer-email");
  fe.textContent = C.main; fe.href = "mailto:" + C.main; fe.dataset.path = "contact.main";
  const fl = $("#footer-location");
  fl.textContent = C.location; fl.dataset.path = "contact.location";
  fl.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.location);
  fl.setAttribute("aria-label", C.location + " (opens Google Maps)");
  fe.setAttribute("aria-label", C.main + " (click to copy)");
  $("#directory").innerHTML = C.offices.map((o, i) => `
    <li class="dir-office-card">
      <h2 class="dir-office"${dp(`contact.offices.${i}.office`)}>${esc(o.office)}</h2>
      <ul class="dir-lines">
        ${o.lines.map((l, j) => `
        <li>
          <span class="dir-label"${dp(`contact.offices.${i}.lines.${j}.label`)}>${esc(l.label)}</span>
          <a class="dir-email" href="mailto:${esc(l.email)}"${dp(`contact.offices.${i}.lines.${j}.email`)}>${esc(l.email).replace("@", "<wbr>@")}</a>
          <button type="button" class="copy" data-email="${esc(l.email)}" aria-label="Copy ${esc(o.office)} ${esc(l.label)} email">Copy</button>
        </li>`).join("")}
      </ul>
    </li>`).join("");
  const lsc = D.lscDirectory || [];
  $("#lsc-list").innerHTML = lsc.map(c => `
    <li><span class="lsc-name">${esc(c.name)}</span>
      <a class="dir-email" href="mailto:${esc(c.email)}">${esc(c.email).replace("@", "<wbr>@")}</a>
      <button type="button" class="copy" data-email="${esc(c.email)}" aria-label="Copy the ${esc(c.name)} student council email">Copy</button></li>`).join("");
  // the full list lives on its own page (#councils); here only when that page is hidden
  const lcOff = (window.CSC_HIDDEN_ROUTES ? window.CSC_HIDDEN_ROUTES() : []).includes("councils");
  ["#lsc-head", "#lsc-list"].forEach(x => { $(x).hidden = !lsc.length || !lcOff; });
  $(".lsc-lead").hidden = !lsc.length || !lcOff;
  $("#lsc-go").hidden = !lsc.length;
  renderCouncils();
  };
  renderContact();
  /* ---------- Student Services boxes ---------- */
  // a small line icon for each box, picked from where it links or what it's called
  const SVC_ICONS = [
    [/^#report$/i, "M6 21V4M6 4.5h11l-2 4 2 4H6"],
    [/grievance|concern|complain/i, "M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6.5a7 7 0 0 1 0 11"],
    [/redtag|red-tag|safety|rights/i, "M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6zM12 9v4M12 16h.01"],
    [/lost|found/i, "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20"],
    [/partner|sponsor/i, "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3 3 0 0 1 0 5.8"],
    [/directory|email|contact/i, "M4 6h16v12H4zM4 7l8 6 8-6"],
    [/download|file|form/i, "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"],
    [/faq|question|answer/i, "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"],
    [/chat|message/i, "M5 5h14v10H9l-4 4z"],
    [/event|calendar/i, "M5 6h14v13H5zM5 10h14M9 4v4M15 4v4"],
    [/update|news|post/i, "M5 5h11v14H6a1 1 0 0 1-1-1zM16 9h3v9a1 1 0 0 1-1 1h-2M8 9h5M8 12.5h5M8 16h3"]];
  const svcIcon = b => {
    const hit = SVC_ICONS.find(([re]) => re.test(String(b.link || "")) || re.test(String(b.title || "")));
    const d = hit ? hit[1] : "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5M12 8h.01";
    return `<span class="card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  };
  const renderServices = () => {
    const boxes = (D.serviceBoxes || []).filter(b => b && b.title);
    $("#svc-grid").innerHTML = boxes.map((b, i) => {
      const u = safeUrl(b.link || ""), ext = /^https:/i.test(u);
      return `<a class="svc-card${b.featured ? " svc-feature" : ""}" href="${esc(u || "#services")}"${ext ? ' target="_blank" rel="noopener"' : ""}>
        ${svcIcon(b)}
        <strong>${esc(b.title)}</strong>
        ${b.text ? `<span>${esc(b.text)}</span>` : ""}
        <span class="svc-go" aria-hidden="true">${ext ? "↗" : "→"}</span>
      </a>`;
    }).join("");
  };
  renderServices();
  /* ---------- Chat with us (Messenger) ---------- */
  const CHAT_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.57.6.94 1.12.71l1.98-.87c.17-.08.36-.09.53-.04.91.25 1.88.38 2.91.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm6 7.46-2.94 4.66c-.47.74-1.47.93-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66c.47-.74 1.47-.93 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63z"/></svg>';
  const renderChat = () => {
    const C = D.chat || {}, u = safeUrl(C.url || ""), on = C.enabled === true && /^https:/i.test(u);
    const label = C.label || "Chat with us";
    const card = $("#chat-card");
    card.hidden = !on;
    card.innerHTML = on ? `<div class="chat-card-text"><strong>Questions? Message the council.</strong><span>${esc(C.hours || "")}</span><small>For grievances, use the Grievance Desk so your details stay private.</small></div>
      <div class="chat-btns"><button type="button" class="btn btn-gold chat-site" data-open-chat><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8.5" cy="9.5" r="1.2" fill="currentColor"/><circle cx="12" cy="9.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.2" fill="currentColor"/></svg><span>Message on this site</span></button>
      <a class="btn btn-primary chat-btn" href="${esc(u)}" target="_blank" rel="noopener">${CHAT_ICON}<span>Chat on Messenger</span></a></div>` : "";
    let fab = $("#chat-fab");
    if (!on || C.floating !== true) { if (fab) fab.remove(); return; }
    if (!fab) { fab = document.createElement("a"); fab.id = "chat-fab"; fab.className = "chat-fab"; fab.target = "_blank"; fab.rel = "noopener"; document.body.appendChild(fab); }
    fab.href = u; fab.title = C.hours || label;
    fab.setAttribute("aria-label", `${label} on Messenger (opens in a new tab)`);
    fab.innerHTML = `${CHAT_ICON}<span>${esc(label)}</span>`;
  };
  renderChat();
  /* ---------- FAQs ---------- */
  const renderFaqs = () => {
  $("#faq-groups").innerHTML = D.faqs.map((g, gi) => `
    <section class="faq-group">
      <h2 class="h-sub"${dp(`faqs.${gi}.group`)}>${esc(g.group)}</h2>
      ${g.items.map((it, ii) => {
        const p = `faqs.${gi}.items.${ii}`;
        const link = it.link && it.link.startsWith("#") ? `<a class="faq-link" href="${esc(it.link)}">${esc(it.linkText || "Learn more")} →</a>` : "";
        return `
        <details class="faq" data-q="${esc((it.q + " " + plainText(it.a)).toLowerCase())}">
          <summary><span${dp(`${p}.q`)}>${esc(it.q)}</span><span class="faq-icon" aria-hidden="true"></span></summary>
          <div class="faq-a rich">${richText(it.a)}${link}</div>
        </details>`;
      }).join("")}
    </section>`).join("");
  };
  renderFaqs();
  $("#faq-search").addEventListener("input", () => {
    const q = $("#faq-search").value.trim().toLowerCase();
    let shown = 0;
    $$(".faq").forEach(f => { const on = !q || f.dataset.q.includes(q); f.hidden = !on; if (on) { shown++; if (q) f.open = true; } else f.open = false; });
    if (!q) $$(".faq").forEach(f => { f.open = false; });
    $$(".faq-group").forEach(g => { g.hidden = !g.querySelector(".faq:not([hidden])"); });
    $("#faq-empty").hidden = shown > 0;
  });

  /* ---------- downloads ---------- */
  const renderDownloads = () => {
  $("#dl-groups").innerHTML = D.downloads.map((g, gi) => `
    <section class="dl-group">
      <h2 class="h-sub"${dp(`downloads.${gi}.group`)}>${esc(g.group)}</h2>
      <ul class="dl-list">
        ${g.items.map((it, ii) => {
          const p = `downloads.${gi}.items.${ii}`;
          const url = it.url || "";
          const internal = url.startsWith("#");
          const safe = internal || /^https:\/\//.test(url) || /^assets\//.test(url);
          const btn = !url || !safe
            ? '<span class="dl-soon">Not available at the moment</span>'
            : internal
              ? `<a class="btn btn-ghost btn-sm" href="${esc(url)}">Open →</a>`
              : `<a class="btn btn-primary btn-sm" href="${esc(url)}" target="_blank" rel="noopener">Download ↓</a>`;
          return `
          <li class="dl-item" data-q="${esc((it.title + " " + it.text + " " + g.group).toLowerCase())}">
            <span class="dl-type"${dp(`${p}.type`)}>${esc(it.type || "File")}</span>
            <span class="dl-body"><strong${dp(`${p}.title`)}>${esc(it.title)}</strong><span${dp(`${p}.text`)}>${esc(it.text)}</span></span>
            ${btn}
          </li>`;
        }).join("")}
      </ul>
    </section>`).join("");
  };
  renderDownloads();
  $("#dl-search").addEventListener("input", () => {
    const q = $("#dl-search").value.trim().toLowerCase();
    let shown = 0;
    $$(".dl-item").forEach(li => { const on = !q || li.dataset.q.includes(q); li.hidden = !on; if (on) shown++; });
    $$(".dl-group").forEach(g => { g.hidden = !g.querySelector(".dl-item:not([hidden])"); });
    $("#dl-empty").hidden = shown > 0;
  });

  /* ---------- partnerships & sponsorships ---------- */
  const renderCalls = () => {
  $("#calls").innerHTML = D.calls.map((k, i) => `
    <article class="partners${i % 2 ? " flip" : ""}" id="call-${esc(k.id)}">
      <div class="partners-copy">
        <p class="eyebrow"${dp(`calls.${i}.tag`)}>${esc(k.tag)}</p>
        <h2${dp(`calls.${i}.title`)}>${esc(k.title)}</h2>
        <p class="lead"${dp(`calls.${i}.pitch`)} data-placeholder="Add a short pitch">${esc(k.pitch || "")}</p>
        <div class="partners-email">
          <a href="mailto:${esc(k.email)}"${dp(`calls.${i}.email`)}>${esc(k.email)}</a>
          <button type="button" class="copy" data-email="${esc(k.email)}" aria-label="Copy ${esc(k.email)}">Copy</button>
        </div>
        <h3 class="h-sub">Contact Persons</h3>
        <ul class="partner-contacts">
          ${k.contacts.map((c, j) => `
          <li>
            <strong${dp(`calls.${i}.contacts.${j}.name`)}>${esc(c.name)}</strong>
            <span class="role"${dp(`calls.${i}.contacts.${j}.role`)}>${esc(c.role)}</span>
            <span class="pc-row">
              <span class="pc-lines">
                <a href="mailto:${esc(c.email)}"${dp(`calls.${i}.contacts.${j}.email`)}>${esc(c.email).replace("@", "<wbr>@")}</a>
                ${c.phone ? `<span class="pc-phone"${dp(`calls.${i}.contacts.${j}.phone`)}>${esc(c.phone)}</span>` : ""}
              </span>
              <button type="button" class="copy" data-email="${esc(c.email)}" aria-label="Copy ${esc(c.name)} email">Copy</button>
            </span>
          </li>`).join("")}
        </ul>
      </div>
      <figure class="partners-art"><img src="${esc(src(k.image))}" alt="${esc(k.imageAlt)}" data-img="calls.${i}.image"></figure>
    </article>`).join("");
  };
  renderCalls();

  /* copy buttons anywhere on the page */
  document.addEventListener("click", async e => {
    const btn = e.target.closest(".copy");
    if (!btn) return;
    try { await navigator.clipboard.writeText(btn.dataset.email); btn.textContent = "Copied"; }
    catch (err) { btn.textContent = "Select it"; }
    setTimeout(() => { btn.textContent = "Copy"; }, 1600);
  });

  /* ---------- posts ---------- */
  // stable web addresses for posts and writing: #updates/<id>, #latest/<id>
  const slugify = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const idsFor = list => {
    const seen = {};
    return list.map(it => {
      let id = slugify(it.id) || slugify(it.title) || "item";
      if (seen[id]) { let n = 2; while (seen[`${id}-${n}`]) n++; id = `${id}-${n}`; }
      seen[id] = true; return id;
    });
  };
  const artImg = (url, alt, cls) => {
    const u = src(url);
    return u ? `<img class="${cls}" src="${esc(u)}" alt="${esc(alt || "")}" loading="lazy" decoding="async">` : "";
  };
  // projects and events (Admin → Projects & events) and announcements (Admin → Announcements)
  // show together on the site, newest first
  let _pa = null, _pb = null, _pc = [];
  const allPosts = () => {
    if (_pa !== D.posts || _pb !== D.announcements) {
      _pa = D.posts; _pb = D.announcements;
      const list = [...(D.posts || []), ...(D.announcements || []).map(x => Object.assign(x, { type: "Announcement" }))].filter(Boolean);
      _pc = list.map((p, i) => [p, i]).sort((x, y) => (y[0].date || "").localeCompare(x[0].date || "") || x[1] - y[1]).map(x => x[0]);
    }
    return _pc;
  };
  // an event, project or campaign whose last day has passed
  const postEnded = p => p && ["Event", "Project", "Campaign"].includes(p.type) && (() => { const d = ISO.test(p.endDate || "") ? p.endDate : p.date; return ISO.test(d || "") && d < todayIso(); })();
  let postIds = idsFor(allPosts());
  /* ---------- "New" marks for students: posts from the last few days that weren't here on their last visit ---------- */
  const NEW_SINCE = (() => {
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), back = n => new Date(Date.now() + 8 * 36e5 - n * 864e5).toISOString().slice(0, 10);
    let since = null;
    try {
      since = sessionStorage.getItem("csc-new-since");
      if (!since) { since = localStorage.getItem("csc-last-visit") || back(3); sessionStorage.setItem("csc-new-since", since); localStorage.setItem("csc-last-visit", today); }
    } catch (err) { since = back(3); }
    const floor = back(7);   // nothing older than a week counts as new
    return since < floor ? floor : since;
  })();
  const isNewPost = p => p && ISO.test(p.date || "") && p.date >= NEW_SINCE && p.date <= new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10) && !postEnded(p);
  // for the bell in the header (notify.js)
  window.CSC_NEW_POSTS = () => allPosts().map((p, k) => [p, k]).filter(([p]) => isNewPost(p))
    .map(([p, k]) => ({ id: "post:" + (postIds[k] || k), title: p.title, sub: `${p.type}${p.date ? " · " + fmtDate(p.date) : ""}`, href: "#updates/" + (postIds[k] || "") }));
  const paintNewDot = () => {
    const n = allPosts().filter(isNewPost).length;
    const tg = $(".nav-toggle"); if (tg) tg.classList.toggle("has-new", n > 0);
    $$('#site-nav a[href="#updates"]').forEach(a => {
      let d = a.querySelector(".nav-new");
      if (n && !d) { a.insertAdjacentHTML("beforeend", `<span class="nav-new" aria-label=" (${n} new)"></span>`); }
      else if (!n && d) d.remove();
    });
  };
  const postCard = p => { const k = allPosts().indexOf(p), id = postIds[k]; const img = artImg(p.image, p.imageAlt || "", "card-photo"); return `
    <article class="card card-link-wrap">
      ${img ? `<div class="card-art card-art-photo">${img}${gal(p).length ? `<span class="card-count">${gal(p).length + 1} photos</span>` : ""}${p.video ? '<span class="card-video" aria-label="Has a video">▶ Video</span>' : ""}</div>` : (p.video ? '<div class="art-frame card-art card-art-video"><span>▶</span><small>Video</small></div>' : "")}
      <div class="card-body">
        <p class="card-meta">${isNewPost(p) ? '<span class="tag tag-new">New</span> ' : ""}<span class="tag">${esc(p.type)}</span> ${sampleTag(p)} ${timeHtml(p)}${docLinks(p).length ? ' <span class="card-docs">Documentation</span>' : ""}</p>
        ${p.campaign && p.type !== "Campaign" ? `<p class="card-camp">Campaign: ${esc(p.campaign)}</p>` : ""}
        <h3><a class="card-link" href="#updates/${esc(id)}"${dp(`posts.${k}.title`)}>${esc(p.title)}</a></h3>
        <p${dp(`posts.${k}.summary`)}>${esc(plainText(p.summary))}</p>
      </div>
    </article>`; };
  /* ---------- long text: trimmed to a few lines with "See more" ---------- */
  const clampMore = root => {
    $$("[data-clamp]", root).forEach(p => {
      if (p.dataset.clampDone) return; p.dataset.clampDone = "1";
      requestAnimationFrame(() => {
        if (p.scrollHeight <= p.clientHeight + 2) return;
        const b = document.createElement("button");
        b.type = "button"; b.className = "see-more"; b.textContent = "See more"; b.setAttribute("aria-expanded", "false");
        b.addEventListener("click", () => { const open = p.classList.toggle("is-open"); b.textContent = open ? "See less" : "See more"; b.setAttribute("aria-expanded", String(open)); });
        p.after(b);
      });
    });
  };
  /* ---------- card lists slide sideways, with "See all" for the full list ---------- */
  const sliderOpen = {};
  const cardSlider = (grid, key) => {
    if (!grid) return;
    let box = grid.parentElement.classList.contains("slider-box") ? grid.parentElement : null;
    if (!box) { box = document.createElement("div"); box.className = "slider-box"; grid.before(box); box.appendChild(grid); }
    $$(".slider-ctl, .slide-side", box).forEach(x => x.remove());
    const n = grid.children.length;
    const open = !!sliderOpen[key];
    grid.classList.toggle("is-slider", n > 1 && !open);
    if (n < 2) return;
    const ctl = document.createElement("div"); ctl.className = "slider-ctl";
    ctl.innerHTML = `<button type="button" class="btn btn-ghost btn-sm slide-all">${open ? "Show as a slider" : `See all (${n})`}</button>`;
    box.appendChild(ctl);
    // the arrows sit on the sides of the cards, halfway down, not under them
    if (!open) [-1, 1].forEach(d => { const a = document.createElement("button"); a.type = "button"; a.className = `slide-arrow slide-side ${d < 0 ? "is-prev" : "is-next"}`;
      a.dataset.dir = d; a.setAttribute("aria-label", d < 0 ? "Previous" : "Next");
      a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      box.appendChild(a); });
    ctl.querySelector(".slide-all").addEventListener("click", () => { sliderOpen[key] = !open; cardSlider(grid, key); if (!open) box.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
    $$(".slide-side", box).forEach(a => a.addEventListener("click", () => grid.scrollBy({ left: Number(a.dataset.dir) * grid.clientWidth * 0.85, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })));
    const sync = () => {
      const more = grid.scrollWidth > grid.clientWidth + 4;
      const mid = grid.offsetTop + grid.offsetHeight / 2;
      $$(".slide-side", box).forEach(a => { const end = Number(a.dataset.dir) < 0 ? grid.scrollLeft < 4 : grid.scrollLeft + grid.clientWidth > grid.scrollWidth - 4;
        a.hidden = !more; a.disabled = end; a.classList.toggle("is-end", end); a.style.top = mid + "px"; });
    };
    if (!grid.dataset.slideWired) { grid.dataset.slideWired = "1"; grid.addEventListener("scroll", () => { const c = grid.parentElement.querySelector(".slider-ctl"); if (c) c.dispatchEvent(new Event("sync")); }, { passive: true });
      addEventListener("resize", () => { const c = grid.parentElement.querySelector(".slider-ctl"); if (c) c.dispatchEvent(new Event("sync")); }, { passive: true }); }
    ctl.addEventListener("sync", sync);
    grid.scrollLeft = 0; requestAnimationFrame(sync); setTimeout(sync, 400);
  };

  const renderLatest = () => {
  postIds = idsFor(allPosts());
  $("#home-stories").innerHTML = D.latest.map((l, i) => { const u = safeUrl(l.url || "") || "#updates", ext = /^https:/i.test(u); return `
    <a class="latest" href="${esc(u)}"${ext ? ' target="_blank" rel="noopener"' : ""}>
      <span class="latest-tag"${dp(`latest.${i}.tag`)}>${esc(l.tag)}</span>
      <strong${dp(`latest.${i}.title`)}>${esc(l.title)}</strong>
      <span class="latest-text"${dp(`latest.${i}.text`)}>${esc(l.text)}</span>
      <span class="latest-go">${esc(l.linkText || (ext ? "Visit the site" : "Learn more"))} ${ext ? "↗" : "→"}</span>
    </a>`; }).join("");
  // upcoming and ongoing events first (soonest first); once an event's last day has passed it moves to Past events (newest first)
  const today = todayIso(), lastDay = p => (ISO.test(p.endDate || "") ? p.endDate : p.date) || "";
  const all = allPosts().filter(p => p.type === "Event");
  const done = p => ISO.test(lastDay(p)) && lastDay(p) < today;
  const events = all.filter(p => !done(p)).sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
  const past = all.filter(done).sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
  $("#events-list").innerHTML = events.map(postCard).join("");
  cardSlider($("#events-list"), "events");
  $("#events-empty").hidden = events.length > 0;
  // finished events are listed in Updates (Events); the link shows only when there are some
  const pl = $(".ev-csc .ev-past-link"); if (pl) pl.hidden = !past.length;
  const pa = $(".ev-past-all"); if (pa) pa.hidden = !(D.promos || []).some(p => p && !p.hidden && p.title && ISO.test(p.date || "") && ((ISO.test(p.showUntil || "") ? p.showUntil : p.date) < today));
  };
  renderLatest();

  // "Coming up": the next event from today on
  const renderUpcoming = () => {
    const el = $("#upcoming"); if (!el) return;
    const t = todayIso();
    const next = allPosts().map((p, k) => [p, k]).filter(([p]) => p && (p.type === "Event" || p.type === "Project" || p.type === "Campaign") && /^\d{4}-\d{2}-\d{2}$/.test(p.date || "") && (endOf(p) || p.date) >= t)
      .sort((a, b) => a[0].date.localeCompare(b[0].date));
    // nothing ahead: say so, and point to the most recent one
    if (!next.length) {
      const recent = allPosts().map((p, k) => [p, k]).filter(([p]) => p && (p.type === "Event" || p.type === "Project" || p.type === "Campaign") && /^\d{4}-\d{2}-\d{2}$/.test(p.date || ""))
        .sort((a, b) => b[0].date.localeCompare(a[0].date))[0];
      el.hidden = false;
      el.innerHTML = `
      <p class="eyebrow">Coming up</p>
      <article class="upcoming-card is-empty">
        <div class="upc-body">
          <h2 class="upc-title">There are no upcoming events or projects at the moment.</h2>
          ${recent ? `<p class="upc-sum">Most recent: <a href="#updates/${esc(postIds[recent[1]])}">${esc(recent[0].title)}</a> <span class="muted">(${esc(fmtRange(recent[0]))})</span></p>` : ""}
        </div>
      </article>`;
      return;
    }
    const past = false, pick = next;
    const [p, k] = pick[0], id = postIds[k], n = daysUntil(p.date);
    const [y, m, d] = p.date.split("-").map(Number);
    const mon = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][m - 1];
    const e = endOf(p), on = e && p.date <= t;   // a multi-day event already under way
    const when = past ? "Recently held" : on ? (e === t ? "Last day today" : "Happening now") : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
    const [, m2, d2] = (e || p.date).split("-").map(Number);
    const dayTxt = e ? `${d}-${d2}` : String(d);
    const monTxt = e && m2 !== m ? `${mon}-${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][m2 - 1]}` : mon;
    const cover = src(p.image);
    el.hidden = false;
    el.innerHTML = `
      <p class="eyebrow">${past ? "Most recent" : "Coming up"}</p>
      <article class="upcoming-card${past ? " is-past" : ""}">
        <div class="upc-date${e ? " is-range" : ""}" aria-hidden="true"><span>${monTxt}</span><strong>${esc(dayTxt)}</strong><small>${y}</small></div>
        <div class="upc-body">
          <p class="upc-when"><span class="upc-pill">${esc(when)}</span><span class="tag">${esc(p.type)}</span>${[p.time, p.venue].filter(Boolean).map(esc).join(" · ")}</p>
          <h2 class="upc-title"><a href="#updates/${esc(id)}"${dp(`posts.${k}.title`)}>${esc(p.title)}</a></h2>
          <p class="upc-sum" data-clamp${dp(`posts.${k}.summary`)}>${esc(plainText(p.summary))}</p>
          <p class="upc-actions">
            <a class="btn btn-primary btn-sm" href="#updates/${esc(id)}">See details</a>
            ${safeUrl(p.ctaUrl) && /^https:/i.test(p.ctaUrl) ? `<a class="btn btn-ghost btn-sm" href="${esc(p.ctaUrl)}" target="_blank" rel="noopener">${esc(p.ctaLabel || "Register")} ↗</a>` : ""}
          </p>
          <p class="sr-only">${esc(fmtRange(p))}</p>
        </div>
        ${cover ? `<div class="upc-art"><img src="${esc(cover)}" alt="${esc(p.imageAlt || "")}" loading="lazy" decoding="async"></div>` : ""}
      </article>
      ${!past && next.length > 1 ? `<p class="upc-more">Also coming up: ${next.slice(1, 4).map(([q, j]) => `<a href="#updates/${esc(postIds[j])}">${esc(q.title)}</a> <span class="muted">(${esc(fmtRange(q))})</span>`).join(", ")}</p>` : ""}`;
    clampMore(el);
  };
  // "In the spotlight": a moving promo slider for posts ticked "Promote in the spotlight"
  // a spotlight: big slides that change every few seconds (Updates and Events each have one)
  const spotCalm = matchMedia("(prefers-reduced-motion: reduce)");
  const spotState = {};
  const spotlightIn = (el, slides, name) => {
    const st = spotState[name] || (spotState[name] = { timer: null, at: 0, paused: false });
    clearInterval(st.timer); st.timer = null;
    if (!el) return;
    if (!slides.length) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; st.at = Math.min(st.at, slides.length - 1);
    el.innerHTML = `
      ${slides.length > 1 && slides[0].from ? `<div class="spot-bars" aria-hidden="true">${slides.map((_, i) => `<span class="spot-bar${i < st.at ? " is-done" : ""}${i === st.at ? " is-on" : ""}"></span>`).join("")}</div>` : ""}
      <div class="spot-track" aria-live="off">
        ${slides.map((x, i) => `
          <article class="spot-slide${i === st.at ? " is-on" : ""}${x.poster && x.img ? " has-poster" : ""}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}" ${i === st.at ? "" : 'aria-hidden="true" inert'}>
            ${x.from && x.img ? `
            <div class="spot-art" aria-hidden="false">
              <img class="spot-glow" src="${esc(x.img)}" alt="" aria-hidden="true" decoding="async">
              ${x.zoom ? `<button type="button" class="spot-zoom" data-photo="${esc(x.img)}" data-cap="${esc(x.title)}" aria-label="See the whole pubmat of ${esc(x.title)}"><img class="spot-poster" src="${esc(x.img)}" alt="${esc(x.alt || x.title)}" decoding="async"><span class="spot-zoom-tag" aria-hidden="true">Tap to see it all</span></button>` : `<img class="spot-poster" src="${esc(x.img)}" alt="${esc(x.alt || x.title)}" decoding="async">`}
            </div>` : `
            ${x.img ? `<img class="spot-bg${x.poster ? " is-blur" : ""}" src="${esc(x.img)}" alt="" decoding="async">` : '<div class="spot-bg spot-bg-plain"></div>'}
            ${x.poster && x.img ? `<img class="spot-poster" src="${esc(x.img)}" alt="${esc(x.alt || x.title)}" decoding="async">` : ""}
            <div class="spot-veil" aria-hidden="true"></div>`}
            ${x.from ? `<p class="spot-from spot-from-top" aria-hidden="true">${x.from.logo ? `<img src="${esc(x.from.logo)}" alt="" decoding="async">` : `<span class="spot-from-i">${esc(x.from.init)}</span>`}<span>${esc(x.from.name)}</span></p>` : ""}
            <div class="spot-copy">
              ${x.kicker ? `<p class="spot-kicker">${x.kicker}</p>` : ""}
              ${x.from ? `<p class="spot-from">${x.from.logo ? `<img src="${esc(x.from.logo)}" alt="" decoding="async">` : `<span class="spot-from-i" aria-hidden="true">${esc(x.from.init)}</span>`}<span><small>From</small>${esc(x.from.name)}</span></p>` : `<p class="spot-tag">${x.tag}</p>`}
              <h2 class="spot-title">${esc(x.title)}</h2>
              ${x.facts ? `<ul class="spot-facts">${x.facts}</ul>` : ""}
              ${x.sum ? `<p class="spot-sum">${esc(x.sum)}</p>` : ""}
              <p class="spot-actions">${x.href ? `<a class="btn btn-gold" href="${esc(x.href)}"${x.ext ? ' target="_blank" rel="noopener"' : ""}>${esc(x.label || "Learn more")}${x.ext ? " ↗" : ""}</a>` : ""}${x.extra || ""}</p>
            </div>
          </article>`).join("")}
      </div>
      ${slides.length > 1 ? `
      <div class="spot-ui">
        <span class="spot-count" aria-hidden="true"><b>${st.at + 1}</b> / ${slides.length}</span>
        <button type="button" class="spot-btn" data-spot="prev" aria-label="Previous">‹</button>
        <div class="spot-dots">${slides.map((_, i) => `<button type="button" class="spot-dot${i === st.at ? " is-on" : ""}" data-spot-go="${i}" aria-label="Show ${i + 1} of ${slides.length}"${i === st.at ? ' aria-current="true"' : ""}></button>`).join("")}</div>
        <button type="button" class="spot-btn" data-spot="next" aria-label="Next">›</button>
        <button type="button" class="spot-btn spot-pause" data-spot="pause" aria-label="${st.paused ? "Play" : "Pause"} the slides">${st.paused ? "▶" : "❚❚"}</button>
      </div>` : ""}`;
    const show = i => {
      const ss = $$(".spot-slide", el), dots = $$(".spot-dot", el); if (!ss.length) return;
      st.at = (i + ss.length) % ss.length;
      ss.forEach((s2, j) => { const on = j === st.at; s2.classList.toggle("is-on", on); if (on) { s2.removeAttribute("aria-hidden"); s2.removeAttribute("inert"); } else { s2.setAttribute("aria-hidden", "true"); s2.setAttribute("inert", ""); } });
      { const c = el.querySelector(".spot-count b"); if (c) c.textContent = st.at + 1; }
      $$(".spot-bar", el).forEach((b2, j) => { b2.classList.toggle("is-done", j < st.at); b2.classList.remove("is-on"); if (j === st.at) { void b2.offsetWidth; b2.classList.add("is-on"); } });
      dots.forEach((d2, j) => { d2.classList.toggle("is-on", j === st.at); if (j === st.at) d2.setAttribute("aria-current", "true"); else d2.removeAttribute("aria-current"); });
    };
    const start = () => {
      clearInterval(st.timer); st.timer = null;
      if (slides.length > 1 && !st.paused && !spotCalm.matches) st.timer = setInterval(() => { if (el.offsetParent !== null) show(st.at + 1); }, 6000);
      el.classList.toggle("is-still", !st.timer);
      const on = el.querySelector(".spot-bar.is-on"); if (on && st.timer) { on.classList.remove("is-on"); void on.offsetWidth; on.classList.add("is-on"); }   // the bar fills in step with the timer
    };
    const story = () => el.classList.contains("is-ev") && matchMedia("(max-width: 760px)").matches;
    el.onclick = e => {
      const btn = e.target.closest("[data-spot],[data-spot-go]");
      // like a story: tap the left side for the previous event, the right side for the next
      if (!btn && story() && slides.length > 1 && !e.target.closest("a, button")) { const r = el.getBoundingClientRect(); show(st.at + (e.clientX - r.left < r.width / 3 ? -1 : 1)); start(); return; }
      if (!btn) return;
      if (btn.dataset.spotGo != null) { show(+btn.dataset.spotGo); start(); return; }
      const act = btn.dataset.spot;
      if (act === "prev") show(st.at - 1); else if (act === "next") show(st.at + 1);
      else if (act === "pause") { st.paused = !st.paused; btn.textContent = st.paused ? "▶" : "❚❚"; btn.setAttribute("aria-label", st.paused ? "Play the slides" : "Pause the slides"); }
      start();
    };
    el.onmouseenter = () => { if (story()) return; clearInterval(st.timer); st.timer = null; el.classList.add("is-still"); };
    el.onmouseleave = start; el.onfocusin = el.onmouseenter; el.onfocusout = start;
    let x0 = null;
    el.ontouchstart = e => { x0 = e.touches[0].clientX; };
    el.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(st.at + (dx < 0 ? 1 : -1)); start(); } x0 = null; };
    if (spotCalm.matches && slides.length > 1) { const pb = el.querySelector(".spot-pause"); if (pb) pb.hidden = true; }
    // each slide takes its colors from its own pubmat: the shade behind the words follows the poster
    if (el.id === "ev-spot") $$(".spot-slide", el).forEach(sl => {
      const im = sl.querySelector(".spot-poster"); if (!im) return;
      const tint = () => { try {
        const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(im, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data;
        let r = 0, gg = 0, bb = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), k = 1 + (mx - mn) / 40; r += d[i] * k; gg += d[i + 1] * k; bb += d[i + 2] * k; w += k; }   // colorful pixels count more
        r /= w; gg /= w; bb /= w;
        // keep it deep enough for white words on top
        const mx = Math.max(r, gg, bb) || 1, f = Math.min(1, 70 / mx);
        const rgb = [r * f, gg * f, bb * f].map(v => Math.round(Math.max(8, v))).join(", ");
        sl.style.setProperty("--spot-rgb", rgb);
      } catch (err) { /* a picture from another site can't be read: keep navy */ } };
      if (im.complete && im.naturalWidth) tint(); else im.addEventListener("load", tint, { once: true });
    });
    // phones: the pubmat fills the space above the words, however many lines they take
    if (el.id === "ev-spot") {
      const fit = () => $$(".spot-slide", el).forEach(sl => { const art = sl.querySelector(".spot-art"), cp = sl.querySelector(".spot-copy");
        if (art && cp) art.style.paddingBottom = ""; });   // phones show the pubmat full-card, like a story
      fit(); requestAnimationFrame(fit);
      if (!el._fitWired) { el._fitWired = true; addEventListener("resize", () => { if (el._fit) el._fit(); }, { passive: true }); }
      el._fit = fit;
    }
    // a logo that doesn't load shows the group's initials instead of a broken picture
    $$(".spot-from img", el).forEach(im => { const swap = () => { const sl = im.closest(".spot-slide"), i = sl ? $$(".spot-slide", el).indexOf(sl) : -1, x = slides[i];
      const sp = document.createElement("span"); sp.className = "spot-from-i"; sp.setAttribute("aria-hidden", "true"); sp.textContent = (x && x.from && x.from.init) || "★"; im.replaceWith(sp); };
      if (im.complete && !im.naturalWidth) swap(); else im.addEventListener("error", swap, { once: true }); });
    start();
  };
  const renderSpotlight = () => {
    const every = allPosts().map((p, k) => [p, k]).filter(([p]) => p && p.title && !postEnded(p));
    let items = every.filter(([p]) => p.featured);
    if (items.length && items.length < 5) items = [...items, ...every.filter(([p]) => !p.featured && src(p.image))
      .sort((a, b) => String(b[0].date || "").localeCompare(String(a[0].date || "")))].slice(0, 5);
    spotlightIn($("#spotlight"), items.map(([p, k]) => ({
      img: src(p.image), title: p.title, sum: plainText(p.promo || p.summary), href: "#updates/" + postIds[k], label: p.video ? "Watch and read more" : "Learn more",
      tag: `<span>${esc(p.type)}</span>${p.date ? ` · ${esc(fmtRange(p))}` : ""}${p.video ? " · ▶ Video" : ""}`,
      extra: safeUrl(p.ctaUrl) && /^https:/i.test(p.ctaUrl) ? `<a class="btn btn-ghost-light" href="${esc(p.ctaUrl)}" target="_blank" rel="noopener">${esc(p.ctaLabel || "Register")} ↗</a>` : ""
    })), "updates");
  };
  /* ---------- Promoted events: a strip of event pubmats that moves sideways on its own ---------- */
  let promoRaf = 0, promoPos = 0, promoHold = 0, promoPaused = false, promoLast = 0, promoFilter = "All";
  const ORGS = "Student Organizations";
  // a council's logo for its button in the line-up (Admin → Local student councils)
  const logoRaw = name => { const c = (D.lscDirectory || []).find(x => x && x.name === name); return (c && c.logo) || (D.lscLogos || {})[name] || ""; };
  const logoOf = name => { const u = logoRaw(name); return u ? src(u) : ""; };
  // a registered organization's logo, from Admin → Councils & organizations → Student organizations (matched by name)
  const orgLogoOf = name => { const n = String(name || "").trim().toLowerCase(); const o = n && (D.orgDir || []).find(x => x && String(x.name || "").trim().toLowerCase() === n); return o && o.logo ? src(o.logo) : ""; };
  // a council's promo goes under its own button; every organization shares one
  const promoGroup = p => { const by = String(p.by || ""); if (by === "org") return ORGS; return (D.lscDirectory || []).some(c => c && c.name === by) ? by : by ? ORGS : ""; };
  // a council's name as shown on its events: "College of Architecture" reads "College of Architecture Student Council"
  const lscLabel = name => !name || /council/i.test(name) ? name : name + " Student Council";
  const promoStop = () => { cancelAnimationFrame(promoRaf); promoRaf = 0; };
  // "Want your event featured?": councils sign in; organizations use the form OPRO sets in Admin
  // "How the Events spotlight works": one notice for councils and organizations, worded from the Admin settings
  const renderSpotHow = () => {
    const cfg = D.promoAsk || {}, size = Math.min(10, Math.max(3, parseInt(cfg.spotSize, 10) || 5));
    const every = { day: "every day", "3days": "every 3 days", week: "every week" }[cfg.spotEvery] || "every day";
    const html = `<ul>
        <li><strong>What it is:</strong> the big slides at the top of the Events page.</li>
        <li><strong>Councils and organizations:</strong> tick “Also ask for a spot in the Events spotlight” when you send your event.</li>
        <li><strong>Approval:</strong> the CSC reviews each request. Your event can still be posted without a spot.</li>
        <li><strong>Taking turns:</strong> ${size} events show at a time. If more are approved, a new batch of ${size} shows ${every}.</li>
        <li><strong>How long:</strong> until your event's last day.</li>
      </ul>`;
    $$("[data-spot-how] .spot-how-body").forEach(b => { b.innerHTML = html; });
  };
  const renderPromoAsk = () => {
    renderSpotHow();
    // student organizations sign in on Promote Your Event with their registered email, like councils
  };
  // the logo buttons slide sideways; arrows show when there are more than fit
  const wireSlide = el => {
    const bar = el.querySelector(".promo-filters"); if (!bar) return;
    const arrows = el.querySelectorAll(".promo-slide");
    const sync = () => {
      const more = bar.scrollWidth > bar.clientWidth + 4, atStart = bar.scrollLeft < 4, atEnd = bar.scrollLeft + bar.clientWidth > bar.scrollWidth - 4;
      arrows[0].hidden = !more || atStart; arrows[1].hidden = !more || atEnd;
      bar.classList.toggle("fade-l", more && !atStart); bar.classList.toggle("fade-r", more && !atEnd);
    };
    arrows.forEach(a => a.addEventListener("click", () => { bar.scrollBy({ left: Number(a.dataset.slide) * bar.clientWidth * 0.8, behavior: spotCalm.matches ? "auto" : "smooth" }); }));
    bar.addEventListener("scroll", sync, { passive: true });
    const on = bar.querySelector(".is-active"); if (on && on.offsetLeft > bar.clientWidth) bar.scrollLeft = on.offsetLeft - 40;
    requestAnimationFrame(sync); setTimeout(sync, 400);
  };
  // everything in Events around campus: live promos and the CSC's own upcoming events, by date
  const lineup = () => {
    const t = todayIso();
    const promoLive = (D.promos || []).filter(p => p && p.title && !p.hidden && src(p.image) && (!ISO.test(p.showUntil || "") || p.showUntil >= t));
    // the CSC's own upcoming and ongoing events join the line-up too
    const cscEv = allPosts().map((p, k) => [p, k]).filter(([p]) => p && p.type === "Event" && p.title
        && ISO.test(p.date || "") && ((ISO.test(p.endDate || "") ? p.endDate : p.date) >= t))
      .sort((a, b) => a[0].date.localeCompare(b[0].date))
      .map(([p, k]) => ({ title: p.title, image: p.image, imageAlt: p.imageAlt || p.title, when: [fmtRange(p), p.time, p.venue].filter(Boolean).join(" · "),
        text: plainText(p.summary || ""), link: "#updates/" + postIds[k], ctaLabel: "Learn more", by: "", cscPost: true, date: p.date,
        spotlight: !!p.featured, spotLine: plainText(p.promo || "") }));
    return [...promoLive, ...cscEv].sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
  };
  // the Events spotlight: promos and CSC events marked for it; with none marked, the next few events
  /* the Events spotlight routine: events marked for the spotlight take turns in batches (5 by default, a new batch each day);
     the slides are filled up to the batch size with the next upcoming events */
  const SPOT_EVERY = { day: 1, "3days": 3, week: 7 };
  const spotPlan = (live = lineup()) => {
    const cfg = D.promoAsk || {}, size = Math.min(10, Math.max(3, parseInt(cfg.spotSize, 10) || 5)), days = SPOT_EVERY[cfg.spotEvery] || 1;
    const marked = live.filter(p => p.spotlight);
    const batches = []; for (let i = 0; i < marked.length; i += size) batches.push(marked.slice(i, i + size));
    const dayNo = Math.floor(Date.now() / 864e5 + 8 / 24);   // days in Manila time
    const period = Math.floor(dayNo / days), at = batches.length ? period % batches.length : 0;
    const nextMs = ((period + 1) * days - 8 / 24) * 864e5;
    const now = batches[at] || [];
    const rest = [...marked.filter(p => !now.includes(p)), ...live.filter(p => !p.spotlight && src(p.image))];
    // fill: upcoming unmarked events first, then marked ones waiting for their batch
    const fill = [...live.filter(p => !p.spotlight && src(p.image)), ...marked.filter(p => !now.includes(p))];
    const slides = [...now, ...fill.filter((p, i, a) => a.indexOf(p) === i)].slice(0, Math.max(size, now.length));
    return { size, days, batches, at, next: batches.length > 1 ? new Date(nextMs) : null, slides, rest };
  };
  window.CSC_SPOT_PLAN = () => { const pl = spotPlan(); return { size: pl.size, days: pl.days, at: pl.at, next: pl.next,
    batches: pl.batches.map(b => b.map(p => ({ title: p.title, who: promoGroup(p) === ORGS ? (p.org || "Student organization") : lscLabel(promoGroup(p)) || "UST CSC", date: p.date || "" }))) }; };
  const renderEvSpot = live => {
    const el = $("#ev-spot"); if (!el) return;
    const pick = spotPlan(live).slides;
    el.classList.add("is-ev");
    spotlightIn(el, pick.map(p => {
      const g = promoGroup(p), who = g === ORGS ? (p.org || "Student organization") : lscLabel(g) || "UST Central Student Council";
      const pu = safeUrl(String(p.postUrl || "").trim()), u = safeUrl(String(p.link || "").trim()) || pu, ext = /^https:/i.test(u), go = u && u !== "#";
      const hasPost = /^https:/i.test(pu) && pu !== u;
      const lg = g === ORGS ? orgLogoOf(p.org) : g ? logoOf(g) : (($(".logo") && $(".logo").getAttribute("src")) || src("assets/csc-logo.png"));
      const init = who.replace(/^(UST|The)\s+/i, "").split(/[\s-]+/).filter(w => /^[A-Za-z]/.test(w) && !/^(of|and|the|for)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "★";
      const when = p.when || (p.date && ISO.test(p.date) ? fmtDate(p.date) : "");
      const ICO = { cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' };
      const kind = p.cscPost || !g ? "CSC event" : g === ORGS ? "Student organization event" : "Local student council event";
      const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
      const facts = [when ? `<li>${ICO.cal}<span>${esc(when)}</span></li>` : "", p.venue && !String(when).includes(p.venue) ? `<li>${PIN}<span>${esc(p.venue)}</span></li>` : ""].join("");
      const sumTxt = plainText(p.spotLine || p.text || "");
      return { from: { name: who, logo: lg, init }, facts, kicker: `<span class="spot-kicker-dot" aria-hidden="true"></span>${esc(kind)}`, zoom: true,
        img: src(p.image), poster: true, alt: p.imageAlt || "", title: p.title, sum: sumTxt, href: go ? u : "", ext, label: p.ctaLabel || (ext ? "Register" : "Learn more"),
        extra: (hasPost ? `<a class="btn btn-ghost-light" href="${esc(pu)}" target="_blank" rel="noopener">Official post ↗</a>` : "")
          + `<button type="button" class="btn btn-ghost-light spot-see" data-photo="${esc(src(p.image))}" data-cap="${esc(p.title)}">See the pubmat</button>`,
        tag: `<span>${esc(who)}</span>${p.when ? ` · ${esc(p.when)}` : p.date && ISO.test(p.date) ? ` · ${esc(fmtDate(p.date))}` : ""}` };
    }), "events");
  };
  const renderPromos = () => {
    renderPromoAsk();
    const el = $("#promos"); if (!el) return;
    promoStop();
    const t = todayIso();
    const live = lineup();
    renderEvSpot(live);
    // the line-up: All, then each council with events, then student organizations together
    const councils = [...new Set(live.map(promoGroup).filter(g => g && g !== ORGS))].sort((a, b) => a.localeCompare(b));
    const groups = ["All", ...councils, ...(live.some(p => promoGroup(p) === ORGS) ? [ORGS] : [])];
    if (!groups.includes(promoFilter)) promoFilter = "All";
    const items = promoFilter === "All" ? live : live.filter(p => promoGroup(p) === promoFilter);
    // a council with a logo shows its logo; All and Student organizations stay as words
    const chipLabel = g => (() => { const lg = g !== "All" && g !== ORGS ? logoOf(g) : ""; return lg ? `<span class="chip-tile"><img class="chip-logo" src="${esc(lg)}" alt="${esc(g)}"${/^fsimg:/i.test(logoRaw(g)) ? ` data-fsimg="${esc(logoRaw(g))}"` : ""}></span>` : esc(g); })();
    const chipBar = `<div class="promo-filterbar">
        <button type="button" class="promo-slide" data-slide="-1" aria-label="Scroll the buttons left" hidden>‹</button>
        <div class="filters promo-filters" role="group" aria-label="Filter promoted events">${groups.map(g => `<button type="button" class="chip${g === promoFilter ? " is-active" : ""}" aria-pressed="${g === promoFilter}" data-promo-filter="${esc(g)}"${g !== "All" && g !== ORGS ? ` title="${esc(g)}"` : ""}>${chipLabel(g)}</button>`).join("")}</div>
        <button type="button" class="promo-slide" data-slide="1" aria-label="Scroll the buttons right" hidden>›</button>
      </div>`;
    if (!live.length) { el.innerHTML = chipBar + '<p class="empty">There are no promoted events at the moment.</p>'; wireSlide(el); return; }
    const card = (p, copy) => {
      const u = safeUrl(String(p.link || "").trim()) || safeUrl(String(p.postUrl || "").trim()), ext = /^https:/i.test(u), go = u && u !== "#";
      return `<article class="promo-card"${copy ? ' aria-hidden="true"' : ""}>
        ${src(p.image) ? `<img src="${esc(src(p.image))}" alt="${copy ? "" : esc(p.imageAlt || p.title)}" loading="lazy" decoding="async">`
          : `<div class="promo-noimg" aria-hidden="true"><img src="${esc(($(".logo") && $(".logo").getAttribute("src")) || "assets/csc-logo.png")}" alt=""></div>`}
        <div class="promo-copy">
          ${(() => { const g = promoGroup(p), name = g === ORGS ? (p.org || "Student organization") : lscLabel(g) || (p.cscPost ? "UST Central Student Council" : ""), lg = g === ORGS ? orgLogoOf(p.org) : g ? logoOf(g) : "";
            return name ? `<p class="promo-by">${lg ? `<img class="promo-by-logo" src="${esc(lg)}" alt="" loading="lazy">` : ""}${esc(name)}</p>` : ""; })()}
          <h3>${esc(p.title)}</h3>
          ${p.when ? `<p class="promo-when">${esc(p.when)}</p>` : ""}
          ${p.text ? `<p class="promo-text">${esc(p.text)}</p>` : ""}
          ${go ? `<a class="btn btn-gold btn-sm" href="${esc(u)}"${ext ? ' target="_blank" rel="noopener"' : ""}${copy ? ' tabindex="-1"' : ""}>${esc(p.ctaLabel || (ext ? "Register" : "Learn more"))} ${ext ? "↗" : "→"}</a>` : ""}
          ${(() => { const pu = safeUrl(String(p.postUrl || "").trim()); return /^https:/i.test(pu) && pu !== u ? `<a class="promo-post" href="${esc(pu)}" target="_blank" rel="noopener"${copy ? ' tabindex="-1"' : ""}>Official post ↗</a>` : ""; })()}
        </div>
      </article>`;
    };
    el.innerHTML = `
      ${chipBar}
      <div class="promo-head"><p class="eyebrow">Promoted events</p>
        <button type="button" class="promo-pause" aria-label="${promoPaused ? "Play" : "Pause"} the moving strip">${promoPaused ? "▶" : "❚❚"}</button></div>
      <div class="promo-viewport" tabindex="0" aria-label="Promoted events, scroll sideways"><div class="promo-row">${items.map(p => card(p)).join("")}</div></div>`;
    const vp = el.querySelector(".promo-viewport"), row = el.querySelector(".promo-row"), pb = el.querySelector(".promo-pause");
    el.querySelectorAll("[data-promo-filter]").forEach(b => b.addEventListener("click", () => { promoFilter = b.dataset.promoFilter; renderPromos(); }));
    wireSlide(el);
    // moves only when the posters are wider than the screen; a second copy makes the loop seamless
    const setup = () => {
      promoStop();
      $$(".promo-card[aria-hidden]", row).forEach(c => c.remove());
      const moving = !spotCalm.matches && (items.length > 1 || row.scrollWidth > vp.clientWidth + 8);
      el.classList.toggle("is-moving", moving); pb.hidden = !moving;
      if (!moving) return;
      // one set's width (gap included), then enough copies to always fill the screen
      const gap = parseFloat(getComputedStyle(row).columnGap) || 16;
      const setW = row.scrollWidth + gap;
      const copies = Math.max(1, Math.ceil(vp.clientWidth / setW));
      row.insertAdjacentHTML("beforeend", Array(copies).fill(items.map(p => card(p, true)).join("")).join(""));
      promoPos = vp.scrollLeft % setW; promoLast = 0;
      const step = now => {
        promoRaf = requestAnimationFrame(step);
        const dt = promoLast ? Math.min(64, now - promoLast) : 16; promoLast = now;
        if (promoPaused || now < promoHold || el.offsetParent === null) { promoPos = vp.scrollLeft; return; }
        promoPos += dt * 0.035;   // about 35 px a second
        if (promoPos >= setW) promoPos -= setW;
        vp.scrollLeft = promoPos;
      };
      promoRaf = requestAnimationFrame(step);
    };
    const hold = ms => { promoHold = performance.now() + ms; };
    vp.addEventListener("pointerenter", () => hold(1e9));
    vp.addEventListener("pointerleave", () => hold(600));
    vp.addEventListener("touchstart", () => hold(1e9), { passive: true });
    vp.addEventListener("touchend", () => hold(2500), { passive: true });
    vp.addEventListener("wheel", () => hold(2500), { passive: true });
    vp.addEventListener("focusin", () => hold(1e9));
    vp.addEventListener("focusout", () => hold(600));
    pb.addEventListener("click", () => {
      promoPaused = !promoPaused;
      pb.textContent = promoPaused ? "▶" : "❚❚"; pb.setAttribute("aria-label", (promoPaused ? "Play" : "Pause") + " the moving strip");
    });
    const imgs = $$("img", row); let left = imgs.length;
    imgs.forEach(im => { if (im.complete) left--; else im.addEventListener("load", () => { if (--left === 0) setup(); }, { once: true }); });
    setup();
  };
  let promoResize = 0;
  addEventListener("resize", () => { clearTimeout(promoResize); promoResize = setTimeout(renderPromos, 250); });
  // the strip lives on the Events page: measure it again each time that page opens
  addEventListener("hashchange", () => { if (location.hash.replace("#", "").split("/")[0] === "events") setTimeout(renderPromos, 60); });
  const renderNews = filter => {
    postIds = idsFor(allPosts());
    renderUpcoming(); renderSpotlight(); renderPromos();

    // Advisories is its own repository, shown only under the Advisories filter
    const advOnly = filter === "Advisories";
    // finished events move to Past events below the list
    const today = todayIso(), lastDay = p => (ISO.test(p.endDate || "") ? p.endDate : p.date) || "";
    // events, projects and campaigns whose last day has passed
    const DATED = ["Event", "Project", "Campaign"];
    const ended = p => DATED.includes(p.type) && ISO.test(lastDay(p)) && lastDay(p) < today;
    const list = advOnly ? [] : allPosts().filter(p => (filter === "All" || p.type === filter) && !ended(p));
    const past = advOnly || !(filter === "All" || DATED.includes(filter)) ? [] : allPosts().filter(p => ended(p) && (filter === "All" || p.type === filter)).sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
    $("#past-news-h").textContent = { Event: "Past Events", Project: "Past projects", Campaign: "Past Campaigns" }[filter] || "Past events, projects and campaigns";
    $("#past-list").innerHTML = past.map(postCard).join("");
    $("#past-news").hidden = !past.length;
    cardSlider($("#past-list"), "past-news");
    $("#all-news").innerHTML = list.map(postCard).join("");
    $("#all-news").hidden = advOnly;
    cardSlider($("#all-news"), "news-" + filter);
    { const box = $("#all-news").parentElement; if (box.classList.contains("slider-box")) box.hidden = advOnly; }
    paintNewDot();
    const NOUN = { All: "posts", Project: "projects", Campaign: "campaigns", Event: "events", Announcement: "announcements" };
    $("#news-empty").textContent = filter === "Event" ? "There are no upcoming events at the moment." : filter === "Project" ? "There are no current projects at the moment." : filter === "Campaign" ? "There are no current campaigns at the moment." : `There are no ${NOUN[filter] || "posts"} at the moment.`;
    $("#news-empty").hidden = advOnly || list.length > 0;
    const adv = $("#advisories");
    if (adv && $("#post-reader").hidden) { adv.hidden = !advOnly; adv.classList.add("is-alone"); }
  };
  const newsChips = $$('.filters[aria-label="Filter posts"] .chip');
  newsChips.forEach(b => b.setAttribute("aria-pressed", String(b.classList.contains("is-active"))));
  newsChips.forEach(btn => btn.addEventListener("click", () => {
    newsChips.forEach(b => { const on = b === btn; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on)); });
    newsFilter = btn.dataset.filter; renderNews(newsFilter);
  }));
  let newsFilter = "All";
  renderNews("All");

  /* ---------- people ---------- */
  const photoEl = (p, cls, path) => p.photo
    ? `<img src="${esc(src(p.photo))}" alt="${esc(p.name)}, ${esc(p.role)}" class="${cls}" decoding="async"${path ? ` data-img="${path}.photo"` : ""}>`
    : `<span class="${cls} photo-empty" aria-hidden="true"${path ? ` data-img="${path}.photo"` : ""}>${esc(initials(p.name))}</span>`;
  const personCard = (p, i, key) => {
    const base = `${key}.${i}`;
    const caption = `
        <span class="role"${dp(`${base}.role`)}>${esc(p.role)}</span>${p.oic ? '<span class="oic-tag">Officer-in-Charge</span>' : ""}
        <strong${dp(`${base}.name`)}>${esc(p.name)}</strong>`;
    const also = p.oic && p.oicOther && String(p.otherRole || "").trim() ? `<span class="person-note">Also the <span${dp(`${base}.otherRole`)}>${esc(p.otherRole)}</span></span>` : "";
    if (!p.office) {
      const note = p.note ? `<span class="person-note"${dp(`${base}.note`)}>${esc(p.note)}</span>` : "";
      return `<figure class="person">${photoEl(p, "photo", base)}<figcaption>${caption}${also}${note}</figcaption></figure>`;
    }
    const dir = p.directory || { coordinators: [], committees: [] };
    const n = dir.coordinators.length + dir.committees.reduce((s, c) => s + c.members.length, 0);
    return `
    <button type="button" class="person person-link" data-officer="${i}" aria-haspopup="dialog">
      ${photoEl(p, "photo", base)}
      <span class="figcap">${caption}
        ${also}
        ${p.note ? `<span class="person-note"${dp(`${base}.note`)}>${esc(p.note)}</span>` : ""}
        <span class="team-cta">${n ? `View office (${n})` : "View office"} <span aria-hidden="true">→</span></span>
      </span>
    </button>`;
  };
  // the Executive Board sits in two rows: the first three officers, then the rest
  // entries ticked "Hide this position" in Admin stay out; the original index keeps edit paths right
  const people = (id, key) => {
    const el = $(id); if (!el) return;
    const shown = (D[key] || []).map((p, i) => [p, i]).filter(([p]) => p && !p.hidden);
    el.innerHTML = shown.map(([p, i], n) => personCard(p, i, key) + (key === "officers" && n === 2 && shown.length > 3 ? '<span class="people-break" aria-hidden="true"></span>' : "")).join("");
  };
  const renderCouncilPhoto = () => {
    const u = src(D.councilPhoto || ""), img = $("#council-photo");
    $("#council-head").classList.toggle("has-photo", !!u);
    img.hidden = !u;
    if (u) { img.src = u; img.alt = D.councilPhotoAlt || ""; img.dataset.img = "councilPhoto"; } else img.removeAttribute("src");
    const fill = $("#council-photo-fill"); if (fill) fill.style.backgroundImage = u ? `url("${u.replace(/"/g, "%22")}")` : "";
  };
  const renderPeople = () => {
    renderCouncilPhoto();
    people("#adviser", "adviser");
    people("#officers", "officers");
    people("#central-board", "centralBoard");
    renderPast();
  };
  /* past councils (archived by Admin → Start a new term) */
  // the term's GPOA results, kept as lines: Status | Pillar | Project
  const pastGpoa = c => {
    const items = (Array.isArray(c.gpoaItems) ? c.gpoaItems : []).map(l => String(l || "").split("|").map(x => x.trim())).filter(x => x.length && x[x.length - 1])
      .map(x => { const st = x[0] || "Planned", m = st.match(/^ongoing\s*(\d+)/i); return { st: /^done/i.test(st) ? "Done" : /^ongoing/i.test(st) ? "Ongoing" : /^not/i.test(st) ? "Not pursued" : "Planned", p: /^done/i.test(st) ? 100 : m ? Math.min(99, +m[1]) : /^ongoing/i.test(st) ? 50 : 0, pillar: x.length > 2 ? x[1] : "", title: x[x.length - 1] }; });
    if (!items.length) return "";
    const live = items.filter(i => i.st !== "Not pursued"), pct = live.length ? Math.round(live.reduce((t, i) => t + i.p, 0) / live.length) : 0;
    return `<div class="past-gpoa"><h3 class="h-sub">GPOA results: ${pct}% done</h3><p class="muted">${items.filter(i => i.st === "Done").length} of ${live.length} done</p>
      <details class="past-gp-more"><summary>See the GPOA items (${items.length})</summary><ul class="past-gp">${items.map(i => `<li class="is-${slugify(i.st)}"><span class="gp-st">${esc(i.st === "Ongoing" ? `Ongoing ${i.p}%` : i.st)}</span><strong>${esc(i.title)}</strong>${i.pillar ? `<small class="muted">${esc(i.pillar)}</small>` : ""}</li>`).join("")}</ul></details></div>`;
  };
  const renderPast = () => {
    const list = (D.pastCouncils || []).filter(c => c && c.term);
    $("#past-wrap").hidden = !list.length;
    const rows = arr => (arr || []).filter(p => p && (p.name || p.role)).map(p => `<li><span class="role">${esc(p.role || "")}</span><strong>${esc(p.name || "")}</strong></li>`).join("");
    $("#past-councils").innerHTML = list.map(c => `
      <details class="past">
        <summary><strong>${esc(c.term)}</strong>${c.motto ? `<span class="muted">${esc(c.motto)}</span>` : ""}<span class="past-more" aria-hidden="true"><span class="pm-open">See more</span><span class="pm-close">See less</span></span></summary>
        <div class="past-body">
          ${(c.adviser || []).length ? `<div><h3 class="h-sub">Adviser</h3><ul class="past-people">${rows(c.adviser)}</ul></div>` : ""}
          ${(c.officers || []).length ? `<div><h3 class="h-sub">Executive Board</h3><ul class="past-people">${rows(c.officers)}</ul></div>` : ""}
          ${(c.centralBoard || []).length ? `<div><h3 class="h-sub">Central Board</h3><ul class="past-people">${rows(c.centralBoard)}</ul></div>` : ""}
          ${pastGpoa(c)}
        </div>
      </details>`).join("");
  };
  renderPeople();

  /* ---------- office team panel ---------- */
  const overlay = $("#team-overlay");
  let lastFocus = null;
  const personRow = (name, role, path, rolePath) => `
        <li class="dir-person${role === "Director" ? " is-director" : ""}" data-name="${esc(name.toLowerCase())}">
          <span class="dir-avatar" aria-hidden="true">${esc(initials(name))}</span>
          <span class="dir-who"><strong${dp(path)}>${esc(name)}</strong>${role ? `<span class="role"${rolePath ? dp(rolePath) : ""}>${esc(role)}</span>` : ""}</span>
        </li>`;
  const officeBlock = (o, i, withHead) => {
    const dir = o.directory || { coordinators: [], committees: [] };
    const base = `officers.${i}.directory`;
    return `
      <section class="dir-office-block" data-office="${i}">
        ${withHead ? `<h3 class="dir-office-title">${esc(o.office)} <span class="muted">· ${esc(o.name)}</span></h3>` : ""}
        ${dir.coordinators.length ? `
        <h4 class="dir-group">Coordinators</h4>
        <ul class="dir-people">${dir.coordinators.map((c, j) => personRow(c, "Coordinator", `${base}.coordinators.${j}`)).join("")}</ul>` : ""}
        ${dir.committees.map((c, k) => `
        <h4 class="dir-group"${dp(`${base}.committees.${k}.name`)}>${esc(c.name)}</h4>
        <ul class="dir-people">${c.members.length ? c.members.map((p, j) => personRow(p.name, p.role, `${base}.committees.${k}.members.${j}.name`, `${base}.committees.${k}.members.${j}.role`)).join("") : '<li class="dir-none">No director listed</li>'}</ul>`).join("")}
      </section>`;
  };
  // a board block for the full directory: the Executive Board, Central Board or adviser themselves
  const roleText = p => (p.role || "") + (p.oic ? " (OIC)" + (p.oicOther && p.otherRole ? ` · also ${p.otherRole}` : "") : "");
  const boardBlock = (title, key) => {
    const rows = (D[key] || []).map((p, i) => [p, i]).filter(([p]) => p && !p.hidden && p.name);
    if (!rows.length) return "";
    return `
      <section class="dir-office-block dir-board" data-board="${key}">
        <h3 class="dir-office-title">${esc(title)}</h3>
        <ul class="dir-people">${rows.map(([p, i]) => personRow(p.name, roleText(p) + (key !== "officers" && p.note ? ` · ${p.note}` : ""), `${key}.${i}.name`)).join("")}</ul>
      </section>`;
  };
  const filterDir = () => {
    const q = $("#team-search").value.trim().toLowerCase();
    let shown = 0;
    $$("#team-list .dir-person").forEach(li => { const on = !q || li.dataset.name.includes(q); li.hidden = !on; if (on) shown++; });
    $$("#team-list .dir-people").forEach(ul => {
      const any = !q || ul.querySelector(".dir-person:not([hidden])");
      ul.hidden = !any; if (ul.previousElementSibling) ul.previousElementSibling.hidden = !any;
    });
    $$("#team-list .dir-office-block").forEach(sec => { sec.hidden = !!q && !sec.querySelector(".dir-person:not([hidden])"); });
    const offH = $("#team-list .dir-section-h");
    if (offH) offH.hidden = !$$("#team-list .dir-office-block[data-office]").some(sec => !sec.hidden);
    $("#team-empty").hidden = shown > 0;
  };
  const openTeam = i => {
    const all = i === -1;
    const o = all ? null : D.officers[i];
    if (!all && !o) return;
    overlay.dataset.officer = i;
    $("#team-head").innerHTML = all ? `
      <img src="${esc(($(".logo") && $(".logo").getAttribute("src")) || "assets/csc-logo.png")}" alt="" class="team-photo team-logo">
      <div>
        <p class="eyebrow">A.Y. ${esc(D.term.replace(/^A\.Y\.\s*/, ""))}</p>
        <h2 id="team-title">Council Directory</h2>
        <p class="muted">The Executive Board, Central Board, adviser, and every office's coordinators and committee directors.</p>
      </div>` : `
      ${photoEl(o, "team-photo", `officers.${i}`)}
      <div>
        <p class="eyebrow"${dp(`officers.${i}.office`)}>${esc(o.office)}</p>
        <h2 id="team-title"${dp(`officers.${i}.name`)}>${esc(o.name)}</h2>
        <p class="muted"><span${dp(`officers.${i}.role`)}>${esc(o.role)}</span>${o.oic ? " · Officer-in-Charge" + (o.oicOther && o.otherRole ? ` (also the ${esc(o.otherRole)})` : "") : ""}</p>
      </div>`;
    $("#team-list").innerHTML = all
      ? boardBlock("Executive Board", "officers") + boardBlock("Central Board", "centralBoard") + boardBlock(((D.adviser || []).filter(p => p && !p.hidden).length > 1 ? "Advisers" : "Adviser"), "adviser")
        + `<h3 class="dir-section-h">Offices</h3>` + D.officers.map((x, k) => [x, k]).filter(([x]) => x && !x.hidden && x.office).map(([x, k]) => officeBlock(x, k, true)).join("")
      : officeBlock(o, i, false);
    const total = $$("#team-list .dir-person").length;
    $("#team-search").value = "";
    $("#team-search").placeholder = `Search ${total} names`;
    $("#team-empty").hidden = total > 0;
    if (!total) $("#team-empty").textContent = "Coordinators and directors for this office will be posted soon.";
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("no-scroll");
    $("#team-close").focus();
  };
  const closeTeam = () => {
    overlay.hidden = true;
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  };
  $("#officers").addEventListener("click", e => {
    const card = e.target.closest("[data-officer]");
    if (card && !document.body.classList.contains("is-editing")) openTeam(Number(card.dataset.officer));
  });
  $("#team-close").addEventListener("click", closeTeam);
  $("#team-search").addEventListener("input", filterDir);
  $("#open-directory").addEventListener("click", () => openTeam(-1));

  /* ---------- reading view (posts and Latest Writing) ---------- */
  const paras = text => String(text || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
    .map(s => `<p>${esc(s).replace(/\n/g, "<br>")}</p>`).join("");
  const galleryHtml = (cover, gallery, title) => {
    const shots = [cover, ...(gallery || [])].filter(u => src(u));
    if (shots.length < 2) return "";
    return `<div class="reader-gallery" aria-label="Photos">${shots.map((u, i) => `
      <button type="button" class="reader-shot" data-photo="${esc(src(u))}" aria-label="Open photo ${i + 1} of ${shots.length}">
        <img src="${esc(src(u))}" alt="" loading="lazy" decoding="async">
      </button>`).join("")}</div>`;
  };
  // the pubmat first, then the event's photos, swiped or stepped through with the arrows
  const slidesHtml = it => {
    const shots = [it.image, ...gal(it)].map(u => src(u)).filter(Boolean);
    return `<figure class="reader-slides" data-slides>
      <div class="rs-track" tabindex="0" aria-label="Pubmat and photos, ${shots.length} in all. Swipe or use the arrows.">${shots.map((u, i) => `
        <button type="button" class="rs-slide" data-photo="${esc(u)}" aria-label="${i ? `Photo ${i}` : "Pubmat"}, open larger"><img src="${esc(u)}" alt="${i ? "" : esc(it.imageAlt || "")}" ${i ? 'loading="lazy" ' : ""}decoding="async"></button>`).join("")}</div>
      <button type="button" class="rs-arrow rs-prev" aria-label="Previous" hidden>‹</button>
      <button type="button" class="rs-arrow rs-next" aria-label="Next">›</button>
      <div class="rs-dots" aria-hidden="true">${shots.map((_, i) => `<i${i ? "" : ' class="is-on"'}></i>`).join("")}</div>
      <figcaption class="rs-count" aria-live="polite">1 / ${shots.length}</figcaption>
    </figure>`;
  };
  const slideTo = (fig, i) => { const tr = $(".rs-track", fig), n = tr.children.length; i = Math.max(0, Math.min(n - 1, i)); tr.scrollTo({ left: i * tr.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const slideAt = fig => { const tr = $(".rs-track", fig); return Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); };
  const paintSlides = fig => {
    const i = slideAt(fig), n = $(".rs-track", fig).children.length;
    $$(".rs-dots i", fig).forEach((d, k) => d.classList.toggle("is-on", k === i));
    $(".rs-count", fig).textContent = `${i + 1} / ${n}`;
    $(".rs-prev", fig).hidden = i === 0; $(".rs-next", fig).hidden = i >= n - 1;
  };
  document.addEventListener("click", e => {
    const b = e.target.closest(".rs-arrow"); if (!b) return;
    const fig = b.closest("[data-slides]"); slideTo(fig, slideAt(fig) + (b.classList.contains("rs-next") ? 1 : -1));
  });
  document.addEventListener("scroll", e => { const tr = e.target; if (tr && tr.classList && tr.classList.contains("rs-track")) { clearTimeout(tr._t); tr._t = setTimeout(() => paintSlides(tr.closest("[data-slides]")), 60); } }, true);
  document.addEventListener("keydown", e => {
    const tr = e.target.closest && e.target.closest(".rs-track"); if (!tr) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const fig = tr.closest("[data-slides]"); slideTo(fig, slideAt(fig) + (e.key === "ArrowRight" ? 1 : -1)); }
  });
  // home rows (Latest, In the loop): swipe on phones, arrows on computers; the arrows hide at either end
  const railPaint = rail => {
    const nav = document.querySelector(`.rail-nav[data-rail="${rail.id}"]`); if (!nav) return;
    const max = rail.scrollWidth - rail.clientWidth - 2;
    nav.hidden = max <= 0;
    const [prev, next] = nav.querySelectorAll(".rail-btn");
    prev.disabled = rail.scrollLeft <= 2; next.disabled = rail.scrollLeft >= max;
  };
  document.addEventListener("click", e => {
    const b = e.target.closest(".rail-btn"); if (!b) return;
    const rail = document.getElementById(b.closest(".rail-nav").dataset.rail); if (!rail) return;
    const card = rail.firstElementChild, step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap || 16) : rail.clientWidth;
    rail.scrollBy({ left: step * Number(b.dataset.dir), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  document.addEventListener("scroll", e => { const r = e.target; if (r && r.classList && r.classList.contains("h-rail")) { clearTimeout(r._t); r._t = setTimeout(() => railPaint(r), 60); } }, true);
  const railsPaint = () => document.querySelectorAll(".h-rail").forEach(railPaint);
  addEventListener("resize", railsPaint);
  document.addEventListener("csc-rendered", () => setTimeout(railsPaint, 50));
  setTimeout(railsPaint, 800);

  /* ---------- campaigns: posts and writing can belong to a campaign; the campaign lists them ---------- */
  const campKey = t => String(t || "").trim().toLowerCase().replace(/\s+/g, " ");
  const isCampItem = it => it && (it.type === "Campaign" || it.kind === "Campaign" || it.kind === "Advocacy");
  const campEntries = () => {
    const out = [];
    allPosts().forEach((p, k) => { if (p && p.title) out.push({ it: p, href: "#updates/" + postIds[k], label: p.type }); });
    const wIds = idsFor(D.writings || []);
    (D.writings || []).forEach((w, k) => { if (w && w.title) out.push({ it: w, href: "#latest/" + wIds[k], label: w.kind || "Writing" }); });
    return out;
  };
  const campaignHtml = it => {
    const all = campEntries();
    let h = "";
    // this item is part of a campaign
    if (it.campaign && !isCampItem(it)) {
      const c = all.find(x => isCampItem(x.it) && campKey(x.it.title) === campKey(it.campaign));
      h += `<p class="reader-camp">Part of the campaign ${c ? `<a href="${esc(c.href)}">${esc(c.it.title)} →</a>` : `<strong>${esc(it.campaign)}</strong>`}</p>`;
    }
    // this is a campaign: everything filed under it
    if (isCampItem(it)) {
      const mine = all.filter(x => x.it !== it && !isCampItem(x.it) && campKey(x.it.campaign) === campKey(it.title))
        .sort((a, b) => String(b.it.date || "").localeCompare(String(a.it.date || "")));
      if (mine.length) h += `<section class="reader-camplist" aria-label="In This Campaign"><h3>In This Campaign</h3><ul>${mine.map(x => `
          <li><a href="${esc(x.href)}"><span class="tag">${esc(x.label)}</span> <strong>${esc(x.it.title)}</strong>${x.it.date ? ` <small>${esc(fmtDate(x.it.date))}</small>` : ""}</a></li>`).join("")}</ul></section>`;
    }
    return h;
  };
  const readerHtml = (it, opts) => {
    const cover = src(it.image);
    return `
      <article class="reader" data-gallery data-title="${esc(it.title)}">
        <a class="reader-back" href="${opts.back}">← ${esc(opts.backLabel)}</a>
        <p class="eyebrow">${esc(opts.kind)} ${sampleTag(it)}</p>
        <h2 class="reader-title">${esc(it.title)}</h2>
        <p class="reader-meta">${[it.author ? esc(it.author) : "", timeHtml(it)].filter(Boolean).join(" · ")}</p>
        ${it.campaign && !isCampItem(it) ? `<p class="reader-camp-top"><span class="tag">Campaign</span> ${esc(it.campaign)}</p>` : ""}
        ${cover && gal(it).some(u => src(u)) ? slidesHtml(it) : cover ? `<figure class="reader-cover"><button type="button" class="reader-cover-btn" data-photo="${esc(cover)}" aria-label="Open the photo larger"><img src="${esc(cover)}" alt="${esc(it.imageAlt || "")}" decoding="async"></button></figure>` : ""}
        ${(it.type === "Event" || it.type === "Project" || it.type === "Campaign") && (it.time || it.venue) ? `<p class="reader-when">${[it.date ? esc(fmtRange(it)) : "", it.time ? esc(it.time) : "", it.venue ? esc(it.venue) : ""].filter(Boolean).join(" · ")}</p>` : ""}
        ${videoHtml(it.video, it.videoTitle || "", "reader-video", it.videoPlay !== "link")}
        <div class="reader-body${["left", "center", "right"].includes(it.align) ? " al-" + it.align : ""}" data-fold>${richText(it.body, { play: it.videoPlay !== "link" }) || paras(plainText(it.summary))}</div>
        ${safeUrl(it.ctaUrl) && /^https:/i.test(it.ctaUrl) ? `<p class="reader-cta"><a class="btn btn-primary" href="${esc(it.ctaUrl)}" target="_blank" rel="noopener">${esc(it.ctaLabel || "Register")} ↗</a></p>` : ""}
        ${moreLinksHtml(it)}
        ${campaignHtml(it)}
        ${cover ? "" : galleryHtml(it.image, gal(it), it.title)}
        ${docsHtml(it)}
        <div class="reader-actions">
          <button type="button" class="btn btn-ghost btn-sm reader-copy">Copy link</button>
          <a class="btn btn-primary btn-sm" href="${opts.back}">${esc(opts.backLabel)}</a>
        </div>
      </article>`;
  };
  document.addEventListener("click", async e => {
    const b = e.target.closest(".reader-copy"); if (!b) return;
    // a link with its own preview card in Messenger, Facebook and X (ustcsc.com/updates/?p=…)
    const [r, sub] = location.hash.replace("#", "").split("/");
    // ustcsc.com/updates/<post>/ opens that post (with its own card once a share page is made for it)
    const share = ["updates", "latest"].includes(r) && sub ? `https://ustcsc.com/${r}/${encodeURIComponent(decodeURIComponent(sub))}/`
      : r === "reforms" && sub ? `https://ustcsc.com/#reforms/${sub}`
      : ["updates", "latest", "events", "calendar", "reforms"].includes(r) ? `https://ustcsc.com/${r}/` : location.href;
    try { await navigator.clipboard.writeText(share); b.textContent = "Link copied"; } catch (err) { b.textContent = "Copy the address bar"; }
    setTimeout(() => { b.textContent = "Copy link"; }, 1800);
  });
  // photo viewer: every photo in the same story is one set, with previous / next,
  // arrow keys, swiping on phones, and a counter
  const lb = $("#lightbox"); let lbLast = null, set = [], at = 0, setTitle = "";
  const lbImg = $("#lightbox-img");
  const showAt = i => {
    if (!set.length) return;
    at = (i + set.length) % set.length;
    lbImg.classList.remove("lb-in"); void lbImg.offsetWidth;
    lbImg.src = set[at]; lbImg.alt = `${setTitle ? setTitle + ", " : ""}photo ${at + 1} of ${set.length}`;
    lbImg.classList.add("lb-in");
    const many = set.length > 1;
    $("#lightbox-prev").hidden = !many; $("#lightbox-next").hidden = !many;
    $("#lightbox-count").textContent = many ? `${at + 1} / ${set.length}` : "";
    $("#lightbox-cap").textContent = setTitle;
    $("#lightbox-live").textContent = many ? `Photo ${at + 1} of ${set.length}` : "";
    [1, -1].forEach(d => { if (many) { const pre = new Image(); pre.src = set[(at + d + set.length) % set.length]; } });   // ready before the tap
  };
  const openPhoto = el => {
    const group = el.closest("[data-gallery]");
    const urlOf = x => x.dataset.photo || ((x.querySelector("img") || {}).currentSrc || (x.querySelector("img") || {}).src || "");   // database photos load late
    const urls = group ? $$("[data-photo]", group).map(urlOf) : [urlOf(el)];
    set = [...new Set(urls)];
    setTitle = group ? group.dataset.title || "" : (el.dataset.cap || "");
    lbLast = document.activeElement;
    lb.hidden = false; document.body.classList.add("no-scroll");
    showAt(Math.max(0, set.indexOf(urlOf(el))));
    (set.length > 1 ? $("#lightbox-next") : $("#lightbox-close")).focus();
  };
  const closePhoto = () => { lb.hidden = true; lbImg.removeAttribute("src"); document.body.classList.remove("no-scroll"); set = []; if (lbLast) lbLast.focus(); };
  document.addEventListener("click", e => { const s = e.target.closest("[data-photo]"); if (s && !lb.contains(s)) openPhoto(s); });
  $("#lightbox-close").addEventListener("click", closePhoto);
  $("#lightbox-prev").addEventListener("click", () => showAt(at - 1));
  $("#lightbox-next").addEventListener("click", () => showAt(at + 1));
  lb.addEventListener("click", e => { if (e.target === lb || e.target.id === "lightbox-stage") closePhoto(); });
  document.addEventListener("keydown", e => {
    if (lb.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); closePhoto(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); showAt(at + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); showAt(at - 1); }
    else if (e.key === "Tab") {   // keep focus inside the viewer
      const f = ["#lightbox-close", "#lightbox-prev", "#lightbox-next"].map(s => $(s)).filter(b => !b.hidden);
      const k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  // swipe left / right on touch screens
  let sx = null, sy = 0;
  lbImg.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { sx = e.clientX; sy = e.clientY; } });
  lbImg.addEventListener("pointerup", e => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3 && set.length > 1) showAt(at + (dx < 0 ? 1 : -1));
  });
  lbImg.addEventListener("pointercancel", () => { sx = null; });

  // a long story opens folded, with "Read more" to see the rest
  const foldLong = root => {
    const body = root && root.querySelector("[data-fold]"); if (!body) return;
    const go = () => {
      if (body.dataset.folded || body.scrollHeight < 760) return;
      body.dataset.folded = "1"; body.classList.add("is-folded");
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn-ghost btn-sm reader-more"; b.textContent = "Read more"; b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", () => {
        const open = body.classList.toggle("is-folded") === false;
        b.textContent = open ? "Show less" : "Read more"; b.setAttribute("aria-expanded", String(open));
        if (!open) body.scrollIntoView({ block: "start" });
      });
      body.after(b);
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
  };
  const openPostReader = sub => {
    const k = postIds.indexOf(sub), p = allPosts()[k];
    const on = !!(sub && p);
    $("#post-reader").hidden = !on; $("#news-index").hidden = on; $("#news-feature").hidden = on; $("#advisories").hidden = on || newsFilter !== "Advisories";
    $("#post-reader").innerHTML = on ? readerHtml(p, { kind: p.type, back: "#updates", backLabel: "All updates" }) : "";
    if (on) foldLong($("#post-reader"));
    return on;
  };

  /* ---------- Latest: writing by the council ---------- */
  let writingIds = [], writingKind = "All";
  const writingCard = (w, k, big, href) => {
    const img = artImg(w.image, w.imageAlt || "", "card-photo");
    return `
    <article class="card writing-card${big ? " writing-feature" : ""}${img ? "" : " no-photo"}">
      ${img ? `<div class="card-art card-art-photo">${img}</div>` : `<div class="writing-mark" aria-hidden="true"><span>“</span></div>`}
      <div class="card-body">
        <p class="card-meta"><span class="tag">${esc(w.kind || "Writing")}</span> ${sampleTag(w)} ${w.date ? `<time datetime="${esc(w.date)}">${esc(fmtDate(w.date))}</time>` : ""}</p>
        ${w.campaign && !isCampItem(w) ? `<p class="card-camp">Campaign: ${esc(w.campaign)}</p>` : ""}
        <h3><a class="card-link" href="${esc(href || "#latest/" + writingIds[k])}">${esc(w.title)}</a></h3>
        <p>${esc(w.summary || "")}</p>
        ${w.author ? `<p class="writing-by">${esc(w.author)}</p>` : ""}
      </div>
    </article>`;
  };
  const sortedWritings = () => (D.writings || []).map((w, k) => ({ w, k })).sort((a, b) => String(b.w.date || "").localeCompare(String(a.w.date || "")));
  // campaigns and advocacies: written pieces of those kinds, plus Campaign posts from Updates
  const CAMP = "Campaigns & advocacies", isCamp = kind => kind === "Campaign" || kind === "Advocacy";
  const renderWritings = () => {
    writingIds = idsFor(D.writings || []);
    if (!postIds.length) postIds = idsFor(allPosts());
    const campAll = allPosts().map((p, k) => [p, k]).filter(([p]) => p && p.type === "Campaign" && p.title)
      .map(([p, k]) => ({ w: { kind: "Campaign", title: p.title, summary: plainText(p.summary || ""), image: p.image, imageAlt: p.imageAlt || "", date: p.date || "" }, k: -1, href: "#updates/" + postIds[k], done: postEnded(p) }));
    // Home and Latest show the newest pieces first, finished campaigns included
    const camps = campAll;
    const campsPast = [];
    const all = [...sortedWritings(), ...camps].sort((a, b) => String(b.w.date || "").localeCompare(String(a.w.date || "")));
    const pw = $("#writings-past");
    if (pw) {
      const showPast = (writingKind === "All" || writingKind === CAMP) && campsPast.length;
      pw.hidden = !showPast;
      $("#writings-past-list").innerHTML = showPast ? campsPast.map(x => writingCard(x.w, x.k, false, x.href)).join("") : "";
      if (showPast) cardSlider($("#writings-past-list"), "writings-past");
    }
    const kinds = [...new Set(all.map(x => x.w.kind).filter(k => k && !isCamp(k)))];
    const chips = ["All", ...kinds, CAMP];
    if (!chips.includes(writingKind)) writingKind = "All";
    $("#writing-kinds").innerHTML = chips.map(k => `<button type="button" class="chip${k === writingKind ? " is-active" : ""}" aria-pressed="${k === writingKind}" data-kind="${esc(k)}">${esc(k)}</button>`).join("");
    const list = all.filter(x => writingKind === "All" || (writingKind === CAMP ? (isCamp(x.w.kind) || !!x.w.campaign) : x.w.kind === writingKind));
    const [first, ...rest] = list;
    $("#writings-feature").innerHTML = first ? writingCard(first.w, first.k, true, first.href) : "";
    $("#writings-list").innerHTML = rest.map(x => writingCard(x.w, x.k, false, x.href)).join("");
    $("#writings-empty").textContent = writingKind === CAMP ? "There are no campaigns or advocacies at the moment." : "There are no posts here at the moment.";
    $("#writings-empty").hidden = list.length > 0;
    const top = all.slice(0, 6);   // the newest six, in a row people swipe through; Read all opens the rest
    $("#home-writings-wrap").hidden = !top.length;
    $("#home-writings").innerHTML = top.map(x => writingCard(x.w, x.k, false, x.href)).join("")
      + (top.length ? `<a class="rail-end" href="#latest"><span>Read all</span><small>${all.length} post${all.length === 1 ? "" : "s"} from the council</small><b aria-hidden="true">→</b></a>` : "");
  };
  $("#writing-kinds").addEventListener("click", e => {
    const b = e.target.closest("[data-kind]"); if (!b) return;
    writingKind = b.dataset.kind; renderWritings();
  });
  renderWritings();
  /* ---------- Updates: the advisory repository ---------- */
  let advCat = "All", advYear = "", advShown = 12;
  const advFold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const advSorted = () => (D.advisories || []).filter(a => a && a.title)
    .map((a, k) => ({ a, k }))
    .sort((x, y) => (y.a.pinned ? 1 : 0) - (x.a.pinned ? 1 : 0) || String(y.a.date || "").localeCompare(String(x.a.date || "")));
  const advRow = a => {
    const u = safeUrl(a.url || ""), ext = /^https:/i.test(u);
    const pic = a.image ? src(a.image) : "";
    const [y, m, d] = String(a.date || "").split("-").map(Number);
    const mon = m ? ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][m - 1] : "";
    return `<li class="adv-item${a.pinned ? " is-pinned" : ""}">
      <div class="adv-date" aria-hidden="true"><span>${mon}</span><strong>${d || ""}</strong><small>${y || ""}</small></div>
      <div class="adv-body">
        <p class="adv-meta">${a.pinned ? '<span class="adv-pin">Pinned</span>' : ""}<span class="tag">${esc(a.category || "General")}</span>${sampleTag(a)}${a.number ? `<span class="adv-no">${esc(a.number)}</span>` : ""}<time datetime="${esc(a.date || "")}">${esc(fmtDate(a.date || ""))}</time></p>
        <h3>${esc(a.title)}</h3>
        ${a.summary ? `<p>${esc(a.summary)}</p>` : ""}
        ${u && u !== "#" ? `<p class="adv-link"><a href="${esc(u)}"${ext ? ' target="_blank" rel="noopener"' : ""}>Read the full advisory${ext ? " ↗" : ""}</a></p>` : ""}
      </div>
      ${pic ? `<button type="button" class="adv-pic" data-photo="${esc(pic)}" aria-label="Open the pubmat for ${esc(a.title)}"><img src="${esc(pic)}" alt="${esc(a.imageAlt || "")}" loading="lazy" decoding="async"></button>` : ""}
    </li>`;
  };
  const renderAdvisories = () => {
    const all = advSorted();
    const years = [...new Set(all.map(x => String(x.a.date || "").slice(0, 4)).filter(v => /^\d{4}$/.test(v)))].sort().reverse();
    if (advYear && !years.includes(advYear)) advYear = "";
    $("#adv-year").innerHTML = `<option value="">All years</option>` + years.map(v => `<option value="${v}"${v === advYear ? " selected" : ""}>${v}</option>`).join("");
    $("#adv-year").parentElement.hidden = years.length < 2;
    const cats = [...new Set(all.map(x => x.a.category || "General"))];
    if (advCat !== "All" && !cats.includes(advCat)) advCat = "All";
    $("#adv-cats").innerHTML = cats.length > 1 ? ["All", ...cats].map(c => `<button type="button" class="chip${c === advCat ? " is-active" : ""}" aria-pressed="${c === advCat}" data-cat="${esc(c)}">${esc(c)}</button>`).join("") : "";
    const q = advFold($("#adv-q").value || "").trim(), words = q.split(/\s+/).filter(Boolean);
    const list = all.filter(({ a }) => (advCat === "All" || (a.category || "General") === advCat)
      && (!advYear || String(a.date || "").startsWith(advYear))
      && (!words.length || words.every(w => advFold([a.title, a.summary, a.number, a.category].join(" ")).includes(w))));
    $("#adv-list").innerHTML = list.slice(0, advShown).map(x => advRow(x.a)).join("");
    $("#adv-empty").hidden = list.length > 0;
    $("#adv-empty").textContent = all.length ? "No advisories match. Try another word, category or year." : "There are no advisories at the moment.";
    $("#adv-more-wrap").hidden = list.length <= advShown;
    $(".adv-tools").hidden = all.length < 4;
    $("#adv-jump").parentElement.hidden = !all.length;
  };
  $("#adv-cats").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (!b) return; advCat = b.dataset.cat; advShown = 12; renderAdvisories(); });
  $("#adv-year").addEventListener("change", e => { advYear = e.target.value; advShown = 12; renderAdvisories(); });
  $("#adv-q").addEventListener("input", () => { advShown = 12; renderAdvisories(); });
  $("#adv-more").addEventListener("click", () => { advShown += 12; renderAdvisories(); });
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-cal-past-go]"); if (!a) return;
    e.preventDefault(); location.hash = "calendar";
    setTimeout(() => { const g = $("#cal-past:not([hidden])") || $("#cal"); if (g) g.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, 150);
  });
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-news-go]"); if (!a) return;
    e.preventDefault();
    location.hash = "updates";
    setTimeout(() => { const c = $(`.filters[aria-label="Filter posts"] [data-filter="${a.dataset.newsGo}"]`); if (c) c.click();
      const g = $("#past-news:not([hidden])") || $("#all-news"); if (g) g.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, 120);
  });
  $("#adv-jump").addEventListener("click", e => { e.preventDefault(); const c = $('.filters[aria-label="Filter posts"] [data-filter="Advisories"]'); if (c) c.click(); $("#advisories").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); });
  renderAdvisories();
  const openWritingReader = sub => {
    const k = writingIds.indexOf(sub), w = (D.writings || [])[k];
    const on = !!(sub && w);
    $("#writing-reader").hidden = !on; $("#writings-index").hidden = on;
    $("#writing-reader").innerHTML = on ? readerHtml(w, { kind: w.kind || "Writing", back: "#latest", backLabel: "All Writing" }) : "";
    if (on) foldLong($("#writing-reader"));
    return on;
  };

  overlay.addEventListener("click", e => { if (e.target === overlay) closeTeam(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !overlay.hidden) closeTeam(); });

  /* ---------- Tiger Trace (monthly series) ---------- */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthName = ym => { const [y, mo] = String(ym || "").split("-").map(Number); return y && mo ? `${MONTHS[mo - 1]} ${y}` : ""; };
  let issues = [];
  const hasFlyer = t => !!(src(t.front) || src(t.back));
  const issueLink = t => {
    const k = D.tigerTrace.indexOf(t);
    const view = hasFlyer(t) ? `<button type="button" class="btn btn-primary btn-sm" data-flyer="${k}">View the flyer</button>` : "";
    const file = !t.noFile && safeUrl(t.file) ? `<a class="btn btn-ghost btn-sm" href="${esc(safeUrl(t.file))}" target="_blank" rel="noopener">Full issue ↗</a>` : "";
    if (view || file) return `<span class="trace-actions">${view}${file}</span>`;
    return "";
  };
  // flyer viewer: the printed flyer's front and back, flipped like the real page
  const flyerDlg = () => {
    let d = $("#flyer-viewer"); if (d) return d;
    d = document.createElement("div"); d.id = "flyer-viewer"; d.className = "flyer-viewer"; d.hidden = true;
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "flyer-title");
    document.body.appendChild(d); return d;
  };
  let flyerLast = null;
  const openFlyer = (k, side) => {
    const t = D.tigerTrace[k]; if (!t) return;
    const f = src(t.front), b = src(t.back), d = flyerDlg();
    flyerLast = document.activeElement;
    const alt = t.flyerAlt || `Tiger Trace No. ${t.issue}: ${t.title}`;
    const face = (u, which) => u ? `<img src="${esc(u)}" alt="${esc(alt)}, ${which}" decoding="async">` : `<div class="flyer-none">No ${which} page uploaded</div>`;
    d.innerHTML = `
      <div class="flyer-backdrop" data-flyer-close></div>
      <div class="flyer-panel">
        <header class="flyer-head">
          <div><p class="eyebrow">Tiger Trace · No. ${esc(String(t.issue))} · ${esc(monthName(t.month))}</p><h2 id="flyer-title">${esc(t.title)}</h2></div>
          <button type="button" class="flyer-x" data-flyer-close aria-label="Close">×</button>
        </header>
        <div class="flyer-stage">
          <div class="flyer-card${side === "back" ? " is-back" : ""}" id="flyer-card">
            <div class="flyer-face flyer-front">${face(f, "front")}</div>
            <div class="flyer-face flyer-backface">${face(b, "back")}</div>
          </div>
        </div>
        <div class="flyer-ui">
          <div class="flyer-sides" role="group" aria-label="Page">
            <button type="button" class="chip" data-flyer-side="front">Front</button>
            <button type="button" class="chip" data-flyer-side="back">Back</button>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-flyer-flip>Flip the flyer ↻</button>
          <button type="button" class="btn btn-ghost btn-sm" id="flyer-full" data-flyer-zoom>Open full size ⤢</button>
          ${!t.noFile && safeUrl(t.file) ? `<a class="btn btn-ghost btn-sm" href="${esc(safeUrl(t.file))}" target="_blank" rel="noopener">Full issue ↗</a>` : ""}
        </div>
        <p class="flyer-tip muted">Tap the flyer or press ← → to flip.</p>
        <div class="flyer-zoom" id="flyer-zoom" hidden>
          <div class="flyer-zoom-bar">
            <button type="button" class="btn btn-ghost btn-sm" data-zoom="exit">← Back to the flyer</button>
            <span class="flyer-zoom-tools">
              <button type="button" class="zoom-btn" data-zoom="out" aria-label="Zoom out">−</button>
              <span class="zoom-level" id="zoom-level" aria-live="polite">100%</span>
              <button type="button" class="zoom-btn" data-zoom="in" aria-label="Zoom in">+</button>
              <button type="button" class="btn btn-ghost btn-sm" data-zoom="fit">Fit width</button>
              <button type="button" class="btn btn-ghost btn-sm" data-zoom="side">Show the back</button>
            </span>
          </div>
          <div class="flyer-zoom-scroll" id="flyer-zoom-scroll" tabindex="0" aria-label="Full-size flyer. Drag or scroll to move around."><img id="flyer-zoom-img" alt=""></div>
        </div>
      </div>`;
    const card = $("#flyer-card");
    const setSide = s => {
      card.classList.toggle("is-back", s === "back");
      $$("#flyer-viewer [data-flyer-side]").forEach(c => { const on = c.dataset.flyerSide === s; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", String(on)); });
      const u = s === "back" ? b : f; const full = $("#flyer-full"); full.hidden = !u;
      card.querySelector(".flyer-front").setAttribute("aria-hidden", String(s === "back"));
      card.querySelector(".flyer-backface").setAttribute("aria-hidden", String(s !== "back"));
    };
    setSide(side === "back" || !f ? "back" : "front");
    // full-size view: the page at real size, zoomable, dragged or scrolled around
    let zoom = 1, zSide = "front";
    const zEl = $("#flyer-zoom"), zImg = $("#flyer-zoom-img"), zBox = $("#flyer-zoom-scroll");
    const applyZoom = () => { zImg.style.width = Math.round(zoom * 100) + "%"; $("#zoom-level").textContent = Math.round(zoom * 100) + "%"; };
    const openZoom = side => {
      zSide = side; const u = side === "back" ? b : f; if (!u) return;
      zImg.src = u; zImg.alt = `${alt}, ${side}`;
      const other = side === "back" ? f : b, sb = zEl.querySelector('[data-zoom="side"]');
      sb.hidden = !other; sb.textContent = side === "back" ? "Show the front" : "Show the back";
      zoom = 1; applyZoom(); zEl.hidden = false; d.classList.add("is-zoom"); zBox.scrollTop = 0; zBox.scrollLeft = 0; zBox.focus();
    };
    const closeZoom = () => { zEl.hidden = true; d.classList.remove("is-zoom"); zImg.removeAttribute("src"); const x = $("#flyer-full"); if (x) x.focus(); };
    d._closeZoom = closeZoom;
    let drag = null;
    zBox.onpointerdown = e => { if (e.pointerType === "touch") return; drag = { x: e.clientX, y: e.clientY, l: zBox.scrollLeft, t: zBox.scrollTop }; zBox.setPointerCapture(e.pointerId); zBox.classList.add("is-drag"); };
    zBox.onpointermove = e => { if (!drag) return; zBox.scrollLeft = drag.l - (e.clientX - drag.x); zBox.scrollTop = drag.t - (e.clientY - drag.y); };
    zBox.onpointerup = zBox.onpointercancel = () => { drag = null; zBox.classList.remove("is-drag"); };
    zBox.ondblclick = () => { zoom = zoom >= 2 ? 1 : 2; applyZoom(); };
    d.onclick = e => {
      if (e.target.closest("[data-flyer-zoom]")) return openZoom(card.classList.contains("is-back") ? "back" : "front");
      const z = e.target.closest("[data-zoom]");
      if (z) {
        const a = z.dataset.zoom;
        if (a === "exit") return closeZoom();
        if (a === "in") zoom = Math.min(4, +(zoom + .5).toFixed(2));
        else if (a === "out") zoom = Math.max(1, +(zoom - .5).toFixed(2));
        else if (a === "fit") zoom = 1;
        else if (a === "side") return openZoom(zSide === "back" ? "front" : "back");
        return applyZoom();
      }
      if (e.target.closest("#flyer-zoom")) return;
      if (e.target.closest("[data-flyer-close]")) return closeFlyer();
      const sd = e.target.closest("[data-flyer-side]"); if (sd) return setSide(sd.dataset.flyerSide);
      if (e.target.closest("[data-flyer-flip]") || e.target.closest("#flyer-card")) setSide(card.classList.contains("is-back") ? "front" : "back");
    };
    d.hidden = false; document.body.classList.add("flyer-open");
    setTimeout(() => { const x = d.querySelector("[data-flyer-flip]"); if (x) x.focus(); }, 30);
  };
  const closeFlyer = () => { const d = $("#flyer-viewer"); if (!d || d.hidden) return; d.hidden = true; d.innerHTML = ""; document.body.classList.remove("flyer-open"); if (flyerLast && flyerLast.focus) flyerLast.focus(); };
  document.addEventListener("keydown", e => {
    const d = $("#flyer-viewer"); if (!d || d.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); if (d.classList.contains("is-zoom") && d._closeZoom) d._closeZoom(); else closeFlyer(); }
    else if (d.classList.contains("is-zoom") && (e.key === "+" || e.key === "=" || e.key === "-")) { e.preventDefault(); const z = d.querySelector(`[data-zoom="${e.key === "-" ? "out" : "in"}"]`); if (z) z.click(); }
    else if (d.classList.contains("is-zoom") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { /* arrows move around the zoomed page */ }
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const c = $("#flyer-card"); if (c) { const back = !c.classList.contains("is-back"); const btn = d.querySelector(`[data-flyer-side="${back ? "back" : "front"}"]`); if (btn) btn.click(); } }
    else if (e.key === "Tab") { const f = [...d.querySelectorAll("button, a[href]:not([hidden])")].filter(x => x.offsetParent); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-flyer]"); if (b) { e.preventDefault(); openFlyer(+b.dataset.flyer); return; }
    const row = e.target.closest(".trace-issue[data-flyer-row], .trace-hero[data-flyer-row]");
    if (row && !e.target.closest("a, button")) openFlyer(+row.dataset.flyerRow);
  });
  const renderTraceHead = () => {
  issues = D.tigerTrace.filter(t => t && t.month).slice().sort((x, y) => String(y.month).localeCompare(String(x.month)));
  $("#trace-latest").innerHTML = "";
  if (issues.length) {
    const t = issues[0], k = D.tigerTrace.indexOf(t);
    $("#trace-latest").innerHTML = `
      <article class="trace-hero${hasFlyer(t) ? " has-flyer" : ""}"${hasFlyer(t) ? ` data-flyer-row="${k}"` : ""}>
        ${src(t.front) ? `<img class="trace-hero-thumb" src="${esc(src(t.front))}" alt="" loading="lazy" decoding="async">` : ""}
        <div class="trace-num"><span>Issue</span><strong>${esc(String(t.issue))}</strong></div>
        <div class="trace-hero-copy">
          <p class="eyebrow">Latest issue · ${esc(monthName(t.month))} ${sampleTag(t)}</p>
          <h2${dp(`tigerTrace.${k}.title`)}>${esc(t.title)}</h2>
          <p${dp(`tigerTrace.${k}.summary`)}>${esc(t.summary)}</p>
          ${issueLink(t)}
        </div>
      </article>`;
  }
  const years = [...new Set(issues.map(t => t.month.slice(0, 4)))];
  $("#trace-years").innerHTML = ["All", ...years].map((y, i) => `<button type="button" class="chip${i ? "" : " is-active"}" aria-pressed="${i ? "false" : "true"}" data-year="${esc(y)}">${esc(y)}</button>`).join("");
  };
  const renderTrace = year => {
    const list = issues.filter(t => year === "All" || t.month.startsWith(year));
    $("#trace-issues").innerHTML = list.map(t => { const k = D.tigerTrace.indexOf(t); return `
      <li class="trace-issue${hasFlyer(t) ? " has-flyer" : ""}"${hasFlyer(t) ? ` data-flyer-row="${k}"` : ""}>
        ${src(t.front) ? `<img class="trace-thumb" src="${esc(src(t.front))}" alt="" loading="lazy" decoding="async">` : ""}
        <span class="trace-issue-num">No. ${esc(String(t.issue))}</span>
        <span class="trace-issue-body">
          <time datetime="${esc(t.month)}">${esc(monthName(t.month))}</time>
          <span class="trace-issue-title"><strong${dp(`tigerTrace.${k}.title`)}>${esc(t.title)}</strong> ${sampleTag(t)}</span>
          <span class="trace-issue-sum"${dp(`tigerTrace.${k}.summary`)}>${esc(t.summary)}</span>
        </span>
        ${issueLink(t)}
      </li>`; }).join("");
  };
  $("#trace-years").addEventListener("click", e => {
    const b = e.target.closest("[data-year]"); if (!b) return;
    $$("#trace-years .chip").forEach(c => { const on = c === b; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", String(on)); });
    renderTrace(b.dataset.year);
  });
  // grievance desk: the button opens the committee's Google Form when one is set
  const renderGrievance = () => {
    const b = $("#grievance-btn"), n = $("#grievance-note");
    if (b) {
    const f = safeUrl((D.studentServices || {}).grievanceForm || "");
    if (f && /^https:/i.test(f)) { b.href = f; b.target = "_blank"; b.rel = "noopener"; b.removeAttribute("data-req"); b.textContent = "File a grievance ↗"; if (n) n.hidden = false; }
    else { b.href = "#request-form"; b.removeAttribute("target"); b.dataset.req = "pub:grievance"; b.textContent = "File a grievance →"; if (n) n.hidden = true; }
    }
    // red-tagging reports: the committee's Google Form when one is set, else the site's own form
    const rb = $("#redtag-btn"), rn = $("#redtag-note"), rf = safeUrl((D.studentServices || {}).redtagForm || "");
    if (rb) {
      if (rf && /^https:/i.test(rf)) { rb.href = rf; rb.target = "_blank"; rb.rel = "noopener"; rb.removeAttribute("data-req"); rb.textContent = "Report an incident ↗"; if (rn) rn.hidden = false; }
      else { rb.href = "#request-form"; rb.removeAttribute("target"); rb.dataset.req = "pub:redtag"; rb.textContent = "Report an incident →"; if (rn) rn.hidden = true; }
    }
    // lost and found: both report cards open the desk's Google Form when one is set
    const lf = safeUrl((D.studentServices || {}).lostFoundForm || ""), lfOk = !!lf && /^https:/i.test(lf);
    $$(".lf-card").forEach(c => {
      const kind = c.classList.contains("lf-found") ? "found" : "lost", go = c.querySelector(".lf-go");
      if (lfOk) { c.href = lf; c.target = "_blank"; c.rel = "noopener"; c.removeAttribute("data-req"); }
      else { c.href = "#request-form"; c.removeAttribute("target"); c.dataset.req = "pub:" + kind; }
      if (go) go.textContent = (kind === "found" ? "Report a found item " : "Report a lost item ") + (lfOk ? "↗" : "→");
    });
    const lfn = $("#lf-note"); if (lfn) lfn.hidden = !lfOk;
  };
  renderGrievance();
  const renderTraceAll = () => {
    renderTraceHead(); renderTrace("All");
    const none = !(D.tigerTrace || []).length, e = $("#trace-empty"), y = $("#trace-years");
    if (e) e.hidden = !none;
    if (y) y.hidden = none;
  };
  renderTraceAll();

  /* ---------- reforms: what the council is pushing for, and where each stands (Admin → Reforms) ---------- */
  // each reform can have its own steps (a constitution revision differs from a policy request); else the usual four
  const RF_DEFAULT = ["Proposed", "Under review", "Approved", "Implemented"];
  let rfFilter = "All";
  const rfList = () => (D.reforms || []).filter(r => r && r.title);
  const rfIds = () => idsFor(rfList());
  const rfSteps = r => { const a = (Array.isArray(r.stages) ? r.stages : []).map(x => String(x || "").trim()).filter(x => x && x !== "Not adopted"); return a.length ? [...new Set(a)] : RF_DEFAULT; };
  const rfStatus = r => r.status === "Not adopted" || rfSteps(r).includes(r.status) ? r.status : rfSteps(r)[0];
  const rfAt = r => rfSteps(r).indexOf(rfStatus(r));
  // done / in progress / not adopted, for the filters and the order
  const rfGroup = r => rfStatus(r) === "Not adopted" ? "Not adopted" : rfAt(r) === rfSteps(r).length - 1 ? "Completed" : "In progress";
  // colour by how far along: first step, middle, nearly there, done, stopped
  const rfClass = r => {
    const n = rfSteps(r).length, i = rfAt(r);
    if (rfStatus(r) === "Not adopted") return "is-not-adopted";
    if (i === n - 1) return "is-implemented";
    if (i === 0) return "is-proposed";
    return i === n - 2 && n > 2 ? "is-approved" : "is-under-review";
  };
  // the card's footer: the title of the step the reform is on, or the step where it stopped
  const rfStage = r => {
    const steps = rfSteps(r);
    if (rfStatus(r) === "Not adopted") return "Stopped at " + (steps.includes(r.stoppedAt) ? r.stoppedAt : steps[0]);
    return rfStatus(r);
  };
  // the card's label: In progress, Completed or Not adopted (the footer names the step)
  const rfLabel = r => rfGroup(r);
  const rfTrack = (r, big) => {
    const steps = rfSteps(r), st = rfStatus(r), stopped = st === "Not adopted";
    const reached = stopped ? Math.max(0, steps.indexOf(r.stoppedAt || steps[0])) : steps.indexOf(st);
    return `<ol class="rf-track${big ? " rf-track-big" : ""}${stopped ? " is-stopped" : ""}" style="--rf-n:${steps.length}" aria-label="Status: ${esc(st)}, stage ${reached + 1} of ${steps.length}">${steps.map((s, i) =>
      `<li class="${i < reached || (i === reached && !stopped) ? "is-done" : ""}${i === reached ? " is-now" : ""}"${i === reached ? ' aria-current="step"' : ""}><span>${esc(i === reached && stopped ? "Not adopted" : s)}</span></li>`).join("")}</ol>`;
  };
  // progress notes, one per line: 2026-12-02 | Met with the Office for Student Affairs
  const rfUpdates = r => (Array.isArray(r.updates) ? r.updates : String(r.updates || "").split("\n")).map(l => String(l || "").trim()).filter(Boolean).map(l => {
    const i = l.indexOf("|"); const d = i > -1 ? l.slice(0, i).trim() : "", t = i > -1 ? l.slice(i + 1).trim() : l;
    return { d, t, when: /^\d{4}-\d{2}-\d{2}$/.test(d) ? fmtDate(d) : d };
  }).sort((a, b) => /^\d{4}-/.test(a.d) && /^\d{4}-/.test(b.d) ? b.d.localeCompare(a.d) : 0);
  const rfLast = r => { const u = rfUpdates(r)[0]; return u && /^\d{4}-/.test(u.d) ? u.d : (r.date || ""); };
  const renderReforms = () => {
    const list = rfList(), ids = rfIds(), f = $("#rf-filters"), g = $("#rf-list"); if (!g) return;
    const count = g => list.filter(r => rfGroup(r) === g).length;
    const chips = ["All", ...["In progress", "Completed", "Not adopted"].filter(g => g !== "Not adopted" || count(g))];
    if (!chips.includes(rfFilter) && !rfFilter.startsWith("stage:")) rfFilter = "All";
    f.innerHTML = chips.map(c => `<button type="button" class="chip${c === rfFilter ? " is-active" : ""}" data-rf="${esc(c)}" aria-pressed="${c === rfFilter}">${esc(c)} <span class="rf-n">${c === "All" ? list.length : count(c)}</span></button>`).join("");
    f.hidden = !list.length;
    const order = r => ({ "In progress": 0, Completed: 1, "Not adopted": 2 })[rfGroup(r)];
    const share = r => rfAt(r) / Math.max(1, rfSteps(r).length - 1);
    const shown = list.map((r, i) => ({ r, id: ids[i], k: (D.reforms || []).indexOf(r) }))
      .filter(x => rfFilter === "All" || (rfFilter.startsWith("stage:") ? rfStatus(x.r) === rfFilter.slice(6) && rfSteps(x.r) === RF_DEFAULT : rfGroup(x.r) === rfFilter))
      .sort((a, b) => order(a.r) - order(b.r) || share(b.r) - share(a.r) || String(rfLast(b.r)).localeCompare(String(rfLast(a.r))));
    g.innerHTML = shown.map(({ r, id, k }) => { const last = rfLast(r); return `
      <a class="rf-card ${rfClass(r)}" href="#reforms/${esc(id)}">
        <span class="rf-top"><span class="rf-status">${esc(rfLabel(r))}</span>${r.area ? `<span class="tag">${esc(r.area)}</span>` : ""}</span>
        <strong class="rf-title"${dp(`reforms.${k}.title`)}>${esc(r.title)}</strong>
        <span class="rf-sum"${dp(`reforms.${k}.summary`)}>${esc(plainText(r.summary || ""))}</span>
        ${rfTrack(r)}
        <span class="rf-foot">${[esc(rfStage(r)), r.lead ? "Led by " + esc(r.lead) : "", last ? "Updated " + esc(fmtDate(last)) : ""].filter(Boolean).join(" · ")}<span class="rf-go" aria-hidden="true">→</span></span>
      </a>`; }).join("");
    const e = $("#rf-empty");
    e.hidden = !!shown.length;
    e.textContent = !list.length ? "There are no reforms posted at the moment." : rfFilter.startsWith("stage:") ? `No reforms are at "${rfFilter.slice(6)}" right now.` : `No reforms are ${rfFilter.toLowerCase()} at the moment.`;
    rfOpen();
  };
  const rfOpen = () => {
    const [r0, sub] = location.hash.replace("#", "").split("/"), rd = $("#rf-reader"), ix = $("#rf-index"); if (!rd) return;
    if (r0 !== "reforms" || !sub) { rd.hidden = true; ix.hidden = false; return; }
    const list = rfList(), i = rfIds().indexOf(decodeURIComponent(sub)), r = list[i];
    if (!r) { rd.hidden = true; ix.hidden = false; return; }
    const k = (D.reforms || []).indexOf(r), ups = rfUpdates(r), st = rfStatus(r);
    rd.innerHTML = `
      <article class="reader rf-reader" data-title="${esc(r.title)}">
        <a class="reader-back" href="#reforms">← All reforms</a>
        <p class="eyebrow">Reform${r.area ? " · " + esc(r.area) : ""}</p>
        <h2 class="reader-title"${dp(`reforms.${k}.title`)}>${esc(r.title)}</h2>
        <p class="reader-meta">${[r.lead ? "Led by " + esc(r.lead) : "", r.office ? "Brought to " + esc(r.office) : "", r.date ? "Proposed " + esc(fmtDate(r.date)) : ""].filter(Boolean).join(" · ")}</p>
        <div class="rf-now ${rfClass(r)}"><span class="rf-status">${esc(st)}</span>${rfTrack(r, true)}</div>
        <div class="reader-body${["left", "center", "right"].includes(r.align) ? " al-" + r.align : ""}" data-fold>${richText(r.body) || paras(plainText(r.summary))}</div>
        ${ups.length ? `<section class="rf-updates" aria-label="Progress"><h3>Progress</h3><ol>${ups.map(u => `<li>${u.when ? `<time>${esc(u.when)}</time>` : ""}<span>${esc(u.t)}</span></li>`).join("")}</ol></section>` : ""}
        ${moreLinksHtml(r)}
        <div class="reader-actions">
          <button type="button" class="btn btn-ghost btn-sm reader-copy">Copy link</button>
          <a class="btn btn-primary btn-sm" href="#reforms">All Reforms</a>
        </div>
      </article>`;
    rd.hidden = false; ix.hidden = true;
  };
  $("#rf-filters") && $("#rf-filters").addEventListener("click", e => { const b = e.target.closest("[data-rf]"); if (!b) return; rfFilter = b.dataset.rf; renderReforms(); });
  addEventListener("hashchange", () => { if (location.hash.replace("#", "").split("/")[0] === "reforms") rfOpen(); });
  renderReforms();

  /* ---------- GPOA progress on The council page (Admin → Council → GPOA progress) ---------- */
  const GP_ST = ["Planned", "Ongoing", "Done", "Not pursued"];
  let gpFilter = "All";
  const gpItems = () => (D.gpoaPlan || []).filter(g => g && g.title);
  const gpStatus = g => GP_ST.includes(g.status) ? g.status : "Planned";
  const gpPct = g => { const st = gpStatus(g); if (st === "Done") return 100; if (st !== "Ongoing") return 0; const n = Number(g.progress); return isFinite(n) && g.progress !== "" && g.progress != null ? Math.max(1, Math.min(99, Math.round(n))) : 50; };
  const gpKey = s => String(s || "").trim().toLowerCase();
  const gpSum = list => {
    const live = list.filter(g => gpStatus(g) !== "Not pursued");
    const pct = live.length ? Math.round(live.reduce((t, g) => t + gpPct(g), 0) / live.length) : 0;
    const n = st => list.filter(g => gpStatus(g) === st).length;
    return { pct, done: n("Done"), ongoing: n("Ongoing"), planned: n("Planned"), dropped: n("Not pursued"), total: live.length,
      donePct: live.length ? n("Done") / live.length * 100 : 0, ongPct: live.length ? live.filter(g => gpStatus(g) === "Ongoing").reduce((t, g) => t + gpPct(g), 0) / live.length : 0 };
  };
  const gpBar = (S, big) => `<span class="gp-bar${big ? " gp-bar-big" : ""}" role="img" aria-label="${S.pct}% done"><i class="gp-done" style="width:${S.donePct.toFixed(1)}%"></i><i class="gp-ong" style="width:${S.ongPct.toFixed(1)}%"></i></span>`;
  const gpPillars = list => {
    const names = (D.about.gpoa.pillars || []).map(String);
    list.forEach(g => { const p = String(g.pillar || "").trim(); if (p && !names.some(x => gpKey(x) === gpKey(p))) names.push(p); });
    if (list.some(g => !String(g.pillar || "").trim())) names.push("Other");
    return names.filter(nm => list.some(g => gpKey(g.pillar || "Other") === gpKey(nm)));
  };
  const renderGpoaProgress = () => {
    const wrap = $("#gpoa-progress"); if (!wrap) return;
    const list = gpItems(); wrap.hidden = !list.length; $("#gp-jump").hidden = !list.length;
    if (!list.length) {
      // only Admin sees the empty section, with where to fill it in
      const A = window.CSC_ACCESS || {};
      if (A.owner || A.admin) {
        wrap.hidden = false;
        $("#gp-top").innerHTML = `<p class="gp-empty">No GPOA items yet. Add them in <a href="#admin">Admin → Council → GPOA progress</a>. Visitors won't see this section until the first item is added. Only Admin sees this note.</p>`;
        $("#gp-filters").innerHTML = ""; $("#gp-list").innerHTML = "";
      }
      return;
    }
    const all = gpSum(list), pills = gpPillars(list);
    $("#gp-top").innerHTML = `
      <div class="gp-overall">
        <p class="gp-pct"><strong>${all.pct}%</strong><span>of the GPOA done</span></p>
        ${gpBar(all, true)}
        <ul class="gp-legend">
          <li class="is-done"><strong>${all.done}</strong> done</li>
          <li class="is-ongoing"><strong>${all.ongoing}</strong> ongoing</li>
          <li class="is-planned"><strong>${all.planned}</strong> planned</li>
          ${all.dropped ? `<li class="is-not-pursued"><strong>${all.dropped}</strong> not pursued</li>` : ""}
        </ul>
      </div>
      <div class="gp-pillars">${pills.map(nm => { const L = list.filter(g => gpKey(g.pillar || "Other") === gpKey(nm)), S = gpSum(L); return `
        <button type="button" class="gp-pillar${gpFilter === nm ? " is-active" : ""}" data-gp="${esc(nm)}" aria-pressed="${gpFilter === nm}">
          <span class="gp-pname">${esc(nm)}</span><span class="gp-ppct">${S.pct}%</span>
          ${gpBar(S)}
          <span class="gp-pcount">${S.done} of ${S.total} done${S.ongoing ? ` · ${S.ongoing} ongoing` : ""}</span>
        </button>`; }).join("")}</div>`;
    if (gpFilter !== "All" && !pills.includes(gpFilter)) gpFilter = "All";
    $("#gp-filters").innerHTML = ["All", ...pills].map(c => `<button type="button" class="chip${c === gpFilter ? " is-active" : ""}" data-gp="${esc(c)}" aria-pressed="${c === gpFilter}">${esc(c)}</button>`).join("");
    const order = { Ongoing: 0, Planned: 1, Done: 2, "Not pursued": 3 };
    const shown = list.map(g => ({ g, k: (D.gpoaPlan || []).indexOf(g) }))
      .filter(x => gpFilter === "All" || gpKey(x.g.pillar || "Other") === gpKey(gpFilter))
      .sort((a, b) => order[gpStatus(a.g)] - order[gpStatus(b.g)] || gpPct(b.g) - gpPct(a.g));
    $("#gp-list").innerHTML = shown.map(({ g, k }) => {
      const st = gpStatus(g), p = gpPct(g), url = safeUrl(String(g.url || "").trim()), ok = url && (/^https:\/\//i.test(url) || /^#/.test(url)), ext = /^https:/i.test(url);
      return `<li class="gp-item is-${slugify(st)}">
        <span class="gp-st">${esc(st)}</span>
        <span class="gp-main">
          <strong${dp(`gpoaPlan.${k}.title`)}>${esc(g.title)}</strong>
          ${g.summary ? `<span class="gp-sum"${dp(`gpoaPlan.${k}.summary`)}>${esc(plainText(g.summary))}</span>` : ""}
          <span class="gp-meta">${[gpFilter === "All" && g.pillar ? esc(g.pillar) : "", g.lead ? esc(g.lead) : "", g.target ? (st === "Done" ? "Done " : "Target: ") + esc(g.target) : ""].filter(Boolean).join(" · ")}</span>
        </span>
        <span class="gp-side">${st === "Not pursued" ? "" : `<span class="gp-mini"><i style="width:${p}%"></i></span><span class="gp-num">${p}%</span>`}
          ${ok ? `<a class="gp-link" href="${esc(url)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${ext ? "See it ↗" : "See it →"}</a>` : ""}</span>
      </li>`;
    }).join("");
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-gp]"); if (b) { gpFilter = gpFilter === b.dataset.gp && b.classList.contains("gp-pillar") ? "All" : b.dataset.gp; renderGpoaProgress(); return; }
    const j = e.target.closest("[data-gp-go]"); if (j) { e.preventDefault(); const w = $("#gpoa-progress"); if (w) w.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
  });
  renderGpoaProgress();
  document.addEventListener("csc-access", () => setTimeout(renderGpoaProgress, 0));

  /* ---------- members hub ---------- */
  const ACCESS_TAG = { opro: "OPRO members", staff: "Admin, Marketing &amp; Comms" };
  const renderProcesses = () => {
    $("#processes").innerHTML = (D.members.processes || []).map((p, i) => {
      const url = safeUrl(p.url); const ready = url && url !== "#";
      return `
      <a${p.access ? ` data-access="${esc(p.access)}" hidden` : ""} class="process${ready ? "" : " is-pending"}${p.access ? " is-restricted" : ""}" href="${ready ? esc(url) : "#members"}" ${ready ? 'target="_blank" rel="noopener"' : 'aria-disabled="true"'}>
        <span class="process-owner"${dp(`members.processes.${i}.owner`)}>${esc(p.owner || "")}</span>${ACCESS_TAG[p.access] ? `<span class="access-tag">${ACCESS_TAG[p.access]}</span>` : ""}
        <strong${dp(`members.processes.${i}.title`)}>${esc(p.title)}</strong>
        <span class="process-text"${dp(`members.processes.${i}.text`)}>${esc(p.text || "")}</span>
        <span class="process-go">${ready ? "Open file ↗" : "Not available at the moment"}</span>
      </a>`;
    }).join("");
    if (lastAccessR) applyCards(lastAccessR);
  };
  let lastAccessR = null;
  const applyCards = R => {
    const staff = R.owner || R.admin || R.marketing || R.comms || R.promo;
    $$("[data-access]").forEach(c => { const a = c.dataset.access; c.hidden = !(a === "staff" ? staff : a === "opro" ? (staff || R.opro) : a === "inbox" ? !!(R.owner || R.admin || R.comms || R.eb) : true); });
  };
  renderProcesses();
  $("#processes").addEventListener("click", e => {
    const a = e.target.closest(".is-pending");
    if (a) e.preventDefault();
  });

  /* ---------- members sign-in ---------- */
  // Google Identity Services, limited to the UST domain. This is a sign-in gate for
  // convenience; the internal files stay private through their Google Drive sharing.
  const AUTH = D.members.auth || {};
  const SKEY = "csc-member-session";
  const domain = (AUTH.allowedDomain || "ust.edu.ph").toLowerCase();
  const getSession = () => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SKEY) || "null");
      if (s && s.preview && !window.CSC_SETUP_OK()) return null; // preview only in the preview copy / local testing
      return s && s.exp > Date.now() ? s : null;
    } catch (err) { return null; }
  };
  const setSession = s => { try { s ? sessionStorage.setItem(SKEY, JSON.stringify(s)) : sessionStorage.removeItem(SKEY); } catch (err) {} };
  const loginMsg = text => { const el = $("#login-msg"); el.textContent = text; el.hidden = !text; };
  const helpA = $("#login-help"); helpA.textContent = AUTH.helpEmail || D.contact.main; helpA.href = "mailto:" + helpA.textContent;

  /* ---------- member profiles: each member can personalize theirs ----------
     Saved in this browser, and also to the member's own private space when the site
     runs as the preview copy (data/users/<id>/, readable only by them). */
  const PF_COLORS = { navy: "#050342", gold: "#fec00f", tiger: "#e8732a", teal: "#0f7c86", rose: "#b8325a", violet: "#5b3fa6" };
  const PF_MAX = { nickname: 40, position: 60, office: 80, committee: 80, bio: 220, pronouns: 30 };
  const pfKey = s => "csc-profile-v1:" + String((s && s.email) || "").toLowerCase();
  let pfCache = {};
  const cleanPf = v => {
    const o = {};
    if (!v || typeof v !== "object") return o;
    Object.keys(PF_MAX).forEach(k => { if (typeof v[k] === "string" && v[k].trim()) o[k] = v[k].trim().slice(0, PF_MAX[k]); });
    if (typeof v.photo === "string" && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v.photo) && v.photo.length < 400000) o.photo = v.photo;
    if (typeof v.color === "string" && PF_COLORS[v.color]) o.color = v.color;
    return o;
  };
  const getPf = s => {
    if (!s) return {};
    const k = pfKey(s);
    if (!pfCache[k]) { try { pfCache[k] = cleanPf(JSON.parse(localStorage.getItem(k) || "null")); } catch (err) { pfCache[k] = {}; } }
    return pfCache[k];
  };
  let pfDb = null, pfUid = null, pfDbTried = false;
  const pfDocId = async s => "profile-" + (await sha256(String(s.email).toLowerCase())).slice(0, 24);
  const pfRemote = async () => {
    if (pfDbTried) return pfDb && pfUid;
    pfDbTried = true;
    const host = window.claude && typeof window.claude.use === "function" ? window.claude : window.CSC_FIRE;
    if (!host) return false;
    try {
      const [db, user] = await Promise.all([host.use("db"), host.use("user")]);
      if (!db || !user) return false;
      const id = await user.id(); if (!id) return false;
      pfDb = db; pfUid = id; return true;
    } catch (err) { return false; }
  };
  const loadRemotePf = async s => {
    if (!s || s.preview || !(await pfRemote())) return;
    try {
      const snap = await pfDb.collection("data/users/" + pfUid).doc(await pfDocId(s)).get();
      const data = snap && (typeof snap.data === "function" ? snap.data() : snap.data);
      if (data && data.profile) {
        const v = cleanPf(data.profile), k = pfKey(s);
        pfCache[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (err) {}
        renderBadge(); if (!pfEditing) renderProfile();
      }
    } catch (err) {}
  };
  const savePf = async (s, v) => {
    const k = pfKey(s), clean = cleanPf(v);
    pfCache[k] = clean;
    let local = true; try { localStorage.setItem(k, JSON.stringify(clean)); } catch (err) { local = false; }
    let remote = false;
    if (!s.preview && await pfRemote()) {
      try { await pfDb.collection("data/users/" + pfUid).doc(await pfDocId(s)).set({ profile: clean, email: String(s.email).toLowerCase(), updatedAt: Date.now() }); remote = true; } catch (err) {}
    }
    return remote ? "Saved to your account, so it shows on your other devices too." : local ? "Saved on this browser." : "Couldn't save here. Your browser may be blocking storage.";
  };
  const shownName = s => { const p = getPf(s); return p.nickname || s.name || (s.preview ? "Preview account" : String(s.email).split("@")[0]); };
  const userInitials = s => { const n = String((s && (getPf(s).nickname || s.name)) || "").trim(); const src0 = n || String((s && s.email) || "?").split("@")[0].replace(/[._-]+/g, " "); return src0.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?"; };
  const avatarHtml = (s, cls) => {
    const p = getPf(s);
    if (p.photo) return `<img class="${cls}" src="${esc(p.photo)}" alt="">`;
    return s && s.picture && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(s.picture)
      ? `<img class="${cls}" src="${esc(s.picture)}" alt="" referrerpolicy="no-referrer">`
      : `<span class="${cls} is-initials">${esc(userInitials(s))}</span>`;
  };
  // shrink an uploaded photo to a 320px square so it stays small
  const squarePhoto = file => new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type)) { rej(new Error("type")); return; }
    if (file.size > 12e6) { rej(new Error("size")); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const n = 320, c = document.createElement("canvas"); c.width = c.height = n;
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2.6;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
      g.drawImage(img, sx, Math.max(0, sy), side, side, 0, 0, n, n);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("read")); };
    img.src = url;
  });
  let pfEditing = false;
  // log out of the Members Hub (and Admin, if signed in there) on this browser
  const logOut = () => {
    pfEditing = false;
    setSession(null);
    try { sessionStorage.removeItem("csc-admin-session"); sessionStorage.removeItem("csc-after-login"); } catch (err) {}
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (err) {}
    window.CSC_ACCESS = null;
    document.dispatchEvent(new CustomEvent("csc-logout"));
    loginMsg("You've logged out. Sign in again to open the Members Hub.");
    if (location.hash !== "#members") location.hash = "members"; else renderHub();
  };
  window.CSC_LOGOUT = logOut;
  // a log-out button asks twice when Admin has unsaved changes
  const wireLogout = btn => {
    if (!btn) return;
    btn.addEventListener("click", () => {
      if (window.CSC_ADMIN_DIRTY && window.CSC_ADMIN_DIRTY() && !btn.dataset.sure) {
        btn.dataset.sure = "1"; const t = btn.textContent; btn.textContent = "Unsaved Admin changes. Click again to log out";
        setTimeout(() => { delete btn.dataset.sure; btn.textContent = t; }, 4000); return;
      }
      logOut();
    });
  };
  let lastRoles = { owner: false, admin: false, marketing: false, comms: false, office: false };
  const officeOptions = () => {
    const seen = new Set(), out = [];
    (D.officers || []).forEach(o => { if (o && o.office && !seen.has(o.office)) { seen.add(o.office); out.push(o.office); } });
    ["Central Board"].forEach(x => { if (!seen.has(x)) out.push(x); });
    return out;
  };
  const renderProfile = () => {
    const s = getSession(), el = $("#profile-card"); if (!el) return;
    const h1 = $("#pf-h1"), ld = $("#pf-lead");
    if (h1) h1.textContent = s ? "My Profile" : "Sign In";
    if (ld) ld.textContent = s ? "The account you're signed in with, and what it can open on this site." : "Sign in with your UST account to open your profile and the Members Hub.";
    el.hidden = !s; if (el.closest(".section")) el.closest(".section").hidden = !s;
    if (!s) { el.innerHTML = ""; pfEditing = false; return; }
    const p = getPf(s);
    el.style.setProperty("--pf-accent", PF_COLORS[p.color || "gold"]);
    if (pfEditing) { renderProfileEditor(s, p, el); return; }
    const r = lastRoles, roles = [];
    if (s.preview) roles.push("Set-up mode");
    if (r.owner) roles.push("Owner");
    if (r.admin) roles.push("Admin access");
    if (r.marketing) roles.push("Marketing access");
    if (r.comms) roles.push("Communications access");
    if (r.office) roles.push("Office account");
    if (!roles.length) roles.push("CSC member");
    const until = new Date(s.exp).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const opens = [["#members", "Members Hub", "Internal processes and the UJRF"], ["#requests", "Requests & reports", "HR reports and office requests"]];
    if (r.owner || r.admin || s.preview) opens.push(["#admin", "Admin", "Edit every part of the site and manage access"]);
    else if (r.marketing || r.comms) opens.push(["#admin", "Admin", r.comms ? "Posts and Services" : "Posts"]);
    if (r.owner || r.admin || r.comms || r.eb || s.preview) opens.push(["#inbox", "Messages", "Students' messages to the Communications and Internal Affairs Committee"]);
    const where = [p.position, p.committee, p.office].filter(Boolean);
    el.innerHTML = `
      <div class="pf-banner" aria-hidden="true"></div>
      <div class="pf-head">
        ${avatarHtml(s, "pf-avatar")}
        <button type="button" class="btn btn-ghost btn-sm pf-edit" id="profile-edit">Edit profile</button>
      </div>
      <div class="pf-id">
        <h2 class="pf-name">${esc(shownName(s))}${p.pronouns ? ` <span class="pf-pronouns">(${esc(p.pronouns)})</span>` : ""}</h2>
        ${where.length ? `<p class="pf-where">${where.map(esc).join(" · ")}</p>` : ""}
        <p class="pf-email">${esc(s.email)}</p>
        <p class="pf-roles">${roles.map(x => `<span class="pf-role">${esc(x)}</span>`).join("")}</p>
      </div>
      ${p.bio ? `<p class="pf-bio">${esc(p.bio)}</p>` : `<p class="pf-bio is-empty">No bio yet. Use Edit profile to add your position, committee and a short bio.</p>`}
      <p class="pf-saved" id="pf-saved" role="status" aria-live="polite"></p>
      <dl class="pf-facts">
        <div><dt>Signed in with</dt><dd>${s.preview ? "No Google sign-in (set-up mode)" : "Google"}</dd></div>
        <div><dt>Signed in until</dt><dd>${esc(until)} on this browser</dd></div>
      </dl>
      <h3 class="pf-h">You Can Open</h3>
      <ul class="pf-links">${opens.map(([h, t, d]) => `<li><a href="${h}"><strong>${esc(t)}</strong><span>${esc(d)}</span><span class="pf-go" aria-hidden="true">→</span></a></li>`).join("")}</ul>
      <div class="pf-actions">
        <button type="button" class="btn btn-primary pf-logout" id="profile-logout">Log out</button>
        <p class="muted pf-note">Logging out signs you out of the Members Hub and Admin on this browser. Using a shared computer? Always log out when you're done.</p>
      </div>`;
    wireLogout($("#profile-logout"));
    ["#profile-edit", "#profile-edit-2"].forEach(id => { const b = $(id); if (b) b.addEventListener("click", () => { pfEditing = true; renderProfile(); const f = $("#pf-nickname"); if (f) f.focus(); }); });
  };
  const renderProfileEditor = (s, p, el) => {
    let draft = Object.assign({}, p);
    const opts = officeOptions();
    const field = (k, label, hint, ph) => `
      <div class="pf-field"><label for="pf-${k}">${label}</label>
        <input id="pf-${k}" data-pf="${k}" maxlength="${PF_MAX[k]}" value="${esc(draft[k] || "")}" placeholder="${esc(ph || "")}"${hint ? ` aria-describedby="pf-${k}-h"` : ""}>
        ${hint ? `<small id="pf-${k}-h">${hint}</small>` : ""}</div>`;
    el.innerHTML = `
      <div class="pf-banner" aria-hidden="true"></div>
      <h2 class="pf-edit-h">Edit Your Profile</h2>
      <p class="muted pf-edit-lead">This is how you'll appear in the Members Hub. Your Google account and access level don't change.</p>
      <form class="pf-form" id="pf-form" novalidate>
        <div class="pf-photo-row">
          <span id="pf-photo-prev">${avatarHtml(Object.assign({}, s, { _: 1 }), "pf-avatar")}</span>
          <div class="pf-photo-btns">
            <label class="btn btn-ghost pf-upload">Upload a photo<input type="file" accept="image/*" id="pf-photo" hidden></label>
            <button type="button" class="linkish" id="pf-photo-rm"${draft.photo ? "" : " hidden"}>Use my Google photo instead</button>
            <small class="pf-photo-msg" id="pf-photo-msg">A square photo works best. It's cropped and resized on your device.</small>
          </div>
        </div>
        <div class="pf-grid">
          ${field("nickname", "Display name", "What the hub calls you. Leave empty to use your Google name.", s.name || "")}
          ${field("pronouns", "Pronouns (optional)", "", "she/her")}
          ${field("position", "Position", "", "Like Director or Coordinator")}
          <div class="pf-field"><label for="pf-office">Office</label>
            <select id="pf-office" data-pf="office"><option value="">Not set</option>${opts.map(o => `<option${o === draft.office ? " selected" : ""}>${esc(o)}</option>`).join("")}${draft.office && !opts.includes(draft.office) ? `<option selected>${esc(draft.office)}</option>` : ""}</select></div>
          ${field("committee", "Committee", "", "Like Creatives and Design Committee")}
        </div>
        <div class="pf-field"><label for="pf-bio">Short bio</label>
          <textarea id="pf-bio" data-pf="bio" rows="3" maxlength="${PF_MAX.bio}" aria-describedby="pf-bio-h">${esc(draft.bio || "")}</textarea>
          <small id="pf-bio-h"><span id="pf-bio-n">${(draft.bio || "").length}</span>/${PF_MAX.bio} characters</small></div>
        <fieldset class="pf-colors"><legend>Profile color</legend>
          ${Object.keys(PF_COLORS).map(c => `<label class="pf-swatch" style="--sw:${PF_COLORS[c]}"><input type="radio" name="pf-color" value="${c}"${(draft.color || "gold") === c ? " checked" : ""}><span class="sr-only">${c}</span></label>`).join("")}
        </fieldset>
        <div class="pf-form-actions">
          <button type="submit" class="btn btn-primary">Save profile</button>
          <button type="button" class="btn btn-ghost" id="pf-cancel">Cancel</button>
          <button type="button" class="linkish pf-reset" id="pf-reset">Reset to my Google details</button>
        </div>
      </form>`;
    // show the Google photo/initials when the custom one is removed
    const basePrev = () => s.picture && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(s.picture) ? `<img class="pf-avatar" src="${esc(s.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="pf-avatar is-initials">${esc(((draft.nickname || s.name || s.email.split("@")[0]).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("")) || "?")}</span>`;
    const paintPrev = () => { $("#pf-photo-prev").innerHTML = draft.photo ? `<img class="pf-avatar" src="${esc(draft.photo)}" alt="">` : basePrev(); $("#pf-photo-rm").hidden = !draft.photo; };
    paintPrev();
    el.querySelectorAll("[data-pf]").forEach(inp => inp.addEventListener("input", () => {
      draft[inp.dataset.pf] = inp.value;
      if (inp.dataset.pf === "bio") $("#pf-bio-n").textContent = inp.value.length;
      if (inp.dataset.pf === "nickname" && !draft.photo) paintPrev();
    }));
    el.querySelectorAll('input[name="pf-color"]').forEach(r => r.addEventListener("change", () => { draft.color = r.value; el.style.setProperty("--pf-accent", PF_COLORS[r.value]); }));
    $("#pf-photo").addEventListener("change", async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const msg = $("#pf-photo-msg");
      try { draft.photo = await squarePhoto(f); paintPrev(); msg.textContent = "Photo ready. Save to keep it."; }
      catch (err) { msg.textContent = err.message === "size" ? "That photo is too large. Please use one under 12 MB." : "That file couldn't be read as a photo. Try a JPG or PNG."; }
      e.target.value = "";
    });
    $("#pf-photo-rm").addEventListener("click", () => { delete draft.photo; paintPrev(); $("#pf-photo-msg").textContent = "Your Google photo will be used."; });
    $("#pf-cancel").addEventListener("click", () => { pfEditing = false; renderProfile(); $("#profile-edit") && $("#profile-edit").focus(); });
    const resetBtn = $("#pf-reset");
    resetBtn.addEventListener("click", async () => {
      if (!resetBtn.dataset.sure) { resetBtn.dataset.sure = "1"; resetBtn.textContent = "Click again to clear your profile"; setTimeout(() => { delete resetBtn.dataset.sure; resetBtn.textContent = "Reset to my Google details"; }, 4000); return; }
      const note = await savePf(s, {}); pfEditing = false; renderBadge(); renderProfile(); const m = $("#pf-saved"); if (m) m.textContent = "Profile reset. " + note;
    });
    $("#pf-form").addEventListener("submit", async e => {
      e.preventDefault();
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "Saving…";
      const note = await savePf(s, draft);
      pfEditing = false; renderBadge(); renderProfile();
      const m = $("#pf-saved"); if (m) m.textContent = note;
      $("#profile-edit") && $("#profile-edit").focus();
    });
  };
  const renderBadge = () => {
    const s = getSession(), a = $("#mb-avatar"), btn = $(".members-btn"); if (!a) return;
    a.hidden = !s; a.innerHTML = s ? avatarHtml(s, "mb-av") : "";
    btn.classList.toggle("is-signed", !!s);
    btn.setAttribute("href", "#profile");
    btn.setAttribute("aria-label", s ? `My profile (${s.email})` : "Members Hub");
  };

  const renderHub = () => {
    const s = getSession();
    $("#hub-login").hidden = !!s;
    $("#hub-content").hidden = !s;
    const u = $("#hub-user");
    u.hidden = !s;
    const line = s ? `Signed in as <a href="#profile" class="hub-me"><strong>${esc(s.email)}</strong></a>${s.preview ? " (preview)" : ""} · <button type="button" class="linkish hub-logout">Log out</button>` : "";
    u.innerHTML = line;
    $$(".hub-user-copy").forEach(el => { el.innerHTML = line; });
    $$(".hub-logout").forEach(wireLogout);
    if (s) {
      let next = null;
      try { next = sessionStorage.getItem("csc-after-login"); sessionStorage.removeItem("csc-after-login"); } catch (err) {}
      if (next && next !== "members" && next !== "profile" && (location.hash === "#members" || location.hash === "#profile")) location.hash = next;
    }
    applyAccess(s);
    recheck(s);
    renderBadge(); renderProfile();
    if (s) loadRemotePf(s);
    if (!s) initGoogle();
  };
  // Roles: owner and admin have every Admin tab; marketing has Home and Council; comms has
  // Posts and Services. Cards marked access: "staff" show to anyone with one of these roles.
  const applyAccess = async s => {
    const cards = $$("[data-access]");
    const R = { owner: false, admin: false, marketing: false, comms: false, office: false, opro: false };
    if (s && s.preview) { R.owner = true; R.admin = true; }   // set-up mode (before Google sign-in is switched on) sees everything
    else if (s && s.email) {
      try {
        const h = await sha256(s.email.toLowerCase()), A = (D.members && D.members.admin) || {};
        R.owner = OWNERS().includes(h);
        R.admin = lower(A.adminSha256).includes(h);
        R.marketing = lower(A.marketingSha256).includes(h);
        R.comms = lower(A.commsSha256).includes(h);
        R.promo = lower(A.promoSha256).includes(h);
        R.mkdir = lower(A.mkdirSha256).includes(h);
        R.commsdir = lower(A.commsdirSha256).includes(h);
        if (R.mkdir) R.marketing = true;
        if (R.commsdir) R.comms = true;
        R.eb = lower(A.ebSha256).includes(h);
        R.office = lower(AUTH.officeSha256).includes(h);
        R.opro = lower(AUTH.oproSha256).includes(h);
      } catch (err) {}
    }
    const staff = R.owner || R.admin || R.marketing || R.comms || R.promo;
    lastRoles = R; renderProfile();
    lastAccessR = R; applyCards(R);
    window.CSC_CAN_EDIT = R.owner || R.admin;   // the in-page editor changes any page text, so admins only
    window.CSC_ACCESS = { opro: staff, staff, owner: R.owner, admin: R.admin, marketing: R.marketing, comms: R.comms, promo: !!(R.promo || R.marketing), mkdir: !!R.mkdir, commsdir: !!R.commsdir, eb: !!R.eb, name: String((s && !s.preview && s.name) || ""), email: (s && !s.preview && s.email) ? String(s.email).toLowerCase() : "" };   // for scripts that load later
    document.dispatchEvent(new CustomEvent("csc-access", { detail: window.CSC_ACCESS }));
  };

  const b64url = str => decodeURIComponent(atob(str.replace(/-/g, "+").replace(/_/g, "/")).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join(""));
  const sha256 = async text => {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  };
  // Who may open the hub: UST accounts on the members list (or anyone at UST when the list
  // is empty), Admin, Marketing and Communications members, the office accounts, and the owners. Owners manage these lists in Admin.
  const lower = a => (a || []).map(x => String(x).toLowerCase());
  const OWNERS = () => lower(((D.members && D.members.admin) || {}).ownerSha256);
  const isSpecial = h => lower(AUTH.officeSha256).includes(h) || OWNERS().includes(h);
  const hasHubAccess = (h, inDomain) => {
    if (isSpecial(h)) return true;
    if (!inDomain) return false;
    const list = lower(AUTH.allowlistSha256);
    const A = (D.members && D.members.admin) || {};
    return !list.length || list.includes(h) || ["adminSha256", "marketingSha256", "commsSha256", "promoSha256", "ebSha256"].some(k => lower(A[k]).includes(h));
  };
  // re-check a saved sign-in against the current lists, so removing someone takes effect
  const recheck = async s => {
    if (!s || s.preview || !s.email) return;
    try {
      const h = await sha256(s.email.toLowerCase());
      const inDomain = s.email.toLowerCase().endsWith("@" + domain);
      if (!hasHubAccess(h, inDomain)) { setSession(null); loginMsg("Your Members Hub access has been removed. Email " + helpA.textContent + " if this is a mistake."); renderHub(); }
    } catch (err) {}
  };
  window.CSC_RECHECK_HUB = () => recheck(getSession());
  const onCredential = async resp => {
    try {
      const claims = JSON.parse(b64url(resp.credential.split(".")[1]));
      const email = String(claims.email || "").toLowerCase();
      const inDomain = email.endsWith("@" + domain) && String(claims.hd || "").toLowerCase() === domain;
      if (!claims.email_verified) { loginMsg("Google couldn't confirm that email address. Please try again."); return; }
      const h = await sha256(email);
      if (!inDomain && !isSpecial(h)) { loginMsg(`Please use your @${domain} Google account, or a CSC office account.`); return; }
      if (!hasHubAccess(h, inDomain)) {
        loginMsg(`${email} isn't on the CSC members list yet. Email ${helpA.textContent} to be added.`); return;
      }
      setSession({ email, name: claims.name || "", picture: String(claims.picture || ""), exp: Date.now() + (AUTH.sessionHours || 8) * 3600e3 });
      if (window.CSC_FIRE) window.CSC_FIRE.signIn(resp.credential);   // live saves and profiles on the site's own address
      loginMsg(""); renderHub();
    } catch (err) { loginMsg("Sign-in didn't complete. Please try again."); }
  };

  let gsiLoading = false;
  const initGoogle = () => {
    if (!AUTH.googleClientId) { $("#login-setup").hidden = false; const pb = $("#hub-preview"); if (pb) { window.CSC_SETUP_LABEL(pb); pb.hidden = !window.CSC_SETUP_OK(); } return; }
    $("#login-setup").hidden = !window.CSC_SETUP_OK();
    const start = () => {
      try {
        google.accounts.id.initialize({ client_id: AUTH.googleClientId, callback: onCredential, ux_mode: "popup", auto_select: false });   // no "hd" hint: office Gmail accounts sign in too
        $("#gsi-slot").innerHTML = "";
        google.accounts.id.renderButton($("#gsi-slot"), { theme: "filled_blue", size: "large", shape: "pill", text: "signin_with", width: 280 });
      } catch (err) { loginMsg("Google sign-in couldn't start here. Open the site from its own web address."); }
    };
    if (window.google && google.accounts && google.accounts.id) { start(); return; }
    if (gsiLoading) return;
    gsiLoading = true;
    const sc = document.createElement("script");
    sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
    sc.onload = start;
    sc.onerror = () => loginMsg("Google sign-in couldn't load. Check your connection, or open the site from its own web address.");
    document.head.appendChild(sc);
  };
  $("#hub-preview").addEventListener("click", () => {
    if (!window.CSC_SETUP_OK()) return; // preview only in the preview copy / local testing
    setSession({ email: "preview@" + domain, preview: true, exp: Date.now() + 3600e3 });
    renderHub();
  });
  renderHub();

  /* ---------- Requests & reports (members only) ---------- */
  const HR = D.hr;
  const renderHrIntro = () => { $("#hr-intro").textContent = D.hr.intro; $("#hr-intro").dataset.path = "hr.intro"; };
  renderHrIntro();
  $("#req-hr").innerHTML = HR.reports.map((r, i) => `
    <a class="process hr-card${r.tag === "Confidential" ? " is-confidential" : ""}${r.featured ? " is-featured" : ""}" href="#request-form" data-req="hr:${i}">
      <span class="process-owner"${dp(`hr.reports.${i}.tag`)}>${esc(r.tag)}</span>
      <strong${dp(`hr.reports.${i}.title`)}>${esc(r.title)}</strong>
      <span class="process-text"${dp(`hr.reports.${i}.text`)}>${esc(r.text)}</span>
      <span class="process-go">${r.featured ? "File a report" : "Fill in the report"} <span aria-hidden="true">→</span></span>
    </a>`).join("");
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-req]");
    if (!a) return;
    try { sessionStorage.setItem("csc-req-sel", a.dataset.req); } catch (err) {}
    window.CSC_REQ_SEL = a.dataset.req;
  });

  const F = (id, label, type = "text", extra = {}) => Object.assign({ id, label, type }, extra);
  const who = [F("name", "Your full name", "text", { req: 1 }), F("email", "Your UST email", "email", { req: 1 })];
  const fromF = F("from", "Your office or committee", "text", { req: 1 });
  const PUB_FIELDS = {
    grievance: [...who,
      F("college", "Your college or faculty", "text", { req: 1 }),
      F("category", "What is your concern about?", "select", { req: 1, options: ["Academics", "Campus facilities", "Student services and offices", "Student rights and welfare", "Organizations and student councils", "Safety and security", "Others"] }),
      F("subject", "Subject", "text", { req: 1, hint: "A short title for your concern." }),
      F("what", "Your concern", "textarea", { req: 1, rows: 6, hint: "What happened, where, when, and who is involved. Stick to the facts." }),
      F("action", "What would you like the council to do?", "textarea", { rows: 3 }),
      F("links", "Supporting files", "textarea", { rows: 2, hint: "Google Drive links to screenshots or documents, if any." })],
    lost: [...who,
      F("item", "What did you lose?", "text", { req: 1, hint: "For example: blue tumbler, ID lace, black umbrella." }),
      F("describe", "Describe it", "textarea", { req: 1, rows: 4, hint: "Colour, brand, marks, stickers, what's inside." }),
      F("where", "Where did you last have it?", "text", { req: 1 }),
      F("date", "When did you lose it?", "date", { req: 1 })],
    found: [...who,
      F("item", "What did you find?", "text", { req: 1 }),
      F("where", "Where did you find it?", "text", { req: 1 }),
      F("date", "When did you find it?", "date", { req: 1 }),
      F("now", "Where is it now?", "select", { req: 1, options: ["I'll bring it to the CSC office", "Already surrendered to the CSC office", "Surrendered to another office or security post"] }),
      F("notes", "Notes", "textarea", { rows: 3, hint: "Leave out private details (like ID numbers) so only the true owner can describe them." })]
  };
  const SS = D.studentServices;
  PUB_FIELDS.redtag = [
    F("name", "Your name", "text", { hint: "Optional. Leave it empty if you'd rather not say, though the council can follow up better if you give it." }),
    F("email", "Your UST email", "email", { req: 1, hint: "So the council can check on you. Only the officers handling your report see it." }),
    F("college", "Your college or faculty", "text"),
    F("whom", "Who was red-tagged?", "select", { req: 1, options: ["Me", "My organization or council", "Another student", "A group of students", "Someone else"] }),
    F("date", "When did it happen?", "date", { req: 1 }),
    F("where", "Where did it happen?", "text", { req: 1, hint: "A place on campus, or the platform and page, like a Facebook page, group or comment section." }),
    F("what", "What happened?", "textarea", { req: 1, rows: 6, hint: "What was said or done, word for word if you can. Stick to the facts." }),
    F("by", "Who did it, if known?", "text", { hint: "A person, account, page or group." }),
    F("links", "Proof", "textarea", { rows: 3, hint: "Links to the post, and Google Drive links to screenshots or photos." }),
    F("safe", "Do you feel safe right now?", "select", { req: 1, options: ["Yes", "Not sure", "No, I need help soon"] })];
  PUB_FIELDS.report = [
    F("name", "Your name", "text", { hint: "Optional, though the council can follow up better if you give it." }),
    F("email", "Your UST email", "email", { req: 1, hint: "So the council can reply to you." }),
    F("college", "Your college or faculty", "text"),
    F("about", "What are you reporting?", "select", { req: 1, options: ["A CSC officer or staff member", "A campus facility or safety issue", "Something else"] }),
    F("subject", "Subject", "text", { req: 1, hint: "A few words, like Broken light at the Plaza Mayor." }),
    F("date", "When did it happen?", "date"),
    F("where", "Where?", "text", { hint: "A place on campus, or a platform and page." }),
    F("what", "What happened?", "textarea", { req: 1, rows: 6, hint: "What was said or done, or what's wrong. Stick to the facts." }),
    F("links", "Proof", "textarea", { rows: 3, hint: "Optional. Links to posts, and Google Drive links to screenshots or photos." })];
  const PUB = {
    grievance: { title: "File a grievance", kind: "Grievance Desk", text: "Tell the Grievance and Student Welfare Committee about your concern.", get to() { return D.studentServices.grievanceEmail; }, toName: "Grievance and Student Welfare Committee (Office of the President)", subject: v => `[CSC Grievance] ${v.category} - ${v.subject}`, confidential: true },
    lost: { title: "Report a lost item", kind: "Lost and Found", text: "We'll match your report with found items and contact you.", get to() { return D.studentServices.lostFoundEmail; }, toName: "UST Central Student Council", subject: v => `[Lost item] ${v.item} - ${v.name}` },
    redtag: { title: "Report a Red-Tagging Incident", kind: "Student rights and welfare", text: "Tell the council what happened. Your report is handled confidentially.", get to() { return D.contact.main; }, toName: "UST Central Student Council", subject: v => `[CSC Red-Tagging Report] ${v.whom} - ${v.date}${v.safe === "No, I need help soon" ? " - NEEDS HELP SOON" : ""}`, confidential: true },
    report: { title: "Report to the CSC", kind: "For the student body", text: "Tell the council what happened. Your report is handled confidentially.", get to() { return D.contact.main; }, toName: "UST Central Student Council", subject: v => `[CSC Report] ${v.about} - ${v.subject}` },
    found: { title: "Report a found item", kind: "Lost and Found", text: "Thank you for helping a fellow Thomasian. Please bring the item to the CSC office.", get to() { return D.studentServices.lostFoundEmail; }, toName: "UST Central Student Council", subject: v => `[Found item] ${v.item} - ${v.where}` }
  };
  const renderLfIntro = () => { $("#lf-intro").textContent = D.studentServices.lostFoundIntro; $("#lf-intro").dataset.path = "studentServices.lostFoundIntro"; };
  renderLfIntro();
  const renderFound = () => {
  // claimed items leave the list and show under Recently claimed for 30 days (item and date only)
  const all = D.studentServices.foundItems.map((it, i) => ({ it, i }));
  const waiting = all.filter(x => !x.it.claimed);
  const dayMs = 864e5, today = new Date(new Date().toDateString()).getTime();
  const claimed = all.filter(x => x.it.claimed && (!x.it.claimedDate || today - new Date(x.it.claimedDate + "T00:00").getTime() <= 30 * dayMs))
    .sort((a, b) => String(b.it.claimedDate || "9").localeCompare(String(a.it.claimedDate || "9")));
  const cl = $("#lf-claimed"), clh = $("#lf-claimed-head");
  if (cl) {
    cl.innerHTML = claimed.map(({ it, i }) => `<li><span class="lf-tick" aria-hidden="true"></span><strong${dp(`studentServices.foundItems.${i}.item`)}>${esc(it.item)}</strong>${it.claimedDate ? `<time datetime="${esc(it.claimedDate)}">Claimed ${esc(fmtDate(it.claimedDate))}</time>` : "<time>Claimed</time>"}</li>`).join("");
    cl.hidden = clh.hidden = !claimed.length;
  }
  $("#lf-items").innerHTML = waiting.length
    ? waiting.map(({ it, i }) => { const ph = it.photo ? src(it.photo) : "", fs = /^fsimg:/i.test(it.photo || "");
        return `<li${it.photo ? ' class="has-photo"' : ""}>${it.photo ? `<button type="button" class="lf-photo" data-photo="${esc(fs ? "" : ph)}" data-cap="${esc(it.item)}" aria-label="See the photo of ${esc(it.item)}"><img src="${esc(ph)}" alt=""${fs ? ` data-fsimg="${esc(it.photo)}"` : ""} loading="lazy"></button>` : ""}
          <div class="lf-info"><strong${dp(`studentServices.foundItems.${i}.item`)}>${esc(it.item)}</strong><span${dp(`studentServices.foundItems.${i}.where`)}>${esc(it.where)}</span>${it.date ? `<time datetime="${esc(it.date)}">${esc(fmtDate(it.date))}</time>` : ""}</div></li>`; }).join("")
    : '<li class="lf-empty">No unclaimed items right now. Report a lost item and we\'ll let you know if it turns up.</li>';
  };
  renderFound();
  const HR_FIELDS = {
    "report-member": [...who, fromF,
      F("member", "Name of the member you're reporting", "text", { req: 1 }),
      F("memberOffice", "Their office or committee", "text"),
      F("when", "When did it happen?", "date"),
      F("what", "What happened?", "textarea", { req: 1, rows: 6, hint: "Describe the facts: what was said or done, where, and who was present." }),
      F("evidence", "Evidence or witnesses", "textarea", { rows: 3, hint: "Names of witnesses, or links to screenshots and files (Google Drive)." })],
    "absence": [...who, fromF,
      F("event", "Meeting, event or duty you'll miss", "text", { req: 1 }),
      F("date", "Date", "date", { req: 1 }),
      F("reason", "Reason", "textarea", { req: 1, rows: 4 })],
    "attendance": [...who,
      F("committee", "Committee", "text", { req: 1 }),
      F("event", "Meeting or event", "text", { req: 1 }),
      F("date", "Date", "date", { req: 1 }),
      F("present", "Present", "textarea", { rows: 4, hint: "One name per line." }),
      F("absent", "Absent or excused", "textarea", { rows: 3, hint: "One name per line, with the reason if known." }),
      F("notes", "Notes", "textarea", { rows: 2 })],
    "leave": [...who, fromF,
      F("start", "Leave starts", "date", { req: 1 }),
      F("end", "Leave ends", "date"),
      F("reason", "Reason", "textarea", { req: 1, rows: 4 }),
      F("cover", "Who will cover your tasks?", "text")],
    "feedback": [...who,
      F("about", "Feedback about", "select", { req: 1, options: ["An office", "A committee", "The council as a whole", "Other"] }),
      F("which", "Which office or committee?", "text"),
      F("feedback", "Your feedback", "textarea", { req: 1, rows: 6 })],
    "resignation": [...who,
      F("position", "Position and committee you're resigning from", "text", { req: 1 }),
      F("effective", "Effective date", "date", { req: 1 }),
      F("reason", "Reason", "textarea", { rows: 4 }),
      F("handover", "Turnover notes", "textarea", { rows: 3, hint: "Pending tasks, files and who should take them over." })]
  };
  let current = null;
  const renderRequestForm = () => {
    let sel = window.CSC_REQ_SEL;
    try { sel = sel || sessionStorage.getItem("csc-req-sel"); } catch (err) {}
    const [kind, idx] = String(sel || "").split(":");
    const isPub = kind === "pub" && PUB[idx];
    const item = isPub ? Object.assign({ id: idx }, PUB[idx]) : (kind === "hr" && /^\d+$/.test(idx || "")) ? HR.reports[+idx] : null;
    if (!item) { location.hash = "services"; return; }
    const isHR = !isPub;
    const fields = isPub ? PUB_FIELDS[idx] : (HR_FIELDS[item.id] || HR_FIELDS.feedback);
    const to = isPub ? item.to : D.hr.email;
    current = { isHR, isPub, item, fields, to };
    const back = isPub ? (idx === "grievance" ? ["#grievance", "Grievance Desk"] : idx === "redtag" ? ["#redtag", "Red-Tagging Reports"] : idx === "report" ? ["#report", "Report to the CSC"] : ["#lost-found", "Lost and Found"]) : ["#requests", "Requests & reports"];
    $("#rf-back").href = back[0]; $("#rf-back").textContent = "← " + back[1];
    $("#rf-back2").href = back[0]; $("#rf-back2").textContent = "← Back to " + back[1];
    $("#rf-kind").textContent = isPub ? item.kind : `HR report · ${item.tag}`;
    $("#rf-title").textContent = item.title;
    $("#rf-lead").textContent = item.text;
    $("#rf-to").innerHTML = `${esc(isPub ? item.toName : "Human Resources Committee (Office of the Chief-of-Staff)")}<br><strong>${esc(to).replace("@", "<wbr>@")}</strong>`;
    $("#rf-private").textContent = isPub ? "The Grievance and Student Welfare Committee handles your concern confidentially. Your email address will show as the sender." : "Only the HR heads read these reports. Your email address will show as the sender.";
    $("#rf-private").hidden = !((isHR && item.tag === "Confidential") || (isPub && item.confidential));
    const s = getSession();
    $("#rf-form").innerHTML = fields.map(f => {
      const req = f.req ? ' required aria-required="true"' : "";
      const hint = f.hint ? `<span class="rf-hint" id="rf-${f.id}-hint">${esc(f.hint)}</span>` : "";
      const lab = `<label class="rf-label" for="rf-${f.id}">${esc(f.label)}${f.req ? ' <span class="rf-req" aria-hidden="true">*</span>' : ""}</label>`;
      const desc = ` aria-describedby="${f.hint ? `rf-${f.id}-hint ` : ""}rf-${f.id}-err"`;
      let input;
      if (f.type === "textarea") input = `<textarea id="rf-${f.id}" name="${f.id}" rows="${f.rows || 4}"${req}${desc}></textarea>`;
      else if (f.type === "select") input = `<select id="rf-${f.id}" name="${f.id}"${req}${desc}><option value="">Choose one</option>${f.options.map(o => `<option>${esc(o)}</option>`).join("")}</select>`;
      else input = `<input id="rf-${f.id}" name="${f.id}" type="${f.type}"${req}${desc}${f.type === "email" ? ' autocomplete="email" inputmode="email"' : f.id === "name" ? ' autocomplete="name"' : ""}>`;
      return `<div class="rf-field">${lab}${hint}${input}<span class="rf-err" id="rf-${f.id}-err" aria-live="polite"></span></div>`;
    }).join("") + `
      <p class="rf-note"><span class="rf-req">*</span> Required</p>
      <button type="submit" class="btn btn-primary rf-submit">Send ${isPub && item.id === "grievance" ? "grievance" : "report"}</button>`;
    if (isPub && item.id === "redtag") $("#rf-private").textContent = "The council handles red-tagging reports confidentially. Your email address will show as the sender, and only the officers who handle the report see who sent it.";
    if (s && !s.preview) { const em = $("#rf-email"); if (em) em.value = s.email; }
    $("#rf-form").hidden = false; $("#rf-done").hidden = true;
    $(".rf-side").hidden = false;
  };
  $("#rf-form").addEventListener("submit", e => {
    e.preventDefault();
    if (!current) return;
    let ok = true, first = null;
    const val = {};
    current.fields.forEach(f => {
      const el = $(`#rf-${f.id}`), err = $(`#rf-${f.id}-err`);
      const v = (el.value || "").trim(); val[f.id] = v;
      let msg = "";
      if (f.req && !v) msg = "Please fill this in.";
      else if (f.type === "email" && v && !/^[^\s@]+@ust\.edu\.ph$/i.test(v)) msg = "Use your @ust.edu.ph email.";
      err.textContent = msg; el.setAttribute("aria-invalid", msg ? "true" : "false");
      if (msg) { ok = false; if (!first) first = el; }
    });
    if (!ok) { first.focus(); return; }
    const { isHR, isPub, item, fields, to } = current;
    const subject = isPub ? item.subject(val) : `[CSC HR] ${item.title} - ${val.name}`;
    const lines = fields.filter(f => val[f.id]).map(f => f.type === "textarea" ? `${f.label}:\n${val[f.id]}\n` : `${f.label}: ${val[f.id]}`);
    const body = `${item.title}\n${"-".repeat(30)}\n\n${lines.join("\n")}\n\nSent from the UST CSC website${isPub ? "" : " (Members Hub)"}.`;
    const enc = encodeURIComponent;
    $("#rf-gmail").href = `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
    $("#rf-mailto").href = `mailto:${to}?subject=${enc(subject)}&body=${enc(body)}`;
    $("#rf-preview").textContent = `To: ${to}\nSubject: ${subject}\n\n${body}`;
    $("#rf-copy").onclick = async () => {
      try { await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${body}`); $("#rf-copy").textContent = "Copied"; }
      catch (err) { $("#rf-copy").textContent = "Select the text below"; }
      setTimeout(() => { $("#rf-copy").textContent = "Copy message"; }, 1800);
    };
    $("#rf-form").hidden = true; $(".rf-side").hidden = true; $("#rf-done").hidden = false;
    window.scrollTo(0, 0);
  });

  // "Use the UJRF" card on Requests & reports → Members Hub, UJRF section
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-jump-ujrf]");
    if (!a || document.body.classList.contains("is-editing")) return;
    e.preventDefault();
    location.hash = "members";
    setTimeout(() => { const t = $("#ujrf"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80);
  });

  /* ---------- UJRF ---------- */
  let updateProgress = () => {};
  const renderUjrf = () => {
  $("#ujrf-steps").innerHTML = D.ujrf.steps.map((s, i) => `
    <li><strong${dp(`ujrf.steps.${i}.title`)}>${esc(s.title)}</strong><span${dp(`ujrf.steps.${i}.text`)}>${esc(s.text)}</span></li>`).join("");
  $("#ujrf-hours").textContent = D.ujrf.hours || ""; $("#ujrf-hours").dataset.path = "ujrf.hours";
  const orbit = safeUrl(D.ujrf.orbitUrl || ""), guide = safeUrl(D.ujrf.guidelinesUrl || "");
  $("#ujrf-orbit").hidden = !(orbit && orbit !== "#"); if (orbit && orbit !== "#") $("#ujrf-orbit a").href = orbit;
  $("#ujrf-guide").hidden = !(guide && guide !== "#"); if (guide && guide !== "#") $("#ujrf-guide a").href = guide;
  $("#ujrf-checklist").innerHTML = D.ujrf.checklist.map((c, i) => `
    <li><label><input type="checkbox" id="chk-${i}"> <span${dp(`ujrf.checklist.${i}`)}>${esc(c)}</span></label></li>`).join("");
  updateProgress = () => {
    const boxes = $$("#ujrf-checklist input");
    const done = boxes.filter(b => b.checked).length;
    $("#check-progress").textContent = done === boxes.length
      ? "All set. You're ready to submit."
      : `${done} of ${boxes.length} ready`;
  };
  updateProgress();
  const link = $("#ujrf-link"), form = safeUrl(D.ujrf.formUrl || "");
  if (form && form !== "#") {
    link.href = form; link.target = "_blank"; link.rel = "noopener"; link.removeAttribute("aria-disabled");
    $("#ujrf-note").hidden = true;
  } else {
    link.removeAttribute("href"); link.setAttribute("aria-disabled", "true");
    $("#ujrf-note").textContent = "The request form is not available at the moment.";
    $("#ujrf-note").hidden = false;
  }
  };
  $("#ujrf-checklist").addEventListener("change", () => updateProgress());
  $("#ujrf-link").addEventListener("click", e => { if ($("#ujrf-link").getAttribute("aria-disabled") === "true") e.preventDefault(); });
  renderUjrf();

  /* the sign-in card lives on Profile */
  (() => { const hl = $("#hub-login"), pc = $("#profile-card"); if (hl && pc && pc.closest(".section")) pc.closest(".section").after(hl); })();
  /* ---------- routing ---------- */
  const routes = $$(".page").map(p => p.dataset.page);
  const show = () => {
    const [route0, sub] = (location.hash.replace("#", "") || "home").split("/");
    const route = route0 || "home";
    let target = routes.includes(route) ? route : "home";
    const page = $(`.page[data-page="${target}"]`);
    // signed out: every members page (and the Hub) opens the sign-in on Profile
    if (!getSession() && ((page && page.dataset.members) || target === "members")) {
      if (target !== "profile" && target !== "members") { try { sessionStorage.setItem("csc-after-login", target); } catch (err) {} }
      if (target !== "profile") { location.hash = "profile"; return; }
    }
    if (target === "profile" && !getSession()) renderHub();
    if (target === "members") renderHub();
    if (target === "profile") renderProfile();
    if (!(page && page.dataset.members) && target !== "members" && target !== "request-form") { try { sessionStorage.removeItem("csc-after-login"); } catch (err) {} }
    if (target === "request-form") {
      let sel = window.CSC_REQ_SEL; try { sel = sel || sessionStorage.getItem("csc-req-sel"); } catch (err) {}
      if (String(sel || "").startsWith("hr:") && !getSession()) {
        try { sessionStorage.setItem("csc-after-login", "requests"); } catch (err) {}
        location.hash = "members"; return;
      }
      renderRequestForm();
    }
    $$(".page").forEach(p => {
      const on = p.dataset.page === target;
      p.hidden = !on;
      if (on) { p.classList.remove("page-enter"); void p.offsetWidth; p.classList.add("page-enter"); }
    });
    let selNow = window.CSC_REQ_SEL; try { selNow = selNow || sessionStorage.getItem("csc-req-sel"); } catch (err) {}
    const inMembers = ["members", "requests", "admin", "profile", "inbox"].includes(target) || (target === "request-form" && String(selNow || "").startsWith("hr:"));
    document.body.classList.toggle("in-members", inMembers);
    document.body.classList.toggle("on-admin", target === "admin");
    document.body.classList.toggle("on-profile", target === "profile");
    $$("[data-hubtab]").forEach(t => t.classList.toggle("is-current", t.dataset.hubtab === target || (target === "request-form" && t.dataset.hubtab === "requests")));
    $$("[data-route]").forEach(a => {
      const grp = (page && page.dataset.group) || (target === "request-form" && String(selNow || "").startsWith("pub:") ? "services" : "");
      const ownLink = !!$(`.site-nav [data-route="${target}"]`);  // a page with its own menu link lights only that link
      const on = a.dataset.route === target || (!ownLink && a.dataset.route === grp) || (a.dataset.route === "members" && inMembers);
      a.classList.toggle("is-current", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (target === "updates") openPostReader(sub); else if (!$("#post-reader").hidden) openPostReader("");
    if (target === "latest") openWritingReader(sub); else if (!$("#writing-reader").hidden) openWritingReader("");
    if (!lb.hidden) closePhoto();
    if (!overlay.hidden) closeTeam();
    $(".site-nav").classList.remove("is-open");
    $(".nav-toggle").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0);
  };
  /* ---------- home: moving band and cover (editable in Admin → Home) ---------- */
  const renderHomeCover = () => {
    const H = D.home || {};
    const phrases = (H.marquee || []).map(s => String(s).trim()).filter(Boolean);
    const band = $(".marquee");
    band.hidden = !phrases.length;
    const once = phrases.map(p => `<span>${esc(p)}</span><i>✦</i>`).join("");
    // enough copies to fill wide screens; the track scrolls by half, so keep an even count
    const copies = Math.max(2, Math.ceil(8 / Math.max(1, phrases.length)) * 2);
    $("#marquee-track").innerHTML = once ? Array(copies).fill(once).join("") : "";
    const img = $("#cover-img"), u = src(H.coverImage || "");
    $("#cover-scrub").hidden = !u;
    if (u) { img.src = u; img.alt = H.coverImageAlt || ""; img.dataset.img = "home.coverImage"; }
    const words = String(H.coverWords || "").trim();
    const lang = H.coverWordsLatin ? "la" : "";
    $("#cover-words").innerHTML = words.split(/\s+/).filter(Boolean).map(w => `<span>${esc(w)}</span>`).join(" ");
    $("#cover-words-sr").textContent = words || (H.coverImageAlt || "Cover art");
    ["#cover-words", "#cover-words-sr"].forEach(s => { if (lang) $(s).setAttribute("lang", lang); else $(s).removeAttribute("lang"); });
    const hv = $("#home-video"), vh = videoHtml(H.video, H.videoTitle || "", "home-video-embed", H.videoPlay !== "link");
    if (hv) {
      hv.hidden = !vh;
      hv.innerHTML = vh ? `<div class="wrap"><p class="eyebrow">${esc(H.videoEyebrow || "Watch")}</p>${H.videoTitle ? `<h2 class="display-2 hv-title">${esc(H.videoTitle)}</h2>` : ""}${H.videoText ? `<p class="lead hv-text">${esc(H.videoText)}</p>` : ""}${vh}</div>` : "";
    }
    document.dispatchEvent(new CustomEvent("csc-cover"));
  };
  renderHomeCover();

  /* ---------- cover scroll moment ---------- */
  (() => {
    const sec = $("#cover-scrub"); if (!sec) return;
    const live = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 761px) and (prefers-reduced-motion: no-preference)");
    let words = $$(".cover-words span", sec);
    let target = 0, shown = -1, raf = 0, lastLit = -1;
    document.addEventListener("csc-cover", () => { words = $$(".cover-words span", sec); lastLit = -1; if (!sec.classList.contains("is-live")) words.forEach(w => w.classList.add("is-lit")); else onScroll(); });
    const measure = () => {
      const r = sec.getBoundingClientRect(), run = sec.offsetHeight - innerHeight;
      target = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 1;
    };
    const tick = () => {
      raf = 0;
      shown = shown < 0 ? target : shown + (target - shown) * 0.18;  // ease toward the scroll position
      if (Math.abs(target - shown) < 0.001) shown = target;
      sec.style.setProperty("--cs-scale", (1.14 - 0.14 * shown).toFixed(4));
      sec.style.setProperty("--cs-veil", (1 - 0.45 * shown).toFixed(3));
      const lit = Math.round(shown * (words.length + 0.6) - 0.3);
      if (lit !== lastLit) { words.forEach((w, i) => w.classList.toggle("is-lit", i < lit)); lastLit = lit; }
      if (shown !== target) raf = requestAnimationFrame(tick);  // rests once it arrives
    };
    const onScroll = () => { if (!sec.classList.contains("is-live")) return; measure(); if (!raf) raf = requestAnimationFrame(tick); };
    const setMode = () => {
      sec.classList.toggle("is-live", live.matches);
      if (!live.matches) words.forEach(w => w.classList.add("is-lit"));
      onScroll();
    };
    live.addEventListener ? live.addEventListener("change", setMode) : live.addListener(setMode);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    setMode();
  })();

  /* ---------- hero entrance (once, on first load) ---------- */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion) {
    document.documentElement.classList.add("m-enter");
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("m-entered")));
  }

  // skip link: move focus to the open page without changing the route
  const skip = $(".skip-link");
  if (skip) skip.addEventListener("click", e => {
    e.preventDefault();
    const pg = $(".page:not([hidden])"); const h1 = pg && pg.querySelector("h1");
    const t = h1 || pg; if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
  });

  // keep keyboard focus inside an open dialog
  const trapFocus = (box, e) => {
    const f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    if (!overlay.hidden) trapFocus($(".team-panel"), e);
    const em = $(".edit-modal"); if (em && !em.hidden) trapFocus($(".edit-panel"), e);
  });

  /* ---------- Events calendar: CSC events and projects, and promoted events from councils and organizations ---------- */
  let calY = null, calM = null, calSel = "";
  const pad2 = n => String(n).padStart(2, "0");
  const isoOf = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  const nextDay = iso => { const [y, m, d] = iso.split("-").map(Number); const t = new Date(y, m - 1, d + 1); return isoOf(t.getFullYear(), t.getMonth(), t.getDate()); };
  const calItems = () => {
    const out = [];
    allPosts().forEach((p, k) => {
      if (!p || !(p.type === "Event" || p.type === "Project" || p.type === "Campaign") || !ISO.test(p.date || "")) return;
      out.push({ title: p.title, start: p.date, end: ISO.test(p.endDate || "") && p.endDate >= p.date ? p.endDate : p.date, kind: "csc", who: "UST Central Student Council",
        time: [p.time, p.venue].filter(Boolean).join(" · "), place: p.venue || "", href: "#updates/" + postIds[k], ext: false, type: p.type });
    });
    (D.promos || []).forEach(p => {
      if (!p || p.hidden || !p.title || !ISO.test(p.date || "")) return;
      const g = promoGroup(p), pu = safeUrl(String(p.postUrl || "").trim()), u = safeUrl(String(p.link || "").trim()) || pu;
      out.push({ title: p.title, start: p.date, end: ISO.test(p.showUntil || "") && p.showUntil >= p.date ? p.showUntil : p.date,
        kind: g === ORGS ? "org" : g ? "lsc" : "csc", who: g === ORGS ? (p.org || "Student organization") : lscLabel(g) || "UST Central Student Council",
        time: "", line: p.when || "", place: "", post: /^https:/i.test(pu) && pu !== u ? pu : "", href: u && u !== "#" ? u : "#events", ext: /^https:/i.test(u || ""), type: "Event" });
    });
    return out.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  };
  const gcalUrl = e => "https://calendar.google.com/calendar/render?action=TEMPLATE"
    + "&text=" + encodeURIComponent(e.title)
    + "&dates=" + e.start.replace(/-/g, "") + "/" + nextDay(e.end).replace(/-/g, "")
    + "&details=" + encodeURIComponent([e.who, e.time, e.ext ? e.href : location.origin + location.pathname + e.href].filter(Boolean).join("\n"))
    + (e.place ? "&location=" + encodeURIComponent(e.place) : "");
  const rangeTxt = e => { const a = fmtDate(e.start); if (e.end === e.start) return a; return fmtRange({ date: e.start, endDate: e.end }); };
  const CAL_F = [["all", "All"], ["Event", "CSC Events"], ["Project", "CSC projects"], ["Campaign", "CSC campaigns"], ["lsc", "Local Student Councils"], ["org", "Student Organizations"]];
  let calF = "all", calPastN = 8;
  const calPass = (e, f) => f === "all" || (f === "lsc" || f === "org" ? e.kind === f : e.kind === "csc" && e.type === f);
  const calTag = e => e.kind === "csc" ? (e.type === "Project" || e.type === "Campaign" ? e.type : "Event") : "Event";
  const calLi = (e, past) => `
            <li class="cal-item k-${e.kind}">
              <p class="cal-when">${e.line ? esc(e.line) : esc(rangeTxt(e)) + (e.time ? ` · ${esc(e.time)}` : "")}</p>
              <a class="cal-item-title" href="${esc(e.href)}"${e.ext ? ' target="_blank" rel="noopener"' : ""}>${esc(e.title)}${e.ext ? " ↗" : ""}</a>
              <p class="cal-who"><span class="cal-tag">${calTag(e)}</span> ${esc(e.who)}</p>
              <p class="cal-links">${past ? "" : `<a class="cal-add" href="${esc(gcalUrl(e))}" target="_blank" rel="noopener">+ Add to Google Calendar</a>`}${e.post ? `<a class="cal-add" href="${esc(e.post)}" target="_blank" rel="noopener">Official post ↗</a>` : ""}</p>
            </li>`;
  const renderCalendar = () => {
    const el = $("#cal"); if (!el) return;
    const now = new Date(), t = todayIso();
    if (calY === null) { calY = now.getFullYear(); calM = now.getMonth(); }
    const every = calItems();
    const fb = $("#cal-filters");
    if (fb) {
      const shown = CAL_F.filter(([k]) => k === "all" || every.some(e => calPass(e, k)));
      if (!shown.some(([k]) => k === calF)) calF = "all";
      fb.innerHTML = shown.map(([k, l]) => `<button type="button" class="chip${k === calF ? " is-active" : ""}" aria-pressed="${k === calF}" data-calf="${k}">${l}</button>`).join("");
    }
    const items = every.filter(e => calPass(e, calF));
    const ag = $("#cal-agenda-list");
    if (ag) {
      const up = items.filter(e => e.end >= t);
      const groups = [];
      up.forEach(e => { const k = e.start < t ? t.slice(0, 7) : e.start.slice(0, 7); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, list: [] }); g.list.push(e); });
      ag.innerHTML = groups.length ? groups.map(g => { const [y, m] = g.k.split("-").map(Number);
        return `<div class="cal-month"><h3>${MONTHS[m - 1]} ${y}</h3><ul>${g.list.map(e => calLi(e)).join("")}</ul></div>`; }).join("")
        : `<p class="empty">There are no upcoming events, projects or campaigns at the moment.</p>`;
    }
    // everything that has ended (CSC, councils and organizations), newest first, a few at a time
    const pb = $("#cal-past-list");
    if (pb) {
      const done = items.filter(e => e.end < t).sort((a, b) => b.end.localeCompare(a.end) || a.title.localeCompare(b.title));
      $("#cal-past").hidden = !done.length;
      const shown = done.slice(0, calPastN), groups = [];
      shown.forEach(e => { const k = e.start.slice(0, 7); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, list: [] }); g.list.push(e); });
      pb.innerHTML = groups.map(g => { const [y, m] = g.k.split("-").map(Number);
        return `<div class="cal-month"><h3>${MONTHS[m - 1]} ${y}</h3><ul>${g.list.map(e => calLi(e, true)).join("")}</ul></div>`; }).join("")
        + (done.length > calPastN ? `<button type="button" class="btn btn-ghost btn-sm" data-cal-past-more>See more (${done.length - calPastN} more)</button>` : "");
    }
    const startDow = new Date(calY, calM, 1).getDay(), days = new Date(calY, calM + 1, 0).getDate();
    const mFirst = isoOf(calY, calM, 1), mLast = isoOf(calY, calM, days);
    const onDay = day => items.filter(e => e.start <= day && e.end >= day);
    let cells = "";
    for (let i = 0; i < startDow; i++) cells += '<span class="cal-blank" aria-hidden="true"></span>';
    for (let d = 1; d <= days; d++) {
      const day = isoOf(calY, calM, d), ev = onDay(day), kinds = [...new Set(ev.map(e => e.kind))];
      cells += `<button type="button" class="cal-day${day === t ? " is-today" : ""}${day === calSel ? " is-sel" : ""}${ev.length ? " has-ev" : ""}" data-day="${day}"
        aria-label="${esc(MONTHS[calM] + " " + d)}${ev.length ? `, ${ev.length} event${ev.length > 1 ? "s" : ""}` : ", no events"}"${day === calSel ? ' aria-pressed="true"' : ""}>
        <span class="cal-num">${d}</span>${kinds.length ? `<span class="cal-dots" aria-hidden="true">${kinds.map(k => `<i class="dot-${k}"></i>`).join("")}</span>` : ""}</button>`;
    }
    const list = calSel ? onDay(calSel) : items.filter(e => e.start <= mLast && e.end >= mFirst);
    const upcoming = items.find(e => e.end >= t && e.start > mLast);
    const head = calSel ? `On ${fmtDate(calSel)}` : `${MONTHS[calM]} ${calY}`;
    el.innerHTML = `
      <div class="cal-wrap">
        <div class="cal-box">
          <div class="cal-head">
            <button type="button" class="cal-nav" data-cal="-1" aria-label="Previous month">‹</button>
            <h2 class="cal-title" aria-live="polite">${MONTHS[calM]} ${calY}</h2>
            <button type="button" class="cal-nav" data-cal="1" aria-label="Next month">›</button>
            <button type="button" class="btn btn-ghost btn-sm cal-today" data-cal="today">Today</button>
          </div>
          <div class="cal-grid" role="group" aria-label="${MONTHS[calM]} ${calY}">
            ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(w => `<span class="cal-dow" aria-hidden="true">${w.slice(0, 1)}<b>${w.slice(1)}</b></span>`).join("")}
            ${cells}
          </div>
          <p class="cal-legend"><span><i class="dot-csc"></i>CSC</span><span><i class="dot-lsc"></i>Local Student Councils</span><span><i class="dot-org"></i>Student Organizations</span></p>
        </div>
        <div class="cal-list">
          <div class="cal-list-head"><h3>${esc(head)}</h3>${calSel ? '<button type="button" class="see-more" data-cal="all">Show the whole month</button>' : ""}</div>
          ${list.length ? `<ul>${list.map(e => calLi(e)).join("")}</ul>`
            : `<p class="empty">${calSel ? "There are no events on this day." : "There are no events this month."}</p>
               ${upcoming ? `<button type="button" class="btn btn-ghost btn-sm" data-cal-go="${esc(upcoming.start)}">Next: ${esc(upcoming.title)}, ${esc(fmtDate(upcoming.start))} →</button>` : ""}`}
        </div>
      </div>`;
  };
  document.addEventListener("click", e => {
    const f = e.target.closest && e.target.closest("[data-calf]");
    if (f) { calF = f.dataset.calf; calPastN = 8; renderCalendar(); return; }
    if (e.target.closest && e.target.closest("[data-cal-past-more]")) { calPastN += 12; renderCalendar(); return; }
    const el = $("#cal"); if (!el || !el.contains(e.target)) return;
    const nav = e.target.closest("[data-cal]"), day = e.target.closest("[data-day]"), go = e.target.closest("[data-cal-go]");
    if (nav) {
      const v = nav.dataset.cal;
      if (v === "today") { const d = new Date(); calY = d.getFullYear(); calM = d.getMonth(); calSel = todayIso(); }
      else if (v === "all") calSel = "";
      else { calM += Number(v); if (calM < 0) { calM = 11; calY--; } if (calM > 11) { calM = 0; calY++; } calSel = ""; }
      renderCalendar();
    } else if (day) { calSel = calSel === day.dataset.day ? "" : day.dataset.day; renderCalendar(); el.querySelector(".cal-list").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    else if (go) { const [y, m] = go.dataset.calGo.split("-").map(Number); calY = y; calM = m - 1; calSel = go.dataset.calGo; renderCalendar(); }
  });
  renderCalendar();

  /* ---------- re-render the content lists (used by the Admin page and live updates) ---------- */
  window.CSC_RENDER = () => {
    [renderHomeCover, renderProcesses, renderGrievance, renderBinds, renderAbout, renderPeople, renderFaqs, renderDownloads, renderCalls, renderLatest, () => renderNews(newsFilter), renderTraceAll, renderReforms, renderGpoaProgress, renderFound, renderWritings, renderAdvisories, renderServices, renderChat, renderSocial, renderContact, renderUjrf, renderHrIntro, renderLfIntro,
     () => { const [r, s] = location.hash.replace("#", "").split("/"); if (r === "updates") openPostReader(s); if (r === "latest") openWritingReader(s); }]
      .forEach(fn => { try { fn(); } catch (err) { console.warn("render", err); } });
    newsChips.forEach(b => { const on = b.dataset.filter === newsFilter; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on)); });
    try { renderCalendar(); } catch (err) { console.warn("calendar", err); }
    if (window.CSC_TXT && typeof window.CSC_TXT.apply === "function") window.CSC_TXT.apply();
    document.dispatchEvent(new CustomEvent("csc-rendered"));
  };

  /* ---------- contemporary motion ---------- */
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  // Header: shrinks once you scroll, tucks away while scrolling down, returns on the way up.
  // The gold line under it fills as you read down the page.
  (() => {
    const root = document.documentElement, bar = $(".scroll-progress");
    let lastY = scrollY, ticking = false;
    const update = () => {
      ticking = false;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      root.classList.toggle("is-scrolled", y > 24);
      const menuOpen = $(".site-nav").classList.contains("is-open");
      if (!calm.matches && !menuOpen && y > 320 && y > lastY + 4) root.classList.add("header-tucked");
      else if (y < lastY - 4 || y <= 320 || menuOpen) root.classList.remove("header-tucked");
      lastY = y;
      if (bar) bar.style.setProperty("--sp", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    document.addEventListener("focusin", e => { if (e.target.closest && e.target.closest(".site-header")) root.classList.remove("header-tucked"); });
    update();
  })();

  // Sections rise in as they enter the screen. Nothing is hidden unless this runs.
  const RV_SEL = ".page:not([hidden]) :is(.section > *, .card, .help, .statement, .gpoa, .service, .faq, .team-card, .officer, .latest-grid > *, .card-grid > *, .page-head .wrap > *)";
  const io = ("IntersectionObserver" in window) ? new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("rv-in"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: .08 }) : null;
  const armReveal = () => {
    if (!io || calm.matches) return;
    document.documentElement.classList.add("rv-on");
    const groups = new Map();
    $$(RV_SEL).forEach(el => {
      if (el.dataset.rv !== undefined || el.closest(".site-header, .team-overlay, [data-edit-ui]")) return;
      if (el.parentElement && el.parentElement.closest("[data-rv]")) return;  // animate the outer block only
      const par = el.parentElement; const n = groups.get(par) || 0; groups.set(par, n + 1);
      el.dataset.rv = ""; el.style.setProperty("--rv-i", Math.min(n, 6));
      io.observe(el);
    });
  };
  // cards rendered later (sign-in, filters, search) get the same treatment
  if (io) new MutationObserver(() => { clearTimeout(armReveal.t); armReveal.t = setTimeout(armReveal, 30); }).observe($("main"), { childList: true, subtree: true });

  // Cursor spotlight on the home cards, and a slow drift of the hero glow
  document.addEventListener("pointermove", e => {
    if (!finePointer.matches) return;
    const card = e.target.closest && e.target.closest(".bento .help");
    if (card) { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", (e.clientX - r.left) + "px"); card.style.setProperty("--my", (e.clientY - r.top) + "px"); }
    if (calm.matches) return;
    const hero = $(".hero-x"); if (!hero || hero.closest("[hidden]")) return;
    const r = hero.getBoundingClientRect(); if (e.clientY > r.bottom) return;
    const dx = (e.clientX / innerWidth - .5), dy = (e.clientY / innerHeight - .5);
    $$(".hero-x .orb").forEach((o, i) => { const k = [28, -20, 40][i] || 20; o.style.setProperty("--px", (dx * k).toFixed(1) + "px"); o.style.setProperty("--py", (dy * k).toFixed(1) + "px"); });
  }, { passive: true });

  // Cross-fade between pages where the browser supports it
  const vtOK = typeof document.startViewTransition === "function";
  if (vtOK) document.documentElement.classList.add("vt");
  const go = () => {
    if (vtOK && !calm.matches) document.startViewTransition(() => { show(); armReveal(); });
    else { show(); armReveal(); }
  };
  window.addEventListener("hashchange", go);
  show();
  armReveal();

  window.CSC_OPEN_TEAM = openTeam;

  /* ---------- site search ---------- */
  const fold = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const PAGES = [
    ["#home", "Home", "The UST Central Student Council home page"],
    ["#services", "Student Services", "Report to the CSC, Grievance Desk, lost and found, CSC directory and requests"],
    ["#report", "Report to the CSC", "Report a CSC officer or staff member, a campus facility or safety issue, complaint, misconduct"],
    ["#message", "Message the CSC", "Chat with us, message the Communications and Internal Affairs Committee, ask a question, coverage, pubmat, media request"],
    ["#promote/council", "Council Sign In", "Local student councils: sign in to send your events and update your logo and Facebook page in the directory"],
    ["#promote/org", "Organization Sign In", "Student organizations: sign in to send your events, update your logo and page, or register your organization"],
    ["#partners", "Partners and Sponsors", "Partnership, sponsorship, work with the council, brands, organizations"],
    ["#grievance", "Grievance Desk", "Raise a concern about academics, facilities, services or your rights"],
    ["#redtag", "Report a Red-Tagging Incident", "Red-tagging, redtagging, labeled communist or terrorist, harassment, student rights"],
    ["#lost-found", "Lost and Found", "Report a lost or found item, items waiting to be claimed"],
    ["#directory", "CSC Directory", "Emails of every CSC office and local student council"],
    ["#updates", "Updates", "Projects, announcements and events"],
    ["#latest", "Latest", "Statements, articles and essays by the council"],
    ["#updates", "Advisory Repository", "Class suspensions, schedule changes and other official advisories"],
    ["#events", "Events", "Upcoming and past council events"],
    ["#reforms", "Reforms", "Policy reforms the council is pushing for, and where each one stands: proposed, under review, approved, implemented"],
    ["#tiger-trace", "Tiger Trace", "The council's monthly transparency series"],
    ["#downloads", "Downloads", "Constitution, handbooks, forms and guides"],
    ["#faqs", "FAQs", "Frequently Asked Questions"],
    ["#council", "The Council", "Executive Board, Central Board, adviser and the Council Directory"],
    ["#council", "GPOA Progress", "How far the council is on its General Plan of Action: done, ongoing and planned projects by pillar"],
    ["#members", "Members Hub", "For CSC officers and staff"],
    ["#privacy", "Data Privacy Notice", "How the CSC handles your personal information under the Data Privacy Act of 2012 (RA 10173): rights, consent, privacy"]
  ];
  const searchIndex = () => {
    const out = [], add = (kind, title, text, href, extra) => { if (title) out.push({ kind, title: String(title), text: plainText(String(text || "")).slice(0, 180), href, hay: fold([title, text, extra].join(" ")) }); };
    PAGES.forEach(([h, t, d]) => add("Page", t, d, h));
    postIds = idsFor(allPosts());
    allPosts().forEach((p, k) => add(p.type || "Update", p.title, p.summary, "#updates/" + postIds[k], [p.body, p.venue, p.date && fmtRange(p)].join(" ")));
    const wIds = idsFor(D.writings || []);
    (D.writings || []).forEach((w, k) => add(w.kind || "Writing", w.title, w.summary, "#latest/" + wIds[k], [w.author, w.body].join(" ")));
    (D.advisories || []).forEach(a => a && add("Advisory", a.title, a.summary, /^https:/i.test(safeUrl(a.url || "")) ? safeUrl(a.url) : "#updates", [a.number, a.category, a.date && fmtDate(a.date)].join(" ")));
    D.faqs.forEach(g => g.items.forEach(it => add("FAQ", it.q, it.a, "#faqs", g.group)));
    D.downloads.forEach(g => g.items.forEach(it => { const u = safeUrl(it.url); add("Download", it.title, it.text, u && u !== "#" ? u : "#downloads", g.group); }));
    { const rl = (D.reforms || []).filter(r => r && r.title), ri = idsFor(rl); rl.forEach((r, k) => add("Reform", r.title, r.summary, "#reforms/" + ri[k], [r.area, r.status, r.lead, r.office, r.body].join(" "))); }
    (D.tigerTrace || []).forEach(t => add("Tiger Trace", `No. ${t.issue}: ${t.title}`, t.summary, "#tiger-trace", monthName(t.month)));
    const person = (p, where) => { if (p && p.name && !p.hidden) add("Person", p.name, [p.role, p.oic ? "Officer-in-Charge" : "", p.note].filter(Boolean).join(" · "), "#council", [where, p.office].join(" ")); };
    (D.officers || []).forEach(p => person(p, "Executive Board"));
    (D.centralBoard || []).forEach(p => person(p, "Central Board"));
    (D.adviser || []).forEach(p => person(p, "Adviser"));
    (D.officers || []).forEach(o => { const d = o.directory || {}; (d.coordinators || []).forEach(n => add("Person", n, `Coordinator · ${o.office}`, "#council", "")); (d.committees || []).forEach(c => (c.members || []).forEach(m => add("Person", m.name, `${m.role || "Director"}, ${c.name}`, "#council", o.office))); });
    (D.contact.offices || []).forEach(o => o.lines.forEach(l => add("Office", `${o.office}${l.label && l.label !== "Main" ? " · " + l.label : ""}`, l.email, "#directory", "email contact")));
    (D.lscDirectory || []).forEach(c => add("Student council", c.name, c.email, "#councils", "local student council lsc email facebook"));
    const off = window.CSC_HIDDEN_ROUTES ? window.CSC_HIDDEN_ROUTES() : [];
    return out.filter(r => !off.includes(String(r.href || "").replace(/^#/, "").split("/")[0]));
  };
  const sDlg = $("#search-dlg"), sIn = $("#search-input"), sRes = $("#search-results"), sStat = $("#search-status");
  let sIdx = [], sSel = -1, sLast = null;
  const hl = (text, words) => { let h = esc(text); words.forEach(w => { if (w.length < 2) return; const re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"); h = h.replace(re, "<mark>$1</mark>"); }); return h; };
  const runSearch = () => {
    const q = fold(sIn.value).trim(), words = q.split(/\s+/).filter(Boolean);
    sSel = -1;
    if (!words.length) { sRes.innerHTML = ""; sStat.textContent = "Type to search pages, updates, officers, FAQs, downloads and offices."; return; }
    const hits = sIdx.map(r => {
      if (!words.every(w => r.hay.includes(w))) return null;
      const t = fold(r.title); let score = 0;
      words.forEach(w => { if (t.startsWith(w)) score += 6; else if (t.includes(w)) score += 3; else score += 1; });
      if (r.kind === "Page") score += 1;
      return [score, r];
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 30).map(x => x[1]);
    const seen = new Set(), list = hits.filter(r => { const k = r.kind + r.title + r.href; if (seen.has(k)) return false; seen.add(k); return true; });
    sStat.textContent = list.length ? `${list.length} result${list.length === 1 ? "" : "s"}` : `No results for “${sIn.value.trim()}”. Try another word, or check the FAQs.`;
    const rawWords = sIn.value.trim().split(/\s+/);
    sRes.innerHTML = list.map((r, i) => {
      const ext = /^https:/i.test(r.href);
      return `<li role="option" id="sr-${i}" aria-selected="false"><a href="${esc(r.href)}"${ext ? ' target="_blank" rel="noopener"' : ""} data-sr="${i}">
        <span class="sr-kind">${esc(r.kind)}</span><strong>${hl(r.title, rawWords)}${ext ? " ↗" : ""}</strong>${r.text ? `<span class="sr-text">${hl(r.text, rawWords)}</span>` : ""}</a></li>`;
    }).join("");
  };
  const openSearch = () => {
    sLast = document.activeElement; sIdx = searchIndex();
    sDlg.hidden = false; document.body.classList.add("no-scroll");
    sIn.value = ""; runSearch(); setTimeout(() => sIn.focus(), 20);
  };
  const closeSearch = () => { if (sDlg.hidden) return; sDlg.hidden = true; document.body.classList.remove("no-scroll"); if (sLast && sLast.focus) sLast.focus(); };
  const moveSel = d => {
    const items = $$("#search-results a"); if (!items.length) return;
    sSel = (sSel + d + items.length) % items.length;
    $$("#search-results li").forEach((li, i) => li.setAttribute("aria-selected", String(i === sSel)));
    items[sSel].scrollIntoView({ block: "nearest" }); sIn.setAttribute("aria-activedescendant", "sr-" + sSel);
  };
  $("#search-open").addEventListener("click", openSearch);
  sIn.addEventListener("input", runSearch);
  sIn.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { const a = $$("#search-results a")[sSel < 0 ? 0 : sSel]; if (a) { e.preventDefault(); a.click(); } }
  });
  sDlg.addEventListener("click", e => {
    if (e.target.closest("[data-search-close]")) return closeSearch();
    const a = e.target.closest("[data-sr]"); if (a && !a.target) { closeSearch(); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !sDlg.hidden) { e.preventDefault(); closeSearch(); return; }
    const t = e.target, typing = t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));
    if (e.key === "/" && !typing && sDlg.hidden && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openSearch(); }
    if (!sDlg.hidden && e.key === "Tab") { const f = [sIn, ...$$("#search-dlg .search-x, #search-results a")]; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  });
  window.CSC_SEARCH = q => { openSearch(); sIn.value = q; runSearch(); return $$("#search-results a").map(a => a.textContent.replace(/\s+/g, " ").trim()); };

  /* ---------- English / Filipino ---------- */
  const FIL = window.CSC_FIL || {};
  // every public page; Tiger Trace and anything else not in the dictionary stays in English
  const FIL_ROOTS = '.site-header, .site-footer, #search-dlg, #chat-fab, #mx-fab, #mx-menu, #mx-pop, .page:not([data-page="members"]):not([data-page="admin"]):not([data-page="profile"]):not([data-page="requests"]):not([data-page="request-form"]):not([data-page="inbox"])';
  // a Filipino version saved in Admin wins over the built-in dictionary
  const filOf = k => { const v = txtMap("fil")[k]; return typeof v === "string" && v.trim() ? v : FIL[k]; };
  // the fixed text: saved English (or the original), or its Filipino version
  const txtApply = () => {
    const en = txtMap("en");
    TXT_NODES.forEach(n => {
      if (!n.isConnected) return;
      let v = typeof en[n._k] === "string" && en[n._k].trim() ? en[n._k] : n._k;
      if (filOn) { const f = filOf(n._k); if (f !== undefined) v = f; }
      const next = n._pre + v + n._post;
      if (n.nodeValue !== next) n.nodeValue = next;
    });
  };
  const FIL_ATTRS = ["placeholder", "aria-label", "title"];
  let filOn = false, filBusy = false;
  try { filOn = localStorage.getItem("csc-lang") === "fil"; } catch (err) {}
  const filApply = () => {
    if (filBusy) return; filBusy = true;
    try { txtApply(); } catch (err) { console.warn("text", err); }
    $$(FIL_ROOTS).forEach(root => {
      if (filOn) root.setAttribute("lang", "fil"); else root.removeAttribute("lang");
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        if (n._k !== undefined) continue;   // fixed text: done by txtApply
        if (n.parentElement && n.parentElement.closest("script, style, textarea, [data-no-fil]")) continue;
        const raw = n.nodeValue, key = raw.trim().replace(/\s+/g, " ");
        if (!key) continue;
        if (filOn) {
          const f = filOf(key);
          if (n._en === undefined && f !== undefined && f !== key) { n._en = raw; n.nodeValue = raw.replace(raw.trim(), f); }
          else if (n._en !== undefined && n.nodeValue !== n._fil) { /* rewritten by the page since: re-check */ if (f !== undefined) { n._en = raw; n.nodeValue = raw.replace(raw.trim(), f); } else n._en = undefined; }
          if (n._en !== undefined) n._fil = n.nodeValue;
        } else if (n._en !== undefined) { if (n.nodeValue === n._fil) n.nodeValue = n._en; n._en = undefined; }
      }
      root.querySelectorAll("[placeholder], [aria-label], [title]").forEach(el => {
        FIL_ATTRS.forEach(a => {
          const store = "en" + a.replace(/-./g, m => m[1].toUpperCase()).replace(/^./, c => c.toUpperCase());
          const v = el.getAttribute(a); if (v == null) return;
          if (filOn) { const f = filOf(v); if (el.dataset[store] === undefined && f !== undefined && f !== v) { el.dataset[store] = v; el.setAttribute(a, f); } }
          else if (el.dataset[store] !== undefined) { el.setAttribute(a, el.dataset[store]); delete el.dataset[store]; }
        });
      });
    });
    $$("[data-lang-toggle]").forEach(b => {
      b.classList.toggle("is-fil", filOn);
      if (b.classList.contains("lang-menu")) b.textContent = filOn ? "English" : "Filipino";
      else { b.setAttribute("aria-label", filOn ? "Read in English" : "Basahin sa Filipino"); b.setAttribute("aria-pressed", String(filOn)); }
    });
    filBusy = false;
  };
  let filTimer = null;
  new MutationObserver(() => { if (filBusy || !filOn) return; clearTimeout(filTimer); filTimer = setTimeout(filApply, 30); })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lang-toggle]"); if (!b) return;
    filOn = !filOn; try { localStorage.setItem("csc-lang", filOn ? "fil" : "en"); } catch (err) {}
    filApply();
  });
  /* ---------- text alignment set in the on-page editor (left, center, right, justified) ---------- */
  const ALIGN_OK = ["left", "center", "right", "justify"];
  const blockOf = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const d = getComputedStyle(e).display; if (d !== "inline" && d !== "contents") return e; } return el; };
  const alignMap = () => { const t = D.texts && D.texts.align; return t && typeof t === "object" ? t : {}; };
  // the key a piece of text is aligned by: its Admin field when it has one, otherwise its words
  const alignKey = node => {
    const el = node.nodeType === 3 ? node.parentElement : node;
    const pathEl = el && el.closest("[data-path]");
    if (pathEl) return "p:" + pathEl.dataset.path;
    if (node.nodeType !== 3) return "";
    return "t:" + (node._k !== undefined ? node._k : txtNorm(node._en !== undefined ? node._en : node.nodeValue));
  };
  const alignApply = () => {
    $$("[data-al]").forEach(e => { e.style.textAlign = ""; delete e.dataset.al; });
    const m = alignMap(), want = {};
    Object.keys(m).forEach(k => { if (ALIGN_OK.includes(m[k])) want[k] = m[k]; });
    const keys = Object.keys(want); if (!keys.length) return;
    const set = (el, v) => { if (!el) return; el.style.textAlign = v; el.dataset.al = v; };
    keys.filter(k => k.startsWith("p:")).forEach(k => {
      $$("[data-path]").filter(el => el.dataset.path === k.slice(2)).forEach(el => set(blockOf(el), want[k]));
    });
    if (!keys.some(k => k.startsWith("t:"))) return;
    $$(FIL_ROOTS).forEach(root => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        if (!n.nodeValue.trim()) continue;
        const key = "t:" + (n._k !== undefined ? n._k : txtNorm(n._en !== undefined ? n._en : n.nodeValue));
        if (want[key]) set(blockOf(n.parentElement), want[key]);
      }
    });
  };
  const applyAll = () => { filApply(); try { alignApply(); } catch (err) { console.warn("align", err); } };
  window.CSC_TXT.alignKey = alignKey;
  window.CSC_TXT.alignOf = k => alignMap()[k] || "";
  window.CSC_TXT.blockOf = blockOf;
  addEventListener("hashchange", () => setTimeout(() => { try { alignApply(); } catch (err) {} }, 60));
  window.CSC_TXT.apply = applyAll;
  window.CSC_TXT.isFil = () => filOn;
  window.CSC_TXT.filOf = filOf;
  applyAll();

  /* ---------- mobile nav ---------- */
  $(".nav-toggle").addEventListener("click", e => {
    const open = $(".site-nav").classList.toggle("is-open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  // close the menu when tapping outside it or pressing Esc
  const closeNav = () => { const n = $(".site-nav"); if (!n.classList.contains("is-open")) return; n.classList.remove("is-open"); $(".nav-toggle").setAttribute("aria-expanded", "false"); };
  document.addEventListener("click", e => { if (!e.target.closest(".site-nav, .nav-toggle")) closeNav(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && $(".site-nav").classList.contains("is-open")) { closeNav(); $(".nav-toggle").focus(); } });
})();

/* footer email: click copies the address instead of opening a mail app */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("#footer-email");
  if (!a || document.body.classList.contains("is-editing")) return;
  e.preventDefault();
  const addr = a.textContent.trim(), note = document.getElementById("footer-email-note");
  const done = ok => { if (!note) return; note.textContent = ok ? "Copied" : "Press Ctrl+C to copy"; clearTimeout(note._t); note._t = setTimeout(() => { note.textContent = ""; }, 1800); };
  const fallback = () => { const r = document.createRange(); r.selectNodeContents(a); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} if (ok) sel.removeAllRanges(); done(ok); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(addr).then(() => done(true), fallback); else fallback();
});
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("#footer-location"); if (a && document.body.classList.contains("is-editing")) e.preventDefault(); });

// Light / dark switch: remembers the choice, otherwise follows the device
(function () {
  const root = document.documentElement, btn = document.getElementById("theme-btn");
  const meta = document.querySelector('meta[name="theme-color"]');
  const set = (t, save) => {
    root.dataset.theme = t;
    if (meta) meta.setAttribute("content", t === "dark" ? "#0b0a22" : "#050342");
    if (btn) { const fil = root.lang === "fil" || document.body.classList.contains("is-fil"); btn.setAttribute("aria-label", t === "dark" ? (fil ? "Gawing maliwanag" : "Switch to light mode") : (fil ? "Gawing madilim" : "Switch to dark mode")); btn.setAttribute("aria-pressed", t === "dark"); }
    document.querySelectorAll("[data-theme-toggle]").forEach(m => { m.textContent = t === "dark" ? "Light mode" : "Dark mode"; });
    if (save) try { localStorage.setItem("csc-theme", t); } catch (_) {}
  };
  let saved = null; try { saved = localStorage.getItem("csc-theme"); } catch (_) {}
  // light mode is the standard; dark only when the visitor picks it with the moon button
  set(saved === "dark" ? "dark" : "light", false);
  const flip = () => set(root.dataset.theme === "dark" ? "light" : "dark", true);
  if (btn) btn.addEventListener("click", flip);
  document.querySelectorAll("[data-theme-toggle]").forEach(m => m.addEventListener("click", flip));
})();

/* header: keep everything on one row when it fits; otherwise give the links their own row */
(() => {
  const hd = document.querySelector(".site-header"); if (!hd) return;
  const brand = hd.querySelector(".brand"), mb = hd.querySelector(".members-btn"); if (!brand || !mb) return;
  const fit = () => {
    const was = hd.classList.contains("nav-stack");
    hd.classList.remove("nav-stack");
    let stack = false;
    if (innerWidth > 760) {
      const b = brand.getBoundingClientRect(), m = mb.getBoundingClientRect();
      stack = m.top > b.top + b.height / 2 || m.right > hd.getBoundingClientRect().right + 1;
    }
    if (stack) hd.classList.add("nav-stack");
  };
  let t = 0; const later = () => { cancelAnimationFrame(t); t = requestAnimationFrame(fit); };
  addEventListener("resize", later);
  if (window.ResizeObserver) new ResizeObserver(later).observe(mb);
  new MutationObserver(rs => { if (rs.some(r => r.target !== hd)) later(); }).observe(hd, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  fit();
})();

/* ---------- show or hide whole pages and sections (Admin → Page text → Show or hide) ---------- */
(() => {
  const D = window.CSC_DATA || {};
  const PAGES = [["latest", "Latest"], ["events", "Events"], ["calendar", "Calendar"], ["reforms", "Reforms"], ["tiger-trace", "Tiger Trace"], ["downloads", "Downloads"], ["faqs", "FAQs"],
    ["grievance", "Grievance Desk"], ["redtag", "Report a Red-Tagging Incident"], ["lost-found", "Lost and Found"], ["partners", "Partners"], ["directory", "CSC Directory"], ["councils", "Local Student Councils"], ["promote", "Promote Your Event"]];
  const SECTIONS = [
    ["Home page", [["homeBand", "Moving band", ".marquee"], ["homeCover", "Cover banner", "#cover-scrub"], ["homeHelp", "What can we help you with?", "[data-sec=homeHelp]"],
      ["homeTrace", "Tiger Trace box", "[data-sec=homeTrace]"], ["homeStories", "In the loop, on campus", "[data-sec=homeStories]"], ["homeWritings", "Latest Writing", "#home-writings-wrap"], ["homeMeet", "Meet the Council", ".listen"]]],
    ["Updates", [["upSpot", "Spotlight", "#spotlight"], ["upComing", "Coming up", "#upcoming"], ["upPast", "Past Events", "#past-news"], ["upAdv", "Advisories", "#advisories"]]],
    ["Events", [["evSpot", "Events spotlight", ".ev-spot-wrap"], ["evCampus", "Events Around Campus", "#promo-band"], ["evCsc", "CSC Events", ".ev-csc"]]],
    ["Latest and Calendar", [["ltPast", "Latest: Past campaigns", "#writings-past"], ["calPast", "Calendar: Past events", "#cal-past"]]],
    ["The Council page", [["coMv", "Mission and vision", "[data-sec=coMv]"], ["coGpoa", "GPOA motto", "[data-sec=coGpoa]"], ["coGp", "GPOA Progress", "#gpoa-progress"], ["coCb", "Central Board", "[data-sec=coCb]"],
      ["coAdv", "Adviser", "[data-sec=coAdv]"], ["coDir", "Council Directory button", ".dir-end"], ["coPast", "Past Councils", "#past-wrap"]]],
    ["Footer", [["ftSocial", "Social media buttons", "#social-links"]]]];
  window.CSC_HIDE_DEF = { PAGES, SECTIONS };
  const H = () => (window.CSC_DATA && window.CSC_DATA.hide) || {};
  const pagesOff = () => { const h = H(); return PAGES.map(p => p[0]).filter(k => (h.pages || []).includes(k)); };
  window.CSC_HIDDEN_ROUTES = pagesOff;
  const isAdmin = () => { const A = window.CSC_ACCESS || {}; return !!(A.owner || A.admin || A.staff); };
  const apply = () => {
    const h = H(), offS = h.sections || [], offP = pagesOff();
    document.querySelectorAll(".csc-off").forEach(e => e.classList.remove("csc-off"));
    SECTIONS.forEach(([, list]) => list.forEach(([k, , sel]) => { if (offS.includes(k)) document.querySelectorAll(sel).forEach(e => e.classList.add("csc-off")); }));
    offP.forEach(r => document.querySelectorAll(`a[href="#${r}"], a[href^="#${r}/"], [data-route="${r}"]`).forEach(a => {
      if (a.closest('[data-page="admin"], .reader-body, .rich, .admin-bar')) return;
      (a.closest(".site-footer li, .help, .trace-feature") || a).classList.add("csc-off");
    }));
    // a hidden page: visitors go to the home page; Admin still sees it, with a note
    const r = location.hash.replace("#", "").split("/")[0];
    const note = document.getElementById("csc-off-note");
    if (offP.includes(r)) {
      if (!isAdmin()) { location.replace("#home"); return; }
      if (!note) { const n = document.createElement("p"); n.id = "csc-off-note"; n.className = "csc-off-note"; n.textContent = "This page is hidden from visitors. Only signed-in staff can open it. Turn it back on in Admin → Page text → Show or hide."; document.querySelector(`.page[data-page="${r}"]`)?.prepend(n); }
    } else if (note) note.remove();
  };
  window.CSC_HIDE_APPLY = apply;
  addEventListener("hashchange", () => setTimeout(apply, 0));
  document.addEventListener("csc-access", () => setTimeout(apply, 0));
  const r0 = window.CSC_RENDER; if (typeof r0 === "function") window.CSC_RENDER = (...a) => { const v = r0(...a); try { apply(); } catch (e) {} return v; };
  apply();
})();

/* ---------- visit counts: GoatCounter (no cookies, no personal data), set in Admin → Visit counts ---------- */
(function () {
  let started = false, lastPath = "";
  const start = () => {
    if (started) return;
    const code = String(((window.CSC_DATA || {}).visits || {}).goat || "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(code)) return;
    if (window.claude || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;   // only the real site counts
    started = true;
    const s = document.createElement("script");
    s.async = true; s.src = "https://gc.zgo.at/count.js";
    s.setAttribute("data-goatcounter", `https://${code}.goatcounter.com/count`);
    s.setAttribute("data-goatcounter-settings", JSON.stringify({ no_onload: true }));
    document.head.appendChild(s);
    addEventListener("hashchange", count);
    count();
  };
  // each #page counts as its own page, like /#events; a post's own address counts under its page
  const count = () => {
    const route = location.hash.replace(/^#/, "").split("/")[0] || "home";
    const path = "/#" + route; if (path === lastPath) return; lastPath = path;
    const go = () => { try { window.goatcounter.count({ path, title: document.title, event: false }); } catch (err) {} };
    if (window.goatcounter && window.goatcounter.count) go();
    else { let n = 0; const t = setInterval(() => { if (window.goatcounter && window.goatcounter.count) { clearInterval(t); go(); } else if (++n > 40) clearInterval(t); }, 250); }
  };
  start();
  document.addEventListener("csc-rendered", start);   // the code saved in Admin arrives with the site's content
})();
