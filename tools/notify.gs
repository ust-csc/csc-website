/**
 * UST CSC Website — notifications and weekly backups (Google Apps Script).
 *
 * BACKUPS: every Sunday at about 2 AM this saves a copy of everything the site saved in Firebase
 * (all page content, members access, registered organizations, requests, and the photos stored
 * in the database) to a Google Drive folder named "CSC website backups". The last 12 are kept.
 * To bring something back, see listBackups() and restore() at the bottom.
 *
 * NOTIFICATIONS:
 * Every 10 minutes this reads the website's Firebase database and sends:
 *   • approvers: an email (and a Google Chat message) when something new waits for approval
 *       – changes staff sent for approval, event requests, and sign-in email asks
 *   • staff: an email when a change they sent is approved or not approved
 *   • councils and organizations: an email when their event request is posted or not approved,
 *       and when their sign-in email is approved or not approved
 *
 * Set up once:
 *   1. Make this script while signed in to the Google account that owns the Firebase project
 *      csc-website-d5907 (the account that can open it in the Firebase console).
 *   2. Fill in SETTINGS below.
 *   3. Run setUp() once and allow the permissions. It makes the 10-minute schedule and
 *      remembers what is already there, so old items don't send emails.
 * To stop it: run stop().
 */

const SETTINGS = {
  projectId: "csc-website-d5907",
  site: "https://ustcsc.com",
  // who approves staff changes: the PRO and the PRO coordinators (owners and Admin on the site)
  approvers: ["pro@ust.edu.ph"],
  // who approves event requests and email asks: the people above plus Promoted events access (like the Marketing Director)
  promoApprovers: [],
  // optional: a Google Chat space's webhook link (Space → Apps & integrations → Webhooks). Leave "" for no Chat.
  chatWebhook: "",
  // the sender name people see
  senderName: "CSC Website",
  // a reply-to address, like the CSC office email. Leave "" to reply to this account.
  replyTo: "",
  // weekly backups to Google Drive
  backupFolder: "CSC website backups",
  keepBackups: 12,
  backupPhotos: true
};

/* ======================= run ======================= */

function setUp() {
  stop();
  ScriptApp.newTrigger("run").timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger("backup").timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).inTimezone("Asia/Manila").create();
  const now = snapshot_();
  saveState_(pendingOf_(now));
  Logger.log("Ready. %s items are waiting now; notifications start with the next change.", pendingOf_(now).length);
}

function stop() {
  ScriptApp.getProjectTriggers().filter(t => ["run", "backup"].includes(t.getHandlerFunction())).forEach(t => ScriptApp.deleteTrigger(t));
}

/** Sends one test email to the first approver, to check the look and the permissions. */
function sendTest() {
  send_(SETTINGS.approvers[0], "Test: CSC website notifications", card_({
    eyebrow: "Test", title: "Notifications are set up",
    text: "This is how emails from the CSC website will look.",
    items: [{ title: "Sample item", sub: "Post · from Marketing", badge: ["Waiting for approval", "wait"] }],
    button: ["Open the site", SETTINGS.site], why: "You get this because you ran sendTest()."
  }));
}

function run() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const before = new Set(loadState_()), now = snapshot_(), docs = now.__docs, pend = pendingOf_(now);
    const fresh = pend.filter(id => !before.has(id)).map(id => docs[id]);
    const decided = [...before].filter(id => docs[id] && now[id] !== "pending").map(id => docs[id]);   // withdrawn ones are gone: no email
    if (fresh.length) tellApprovers_(fresh, pend.map(id => docs[id]));
    decided.forEach(tellSender_);
    if (SETTINGS.chatWebhook && (fresh.length || decided.length)) chat_(fresh, decided);
    saveState_(pend);
  } finally { lock.releaseLock(); }
}

/* ======================= what to send ======================= */

function tellApprovers_(fresh, waiting) {
  const staff = fresh.filter(d => d.__kind === "approval");
  const promo = fresh.filter(d => d.__kind !== "approval");
  const all = waiting.map(item_);
  if (staff.length) {
    const n = waiting.length;
    sendMany_(SETTINGS.approvers, `${n} waiting for your approval`, card_({
      eyebrow: "Approvals", title: `${n} ${n === 1 ? "thing is" : "things are"} waiting for you`,
      text: "These were sent for approval on the CSC website. Nothing goes live until an approver opens it.",
      items: all, button: ["Open Approvals", SETTINGS.site + "/#admin"],
      why: "You get these because you are an approver on the CSC website."
    }));
  }
  if (promo.length) {
    const to = unique_(SETTINGS.promoApprovers.concat(staff.length ? [] : SETTINGS.approvers));
    const list = waiting.filter(d => d.__kind !== "approval").map(item_);
    const nr = waiting.filter(d => d.__kind === "request").length, na = list.length - nr;
    const what = [nr ? `${nr} event ${nr === 1 ? "request" : "requests"}` : "", na ? `${na} email ${na === 1 ? "ask" : "asks"}` : ""].filter(Boolean).join(" and ");
    sendMany_(to, `${what} waiting for approval`, card_({
      eyebrow: "Promote your event", title: `${list.length} waiting for approval`,
      text: "Councils and organizations sent these on Promote your event.",
      items: list, button: ["Open Admin", SETTINGS.site + "/#admin"],
      why: "You get these because you approve event requests on the CSC website."
    }));
  }
}

function tellSender_(d) {
  const ok = d.status === "approved", note = d.note ? String(d.note) : "";
  if (d.__kind === "approval") {
    send_(d.by, `${ok ? "Approved" : "Not approved"}: ${d.label || d.key}`, card_({
      eyebrow: "Your change", title: ok ? "Your change is live" : "Your change needs another look",
      items: [{ title: d.label || d.key, sub: "Sent " + day_(d.at), badge: ok ? ["Approved", "ok"] : ["Not approved", "no"] }],
      note: note, button: ok ? ["See the site", SETTINGS.site] : ["Edit and send again", SETTINGS.site + "/#admin"],
      why: "You get these because you sent this change on the CSC website."
    }));
  } else if (d.__kind === "request") {
    const to = unique_([d.submittedBy].concat(ok && d.orgContact ? [d.orgContact] : []));
    sendMany_(to, `${ok ? "Posted" : "Not approved"}: ${d.title}`, card_({
      eyebrow: "Event request", title: ok ? "Your event is on the website" : "Your request needs a change",
      items: [{ title: d.title, sub: d.when || "", badge: ok ? ["Posted", "ok"] : ["Not approved", "no"] }],
      note: note, button: ok ? ["See it on the site", SETTINGS.site + "/#events"] : ["Edit and send again", SETTINGS.site + "/#promote"],
      why: "You get these because this event was sent on the CSC website."
    }));
  } else if (d.__kind === "ask") {
    send_(d.email, ok ? "Your sign-in email is approved" : "Your sign-in email was not approved", card_({
      eyebrow: "Sign-in email", title: ok ? "You can sign in now" : "Your ask needs a change",
      items: [{ title: d.name, sub: d.replaces ? `Replaces ${d.replaces}` : d.email, badge: ok ? ["Approved", "ok"] : ["Not approved", "no"] }],
      note: note, button: ["Open Promote your event", SETTINGS.site + "/#promote"],
      why: "You get these because you asked to register this email on the CSC website."
    }));
  }
}

function item_(d) {
  if (d.__kind === "approval") return { title: d.label || d.key, sub: "Change · from " + (d.byName || d.by), badge: ["Waiting for approval", "wait"] };
  if (d.__kind === "request") return { title: d.title, sub: "Event request · from " + (d.org || d.council || d.submittedBy), badge: ["Waiting for approval", "wait"] };
  return { title: d.name, sub: (d.replaces ? "Email change · " : "New email · ") + d.email, badge: ["Waiting for approval", "wait"] };
}

/* ======================= Google Chat ======================= */

function chat_(fresh, decided) {
  const line = d => d.__kind === "approval" ? `${d.label || d.key} · change from ${d.byName || d.by}`
    : d.__kind === "request" ? `${d.title} · event request from ${d.org || d.council || d.submittedBy}` : `${d.name} · email ask`;
  const sections = [];
  if (fresh.length) sections.push({ header: `${fresh.length} new, waiting for approval`, widgets: fresh.map(d => ({ textParagraph: { text: "<b>" + esc_(line(d)) + "</b>" } })) });
  if (decided.length) sections.push({ header: "Decided", widgets: decided.map(d => ({ textParagraph: { text: esc_(line(d)) + " — " + (d.status === "approved" ? "approved" : "not approved") + (d.decidedBy ? " by " + esc_(d.decidedBy) : "") } })) });
  sections.push({ widgets: [{ buttonList: { buttons: [{ text: "Open Approvals", onClick: { openLink: { url: SETTINGS.site + "/#admin" } } }] } }] });
  UrlFetchApp.fetch(SETTINGS.chatWebhook, { method: "post", contentType: "application/json; charset=UTF-8", muteHttpExceptions: true,
    payload: JSON.stringify({ cardsV2: [{ cardId: "csc", card: { header: { title: "CSC Website", subtitle: "Approvals" }, sections } }] }) });
}

/* ======================= email look (navy and gold, like the site) ======================= */

function card_(o) {
  const B = { wait: "background:#fde9a6;color:#050342", ok: "background:#e3f4e4;color:#1e6b2a", no: "background:#fbe5e5;color:#9b1c1c" };
  const items = (o.items || []).map(i => `
    <div style="border:1px solid #e3e2ee;border-radius:12px;padding:11px 13px;margin:0 0 8px">
      <b style="display:block;font-size:14px;color:#050342">${esc_(i.title)}</b>
      ${i.sub ? `<span style="font-size:12.5px;color:#5b5a7a">${esc_(i.sub)}</span><br>` : ""}
      ${i.badge ? `<span style="display:inline-block;font-size:12px;font-weight:700;border-radius:99px;padding:3px 10px;margin-top:6px;${B[i.badge[1]]}">${esc_(i.badge[0])}</span>` : ""}
    </div>`).join("");
  return `<div style="background:#eceaf3;padding:20px 10px;font-family:Inter,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">
    <div style="background:#050342;padding:18px 20px;border-bottom:4px solid #f8bc01">
      <img src="${SETTINGS.site}/assets/csc-logo-transparent.png" width="42" height="42" alt="" style="vertical-align:middle">
      <span style="color:#fff;font-weight:700;font-size:15px;vertical-align:middle;margin-left:10px">UST Central Student Council</span>
    </div>
    <div style="padding:20px">
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a6a00;font-weight:700;margin:0 0 6px">${esc_(o.eyebrow)}</p>
      <h2 style="font-size:21px;line-height:1.2;margin:0 0 10px;color:#050342">${esc_(o.title)}</h2>
      ${o.text ? `<p style="font-size:14px;line-height:1.55;margin:0 0 12px;color:#2b2a55">${esc_(o.text)}</p>` : ""}
      ${items}
      ${o.note ? `<div style="background:#fdf3d0;border-left:4px solid #f8bc01;border-radius:8px;padding:10px 12px;font-size:13.5px;margin:0 0 14px;color:#2b2a55"><b style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8a6a00;margin-bottom:3px">Note from the approver</b>${esc_(o.note)}</div>` : ""}
      ${o.button ? `<a href="${o.button[1]}" style="display:inline-block;background:#f8bc01;color:#050342;font-weight:800;font-size:14px;border-radius:99px;padding:11px 20px;text-decoration:none;margin:6px 0 4px">${esc_(o.button[0])}</a>` : ""}
    </div>
    <div style="padding:14px 20px;background:#f6f5fa;font-size:11.5px;line-height:1.5;color:#6b6a88">Automatic message from ${esc_(SETTINGS.site.replace(/^https?:\/\//, ""))}. ${esc_(o.why || "")}</div>
  </div></div>`;
}

function send_(to, subject, html) {
  to = String(to || "").trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return;
  const opts = { name: SETTINGS.senderName, htmlBody: html };
  if (SETTINGS.replyTo) opts.replyTo = SETTINGS.replyTo;
  try { MailApp.sendEmail(to, subject, "Open this email in an app that shows HTML, or visit " + SETTINGS.site, opts); }
  catch (err) { Logger.log("Couldn't email %s: %s", to, err); }
}
function sendMany_(list, subject, html) { unique_(list).forEach(to => send_(to, subject, html)); }

/* ======================= reading the database ======================= */

const SOURCES_ = [
  { kind: "approval", path: "data/site/approvals", fields: ["key", "label", "by", "byName", "at", "status", "note", "decidedAt", "decidedBy"] },
  { kind: "request", path: "data/site/promoRequests", fields: ["title", "when", "council", "org", "orgContact", "submittedBy", "at", "status", "note", "decidedAt", "decidedBy"] },
  { kind: "ask", path: "data/site/emailAsks", fields: ["kind", "name", "email", "replaces", "at", "status", "note", "decidedAt", "decidedBy"] }
];

function snapshot_() {
  const out = {}, docs = {};
  SOURCES_.forEach(src => list_(src.path, src.fields).forEach(d => {
    const id = src.kind + ":" + d.__id;
    d.__kind = src.kind; out[id] = d.status || "pending"; docs[id] = d;
  }));
  out.__docs = docs;
  return out;
}

function list_(path, fields) {
  const base = `https://firestore.googleapis.com/v1/projects/${SETTINGS.projectId}/databases/(default)/documents/${path}`;
  const mask = fields.map(f => "mask.fieldPaths=" + encodeURIComponent(f)).join("&");
  const rows = []; let token = "";
  do {
    const res = UrlFetchApp.fetch(`${base}?pageSize=300&${mask}${token ? "&pageToken=" + encodeURIComponent(token) : ""}`,
      { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error("Firestore " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300) +
      " — make sure this script belongs to an account that can open the Firebase project.");
    const j = JSON.parse(res.getContentText());
    (j.documents || []).forEach(doc => { const d = plain_({ mapValue: { fields: doc.fields || {} } }); d.__id = doc.name.split("/").pop(); rows.push(d); });
    token = j.nextPageToken || "";
  } while (token);
  return rows;
}

function plain_(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(plain_);
  if ("mapValue" in v) { const o = {}; Object.keys(v.mapValue.fields || {}).forEach(k => { o[k] = plain_(v.mapValue.fields[k]); }); return o; }
  return null;
}

/* ======================= small helpers ======================= */

// only the ids waiting for approval are kept between runs (small enough for Script Properties)
function pendingOf_(now) { return Object.keys(now).filter(id => id !== "__docs" && now[id] === "pending"); }
function loadState_() { try { const v = JSON.parse(PropertiesService.getScriptProperties().getProperty("pending") || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function saveState_(ids) { PropertiesService.getScriptProperties().setProperty("pending", JSON.stringify(ids)); }
function unique_(a) { return [...new Set((a || []).map(x => String(x || "").trim().toLowerCase()).filter(Boolean))]; }
function day_(ms) { return ms ? Utilities.formatDate(new Date(ms), "Asia/Manila", "MMM d, yyyy") : ""; }
function esc_(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }


/* ======================= weekly backups ======================= */

// what gets saved: [Firestore path, is it a collection]
const BACKUP_ = [
  ["data/site/content", true],        // every page, list and setting the site saved (posts, officers, access…)
  ["data/site/orgs", true],           // registered organizations and extra council emails
  ["data/site/promoRequests", true],
  ["data/site/emailAsks", true],
  ["data/site/approvals", true],
  ["data/lscPromoters", false],
  ["data/roster", false]              // the member list with emails: the backup folder stays private to this account
];

/** Saves a backup now (the schedule also runs this every Sunday). */
function backup() {
  const folder = folder_(), stamp = Utilities.formatDate(new Date(), "Asia/Manila", "yyyy-MM-dd HHmm");
  const docs = {};
  BACKUP_.forEach(([path, many]) => {
    if (many) listFull_(path, 100).forEach(d => { docs[path + "/" + d.__id] = strip_(d); });
    else { const d = getDoc_(path); if (d) docs[path] = d; }
  });
  folder.createFile(`CSC website backup ${stamp}.json`, JSON.stringify({ at: new Date().toISOString(), project: SETTINGS.projectId, docs }), "application/json");
  if (SETTINGS.backupPhotos) {
    const photos = {};
    listFull_("data/site/photos", 20).forEach(d => { photos["data/site/photos/" + d.__id] = strip_(d); });
    folder.createFile(`CSC website photos ${stamp}.json`, JSON.stringify({ at: new Date().toISOString(), docs: photos }), "application/json");
  }
  // keep the newest ones only
  ["CSC website backup ", "CSC website photos "].forEach(prefix => {
    const files = []; const it = folder.getFiles();
    while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(prefix) === 0) files.push(f); }
    files.sort((a, b) => b.getName().localeCompare(a.getName())).slice(SETTINGS.keepBackups).forEach(f => f.setTrashed(true));
  });
  // tell Admin → Backups when this ran
  try { putDoc_("data/site/status/backup", { at: Date.now(), items: Object.keys(docs).length, photos: !!SETTINGS.backupPhotos, kept: SETTINGS.keepBackups, folder: SETTINGS.backupFolder }); }
  catch (e) { Logger.log("Saved the backup, but couldn't update Admin's note: %s", e); }
  Logger.log("Saved %s items to Drive → %s.", Object.keys(docs).length, SETTINGS.backupFolder);
}

/** Lists the backups, newest first, with what each holds. */
function listBackups() {
  const it = folder_().getFiles(), files = [];
  while (it.hasNext()) files.push(it.next());
  files.sort((a, b) => b.getName().localeCompare(a.getName())).forEach(f => Logger.log("%s  (%s KB)", f.getName(), Math.round(f.getSize() / 1024)));
}

/**
 * Brings back saved content from a backup. Edit the two lines, then run restore().
 *   FILE: the backup's file name, like "CSC website backup 2026-12-13 0200.json"
 *   WHAT: one thing to bring back, like "data/site/content/posts" (the Posts list),
 *         or "data/site/content" for every page and list. It replaces what's there now.
 * Run backup() first, so today's version is saved too.
 */
function restore() {
  const FILE = "CSC website backup 2026-12-13 0200.json";
  const WHAT = "data/site/content/posts";
  const it = folder_().getFilesByName(FILE);
  if (!it.hasNext()) throw new Error("No backup named " + FILE + ". Run listBackups() to see the names.");
  const saved = JSON.parse(it.next().getBlob().getDataAsString()).docs;
  const paths = Object.keys(saved).filter(p => p === WHAT || p.indexOf(WHAT + "/") === 0);
  if (!paths.length) throw new Error("That backup has nothing at " + WHAT + ".");
  paths.forEach(p => putDoc_(p, saved[p]));
  Logger.log("Brought back %s: %s", paths.length, paths.join(", "));
}

function folder_() {
  const it = DriveApp.getFoldersByName(SETTINGS.backupFolder);
  return it.hasNext() ? it.next() : DriveApp.createFolder(SETTINGS.backupFolder);
}
function strip_(d) { const o = Object.assign({}, d); delete o.__id; delete o.__kind; return o; }
function api_(path) { return `https://firestore.googleapis.com/v1/projects/${SETTINGS.projectId}/databases/(default)/documents/${path}`; }
function auth_() { return { Authorization: "Bearer " + ScriptApp.getOAuthToken() }; }
function listFull_(path, size) {
  const rows = []; let token = "";
  do {
    const res = UrlFetchApp.fetch(`${api_(path)}?pageSize=${size}${token ? "&pageToken=" + encodeURIComponent(token) : ""}`, { headers: auth_(), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error("Firestore " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300));
    const j = JSON.parse(res.getContentText());
    (j.documents || []).forEach(doc => { const d = plain_({ mapValue: { fields: doc.fields || {} } }); d.__id = doc.name.split("/").pop(); rows.push(d); });
    token = j.nextPageToken || "";
  } while (token);
  return rows;
}
function getDoc_(path) {
  const res = UrlFetchApp.fetch(api_(path), { headers: auth_(), muteHttpExceptions: true });
  if (res.getResponseCode() === 404) return null;
  if (res.getResponseCode() !== 200) throw new Error("Firestore " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300));
  return plain_({ mapValue: { fields: JSON.parse(res.getContentText()).fields || {} } });
}
function putDoc_(path, data) {
  const res = UrlFetchApp.fetch(api_(path), { method: "patch", headers: auth_(), contentType: "application/json", muteHttpExceptions: true,
    payload: JSON.stringify({ fields: fs_(data).mapValue.fields }) });
  if (res.getResponseCode() !== 200) throw new Error("Couldn't restore " + path + ": " + res.getContentText().slice(0, 300));
}
// plain values → Firestore's format
function fs_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fs_) } };
  if (typeof v === "object") { const f = {}; Object.keys(v).forEach(k => { f[k] = fs_(v[k]); }); return { mapValue: { fields: f } }; }
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: String(v) };
}
