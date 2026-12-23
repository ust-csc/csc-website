/* UST CSC Website - "Promote Your Event" for local student councils.
 *
 * A council signs in with its UST email from the Council Directory (an organization, with the email
 * registered for it in Admin), sends its pubmat
 * and details, and sees whether each request is waiting, posted or not approved.
 * Owners and Admin approve requests in Admin (Promoted events → Event requests).
 * Firestore rules check the email and the request; this file only shows the form.
 */
(function () {
  "use strict";
  const D = window.CSC_DATA;
  if (!D) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const page = $('.page[data-page="promote"]'); if (!page) return;
  const AUTH = (D.members && D.members.auth) || {};
  const KEY = "csc-lsc-session";
  const MAX_MB = Number(D.photoMaxMb) || 10;
  let me = null, mineList = [], editing = null;

  const fire = () => window.CSC_FIRE && window.CSC_FIRE.requests ? window.CSC_FIRE : null;
  const councilOf = email => (D.lscDirectory || []).find(c => c && String(c.email || "").trim().toLowerCase() === email);
  // CSC owners, Admin and Marketing can sign in here too, to check the page
  const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, "0")).join("");
  // CSC sign-ins send events for student organizations (referrals): Marketing staff, and anyone who approves
  // owners and Admin (the PRO and PRO coordinators) can also sign in as any council or organization
  const isFullStaff = async email => {
    const A = (D.members && D.members.admin) || {}, h = await sha(email);
    return [A.ownerSha256, A.adminSha256].some(l => Array.isArray(l) && l.includes(h));
  };
  const isCscStaff = async email => {
    const A = (D.members && D.members.admin) || {}, h = await sha(email);
    return [A.ownerSha256, A.adminSha256, A.promoSha256, A.marketingSha256].some(l => Array.isArray(l) && l.includes(h));
  };
  const msg = t => { const m = $("#pr-msg"); m.textContent = t; m.hidden = !t; };
  const getSession = () => { try { const s = JSON.parse(sessionStorage.getItem(KEY) || "null"); return s && s.exp > Date.now() ? s : null; } catch (err) { return null; } };
  const setSession = s => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (err) {} };
  const claimsOf = token => {
    try {
      const p = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(decodeURIComponent(atob(p + "=".repeat((4 - p.length % 4) % 4)).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
    } catch (err) { return {}; }
  };

  /* ---------- signing in ---------- */
  const onCredential = async resp => {
    const c = claimsOf(resp && resp.credential), email = String(c.email || "").toLowerCase();
    if (!email || c.email_verified === false) { msg("Sign-in didn't complete. Please try again."); return; }
    const council = councilOf(email), csc = !council && await isCscStaff(email).catch(() => false);
    msg("");
    if (!fire()) { $("#pr-off").hidden = false; return; }
    await fire().signIn(resp.credential);
    let org = null;
    if (!council && !csc) {
      try { org = await fire().orgs.get(email); } catch (err) { org = null; }
      // only registered emails sign in: the CSC adds councils' and organizations' emails in Admin
      if (!org) {
        await fire().signOut().catch(() => {});
        try { google.accounts.id.disableAutoSelect(); } catch (err) {}
        const help = ((D.promoAsk || {}).helpEmail) || "csc@ust.edu.ph";
        msg(`${email} isn't registered. Only the emails the CSC registered for local student councils and recognized student organizations can sign in. To have yours added, email ${help}.`);
        return;
      }
    }
    // org.kind "lsc": a council officer's own email, added next to the council's directory email
    const asOrg = !!org && (org.kind || "org") === "org";
    const full = !!csc && await isFullStaff(email).catch(() => false);
    me = { email, council: council ? council.name : org ? org.name : "UST Central Student Council", csc: !!csc, org: asOrg, full, exp: Date.now() + 8 * 3600e3 };
    setSession(me); show();
  };

  /* ---------- councils and organizations sign in separately: the page follows #promote/council or #promote/org ---------- */
  let signAs = "lsc";
  // the page's heading follows who it's for: a council, an organization, or both (plain #promote, CSC accounts)
  const paintHead = () => {
    const sub = location.hash.replace("#", "").split("/");
    const k = me && !me.csc ? (me.org ? "org" : "lsc") : me && me.csc ? "any" : sub[1] === "org" ? "org" : sub[1] === "council" ? "lsc" : "any";
    document.querySelectorAll("[data-pr-head]").forEach(el => { el.hidden = el.dataset.prHead !== k; });
  };
  const setAs = as => {
    signAs = as === "org" ? "org" : "lsc";
    document.querySelectorAll("[data-pr-as]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.prAs === signAs)));
    document.querySelectorAll("#pr-login [data-pr-for]").forEach(el => { el.hidden = el.dataset.prFor !== signAs; });
  };
  // a link that already says council or organization (#promote/council, #promote/org) hides the switch; plain #promote shows it
  const asFromHash = () => {
    const sub = location.hash.replace("#", "").split("/"); if (sub[0] !== "promote") return;
    if (sub[1] === "org") setAs("org"); else if (sub[1] === "council") setAs("lsc");
    const pick = document.querySelector("#pr-login .pr-pick"); if (pick) pick.hidden = sub[1] === "org" || sub[1] === "council";
    paintHead();
  };
  document.querySelectorAll("[data-pr-as]").forEach(b => b.addEventListener("click", () => { setAs(b.dataset.prAs); try { history.replaceState(null, "", "#promote/" + (signAs === "org" ? "org" : "council")); } catch (err) {} }));
  addEventListener("hashchange", asFromHash); asFromHash();

  /* ---------- not registered yet: ask to register this email, or to change an old one to it ---------- */
  let askEmail = "";
  const askKind = () => ((document.querySelector('input[name="pr-ask-kind"]:checked') || {}).value) || "org";
  // registered organizations (public names and logos): suggested while typing, so an officer joins it instead of registering it again
  const orgDir = () => (D.orgDir || []).filter(o => o && o.name);
  const knownOrg = name => { const n = String(name || "").trim().toLowerCase(); return n ? orgDir().find(o => String(o.name).trim().toLowerCase() === n) : null; };
  const paintKnown = () => {
    const org = askKind() === "org", k = org && knownOrg($("#pr-ask-org").value), box = $("#pr-ask-known");
    box.hidden = !k;
    if (k) box.innerHTML = `${k.logo ? `<img src="${esc(imgUrl(k.logo))}" alt="">` : ""}<span><strong>Already registered.</strong> This adds your email as another officer of ${esc(k.name)}.${k.logo ? " Its logo is already on file." : ""}</span>`;
    $("#pr-ask-logo-f").hidden = !org || !!(k && k.logo);
  };
  const paintAskKind = () => {
    const org = askKind() === "org";
    $("#pr-ask-org-f").hidden = !org; $("#pr-ask-proof-f").hidden = !org; $("#pr-ask-lsc-f").hidden = org;
    { const dl = $("#pr-ask-orgs"); if (dl && !dl.childElementCount) dl.innerHTML = orgDir().map(o => `<option value="${esc(o.name)}">`).join(""); }
    paintKnown();
    $("#pr-ask-old-hint").textContent = org ? "Only if your organization is changing its email. Leave empty for a new registration." : "Leave empty to add this email next to your council's current one, so more officers can send. Type the council's current email only to replace it.";
  };
  const ASK_STATUS = { pending: ["Waiting for approval", "is-pending"], approved: ["Approved", "is-ok"], declined: ["Not approved", "is-no"] };
  const openAsk = async (email, justSent) => {
    askEmail = email;
    $("#pr-login").hidden = true; $("#pr-app").hidden = true; $("#pr-ask").hidden = false;
    $("#pr-ask-email").textContent = email;
    const sel = $("#pr-ask-lsc");
    sel.innerHTML = '<option value="">Pick your council</option>' + (D.lscDirectory || []).filter(x => x && x.name).map(x => `<option>${esc(x.name)}</option>`).join("");
    { const r0 = document.querySelector(`input[name="pr-ask-kind"][value="${signAs}"]`); if (r0) r0.checked = true; }
    paintAskKind();
    const st = $("#pr-ask-status"); st.hidden = true;
    $("#pr-ask-h").textContent = "Register This Email";
    let had = null; try { had = await fire().emailAsks.mine(email); } catch (err) {}
    if (had && justSent) { st.innerHTML = '<p><strong>Sent.</strong> The CSC will review it. To check on it, sign in here again with this email.</p>'; st.hidden = false; }
    else if (had) {
      const [label, cls] = ASK_STATUS[had.status] || ASK_STATUS.pending;
      st.innerHTML = `<p><strong>You already asked</strong> for ${esc(had.name)}${had.replaces ? `, replacing ${esc(had.replaces)}` : ""}. <span class="pr-badge ${cls}">${label}</span></p>`
        + (had.status === "declined" && had.note ? `<p class="pr-note">${esc(had.note)}</p>` : "")
        + (had.status === "approved" ? "<p>Sign out, then sign in again to start sending events.</p>" : had.status === "pending" ? "<p>You can send the form again to correct it.</p>" : "<p>Fix what the note says, then send the form again.</p>");
      st.hidden = false;
      const r = document.querySelector(`input[name="pr-ask-kind"][value="${had.kind === "lsc" ? "lsc" : "org"}"]`); if (r) r.checked = true;
      paintAskKind();
      if (had.kind === "lsc") sel.value = had.name; else $("#pr-ask-org").value = had.name || "";
      $("#pr-ask-old").value = had.replaces || ""; $("#pr-ask-proof").value = had.proofUrl || "";
      $("#pr-ask-person").value = had.person || ""; $("#pr-ask-pos").value = had.position || "";
    }
  };
  document.querySelectorAll('input[name="pr-ask-kind"]').forEach(r => r.addEventListener("change", paintAskKind));
  $("#pr-ask-org").addEventListener("input", paintKnown);
  // a logo: made small and square-friendly before it's kept
  const shrinkTo = (file, max) => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    // a logo keeps its transparent background (PNG), centered on a square canvas so it fits round frames
    img.onload = () => { const side = Math.min(max, Math.max(img.width, img.height)), k = side / Math.max(img.width, img.height);
      const w = Math.round(img.width * k), h = Math.round(img.height * k), c = document.createElement("canvas"); c.width = c.height = side;
      const g = c.getContext("2d"); g.drawImage(img, Math.round((side - w) / 2), Math.round((side - h) / 2), w, h); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error("photo")), "image/png"); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("photo")); }; img.src = url;
  });
  const logoOk = f => !f || (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 5 * 1024 * 1024);
  const uploadLogo = async f => { const assets = await fire().use("assets"); const up = assets && await assets.upload(await shrinkTo(f, 512), { type: "image/png" }); return up && up.url ? up.url : ""; };
  $("#pr-ask-logo").addEventListener("change", () => { const f = $("#pr-ask-logo").files[0], p = $("#pr-ask-logo-prev"); if (!f || !logoOk(f)) { p.hidden = true; return; } p.src = URL.createObjectURL(f); p.hidden = false; });
  const askErr = t => { const e = $("#pr-ask-err"); e.textContent = t; e.hidden = !t; };
  $("#pr-ask-form").addEventListener("submit", async e => {
    e.preventDefault(); askErr("");
    if (!askEmail || !fire()) return;
    const kind = askKind(), v = id => $(id).value.trim().replace(/\s+/g, " ");
    const name = kind === "org" ? v("#pr-ask-org") : $("#pr-ask-lsc").value, old = v("#pr-ask-old").toLowerCase(), proof = v("#pr-ask-proof");
    const person = v("#pr-ask-person"), position = v("#pr-ask-pos");
    if (!name) return askErr(kind === "org" ? "Add your organization's full name." : "Pick your council.");
    if (old && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(old)) return askErr("Check the old email.");
    if (old && old === askEmail) return askErr("The old email is the same as the one you signed in with.");
    if (kind === "lsc" && !/@ust\.edu\.ph$/.test(askEmail)) return askErr("A council's email must be a UST email (@ust.edu.ph). Sign in with it instead.");
    if (kind === "org" && !/^https:\/\/\S+$/i.test(proof)) return askErr("Add the link to your organization's official page, starting with https://.");
    if (!person || !position) return askErr("Add your name and position.");
    const logoFile = kind === "org" && !$("#pr-ask-logo-f").hidden ? $("#pr-ask-logo").files[0] : null;
    if (!logoOk(logoFile)) return askErr("Use a JPG, PNG or WebP picture under 5 MB for the logo.");
    const btn = $("#pr-ask-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const rec = { kind, name: name.slice(0, 120), person: person.slice(0, 80), position: position.slice(0, 80), status: "pending", at: Date.now(),
        ...(old ? { replaces: old.slice(0, 200) } : {}), ...(kind === "org" && proof ? { proofUrl: proof.slice(0, 500) } : {}) };
      await fire().emailAsks.send(askEmail, rec);
      // the logo goes up once the ask exists (that's what lets this email keep a picture), then joins the ask
      if (logoFile) { try { const u = await uploadLogo(logoFile); if (u) await fire().emailAsks.send(askEmail, Object.assign({}, rec, { logo: u })); } catch (err) {} }
      await openAsk(askEmail, true);
      $("#pr-ask-status").scrollIntoView({ block: "center", behavior: "smooth" });
    } catch (ex) { askErr(ex && ex.code === "permission_denied" ? "The site didn't accept this. Sign out, sign in again with this email, then try once more." : "It couldn't be sent. Check your connection and try again."); }
    finally { btn.disabled = false; btn.textContent = "Send for approval"; }
  });
  const leaveAsk = async () => {
    askEmail = ""; $("#pr-ask").hidden = true;
    if (fire()) await fire().signOut().catch(() => {});
    try { google.accounts.id.disableAutoSelect(); } catch (err) {}
    show();
  };
  $("#pr-ask-out").addEventListener("click", leaveAsk);
  const startGoogle = () => {
    if (!fire()) { $("#pr-off").hidden = false; $("#pr-login").hidden = true; return; }
    if (!AUTH.googleClientId) { msg("Sign-in isn't available right now. Please try again in a few minutes."); return; }
    const go = () => {
      try {
        google.accounts.id.initialize({ client_id: AUTH.googleClientId, callback: onCredential, ux_mode: "popup", auto_select: false });   // no "hd" limit: the CSC office Gmail can sign in to check
        const slot = $("#pr-gsi"); slot.innerHTML = "";
        google.accounts.id.renderButton(slot, { theme: "filled_blue", size: "large", shape: "pill", text: "signin_with", width: 280 });
      } catch (err) { msg("Sign-in isn't available right now. Please try again in a few minutes."); }
    };
    if (window.google && google.accounts && google.accounts.id) { go(); return; }
    let sc = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (!sc) { sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; document.head.appendChild(sc); }
    sc.addEventListener("load", go);
    sc.addEventListener("error", () => msg("Sign-in isn't available right now. Check your connection and try again."));
  };

  /* ---------- the signed-in view ---------- */
  const STATUS = { pending: ["Waiting for approval", "is-pending"], approved: ["Posted", "is-ok"], declined: ["Not approved", "is-no"] };
  const paintMine = async () => {
    const ul = $("#pr-mine"); if (!me || !fire()) return;
    ul.innerHTML = '<li class="muted">Loading…</li>';
    try {
      // this email's requests, plus the ones other officers of the same council or organization sent
      const own = await fire().requests.mine(me.email);
      const team = me.csc ? [] : await fire().requests.group(me.org ? "org" : "council", me.council).catch(() => []);
      const byId = {}; [...own, ...team].forEach(r => { byId[r.id] = r; });
      const all = Object.values(byId), resent = new Set(all.map(r => r.resentFrom).filter(Boolean));
      mineList = all;
      const list = all.filter(r => !(r.status === "declined" && resent.has(r.id))).sort((a, b) => (b.at || 0) - (a.at || 0));
      const seenKey = "csc-seen-req:" + me.email; let seen = 0; try { seen = JSON.parse(localStorage.getItem(seenKey) || "0") || 0; } catch (err) {}
      const isNew = r => r.status !== "pending" && (r.decidedAt || 0) > seen && seen > 0;
      setTimeout(() => { try { localStorage.setItem(seenKey, JSON.stringify(Date.now())); } catch (err) {} }, 1500);   // seen now
      ul.innerHTML = list.length ? list.map(r => {
        const [label, cls] = STATUS[r.status] || STATUS.pending;
        return `<li class="pr-req">
          <div><strong>${esc(r.title)}</strong>${isNew(r) ? ' <span class="pr-new">New</span>' : ""}<span class="muted">${esc(r.when || "")}${r.submittedBy && r.submittedBy !== me.email ? ` · sent by ${esc(r.submittedBy)}` : ""}</span>
            ${r.status === "declined" && r.note ? `<span class="pr-note">${esc(r.note)}</span>` : ""}</div>
          <span class="pr-badge ${cls}">${label}</span>
          ${r.status === "pending" && r.submittedBy === me.email ? `<button type="button" class="admin-mini" data-pr-withdraw="${esc(r.id)}">Withdraw</button>` : ""}
          ${r.status === "declined" ? `<button type="button" class="btn btn-primary btn-sm" data-pr-edit="${esc(r.id)}">Edit and send again</button>` : ""}
        </li>`;
      }).join("") : `<li class="muted">${me && me.csc ? "You haven't sent any requests yet." : `There are no requests from your ${me && me.org ? "organization" : "council"} at the moment.`}</li>`;
    } catch (err) { ul.innerHTML = '<li class="muted">Your requests couldn\'t load. Sign out, sign in again, then try once more.</li>'; }
  };
  const show = () => {
    me = me || getSession();
    if (!me && askEmail) return;   // the register form stays open
    $("#pr-login").hidden = !!me; $("#pr-app").hidden = !me; $("#pr-ask").hidden = true;
    if (!me) { paintHead(); startGoogle(); return; }   // set up each time: other pages use the same Google button script
    $("#pr-council").textContent = me.council; $("#pr-email").textContent = me.email;
    $("#pr-csc").hidden = !me.csc;
    $("#pr-change").hidden = true;   // the profile card says how to change the email
    $("#pr-for").hidden = !me.csc;
    $("#pr-proof-req").hidden = false;
    $("#pr-proof-hint").textContent = me.csc
      ? "The organization's own post of the pubmat, like on their Facebook page. Approvers check it, and the event's button opens it."
      : `Your ${me.org ? "organization's" : "council's"} own post of the pubmat, like on its Facebook page. The CSC checks it before approving, and the event's button opens it.`;
    $("#pr-council").textContent = me.csc ? "UST Central Student Council" : me.council;
    $("#pr-app").classList.toggle("has-me", !me.csc);   // the card below names the council or organization
    paintAs();
    paintMe();
    paintMine();
  };
  // "your council / organization": its name and logo, and a way to send a new logo for approval
  const myLogo = () => {
    if (!me || me.csc) return "";
    if (me.org) { const k = knownOrg(me.council); return k && k.logo ? k.logo : ""; }
    const c = (D.lscDirectory || []).find(x => x && x.name === me.council); return (c && c.logo) || (D.lscLogos || {})[me.council] || "";
  };
  // owners and Admin: act as the CSC (sending an organization's event for it), or as any council or organization
  const paintAs = () => {
    const bar = $("#pr-as"); if (!bar) return;
    bar.hidden = !(me && me.full); if (bar.hidden) return;
    const sel = $("#pr-as-sel"), cur = me.csc ? "csc" : (me.org ? "org:" : "lsc:") + me.council;
    const lscs = (D.lscDirectory || []).filter(c => c && c.name).map(c => c.name), orgs = (D.orgDir || []).filter(o => o && o.name).map(o => o.name);
    sel.innerHTML = `<option value="csc">UST CSC (send an organization's event for it)</option>`
      + (lscs.length ? `<optgroup label="Local student councils">${lscs.map(n => `<option value="lsc:${esc(n)}">${esc(n)}</option>`).join("")}</optgroup>` : "")
      + (orgs.length ? `<optgroup label="Student organizations">${orgs.map(n => `<option value="org:${esc(n)}">${esc(n)}</option>`).join("")}</optgroup>` : "");
    sel.value = cur;
  };
  document.addEventListener("change", e => {
    if (!e.target || e.target.id !== "pr-as-sel" || !me || !me.full) return;
    const v = e.target.value;
    if (v === "csc") Object.assign(me, { csc: true, org: false, council: "UST Central Student Council" });
    else Object.assign(me, { csc: false, org: v.startsWith("org:"), council: v.slice(4) });
    setSession(me); editing = null; show();
  });
  // the council's or organization's own directory entry: logo and official page
  const myEntry = () => {
    if (!me || me.csc) return {};
    if (me.org) { const k = knownOrg(me.council) || {}; return { logo: k.logo || "", page: k.page || "" }; }
    const c = (D.lscDirectory || []).find(x => x && x.name === me.council) || {};
    return { logo: c.logo || (D.lscLogos || {})[me.council] || "", page: c.facebook || "", email: c.email || "" };
  };
  const paintMe = async () => {
    paintHead();
    const box = $("#pr-me"); if (!box) return;
    box.hidden = !me || me.csc; if (box.hidden) return;
    const e0 = myEntry(), lg = e0.logo, init = String(me.council || "").replace(/^(UST|The)\s+/i, "").split(/[\s-]+/).filter(w => /^[A-Za-z]/.test(w) && !/^(of|and|the|for)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "★";
    $("#pr-me-logo").innerHTML = lg ? `<img src="${esc(imgUrl(lg))}" alt="${esc(me.council)} logo">` : `<span aria-hidden="true">${esc(init)}</span>`;
    { const im = $("#pr-me-logo img"); if (im) im.addEventListener("error", () => { $("#pr-me-logo").innerHTML = `<span aria-hidden="true">${esc(init)}</span>`; }, { once: true }); }
    $("#pr-me-kind").textContent = me.org ? "Your organization" : "Your council";
    $("#pr-me-h").textContent = me.council;
    $("#pr-me-line").textContent = lg ? "Your logo shows in the directory and on your events in Events around campus and the Events spotlight." : "No logo yet. Add one in your directory details so it shows on your events.";
    const pg = $("#pr-me-page"); pg.hidden = !e0.page;
    if (e0.page) pg.innerHTML = `<strong>Official page:</strong> <a href="${esc(e0.page)}" target="_blank" rel="noopener">${esc(e0.page.replace(/^https:\/\/(www\.)?/i, "").slice(0, 60))} ↗</a>`;
    $("#pr-me-page-l").textContent = me.org ? "Official page" : "Facebook page";
    $("#pr-me-edit").hidden = !!me.full;
    { const n = $("#pr-me-admin"); if (n) n.hidden = !me.full; }
    $("#pr-me-mail").innerHTML = `<strong>Sign-in email:</strong> ${esc(me.email)}. Only your ${me.org ? "organization's" : "council's"} own email and its PRO's can sign in. New PRO or new email? Email the CSC to change it.`;
    const st = $("#pr-me-status"); st.hidden = true;
    try {
      const a = await fire().emailAsks.mine(me.email);
      if (a && (a.kind === "logo" || a.kind === "dir")) {
        const [label, cls] = ASK_STATUS[a.status] || ASK_STATUS.pending;
        st.innerHTML = `Directory update: <span class="pr-badge ${cls}">${label}</span>${a.status === "declined" && a.note ? ` <span class="pr-note">${esc(a.note)}</span>` : ""}`;
        st.hidden = a.status === "approved";
      }
    } catch (err) {}
  };
  const meForm = on => {
    const f = $("#pr-me-form"), b = $("#pr-me-edit"); f.hidden = !on; b.setAttribute("aria-expanded", String(on)); b.hidden = on;
    if (on) { const e0 = myEntry(); $("#pr-me-url").value = e0.page || ""; $("#pr-me-file").value = ""; $("#pr-me-prev").hidden = true; $("#pr-me-err").hidden = true; $("#pr-me-file").focus(); }
  };
  $("#pr-me-edit").addEventListener("click", () => meForm(true));
  $("#pr-me-cancel").addEventListener("click", () => meForm(false));
  $("#pr-me-file").addEventListener("change", () => { const f = $("#pr-me-file").files[0], p = $("#pr-me-prev"); if (!f || !logoOk(f)) { p.hidden = true; return; } p.src = URL.createObjectURL(f); p.hidden = false; });
  $("#pr-me-form").addEventListener("submit", async e => {
    e.preventDefault(); if (!me) return;
    const er = $("#pr-me-err"), say = t => { er.textContent = t; er.hidden = !t; };
    if (!fire()) return say("Sending works on the site's own address, ustcsc.com.");
    const f = $("#pr-me-file").files[0], url = $("#pr-me-url").value.trim(), e0 = myEntry();
    if (!logoOk(f)) return say("Use a JPG, PNG or WebP picture under 5 MB for the logo.");
    if (url && !/^https:\/\/\S+$/i.test(url)) return say("Use a full link for the page, starting with https://.");
    if (!f && url === (e0.page || "")) return say("Nothing changed. Pick a new logo or change the page link.");
    const btn = $("#pr-me-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const logo = f ? await uploadLogo(f) : "";
      if (f && !logo) throw new Error("upload");
      await fire().emailAsks.send(me.email, { kind: "dir", name: String(me.council).slice(0, 120), status: "pending", at: Date.now(),
        ...(logo ? { logo } : {}), ...(url && url !== (e0.page || "") ? { proofUrl: url.slice(0, 500) } : {}) });
      meForm(false);
      const st = $("#pr-me-status"); st.innerHTML = 'Directory update sent. <span class="pr-badge is-pending">Waiting for approval</span>'; st.hidden = false;
      if (f) $("#pr-me-logo").innerHTML = `<img src="${esc(URL.createObjectURL(f))}" alt=""><span class="pr-me-wait">Waiting</span>`;
    } catch (err) { say(err && err.code === "permission_denied" ? "The site didn't accept this. Sign out, sign in again, then try once more." : "It couldn't be sent. Check your connection and try again."); }
    finally { btn.disabled = false; btn.textContent = "Send for approval"; }
  });
  $("#pr-change-go").addEventListener("click", () => $("#pr-signout").click());
  $("#pr-signout").addEventListener("click", async () => {
    setSession(null); me = null; mineList = []; editing = null; const pe = $("#pr-editing"); if (pe) pe.hidden = true;
    if (fire()) await fire().signOut().catch(() => {});
    try { google.accounts.id.disableAutoSelect(); } catch (err) {}
    show();
  });
  const imgUrl = u => /^fsimg:/i.test(u || "") ? (window.CSC_IMG ? window.CSC_IMG(u) : "") : ((window.CSC_ASSETS || {})[u] || u);
  const setEditing = r => {
    editing = r ? { id: r.id, image: r.image, imageAlt: r.imageAlt || "" } : null;
    const box = $("#pr-editing");
    if (!r) { box.hidden = true; $("#pr-send").textContent = "Send for approval"; return; }
    box.innerHTML = `<strong>Editing “${esc(r.title)}”</strong>${r.note ? `<span>The note said: ${esc(r.note)}</span>` : ""}<span>Change what's needed, then send it again. The same pubmat is kept unless you choose a new one.</span>
      <button type="button" class="admin-mini" id="pr-edit-cancel">Cancel editing</button>`;
    box.hidden = false; $("#pr-send").textContent = "Send again for approval";
  };
  const fillFrom = r => {
    const f = $("#pr-form"); f.reset();
    const put = (id, v) => { const el = $(id); if (el) el.value = v || ""; };
    put("#pr-title", r.title); put("#pr-proof", r.proofUrl || r.link); put("#pr-alt", r.imageAlt); put("#pr-text", r.text);
    put("#pr-date", r.date); put("#pr-until", r.showUntil); put("#pr-when", r.when);   // the date line comes back as it was
    if (r.when) { const d = f.querySelector("details.pr-more"); if (d) d.open = true; }
    const cta = f.querySelector(`input[name="pr-cta"][value="${r.ctaLabel === "Register" ? "Register" : "Learn more"}"]`); if (cta) cta.checked = true;
    const sp = $("#pr-spot"); if (sp) sp.checked = !!r.spotlight;
    if (me.csc) { put("#pr-org", r.org); put("#pr-org-contact", r.orgContact); }
    const pv = $("#pr-preview"), u = imgUrl(r.image); if (u) { pv.src = u; pv.hidden = false; }
    setEditing(r); paintWhen();
    $("#pr-editing").scrollIntoView({ block: "start", behavior: "smooth" });
  };
  document.addEventListener("click", e => { if (e.target.closest("#pr-edit-cancel")) { setEditing(null); $("#pr-form").reset(); $("#pr-preview").hidden = true; paintWhen(); } });
  $("#pr-mine").addEventListener("click", async e => {
    const ed = e.target.closest("[data-pr-edit]");
    if (ed) { const r = mineList.find(x => x.id === ed.dataset.prEdit); if (r) fillFrom(r); return; }
    const b = e.target.closest("[data-pr-withdraw]"); if (!b || !fire()) return;
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Click again to withdraw"; return; }
    b.disabled = true;
    try { await fire().requests.remove(b.dataset.prWithdraw); } catch (err) {}
    paintMine();
  });

  /* ---------- the pubmat: shrunk on this device before it's sent ---------- */
  const shrink = file => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1800, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error("photo")), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("photo")); };
    img.src = url;
  });
  $("#pr-image").addEventListener("change", () => {
    const f = $("#pr-image").files[0], pv = $("#pr-preview");
    if (!f) { pv.hidden = true; return; }
    pv.src = URL.createObjectURL(f); pv.hidden = false;
  });

  /* ---------- help for councils whose email doesn't work or has changed ---------- */
  const helpMail = () => String(((window.CSC_DATA || {}).promoAsk || {}).helpEmail || ((window.CSC_DATA || {}).contact || {}).main || "csc@ust.edu.ph").trim();
  const paintHelp = () => {
    const a = document.getElementById("pr-help-mail"); if (!a) return;
    const to = helpMail();
    const body = "Council or organization:\nEmail you tried to sign in with:\nName and position of the officer sending this:\n\nWhat happened when you tried to sign in:\n";
    a.textContent = to;
    a.href = `mailto:${to}?subject=${encodeURIComponent("Sign-in email for Promote Your Event")}&body=${encodeURIComponent(body)}`;
  };
  paintHelp();
  document.addEventListener("csc-rendered", paintHelp);

  /* ---------- the date line: built from the first and last day, the times and the place ---------- */
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
  const dayTxt = (a, b) => {
    const [y1, m1, d1] = a.split("-").map(Number);
    if (!isDay(b) || b === a) return `${MON[m1 - 1]} ${d1}, ${y1}`;
    const [y2, m2, d2] = b.split("-").map(Number);
    if (y1 === y2 && m1 === m2) return `${MON[m1 - 1]} ${d1}-${d2}, ${y1}`;
    if (y1 === y2) return `${MON[m1 - 1]} ${d1} to ${MON[m2 - 1]} ${d2}, ${y1}`;
    return `${MON[m1 - 1]} ${d1}, ${y1} to ${MON[m2 - 1]} ${d2}, ${y2}`;
  };
  const timeTxt = t => { if (!t) return ""; let [h, m] = t.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return m ? `${h}:${String(m).padStart(2, "0")} ${ap}` : `${h} ${ap}`; };
  const tv = id => { const e = $(id); return e ? e.value.trim().replace(/\s+/g, " ") : ""; };
  // more than one place: "A and B", or "A, B and C"
  const MAX_PLACES = 4;
  const placeList = () => [...document.querySelectorAll("#pr-places-box input")].map(i => i.value.trim().replace(/\s+/g, " ")).filter(Boolean);
  const placeTxt = () => { const l = [...new Set(placeList())]; return l.length < 2 ? (l[0] || "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`; };
  const syncPlaceAdd = () => { const b = $("#pr-place-add"); if (b) b.hidden = document.querySelectorAll("#pr-places-box input").length >= MAX_PLACES; };
  const addPlace = (v, focus) => {
    const box = $("#pr-places-box"); if (!box || box.querySelectorAll("input").length >= MAX_PLACES) return;
    const row = document.createElement("span"); row.className = "pr-place-row";
    const n = box.querySelectorAll("input").length + 1;
    row.innerHTML = `<input type="text" maxlength="90" list="pr-places" autocomplete="off" placeholder="Place ${n}" aria-label="Place ${n}"><button type="button" class="pr-place-x" aria-label="Remove place ${n}">×</button>`;
    const inp = row.querySelector("input"); inp.value = v || "";
    inp.addEventListener("input", paintWhen); inp.addEventListener("change", paintWhen);
    row.querySelector(".pr-place-x").addEventListener("click", () => { row.remove(); syncPlaceAdd(); paintWhen(); });
    box.appendChild(row); syncPlaceAdd(); if (focus) inp.focus(); paintWhen();
  };
  const clearPlaces = () => { document.querySelectorAll("#pr-places-box .pr-place-row").forEach(r => r.remove()); syncPlaceAdd(); };
  document.addEventListener("click", e => { if (e.target.closest("#pr-place-add")) addPlace("", true); });
  document.addEventListener("reset", e => { if (e.target && e.target.id === "pr-form") setTimeout(() => { clearPlaces(); paintWhen(); }, 0); }, true);
  const whenLine = () => {
    const own = tv("#pr-when"); if (own) return own;
    const a = $("#pr-date").value, b = $("#pr-end").value, t1 = $("#pr-t1").value, t2 = $("#pr-t2").value, place = placeTxt();
    if (!isDay(a)) return "";
    const times = t1 && t2 ? `${timeTxt(t1)} to ${timeTxt(t2)}` : timeTxt(t1);
    return [dayTxt(a, b), times, place].filter(Boolean).join(" · ");
  };
  const paintWhen = () => {
    const t = $("#pr-when-text"); if (!t) return;
    const line = whenLine();
    t.textContent = line || "Pick the first day and the place.";
    $("#pr-when-preview").classList.toggle("is-empty", !line);
    const end = $("#pr-end"), a = $("#pr-date").value;
    if (end) end.min = a || "";
    const u = $("#pr-until"); if (u) u.min = $("#pr-end").value || a || "";
  };
  ["#pr-date", "#pr-end", "#pr-t1", "#pr-t2", "#pr-place", "#pr-when"].forEach(id => { const el = $(id); if (el) { el.addEventListener("input", paintWhen); el.addEventListener("change", paintWhen); } });
  { const d = $("#pr-date"); if (d) { const n = new Date(Date.now() + 8 * 36e5); d.min = n.toISOString().slice(0, 10); } }
  paintWhen();

  /* ---------- sending ---------- */
  const err = t => { const e = $("#pr-err"); e.textContent = t; e.hidden = !t; if (t) e.scrollIntoView({ block: "center", behavior: "smooth" }); };
  const val = id => $(id).value.trim().replace(/\s+/g, " ");
  $("#pr-form").addEventListener("submit", async e => {
    e.preventDefault();
    if (!me || !fire()) return;
    err(""); $("#pr-done").hidden = true;
    const f = $("#pr-image").files[0], title = val("#pr-title"), day1 = $("#pr-date").value;
    const last = $("#pr-end").value, t1 = $("#pr-t1").value, t2 = $("#pr-t2").value, place = placeTxt(), own = val("#pr-when");
    const until = $("#pr-until").value || last || day1, when = whenLine();
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    if (!title) return err("Add the event's name.");
    if (!f && !(editing && editing.image)) return err("Add the event's pubmat.");
    if (f && !/^image\/(jpeg|png|webp)$/.test(f.type)) return err("Use a JPG, PNG or WebP picture for the pubmat.");
    if (f && f.size > MAX_MB * 1024 * 1024) return err(`The pubmat is over ${MAX_MB} MB. Use a smaller file.`);
    const org = me.csc ? val("#pr-org") : "", orgContact = me.csc ? val("#pr-org-contact") : "";
    if (me.csc && !org) return err("Add the name of the organization you're sending this for.");
    if (me.csc && !orgContact) return err("Add the organization's contact email, so the CSC can reach them about this event.");
    if (orgContact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgContact)) return err("Check the organization's contact email.");
    const proof = val("#pr-proof");
    if (!proof) return err(me.csc ? "Add the link to the organization's official post of the pubmat, so approvers can check the event." : "Add the link to your council's official post of the pubmat, so the CSC can check the event.");
    if (proof && !/^https:\/\/\S+$/i.test(proof)) return err("Use a full link for the official post, starting with https://.");
    if (!isDay(day1)) return err("Pick the event's first day.");
    if (last && last < day1) return err("The last day can't be before the first day.");
    if (t2 && !t1) return err("Add the start time too, or clear the end time.");
    if (t1 && t2 && t2 <= t1 && (!last || last === day1)) return err("The end time should be after the start time.");
    if (!place && !own) return err("Add the place, or type Online.");
    if (when.length > 160) return err("The date, time and places are too long to show. Use shorter place names, or fewer places.");
    if (!isDay(until)) return err("Pick the day the promo should stay up until.");
    if (until < day1) return err("Show until can't be before the event's first day.");
    if (until < today) return err("This event has already ended. Check the dates.");
    if (when.length > 160) return err("The date line is too long. Shorten the place.");
    const btn = $("#pr-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      let up = null;
      if (f) { const assets = await fire().use("assets"); up = assets && await assets.upload(await shrink(f), { type: "image/jpeg" }); }
      else up = { url: editing.image };   // sending again with the same pubmat
      if (!up || !up.url) throw Object.assign(new Error("upload"), { code: "upload" });
      await fire().requests.submit({
        title, image: up.url, imageAlt: val("#pr-alt").slice(0, 200), when: when.slice(0, 160), text: val("#pr-text").slice(0, 300),
        link: proof.slice(0, 500), ctaLabel: ((document.querySelector('input[name="pr-cta"]:checked') || {}).value || "Learn more").slice(0, 40), date: day1, showUntil: until, spotlight: !!($("#pr-spot") && $("#pr-spot").checked), council: me.csc || me.org ? "" : me.council.slice(0, 200),
        ...(me.csc ? { org: org.slice(0, 120), orgContact: orgContact.slice(0, 200) } : me.org ? { org: me.council.slice(0, 120) } : {}),
        ...(proof ? { proofUrl: proof.slice(0, 500) } : {}),
        submittedBy: me.email, status: "pending", at: Date.now(), ...(editing ? { resentFrom: editing.id } : {})
      });
      const wasEditing = !!editing; setEditing(null);
      $("#pr-form").reset(); $("#pr-preview").hidden = true; paintWhen();
      const d = $("#pr-done"); d.textContent = wasEditing ? "Sent again. The CSC will review it; its status shows below." : "Sent. The CSC will review your request; its status shows below."; d.hidden = false;
      paintMine();
    } catch (ex) {
      err(ex && ex.code === "permission_denied"
        ? `The site didn't accept this request. Sign out and sign in again with your ${me && me.org ? "organization's" : "council's"} email, then try once more.`
        : "Your request couldn't be sent. Check your connection and try again.");
    } finally { btn.disabled = false; btn.textContent = editing ? "Send again for approval" : "Send for approval"; }
  });

  /* ---------- open when the page is opened ---------- */
  const onRoute = () => { if ((location.hash.replace("#", "").split("/")[0]) === "promote") show(); };
  addEventListener("hashchange", onRoute);
  onRoute();
})();
