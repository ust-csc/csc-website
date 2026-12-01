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
  // CSC sign-ins send events for student organizations (referrals): Marketing staff, and anyone who approves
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
    if (!council && !csc) { msg(`${email} isn't listed for a local student council in the Office directory. Email ${helpMail()} to have your council's email added or changed.`); return; }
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
      }).join("") : `<li class="muted">${me && me.csc ? "You haven't sent any requests yet." : "There are no requests from your council at the moment."}</li>`;
    } catch (err) { ul.innerHTML = '<li class="muted">Your requests couldn\'t load. Sign out, sign in again, then try once more.</li>'; }
  };
  const show = () => {
    me = me || getSession();
    $("#pr-login").hidden = !!me; $("#pr-app").hidden = !me;
    if (!me) { startGoogle(); return; }   // set up each time: other pages use the same Google button script
    $("#pr-council").textContent = me.council; $("#pr-email").textContent = me.email;
    $("#pr-csc").hidden = !me.csc;
    $("#pr-for").hidden = !me.csc;
    $("#pr-proof-req").hidden = false;
    $("#pr-proof-hint").textContent = me.csc
      ? "The organization's own post of the pubmat, like on their Facebook page. Approvers check it, and the event's button opens it."
      : "Your council's own post of the pubmat, like on its Facebook page. The CSC checks it before approving, and the event's button opens it.";
    $("#pr-council").textContent = me.csc ? "UST Central Student Council" : me.council;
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

  /* ---------- help for councils whose email doesn't work or has changed ---------- */
  const helpMail = () => String(((window.CSC_DATA || {}).promoAsk || {}).helpEmail || ((window.CSC_DATA || {}).contact || {}).main || "csc@ust.edu.ph").trim();
  const paintHelp = () => {
    const a = document.getElementById("pr-help-mail"); if (!a) return;
    const to = helpMail();
    const body = "Council:\nNew or working council email:\nName and position of the officer sending this:\n\nWhat happened when you tried to sign in:\n";
    a.textContent = to;
    a.href = `mailto:${to}?subject=${encodeURIComponent("Council email for Promote your event")}&body=${encodeURIComponent(body)}`;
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
  const whenLine = () => {
    const own = tv("#pr-when"); if (own) return own;
    const a = $("#pr-date").value, b = $("#pr-end").value, t1 = $("#pr-t1").value, t2 = $("#pr-t2").value, place = tv("#pr-place");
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
    const last = $("#pr-end").value, t1 = $("#pr-t1").value, t2 = $("#pr-t2").value, place = val("#pr-place"), own = val("#pr-when");
    const until = $("#pr-until").value || last || day1, when = whenLine();
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    if (!title) return err("Add the event's name.");
    if (!f) return err("Add the event's pubmat.");
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return err("Use a JPG, PNG or WebP picture for the pubmat.");
    if (f.size > MAX_MB * 1024 * 1024) return err(`The pubmat is over ${MAX_MB} MB. Use a smaller file.`);
    const org = me.csc ? val("#pr-org") : "", orgContact = me.csc ? val("#pr-org-contact") : "";
    if (me.csc && !org) return err("Add the name of the organization you're sending this for.");
    if (orgContact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgContact)) return err("Check the organization's contact email.");
    const proof = val("#pr-proof");
    if (!proof) return err(me.csc ? "Add the link to the organization's official post of the pubmat, so approvers can check the event." : "Add the link to your council's official post of the pubmat, so the CSC can check the event.");
    if (proof && !/^https:\/\/\S+$/i.test(proof)) return err("Use a full link for the official post, starting with https://.");
    if (!isDay(day1)) return err("Pick the event's first day.");
    if (last && last < day1) return err("The last day can't be before the first day.");
    if (t2 && !t1) return err("Add the start time too, or clear the end time.");
    if (t1 && t2 && t2 <= t1 && (!last || last === day1)) return err("The end time should be after the start time.");
    if (!place && !own) return err("Add the place, or type Online.");
    if (!isDay(until)) return err("Pick the day the promo should stay up until.");
    if (until < day1) return err("Show until can't be before the event's first day.");
    if (until < today) return err("This event has already ended. Check the dates.");
    if (when.length > 160) return err("The date line is too long. Shorten the place.");
    const btn = $("#pr-send"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const assets = await fire().use("assets");
      const up = assets && await assets.upload(await shrink(f), { type: "image/jpeg" });
      if (!up || !up.url) throw Object.assign(new Error("upload"), { code: "upload" });
      await fire().requests.submit({
        title, image: up.url, imageAlt: val("#pr-alt").slice(0, 200), when: when.slice(0, 160), text: val("#pr-text").slice(0, 300),
        link: proof.slice(0, 500), ctaLabel: ((document.querySelector('input[name="pr-cta"]:checked') || {}).value || "Learn more").slice(0, 40), date: day1, showUntil: until, spotlight: !!($("#pr-spot") && $("#pr-spot").checked), council: me.csc ? "" : me.council.slice(0, 200),
        ...(me.csc ? { org: org.slice(0, 120), orgContact: orgContact.slice(0, 200) } : {}),
        ...(proof ? { proofUrl: proof.slice(0, 500) } : {}),
        submittedBy: me.email, status: "pending", at: Date.now()
      });
      $("#pr-form").reset(); $("#pr-preview").hidden = true; paintWhen();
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
