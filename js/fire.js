/* UST CSC Website - live saves on the site's own address (GitHub Pages), through Firebase.
 *
 * The preview copy keeps using its own storage; this file switches itself off there.
 * Visitors read the saved content with one small request (no Firebase download).
 * Signed-in members load Firebase so Admin can save, and so profiles follow them.
 * Who may save what is enforced by firestore.rules and storage.rules, not by this file.
 */
(() => {
  const D = window.CSC_DATA || {};
  const C = D.firebase;
  if (!C || !C.apiKey || !C.projectId) return;
  if (window.claude && typeof window.claude.use === "function") return;
  if (!/^https?:$/.test(location.protocol)) return;

  const VENDOR = "js/vendor/";
  const loadScript = src => new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = res; s.onerror = () => rej(Object.assign(new Error("load"), { code: "unavailable" }));
    document.head.appendChild(s);
  });

  /* ---------- Firebase itself, loaded only when someone signs in ---------- */
  let sdkP = null, current = null, authKnown = null, pendingSignIn = null;
  const authKnownP = new Promise(r => { authKnown = r; });
  const upgrades = [];   // live listeners waiting for a sign-in
  const sdk = () => sdkP || (sdkP = loadScript(VENDOR + "firebase-app-compat.js")
    .then(() => Promise.all([loadScript(VENDOR + "firebase-auth-compat.js"), loadScript(VENDOR + "firebase-firestore-compat.js")]))
    .then(() => {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp({
        apiKey: C.apiKey, authDomain: C.authDomain, projectId: C.projectId,
        storageBucket: C.storageBucket, messagingSenderId: C.messagingSenderId, appId: C.appId
      });
      const auth = app.auth(), fs = app.firestore();
      auth.onAuthStateChanged(u => {
        current = u || null; authKnown();
        if (current) upgrades.splice(0).forEach(fn => { try { fn(); } catch (err) {} });
      });
      return { app, auth, fs };
    })
    .catch(err => { sdkP = null; authKnown(); throw err; }));

  const emailOf = token => {
    try {
      const p = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return String(JSON.parse(decodeURIComponent(atob(p).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join(""))).email || "").toLowerCase();
    } catch (err) { return ""; }
  };
  // the Google sign-in the site already did, handed on to Firebase
  const signIn = idToken => (pendingSignIn = (async () => {
    const { auth } = await sdk();
    await authKnownP;
    const email = emailOf(idToken);
    if (current && email && String(current.email || "").toLowerCase() === email) return current;
    if (current) await auth.signOut();
    try {
      await auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(idToken));
    } catch (err) {
      console.warn("[CSC] Firebase sign-in failed:", err && err.code, err && err.message);
      window.CSC_FIRE.lastError = err && err.code || "unknown";
    }
    return current;
  })().finally(() => { pendingSignIn = null; }));
  const signOut = async () => { if (!sdkP) return; try { const { auth } = await sdkP; await auth.signOut(); } catch (err) {} };
  document.addEventListener("csc-logout", signOut);

  // a sign-in kept from earlier in this tab: Firebase keeps its own, so load it now
  try {
    if (sessionStorage.getItem("csc-admin-session") || sessionStorage.getItem("csc-member-session") || sessionStorage.getItem("csc-lsc-session") || sessionStorage.getItem("csc-msg-session")) sdk().catch(() => {});
  } catch (err) {}

  const authed = async () => {
    if (pendingSignIn) await pendingSignIn.catch(() => {});
    if (!sdkP) return null;
    try { await sdkP; } catch (err) { return null; }
    await authKnownP;
    return current;
  };

  const CODES = { "permission-denied": "permission_denied", unauthenticated: "permission_denied", "resource-exhausted": "quota_exceeded", unavailable: "unavailable", "deadline-exceeded": "unavailable", "invalid-argument": "too_big" };
  const mapErr = err => Object.assign(new Error((err && err.message) || "error"), { code: CODES[err && err.code] || (err && err.code) || "unknown", list: err && err.list });
  const notSignedIn = () => Object.assign(new Error("not signed in"), { code: "permission_denied" });

  /* ---------- reading without Firebase: one REST request ---------- */
  const decode = v => {
    if (!v || typeof v !== "object") return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return Number(v.doubleValue);
    if ("booleanValue" in v) return !!v.booleanValue;
    if ("nullValue" in v) return null;
    if ("timestampValue" in v) return v.timestampValue;
    if ("mapValue" in v) { const o = {}, f = (v.mapValue && v.mapValue.fields) || {}; Object.keys(f).forEach(k => { o[k] = decode(f[k]); }); return o; }
    if ("arrayValue" in v) return ((v.arrayValue && v.arrayValue.values) || []).map(decode);
    return null;
  };
  const restList = async path => {
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.projectId)}/databases/(default)/documents/${path}`;
    const docs = []; let token = "";
    for (let page = 0; page < 10; page++) {
      const r = await fetch(`${base}?pageSize=100&key=${encodeURIComponent(C.apiKey)}${token ? "&pageToken=" + encodeURIComponent(token) : ""}`);
      if (!r.ok) throw Object.assign(new Error("read"), { code: r.status === 403 ? "permission_denied" : "unavailable" });
      const j = await r.json();
      (j.documents || []).forEach(d => {
        const fields = {}; Object.keys(d.fields || {}).forEach(k => { fields[k] = decode(d.fields[k]); });
        docs.push({ id: String(d.name).split("/").pop(), exists: true, data: () => fields });
      });
      if (!j.nextPageToken) break;
      token = j.nextPageToken;
    }
    return { docs, metadata: { fromCache: false } };
  };

  /* ---------- the same shape the site's storage code already uses ---------- */
  const isDocPath = path => path.split("/").length % 2 === 0;
  const ref = path => ({
    doc: id => ref(path + "/" + id),
    collection: name => ref(path + "/" + name),
    async set(data) {
      if (!(await authed())) throw notSignedIn();
      const { fs } = await sdkP;
      try { await fs.doc(path).set(data); } catch (err) { throw mapErr(err); }
    },
    async get() {
      if (!(await authed())) throw notSignedIn();
      const { fs } = await sdkP;
      try { return await fs.doc(path).get(); } catch (err) { throw mapErr(err); }
    },
    onSnapshot(cb, onErr) {
      let stop = null, done = false;
      const live = async () => {
        if (done || stop) return;
        try { const { fs } = await sdkP; if (done) return; stop = (isDocPath(path) ? fs.doc(path) : fs.collection(path)).onSnapshot(cb, err => onErr && onErr(mapErr(err))); }
        catch (err) { if (onErr) onErr(mapErr(err)); }
      };
      (async () => {
        if (isDocPath(path)) {   // private documents: signed-in only
          if (await authed()) live(); else if (onErr) onErr(notSignedIn());
          return;
        }
        // public lists: one quick read for everyone, then live updates once signed in
        if (await authed()) { live(); return; }
        try { const snap = await restList(path); if (!done && !stop) cb(snap); }
        catch (err) { if (onErr && !stop) onErr(mapErr(err)); }
        upgrades.push(live);
        if (current) live();
      })();
      return () => { done = true; if (stop) stop(); };
    }
  });
  const db = { doc: ref, collection: ref };

  const user = {
    id: async () => { const u = await authed(); return u ? u.uid : null; },
    canEdit: async () => ((await authed()) ? true : null),
    profiles: async ids => { const u = current; return u && (ids || []).includes(u.uid) ? { [u.uid]: { name: u.displayName || "" } } : {}; }
  };

  // Photos: Firebase Storage when it's switched on (Blaze plan). Otherwise each photo is
  // kept as its own small document in the database, and the content holds "fsimg:<id>".
  let storageP = null, storageOff = false;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const toDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  // each saved photo stays under a size budget (members.admin.photoKeepKb in data.js, default 350 KB),
  // so the free 1 GB lasts for years; always under Firestore's 1 MB document limit
  const keepChars = () => {
    const kb = Number((((D.members || {}).admin) || {}).photoKeepKb);
    return Math.min(900000, Math.round((Number.isFinite(kb) && kb >= 80 ? kb : 350) * 1024 * 4 / 3));   // base64 adds a third
  };
  const fitPhoto = async blob => {
    const limit = keepChars();
    let url = await toDataUrl(blob);
    if (url.length <= limit) return url;
    const bmp = await createImageBitmap(blob);
    const draw = (scale, q) => {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", q);
    };
    // first lower the quality a little, then make the photo smaller
    for (const q of [0.8, 0.72, 0.65]) { url = draw(1, q); if (url.length <= limit) return url; }
    let scale = 1;
    for (let i = 0; i < 8 && url.length > limit; i++) { scale *= 0.85; url = draw(scale, 0.7); }
    return url;
  };
  const toStorage = async (blob, opts) => {
    const onP = (opts && typeof opts.onProgress === "function") ? opts.onProgress : () => {};
    // Storage needs the Blaze plan: only try it once data.js says it's switched on
    if (storageOff || !C.useStorage) return null;
    let task = null, timer = null;
    try {
      if (!storageP) storageP = loadScript(VENDOR + "firebase-storage-compat.js").then(() => { const st = firebase.app().storage(); st.setMaxUploadRetryTime(20000); st.setMaxOperationRetryTime(20000); return st; });
      const st = await storageP;
      const r = st.ref("uploads/" + newId() + ".jpg");
      task = r.put(blob, { contentType: (opts && opts.type) || "image/jpeg", cacheControl: "public, max-age=31536000" });
      let moved = false;
      task.on("state_changed", s => { if (s.totalBytes && s.bytesTransferred > 0) { moved = true; onP(s.bytesTransferred / s.totalBytes); } });
      // no bytes moving after 25 seconds: give up on Storage and keep the photo in the database
      timer = setTimeout(() => { if (!moved && task) task.cancel(); }, 25000);
      await task;
      clearTimeout(timer);
      return await r.getDownloadURL();
    } catch (err) {
      clearTimeout(timer);
      console.warn("[CSC] Photo storage isn't on; keeping photos in the database instead.", err && err.code);
      storageOff = true; storageP = null;
      return null;
    }
  };
  const assets = {
    async upload(blob, opts) {
      if (!(await authed())) return null;
      const url = await toStorage(blob, opts);
      if (url) return { url };
      const id = newId(), data = await fitPhoto(blob);
      const { fs } = await sdkP;
      // Firestore waits quietly while offline: stop after a minute and say so
      let t = null;
      const tooLong = new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error("slow"), { code: "unavailable" })), 60000); });
      try { await Promise.race([fs.doc("data/site/photos/" + id).set({ data, at: Date.now(), bytes: data.length }), tooLong]); }
      catch (err) { throw err && err.code === "unavailable" ? err : mapErr(err); }
      finally { clearTimeout(t); }
      imgCache[id] = data; remember(id, data);
      return { url: "fsimg:" + id };
    }
  };

  /* ---------- showing those photos ---------- */
  const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const imgCache = {}, imgBusy = {}, imgFailed = {};
  // keep a few photos on this device, leaving room for the site's own saved copy
  const remember = (id, data) => {
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith("csc-img:"));
      if (keys.length >= 10) keys.slice(0, keys.length - 9).forEach(k => localStorage.removeItem(k));
      localStorage.setItem("csc-img:" + id, data);
    } catch (err) {}
  };
  let paintT = 0;
  const repaint = () => {
    clearTimeout(paintT);
    paintT = setTimeout(() => {
      if (typeof window.CSC_RENDER === "function") window.CSC_RENDER();
      document.dispatchEvent(new CustomEvent("csc-img"));
    }, 60);
  };
  const loadImg = async id => {
    imgBusy[id] = true;
    try {
      let data = null;
      try { data = localStorage.getItem("csc-img:" + id); } catch (err) {}
      if (!data) {
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.projectId)}/databases/(default)/documents/data/site/photos/${encodeURIComponent(id)}?key=${encodeURIComponent(C.apiKey)}`);
        if (!r.ok) throw new Error("photo " + r.status);
        const j = await r.json();
        data = decode(j.fields && j.fields.data);
        if (typeof data !== "string" || !/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(data)) throw new Error("bad photo");
        remember(id, data);
      }
      imgCache[id] = data;
    } catch (err) { imgFailed[id] = true; }
    finally { imgBusy[id] = false; repaint(); }
  };
  window.CSC_IMG = u => {
    const m = /^fsimg:([a-z0-9]{6,40})$/i.exec(String(u || ""));
    if (!m) return "";
    const id = m[1];
    if (imgCache[id]) return imgCache[id];
    if (imgFailed[id]) return "";
    if (!imgBusy[id]) loadImg(id);
    return PIXEL;
  };

  // the photo list without the photos themselves (only when and how big), for Admin's storage check
  const photoList = async () => {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.projectId)}/databases/(default)/documents/data/site:runQuery?key=${encodeURIComponent(C.apiKey)}`;
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "photos" }], select: { fields: [{ fieldPath: "at" }, { fieldPath: "bytes" }] } } }) });
    if (!r.ok) throw Object.assign(new Error("list"), { code: r.status === 403 ? "permission_denied" : "unavailable" });
    const rows = await r.json();
    return (Array.isArray(rows) ? rows : []).filter(x => x && x.document).map(x => {
      const f = x.document.fields || {};
      return { id: String(x.document.name).split("/").pop(), at: Number(decode(f.at)) || 0, bytes: Number(decode(f.bytes)) || 0 };
    });
  };
  const deletePhotos = async ids => {
    if (!(await authed())) throw notSignedIn();
    const { fs } = await sdkP, gone = [];
    for (const id of ids) {
      try { await fs.doc("data/site/photos/" + id).delete(); gone.push(id); delete imgCache[id]; try { localStorage.removeItem("csc-img:" + id); } catch (err) {} }
      catch (err) { if (err && err.code === "permission-denied") throw mapErr(err); }
    }
    return gone;
  };

  /* ---------- local student councils' event requests ---------- */
  const PR = "data/site/promoRequests";
  const rows = s => s.docs.map(d => Object.assign({ id: d.id }, d.data()));
  const withFs = async fn => { if (!(await authed())) throw notSignedIn(); const { fs } = await sdkP; try { return await fn(fs); } catch (err) { throw mapErr(err); } };
  const requests = {
    submit: data => withFs(async fs => { const id = newId(); await fs.doc(PR + "/" + id).set(data); return id; }),
    mine: email => withFs(async fs => rows(await fs.collection(PR).where("submittedBy", "==", email).get())),
    // every request of one council or organization, so its officers see each other's
    group: (field, value) => withFs(async fs => rows(await fs.collection(PR).where(field, "==", value).get())),
    all: () => withFs(async fs => rows(await fs.collection(PR).get())),
    decide: (id, patch) => withFs(fs => fs.doc(PR + "/" + id).update(patch)),
    remove: id => withFs(fs => fs.doc(PR + "/" + id).delete()),
    lscList: () => withFs(async fs => { const d = await fs.doc("data/lscPromoters").get(); return d.exists ? (d.data().list || []) : null; }),
    lscNames: () => withFs(async fs => { const d = await fs.doc("data/lscPromoters").get(); return d.exists ? (d.data().names || {}) : {}; }),
    setLscList: (list, names) => withFs(fs => fs.doc("data/lscPromoters").set({ list, names: names || {}, updatedAt: Date.now() }))
  };

  /* ---------- student organizations allowed to send event requests (one document per email; kept private) ---------- */
  const OG = "data/site/orgs", EA = "data/site/emailAsks";
  const low = e => String(e || "").trim().toLowerCase();
  const orgs = {
    get: email => withFs(async fs => { const d = await fs.doc(OG + "/" + low(email)).get(); return d.exists ? Object.assign({ id: d.id }, d.data()) : null; }),
    all: () => withFs(async fs => rows(await fs.collection(OG).get())),
    set: (email, data) => withFs(fs => fs.doc(OG + "/" + low(email)).set(Object.assign({}, data, { email: low(email) }))),
    remove: email => withFs(fs => fs.doc(OG + "/" + low(email)).delete())
  };
  /* ---------- asks to register a new sign-in email, or to change one (councils and organizations) ---------- */
  const emailAsks = {
    mine: email => withFs(async fs => { const d = await fs.doc(EA + "/" + low(email)).get(); return d.exists ? Object.assign({ id: d.id }, d.data()) : null; }),
    send: (email, data) => withFs(fs => fs.doc(EA + "/" + low(email)).set(Object.assign({}, data, { email: low(email) }))),
    all: () => withFs(async fs => rows(await fs.collection(EA).get())),
    decide: (id, patch) => withFs(fs => fs.doc(EA + "/" + id).update(patch)),
    remove: id => withFs(fs => fs.doc(EA + "/" + id).delete())
  };

  /* ---------- approvals: staff changes wait here until the PRO or a PRO coordinator approves them ---------- */
  const AP = "data/site/approvals";
  const approvals = {
    send: (id, data) => withFs(fs => fs.doc(AP + "/" + id).set(data)),
    mine: email => withFs(async fs => rows(await fs.collection(AP).where("by", "==", email).get())),
    // a Director's committee: its waiting changes
    team: t => withFs(async fs => rows(await fs.collection(AP).where("team", "==", t).get())),
    all: () => withFs(async fs => rows(await fs.collection(AP).get())),
    decide: (id, patch) => withFs(fs => fs.doc(AP + "/" + id).update(patch)),
    remove: id => withFs(fs => fs.doc(AP + "/" + id).delete())
  };

  /* ---------- change history: who sent, endorsed and approved each change (never edited or deleted) ---------- */
  const CH = "data/site/changes";
  const changes = {
    add: data => withFs(fs => fs.doc(CH + "/" + newId()).set(data)),
    recent: n => withFs(async fs => rows(await fs.collection(CH).orderBy("at", "desc").limit(n || 200).get())),
    mine: email => withFs(async fs => rows(await fs.collection(CH).where("by", "==", email).get()))
  };

  /* ---------- students' messages to a committee (Communications, Internal Affairs) ---------- */
  const TH = "data/site/threads";
  const inbox = {
    // a new conversation: the thread and its first message in one write
    start: (thread, text, pic, title) => withFs(async fs => {
      const id = newId(), b = fs.batch();
      b.set(fs.doc(TH + "/" + id), thread);
      b.set(fs.doc(TH + "/" + id + "/msgs/" + newId()), Object.assign({ text, from: "student", by: thread.by, at: thread.at }, pic ? { pic } : {}, title ? { title } : {}));
      await b.commit(); return id;
    }),
    mine: email => withFs(async fs => rows(await fs.collection(TH).where("by", "==", low(email)).get())),
    forTeam: to => withFs(async fs => rows(await fs.collection(TH).where("to", "==", to).get())),
    messages: id => withFs(async fs => rows(await fs.collection(TH + "/" + id + "/msgs").get()).sort((a, b) => (a.at || 0) - (b.at || 0))),
    // a reply: the message, and the thread's last-message time and count
    reply: (id, msg, patch) => withFs(async fs => {
      const b = fs.batch();
      b.set(fs.doc(TH + "/" + id + "/msgs/" + newId()), msg);
      b.update(fs.doc(TH + "/" + id), patch);
      await b.commit();
    }),
    setStatus: (id, patch) => withFs(fs => fs.doc(TH + "/" + id).update(patch)),
    // the signed-in team member's name, shown under their replies and as Care of
    // the signed-in person's Google profile picture, shown beside their messages
    myPic: () => { const u = current && current.photoURL; return /^https:\/\//.test(u || "") ? String(u).slice(0, 500) : ""; },
    myName: () => current ? String(current.displayName || String(current.email || "").split("@")[0] || "").slice(0, 80) : "",
    remove: id => withFs(async fs => {
      const ms = await fs.collection(TH + "/" + id + "/msgs").get();
      for (const d of ms.docs) await d.ref.delete();
      await fs.doc(TH + "/" + id).delete();
    })
  };

  /* ---------- the council's own font (Admin → Customize the site → Look of the site) ---------- */
  const fontCache = {};
  const fonts = {
    async upload(data) {
      if (!(await authed())) throw notSignedIn();
      const id = newId(), { fs } = await sdkP;
      try { await fs.doc("data/site/fonts/" + id).set({ data, at: Date.now(), bytes: data.length }); }
      catch (err) { throw mapErr(err); }
      fontCache[id] = data;
      return "fsfont:" + id;
    },
    async get(u) {
      const m = /^fsfont:([a-z0-9]{6,40})$/i.exec(String(u || "")); if (!m) return "";
      const id = m[1]; if (fontCache[id]) return fontCache[id];
      const r = await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.projectId)}/databases/(default)/documents/data/site/fonts/${encodeURIComponent(id)}?key=${encodeURIComponent(C.apiKey)}`);
      if (!r.ok) throw new Error("font " + r.status);
      const j = await r.json(), data = decode(j.fields && j.fields.data);
      if (typeof data !== "string" || !/^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new Error("bad font");
      return (fontCache[id] = data);
    }
  };

  window.CSC_FIRE = {
    photoList, deletePhotos, requests, approvals, changes, orgs, emailAsks, inbox,
    fonts,
    backupStatus: () => withFs(async fs => { const d = await fs.doc("data/site/status/backup").get(); return d.exists ? d.data() : null; }),
    use: name => Promise.resolve(name === "db" ? db : name === "user" ? user : name === "assets" ? assets : null),
    signIn, signOut,
    signedIn: async () => !!(await authed()),
    lastError: ""
  };
})();
