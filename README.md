# UST CSC Website — Starter Project

Starter code for the UST Central Student Council website (A.Y. 2026–2027), prepared for OPRO review.

Plain HTML, CSS and JavaScript. No frameworks, no build step needed to run it.

## Sections

| Page | What it shows |
| --- | --- |
| Home | Hero, latest three posts, quick links |
| About & Officers | Mission, vision, Executive Board, Office of the PRO |
| Projects & News | All posts, filterable by Projects / Announcements / Events |
| Tiger Trace | Monthly transparency series, one issue per month ("Track the paw prints") |
| UJRF / Services | How the UJRF works, OPRO Services, a pre-submission checklist |

## Folder layout

```
csc-website/
├── index.html        page structure (all five sections)
├── css/styles.css    look and feel; brand tokens at the top
├── js/data.js        ALL content: officers, posts, Tiger Trace log, UJRF
├── js/main.js        rendering, filters, navigation
├── assets/           put OPRO-made artwork and officer photos here
└── build.py          bundles everything into dist/index.html (one file)
```

## Editing on the page (no code)

1. Sign in to the Members hub with an OPRO account (or use "Preview the hub" while sign-in is not set up yet), then click **✎ Edit page** (bottom right). The button is hidden from everyone else.
2. Click any outlined text and type. Press **Enter** or click elsewhere to save.
3. Click any outlined photo to replace it (officer photos are cropped to 4:5 automatically).
4. On The council page, click **View office** on an officer card to edit that office's coordinators and directors.
5. Click **Done** when finished.

Edits save in **your browser only**. To publish them for everyone, click **Export**:
- **Code project:** "Copy data.js" or "Download data.js", then replace `js/data.js` with it.
- **Single-file site:** "Download full page" and upload it in place of the old `index.html`.

"Discard all my edits" clears your unsaved browser edits. Note: the exported `data.js` drops the
comments in the original file. Text edits to headings and buttons are stored in its `copy` section.

## Updating content (code)

Edit `js/data.js` only:

- **Add a post:** copy an entry in `posts`, put it at the top, change `type`, `title`, `date` (YYYY-MM-DD) and `summary`.
- **Add a Tiger Trace issue (monthly):** add a line at the top of `tigerTrace` with `issue` (number), `month` ("YYYY-MM"), `title`, `summary` and `file` (link to the issue PDF or Drive file).
- **Officer photos:** save to `assets/officers/` and set `photo: "assets/officers/name.jpg"`.
- **UJRF link:** set `ujrf.formUrl` to the official form address.
- Delete every entry marked `sample: true` before launch, and replace every `[placeholder]`.

## Artwork

Dashed frames mark where OPRO-made artwork goes. Per the office's no-AI-content rule, all illustrations, pubmats and photos come from the Creatives and Media committees. To swap a frame for real art, replace the `<div class="art-frame …">` with an `<img src="assets/…" alt="…">`.

## Brand colours

The palette at the top of `css/styles.css` (`--paper`, `--ink`, `--vermilion`, `--gold`) is a placeholder. Replace with the official A.Y. 2026–2027 brand tokens from Creatives.

## Run it locally

Open `index.html` in a browser, or run a tiny server:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Members hub sign-in

The Members hub asks visitors to sign in with Google using a **@ust.edu.ph** account.
The site never handles passwords; Google does the sign-in.

1. Go to console.cloud.google.com → create a project → **APIs & Services → OAuth consent screen**
   (set it up as an *Internal* app if the UST Google Workspace allows it).
2. **Credentials → Create credentials → OAuth client ID → Web application.**
   Under *Authorised JavaScript origins* add the site's address, e.g. `https://ustcsc.github.io`.
3. Paste the Client ID into `js/data.js` → `members.auth.googleClientId`.

Only **CSC members** can get in: `allowlistSha256` holds a SHA-256 code for each member's email
(the emails are obscured, not secret: someone determined could guess and check common UST email patterns, so keep the real files private in Google Drive). To update the list after a change in staff:

1. Keep a private text file of member emails, one per line (do not upload it with the site).
2. Run `python3 tools/hash-emails.py members.txt`.
3. Paste the printed codes into `js/data.js` → `members.auth.allowlistSha256`.

Leave the list empty (`[]`) to let any @ust.edu.ph account in.

**OPRO-only cards:** process cards marked `access: "opro"` (the Brand Kit and Pubmat Templates)
show only to emails in `oproSha256`. Make that list the same way from a file of OPRO emails.
Also share the Brand Kit's Google Drive folder with OPRO members only: the site hides the card,
but Drive sharing is what actually keeps the files private.

Important: this is a sign-in gate for a static website. Someone technical could still read the
page's code, so keep the actual internal documents in Google Drive shared only with CSC members.
While `googleClientId` is empty, the login page shows a "Preview the hub" button for review;
it disappears automatically once the Client ID is added.

## Student services pages

Student services (`#services`) is a menu of five pages: Grievance desk (`#grievance`), Lost and found
(`#lost-found`), Partners and sponsors (`#partners`), Office directory (`#directory`) and Downloads (`#downloads`).

**Downloads:** add files in `js/data.js` → `downloads`. Upload each file to the council's Google Drive,
set sharing to "Anyone with the link", and paste the link as `url`. Only https links are shown.

## Grievance desk and lost and found (Student services, public)

Both open an on-site form; sending it opens an email from the student's own account.
- Grievances go to `studentServices.grievanceEmail` (Grievance and Student Welfare Committee).
- Lost and found reports go to `studentServices.lostFoundEmail`.
- List surrendered items in `studentServices.foundItems` and remove each one once claimed.

## Requests & reports (members only)

A separate members-only page (`#requests`). Office requests are NOT made here: all requests to
CSC offices go through the UJRF (set its Google Form link in `js/data.js` → `ujrf.formUrl`).
- **HR reporting:** Report a member, absence notice, attendance report, leave of absence,
  feedback and resignation. These go to the HR email in `js/data.js` → `hr.email`.

The fields of each HR report are defined in `js/main.js` → `HR_FIELDS`.
Nothing is stored on the website: the sender's own email account sends each request.

## Publish on GitHub Pages

1. Create a repository under a CSC-owned GitHub organization (so it survives turnover).
2. Upload this folder's contents to the repository's main branch.
3. Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. The site appears at `https://<organization>.github.io/<repository>/`.

## Live saves on GitHub Pages (Firebase)

On the site's own address, Admin saves go to Firebase (project `csc-website-d5907`,
set in `js/data.js` → `firebase`). `js/fire.js` connects it; the Claude version ignores it.

- Visitors read the content with one small request; Firebase itself (`js/vendor/`)
  loads only for signed-in members.
- `firestore.rules` and `storage.rules` decide who may save. Paste each into the
  Firebase console (Firestore → Rules, Storage → Rules) and Publish. They contain only
  the SHA-256 role lists, never emails. Once someone saves "Members access" in Admin,
  the rules follow that list.
- The Google Client ID must be safelisted in Firebase: Authentication → Sign-in
  method → Google → "Safelist client IDs from external projects".
- Photos: with the Blaze plan and Storage switched on, uploads go to Storage. Without
  it, a smaller copy is kept inside the content (fine for a few photos, not big galleries).

## Single-file version

`python3 build.py` writes `dist/index.html` with the CSS and JS inlined, for sharing as one file.

## Motion and design rules

The site follows the motion rules of the tasteskill design kit (github.com/Leonxlnx/taste-skill):
- nothing fades in on scroll; only the home hero enters once on load
- linked cards lift 2px with a darker border and a soft shadow; arrows nudge 3px
- buttons step up 1px on hover and press down at 98.5%
- links draw their underline from the left; nav words draw a line under
- hover effects run only with a mouse or trackpad; everything rests under "reduce motion"

## Type and motion (contemporary layer)

- Fonts: Bricolage Grotesque (headings) and Inter (text), open-licence files in `assets/fonts/` with their licences. `build.py` inlines them, so the single-file site needs no internet for fonts.
- Header: frosted glass, shrinks after you scroll, tucks away while scrolling down and returns on the way up. The gold line under it shows reading progress.
- Home: slogan marquee under the hero, bento grid with a gold spotlight that follows the cursor, the cover-art scroll moment.
- Sections rise in as they reach the screen; pages cross-fade where the browser supports it.
- Everything above switches off for visitors who turn on "reduce motion", and content never relies on animation to be visible.
- All styles live at the end of `css/styles.css` under "CONTEMPORARY LAYER"; delete that block to return to the earlier look.

## Admin page (OPRO only)

Open **Members hub → Admin** (or `#admin`). It edits six lists: Updates & events, Home stories, Tiger Trace, FAQs, Downloads, and Lost & found. Add, edit, reorder, duplicate or delete items, then press Save. Required fields and links are checked first, and Tiger Trace allows one issue per month.

Where saves go:
- **Inside the Claude artifact (live):** each list is saved as one shared document (`data/site/content/<list>`). Everyone who opens the site sees the change right away. Only the artifact's owner and people it is shared with as **Editors** can save; everyone else gets a "View only" note. Two officers can work on different lists at the same time; if someone saves a list you are also editing, you are told before you overwrite it.
- **Anywhere else (the real host):** saves stay in that browser. Open "Move content to the real website" and download `data.js` (replace `js/data.js`) or the full page (replace the single-file `index.html`). Both downloads include everything saved, live content included, so this is also how content moves from the artifact to the real host.

"Restore built-in content" removes what was saved and returns to `js/data.js`. The in-page Edit button still works for one-off text and photos; when Admin saves a list, it replaces in-page edits made to that same list.

Menu: Downloads and FAQs now have their own links; on screens under 1180px the menu folds into the Menu button.

### Admin sign-in and owner

- The Admin owner is the OPRO office account, **ustcsc.publicrelationsoffice@gmail.com**, stored as a hash in `members.admin.ownerSha256` in `js/data.js`. To add or change an owner, hash the address with `tools/hash-emails.py` and put it in that list.
- Admin has its own sign-in on the Admin page (also linked as "Admin sign-in" in the footer). Unlike the Members hub, it accepts any Google account, so the Gmail owner can sign in. It uses the same Google Client ID as the Members hub; until that ID is set, a "Preview Admin" button stands in for the sign-in.
- OPRO members can also open Admin with their UST account, or go straight in if they are already signed in to the Members hub. Set `allowOpro: false` to make Admin owner-only.
- The sign-in decides who sees the editor. Live saving in the artifact also needs the person to be an Editor of the artifact (share it with the OPRO account as Editor). On the real host, saves stay in the browser until data.js is uploaded, so no visitor can change the public site.

## Admin, term after term

Admin (`#admin`) now covers the whole site, in three groups:

- **Council:** Term & GPOA (academic year, tagline, GPOA motto, pillars and text, mission, vision), Executive Board (name, position, photo, office, note, coordinators, committees and their people), Central Board, Adviser, Past councils.
- **Posts:** Updates & events (cover photo, more photos, full story), Latest writing, Home stories, Tiger Trace.
- **Services:** FAQs, Downloads, Lost & found.

Photos: press Upload photo. They're resized in the browser first (portraits cropped to 4:5). Inside the artifact they go to its own photo storage; elsewhere they're stored inside the content. "Download data.js" and "Download full page" put every photo inside the file, so nothing is lost when the site moves to its own host.

### Handing over to the next council (every year)

1. Admin → Council → **Term & GPOA** → **Start a new term**. Type the new academic year (it's guessed for you) and, if ready, the new GPOA motto.
2. Keep the boxes ticked to save the outgoing council to **Past councils** and clear names, photos, coordinators and committee members. Positions and committee names stay.
3. Press **Prepare the new term**. Nothing is live yet.
4. Fill in **Executive Board**, **Central Board** and **Adviser** with the new officers and their photos, and the GPOA text in Term & GPOA.
5. Press **Save and publish** (or **Save in this browser**, then download data.js for the real host).
6. Give the new OPRO access: add their emails to the hashed lists in `js/data.js` (`members.auth.allowlistSha256`, `oproSha256`) with `tools/hash-emails.py`, and share the artifact with them as Editor.

## Latest

The **Latest** page (`#latest`) holds writing by the council: statements, articles, essays, open letters, opinion and literary pieces. Each piece opens on its own page with a link you can share (`#latest/<web-address>`). The newest three also show on the home page. Posts on Updates now open the same way (`#updates/<web-address>`), with their photos.
