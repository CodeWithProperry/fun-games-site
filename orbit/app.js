/* Orbit Garden (Curiosity Freak): bend a comet through three rings with planets' gravity.
 * Newtonian gravity a = Σ GM (p − x) / |p − x|³ (slightly softened), velocity-Verlet integration.
 * Each sky is built from a hidden solution, so it is always solvable. World: 1.6 × 1 units. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, clamp = CF.clamp;
  const WW = 1.6, WH = 1, GM = 0.008, EPS = 0.012, PR = 0.04, RING = 0.045, DT = 1 / 240, MAX_P = 3, PREVIEW = 0.9, MAX_T = 14;
  const TERMS = [
    { key: 'gravity', name: 'Gravity', match: ['gravity'], def: 'The pull every mass has on every other mass. Isaac Newton described it in 1687: the force grows with the masses and weakens with the square of the distance.' },
    { key: 'inverse', name: 'Inverse-square law', match: ['inverse-square law'], def: 'Double the distance and the pull drops to a quarter; triple it and it drops to a ninth.' },
    { key: 'assist', name: 'Gravity assist', match: ['gravity assist', 'slingshot'], def: 'Using a planet\'s gravity to bend a spacecraft\'s path (and in real space, change its speed) without fuel. Voyager 2 used Jupiter, Saturn and Uranus this way to reach Neptune in 1989.' },
    { key: 'orbit', name: 'Orbit', match: ['orbit', 'orbits'], def: 'The curved path of something moving around a planet or star, held by gravity.' },
    { key: 'comet', name: 'Comet', match: ['comet', 'comets'], def: 'A ball of ice and dust. Near the Sun it heats up and grows a glowing tail.' },
    { key: 'predict', name: 'Prediction', match: ['predict', 'prediction'], def: 'Working out where something will go from the laws of physics. In 1846 astronomers predicted where an unseen planet must be from how it tugged on Uranus, and found Neptune there.' },
  ];
  const TX = CF.terms(TERMS);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function accel(planets, x, y) {
    let ax = 0, ay = 0;
    for (const p of planets) { const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy + EPS * EPS, inv = GM / (d2 * Math.sqrt(d2)); ax += dx * inv; ay += dy * inv; }
    return [ax, ay];
  }
  /** Fly the comet; returns the path and how it ended. */
  function fly(planets, start, tMax, rings) {
    let { x, y, vx, vy } = start;
    let [ax, ay] = accel(planets, x, y);
    const path = [[x, y]], got = rings ? rings.map(() => false) : [];
    let t = 0, end = 'time';
    while (t < tMax) {
      vx += ax * DT / 2; vy += ay * DT / 2;
      x += vx * DT; y += vy * DT;
      [ax, ay] = accel(planets, x, y);
      vx += ax * DT / 2; vy += ay * DT / 2;
      t += DT;
      if (Math.round(t / DT) % 4 === 0) path.push([x, y]);
      if (planets.some((p) => Math.hypot(p.x - x, p.y - y) < PR)) { end = 'crash'; break; }
      if (x < -0.05 || y < -0.05 || x > WW + 0.05 || y > WH + 0.05) { end = 'out'; break; }
      if (rings) rings.forEach((r, i) => { if (!got[i] && Math.hypot(r.x - x, r.y - y) < RING) got[i] = true; });
    }
    path.push([x, y]);
    return { path, end, t, got };
  }

  function makeSky(seed) {
    const r = CF.rng(seed);
    for (let tries = 0; tries < 300; tries++) {
      const start = { x: 0.06, y: 0.25 + r() * 0.5, vx: 0.4 + r() * 0.08, vy: (r() - 0.5) * 0.16 };
      const n = r() < 0.55 ? 2 : 3;
      const hidden = Array.from({ length: n }, () => ({ x: 0.35 + r() * 0.95, y: 0.12 + r() * 0.76 }));
      if (hidden.some((a, i) => hidden.some((b, j) => i < j && Math.hypot(a.x - b.x, a.y - b.y) < 0.22))) continue;
      const f = fly(hidden, start, MAX_T);
      if (f.end === 'crash' || f.t < 2.6) continue;
      // three rings along the real path, after the preview ends, away from planets
      const pts = f.path.filter((p, i) => i * 4 * DT > PREVIEW + 0.3 && p[0] > 0.12 && p[0] < WW - 0.08 && p[1] > 0.06 && p[1] < WH - 0.06 && hidden.every((h) => Math.hypot(h.x - p[0], h.y - p[1]) > 0.09));
      if (pts.length < 30) continue;
      const rings = [0.2, 0.55, 0.92].map((k) => { const p = pts[Math.floor(k * (pts.length - 1))]; return { x: p[0], y: p[1] }; });
      if (rings.some((a, i) => rings.some((b, j) => i < j && Math.hypot(a.x - b.x, a.y - b.y) < 0.15))) continue;
      // the rings must really need planets: a straight flight must miss at least two
      const straight = fly([], start, MAX_T, rings);
      if (straight.got.filter(Boolean).length > 1) continue;
      return { start, rings, hidden };
    }
    return null;
  }

  // ---------- state ----------
  const ch = CF.challenge(), day = CF.dayNumber();
  let seed, daily, sky, planets = [], started = false, solved = false, t0 = 0, finalTime = 0, launches = 0, down = null, drag = null;
  let run = null; // the comet in flight: { path, got, k, end }
  function load(s, d) {
    seed = s; daily = d;
    sky = makeSky(seed); if (!sky) { seed += 7; sky = makeSky(seed); }
    planets = []; started = false; solved = false; launches = 0; run = null; down = null; drag = null;
    renderInfo();
    $('banner').classList.add('hidden');
    if (ch.seed === seed) CF.challengeBanner($('banner'), 'Orbit Garden', (x) => fmt(x));
  }
  function launch() {
    if (solved || (run && !run.done)) return;
    if (!started) { started = true; t0 = performance.now(); }
    CF.audio(); CF.sfx.whoosh();
    launches++;
    const f = fly(planets, sky.start, MAX_T, sky.rings);
    run = { path: f.path, end: f.end, got: sky.rings.map(() => false), finalGot: f.got, k: 0, done: false, t: 0 };
    renderInfo();
  }
  $('launch').addEventListener('click', launch);

  // ---------- input ----------
  const stage = CF.stage($('cv'));
  const view = { ox: 0, oy: 0, s: 1 };
  const toWorld = (e) => { const r = $('cv').getBoundingClientRect(); return [(e.clientX - r.left - view.ox) / view.s, (e.clientY - r.top - view.oy) / view.s]; };
  $('cv').addEventListener('pointerdown', (e) => {
    if (solved || (run && !run.done)) return;
    const [x, y] = toWorld(e);
    const k = planets.findIndex((p) => Math.hypot(p.x - x, p.y - y) < PR * 1.4);
    down = { moved: false, k };
    if (k >= 0) { drag = k; $('cv').setPointerCapture(e.pointerId); }
  });
  $('cv').addEventListener('pointermove', (e) => {
    if (drag == null || !planets[drag] || !down) return;
    const [x, y] = toWorld(e);
    planets[drag].x = clamp(x, 0.2, WW - 0.03); planets[drag].y = clamp(y, 0.03, WH - 0.03);
    down.moved = true; run = null;
  });
  $('cv').addEventListener('pointercancel', () => { down = null; drag = null; });
  $('cv').addEventListener('pointerup', (e) => {
    if (!down || solved) { down = null; drag = null; return; }
    const [x, y] = toWorld(e);
    if (!started) { started = true; t0 = performance.now(); }
    if (drag != null) { if (!down.moved && planets[drag]) planets.splice(drag, 1); drag = null; }
    else if (x > 0.2 && y > 0 && x < WW && y < WH) {
      if (planets.length >= MAX_P) CF.toast('Three planets at most. Drag one, or tap it to remove it.');
      else if (sky.rings.some((r) => Math.hypot(r.x - x, r.y - y) < PR + RING)) CF.toast('Too close to a ring.');
      else planets.push({ x, y, hue: Math.floor(Math.random() * 4) });
    } else if (x <= 0.2) CF.toast('Keep the launch area clear.');
    CF.audio(); CF.sfx.click();
    run = null; down = null;
    renderInfo();
  });

  // ---------- drawing ----------
  const stars = []; { const r = CF.rng(5); for (let i = 0; i < 260; i++) stars.push([r(), r(), r()]); }
  const PCOL = [['#e9b97a', '#7a4a22'], ['#86c5ff', '#1d3f7a'], ['#d48cff', '#4a1d6b'], ['#8fe0b0', '#1f5a3c']];
  const COMET = CF.glow('200,235,255'), RINGG = CF.glow('240,211,154'), GOT = CF.glow('120,230,160');
  function draw(dt) {
    const { ctx, W, H } = stage;
    if (!W || !sky) return;
    view.s = Math.min((W - 30) / WW, (H - 30) / WH); view.ox = (W - WW * view.s) / 2; view.oy = (H - WH * view.s) / 2;
    const X = (x) => view.ox + x * view.s, Y = (y) => view.oy + y * view.s;
    ctx.fillStyle = '#040814'; ctx.fillRect(0, 0, W, H);
    for (const [sx, sy, b] of stars) { ctx.fillStyle = `rgba(230,235,255,${0.2 + b * 0.6})`; ctx.fillRect(view.ox + sx * WW * view.s, view.oy + sy * WH * view.s, 1.3, 1.3); }
    ctx.strokeStyle = 'rgba(217,178,111,0.3)'; ctx.lineWidth = 2; ctx.strokeRect(view.ox, view.oy, WW * view.s, WH * view.s);
    // launcher
    const s0 = sky.start, a0 = Math.atan2(s0.vy, s0.vx);
    ctx.save(); ctx.translate(X(s0.x), Y(s0.y)); ctx.rotate(a0);
    ctx.fillStyle = '#5a6a8a'; ctx.fillRect(-26, -9, 34, 18); ctx.fillStyle = '#f0d39a'; ctx.fillRect(4, -5, 10, 10);
    ctx.restore();
    // gravity halos and planets
    for (const p of planets) {
      const g = ctx.createRadialGradient(X(p.x), Y(p.y), PR * view.s, X(p.x), Y(p.y), PR * view.s * 5);
      g.addColorStop(0, 'rgba(140,165,225,0.16)'); g.addColorStop(1, 'rgba(140,165,225,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), PR * view.s * 5, 0, TAU); ctx.fill();
      const [c1, c2] = PCOL[p.hue], r = PR * view.s;
      const b = ctx.createRadialGradient(X(p.x) - r * 0.35, Y(p.y) - r * 0.4, r * 0.1, X(p.x), Y(p.y), r);
      b.addColorStop(0, '#fff'); b.addColorStop(0.2, c1); b.addColorStop(1, c2);
      ctx.fillStyle = b; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, 0, TAU); ctx.fill();
    }
    // rings
    ctx.globalCompositeOperation = 'lighter';
    sky.rings.forEach((rg, i) => {
      const got = run && run.got[i];
      CF.blit(ctx, got ? GOT : RINGG, X(rg.x), Y(rg.y), RING * view.s * 3, got ? 0.9 : 0.35);
    });
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    sky.rings.forEach((rg, i) => {
      const got = run && run.got[i];
      ctx.strokeStyle = got ? '#35c495' : '#f0d39a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(X(rg.x), Y(rg.y), RING * view.s, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#f3f1ea'; ctx.font = `700 ${Math.round(RING * view.s * 0.8)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(got ? '✓' : String(i + 1), X(rg.x), Y(rg.y) + 1);
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // predicted start of the path
    if (!run) {
      const pre = fly(planets, sky.start, PREVIEW);
      ctx.fillStyle = 'rgba(200,235,255,0.75)';
      pre.path.forEach((p, i) => { if (i % 3 === 0) { ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 2.2, 0, TAU); ctx.fill(); } });
    }
    // the comet in flight
    if (run) {
      if (!run.done) {
        run.t += dt;
        const target = Math.min(run.path.length - 1, Math.floor(run.t / (4 * DT)));
        for (; run.k < target; run.k++) {
          const [x, y] = run.path[run.k];
          sky.rings.forEach((rg, i) => { if (!run.got[i] && Math.hypot(rg.x - x, rg.y - y) < RING) { run.got[i] = true; CF.sfx.chime(); } });
        }
        if (run.k >= run.path.length - 1) { run.done = true; finished(); }
      }
      const k = run.k;
      ctx.strokeStyle = 'rgba(200,235,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = Math.max(0, k - 90); i <= k; i++) { const [x, y] = run.path[i]; if (i === Math.max(0, k - 90)) ctx.moveTo(X(x), Y(y)); else ctx.lineTo(X(x), Y(y)); }
      ctx.stroke();
      const [cx, cy] = run.path[k];
      ctx.globalCompositeOperation = 'lighter';
      CF.blit(ctx, COMET, X(cx), Y(cy), 28, 1);
      if (run.done && run.end === 'crash') CF.blit(ctx, CF.glow('255,150,80'), X(cx), Y(cy), 90, 0.8);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }
  function finished() {
    const all = run.got.every(Boolean);
    if (all) { solved = true; finalTime = Math.round((performance.now() - t0) / 1000); CF.sfx.chime(); }
    else if (run.end === 'crash') { CF.sfx.boom(0.3); CF.toast('💥 Crashed into a planet. Adjust and launch again.'); }
    else CF.toast(`Missed ${run.got.filter((g) => !g).length} ring${run.got.filter((g) => !g).length > 1 ? 's' : ''}. Adjust and launch again.`);
    renderInfo();
  }

  // ---------- info ----------
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    if (solved) {
      add(TX.make('h2', '💫 All three rings!'));
      const c = add(document.createElement('div')); c.className = 'clock'; c.textContent = fmt(finalTime);
      add(TX.make('p', `with ${planets.length} planet${planets.length > 1 ? 's' : ''} and ${launches} launch${launches > 1 ? 'es' : ''}.${planets.length < sky.hidden.length ? ' Fewer planets than our own solution!' : ''}`, 'lead'));
      const b = daily ? CF.best(`orbit.${daily}`, finalTime, false) : { best: finalTime, isNew: false };
      if (daily) add(TX.make('p', b.isNew ? '⭐ Your fastest today.' : `Your fastest today: ${fmt(b.best)}`, 'sub'));
      if (ch.seed === seed && ch.score != null) add(TX.make('p', finalTime < ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${fmt(ch.score)})!` : `${ch.name || 'Your friend'} was faster (${fmt(ch.score)}).`, 'lead'));
      CF.shareCard(box, `🪐 Orbit Garden ${daily ? '#' + daily : ''}: 💫💫💫 in ${fmt(finalTime)} · ${planets.length} planet${planets.length > 1 ? 's' : ''} · ${launches} launch${launches > 1 ? 'es' : ''}\nCan you bend a comet faster?`, CF.challengeUrl(seed, finalTime));
      const row = add(document.createElement('div')); row.className = 'row';
      const again = document.createElement('button'); again.textContent = '🎲 Another sky'; again.addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0)); row.append(again);
      return;
    }
    add(TX.make('h2', 'Time'));
    const c = add(document.createElement('div')); c.className = 'clock'; c.id = 'clock'; c.textContent = '0:00';
    add(TX.make('p', `Planets: ${planets.length} of ${MAX_P} · launches: ${launches}. The clock starts with your first planet.`, 'sub'));
    const h = add(document.createElement('div')); h.className = 'history';
    const hb = document.createElement('b'); hb.textContent = '🔭 History';
    h.append(hb, TX.make('span', 'Isaac Newton published his law of gravity in 1687. Mission planners still use it to thread spacecraft past planets: Voyager 2\'s gravity assists carried it past Jupiter, Saturn, Uranus and Neptune, the only spacecraft ever to visit the last two.'));
  }

  $('today').addEventListener('click', () => load(day * 2654435761 >>> 0, day));
  $('practice').addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0));
  if (ch.seed != null) load(ch.seed, 0); else load(day * 2654435761 >>> 0, day);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    draw(dt);
    const el = $('clock'); if (el && started && !solved) el.textContent = fmt((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__orbit = { get sky() { return sky; }, use: (ps) => { planets = ps.map((p) => ({ x: p.x, y: p.y, hue: 0 })); run = null; }, launch, get solved() { return solved; }, fly };
})();
