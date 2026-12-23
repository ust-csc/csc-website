/* Set-up mode (opening the Members hub and Admin without Google sign-in) only works inside
   the preview copy of the site and on a test computer, never on the public website. */
window.CSC_SETUP_OK = () => !!(window.claude && typeof window.claude.use === "function")
  || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
// the set-up buttons carry no wording on the public page; it is added only where set-up mode works
window.CSC_SETUP_LABEL = b => { if (b && window.CSC_SETUP_OK()) b.textContent = b.id === "admin-preview" ? "Open Admin (preview copy)" : "Continue (preview copy)"; };
// the preview copy's tools can load a moment after the page: look again and show the buttons
[400, 1500, 4000].forEach(ms => setTimeout(() => {
  if (!window.CSC_SETUP_OK()) return;
  const hasId = !!(window.CSC_DATA && CSC_DATA.members && CSC_DATA.members.auth && CSC_DATA.members.auth.googleClientId);
  const inPreview = !!(window.claude && typeof window.claude.use === "function");
  ["hub-preview", "admin-preview"].forEach(id => {
    const b = document.getElementById(id); if (!b) return;
    window.CSC_SETUP_LABEL(b); b.hidden = false;
    const box = b.closest(".login-setup");
    if (box && hasId) {
      box.hidden = false;
      const p = box.querySelector("p");
      if (p && !p.dataset.swapped) { p.dataset.swapped = "1"; p.innerHTML = "<strong>Preview copy.</strong> Google sign-in works on ustcsc.com. Here, use the button below."; }
    }
  });
  if (inPreview && hasId) ["gsi-slot", "admin-gsi"].forEach(id => { const g = document.getElementById(id); if (g) g.hidden = true; });
}, ms));
/* UST CSC Website - applies saved page edits before the page renders.
 * Edits made with the on-page Edit button are kept in this browser
 * (localStorage) until they are exported into js/data.js.
 */
(function () {
  "use strict";
  const KEY = "csc-site-edits-v1";
  const D = window.CSC_DATA;
  let store = { paths: {}, copy: {} };
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      store.paths = parsed.paths || {};
      store.copy = parsed.copy || {};
    }
  } catch (err) { /* storage unavailable: start clean */ }

  const walk = (obj, path) => {
    const keys = path.split(".");
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (o == null || typeof o !== "object") return null;
      o = o[keys[i]];
    }
    return o != null && typeof o === "object" ? { parent: o, key: keys[keys.length - 1] } : null;
  };
  const set = (obj, path, value) => { const w = walk(obj, path); if (w) w.parent[w.key] = value; return !!w; };

  /* Content managed on the Admin page. Saved centrally (live) where the site
     runs as the preview copy, and cached here so it shows before the page draws. */
  const SHARED_CACHE = "csc-shared-content-v1";
  const COLLECTIONS = ["posts", "latest", "tigerTrace", "faqs", "downloads", "studentServices.foundItems", "members.processes", "studentServices.grievanceForm", "studentServices.lostFoundForm",
    "writings", "announcements", "promos", "promoAsk", "advisories", "reforms", "gpoaPlan", "officers", "centralBoard", "adviser", "pastCouncils",
    "term", "tagline", "about.mission", "about.vision", "about.gpoa", "about.ebAbout", "about.cbAbout", "councilPhoto", "councilPhotoAlt", "home",
    "serviceBoxes", "chat", "visits", "texts", "hide", "contact.main", "contact.location", "contact.lead", "contact.offices", "hashtags", "social", "lscDirectory", "calls", "seasons", "look",
    "studentServices.grievanceEmail", "studentServices.redtagForm", "studentServices.lostFoundEmail", "studentServices.lostFoundIntro", "hr.email", "hr.intro",
    "ujrf.formUrl", "ujrf.orbitUrl", "ujrf.guidelinesUrl", "ujrf.hours", "ujrf.steps", "ujrf.checklist",
    "members.auth.allowlistSha256", "members.auth.oproSha256", "members.auth.officeSha256", "members.admin.ownerSha256", "members.admin.adminSha256", "members.admin.marketingSha256", "members.admin.commsSha256", "members.admin.promoSha256", "members.admin.ebSha256",
    "members.admin.mkdirSha256", "members.admin.commsdirSha256", "members.accessReviewed", "orgDir"];
  const clone = v => JSON.parse(JSON.stringify(v));
  const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
  const BASE = {};
  COLLECTIONS.forEach(c => { const v = get(D, c); BASE[c] = v === undefined ? (c === "writings" || c === "announcements" || c === "promos" || c === "advisories" || c === "reforms" || c === "gpoaPlan" || c === "pastCouncils" || c === "seasons" || c === "orgDir" || /Sha256$/.test(c) ? [] : "") : clone(v); });
  // shared content must have the same shape as what data.js ships
  const valid = (c, v) => {
    const b = BASE[c];
    if (Array.isArray(b)) return Array.isArray(v);
    if (b && typeof b === "object") return !!v && typeof v === "object" && !Array.isArray(v);
    return typeof v === "string";
  };
  // content: { [path]: value }. Missing paths fall back to data.js.
  const applyShared = content => {
    COLLECTIONS.forEach(c => {
      const v = content && valid(c, content[c]) ? content[c] : BASE[c];
      set(D, c, clone(v));
    });
    // a Term & GPOA save from before the GPOA logo existed has an empty logo: keep the logo that comes with the site
    if (D.about && D.about.gpoa && !D.about.gpoa.logo && BASE["about.gpoa"] && BASE["about.gpoa"].logo) D.about.gpoa.logo = BASE["about.gpoa"].logo;
  };
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(SHARED_CACHE) || "null"); } catch (err) {}
  if (cached && cached.content) COLLECTIONS.forEach(c => { if (valid(c, cached.content[c])) set(D, c, clone(cached.content[c])); });
  if (D.about && D.about.gpoa && !D.about.gpoa.logo && BASE["about.gpoa"] && BASE["about.gpoa"].logo) D.about.gpoa.logo = BASE["about.gpoa"].logo;

  // Edits made with the old "Edit page" button stayed in one browser only; they're no longer applied,
  // so every browser shows what Admin saved.
  D.copy = Object.assign({}, D.copy || {});

  window.CSC_EDITS = { KEY, store, set };
  window.CSC_SHARED = { CACHE: SHARED_CACHE, COLLECTIONS, BASE, get, clone, apply: applyShared, cached };
})();
