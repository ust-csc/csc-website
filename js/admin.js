/* UST CSC Website - Admin page and live content.
 *
 * The Admin page (#admin) lets the OPRO office account (and OPRO members) edit
 * the whole site from one place, term after term:
 *   Council   - term & GPOA, Executive Board (with office directories), Central Board,
 *               adviser, past councils, and a "Start a new term" tool
 *   Posts     - updates & events (with photos), Latest Writing, home stories, Tiger Trace
 *   Services  - FAQs, downloads, lost & found
 *
 * Where it saves:
 *  - Running as the preview copy with db: each list is one shared document
 *    (data/site/content/<key>), live for every visitor. Only the artifact's Editors
 *    and owner can save. Photos upload to the artifact's own storage.
 *  - Anywhere else: saves stay in this browser (photos are embedded), and
 */
(function () {
  "use strict";
  const D = window.CSC_DATA, S = window.CSC_SHARED, E = window.CSC_EDITS;
  if (!D || !S) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = S.clone;
  const getK = (o, k) => k.split(".").reduce((x, p) => (x == null ? x : x[p]), o);
  const setK = (o, k, v) => { const ps = k.split("."); let x = o; ps.slice(0, -1).forEach(p => { if (!x[p] || typeof x[p] !== "object") x[p] = {}; x = x[p]; }); x[ps.at(-1)] = v; };
  const slugify = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const ASSETS = window.CSC_ASSETS || {};
  const okImg = u => !u || /^\/_blob\/[A-Za-z0-9_-]+$/.test(u) || /^fsimg:[a-z0-9]{6,40}$/i.test(u) || /^https:\/\/\S+$/i.test(u) || /^assets\/\S+$/i.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(u);
  const GALLERY_MAX = 4;   // plus the main photo: 5 photos per story
  // what an upload is shrunk to, shown under each photo field
  const savedAs = shape => {
    if (!dbPhotos()) return "It's resized automatically.";
    if (shape === "logo") return "Saved at 256 px with its transparent background, usually under 100 KB.";
    if (shape === "art") return "Saved at 640 px with its transparent background, usually under 250 KB.";
    return shape === "portrait" ? "Saved at 720 px, about 60-90 KB." : shape === "flyer" ? "Saved at 1800 px, about 300-450 KB, sharp enough for small print." : "Saved at 1400 px wide, about 150-250 KB.";
  };
  // photos kept in the free Firebase database (no Storage) on the site's own address
  const dbPhotos = () => !!(window.CSC_FIRE && !(window.claude && typeof window.claude.use === "function") && !((D.firebase || {}).useStorage));
  /* ---------- photo storage ---------- */
  const FREE_MB = 1024;
  let photoInfo = null, photoBusy = false, photoMsg = "";
  const usedRefs = () => {
    const ids = new Set(), re = /fsimg:([a-z0-9]{6,40})/gi;
    const scan = v => { const t = JSON.stringify(v || null); let m; while ((m = re.exec(t))) ids.add(m[1].toLowerCase()); };
    Object.values(shared).forEach(r => scan(r && r.value)); Object.values(work).forEach(scan);
    return ids;
  };
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="ps-"]'); if (!b || photoBusy) return;
    const act = b.dataset.act;
    if (act === "ps-ask") { photoMsg = "confirm"; rerender(); return; }
    if (act === "ps-cancel") { photoMsg = ""; rerender(); return; }
    photoBusy = true; rerender();
    try {
      if (act === "ps-load") { photoInfo = await window.CSC_FIRE.photoList(); photoMsg = ""; }
      if (act === "ps-delete" && photoInfo) {
        const used = usedRefs(), dayAgo = Date.now() - 864e5;
        const ids = photoInfo.filter(p => !used.has(p.id.toLowerCase()) && (p.at || 0) < dayAgo).map(p => p.id);
        const gone = await window.CSC_FIRE.deletePhotos(ids);
        photoInfo = photoInfo.filter(p => !gone.includes(p.id));
        photoMsg = gone.length === ids.length ? `Deleted ${gone.length} unused photo${gone.length === 1 ? "" : "s"}.` : `Deleted ${gone.length} of ${ids.length}. The rest couldn't be deleted; try again later.`;
      }
    } catch (err) { photoMsg = err && err.code === "permission_denied" ? "Your account can't do this. Owners and Admin can, once the newest database rules are published." : "Couldn't reach the photo storage. Try again in a moment."; }
    photoBusy = false; rerender();
  });
  /* ---------- Backups: the weekly copy in Drive, a copy now, and bringing one back ---------- */
  let bkStatus, bkMsg = "", bkFile = null, bkBusy = false;
  const BK_FOLDER = "CSC website backups";
  const backupHtml = () => {
    if (bkStatus === undefined && mode === "live" && window.CSC_FIRE && window.CSC_FIRE.backupStatus) {
      bkStatus = null; window.CSC_FIRE.backupStatus().then(v => { bkStatus = v || false; rerender(); }).catch(() => { bkStatus = "error"; rerender(); });
    }
    const st = bkStatus, last = st && st.at ? Number(st.at) : 0, old = last && Date.now() - last > 8 * 864e5;
    const weekly = mode !== "live" ? `<p class="bk-state">The weekly backup works on the site's own address, not in this preview copy.</p>`
      : st === undefined || st === null ? `<p class="bk-state">Checking…</p>`
      : st === "error" ? `<p class="bk-state is-warn">Couldn't check. Publish the newest database rules, then reload.</p>`
      : !last ? `<p class="bk-state is-warn">Not set up yet, or it hasn't run yet. See the steps below.</p>`
      : `<p class="bk-state${old ? " is-warn" : " is-ok"}"><strong>Last weekly backup: ${esc(when(last))}</strong>${old ? " — more than a week ago. Check that the script's schedule is still on." : ""}<br><span class="muted">${st.items ? esc(String(st.items)) + " items saved" : "Saved"}${st.photos ? ", photos too" : ""}, to the Drive folder “${esc(st.folder || BK_FOLDER)}”. The newest ${esc(String(st.kept || 12))} are kept.</span></p>`;
    const rows = bkFile ? Object.keys(bkFile.items).filter(k => byKey[k] && canList(byKey[k])) : [];
    return `<div class="admin-object bk">
        <h3 class="bk-h">Weekly backup to Google Drive</h3>
        ${weekly}
        <p class="note">Every Sunday at about 2 AM, a copy of everything the site saved (pages, lists, settings, requests and photos) goes to the “${BK_FOLDER}” folder in the Drive of the account that runs the backup script. Member lists stay in that private folder.</p>
        <details class="bk-how"><summary>How to set it up (once)</summary>
          <ol>
            <li>Sign in to Google as the account that owns the Firebase project, ideally the CSC's official UST account.</li>
            <li>Open <a href="https://script.google.com" target="_blank" rel="noopener">script.google.com</a> → New project. Paste in <code>tools/notify.gs</code> from the website files, and replace the project settings with <code>tools/appsscript.json</code> (Project Settings → Show "appsscript.json").</li>
            <li>Fill in the SETTINGS at the top: the approvers' emails. The backup folder and how many to keep are already filled in.</li>
            <li>Choose <strong>setUp</strong> and press Run, then allow the permissions. This turns on the weekly backup and the approval emails.</li>
            <li>To make a backup right away, choose <strong>backup</strong> and press Run. This page then shows the date.</li>
          </ol>
          <p class="note">To bring back something from a Drive backup, download the backup file from the Drive folder and use “Bring back from a backup file” below.</p>
        </details>
      </div>
      <div class="admin-object bk">
        <h3 class="bk-h">Download a backup now</h3>
        <p>Saves everything edited in Admin to a file on this device, like before a big change or at turnover. Photos stay in the weekly backup.</p>
        <button type="button" class="btn btn-primary btn-sm" data-act="bk-dl"${bkBusy ? " disabled" : ""}>Download backup</button>
      </div>
      <div class="admin-object bk">
        <h3 class="bk-h">Bring back from a backup file</h3>
        <p>Choose a backup file from this page or from the Drive folder. Pick what to bring back. It loads into Admin as unsaved changes, so you can check it before saving. Nothing changes on the site until you save.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-act="bk-pick"${bkBusy ? " disabled" : ""}>Choose backup file</button>
        <input type="file" id="bk-file" accept=".json,application/json" hidden>
        ${bkFile ? `<div class="bk-pickbox"><p><strong>${esc(bkFile.name)}</strong><br><span class="muted">Saved ${esc(bkFile.at ? when(bkFile.at) : "on an unknown date")}. ${rows.length} part${rows.length === 1 ? "" : "s"} you can bring back.</span></p>
          ${rows.length ? `<div class="bk-rows">${rows.map(k => `<label class="admin-check"><input type="checkbox" data-bk-key="${esc(k)}" checked> ${esc(gName(byKey[k].group))} → ${esc(byKey[k].label)}${bkFile.items[k].updatedAt ? ` <span class="muted">(saved ${esc(when(bkFile.items[k].updatedAt))})</span>` : ""}</label>`).join("")}</div>
          <div class="bk-actions"><button type="button" class="btn btn-primary btn-sm" data-act="bk-load">Load the ticked parts</button> <button type="button" class="admin-mini" data-act="bk-cancel">Cancel</button></div>` : `<p class="note">This file has nothing your account can bring back.</p>`}</div>` : ""}
        ${bkMsg ? `<p class="bk-msg" role="status">${esc(bkMsg)}</p>` : ""}
      </div>`;
  };
  const readBackup = (name, text) => {
    const j = JSON.parse(text), items = {};
    if (j && j.kind === "csc-website-backup" && j.shared) Object.keys(j.shared).forEach(k => { const r = j.shared[k]; if (r && typeof r === "object" && "value" in r) items[k] = r; });
    else if (j && j.docs) Object.keys(j.docs).forEach(p => { const m = /^data\/site\/content\/([A-Za-z]+)$/.exec(p), r = j.docs[p]; if (m && r && typeof r === "object" && "value" in r) items[m[1]] = r; });
    if (!Object.keys(items).length) throw new Error("empty");
    return { name, at: j.at ? Date.parse(j.at) || j.at : 0, items };
  };
  document.addEventListener("click", e => {
    const b = e.target.closest('#admin-editor [data-act^="bk-"]'); if (!b || bkBusy) return;
    const act = b.dataset.act;
    if (act === "bk-dl") {
      const out = { kind: "csc-website-backup", version: 1, at: new Date().toISOString(), site: location.hostname, shared: {} };
      Object.keys(shared).forEach(k => { if (byKey[k] && shared[k]) out.shared[k] = shared[k]; });
      const n = Object.keys(out.shared).length;
      const a = document.createElement("a"), d = new Date();
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
      a.download = `CSC website backup ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      bkMsg = n ? `Downloaded a backup of ${n} saved part${n === 1 ? "" : "s"}. Keep it somewhere safe, like the CSC's Drive.` : "Nothing has been saved in Admin yet, so the backup is empty.";
      rerender(); return;
    }
    if (act === "bk-pick") { const f = $("#bk-file"); if (f) f.click(); return; }
    if (act === "bk-cancel") { bkFile = null; bkMsg = ""; rerender(); return; }
    if (act === "bk-load" && bkFile) {
      const keys = [...editorEl.querySelectorAll("[data-bk-key]:checked")].map(x => x.dataset.bkKey).filter(k => byKey[k] && canList(byKey[k]));
      if (!keys.length) { bkMsg = "Tick at least one part."; rerender(); return; }
      keys.forEach(k => { const L = byKey[k]; work[k] = withDefaults(L, cleanValue(L, clone(bkFile.items[k].value))); });
      bkMsg = `Loaded ${keys.length} part${keys.length === 1 ? "" : "s"} as unsaved changes: ${keys.map(k => byKey[k].label).join(", ")}. Open each one to check it, then save.`;
      bkFile = null; rerender(); return;
    }
  });
  document.addEventListener("change", async e => {
    const inp = e.target.closest("#bk-file"); if (!inp || !inp.files.length) return;
    const f = inp.files[0];
    if (f.size > 25 * 1048576) { bkMsg = "That file is too big to be a website backup."; rerender(); return; }
    try { bkFile = readBackup(f.name, await f.text()); bkMsg = ""; }
    catch (err) { bkFile = null; bkMsg = "That file isn't a CSC website backup. Choose a file named like “CSC website backup 2026-12-21.json”."; }
    rerender();
  });
  const photosHtml = () => {
    if (!window.CSC_FIRE || (window.claude && typeof window.claude.use === "function")) return `<div class="admin-object"><p class="note">Photo storage is checked on the site's own address (GitHub Pages). This version keeps its photos separately.</p></div>`;
    if (!photoInfo) return `<div class="admin-object ps-card"><p>Check how many photos the site keeps and how much of the free 1 GB they use.</p>
      <button type="button" class="btn btn-primary btn-sm" data-act="ps-load"${photoBusy ? " disabled" : ""}>${photoBusy ? "Checking…" : "Check photo storage"}</button>${photoMsg ? `<p class="note">${esc(photoMsg)}</p>` : ""}</div>`;
    const list = photoInfo, used = usedRefs(), dayAgo = Date.now() - 864e5;
    const known = list.filter(p => p.bytes > 0), avg = known.length ? known.reduce((a, p) => a + p.bytes, 0) / known.length : 250 * 1024;
    const total = list.reduce((a, p) => a + (p.bytes > 0 ? p.bytes : avg), 0);
    const mbUsed = total / 1048576, pct = Math.min(100, mbUsed / FREE_MB * 100);
    const unused = list.filter(p => !used.has(p.id.toLowerCase()) && (p.at || 0) < dayAgo);
    const unusedMb = unused.reduce((a, p) => a + (p.bytes > 0 ? p.bytes : avg), 0) / 1048576;
    const roomFor = Math.max(0, Math.floor((FREE_MB * 1048576 - total) / avg));
    return `<div class="admin-object ps-card">
      <div class="ps-top"><strong>${mbUsed < 10 ? mbUsed.toFixed(1) : Math.round(mbUsed)} MB</strong><span>of ${FREE_MB.toLocaleString()} MB free space · ${list.length.toLocaleString()} photo${list.length === 1 ? "" : "s"}</span></div>
      <div class="ps-track" role="img" aria-label="${pct.toFixed(1)}% used"><i style="width:${Math.max(.6, pct).toFixed(2)}%"></i></div>
      <p class="note">Room for about <strong>${roomFor.toLocaleString()}</strong> more photos at the current average of ${Math.round(avg / 1024)} KB each.</p>
      ${unused.length ? `<div class="ps-unused"><p><strong>${unused.length} photo${unused.length === 1 ? " isn't" : "s aren't"} used</strong> by any saved post, page or flyer (${unusedMb.toFixed(1)} MB). Deleting them frees space. Photos added in the last day are never counted, in case they're waiting to be saved.</p>
        ${photoMsg === "confirm" ? `<p class="admin-warn">This permanently deletes ${unused.length} photo${unused.length === 1 ? "" : "s"}. It can't be undone.</p>
          <button type="button" class="btn btn-ghost btn-sm" data-act="ps-cancel">Keep them</button> <button type="button" class="btn btn-primary btn-sm admin-danger-solid" data-act="ps-delete">Delete ${unused.length} unused photo${unused.length === 1 ? "" : "s"}</button>`
        : `<button type="button" class="btn btn-ghost btn-sm" data-act="ps-ask"${photoBusy ? " disabled" : ""}>Delete unused photos…</button>`}</div>`
        : `<p class="note">Every photo is in use. Nothing to clean up.</p>`}
      ${photoMsg && photoMsg !== "confirm" ? `<p class="note ps-msg">${esc(photoMsg)}</p>` : ""}
      <button type="button" class="admin-mini" data-act="ps-load"${photoBusy ? " disabled" : ""}>Check again</button>
    </div>`;
  };
  /* ---------- message storage: copy old conversations for Drive, then delete them ---------- */
  let msgInfo = null, msgBusy = false, msgMsg = "", msgSaved = "", msgBefore = "";
  const ayStart = () => { const d = new Date(), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-08-01`; };   // UST's academic year starts in August
  const msgOld = () => { const cut = new Date((msgBefore || ayStart()) + "T00:00:00").getTime(); return (msgInfo || []).filter(t => t.status === "done" && (t.lastAt || t.at || 0) < cut); };
  const csvCell = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const fmt = ms => { const d = new Date(ms); return isNaN(d) ? "" : d.toLocaleString("en-PH", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
  const msgStoreHtml = () => {
    if (!window.CSC_FIRE || !window.CSC_FIRE.inbox || (window.claude && typeof window.claude.use === "function")) return `<div class="admin-object"><p class="note">Message storage is checked on the site's own address (GitHub Pages). This preview version has only sample messages.</p></div>`;
    if (!msgInfo) return `<div class="admin-object ps-card"><p>See how many conversations the site keeps and how much space they use.</p>
      <button type="button" class="btn btn-primary btn-sm" data-act="ms-load"${msgBusy ? " disabled" : ""}>${msgBusy ? "Checking…" : "Check message storage"}</button>${msgMsg ? `<p class="note">${esc(msgMsg)}</p>` : ""}</div>`;
    const all = msgInfo, open = all.filter(t => t.status !== "done").length, done = all.length - open;
    const msgs = all.reduce((a, t) => a + (t.count || 1), 0), kb = Math.max(1, Math.round(msgs * 1.2 + all.length * .6));
    const old = msgOld(), oldMsgs = old.reduce((a, t) => a + (t.count || 1), 0), key = (msgBefore || ayStart()) + ":" + old.length;
    return `<div class="admin-object ps-card">
      <div class="ps-top"><strong>${kb < 1024 ? kb + " KB" : (kb / 1024).toFixed(1) + " MB"}</strong><span>about, of the same free 1 GB as photos · ${all.length} conversation${all.length === 1 ? "" : "s"} (${open} open, ${done} done) · ${msgs} message${msgs === 1 ? "" : "s"}</span></div>
      <p class="note">Messages are text only, about 1 KB each, so they use very little space.</p>
      <div class="ps-unused">
        <label class="ms-date"><span>Done conversations whose last message is before</span> <input type="date" id="ms-before" value="${esc(msgBefore || ayStart())}"></label>
        <p><strong>${old.length} conversation${old.length === 1 ? "" : "s"}</strong> (${oldMsgs} message${oldMsgs === 1 ? "" : "s"}). Open conversations are never included.</p>
        ${old.length ? `<p class="ms-step"><strong>1.</strong> <button type="button" class="btn btn-ghost btn-sm" data-act="ms-csv"${msgBusy ? " disabled" : ""}>${msgBusy === "csv" ? "Preparing…" : "Save a copy (spreadsheet file)"}</button></p>
        <p class="note">Then upload the file to the CSC's Google Drive (it opens in Google Sheets). Keep it private: it has students' emails.</p>
        <p class="ms-step"><strong>2.</strong> ${msgSaved !== key ? `<button type="button" class="btn btn-ghost btn-sm" disabled>Delete ${old.length} conversation${old.length === 1 ? "" : "s"}</button> <small class="note">Save a copy first.</small>`
          : msgMsg === "confirm" ? `<span class="admin-warn">This permanently deletes ${old.length} conversation${old.length === 1 ? "" : "s"} from the site. Students will no longer see them. It can't be undone.</span><br>
            <button type="button" class="btn btn-ghost btn-sm" data-act="ms-cancel">Keep them</button> <button type="button" class="btn btn-primary btn-sm admin-danger-solid" data-act="ms-delete">Delete ${old.length} conversation${old.length === 1 ? "" : "s"}</button>`
          : `<button type="button" class="btn btn-ghost btn-sm" data-act="ms-ask"${msgBusy ? " disabled" : ""}>Delete ${old.length} conversation${old.length === 1 ? "" : "s"}…</button>`}</p>` : `<p class="note">Nothing to clean up for this date.</p>`}
      </div>
      ${msgMsg && msgMsg !== "confirm" ? `<p class="note ps-msg">${esc(msgMsg)}</p>` : ""}
      <button type="button" class="admin-mini" data-act="ms-load"${msgBusy ? " disabled" : ""}>Check again</button>
    </div>`;
  };
  document.addEventListener("change", e => { if (e.target && e.target.id === "ms-before") { msgBefore = e.target.value; msgMsg = ""; rerender(); } });
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="ms-"]'); if (!b || msgBusy) return;
    const act = b.dataset.act, F = window.CSC_FIRE && window.CSC_FIRE.inbox;
    if (!F) return;
    if (act === "ms-ask") { msgMsg = "confirm"; rerender(); return; }
    if (act === "ms-cancel") { msgMsg = ""; rerender(); return; }
    msgBusy = act === "ms-csv" ? "csv" : true; rerender();
    try {
      if (act === "ms-load") { msgInfo = await F.forTeam("comms"); msgMsg = ""; }
      if (act === "ms-csv") {
        const old = msgOld(), rows = [["Conversation", "Subject", "Student", "Started", "Status", "Message from", "Sent", "Message"]];
        for (const t of old) {
          const ms = await F.messages(t.id);
          ms.forEach(m => rows.push([t.id, t.subject, t.by, fmt(t.at), t.status, m.from === "team" ? "Committee" : "Student", fmt(m.at), m.text]));
        }
        const csv = "\ufeff" + rows.map(r => r.map(csvCell).join(",")).join("\r\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        a.download = `CSC messages before ${msgBefore || ayStart()}.csv`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        msgSaved = (msgBefore || ayStart()) + ":" + old.length;
        msgMsg = `Saved ${rows.length - 1} message${rows.length === 2 ? "" : "s"} to a file. Upload it to Google Drive, then delete below.`;
      }
      if (act === "ms-delete") {
        const old = msgOld(); let n = 0;
        for (const t of old) { try { await F.remove(t.id); n++; } catch (err) { if (err && err.code === "permission_denied") throw err; } }
        msgInfo = await F.forTeam("comms"); msgSaved = "";
        msgMsg = n === old.length ? `Deleted ${n} conversation${n === 1 ? "" : "s"}.` : `Deleted ${n} of ${old.length}. Try again for the rest.`;
      }
    } catch (err) { msgMsg = err && err.code === "permission_denied" ? "Your account can't do this. Owners and Admin can, once the newest database rules are published." : "Couldn't reach the message storage. Try again in a moment."; }
    msgBusy = false; rerender();
  });
  const PHOTO_MAX_MB = (() => { const n = Number(((D.members || {}).admin || {}).photoMaxMb); return Number.isFinite(n) && n > 0 ? n : 10; })();
  const mb = n => (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace(/\.0$/, "");
  document.addEventListener("csc-img", () => { document.querySelectorAll("img[data-fsimg]").forEach(im => { const u = window.CSC_IMG ? window.CSC_IMG(im.dataset.fsimg) : ""; if (u && im.getAttribute("src") !== u) im.src = u; }); });
  const imgSrc = u => ASSETS[u] || (/^fsimg:/i.test(u || "") ? (window.CSC_IMG ? window.CSC_IMG(u) : "") : okImg(u) ? u : "");
  const okUrl = u => !u || /^https:\/\/\S+$/i.test(u) || /^#[a-z0-9/-]+$/i.test(u) || /^assets\/\S+$/i.test(u);

  /* ================= what can be edited ================= */
  const PAGES = $$(".page").filter(p => !p.dataset.members && !["members", "admin", "request-form"].includes(p.dataset.page))
    .map(p => { const h = p.querySelector("h1"); return { v: "#" + p.dataset.page, t: h ? h.textContent.trim() : p.dataset.page }; });
  const PERSON = [
    { k: "role", label: "Position", req: 1 },
    { k: "name", label: "Name", req: 1 },
    { k: "note", label: "Other role", hint: "Optional line under the name, like Director, Office for Student Affairs (OSA) or President, Faculty of Arts and Letters Student Council." },
    { k: "photo", label: "Photo", type: "image", shape: "portrait", hint: "A portrait photo. It's cropped to 4:5." },
    { k: "oic", label: "Officer-in-Charge", type: "check", hint: "Tick when no one was elected to this position and someone serves as OIC. The card then says Officer-in-Charge under the position." },
    { k: "oicOther", label: "This OIC also holds another position", type: "check", hint: "Tick when the Officer-in-Charge is already an officer in another position, like the Vice President serving as OIC Auditor." },
    { k: "otherRole", label: "Their other position", hint: "Like Vice President. Used only when the box above is ticked; the card then says Also the Vice President." },
    { k: "hidden", label: "Hide this position on the website", type: "check", hint: "Keeps the entry here in Admin but takes the card off The Council page, like for a vacant position." }];
  // seasons and events: preset colors, and whether one is on today
  const SEASON_PRESETS = {
    paskuhan: { btn: "#c8102e", btnText: "#ffffff", label: "#f8bc01", heroBg: "#1b1464", band: "#0e5b3a", bandText: "#ffffff", noticeBg: "#fde7ea", noticeFg: "#7a0a1c", pawColor: "#f8bc01" },
    roar: { btn: "#f8bc01", btnText: "#050342", label: "#f8bc01", heroBg: "#050342", band: "#f8bc01", bandText: "#050342", noticeBg: "#fff6d6", noticeFg: "#5a4300", pawColor: "#f8bc01" },
    bacc: { btn: "#e6e8f0", btnText: "#050342", label: "#c9ccda", heroBg: "#050342", band: "#3b3f5c", bandText: "#ffffff", noticeBg: "#eef0f6", noticeFg: "#2b2f4a", pawColor: "#c9ccda" },
    normal: { btn: "", btnText: "", label: "", heroBg: "", band: "", bandText: "", noticeBg: "", noticeFg: "", pawColor: "" } };
  const seasonOn = it => { const d = new Date(), t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; return !it.off && it.start && it.end && it.start <= t && t <= it.end; };
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const SEASON_BASE = { btn: "#f8bc01", btnText: "#050342", label: "#f8bc01", heroBg: "#050342", band: "#f8bc01", bandText: "#050342", noticeBg: "#fff6d6", noticeFg: "#050342" };
  const contrastHtml = it => {
    const c = k => /^#[0-9a-f]{6}$/i.test(it[k] || "") ? it[k] : SEASON_BASE[k];
    const bad = [["Button text", "btn", "btnText"], ["Band text", "band", "bandText"], ["Notice text", "noticeBg", "noticeFg"], ["Small labels", "heroBg", "label"]].filter(([, a, b]) => contrast(c(a), c(b)) < 4.5).map(x => x[0]);
    return bad.length ? `<p class="admin-warn">Hard to read: ${bad.join(", ")}. Pick a lighter or darker color.</p>` : `<p class="note">All text is easy to read with these colors.</p>`;
  };
  /* ---- Seasons and events: the color studio ---- */
  const SC_PARTS = [
    { name: "Buttons", keys: [["btn", "Background"], ["btnText", "Text"]] },
    { name: "Home top", keys: [["heroBg", "Background"], ["label", "Small labels"]] },
    { name: "Moving band", keys: [["band", "Background"], ["bandText", "Text"]] },
    { name: "Notice strip", keys: [["noticeBg", "Background"], ["noticeFg", "Text"]] },
    { name: "Tiger's prints", keys: [["pawColor", "Prints"]] }];
  const SC_LOOKS = [["paskuhan", "Paskuhan"], ["roar", "Roarientation"], ["bacc", "Baccalaureate"]];   // the normal site's own colors are fixed and not edited here
  const SC_SWATCHES = ["#050342", "#1b1464", "#2c29a6", "#29a9e1", "#9fd8f5", "#f8bc01", "#ffd95c", "#fff6d6",
    "#c8102e", "#7a0a1c", "#fde7ea", "#0e5b3a", "#3ddc84", "#e3f4ea", "#3b3f5c", "#c9ccda", "#eef0f6", "#ffffff", "#000000", "#6b3fa0"];
  const PAW_PATH = "M12 21.5c-3.2 0-5.6-1.9-5.6-4.3 0-2.6 2.6-5.2 5.6-5.2s5.6 2.6 5.6 5.2c0 2.4-2.4 4.3-5.6 4.3ZM5.2 11.8a2.2 2.7 -18 1 1 .1 0ZM18.8 11.8a2.2 2.7 18 1 1 .1 0ZM9 6.4a2.2 2.8 -6 1 1 .1 0ZM15 6.4a2.2 2.8 6 1 1 .1 0Z";
  // color math for the picker: hex <-> hue (0-360), saturation and brightness (0-1)
  const hexHsv = h => { const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hu = 0;
    if (d) hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [Math.round(((hu * 60) + 360) % 360), mx ? d / mx : 0, mx]; };
  const hsvHex = (h, sa, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * sa * Math.max(0, Math.min(k, 4 - k, 1)); };
    return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join(""); };
  // 12 hues × 6 shades, plus grays
  const SC_MANY = [...[0, 15, 30, 45, 60, 90, 140, 170, 200, 220, 250, 290, 330].flatMap(h => [[.15, 1], [.35, 1], [.65, .95], [.9, .85], [.9, .6], [.9, .35]].map(([sa, v]) => hsvHex(h, sa, v))),
    ...[1, .85, .7, .55, .4, .25, .12, 0].map(v => hsvHex(0, 0, v))];
  let scRecent = []; try { scRecent = JSON.parse(localStorage.getItem("csc-sc-recent") || "[]").filter(x => /^#[0-9a-f]{6}$/i.test(x)).slice(0, 10); } catch (e) {}
  const scRemember = h => { if (!h) return; scRecent = [h, ...scRecent.filter(x => x !== h)].slice(0, 10); try { localStorage.setItem("csc-sc-recent", JSON.stringify(scRecent)); } catch (e) {} };
  let scOpen = "";   // "at:key" of the color being picked
  const artColors = {};   // main colors found in an uploaded picture, by its address
  const scColor = (it, k) => /^#[0-9a-f]{6}$/i.test(it[k] || "") ? it[k] : SEASON_BASE[k] || (k === "pawColor" ? "#f8bc01" : "#ffffff");
  const findArtColors = u => {
    if (!u || artColors[u]) return; artColors[u] = [];
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = 48; c.height = Math.max(1, Math.round(48 * im.height / im.width));
        const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height).data, bins = {};
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const key = [d[i], d[i + 1], d[i + 2]].map(x => Math.min(7, x >> 5)).join(); (bins[key] = bins[key] || { n: 0, r: 0, g: 0, b: 0 }); const B = bins[key]; B.n++; B.r += d[i]; B.g += d[i + 1]; B.b += d[i + 2]; }
        artColors[u] = Object.values(bins).sort((a, b) => b.n - a.n).slice(0, 6).map(B => "#" + [B.r, B.g, B.b].map(x => Math.round(x / B.n).toString(16).padStart(2, "0")).join(""));
      } catch (e) { artColors[u] = []; }
      $$(".sc").forEach(el => { const o = objAt(el.dataset.scAt); if (o) el.innerHTML = studioHtml(o, el.dataset.scAt); });
    };
    im.src = u;
  };
  const studioHtml = (it, at) => {
    const c = k => scColor(it, k);
    const arts = [it.cover, it.art].map(u => imgSrc(u || "")).filter(Boolean);
    arts.forEach(findArtColors);
    const fromArt = [...new Set(arts.flatMap(u => artColors[u] || []))].slice(0, 8);
    const hat = imgSrc(it.hat || ""), crest = (document.querySelector(".site-header .logo") || {}).src || "";
    const pick = scOpen.startsWith(at + ":") ? scOpen.slice(at.length + 1) : "";
    const pickName = pick && SC_PARTS.flatMap(p => p.keys.map(([k, l]) => [k, `${p.name}: ${l}`])).find(x => x[0] === pick);
    const lines = (it.lines || []).filter(Boolean);
    return `
      <div class="sc-looks" role="group" aria-label="Start from a look">${SC_LOOKS.map(([k, n]) => { const P = SEASON_PRESETS[k], dots = ["btn", "band", "noticeBg"].map(x => P[x] || SEASON_BASE[x]);
        return `<button type="button" class="sc-look" data-act="sc-look" data-look="${k}" data-at="${at}"><span class="sc-dots">${dots.map(d => `<i style="background:${d}"></i>`).join("")}</span>${n}</button>`; }).join("")}<button type="button" class="sc-look sc-default" data-act="sc-look" data-look="normal" data-at="${at}"><span class="sc-dots"><i style="background:#f8bc01"></i><i style="background:#050342"></i><i style="background:#fff6d6"></i></span>Default</button></div>
      <div class="sc-preview" aria-label="Sample of how the site will look">
        <div class="sc-p-head"><span class="sc-p-logo">${crest ? `<img src="${esc(crest)}" alt="">` : ""}${hat ? `<img class="sc-p-hat" src="${esc(hat)}" alt="">` : ""}</span><b>Central Student Council</b></div>
        <div class="sc-p-notice" style="background:${c("noticeBg")};color:${c("noticeFg")}">${esc(String(it.message || "").trim() || "Your notice shows here")}</div>
        <div class="sc-p-hero" style="background:${c("heroBg")}">
          <small style="color:${c("label")}">UST Central Student Council</small>
          <strong>A council for every Thomasian.</strong>
          <span class="sc-p-row"><span class="sc-p-btn" style="background:${c("btn")};color:${c("btnText")}">What's new</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${PAW_PATH}" fill="${c("pawColor")}"/></svg><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="transform:rotate(25deg) translate(4px,-6px)"><path d="${PAW_PATH}" fill="${c("pawColor")}"/></svg></span>
        </div>
        <div class="sc-p-band" style="background:${c("band")};color:${c("bandText")}">${esc((lines.length ? lines : ["Your band line", "Another line"]).join("  ✦  "))}  ✦</div>
      </div>
      <div class="sc-parts">${SC_PARTS.map(p => `<div class="sc-part"><span class="sc-part-n">${p.name}</span><span class="sc-part-k">${p.keys.map(([k, l]) => `
        <button type="button" class="sc-chip${pick === k ? " is-on" : ""}" data-act="sc-open" data-k="${k}" data-at="${at}" aria-expanded="${pick === k}"><i style="background:${c(k)}"></i><span>${l}<small>${/^#[0-9a-f]{6}$/i.test(it[k] || "") ? it[k].toUpperCase() : "Default"}</small></span></button>`).join("")}</span></div>`).join("")}</div>
      ${pick ? `<div class="sc-picker" role="group" aria-label="Pick a color for ${esc(pickName ? pickName[1] : "")}">
        <div class="sc-picker-top"><strong>${esc(pickName ? pickName[1] : "")}</strong><button type="button" class="admin-mini" data-act="sc-close" data-at="${at}">Done</button></div>
        <p class="sc-sub">Council and season colors</p>
        <div class="sc-sw">${SC_SWATCHES.map(h => `<button type="button" class="sc-swatch${c(pick).toLowerCase() === h ? " is-on" : ""}" style="background:${h}" data-act="sc-set" data-k="${pick}" data-v="${h}" data-at="${at}" aria-label="${h}"></button>`).join("")}</div>
        ${fromArt.length ? `<p class="sc-sub">From your artwork</p><div class="sc-sw">${fromArt.map(h => `<button type="button" class="sc-swatch" style="background:${h}" data-act="sc-set" data-k="${pick}" data-v="${h}" data-at="${at}" aria-label="${h}"></button>`).join("")}</div>` : `<p class="sc-sub">Upload the cover pubmat or home artwork below to get its colors here.</p>`}
        <p class="sc-sub">Every color</p>
        <div class="sc-vast" data-sc-vast="${pick}" data-at="${at}">
          <div class="sc-sv" style="--h:${hexHsv(c(pick))[0]}" data-sc-sv><span class="sc-sv-dot" style="left:${hexHsv(c(pick))[1] * 100}%;top:${(1 - hexHsv(c(pick))[2]) * 100}%;background:${c(pick)}"></span></div>
          <div class="sc-hue" data-sc-hue><span class="sc-hue-dot" style="left:${hexHsv(c(pick))[0] / 3.6}%"></span></div>
        </div>
        <details class="sc-more"><summary>More ready colors</summary><div class="sc-sw sc-sw-many">${SC_MANY.map(h => `<button type="button" class="sc-swatch" style="background:${h}" data-act="sc-set" data-k="${pick}" data-v="${h}" data-at="${at}" aria-label="${h}"></button>`).join("")}</div></details>
        ${scRecent.length ? `<p class="sc-sub">Used lately</p><div class="sc-sw">${scRecent.map(h => `<button type="button" class="sc-swatch" style="background:${h}" data-act="sc-set" data-k="${pick}" data-v="${h}" data-at="${at}" aria-label="${h}"></button>`).join("")}</div>` : ""}
        <div class="sc-custom">
          <label class="sc-wheel"><input type="color" data-sc-k="${pick}" data-at="${at}" value="${c(pick)}" aria-label="Any color"><span>Any color</span></label>
          <label class="sc-hex"><span>Code</span><input type="text" data-sc-hex="${pick}" data-at="${at}" value="${c(pick).toUpperCase()}" maxlength="7" spellcheck="false" autocomplete="off"></label>
          ${window.EyeDropper ? `<button type="button" class="btn btn-ghost btn-sm" data-act="sc-drop" data-k="${pick}" data-at="${at}">Pick from screen</button>` : ""}
          <button type="button" class="btn btn-ghost btn-sm" data-act="sc-set" data-k="${pick}" data-v="" data-at="${at}">Default</button>
        </div>
      </div>` : ""}
      <div class="admin-contrast">${contrastHtml(it)}</div>
      <p class="sc-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="sc-preview" data-at="${at}">Preview on the site ↗</button>
      <small class="note">Opens the home page in a new tab dressed up with what you have here, even before you save. Only you see it.</small></p>`;
  };
  const scPaint = at => { const el = $(`.sc[data-sc-at="${at}"]`, editorEl), o = objAt(at); if (el && o) el.innerHTML = studioHtml(o, at); };
  const scSet = (at, k, v, keep) => { const o = objAt(at); if (!o) return; setK(o, k, v); refreshBar(); if (!keep) scRemember(v); scPaint(at); };
  // dragging on the big square (saturation and brightness) or the rainbow bar (hue)
  let scDrag = null;
  const scDragAt = (e, done) => {
    const D2 = scDrag; if (!D2) return;
    const r = D2.el.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    const o = objAt(D2.at); if (!o) return;
    let [h, sa, v] = hexHsv(scColor(o, D2.k)); if (D2.h != null) h = D2.h;
    if (D2.kind === "sv") { sa = x; v = 1 - y; } else { h = Math.round(x * 360); D2.h = h; }
    D2.h = h;
    const hex = hsvHex(h, sa, v); setK(o, D2.k, hex); refreshBar();
    const box = D2.el.closest(".sc"); if (!box) return;
    const sv = box.querySelector("[data-sc-sv]"), dot = box.querySelector(".sc-sv-dot"), hd = box.querySelector(".sc-hue-dot");
    if (sv) sv.style.setProperty("--h", h); if (dot) { dot.style.left = sa * 100 + "%"; dot.style.top = (1 - v) * 100 + "%"; dot.style.background = hex; } if (hd) hd.style.left = h / 3.6 + "%";
    const hx = box.querySelector("[data-sc-hex]"), w = box.querySelector("[data-sc-k]"); if (hx) hx.value = hex.toUpperCase(); if (w) w.value = hex;
    const t = document.createElement("div"); t.innerHTML = studioHtml(o, D2.at);
    ["sc-preview", "sc-parts"].forEach(cl => { const a2 = box.querySelector("." + cl), b2 = t.querySelector("." + cl); if (a2 && b2) a2.replaceWith(b2); });
    const ca = box.querySelector(".admin-contrast"), cb = t.querySelector(".admin-contrast"); if (ca && cb) ca.replaceWith(cb);
    if (done) { scRemember(hex); scDrag = null; }
  };
  document.addEventListener("pointerdown", e => {
    const el = e.target.closest("[data-sc-sv], [data-sc-hue]"); if (!el) return;
    const v = el.closest("[data-sc-vast]"); if (!v) return;
    e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId);
    scDrag = { el, kind: el.matches("[data-sc-sv]") ? "sv" : "hue", k: v.dataset.scVast, at: v.dataset.at, h: null };
    const o = objAt(v.dataset.at); if (o) scDrag.h = hexHsv(scColor(o, scDrag.k))[0];
    scDragAt(e);
  });
  document.addEventListener("pointermove", e => { if (scDrag) scDragAt(e); });
  document.addEventListener("pointerup", e => { if (scDrag) scDragAt(e, true); });
  document.addEventListener("pointercancel", () => { scDrag = null; });
  // a reform's own steps, or the usual four
  const RF_DEFAULT = ["Proposed", "Under review", "Approved", "Implemented"];
  const rfStagesOf = it => { const a = (Array.isArray(it && it.stages) ? it.stages : []).map(x => String(x || "").trim()).filter(x => x && x !== "Not adopted"); return a.length ? [...new Set(a)] : RF_DEFAULT; };
  const HOME_BLOCKS = [["cover", "Cover picture"], ["video", "Home video"], ["help", "What can we help you with?"], ["trace", "Tiger Trace"], ["latest", "In the loop (latest)"], ["writings", "From the council's desk"], ["listen", "Listen / podcast"]];
  const MENU_PAGES = [["services", "Student Services"], ["updates", "Updates"], ["latest", "Latest"], ["events", "Events"], ["reforms", "Reforms"], ["tiger-trace", "Tiger Trace"], ["downloads", "Downloads"], ["faqs", "FAQs"], ["council", "The Council"]];
  const orderOf = (items, v) => { const keys = items.map(x => x[0]), have = (Array.isArray(v) ? v : []).filter(k => keys.includes(k)); return [...new Set([...have, ...keys])]; };
  const LISTS = [
    /* ---- Access (owners only) ---- */
    { key: "approvals", group: "Approvals", label: "Waiting for approval", kind: "approvals", adminOnly: true,
      intro: "Everything that needs a yes before it goes live: changes that Marketing and Communications staff saved, and events that local student councils and student organizations sent from Promote Your Event. Only the PRO, a PRO coordinator (Admin) or an owner approves here. Check each one, then approve to publish it, or decline with a note they can see.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "endorse", group: "Approvals", label: "To endorse", kind: "endorse", dirOnly: true,
      intro: "Changes your committee's members sent. Check each one and endorse it, or leave a note. Everything still goes live only once the PRO or a PRO coordinator approves it.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "mine", group: "Approvals", label: "My changes", kind: "mine", staffOnly: true,
      intro: "Everything you sent for approval: what's waiting, what was approved and by whom, and what wasn't approved, with the note.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "history", group: "Approvals", label: "Change history", kind: "history", adminOnly: true,
      intro: "Every change that went live or was declined: who sent it, who endorsed it and who approved it. Changes the PRO and coordinators publish themselves show as published directly.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "access", group: "Access", label: "Accounts & roles", kind: "access",
      intro: "Everyone who can sign in to the Members Hub, and what each person can do in Admin. Only owners and people with Admin access see this tab.",
      fromData: () => { const A = D.members.auth || {}, M = D.members.admin || {};
        return { members: clone(A.allowlistSha256 || []), admins: clone(M.adminSha256 || []), marketing: [...new Set([...(M.marketingSha256 || []), ...(M.promoSha256 || [])])], comms: clone(M.commsSha256 || []), mkdir: clone(M.mkdirSha256 || []), commsdir: clone(M.commsdirSha256 || []), reviewedTerm: String((D.members || {}).accessReviewed || ""), promo: [], eb: clone(M.ebSha256 || []), office: clone(A.officeSha256 || []), owners: clone(M.ownerSha256 || []) }; },
      toContent: v => ({ "members.auth.allowlistSha256": v.members, "members.auth.oproSha256": [], "members.admin.adminSha256": v.admins, "members.admin.marketingSha256": v.marketing, "members.admin.commsSha256": v.comms, "members.admin.promoSha256": [], "members.admin.mkdirSha256": v.mkdir || [], "members.admin.commsdirSha256": v.commsdir || [], "members.accessReviewed": v.reviewedTerm || "", "members.admin.ebSha256": v.eb || [], "members.auth.officeSha256": v.office, "members.admin.ownerSha256": v.owners }),
      fields: [] },
    /* ---- Home ---- */
    { key: "look", group: "Customize", path: "look", label: "Look of the site", kind: "object",
      intro: "How the whole site looks and moves. Every change applies to everyone once approved. Default is the site's usual look.",
      fromData: (X = D) => { const L = X.look || {}, H = X.home || {}; const pick = (k, hk) => L[k] !== undefined && L[k] !== "" ? L[k] : (H[hk || k] || "");
        return { style: pick("style", "look") === "timeless" ? "timeless" : "", fontHead: pick("fontHead"), fontBody: pick("fontBody"), textSize: pick("textSize"), motion: pick("motion"),
          tigerWalk: (L.tigerWalk === false || (L.tigerWalk === undefined && H.tigerWalk === false)) ? "off" : "", tigerSpeed: pick("tigerSpeed"),
          ownFont: L.ownFont || "", ownFontName: L.ownFontName || "",
          mainColor: L.mainColor || "", accentColor: L.accentColor || "", headerLogo: L.headerLogo || "", tabIcon: L.tabIcon || "",
          heroBg: L.heroBg || "", heroPhoto: L.heroPhoto || "", homeOrder: clone(L.homeOrder || []), menuOrder: clone(L.menuOrder || []), menuLinks: clone(L.menuLinks || []),
          lineSpacing: L.lineSpacing || "", textAlign: L.textAlign || "", darkMode: L.darkMode || "", bgLogo: L.bgLogo || "" }; },
      toContent: v => ({ look: { style: v.style === "timeless" ? "timeless" : "", fontHead: ["classic", "book", "simple", "own"].includes(v.fontHead) ? v.fontHead : "",
        fontBody: ["book", "easy", "own"].includes(v.fontBody) ? v.fontBody : "", textSize: v.textSize === "larger" ? "larger" : "", motion: v.motion === "calm" ? "calm" : "",
        tigerWalk: v.tigerWalk !== "off", tigerSpeed: ["slow", "fast"].includes(v.tigerSpeed) ? v.tigerSpeed : "",
        ownFont: v.ownFont || "", ownFontName: String(v.ownFontName || "").slice(0, 60),
        mainColor: v.mainColor || "", accentColor: v.accentColor || "", headerLogo: ["gpoa", "both"].includes(v.headerLogo) ? v.headerLogo : "", tabIcon: v.tabIcon || "",
        heroBg: ["plain", "photo"].includes(v.heroBg) ? v.heroBg : "", heroPhoto: v.heroPhoto || "", homeOrder: v.homeOrder || [], menuOrder: v.menuOrder || [], menuLinks: (v.menuLinks || []).slice(0, 3),
        lineSpacing: v.lineSpacing === "open" ? "open" : "", textAlign: v.textAlign === "left" ? "left" : "", darkMode: v.darkMode === "off" ? "off" : "", bgLogo: v.bgLogo === "crest" ? "crest" : "" } }),
      sections: true,
      fields: [
        { k: "styleHead", type: "heading", label: "Style and fonts", sum: "Style, fonts for headings and text, your own font" },
        { k: "style", label: "Style", type: "select", values: [["", "Default"], ["timeless", "Timeless"]], hint: "Timeless gives buttons and cards squarer corners, lighter shadows and one plain card style. Colors, fonts and pictures stay the same." },
        { k: "fontHead", label: "Font for headings", type: "select", values: [["", "Default (Bricolage Grotesque)"], ["classic", "Classic serif (Fraunces)"], ["book", "Book serif (Source Serif)"], ["simple", "Simple (Inter)"], ["own", "Our own font (uploaded below)"]], hint: "Used for page titles, headings and the council's name." },
        { k: "fontBody", label: "Font for text", type: "select", values: [["", "Default (Inter)"], ["book", "Book serif (Source Serif)"], ["easy", "Easy to read (Atkinson Hyperlegible)"], ["own", "Our own font (uploaded below)"]], hint: "Used for paragraphs, buttons and forms. Easy to read was made for readers with low vision." },
        { k: "ownFont", label: "Our own font", type: "font", hint: "Upload a font file (WOFF2, WOFF, TTF or OTF, under 700 KB), like OPRO's brand font, then choose Our own font above for headings, text or both. Use only a font the council has the right to use on a website." },
        { k: "ownFontName", label: "Font name", hint: "For your reference, like the font's name. Filled in from the file." },
        { k: "colorHead", type: "heading", label: "Colors and logo", sum: "Main and accent colors, header logo, faded logo, tab icon", hint: "Leave a color on Default to keep the crest's navy and gold." },
        { k: "mainColor", label: "Main color", type: "color", def: "#050342", hint: "Used for the header, buttons, headings and dark sections. Default is the crest's navy. Pick a dark color so white text stays readable." },
        { k: "accentColor", label: "Accent color", type: "color", def: "#F8BC01", hint: "Used for highlights, the moving band and gold buttons. Default is the crest's gold." },
        { k: "headerLogo", label: "Logo in the header", type: "select", values: [["", "Council crest"], ["gpoa", "GPOA logo"], ["both", "Both, side by side"]], hint: "The GPOA logo is the one set in Term & GPOA." },
        { k: "bgLogo", label: "Faded logo behind headings", type: "select", values: [["", "The GPOA logo (the council crest if there's none)"], ["crest", "Always the council crest"]], hint: "Shown faintly behind page headings, in the footer and at the top of the home page. Upload the term's GPOA logo once in The Council page → Term & GPOA and it changes on every page." },
        { k: "tabIcon", label: "Browser tab icon", type: "image", shape: "logo", hint: "The small picture on the browser tab and on phone home screens. A square logo works best. Leave empty for the crest." },
        { k: "heroHead", type: "heading", label: "Top of the home page", sum: "Navy, plain or a picture behind the heading" },
        { k: "heroBg", label: "Background", type: "select", values: [["", "Navy with the faded crest"], ["plain", "Plain, no crest"], ["photo", "A picture"]], hint: "The heading and buttons stay on top of it." },
        { k: "heroPhoto", label: "Background picture", type: "image", shape: "cover", hint: "Used when Background is A picture. It's darkened so the white heading stays readable. OPRO's own photos or art only." },
        { k: "orderHead", type: "heading", label: "Order and menu", sum: "Home page sections, menu order, extra links", hint: "Move things up or down. The top of the home page always stays first." },
        { k: "homeOrder", label: "Home page sections", type: "order", items: HOME_BLOCKS },
        { k: "menuOrder", label: "Menu", type: "order", items: MENU_PAGES },
        { k: "menuLinks", label: "Extra menu links", type: "links", hint: "Up to 3 links to other sites, added at the end of the menu and opened in a new tab. One per line, written as Name | https://link" },
        { k: "readHead", type: "heading", label: "Reading and motion", sum: "Text size, line spacing, paragraphs, dark mode, motion" },
        { k: "lineSpacing", label: "Line spacing", type: "select", values: [["", "Default"], ["open", "More open"]], hint: "More open adds space between lines in long paragraphs." },
        { k: "textAlign", label: "Long paragraphs", type: "select", values: [["", "Default (justified)"], ["left", "Left-aligned"]], hint: "Left-aligned avoids stretched gaps between words on phones." },
        { k: "darkMode", label: "Dark mode", type: "select", values: [["", "Visitors can switch it on"], ["off", "Always light"]], hint: "Always light hides the moon button." },
        { k: "textSize", label: "Text size", type: "select", values: [["", "Default"], ["larger", "Larger"]], hint: "Larger makes all text and spacing about an eighth bigger." },
        { k: "motion", label: "Motion", type: "select", values: [["", "Default"], ["calm", "Calm"]], hint: "Calm turns off fading and sliding as pages and cards appear. The moving band and the tiger walk have their own settings." },
        { k: "tigerHead", type: "heading", label: "Tiger walk", sum: "On or off, and its speed", hint: "The gold paw prints at the top of the home page." },
        { k: "tigerWalk", label: "Tiger walk at the top of the home page", type: "select", values: [["", "On"], ["off", "Off"]], hint: "Gold paw prints follow the mouse or a finger, and a tiger walks across by itself when no one touches the page." },
        { k: "tigerSpeed", label: "Tiger walk speed", type: "select", values: [["", "Normal"], ["slow", "Slow"], ["fast", "Fast"]] }] },
    { key: "home", roles: ["marketing"], group: "Home", path: "home", label: "Moving band & cover", kind: "object",
      intro: "The gold band of phrases that scrolls under the top of the home page, and the cover picture below it with its words.",
      fromData: (X = D) => { const H = X.home || {}; return { marquee: clone(H.marquee || []), coverImage: H.coverImage || "", coverImageAlt: H.coverImageAlt || "", coverWords: H.coverWords || "", coverWordsLatin: H.coverWordsLatin === true ? true : undefined, video: H.video || "", videoTitle: H.videoTitle || "", videoText: H.videoText || "", videoPlay: H.videoPlay || "" }; },
      toContent: v => ({ home: { marquee: v.marquee || [], coverImage: v.coverImage || "", coverImageAlt: v.coverImageAlt || "", coverWords: v.coverWords || "", coverWordsLatin: v.coverWordsLatin === true, video: String(v.video || "").trim(), videoTitle: v.videoTitle || "", videoText: v.videoText || "", videoPlay: v.videoPlay === "link" ? "link" : "" } }),
      fields: [
        { k: "marquee", label: "Moving band phrases", type: "lines", hint: "One phrase per line. They scroll in this order, separated by ✦. Leave empty to hide the band." },
        { k: "coverImage", label: "Cover picture", type: "image", shape: "cover", hint: "A wide picture works best, about 1700 × 630. OPRO's own art only." },
        { k: "coverImageAlt", label: "Describe the cover picture", hint: "For people using screen readers, like the term's cover art." },
        { k: "coverWords", label: "Words on the picture", hint: "Shown large over the bottom of the picture, like Veritas in Caritate. Leave empty for none." },
        { k: "coverWordsLatin", label: "These words are in Latin", type: "check", hint: "Helps screen readers say them correctly." },
        { k: "video", label: "Home video link", hint: "Optional. A YouTube, Facebook, Vimeo or Google Drive video shown under the cover. Leave empty to hide." },
        { k: "videoTitle", label: "Video heading", hint: "Like Beyond the Arch: the aftermovie." },
        { k: "videoPlay", label: "How the video opens", type: "select", values: [["", "Play on the site"], ["link", "Open in a new tab"]] },
        { k: "videoText", label: "Video description", type: "textarea", rows: 2, hint: "Optional line under the heading." }] },
    { key: "seasons", roles: ["marketing"], group: "Customize", path: "seasons", label: "Seasons and events", noun: "season or event", kind: "list",
      intro: "Dress up the site for Paskuhan, Roarientation, Baccalaureate Mass or an event. It turns on by itself on the dates you set and goes back to normal after. Fill in only what you have: anything left empty keeps the normal site. Use OPRO's own artwork.",
      title: it => it.name, meta: it => it.onNow ? "On now (turned on by hand)" : it.start && it.end ? `${it.start} to ${it.end}${seasonOn(it) ? " · on now" : ""}` : "No dates yet",
      fromData: (X = D) => clone(X.seasons || [
        { name: "Paskuhan", kind: "season", ...SEASON_PRESETS.paskuhan },
        { name: "Roarientation", kind: "season", ...SEASON_PRESETS.roar },
        { name: "Baccalaureate Mass", kind: "season", ...SEASON_PRESETS.bacc }]),
      fields: [
        { k: "name", label: "Name", req: 1, hint: "Like Paskuhan, Roarientation or the event's name." },
        { k: "kind", label: "Type", type: "select", values: [["season", "Season"], ["event", "Event"]] },
        { k: "start", label: "Starts", type: "date" },
        { k: "end", label: "Ends", type: "date", hint: "The site goes back to normal the day after." },
        { k: "onNow", label: "Turn on now, whatever the dates", type: "check", hint: "For a preview, or an event that starts early. Everyone sees it while this is ticked, so untick it after checking." },
        { k: "off", label: "Pause this one", type: "check", hint: "Keeps everything here but doesn't turn on, even on its dates." },
        { k: "scope", label: "Where it shows", type: "select", values: [["", "The whole site"], ["page", "Only one page"]] },
        { k: "page", label: "That page", hint: "Only for Only one page: the page's link after the site address, like #events or #updates/thomasian-week." },
        { k: "h-colors", label: "Colors", type: "heading", hint: "Pick a starting look, then tap any part to change its color. Default goes back to the site's usual colors. The sample updates as you go." },
        { k: "studio", label: "Colors", type: "studio" },
        ...["btn", "btnText", "label", "heroBg", "band", "bandText", "noticeBg", "noticeFg", "pawColor"].map(k => ({ k, type: "color", hide: true })),
        { k: "h-art", label: "Artwork", type: "heading", hint: "PNG with a see-through background works best for the hat, home artwork and paw mark." },
        { k: "hat", label: "Logo hat", type: "image", shape: "logo", std: false, hint: "Sits tilted on the crest's top corner in the header." },
        { k: "art", label: "Home artwork", type: "image", shape: "art", hint: "Takes the place of the faded crest at the top of the home page." },
        { k: "cover", label: "Cover pubmat", type: "image", shape: "cover", hint: "Replaces the home cover picture, about 1700 × 630." },
        { k: "pawMark", label: "Paw mark", type: "image", shape: "logo", std: false, hint: "The tiger's prints use this instead of the paw." },
        { k: "footer", label: "Footer strip", type: "image", shape: "cover", hint: "Optional, like sponsors or partners." },
        { k: "h-words", label: "Words", type: "heading" },
        { k: "lines", label: "Moving band lines", type: "lines", hint: "One per line. Leave empty to keep the usual phrases." },
        { k: "message", label: "Notice at the top", type: "textarea", rows: 2, hint: "Like the schedule. Leave empty for no notice." },
        { k: "link", label: "Notice link", hint: "Optional: the post's link, like #updates/paskuhan-2026 or https://www.facebook.com/…" }] },
    /* ---- Contact & links ---- */
    { key: "contact", roles: ["comms"], group: "Contact & links", label: "Contact details", kind: "object",
      intro: "The main email, office address and the line above the office directory. They show in the footer, the Council Directory and the site's search.",
      fromData: (X = D) => { const C = X.contact || {}; return { main: C.main || "", location: C.location || "", lead: C.lead || "", hashtags: clone(X.hashtags || []) }; },
      toContent: v => ({ "contact.main": String(v.main || "").trim(), "contact.location": v.location || "", "contact.lead": v.lead || "", hashtags: v.hashtags || [] }),
      fields: [
        { k: "main", label: "Main email", req: 1, hint: "Shown in the footer. Click-to-copy for visitors." },
        { k: "location", label: "Office address", req: 1, hint: "Shown in the footer and opens Google Maps, like Rm. 201, Tan Yan Kee Student Center, UST, España Boulevard, Sampaloc, Manila." },
        { k: "lead", label: "Line above the office directory", type: "textarea", rows: 2 },
        { k: "hashtags", label: "Hashtags", type: "lines", hint: "One per line, like #USTCSC2627. Shown in the footer." }] },
    { key: "social", roles: ["comms"], group: "Contact & links", path: "social", label: "Social media", noun: "account", kind: "list",
      intro: "The social media buttons in the footer. Facebook, Instagram, X, Threads, TikTok and YouTube get their own logo.",
      title: it => it.name, meta: it => it.handle,
      fields: [
        { k: "name", label: "Network", type: "select", options: ["Facebook", "Instagram", "X", "Threads", "TikTok", "YouTube", "LinkedIn", "Other"], req: 1 },
        { k: "handle", label: "Account name", req: 1, hint: "Like @ust.csc." },
        { k: "url", label: "Link", type: "url", req: 1, hint: "The full https:// address of the page." }] },
    { key: "offices", roles: ["comms"], group: "Contact & links", path: "contact.offices", label: "Office emails", noun: "office", kind: "list",
      intro: "Every office's emails in the Council Directory. Update these when an office changes its email.",
      title: it => it.office, meta: it => (it.lines || []).map(l => l.email).join(" · "),
      fields: [
        { k: "office", label: "Office", req: 1, hint: "Like Office of the Secretary." },
        { k: "lines", label: "Emails", type: "emails", req: 1 }] },
    { key: "lsc", group: "Directory", path: "lscDirectory", label: "Local Student Councils", noun: "council", kind: "list",
      intro: "The local student councils on the Local Student Councils page: name, logo, email and Facebook page. The email is also what each council signs in with on Promote Your Event.",
      title: it => it.name, meta: it => it.email,
      fromData: (X = D) => clone((X.lscDirectory || []).map(c => Object.assign({}, c, { logo: c.logo || (X.lscLogos || {})[c.name] || "" }))),
      fields: [
        { k: "name", label: "Council", req: 1, hint: "Like AMV - College of Accountancy." },
        { k: "logo", label: "Council logo", type: "image", shape: "logo", hint: "The council's own logo. It shows on the council's button in Events around campus. A PNG with a transparent background looks best. Without a logo, the button shows the council's name." },
        { k: "email", label: "Email", type: "email", req: 1 },
        { k: "facebook", label: "Facebook page", type: "url", hint: "The council's official Facebook page (https://www.facebook.com/…). Leave empty if it has none." }] },
    { key: "visits", group: "Contact & links", label: "Visit counts", kind: "object", adminOnly: true,
      intro: "Count visits to each page with GoatCounter, a free counter that uses no cookies and keeps no personal data. Make a free account at goatcounter.com (pick a code like ustcsc), then type the code here and save. See the numbers on your GoatCounter page, like https://ustcsc.goatcounter.com.",
      fromData: (X = D) => ({ goat: ((X.visits || {}).goat) || "" }),
      toContent: v => ({ visits: { goat: String(v.goat || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\.goatcounter\.com.*$/, "") } }),
      fields: [
        { k: "goat", label: "GoatCounter code", hint: "Only the code, like ustcsc (from ustcsc.goatcounter.com). Leave empty to turn counting off." }] },
    { key: "chat", group: "Contact & links", label: "Chat with us", kind: "object",
      intro: "The button that opens a Messenger chat with the CSC Facebook Page. It shows on Student Services, and can also float at the corner of every page. Make sure someone answers the page's inbox.",
      fromData: (X = D) => { const C = X.chat || {}; return { enabled: C.enabled === true ? true : undefined, floating: C.floating === true ? true : undefined, url: C.url || "", label: C.label || "", hours: C.hours || "" }; },
      toContent: v => ({ chat: { enabled: v.enabled === true, floating: v.floating === true, url: String(v.url || "").trim(), label: v.label || "Chat with us", hours: v.hours || "" } }),
      fields: [
        { k: "enabled", label: "Show the chat button", type: "check", hint: "Untick to hide it everywhere, like during a break when no one answers." },
        { k: "floating", label: "Also float it at the corner of every page", type: "check" },
        { k: "url", label: "Messenger link", type: "url", req: 1, hint: "Like https://m.me/USTCSC (m.me/ plus the Facebook Page's username)." },
        { k: "label", label: "Button text", hint: "Like Chat with us." },
        { k: "hours", label: "When you reply", hint: "Shown next to the button, like Messages are answered on school days, 8 AM to 5 PM." }] },
    { key: "backup", group: "Backups", label: "Backups", kind: "backup", adminOnly: true,
      intro: "Copies of everything edited in Admin, so nothing is lost if something is deleted by mistake.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "photos", group: "Contact & links", label: "Photo storage", kind: "photos",
      intro: "How much of the site's free photo space is used, and a clean-up for photos no post uses any more.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "msgstore", group: "Contact & links", label: "Message storage", kind: "msgstore", adminOnly: true,
      intro: "Students' messages to the Communications and Internal Affairs Committee. At the end of each academic year, save a copy for Google Drive, then delete the conversations marked done, to keep the free space for photos.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    /* ---- Page text ---- */
    { key: "texts", group: "Customize", label: "Page text & Filipino", kind: "texts",
      intro: "Change the site's fixed text, like headings, buttons and notes, in English and Filipino. Click Edit text on the site to change it right on the page, or edit what you've changed below.",
      fromData: (X = D) => clone(X.texts && typeof X.texts === "object" ? X.texts : { en: {}, fil: {} }),
      toContent: v => ({ texts: v && typeof v === "object" ? v : { en: {}, fil: {} } }), fields: [] },
    /* ---- Council ---- */
    { key: "hide", group: "Customize", label: "Show or hide", kind: "object", checklist: true, sections: true, badge: "hidden",
      intro: "Hide whole pages or parts of a page from visitors without deleting anything. A hidden page leaves the menu, the footer and search, and visitors who open its link land on the home page. Signed-in staff can still open it, with a note. Untick to bring it back.",
      fromData: (X = D) => { const h = X.hide || {}, o = {}; (h.pages || []).forEach(k => { o["p_" + k] = true; }); (h.sections || []).forEach(k => { o["s_" + k] = true; }); return o; },
      toContent: v => { const H = window.CSC_HIDE_DEF || { PAGES: [], SECTIONS: [] };
        return { hide: { pages: H.PAGES.map(p => p[0]).filter(k => v["p_" + k] === true), sections: H.SECTIONS.flatMap(g => g[1].map(x => x[0])).filter(k => v["s_" + k] === true) } }; },
      fields: (() => { const H = window.CSC_HIDE_DEF || { PAGES: [], SECTIONS: [] };
        return [{ k: "_hp", type: "heading", label: "Hide a whole page" },
          ...H.PAGES.map(([k, label]) => ({ k: "p_" + k, label: `Hide ${label}`, type: "check" })),
          ...H.SECTIONS.flatMap(([g, list]) => [{ k: "_h" + g, type: "heading", label: `Hide part of ${g === "Footer" ? "the footer" : g === "Latest and Calendar" ? "Latest or the Calendar" : g}` },
            ...list.map(([k, label]) => ({ k: "s_" + k, label, type: "check" }))])]; })() },
    { key: "site", group: "Council", label: "Term & GPOA", kind: "object",
      intro: "The academic year, the term's GPOA, and the council's mission and vision. These appear on the home page, The council page and the footer. To track how far the GPOA is, use GPOA progress, the next tab.",
      fromData: (X = D) => ({ term: X.term || "", tagline: X.tagline || "", motto: (X.about.gpoa || {}).motto || "", gpoaLogo: (X.about.gpoa || {}).logo || "", pillars: clone((X.about.gpoa || {}).pillars || []),
        paragraphs: clone((X.about.gpoa || {}).paragraphs || []), mission: X.about.mission || "", vision: X.about.vision || "", ebAbout: X.about.ebAbout || "", cbAbout: X.about.cbAbout || "",
        councilPhoto: X.councilPhoto || "", councilPhotoAlt: X.councilPhotoAlt || "" }),
      toContent: v => ({ term: v.term, tagline: v.tagline, "about.mission": v.mission, "about.vision": v.vision, "about.ebAbout": v.ebAbout || "", "about.cbAbout": v.cbAbout || "",
        "about.gpoa": { logo: v.gpoaLogo || "", motto: v.motto, pillars: v.pillars || [], paragraphs: v.paragraphs || [] },
        councilPhoto: v.councilPhoto || "", councilPhotoAlt: v.councilPhotoAlt || "" }),
      fields: [
        { k: "term", label: "Academic year", req: 1, hint: "Written like A.Y. 2026-2027." },
        { k: "tagline", label: "Tagline", hint: "A short line used around the site. Often the same as the GPOA motto." },
        { k: "gpoaLogo", label: "GPOA logo", type: "image", shape: "art", hint: "The term's GPOA logo. It shows above the motto on The Council page, and faintly behind headings, in the footer and at the top of the home page on every page. A PNG with a see-through background looks best. Leave empty and the council crest is used instead." },
        { k: "motto", label: "GPOA motto", req: 1 },
        { k: "pillars", label: "GPOA pillars", type: "lines", hint: "One per line, like Competence." },
        { k: "paragraphs", label: "About the GPOA", type: "paras", hint: "Leave a blank line between paragraphs." },
        { k: "mission", label: "Mission", type: "textarea" },
        { k: "vision", label: "Vision", type: "textarea" },
        { k: "ebAbout", label: "About the Executive Board", type: "textarea", rows: 3, hint: "Shown under the Executive Board heading on The Council page." },
        { k: "cbAbout", label: "About the Central Board", type: "textarea", rows: 3, hint: "Shown under the Central Board heading on The Council page." },
        { k: "councilPhoto", label: "Council group photo", type: "image", shape: "cover", hint: "Shown behind the heading of The council page. A wide photo with faces in the upper half works best." },
        { k: "councilPhotoAlt", label: "Describe the group photo", hint: "Like The UST CSC Executive Board, A.Y. 2027-2028." }] },
    { key: "gpoaPlan", group: "Council", path: "gpoaPlan", label: "GPOA Progress", noun: "GPOA item", kind: "list", addTop: false,
      intro: "The GPOA progress on The council page: each project or program in the General Plan of Action, and how far it is. The page adds up the percentages for the whole GPOA and for each pillar. Leave this empty to hide it.",
      title: it => it.title, meta: it => [it.status || "Planned", it.status === "Ongoing" && it.progress !== "" && it.progress != null ? it.progress + "%" : "", it.pillar].filter(Boolean).join(" · "),
      fields: [
        { k: "title", label: "Project or program", req: 1, hint: "As written in the GPOA." },
        { k: "pillar", label: "Pillar", hint: "One of the GPOA pillars in Term & GPOA, like Competence. Items are grouped and counted by pillar." },
        { k: "status", label: "Status", type: "select", options: ["Planned", "Ongoing", "Done", "Not pursued"], req: 1, hint: "Done counts as 100%. Not pursued is listed but left out of the percentage." },
        { k: "progress", label: "How far (ongoing only)", type: "number", hint: "0 to 100. Leave empty to count an ongoing item as halfway." },
        { k: "lead", label: "Office in charge", hint: "Like Office of the Secretary or Committee on Education and Research." },
        { k: "target", label: "When", hint: "The target, or when it was done, like 2nd term or March 2027." },
        { k: "summary", label: "Short note", type: "textarea", maxWords: 30, rows: 2, hint: "Optional. Up to 30 words, like what is left to do." },
        { k: "url", label: "Link", hint: "Optional. The post about it on this site (like #updates/ningning) or an https:// link." },
      ] },
    { key: "officers", group: "Council", path: "officers", label: "Executive Board", noun: "officer", kind: "list",
      intro: "The Executive Board on The council page. An officer with an office gets a card that opens that office's coordinators and committees.",
      title: it => it.name, meta: it => (it.role || "") + (it.oic ? " · Officer-in-Charge" + (it.oicOther && it.otherRole ? ` (also ${it.otherRole})` : "") : "") + (it.hidden ? " · Hidden" : ""),
      fields: [
        { k: "role", label: "Position", req: 1, hint: "Like President or Auditor. Drag or use the arrows to change the order on the website." },
        { k: "name", label: "Name", req: 1 },
        { k: "photo", label: "Photo", type: "image", shape: "portrait", hint: "A portrait photo. It's cropped to 4:5." },
        { k: "office", label: "Office", hint: "Like Office of the President. Leave empty if there's no office directory." },
        { k: "oic", label: "Officer-in-Charge", type: "check", hint: "Tick when no one was elected to this position and someone serves as OIC. The card then says Officer-in-Charge under the position." },
    { k: "oicOther", label: "This OIC also holds another position", type: "check", hint: "Tick when the Officer-in-Charge is already an officer in another position, like the Vice President serving as OIC Auditor." },
    { k: "otherRole", label: "Their other position", hint: "Like Vice President. Used only when the box above is ticked; the card then says Also the Vice President." },
    { k: "hidden", label: "Hide this position on the website", type: "check", hint: "Keeps the entry here in Admin but takes the card off The Council page, like for a vacant position." },
        { k: "note", label: "Note", hint: "Optional, like Also the Vice President." },
        { k: "directory.coordinators", label: "Coordinators", type: "lines", hint: "One name per line." },
        { k: "directory.committees", label: "Committees", type: "committees" }] },
    { key: "centralBoard", group: "Council", path: "centralBoard", label: "Central Board", noun: "member", kind: "list",
      intro: "The Central Board on The council page.", title: it => it.name, meta: it => (it.role || "") + (it.oic ? " · Officer-in-Charge" + (it.oicOther && it.otherRole ? ` (also ${it.otherRole})` : "") : "") + (it.hidden ? " · Hidden" : ""), fields: PERSON },
    { key: "adviser", group: "Council", path: "adviser", label: "Adviser", noun: "adviser", kind: "list",
      intro: "The council's adviser, shown on The council page.", title: it => it.name, meta: it => (it.role || "") + (it.oic ? " · Officer-in-Charge" + (it.oicOther && it.otherRole ? ` (also ${it.otherRole})` : "") : "") + (it.hidden ? " · Hidden" : ""), fields: PERSON },
    { key: "pastCouncils", group: "Council", path: "pastCouncils", label: "Past Councils", noun: "past term", kind: "list", addTop: true,
      intro: "Earlier terms, shown at the bottom of The council page. “Start a new term” in Term & GPOA adds the outgoing council here for you.",
      title: it => it.term, meta: it => it.motto,
      fields: [
        { k: "term", label: "Academic year", req: 1 },
        { k: "motto", label: "GPOA motto" },
        { k: "adviser", label: "Adviser", type: "people" },
        { k: "officers", label: "Executive Board", type: "people" },
        { k: "centralBoard", label: "Central Board", type: "people" },
        { k: "gpoaItems", label: "GPOA results", type: "lines", hint: "The term's GPOA progress, kept by Start a new term. One per line: Status | Pillar | Project, like Done | Competence | Ningning or Ongoing 60% | Compassion | Library drive." }] },
    /* ---- Posts ---- */
    { key: "posts", roles: ["marketing"], group: "Posts", path: "posts", label: "Projects, events & campaigns", noun: "post", kind: "list", addTop: true,
      intro: "Projects and events on the Updates page. Events also appear on the Events page, and the next one from today shows as Coming up. Each post opens on its own page with its photos. Announcements have their own section. To refer a student organization's event for Events around campus, use Promote Your Event (Events → Want your event featured?).",
      title: it => it.title, meta: it => [it.type, it.date && it.endDate && it.endDate !== it.date ? `${it.date} to ${it.endDate}` : it.date].filter(Boolean).join(" · "),
      fields: [
        { k: "type", label: "Type", type: "select", options: ["Project", "Event", "Campaign"], req: 1, hint: "Campaign is for drives and advocacies that run for a while, like a donation drive or an awareness week." },
        { k: "campaign", label: "Part of a campaign", type: "campaign", hint: "Is this post part of a campaign, like an event or an information post for a drive? Pick the campaign. The campaign's page will list this post." },
        { k: "title", label: "Title", req: 1 },
        { k: "date", label: "Date (first day)", type: "date", hint: "For events and projects, the day it happens or starts. The next event or project from today shows as Coming up on the Updates page." },
        { k: "endDate", label: "Last day (optional)", type: "date", hint: "For posts that run over several days, like Nov 27 to 29 or a week-long project. Leave empty for a single day." },
        { k: "time", label: "Time (events and projects)", hint: "Optional, like 1:00 PM to 5:00 PM." },
        { k: "venue", label: "Venue (events and projects)", hint: "Optional, like Tan Yan Kee Student Center or Online via Zoom." },
        { k: "summary", label: "Summary", type: "textarea", req: 1, maxWords: 40, rows: 3, hint: "Shown on the card. Up to 40 words; put the rest in the full story." },
        { k: "body", label: "Full story", type: "textarea", rich: 1, rows: 8, hint: "Optional. Shown when the post is opened. Leave a blank line between paragraphs. Use the toolbar for bold, links, lists and videos." },
        { k: "align", label: "Text alignment", type: "select", values: [["", "Justified"], ["left", "Left"], ["center", "Center"], ["right", "Right"]], hint: "How the text lines up when the post is opened." },
        { k: "image", label: "Cover photo or pubmat", type: "image", shape: "cover" },
        { k: "video", label: "Video link", hint: "Optional. Paste a YouTube, Facebook, Vimeo or Google Drive video link. It plays inside the post." },
        { k: "videoTitle", label: "Video title", hint: "Optional, like Beyond the Arch aftermovie." },
        { k: "videoPlay", label: "How videos open", type: "select", values: [["", "Play on the site"], ["link", "Open in a new tab"]], hint: "Play on the site shows a player inside the post. Open in a new tab shows a Watch button that opens YouTube, Facebook or Drive. Applies to this post's video and any video links in its story." },
        { k: "ctaUrl", label: "Button link", hint: "Optional https:// link, like a registration form. Shows as a button on the post." },
        { k: "ctaLabel", label: "Button text", hint: "Like Register, Sign up or Buy tickets. Default: Register." },
        { k: "featured", label: "Promote in the spotlight", type: "check", hint: "Shows this post in the moving spotlight at the top of the Updates page, and for upcoming events, the Events page too." },
        { k: "promo", label: "Spotlight line", hint: "Optional short line for the spotlight. Leave empty to use the summary." },
        { k: "imageAlt", label: "Describe the cover photo", hint: "For people using screen readers, like Officers at the Ningning launch in the Plaza Mayor." },
        { k: "gallery", label: "Photos after the pubmat", type: "gallery", hint: "Optional. When the post is opened, these follow the pubmat in a slider people can swipe through." },
        { k: "docs", label: "Documentation links", type: "lines", hint: "Optional. Links to the full documentation on social media, like the Facebook album or the Instagram post. One link per line, up to 4. Each shows as a button on the post with the network's logo." },
        { k: "links", label: "More links", type: "links", hint: "Optional. Other postings about this, like the mechanics, registration, photo album or a related post on this site. One per line, written as Label | link, up to 8. They show as buttons under the story." },
      ] },
    { key: "promos", group: "Promos", path: "promos", label: "Promoted events", noun: "promo", kind: "list", addTop: true,
      fromData: (X = D) => clone((X.promos || []).filter(p => p && !p.sample)),   // the Claude preview's sample events never get saved
      intro: "The moving strip of event posters on the Events page, under Events around campus. Add an event's pubmat with a button to register or learn more. Each promo leaves the strip after its last day.",
      title: it => it.title, meta: it => [it.when, it.showUntil ? "until " + it.showUntil : ""].filter(Boolean).join(" · "),
      fields: [
        { k: "title", label: "Event name", req: 1, hint: "Like Beyond the Arch." },
        { k: "image", label: "Pubmat", type: "image", shape: "flyer", req: 1, hint: "The event's poster. A portrait 4:5 pubmat fits best; other shapes are trimmed at the edges." },
        { k: "imageAlt", label: "Describe the pubmat", hint: "For people using screen readers, like Beyond the Arch pubmat, Nov 27 at the Quadricentennial Pavilion." },
        { k: "when", label: "Date, time and place", hint: "Shown under the name, like Dec 5, 2026 · 1 PM · Quadricentennial Pavilion." },
        { k: "text", label: "Short line", type: "textarea", rows: 2, hint: "Optional. One or two sentences about the event." },
        { k: "link", label: "Button link", type: "url", hint: "A registration form (https://…), or a page on the site like #updates. Leave empty for no button." },
        { k: "ctaLabel", label: "Button text", hint: "Like Register, Get tickets or Learn more." },
        { k: "postUrl", label: "Official pubmat post", type: "url", hint: "The council's or organization's own post of the pubmat (https://…). Shown as Official post on the event, so visitors can see it's real." },
        { k: "date", label: "Event date", type: "date", hint: "The event's first day, so it shows on the Events calendar. Its last day is Show until." },
        { k: "spotlight", label: "Show in the Events spotlight", type: "check", hint: "Puts this event in the big slides at the top of the Events page. Marked events take turns in batches (set under Feature requests); empty slides show the next upcoming events." },
        { k: "showUntil", label: "Show until", type: "date", hint: "The promo leaves the strip after this day, usually the event's last day. Leave empty to keep it up." },
        { k: "by", label: "From", type: "select",
          get values() { return [["", "The CSC"], ...(D.lscDirectory || []).filter(c => c && c.name).map(c => [c.name, c.name]), ["org", "A student organization"]]; },
          hint: "Each local student council gets its own button on the Events page; student organizations share one. Filled in when a council's request is approved." },
        { k: "org", label: "Organization name", hint: "For a student organization's event, like UST Debate Society. Shown on the poster." },
        { k: "hidden", label: "Hide this promo", type: "check", hint: "Takes it off the strip without deleting it." }] },
    { key: "orgDir", roles: ["marketing"], group: "Directory", path: "orgDir", label: "Student organizations", noun: "organization", kind: "list", clearAll: true,
      intro: "This term's recognized student organizations: name, logo and official page. An organization's logo shows on its events in Events around campus and the Events spotlight. Approving an organization's registration or directory update adds or changes it here. The list of recognized organizations is different each term, so clear it at the start of the new term.",
      title: it => it.name, meta: it => it.page ? it.page.replace(/^https:\/\/(www\.)?/i, "").slice(0, 60) : "",
      fields: [
        { k: "name", label: "Organization's full name", req: 1, hint: "Spelled the same way it signs its event requests." },
        { k: "logo", label: "Logo", type: "image", shape: "logo" },
        { k: "page", label: "Official page", type: "url", hint: "https://… like its Facebook page." }] },
    { key: "promoAsk", group: "Promos", label: "Feature requests", kind: "object",
      intro: "The \"Want your event featured?\" box under Events around campus. Local student councils and registered student organizations sign in on Promote Your Event to send their events.",
      fromData: (X = D) => ({ orgForm: ((X.promoAsk || {}).orgForm) || "", helpEmail: ((X.promoAsk || {}).helpEmail) || "", spotSize: String((X.promoAsk || {}).spotSize || "5"), spotEvery: (X.promoAsk || {}).spotEvery || "day" }),
      toContent: v => ({ promoAsk: { orgForm: String(v.orgForm || "").trim(), helpEmail: String(v.helpEmail || "").trim(), spotSize: String(v.spotSize || "5"), spotEvery: v.spotEvery || "day" } }),
      fields: [
        { k: "helpEmail", label: "Contact for sign-in problems", type: "email", hint: "Shown on the Promote Your Event sign-in, for councils and organizations who can't sign in at all. Leave empty to use the CSC's main email. Email changes and new organizations arrive in Promos → Organizations and emails." },
        { k: "spotSize", label: "Events spotlight: slides per batch", type: "select", values: [["5", "5 slides"], ["3", "3 slides"], ["4", "4 slides"], ["6", "6 slides"], ["8", "8 slides"], ["10", "10 slides"]],
          hint: "Events marked for the spotlight take turns in batches of this size. Empty slides are filled with the next upcoming events." },
        { k: "spotEvery", label: "Events spotlight: new batch every", type: "select", values: [["day", "Day"], ["3days", "3 days"], ["week", "Week"]],
          hint: "When more events are marked than fit, the next batch shows after this long, so every event gets its turn." }] },
    { key: "promoRequests", group: "Promos", label: "Event requests", kind: "requests",
      intro: "Events that local student councils sent, and student organizations' events that Marketing staff referred. Marketing staff check each one and endorse it for approval. Only the PRO, a PRO coordinator (Admin) or an owner approves or declines it, in Approvals → Waiting for approval.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "orgs", roles: ["promo", "marketing"], group: "Directory", label: "Sign-in emails", kind: "orgs",
      intro: "The emails that can sign in on Promote Your Event besides each council's CSC Directory email: student organizations (more than one email each is fine) and council officers' UST emails. Also the asks to register or change an email. Approved organizations change every academic year: remove last year's and add this year's. Organization emails stay private; only Admin and Promoted events access see them.",
      fromData: () => ({}), toContent: () => ({}), fields: [] },
    { key: "announcements", roles: ["comms"], group: "Posts", path: "announcements", label: "Announcements", noun: "announcement", kind: "list", addTop: true,
      intro: "Announcements on the Updates page, under All and Announcements. Each opens on its own page with its photos. For class suspensions and other official notices, use Advisories.",
      toContent: v => ({ announcements: (v || []).map(x => Object.assign({}, x, { type: "Announcement" })) }),
      title: it => it.title, meta: it => it.date || "",
      fields: [
        { k: "title", label: "Title", req: 1 },
        { k: "campaign", label: "Part of a campaign", type: "campaign", hint: "Is this post part of a campaign, like an event or an information post for a drive? Pick the campaign. The campaign's page will list this post." },
        { k: "date", label: "Date", type: "date", hint: "The day it was announced." },
        { k: "summary", label: "Summary", type: "textarea", req: 1, maxWords: 40, rows: 3, hint: "Shown on the card. Up to 40 words; put the rest in the full story." },
        { k: "body", label: "Full story", type: "textarea", rich: 1, rows: 8, hint: "Optional. Shown when the post is opened. Leave a blank line between paragraphs. Use the toolbar for bold, links, lists and videos." },
        { k: "align", label: "Text alignment", type: "select", values: [["", "Justified"], ["left", "Left"], ["center", "Center"], ["right", "Right"]], hint: "How the text lines up when the post is opened." },
        { k: "image", label: "Cover photo or pubmat", type: "image", shape: "cover" },
        { k: "video", label: "Video link", hint: "Optional. Paste a YouTube, Facebook, Vimeo or Google Drive video link. It plays inside the post." },
        { k: "videoTitle", label: "Video title", hint: "Optional, like Beyond the Arch aftermovie." },
        { k: "videoPlay", label: "How videos open", type: "select", values: [["", "Play on the site"], ["link", "Open in a new tab"]], hint: "Play on the site shows a player inside the post. Open in a new tab shows a Watch button that opens YouTube, Facebook or Drive. Applies to this post's video and any video links in its story." },
        { k: "ctaUrl", label: "Button link", hint: "Optional https:// link, like a registration form. Shows as a button on the post." },
        { k: "ctaLabel", label: "Button text", hint: "Like Register, Sign up or Buy tickets. Default: Register." },
        { k: "featured", label: "Promote in the spotlight", type: "check", hint: "Shows this post in the moving spotlight at the top of the Updates page, and for upcoming events, the Events page too." },
        { k: "promo", label: "Spotlight line", hint: "Optional short line for the spotlight. Leave empty to use the summary." },
        { k: "imageAlt", label: "Describe the cover photo", hint: "For people using screen readers, like Officers at the Ningning launch in the Plaza Mayor." },
        { k: "gallery", label: "Photos after the pubmat", type: "gallery", hint: "Optional. When the post is opened, these follow the pubmat in a slider people can swipe through." },
        { k: "docs", label: "Documentation links", type: "lines", hint: "Optional. Links to the full documentation on social media, like the Facebook album or the Instagram post. One link per line, up to 4. Each shows as a button on the post with the network's logo." },
        { k: "links", label: "More links", type: "links", hint: "Optional. Other postings about this, like the mechanics, registration, photo album or a related post on this site. One per line, written as Label | link, up to 8. They show as buttons under the story." },
      ] },
    { key: "advisories", roles: ["comms"], group: "Posts", path: "advisories", label: "Advisories", noun: "advisory", kind: "list", addTop: true,
      intro: "The advisory repository on the Updates page: class suspensions, schedule changes and other official advisories. Newest first; pinned ones stay on top.",
      title: it => it.title, meta: it => [it.pinned ? "Pinned" : "", it.number, it.category, it.date].filter(Boolean).join(" · "),
      fields: [
        { k: "category", label: "Category", type: "select", options: ["General", "Class suspension", "Weather", "Academic", "Schedule change", "Safety", "Elections", "Services"], req: 1 },
        { k: "title", label: "Title", req: 1, hint: "Like Suspension of classes on December 2 due to Typhoon Ada." },
        { k: "number", label: "Advisory number (optional)", hint: "Like CSC Advisory No. 12, s. 2026-2027." },
        { k: "date", label: "Date issued", type: "date", req: 1 },
        { k: "summary", label: "Summary", type: "textarea", req: 1, maxWords: 40, rows: 3, hint: "One or two sentences, up to 40 words: what changed, when, and who it affects." },
        { k: "align", label: "Text alignment", type: "select", values: [["", "Justified"], ["left", "Left"], ["center", "Center"], ["right", "Right"]], hint: "How the text lines up when the post is opened." },
        { k: "url", label: "Link to the full advisory", type: "url", hint: "Optional https:// link, like the Facebook post or a Google Drive PDF." },
        { k: "image", label: "Pubmat (optional)", type: "image", shape: "cover" },
        { k: "imageAlt", label: "Describe the pubmat", hint: "For screen readers, like Advisory card announcing online classes." },
        { k: "pinned", label: "Pin to the top", type: "check", hint: "Keeps this advisory first in the list, for ones still in effect." },
      ] },
    { key: "writings", roles: ["comms"], group: "Posts", path: "writings", label: "Latest Writing", noun: "piece", kind: "list", addTop: true,
      intro: "Statements, articles, essays and open letters on the Latest page. The newest also appears on the home page.",
      title: it => it.title, meta: it => [it.kind, it.date].filter(Boolean).join(" · "),
      fields: [
        { k: "kind", label: "Kind", type: "select", options: ["Statement", "Article", "Essay", "Open letter", "Opinion", "Literary piece", "Press release", "Campaign", "Advocacy"], req: 1, hint: "Campaign and Advocacy pieces show under Campaigns & advocacies on Latest, with the Campaign posts from Updates." },
        { k: "campaign", label: "Part of a campaign", type: "campaign", hint: "Is this post part of a campaign, like an event or an information post for a drive? Pick the campaign. The campaign's page will list this post." },
        { k: "title", label: "Title", req: 1 },
        { k: "author", label: "Written by", hint: "The office or byline, like UST Central Student Council." },
        { k: "date", label: "Date", type: "date" },
        { k: "summary", label: "Short introduction", type: "textarea", req: 1, maxWords: 40, rows: 3, hint: "Shown on the card. Up to 40 words." },
        { k: "body", label: "Full text", type: "textarea", rich: 1, rows: 12, req: 1, hint: "Leave a blank line between paragraphs. Use the toolbar for bold, links, lists and videos." },
        { k: "align", label: "Text alignment", type: "select", values: [["", "Justified"], ["left", "Left"], ["center", "Center"], ["right", "Right"]], hint: "How the text lines up when the post is opened." },
        { k: "image", label: "Cover image", type: "image", shape: "cover" },
        { k: "imageAlt", label: "Describe the cover image" },
        { k: "id", label: "Web address", hint: "The end of the link, like ningning-statement. Filled in from the title if left empty." },
      ] },
    { key: "latest", roles: ["marketing"], group: "Posts", path: "latest", label: "Home stories", noun: "story", kind: "list",
      intro: "The cards under “In the loop, on campus” on the home page. Each one leads to a page of this site or to another website.",
      title: it => it.title, meta: it => it.tag,
      fields: [
        { k: "tag", label: "Label", req: 1, hint: "A short topic, like Student welfare." },
        { k: "title", label: "Headline", req: 1 },
        { k: "text", label: "Short text", type: "textarea" },
        { k: "url", label: "Where it goes", type: "url", req: 1, hint: "A page of this site like #grievance, #updates or #tiger-trace, or a full https:// link to another website (opens in a new tab)." },
        { k: "linkText", label: "Button text", hint: "Like Go to the Grievance Desk. Leave empty for Learn more." }] },
    { key: "reforms", roles: ["admins"], group: "Posts", path: "reforms", label: "Reforms", noun: "reform", kind: "list", addTop: true,
      intro: "The Reforms page: policy changes the council is pushing for, and where each one stands. Each reform has its own stages (a constitution revision goes through different stages from a policy request). Move its current stage as it goes, and add a line to Progress each time something happens.",
      title: it => it.title, meta: it => [it.status || rfStagesOf(it)[0], it.area].filter(Boolean).join(" · "),
      fields: [
        { k: "title", label: "Reform", req: 1, hint: "What should change, like Extend library hours during exam week." },
        { k: "stages", label: "Stages", type: "lines", hint: "The stages this reform goes through, one per line, in order. Leave empty to use Proposed, Under review, Approved, Implemented. A constitution revision, for example: Drafted, Central Board first reading, Central Board approval, Ratification by the student body, In effect. Rename, add or remove stages any time." },
        { k: "status", label: "Current stage", type: "select", options: it => [...rfStagesOf(it), "Not adopted"], req: 1, hint: "Where the reform is now. The last stage means it is done. Edit Stages above to change this list." },
        { k: "stoppedAt", label: "Stage it reached (Not adopted only)", type: "select", values: it => [["", "(first stage)"], ...rfStagesOf(it).map(x => [x, x])], hint: "For a reform that was not adopted: the last stage it reached before it stopped." },
        { k: "area", label: "Area", type: "select", options: ["Academics", "Student rights", "Student Welfare", "Facilities", "Fees and finance", "Student services", "Governance", "Inclusivity", "Safety"] },
        { k: "date", label: "Date proposed", type: "date" },
        { k: "lead", label: "Led by", hint: "The CSC office or committee in charge, like Office of the Vice President." },
        { k: "office", label: "Brought to", hint: "Optional. The university office reviewing it, like Office for Student Affairs." },
        { k: "summary", label: "Summary", type: "textarea", req: 1, maxWords: 40, rows: 3, hint: "Shown on the card. Up to 40 words: what changes and who it helps." },
        { k: "body", label: "Full proposal", type: "textarea", rich: 1, rows: 8, hint: "Optional. The why, the proposal and what students can expect. Leave a blank line between paragraphs." },
        { k: "align", label: "Text alignment", type: "select", values: [["", "Justified"], ["left", "Left"], ["center", "Center"], ["right", "Right"]], hint: "How the text lines up when the reform is opened." },
        { k: "updates", label: "Progress", type: "lines", hint: "One line per step, newest anywhere: date | what happened, like 2026-12-02 | Presented to the Office for Student Affairs. Shown as a timeline when the reform is opened." },
        { k: "links", label: "More links", type: "links", hint: "Optional. The position paper, a survey, a related post or the memo. One per line, written as Label | link, up to 8." },
      ] },
    { key: "tigerTrace", roles: ["comms"], group: "Posts", path: "tigerTrace", label: "Tiger Trace", noun: "issue", kind: "list", addTop: true,
      intro: "One issue per month. The newest month shows as the latest issue.",
      title: it => it.title, meta: it => [it.issue ? "No. " + it.issue : "", it.month].filter(Boolean).join(" · "),
      fields: [
        { k: "issue", label: "Issue number", type: "number", req: 1 },
        { k: "month", label: "Month", type: "month", req: 1 },
        { k: "title", label: "Title", req: 1 },
        { k: "summary", label: "Summary", type: "textarea" },
        { k: "front", label: "Flyer front", type: "image", shape: "flyer", hint: "Upload the printed flyer's front page. It isn't cropped, so the whole page shows." },
        { k: "back", label: "Flyer back", type: "image", shape: "flyer", hint: "Upload the back page. Visitors can flip between the front and the back." },
        { k: "flyerAlt", label: "Describe the flyer", hint: "For screen readers, like Tiger Trace No. 3: November 2026 council spending and projects." },
        { k: "noFile", label: "Link to the issue: not applicable", type: "check", hint: "Tick when this issue has no separate file, like a flyer-only issue. The site then shows no link and no Coming soon." },
        { k: "file", label: "Link to the issue", type: "url", hint: "Optional Google Drive or PDF link (https://…) for the full issue." },
      ] },
    /* ---- Members Hub ---- */
    { key: "processes", group: "Members Hub", path: "members.processes", label: "Hub boxes", noun: "box", kind: "list", addTop: false,
      intro: "The boxes on the Members Hub, like the CSC Orbit, the Brand Kit and SOPs. Add a box for any file or link members need, and choose who can see it.",
      title: it => it.title, meta: it => [{ opro: "OPRO members", staff: "Admin, Marketing & Comms" }[it.access] || "All CSC members", it.url ? "" : "no link yet"].filter(Boolean).join(" · "),
      fields: [
        { k: "title", label: "Title", req: 1 },
        { k: "owner", label: "From", hint: "The office or committee it belongs to, like OPRO Creatives." },
        { k: "text", label: "Short description", type: "textarea", rows: 2 },
        { k: "url", label: "Link", type: "url", hint: "A Google Drive, Docs, Sheets, Canva or other https:// link. Leave empty to show Link coming soon." },
        { k: "access", label: "Who Can See It", type: "select", values: [["", "All CSC members"], ["opro", "OPRO members (all OPRO committees)"], ["staff", "Admin, Marketing and Communications access only"]] }] },
    /* ---- Services ---- */
    { key: "ujrf", group: "Members Hub", label: "UJRF & Orbit", kind: "object",
      intro: "The Unified Job Request Form section of the Members Hub: its links, hours, steps and checklist.",
      fromData: (X = D) => { const U = X.ujrf || {}; return { formUrl: U.formUrl && U.formUrl !== "#" ? U.formUrl : "", orbitUrl: U.orbitUrl && U.orbitUrl !== "#" ? U.orbitUrl : "", guidelinesUrl: U.guidelinesUrl && U.guidelinesUrl !== "#" ? U.guidelinesUrl : "", hours: U.hours || "", steps: clone(U.steps || []), checklist: clone(U.checklist || []) }; },
      toContent: v => ({ "ujrf.formUrl": String(v.formUrl || "").trim() || "#", "ujrf.orbitUrl": String(v.orbitUrl || "").trim() || "#", "ujrf.guidelinesUrl": String(v.guidelinesUrl || "").trim() || "#", "ujrf.hours": v.hours || "", "ujrf.steps": v.steps || [], "ujrf.checklist": v.checklist || [] }),
      fields: [
        { k: "formUrl", label: "UJRF form link", type: "url", hint: "The Google Form members submit." },
        { k: "orbitUrl", label: "CSC Orbit link", type: "url", hint: "The tracking sheet." },
        { k: "guidelinesUrl", label: "Guidelines link", type: "url", hint: "Optional." },
        { k: "hours", label: "Processing hours", hint: "Like Requests are processed 7 AM to 7 PM, Monday to Saturday." },
        { k: "steps", label: "Steps", type: "steps" },
        { k: "checklist", label: "Checklist", type: "lines", hint: "One item per line." }] },
    { key: "faqs", group: "Services", path: "faqs", label: "FAQs", noun: "question", kind: "grouped", groupNoun: "group",
      intro: "Questions are shown in groups on the FAQs page.", title: it => it.q, meta: () => "",
      fields: [
        { k: "q", label: "Question", req: 1 },
        { k: "a", label: "Answer", type: "textarea", rich: 1, req: 1 },
        { k: "link", label: "Link to a page (optional)", type: "page" },
        { k: "linkText", label: "Link text", hint: "Shown when a page is chosen, like Visit the Grievance Desk." }] },
    { key: "downloads", group: "Services", path: "downloads", label: "Downloads", noun: "file", kind: "grouped", groupNoun: "group",
      intro: "Files on the Downloads page, in groups. Leave the link empty to show “Coming soon”.", title: it => it.title, meta: it => it.type,
      fields: [
        { k: "title", label: "Title", req: 1 },
        { k: "text", label: "Description", type: "textarea" },
        { k: "type", label: "File type", type: "select", options: ["PDF", "DOCX", "XLSX", "PPTX", "Image", "Form", "Link", "File"] },
        { k: "url", label: "Link", type: "url", hint: "https://… (Google Drive works), or a page like #faqs." }] },
    { key: "grievance", group: "Services", label: "Desks & emails", kind: "object",
      intro: "The Grievance Desk, the Lost and Found desk and HR reports: the forms they open and the emails that receive them.",
      fromData: (X = D) => { const SS = X.studentServices || {}, H = X.hr || {}; return { grievanceForm: SS.grievanceForm || "", redtagForm: SS.redtagForm || "", lostFoundForm: SS.lostFoundForm || "", grievanceEmail: SS.grievanceEmail || "", lostFoundEmail: SS.lostFoundEmail || "", lostFoundIntro: SS.lostFoundIntro || "", hrEmail: H.email || "", hrIntro: H.intro || "" }; },
      toContent: v => ({ "studentServices.grievanceForm": String(v.grievanceForm || "").trim(), "studentServices.lostFoundForm": String(v.lostFoundForm || "").trim(),
        "studentServices.grievanceEmail": String(v.grievanceEmail || "").trim(), "studentServices.redtagForm": String(v.redtagForm || "").trim(), "studentServices.lostFoundEmail": String(v.lostFoundEmail || "").trim(), "studentServices.lostFoundIntro": v.lostFoundIntro || "",
        "hr.email": String(v.hrEmail || "").trim(), "hr.intro": v.hrIntro || "" }),
      fields: [
        { k: "grievanceEmail", label: "Grievance Desk email", type: "email", hint: "Receives grievances sent through the site's own form. Red-Tagging Reports go to the main email in Contact details." },
        { k: "redtagForm", label: "Red-Tagging Report form link", hint: "Optional Google Form, starting with https://. Leave empty to use the site's own confidential form." },
        { k: "lostFoundEmail", label: "Lost and Found email", type: "email", hint: "Receives lost and found reports sent through the site's own form." },
        { k: "lostFoundIntro", label: "Lost and Found intro", type: "textarea", rows: 2 },
        { k: "hrEmail", label: "HR reports email", type: "email", hint: "Receives the reports members file under Requests & reports." },
        { k: "hrIntro", label: "Requests & reports intro", type: "textarea", rows: 2 },
        { k: "grievanceForm", label: "Grievance form link", hint: "The committee's Google Form, starting with https://. Leave empty to use the site's own request form instead." },
        { k: "lostFoundForm", label: "Lost and Found form link", hint: "Opened by both I lost an item and I found an item. Leave empty to use the site's own request form instead." }] },
    { key: "services", group: "Services", path: "serviceBoxes", label: "Service boxes", noun: "box", kind: "list",
      intro: "The boxes on the Student Services page. Add one for a new service, link it to a page of the site or to another site, and drag or use the arrows to change the order. They're numbered in this order.",
      title: it => it.title, meta: it => [it.featured ? "Highlighted" : "", it.link].filter(Boolean).join(" · "),
      fields: [
        { k: "title", label: "Title", req: 1, hint: "Like Grievance Desk." },
        { k: "text", label: "Short description", type: "textarea", rows: 2, req: 1 },
        { k: "link", label: "Where it goes", type: "url", req: 1, hint: "A page of this site like #grievance or #faqs, or a full https:// link to another site (opens in a new tab)." },
        { k: "featured", label: "Highlight this box", type: "check", hint: "Makes it the big navy box. Best for one box only." }] },
    { key: "calls", group: "Services", path: "calls", label: "Partner & sponsor calls", noun: "call", kind: "list",
      intro: "The partnership and sponsorship calls on the Partners page, with their pubmats and contact persons.",
      title: it => it.title, meta: it => it.email,
      fields: [
        { k: "title", label: "Title", req: 1, hint: "Like Be one of our partners!" },
        { k: "tag", label: "Label", hint: "Like Partnerships · Office of the Vice President." },
        { k: "pitch", label: "Message", type: "textarea", rows: 3 },
        { k: "email", label: "Email", type: "email", req: 1 },
        { k: "image", label: "Pubmat", type: "image", shape: "flyer" },
        { k: "imageAlt", label: "Describe the pubmat", hint: "For screen readers." },
        { k: "contacts", label: "Contact Persons", type: "contacts" },
        { k: "id", label: "Web address", hint: "The end of the link, like partners. Filled in from the title if left empty." }] },
    { key: "found", group: "Services", path: "studentServices.foundItems", label: "Lost & found", noun: "found item", kind: "list", addTop: true,
      intro: "Items waiting to be claimed, shown on the Lost and Found page. Leave out details only the owner should know.",
      title: it => it.item, meta: it => it.claimed ? "Claimed" + (it.claimedDate ? " " + it.claimedDate : "") : it.date,
      fields: [
        { k: "item", label: "Item", req: 1 },
        { k: "where", label: "Where it was found", req: 1 },
        { k: "date", label: "Date found", type: "date" },
        { k: "photo", label: "Photo (optional)", type: "image", shape: "cover", hint: "A clear photo helps the owner recognize it. Cover or leave out names, ID numbers, cards and anything only the owner should know." },
        { k: "claimed", label: "Claimed by its owner", type: "check", hint: "Tick once the owner has picked it up. It moves to Recently claimed on the Lost and Found page, showing only the item and the date, and drops off after 30 days. Delete it here once you no longer need the record." },
        { k: "claimedDate", label: "Date claimed", type: "date", hint: "Filled in with today when you tick Claimed. Change it if it was claimed on another day." }] }
  ];
  document.addEventListener("change", e => {
    const c = e.target; if (!c.matches || !c.matches('input[type="checkbox"][data-f="claimed"]') || !c.checked) return;
    const box = c.closest(".admin-object, details, li") || document;
    const d = box.querySelector('input[type="date"][data-f="claimedDate"]');
    if (d && !d.value) { const t = new Date(); d.value = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; d.dispatchEvent(new Event("input", { bubbles: true })); d.dispatchEvent(new Event("change", { bubbles: true })); }
  });
  LISTS.forEach(L => {
    if (!L.fromData) L.fromData = () => clone(S.get(D, L.path) || []);
    if (!L.toContent) L.toContent = v => ({ [L.path]: v });
  });
  const byKey = Object.fromEntries(LISTS.map(l => [l.key, l]));
  const BUILT_IN = (() => { const x = clone(D); Object.keys(S.BASE).forEach(p => { const ks = p.split("."); let o = x; ks.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; }); o[ks.at(-1)] = clone(S.BASE[p]); }); return x; })();
  // a value saved before a field existed keeps the built-in value for that field, instead of a blank
  const withDefaults = (L, v) => (L.kind === "object" && v && typeof v === "object" && !Array.isArray(v)) ? Object.assign(L.fromData(BUILT_IN), v) : v;
  const GROUPS = [...new Set(LISTS.map(l => l.group))];

  /* ================= clean anything read back from storage (untrusted) ================= */
  const str = (v, n = 4000) => (v === undefined || v === null ? "" : String(v).slice(0, n));
  const cleanField = (f, v) => {
    switch (f.type) {
      case "check": return v === true ? true : undefined;
      case "color": return /^#[0-9a-f]{6}$/i.test(v || "") ? String(v).toLowerCase() : "";
      case "contrast": case "studio": return undefined;
      case "heading": return undefined;
      case "number": { const n = Number(v); return v !== "" && v !== null && Number.isFinite(n) && n >= 0 ? Math.round(n) : (v === "" || v === undefined ? "" : ""); }
      case "lines": case "paras": return (Array.isArray(v) ? v : []).slice(0, 60).map(x => str(x)).filter(x => x.trim());
      case "people": return (Array.isArray(v) ? v : []).slice(0, 80).filter(p => p && typeof p === "object").map(p => ({ role: str(p.role, 200), name: str(p.name, 200) }));
      case "links": return (Array.isArray(v) ? v : []).slice(0, 8).filter(p => p && typeof p === "object").map(p => ({ label: str(p.label, 80).trim(), url: str(p.url, 500).trim() })).filter(p => p.url);
      case "emails": return (Array.isArray(v) ? v : []).slice(0, 20).filter(p => p && typeof p === "object").map(p => ({ label: str(p.label, 120) || "Main", email: str(p.email, 200).trim() })).filter(p => p.email);
      case "steps": return (Array.isArray(v) ? v : []).slice(0, 20).filter(p => p && typeof p === "object").map(p => ({ title: str(p.title, 200), text: str(p.text, 1000) })).filter(p => p.title || p.text);
      case "contacts": return (Array.isArray(v) ? v : []).slice(0, 12).filter(p => p && typeof p === "object").map(p => { const o = { name: str(p.name, 200), role: str(p.role, 200), email: str(p.email, 200).trim() }; if (p.phone) o.phone = str(p.phone, 40); return o; }).filter(p => p.name);
      case "committees": return (Array.isArray(v) ? v : []).slice(0, 30).filter(c => c && typeof c === "object").map(c => ({
        name: str(c.name, 200),
        members: (Array.isArray(c.members) ? c.members : []).slice(0, 80).filter(m => m && typeof m === "object").map(m => ({ name: str(m.name, 200), role: str(m.role, 120) }))
      }));
      case "gallery": return (Array.isArray(v) ? v : []).slice(0, GALLERY_MAX).map(x => str(x, 3000000)).filter(okImg);
      case "image": { const u = str(v, 3000000); return okImg(u) ? u : ""; }
      case "order": return orderOf(f.items || [], v);
      case "font": { const u = str(v, 1400000); return /^fsfont:[a-z0-9]{6,40}$/i.test(u) || /^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : ""; }
      default: return str(v);
    }
  };
  const cleanItem = (L, it) => {
    const o = {};
    L.fields.forEach(f => {
      const v = cleanField(f, it ? getK(it, f.k) : undefined);
      if (v === undefined) return;
      if (f.k.includes(".")) setK(o, f.k, v); else o[f.k] = v;
    });
    return o;
  };
  const HASH = /^[0-9a-f]{64}$/;
  const ACC_KEYS = ["members", "admins", "marketing", "comms", "mkdir", "commsdir", "promo", "eb", "office", "owners"];
  const STAFF_KEYS = ["admins", "marketing", "comms"];
  // the spotlight routine at a glance (Promoted events → Feature requests)
  const spotPlanHtml = () => {
    const pl = window.CSC_SPOT_PLAN ? window.CSC_SPOT_PLAN() : null;
    if (!pl) return "";
    if (!pl.batches.length) return `<div class="admin-spotplan"><h3>Events spotlight</h3><p class="note">No events are marked for the spotlight, so it shows the next ${pl.size} upcoming events. Tick Show in the Events spotlight on a promo, or approve a request that asked for it.</p></div>`;
    const nx = pl.next ? pl.next.toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }) : "";
    return `<div class="admin-spotplan"><h3>Events spotlight</h3>
      <p class="note">${pl.batches.reduce((n, b) => n + b.length, 0)} events take turns in ${pl.batches.length} batch${pl.batches.length > 1 ? "es" : ""}.${nx ? ` The next batch shows ${esc(nx)}.` : ""} Saved changes here apply after you save.</p>
      <ol class="spot-batches">${pl.batches.map((b, i) => `<li class="${i === pl.at ? "is-now" : ""}"><strong>Batch ${i + 1}${i === pl.at ? " · showing now" : ""}</strong>
        <span>${b.map(x => esc(x.title) + ` <small class="muted">(${esc(x.who)})</small>`).join(", ")}</span></li>`).join("")}</ol></div>`;
  };
  const cleanValue = (L, v) => {
    if (L.kind === "photos" || L.kind === "msgstore" || L.kind === "requests" || L.kind === "orgs" || L.kind === "approvals" || L.kind === "backup" || L.kind === "endorse" || L.kind === "mine" || L.kind === "history") return null;
    if (L.kind === "texts") {
      const o = { en: {}, fil: {} };
      if (!v || typeof v !== "object") return o;
      ["en", "fil"].forEach(lang => {
        const m = v[lang]; if (!m || typeof m !== "object" || Array.isArray(m)) return;
        Object.keys(m).slice(0, 1500).forEach(k => {
          const key = str(k, 1400).trim().replace(/\s+/g, " "), val = str(m[k], 4000).trim().replace(/\s+/g, " ");
          if (key && val && val !== key) o[lang][key] = val;
        });
      });
      const al = v.align;
      if (al && typeof al === "object" && !Array.isArray(al)) {
        o.align = {};
        Object.keys(al).slice(0, 1500).forEach(k => { const key = str(k, 1400).trim().replace(/\s+/g, " "); if (key && ["left", "center", "right", "justify"].includes(al[k])) o.align[key] = al[k]; });
      }
      return o;
    }
    if (L.kind === "access") {
      if (!v || typeof v !== "object") return null;
      const o = {};
      ACC_KEYS.forEach(k => { o[k] = [...new Set((Array.isArray(v[k]) ? v[k] : []).map(x => String(x).toLowerCase()).filter(x => HASH.test(x)))].slice(0, 5000); });
      o.reviewedTerm = String(v.reviewedTerm || "").slice(0, 40);
      return o;
    }
    if (L.kind === "object") return v && typeof v === "object" && !Array.isArray(v) ? cleanItem(L, v) : null;
    if (!Array.isArray(v)) return null;
    if (L.kind === "list") return v.filter(x => x && typeof x === "object").slice(0, 300).map(x => cleanItem(L, x));
    return v.filter(g => g && typeof g === "object").slice(0, 40).map(g => ({
      group: str(g.group, 200),
      items: (Array.isArray(g.items) ? g.items : []).filter(x => x && typeof x === "object").slice(0, 200).map(x => cleanItem(L, x))
    }));
  };

  /* ================= shared state ================= */
  let shared = {};          // key -> { value, updatedAt, updatedBy }
  let mode = "local";       // "live" | "local" | "connecting"
  let canWrite = null;      // true / false / null (not told)
  let db = null, user = null, assets = null, colRef = null;
  let loadTimer = 0, stale = false;
  const contentOf = () => {
    const content = {};
    Object.keys(shared).forEach(k => { if (byKey[k]) Object.assign(content, byKey[k].toContent(shared[k].value)); });
    return content;
  };
  const cacheShared = () => {
    try {
      localStorage.setItem(S.CACHE, JSON.stringify({ content: contentOf(), shared, savedAt: Date.now() }));
      return true;
    } catch (err) { return false; }
  };
  const applyToSite = () => {
    S.apply(contentOf());
    if (typeof window.CSC_RENDER === "function") window.CSC_RENDER();
    if (typeof window.CSC_RECHECK_HUB === "function") window.CSC_RECHECK_HUB();
    if (typeof recheckAdmin === "function") recheckAdmin();
  };
  // seed from what this browser last saw (keeps browser-only mode working)
  if (S.cached && S.cached.shared && typeof S.cached.shared === "object") {
    LISTS.forEach(L => {
      const r = S.cached.shared[L.key]; if (!r) return;
      const v = cleanValue(L, withDefaults(L, r.value !== undefined ? r.value : r.items));
      if (v) shared[L.key] = { value: v, updatedAt: Number(r.updatedAt) || 0, updatedBy: typeof r.updatedBy === "string" ? r.updatedBy : "" };
    });
  } else if (S.cached && S.cached.content) {   // older cache format: lists only
    LISTS.forEach(L => { if (L.path && Array.isArray(S.cached.content[L.path])) { const v = cleanValue(L, S.cached.content[L.path]); if (v) shared[L.key] = { value: v, updatedAt: S.cached.savedAt || 0 }; } });
  }

  // re-apply what was seeded, so fields filled from the built-in content show on first paint
  if (Object.keys(shared).length) { try { cacheShared(); applyToSite(); } catch (err) {} }

  /* ================= the editor ================= */
  const app = $("#admin-app"), loginEl = $("#admin-login");
  const editorEl = $("#admin-editor"), tabsEl = $("#admin-tabs"), statusEl = $("#admin-status");
  const saveBtn = $("#admin-save"), discardBtn = $("#admin-discard"), dirtyEl = $("#admin-dirty");
  if (!app) return;
  let work = {}, base = {};
  let active = "home";
  let openKeys = new Set();
  let armed = null, saving = false, busy = 0;
  const loadWork = keys => (keys || LISTS.map(l => l.key)).forEach(k => { work[k] = byKey[k].fromData(); base[k] = JSON.stringify(work[k]); });
  loadWork();
  const isDirty = k => JSON.stringify(work[k]) !== base[k];
  const anyDirty = () => LISTS.some(l => isDirty(l.key));

  let uid = 0;
  // text toolbar for longer text: bold, italic, heading, lists, quote, links and videos
  const rtBar = id => `<div class="rt-bar" role="toolbar" aria-label="Text formatting" data-for="${id}">
      <button type="button" data-rt="bold" title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button>
      <button type="button" data-rt="italic" title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button>
      <button type="button" data-rt="h" title="Heading" aria-label="Heading">H</button>
      <button type="button" data-rt="ul" title="Bulleted list" aria-label="Bulleted list">• List</button>
      <button type="button" data-rt="ol" title="Numbered list" aria-label="Numbered list">1. List</button>
      <button type="button" data-rt="quote" title="Quote" aria-label="Quote">❝</button>
      <button type="button" data-rt="link" title="Link (Ctrl+K)" aria-label="Add a link">🔗 Link</button>
      <button type="button" data-rt="video" title="Video" aria-label="Add a video">▶ Video</button>
      <button type="button" data-rt="preview" class="rt-prev" aria-pressed="false">Preview</button>
    </div>
    <div class="rt-pop" data-pop="${id}" hidden>
      <label>Link address <input type="url" class="rt-url" placeholder="https://… or a page like #faqs" spellcheck="false"></label>
      <label class="rt-label-wrap">Words to show <input type="text" class="rt-label" placeholder="Like Read the full report"></label>
      <span class="rt-pop-actions"><button type="button" class="btn btn-primary btn-sm" data-rt="insert">Insert</button><button type="button" class="btn btn-ghost btn-sm" data-rt="cancel">Cancel</button></span>
      <small class="rt-pop-msg" role="status"></small>
    </div>
    <div class="rt-preview rich" data-preview="${id}" hidden></div>`;
  const labelFor = (id, f) => `<label for="${id}">${esc(f.label)}${f.req ? ' <span class="admin-req" aria-hidden="true">*</span>' : ""}</label>`;
  const tail = (id, f) => `${f.hint ? `<small class="admin-hint" id="${id}-h">${esc(f.hint)}</small>` : ""}<small class="admin-err" id="${id}-e" hidden></small>`;
  const aria = (id, f) => ` aria-describedby="${id}-e${f.hint ? " " + id + "-h" : ""}"`;
  // word limit on summaries: a live count under the box, and Save waits until it fits
  const wordsIn = v => String(v || "").trim().split(/\s+/).filter(Boolean).length;
  const wordCount = (v, max) => { const n = wordsIn(v); return `<small class="word-count${n > max ? " is-over" : ""}" aria-live="polite">${n} / ${max} words${n > max ? ` · ${n - max} over` : ""}</small>`; };
  document.addEventListener("input", e => {
    const t = e.target; if (!t || !t.dataset || !t.dataset.maxwords) return;
    const max = Number(t.dataset.maxwords), wc = t.parentElement.querySelector(".word-count"); if (!wc) return;
    const n = wordsIn(t.value); wc.className = "word-count" + (n > max ? " is-over" : ""); wc.textContent = `${n} / ${max} words${n > max ? ` · ${n - max} over` : ""}`;
  });
  const fieldHtml = (f, it, at) => {
    const id = "af-" + (++uid), v = getK(it, f.k);
    const common = `id="${id}" data-f="${esc(f.k)}" data-at="${at}"${f.req ? ' aria-required="true"' : ""}${aria(id, f)}`;
    const wrap = (inner, wide) => `<div class="admin-field${wide ? " is-wide" : ""}">${labelFor(id, f)}${inner}${tail(id, f)}</div>`;
    switch (f.type) {
      case "textarea": return wrap(`${f.rich ? rtBar(id) : ""}<textarea ${common} rows="${f.rows || 4}"${f.rich ? ' class="is-rich"' : ""}${f.maxWords ? ` data-maxwords="${f.maxWords}"` : ""}>${esc(v)}</textarea>${f.maxWords ? wordCount(v, f.maxWords) : ""}`, true);
      case "lines": return wrap(`<textarea ${common} rows="4">${esc((v || []).join("\n"))}</textarea>`, true);
      case "links": return wrap(`<textarea ${common} rows="4" spellcheck="false" placeholder="Mechanics | https://www.facebook.com/USTCSC/posts/...">${esc((v || []).map(p => p.label ? `${p.label} | ${p.url}` : p.url).join("\n"))}</textarea>`, true);
      case "paras": return wrap(`<textarea ${common} rows="8">${esc((v || []).join("\n\n"))}</textarea>`, true);
      case "emails": return wrap(`<textarea ${common} rows="3" spellcheck="false" placeholder="Main: ustcsc.office@gmail.com">${esc((v || []).map(p => `${p.label}: ${p.email}`).join("\n"))}</textarea><small class="admin-hint">One email per line, written as Label: email, like Main: ustcsc.officeofthesecretary@gmail.com.</small>`, true);
      case "steps": return wrap(`<textarea ${common} rows="6" placeholder="Submit the UJRF: One form per project…">${esc((v || []).map(p => `${p.title}: ${p.text}`).join("\n"))}</textarea><small class="admin-hint">One step per line, written as Step name: what happens.</small>`, true);
      case "contacts": return wrap(`<textarea ${common} rows="4" spellcheck="false" placeholder="Juan Dela Cruz | Director for Partnerships | juan.delacruz@ust.edu.ph">${esc((v || []).map(p => [p.name, p.role, p.email, p.phone].filter((x, i) => i < 3 || x).join(" | ")).join("\n"))}</textarea><small class="admin-hint">One person per line: Name | Position | email. A phone number can go last, after another |.</small>`, true);
      case "people": return wrap(`<textarea ${common} rows="5" placeholder="President: Juan Dela Cruz">${esc((v || []).map(p => `${p.role}: ${p.name}`).join("\n"))}</textarea><small class="admin-hint">One person per line, written as Position: Name.</small>`, true);
      case "select": if (f.values) { const vals = typeof f.values === "function" ? f.values(it) : f.values; return wrap(`<select ${common}>${vals.map(([val, lab]) => `<option value="${esc(val)}"${val === (v || "") ? " selected" : ""}>${esc(lab)}</option>`).join("")}</select>`); }
        { const opts = typeof f.options === "function" ? f.options(it) : f.options;
        return wrap(`<select ${common}>${opts.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}${v && !opts.includes(v) && typeof f.options !== "function" ? `<option selected>${esc(v)}</option>` : ""}</select>`); }
      case "campaign": {
        const camps = [...(work.posts || []).filter(p => p && p.type === "Campaign" && p.title).map(p => p.title),
          ...(work.writings || []).filter(w => w && (w.kind === "Campaign" || w.kind === "Advocacy") && w.title).map(w => w.title)];
        const opts = [...new Set(camps)];
        if (v && !opts.includes(v)) opts.push(v);
        if (!opts.length) return wrap(`<select ${common} disabled><option value="">No campaigns yet</option></select>
          <small class="admin-hint admin-camp-none">To link posts to a campaign, first add the campaign itself: in Projects, events &amp; campaigns, add a post and set its Type to Campaign, then save. It will show up here.</small>`);
        return wrap(`<select ${common}><option value="">Not part of a campaign</option>${opts.map(t => `<option value="${esc(t)}"${t === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`);
      }
      case "page": return wrap(`<select ${common}><option value="">No link</option>${PAGES.map(p => `<option value="${esc(p.v)}"${p.v === v ? " selected" : ""}>${esc(p.t)}</option>`).join("")}</select>`);
      case "color": { const hex = /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
        return `<div class="admin-field admin-colorf">${labelFor(id, f)}<span class="admin-color-row"><input type="color" ${common} value="${hex || f.def || "#ffffff"}"${hex ? "" : ' data-empty="1"'}><code>${hex ? esc(hex.toUpperCase()) : (f.def ? "Default" : "Usual color")}</code>${hex ? `<button type="button" class="admin-mini" data-act="colclear" data-f="${esc(f.k)}" data-at="${at}">Use usual</button>` : ""}</span>${tail(id, f)}</div>`; }
      case "studio": return `<div class="admin-field is-wide sc" data-sc-at="${at}">${studioHtml(it, at)}</div>`;
      case "contrast": return `<div class="admin-field is-wide admin-contrast" data-contrast-at="${at}">${contrastHtml(it)}</div>`;
      case "heading": return `<h4 class="admin-subh">${esc(f.label)}</h4>${f.hint ? `<p class="note admin-subnote">${esc(f.hint)}</p>` : ""}`;
      case "check": return `<label class="admin-check"><input type="checkbox" ${common}${v ? " checked" : ""}> ${esc(f.label)}</label>`;
      case "image": {
        const u = imgSrc(v || "");
        return `<div class="admin-field is-wide admin-image">
          <span class="admin-label" id="${id}-l">${esc(f.label)}</span>${f.hint ? `<small class="admin-hint" id="${id}-h">${esc(f.hint)}</small>` : ""}
          ${f.shape === "logo" && f.std !== false ? `<small class="admin-hint admin-std"><strong>Standard size:</strong> ${LOGO_STD}</small>` : ""}
          <div class="admin-image-row">
            <div class="admin-thumb${f.shape === "portrait" ? " is-portrait" : f.shape === "logo" ? " is-logo" : ""}">${u ? `<img src="${esc(u)}"${/^fsimg:/i.test(v || "") ? ` data-fsimg="${esc(v)}"` : ""} alt="">` : "<span>No photo</span>"}</div>
            <div class="admin-image-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-act="pick" data-pick="${id}-file">${u ? "Replace photo" : "Upload photo"}</button>
              <input type="file" accept="image/*" id="${id}-file" data-upload="image" data-shape="${f.shape || "cover"}" data-f="${esc(f.k)}" data-at="${at}" hidden>
              ${v ? `<button type="button" class="admin-mini admin-danger" data-act="imgclear" data-f="${esc(f.k)}" data-at="${at}">Remove photo</button>` : ""}
              <small class="admin-hint">JPG or PNG, under ${PHOTO_MAX_MB} MB. ${savedAs(f.shape)}</small>
              <details class="admin-linkbox"><summary>Use a link instead</summary>
                <input type="url" ${common} inputmode="url" placeholder="https://" value="${esc(/^(data:|fsimg:)/.test(v || "") ? "" : v || "")}" data-imglink="1" aria-labelledby="${id}-l">
              </details>
            </div>
          </div><small class="admin-err" id="${id}-e" hidden></small></div>`;
      }
      case "order": { const lab = Object.fromEntries(f.items || []), list = orderOf(f.items || [], v);
        return `<div class="admin-field is-wide admin-order"><span class="admin-label" id="${id}-l">${esc(f.label)}</span>
          <ol class="admin-order-list" aria-labelledby="${id}-l">${list.map((k, oi) => `<li><span>${esc(lab[k] || k)}</span>
            <button type="button" class="admin-mini" data-act="ordup" data-f="${esc(f.k)}" data-at="${at}" data-oi="${oi}" aria-label="Move ${esc(lab[k] || k)} up"${oi ? "" : " disabled"}>↑</button>
            <button type="button" class="admin-mini" data-act="orddown" data-f="${esc(f.k)}" data-at="${at}" data-oi="${oi}" aria-label="Move ${esc(lab[k] || k)} down"${oi < list.length - 1 ? "" : " disabled"}>↓</button></li>`).join("")}</ol>
          ${(Array.isArray(v) && v.length) ? `<button type="button" class="admin-mini" data-act="ordreset" data-f="${esc(f.k)}" data-at="${at}">Default order</button>` : ""}${tail(id, f)}</div>`; }
      case "font": return `<div class="admin-field is-wide admin-font">
          <span class="admin-label" id="${id}-l">${esc(f.label)}</span>${f.hint ? `<small class="admin-hint" id="${id}-h">${esc(f.hint)}</small>` : ""}
          <div class="admin-font-row">
            <p class="admin-font-sample${v ? "" : " is-empty"}" data-font-sample="${esc(v || "")}">${v ? "Central Student Council · Aa Bb Cc 123" : "No font uploaded yet"}</p>
            <div class="admin-image-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-act="pick" data-pick="${id}-file">${v ? "Replace font" : "Upload font"}</button>
              <input type="file" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" id="${id}-file" data-upload="font" data-f="${esc(f.k)}" data-at="${at}" hidden>
              ${v ? `<button type="button" class="admin-mini admin-danger" data-act="imgclear" data-f="${esc(f.k)}" data-at="${at}">Remove font</button>` : ""}
            </div>
          </div><small class="admin-err" id="${id}-e" hidden></small></div>`;
      case "gallery": {
        const list = v || [];
        return `<div class="admin-field is-wide admin-gallery">
          <span class="admin-label">${esc(f.label)}</span>
          <div class="admin-gallery-grid">${list.map((u, gi) => `
            <figure class="admin-gthumb"><img src="${esc(imgSrc(u))}"${/^fsimg:/i.test(u) ? ` data-fsimg="${esc(u)}"` : ""} alt="Photo ${gi + 1}">
              <figcaption>
                <button type="button" class="admin-mini" data-act="phleft" data-gi="${gi}" data-f="${esc(f.k)}" data-at="${at}" aria-label="Move photo ${gi + 1} earlier"${gi === 0 ? " disabled" : ""}>←</button>
                <button type="button" class="admin-mini" data-act="phright" data-gi="${gi}" data-f="${esc(f.k)}" data-at="${at}" aria-label="Move photo ${gi + 1} later"${gi === list.length - 1 ? " disabled" : ""}>→</button>
                <button type="button" class="admin-mini admin-danger" data-act="phdel" data-gi="${gi}" data-f="${esc(f.k)}" data-at="${at}" aria-label="Remove photo ${gi + 1}">×</button>
              </figcaption></figure>`).join("") || '<p class="admin-empty">No extra photos yet.</p>'}</div>
          <button type="button" class="btn btn-ghost btn-sm" data-act="pick" data-pick="${id}-file"${list.length >= GALLERY_MAX ? " disabled" : ""}>+ Add photos</button>
          <input type="file" accept="image/*" multiple id="${id}-file" data-upload="gallery" data-f="${esc(f.k)}" data-at="${at}" hidden>
          <small class="admin-hint">Up to ${GALLERY_MAX} more photos, so 5 in all with the main photo, each under ${PHOTO_MAX_MB} MB. ${savedAs("cover")} When the post is opened they follow the pubmat in a slider, and open larger when tapped.</small>
        </div>`;
      }
      case "committees": {
        const list = v || [];
        return `<div class="admin-field is-wide admin-committees">
          <span class="admin-label">${esc(f.label)}</span>
          ${list.map((c, ci) => { const cid = id + "-" + ci; return `
            <div class="admin-committee">
              <div class="admin-field"><label for="${cid}-n">Committee ${ci + 1} name</label><input type="text" id="${cid}-n" data-f="${esc(f.k)}" data-at="${at}" data-ci="${ci}" data-cf="name" value="${esc(c.name)}"></div>
              <div class="admin-field"><label for="${cid}-m">People</label><textarea id="${cid}-m" rows="3" data-f="${esc(f.k)}" data-at="${at}" data-ci="${ci}" data-cf="members" placeholder="Juan Dela Cruz, Director">${esc((c.members || []).map(m => m.role ? `${m.name}, ${m.role}` : m.name).join("\n"))}</textarea>
                <small class="admin-hint">One person per line. Add the role after a comma, like Juan Dela Cruz, Director.</small></div>
              <button type="button" class="admin-mini admin-danger" data-act="cdel" data-ci="${ci}" data-f="${esc(f.k)}" data-at="${at}">Remove committee</button>
            </div>`; }).join("")}
          <button type="button" class="btn btn-ghost btn-sm" data-act="cadd" data-f="${esc(f.k)}" data-at="${at}">+ Add committee</button>
        </div>`;
      }
      default: {
        const t = { date: "date", month: "month", number: "number", url: "url", email: "email" }[f.type] || "text";
        return wrap(`<input type="${t}" ${common} value="${esc(v)}"${t === "number" ? ' min="1" step="1" inputmode="numeric"' : ""}${t === "url" ? ' inputmode="url" placeholder="https://"' : ""}${t === "email" ? ' spellcheck="false" autocomplete="off"' : ""}>`);
      }
    }
  };
  // the one size every uploaded logo should follow, so it sits whole inside the round frames on the site
  const LOGO_STD = "a square PNG, 500 × 500 px or larger, with the logo centered and some empty space around it. A transparent background works best. Up to 5 MB.";
  const isSet = v => !(v === "" || v == null || v === false || (Array.isArray(v) && !v.length));
  const sectBadge = (n, word) => `<span class="admin-sect-badge${n ? "" : " is-default"}" data-word="${word || "changed"}">${n ? `${n} ${word || "changed"}` : word === "hidden" ? "All shown" : "Default"}</span>`;
  const fieldsHtml = (L, it, at) => {
    const fs = L.fields.filter(f => !f.hide);
    if (!L.sections) return `<div class="admin-fields${L.checklist ? " is-checklist" : ""}">${fs.map(f => fieldHtml(f, it, at)).join("")}</div>`;
    const groups = [];
    fs.forEach(f => { if (f.type === "heading") groups.push({ h: f, list: [] }); else { if (!groups.length) groups.push({ h: { k: "_first", label: "General" }, list: [] }); groups[groups.length - 1].list.push(f); } });
    return `<div class="admin-sects">${groups.map(g => { const key = `${L.key}:sect:${g.h.k}`, n = g.list.filter(f => f.k !== "ownFontName" && isSet(getK(it, f.k))).length;
      return `<details class="admin-sect" data-open-key="${key}"${openKeys.has(key) ? " open" : ""}>
        <summary><span class="admin-sect-text"><span class="admin-sect-title">${esc(g.h.label)}</span>${g.h.sum ? `<span class="admin-sect-sum">${esc(g.h.sum)}</span>` : ""}</span>${sectBadge(n, L.badge)}</summary>
        ${g.h.hint ? `<p class="note admin-sect-note">${esc(g.h.hint)}</p>` : ""}<div class="admin-fields${L.checklist ? " is-checklist" : ""}">${g.list.map(f => fieldHtml(f, it, at)).join("")}</div></details>`; }).join("")}</div>`;
  };
  const itemHtml = (L, it, at, idx, count, openKey) => {
    const t = L.title(it) || `New ${L.noun}`, m = L.meta(it);
    const thumbF = L.fields.find(f => f.type === "image"), thumb = thumbF && imgSrc(getK(it, thumbF.k) || "");
    return `
      <details class="admin-item" data-open-key="${openKey}"${openKeys.has(openKey) ? " open" : ""}>
        <summary>${thumb ? `<img class="admin-item-thumb${thumbF.shape === "portrait" ? " is-portrait" : ""}" src="${esc(thumb)}" alt="">` : ""}<span class="admin-item-text"><span class="admin-item-title">${esc(t)}</span>${m ? `<span class="admin-item-meta">${esc(m)}</span>` : ""}</span></summary>
        ${fieldsHtml(L, it, at)}
        <div class="admin-item-actions">
          <button type="button" class="admin-mini" data-act="up" data-at="${at}"${idx === 0 ? " disabled" : ""}>Move up</button>
          <button type="button" class="admin-mini" data-act="down" data-at="${at}"${idx === count - 1 ? " disabled" : ""}>Move down</button>
          <button type="button" class="admin-mini" data-act="dup" data-at="${at}">Duplicate</button>
          <button type="button" class="admin-mini admin-danger" data-act="del" data-at="${at}">Delete</button>
        </div>
      </details>`;
  };
  const newTermHtml = () => {
    const cur = work.site.term || "";
    const m = cur.match(/(\d{4})\D+(\d{4})/);
    const guess = m ? `A.Y. ${+m[1] + 1}-${+m[2] + 1}` : "";
    return `
      <section class="admin-newterm" aria-labelledby="nt-title">
        <h3 id="nt-title">Start a new term</h3>
        <p>For turnover: this saves the current council (${esc(cur || "this term")}) to Past councils and gets the site ready for the incoming officers. Nothing goes live until you review the tabs and save.</p>
        <div class="admin-fields">
          <div class="admin-field"><label for="nt-term">New academic year</label><input type="text" id="nt-term" value="${esc(guess)}" placeholder="A.Y. 2027-2028"></div>
          <div class="admin-field"><label for="nt-motto">New GPOA motto (optional)</label><input type="text" id="nt-motto" placeholder="Leave empty to fill in later"></div>
          <label class="admin-check"><input type="checkbox" id="nt-archive" checked> Save the current council to Past councils</label>
          <label class="admin-check"><input type="checkbox" id="nt-clear" checked> Clear Executive Board and Central Board names and photos, and the group photo (positions stay)</label>
          <label class="admin-check"><input type="checkbox" id="nt-dir" checked> Clear each office's coordinators and committee members (committee names stay)</label>
          <label class="admin-check"><input type="checkbox" id="nt-adviser"> Clear the adviser too</label>
          <label class="admin-check"><input type="checkbox" id="nt-gpoa" checked> Clear GPOA progress for the new GPOA (the results stay with this term in Past councils)</label>
          <p class="note">Reforms carry over: they keep their status, since a reform often outlasts one term.</p>
          <p class="note">Registered student organizations stay until you remove them: at the start of each term, clear Councils &amp; organizations → Student organizations and Sign-in emails.</p>
        </div>
        <p class="admin-err" id="nt-err" hidden></p>
        <button type="button" class="btn btn-gold btn-sm" data-act="newterm">Prepare the new term</button>
      </section>`;
  };
  let memberOwner = false, memberRole = { admin: false, marketing: false, comms: false, promo: false, mkdir: false, commsdir: false };
  const isOwnerNow = () => { const s = typeof getAdmin === "function" ? getAdmin() : null; return !!(s && (s.role === "owner" || s.preview)) || memberOwner; };
  // Admin access equals owners in Admin (except changing owners). Marketing: Posts.
  // Communications: Posts and Services.
  const roleNow = () => {
    const s = typeof getAdmin === "function" ? getAdmin() : null;
    const al = (s && s.also) || {};
    return { owner: isOwnerNow(), admin: !!(s && s.role === "admin") || !!al.admin || memberRole.admin,
      marketing: !!(s && s.role === "marketing") || !!al.marketing || memberRole.marketing, comms: !!(s && s.role === "comms") || !!al.comms || memberRole.comms,
      promo: !!(s && (s.role === "promo" || s.role === "marketing" || s.promo)) || !!al.marketing || memberRole.promo || memberRole.marketing,
      mkdir: !!al.mkdir || memberRole.mkdir, commsdir: !!al.commsdir || memberRole.commsdir };
  };
  const isFullNow = () => { const r = roleNow(); return r.owner || r.admin; };
  window.CSC_ADMIN_FULL = () => isFullNow() && (typeof adminOK !== "function" || adminOK());
  // which committee sees which sections: a section's own roles win over its group's. Everything they save waits for Admin approval.
  const GROUP_ROLE = { Posts: ["marketing", "comms"], Promos: ["promo", "marketing"], Services: ["comms"] };   // a section's own roles: win over its group's
  // Accounts & roles (the member list and its emails): owners and Admin only
  const canList = l => { const r = roleNow(), full = r.owner || r.admin;
    if (l.staffOnly) return !full && !!(r.marketing || r.comms || r.promo);
    if (l.dirOnly) return !full && !!(r.mkdir || r.commsdir);
    if (full) return true; if (l.adminOnly) return false;
    return (l.roles || GROUP_ROLE[l.group] || []).some(k => r[k]); };
  // the committee a section belongs to, for the Director's endorsement
  const teamOf = L => { const r = (L && (L.roles || GROUP_ROLE[L.group])) || []; return r.includes("comms") && !r.includes("marketing") ? "comms" : "marketing"; };
  // the access you can give, as switches: a person can hold several at once (like Marketing and Promoted events)
  const ACC_OPTS = [
    { k: "members", t: "CSC member", d: "Members Hub (UST account)" },
    { k: "admins", t: "Admin", d: "Hub and every Admin tab, including this one (UST account)" },
    { k: "marketing", t: "Marketing", d: "Hub, plus projects and events, Home stories, promoted events, the home cover and band, and Seasons in Admin. Sends changes for approval (UST account)" },
    { k: "mkdir", t: "Marketing Director", d: "Marketing, plus endorses Marketing's changes before the PRO approves them (UST account)" },
    { k: "comms", t: "Communications", d: "Hub and Messages, plus announcements, advisories, Latest Writing, Tiger Trace, Services and Contact & links in Admin. Sends changes for approval (UST account)" },
    { k: "commsdir", t: "Communications Director", d: "Communications, plus endorses Communications' changes before the PRO approves them (UST account)" },
    { k: "eb", t: "Executive Board", d: "Hub and Messages: reads and replies to students' messages (UST account)" },
    { k: "office", t: "Office account", d: "Members Hub, for a Google account that isn't UST" },
    { k: "owners", t: "Owner", d: "Everything, and can add or remove owners" }];
  let accPick = new Set(["members"]);
  const rolesOf = (v, h) => ["owners", "admins", "mkdir", "marketing", "commsdir", "comms", "promo", "eb", "office", "members"].filter(k => (v[k] || []).includes(h));
  const ROLE_TXT = { members: "CSC member", admins: "Admin", marketing: "Marketing", comms: "Communications", mkdir: "Marketing Director", commsdir: "Communications Director", promo: "Promoted events", eb: "Executive Board", office: "Office account", owners: "Owner" };
  // each new term: a reminder to check who still has Marketing, Communications and Director access
  const reviewBanner = (v, short) => {
    const term = typeof ayCur === "function" ? ayCur() : ""; if (!term || !v) return "";
    if ((v.reviewedTerm || "") === term) return short ? "" : `<p class="note acc-reviewed">Staff access was reviewed for ${esc(term)}.</p>`;
    const n = new Set(["marketing", "comms", "mkdir", "commsdir"].flatMap(k => v[k] || [])).size;
    return `<div class="acc-review"><strong>New term (${esc(term)}): review staff access.</strong> ${n} ${n === 1 ? "person has" : "people have"} Marketing, Communications or Director access. Remove last term's members${short ? " in Accounts & roles" : ": filter the list below by access"}, then mark it as reviewed.
      ${short ? `<div class="admin-item-actions"><button type="button" class="admin-mini" data-act="rv-go">Open Accounts & roles</button></div>` : `<div class="admin-item-actions"><button type="button" class="btn btn-gold btn-sm" data-act="rv-done">Mark as reviewed for ${esc(term)}</button></div>`}</div>`;
  };
  document.addEventListener("click", e => {
    const b = e.target.closest('#admin-editor [data-act^="rv-"]'); if (!b) return;
    if (b.dataset.act === "rv-go" && window.CSC_ADMIN_GO) { window.CSC_ADMIN_GO("access"); return; }
    if (b.dataset.act === "rv-done" && work.access) { work.access.reviewedTerm = ayCur(); saveKeys(["access"], { quiet: true }).then(() => { rerender(); setStatus(`Staff access marked as reviewed for ${ayCur()}.`, "ok"); }); }
  });
  const accessHtml = v => `
      ${reviewBanner(v)}
      <div class="admin-object admin-access">
        <div class="acc-stats">
          ${ACC_KEYS.filter(k => k !== "promo").map(k => `<div class="acc-stat"><strong>${(v[k] || []).length}</strong><span>${{ members: "CSC members", admins: "Admin access", marketing: "Marketing access", comms: "Communications access", mkdir: "Marketing Director", commsdir: "Communications Director", promo: "Promoted events access", eb: "Executive Board", office: "Office accounts", owners: "Owners" }[k]}</span></div>`).join("")}
        </div>
        <div class="admin-fields">
          <div class="admin-field is-wide"><label for="acc-email">Email address</label>
            <input type="email" id="acc-email" autocomplete="off" spellcheck="false" placeholder="juan.delacruz.ab@ust.edu.ph" aria-describedby="acc-hint">
            <small class="admin-hint" id="acc-hint">Emails aren't saved. The site keeps only a scrambled code of each address, so nobody can read the member list from the site.</small></div>
          <fieldset class="admin-field is-wide acc-roles"><legend>Access to give <small>(turn on one or more)</small></legend>
            ${ACC_OPTS.filter(o => o.k !== "owners" || isOwnerNow()).map(o => `<label class="admin-check acc-role"><input type="checkbox" name="acc-role" value="${o.k}"${accPick.has(o.k) ? " checked" : ""}> <span><strong>${o.t}</strong><small>${o.d}</small></span></label>`).join("")}
          </fieldset>
        </div>
        <div class="admin-item-actions acc-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-act="acc-check">Check access</button>
          <button type="button" class="btn btn-primary btn-sm" data-act="acc-add">Give access</button>
          <button type="button" class="btn btn-ghost btn-sm admin-danger" data-act="acc-remove">Remove access</button>
        </div>
        <p class="acc-result" id="acc-result" role="status" aria-live="polite"></p>
        <details class="admin-more acc-bulk">
          <summary>Give access to many people at once</summary>
          <div class="admin-field"><label for="acc-many">Email addresses, one per line</label><textarea id="acc-many" rows="6" spellcheck="false"></textarea></div>
          <p class="note">They get every access turned on above.</p>
          <button type="button" class="btn btn-ghost btn-sm" data-act="acc-bulk">Give access to all</button>
        </details>
        <p class="note">Changes here save straight away${mode === "live" ? " and go live for everyone" : ""}. Anyone removed is signed out the next time they open the site.</p>
      </div>
      <section class="admin-object acc-people" aria-labelledby="pp-title">
        <div class="pp-head">
          <div><h3 id="pp-title">Everyone with access</h3>
            <p class="note">By office and committee. Names and emails are visible only to owners and Admin${mode === "live" ? "" : ", on this device"}.</p></div>
          <div class="pp-tools">
            <button type="button" class="btn btn-ghost btn-sm" data-act="pp-addopen">+ Add person</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="pick" data-pick="pp-import">Import directory (CSV)</button>
            <input type="file" id="pp-import" accept=".csv,text/csv" data-upload="roster" hidden>
            <button type="button" class="btn btn-ghost btn-sm" data-act="pp-export">Download list (CSV)</button>
          </div>
        </div>
        <div id="pp-body">${peopleHtml()}</div>
      </section>`;
  // menu names and icons for each group (the group keys themselves decide who sees them)
  const GROUP_NAME = { Approvals: "Approvals", Access: "People & access", Home: "Home page", "Contact & links": "Contact & links", Council: "The Council page", Posts: "Posts & updates", Promos: "Promoted events", Text: "Page text & show or hide", Customize: "Customize the site", Backups: "Backups", "Members Hub": "Members Hub", Services: "Student services", Directory: "Councils & organizations" };
  const GI = d => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const GROUP_ICON = {
    Approvals: GI("M5 12.5 9.5 17 19 7.5M4 4h16v16H4z"),
    Access: GI("M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3 3 0 0 1 0 5.8"),
    Home: GI("M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"),
    Backups: GI("M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v5c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5"),
    Customize: GI("M12 4a8 8 0 1 0 0 16c1.1 0 1.6-.8 1.3-1.7-.3-.9.2-1.8 1.2-1.8H17a3 3 0 0 0 3-3A8 8 0 0 0 12 4zM7.5 12.5h.01M9.5 8.5h.01M14.5 8.5h.01"),
    Text: GI("M5 6V4.5h14V6M12 4.5V19.5M9 19.5h6"),
    Promos: GI("M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6.5a7 7 0 0 1 0 11"),
    "Contact & links": GI("M4 6h16v12H4zM4 7l8 6 8-6"),
    Council: GI("M4 20h16M6 20v-8M10 20v-8M14 20v-8M18 20v-8M3 9.5 12 4l9 5.5z"),
    Posts: GI("M6 4h9l4 4v12H6zM14.5 4v4.5H19M9 12.5h7M9 16h7"),
    "Members Hub": GI("M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"),
    Services: GI("M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z"),
    Directory: GI("M4 20V9l8-5 8 5v11M9 20v-5h6v5M4 20h16M12 10.5h.01")
  };
  const gName = g => GROUP_NAME[g] || g;
  let menuQ = "";
  // recent sections and closed groups, remembered on this device
  const ls = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  let recent = ls.get("csc-adm-recent", []), shut = new Set(ls.get("csc-adm-shut", []));
  const noteRecent = k => { recent = [k, ...recent.filter(x => x !== k)].slice(0, 6); ls.set("csc-adm-recent", recent); };
  const order = () => GROUPS.flatMap(g => LISTS.filter(l => l.group === g && canList(l)).map(l => l.key));
  const tabsHtml = () => {
    const groups = GROUPS.filter(g => LISTS.some(l => l.group === g && canList(l)));
    const many = LISTS.filter(canList).length > 8, L = byKey[active], ord = order(), i = ord.indexOf(active);
    const prev = ord[i - 1], next = ord[i + 1];
    const rec = recent.filter(k => k !== active && byKey[k] && canList(byKey[k])).slice(0, 4);
    const chip = l => `<button type="button" class="chip${l.key === active ? " is-active" : ""}" aria-pressed="${l.key === active}" data-tab="${l.key}">${esc(l.label)}${isDirty(l.key) ? '<span class="admin-dot" aria-label=" (unsaved)"></span>' : ""}</button>`;
    // phones and tablets: a bar with the current section, back and next, and a button that opens the full menu
    return `<div class="adm-bar">
        <button type="button" class="adm-open" data-adm="open" aria-expanded="false" aria-controls="adm-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          <span class="adm-now"><small>${esc(gName(L.group))}</small><strong>${esc(L.label)}</strong></span>
          <span class="adm-all">All sections</span></button>
        <button type="button" class="adm-step" data-tab="${esc(prev || "")}" aria-label="Previous section${prev ? ": " + esc(byKey[prev].label) : ""}"${prev ? "" : " disabled"}>‹</button>
        <button type="button" class="adm-step" data-tab="${esc(next || "")}" aria-label="Next section${next ? ": " + esc(byKey[next].label) : ""}"${next ? "" : " disabled"}>›</button>
      </div>
      <div class="adm-menu" id="adm-menu" role="dialog" aria-label="Sections">
        <div class="adm-menu-head"><strong>Sections</strong><button type="button" class="adm-close" data-adm="close" aria-label="Close">×</button></div>
        ${many ? `<label class="admin-menufind"><span class="sr-only">Find a section</span><input type="search" id="admin-menufind" placeholder="Find a section…" value="${esc(menuQ)}" autocomplete="off"></label>` : ""}
        ${rec.length ? `<div class="adm-recent"><span>Recent</span>${rec.map(k => `<button type="button" class="adm-rchip" data-tab="${k}">${esc(byKey[k].label)}</button>`).join("")}</div>` : ""}
        ${groups.map(g => {
          const items = LISTS.filter(l => l.group === g && canList(l)), here = items.some(l => l.key === active), closed = shut.has(g) && !here;
          return `<div class="admin-tabgroup${closed ? " is-shut" : ""}" role="group" aria-label="${esc(gName(g))}" data-group="${esc(g)}">
            <button type="button" class="admin-tablabel" data-adm-group="${esc(g)}" aria-expanded="${!closed}">${GROUP_ICON[g] || ""}<span>${esc(gName(g))}</span><em class="adm-n">${items.length}</em><svg class="adm-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg></button>
            ${items.map(chip).join("")}
          </div>`;
        }).join("")}
        <p class="admin-menunone" id="admin-menunone" hidden>No section matches.</p>
      </div>
      <div class="adm-scrim" data-adm="close"></div>`;
  };
  const menuOpen = on => {
    tabsEl.classList.toggle("is-open", on);
    document.documentElement.classList.toggle("adm-lock", on && matchMedia("(max-width: 1099px)").matches);
    const b = tabsEl.querySelector('[data-adm="open"]'); if (b) b.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) { const f = $("#admin-menufind"); if (f && matchMedia("(min-width: 600px)").matches) f.focus(); else { const c = tabsEl.querySelector(".adm-menu .chip.is-active"); if (c) c.focus(); } }
  };
  const placeBar = () => { const hd = document.querySelector(".site-header"); const b = hd ? Math.max(0, Math.round(hd.getBoundingClientRect().bottom)) : 0; tabsEl.style.setProperty("--adm-top", b + "px"); };
  addEventListener("scroll", placeBar, { passive: true }); addEventListener("resize", placeBar); setTimeout(placeBar, 300);
  document.addEventListener("change", e => { if (e.target && e.target.name === "acc-role") accPick = new Set($$('input[name="acc-role"]:checked').map(x => x.value)); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && tabsEl.classList.contains("is-open")) { menuOpen(false); const b = tabsEl.querySelector('[data-adm="open"]'); if (b) b.focus(); } });
  const filterMenu = () => {
    const q = menuQ.trim().toLowerCase(); let any = 0;
    $$(".admin-tabgroup", tabsEl).forEach(gr => {
      const groupHit = q && gr.getAttribute("aria-label").toLowerCase().includes(q);
      let n = 0;
      $$("[data-tab]", gr).forEach(b => { const hit = !q || groupHit || b.textContent.toLowerCase().includes(q); b.hidden = !hit; if (hit) n++; });
      gr.hidden = !n; any += n; gr.classList.toggle("is-found", !!q);
    });
    const none = $("#admin-menunone"); if (none) none.hidden = !!any;
  };
  document.addEventListener("input", e => { if (e.target.id === "admin-menufind") { menuQ = e.target.value; filterMenu(); } });
  // where each section shows on the site (opens in a new tab so unsaved work stays here)
  const VIEW_ON_SITE = { home: "#home", seasons: "#home", contact: "#directory", social: "#home", offices: "#directory", lsc: "#directory", site: "#council", officers: "#council", centralBoard: "#council", adviser: "#council", pastCouncils: "#council",
    posts: "#updates", promos: "#events", promoAsk: "#events", promoRequests: "#promote", orgs: "#promote", announcements: "#updates", writings: "#latest", advisories: "#updates", latest: "#home", tigerTrace: "#tiger-trace", reforms: "#reforms", gpoaPlan: "#council", processes: "#members", ujrf: "#members", faqs: "#faqs", downloads: "#downloads", grievance: "#services", services: "#services", calls: "#partners", found: "#lost-found" };
  const findQ = {};
  const applyFind = () => {
    const inp = $("#admin-find"); if (!inp) return;
    const q = inp.value.trim().toLowerCase(); findQ[active] = inp.value;
    let shown = 0;
    $$(".admin-list > .admin-item", editorEl).forEach(d => { const hit = !q || d.querySelector("summary").textContent.toLowerCase().includes(q) || d.open; d.hidden = !hit; if (hit) shown++; });
    let none = $("#admin-find-none");
    if (!none) { none = document.createElement("p"); none.id = "admin-find-none"; none.className = "admin-empty"; inp.parentElement.after(none); }
    none.hidden = !(q && !shown); none.textContent = `Nothing matches “${inp.value.trim()}”.`;
  };
  document.addEventListener("input", e => { if (e.target.id === "admin-find") applyFind(); });
  let apprStarted = false;
  const renderEditor = () => {
    { let go = null; try { go = sessionStorage.getItem("csc-admin-go"); if (go) sessionStorage.removeItem("csc-admin-go"); } catch (err) {}
      if (go && byKey[go] && canList(byKey[go])) active = go; }   // opened from a notice: go straight to that tab
    if (!apprStarted && mode === "live" && APR()) { apprStarted = true; setTimeout(() => { if (isFullNow()) { loadApprovals(); if (REQ()) loadReqs(); if (OGF()) loadOg(); } else loadMine(); }, 0); }
    if (!canList(byKey[active])) { const first = LISTS.find(canList); if (!first) { tabsEl.innerHTML = ""; editorEl.innerHTML = '<p class="admin-empty">Your account has no Admin tabs.</p>'; return; } active = first.key; }
    const L = byKey[active], val = work[active];
    const hadFocus = document.activeElement && document.activeElement.id === "admin-menufind";
    noteRecent(active);
    const wasOpen = tabsEl.classList.contains("is-open");
    tabsEl.innerHTML = tabsHtml(); filterMenu();
    if (!wasOpen) document.documentElement.classList.remove("adm-lock");
    if (hadFocus) { const f = $("#admin-menufind"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
    const info = L.kind === "photos" || L.kind === "msgstore" || L.kind === "requests" || L.kind === "orgs" || L.kind === "approvals" || L.kind === "backup" || L.kind === "endorse" || L.kind === "mine" || L.kind === "history" ? "" : shared[active] && shared[active].updatedAt
      ? `<p class="note admin-saved" data-saved-by="${esc(shared[active].updatedBy || "")}">Last saved ${esc(when(shared[active].updatedAt))}<span class="admin-by"></span>.</p>`
      : `<p class="note">Showing the content built into the site files. Nothing has been saved here yet.</p>`;
    let body;
    if (L.kind === "access") {
      ensureRoster();
      body = accessHtml(val);
    } else if (L.kind === "photos") {
      body = photosHtml();
    } else if (L.kind === "msgstore") {
      body = msgStoreHtml();
    } else if (L.kind === "texts") {
      body = textsHtml(val);
    } else if (L.kind === "requests") {
      body = requestsHtml();
    } else if (L.kind === "orgs") {
      body = orgsHtml();
    } else if (L.kind === "backup") {
      body = backupHtml();
    } else if (L.kind === "approvals") {
      body = approvalsHtml();
    } else if (L.kind === "endorse") {
      body = endorseHtml();
    } else if (L.kind === "mine") {
      body = mineHtml();
    } else if (L.kind === "history") {
      body = historyHtml();
    } else if (L.kind === "object") {
      body = `<div class="admin-object">${fieldsHtml(L, val, "o")}</div>` + (L.key === "site" && isFullNow() ? newTermHtml() : "") + (L.key === "promoAsk" ? spotPlanHtml() : "");
    } else if (L.kind === "list") {
      body = `<button type="button" class="btn btn-primary btn-sm admin-add" data-act="add">+ Add ${L.noun}</button>` +
        (val.length ? `<div class="admin-list">${val.map((it, i) => itemHtml(L, it, `${i}`, i, val.length, `${active}:${i}`)).join("")}</div>` : `<p class="admin-empty">No ${L.noun}s yet.</p>`) +
        (L.clearAll && val.length && isFullNow() ? `<div class="admin-object og-reset"><p><strong>New term?</strong> Recognized organizations change every term. Remove all ${val.length} from this list, then add or approve this term's organizations. Their sign-in emails are cleared separately in Councils &amp; organizations → Sign-in emails.</p>
          <button type="button" class="btn btn-ghost btn-sm apr-decline" data-act="list-clear">Remove all ${val.length} ${L.noun}s</button></div>` : "");
    } else {
      body = val.map((g, gi) => `
        <section class="admin-group">
          <div class="admin-group-head">
            ${fieldHtml({ k: "group", label: `Group ${gi + 1} name`, req: 1 }, g, `g${gi}`)}
            <div class="admin-item-actions">
              <button type="button" class="admin-mini" data-act="up" data-at="g${gi}"${gi === 0 ? " disabled" : ""}>Move up</button>
              <button type="button" class="admin-mini" data-act="down" data-at="g${gi}"${gi === val.length - 1 ? " disabled" : ""}>Move down</button>
              <button type="button" class="admin-mini admin-danger" data-act="del" data-at="g${gi}">Delete group</button>
            </div>
          </div>
          <div class="admin-list">${g.items.map((it, i) => itemHtml(L, it, `${gi}.${i}`, i, g.items.length, `${active}:${gi}:${i}`)).join("") || `<p class="admin-empty">No ${L.noun}s in this group yet.</p>`}</div>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add" data-at="g${gi}">+ Add ${L.noun}</button>
        </section>`).join("") + `<button type="button" class="btn btn-primary btn-sm admin-add" data-act="gadd">+ Add ${L.groupNoun}</button>`;
    }
    const view = VIEW_ON_SITE[L.key];
    const find = L.kind === "list" && val.length > 6 ? `<label class="admin-find"><span class="sr-only">Find in ${esc(L.label)}</span><input type="search" id="admin-find" placeholder="Find in ${esc(L.label.toLowerCase())}…" value="${esc(findQ[L.key] || "")}" autocomplete="off"></label>` : "";
    editorEl.innerHTML = `<div class="admin-intro"><div class="admin-intro-top"><h2>${esc(L.label)}</h2>${view ? `<a class="admin-view" href="${view}" target="_blank" rel="noopener">See it on the site ↗</a>` : ""}</div><p>${esc(L.intro)}</p>${info}${myApprovalHtml(L.key)}</div>${find}${body}`;
    applyFind();
    fillNames();
    refreshBar();
  };
  const refreshBar = () => {
    const d = anyDirty();
    dirtyEl.hidden = !d;
    const barEl = $("#admin-bar"); if (barEl) { barEl.classList.toggle("is-clean", !d && !saving && !busy);
      // tabs with nothing to save (approvals, endorsing, history): no save bar unless another tab has unsaved changes
      barEl.classList.toggle("is-viewonly", !d && ["approvals", "endorse", "mine", "history", "requests", "backup"].includes((byKey[active] || {}).kind)); }
    discardBtn.disabled = !d || saving;
    saveBtn.disabled = !d || saving || busy > 0 || canWrite === false;
    saveBtn.textContent = saving ? "Saving…" : busy ? "Uploading photo…" : mode === "live" ? (needsApproval() ? "Send for approval" : "Save and publish") : "Save in this browser";
    const at = tabsEl.querySelector('[data-tab="approvals"]');
    if (at) { let c = at.querySelector(".admin-count"); const n = (apprAll || []).filter(x => x.status === "pending").length + (reqs || []).filter(x => x.status === "pending").length + (ogAsks || []).filter(x => x.status === "pending").length;
      if (n && !c) { at.insertAdjacentHTML("beforeend", `<span class="admin-count">${n}</span>`); } else if (c) { if (n) c.textContent = n; else c.remove(); } }
    $$("[data-tab]", tabsEl).forEach(b => {
      const k = b.dataset.tab, dot = b.querySelector(".admin-dot");
      if (isDirty(k) && !dot) b.insertAdjacentHTML("beforeend", '<span class="admin-dot" aria-label=" (unsaved)"></span>');
      if (!isDirty(k) && dot) dot.remove();
    });
  };
  const rerender = () => { const y = scrollY; renderEditor(); scrollTo(0, y); };
  window.CSC_ADMIN_GO = k => { if (byKey[k] && canList(byKey[k])) { active = k; renderEditor(); } };

  // where a field or button points: "o" (the object), "3" (item), "1.2" (group 1, item 2), "g1" (group 1)
  const objAt = at => {
    const v = work[active];
    if (at === "o") return v;
    if (at[0] === "g") return v[+at.slice(1)];
    const p = at.split(".").map(Number);
    return p.length === 2 ? v[p[0]].items[p[1]] : v[p[0]];
  };
  const arrAt = at => {
    const v = work[active];
    if (at[0] === "g") return { arr: v, i: +at.slice(1) };
    const p = at.split(".").map(Number);
    return p.length === 2 ? { arr: v[p[0]].items, i: p[1] } : { arr: v, i: p[0] };
  };
  const parseField = (f, raw) => {
    switch (f.type) {
      case "lines": return raw.split("\n").map(s => s.trim()).filter(Boolean);
      case "links": return raw.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const i = s.lastIndexOf("|"); return i > -1 ? { label: s.slice(0, i).trim(), url: s.slice(i + 1).trim() } : { label: "", url: s }; });
      case "paras": return raw.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
      case "people": return raw.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf(":"); return i > -1 ? { role: s.slice(0, i).trim(), name: s.slice(i + 1).trim() } : { role: "", name: s }; });
      case "emails": return raw.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const m = /^(.*?):\s*(\S+@\S+)$/.exec(s); return m ? { label: m[1].trim() || "Main", email: m[2].trim() } : { label: "Main", email: s.replace(/^.*?:\s*/, "").trim() }; });
      case "steps": return raw.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf(":"); return i > -1 ? { title: s.slice(0, i).trim(), text: s.slice(i + 1).trim() } : { title: s, text: "" }; });
      case "contacts": return raw.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const [name, role, email, phone] = s.split("|").map(x => (x || "").trim()); const o = { name: name || "", role: role || "", email: email || "" }; if (phone) o.phone = phone; return o; });
      case "number": return raw === "" ? "" : Math.round(Number(raw));
      default: return raw;
    }
  };
  const fieldDef = (L, k) => L.kind === "grouped" && k === "group" ? { k: "group" } : L.fields.find(f => f.k === k);
  /* ---- text toolbar ---- */
  const rtArea = el => { const bar = el.closest(".admin-field"); return bar && bar.querySelector("textarea.is-rich"); };
  const rtSet = (ta, v, a, b) => { ta.value = v; ta.focus(); ta.setSelectionRange(a, b); ta.dispatchEvent(new Event("input", { bubbles: true })); };
  const wrapSel = (ta, mark, ph) => {
    const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, sel = v.slice(a, b) || ph;
    rtSet(ta, v.slice(0, a) + mark + sel + mark + v.slice(b), a + mark.length, a + mark.length + sel.length);
  };
  const prefixLines = (ta, fn, ph) => {
    const v = ta.value; let a = ta.selectionStart, b = ta.selectionEnd;
    a = v.lastIndexOf("\n", a - 1) + 1; const nb = v.indexOf("\n", b); b = nb < 0 ? v.length : nb;
    const block = v.slice(a, b) || ph, lines = block.split("\n").map((l, i) => fn(l.replace(/^(#{2,3}\s|[-*•]\s+|\d+[.)]\s+|>\s?)/, ""), i));
    const out = lines.join("\n"), pre = a > 0 && v[a - 1] !== "\n" ? "\n" : "", gapB = a > 1 && v.slice(a - 2, a) !== "\n\n" && a > 0 ? "\n" : "", gapA = b < v.length && v.slice(b, b + 2) !== "\n\n" ? "\n" : "";
    rtSet(ta, v.slice(0, a) + pre + gapB + out + gapA + v.slice(b), a + pre.length + gapB.length, a + pre.length + gapB.length + out.length);
  };
  const rtPop = (ta, mode) => {
    const pop = editorEl.querySelector(`[data-pop="${ta.id}"]`); if (!pop) return;
    const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    pop.dataset.mode = mode; pop.hidden = false; pop._range = [ta.selectionStart, ta.selectionEnd];
    pop.querySelector(".rt-label-wrap").hidden = mode === "video";
    pop.querySelector(".rt-url").placeholder = mode === "video" ? "A YouTube, Facebook, Vimeo or Google Drive link" : "https://… or a page like #faqs";
    pop.querySelector(".rt-url").value = /^https:\/\//.test(sel) ? sel : "";
    pop.querySelector(".rt-label").value = /^https:\/\//.test(sel) ? "" : sel;
    pop.querySelector(".rt-pop-msg").textContent = mode === "video" ? "The video shows on its own line, as a player or a Watch button (set under How videos open)." : "";
    pop.querySelector(".rt-url").focus();
  };
  const rtInsert = pop => {
    const ta = editorEl.querySelector("#" + CSS.escape(pop.dataset.pop)); if (!ta) return;
    const url = pop.querySelector(".rt-url").value.trim(), label = pop.querySelector(".rt-label").value.trim(), msg = pop.querySelector(".rt-pop-msg");
    const okLink = /^https:\/\/\S+$/i.test(url) || /^#[a-z0-9-\/]+$/i.test(url) || /^mailto:\S+@\S+$/i.test(url);
    if (pop.dataset.mode === "video") {
      if (!/^https:\/\/\S+$/i.test(url)) { msg.textContent = "Paste a full video link starting with https://."; return; }
      if (!(window.CSC_VIDEO_INFO && (window.CSC_VIDEO_INFO(url) || {}).embed)) { msg.textContent = "That link isn't a YouTube, Facebook, Vimeo or Google Drive video. It will show as a normal link."; }
    } else if (!okLink) { msg.textContent = "Use a full link starting with https://, an email as mailto:name@ust.edu.ph, or a page like #faqs."; return; }
    const [a, b] = pop._range || [ta.value.length, ta.value.length], v = ta.value;
    let ins;
    if (pop.dataset.mode === "video") { const before = v.slice(0, a), after = v.slice(b); ins = (before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "") + url + (after && !after.startsWith("\n\n") ? "\n\n" : ""); }
    else ins = `[${(label || url.replace(/^https:\/\/(www\.)?/, "")).replace(/[\[\]]/g, "")}](${url})`;
    pop.hidden = true;
    rtSet(ta, v.slice(0, a) + ins + v.slice(b), a + ins.length, a + ins.length);
  };
  const rtPreview = (ta, on) => {
    const pv = editorEl.querySelector(`[data-preview="${ta.id}"]`), btn = ta.closest(".admin-field").querySelector('[data-rt="preview"]'); if (!pv) return;
    pv.hidden = !on; ta.hidden = on; btn.setAttribute("aria-pressed", String(on)); btn.textContent = on ? "Edit" : "Preview";
    if (on) pv.innerHTML = (window.CSC_RICH ? window.CSC_RICH(ta.value, { play: false }) : "") || '<p class="muted">Nothing written yet.</p>';
  };
  editorEl.addEventListener("click", e => {
    const b = e.target.closest("[data-rt]"); if (!b) return;
    e.preventDefault();
    const act = b.dataset.rt;
    if (act === "insert" || act === "cancel") { const pop = b.closest(".rt-pop"); if (act === "insert") rtInsert(pop); else { pop.hidden = true; const ta = editorEl.querySelector("#" + CSS.escape(pop.dataset.pop)); if (ta) ta.focus(); } return; }
    const ta = rtArea(b); if (!ta) return;
    if (act === "preview") return rtPreview(ta, ta.hidden === false);
    if (ta.hidden) rtPreview(ta, false);
    if (act === "bold") wrapSel(ta, "**", "bold words");
    else if (act === "italic") wrapSel(ta, "*", "italic words");
    else if (act === "h") prefixLines(ta, l => "## " + l, "Heading");
    else if (act === "ul") prefixLines(ta, l => "- " + l, "List item");
    else if (act === "ol") prefixLines(ta, (l, i) => `${i + 1}. ` + l, "List item");
    else if (act === "quote") prefixLines(ta, l => "> " + l, "Quoted words");
    else if (act === "link" || act === "video") rtPop(ta, act);
  });
  editorEl.addEventListener("keydown", e => {
    const ta = e.target.closest && e.target.closest("textarea.is-rich");
    const pop = e.target.closest && e.target.closest(".rt-pop");
    if (pop && e.key === "Enter") { e.preventDefault(); rtInsert(pop); return; }
    if (pop && e.key === "Escape") { e.preventDefault(); pop.hidden = true; return; }
    if (!ta || !(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "b") { e.preventDefault(); wrapSel(ta, "**", "bold words"); }
    else if (k === "i") { e.preventDefault(); wrapSel(ta, "*", "italic words"); }
    else if (k === "k") { e.preventDefault(); rtPop(ta, "link"); }
  });
  editorEl.addEventListener("input", e => {
    const el = e.target.closest("[data-f]"); if (!el || el.type === "file") return;
    const L = byKey[active], obj = objAt(el.dataset.at); if (!obj) return;
    const k = el.dataset.f;
    if (el.dataset.cf) {   // a committee's name or people
      const list = getK(obj, k) || []; const c = list[+el.dataset.ci]; if (!c) return;
      if (el.dataset.cf === "name") c.name = el.value;
      else c.members = el.value.split("\n").map(s => s.trim()).filter(Boolean).map(s => { const i = s.lastIndexOf(","); return i > -1 ? { name: s.slice(0, i).trim(), role: s.slice(i + 1).trim() } : { name: s, role: "" }; });
    } else if (el.type === "checkbox") {
      if (el.checked) setK(obj, k, true); else delete obj[k];
    } else {
      const f = fieldDef(L, k) || { k };
      setK(obj, k, parseField(f, el.value));
    }
    el.removeAttribute("aria-invalid"); const err = document.getElementById(el.id + "-e"); if (err) err.hidden = true;
    const card = el.closest(".admin-item");
    if (card && L.kind !== "object" && el.dataset.at[0] !== "g") $(".admin-item-title", card).textContent = L.title(obj) || `New ${L.noun}`;
    refreshBar();
  });
  editorEl.addEventListener("change", e => {
    if (e.target.matches("[data-imglink]")) { rerender(); return; }
    if (e.target.matches("[data-f]") && e.target.type !== "file") e.target.dispatchEvent(new Event("input", { bubbles: true }));
    if (e.target.matches('[data-f="stages"]')) {
      const at = e.target.dataset.at; rerender();
      // a step that was renamed or removed: the current step moves to what the list now shows
      ["status", "stoppedAt"].forEach(k => { const sel = $(`[data-at="${at}"][data-f="${k}"]`, editorEl); if (sel) sel.dispatchEvent(new Event("input", { bubbles: true })); });
    }
  });
  // color studio: the any-color wheel and the code box
  editorEl.addEventListener("input", e => {
    const el = e.target; if (!el.dataset) return;
    if (el.dataset.scK) { const o = objAt(el.dataset.at); if (!o) return; setK(o, el.dataset.scK, el.value.toLowerCase()); refreshBar();
      const box = el.closest(".sc"); if (box) { const hx = box.querySelector("[data-sc-hex]"); if (hx) hx.value = el.value.toUpperCase();
        box.querySelectorAll(".sc-preview, .sc-parts, .admin-contrast").forEach(x => x.remove()); const t = document.createElement("div"); t.innerHTML = studioHtml(o, el.dataset.at);
        const pk = box.querySelector(".sc-picker"); ["sc-preview", "sc-parts"].forEach(cl => { const n = t.querySelector("." + cl); if (n) box.insertBefore(n, pk); }); const ct = t.querySelector(".admin-contrast"); if (ct) pk.after(ct); } }
    if (el.dataset.scHex) { let v = el.value.trim(); if (v && v[0] !== "#") v = "#" + v; if (/^#[0-9a-f]{6}$/i.test(v)) { const o = objAt(el.dataset.at); if (!o) return; setK(o, el.dataset.scHex, v.toLowerCase()); refreshBar();
      const box = el.closest(".sc"), w = box && box.querySelector("[data-sc-k]"); if (w) { w.value = v.toLowerCase(); w.dispatchEvent(new Event("input", { bubbles: true })); } } }
  });
  // seasons and events: a color shows its code and the readability check updates as it changes; a preset fills the colors
  editorEl.addEventListener("input", e => {
    const el = e.target; if (!el.matches || !el.matches('input[type="color"][data-f]')) return;
    el.removeAttribute("data-empty");
    const code = el.parentElement.querySelector("code"); if (code) code.textContent = el.value.toUpperCase();
    const box = $(`[data-contrast-at="${el.dataset.at}"]`, editorEl), obj = objAt(el.dataset.at);
    if (box && obj) box.innerHTML = contrastHtml(obj);
  });
  editorEl.addEventListener("change", e => {
    const el = e.target; if (!el.matches || !el.matches('select[data-f="preset"]') || !SEASON_PRESETS[el.value]) return;
    const obj = objAt(el.dataset.at); if (!obj) return;
    Object.assign(obj, SEASON_PRESETS[el.value]); obj.preset = ""; rerender();
  });
  // a section's "changed" count follows edits without redrawing the form
  const recountSect = sec => { if (!sec) return; let n = 0;
    $$(".admin-fields > .admin-field, .admin-fields > .admin-check", sec).forEach(fd => {
      if (fd.querySelector('[data-f="ownFontName"]')) return;
      const sel = fd.querySelector("select[data-f]"), col = fd.querySelector('input[type="color"][data-f]'), txt = fd.querySelector("textarea[data-f], input[type=text][data-f], input:not([type])[data-f]");
      if (fd.classList.contains("admin-image")) n += fd.querySelector(".admin-thumb img") ? 1 : 0;
      else if (fd.classList.contains("admin-font")) n += fd.querySelector(".admin-font-sample.is-empty") ? 0 : 1;
      else if (fd.classList.contains("admin-order")) n += fd.querySelector('[data-act="ordreset"]') ? 1 : 0;
      else if (fd.classList.contains("admin-check")) n += fd.querySelector("input:checked") ? 1 : 0;
      else if (col) n += col.hasAttribute("data-empty") ? 0 : 1;
      else if (sel) n += sel.value ? 1 : 0;
      else if (txt) n += txt.value.trim() ? 1 : 0; });
    const b = sec.querySelector(":scope > summary .admin-sect-badge"); if (b) b.outerHTML = sectBadge(n, b.dataset.word === "changed" ? "" : b.dataset.word); };
  ["input", "change"].forEach(t => editorEl.addEventListener(t, e => { const sec = e.target.closest && e.target.closest(".admin-sect"); if (sec) setTimeout(() => recountSect(sec), 0); }));
  editorEl.addEventListener("toggle", e => {
    const d = e.target; if (!d.matches || !d.matches(".admin-item, .admin-sect")) return;
    d.open ? openKeys.add(d.dataset.openKey) : openKeys.delete(d.dataset.openKey);
  }, true);
  const blank = L => cleanItem(L, L.fields.reduce((o, f) => { o[f.k] = f.type === "select" ? (f.values ? (typeof f.values === "function" ? f.values({}) : f.values)[0][0] : (typeof f.options === "function" ? f.options({}) : f.options)[0]) : ""; return o; }, {}));
  const focusFirst = key => requestAnimationFrame(() => {
    const d = $(`.admin-item[data-open-key="${key}"]`, editorEl) || $(`[data-at="${key}"][data-f]`, editorEl);
    const f = d && (d.matches("[data-f]") ? d : $("input:not([type=file]):not([type=checkbox]), select, textarea", d));
    if (f) { f.focus(); f.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
  const confirmTwice = (b, label) => {
    if (armed === b) { armed = null; return true; }
    armed = b; const was = b.textContent; b.textContent = label || "Click again to delete";
    setTimeout(() => { if (armed === b) { armed = null; b.textContent = was; } }, 3500);
    return false;
  };
  editorEl.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const L = byKey[active], act = b.dataset.act, at = b.dataset.at || "";
    const val = work[active];
    if (act.startsWith("ps-") || act.startsWith("ms-") || act.startsWith("bk-") || act.startsWith("dir-") || act.startsWith("mc-") || act.startsWith("hx-") || act.startsWith("rv-")) return;   // photo storage: handled below
    if (act.startsWith("tx-")) return;   // page text: handled below
    if (act.startsWith("rq-") || act.startsWith("apr-") || act.startsWith("og-")) return;   // event requests, approvals, organizations: handled below
    if (act.startsWith("sc-")) {
      const o = objAt(at); if (!o) return;
      if (act === "sc-look") { Object.assign(o, SEASON_PRESETS[b.dataset.look] || {}); refreshBar(); scPaint(at); }
      else if (act === "sc-open") { scOpen = scOpen === at + ":" + b.dataset.k ? "" : at + ":" + b.dataset.k; scPaint(at); }
      else if (act === "sc-close") { scOpen = ""; scPaint(at); }
      else if (act === "sc-set") scSet(at, b.dataset.k, b.dataset.v || "");
      else if (act === "sc-drop") { try { new window.EyeDropper().open().then(r => r && r.sRGBHex && scSet(at, b.dataset.k, r.sRGBHex.slice(0, 7).toLowerCase())).catch(() => {}); } catch (e) {} }
      else if (act === "sc-preview") {
        try { localStorage.setItem("csc-season-preview", JSON.stringify({ exp: Date.now() + 30 * 60e3, season: Object.assign(cleanItem(L, o), { onNow: true, off: false, scope: "" }) })); } catch (e) {}
        window.open("#home", "_blank", "noopener");
      }
      return;
    }
    if (act.startsWith("acc-")) { accessAction(act, b); return; }
    if (act.startsWith("pp-")) { peopleAction(act, b); return; }
    if (act === "pick") { const inp = document.getElementById(b.dataset.pick); if (inp) inp.click(); return; }
    if (act === "newterm") { prepareNewTerm(); return; }
    if (["del", "cdel", "imgclear"].includes(act) && !confirmTwice(b, act === "imgclear" ? "Click again to remove" : undefined)) return;
    let focusKey = null;
    if (act === "add" && !at) {
      const item = blank(L);
      if (L.key === "tigerTrace") { const max = Math.max(0, ...val.map(t => Number(t.issue) || 0)); item.issue = max + 1; const d = new Date(); item.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
      if (["posts", "found", "writings"].includes(L.key)) item.date = new Date().toISOString().slice(0, 10);
      if (L.key === "writings") item.author = "UST Central Student Council";
      if (L.key === "officers") item.directory = { coordinators: [], committees: [] };
      const i = L.addTop ? 0 : val.length;
      val.splice(i, 0, item);
      openKeys = new Set(); focusKey = `${active}:${i}`; openKeys.add(focusKey);
    } else if (act === "list-clear") {
      if (!L.clearAll || !isFullNow() || !confirmTwice(b, "Click again to remove all")) return;
      work[L.key] = []; rerender(); setStatus(`Removed every entry from ${L.label}. Save to publish it, or Discard to undo.`, "ok");
    } else if (act === "add") {
      const gi = +at.slice(1); val[gi].items.push(blank(L));
      focusKey = `${active}:${gi}:${val[gi].items.length - 1}`; openKeys.add(focusKey);
    } else if (act === "gadd") {
      val.push({ group: "", items: [] }); focusKey = `g${val.length - 1}`;
    } else if (act === "cadd" || act === "cdel") {
      const obj = objAt(at), list = getK(obj, b.dataset.f) || [];
      if (act === "cadd") list.push({ name: "", members: [] }); else list.splice(+b.dataset.ci, 1);
      setK(obj, b.dataset.f, list);
    } else if (act === "ordup" || act === "orddown" || act === "ordreset") {
      const obj = objAt(at), L0 = byKey[active], f0 = L0 && L0.fields.find(x => x.k === b.dataset.f);
      if (act === "ordreset") setK(obj, b.dataset.f, []);
      else if (f0) { const list = orderOf(f0.items || [], getK(obj, b.dataset.f)), i = +b.dataset.oi, j = act === "ordup" ? i - 1 : i + 1;
        if (j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; setK(obj, b.dataset.f, list); } }
    } else if (act === "imgclear" || act === "colclear") {
      setK(objAt(at), b.dataset.f, "");
    } else if (["phleft", "phright", "phdel"].includes(act)) {
      const obj = objAt(at), list = getK(obj, b.dataset.f) || [], i = +b.dataset.gi;
      if (act === "phdel") list.splice(i, 1);
      if (act === "phleft" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
      if (act === "phright" && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
      setK(obj, b.dataset.f, list);
    } else {
      const { arr, i } = arrAt(at);
      if (act === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      if (act === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      if (act === "dup") { const c = clone(arr[i]); if (L.key === "writings") c.id = ""; arr.splice(i + 1, 0, c); }
      if (act === "del") arr.splice(i, 1);
      openKeys = new Set();
    }
    rerender();
    if (focusKey) focusFirst(focusKey);
  });
  tabsEl.addEventListener("click", e => {
    const ad = e.target.closest("[data-adm]");
    if (ad) { menuOpen(ad.dataset.adm === "open"); return; }
    const gb = e.target.closest("[data-adm-group]");
    if (gb && matchMedia("(min-width: 1100px)").matches) {   // computers: fold a group away
      const g = gb.dataset.admGroup, gr = gb.closest(".admin-tabgroup"), on = !gr.classList.toggle("is-shut");
      gb.setAttribute("aria-expanded", on ? "true" : "false");
      on ? shut.delete(g) : shut.add(g); ls.set("csc-adm-shut", [...shut]); return;
    }
    const b = e.target.closest("[data-tab]"); if (!b || !b.dataset.tab) return;
    menuOpen(false);
    active = b.dataset.tab; openKeys = new Set(); renderEditor();
    if (matchMedia("(max-width: 1099px)").matches) editorEl.scrollIntoView({ block: "start", behavior: "smooth" });
    else scrollTo({ top: Math.min(scrollY, $("#admin-app").getBoundingClientRect().top + scrollY - 90), behavior: "smooth" });
  });
  tabsEl.addEventListener("change", e => {
    if (e.target.id !== "admin-jump") return;
    active = e.target.value; openKeys = new Set(); renderEditor();
  });

  /* ================= people list: names, offices, positions ================= */
  // Kept private: in the artifact's own storage (owners and Editors only), or on this device.
  // Never in the public site file. Access itself is still decided by the hashed lists.
  const ROSTER_KEY = "csc-roster-v1";
  let roster = [], rosterReady = false, rosterMode = "none", rosterDoc = null, rosterSub = null;
  let ppQuery = "", ppFilter = "all", ppEditing = null, ppRemoving = null, ppAdding = false, ppOpen = new Set(), ppClosed = new Set();   // every office starts open, so every email shows
  const ORDER = (D.contact.offices || []).map(o => o.office).filter(o => /^Office of/.test(o));
  const personClean = p => ({ name: str(p && p.name, 160).trim(), email: str(p && p.email, 200).trim().toLowerCase(), office: str(p && p.office, 120).trim(), committee: str(p && p.committee, 160).trim(), position: str(p && p.position, 120).trim() });
  const setRoster = async list => {
    const out = [], seen = new Set();
    for (const raw of (Array.isArray(list) ? list : [])) {
      const p = personClean(raw); if (!EMAIL.test(p.email) || seen.has(p.email)) continue;
      seen.add(p.email); p.h = await sha256(p.email); out.push(p);
    }
    // the office emails are public already (CSC Directory), so name them automatically
    for (const off of (D.contact.offices || [])) for (const l of (off.lines || [])) {
      const email = String(l.email || "").toLowerCase();
      if (!EMAIL.test(email) || seen.has(email)) continue;
      seen.add(email);
      out.push({ name: off.office + (l.label && l.label !== "Main" ? ` · ${l.label}` : ""), email, office: "Office accounts", committee: "CSC office emails", position: l.label && l.label !== "Main" ? l.label : "Main office email", h: await sha256(email), auto: true });
    }
    roster = out; rosterReady = true; refreshPeople();
  };
  // the list may be stored compactly: shared office/committee/position names, then rows
  // known typos from the 2026 member sheet, corrected whenever the list loads
  const EMAIL_FIX = { "moises.domingo@ust.edu.pj": "moises.domingo@ust.edu.ph", "marcuswilliam.delavega@ust.edu": "marcuswilliam.delavega@ust.edu.ph" };
  const fixPeople = list => list.map(p => (p && EMAIL_FIX[String(p.email || "").toLowerCase()] ? Object.assign({}, p, { email: EMAIL_FIX[String(p.email).toLowerCase()] }) : p));
  const unpack = d => fixPeople(unpackRaw(d));
  const unpackRaw = d => {
    if (Array.isArray(d.people)) return d.people;
    const k = d.packed; if (!k || !Array.isArray(k.rows)) return [];
    const pick = (arr, i) => (Array.isArray(arr) && arr[i] !== undefined ? arr[i] : "");
    return k.rows.map(r => Array.isArray(r) ? { name: r[0], email: r[1], office: pick(k.offices, r[2]), committee: pick(k.committees, r[3]), position: pick(k.positions, r[4]) } : null).filter(Boolean);
  };
  const refreshPeople = () => { const el = $("#pp-body"); if (el) el.innerHTML = peopleHtml(); };
  const saveRoster = async () => {
    const people = roster.filter(p => !p.auto).map(({ h, auto, ...p }) => p);
    if (rosterMode === "live" && rosterDoc) { await rosterDoc.set({ people, updatedAt: Date.now() }); return true; }
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify({ people, savedAt: Date.now() })); rosterMode = "local"; return true; } catch (err) { return false; }
  };
  const ensureRoster = () => {
    if (rosterSub || rosterMode !== "none") return;
    if (mode === "live" && db) {
      try { rosterDoc = db.doc("data/roster"); } catch (err) { rosterDoc = null; }
      if (rosterDoc) {
        rosterMode = "live";
        rosterSub = rosterDoc.onSnapshot(snap => { setRoster(snap.exists ? unpack(snap.data() || {}) : []); },
          () => { rosterMode = "none"; rosterSub = null; loadLocalRoster(); });
        return;
      }
    }
    loadLocalRoster();
  };
  const loadLocalRoster = () => {
    let r = null; try { r = JSON.parse(localStorage.getItem(ROSTER_KEY) || "null"); } catch (err) {}
    rosterMode = "local"; setRoster(r && Array.isArray(r.people) ? r.people : []);
  };
  const levelOf = (v, h) => v.owners.includes(h) ? "owners" : v.admins.includes(h) ? "admins" : v.marketing.includes(h) ? "marketing" : v.comms.includes(h) ? "comms" : v.office.includes(h) ? "office" : v.members.includes(h) ? "members" : "";
  const LEVEL_TXT = { "": "No access", ...ROLE_TXT };
  const setLevel = (v, h, level) => {
    ACC_KEYS.filter(k => !["promo", "eb", "mkdir", "commsdir"].includes(k)).forEach(k => { v[k] = (v[k] || []).filter(x => x !== h); });
    if (level === "members") v.members.push(h);
    if (STAFF_KEYS.includes(level)) { v[level].push(h); v.members.push(h); }
    if (level === "office") v.office.push(h);
    if (level === "owners") v.owners.push(h);
  };
  // several kinds of access at once: exactly the ones turned on
  const setRoles = (v, h, roles, ust) => {
    ACC_KEYS.forEach(k => { v[k] = (v[k] || []).filter(x => x !== h); });
    roles = [...new Set([...roles, ...(roles.includes("mkdir") ? ["marketing"] : []), ...(roles.includes("commsdir") ? ["comms"] : [])])];
    roles.forEach(k => { if (v[k] && !v[k].includes(h)) v[k].push(h); });
    if (ust !== false && roles.some(k => STAFF_KEYS.includes(k) || ["promo", "eb", "mkdir", "commsdir"].includes(k)) && !v.members.includes(h)) v.members.push(h);
  };
  const peopleHtml = () => {
    if (!rosterReady) return `<p class="note">Loading the list…</p>`;
    const v = work.access, q = ppQuery.trim().toLowerCase();
    const known = new Set(roster.map(p => p.h));
    const unnamed = [...new Set(ACC_KEYS.flatMap(k => v[k]))].filter(h => !known.has(h)).length;
    const rows = roster.map(p => ({ ...p, level: levelOf(v, p.h) }))
      .filter(p => ppFilter === "all" || (ppFilter === "none" ? !p.level : p.level === ppFilter))
      .filter(p => !q || [p.name, p.email, p.office, p.committee, p.position].join(" ").toLowerCase().includes(q));
    const offices = [...new Set(rows.map(p => p.office || "Other"))].sort((x, y) => { const ix = ORDER.indexOf(x), iy = ORDER.indexOf(y); return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || x.localeCompare(y); });
    const rank = p => ({ "Office leadership": 0 }[p] ?? 1);
    const posRank = s => /president|secretary|treasurer|auditor|officer|chief/i.test(s) && !/coordinator|director|staff/i.test(s) ? 0 : /coordinator/i.test(s) ? 1 : /director/i.test(s) ? 2 : 3;
    const offOpts = (cur) => [...new Set([...ORDER, "Office accounts", ...roster.map(p => p.office)].filter(Boolean))].map(o => `<option${o === cur ? " selected" : ""}>${esc(o)}</option>`).join("");
    const lvlOpts = cur => ["", "members", "admins", "marketing", "comms", "office", ...(isOwnerNow() || cur === "owners" ? ["owners"] : [])].map(k => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(LEVEL_TXT[k])}</option>`).join("");
    const form = (p, isNew) => `
      <div class="pp-form" data-pp-form="${isNew ? "new" : esc(p.email)}">
        <div class="admin-fields">
          <div class="admin-field"><label for="ppf-name">Name</label><input id="ppf-name" type="text" value="${esc(p.name)}"></div>
          <div class="admin-field"><label for="ppf-email">Email</label><input id="ppf-email" type="email" value="${esc(p.email)}" spellcheck="false"></div>
          <div class="admin-field"><label for="ppf-office">Office</label><select id="ppf-office">${offOpts(p.office || ORDER[0])}</select></div>
          <div class="admin-field"><label for="ppf-committee">Committee or group</label><input id="ppf-committee" type="text" list="ppf-committees" value="${esc(p.committee)}" placeholder="Office leadership">
            <datalist id="ppf-committees">${[...new Set(roster.map(x => x.committee).filter(Boolean))].sort().map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
          <div class="admin-field"><label for="ppf-position">Position</label><input id="ppf-position" type="text" list="ppf-positions" value="${esc(p.position)}" placeholder="Staff">
            <datalist id="ppf-positions"><option value="Staff"><option value="Director"><option value="Coordinator"></datalist></div>
          <fieldset class="admin-field is-wide acc-roles pp-roles"><legend>Access <small>(turn on one or more; all off = no access)</small></legend>
            ${(cur => ACC_OPTS.filter(o => o.k !== "owners" || isOwnerNow() || cur.includes("owners")).map(o => `<label class="admin-check acc-role"><input type="checkbox" name="ppf-role" value="${o.k}"${cur.includes(o.k) ? " checked" : ""}> <span><strong>${o.t}</strong><small>${o.d}</small></span></label>`).join(""))(isNew ? ["members"] : rolesOf(v, p.h))}
          </fieldset>
        </div>
        <p class="admin-err" id="ppf-err" hidden></p>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-primary btn-sm" data-act="pp-save" data-email="${isNew ? "" : esc(p.email)}">${isNew ? "Add person" : "Save changes"}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="pp-cancel">Cancel</button>
          ${isNew ? "" : `<button type="button" class="admin-mini admin-danger" data-act="pp-delete" data-email="${esc(p.email)}">Delete from list</button>`}
        </div>
      </div>`;
    const row = p => {
      if (ppEditing === p.email) return `<li class="pp-row is-editing">${form(p, false)}</li>`;
      const all = rolesOf(v, p.h).filter(k => !(k === "members" && rolesOf(v, p.h).some(x => STAFF_KEYS.includes(x) || x === "owners")));
      const badge = all.length ? all.map(k => `<span class="pp-badge pp-${k}">${esc(ROLE_TXT[k])}</span>`).join("") : `<span class="pp-badge pp-none">${esc(LEVEL_TXT[""])}</span>`;
      const actions = ppRemoving === p.email
        ? `<span class="pp-confirm">Remove all access?</span><button type="button" class="btn btn-sm acc-yes" data-act="pp-remove-yes" data-email="${esc(p.email)}">Yes, remove</button><button type="button" class="btn btn-ghost btn-sm" data-act="pp-cancel">Cancel</button>`
        : `<button type="button" class="admin-mini" data-act="pp-edit" data-email="${esc(p.email)}">${p.level ? "Edit access" : "Give access"}</button>${p.level ? `<button type="button" class="admin-mini admin-danger" data-act="pp-remove" data-email="${esc(p.email)}">Remove</button>` : ""}`;
      return `<li class="pp-row${p.level ? "" : " no-access"}">
        <div class="pp-who"><strong>${esc(p.name || p.email)}</strong><span>${esc(p.position || "Member")}</span><small>${esc(p.email)}</small></div>
        <div class="pp-right">${badge}<span class="pp-actions">${actions}</span></div></li>`;
    };
    const body = offices.map(o => {
      const inOffice = rows.filter(p => (p.office || "Other") === o);
      const groups = [...new Set(inOffice.map(p => p.committee || "Office leadership"))].sort((x, y) => rank(x) - rank(y) || x.localeCompare(y));
      const open = q || ppFilter !== "all" || !ppClosed.has(o) || inOffice.some(p => p.email === ppEditing || p.email === ppRemoving);
      return `<details class="pp-office" data-office="${esc(o)}"${open ? " open" : ""}>
        <summary><strong>${esc(o)}</strong><span class="pp-count">${inOffice.length}</span></summary>
        ${groups.map(g => `<h4 class="pp-group">${esc(g)}</h4><ul class="pp-list">${inOffice.filter(p => (p.committee || "Office leadership") === g).sort((x, y) => posRank(x.position) - posRank(y.position) || x.name.localeCompare(y.name)).map(row).join("")}</ul>`).join("")}
      </details>`;
    }).join("");
    return `
      ${ppAdding ? `<div class="pp-addbox"><h4>Add a person</h4>${form({ name: "", email: "", office: ORDER[0], committee: "", position: "Staff" }, true)}</div>` : ""}
      <div class="pp-filters">
        <div class="admin-field"><label for="pp-search">Search</label><input id="pp-search" type="search" value="${esc(ppQuery)}" placeholder="Name, email, office or committee" data-pp-search></div>
        <div class="admin-field"><label for="pp-filter">Show</label><select id="pp-filter" data-pp-filter>
          ${[["all", "Everyone"], ["members", "CSC members"], ["admins", "Admin access"], ["marketing", "Marketing access"], ["comms", "Communications access"], ["mkdir", "Marketing Director"], ["commsdir", "Communications Director"], ["office", "Office accounts"], ["owners", "Owners"], ["none", "No access"]].map(([k, t]) => `<option value="${k}"${k === ppFilter ? " selected" : ""}>${t}</option>`).join("")}</select></div>
      </div>
      ${roster.length ? `<div class="pp-toggles"><button type="button" class="admin-mini" data-act="pp-open-all">Show all offices</button><button type="button" class="admin-mini" data-act="pp-close-all">Collapse all</button></div>` : ""}
      <p class="note pp-summary">${roster.length} in the list${rows.length !== roster.length ? `, ${rows.length} shown` : ""}.${unnamed ? ` ${unnamed} account${unnamed === 1 ? " has" : "s have"} access but no name here yet: import the directory, or check an email above.` : ""}</p>
      ${roster.length ? (body || '<p class="admin-empty">No one matches.</p>') : `<p class="admin-empty">No names yet. Import the council directory (CSV), or add people one by one.</p>`}`;
  };
  // CSV: either the council directory sheet (tabs saved as CSV) or name,email,office,committee,position
  const parseCSV = text => {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.map(r => r.map(x => x.trim()));
  };
  const tc = s => String(s || "").toLowerCase().replace(/\s+/g, " ").trim().replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The|To|For|In|On)\b/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase()).replace(/\bCsc\b/g, "CSC");
  const fromSheet = rows => {
    const out = []; let office = "", group = "Office leadership", col = null;
    rows.forEach(cells => {
      const up = cells.map(c => c.toUpperCase()), filled = cells.filter(Boolean);
      if (up.includes("UST EMAIL")) { col = {}; ["LAST NAME", "FIRST NAME", "MIDDLE INITIAL", "UST EMAIL", "POSITION"].forEach(k => { col[k] = up.indexOf(k); }); return; }
      if (filled.length === 1) {
        const t = filled[0];
        if (/^OFFICE OF /i.test(t)) { office = tc(t.replace(/[^A-Za-z\s-]/g, "")).replace(/Chief-Of-Staff/i, "Chief-of-Staff"); group = "Office leadership"; }
        else if (t === t.toUpperCase() && !/PLEASE|DIRECTORY/.test(t)) group = /^(OFFICER-IN-CHARGE|COORDINATORS?|EXECUTIVE BOARD)$/.test(t) ? "Office leadership" : tc(t);
        return;
      }
      if (!col) return;
      const g = k => (col[k] >= 0 ? cells[col[k]] || "" : "");
      const email = g("UST EMAIL").toLowerCase(); if (!email.includes("@")) return;
      const nmC = s => (s === s.toUpperCase() ? tc(s) : s.trim());
      const mi = g("MIDDLE INITIAL").replace(/\./g, "").trim();
      const name = [nmC(g("FIRST NAME")), mi ? mi[0].toUpperCase() + "." : "", nmC(g("LAST NAME"))].filter(Boolean).join(" ").replace(/\s+/g, " ");
      const pos = tc(g("POSITION").replace(/^(executive board|eb)\s*-\s*/i, "")) || "Member";
      out.push({ name, email, office, committee: group, position: pos === "Pro" ? "Public Relations Officer" : pos });
    });
    return out;
  };
  const fromSimple = rows => {
    const head = rows[0].map(h => h.toLowerCase());
    const ix = k => head.findIndex(h => h.includes(k));
    const c = { name: ix("name"), email: ix("email"), office: ix("office"), committee: ix("committee"), position: ix("position") };
    if (c.email < 0) return [];
    return rows.slice(1).map(r => ({ name: r[c.name] || "", email: (r[c.email] || "").toLowerCase(), office: r[c.office] || "", committee: r[c.committee] || "", position: r[c.position] || "" })).filter(p => p.email.includes("@"));
  };
  const peopleAction = async (act, b) => {
    const v = work.access, email = b.dataset.email || "";
    const p = roster.find(x => x.email === email);
    const say2 = (m, t) => { const s = $(".pp-summary"); if (s) { s.textContent = m; s.className = "note pp-summary tone-" + (t || "ok"); } };
    const keepOpen = () => { $$(".pp-office").forEach(d => { d.open ? ppClosed.delete(d.dataset.office) : ppClosed.add(d.dataset.office); }); };
    keepOpen();
    if (act === "pp-addopen") { ppAdding = true; ppEditing = null; refreshPeople(); $("#ppf-name") && $("#ppf-name").focus(); return; }
    if (act === "pp-cancel") { ppAdding = false; ppEditing = null; ppRemoving = null; refreshPeople(); return; }
    if (act === "pp-open-all" || act === "pp-close-all") {
      $$(".pp-office").forEach(d => { d.open = act === "pp-open-all"; act === "pp-open-all" ? ppClosed.delete(d.dataset.office) : ppClosed.add(d.dataset.office); });
      return;
    }
    if (act === "pp-edit") { ppEditing = email; ppAdding = false; ppRemoving = null; refreshPeople(); const f = $('input[name="ppf-role"]'); if (f) f.focus(); return; }
    if (act === "pp-remove") { ppRemoving = email; ppEditing = null; refreshPeople(); const y = $(`[data-act="pp-remove-yes"][data-email="${CSS.escape(email)}"]`); if (y) { y.focus({ preventScroll: true }); y.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
    if (act === "pp-export") {
      const lines = [["Name", "Email", "Office", "Committee", "Position", "Access"], ...roster.map(x => [x.name, x.email, x.office, x.committee, x.position, rolesOf(v, x.h).map(k => ROLE_TXT[k]).join(" + ") || LEVEL_TXT[""]])];
      const csv = lines.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      if (X()) X().download("csc-members-access.csv", csv, "text/csv"); return;
    }
    const guardOwner = (h, newLevel) => {
      const me = getAdmin();
      if ((v.owners.includes(h) || newLevel === "owners") && !isOwnerNow() && !(v.owners.includes(h) && newLevel === "owners")) return "Only an owner can add or remove owners.";
      if (v.owners.includes(h) && newLevel !== "owners") {
        if (me && !me.preview && roster.some(x => x.h === h && x.email === me.email)) return "You can't take away your own owner access while you're signed in with it.";
        if (v.owners.length <= 1) return "This is the only owner. Add another owner first.";
      }
      return "";
    };
    const finish = async (msg) => {
      const savedA = await saveKeys(["access"], { quiet: true });
      const savedR = await saveRoster().catch(() => false);
      ppAdding = false; ppEditing = null; ppRemoving = null;
      rerender();
      say2(msg + (savedA && savedR ? (mode === "live" ? " Saved and live." : " Saved.") : " Not saved: see the message at the top."), savedA && savedR ? "ok" : "warn");
    };
    if (act === "pp-remove-yes" && p) {
      const why = guardOwner(p.h, ""); if (why) { ppRemoving = null; refreshPeople(); say2(why, "warn"); return; }
      setRoles(v, p.h, []); await finish(`Removed access for ${p.name || p.email}.`); return;
    }
    if (act === "pp-delete" && p) {
      if (!confirmTwice(b, "Click again to delete from the list")) return;
      const why = guardOwner(p.h, ""); if (why) { say2(why, "warn"); return; }
      setRoles(v, p.h, []); roster = roster.filter(x => x !== p); await finish(`Deleted ${p.name || p.email} from the list and removed their access.`); return;
    }
    if (act === "pp-save") {
      const f = { name: $("#ppf-name").value, email: $("#ppf-email").value, office: $("#ppf-office").value, committee: $("#ppf-committee").value || "Office leadership", position: $("#ppf-position").value || "Staff" };
      const roles = $$('input[name="ppf-role"]:checked').map(x => x.value), err = $("#ppf-err");
      const level = roles.includes("owners") ? "owners" : roles[0] || "";
      const bad = m => { err.textContent = m; err.hidden = false; };
      const n = personClean(f);
      if (!n.name) return bad("Type the person's name.");
      if (!EMAIL.test(n.email)) return bad("Type a valid email address.");
      const ust = n.email.endsWith("@" + ((D.members.auth || {}).allowedDomain || "ust.edu.ph"));
      if (roles.some(k => k !== "office" && k !== "owners") && !ust) return bad("CSC member, Admin, Marketing, Communications and Executive Board access need a UST email. Choose “Office account” for other emails.");
      const other = roster.find(x => x.email === n.email && x !== p);
      if (other) return bad(`${n.email} is already in the list (${other.name}).`);
      n.h = await sha256(n.email);
      if (p) {
        const why = guardOwner(p.h, p.h === n.h ? level : ""); if (why) return bad(why);
        if (p.h !== n.h) setLevel(v, p.h, "");
        Object.assign(p, n); delete p.auto;
      } else roster.push(n);
      setRoles(v, n.h, roles, ust);
      await finish(`${n.name}: ${roles.length ? roles.map(k => ROLE_TXT[k]).join(", ") : LEVEL_TXT[""]}.`);
    }
  };
  // import file
  editorEl.addEventListener("change", async e => {
    const inp = e.target.closest("input[data-upload=roster]"); if (!inp || !inp.files.length) return;
    try {
      const text = await inp.files[0].text(); const rows = parseCSV(text).filter(r => r.some(Boolean));
      let list = rows.some(r => r.map(c => c.toUpperCase()).includes("UST EMAIL")) ? fromSheet(rows) : fromSimple(rows);
      if (!list.length) { setStatus("That file has no email addresses I can read. Use the directory sheet saved as CSV, or columns Name, Email, Office, Committee, Position.", "warn"); return; }
      const byEmail = new Map(roster.map(x => [x.email, x]));
      let added = 0, updated = 0;
      for (const raw of list) {
        const n = personClean(raw); if (!EMAIL.test(n.email)) continue;
        const cur = byEmail.get(n.email);
        if (cur) { ["name", "office", "committee", "position"].forEach(k => { if (n[k]) cur[k] = n[k]; }); updated++; }
        else { n.h = await sha256(n.email); roster.push(n); byEmail.set(n.email, n); added++; }
      }
      const ok = await saveRoster().catch(() => false);
      refreshPeople();
      setStatus(`Imported the directory: ${added} added, ${updated} updated. ${ok ? "" : "It couldn't be saved here. "}Importing names doesn't change anyone's access.`, ok ? "ok" : "warn");
    } catch (err) { setStatus("That file couldn't be read. Save the sheet as CSV and try again.", "warn"); }
    finally { inp.value = ""; }
  });
  editorEl.addEventListener("input", e => {
    if (e.target.matches("[data-pp-search]")) { ppQuery = e.target.value; const pos = e.target.selectionStart; refreshPeople(); const s = $("#pp-search"); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (err) {} } }
  });
  editorEl.addEventListener("change", e => { if (e.target.matches("[data-pp-filter]")) { ppFilter = e.target.value; refreshPeople(); } });
  editorEl.addEventListener("toggle", e => { const d = e.target; if (d.matches && d.matches(".pp-office")) { d.open ? ppClosed.delete(d.dataset.office) : ppClosed.add(d.dataset.office); } }, true);

  /* ================= members access ================= */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
  const accSay = (msg, tone) => { const r = $("#acc-result"); if (r) { r.textContent = msg; r.className = "acc-result tone-" + (tone || "ok"); } };
  const accessAction = async (act, b) => {
    const v = work.access, domain = ((D.members.auth || {}).allowedDomain || "ust.edu.ph").toLowerCase();
    const picked = $$('input[name="acc-role"]:checked').map(x => x.value);
    accPick = new Set(picked);
    const role = picked[0];
    const roleTxt = list => list.map(k => ROLE_TXT[k]).join(", ").replace(/, ([^,]*)$/, " and $1");
    const one = async raw => {
      const email = String(raw || "").trim().toLowerCase();
      if (!EMAIL.test(email)) return { email, err: "isn't a valid email address" };
      const h = await sha256(email), ust = email.endsWith("@" + domain);
      return { email, h, ust };
    };
    // gives every picked access; keeps whatever else they already have
    const give = r => {
      if (!picked.length) return "Turn on at least one access to give";
      const ustOnly = picked.filter(k => k !== "office" && k !== "owners");
      if (ustOnly.length && !r.ust) return `${r.email} isn't a UST account, so only “Office account” works for it`;
      if (picked.includes("owners") && !isOwnerNow()) return "Only an owner can make someone an owner";
      const fresh = picked.filter(k => !v[k].includes(r.h));
      if (!fresh.length) return `${r.email} already has ${roleTxt(picked)} access`;
      fresh.forEach(k => v[k].push(r.h));
      if (picked.includes("mkdir") && !v.marketing.includes(r.h)) v.marketing.push(r.h);
      if (picked.includes("commsdir") && !v.comms.includes(r.h)) v.comms.push(r.h);
      if ((picked.some(k => STAFF_KEYS.includes(k)) || picked.some(k => ["promo", "eb", "mkdir", "commsdir"].includes(k))) && r.ust && !v.members.includes(r.h)) v.members.push(r.h);
      return "";
    };
    const commit = async (msg, email) => {
      const saved = await saveKeys(["access"], { quiet: true });
      rerender();
      if (email && $("#acc-email")) $("#acc-email").value = email;
      refreshPeople();
      if (saved) accSay(msg + (mode === "live" ? " Saved and live for everyone." : " Saved in this browser (download the page to publish it)."), "ok");
      else accSay(msg + " It isn't saved yet: see the message at the top, then press Save.", "warn");
    };
    if (act === "acc-cancel") { accSay("Nothing was removed.", "ok"); return; }
    if (act === "acc-bulk") {
      const lines = $("#acc-many").value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      if (!lines.length) { accSay("Paste at least one email address.", "warn"); return; }
      let added = 0; const skipped = [];
      for (const l of lines) { const r = await one(l); if (r.err) { skipped.push(`“${r.email}” ${r.err}`); continue; } const why = give(r); if (why) skipped.push(why); else added++; }
      if (!picked.length) { accSay("Turn on at least one access to give.", "warn"); return; }
      if (added) await commit(`Gave ${roleTxt(picked)} access to ${added} ${added === 1 ? "person" : "people"}.${skipped.length ? " Skipped: " + skipped.join("; ") + "." : ""}`);
      else accSay(`Nobody was added. ${skipped.join("; ")}.`, "warn");
      return;
    }
    const r = await one($("#acc-email").value);
    if (r.err) { accSay(`That ${r.err}.`, "warn"); $("#acc-email").focus(); return; }
    if (act === "acc-check") {
      const live = (() => { const L = byKey.access; const cur = L.fromData(); return rolesOf(cur, r.h); })();
      const now = rolesOf(v, r.h);
      const hub = now.length ? (now.includes("members") || now.some(k => STAFF_KEYS.includes(k)) ? (r.ust ? true : false) : true) : (r.ust && !v.members.length);
      accSay(now.length
        ? `${r.email}: ${now.map(k => ROLE_TXT[k]).join(", ")}.${hub ? " Can open the Members Hub." : ""}${JSON.stringify(live) !== JSON.stringify(now) ? " (Includes unsaved changes.)" : ""}`
        : `${r.email} has no access.`, "ok");
      return;
    }
    if (act === "acc-add") {
      const why = give(r);
      if (why) { accSay(why + ".", "warn"); return; }
      await commit(`${r.email} now has ${roleTxt(rolesOf(v, r.h))} access.`, r.email);
      return;
    }
    if (act === "acc-remove" || act === "acc-remove-yes") {
      const had = rolesOf(v, r.h);
      if (!had.length) { accSay(`${r.email} has no access to remove.`, "warn"); return; }
      const me = getAdmin();
      if (had.includes("owners") && !isOwnerNow()) { accSay("Only an owner can remove an owner.", "warn"); return; }
      if (had.includes("owners") && me && me.email === r.email) { accSay("You can't remove your own owner access while you're signed in with it. Ask another owner.", "warn"); return; }
      if (had.includes("owners") && v.owners.length <= 1) { accSay("This is the only owner. Add another owner first, so someone can still manage access.", "warn"); return; }
      if (act === "acc-remove") {   // ask first, in plain view
        const box = $("#acc-result");
        box.className = "acc-result acc-confirm";
        const some = had.filter(k => picked.includes(k) && !(k === "members" && had.some(x => STAFF_KEYS.includes(x) && !picked.includes(x))));
        box.innerHTML = `<span><strong>${esc(r.email)}</strong> has: ${esc(roleTxt(had))}.</span>
          <span class="acc-confirm-btns">${some.length && some.length < had.length ? `<button type="button" class="btn btn-sm acc-yes" data-act="acc-remove-some">Remove only ${esc(roleTxt(some))}</button>` : ""}
          <button type="button" class="btn btn-sm ${some.length && some.length < had.length ? "btn-ghost admin-danger" : "acc-yes"}" data-act="acc-remove-yes">Remove all access</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="acc-cancel">Cancel</button></span>`;
        (box.querySelector(".acc-yes") || box.querySelector("button")).focus({ preventScroll: true });
        box.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    if (act === "acc-remove-some") {
      const had = rolesOf(v, r.h);
      const some = had.filter(k => picked.includes(k) && !(k === "members" && had.some(x => STAFF_KEYS.includes(x) && !picked.includes(x))));
      if (some.includes("owners") && !isOwnerNow()) { accSay("Only an owner can remove an owner.", "warn"); return; }
      if (some.includes("owners") && v.owners.length <= 1) { accSay("This is the only owner. Add another owner first, so someone can still manage access.", "warn"); return; }
      some.forEach(k => { v[k] = v[k].filter(x => x !== r.h); });
      await commit(`Removed ${roleTxt(some)} from ${r.email}. They keep: ${roleTxt(rolesOf(v, r.h)) || "nothing"}.`, r.email);
      return;
    }
    if (act === "acc-remove-yes") {
      const had = rolesOf(v, r.h);
      if (!had.length) { accSay(`${r.email} has no access to remove.`, "warn"); return; }
      ACC_KEYS.forEach(k => { v[k] = v[k].filter(x => x !== r.h); });
      await commit(`Removed ${r.email} (was: ${had.map(k => ROLE_TXT[k]).join(", ")}). They're signed out the next time they open the site.`, r.email);
    }
  };

  /* ================= photos ================= */
  // Resize in the browser first: portraits 4:5, covers up to 1600px wide.
  const resize = (file, shape) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      let sx = 0, sy = 0, w = im.naturalWidth, h = im.naturalHeight;
      if (shape === "portrait") {
        const target = 4 / 5;
        if (w / h > target) { const nw = h * target; sx = (w - nw) / 2; w = nw; } else { const nh = w / target; sy = (h - nh) * 0.12; h = nh; }
      }
      const live = !!assets, db = live && dbPhotos();
      // database photos (free plan) are sized to last for years: about 60-90 KB portraits,
      // 150-250 KB wide photos and 300-450 KB flyers (big enough to read the small print)
      const max = shape === "logo" ? 256 : shape === "art" ? 640 : shape === "portrait" ? (db ? 720 : live ? 900 : 600) : shape === "flyer" ? (db ? 1800 : live ? 2000 : 1300) : (db ? 1400 : live ? 1600 : 1100);
      const s = Math.min(1, max / Math.max(w, h));
      const c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
      const ctx = c.getContext("2d"); if (shape !== "logo" && shape !== "art") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(im, sx, sy, w, h, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      if (shape === "logo" || shape === "art") { c.toBlob(b => b ? resolve(b) : reject(new Error("encode")), "image/png"); return; }
      c.toBlob(b => b ? resolve(b) : reject(new Error("encode")), "image/jpeg", db ? (shape === "flyer" ? 0.8 : 0.78) : live ? 0.85 : 0.78);
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("read")); };
    im.src = url;
  });
  const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  // onP(0…1): shrinking the photo is the first 30%, uploading the rest
  const storePhoto = async (file, shape, onP = () => {}) => {
    if (!/^image\//.test(file.type || "")) throw Object.assign(new Error("type"), { code: "type" });
    if (file.size > PHOTO_MAX_MB * 1048576) throw Object.assign(new Error("big"), { code: "too_large", size: file.size });
    onP(.08);
    const blob = await resize(file, shape);
    onP(.3);
    if (assets) {
      let real = false;
      const slow = setInterval(() => { if (!real) onP(null); }, 250);   // creep forward while waiting
      let r;
      try { r = await assets.upload(blob, { type: blob.type || "image/jpeg", onProgress: f => { real = true; onP(.3 + .7 * Math.max(0, Math.min(1, f))); } }); }
      finally { clearInterval(slow); }
      onP(1);
      if (r && r.url) return r.url;            // Firebase Storage
      if (r && r.id) return "/_blob/" + r.id;  // the preview copy
      // no photo storage here: keep a smaller copy inside the content
      const keep = assets; assets = null;
      try { return toDataUrl(await resize(file, shape)); } finally { assets = keep; }
    }
    return toDataUrl(blob);
  };
  const photoError = err => {
    const code = err && err.code;
    return code === "type" ? "That file isn't a photo. Use a JPG or PNG."
      : code === "quota_or_state" ? "The site's photo storage is full. Remove photos that are no longer used, then try again."
      : code === "too_large" ? `That photo is ${err.size ? mb(err.size) + " MB" : "too large"}. Use one under ${PHOTO_MAX_MB} MB.`
      : code === "rate_limited" ? "Too many uploads at once. Wait a moment, then try again."
      : code === "unavailable" ? "The upload is taking too long. Check your internet connection, then try again."
      : code === "permission_denied" ? "The site didn't accept the photo. Log out and sign in again. If it keeps happening, check that the newest database rules are published in Firebase."
      : "That photo couldn't be added. Try another file.";
  };
  // the council's own font: checked in the browser, then kept in the database (or with the content in the preview copy)
  const FONT_MAX = 700 * 1024;
  const paintFontSample = () => editorEl.querySelectorAll("[data-font-sample]").forEach(el => {
    const u = el.dataset.fontSample; if (!u || !window.CSC_OWN_FONT) return;
    window.CSC_OWN_FONT(u).then(ok => { if (ok) el.classList.add("is-own"); });
  });
  new MutationObserver(() => { if (editorEl.querySelector("[data-font-sample]:not(.is-own)")) paintFontSample(); }).observe(editorEl, { childList: true, subtree: true });
  editorEl.addEventListener("change", async e => {
    const inp = e.target.closest('input[type=file][data-upload="font"]'); if (!inp || !inp.files.length) return;
    const key = active, at = inp.dataset.at, k = inp.dataset.f, file = inp.files[0];
    const ext = (/\.(woff2|woff|ttf|otf)$/i.exec(file.name || "") || [])[1];
    if (!ext) { setStatus("That file isn't a font. Use a WOFF2, WOFF, TTF or OTF file.", "warn"); return; }
    if (file.size > FONT_MAX) { setStatus(`That font is ${mb(file.size)} MB. Use one under 700 KB, like the WOFF2 version of the same font.`, "warn"); return; }
    busy++; refreshBar();
    try {
      const raw = await toDataUrl(file), data = "data:font/" + ext.toLowerCase() + ";base64," + String(raw).split(",")[1];
      const ff = new FontFace("CSC Font Check", `url(${data})`); await ff.load();   // a broken file stops here
      const F = window.CSC_FIRE;
      const u = mode === "live" && F && F.fonts ? await F.fonts.upload(data) : data;
      if (key === active) { const o = objAt(at); setK(o, k, u); if (!getK(o, "ownFontName")) setK(o, "ownFontName", file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 60)); }
      setStatus("Font added. Choose Our own font for headings or text above, then save.", "ok");
    } catch (err) { setStatus(err && err.code === "permission_denied" ? "Only owners and Admin can upload a font, and the database rules must be published first." : "That font file couldn't be read. Try the WOFF2 or TTF version of the font.", "warn"); }
    finally { busy--; setTimeout(() => { if (key === active) rerender(); else refreshBar(); }, 200); }
  });
  editorEl.addEventListener("change", async e => {
    const inp = e.target.closest('input[type=file][data-upload="image"], input[type=file][data-upload="gallery"]'); if (!inp || !inp.files.length) return;
    const key = active, at = inp.dataset.at, k = inp.dataset.f;
    let capNote = "", files = [...inp.files];
    if (inp.dataset.upload === "gallery") {
      const big = files.filter(f => f.size > PHOTO_MAX_MB * 1048576);
      if (big.length && big.length < files.length) { files = files.filter(f => !big.includes(f)); capNote = `${big.length} photo${big.length === 1 ? " was" : "s were"} over ${PHOTO_MAX_MB} MB and left out.`; }
    }
    busy++; refreshBar();
    const host = inp.closest(".admin-field") || inp.parentElement;
    const prog = uploadProgress(host);
    try {
      if (inp.dataset.upload === "image") {
        const u = await storePhoto(files[0], inp.dataset.shape, f => prog.set(0, 1, f));
        if (key === active) setK(objAt(at), k, u);
      } else {
        const obj = objAt(at), list = getK(obj, k) || [];
        if (files.length > GALLERY_MAX - list.length) capNote = (capNote ? capNote + " " : "") + `Only ${GALLERY_MAX} extra photos fit (5 with the main photo), so ${Math.max(0, GALLERY_MAX - list.length)} of the ${files.length} were added.`;
        const todo = files.slice(0, Math.max(0, GALLERY_MAX - list.length));
        for (let i = 0; i < todo.length; i++) {
          list.push(await storePhoto(todo[i], "cover", f => prog.set(i, todo.length, f)));
          setK(obj, k, list);   // keep each finished photo even if a later one fails
        }
      }
      prog.done();
      if (capNote) setStatus(capNote + " Save to keep them.", "warn");
      else setStatus(assets ? "Photo added. Save to publish it." : "Photo added. Save to keep it.", "ok");
    } catch (err) { prog.fail(); setStatus(photoError(err), "warn"); }
    finally { busy--; setTimeout(() => { if (key === active) rerender(); else refreshBar(); }, 450); }
  });
  // the bar under a photo field while photos are added
  const uploadProgress = host => {
    host.querySelectorAll(".admin-upload").forEach(n => n.remove());
    host.querySelectorAll("button").forEach(b => { b.disabled = true; });
    const el = document.createElement("div");
    el.className = "admin-upload";
    el.setAttribute("role", "progressbar"); el.setAttribute("aria-valuemin", "0"); el.setAttribute("aria-valuemax", "100");
    el.innerHTML = '<div class="au-top"><span class="au-label">Preparing photo…</span><span class="au-pct">0%</span></div><div class="au-track"><i></i></div>';
    host.appendChild(el);
    let shown = 0, lastI = 0, lastN = 1, lastF = 0;
    const paint = (pct, label) => {
      shown = Math.max(shown, Math.min(100, pct));
      const r = Math.round(shown);
      el.querySelector("i").style.width = r + "%";
      el.querySelector(".au-pct").textContent = r + "%";
      el.querySelector(".au-label").textContent = label;
      el.setAttribute("aria-valuenow", String(r)); el.setAttribute("aria-valuetext", `${label} ${r}%`);
      const flash = statusEl.querySelector(".admin-flash"); if (flash) flash.textContent = `${label} ${r}%`;
    };
    const label = (i, n, f) => (f < .3 ? "Preparing" : "Uploading") + (n > 1 ? ` photo ${i + 1} of ${n}…` : " photo…");
    setStatus("Adding photo…", "ok");
    return {
      set(i, n, f) {
        if (f === null) f = Math.min(lastF + (.95 - lastF) * .08, .95);   // no real progress: ease toward the end
        lastI = i; lastN = n; lastF = f;
        paint(((i + f) / n) * 100, label(i, n, f));
      },
      done() { paint(100, lastN > 1 ? `Added ${lastN} photos.` : "Photo added."); el.classList.add("is-done"); },
      fail() { el.classList.add("is-failed"); el.querySelector(".au-label").textContent = "Couldn't add the photo."; }
    };
  };

  /* ================= new term ================= */
  const prepareNewTerm = () => {
    const term = $("#nt-term").value.trim(), motto = $("#nt-motto").value.trim(), err = $("#nt-err");
    err.hidden = true;
    if (!term) { err.textContent = "Type the new academic year first."; err.hidden = false; $("#nt-term").focus(); return; }
    if (term === work.site.term) { err.textContent = "That's the current academic year. Type the new one."; err.hidden = false; $("#nt-term").focus(); return; }
    const pick = p => ({ role: (p.role || "") + (p.oic ? " (Officer-in-Charge" + (p.oicOther && p.otherRole ? `; also ${p.otherRole}` : "") + ")" : ""), name: p.name || "" });
    if ($("#nt-archive").checked) {
      const gpLine = g => { const st = ["Planned", "Ongoing", "Done", "Not pursued"].includes(g.status) ? g.status : "Planned";
        return [st === "Ongoing" && g.progress !== "" && g.progress != null && isFinite(Number(g.progress)) ? `Ongoing ${Math.round(Number(g.progress))}%` : st, String(g.pillar || "").replace(/\|/g, "/"), String(g.title || "").replace(/\|/g, "/")].join(" | "); };
      const entry = { term: work.site.term, motto: work.site.motto || "", adviser: work.adviser.filter(p => !p.hidden).map(pick), officers: work.officers.filter(p => !p.hidden).map(pick), centralBoard: work.centralBoard.filter(p => !p.hidden).map(pick),
        gpoaItems: (work.gpoaPlan || []).filter(g => g && g.title).map(gpLine) };
      work.pastCouncils = [entry, ...work.pastCouncils.filter(c => c.term !== entry.term)];
    }
    const TBA = "To be announced";
    if ($("#nt-clear").checked) {
      work.officers.forEach(o => { o.name = TBA; o.photo = ""; });
      work.centralBoard.forEach(o => { o.name = TBA; o.photo = ""; });
      work.site.councilPhoto = ""; work.site.councilPhotoAlt = "";
    }
    if ($("#nt-dir").checked) work.officers.forEach(o => {
      o.directory = o.directory || { coordinators: [], committees: [] };
      o.directory.coordinators = [];
      (o.directory.committees || []).forEach(c => { c.members = []; });
    });
    if ($("#nt-adviser").checked) work.adviser.forEach(a => { a.name = TBA; a.photo = ""; });
    if ($("#nt-gpoa").checked && work.gpoaPlan) work.gpoaPlan = [];
    work.site.term = term;
    if (motto) { work.site.motto = motto; work.site.tagline = motto; work.site.pillars = []; work.site.paragraphs = []; }
    rerender();
    setStatus(`New term ${term} is ready to review. Check Executive Board, Central Board, Adviser and GPOA progress, then press ${mode === "live" ? "Save and publish" : "Save"}. Nothing is live yet.`, "ok");
    statusEl.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  /* ================= checking before saving ================= */
  const problems = (L, val) => {
    const out = [];
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (L.kind === "access" || L.kind === "texts" || L.kind === "requests" || L.kind === "orgs" || L.kind === "approvals" || L.kind === "backup" || L.kind === "endorse" || L.kind === "mine" || L.kind === "history") return out;   // checked as each address is added; page text is cleaned instead
    const check = (it, at) => L.fields.forEach(f => {
      const v = getK(it, f.k);
      const empty = v === undefined || v === null || (Array.isArray(v) ? !v.length : String(v).trim() === "");
      if (f.req && empty) out.push({ at, f: f.k, msg: `${f.label} is required.` });
      else if (f.maxWords && wordsIn(v) > f.maxWords) out.push({ at, f: f.k, msg: `${f.label} is ${wordsIn(v)} words. Keep it to ${f.maxWords} so the card stays easy to read; put the rest in the full story.` });
      else if (f.type === "url" && !okUrl(String(v || "").trim())) out.push({ at, f: f.k, msg: "Use a full link starting with https://, or a page like #faqs." });
      else if (f.type === "image" && !okImg(String(v || "").trim())) out.push({ at, f: f.k, msg: "Use a photo link starting with https://, or upload a photo." });
      else if (f.type === "month" && v && !/^\d{4}-\d{2}$/.test(v)) out.push({ at, f: f.k, msg: "Pick a month." });
      else if (f.type === "date" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) out.push({ at, f: f.k, msg: "Pick a date." });
      else if ((f.type === "email" || f.k === "main") && v && !EMAIL_RE.test(String(v).trim())) out.push({ at, f: f.k, msg: "That doesn't look like an email address." });
      else if (f.k === "docs" && Array.isArray(v) && v.some(x => !/^https:\/\/\S+$/i.test(String(x).trim()))) out.push({ at, f: f.k, msg: "Each line needs a full link starting with https://." });
      else if (f.type === "links" && Array.isArray(v) && v.some(x => !/^https:\/\/\S+$/i.test(x.url) && !/^#[a-z0-9-]+(\/[\w-]+)?$/i.test(x.url))) out.push({ at, f: f.k, msg: "Each line needs a full link starting with https://, or a page on the site like #updates. Write it as Label | link." });
      else if (f.type === "links" && Array.isArray(v) && v.length > 8) out.push({ at, f: f.k, msg: "Up to 8 links." });
      else if (f.k === "docs" && Array.isArray(v) && v.length > 4) out.push({ at, f: f.k, msg: "Up to 4 documentation links." });
      else if (f.type === "emails" && Array.isArray(v) && v.some(x => !EMAIL_RE.test(x.email))) out.push({ at, f: f.k, msg: "One of these isn't an email. Write each line as Label: email." });
      else if (f.type === "contacts" && Array.isArray(v) && v.some(x => x.email && !EMAIL_RE.test(x.email))) out.push({ at, f: f.k, msg: "Check the emails: write each line as Name | Position | email." });
      else if ((f.k === "video" || f.k === "ctaUrl" || f.k === "grievanceForm" || f.k === "lostFoundForm" || f.k === "redtagForm") && v && !/^https:\/\/\S+$/i.test(String(v).trim())) out.push({ at, f: f.k, msg: "Paste a full link starting with https://." });
    });
    if (L.kind === "object") check(val, "o");
    else if (L.kind === "list") val.forEach((it, i) => check(it, `${i}`));
    else val.forEach((g, gi) => {
      if (!String(g.group || "").trim()) out.push({ at: `g${gi}`, f: "group", msg: "Give the group a name." });
      g.items.forEach((it, i) => check(it, `${gi}.${i}`));
    });
    if (L.key === "posts") val.forEach((it, i) => {
      if (it.endDate && !it.date) out.push({ at: `${i}`, f: "date", msg: "Pick the first day too." });
      else if (it.endDate && it.date && it.endDate < it.date) out.push({ at: `${i}`, f: "endDate", msg: "The last day can't be before the first day." });
    });
    if (L.key === "tigerTrace") {
      const seen = {};
      val.forEach((t, i) => { if (t.month) { if (seen[t.month] !== undefined) out.push({ at: `${i}`, f: "month", msg: "Another issue already uses this month. Tiger Trace is one issue per month." }); seen[t.month] = i; } });
    }
    if (L.key === "writings" || L.key === "calls") {
      const seen = {};
      val.forEach((w, i) => {
        if (!w.id) w.id = slugify(w.title);
        else if (w.id !== slugify(w.id)) out.push({ at: `${i}`, f: "id", msg: "Use only small letters, numbers and dashes, like ningning-statement." });
        if (w.id && seen[w.id] !== undefined) out.push({ at: `${i}`, f: "id", msg: "Another piece already uses this web address." });
        seen[w.id] = i;
      });
    }
    return out;
  };
  const showProblems = (L, list) => {
    active = L.key;
    openKeys = new Set(list.filter(p => p.at !== "o" && p.at[0] !== "g").map(p => {
      const parts = p.at.split(".");
      return parts.length === 2 ? `${L.key}:${parts[0]}:${parts[1]}` : `${L.key}:${parts[0]}`;
    }));
    renderEditor();
    list.forEach(p => {
      const el = $(`[data-at="${p.at}"][data-f="${p.f}"]:not([type=file])`, editorEl); if (!el) return;
      el.setAttribute("aria-invalid", "true");
      const lb = el.closest("details.admin-linkbox"); if (lb) lb.open = true;
      const err = document.getElementById(el.id + "-e"); if (err) { err.textContent = p.msg; err.hidden = false; }
    });
    const first = list[0], el = first && $(`[data-at="${first.at}"][data-f="${first.f}"]:not([type=file])`, editorEl);
    if (el) { el.focus(); el.scrollIntoView({ block: "center" }); }
    setStatus(`Check ${list.length === 1 ? "1 field" : list.length + " fields"} in ${L.label} before saving.`, "warn");
  };

  /* ================= event requests from local student councils ================= */
  let reqs = null, reqBusy = false, reqMsg = "", lscCount = null;
  const REQ = () => window.CSC_FIRE && window.CSC_FIRE.requests && !(window.claude && typeof window.claude.use === "function") ? window.CSC_FIRE.requests : null;
  const lscEmails = () => [...new Set((D.lscDirectory || []).map(c => String((c && c.email) || "").trim().toLowerCase()).filter(e => /@ust\.edu\.ph$/.test(e)))].sort();
  // the sign-in list for councils follows the Council Directory
  const syncLsc = async () => {
    const R = REQ(); if (!R || !isFullNow()) return;
    const want = lscEmails(), names = {};
    (D.lscDirectory || []).forEach(c => { const e = String((c && c.email) || "").trim().toLowerCase(); if (want.includes(e)) names[e] = c.name; });
    try {
      const have = await R.lscList(), hadNames = R.lscNames ? await R.lscNames().catch(() => ({})) : {};
      const same = JSON.stringify((have || []).slice().sort()) === JSON.stringify(want) && JSON.stringify(Object.entries(hadNames).sort()) === JSON.stringify(Object.entries(names).sort());
      if (!same) await R.setLscList(want, names);
      lscCount = want.length;
    }
    catch (err) { lscCount = null; }
  };
  let lscSynced = false;
  document.addEventListener("click", () => { if (!lscSynced && isFullNow() && REQ()) { lscSynced = true; syncLsc(); } }, true);
  const loadReqs = async () => {
    const R = REQ(); if (!R || reqBusy) return;
    reqBusy = true; reqMsg = "";
    try { reqs = await R.all(); syncLsc().then(() => { if (active === "promoRequests" || active === "approvals") rerender(); }); }
    catch (err) { reqs = reqs || []; reqMsg = err && err.code === "permission_denied" ? "The site didn't accept your sign-in for reading requests. Publish the newest Firebase rules, then sign out and in again." : "Requests couldn't load. Check your connection and try again."; }
    finally { reqBusy = false; if (active === "promoRequests" || active === "approvals") rerender(); else refreshBar(); }
  };
  const reqDate = t => t ? new Date(t).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "";
  const requestsHtml = embedded => {
    if (!REQ()) return '<div class="admin-object"><p>Event requests work on the site\'s own address, ustcsc.com.</p></div>';
    if (!reqs) { loadReqs(); return '<div class="admin-object"><p>Loading requests…</p></div>'; }
    const pending = reqs.filter(r => r.status === "pending").sort((a, b) => (isFullNow() ? (b.endorsedBy ? 1 : 0) - (a.endorsedBy ? 1 : 0) : 0) || (a.at || 0) - (b.at || 0));
    const done = reqs.filter(r => r.status !== "pending").sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0)).slice(0, 30);
    const card = r => `
      <div class="admin-object rq-card">
        ${r.image ? `<img class="rq-art" src="${esc(imgSrc(r.image))}" data-fsimg="${esc(r.image)}" alt="${esc(r.imageAlt || r.title)}">` : ""}
        <div class="rq-body">
          <h3>${esc(r.title)}</h3>
          <p class="rq-meta">${r.org ? `Student organization: <strong>${esc(r.org)}</strong>${r.orgContact ? ` (${esc(r.orgContact)})` : ""} · referred by ${esc(r.submittedBy || "")}` : `${esc(r.council || "")} · ${esc(r.submittedBy || "")}`} · sent ${esc(reqDate(r.at))}</p>
          ${r.proofUrl && /^https:\/\//i.test(r.proofUrl) ? `<p class="rq-proof"><strong>Official post:</strong> <a href="${esc(r.proofUrl)}" target="_blank" rel="noopener">${esc(r.proofUrl.replace(/^https:\/\/(www\.)?/i, "").slice(0, 60))} ↗</a><br><small>Open it to check that the event is real before approving.</small></p>`
            : `<p class="rq-proof is-none"><strong>Official post:</strong> none given. Ask ${r.org ? "the organization" : "the council"} for it before approving.</p>`}
          ${r.endorsedBy ? `<p class="rq-endorse"><span class="pr-badge is-ok">Endorsed</span> by ${esc(r.endorsedBy)}${r.endorsedAt ? " · " + esc(reqDate(r.endorsedAt)) : ""}${r.endorseNote ? `<br><span class="muted">“${esc(r.endorseNote)}”</span>` : ""}</p>` : isFullNow() ? `<p class="rq-endorse muted">Not endorsed yet by Marketing.</p>` : ""}
          ${r.when ? `<p><strong>When:</strong> ${esc(r.when)}</p>` : ""}
          ${r.text ? `<p>${esc(r.text)}</p>` : ""}
          ${r.link && r.link !== r.proofUrl ? `<p><strong>Button:</strong> ${esc(r.ctaLabel || "Register")} → <a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.link)}</a></p>` : r.link ? `<p><strong>Button:</strong> ${esc(r.ctaLabel || "Learn more")}, opens the official post</p>` : ""}
          <p><strong>Show until:</strong> ${esc(r.showUntil || "")}</p>
          <label class="rq-spot"><input type="checkbox" id="rq-spot-${esc(r.id)}"${r.spotlight ? " checked" : ""}> Feature in the Events spotlight${r.spotlight ? ' <span class="pr-badge is-pending">Requested</span>' : ""}</label>
          ${isFullNow() ? "" : "<!--"}<div class="admin-field is-wide"><label for="rq-note-${esc(r.id)}">Note to the sender if you decline</label>
            <input type="text" id="rq-note-${esc(r.id)}" maxlength="300" placeholder="Like Please send a 4:5 pubmat."></div>${isFullNow() ? "" : "-->"}
          ${!isFullNow() ? (r.endorsedBy ? `<p class="note">Sent to the PRO and the PRO coordinators for the final approval.</p>${r.endorsedBy === whoAmI() ? `<div class="admin-item-actions"><button type="button" class="admin-mini" data-act="rq-unendorse" data-id="${esc(r.id)}">Take back endorsement</button></div>` : ""}`
            : `<div class="admin-field is-wide"><label for="rq-enote-${esc(r.id)}">Note for the PRO (optional)</label>
            <input type="text" id="rq-enote-${esc(r.id)}" maxlength="300" placeholder="Like Checked the official post; good for the spotlight."></div>
            <div class="admin-item-actions"><button type="button" class="btn btn-primary btn-sm" data-act="rq-endorse" data-id="${esc(r.id)}">Endorse for approval</button></div>
            <p class="note">The PRO or a PRO coordinator gives the final approval.</p>`) : `<div class="admin-item-actions">
            <button type="button" class="btn btn-primary btn-sm" data-act="rq-approve" data-id="${esc(r.id)}">Approve and post</button>
            <button type="button" class="btn btn-ghost btn-sm apr-decline" data-act="rq-decline" data-id="${esc(r.id)}">Decline</button>
          </div>`}
        </div>
      </div>`;
    if (embedded) return (reqMsg ? `<p class="admin-empty">${esc(reqMsg)}</p>` : "") + (pending.length ? pending.map(card).join("") : '<p class="admin-empty">No event requests are waiting.</p>')
      + (lscCount != null ? `<p class="note apr-foot">${lscCount} council emails from the CSC Directory can sign in to send requests.</p>` : "");
    return `<div class="admin-object rq-top">
        <p>${pending.length ? `<strong>${pending.length} waiting for approval${(n => n ? `, ${n} endorsed` : "")(pending.filter(r => r.endorsedBy).length)}.</strong>` : "There are no requests waiting at the moment."}
          ${lscCount != null ? ` ${lscCount} council emails from the CSC Directory can sign in to send requests.` : ""}</p>
        <button type="button" class="admin-mini" data-act="rq-refresh"${reqBusy ? " disabled" : ""}>${reqBusy ? "Loading…" : "Refresh"}</button>
        ${reqMsg ? `<p class="note">${esc(reqMsg)}</p>` : ""}
      </div>
      ${pending.map(card).join("")}
      ${done.length ? `<h3 class="tx-h">Decided <span>(${done.length})</span></h3>
      <ul class="rq-done">${done.map(r => `<li><strong>${esc(r.title)}</strong> <span class="muted">${esc(r.org || r.council || "")} · ${r.status === "approved" ? "posted" : "declined"} ${esc(reqDate(r.decidedAt))}${r.decidedBy ? " by " + esc(r.decidedBy) : ""}</span>${r.status === "declined" && r.note ? `<br><span class="muted">Note: ${esc(r.note)}</span>` : ""}</li>`).join("")}</ul>` : ""}`;
  };
  const whoAmI = () => { const s = getAdmin(); return String((s && s.email && s.email !== "preview" && s.email) || (window.CSC_ACCESS && window.CSC_ACCESS.email) || "").toLowerCase(); };
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="rq-"]'); if (!b) return;
    const R = REQ(); if (!R) return;
    const act = b.dataset.act, r = (reqs || []).find(x => x.id === b.dataset.id);
    if (act === "rq-refresh") { reqs = null; rerender(); return; }
    if (r && !isFullNow() && (act === "rq-endorse" || act === "rq-unendorse")) {   // Promoted events: endorse only
      b.disabled = true;
      const note = act === "rq-endorse" ? ((document.getElementById("rq-enote-" + r.id) || {}).value || "").trim().slice(0, 300) : "";
      try {
        await R.decide(r.id, act === "rq-endorse" ? { endorsedBy: whoAmI(), endorsedAt: Date.now(), endorseNote: note } : { endorsedBy: "", endorsedAt: 0, endorseNote: "" });
        setStatus(act === "rq-endorse" ? `Endorsed “${r.title}”. The PRO or a PRO coordinator gives the final approval.` : `Took back your endorsement of “${r.title}”.`, "ok");
      } catch (err) { setStatus(err && err.code === "permission_denied" ? "The site didn't accept this. Publish the newest Firebase rules, then try again." : "Couldn't save it. Check your connection and try again.", "warn"); }
      reqs = null; rerender(); return;
    }
    if (!r || !isFullNow()) return;   // every approval happens in Approvals → Waiting for approval
    if (act === "rq-approve") {
      b.disabled = true; b.textContent = "Posting…";
      const item = { title: r.title, image: r.image, imageAlt: r.imageAlt || "", date: r.date || "", when: r.when || "", text: r.text || "", link: r.link || "", ctaLabel: r.ctaLabel || "", showUntil: r.showUntil || "", by: r.org ? "org" : (D.lscDirectory || []).some(c => c && c.name === r.council) ? r.council : "", org: r.org || "",
        spotlight: !!((document.getElementById("rq-spot-" + r.id) || {}).checked), postUrl: /^https:\/\//i.test(r.proofUrl || "") ? r.proofUrl : "" };
      const before = clone(work.promos || []);
      work.promos = [item, ...before];
      const ok = await saveKeys(["promos"], { quiet: true });
      if (!ok) { work.promos = before; setStatus("Couldn't post it. Check your connection and try again.", "warn"); rerender(); return; }
      try { await R.decide(r.id, { status: "approved", decidedAt: Date.now(), decidedBy: whoAmI() }); } catch (err) {}
      setStatus(ok === "sent" ? `Sent “${r.title}” to the PRO for final approval. It goes live once approved.` : `Posted “${r.title}” in Promoted events.`, "ok");
      reqs = null; rerender();
    }
    if (act === "rq-decline") {
      if (!confirmTwice(b, "Click again to decline")) return;
      const note = ((document.getElementById("rq-note-" + r.id) || {}).value || "").trim().slice(0, 300);
      b.disabled = true;
      try { await R.decide(r.id, { status: "declined", note, decidedAt: Date.now(), decidedBy: whoAmI() }); setStatus(`Declined “${r.title}”. The council sees it as not approved${note ? ", with your note" : ""}.`, "ok"); }
      catch (err) { setStatus("Couldn't decline it. Check your connection and try again.", "warn"); }
      reqs = null; rerender();
    }
  });


  /* ================= student organizations and email asks ================= */
  let ogList = null, ogAsks = null, ogBusy = false, ogMsg = "", ogEdit = "";
  const OGF = () => window.CSC_FIRE && window.CSC_FIRE.orgs && !(window.claude && typeof window.claude.use === "function") ? window.CSC_FIRE : null;
  const ayCur = () => String(((work.site || {}).term) || D.term || ((D.site || {}).term) || "").trim();
  const okMail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  // a registered organization also gets its entry in Councils & organizations → Student organizations (for its logo and page)
  const addToOrgDir = async names => {
    const list = clone(work.orgDir || []), have = new Set(list.map(o => String((o && o.name) || "").trim().toLowerCase()));
    const fresh = [...new Set(names.map(n => String(n).trim()).filter(n => n && !have.has(n.toLowerCase())))];
    if (!fresh.length) return true;
    const before = work.orgDir; work.orgDir = list.concat(fresh.map(name => ({ name })));
    const ok = await saveKeys(["orgDir"], { quiet: true }); if (ok !== true) work.orgDir = before; return ok === true;
  };
  const loadOg = async () => {
    const F = OGF(); if (!F || ogBusy) return;
    ogBusy = true; ogMsg = "";
    try { const [a, b] = await Promise.all([F.orgs.all(), F.emailAsks.all()]); ogList = a; ogAsks = b; }
    catch (err) { ogList = ogList || []; ogAsks = ogAsks || []; ogMsg = err && err.code === "permission_denied" ? "The site didn't accept your sign-in for this list. Publish the newest Firebase rules, then sign out and in again." : "The list couldn't load. Check your connection and try again."; }
    finally { ogBusy = false; if (active === "orgs" || active === "approvals") rerender(); else refreshBar(); }
  };
  const orgsHtml = asksOnly => {
    if (!OGF()) return '<div class="admin-object"><p>Organizations and email asks work on the site\'s own address, ustcsc.com.</p></div>';
    if (!ogList) { loadOg(); return '<div class="admin-object"><p>Loading…</p></div>'; }
    const full = isFullNow();
    const pend = (ogAsks || []).filter(a => a.status === "pending").sort((a, b) => (a.at || 0) - (b.at || 0));
    const done = (ogAsks || []).filter(a => a.status !== "pending").sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0)).slice(0, 20);
    const askCard = a => `
      <div class="admin-object rq-card og-ask">
        <div class="rq-body">
          <h3>${a.logo ? `<img class="og-ask-logo" src="${esc(imgSrc(a.logo))}" data-fsimg="${esc(a.logo)}" alt="">` : ""}${esc(a.name)} <span class="pr-badge is-pending">${a.kind === "logo" || a.kind === "dir" ? "Directory update" : a.kind === "lsc" ? "Council" : "Organization"}</span></h3>
          <p class="rq-meta">${a.kind === "logo" || a.kind === "dir" ? `${a.logo ? "New logo" : ""}${a.logo && a.proofUrl ? " and " : ""}${a.proofUrl ? "new page link" : ""} from <strong>${esc(a.email)}</strong>` : a.replaces ? `Change email: <strong>${esc(a.replaces)}</strong> → <strong>${esc(a.email)}</strong>` : `Register: <strong>${esc(a.email)}</strong>`} · sent ${esc(reqDate(a.at))}</p>
          ${a.logo && a.kind !== "logo" ? '<p class="note">Approving also puts this logo on the organization\'s events.</p>' : ""}
          ${a.kind === "lsc" && a.replaces ? (c => `<p><strong>Current email in the CSC Directory:</strong> ${c ? esc(c.email || "none") : "this council isn't listed"}${c && a.replaces && String(c.email || "").toLowerCase() !== a.replaces ? ' <span class="pr-badge is-no">Doesn\'t match the old email they typed</span>' : ""}</p>`)((work.lsc || []).find(x => x && x.name === a.name)) : ""}
          ${a.person ? `<p><strong>Sent by:</strong> ${esc(a.person)}, ${esc(a.position || "")} (signed in with ${esc(a.email)})</p>` : ""}
          ${a.proofUrl && /^https:\/\//i.test(a.proofUrl) ? `<p class="rq-proof"><strong>Official page:</strong> <a href="${esc(a.proofUrl)}" target="_blank" rel="noopener">${esc(a.proofUrl.replace(/^https:\/\/(www\.)?/i, "").slice(0, 60))} ↗</a><br><small>Check that it's a recognized organization for this academic year.</small></p>` : ""}
          ${a.kind === "lsc" && !a.replaces ? '<p class="note">Approving adds this as another sign-in email for the council. The CSC Directory doesn\'t change.</p>' : ""}
          ${a.kind === "lsc" && a.replaces && !full ? '<p class="note">Only Admin (the PRO and the PRO coordinators) can change a council\'s email, since it also changes the CSC Directory.</p>' : ""}
          ${!full ? '<p class="note">The PRO or a PRO coordinator approves this in Approvals → Waiting for approval.</p><!--' : ""}          <div class="admin-field is-wide"><label for="og-note-${esc(a.id)}">Note if you decline</label>
            <input type="text" id="og-note-${esc(a.id)}" maxlength="300" placeholder="${a.kind === "lsc" ? "Like Please send this from your council's UST email." : "Like Your organization isn't on this year's recognized list yet."}"></div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-primary btn-sm" data-act="og-approve" data-id="${esc(a.id)}"${a.kind === "lsc" && a.replaces && !full ? " disabled" : ""}>Approve</button>
            <button type="button" class="btn btn-ghost btn-sm apr-decline" data-act="og-decline" data-id="${esc(a.id)}">Decline</button>
          </div>${!full ? "-->" : ""}
        </div>
      </div>`;
    if (asksOnly) return pend.length ? pend.map(askCard).join("") : '<p class="admin-empty">No sign-in email asks are waiting.</p>';
    const all = (ogList || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.email).localeCompare(String(b.email)));
    const list = all.filter(o => (o.kind || "org") === "org"), extra = all.filter(o => o.kind === "lsc");
    const row = o => ogEdit === o.id ? `
        <li class="og-row is-edit">
          <input type="text" id="og-e-name" value="${esc(o.name)}" maxlength="120" aria-label="Organization name">
          <input type="email" id="og-e-email" value="${esc(o.email)}" maxlength="200" aria-label="Email">
          <input type="text" id="og-e-ay" value="${esc(o.ay || "")}" maxlength="20" aria-label="Academic year" placeholder="A.Y. 2026-2027">
          <span class="og-acts"><button type="button" class="btn btn-primary btn-sm" data-act="og-esave" data-id="${esc(o.id)}">Save</button>
          <button type="button" class="admin-mini" data-act="og-ecancel">Cancel</button></span></li>`
      : `<li class="og-row"><span class="og-name"><strong>${esc(o.kind === "lsc" ? lscName(o.name) : o.name)}</strong><span class="muted">${esc(o.email)} · ${ROLE_LABEL[roleOf(o)]}${o.ay ? " · " + esc(o.ay) : ""}</span></span>
          ${full ? `<span class="og-acts"><button type="button" class="admin-mini" data-act="og-edit" data-id="${esc(o.id)}">Edit</button>
          <button type="button" class="admin-mini admin-danger" data-act="og-del" data-id="${esc(o.id)}">Remove</button></span>` : ""}</li>`;
    return `<div class="admin-object rq-top">
        <p>${pend.length ? `<strong>${pend.length} email ${pend.length === 1 ? "ask" : "asks"} waiting.</strong>` : "There are no email asks waiting at the moment."}
          ${list.length} registered ${list.length === 1 ? "organization" : "organizations"}.</p>
        <button type="button" class="admin-mini" data-act="og-refresh"${ogBusy ? " disabled" : ""}>${ogBusy ? "Loading…" : "Refresh"}</button>
        ${ogMsg ? `<p class="note">${esc(ogMsg)}</p>` : ""}
      </div>
      ${pend.length ? `<h3 class="tx-h">Email asks <span>(${pend.length})</span></h3>` + pend.map(askCard).join("") : ""}
      <h3 class="tx-h">Registered organizations <span>(${list.length})</span></h3>
      ${!full ? '<p class="note">Only the PRO and the PRO coordinators (Admin) change this list. Send them the change, or ask the organization to send an email ask from Promote Your Event; it comes to Approvals → Waiting for approval.</p><!--' : ""}<div class="admin-object og-add">
        <h4 class="og-h">Add a sign-in email</h4>
        <p class="muted">An organization can have more than one email: add each officer's. A council signs in with its CSC Directory email; add officers' UST emails here so more than one person can send.</p>
        <div class="admin-fields">
          <div class="admin-field"><label for="og-kind">This email is for</label><select id="og-kind"><option value="org">A student organization</option><option value="lsc">A council's PRO (their own UST email, one per council)</option></select></div>
          <div class="admin-field" id="og-name-f"><label for="og-name">Organization's full name</label><input type="text" id="og-name" maxlength="120" placeholder="Like UST Architecture Society"></div>
          <div class="admin-field" id="og-lsc-f" hidden><label for="og-lsc">Council</label><select id="og-lsc">${(D.lscDirectory || []).filter(c => c && c.name).map(c => `<option>${esc(c.name)}</option>`).join("")}</select></div>
          <div class="admin-field" id="og-role-f"><label for="og-role">Whose email</label><select id="og-role"><option value="org">The organization's own email</option><option value="pro">The organization's PRO</option></select></div>
          <div class="admin-field"><label for="og-email">Sign-in email</label><input type="email" id="og-email" maxlength="200" placeholder="A Google account email"></div>
          <div class="admin-field"><label for="og-ay">Academic year</label><input type="text" id="og-ay" maxlength="20" value="${esc(ayCur())}"></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-act="og-add">Add</button>
        <details class="og-many"><summary>Add many at once</summary>
          <p class="muted">One per line: the organization's name, a bar, then its email. Add "| PRO" for the PRO's email. Like UST Debate Society | debsoc@gmail.com, and UST Debate Society | juan.pro@gmail.com | PRO</p>
          <textarea id="og-many" rows="6"></textarea>
          <button type="button" class="btn btn-primary btn-sm" data-act="og-addmany">Add all</button>
        </details>
        <p class="admin-err" id="og-err" hidden></p>
      </div>${!full ? "-->" : ""}
      ${list.length ? `<ul class="og-list">${list.map(row).join("")}</ul>` : '<p class="admin-empty">No organizations registered yet. Add them above, or approve their asks.</p>'}
      <h3 class="tx-h">Council PRO emails <span>(${extra.length})</span></h3>
      ${extra.length ? `<ul class="og-list">${extra.map(row).join("")}</ul>` : '<p class="admin-empty">None yet. Each council signs in with its email in Local Student Councils. If the council\'s PRO uses their own UST email instead, add it here: one per council.</p>'}
      ${list.length && full ? `<div class="admin-object og-reset"><p><strong>New term?</strong> Remove every organization's sign-in email, then add this term's recognized list. Removed organizations can ask to register again. Clear the Student organizations list too, in Councils &amp; organizations → Student organizations.</p>
        <button type="button" class="admin-mini admin-danger" data-act="og-clear">Remove all ${list.length} organizations</button></div>` : ""}
      ${done.length ? `<h3 class="tx-h">Decided asks <span>(${done.length})</span></h3>
      <ul class="rq-done">${done.map(a => `<li><strong>${esc(a.name)}</strong> <span class="muted">${esc(a.email)}${a.replaces ? " (replaces " + esc(a.replaces) + ")" : ""} · ${a.status === "approved" ? "approved" : "declined"} ${esc(reqDate(a.decidedAt))}${a.decidedBy ? " by " + esc(a.decidedBy) : ""}</span>${a.status === "declined" && a.note ? `<br><span class="muted">Note: ${esc(a.note)}</span>` : ""}
        <button type="button" class="admin-mini" data-act="og-forget" data-id="${esc(a.id)}">Clear</button></li>`).join("")}</ul>` : ""}`;
  };
  const ogErr = t => { const e = document.getElementById("og-err"); if (e) { e.textContent = t; e.hidden = !t; } if (t) setStatus(t, "warn"); };
  // whose email it is: an organization's own email, or its PRO's (a council's own email is the one in Local Student Councils)
  const ogRec = (name, ay, kind, role) => ({ name: String(name).trim().replace(/\s+/g, " ").slice(0, 120), ay: String(ay || "").trim().slice(0, 20), kind: kind === "lsc" ? "lsc" : "org",
    role: kind === "lsc" ? "pro" : role === "pro" ? "pro" : "org", addedAt: Date.now(), addedBy: whoAmI() });
  const roleOf = o => (o.kind || "org") === "lsc" ? "pro" : (o.role === "pro" ? "pro" : "org");
  const ROLE_LABEL = { org: "Organization's email", pro: "PRO's email" };
  const lscName = n => /council/i.test(n) ? n : n + " Student Council";
  document.addEventListener("change", e => { if (e.target && e.target.id === "og-kind") { const l = e.target.value === "lsc"; $("#og-name-f").hidden = l; $("#og-lsc-f").hidden = !l; const r = $("#og-role-f"); if (r) r.hidden = l; } });
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="og-"]'); if (!b) return;
    const F = OGF(); if (!F || !(isFullNow() || roleNow().promo)) return;
    const act = b.dataset.act, id = b.dataset.id || "";
    if (act !== "og-refresh" && act !== "og-ecancel" && !isFullNow()) return;   // changes and approvals: owners and Admin only
    const again = () => { ogList = null; ogAsks = null; rerender(); };
    try {
      if (act === "og-refresh") return again();
      if (act === "og-edit") { ogEdit = id; return rerender(); }
      if (act === "og-ecancel") { ogEdit = ""; return rerender(); }
      if (act === "og-add") {
        const kind = $("#og-kind").value, name = kind === "lsc" ? $("#og-lsc").value : $("#og-name").value.trim(), email = $("#og-email").value.trim().toLowerCase(), ay = $("#og-ay").value;
        const role = kind === "lsc" ? "pro" : (($("#og-role") || {}).value === "pro" ? "pro" : "org");
        if (!name) return ogErr(kind === "lsc" ? "Pick the council." : "Add the organization's name.");
        if (kind === "lsc" && !/@ust\.edu\.ph$/.test(email)) return ogErr("A council officer's email must be a UST email (@ust.edu.ph).");
        if (!okMail(email)) return ogErr("Check the email.");
        if ((ogList || []).some(o => o.id === email)) return ogErr(`${email} is already registered.`);
        // each council or organization: its own email and its PRO's, one of each
        { const same = (ogList || []).find(o => (o.kind || "org") === kind && roleOf(o) === role && String(o.name).trim().toLowerCase() === name.toLowerCase());
          if (same) return ogErr(`${name} already has ${kind === "lsc" ? "a PRO email" : role === "pro" ? "a PRO email" : "its own email"}: ${same.email}. Edit or remove that one to use a new email.`); }
        b.disabled = true; await F.orgs.set(email, ogRec(name, ay, kind, role));
        if (kind !== "lsc") await addToOrgDir([name]);
        setStatus(`Added ${email} for ${name}. It can sign in on Promote Your Event now.`, "ok"); return again();
      }
      if (act === "og-addmany") {
        const lines = $("#og-many").value.split(/\n/).map(l => l.trim()).filter(Boolean), bad = [], add = [];
        lines.forEach(l => { const m = l.split("|"); const n = (m[0] || "").trim(), em = (m[1] || "").trim().toLowerCase(), r = /pro/i.test(m[2] || "") ? "pro" : "org"; if (n && okMail(em)) add.push([n, em, r]); else bad.push(l); });
        if (bad.length) return ogErr(`Check ${bad.length === 1 ? "this line" : "these lines"}: ${bad.slice(0, 3).join("; ")}`);
        { const taken = new Set((ogList || []).filter(o => (o.kind || "org") === "org").map(o => String(o.name).trim().toLowerCase() + "|" + roleOf(o))), seen = new Set(), dup = [];
          add.forEach(([n, , r]) => { const k = n.toLowerCase() + "|" + r; if (taken.has(k) || seen.has(k)) dup.push(n + (r === "pro" ? " (PRO)" : "")); seen.add(k); });
          if (dup.length) return ogErr(`Each organization has one own email and one PRO email. Already listed: ${[...new Set(dup)].slice(0, 3).join("; ")}.`); }
        if (!add.length) return ogErr("Type at least one line.");
        b.disabled = true; const ay = ayCur();
        for (const [n, em, r] of add) await F.orgs.set(em, ogRec(n, ay, "org", r));
        await addToOrgDir(add.map(x => x[0]));
        setStatus(`Added ${add.length} ${add.length === 1 ? "organization" : "organizations"}.`, "ok"); return again();
      }
      if (act === "og-esave") {
        const o = (ogList || []).find(x => x.id === id); if (!o) return;
        const name = $("#og-e-name").value.trim(), email = $("#og-e-email").value.trim().toLowerCase(), ay = $("#og-e-ay").value;
        if (!name) return ogErr("Add the organization's name.");
        if (!okMail(email)) return ogErr("Check the email.");
        if (email !== o.id && (ogList || []).some(x => x.id === email)) return ogErr(`${email} is already registered.`);
        b.disabled = true;
        await F.orgs.set(email, Object.assign(ogRec(name, ay, o.kind, roleOf(o)), { addedAt: o.addedAt || Date.now(), addedBy: o.addedBy || whoAmI() }));
        if (email !== o.id) await F.orgs.remove(o.id);   // a new email: the old one stops working
        ogEdit = ""; setStatus(`Saved ${name}.`, "ok"); return again();
      }
      if (act === "og-del") {
        if (!confirmTwice(b, "Click again to remove")) return;
        await F.orgs.remove(id); setStatus("Removed. That email can't send events anymore.", "ok"); return again();
      }
      if (act === "og-clear") {
        if (!confirmTwice(b, "Click again to remove all")) return;
        b.disabled = true; for (const o of (ogList || []).filter(x => (x.kind || "org") === "org")) await F.orgs.remove(o.id);
        setStatus("Removed every registered organization. Add this year's list.", "ok"); return again();
      }
      if (act === "og-forget") { await F.emailAsks.remove(id); return again(); }
      const a = (ogAsks || []).find(x => x.id === id); if (!a) return;
      if (act === "og-decline") {
        if (!confirmTwice(b, "Click again to decline")) return;
        const note = ((document.getElementById("og-note-" + a.id) || {}).value || "").trim().slice(0, 300);
        await F.emailAsks.decide(a.id, { status: "declined", note, decidedAt: Date.now(), decidedBy: whoAmI() });
        setStatus(`Declined. ${a.email} sees it as not approved${note ? ", with your note" : ""}.`, "ok"); return again();
      }
      if (act === "og-approve") {
        b.disabled = true; b.textContent = "Approving…";
        // an organization's or council's logo: kept with its name, so it shows on its events
        const putLogo = async () => {
          if (!a.logo) return true;
          if (a.lscName || (a.kind === "logo" && (work.lsc || []).some(c => c && c.name === a.name) && !(work.orgDir || []).some(o => o && String(o.name).toLowerCase() === String(a.name).toLowerCase()))) {
            if (!isFullNow()) return false;
            const list = clone(work.lsc || []), i = list.findIndex(c => c && c.name === (a.lscName || a.name)); if (i < 0) return false;
            list[i] = Object.assign({}, list[i], { logo: a.logo }); const before = work.lsc; work.lsc = list;
            const ok = await saveKeys(["lsc"], { quiet: true }); if (!ok) work.lsc = before; return ok === true;
          }
          const list = clone(work.orgDir || []), i = list.findIndex(o => o && String(o.name).trim().toLowerCase() === String(a.name).trim().toLowerCase());
          const rec = Object.assign({}, i >= 0 ? list[i] : { name: a.name }, a.logo ? { logo: a.logo } : {}, a.proofUrl && !(i >= 0 && list[i].page) ? { page: a.proofUrl } : {});
          if (i >= 0) list[i] = rec; else list.push(rec);
          const before = work.orgDir; work.orgDir = list;
          const ok = await saveKeys(["orgDir"], { quiet: true }); if (!ok) work.orgDir = before; return ok === true;
        };
        // a directory update from the council or organization itself: logo and/or official page
        const putDir = async () => {
          const isLsc = (work.lsc || []).some(c => c && c.name === a.name) && !(work.orgDir || []).some(o => o && String(o.name).trim().toLowerCase() === String(a.name).trim().toLowerCase());
          if (isLsc) {
            if (!isFullNow()) return false;
            const list = clone(work.lsc || []), i = list.findIndex(c => c && c.name === a.name); if (i < 0) return false;
            list[i] = Object.assign({}, list[i], a.logo ? { logo: a.logo } : {}, a.proofUrl ? { facebook: a.proofUrl } : {}); const before = work.lsc; work.lsc = list;
            const ok = await saveKeys(["lsc"], { quiet: true }); if (!ok) work.lsc = before; return ok === true;
          }
          const list = clone(work.orgDir || []), i = list.findIndex(o => o && String(o.name).trim().toLowerCase() === String(a.name).trim().toLowerCase());
          const rec = Object.assign({}, i >= 0 ? list[i] : { name: a.name }, a.logo ? { logo: a.logo } : {}, a.proofUrl ? { page: a.proofUrl } : {});
          if (i >= 0) list[i] = rec; else list.push(rec);
          const before = work.orgDir; work.orgDir = list;
          const ok = await saveKeys(["orgDir"], { quiet: true }); if (!ok) work.orgDir = before; return ok === true;
        };
        if (a.kind === "logo" || a.kind === "dir") {
          const ok = await putDir();
          if (!ok) { b.disabled = false; b.textContent = "Approve"; return ogErr("Couldn't save the directory details. Check your connection and try again."); }
          await F.emailAsks.decide(a.id, { status: "approved", decidedAt: Date.now(), decidedBy: whoAmI() });
          setStatus(`${a.name}'s directory details are updated.`, "ok");
          return again();
        }
        if (a.kind === "org" && a.logo) await putLogo();
        if (a.kind === "lsc" && !a.replaces) {
          await F.orgs.set(a.email, ogRec(a.name, ayCur(), "lsc"));   // another email for the council; the directory stays
        } else if (a.kind === "lsc") {
          if (!isFullNow()) return;
          const list = clone(work.lsc || []), i = list.findIndex(c => c && c.name === a.name);
          if (i < 0) { b.disabled = false; b.textContent = "Approve"; return ogErr(`${a.name} isn't in Local Student Councils. Add it there first.`); }
          const before = work.lsc; list[i] = Object.assign({}, list[i], { email: a.email }); work.lsc = list;
          const ok = await saveKeys(["lsc"], { quiet: true });
          if (!ok) { work.lsc = before; b.disabled = false; b.textContent = "Approve"; return ogErr("Couldn't change the council's email. Check your connection and try again."); }
          await syncLsc();
        } else {
          const old = String(a.replaces || "").toLowerCase(), had = (ogList || []).find(o => o.id === old);
          await F.orgs.set(a.email, ogRec(a.name, (had && had.ay) || ayCur(), "org"));
          if (had) await F.orgs.remove(had.id);   // the old email stops working
        }
        await F.emailAsks.decide(a.id, { status: "approved", decidedAt: Date.now(), decidedBy: whoAmI() });
        setStatus(a.replaces ? `Changed ${a.name}'s email to ${a.email}.` : `Registered ${a.email} for ${a.name}. It can sign in now.`, "ok");
        return again();
      }
    } catch (err) {
      b.disabled = false;
      ogErr(err && err.code === "permission_denied" ? "The site didn't accept this. Publish the newest Firebase rules, then sign out and in again." : "That didn't go through. Check your connection and try again.");
    }
  });

  /* ================= page text ================= */
  let txKeys = [];
  const txFil = k => (window.CSC_FIL || {})[k];
  const textsHtml = v => {
    const en = (v && v.en) || {}, fil = (v && v.fil) || {};
    txKeys = [...new Set([...Object.keys(en), ...Object.keys(fil)])].sort((a, b) => a.localeCompare(b));
    const rows = txKeys.map((k, i) => `
      <div class="admin-object tx-row" data-i="${i}">
        <p class="tx-orig"><span>Original</span>${esc(k)}</p>
        <div class="admin-fields">
          <div class="admin-field"><label for="tx-en-${i}">English</label>
            <textarea id="tx-en-${i}" rows="2" data-tx="en" data-i="${i}" placeholder="${esc(k)}">${esc(en[k] || "")}</textarea>
            <small class="admin-hint">Empty = the original English.</small></div>
          <div class="admin-field"><label for="tx-fil-${i}">Filipino</label>
            <textarea id="tx-fil-${i}" rows="2" data-tx="fil" data-i="${i}" placeholder="${esc(txFil(k) || "Same as English")}">${esc(fil[k] || "")}</textarea>
            <small class="admin-hint">${txFil(k) ? "Empty = the built-in translation." : "Empty = shows in English."}</small></div>
        </div>
        <div class="admin-item-actions"><button type="button" class="admin-mini admin-danger" data-act="tx-del" data-i="${i}">Use the original</button></div>
      </div>`).join("");
    return `<div class="admin-object tx-card">
        <p>Turn on text editing, then click any text on the site to change its English and Filipino. Saving makes it live for everyone.</p>
        <button type="button" class="btn btn-primary btn-sm" data-act="tx-start">Edit text on the site</button>
        <p class="note">Posts, officers, FAQs and other content in Admin are changed in their own sections. On the page you can still give them a Filipino version.</p>
      </div>
      <h3 class="tx-h">Changed text <span>(${txKeys.length})</span></h3>
      ${txKeys.length > 5 ? `<label class="admin-find"><span class="sr-only">Find changed text</span><input type="search" id="tx-find" placeholder="Find text…" autocomplete="off"></label>` : ""}
      ${rows || '<p class="admin-empty">No text changed yet.</p>'}`;
  };
  document.addEventListener("input", e => {
    if (e.target.id === "tx-find") {
      const q = e.target.value.trim().toLowerCase();
      $$(".tx-row", editorEl).forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q) && !$$("textarea", r).some(t => t.value.toLowerCase().includes(q)); });
      return;
    }
    const t = e.target.closest && e.target.closest("[data-tx]"); if (!t || active !== "texts") return;
    const k = txKeys[Number(t.dataset.i)], lang = t.dataset.tx; if (k === undefined) return;
    const m = work.texts[lang] = work.texts[lang] || {};
    const val = t.value.trim().replace(/\s+/g, " ");
    if (val && val !== k) m[k] = val; else delete m[k];
    refreshBar();
  });
  document.addEventListener("click", e => {
    const b = e.target.closest('#admin-editor [data-act^="tx-"]'); if (!b) return;
    if (b.dataset.act === "tx-start") {
      if (window.CSC_TEXT_EDIT) window.CSC_TEXT_EDIT.start();
      return;
    }
    if (b.dataset.act === "tx-del") {
      const k = txKeys[Number(b.dataset.i)]; if (k === undefined) return;
      delete (work.texts.en || {})[k]; delete (work.texts.fil || {})[k];
      rerender(); setStatus("Back to the original. Save to publish it.", "ok");
    }
  });
  // used by the on-page editor (textedit.js): save one change to the page text for everyone
  window.CSC_TEXTS = {
    can: () => !!(window.CSC_ADMIN_FULL && window.CSC_ADMIN_FULL()) && canWrite !== false,
    get: () => clone(work.texts || { en: {}, fil: {} }),
    status: () => (flash && flash.msg) || "",
    save: async next => {
      if (saving || busy) return false;
      work.texts = cleanValue(byKey.texts, next);
      const ok = await saveKeys(["texts"]);
      return ok === true;
    }
  };


  /* ================= approvals =================
     Only owners and Admin (the PRO and the PRO coordinators) publish directly. Anything that Marketing,
     or Communications staff save is sent to data/site/approvals and goes live only when
     an owner or Admin approves it in Approvals → Waiting for approval. */
  const APR = () => window.CSC_FIRE && window.CSC_FIRE.approvals && !(window.claude && typeof window.claude.use === "function") ? window.CSC_FIRE.approvals : null;
  const needsApproval = () => mode === "live" && !isFullNow() && !!APR();
  const myEmail = () => { const s = getAdmin(); return String((s && s.email && s.email !== "preview" && s.email) || (window.CSC_ACCESS && window.CSC_ACCESS.email) || "").toLowerCase(); };
  let apprAll = null, apprBusy = false, apprMsg = "", apprMine = null;
  const itemName = it => String((it && (it.title || it.name || it.q || it.label || it.group || it.heading || it.text)) || "").replace(/\s+/g, " ").trim().slice(0, 90);
  const itemKey = it => JSON.stringify([itemName(it), (it && it.date) || ""]);
  const flatList = v => Array.isArray(v) ? (v.length && v[0] && Array.isArray(v[0].items) ? v.flatMap(g => (g.items || []).map(x => Object.assign({ _g: g.group || "" }, x))) : v) : null;
  // what changed between the live version and the one sent: added, edited, removed
  const diffSummary = (L, before, after) => {
    const out = [];
    const a = flatList(before), b = flatList(after);
    if (a && b) {
      const am = new Map(a.map(it => [itemKey(it), JSON.stringify(it)])), bk = new Set(b.map(itemKey));
      const gone = new Map(); a.forEach((it, i) => { if (!bk.has(itemKey(it))) gone.set(i, it); });
      b.forEach((it, i) => {
        const k = itemKey(it), nm = itemName(it) || "(untitled)";
        if (!am.has(k)) {
          // same spot as a removed item: a renamed or re-dated item, shown as one edit
          if (gone.has(i)) { const old = itemName(gone.get(i)) || "(untitled)"; gone.delete(i); out.push({ t: "Edited", s: old === nm ? nm : old + " → " + nm }); }
          else out.push({ t: "Added", s: nm });
        } else if (am.get(k) !== JSON.stringify(it)) out.push({ t: "Edited", s: nm });
      });
      gone.forEach(it => out.push({ t: "Removed", s: itemName(it) || "(untitled)" }));
      if (!out.length && JSON.stringify(a) !== JSON.stringify(b)) out.push({ t: "Edited", s: "the order of the list" });
    } else if (before && after && typeof after === "object") {
      const names = {}; (L.fields || []).forEach(f => { names[f.k] = f.label; });
      Object.keys(Object.assign({}, before, after)).forEach(k => { if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) out.push({ t: "Edited", s: names[k] || k }); });
    } else if (JSON.stringify(before) !== JSON.stringify(after)) out.push({ t: "Edited", s: L.label });
    return out.slice(0, 40);
  };
  // put a sent change on top of the live version: items keep any other approved edits made since
  const mergeChange = (before, sent, now) => {
    if (JSON.stringify(now) === JSON.stringify(before)) return clone(sent);
    const a = Array.isArray(before) && !(before[0] && Array.isArray(before[0].items)) ? before : null;
    if (!a || !Array.isArray(sent) || !Array.isArray(now)) return clone(sent);
    const am = new Map(a.map(it => [itemKey(it), JSON.stringify(it)])), sk = new Set(sent.map(itemKey));
    const out = now.filter(it => !(am.has(itemKey(it)) && !sk.has(itemKey(it))));
    sent.forEach((it, i) => {
      const k = itemKey(it); if (am.get(k) === JSON.stringify(it)) return;
      const at = out.findIndex(x => itemKey(x) === k);
      if (at >= 0) out[at] = clone(it); else out.splice(Math.min(i, out.length), 0, clone(it));
    });
    return out;
  };
  const liveValue = k => { const L = byKey[k]; return shared[k] ? clone(shared[k].value) : cleanValue(L, L.fromData()); };
  const apprId = async (k, email) => k + "-" + (await sha256(email)).slice(0, 12);
  const sendForApproval = async (keys, opts = {}) => {
    const A = APR(); const email = myEmail();
    if (!A || !email) { setStatus("Sign in again to send changes for approval.", "warn"); return false; }
    for (const k of keys) { const p = problems(byKey[k], work[k]); if (p.length) { showProblems(byKey[k], p); return false; } }
    saving = true; refreshBar();
    const sent = [];
    try {
      for (const k of keys) {
        const L = byKey[k], value = cleanValue(L, work[k]), before = liveValue(k);
        const summary = diffSummary(L, before, value);
        if (!summary.length) { base[k] = JSON.stringify(work[k]); continue; }
        const id = await apprId(k, email);
        const rec = { key: k, label: L.label, value, baseValue: before, baseAt: (shared[k] && shared[k].updatedAt) || 0,
          by: email, byName: ((getAdmin() || {}).name || (window.CSC_ACCESS || {}).name || "").slice(0, 80), at: Date.now(), status: "pending", summary, team: teamOf(L) };
        if (JSON.stringify(rec).length > 900000) throw Object.assign(new Error("big"), { code: "too_big", list: L.label });
        await A.send(id, rec);
        apprMine = Object.assign({}, apprMine || {}, { [k]: Object.assign({ id }, rec) });
        base[k] = JSON.stringify(work[k]);
        sent.push(L.label);
      }
      if (!opts.quiet) setStatus(sent.length ? `Sent for approval: ${sent.join(", ")}. Your Director can endorse it, and it goes live once the PRO or a PRO coordinator approves it.` : "Nothing changed, so nothing was sent.", "ok");
    } catch (err) {
      const code = err && err.code;
      if (code === "too_big") setStatus(`${err.list} is too large to send. Photos stored inside it are the usual cause: remove some or use smaller ones.`, "warn");
      else if (code === "permission_denied") setStatus("Couldn't send for approval: the site didn't accept your sign-in. Ask the PRO to publish the newest Firebase rules, then sign out and in again.", "warn");
      else setStatus("Couldn't send for approval. Check your connection and try again.", "warn");
      saving = false; if (!opts.quiet) rerender(); else refreshBar();
      return false;
    }
    saving = false; if (!opts.quiet) rerender(); else refreshBar();
    return sent.length ? "sent" : true;
  };
  const loadMine = async () => {
    const A = APR(), email = myEmail(); if (!A || !email || isFullNow()) return;
    try { const list = await A.mine(email); apprMine = {}; list.forEach(r => { if (r.key) apprMine[r.key] = r; }); rerender(); } catch (err) { apprMine = {}; }
  };
  const loadApprovals = async () => {
    const A = APR(); if (!A || apprBusy || !isFullNow()) return;
    apprBusy = true; apprMsg = "";
    try { apprAll = await A.all(); }
    catch (err) { apprAll = apprAll || []; apprMsg = err && err.code === "permission_denied" ? "The site didn't accept your sign-in for reading approvals. Publish the newest Firebase rules, then sign out and in again." : "Approvals couldn't load. Check your connection and try again."; }
    finally { apprBusy = false; if (active === "approvals") rerender(); else refreshBar(); }
  };
  const apprDate = t => t ? new Date(t).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  // the note a staff member sees on a section they sent
  const myApprovalHtml = k => {
    if (!apprMine || !apprMine[k] || isFullNow()) return "";
    const r = apprMine[k];
    if (r.status === "pending") return `<div class="apr-mine is-pending"><strong>Waiting for approval.</strong> You sent changes here ${esc(apprDate(r.at))}. They go live once the PRO or a PRO coordinator approves them.
      <div class="apr-mine-acts"><button type="button" class="admin-mini" data-act="apr-open">Open what you sent</button><button type="button" class="admin-mini admin-danger" data-act="apr-withdraw">Withdraw</button></div></div>`;
    if (r.status === "declined") return `<div class="apr-mine is-declined"><strong>Not approved.</strong>${r.note ? ` Note: “${esc(r.note)}”` : ""} (${esc(apprDate(r.decidedAt))})
      <div class="apr-mine-acts"><button type="button" class="admin-mini" data-act="apr-open">Open what you sent, to fix it</button><button type="button" class="admin-mini" data-act="apr-dismiss">Dismiss</button></div></div>`;
    if (r.status === "approved") return `<div class="apr-mine is-approved"><strong>Approved and published</strong> ${esc(apprDate(r.decidedAt))}.
      <div class="apr-mine-acts"><button type="button" class="admin-mini" data-act="apr-dismiss">Dismiss</button></div></div>`;
    return "";
  };
  const approvalsHtml = () => {
    if (REQ() && !reqs && !reqBusy && isFullNow()) loadReqs();
    if (OGF() && !ogList && !ogBusy && isFullNow()) loadOg();
    if (!APR()) return '<div class="admin-object"><p>Approvals work on the site\'s own address, ustcsc.com. In this copy, saves publish directly.</p></div>';
    if (!apprAll) { loadApprovals(); return '<div class="admin-object"><p>Loading approvals…</p></div>'; }
    const pending = apprAll.filter(r => r.status === "pending").sort((a, b) => (a.at || 0) - (b.at || 0));
    const done = apprAll.filter(r => r.status !== "pending").sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0)).slice(0, 20);
    const preview = r => {
      const L = byKey[r.key]; const b = flatList(r.value), a = flatList(r.baseValue);
      if (!L || !b) return "";
      const am = new Map((a || []).map(it => [itemKey(it), JSON.stringify(it)]));
      const changed = b.filter(it => am.get(itemKey(it)) !== JSON.stringify(it)).slice(0, 6);
      return changed.length ? `<div class="apr-items">${changed.map(it => `
        <div class="apr-item">${it.image ? `<img src="${esc(imgSrc(it.image))}" data-fsimg="${esc(it.image)}" alt="">` : ""}
          <div><strong>${esc(itemName(it) || "(untitled)")}</strong>${it.date ? ` <small>${esc(it.date)}${it.endDate ? " to " + esc(it.endDate) : ""}</small>` : ""}
          ${it.summary || it.text || it.a ? `<p>${esc(plainTxt(String(it.summary || it.text || it.a)).slice(0, 220))}</p>` : ""}</div></div>`).join("")}</div>` : "";
    };
    const card = r => {
      const L = byKey[r.key];
      const moved = shared[r.key] && (shared[r.key].updatedAt || 0) > (r.baseAt || 0);
      return `<div class="admin-object apr-card">
        <h3>${esc((L && L.label) || r.label || r.key)}</h3>
        <p class="rq-meta">Sent by ${esc(r.byName ? r.byName + " (" + r.by + ")" : r.by)} · ${esc(apprDate(r.at))}${r.team ? ` · ${r.team === "comms" ? "Communications" : "Marketing"}` : ""}</p>
        ${endorseLine(r)}
        <ul class="apr-sum">${(r.summary || []).map(x => `<li><span class="apr-t is-${esc(String(x.t).toLowerCase())}">${esc(x.t)}</span> ${esc(x.s)}</li>`).join("")}</ul>
        ${preview(r)}
        ${moved ? '<p class="note apr-warn">This section was changed after this was sent. Approving adds these changes on top of the current version.</p>' : ""}
        ${r.status === "pending" ? `<label class="admin-field"><span class="admin-label">Note to the sender if you decline</span><input type="text" id="apr-note-${esc(r.id)}" maxlength="300"></label>
        <div class="admin-item-actions"><button type="button" class="btn btn-primary btn-sm" data-act="apr-approve" data-id="${esc(r.id)}">Approve and publish</button>
          <button type="button" class="btn btn-ghost btn-sm apr-decline" data-act="apr-decline" data-id="${esc(r.id)}">Decline</button></div>` : ""}
      </div>`;
    };
    // what's waiting, kept apart by kind: website changes (by committee), event requests, sign-in emails
    const evWait = (reqs || []).filter(r => r.status === "pending").length, askWait = (ogAsks || []).filter(a => a.status === "pending").length;
    const teams = [["marketing", "Marketing"], ["comms", "Communications"], ["", "Others"]];
    const changesBody = pending.length ? teams.map(([t, name]) => { const list = pending.filter(r => (r.team || "") === t || (!t && !["marketing", "comms"].includes(r.team || ""))); return list.length ? `<h4 class="apr-team">${name} <span>${list.length}</span></h4>` + list.map(card).join("") : ""; }).join("") : '<p class="admin-empty">No website changes are waiting.</p>';
    if (!aprInit) { aprInit = true; ["apr:changes", "apr:events", "apr:asks"].forEach(k => openKeys.add(k)); }
    const total = pending.length + evWait + askWait;
    const sect = (key, view, title, sum, n, body) => (aprView === "all" || aprView === view) ? `<details class="admin-sect apr-sect" data-open-key="${key}"${openKeys.has(key) || aprView === view ? " open" : ""}>
        <summary><span class="admin-sect-text"><span class="admin-sect-title">${title}</span><span class="admin-sect-sum">${sum}</span></span><span class="admin-sect-badge${n ? "" : " is-default"}">${n ? `${n} waiting` : "None waiting"}</span></summary>
        <div class="apr-sect-body">${body}</div></details>` : "";
    const chip = (view, label, n) => `<button type="button" class="apr-chip${aprView === view ? " is-on" : ""}" data-act="apr-view" data-view="${view}" aria-pressed="${aprView === view}">${label}${n != null ? ` <span>${n}</span>` : ""}</button>`;
    return reviewBanner(work.access || (byKey.access && cleanValue(byKey.access, byKey.access.fromData())), true) + (apprMsg ? `<p class="admin-empty">${esc(apprMsg)}</p>` : "") +
      `<div class="admin-object apr-top"><p><strong>${total ? `${total} waiting for approval` : "Nothing is waiting for approval"}</strong></p>
        <button type="button" class="admin-mini" data-act="apr-refresh">Refresh</button>
        <div class="apr-chips" role="group" aria-label="Show">${chip("all", "All", total)}${chip("changes", "Website changes", pending.length)}${chip("events", "Event requests", evWait)}${chip("asks", "Sign-in emails", askWait)}</div></div>` +
      `<div class="admin-sects apr-sects">` +
      sect("apr:changes", "changes", "Website changes", "What Marketing and Communications staff saved, by committee", pending.length, changesBody) +
      sect("apr:events", "events", "Event requests", "Events that councils and organizations sent from Promote Your Event", evWait, requestsHtml(true)) +
      sect("apr:asks", "asks", "Sign-in emails", "Organizations and councils asking to sign in with a new email", askWait, orgsHtml(true)) +
      (aprView === "all" || aprView === "changes" ? sect("apr:done", "changes", "Recently decided", "The last website changes approved or declined", 0, done.length ? (true ? `<ul class="apr-done">${done.map(r => `<li><strong>${esc(r.label || r.key)}</strong> from ${esc(r.byName || r.by)} · <span class="apr-t is-${r.status === "approved" ? "added" : "removed"}">${r.status === "approved" ? "Approved" : "Declined"}</span> ${esc(apprDate(r.decidedAt))}${r.decidedBy ? " by " + esc(r.decidedBy) : ""}${r.note ? ` · “${esc(r.note)}”` : ""}</li>`).join("")}</ul>` : "") : '<p class="admin-empty">Nothing decided yet.</p>').replace(/None waiting/, done.length ? `${done.length} decided` : "None yet") : "") +
      `</div>`;
  };
  let aprView = "all", aprInit = false;
  document.addEventListener("click", e => { const b = e.target.closest('#admin-editor [data-act="apr-view"]'); if (!b) return; aprView = b.dataset.view; rerender(); });
  const plainTxt = t => String(t || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*#>_]/g, "").replace(/\s+/g, " ").trim();
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="apr-"]'); if (!b) return;
    const A = APR(); const act = b.dataset.act;
    if (act === "apr-view") return;
    if (act === "apr-refresh") { apprAll = null; reqs = null; ogList = null; ogAsks = null; rerender(); return; }
    // staff: their own sent change
    if (act === "apr-open" || act === "apr-withdraw" || act === "apr-dismiss") {
      const r = apprMine && apprMine[active]; if (!r) return;
      if (act === "apr-open") { work[active] = clone(r.value); rerender(); setStatus("This is what you sent. Change it if needed, then press Send for approval again: it replaces what's waiting.", "ok"); return; }
      if (act === "apr-withdraw" && !confirmTwice(b, "Click again to withdraw")) return;
      try { if (A) await A.remove(r.id); delete apprMine[active]; rerender(); setStatus(act === "apr-withdraw" ? "Withdrawn. Nothing from it went live." : "Dismissed.", "ok"); }
      catch (err) { setStatus("Couldn't do that. Check your connection and try again.", "warn"); }
      return;
    }
    // approvers
    if (!isFullNow() || !A || !apprAll) return;
    const r = apprAll.find(x => x.id === b.dataset.id); if (!r) return;
    const L = byKey[r.key], by0 = whoAmI(), nm0 = myName();   // who decides, read before saving changes the page
    if (act === "apr-approve") {
      if (!L) { setStatus("This section isn't in this version of Admin. Upload the newest site files.", "warn"); return; }
      if (isDirty(r.key)) { setStatus(`You have unsaved changes in ${L.label}. Save or discard them first, then approve.`, "warn"); return; }
      b.disabled = true; b.textContent = "Publishing…";
      const before = clone(work[r.key]);
      work[r.key] = mergeChange(r.baseValue, r.value, liveValue(r.key));
      const ok = await saveKeys([r.key], { quiet: true, noLog: true });
      if (ok !== true) { work[r.key] = before; b.disabled = false; b.textContent = "Approve and publish"; setStatus("Couldn't publish it. Check your connection and try again.", "warn"); rerender(); return; }
      try { await A.decide(r.id, { status: "approved", decidedAt: Date.now(), decidedBy: whoAmI() }); } catch (err) {}
      logChange(r, "approved", "", by0, nm0);
      apprAll = null; rerender(); setStatus(`Approved and published: ${L.label} from ${r.byName || r.by}.`, "ok");
    }
    if (act === "apr-decline") {
      if (!confirmTwice(b, "Click again to decline")) return;
      const note = ((document.getElementById("apr-note-" + r.id) || {}).value || "").trim().slice(0, 300);
      b.disabled = true;
      try { await A.decide(r.id, { status: "declined", note, decidedAt: Date.now(), decidedBy: whoAmI() }); logChange(r, "declined", note, by0, nm0); setStatus(`Declined. ${r.byName || r.by} sees it as not approved${note ? ", with your note" : ""}.`, "ok"); }
      catch (err) { setStatus("Couldn't decline it. Check your connection and try again.", "warn"); }
      apprAll = null; rerender();
    }
  });

  /* ================= endorsements, my changes, change history =================
     Directors endorse their committee's changes; the PRO or a PRO coordinator still approves every one.
     Each decision and each direct publish is kept in data/site/changes: who sent it, who endorsed it, who approved it. */
  const CHG = () => window.CSC_FIRE && window.CSC_FIRE.changes && !(window.claude && typeof window.claude.use === "function") ? window.CSC_FIRE.changes : null;
  const myName = () => String(((getAdmin() || {}).name) || ((window.CSC_ACCESS || {}).name) || "").slice(0, 80);
  const personTxt = (name, email) => name ? `${name} (${email})` : (email || "someone");
  const endorseLine = r => r.endorsedBy
    ? `<p class="apr-endorse"><span class="pr-badge is-ok">Endorsed</span> by ${esc(personTxt(r.endorsedByName, r.endorsedBy))} · ${esc(apprDate(r.endorsedAt))}${r.endorseNote ? `<br><span class="muted">“${esc(r.endorseNote)}”</span>` : ""}</p>`
    : r.status === "pending" && r.team ? `<p class="apr-endorse muted">Not endorsed yet by the ${r.team === "comms" ? "Communications" : "Marketing"} Director.</p>` : "";
  const logChange = (r, status, note, by0, nm0) => {
    const C = CHG(); if (!C) return;
    const rec = { key: String(r.key || ""), label: String((byKey[r.key] && byKey[r.key].label) || r.label || r.key || "").slice(0, 120), status,
      summary: (r.summary || []).slice(0, 40), by: String(r.by || "").toLowerCase(), byName: String(r.byName || (status === "published" ? myName() : "")).slice(0, 80),
      sentAt: r.at || Date.now(), endorsedBy: r.endorsedBy || "", endorsedByName: String(r.endorsedByName || "").slice(0, 80), endorsedAt: r.endorsedAt || 0,
      approvedBy: by0 || whoAmI(), approvedByName: nm0 || myName(), at: Date.now(), note: String(note || "").slice(0, 300), team: r.team || "" };
    C.add(rec).then(() => { if (hist) hist.unshift(rec); }).catch(() => {});
  };
  const sumList = r => (r.summary || []).length ? `<ul class="apr-sum">${r.summary.slice(0, 8).map(x => `<li><span class="apr-t is-${esc(String(x.t).toLowerCase())}">${esc(x.t)}</span> ${esc(x.s)}</li>`).join("")}${r.summary.length > 8 ? `<li class="muted">and ${r.summary.length - 8} more</li>` : ""}</ul>` : "";
  const whoLine = r => {
    const bits = [];
    if (r.status === "published") bits.push(`Published directly by <strong>${esc(personTxt(r.approvedByName || r.byName, r.approvedBy || r.by))}</strong>`);
    else {
      bits.push(`Sent by <strong>${esc(personTxt(r.byName, r.by))}</strong> · ${esc(apprDate(r.sentAt || r.at))}`);
      if (r.endorsedBy) bits.push(`Endorsed by <strong>${esc(personTxt(r.endorsedByName, r.endorsedBy))}</strong>${r.endorsedAt ? " · " + esc(apprDate(r.endorsedAt)) : ""}`);
      if (r.approvedBy) bits.push(`${r.status === "declined" ? "Declined" : "Approved"} by <strong>${esc(personTxt(r.approvedByName, r.approvedBy))}</strong> · ${esc(apprDate(r.at))}`);
    }
    return `<p class="hx-who">${bits.join("<br>")}</p>`;
  };
  const statusBadge = st => `<span class="pr-badge ${st === "declined" ? "is-no" : st === "pending" ? "is-pending" : "is-ok"}">${st === "declined" ? "Not approved" : st === "pending" ? "Waiting" : st === "published" ? "Published" : "Approved"}</span>`;
  // Directors: their committee's waiting changes
  let dirList = null, dirBusy = false, dirMsg = "";
  const myTeams = () => { const r = roleNow(); return [r.mkdir && "marketing", r.commsdir && "comms"].filter(Boolean); };
  const loadDir = async () => {
    const A = APR(); if (!A || dirBusy) return; dirBusy = true; dirMsg = "";
    try { const lists = await Promise.all(myTeams().map(t => A.team(t))); dirList = lists.flat(); }
    catch (err) { dirList = dirList || []; dirMsg = err && err.code === "permission_denied" ? "The site didn't accept your sign-in for this list. Ask the PRO to publish the newest Firebase rules, then sign out and in again." : "This list couldn't load. Check your connection and try again."; }
    finally { dirBusy = false; if (active === "endorse") rerender(); }
  };
  const endorseHtml = () => {
    if (!APR()) return '<div class="admin-object"><p>Endorsing works on the site\'s own address, ustcsc.com.</p></div>';
    if (!dirList) { loadDir(); return '<div class="admin-object"><p>Loading…</p></div>'; }
    const me = whoAmI(), pending = dirList.filter(r => r.status === "pending").sort((a, b) => (a.at || 0) - (b.at || 0));
    const card = r => `<div class="admin-object apr-card">
        <h3>${esc((byKey[r.key] && byKey[r.key].label) || r.label || r.key)}</h3>
        <p class="rq-meta">Sent by ${esc(personTxt(r.byName, r.by))} · ${esc(apprDate(r.at))}</p>
        ${sumList(r)}${endorseLine(r)}
        ${r.by === me ? '<p class="note">This is your own change, so it goes to the PRO without an endorsement.</p>'
          : r.endorsedBy ? (r.endorsedBy === me ? `<div class="admin-item-actions"><button type="button" class="admin-mini" data-act="dir-unendorse" data-id="${esc(r.id)}">Take back endorsement</button></div>` : "")
          : `<div class="admin-field is-wide"><label for="dir-note-${esc(r.id)}">Note for the PRO (optional)</label><input type="text" id="dir-note-${esc(r.id)}" maxlength="300" placeholder="Like Checked the facts and the pubmat."></div>
            <div class="admin-item-actions"><button type="button" class="btn btn-primary btn-sm" data-act="dir-endorse" data-id="${esc(r.id)}">Endorse for approval</button></div>`}
      </div>`;
    return `<div class="admin-object rq-top"><p>${pending.length ? `<strong>${pending.length} waiting</strong>, ${pending.filter(r => r.endorsedBy).length} endorsed.` : "Nothing from your committee is waiting."} The PRO or a PRO coordinator approves each one.</p>
        <button type="button" class="admin-mini" data-act="dir-refresh"${dirBusy ? " disabled" : ""}>${dirBusy ? "Loading…" : "Refresh"}</button>${dirMsg ? `<p class="note">${esc(dirMsg)}</p>` : ""}</div>` + pending.map(card).join("");
  };
  document.addEventListener("click", async e => {
    const b = e.target.closest('#admin-editor [data-act^="dir-"]'); if (!b) return;
    const A = APR(); if (!A) return;
    if (b.dataset.act === "dir-refresh") { dirList = null; rerender(); return; }
    const r = (dirList || []).find(x => x.id === b.dataset.id); if (!r) return;
    const on = b.dataset.act === "dir-endorse", note = on ? ((document.getElementById("dir-note-" + r.id) || {}).value || "").trim().slice(0, 300) : "";
    b.disabled = true;
    try {
      await A.decide(r.id, on ? { endorsedBy: whoAmI(), endorsedByName: myName(), endorsedAt: Date.now(), endorseNote: note } : { endorsedBy: "", endorsedByName: "", endorsedAt: 0, endorseNote: "" });
      setStatus(on ? `Endorsed ${r.label || r.key} from ${r.byName || r.by}. The PRO or a PRO coordinator gives the final approval.` : "Took back your endorsement.", "ok");
    } catch (err) { setStatus(err && err.code === "permission_denied" ? "The site didn't accept this. Ask the PRO to publish the newest Firebase rules." : "Couldn't save it. Check your connection and try again.", "warn"); }
    dirList = null; rerender();
  });
  // staff: everything they sent
  let mineHist = null, mineBusy = false;
  const loadMineAll = async () => {
    const A = APR(), C = CHG(), email = myEmail(); if (!A || !email || mineBusy) return; mineBusy = true;
    try { const [p, h] = await Promise.all([A.mine(email), C ? C.mine(email).catch(() => []) : []]); apprMine = {}; p.forEach(r => { if (r.key) apprMine[r.key] = r; }); mineHist = h; }
    catch (err) { mineHist = mineHist || []; apprMine = apprMine || {}; }
    finally { mineBusy = false; if (active === "mine") rerender(); }
  };
  const mineHtml = () => {
    if (!APR()) return '<div class="admin-object"><p>This works on the site\'s own address, ustcsc.com.</p></div>';
    if (!mineHist) { loadMineAll(); return '<div class="admin-object"><p>Loading…</p></div>'; }
    const waiting = Object.values(apprMine || {}).filter(r => r.status === "pending").sort((a, b) => (b.at || 0) - (a.at || 0));
    const done = mineHist.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 60);
    const row = (r, st) => `<div class="admin-object hx-card"><h3>${esc((byKey[r.key] && byKey[r.key].label) || r.label || r.key)} ${statusBadge(st)}</h3>
        ${sumList(r)}${st === "pending" ? `<p class="hx-who">Sent ${esc(apprDate(r.at))}</p>${endorseLine(r)}` : whoLine(r)}
        ${r.note ? `<p class="hx-note">Note: “${esc(r.note)}”</p>` : ""}
        ${byKey[r.key] && canList(byKey[r.key]) ? `<div class="admin-item-actions"><button type="button" class="admin-mini" data-act="mc-open" data-key="${esc(r.key)}">Open ${esc(byKey[r.key].label)}</button></div>` : ""}</div>`;
    return `<div class="admin-object rq-top"><p>${waiting.length ? `<strong>${waiting.length} waiting for approval.</strong>` : "Nothing of yours is waiting."}</p>
        <button type="button" class="admin-mini" data-act="mc-refresh"${mineBusy ? " disabled" : ""}>Refresh</button></div>`
      + waiting.map(r => row(r, "pending")).join("")
      + (done.length ? `<h3 class="apr-done-h">Decided</h3>` + done.map(r => row(r, r.status)).join("") : "");
  };
  document.addEventListener("click", e => {
    const b = e.target.closest('#admin-editor [data-act^="mc-"]'); if (!b) return;
    if (b.dataset.act === "mc-refresh") { mineHist = null; rerender(); return; }
    if (b.dataset.act === "mc-open" && window.CSC_ADMIN_GO) window.CSC_ADMIN_GO(b.dataset.key);
  });
  // Admin: the full history
  let hist = null, histBusy = false, histMsg = "", histQ = "";
  const loadHist = async () => {
    const C = CHG(); if (!C || histBusy) return; histBusy = true; histMsg = "";
    try { hist = await C.recent(200); }
    catch (err) { hist = hist || []; histMsg = err && err.code === "permission_denied" ? "The site didn't accept your sign-in for the history. Publish the newest Firebase rules, then sign out and in again." : "The history couldn't load. Check your connection and try again."; }
    finally { histBusy = false; if (active === "history") rerender(); }
  };
  const historyHtml = () => {
    if (!CHG()) return '<div class="admin-object"><p>The change history works on the site\'s own address, ustcsc.com.</p></div>';
    if (!hist) { loadHist(); return '<div class="admin-object"><p>Loading…</p></div>'; }
    const q = histQ.trim().toLowerCase();
    const list = hist.filter(r => !q || [r.label, r.by, r.byName, r.approvedBy, r.approvedByName, r.endorsedBy, r.endorsedByName].join(" ").toLowerCase().includes(q)).slice(0, 200);
    return `<div class="admin-object rq-top"><div class="admin-field is-wide"><label for="hx-q">Search by section or person</label><input type="search" id="hx-q" value="${esc(histQ)}" placeholder="Like Announcements or juan.delacruz"></div>
        <button type="button" class="admin-mini" data-act="hx-refresh"${histBusy ? " disabled" : ""}>Refresh</button>${histMsg ? `<p class="note">${esc(histMsg)}</p>` : ""}</div>`
      + (list.length ? list.map(r => `<div class="admin-object hx-card"><h3>${esc(r.label || r.key)} ${statusBadge(r.status)}</h3>${sumList(r)}${whoLine(r)}${r.note ? `<p class="hx-note">Note: “${esc(r.note)}”</p>` : ""}</div>`).join("")
        : '<p class="admin-empty">Nothing here yet. Changes show up here from now on.</p>');
  };
  document.addEventListener("click", e => { const b = e.target.closest('#admin-editor [data-act="hx-refresh"]'); if (b) { hist = null; rerender(); } });
  document.addEventListener("input", e => { if (e.target && e.target.id === "hx-q") { histQ = e.target.value; const pos = e.target.selectionStart; rerender(); const f = document.getElementById("hx-q"); if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (err) {} } } });

  /* ================= saving ================= */
  const clearInlineEdits = L => {
    if (!E || !E.store) return;
    const paths = Object.keys(L.toContent(work[L.key]));
    let changed = false;
    Object.keys(E.store.paths).forEach(p => { if (paths.some(c => p === c || p.startsWith(c + "."))) { delete E.store.paths[p]; changed = true; } });
    if (changed) try { localStorage.setItem(E.KEY, JSON.stringify(E.store)); } catch (err) {}
  };
  const saveKeys = async (keys, opts = {}) => {
    if (!keys.length || saving || busy) return false;
    if (needsApproval()) return sendForApproval(keys, opts);
    let ok = false;
    for (const k of keys) { const p = problems(byKey[k], work[k]); if (p.length) { showProblems(byKey[k], p); return; } }
    saving = true; refreshBar();
    const me = user && typeof user.id === "function" ? await user.id().catch(() => null) : null;
    const done = [], prev = clone(shared);
    try {
      for (const k of keys) {
        const L = byKey[k], value = cleanValue(L, work[k]), was = shared[k] ? shared[k].value : null;
        const rec = { value, updatedAt: Date.now() };
        if (me) rec.updatedBy = me;
        if (mode === "live") {
          if (JSON.stringify(rec).length > (window.CSC_FIRE && !window.claude ? 900000 : 250000)) throw Object.assign(new Error("big"), { code: "too_big", list: L.label });
          await colRef.doc(k).set(rec);   // one write per list, one at a time
        }
        if (mode === "live" && !opts.noLog && !["access"].includes(k)) { try { const sm = diffSummary(L, was == null ? cleanValue(L, L.fromData()) : was, value); if (sm.length) logChange({ key: k, label: L.label, summary: sm, by: myEmail(), at: Date.now(), team: "" }, "published", ""); } catch (err) {} }
        shared[k] = rec;
        work[k] = clone(value); base[k] = JSON.stringify(work[k]);
        if (k === "lsc" && mode === "live") setTimeout(() => { syncLsc(); }, 0);
        clearInlineEdits(L);
        done.push(L.label);
      }
      const kept = cacheShared();
      if (!kept && mode !== "live") {
        shared = prev; keys.forEach(k => { base[k] = ""; });
        setStatus("This browser's storage is full, so nothing was saved. Remove some photos or use smaller ones, then save again.", "warn");
      } else {
        applyToSite(); ok = true;
        if (!opts.quiet) setStatus(mode === "live"
          ? `Published: ${done.join(", ")}. Everyone who opens the site now sees it.`
          : `Saved in this browser: ${done.join(", ")}.`, "ok");
      }
    } catch (err) {
      const code = err && err.code;
      if (code === "too_big") setStatus(`${err.list} is too large to save. Photos stored inside it are the usual cause: remove some or use smaller ones.`, "warn");
      else if (code === "invalid_argument" && !done.length) { canWrite = false; setStatus("This account can view the site but not save to it. Ask the site's owner to share it with you as an Editor, or download data.js below instead.", "warn"); }
      else if (code === "permission_denied") setStatus(`Couldn't save${done.length ? " everything (saved: " + done.join(", ") + ")" : ""}: the site didn't accept your sign-in for saving. Log out, sign in again, then save. If it keeps happening, ask an owner to check your access.`, "warn");
      else if (code === "quota_exceeded") setStatus("The site's storage is full. Remove some old items, then save again.", "warn");
      else setStatus(`Couldn't save${done.length ? " everything (saved: " + done.join(", ") + ")" : ""}. Check your connection and try again.`, "warn");
      if (done.length) { cacheShared(); applyToSite(); }
    } finally { saving = false; if (!opts.quiet) rerender(); else refreshBar(); }
    return ok;
  };
  saveBtn.addEventListener("click", () => saveKeys(LISTS.map(l => l.key).filter(isDirty)));
  discardBtn.addEventListener("click", () => {
    if (!confirmTwice(discardBtn, "Click again to discard")) return;
    discardBtn.textContent = "Discard changes";
    loadWork(); openKeys = new Set(); rerender(); setStatus("Changes discarded.", "ok");
  });
  addEventListener("beforeunload", e => { if (anyDirty()) { e.preventDefault(); e.returnValue = ""; } });

  /* ================= export and reset ================= */
  const X = () => window.CSC_EXPORT;
  // Photos uploaded to the artifact live at /_blob/… and won't exist on the real host,
  // so the downloads carry them inside the file.
  const withPhotosInside = async () => {
    const data = clone(D), jobs = [];
    const walk = (o, k) => {
      const v = o[k];
      if (typeof v === "string" && /^\/_blob\/[A-Za-z0-9_-]+$/.test(v)) jobs.push(fetch(v).then(r => r.ok ? r.blob() : null).then(b => b ? toDataUrl(b) : "").then(u => { o[k] = u; }).catch(() => { o[k] = ""; }));
      else if (v && typeof v === "object") Object.keys(v).forEach(kk => walk(v, kk));
    };
    Object.keys(data).forEach(k => walk(data, k));
    if (jobs.length) setStatus(`Adding ${jobs.length} photo${jobs.length === 1 ? "" : "s"} to the download…`, "ok");
    await Promise.all(jobs);
    return data;
  };
  const exportGuard = () => { if (anyDirty()) setStatus("You have unsaved changes. The download has only saved content.", "warn"); return !!X(); };
  // (The “Move content to the real website” panel and its download, copy and restore buttons were removed.)

  /* ================= status line ================= */
  const when = t => {
    const d = new Date(t); if (!t || isNaN(d)) return "";
    const mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    return d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  };
  const fillNames = async () => {
    const el = $(".admin-saved[data-saved-by]", editorEl);
    if (!el || !el.dataset.savedBy || !user || typeof user.profiles !== "function") return;
    try {
      const ps = await user.profiles([el.dataset.savedBy]);
      const name = ps && ps[el.dataset.savedBy] && ps[el.dataset.savedBy].name;
      const by = $(".admin-by", el); if (by && name) by.textContent = " by " + name;
    } catch (err) {}
  };
  let flash = null;
  const setStatus = (msg, tone) => { flash = { msg, tone }; paintStatus(); };
  const paintStatus = () => {
    const modeLine = mode === "live"
      ? (canWrite === false
        ? "<strong>View only.</strong> Saving needs Editor access to this site. You can still download the content below."
        : "<strong>Live.</strong> Saving publishes to everyone who opens this site.")
      : mode === "connecting"
        ? "<strong>Connecting…</strong>"
        : "<strong>This browser only.</strong> Saves stay on this device.";
    statusEl.className = "admin-status is-" + mode + (flash ? " has-flash tone-" + flash.tone : "");
    statusEl.innerHTML = `<span class="admin-mode">${modeLine}${stale ? " Content may be out of date: the live copy can't be reached yet." : ""}</span>${flash ? `<span class="admin-flash">${esc(flash.msg)}</span>` : ""}`;
  };

  /* ================= Admin sign-in =================
     The owner (the OPRO office Google account) signs in here with any Google
     account type. OPRO members signed in to the Members Hub are let in too
     (members.admin.allowOpro). This gate decides who sees the editor; saving
     live is also limited by who the artifact is shared with as Editor. */
  const AUTH = (D.members && D.members.auth) || {};
  const ADM = (D.members && D.members.admin) || {};
  const AKEY = "csc-admin-session";
  const domain = (AUTH.allowedDomain || "ust.edu.ph").toLowerCase();
  const lc = list => (list || []).map(x => String(x).toLowerCase());
  const sha256 = async text => {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  };
  const b64url = s => decodeURIComponent(atob(s.replace(/-/g, "+").replace(/_/g, "/")).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join(""));
  const getAdmin = () => {
    try {
      const s = JSON.parse(sessionStorage.getItem(AKEY) || "null");
      if (s && s.preview && !window.CSC_SETUP_OK()) return null;   // preview only in the preview copy / local testing
      return s && s.exp > Date.now() ? s : null;
    } catch (err) { return null; }
  };
  const setAdmin = s => { try { s ? sessionStorage.setItem(AKEY, JSON.stringify(s)) : sessionStorage.removeItem(AKEY); } catch (err) {} };
  let memberOpro = false;   // signed in to the Members Hub with Admin, Marketing or Communications access
  { const a0 = window.CSC_ACCESS; if (a0) { memberOpro = !!a0.staff; memberOwner = !!a0.owner; memberRole = { admin: !!a0.admin, marketing: !!a0.marketing, comms: !!a0.comms, promo: !!a0.promo, mkdir: !!a0.mkdir, commsdir: !!a0.commsdir }; } }
  const adminOK = () => !!getAdmin() || (ADM.allowOpro !== false && memberOpro);
  window.CSC_ADMIN_OK = adminOK;
  const msgEl = $("#admin-msg");
  const say = text => { msgEl.textContent = text; msgEl.hidden = !text; };
  const helpA = $("#admin-help");
  if (helpA) { helpA.textContent = "ustcsc.publicrelationsoffice@gmail.com"; helpA.href = "mailto:" + helpA.textContent; }
  // an owner or OPRO member removed in Accounts & roles loses Admin too
  const recheckAdmin = async () => {
    const s = getAdmin(); if (!s || s.preview) return;
    try {
      const h = await sha256(s.email);
      const ok = s.role === "owner" ? lc(ADM.ownerSha256).includes(h) : lc(ADM[{ admin: "adminSha256", marketing: "marketingSha256", comms: "commsSha256", promo: "promoSha256" }[s.role]]).includes(h);
      if (ok && s.also) {   // keep the extra access in step with Accounts & roles
        const now = { admin: lc(ADM.adminSha256).includes(h), marketing: lc(ADM.marketingSha256).includes(h), comms: lc(ADM.commsSha256).includes(h), mkdir: lc(ADM.mkdirSha256).includes(h), commsdir: lc(ADM.commsdirSha256).includes(h) };
        if (JSON.stringify(now) !== JSON.stringify(s.also)) { setAdmin(Object.assign({}, s, { also: now, promo: lc(ADM.promoSha256).includes(h) })); renderEditor(); }
      }
      if (!ok) { setAdmin(null); loadWork(); openKeys = new Set(); editorEl.innerHTML = ""; refreshGate(); announce(); say("Your Admin access has been removed."); }
    } catch (err) {}
  };
  const onAdminCredential = async resp => {
    try {
      const claims = JSON.parse(b64url(String(resp.credential).split(".")[1]));
      const email = String(claims.email || "").toLowerCase();
      if (!email || !claims.email_verified) { say("Google couldn't confirm that email address. Please try again."); return; }
      const h = await sha256(email);
      let role = null;
      if (lc(ADM.ownerSha256).includes(h)) role = "owner";
      else if (ADM.allowOpro !== false && email.endsWith("@" + domain) && String(claims.hd || "").toLowerCase() === domain) {
        role = lc(ADM.adminSha256).includes(h) ? "admin" : lc(ADM.marketingSha256).includes(h) ? "marketing" : lc(ADM.commsSha256).includes(h) ? "comms" : lc(ADM.promoSha256).includes(h) ? "promo" : null;
      }
      const promo = email.endsWith("@" + domain) && lc(ADM.promoSha256).includes(h);
      // every access they hold, so someone with Marketing and Communications gets both
      const ust = email.endsWith("@" + domain), has = k => ust && lc(ADM[k]).includes(h);
      const also = { admin: has("adminSha256"), marketing: has("marketingSha256"), comms: has("commsSha256"), mkdir: has("mkdirSha256"), commsdir: has("commsdirSha256") };
      if (!role) {
        say(`${email} doesn't have Admin, Marketing or Communications access. Ask an owner or an Admin to give you access.`);
        try { google.accounts.id.disableAutoSelect(); } catch (err) {}
        return;
      }
      setAdmin({ email, name: claims.name || "", role, promo, also, exp: Date.now() + (ADM.sessionHours || 8) * 3600e3 });
      if (window.CSC_FIRE) window.CSC_FIRE.signIn(resp.credential);   // lets Admin save on the site's own address
      say(""); refreshGate(); announce();
    } catch (err) { say("Sign-in didn't complete. Please try again."); }
  };
  const loadGsi = cb => {
    if (window.google && google.accounts && google.accounts.id) { cb(); return; }
    let sc = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (!sc) { sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; document.head.appendChild(sc); }
    sc.addEventListener("load", cb);
    sc.addEventListener("error", () => say("Google sign-in couldn't load. Check your connection, or open the site from its own web address."));
  };
  const startAdminGoogle = () => {
    if (!AUTH.googleClientId) { $("#admin-setup").hidden = false; const pb = $("#admin-preview"); if (pb) { window.CSC_SETUP_LABEL(pb); pb.hidden = !window.CSC_SETUP_OK(); } return; }
    $("#admin-setup").hidden = !window.CSC_SETUP_OK();
    loadGsi(() => {
      try {
        // no "hd" limit here: the owner is a Gmail account
        google.accounts.id.initialize({ client_id: AUTH.googleClientId, callback: onAdminCredential, ux_mode: "popup", auto_select: false });
        const slot = $("#admin-gsi"); slot.innerHTML = "";
        google.accounts.id.renderButton(slot, { theme: "filled_blue", size: "large", shape: "pill", text: "signin_with", width: 280 });
      } catch (err) { say("Google sign-in couldn't start here. Open the site from its own web address."); }
    });
  };
  $("#admin-preview").addEventListener("click", () => {
    if (!window.CSC_SETUP_OK()) return;
    setAdmin({ email: "preview", role: "owner", preview: true, exp: Date.now() + 3600e3 });
    refreshGate(); announce();
  });
  window.CSC_ADMIN_DIRTY = () => anyDirty();
  // logging out of the Members Hub also signs out of Admin
  document.addEventListener("csc-logout", () => { setAdmin(null); memberOpro = false; memberOwner = false; memberRole = { admin: false, marketing: false, comms: false, promo: false, mkdir: false, commsdir: false }; loadWork(); openKeys = new Set(); editorEl.innerHTML = ""; refreshGate(); });
  const signoutBtn = $("#admin-signout");
  signoutBtn.addEventListener("click", () => {
    if (anyDirty() && !confirmTwice(signoutBtn, "Unsaved changes. Click again to sign out")) return;
    apprStarted = false; apprMine = null; apprAll = null;
    signoutBtn.textContent = "Sign out of Admin";
    setAdmin(null);
    try { google.accounts.id.disableAutoSelect(); } catch (err) {}
    loadWork(); openKeys = new Set(); editorEl.innerHTML = "";
    refreshGate(); announce();
  });
  const announce = () => {
    window.CSC_CAN_EDIT = adminOK() && isFullNow();
    const r = roleNow();
    document.dispatchEvent(new CustomEvent("csc-access", { detail: { opro: adminOK(), owner: r.owner, admin: r.admin, marketing: r.marketing, comms: r.comms, fromAdmin: true } }));
  };
  const refreshGate = () => {
    const ok = adminOK(), onAdminPage = location.hash === "#admin";
    app.hidden = !ok; loginEl.hidden = ok;
    if (ok) {
      const s = getAdmin();
      $("#admin-who-text").textContent = s
        ? (s.preview ? "Signed in without Google (set-up mode)" : `Signed in as ${s.email} · ${{ owner: "Owner", admin: "Admin access", marketing: "Marketing access", comms: "Communications access", promo: "Marketing access" }[s.role] || "Admin"}`)
        : `Signed in through the Members Hub · ${(() => { const r = roleNow(); return [r.owner && "Owner", r.admin && "Admin access", r.marketing && "Marketing access", r.comms && "Communications access", r.promo && !r.marketing && "Marketing access"].filter(Boolean).join(", "); })()}`;
      signoutBtn.hidden = !s;
      if (!editorEl.innerHTML) renderEditor();
    } else if (onAdminPage) startAdminGoogle();
  };
  document.addEventListener("csc-access", ev => {
    if (ev.detail && ev.detail.fromAdmin) return;
    const d = ev.detail || {};
    memberOpro = !!(d.staff || d.owner || d.admin || d.marketing || d.comms);
    const before = JSON.stringify([memberOwner, memberRole]);
    memberOwner = !!d.owner; memberRole = { admin: !!d.admin, marketing: !!d.marketing, comms: !!d.comms, promo: !!d.promo, mkdir: !!d.mkdir, commsdir: !!d.commsdir };
    if (before !== JSON.stringify([memberOwner, memberRole]) && !app.hidden && editorEl.innerHTML) renderEditor();
    if (getAdmin()) setTimeout(announce, 0);   // keep the Admin sign-in's own rights
    refreshGate();
  });
  addEventListener("hashchange", () => setTimeout(refreshGate, 0));
  refreshGate();
  if (getAdmin()) { setTimeout(announce, 0); recheckAdmin(); }
  // keep the editor in step if the in-page editor changed something
  document.addEventListener("csc-rendered", () => {
    if (saving || busy) return;
    const clean = LISTS.map(l => l.key).filter(k => !isDirty(k));
    loadWork(clean);
    if (!app.hidden && clean.includes(active) && document.activeElement && !editorEl.contains(document.activeElement)) renderEditor();
  });

  /* ================= live shared content (every visitor) ================= */
  const goLive = async () => {
    const host = window.claude && typeof window.claude.use === "function" ? window.claude : window.CSC_FIRE;   // the preview copy, or Firebase on the site's own address
    if (!host) { paintStatus(); return; }
    mode = "connecting"; paintStatus();
    try { db = await host.use("db"); } catch (err) { db = null; }
    try { user = await host.use("user"); } catch (err) { user = null; }
    try { assets = await host.use("assets"); } catch (err) { assets = null; }
    if (!db) { mode = "local"; assets = null; paintStatus(); refreshBar(); return; }
    mode = "live";
    try { canWrite = user && typeof user.canEdit === "function" ? await user.canEdit() : null; } catch (err) { canWrite = null; }
    paintStatus(); refreshBar();
    try { colRef = db.doc("data/site").collection("content"); }
    catch (err) { mode = "local"; paintStatus(); return; }
    loadTimer = setTimeout(() => { stale = true; paintStatus(); }, 10000);
    colRef.onSnapshot(snap => {
      if (!snap.metadata.fromCache) { clearTimeout(loadTimer); stale = false; }
      const next = {};
      snap.docs.forEach(d => {
        const L = byKey[d.id]; if (!L || !d.exists) return;
        const body = d.data() || {};
        const v = cleanValue(L, withDefaults(L, body.value !== undefined ? body.value : body.items)); if (!v) return;
        next[d.id] = { value: v, updatedAt: Number(body.updatedAt) || 0, updatedBy: typeof body.updatedBy === "string" ? body.updatedBy : "" };
      });
      if (snap.metadata.fromCache && !snap.docs.length) return;   // wait for the store's answer before resetting anything
      const changed = LISTS.map(l => l.key).filter(k => JSON.stringify(next[k] || null) !== JSON.stringify(shared[k] || null));
      if (!changed.length) { paintStatus(); return; }
      const clash = changed.filter(k => isDirty(k) && !saving);
      shared = next;
      cacheShared(); applyToSite();
      loadWork(changed.filter(k => !isDirty(k)));
      if (!app.hidden && !saving && !busy) rerender();
      if (clash.length) setStatus(`Someone else just saved ${clash.map(k => byKey[k].label).join(", ")}. Your unsaved changes are kept; saving will replace theirs.`, "warn");
      else paintStatus();
    }, err => {
      clearTimeout(loadTimer); stale = false;
      if (err && err.code === "revoked") { mode = "local"; }
      else if (err && err.code === "unavailable") { stale = true; }
      paintStatus(); refreshBar();
    });
  };
  paintStatus();
  goLive();
})();
