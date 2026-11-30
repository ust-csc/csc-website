/* UST CSC Website — on-page edit mode.
 * Click "Edit page", then click any text to change it or any photo to replace it.
 * Changes save in this browser right away. Use "Export" to copy or download the
 * updated content so it becomes part of the site for everyone.
 */
(function () {
  "use strict";
  const D = window.CSC_DATA;
  const E = window.CSC_EDITS;
  if (!D || !E) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- static text: give each heading/paragraph a stable key ---------- */
  const RENDERED = "#marquee-track, #cover-words, #cover-words-sr, #home-stories, #writings-list, #writings-feature, #reader, #home-writings, #past-councils, #calls, #directory, #adviser, #officers, #central-board, #all-news, #events-list, " +
    "#trace-issues, #trace-latest, #trace-years, #processes, #req-hr, #hr-intro, #rf-form, #rf-done, #lf-items, #lf-intro, #dl-groups, #faq-groups, .rf-side, #rf-kind, #rf-title, #rf-lead, .hub-user-copy, #ujrf-steps, #ujrf-hours, #ujrf-checklist, #gpoa-text, #pillars, #social-links, " +
    "#team-overlay, #contact-lead, .footer-contact, #check-progress, .edit-ui, .page[data-page=\"admin\"]";
  const CANDIDATES = "main h1, main h2, main h3, main p, main .btn, main .help strong, main .help span, " +
    "main .quick strong, main .quick span, .footer-hero h2, .footer-hero p, .footer-hero .btn, .site-footer strong, " +
    ".proto-banner, .footer-note";
  const hashText = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return "t" + (h >>> 0).toString(36); };
  const used = {};
  $$(CANDIDATES).forEach(el => {
    if (el.closest(RENDERED) || el.closest("[data-path]") || el.querySelector("[data-path]")) return;
    if (el.dataset.bind || el.children.length || !el.textContent.trim()) return;
    if (el.classList.contains("help-num") || el.classList.contains("help-go")) return;
    const base = hashText(el.textContent.trim().replace(/\s+/g, " "));
    used[base] = (used[base] || 0) + 1;
    el.dataset.copy = used[base] > 1 ? `${base}-${used[base]}` : base;
  });
  const applyCopy = () => $$("[data-copy]").forEach(el => {
    const v = D.copy[el.dataset.copy];   // old browser-only "Edit page" text is no longer applied
    if (typeof v === "string") el.textContent = v;
  });
  applyCopy();

  /* ---------- toolbar ---------- */
  const ui = document.createElement("div");
  ui.className = "edit-ui";
  ui.innerHTML = `
    <div class="edit-hint" role="status" hidden>Editing — click any outlined text to change it, or a photo to replace it. Changes save in this browser.</div>
    <div class="edit-bar">
      <button type="button" class="edit-btn edit-toggle" aria-pressed="false"><span aria-hidden="true">✎</span> Edit page</button>
      <button type="button" class="edit-btn edit-export" hidden>Export</button>
      <span class="edit-count" hidden></span>
    </div>
    <div class="edit-toast" role="status" aria-live="polite"></div>
    <input type="file" accept="image/*" class="edit-file" hidden>
    <div class="edit-modal" hidden>
      <div class="edit-panel" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <button type="button" class="edit-close" aria-label="Close">×</button>
        <h2 id="edit-title">Publish your edits</h2>
        <p>Your edits are saved in <strong>this browser only</strong>. To make them part of the site for everyone, export them:</p>
        <ol>
          <li><strong>Code project:</strong> copy or download the new <code>data.js</code> and replace <code>js/data.js</code> with it.</li>
          <li><strong>Single-file site:</strong> download the full page and upload it in place of the old <code>index.html</code>.</li>
        </ol>
        <div class="edit-actions">
          <button type="button" class="edit-btn" data-act="copy-data">Copy data.js</button>
          <button type="button" class="edit-btn ghost" data-act="dl-data">Download data.js</button>
          <button type="button" class="edit-btn ghost" data-act="dl-page">Download full page</button>
          <button type="button" class="edit-btn ghost" data-act="copy-page">Copy full page HTML</button>
        </div>
        <p class="edit-small">Downloads can be blocked inside some previews. If nothing downloads, use the Copy buttons and paste into a text file.</p>
        <hr>
        <button type="button" class="edit-btn danger" data-act="reset">Discard all my edits</button>
      </div>
    </div>`;
  // The "Edit page" button is retired: everything is edited in Admin now.
  // This file stays only for its download helper (CSC_EXPORT).
  const RETIRED = true;
  ui.hidden = true;
  document.body.appendChild(ui);
  document.addEventListener("csc-access", ev => {
    ui.hidden = RETIRED || !((ev.detail && (ev.detail.owner || ev.detail.admin)) || (window.CSC_ADMIN_FULL && window.CSC_ADMIN_FULL()));
    if (ui.hidden && editing) setEditing(false);
  });
  const toggle = $(".edit-toggle", ui), exportBtn = $(".edit-export", ui), hint = $(".edit-hint", ui);
  const count = $(".edit-count", ui), toast = $(".edit-toast", ui), file = $(".edit-file", ui), modal = $(".edit-modal", ui);

  let toastTimer;
  const say = msg => { toast.textContent = msg; toast.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("on"), 2200); };
  const total = () => Object.keys(E.store.paths).length + Object.keys(E.store.copy).length;
  const showCount = () => { const t = total(); count.hidden = !t; count.textContent = `${t} edit${t === 1 ? "" : "s"} saved`; };
  const persist = () => {
    try { localStorage.setItem(E.KEY, JSON.stringify(E.store)); return true; }
    catch (err) { say("This browser couldn't save that — the photo may be too large."); return false; }
  };

  let editing = false;
  const setEditing = on => {
    editing = on;
    document.body.classList.toggle("is-editing", on);
    toggle.setAttribute("aria-pressed", String(on));
    toggle.innerHTML = on ? "Done" : '<span aria-hidden="true">✎</span> Edit page';
    exportBtn.hidden = !on && !total();
    hint.hidden = !on;
    if (!on) $$("[contenteditable]").forEach(el => { el.removeAttribute("contenteditable"); });
    try { on ? sessionStorage.setItem("csc-editing", "1") : sessionStorage.removeItem("csc-editing"); } catch (err) {}
    showCount();
  };
  toggle.addEventListener("click", () => setEditing(!editing));
  exportBtn.addEventListener("click", () => { modal.hidden = false; $(".edit-close", modal).focus(); });
  const closeModal = () => { modal.hidden = true; exportBtn.focus(); };
  $(".edit-close", modal).addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });

  /* ---------- text editing ---------- */
  const startEdit = el => {
    if (el.isContentEditable) return;
    try { el.contentEditable = "plaintext-only"; } catch (err) { el.contentEditable = "true"; }
    if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
    el.focus();
    const sel = window.getSelection(), range = document.createRange();
    range.selectNodeContents(el); range.collapse(false); sel.removeAllRanges(); sel.addRange(range);
  };
  const saveEl = el => {
    const value = el.innerText.replace(/\s+\n/g, "\n").trim();
    if (el.dataset.path) {
      E.store.paths[el.dataset.path] = value;
      E.set(D, el.dataset.path, value);
      // keep twins (same path shown twice, e.g. the term) in sync
      $$(`[data-path="${el.dataset.path}"]`).forEach(t => { if (t !== el) t.textContent = value; });
    } else if (el.dataset.copy) {
      E.store.copy[el.dataset.copy] = value;
    }
    if (persist()) { say("Saved"); showCount(); }
  };

  document.addEventListener("click", e => {
    if (!editing || e.target.closest(".edit-ui")) return;
    const teamBtn = e.target.closest(".team-cta");
    if (teamBtn) {
      const card = teamBtn.closest("[data-officer]");
      e.preventDefault(); e.stopPropagation();
      if (card && window.CSC_OPEN_TEAM) window.CSC_OPEN_TEAM(Number(card.dataset.officer));
      return;
    }
    const img = e.target.closest("[data-img]");
    if (img) {
      e.preventDefault(); e.stopPropagation();
      file.dataset.path = img.dataset.img;
      file.value = ""; file.click();
      return;
    }
    const el = e.target.closest("[data-path], [data-copy]");
    if (el) { e.preventDefault(); e.stopPropagation(); startEdit(el); return; }
    // keep page navigation working, but don't follow other links while editing
    const a = e.target.closest("a");
    if (a && !a.closest(".site-header") && !(a.getAttribute("href") || "").startsWith("#")) e.preventDefault();
  }, true);

  document.addEventListener("keydown", e => {
    const el = e.target;
    if (!editing || !el.isContentEditable) return;
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); el.blur(); }
    if (e.key === "Escape") { el.blur(); }
  }, true);
  document.addEventListener("focusout", e => {
    const el = e.target;
    if (el.isContentEditable && (el.dataset.path || el.dataset.copy)) { el.removeAttribute("contenteditable"); saveEl(el); }
  }, true);

  /* ---------- photo replacement ---------- */
  file.addEventListener("change", () => {
    const f = file.files && file.files[0];
    const path = file.dataset.path;
    if (!f || !path) return;
    const reader = new FileReader();
    reader.onload = () => {
      const im = new Image();
      im.onload = () => {
        const portrait = /\.photo$/.test(path);
        let w = im.naturalWidth, h = im.naturalHeight, sx = 0, sy = 0;
        let ow, oh;
        if (portrait) {
          const target = 4 / 5;
          if (w / h > target) { const nw = h * target; sx = (w - nw) / 2; w = nw; }
          else { const nh = w / target; sy = (h - nh) * 0.12; h = nh; }
          ow = 400; oh = 500;
        } else {
          const s = Math.min(1, 1000 / Math.max(w, h)); ow = Math.round(w * s); oh = Math.round(h * s);
        }
        const c = document.createElement("canvas"); c.width = ow; c.height = oh;
        c.getContext("2d").drawImage(im, sx, sy, w, h, 0, 0, ow, oh);
        const url = c.toDataURL("image/jpeg", 0.82);
        E.store.paths[path] = url;
        E.set(D, path, url);
        if (persist()) {
          try { sessionStorage.setItem("csc-editing", "1"); } catch (err) {}
          say("Photo replaced");
          setTimeout(() => location.reload(), 350);
        }
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(f);
  });

  /* ---------- export ---------- */
  const dataText = data => {
    const out = JSON.parse(JSON.stringify(data || D));
    out.copy = Object.assign({}, D.copy, E.store.copy);
    return "/* UST CSC Website — content file (exported from the on-page editor). */\nwindow.CSC_DATA = " + JSON.stringify(out, null, 2).replace(/</g, "\\u003c") + ";\n";
  };
  const pageText = dataStr => {
    const doc = document.documentElement.cloneNode(true);
    const dataScript = doc.querySelector("#csc-data");
    if (!dataScript) return null;
    dataScript.textContent = "\n" + (dataStr || dataText());
    doc.querySelectorAll(".edit-ui").forEach(n => n.remove());
    // never ship what was typed into a form or who was signed in
    doc.querySelectorAll("#rf-preview, #rf-form, #hub-user, .hub-user-copy, #login-msg, #gsi-slot, #team-search, #dl-search, #faq-search").forEach(n => { if (n.tagName === "INPUT") n.removeAttribute("value"); else n.innerHTML = ""; });
    doc.querySelectorAll("#rf-gmail, #rf-mailto").forEach(n => n.removeAttribute("href"));
    const done = doc.querySelector("#rf-done"); if (done) done.hidden = true;
    const hc = doc.querySelector("#hub-content"); if (hc) hc.hidden = true;
    const hl = doc.querySelector("#hub-login"); if (hl) hl.hidden = false;
    const tov = doc.querySelector("#team-overlay"); if (tov) tov.hidden = true;
    doc.querySelectorAll(".page").forEach(p => { p.hidden = p.dataset.page !== "home"; p.classList.remove("page-enter"); });
    doc.querySelectorAll("[data-access]").forEach(c => { c.hidden = true; });
    doc.querySelectorAll("script[src*='accounts.google.com']").forEach(s => s.remove());
    doc.classList.remove("m-enter", "m-entered");
    // these lists are rebuilt from the data on load, so ship them empty
    doc.querySelectorAll("#home-stories, #writings-list, #writings-feature, #home-writings, #past-councils, #post-reader, #writing-reader, #calls, #req-hr, #trace-latest, #trace-years, #faq-groups, #dl-groups, #lf-items, #hr-intro, #directory, #adviser, #officers, #central-board, #all-news, #events-list, #trace-issues, #trace-latest, #trace-years, #processes, #ujrf-steps, #ujrf-hours, #ujrf-checklist, #gpoa-text, #pillars, #social-links, #team-head, #team-list, #lf-items, #dl-groups, #faq-groups").forEach(n => { n.innerHTML = ""; });
    doc.querySelectorAll("#marquee-track, #cover-words, #cover-words-sr").forEach(n => { n.innerHTML = ""; });
    doc.querySelectorAll("#cover-img, #council-photo").forEach(n => n.removeAttribute("src"));   // set again from the data on load
    doc.querySelectorAll("[contenteditable]").forEach(n => n.removeAttribute("contenteditable"));
    const body = doc.querySelector("body"); if (body) body.classList.remove("is-editing", "no-scroll");
    return "<!DOCTYPE html>\n" + doc.outerHTML;
  };
  // Inside the Claude artifact viewer, files go through its downloads capability
  // (which accepts .txt/.html, not .js). Opened as a normal file, a plain link works.
  let dlCap = null;
  if (window.claude && typeof window.claude.use === "function") {
    window.claude.use("downloads").then(ns => { dlCap = ns; }).catch(() => {});
  }
  const download = async (name, text, type) => {
    if (dlCap) {
      const fname = /\.js$/.test(name) ? name + ".txt" : name;
      try {
        await dlCap.save({ filename: fname, data: text });
        say(fname === name ? `Saved ${name}` : `Saved ${fname} — rename it to ${name}`);
      } catch (err) {
        const code = err && err.code;
        say(code === "declined" ? "Download cancelled." : code === "rate_limited" ? "Please wait a moment and try again." : "Download unavailable here — use Copy instead.");
      }
      return;
    }
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = name; ui.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      say(`Downloading ${name}…`);
    } catch (err) { say("Download blocked here — use Copy instead."); }
  };
  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); say(`${label} copied`); }
    catch (err) { say("Copy was blocked — try Download instead."); }
  };
  window.CSC_EXPORT = { dataText, pageText, download, copy, say };
  let resetArmed = false;
  modal.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "copy-data") copy(dataText(), "data.js");
    if (act === "dl-data") download("data.js", dataText(), "text/javascript");
    if (act === "dl-page" || act === "copy-page") {
      const page = pageText();
      if (!page) { say("Full-page export works on the single-file version of the site."); return; }
      act === "dl-page" ? download("index.html", page, "text/html") : copy(page, "Full page");
    }
    if (act === "reset") {
      if (!resetArmed) { resetArmed = true; b.textContent = "Click again to discard everything"; setTimeout(() => { resetArmed = false; b.textContent = "Discard all my edits"; }, 4000); return; }
      try { localStorage.removeItem(E.KEY); } catch (err) {}
      location.reload();
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  /* resume edit mode after a photo swap */
  let resume = false;
  try { resume = sessionStorage.getItem("csc-editing") === "1"; } catch (err) {}
  setEditing(resume);
  exportBtn.hidden = !resume && !total();
})();
