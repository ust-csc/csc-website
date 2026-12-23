/* UST CSC Website - students message the Communications and Internal Affairs Committee, on the site.
 *
 * Students (#message) sign in with their UST Google account, send a message, and read the
 * committee's reply here. The committee (#inbox, in the Members Hub) reads and answers.
 * Who can read and write each conversation is enforced by firestore.rules (threads), not by this file.
 * In the Claude preview (no Firebase) both pages run on sample data kept in this tab only.
 */
(function () {
  "use strict";
  const D = window.CSC_DATA;
  if (!D) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pub = $('.page[data-page="message"]'), team = $('.page[data-page="inbox"]');
  if (!pub || !team) return;
  const AUTH = (D.members && D.members.auth) || {};
  const KEY = "csc-msg-session";
  const TEAM_NAME = { comms: "UST CSC", report: "UST CSC" };
  const KINDS = { officer: "A CSC officer or staff member", site: "A problem with the website", campus: "A campus facility or safety issue", other: "Something else" };
  const MAX_OPEN = 3;   // open conversations one student can have at a time
  const PREVIEW = !!(window.claude && typeof window.claude.use === "function") || !window.CSC_FIRE;

  /* ---------- where the conversations live: Firebase on the site, sample data in the preview ---------- */
  const demo = (() => {
    const now = Date.now(), h = 36e5;
    const threads = [
      { id: "d1", to: "comms", care: "Juan Dela Cruz", subject: "Can the CSC share our org's fundraiser?", by: "student@ust.edu.ph", at: now - 30 * h, lastAt: now - 26 * h, lastFrom: "team", status: "open", count: 2 },
      { id: "d2", to: "comms", subject: "Coverage for our college week", by: "another.student@ust.edu.ph", at: now - 5 * h, lastAt: now - 5 * h, lastFrom: "student", status: "open", count: 1 }];
    const msgs = {
      d1: [{ id: "m1", from: "student", by: "student@ust.edu.ph", title: "Sharing our fundraiser pubmat", text: "Hi! Our org is holding a fundraiser for typhoon relief. Can the CSC share the pubmat?", at: now - 30 * h },
        { id: "m2", from: "team", who: "Juan Dela Cruz", text: "Hello! Yes, send it through Promote Your Event on the Events page and we'll review it this week.", at: now - 26 * h }],
      d2: [{ id: "m3", from: "student", by: "another.student@ust.edu.ph", text: "Will the CSC cover our college week opening on Monday?", at: now - 5 * h }]};
    return {
      start: async (t, text, pic, title) => { const id = "d" + Date.now(); threads.push(Object.assign({ id }, t)); msgs[id] = [Object.assign({ id: id + "m", from: "student", by: t.by, text, at: t.at }, title ? { title } : {})]; return id; },
      mine: async email => threads.filter(t => t.by === email).map(t => Object.assign({}, t)),
      forTeam: async to => threads.filter(t => (t.to || "comms") === to).map(t => Object.assign({}, t)),
      messages: async id => (msgs[id] || []).slice(),
      reply: async (id, m, patch) => { (msgs[id] = msgs[id] || []).push(Object.assign({ id: id + Date.now() }, m)); Object.assign(threads.find(t => t.id === id) || {}, patch); },
      setStatus: async (id, patch) => { Object.assign(threads.find(t => t.id === id) || {}, patch); },
      remove: async id => { const i = threads.findIndex(t => t.id === id); if (i >= 0) threads.splice(i, 1); delete msgs[id]; }
    };
  })();
  const api = () => PREVIEW ? demo : (window.CSC_FIRE && window.CSC_FIRE.inbox) || null;

  /* ---------- small helpers ---------- */
  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const seenKey = who => "csc-msg-seen:" + who;
  const seenOf = who => store.get(seenKey(who)) || {};
  const markSeen = (who, t) => { const s = seenOf(who); s[t.id] = t.lastAt || Date.now(); store.set(seenKey(who), s); };
  // unread for this side: the last message came from the other side and was not opened here yet
  const unread = (t, side, who) => t.lastFrom !== side && (t.lastAt || 0) > (seenOf(who)[t.id] || 0);
  const when = ms => {
    const d = new Date(ms), now = new Date(), same = d.toDateString() === now.toDateString();
    return same ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  };
  const errText = ex => ex && ex.code === "permission_denied" ? "The site didn't accept this. Sign out, sign in again, then try once more." : "It couldn't be sent. Check your connection and try again.";
  const show = (el, on) => { if (el) el.hidden = !on; };
  const textOf = s => String(s || "").replace(/\r\n/g, "\n").trim();
  // profile pictures beside messages, like Messenger: the Google picture, or a letter in a circle
  const myPic = side => {
    if (PREVIEW) return "";
    if (side === "student" && me && me.pic) return me.pic;
    return window.CSC_FIRE && window.CSC_FIRE.inbox && window.CSC_FIRE.inbox.myPic ? window.CSC_FIRE.inbox.myPic() : "";
  };
  const avatar = (pic, name, team) => {
    const letter = esc((String(name || "?").replace(/[^A-Za-z0-9]/g, "")[0] || "?").toUpperCase());
    return pic && /^https:\/\//.test(pic) ? `<img class="mx-av" src="${esc(pic)}" alt="" referrerpolicy="no-referrer" loading="lazy" title="${esc(name || "")}">`
      : `<span class="mx-av${team ? " is-team" : ""}" title="${esc(name || "")}" aria-hidden="true">${letter}</span>`;
  };
  // the team member's name, shown as Care of on a conversation they take
  const myName = () => {
    if (PREVIEW) return "Juan Dela Cruz";
    const n = window.CSC_FIRE && window.CSC_FIRE.inbox && window.CSC_FIRE.inbox.myName ? window.CSC_FIRE.inbox.myName() : "";
    return n || String((window.CSC_ACCESS || {}).email || "").split("@")[0];
  };

  /* ---------- one conversation, for either side ---------- */
  const paintThread = async (box, t, side, who, onChange) => {
    box.hidden = false;
    box.innerHTML = `<div class="mx-th-head"><button type="button" class="mx-back" aria-label="Back to the list">←</button><div><h3>${side === "student" ? "UST CSC" : esc(t.subject)}</h3>
      <p>${t.kind && KINDS[t.kind] ? esc(KINDS[t.kind]) + " · " : ""}${side === "team" ? esc(t.by) + " · " : ""}${t.status === "done" ? "Marked done" : "Open"}</p>
      ${side === "team" ? `<p class="mx-care"><span>Care of: <strong>${t.care ? esc(t.care) : "no one yet"}</strong></span>
        ${t.care === myName() ? `<button type="button" class="admin-mini" data-mx="care-off">Hand it back</button>` : `<button type="button" class="admin-mini" data-mx="care-on">${t.care ? "Take it over" : "I'll take care of this"}</button>`}</p>` : ""}</div></div>
      <ol class="mx-msgs" data-side="${side}" aria-live="polite"><li class="mx-loading">Loading…</li></ol>`;
    let msgs = [];
    try { msgs = await api().messages(t.id); } catch (ex) { $(".mx-msgs", box).innerHTML = `<li class="mx-loading">${esc(errText(ex))}</li>`; return; }
    $(".mx-msgs", box).innerHTML = msgs.map(m => {
      const mine = m.from === side;
      const who2 = m.from === "team" ? (side === "team" ? (t.to === "report" ? "CSC" : "Committee") : TEAM_NAME[t.to || "comms"]) : (side === "team" ? t.by : "You");
      const nm = m.from === "team" ? (m.who || who2) : (side === "team" ? String(t.by || "").split("@")[0] : "You");
      // students see the council, not the officer: "UST CSC" with the council's logo; the team still sees who replied
      const csc = m.from === "team" && side === "student";
      const logo = (document.querySelector(".site-header .logo") || {}).src || "";
      const av = csc ? (logo ? `<img class="mx-av mx-av-csc" src="${esc(logo)}" alt="" title="UST CSC">` : avatar("", "UST CSC", true)) : avatar(m.pic, nm, m.from === "team");
      const label = m.from === "team" ? (csc ? "UST CSC · " : (m.who ? esc(m.who) + " · " : "")) : "";
      return `<li class="mx-m ${mine ? "is-mine" : ""} ${m.from === "team" ? "is-team" : ""}">${av}
        <div class="mx-m-col"><span class="mx-m-who">${label}${esc(when(m.at))}</span><p>${m.title ? `<strong class="mx-m-title">${esc(m.title)}</strong>` : ""}${esc(m.text)}</p></div></li>`;
    }).join("");
    markSeen(who, t);
    const can = side === "team" || t.status !== "done";
    const form = document.createElement("form");
    form.className = "mx-reply"; form.noValidate = true;
    form.innerHTML = (side === "student" && t.status === "done" ? `<p class="mx-hint">The CSC marked this done. Write again below to reopen it.</p>` : "")
      + (side === "student" ? `<div class="mx-compose"><label class="sr-only" for="mx-rt-${esc(t.id)}">Title</label><input id="mx-rt-${esc(t.id)}" class="mx-c-title" maxlength="120" autocomplete="off" placeholder="Add your title here">
        <label class="sr-only" for="mx-r-${esc(t.id)}">Message</label><textarea id="mx-r-${esc(t.id)}" rows="4" maxlength="2000" placeholder="Write your message"></textarea></div>`
        : `<label class="sr-only" for="mx-r-${esc(t.id)}">Reply</label><textarea id="mx-r-${esc(t.id)}" rows="3" maxlength="2000" placeholder="Reply to the student"></textarea>`)
      + `<p class="mx-err" role="alert" hidden></p>
      <div class="mx-r-acts"><button type="submit" class="btn btn-primary">${side === "team" ? "Send reply" : "Send"}</button>
      ${side === "team" ? `<button type="button" class="btn btn-ghost" data-mx="status">${t.status === "done" ? "Reopen" : "Mark done"}</button>` : ""}</div>`;
    if (can || side === "student") box.appendChild(form);
    const err = $(".mx-err", form);
    form.addEventListener("submit", async e => {
      e.preventDefault(); err.hidden = true;
      const text = textOf($("textarea", form).value);
      if (!text) { err.textContent = "Write your reply first."; err.hidden = false; return; }
      const btn = $('button[type="submit"]', form); btn.disabled = true; btn.textContent = "Sending…";
      const at = Date.now();
      const nm = side === "team" ? myName() : "";
      const pic = myPic(side);
      const ti = $(".mx-c-title", form), title = ti ? textOf(ti.value).replace(/\s+/g, " ").slice(0, 120) : "";
      const m = Object.assign(side === "team" ? Object.assign({ text, from: "team", at }, nm ? { who: nm } : {}) : { text, from: "student", by: who, at }, pic ? { pic } : {}, title ? { title } : {});
      const patch = { lastAt: at, lastFrom: side, count: (t.count || 1) + 1, status: side === "student" ? "open" : t.status };
      try { await api().reply(t.id, m, patch); Object.assign(t, patch); onChange(t); }
      catch (ex) { err.textContent = errText(ex); err.hidden = false; btn.disabled = false; btn.textContent = side === "team" ? "Send reply" : "Send"; }
    });
    const st = $('[data-mx="status"]', form);
    if (st) st.addEventListener("click", async () => {
      const patch = { status: t.status === "done" ? "open" : "done", lastAt: t.lastAt, lastFrom: t.lastFrom, count: t.count || 1 };
      st.disabled = true;
      try { await api().setStatus(t.id, patch); Object.assign(t, patch); onChange(t); }
      catch (ex) { err.textContent = errText(ex); err.hidden = false; st.disabled = false; }
    });
    // Care of: the team member taking care of this conversation
    $$('[data-mx^="care-"]', box).forEach(b => b.addEventListener("click", async () => {
      const care = b.dataset.mx === "care-on" ? myName() : "";
      b.disabled = true;
      try { await api().setStatus(t.id, { care }); t.care = care; onChange(t); }
      catch (ex) { b.disabled = false; const e2 = $(".mx-err", box); if (e2) { e2.textContent = errText(ex); e2.hidden = false; } }
    }));
    $(".mx-back", box).addEventListener("click", () => { box.hidden = true; box.closest(".mx-split").classList.remove("is-reading"); const app = box.closest("#mx-app, #rp-app"); if (app) app.classList.remove("mx-app-reading"); });
    box.closest(".mx-split").classList.add("is-reading");
    const app = box.closest("#mx-app, #rp-app"); if (app) app.classList.add("mx-app-reading");
  };
  const listItem = (t, side, who) => {
    const u = unread(t, side, who);
    const line = side === "team" ? (t.kind && KINDS[t.kind] ? KINDS[t.kind] + " · " : "") + t.by + (t.care ? " · c/o " + t.care : " · no one yet") : (t.lastFrom === "team" ? "The CSC replied" : "Waiting for a reply");
    return `<li><button type="button" class="mx-item${u ? " is-unread" : ""}" data-id="${esc(t.id)}">
      <span class="mx-i-top"><strong>${esc(t.subject)}</strong>${u ? '<span class="pr-badge is-new">New</span>' : t.status === "done" ? '<span class="pr-badge is-ok">Done</span>' : ""}</span>
      <span class="mx-i-sub">${esc(line)} · ${esc(when(t.lastAt || t.at))}</span></button></li>`;
  };

  /* ================= students: #message (the committee) and #report (reports to the CSC) ================= */
  let me = null;
  const getS = () => { try { const s = JSON.parse(sessionStorage.getItem(KEY) || "null"); return s && s.exp > Date.now() ? s : null; } catch (e) { return null; } };
  const setS = s => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (e) {} };
  const claimsOf = token => {
    try {
      const p = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(decodeURIComponent(atob(p + "=".repeat((4 - p.length % 4) % 4)).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
    } catch (err) { return {}; }
  };
  // a CSC member already signed in with a UST email doesn't need to sign in again
  const memberEmail = () => { const A = window.CSC_ACCESS; return A && A.email && /@ust\.edu\.ph$/.test(A.email) ? A.email : ""; };
  const sides = [];
  const repaintAll = () => sides.forEach(x => { if (x.visible()) x.paint(); });
  let gsiSide = null;   // the side whose sign-in button was drawn last
  const onCredential = async resp => {
    const side = gsiSide; if (!side) return;
    const c = claimsOf(resp && resp.credential), email = String(c.email || "").toLowerCase();
    if (!email || c.email_verified === false) { side.loginMsg("Sign-in didn't complete. Please try again."); return; }
    if (!/@ust\.edu\.ph$/.test(email)) { side.loginMsg("Use your UST email (@ust.edu.ph)."); return; }
    side.loginMsg("");
    try { await window.CSC_FIRE.signIn(resp.credential); } catch (err) { side.loginMsg("Sign-in didn't complete. Please try again."); return; }
    me = { email, exp: Date.now() + 8 * 3600e3, pic: /^https:\/\//.test(c.picture || "") ? String(c.picture).slice(0, 500) : "" }; setS(me); repaintAll();
  };
  const makeSide = (P, to, o) => {
    const el = id => $("#" + P + "-" + id);
    let mine = [];
    const side = { P, to };
    side.loginMsg = t => { const m = el("msg"); m.textContent = t; m.hidden = !t; };
    side.visible = () => !!el("app") && !el("app").closest("[hidden]") || !!el("login") && !el("login").closest("[hidden]");
    const startGoogle = () => {
      const slot = el("gsi");
      if (PREVIEW) {
        slot.innerHTML = `<button type="button" class="btn btn-primary" id="${P}-demo">Try it (preview)</button>`;
        side.loginMsg("Preview only: sample data, nothing is sent.");
        el("demo").addEventListener("click", () => { me = { email: "student@ust.edu.ph", exp: Date.now() + 3600e3, demo: true }; repaintAll(); });
        return;
      }
      if (!AUTH.googleClientId) { side.loginMsg("Sign-in isn't available right now. Please try again in a few minutes."); return; }
      const go = () => {
        try {
          gsiSide = side;
          google.accounts.id.initialize({ client_id: AUTH.googleClientId, callback: onCredential, ux_mode: "popup", auto_select: false, hd: "ust.edu.ph" });
          slot.innerHTML = "";
          google.accounts.id.renderButton(slot, { theme: "filled_blue", size: "large", shape: "pill", text: "signin_with", width: 280 });
        } catch (err) { side.loginMsg("Sign-in isn't available right now. Please try again in a few minutes."); }
      };
      if (window.google && google.accounts && google.accounts.id) { go(); return; }
      let sc = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (!sc) { sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; document.head.appendChild(sc); }
      sc.addEventListener("load", go);
      sc.addEventListener("error", () => side.loginMsg("Sign-in isn't available right now. Check your connection and try again."));
    };
    const paintList = () => {
      mine.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
      el("list").innerHTML = mine.length ? mine.map(t => listItem(t, "student", me.email)).join("") : `<li class="mx-empty">${esc(o.empty)}</li>`;
    };
    // one conversation per account, like Messenger: the latest conversation opens by itself and every new
    // message goes into it; the new-message form shows only before the first message
    const paintOne = () => {
      mine.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
      const app = el("app"), cur = mine[0], older = mine.slice(1);
      app.classList.add("mx-one");
      el("form").hidden = !!cur;
      const h = $(".mx-h", app); if (h) { h.textContent = "Earlier conversations"; h.hidden = !older.length; }
      el("list").innerHTML = older.map(t => listItem(t, "student", me.email)).join("");
      el("list").hidden = !older.length;
      if (cur) { const again = () => paintOne(); paintThread(el("thread"), cur, "student", me.email, again); }
      else el("thread").hidden = true;
    };
    side.paint = async () => {
      if (!me) me = getS();
      if (!me && memberEmail()) me = { email: memberEmail(), exp: Date.now() + 8 * 3600e3, member: true };
      show(el("login"), !me); show(el("app"), !!me);
      if (!me) { startGoogle(); return; }
      el("email").textContent = me.email;
      el("out").hidden = !!me.member;
      try { mine = (await api().mine(me.email)).filter(t => (t.to || "comms") === to); } catch (ex) { mine = []; }
      paintOne();
      window.CSC_INBOX_REFRESH && window.CSC_INBOX_REFRESH();
    };
    el("list").addEventListener("click", e => {
      const b = e.target.closest(".mx-item"); if (!b) return;
      const t = mine.find(x => x.id === b.dataset.id); if (!t) return;
      const again = () => paintThread(el("thread"), t, "student", me.email, again);
      paintThread(el("thread"), t, "student", me.email, again);
      const pop = $("#mx-pop");
      if (pop && !pop.hidden && pop.contains(el("thread"))) $(".mx-pop-body", pop).scrollTop = 0;
      else if (innerWidth < 900) el("thread").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    el("form").addEventListener("submit", async e => {
      e.preventDefault();
      const err = el("err"); err.hidden = true;
      const text = textOf(el("text").value), kind = el("kind") ? el("kind").value : "";
      const typed = el("subject") ? textOf(el("subject").value).replace(/\s+/g, " ") : "";
      const first = text.replace(/\s+/g, " ");
      const subject = typed || (first.length > 60 ? first.slice(0, 57).trim() + "…" : first);
      const fail = t => { err.textContent = t; err.hidden = false; };
      if (el("kind") && !kind) return fail("Pick what you're reporting.");
      if (!text) return fail(o.needText);
      if (mine.length) { paintOne(); return; }   // already has a conversation: write there
      const btn = el("send"); btn.disabled = true; btn.textContent = "Sending…";
      const at = Date.now();
      const t = Object.assign({ to, subject: subject.slice(0, 120), by: me.email, at, lastAt: at, lastFrom: "student", status: "open", count: 1 }, kind ? { kind } : {});
      try {
        const id = await api().start(t, text.slice(0, 2000), myPic("student"), typed.slice(0, 120));
        mine.unshift(Object.assign({ id }, t));
        if (el("subject")) el("subject").value = ""; el("text").value = ""; if (el("kind")) el("kind").value = "";
        paintOne();
        err.textContent = o.sent; err.hidden = false; err.classList.add("is-ok");
        setTimeout(() => { err.hidden = true; err.classList.remove("is-ok"); }, 6000);
      } catch (ex) { fail(errText(ex)); }
      finally { btn.disabled = false; btn.textContent = o.sendLabel; }
    });
    el("out").addEventListener("click", async () => {
      me = null; setS(null); mine = [];
      if (!PREVIEW && window.CSC_FIRE && !memberEmail()) await window.CSC_FIRE.signOut().catch(() => {});
      try { google.accounts.id.disableAutoSelect(); } catch (err) {}
      sides.forEach(x => { const th = $("#" + x.P + "-thread"); if (th) th.hidden = true; });
      repaintAll();
    });
    sides.push(side);
    return side;
  };
  const M = makeSide("mx", "comms", { empty: "No messages yet.", needText: "Write your message.", noun: "conversation", sendLabel: "Send",
    sent: "Sent. The CSC's reply will show here." });
  const paintPub = () => M.paint();
  const REP = null;

  /* ================= the chat bubble: the same conversation in a pop-up, like Messenger ================= */
  const homeBox = $(".wrap.section", pub), parts = [$("#mx-login"), $("#mx-app")];
  // a plain speech bubble with dots: the site's own messaging (the Messenger button keeps the Messenger logo)
  const CHAT_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8.5" cy="9.5" r="1.2" fill="currentColor"/><circle cx="12" cy="9.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.2" fill="currentColor"/></svg>';
  const fab = document.createElement("button");
  fab.type = "button"; fab.id = "mx-fab"; fab.className = "mx-fab";
  fab.setAttribute("aria-haspopup", "true"); fab.setAttribute("aria-expanded", "false"); fab.setAttribute("aria-controls", "mx-pop");
  fab.innerHTML = `${CHAT_SVG}<span class="mx-fab-t">${esc((D.chat && D.chat.label) || "Chat with us")}</span><b class="mx-fab-n" hidden></b>`;
  const pop = document.createElement("div");
  pop.id = "mx-pop"; pop.className = "mx-pop"; pop.hidden = true;
  pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Message the UST CSC");
  pop.innerHTML = `<div class="mx-pop-head"><span class="mx-pop-ico">${CHAT_SVG}</span><div><strong>UST Central Student Council</strong></div>
    <button type="button" class="mx-pop-x" aria-label="Close">×</button></div><div class="mx-pop-body"></div><div class="mx-pop-foot"></div>`;
  document.body.appendChild(pop); document.body.appendChild(fab);
  const paintFoot = () => {
    const C = D.chat || {}, u = String(C.url || "");
    $(".mx-pop-foot", pop).innerHTML = (C.enabled === true && /^https:\/\//i.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">Prefer Messenger? Chat there instead</a> · ` : "")
      + '<a href="#message">Open full page</a>';
  };
  const openPop = on => {
    if (on && fabMode() === "member") { openMenu("member"); return; }
    if (on) {
      if (route() === "message") { location.hash = "message"; return; }
      parts.forEach(n => $(".mx-pop-body", pop).appendChild(n));
      pop.hidden = false; fab.setAttribute("aria-expanded", "true"); document.body.classList.add("mx-open");
      paintFoot(); paintPub();
      setTimeout(() => { const f = pop.querySelector("input, textarea, .mx-pop-body button, a"); if (f) f.focus(); }, 60);
    } else {
      parts.forEach(n => homeBox.appendChild(n));
      pop.hidden = true; fab.setAttribute("aria-expanded", "false"); document.body.classList.remove("mx-open");
    }
  };
  // one button: it opens a small bubble with two choices, this site or Messenger
  const menu = document.createElement("div");
  menu.id = "mx-menu"; menu.className = "mx-menu"; menu.hidden = true; menu.setAttribute("role", "menu");
  document.body.appendChild(menu);
  const MSGR_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.57.6.94 1.12.71l1.98-.87c.17-.08.36-.09.53-.05.91.25 1.87.38 2.91.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm6 7.46-2.93 4.67c-.47.73-1.47.92-2.17.37l-2.34-1.73a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.33-.97-.17-.68-.63l2.93-4.67c.47-.73 1.47-.92 2.17-.37l2.34 1.73c.21.16.5.16.72 0l3.16-2.4c.42-.33.97.17.68.63z"/></svg>';
  const msgrUrl = () => { const C = D.chat || {}, u = String(C.url || ""); return C.enabled === true && /^https:\/\//i.test(u) ? u : ""; };
  const openMenu = on => {
    menu.hidden = !on; fab.setAttribute("aria-expanded", on ? "true" : "false");
    if (!on) return;
    const C = D.chat || {}, u = msgrUrl();
    if (on === "member") {   // CSC members: no messages on this site
      menu.innerHTML = `<p class="mx-menu-h">Chat with us</p><p class="mx-menu-note">You're signed in as a CSC member. Messaging on this site is for students reaching the CSC, so members can't send messages here.</p>`
        + (u ? `<a role="menuitem" class="mx-opt" href="${esc(u)}" target="_blank" rel="noopener" data-mx-go="msgr"><span class="mx-opt-ico is-msgr">${MSGR_SVG}</span><span><strong>Chat on Messenger</strong><small>${esc(C.hours || "Opens Messenger in a new tab.")}</small></span></a>` : "");
      const f = menu.querySelector(".mx-opt"); if (f) f.focus(); return;
    }
    menu.innerHTML = `<p class="mx-menu-h">How do you want to reach us?</p>
      <button type="button" role="menuitem" class="mx-opt" data-mx-go="site"><span class="mx-opt-ico is-site">${CHAT_SVG}</span><span><strong>Message on this site</strong><small>Sign in with your UST email. Read the reply here.</small></span></button>
      <a role="menuitem" class="mx-opt" href="${esc(u)}" target="_blank" rel="noopener" data-mx-go="msgr"><span class="mx-opt-ico is-msgr">${MSGR_SVG}</span><span><strong>Chat on Messenger</strong><small>${esc(C.hours || "Opens Messenger in a new tab.")}</small></span></a>`;
    const f = menu.querySelector(".mx-opt"); if (f) f.focus();
  };
  // who's using the button: the people who answer (Admin, owners, Communications, Executive Board) get the students' messages;
  // CSC members can't send messages here; everyone else messages the CSC
  const fabMode = () => { const A = window.CSC_ACCESS || {}; if (!A.email) return "public"; return (A.owner || A.admin || A.comms || A.eb) ? "team" : "member"; };
  const paintFab = () => {
    const mode = fabMode(), t = $(".mx-fab-t", fab), b = $(".mx-fab-n", fab);
    const n = bellItems.filter(x => mode === "team" ? x.href === "#inbox" || x.href === "#reports" : x.href === "#message").length;
    t.textContent = mode === "team" ? "Student messages" : ((D.chat && D.chat.label) || "Chat with us");
    fab.classList.toggle("is-team", mode === "team");
    fab.setAttribute("aria-haspopup", mode === "team" ? "false" : "true");
    b.hidden = !n; b.textContent = n > 9 ? "9+" : n;
    fab.setAttribute("aria-label", mode === "team" ? (n ? `Student messages, ${n} unread` : "Student messages") : n ? `${(D.chat && D.chat.label) || "Chat with us"}, ${n} new ${n === 1 ? "reply" : "replies"}` : (D.chat && D.chat.label) || "Chat with us");
    // the full message page: CSC members see a note instead of the form
    const note = $("#mx-member-note");
    if (note) { note.hidden = mode !== "member"; parts.forEach(p => { if (p && p.parentElement === homeBox) p.classList.toggle("mx-off", mode === "member"); }); }
  };
  document.addEventListener("csc-access", () => setTimeout(paintFab, 0));
  fab.addEventListener("click", () => {
    const mode = fabMode();
    if (mode === "team") { openMenu(false); if (!pop.hidden) openPop(false); location.hash = "inbox"; return; }
    if (mode === "member") { openMenu(!menu.hidden ? false : "member"); return; }
    if (!pop.hidden) { openPop(false); return; }
    if (!msgrUrl()) { openPop(true); return; }   // no Messenger link set: go straight to the site's messaging
    openMenu(menu.hidden);
  });
  menu.addEventListener("click", e => {
    const o = e.target.closest("[data-mx-go]"); if (!o) return;
    openMenu(false);
    if (o.dataset.mxGo === "site") openPop(true);
  });
  document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest("#mx-menu, #mx-fab")) openMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { openMenu(false); fab.focus(); } });
  $(".mx-pop-x", pop).addEventListener("click", () => { openPop(false); fab.focus(); });
  pop.addEventListener("click", e => { if (e.target.closest(".mx-pop-foot a[href='#message']")) openPop(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { openPop(false); fab.focus(); } });
  // the count on the bubble: replies the student hasn't opened
  document.addEventListener("csc-inbox", paintFab);
  fab.setAttribute("aria-label", (D.chat && D.chat.label) || "Chat with us");
  // other buttons on the site that open the same chat (like Questions? Message the council in Student Services)
  window.CSC_OPEN_CHAT = () => { if (!menu.hidden) openMenu(false); const m = fabMode(); if (m === "team") { location.hash = "inbox"; return; } if (m === "member") { openMenu("member"); return; } openPop(true); };
  document.addEventListener("click", e => { if (e.target.closest("[data-open-chat]")) { e.preventDefault(); window.CSC_OPEN_CHAT(); } });

  /* ================= the people who answer: #inbox (the committee) and #reports (the Executive Board) ================= */
  // the committee (Communications access), the Executive Board, owners and Admin
  const canTeam = to => { const A = window.CSC_ACCESS || {}; if (PREVIEW) return !!window.CSC_ACCESS; return !!A.email && !!(A.owner || A.admin || A.comms || A.eb); };
  const makeTeam = (P, to, o) => {
    const el = id => $("#" + P + "-" + id);
    if (!el("list")) return null;
    let all = [], filter = "open", who = "";
    const paintList = () => {
      const rows = all.filter(t => (t.status || "open") === filter).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
      el("list").innerHTML = rows.length ? rows.map(t => listItem(t, "team", who)).join("") : `<li class="mx-empty">${filter === "open" ? o.emptyOpen : "Nothing marked done yet."}</li>`;
    };
    const load = async () => {
      const A = window.CSC_ACCESS || {};
      who = "team:" + (A.email || "preview");
      const ok = canTeam(to);
      show(el("noaccess"), !ok); show(el("app"), ok);
      if (!ok) return;
      const err = el("err"); err.hidden = true;
      try { all = (await api().forTeam(to)).filter(t => (t.to || "comms") === to); }
      catch (ex) { all = []; err.textContent = ex && ex.code === "permission_denied" ? "The site didn't let you read these. Sign out of the Members Hub and sign in again." : "These couldn't load. Check your connection, then press Refresh."; err.hidden = false; }
      paintList();
      window.CSC_INBOX_REFRESH && window.CSC_INBOX_REFRESH();
    };
    el("list").addEventListener("click", e => {
      const b = e.target.closest(".mx-item"); if (!b) return;
      const t = all.find(x => x.id === b.dataset.id); if (!t) return;
      const again = () => { paintList(); paintThread(el("thread"), t, "team", who, again); };
      paintThread(el("thread"), t, "team", who, again);
      paintList();
      if (innerWidth < 900) el("thread").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $$(`[data-${P}-f]`).forEach(b => b.addEventListener("click", () => {
      filter = b.getAttribute(`data-${P}-f`);
      $$(`[data-${P}-f]`).forEach(x => { const on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      el("thread").hidden = true; el("thread").closest(".mx-split").classList.remove("is-reading");
      paintList();
    }));
    el("refresh").addEventListener("click", load);
    return { load };
  };
  const TEAM_C = makeTeam("ib", "comms", { emptyOpen: "No open messages. You're all caught up." });
  const TEAM_R = null;
  const loadTeam = () => TEAM_C && TEAM_C.load();

  /* ---------- open the right page ---------- */
  const route = () => location.hash.replace("#", "").split("/")[0];
  const onRoute = () => { const r = route(); if (r === "message") { if (!pop.hidden) openPop(false); paintPub(); } if (r === "report" && REP) REP.paint(); if (r === "inbox") loadTeam(); if (r === "reports" && TEAM_R) TEAM_R.load(); };
  addEventListener("hashchange", onRoute);
  document.addEventListener("csc-access", () => { const r = route(); if (r === "inbox") loadTeam(); if (r === "reports" && TEAM_R) TEAM_R.load(); if (r === "message" && !me) paintPub(); if (r === "report" && REP && !me) REP.paint(); });
  setTimeout(onRoute, 600);

  /* ---------- the bell: new replies for students, new messages for the committee ---------- */
  let bellItems = [];
  window.CSC_INBOX_ITEMS = () => bellItems;
  window.CSC_INBOX_SIGNED = () => !!(getS() || me);
  const refreshBell = async () => {
    if (PREVIEW || document.hidden || !api()) return;
    const items = [];
    try {
      const A = window.CSC_ACCESS || {}, s = getS() || (memberEmail() ? { email: memberEmail() } : null);
      if (A.email && (A.owner || A.admin || A.comms || A.eb)) {
        const who = "team:" + A.email, rows = [];
        if (A.owner || A.admin || A.comms || A.eb) rows.push(...await api().forTeam("comms").catch(() => []));
        rows.filter(t => t.status !== "done" && unread(t, "team", who)).forEach(t => items.push({ id: "msg:" + t.id + ":" + t.lastAt, title: t.subject, sub: (t.to === "report" ? "Report from " : "Message from ") + t.by, href: t.to === "report" ? "#reports" : "#inbox", tone: "new" }));
      }
      if (s && s.email) {
        const rows = await api().mine(s.email);
        rows.filter(t => unread(t, "student", s.email)).forEach(t => items.push({ id: "msg:" + t.id + ":" + t.lastAt, title: t.subject, sub: t.to === "report" ? "The CSC replied to your report" : "The CSC replied", href: t.to === "report" ? "#report" : "#message", tone: "new" }));
      }
    } catch (err) {}
    bellItems = items;
    document.dispatchEvent(new CustomEvent("csc-inbox"));
  };
  window.CSC_INBOX_REFRESH = () => { clearTimeout(refreshBell.t); refreshBell.t = setTimeout(refreshBell, 400); };
  document.addEventListener("csc-access", () => window.CSC_INBOX_REFRESH());
  addEventListener("hashchange", () => window.CSC_INBOX_REFRESH());
  setInterval(refreshBell, 3 * 60e3);
  setTimeout(refreshBell, 5000);
})();
