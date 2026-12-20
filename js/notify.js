/* UST CSC Website - notifications on the site itself.
 *
 * Approvers (the PRO, PRO coordinators, owners; Promoted events access for event requests):
 *   a red count on the Members button and a gold bar under the header with what's waiting.
 * Staff who sent changes for approval: a bar when one is approved or not approved.
 * Councils and organizations signed in on Promote Your Event: a bar when a request is decided.
 * Students get "New" marks on posts (main.js). Emails and Google Chat come from tools/notify.gs.
 */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const F = () => window.CSC_FIRE && window.CSC_FIRE.approvals && !(window.claude && typeof window.claude.use === "function") ? window.CSC_FIRE : null;
  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const lscSession = () => { try { const s = JSON.parse(sessionStorage.getItem("csc-lsc-session") || "null"); return s && s.exp > Date.now() ? s : null; } catch (e) { return null; } };
  const plural = (n, a, b) => `${n} ${n === 1 ? a : (b || a + "s")}`;
  let busy = false, last = null;

  /* ---------- what to show ---------- */
  let items = [];   // the bell's list: [{ id, title, sub, href, go, tone }]
  const check = async () => {
    if (busy || document.hidden) return;
    items = [];
    const fire = F();
    const A = window.CSC_ACCESS || null, lsc = lscSession();
    if (!fire || (!(A && A.email) && !lsc)) { paint(null); return; }
    busy = true;
    try {
      if (!(await fire.signedIn().catch(() => false))) { paint(null); return; }
      // approvers: everything waiting for them
      if (A && A.email && (A.owner || A.admin || A.promo)) {
        const full = A.owner || A.admin;
        const [ap, rq, ea] = await Promise.all([
          full ? fire.approvals.all().catch(() => []) : [],
          fire.requests.all().catch(() => []),
          fire.emailAsks ? fire.emailAsks.all().catch(() => []) : []]);
        const p1 = ap.filter(x => x.status === "pending"), p2 = rq.filter(x => x.status === "pending"), p3 = ea.filter(x => x.status === "pending");
        const n = p1.length + p2.length + p3.length;
        const bits = [];
        if (p1.length) { const who = [...new Set(p1.map(x => x.byName || String(x.by || "").split("@")[0]))]; bits.push(`${plural(p1.length, "change")} from ${who.slice(0, 2).join(" and ")}${who.length > 2 ? " and others" : ""}`); }
        if (p2.length) bits.push(plural(p2.length, "event request"));
        if (p3.length) bits.push(plural(p3.length, "email ask"));
        const go = p1.length ? "approvals" : p2.length ? "promoRequests" : "orgs";
        p1.forEach(x => items.push({ id: "apr:" + x.id, title: x.label || x.key, sub: "Change from " + (x.byName || x.by), go: "approvals", tone: "wait" }));
        p2.forEach(x => items.push({ id: "req:" + x.id, title: x.title, sub: "Event request from " + (x.org || x.council || x.submittedBy), go: "promoRequests", tone: "wait" }));
        p3.forEach(x => items.push({ id: "ask:" + x.id, title: x.name, sub: (x.replaces ? "Email change · " : "New sign-in email · ") + x.email, go: "orgs", tone: "wait" }));
        paint(n ? { kind: "approver", count: n, title: `${n} waiting for your approval`, line: bits.join(" · "), go, label: "Open Approvals" } : null);
        return;
      }
      // staff: changes they sent that were decided since they last looked
      if (A && A.email && A.staff) {
        const mine = await fire.approvals.mine(A.email).catch(() => []);
        const key = "csc-seen-appr:" + A.email, seen = store.get(key) || 0;
        const fresh = mine.filter(x => x.status !== "pending" && (x.decidedAt || 0) > seen);
        mine.filter(x => x.status !== "pending").sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0)).slice(0, 6)
          .forEach(x => items.push({ id: "mine:" + x.id + ":" + x.status, title: x.label || x.key, sub: x.status === "approved" ? "Your change was approved" : "Not approved" + (x.note ? ": " + x.note : ""), go: x.key, tone: x.status === "approved" ? "ok" : "no", at: x.decidedAt }));
        mine.filter(x => x.status === "pending").forEach(x => items.push({ id: "mine:" + x.id + ":p", title: x.label || x.key, sub: "Waiting for approval", go: x.key, tone: "wait" }));
        if (!seen) { store.set(key, Date.now()); paint(null); return; }   // first time on this device: start counting from now
        const ok = fresh.filter(x => x.status === "approved").length, no = fresh.length - ok;
        paint(fresh.length ? { kind: "staff", count: fresh.length, seenKey: key,
          title: no ? `${plural(no, "change")} you sent ${no === 1 ? "was" : "were"} not approved` : `${plural(ok, "change")} you sent ${ok === 1 ? "is" : "are"} now live`,
          line: fresh.slice(0, 3).map(x => `${x.label || x.key}: ${x.status === "approved" ? "approved" : "not approved"}`).join(" · "), go: (fresh.find(x => x.status !== "approved") || fresh[0]).key, label: "See details" } : null);
        return;
      }
      // councils and organizations: event requests decided since they last looked
      if (lsc) {
        const mine = await fire.requests.mine(lsc.email).catch(() => []);
        const key = "csc-seen-req:" + lsc.email, seen = store.get(key) || 0;
        mine.sort((a, b) => (b.decidedAt || b.at || 0) - (a.decidedAt || a.at || 0)).slice(0, 8).forEach(x => items.push({ id: "pr:" + x.id + ":" + x.status, title: x.title,
          sub: x.status === "approved" ? "Posted on the Events page" : x.status === "declined" ? "Not approved" + (x.note ? ": " + x.note : "") : "Waiting for approval", href: "#promote", tone: x.status === "approved" ? "ok" : x.status === "declined" ? "no" : "wait" }));
        if (!seen) { store.set(key, Date.now()); paint(null); return; }
        const fresh = mine.filter(x => x.status !== "pending" && (x.decidedAt || 0) > seen);
        const ok = fresh.filter(x => x.status === "approved").length, no = fresh.length - ok;
        paint(fresh.length ? { kind: "lsc", count: fresh.length, seenKey: key,
          title: ok && !no ? `${ok === 1 ? `“${fresh[0].title}” is` : plural(ok, "event") + " are"} now posted` : `${plural(no, "request")} ${no === 1 ? "was" : "were"} not approved`,
          line: fresh.slice(0, 3).map(x => `${x.title}: ${x.status === "approved" ? "posted" : "not approved"}`).join(" · "), href: "#promote", label: "See your requests" } : null);
      }
    } finally { busy = false; }
  };

  /* ---------- the count on the Members button and the bar under the header ---------- */
  const paint = n => {
    last = n;
    paintBell();
    let bar = $("#nb-bar");
    const hidden = (() => { try { return sessionStorage.getItem("csc-nb-hide") === (n && n.title); } catch (e) { return false; } })();
    const route = location.hash.replace("#", "").split("/")[0];
    // no bar on the page that already shows it
    const here = n && ((n.go && route === "admin") || (n.href === "#promote" && route === "promote"));
    if (!n || hidden || here) { if (bar) bar.remove(); if (n && here && n.seenKey) store.set(n.seenKey, Date.now()); return; }
    const ICON = { approver: '<path d="M12 3a6 6 0 0 0-6 6v3.2L4.3 15a1 1 0 0 0 .9 1.5h13.6a1 1 0 0 0 .9-1.5L18 12.2V9a6 6 0 0 0-6-6zM9.5 18.5a2.5 2.5 0 0 0 5 0"/>' };
    const html = `<div class="nb-in wrap"><span class="nb-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON.approver}</svg>${n.count ? `<b>${n.count > 9 ? "9+" : n.count}</b>` : ""}</span><div class="nb-txt"><strong>${esc(n.title)}</strong>${n.line ? `<span>${esc(n.line)}</span>` : ""}</div>
      <a class="nb-go" href="${esc(n.href || "#admin")}" ${n.go ? `data-nb-go="${esc(n.go)}"` : ""}>${esc(n.label)}</a>
      <button type="button" class="nb-x" aria-label="Hide this notice">×</button></div>`;
    if (!bar) {
      bar = document.createElement("div"); bar.id = "nb-bar"; bar.className = "nb-bar"; bar.setAttribute("role", "status");
      const hd = $(".site-header"); (hd && hd.parentNode ? hd.parentNode.insertBefore(bar, hd.nextSibling) : document.body.prepend(bar));
    }
    bar.innerHTML = html;
  };
  document.addEventListener("click", e => {
    const go = e.target.closest("[data-nb-go]");
    if (go) { try { sessionStorage.setItem("csc-admin-go", go.dataset.nbGo); } catch (err) {} if (window.CSC_ADMIN_GO) setTimeout(() => window.CSC_ADMIN_GO(go.dataset.nbGo), 50); }
    if (go || e.target.closest(".nb-go")) { if (last && last.seenKey) store.set(last.seenKey, Date.now()); }
    if (e.target.closest('#admin-editor [data-act^="apr-"], #admin-editor [data-act^="rq-"], #admin-editor [data-act^="og-"]')) soon(2500);   // a decision changes the count
    if (e.target.closest(".nb-x")) { try { sessionStorage.setItem("csc-nb-hide", (last && last.title) || ""); } catch (err) {} if (last && last.seenKey) store.set(last.seenKey, Date.now()); const b = $("#nb-bar"); if (b) b.remove(); }
  });

  /* ---------- the bell in the header: everything in one list ---------- */
  const TONE = { wait: ["Waiting", "is-pending"], ok: ["Done", "is-ok"], no: ["Not approved", "is-no"], new: ["New", "is-new"] };
  const seenIds = () => new Set(store.get("csc-bell-seen") || []);
  const paintBell = () => {
    const btn = $("#bell-btn"), list = $("#bell-list"); if (!btn || !list) return;
    const posts = (window.CSC_NEW_POSTS ? window.CSC_NEW_POSTS() : []).map(p => Object.assign({ tone: "new" }, p));
    const msgs = window.CSC_INBOX_ITEMS ? window.CSC_INBOX_ITEMS() : [];   // students' messages and the committee's replies (inbox.js)
    const all = [...items, ...msgs, ...posts], seen = seenIds();
    const A = window.CSC_ACCESS || null, signed = (A && A.email) || lscSession() || (window.CSC_INBOX_SIGNED && window.CSC_INBOX_SIGNED());
    btn.hidden = !all.length && !signed;
    // the count: things waiting for this approver, plus anything not opened yet
    const count = all.filter(x => /^(apr|req|ask):/.test(x.id) || !seen.has(x.id)).length;
    const c = btn.querySelector(".bell-count"); c.hidden = !count; c.textContent = count > 9 ? "9+" : count;
    btn.setAttribute("aria-label", count ? `Notifications, ${count} new` : "Notifications");
    btn.classList.toggle("has-new", !!count);
    list.innerHTML = all.length ? all.map(x => {
      const [lab, cls] = TONE[x.tone] || TONE.new, unread = !seen.has(x.id);
      return `<li class="${unread ? "is-unread" : ""}"><a href="${esc(x.href || "#admin")}"${x.go ? ` data-nb-go="${esc(x.go)}"` : ""}>
        <span class="bell-txt"><strong>${esc(x.title)}</strong><span>${esc(x.sub || "")}</span></span><span class="pr-badge ${cls}">${lab}</span></a></li>`;
    }).join("") : '<li class="bell-empty">You\'re all caught up.</li>';
  };
  const openBell = on => {
    const btn = $("#bell-btn"), pnl = $("#bell-panel"); if (!btn || !pnl) return;
    pnl.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) {
      paintBell();
      const ids = [...items, ...(window.CSC_INBOX_ITEMS ? window.CSC_INBOX_ITEMS() : []), ...(window.CSC_NEW_POSTS ? window.CSC_NEW_POSTS() : [])].map(x => x.id);
      store.set("csc-bell-seen", [...new Set([...(store.get("csc-bell-seen") || []), ...ids])].slice(-300));   // opened: no longer new
      setTimeout(() => { const c = btn.querySelector(".bell-count"); if (c && !(last && last.kind === "approver")) c.hidden = true; btn.classList.remove("has-new"); }, 400);
      const f = pnl.querySelector("a, button"); if (f) f.focus();
    }
  };
  document.addEventListener("click", e => {
    if (e.target.closest("#bell-btn")) { openBell($("#bell-panel").hidden); return; }
    if (e.target.closest(".bell-close") || (e.target.closest("#bell-list a"))) { openBell(false); if (!e.target.closest("#bell-list a")) $("#bell-btn").focus(); return; }
    if (!e.target.closest("#bell-panel")) { const p = $("#bell-panel"); if (p && !p.hidden) openBell(false); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { const p = $("#bell-panel"); if (p && !p.hidden) { openBell(false); $("#bell-btn").focus(); } } });
  document.addEventListener("csc-rendered", () => setTimeout(paintBell, 300));
  document.addEventListener("csc-inbox", () => paintBell());
  setTimeout(paintBell, 1200);

  /* ---------- when to check: soon after sign-in, on page changes, and every few minutes ---------- */
  let t = 0;
  const soon = (ms = 1500) => { clearTimeout(t); t = setTimeout(check, ms); };
  addEventListener("hashchange", () => { if (last) paint(last); soon(400); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(800); });
  document.addEventListener("csc-rendered", () => soon(2500));
  setInterval(check, 3 * 60e3);
  // CSC_ACCESS appears once the sign-in is read; look a few times at the start
  [1500, 4000, 9000].forEach(ms => setTimeout(check, ms));
  window.CSC_NOTIFY_CHECK = () => soon(300);
})();
