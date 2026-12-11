/* Bake a Universe: rendering, story, sound, UI, multiverse and dictionary.
 * render(u, scene, t, area) is a pure function of time, so seeking, skipping
 * and snapshots are exact. */
(function () {
  'use strict';
  const U = window.Universe, G = window.Glossary;
  const smooth = U.smooth;
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const DURATION = 60;
  const STORE_KEY = 'bake-a-universe.multiverse.v1';
  const SEEN_KEY = 'bake-a-universe.seen.v1';
  const MAX_SAVED = 60;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const bump = (a, b, c, t) => smooth(a, b, t) * (1 - smooth(b, c, t));

  // ---------- canvas at full device resolution ----------
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, vignette = null;
  function resize() {
    DPR = Math.min(3, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    vignette.addColorStop(0, 'rgba(2,4,12,0)');
    vignette.addColorStop(1, 'rgba(2,4,12,0.6)');
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- glow sprites (soft, round, resolution independent) ----------
  const spriteCache = new Map();
  function sprite(rgb) {
    if (spriteCache.has(rgb)) return spriteCache.get(rgb);
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.1, `rgba(${rgb},0.95)`);
    gr.addColorStop(0.35, `rgba(${rgb},0.3)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
    spriteCache.set(rgb, c);
    return c;
  }
  function solidSprite(rgb) { // coloured all the way to the centre, so hues survive on a bright sky
    const key = 'solid:' + rgb;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.35, `rgba(${rgb},0.85)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    spriteCache.set(key, c);
    return c;
  }
  function blit(spr, x, y, size, a) {
    if (a <= 0.004 || size < 0.3) return;
    ctx.globalAlpha = a > 1 ? 1 : a;
    ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
  }
  const SP = {
    matter: solidSprite('40,120,215'), anti: solidSprite('235,140,0'), flash: sprite('255,246,225'),
    nuclei: sprite('255,236,205'), gas: sprite('120,145,200'), white: sprite('255,255,255'),
    gold: sprite('240,200,130'), core: sprite('255,226,180'), nova: sprite('255,214,170'),
    red: sprite('255,140,90'), sun: sprite('255,214,150'), corona: sprite('255,180,100'),
  };
  // star colours by surface temperature: hot blue-white giants are rare, cool yellow-orange stars common
  const STAR_RGB = ['165,190,255', '205,218,255', '248,247,255', '255,244,232', '255,222,176', '255,196,140'];
  const STAR_W = [0.04, 0.1, 0.18, 0.26, 0.24, 0.18];
  const STAR_SP = STAR_RGB.map(sprite);

  // ---------- backgrounds ----------
  const bgStars = [];
  (function () {
    const r = U.rng(12345);
    for (let i = 0; i < 480; i++) {
      bgStars.push({ x: r(), y: r(), s: 1.2 + Math.pow(r(), 3) * 4.5, tw: r() * TAU, sp: 0.4 + r() * 1.8, spr: STAR_SP[Math.floor(r() * 6)] });
    }
  })();
  function drawStarfield(time, alpha) {
    ctx.globalCompositeOperation = 'lighter';
    for (const s of bgStars) blit(s.spr, s.x * W, s.y * H, s.s * 2.2, alpha * (0.55 + 0.45 * Math.sin(time * s.sp + s.tw)));
    ctx.globalAlpha = 1;
  }
  const nebula = (function () {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 400;
    const g = c.getContext('2d');
    const r = U.rng(777);
    const tints = ['40,70,140', '30,95,110', '80,50,110', '120,90,60'];
    for (let i = 0; i < 70; i++) {
      const x = r() * 640, y = r() * 400, rad = 40 + r() * 160;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${tints[Math.floor(r() * tints.length)]},${0.05 + r() * 0.08})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    return c;
  })();
  function drawIdle(time) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#08101f'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.8; ctx.drawImage(nebula, 0, 0, W, H); ctx.globalAlpha = 1;
    drawStarfield(time, 0.85);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  // ---------- the story: eras, real timings, plain words, history ----------
  const HISTORY = {
    'Big Bang': 'In 1927 Georges Lemaître proposed that the universe is expanding from a hot, dense beginning. In 1929 Edwin Hubble measured distant galaxies moving away from us. Fred Hoyle coined the name "Big Bang" on BBC radio in 1949.',
    'Inflation': 'Alan Guth proposed inflation in 1980 to explain why the universe looks so smooth and even in every direction.',
    'Quark soup': 'Physicists recreate tiny drops of quark soup by smashing gold or lead atoms together at the RHIC collider in New York and CERN\'s Large Hadron Collider.',
    'Annihilation': 'Paul Dirac predicted antimatter in 1928, and Carl Anderson found the first antiparticle, the positron, in 1932. Why matter won out over antimatter is still one of physics\' big unsolved questions.',
    'First nuclei': 'In 1948 Ralph Alpher, Hans Bethe and George Gamow worked out how the hot early universe would make hydrogen and helium. Their prediction matches what astronomers measure today.',
    'First light': 'Arno Penzias and Robert Wilson found this afterglow by accident in 1965 while hunting a hiss in their radio antenna, and won the 1978 Nobel Prize. The COBE, WMAP and Planck satellites later mapped it in detail.',
    'Dark ages': 'No telescope can see the dark ages directly because nothing was shining yet. Radio astronomers are trying to catch the faint signal of the hydrogen gas from this time.',
    'First stars': 'The James Webb Space Telescope, launched in 2021, has spotted galaxies from less than 300 million years after the Big Bang.',
    'Galaxies': 'Until the 1920s many astronomers thought the Milky Way was the whole universe. In 1924 Edwin Hubble showed that the Andromeda "nebula" is a separate galaxy far beyond our own.',
    'Supernovae': 'In 1054 Chinese astronomers recorded a "guest star" bright enough to see in daylight; its remains are the Crab Nebula. In 1957 Burbidge, Burbidge, Fowler and Hoyle showed how stars forge the elements.',
    'One star': 'Our Sun formed about 4.6 billion years ago, more than 9 billion years after the Big Bang, from gas enriched by earlier supernovae.',
    'Life': 'Earth formed about 4.5 billion years ago and life appeared within roughly a billion years. In 1990 Voyager 1 photographed Earth from about 6 billion km away, and Carl Sagan called it a "pale blue dot".',
    'No one home': 'Since 1995, when Michel Mayor and Didier Queloz found the first planet around a Sun-like star, astronomers have confirmed more than 5,000 planets. None yet shows signs of life.',
    'Drifting apart': 'In 1998 two teams discovered that the expansion of our own universe is speeding up, driven by what we call dark energy. It won the 2011 Nobel Prize.',
    'Last stars': 'The smallest stars, red dwarfs, burn so slowly they could shine for trillions of years, far longer than the universe has existed so far.',
    'Big Freeze': 'Because our expansion is speeding up, most cosmologists expect our real universe to end in a Big Freeze.',
    'Turnaround': 'Before 1998 many cosmologists thought gravity might one day stop the expansion and cause a Big Crunch.',
    'Collapse': 'Measurements of distant exploding stars in 1998 showed our expansion is speeding up, which makes a Big Crunch unlikely for our real universe.',
    'Big Crunch': 'A Big Crunch would be the Big Bang in reverse: hotter and denser until everything merges into one point.',
    'Afterwards': 'Some cosmologists have explored "bouncing" universes where a crunch leads to a new bang. It is still an untested idea.',
    'Pure light': 'In our universe there was roughly one extra matter particle for every billion matter–antimatter pairs. Without that tiny surplus, our universe could have ended up like this one.',
  };

  function storyFor(u) {
    const o = u.outcome;
    const S = [
      [0, 't = 0', 'The Big Bang. Everything that will ever exist starts out impossibly hot and dense.', 'Big Bang'],
      [2.5, '10⁻³⁶ to 10⁻³² seconds', 'Inflation: in a sliver of time, space itself balloons outward, faster than light.', 'Inflation'],
      [5.5, '1 microsecond', 'A blazing quark soup of matter (blue) and antimatter (orange).', 'Quark soup'],
      [7.5, 'within the first second', 'Matter meets antimatter and they annihilate, each pair vanishing in a flash of light.', 'Annihilation'],
    ];
    if (o === 'LIGHT') {
      S.push([10, '1 second', 'Nothing survived the annihilation. Only light is left.', 'Annihilation'],
        [16, 'forever', 'A universe of pure light: no atoms, no stars, no one to see it.', 'Pure light']);
      return S;
    }
    S.push([10, '3 minutes', 'First nuclei: the leftover matter fuses into hydrogen and helium, the raw material for every star.', 'First nuclei'],
      [12, '380,000 years', 'First light: the glowing fog clears. Its afterglow is the cosmic microwave background.', 'First light']);
    if (o === 'FREEZE') {
      S.push([16, '100 million years (this universe)', 'Gravity tries to gather the gas, but space is stretching too fast.', 'Dark ages'],
        [26, '10 billion years (this universe)', 'Everything drifts apart. The gaps between things keep growing.', 'Drifting apart'],
        [37, '100 trillion years (this universe)', 'The last few stars burn out.', 'Last stars'],
        [47, 'forever', 'Cold, dark and silent: the Big Freeze.', 'Big Freeze']);
      return S;
    }
    S.push([16, '1 to 100 million years', 'The dark ages: no stars yet, but gravity quietly pulls gas into a cosmic web of clumps.', 'Dark ages'],
      [21, '100 to 200 million years', 'The first stars switch on as nuclear fusion lights up their cores.', 'First stars'],
      [28, 'about 1 billion years', 'Stars and gas swirl together into galaxies.', 'Galaxies']);
    if (o === 'CRUNCH') {
      S.push([35, '20 billion years (this universe)', 'Gravity is winning the tug-of-war: expansion slows… and reverses.', 'Turnaround'],
        [42, '30 billion years (this universe)', 'Galaxies collide as everything falls back inward.', 'Collapse'],
        [49.5, 'the end', 'The Big Crunch.', 'Big Crunch'],
        [53, 'afterwards?', 'And maybe, someday, it bangs again.', 'Afterwards']);
      return S;
    }
    S.push([35, 'billions of years', 'Giant stars explode as supernovae, scattering heavy elements that planets are made of.', 'Supernovae'],
      [44, '9.2 billion years', 'Let\'s zoom in on one ordinary star and the planets in orbit around it.', 'One star'],
      o === 'LIFE'
        ? [50, '13.8 billion years (today)', 'A small rocky planet with oceans and life. Something on it is looking back at you: a pale blue dot.', 'Life']
        : [50, '13.8 billion years', 'A small rocky planet: rocks and silence, and no life this time.', 'No one home']);
    return S;
  }

  // ---------- explained words ----------
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY)) || []); } catch (e) { /* fresh start */ }
  function markSeen(keys) {
    let changed = false;
    for (const k of keys) if (!seen.has(k)) { seen.add(k); changed = true; }
    if (changed) try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch (e) { /* storage full */ }
  }
  function renderTerms(el, text) {
    el.textContent = '';
    const keys = [];
    for (const tok of G.tokenize(text)) {
      if (typeof tok === 'string') { el.append(tok); continue; }
      const s = document.createElement('span');
      s.className = 'term'; s.tabIndex = 0; s.dataset.key = tok.key; s.textContent = tok.text;
      el.append(s);
      keys.push(tok.key);
    }
    return keys;
  }
  document.querySelectorAll('[data-terms]').forEach((el) => renderTerms(el, el.textContent));

  const tip = $('tip');
  let tipFor = null;
  function showTip(el) {
    const t = G.byKey[el.dataset.key];
    if (!t) return;
    tipFor = el;
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = t.name;
    tip.append(b, t.def);
    tip.classList.remove('hidden');
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = `${clamp(r.left, 8, window.innerWidth - tw - 8)}px`;
    tip.style.top = `${r.bottom + th + 12 > window.innerHeight ? r.top - th - 10 : r.bottom + 10}px`;
  }
  function hideTip() { tip.classList.add('hidden'); tipFor = null; }
  document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('.term'); if (el) showTip(el); });
  document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest('.term')) hideTip(); });
  document.addEventListener('focusin', (e) => { if (e.target.classList && e.target.classList.contains('term')) showTip(e.target); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) { e.preventDefault(); if (tipFor === el) hideTip(); else showTip(el); } else if (tipFor) hideTip();
  });

  // ---------- state ----------
  let seed = U.randomSeed();
  let mode = 'setup'; // setup | bake | result | multiverse | dictionary
  let universe = null, scene = null, preview = null, previewDirty = true;
  let t = 0, maxT = 0, speed = 1, paused = false, muted = false;
  let thumb = null, postcardShot = null, lastCaption = -1, notesOn = true;
  let filter = 'ALL', returnTo = 'setup', quality = 1, slowFrames = 0;

  // ---------- scene ----------
  function buildScene(u) {
    const r = U.rng((u.seed ^ 0x5bd1e995) >>> 0);
    const g = () => (r() + r() + r() - 1.5) / 1.5; // rough bell curve in [-1, 1]
    const structured = u.outcome === 'LIFE' || u.outcome === 'BARREN' || u.outcome === 'CRUNCH';
    const pickStar = () => { let x = r(), i = 0; while (i < STAR_W.length - 1 && x > STAR_W[i]) { x -= STAR_W[i]; i++; } return i; };

    const halos = [];
    for (let k = 0; k < u.halos; k++) {
      const hue = Math.round(200 + r() * 70);
      halos.push({
        // spread across a wide sky; the jittered grid keeps galaxies from piling on top of each other
        x: ((k + 0.5) / u.halos * 2 - 1) * 1.45 + (r() - 0.5) * 0.25, y: (r() * 2 - 1) * 0.8,
        arms: 2 + Math.floor(r() * 3),
        spin: (r() < 0.5 ? -1 : 1) * (0.1 + r() * 0.18), size: 0.08 + r() * 0.1,
        tilt: 0.4 + r() * 0.6, rot: r() * TAU, spr: sprite(paleRGB(hue)),
      });
    }
    // the cosmic web: soft curved filaments from each clump to its two nearest neighbours
    const links = [], linked = new Set();
    halos.forEach((a, ia) => {
      halos.map((b, ib) => [ib, Math.hypot(a.x - b.x, a.y - b.y)]).filter(([ib]) => ib !== ia)
        .sort((p, q) => p[1] - q[1]).slice(0, 2).forEach(([ib]) => {
          const id = Math.min(ia, ib) + ':' + Math.max(ia, ib);
          if (linked.has(id)) return;
          linked.add(id);
          const b = halos[ib], bend = (r() - 0.5) * 0.5;
          links.push([a, b, (a.x + b.x) / 2 - (b.y - a.y) * bend, (a.y + b.y) / 2 + (b.x - a.x) * bend]);
        });
    });
    function spiralSlot(p, h, core) {
      p.h = h;
      p.r = h.size * (core ? 0.25 * r() : Math.pow(r(), 0.75));
      const arm = Math.floor(r() * h.arms);
      p.th = arm * TAU / h.arms + (p.r / h.size) * 4.2 + (r() - 0.5) * (core ? TAU : 0.6);
    }

    const N = 2200, half = N / 2;
    const survivors = Math.round(half * u.s);
    const ps = [];
    for (let i = 0; i < N; i++) {
      const anti = i >= half;
      const survive = !anti && i < survivors;
      const p = {
        x0: g() * 0.95, y0: g() * 0.8, anti, die: survive ? Infinity : 7.5 + r() * 2.2,
        h: null, r: 0, th: 0, star: 21 + r() * 8, sn: Infinity, tw: r() * TAU,
        col: pickStar(), mag: 0.5 + Math.pow(r(), 2.5) * 1.6, rem: r() < 0.5 ? '120,220,210' : '240,150,190',
      };
      if (survive && halos.length) spiralSlot(p, halos[Math.floor(r() * halos.length)], r() < 0.2);
      if (survive && structured && r() < u.snRate) { p.sn = 33 + r() * 13; p.col = 0; p.mag = 1.8; }
      ps.push(p);
    }
    const dust = [];
    for (const h of halos) {
      for (let i = 0; i < 260; i++) {
        const d = { tw: r() * TAU, spr: r() < 0.3 ? SP.core : h.spr };
        spiralSlot(d, h, r() < 0.15);
        dust.push(d);
      }
    }
    const photons = [];
    for (let i = 0; i < 220; i++) photons.push({ a: r() * TAU, r0: r(), len: 0.02 + r() * 0.06 });

    const cmb = document.createElement('canvas');
    cmb.width = cmb.height = 384;
    const cg = cmb.getContext('2d');
    cg.fillStyle = '#2a1c26'; cg.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 1100; i++) {
      const x = r() * 384, y = r() * 384, rad = 3 + Math.pow(r(), 2) * 34, hot = r() < 0.5;
      const gr = cg.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, hot ? 'rgba(240,170,80,0.22)' : 'rgba(60,110,220,0.22)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      cg.fillStyle = gr; cg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    const story = storyFor(u);
    return {
      structured, halos, links, ps, dust, photons, cmb, story,
      deaths: ps.filter((p) => p.die < Infinity).map((p) => p.die).sort((a, b) => a - b),
      novae: ps.filter((p) => p.sn < Infinity).map((p) => p.sn).sort((a, b) => a - b),
      di: 0, ni: 0, lastPop: -1,
    };
  }
  function paleRGB(h) { // hue -> pale "r,g,b"
    const c = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (0.8 - 0.2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return `${c(0)},${c(8)},${c(4)}`;
  }

  function scaleAt(u, tt) {
    let S = 0.02 + 0.58 * smooth(2.5, 7, tt) + 0.4 * Math.max(0, tt - 7) / 53;
    S *= 1 + (u.expansion - 50) / 50 * 0.12 * smooth(4, 14, tt); // faster expansion spreads things wider
    if (u.outcome === 'FREEZE') S += Math.pow(Math.max(0, tt - 14), 2) * 0.004;
    if (u.outcome === 'CRUNCH') S *= 1 - 0.995 * Math.pow(smooth(26, 49, tt), 1.4);
    return S;
  }
  function spiralPos(p, tt) {
    const h = p.h;
    const a = p.th + h.spin * tt * (1.25 - (p.r / h.size) * 0.6); // inner stars orbit faster
    const lx = Math.cos(a) * p.r, ly = Math.sin(a) * p.r * h.tilt;
    const c = Math.cos(h.rot), s = Math.sin(h.rot);
    return [h.x + lx * c - ly * s, h.y + lx * s + ly * c];
  }

  // sky colour: white-hot -> gold -> amber -> deep -> midnight navy after first light
  const BG = [[0, 255, 252, 244], [1.5, 250, 228, 176], [5.5, 156, 98, 54], [10, 66, 36, 32], [12.5, 42, 28, 34], [15.5, 8, 16, 31]];
  function bgRGB(tt) {
    if (tt >= 15.5) return [8, 16, 31];
    for (let i = 1; i < BG.length; i++) {
      if (tt <= BG[i][0]) {
        const a = BG[i - 1], b = BG[i], k = (tt - a[0]) / (b[0] - a[0]);
        return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
      }
    }
    return [8, 16, 31];
  }
  // a glowing sky: hot at the centre of the universe, fading to navy at the edges
  function paintSky(tt, cx, cy, R) {
    const [r, g, b] = bgRGB(tt);
    const er = lerp(r, 8, 0.72), eg = lerp(g, 16, 0.72), eb = lerp(b, 31, 0.72);
    ctx.fillStyle = `rgb(${er | 0},${eg | 0},${eb | 0})`;
    ctx.fillRect(0, 0, W, H);
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(R * 2.2, 1));
    gr.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},1)`);
    gr.addColorStop(0.45, `rgba(${r | 0},${g | 0},${b | 0},0.55)`);
    gr.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  }

  function render(u, sc, tt, area) {
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, R = Math.min(area.w, area.h) * 0.46;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    paintSky(tt, cx, cy, R);

    const freezeFade = u.outcome === 'FREEZE' ? 1 - smooth(36, 52, tt) : 1;
    if (tt > 14) { ctx.globalAlpha = 0.75 * smooth(14, 22, tt) * (0.4 + 0.6 * freezeFade); ctx.drawImage(nebula, 0, 0, W, H); ctx.globalAlpha = 1; }
    const cmbA = bump(11, 13, 16, tt) * 0.8;
    if (cmbA > 0) { ctx.globalAlpha = cmbA; ctx.drawImage(sc.cmb, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (tt > 15) drawStarfield(tt, 0.4 * smooth(15, 21, tt) * freezeFade);

    const cam = sc.structured && u.outcome !== 'CRUNCH' ? 1 + 0.12 * smooth(22, 44, tt) : 1; // slow drift in
    const S = scaleAt(u, tt) * R * cam;
    const clump = smooth(16, 33, tt) * u.clump;
    const fade = freezeFade;
    const starsOn = u.outcome === 'LIGHT' ? 0 : smooth(21, 28, tt) * (sc.structured ? 1 : 0.45);
    const late = u.outcome === 'FREEZE' ? smooth(30, 45, tt) : 0;
    ctx.globalCompositeOperation = 'lighter';

    // inflation: motion streaks as space balloons outward
    if (tt > 2.3 && tt < 8) {
      const S0 = scaleAt(u, Math.max(0, tt - 0.2)) * R * cam;
      ctx.globalAlpha = bump(2.3, 4, 8, tt) * 0.55;
      ctx.lineWidth = 1.3;
      for (const anti of [false, true]) {
        ctx.strokeStyle = anti ? 'rgb(230,159,0)' : 'rgb(86,180,233)';
        ctx.beginPath();
        for (let i = anti ? 1 : 0; i < sc.ps.length; i += 4) {
          const p = sc.ps[i];
          if (p.anti !== anti) continue;
          ctx.moveTo(cx + p.x0 * S0, cy + p.y0 * S0);
          ctx.lineTo(cx + p.x0 * S, cy + p.y0 * S);
        }
        ctx.stroke();
      }
    }

    // cosmic web filaments between clumps
    const web = clump * smooth(17, 26, tt) * fade;
    if (web > 0.02) {
      ctx.lineCap = 'round';
      for (const [w, alpha] of [[R * 0.09, 0.025], [R * 0.035, 0.04], [R * 0.012, 0.05]]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = 'rgb(130,160,225)';
        ctx.globalAlpha = alpha * web;
        ctx.beginPath();
        for (const [a, b, qx, qy] of sc.links) {
          ctx.moveTo(cx + a.x * S, cy + a.y * S);
          ctx.quadraticCurveTo(cx + qx * S, cy + qy * S, cx + b.x * S, cy + b.y * S);
        }
        ctx.stroke();
      }
    }

    // galaxies: pale halo, warm core, dusty spiral arms
    if (clump > 0.02 && starsOn > 0) {
      const base = clump * starsOn * fade;
      for (const h of sc.halos) {
        const x = cx + h.x * S, y = cy + h.y * S;
        blit(h.spr, x, y, h.size * S * 5.5, 0.3 * base);
        blit(SP.core, x, y, h.size * S * 1.7, 0.75 * base);
      }
      const stride = quality < 1 ? 2 : 1;
      for (let i = 0; i < sc.dust.length; i += stride) {
        const d = sc.dust[i];
        const [px, py] = spiralPos(d, tt);
        blit(d.spr, cx + px * S, cy + py * S, 3.6, base * 0.55 * (0.65 + 0.35 * Math.sin(tt * 2 + d.tw)));
      }
    }

    // particles: quark soup -> nuclei -> gas -> stars -> supernovae
    for (const p of sc.ps) {
      if (tt > p.die + 0.8 || tt > p.sn + 7) continue;
      let px = p.x0, py = p.y0;
      if (tt < 8) { // thermal jitter of the hot soup
        const j = 0.006 * (1 - smooth(5, 8, tt));
        px += Math.sin(tt * 23 + p.tw) * j; py += Math.cos(tt * 19 + p.tw * 1.7) * j;
      }
      if (p.h && clump > 0) {
        const [sx, sy] = spiralPos(p, tt);
        px += (sx - px) * clump; py += (sy - py) * clump;
      }
      const x = cx + px * S, y = cy + py * S;
      if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;

      if (tt >= p.die) { const k = (tt - p.die) / 0.8; blit(SP.flash, x, y, 5 + k * 26, (1 - k) * 0.9); continue; }
      if (tt >= p.sn) {
        const k = tt - p.sn;
        if (k < 1.5) blit(SP.nova, x, y, 14 + (k / 1.5) * 90, 1 - k / 1.5);
        const q = Math.min(1, k / 7);
        ctx.globalAlpha = (1 - q) * 0.55;
        ctx.strokeStyle = `rgb(${p.rem})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, 4 + q * 46, 0, TAU); ctx.stroke();
        blit(sprite(p.rem), x, y, 20 + q * 80, (1 - q) * 0.18);
        continue;
      }
      if (tt < 10) {
        ctx.globalCompositeOperation = 'source-over'; // keep blue and orange distinct on the hot sky
        blit(p.anti ? SP.anti : SP.matter, x, y, 10, 0.95);
        ctx.globalCompositeOperation = 'lighter';
      }
      else if (tt < 12.5) blit(SP.nuclei, x, y, 6, 0.85);
      else if (u.outcome === 'LIGHT' || tt < p.star || starsOn === 0) blit(SP.gas, x, y, 5.5, 0.4);
      else {
        const ign = smooth(p.star, p.star + 1.2, tt);
        const size = (3 + p.mag * 4.2) * (1 + 1.4 * (1 - ign));
        const a = (0.72 + 0.28 * Math.sin(tt * 3 + p.tw)) * fade * Math.min(1, starsOn * 1.6);
        blit(late > 0.5 ? SP.red : STAR_SP[p.col], x, y, size, a);
      }
    }

    // pure light: photons streaming outward forever
    if (u.outcome === 'LIGHT' && tt > 9.5) {
      const maxR = Math.hypot(W, H) / 2, a = smooth(9.5, 13, tt);
      ctx.strokeStyle = 'rgb(255,226,160)';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.5 * a;
      ctx.beginPath();
      for (const ph of sc.photons) {
        const r0 = ((ph.r0 + (tt - 9.5) * 0.035) % 1) * maxR, r1 = r0 + ph.len * maxR;
        ctx.moveTo(cx + Math.cos(ph.a) * r0, cy + Math.sin(ph.a) * r0);
        ctx.lineTo(cx + Math.cos(ph.a) * r1, cy + Math.sin(ph.a) * r1);
      }
      ctx.stroke();
      blit(SP.gold, cx, cy, R * 2.6, 0.16 * a);
    }

    // the Big Bang: white-hot core, rays and a shock ring
    if (tt < 2.4) {
      const k = tt / 2.4;
      blit(SP.white, cx, cy, R * (0.4 + tt * 2.4), 1 - k);
      blit(SP.gold, cx, cy, R * (1 + tt * 1.6), (1 - k) * 0.7);
      ctx.globalAlpha = (1 - k) * 0.55;
      ctx.strokeStyle = 'rgb(255,236,190)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = i * TAU / 18 + tt * 0.2, r2 = R * (0.5 + 1.8 * k) * (i % 2 ? 0.55 : 1);
        ctx.moveTo(cx + Math.cos(a) * R * 0.04, cy + Math.sin(a) * R * 0.04);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      }
      ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgb(255,214,150)';
      ctx.beginPath(); ctx.arc(cx, cy, R * k * 1.5, 0, TAU); ctx.stroke();
    }

    // the Big Crunch: blinding flash, then darkness
    if (u.outcome === 'CRUNCH') {
      const f = bump(48.5, 50, 53, tt);
      if (f > 0) { blit(SP.white, cx, cy, R * (0.3 + 4 * smooth(49, 51.5, tt)), f); blit(SP.gold, cx, cy, R * 3, f * 0.6); }
      const dark = smooth(51.5, 55, tt);
      if (dark > 0) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = dark;
        ctx.fillStyle = 'rgb(3,4,10)';
        ctx.fillRect(0, 0, W, H);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (tt > 13) { ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H); }

    // zoom in to one star system
    if (sc.structured && u.outcome !== 'CRUNCH') {
      const z = smooth(44, 47.5, tt);
      if (z > 0) {
        ctx.globalAlpha = z;
        ctx.fillStyle = 'rgb(5,9,20)';
        ctx.fillRect(0, 0, W, H);
        drawSystem(u, tt, z, area);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function drawSystem(u, tt, z, area) {
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, R = Math.min(area.w, area.h);
    ctx.globalAlpha = z;
    ctx.drawImage(nebula, 0, 0, W, H);
    drawStarfield(tt, 0.7 * z);
    ctx.globalCompositeOperation = 'lighter';
    blit(SP.corona, cx, cy, R * 0.55, 0.35 * z);
    blit(SP.sun, cx, cy, R * 0.2, 0.9 * z);
    blit(SP.white, cx, cy, R * 0.07, z);
    ctx.globalCompositeOperation = 'source-over';

    // a sphere lit from the sun: base colours, surface detail, then a soft night side
    function litSphere(x, y, rad, inner, outer, detail) {
      const dx = cx - x, dy = cy - y, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.clip();
      const body = ctx.createRadialGradient(x + ux * rad * 0.45, y + uy * rad * 0.45, rad * 0.05, x, y, rad * 1.05);
      body.addColorStop(0, inner); body.addColorStop(1, outer);
      ctx.fillStyle = body; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      if (detail) detail(x, y, rad);
      const shade = ctx.createLinearGradient(x + ux * rad, y + uy * rad, x - ux * rad, y - uy * rad);
      shade.addColorStop(0, 'rgba(2,4,14,0)'); shade.addColorStop(0.38, 'rgba(2,4,14,0.05)');
      shade.addColorStop(0.62, 'rgba(2,4,14,0.6)'); shade.addColorStop(1, 'rgba(2,4,14,0.94)');
      ctx.fillStyle = shade; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
    }
    const rr = U.rng(u.seed);
    const bands = (x, y, rad) => { // gas giant stripes
      for (let i = -4; i <= 4; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(150,110,70,0.35)' : 'rgba(250,230,190,0.25)';
        ctx.fillRect(x - rad, y + i * rad * 0.22 - rad * 0.08, rad * 2, rad * 0.16);
      }
    };

    const orbits = [[0.17, 0.06, 1.1, 0.007, 'rock'], [0.34, 0.12, 0.3, 0, 'home'], [0.52, 0.19, 0.12, 0.026, 'giant']];
    let px = 0, py = 0, ang = 0;
    for (const [ox, oy, sp, size, kind] of orbits) {
      ctx.globalAlpha = 0.28 * z;
      ctx.strokeStyle = 'rgb(160,175,210)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, cy, R * ox, R * oy, 0, 0, TAU); ctx.stroke();
      const a = 0.5 + (tt - 44) * sp + ox * 9;
      const x = cx + Math.cos(a) * R * ox, y = cy + Math.sin(a) * R * oy;
      ctx.globalAlpha = z;
      if (kind === 'rock') litSphere(x, y, R * size, '#c9c3bb', '#6d6862');
      else if (kind === 'giant') litSphere(x, y, R * size, '#f0d9a8', '#9c7a4c', bands);
      else { px = x; py = y; ang = a; }
    }

    // the main planet, growing as we zoom in
    const life = u.outcome === 'LIFE';
    const pr = R * 0.017 * (1 + 2.4 * smooth(49, 54, tt));
    ctx.globalAlpha = z;
    litSphere(px, py, pr, life ? '#74b8ff' : '#d2a47c', life ? '#173f86' : '#4f3424', (x, y, rad) => {
      if (life) {
        for (let i = 0; i < 8; i++) { // continents
          ctx.fillStyle = rr() < 0.7 ? 'rgba(70,150,90,0.92)' : 'rgba(190,165,105,0.9)';
          ctx.beginPath();
          ctx.ellipse(x + (rr() - 0.5) * rad * 1.5, y + (rr() - 0.5) * rad * 1.5, rad * (0.12 + rr() * 0.26), rad * (0.07 + rr() * 0.16), rr() * TAU, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; // polar caps
        ctx.beginPath(); ctx.ellipse(x, y - rad * 0.97, rad * 0.45, rad * 0.14, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x, y + rad * 0.97, rad * 0.4, rad * 0.12, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 10; i++) { // soft cloud wisps
          blit(SP.white, x + (rr() - 0.5) * rad * 1.6, y + (rr() - 0.5) * rad * 1.6, rad * (0.35 + rr() * 0.4), 0.22 * z);
        }
        ctx.globalAlpha = z;
      } else {
        for (let i = 0; i < 12; i++) { // craters with a lit rim
          const ccx = x + (rr() - 0.5) * rad * 1.6, ccy = y + (rr() - 0.5) * rad * 1.6, cr = rad * (0.05 + rr() * 0.14);
          ctx.fillStyle = 'rgba(60,38,26,0.6)'; ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(240,200,160,0.35)'; ctx.lineWidth = Math.max(0.8, cr * 0.2);
          ctx.beginPath(); ctx.arc(ccx, ccy, cr, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
        }
      }
    });
    if (life) { // thin blue atmosphere, brightest on the day side
      ctx.globalCompositeOperation = 'lighter';
      const glowA = ctx.createRadialGradient(px, py, pr * 0.92, px, py, pr * 1.18);
      glowA.addColorStop(0, 'rgba(110,180,255,0.55)'); glowA.addColorStop(1, 'rgba(110,180,255,0)');
      ctx.fillStyle = glowA; ctx.beginPath(); ctx.arc(px, py, pr * 1.18, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    const ma = ang * 4 + tt; // a small moon
    litSphere(px + Math.cos(ma) * pr * 2.4, py + Math.sin(ma) * pr * 1.2, pr * 0.27, '#cfccc6', '#6b6862');

    const hl = smooth(50, 52, tt);
    if (hl > 0) {
      const fs = Math.round(clamp(R * 0.026, 16, 34));
      ctx.globalAlpha = hl * z;
      ctx.strokeStyle = 'rgba(243,241,234,0.6)'; ctx.lineWidth = 1.2;
      const lx = px + pr * 1.6, ly = py - pr * 1.6;
      ctx.beginPath(); ctx.moveTo(px + pr * 0.8, py - pr * 0.8); ctx.lineTo(lx, ly); ctx.lineTo(lx + fs * 1.5, ly); ctx.stroke();
      ctx.fillStyle = 'rgb(243,241,234)';
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      ctx.fillText(life ? 'a pale blue dot' : 'no one home', lx + fs * 1.8, ly + fs * 0.35);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- sound (Web Audio, no files) ----------
  let ac = null;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function noise(dur, f0, f1, vol) {
    const a = audio(); if (!a || muted) return;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start();
  }
  function tone(freq, freqEnd, dur, vol, type) {
    const a = audio(); if (!a || muted) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(freqEnd, a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  }
  const sfx = {
    bang() { noise(3, 1400, 40, 0.9); tone(95, 28, 2.4, 0.8); },
    pop() { noise(0.12, 4000, 900, 0.05); },
    nova() { noise(1.4, 900, 60, 0.3); tone(70, 30, 1, 0.25); },
    crunch() { noise(2.6, 2000, 40, 1); tone(60, 20, 2.6, 0.9); },
    chime() { tone(523, 520, 2.6, 0.1, 'triangle'); setTimeout(() => tone(784, 780, 2.6, 0.08, 'triangle'), 200); setTimeout(() => tone(1047, 1040, 3, 0.06, 'triangle'), 420); },
  };
  function sounds(prev, now) {
    const sc = scene;
    let popped = 0;
    while (sc.di < sc.deaths.length && sc.deaths[sc.di] <= now) { sc.di++; popped++; }
    if (popped && now - sc.lastPop > 0.07) { sfx.pop(); sc.lastPop = now; }
    while (sc.ni < sc.novae.length && sc.novae[sc.ni] <= now) { sc.ni++; sfx.nova(); }
    if (universe.outcome === 'CRUNCH' && prev < 49 && now >= 49) sfx.crunch();
    if (universe.outcome === 'LIFE' && prev < 50 && now >= 50) sfx.chime();
  }

  // ---------- screens ----------
  const SCREENS = ['setup', 'result', 'multiverse', 'dictionary'];
  function show(id) {
    hideTip();
    SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    $('hud').classList.toggle('hidden', id !== 'hud');
  }
  function openPage(id) {
    if (mode !== 'multiverse' && mode !== 'dictionary') returnTo = mode;
    mode = id;
    if (id === 'multiverse') renderMulti();
    if (id === 'dictionary') renderDict();
    show(id);
  }
  function goBack() { mode = returnTo; show(returnTo); }
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // ---------- the Lab ----------
  const dials = ['matter', 'expansion', 'gravity'];
  function readParams() {
    return { seed, matter: +$('matter').value, expansion: +$('expansion').value, gravity: +$('gravity').value };
  }
  function setParams(p) {
    seed = p.seed;
    $('matter').value = p.matter; $('expansion').value = p.expansion; $('gravity').value = p.gravity;
    syncLab();
  }
  function syncLab() {
    const p = readParams();
    for (const d of dials) $(d + 'Out').textContent = p[d];
    $('seedLabel').textContent = '#' + U.hex(seed);
    const m = p.matter;
    renderTerms($('matterHelp'), m < 10 ? 'Almost perfectly even: matter and antimatter will annihilate each other, leaving nothing to build with.'
      : m < 30 ? 'A tiny surplus of matter: only a trace of leftover matter will survive.'
        : m < 65 ? 'A healthy surplus: enough leftover matter to build stars and planets.'
          : 'A big surplus: plenty of leftover matter to build with.');
    renderTerms($('gravityHelp'), p.gravity < 25 ? 'Feeble gravity: gas will struggle to gather into stars.'
      : p.gravity <= 75 ? 'Moderate gravity: stars can form and shine for billions of years.'
        : 'Crushing gravity: stars burn hot and die young.');
    const b = p.gravity - p.expansion;
    $('tugKnob').style.left = `${clamp(50 + b / 2, 0, 100)}%`;
    renderTerms($('tugHelp'), b < -35 ? 'Expansion is far ahead: space may stretch too fast for anything to gather.'
      : b < -12 ? 'Expansion is a little ahead: galaxies will be thin and spread out.'
        : b <= 12 ? 'Evenly matched: the best balance for galaxies to form.'
          : b <= 35 ? 'Gravity is a little ahead: matter clumps tightly.'
            : 'Gravity is far ahead: everything may fall back together.');
    previewDirty = true;
  }
  function labArea() {
    const rail = document.querySelector('.rail').getBoundingClientRect();
    if (window.innerWidth <= 900) return { x: 0, y: 0, w: W, h: Math.max(120, rail.top) };
    return { x: 0, y: 0, w: Math.max(200, rail.left), h: H };
  }
  function bakeArea() {
    const ex = $('explain');
    if (notesOn && window.innerWidth > 900 && !ex.classList.contains('hidden')) {
      const r = ex.getBoundingClientRect();
      return { x: r.right, y: 0, w: W - r.right, h: H };
    }
    return { x: 0, y: 0, w: W, h: H };
  }

  // ---------- baking ----------
  function buildTimeline() {
    const ol = $('timeline');
    ol.textContent = '';
    scene.story.forEach((s, i) => {
      if (i > 0 && scene.story[i - 1][3] === s[3]) return; // one chip per era
      const li = document.createElement('li');
      li.dataset.i = i;
      const b = document.createElement('button');
      b.textContent = s[3];
      b.addEventListener('click', () => { if (s[0] <= maxT + 0.01) seek(s[0]); });
      li.append(b);
      ol.append(li);
    });
  }
  function currentStory() {
    const st = scene.story;
    let i = 0;
    while (i + 1 < st.length && st[i + 1][0] <= t) i++;
    return i;
  }
  function updateHud(force) {
    const i = currentStory();
    if (i !== lastCaption || force) {
      lastCaption = i;
      const [, clock, text, era] = scene.story[i];
      const cap = $('caption');
      const keys = renderTerms(cap, text);
      cap.classList.remove('fade'); void cap.offsetWidth; cap.classList.add('fade');
      $('explainEra').textContent = era;
      $('explainClock').textContent = clock;
      const dl = $('explainTerms');
      dl.textContent = '';
      for (const k of keys) {
        const term = G.byKey[k];
        const dt = document.createElement('dt'); dt.textContent = term.name;
        const dd = document.createElement('dd'); dd.textContent = term.def;
        dl.append(dt, dd);
      }
      if (HISTORY[era]) {
        const dt = document.createElement('dt'); dt.className = 'history'; dt.textContent = '🔭 Who figured it out';
        const dd = document.createElement('dd');
        renderTerms(dd, HISTORY[era]);
        dl.append(dt, dd);
      }
      markSeen(keys);
      const nowEra = era;
      document.querySelectorAll('#timeline li').forEach((li) => {
        const s = scene.story[+li.dataset.i];
        li.className = s[3] === nowEra ? 'now' : s[0] <= maxT + 0.01 ? 'past' : 'future';
      });
      const nowLi = document.querySelector('#timeline li.now');
      if (nowLi) nowLi.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    $('bar').style.width = `${Math.min(100, (t / DURATION) * 100)}%`;
  }
  function seek(tt) {
    t = tt;
    scene.di = scene.deaths.filter((d) => d <= tt).length;
    scene.ni = scene.novae.filter((d) => d <= tt).length;
    updateHud(true);
  }
  function startBake(params) {
    universe = U.bake(params || readParams());
    scene = buildScene(universe);
    t = 0; maxT = 0; thumb = null; postcardShot = null; lastCaption = -1; paused = false;
    $('pause').textContent = '⏸ Pause';
    mode = 'bake';
    show('hud');
    buildTimeline();
    updateHud(true);
    history.replaceState(null, '', location.pathname + location.search + '#u=' + universe.code);
    audio();
    sfx.bang();
  }
  function shoot(size, type, q) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const a = bakeArea();
    const side = Math.min(a.w, a.h) * 0.96 * DPR;
    const sx = (a.x + a.w / 2) * DPR - side / 2, sy = (a.y + a.h / 2) * DPR - side / 2;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, sx, sy, side, side, 0, 0, size, size);
    return c.toDataURL(type, q);
  }
  function capture() {
    thumb = shoot(320, 'image/jpeg', 0.82);        // small copy for the multiverse
    postcardShot = shoot(1100, 'image/jpeg', 0.92); // sharp copy for the postcard
  }
  function suggestion(u) {
    const p = { seed: u.seed, matter: u.matter, expansion: u.expansion, gravity: u.gravity };
    const step = (k, d) => { p[k] = clamp(p[k] + d, 0, 100); };
    switch (u.outcome) {
      case 'LIGHT': step('matter', 30); return ['Try more leftover matter', p];
      case 'FREEZE': step('expansion', -25); return ['Try gentler expansion', p];
      case 'CRUNCH': step('expansion', 25); return ['Try faster expansion', p];
      case 'LIFE': p.seed = U.randomSeed(); return ['Same dials, new seed', p];
      default:
        if (u.gravity > 75) { step('gravity', -25); return ['Try a little less gravity', p]; }
        if (Math.abs(u.b) >= 15) { const mid = Math.round((u.expansion + u.gravity) / 2); p.expansion = mid; p.gravity = mid; return ['Balance expansion and gravity', p]; }
        if (u.s < 0.4) { step('matter', 25); return ['Try more leftover matter', p]; }
        p.seed = U.randomSeed(); return ['Same dials, new seed', p];
    }
  }
  let suggested = null;
  function finish() {
    if (!thumb) { render(universe, scene, universe.snapAt, bakeArea()); capture(); }
    t = DURATION; maxT = DURATION;
    mode = 'result';
    addToMulti(universe, thumb);
    const u = universe;
    $('result').style.setProperty('--c', u.color);
    $('resultImg').src = postcardShot;
    $('resultName').textContent = `${u.name} · Universe #${u.hex}`;
    $('resultTitle').textContent = `${u.emoji} ${u.title}`;
    renderTerms($('resultWhy'), u.why);
    const ul = $('resultStats');
    ul.textContent = '';
    for (const [k, v] of u.stats) {
      const li = document.createElement('li');
      const a = document.createElement('span'), b = document.createElement('span');
      renderTerms(a, k); b.textContent = v;
      li.append(a, b); ul.append(li);
    }
    suggested = suggestion(u);
    $('tryFix').textContent = `↻ ${suggested[0]}`;
    show('result');
    refreshCount();
  }

  // ---------- multiverse (localStorage) ----------
  function loadMulti() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (e) { return []; }
  }
  function saveMulti(list) {
    let l = list.slice(0, MAX_SAVED);
    while (l.length) {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(l)); return; } catch (e) { l = l.slice(0, Math.floor(l.length * 0.8)); }
    }
  }
  function addToMulti(u, img) {
    const list = loadMulti().filter((x) => x.code !== u.code);
    list.unshift({ code: u.code, name: u.name, outcome: u.outcome, thumb: img, at: Date.now() });
    saveMulti(list);
  }
  function refreshCount() { $('multiCount').textContent = loadMulti().length; }
  function renderMulti() {
    const list = loadMulti();
    const life = list.filter((x) => x.outcome === 'LIFE').length;
    $('multiStats').textContent = list.length
      ? `${list.length} universe${list.length === 1 ? '' : 's'} baked · ${life} made life. Tap a bubble to bake it again.`
      : '';
    document.querySelectorAll('#chips button').forEach((b) => b.classList.toggle('active', b.dataset.f === filter));
    const box = $('bubbles');
    box.textContent = '';
    const shown = filter === 'ALL' ? list : list.filter((x) => x.outcome === filter);
    if (!shown.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = list.length ? 'No universes like that yet.' : 'Empty so far. Every universe you bake will float here.';
      box.append(p);
      return;
    }
    shown.forEach((item, i) => {
      const o = U.OUTCOMES[item.outcome] || U.OUTCOMES.BARREN;
      const orb = document.createElement('div'); orb.className = 'orb';
      const btn = document.createElement('button'); btn.className = 'bubble';
      btn.title = `${item.name}: ${o.title}`;
      btn.setAttribute('aria-label', `${item.name}, ${o.title}. Bake it again.`);
      btn.style.setProperty('--c', o.color);
      const sz = item.outcome === 'LIFE' ? 9.5 : 7.5 + (i % 3) * 0.6;
      orb.style.setProperty('--sz', `${sz}rem`);
      btn.style.setProperty('--sz', `${sz}rem`);
      btn.style.setProperty('--dur', `${2.6 + (i % 5) * 0.45}s`);
      btn.style.setProperty('--delay', `${-(i % 7) * 0.6}s`);
      const img = document.createElement('img'); img.alt = ''; img.src = item.thumb || '';
      btn.append(img);
      btn.addEventListener('click', () => { const p = U.decode(item.code); if (p) { setParams(p); startBake(p); } });
      const cap = document.createElement('small');
      cap.textContent = `${o.emoji} ${item.name}`;
      orb.append(btn, cap);
      box.append(orb);
    });
  }

  // ---------- dictionary ----------
  function renderDict() {
    const q = $('dictSearch').value.trim().toLowerCase();
    const grid = $('dictGrid');
    grid.textContent = '';
    const terms = G.TERMS.slice().sort((a, b) => a.name.localeCompare(b.name))
      .filter((t2) => !q || t2.name.toLowerCase().includes(q) || t2.def.toLowerCase().includes(q));
    for (const term of terms) {
      const card = document.createElement('article');
      card.className = 'dict-card' + (seen.has(term.key) ? ' seen' : '');
      const h = document.createElement('h3');
      const tag = document.createElement('span');
      tag.textContent = seen.has(term.key) ? '✓ met in a bake' : 'not met yet';
      h.append(term.name, tag);
      const p = document.createElement('p'); p.textContent = term.def;
      card.append(h, p);
      grid.append(card);
    }
    if (!terms.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'No words match that search.'; grid.append(p); }
  }

  // ---------- postcard (2400 × 1260) ----------
  function wrap(c, text, x, y, maxW, lh) {
    let line = '';
    for (const w of text.split(' ')) {
      const test = line ? line + ' ' + w : w;
      if (c.measureText(test).width > maxW && line) { c.fillText(line, x, y); line = w; y += lh; } else line = test;
    }
    if (line) c.fillText(line, x, y);
    return y + lh;
  }
  function savePostcard() {
    const u = universe, img = new Image();
    img.onload = () => {
      const k = 2, c = document.createElement('canvas');
      c.width = 1200 * k; c.height = 630 * k;
      const g = c.getContext('2d');
      g.scale(k, k);
      const bg = g.createLinearGradient(0, 0, 1200, 630);
      bg.addColorStop(0, '#08101f'); bg.addColorStop(1, '#13233f');
      g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);
      const r = U.rng(u.seed);
      for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(243,241,234,${0.15 + r() * 0.6})`; g.beginPath(); g.arc(r() * 1200, r() * 630, 0.4 + r() * 1.1, 0, TAU); g.fill(); }
      g.save(); g.beginPath(); g.arc(300, 315, 250, 0, TAU); g.clip(); g.drawImage(img, 50, 65, 500, 500); g.restore();
      g.strokeStyle = u.color; g.lineWidth = 6; g.beginPath(); g.arc(300, 315, 250, 0, TAU); g.stroke();
      g.fillStyle = '#d9b26f'; g.font = '600 22px system-ui, sans-serif';
      g.fillText(`BAKE A UNIVERSE · #${u.hex}`, 610, 100);
      g.fillStyle = '#f3f1ea'; g.font = '700 50px system-ui, sans-serif';
      g.fillText(u.name, 610, 165);
      g.fillStyle = u.color; g.font = '700 34px system-ui, sans-serif';
      g.fillText(`${u.emoji} ${u.title}`, 610, 218);
      g.fillStyle = '#c9d0de'; g.font = '22px system-ui, sans-serif';
      let y = wrap(g, u.why, 610, 268, 540, 31) + 12;
      g.font = '19px system-ui, sans-serif';
      for (const [label, v] of [['Matter vs antimatter', u.matter], ['Expansion', u.expansion], ['Gravity', u.gravity]]) {
        g.fillStyle = '#b3bdd0'; g.fillText(label, 610, y);
        g.fillStyle = 'rgba(243,241,234,0.14)'; g.fillRect(830, y - 15, 300, 13);
        g.fillStyle = '#d9b26f'; g.fillRect(830, y - 15, 3 * v, 13);
        y += 34;
      }
      g.fillStyle = '#7f8ba3'; g.font = '17px system-ui, sans-serif';
      g.fillText(`Bake this exact universe with code ${u.code}`, 610, 595);
      c.toBlob((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `universe-${u.hex}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      });
    };
    img.src = postcardShot;
  }
  function copyLink() {
    const link = location.href.split('#')[0] + '#u=' + universe.code;
    const fallback = () => window.prompt('Copy this link:', link);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => toast('Link copied. Anyone who opens it bakes this exact universe.'), fallback);
    } else fallback();
  }

  // ---------- wiring ----------
  $('caption').setAttribute('aria-live', 'polite');
  for (const d of dials) $(d).addEventListener('input', syncLab);
  $('reroll').addEventListener('click', () => { seed = U.randomSeed(); syncLab(); });
  $('ours').addEventListener('click', () => { setParams({ seed, matter: 62, expansion: 50, gravity: 51 }); toast('Roughly the balance our own universe got.'); });
  $('bake').addEventListener('click', () => startBake());
  $('openMulti').addEventListener('click', () => openPage('multiverse'));
  document.querySelectorAll('.openDict').forEach((b) => b.addEventListener('click', () => openPage('dictionary')));
  document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', goBack));
  $('pause').addEventListener('click', togglePause);
  $('speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('speed').textContent = speed === 1 ? '⏩ 2×' : '▶ 1×'; });
  $('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on'; });
  $('notes').addEventListener('click', () => { notesOn = !notesOn; $('explain').classList.toggle('hidden', !notesOn); $('notes').textContent = notesOn ? '📝 Hide notes' : '📝 Show notes'; });
  $('skip').addEventListener('click', () => { if (mode === 'bake') finish(); });
  $('download').addEventListener('click', savePostcard);
  $('copy').addEventListener('click', copyLink);
  $('tryFix').addEventListener('click', () => { if (suggested) { setParams(suggested[1]); startBake(suggested[1]); } });
  $('again').addEventListener('click', () => { mode = 'setup'; show('setup'); });
  $('toMulti').addEventListener('click', () => openPage('multiverse'));
  $('mvBake').addEventListener('click', () => { seed = U.randomSeed(); syncLab(); mode = 'setup'; show('setup'); });
  $('mvClear').addEventListener('click', () => {
    if (window.confirm('Remove every universe from your multiverse? This cannot be undone.')) {
      localStorage.removeItem(STORE_KEY); renderMulti(); refreshCount();
    }
  });
  $('chips').addEventListener('click', (e) => { const f = e.target.dataset && e.target.dataset.f; if (f) { filter = f; renderMulti(); } });
  $('dictSearch').addEventListener('input', renderDict);
  function togglePause() { paused = !paused; $('pause').textContent = paused ? '▶ Play' : '⏸ Pause'; }
  document.addEventListener('keydown', (e) => {
    if (mode !== 'bake') return;
    if (e.key === 'Escape') finish();
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); togglePause(); }
  });

  // a shared link pre-loads its universe
  const shared = U.decode((location.hash.match(/u=([^&]+)/) || [])[1]);
  if (shared) {
    setParams(shared);
    const note = $('sharedNote');
    note.textContent = `Someone shared Universe #${U.hex(shared.seed)} with you. Press Bake it to watch it happen.`;
    note.classList.remove('hidden');
  } else syncLab();
  refreshCount();

  // ?debug exposes a seek hook for checking each phase without waiting
  if (/[?&]debug\b/.test(location.search)) {
    window.__bake = {
      start: (code) => { const p = U.decode(code); setParams(p); startBake(p); paused = true; return universe.outcome; },
      seek: (tt) => { maxT = Math.max(maxT, tt); seek(tt); return { outcome: universe.outcome, caption: $('caption').textContent }; },
      finish: () => finish(),
    };
  }

  // ---------- main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // adaptive quality: thin out galaxy dust if frames are slow
    if (dt > 0.03) { if (++slowFrames > 30) quality = 0.5; } else slowFrames = Math.max(0, slowFrames - 1);
    if (mode === 'bake') {
      const prev = t;
      if (!paused) t += dt * speed;
      maxT = Math.max(maxT, t);
      sounds(prev, t);
      render(universe, scene, Math.min(t, DURATION), bakeArea());
      if (!thumb && t >= universe.snapAt) capture();
      updateHud(false);
      if (t >= DURATION) finish();
    } else if (mode === 'result' && universe) {
      render(universe, scene, DURATION - 0.001, { x: 0, y: 0, w: W, h: H });
    } else if (mode === 'setup') {
      if (previewDirty) {
        const pu = U.bake(readParams());
        preview = { u: pu, sc: buildScene(pu) };
        previewDirty = false;
      }
      render(preview.u, preview.sc, 2.6 + ((now / 1000) % 9), labArea());
    } else {
      drawIdle(now / 1000);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
