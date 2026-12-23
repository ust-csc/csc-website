/* Home page top: the tiger walk.
   Moving the mouse (or dragging a finger) leaves gold Tiger Trace paw prints that press in
   and fade. A tap leaves a big paw with roar rings and makes the crest shake. When no one
   touches it for a few seconds, a tiger walks across on its own toward Tiger Trace in the menu.
   Tapping the crest three times quickly: the tiger walks once around the heading and roars.
   On phones, tilting the phone steers the tiger (iPhones ask once, on the first tap).
   During a season or event, the prints use its paw mark (window.CSC_PAW_OVERRIDE, set by seasons.js).
   Admin → Home → Moving band & cover: turn it off, or set the speed.
   Pauses off screen; people who turn on "reduce motion" see a short still trail. No libraries. */
(function () {
  const hero = document.querySelector(".hero-x");
  if (!hero) return;
  // read each time: Admin's saved settings can arrive after the page opens
  // Admin → Customize the site → Look of the site (older saves kept these on the home page settings)
  const homeSet = () => { const D = window.CSC_DATA || {}, L = D.look || {}, H = D.home || {};
    return { tigerWalk: L.tigerWalk === false ? false : (L.tigerWalk === undefined ? H.tigerWalk : true), tigerSpeed: L.tigerSpeed || H.tigerSpeed || "" }; };
  const off = () => homeSet().tigerWalk === false;
  let SPEED = 1;
  const img = hero.querySelector(".hero-crest");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const cv = document.createElement("canvas");
  cv.className = "hero-fx"; cv.setAttribute("aria-hidden", "true");
  (hero.querySelector(".bg-layers") || hero).appendChild(cv);
  const ctx = cv.getContext("2d");
  const GOLD = "248,188,1";
  let W = 0, H = 0, dpr = 1, phone = false;
  const ptr = { x: -9999, y: -9999, on: false, lx: 0, ly: 0 };

  // the same paw as Tiger Trace (the --paw image in the styles), tinted gold, plus a dark copy for its shadow
  let paw = null, pawDark = null;
  (function () {
    const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--paw") || "");
    if (!m) return;
    const im = new Image();
    im.onload = () => {
      const tint = col => { const c = document.createElement("canvas"); c.width = 320; c.height = Math.round(320 * im.height / im.width);   // drawn large, so prints stay crisp
        const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c; };
      paw = tint("#f8bc01"); pawDark = tint("#02011f");
    };
    im.src = m[1].trim();
  })();
  function drawPaw(p, al, dark) {
    const ov = window.CSC_PAW_OVERRIDE, sprite = ov || (dark ? pawDark : paw);
    if (!sprite || (ov && dark)) return;
    const w = (ov ? 38 : 36) * p.s, h = w * sprite.height / sprite.width;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.max(0, al); ctx.imageSmoothingQuality = "high";
    if (!dark) { ctx.shadowColor = "rgba(248,188,1,.45)"; ctx.shadowBlur = 8 * p.s; }
    ctx.drawImage(sprite, -w / 2, -h / 2 - (ov ? 0 : 2 * p.s), w, h); ctx.restore();
  }
  function size() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; phone = W < 760;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function crestBox() {
    const hr = hero.getBoundingClientRect(), ir = img && img.getBoundingClientRect();
    return ir && ir.width ? { x: ir.left - hr.left + ir.width / 2, y: ir.top - hr.top + ir.height / 2, r: ir.width / 2 } : { x: W * .8, y: H * .5, r: 150 };
  }
  function tilt(x, y) { if (!img) return; img.style.setProperty("--tx", x.toFixed(2) + "deg"); img.style.setProperty("--ty", y.toFixed(2) + "deg"); }

  let prints = [], rings = [], shake = 0, acc = 0, side = 1, walker = null, idle = performance.now() - 4500, crestTaps = [], steer = null;
  const STEP = () => phone ? 34 : 46, S = () => phone ? .9 : 1.15;
  function step(x, y, ang) {
    const off = (phone ? 9 : 12) * side; side *= -1;   // left and right in turn
    prints.push({ x: x + Math.cos(ang + 1.5708) * off, y: y + Math.sin(ang + 1.5708) * off, a: ang + 1.5708, t: 0, s: S() });
    const cap = phone ? 30 : 70; if (prints.length > cap) prints.splice(0, prints.length - cap);
  }
  function roar(x, y, big) { for (let i = 0; i < (big ? 6 : 3); i++) rings.push({ x, y, t: -i * 9, big }); shake = big ? 1.6 : 1; }
  // where the walk ends: under Tiger Trace in the menu on computers, beside the buttons on phones
  function target() {
    const hr = hero.getBoundingClientRect(), nav = !phone && document.querySelector('.site-nav a[href="#tiger-trace"]');
    if (nav) { const r = nav.getBoundingClientRect(); if (r.width) return { x: r.left - hr.left + r.width / 2, y: 70 }; }
    return { x: W * .72, y: H - 60 };
  }
  function walk(pts, done, loop) { walker = { pts, i: 0, x: pts[0].x, y: pts[0].y, t: 0, done, loop }; }
  // a long, winding walk across the whole hero, so it never stops after a few steps
  function trail() {
    // keep to the part of the hero that's on screen
    const hr = hero.getBoundingClientRect(), V = Math.max(200, Math.min(H, innerHeight - Math.max(0, hr.top)));
    const t = target(), pts = [], fromLeft = Math.random() < .5;
    const way = phone
      ? [[fromLeft ? -40 : W + 40, V * .5], [W * .62, V * .68], [W * .35, V * .8], [fromLeft ? W + 40 : -40, V * .92]]
      : [[W + 40, V * .72], [W * .72, V * .86], [W * .45, V * .8], [W * .56, V * .5], [t.x, t.y]];
    for (let i = 0; i < way.length - 1; i++) {
      const [ax, ay] = way[i], [bx, by] = way[i + 1];
      for (let k = 0; k < 12; k++) { const u = k / 12; pts.push({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u + Math.sin(u * 3.14) * H * .03 }); }
    }
    pts.push({ x: way[way.length - 1][0], y: way[way.length - 1][1] });
    walk(pts, null);
  }
  function loopHeading() {
    const h = hero.querySelector("h1"), hr = hero.getBoundingClientRect(); if (!h) return;
    const r = h.getBoundingClientRect(), cx = r.left - hr.left + r.width / 2, cy = r.top - hr.top + r.height / 2, rx = r.width / 2 + 40, ry = r.height / 2 + 34, pts = [];
    for (let k = 0; k <= 48; k++) { const a = Math.PI * .5 + k / 48 * 6.2832; pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }); }
    walk(pts, () => { const e = pts[pts.length - 1]; roar(e.x, e.y, true); }, true);
  }
  function still() {   // reduce motion: a short trail, drawn once
    const t = target(); prints = [];
    for (let i = 5; i >= 1; i--) prints.push({ x: t.x + i * 34, y: t.y + i * 18 * (phone ? -1 : 1), a: phone ? -1.03 : -.53, t: 30, s: S(), keep: true });
    ctx.clearRect(0, 0, W, H); for (const p of prints) drawPaw(p, .8);
  }

  function local(e) { const r = hero.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return { x: t.clientX - r.left, y: t.clientY - r.top }; }
  function move(e) {
    const p = local(e);
    if (!ptr.on) { ptr.lx = p.x; ptr.ly = p.y; }
    ptr.x = p.x; ptr.y = p.y; ptr.on = true;
    if (!steer && !calm.matches && !off()) {
      idle = performance.now(); if (walker && !walker.loop) walker = null;
      acc += Math.hypot(p.x - ptr.lx, p.y - ptr.ly);
      if (acc > STEP()) { acc = 0; step(p.x, p.y, Math.atan2(p.y - ptr.ly, p.x - ptr.lx)); }
    }
    ptr.lx = p.x; ptr.ly = p.y;
  }
  hero.addEventListener("pointermove", move, { passive: true });
  hero.addEventListener("touchmove", move, { passive: true });
  hero.addEventListener("pointerleave", () => { ptr.on = false; });
  hero.addEventListener("touchend", () => { ptr.on = false; });
  hero.addEventListener("pointerdown", e => {
    if (off() || calm.matches || e.target.closest("a,button,input,select,textarea")) return;
    const p = local(e); idle = performance.now(); askTilt();
    const c = crestBox();
    if (Math.hypot(p.x - c.x, p.y - c.y) < c.r * .9) {   // three quick taps on the crest
      const now = performance.now(); crestTaps = crestTaps.filter(t => now - t < 2000); crestTaps.push(now);
      if (crestTaps.length >= 3) { crestTaps = []; loopHeading(); return; }
    }
    prints.push({ x: p.x, y: p.y, a: 0, t: 0, s: phone ? 1.25 : 1.5 });
    roar(p.x, p.y, false);
  });
  // phones: tilting steers the tiger
  let asked = false;
  function askTilt() {
    if (asked || !phone || typeof DeviceOrientationEvent === "undefined") return; asked = true;
    const on = () => window.addEventListener("deviceorientation", e => {
      if (e.gamma == null) return;
      if (!steer) steer = { x: W / 2, y: H * .75, vx: 0, vy: 0, gx: 0, gy: 0, acc: 0 };
      steer.gx = Math.max(-30, Math.min(30, e.gamma)); steer.gy = Math.max(-30, Math.min(30, (e.beta || 0) - 40));
      if (Math.abs(steer.gx) < 4 && Math.abs(steer.gy) < 4) steer.gx = steer.gy = 0;
    });
    if (DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(s => s === "granted" && on()).catch(() => {}); else on();
  }

  let last = 0;
  function frame(now) {
    // speed is per second, not per screen refresh, so fast (120 Hz and up) screens don't double it
    const dt = last ? Math.min(50, now - last) / 16.67 : 1; last = now;
    if (steer) {
      const T = steer; T.vx += (T.gx * .05 - T.vx) * .1; T.vy += (T.gy * .05 - T.vy) * .1;
      const ox = T.x, oy = T.y; T.x = Math.max(20, Math.min(W - 20, T.x + T.vx * SPEED * dt)); T.y = Math.max(H * .35, Math.min(H - 20, T.y + T.vy * SPEED * dt));
      T.acc += Math.hypot(T.x - ox, T.y - oy); if (T.acc > STEP()) { T.acc = 0; step(T.x, T.y, Math.atan2(T.y - oy, T.x - ox)); }
    } else if (!walker && now - idle > 4000) trail();
    const w = walker;
    if (w) {
      let left = (phone ? 1.7 : 1.8) * SPEED * (w.loop ? 1.4 : 1) * dt;
      while (left > 0 && w.i < w.pts.length - 1) {
        const n = w.pts[w.i + 1], d = Math.hypot(n.x - w.x, n.y - w.y);
        if (d <= left) { left -= d; w.x = n.x; w.y = n.y; w.i++; }
        else { const ox = w.x, oy = w.y; w.x += (n.x - w.x) / d * left; w.y += (n.y - w.y) / d * left; w.t += left; left = 0;
          if (w.t > STEP()) { w.t = 0; step(w.x, w.y, Math.atan2(w.y - oy, w.x - ox)); } }
      }
      if (w.i >= w.pts.length - 1) { walker = null; idle = now; w.done && w.done(); }
    }
    ctx.clearRect(0, 0, W, H);
    prints = prints.filter(p => p.keep || (p.t += 1) < 220);
    for (const p of prints) {
      const life = p.t < 6 ? p.t / 6 : 1 - (p.t - 6) / 214;
      const st = p.t < 6 ? 1 + (6 - p.t) / 6 * .25 : 1;   // lands a little big, then presses in
      drawPaw({ x: p.x + 1.5, y: p.y + 2.5, a: p.a, s: p.s * st }, life * .35, true);
      drawPaw({ x: p.x, y: p.y, a: p.a, s: p.s * st }, life);
    }
    rings = rings.filter(r => (r.t += 1) < (r.big ? 70 : 50));
    for (const r of rings) if (r.t > 0) { const L = r.big ? 70 : 50; ctx.strokeStyle = `rgba(${GOLD},${(1 - r.t / L) * .6})`; ctx.lineWidth = r.big ? 3 : 2; ctx.beginPath(); ctx.arc(r.x, r.y, 14 + r.t * (phone ? 2.2 : 3.2) * (r.big ? 1.5 : 1), 0, 6.2832); ctx.stroke(); }
    shake *= .9;
    tilt(Math.sin(now / 30) * 6 * shake, Math.cos(now / 26) * 8 * shake);
  }

  let run = false, raf = 0, visible = true;
  function loop(now) { frame(now || performance.now()); raf = requestAnimationFrame(loop); }
  function sync() {
    SPEED = { slow: .6, fast: 1.6 }[homeSet().tigerSpeed] || 1;
    if (off()) { if (run) { run = false; cancelAnimationFrame(raf); } ctx.clearRect(0, 0, W, H); return; }
    const want = visible && !calm.matches && !hero.closest("[hidden]") && !document.hidden;
    if (want && !run) { run = true; idle = performance.now() - 4500; loop(); }
    else if (!want && run) { run = false; cancelAnimationFrame(raf); last = 0; }
    if (calm.matches) setTimeout(still, 300);
  }
  function start() {
    size();
    new IntersectionObserver(es => { visible = es[0].isIntersecting; sync(); }).observe(hero);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("hashchange", () => setTimeout(() => { size(); sync(); }, 80));
    document.addEventListener("csc-rendered", sync);
    if (calm.addEventListener) calm.addEventListener("change", sync);
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(size, 150); });
    // the top section can change height (Filipino text, a season notice, fonts loading): keep the drawing area the same size
    if (window.ResizeObserver) { let lw = 0, lh = 0; new ResizeObserver(() => { const r = hero.getBoundingClientRect(); if (Math.abs(r.width - lw) > 1 || Math.abs(r.height - lh) > 1) { lw = r.width; lh = r.height; size(); } }).observe(hero); }
    document.addEventListener("csc-lang", () => setTimeout(size, 50));
    sync();
  }
  if (!img || (img.complete && img.naturalWidth)) start(); else img.addEventListener("load", start, { once: true });
})();
