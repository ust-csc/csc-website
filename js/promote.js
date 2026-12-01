/* UST CSC Website - "Promote your event" for local student councils.
 *
 * A council signs in with its UST email from the Council Directory, sends its pubmat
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
  let me = null;

  const fire = () => window.CSC_FIRE && window.CSC_FIRE.requests ? window.CSC_FIRE : null;
  const councilOf = email => (D.lscDirectory || []).find(c => c && String(c.email || "").trim().toLowerCase() === email);
  // CSC owners, Admin and Promoted events access (like the Marketing Director) can sign in here too, to check the page
  const sha = async t => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, "0")).join("");
  const isCscStaff = async email => {
    const A = (D.members && D.members.admin) || {}, h = await sha(email);
    return [A.ownerSha256, A.adminSha256, A.promoSha256].some(l => Array.isArray(l) && l.includes(h));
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
    if (!council && !csc) { msg(`${email} isn't listed for a local student council in the Office directory. Email ${D.contact.main} to have your council's email added.`); return; }
    msg("");
    if (fire()) await fire().signIn(resp.credential);
    me = { email, council: council ? council.name : "UST Central Student Council", csc: !!csc, exp: Date.now() + 8 * 3600e3 };
    setSession(me); show();
  };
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
      const list = (await fire().requests.mine(me.email)).sort((a, b) => (b.at || 0) - (a.at || 0));
      ul.innerHTML = list.length ? list.map(r => {
        const [label, cls] = STATUS[r.status] || STATUS.pending;
        return `<li class="pr-req">
          <div><strong>${esc(r.title)}</strong><span class="muted">${esc(r.when || "")}</span>
            ${r.status === "declined" && r.note ? `<span class="pr-note">${esc(r.note)}</span>` : ""}</div>
          <span class="pr-badge ${cls}">${label}</span>
          ${r.status === "pending" ? `<button type="button" class="admin-mini" data-pr-withdraw="${esc(r.id)}">Withdraw</button>` : ""}
        </li>`;
      }).join("") : '<li class="muted">There are no requests from your council at the moment.</li>';
    } catch (err) { ul.innerHTML = '<li class="muted">Your requests couldn\'t load. Sign out, sign in again, then try once more.</li>'; }
  };
  const show = () => {
    me = me || getSession();
    $("#pr-login").hidden = !!me; $("#pr-app").hidden = !me;
    if (!me) { startGoogle(); return; }   // set up each time: other pages use the same Google button script
    $("#pr-council").textContent = me.council; $("#pr-email").textContent = me.email;
    $("#pr-csc").hidden = !me.csc;
    paintMine();
  };
  $("#pr-signout").addEventListener("click", async () => {
    setSession(null); me = null;
    if (fire()) await fire().signOut().catch(() => {});
    try { google.accounts.id.disableAutoSelect(); } catch (err) {}
    show();
  });
  $("#pr-mine").addEventListener("click", async e => {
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

  /* ---------- sending ---------- */
  const err = t => { const e = $("#pr-err"); e.textContent = t; e.hidden = !t; if (t) e.scrollIntoView({ block: "center", behavior: "smooth" }); };
  const val = id => $(id).value.trim().replace(/\s+/g, " ");
  $("#pr-form").addEventListener("submit", async e => {
    e.preventDefault();
    if (!me || !fire()) return;
    err(""); $("#pr-done").hidden = true;
    const f = $("#pr-image").files[0], title = val("#pr-title"), when = val("#pr-when"), until = $("#pr-until").value, link = val("#pr-link");
    if (!title) return err("Add the event's name.");
    if (!f) return err("Add the event's pubmat.");
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return err("Use a JPG, PNG or WebP picture for the pubmat.");
    if (f.size > MAX_MB * 1024 * 1024) return err(`The pubmat is over ${MAX_MB} MB. Use a smaller file.`);
    if (!when) return err("Add the date, time and place.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return err("Pick the day the promo should stay up until.");
    if (link && !/^https:\/\/\S+$/i.test(link)) return err("Use a full link starting with https://, or leave the button link empty.");
    const btn = $("#pr-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const assets = await fire().use("assets");
      const up = assets && await assets.upload(await shrink(f), { type: "image/jpeg" });
      if (!up || !up.url) throw Object.assign(new Error("upload"), { code: "upload" });
      await fire().requests.submit({
        title, image: up.url, imageAlt: val("#pr-alt").slice(0, 200), when: when.slice(0, 160), text: val("#pr-text").slice(0, 300),
        link: link.slice(0, 500), ctaLabel: val("#pr-cta").slice(0, 40), showUntil: until, council: me.council.slice(0, 200),
        submittedBy: me.email, status: "pending", at: Date.now()
      });
      $("#pr-form").reset(); $("#pr-preview").hidden = true;
      const d = $("#pr-done"); d.textContent = "Sent. The CSC will review your request; its status shows below."; d.hidden = false;
      paintMine();
    } catch (ex) {
      err(ex && ex.code === "permission_denied"
        ? "The site didn't accept this request. Sign out and sign in again with your council's email, then try once more."
        : "Your request couldn't be sent. Check your connection and try again.");
    } finally { btn.disabled = false; btn.textContent = "Send for approval"; }
  });

  /* ---------- open when the page is opened ---------- */
  const onRoute = () => { if ((location.hash.replace("#", "").split("/")[0]) === "promote") show(); };
  addEventListener("hashchange", onRoute);
  onRoute();
})();
