/* UST CSC Website - on-page text editing (Admin → Page text → Edit text on the site).
 *
 * Owners and Admin turn it on, then click any text on a public page to change its English
 * and Filipino. Each save goes through Admin's normal saving (Firebase on the site's own
 * address), so everyone sees it. Fixed page text changes in both languages; text that comes
 * from other Admin sections (posts, officers, FAQs…) only gets a Filipino version here.
 */
(function () {
  "use strict";
  const D = window.CSC_DATA, T = window.CSC_TXT;
  if (!D || !T) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PAGES = [["home", "Home"], ["council", "The Council"], ["updates", "Updates"], ["latest", "Latest"], ["events", "Events"], ["calendar", "Calendar"],
    ["tiger-trace", "Tiger Trace"], ["services", "Student Services"], ["grievance", "Grievance desk"], ["redtag", "Red-tagging report"],
    ["lost-found", "Lost and found"], ["partners", "Partners and sponsors"], ["downloads", "Downloads"], ["faqs", "FAQs"],
    ["directory", "Office directory"], ["privacy", "Data Privacy Notice"]];
  let on = false, bar = null, pop = null, hoverEl = null, cur = null, saving = false, pass = false;

  /* ---------- which text is under the pointer ---------- */
  const inRect = (node, x, y) => {
    const r = document.createRange(); r.selectNodeContents(node);
    return Array.from(r.getClientRects()).some(b => x >= b.left - 3 && x <= b.right + 3 && y >= b.top - 3 && y <= b.bottom + 3);
  };
  const usable = n => n && n.nodeType === 3 && /[A-Za-z]/.test(n.nodeValue) && n.parentElement
    && !n.parentElement.closest(T.skip) && !n.parentElement.closest("[hidden]");
  const shown = node => { const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); return b.width > 2 && b.height > 2; };
  const textAt = (x, y) => {
    let n = null;
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); n = p && p.offsetNode; }
    else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); n = r && r.startContainer; }
    if (usable(n) && inRect(n, x, y)) return n;
    // a button or link whose words were missed: its first text
    const el = document.elementFromPoint(x, y);
    if (!el || el.closest(".te-ui")) return null;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) if (usable(t) && !t.parentElement.closest(".sr-only, .visually-hidden") && shown(t)) return t;
    return null;
  };
  // the English a text is known by: its original for fixed text, its English for the rest
  const keyOf = n => n._k !== undefined ? n._k : T.norm(n._en !== undefined ? n._en : n.nodeValue);

  /* ---------- the bar at the bottom ---------- */
  const filNow = () => !!(T.isFil && T.isFil());
  const paintBar = msg => {
    if (!bar) return;
    const page = (location.hash.replace("#", "").split("/")[0]) || "home";
    bar.innerHTML = `
      <div class="te-bar-text"><strong>Editing text</strong><span>${esc(msg || "Click any text to change it. To change pages, click a link and choose Go to this page, or use this menu.")}</span></div>
      <label class="te-bar-page"><span class="sr-only">Go to page</span>
        <select id="te-page">${PAGES.map(([id, name]) => `<option value="${id}"${id === page ? " selected" : ""}>${esc(name)}</option>`).join("")}</select></label>
      <button type="button" class="btn btn-ghost btn-sm" data-te="lang">${filNow() ? "Show English" : "Show Filipino"}</button>
      <button type="button" class="btn btn-primary btn-sm" data-te="done">Done</button>`;
  };

  /* ---------- the editing box ---------- */
  const closePop = () => {
    if (cur && cur.al !== cur.al0 && !cur.saved && T.apply) setTimeout(() => T.apply(), 0);   // undo the alignment preview
    if (pop) pop.remove(); pop = null; cur = null;
  };
  const openPop = n => {
    closePop();
    const k = keyOf(n); if (!k) return;
    const fixed = n._k !== undefined;
    const texts = window.CSC_TEXTS.get(), en = texts.en || {}, fil = texts.fil || {};
    const builtIn = (window.CSC_FIL || {})[k];
    const link = n.parentElement.closest("a[href]");
    const href = link ? link.getAttribute("href") : "";
    const ak = T.alignKey ? T.alignKey(n) : "", al = ak && T.alignOf ? T.alignOf(ak) : "";
    cur = { n, k, fixed, href, ak, al, al0: al };
    pop = document.createElement("div");
    pop.className = "te-pop te-ui";
    pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Change this text");
    pop.innerHTML = `
      <p class="te-orig"><span>Original</span>${esc(k)}</p>
      <label class="te-field">English
        <textarea id="te-en" rows="3"${fixed ? "" : " disabled"}>${esc(fixed ? (en[k] || k) : k)}</textarea></label>
      ${fixed ? "" : '<small class="te-note">This text comes from another Admin section. Change its English there; you can still set its Filipino here.</small>'}
      <label class="te-field">Filipino
        <textarea id="te-fil" rows="3" placeholder="${esc(builtIn || "Leave empty to show the English")}">${esc(fil[k] || builtIn || "")}</textarea></label>
      <small class="te-note">${builtIn ? "Leave empty to use the built-in translation." : "Leave empty to show the English."}</small>
      ${ak ? `<div class="te-align" role="group" aria-label="Alignment"><span>Alignment</span>${[["", "Default"], ["left", "Left"], ["center", "Center"], ["right", "Right"], ["justify", "Justified"]].map(([v, l]) => `<button type="button" class="te-al${v === al ? " is-on" : ""}" aria-pressed="${v === al}" data-al-set="${v}">${l}</button>`).join("")}</div>` : ""}
      <p class="te-msg" id="te-msg" role="status"></p>
      <div class="te-actions">
        <button type="button" class="btn btn-primary btn-sm" data-te="save">Save for everyone</button>
        ${en[k] || fil[k] || al ? '<button type="button" class="btn btn-ghost btn-sm" data-te="reset">Use the original</button>' : ""}
        <button type="button" class="btn btn-ghost btn-sm" data-te="cancel">Cancel</button>
      </div>
      ${href && href !== "#" ? `<button type="button" class="btn btn-ghost btn-sm te-go" data-te="go">${href.startsWith("#") ? "Go to this page →" : "Open this link ↗"}</button>` : ""}`;
    document.body.appendChild(pop);
    // beside the text on a computer; a bottom sheet on a phone (CSS)
    if (innerWidth > 700) {
      const r = n.parentElement.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth;
      let top = r.bottom + 8; if (top + h > innerHeight - 80) top = Math.max(12, r.top - h - 8);
      pop.style.top = top + "px"; pop.style.left = Math.min(Math.max(12, r.left), innerWidth - w - 12) + "px";
    }
    const first = $(fixed ? "#te-en" : "#te-fil", pop); first.focus(); first.select();
  };
  const tidy = v => String(v || "").trim().replace(/\s+/g, " ");
  const save = async reset => {
    if (!cur || saving) return;
    if (!window.CSC_TEXTS.can()) { $("#te-msg", pop).textContent = "Sign in to Admin as an owner or Admin to save."; return; }
    const { k, fixed } = cur, next = window.CSC_TEXTS.get();
    next.en = next.en || {}; next.fil = next.fil || {};
    const builtIn = (window.CSC_FIL || {})[k];
    next.align = next.align && typeof next.align === "object" ? next.align : {};
    if (cur.ak) { if (reset || !cur.al) delete next.align[cur.ak]; else next.align[cur.ak] = cur.al; }
    if (reset) { delete next.en[k]; delete next.fil[k]; }
    else {
      if (fixed) { const v = tidy($("#te-en", pop).value); if (v && v !== k) next.en[k] = v; else delete next.en[k]; }
      const f = tidy($("#te-fil", pop).value);
      if (f && f !== builtIn) next.fil[k] = f; else delete next.fil[k];
    }
    saving = true;
    const btn = $('[data-te="save"]', pop); btn.disabled = true; btn.textContent = "Saving…";
    const ok = await window.CSC_TEXTS.save(next).catch(() => false);
    saving = false;
    if (ok) { if (cur) cur.saved = true; closePop(); paintBar(reset ? "Back to the original. Everyone now sees it." : "Saved. Everyone now sees the change."); }
    else if (pop) {
      btn.disabled = false; btn.textContent = "Save for everyone";
      $("#te-msg", pop).textContent = window.CSC_TEXTS.status() || "Couldn't save. Check your connection and try again.";
    }
  };

  /* ---------- turning it on and off ---------- */
  const start = () => {
    if (!window.CSC_TEXTS || !window.CSC_TEXTS.can()) return;
    on = true; document.body.classList.add("te-on");
    if (!bar) { bar = document.createElement("div"); bar.className = "te-bar te-ui"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Text editing"); }
    document.body.appendChild(bar);
    location.hash = "home"; scrollTo(0, 0);
    paintBar();
  };
  const stop = () => {
    on = false; closePop(); document.body.classList.remove("te-on");
    if (hoverEl) hoverEl.classList.remove("te-hover"); hoverEl = null;
    if (bar) bar.remove();
    location.hash = "admin";
  };
  window.CSC_TEXT_EDIT = { start, stop, on: () => on };

  /* ---------- clicks, pointer and keys ---------- */
  document.addEventListener("click", e => {
    if (!on || pass) return;
    const te = e.target.closest("[data-te]");
    if (te) {
      const a = te.dataset.te;
      if (a === "done") stop();
      else if (a === "lang") { const t = document.querySelector("[data-lang-toggle]"); if (t) { pass = true; try { t.click(); } finally { pass = false; } } setTimeout(() => paintBar(), 50); }
      else if (a === "save") save(false);
      else if (a === "reset") save(true);
      else if (a === "cancel") closePop();
      else if (a === "go" && cur) {
        const href = cur.href; closePop();
        if (href.startsWith("#")) { location.hash = href.slice(1); scrollTo(0, 0); }
        else window.open(href, "_blank", "noopener");
      }
      return;
    }
    const alb = e.target.closest("[data-al-set]");
    if (alb && cur) {
      cur.al = alb.dataset.alSet;
      pop.querySelectorAll("[data-al-set]").forEach(b => { const onb = b === alb; b.classList.toggle("is-on", onb); b.setAttribute("aria-pressed", String(onb)); });
      const blk = T.blockOf ? T.blockOf(cur.n.parentElement.closest("[data-path]") || cur.n.parentElement) : cur.n.parentElement;
      blk.style.textAlign = cur.al || "";
      return;
    }
    if (e.target.closest(".te-ui")) return;
    if (pop) { e.preventDefault(); e.stopPropagation(); closePop(); return; }
    const n = textAt(e.clientX, e.clientY);
    // buttons with no words (the menu, search, close) keep working
    if (!n && e.target.closest("a[href], button, summary, label, [role=button]")) return;
    e.preventDefault(); e.stopPropagation();
    if (n) openPop(n); else paintBar("That part can't be changed here. Click on a piece of text.");
  }, true);
  document.addEventListener("change", e => { if (on && e.target.id === "te-page") { closePop(); location.hash = e.target.value; scrollTo(0, 0); } });
  document.addEventListener("mousemove", e => {
    if (!on || pop) return;
    const n = e.target.closest && e.target.closest(".te-ui") ? null : textAt(e.clientX, e.clientY);
    const el = n ? n.parentElement : null;
    if (el === hoverEl) return;
    if (hoverEl) hoverEl.classList.remove("te-hover");
    hoverEl = el; if (el) el.classList.add("te-hover");
  });
  document.addEventListener("keydown", e => {
    if (!on) return;
    if (e.key === "Escape") { e.preventDefault(); if (pop) closePop(); else stop(); }
    if (pop && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(false); }
  });
  // leaving for the Admin page or the Members hub ends editing
  addEventListener("hashchange", () => {
    if (!on) return;
    const page = location.hash.replace("#", "").split("/")[0];
    if (["admin", "members", "profile", "requests", "request-form"].includes(page)) { on = false; closePop(); document.body.classList.remove("te-on"); if (bar) bar.remove(); }
    else paintBar();
  });
})();
