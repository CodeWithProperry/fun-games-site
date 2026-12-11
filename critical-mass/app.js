/* Critical Mass (Curiosity Freak): levels, controls, drawing. Physics lives in sim.js. */
(function () {
  'use strict';
  const S = window.CMSim, $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2, clamp = CF.clamp;

  const TERMS = [
    { key: 'fission', name: 'Fission', match: ['fission', 'split', 'splits', 'splitting'], def: 'A heavy nucleus breaking into two smaller ones. Splitting one uranium-235 nucleus releases about 200 MeV, millions of times more than a chemical reaction, plus 2 or 3 neutrons.' },
    { key: 'chain', name: 'Chain reaction', match: ['chain reaction'], def: 'Each split releases neutrons that cause more splits. If on average each split leads to exactly one more, the reaction runs steadily; more than one and it grows; fewer and it dies out.' },
    { key: 'neutron', name: 'Neutron', match: ['neutron', 'neutrons'], def: 'A particle with no electric charge. Because it has no charge, the nucleus does not push it away, so it can get inside and make the nucleus split.' },
    { key: 'nucleus', name: 'Nucleus', match: ['nucleus', 'nuclei'], def: 'The tiny, heavy centre of an atom, made of protons and neutrons.' },
    { key: 'u235', name: 'Uranium-235', match: ['uranium-235', 'uranium'], def: 'A form (isotope) of uranium with 92 protons and 143 neutrons that splits easily when hit by a slow neutron. Natural uranium is only about 0.7% uranium-235; reactor fuel is enriched to about 3-5%.' },
    { key: 'k', name: 'Multiplication factor (k)', match: ['multiplication factor', 'k'], def: 'How many new splits each split causes, on average. k below 1: the reaction dies out (subcritical). k = 1: steady (critical). k above 1: it grows (supercritical).' },
    { key: 'critical', name: 'Critical', match: ['critical', 'subcritical', 'supercritical'], def: 'Critical means k = 1, a self-sustaining chain reaction that neither grows nor fades. Subcritical (k < 1) dies out; supercritical (k > 1) grows.' },
    { key: 'critical-mass', name: 'Critical mass', match: ['critical mass'], def: 'The smallest amount of fuel that can keep a chain reaction going. Too small a lump and too many neutrons escape through the surface before they hit anything.' },
    { key: 'leak', name: 'Leakage', match: ['escape', 'escapes', 'leak', 'leakage'], def: 'Neutrons flying out of the core without hitting anything. A bigger or denser core gives them less chance to get out.' },
    { key: 'moderator', name: 'Moderator', match: ['moderator', 'water'], def: 'A material, often water, that slows neutrons down by bouncing them off light atoms. Slow neutrons are much more likely to make uranium-235 split.' },
    { key: 'slow', name: 'Slow (thermal) neutron', match: ['slow neutron', 'slow neutrons', 'thermal'], def: 'A neutron that has been slowed down to the speed of the surrounding atoms. Uranium-235 is hundreds of times more likely to split when hit by a slow neutron than a fast one.' },
    { key: 'rod', name: 'Control rod', match: ['control rods', 'control rod', 'rods'], def: 'A rod made of something that soaks up neutrons, such as boron or cadmium. Lowering rods into the core steals neutrons and slows the reaction; raising them speeds it up.' },
    { key: 'density', name: 'Density', match: ['density', 'denser', 'dense'], def: 'How tightly packed something is. Squeezing the fuel puts the nuclei closer together, so a neutron is more likely to hit one before it escapes.' },
    { key: 'squeeze', name: 'Squeeze (compression)', match: ['squeeze', 'squeezing', 'squeezed', 'compression', 'force'], def: 'Pushing the core inward so the same fuel takes up less space. Higher density means fewer escapes and more hits, so the chain reaction speeds up. Critical mass falls roughly with the square of density.' },
    { key: 'expansion', name: 'Thermal expansion', match: ['expands', 'expand', 'expansion', 'heat feedback'], def: 'Most materials grow slightly when hot. A hot core expands, its nuclei spread out, and fewer neutrons hit them: the reaction slows itself down.' },
    { key: 'feedback', name: 'Negative feedback', match: ['negative feedback', 'feedback'], def: 'A change that works against itself: more power makes more heat, heat expands the core, and that lowers the power. Reactors are designed this way so they settle down on their own.' },
    { key: 'scram', name: 'SCRAM', match: ['SCRAM', 'scram', 'scrammed'], def: 'An emergency shutdown: all control rods drop in at once and the chain reaction stops.' },
    { key: 'burnup', name: 'Fuel burn-up', match: ['fuel', 'burn-up', 'burns'], def: 'Each split uses up a nucleus. In the game, spent nuclei fade; with refuelling on, fresh fuel slowly takes their place.' },
    { key: 'mev', name: 'MeV', match: ['MeV'], def: 'Mega-electronvolt, a unit of energy for nuclear reactions. 200 MeV from one split is about 50 million times the energy of burning one molecule of fuel.' },
    { key: 'power', name: 'Power', match: ['power'], def: 'Energy per second. In a reactor it is set by how many splits happen each second. The heat boils water to drive turbines that make electricity.' },
    { key: 'gamma', name: 'Gamma ray', match: ['gamma rays', 'gamma'], def: 'Very high-energy light given off by nuclear reactions.' },
  ];
  const TX = CF.terms(TERMS);

  // ---------- levels ----------
  const LEVELS = [
    { id: 'split', name: '1. Split one atom', setup: { size: 4, moderator: false, rods: 0, squeeze: 1, feedback: false, refuel: false }, controls: [],
      goalText: 'Click anywhere in the reactor to fire a neutron. Make one nucleus split.',
      check: (s) => s.fissionsTotal >= 1 ? 1 : 0,
      lesson: 'You split an atom! Each split released 2 or 3 new neutrons, but this core is tiny and has no water to slow them, so most escaped and the reaction fizzled. That is a subcritical core.',
      history: 'In December 1938 Otto Hahn and Fritz Strassmann found barium after hitting uranium with neutrons. Weeks later Lise Meitner and Otto Frisch explained it: the nucleus had split, and they named it fission.' },
    { id: 'critical', name: '2. Go critical', setup: { size: 5, moderator: false, rods: 0, squeeze: 1, feedback: false, refuel: false }, controls: ['size', 'moderator'],
      goalText: 'Make the core big enough, and add water, so one burst of neutrons sets off 300 splits.',
      check: (s) => clamp(s.fissionsTotal / 300, 0, 1),
      lesson: 'A bigger core means a neutron has to travel further to escape, and water slows neutrons so they split uranium far more easily. Past a certain size, the critical mass, each split causes at least one more.',
      history: 'On 2 December 1942 Enrico Fermi\'s team started the first human-made self-sustaining chain reaction, Chicago Pile-1, in a squash court under a stadium. It ran at about half a watt.' },
    { id: 'squeeze', name: '3. Squeeze it', setup: { size: 6, moderator: true, rods: 0, squeeze: 1, feedback: false, refuel: false }, controls: ['squeeze'],
      goalText: 'This core is just too small to keep going. Apply a squeezing force and push it past 25 splits per second.',
      check: (s) => clamp(s.power / 25, 0, 1),
      lesson: 'Squeezing packs the same fuel into less space. Each neutron now meets more nuclei before it can escape, so the chain reaction runs much faster, and the fuel burns up far sooner. Critical mass falls roughly with the square of density.',
      history: 'Density matters everywhere in nuclear physics. In the Sun, gravity squeezes the core to about 150 times the density of water, which is what lets hydrogen fuse.' },
    { id: 'steady', name: '4. Hold it steady', setup: { size: 12, moderator: true, rods: 0.6, squeeze: 1, feedback: true, refuel: true }, controls: ['rods', 'feedback'],
      goalText: 'Run a power plant: keep the power between 15 and 35 splits per second for 20 seconds. Use the control rods. Too much and it will SCRAM.',
      band: [15, 35], need: 20,
      check: (s, st) => clamp(st.inBand / 20, 0, 1),
      lesson: 'You ran a reactor! Control rods set the power, and heat feedback helps: when power rises, the core warms and expands, which slows the reaction. That negative feedback keeps real reactors stable.',
      history: 'The first nuclear power station to supply an electricity grid opened at Obninsk, near Moscow, in 1954. And nature got there first: about 2 billion years ago, natural uranium deposits at Oklo in Gabon ran as natural reactors.' },
    { id: 'sandbox', name: '5. Sandbox', setup: { size: 9, moderator: true, rods: 0, squeeze: 1, feedback: false, refuel: true }, controls: ['size', 'moderator', 'rods', 'squeeze', 'feedback', 'refuel'],
      goalText: 'Everything unlocked. Try it: what happens if you squeeze a hot core? Can heat feedback tame a big core with the rods out?',
      check: () => 0, lesson: '', history: 'Leo Szilard first imagined a neutron chain reaction in 1933, reportedly while waiting to cross a street in London.' },
  ];
  const DONE_KEY = 'critical-mass.done.v1';
  let done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch (e) { done = {}; }

  let level = LEVELS[0], sim = null, st = { inBand: 0, won: false };
  function loadLevel(L) {
    level = L;
    sim = S.create(Object.assign({ seed: 7 }, L.setup));
    st = { inBand: 0, won: false };
    renderLevels(); renderControls(); renderGoal();
    $('banner').classList.add('hidden');
    $('explain').textContent = '';
    const h = document.createElement('div'); h.className = 'history';
    const b = document.createElement('b'); b.textContent = '🔭 History';
    h.append(b, TX.make('span', L.history));
    $('explain').append(h);
  }
  function renderLevels() {
    const box = $('levels'); box.textContent = '';
    for (const L of LEVELS) {
      const b = document.createElement('button');
      b.className = L === level ? 'active' : '';
      const n = document.createElement('span'); n.textContent = L.name;
      const d = document.createElement('span'); d.className = 'done'; d.textContent = done[L.id] ? '✓' : '';
      b.append(n, d);
      b.addEventListener('click', () => loadLevel(L));
      box.append(b);
    }
  }
  const CONTROL = {
    size: { label: 'Core size', min: 3, max: 13, step: 1, get: () => sim.size, set: (v) => { sim.size = v; S.layout(sim); }, fmt: (v) => `${v}`, ends: ['small', 'big'] },
    rods: { label: 'Control rods', min: 0, max: 1, step: 0.01, get: () => sim.rods, set: (v) => { sim.rods = v; sim.scrammed = false; }, fmt: (v) => `${Math.round(v * 100)}% in`, ends: ['pulled out', 'fully in'] },
    squeeze: { label: 'Squeezing force', min: 1, max: 2.2, step: 0.01, get: () => sim.squeeze, set: (v) => { sim.squeeze = v; }, fmt: (v) => `${(v * v).toFixed(1)}× denser`, ends: ['none', 'crushing'] },
  };
  const TOGGLES = { moderator: 'Water moderator', feedback: 'Heat feedback (hot core expands)', refuel: 'Refuel (spent nuclei slowly replaced)' };
  function renderControls() {
    const box = $('controls'); box.textContent = '';
    if (level.controls.length) box.append(TX.make('h3', 'Controls'));
    for (const c of level.controls) {
      if (CONTROL[c]) {
        const C = CONTROL[c], row = document.createElement('div'); row.className = 'slider-row';
        const lab = document.createElement('label'); const name = TX.make('span', C.label); const val = document.createElement('b');
        lab.append(name, val);
        const inp = document.createElement('input'); inp.type = 'range'; inp.min = C.min; inp.max = C.max; inp.step = C.step; inp.value = C.get();
        const sync = () => { val.textContent = C.fmt(+inp.value); };
        inp.addEventListener('input', () => { C.set(+inp.value); sync(); });
        sync();
        const ends = document.createElement('div'); ends.className = 'ends'; ends.innerHTML = `<span>${C.ends[0]}</span><span>${C.ends[1]}</span>`;
        row.append(lab, inp, ends); box.append(row);
        CONTROL[c].input = inp; CONTROL[c].sync = sync;
      } else if (TOGGLES[c]) {
        const lab = document.createElement('label'); lab.className = 'toggle';
        const inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!sim[c];
        inp.addEventListener('change', () => { sim[c] = inp.checked; });
        lab.append(inp, TX.make('span', TOGGLES[c]));
        box.append(lab);
      }
    }
  }
  function renderGoal() {
    const g = $('goal'); g.textContent = '';
    const b = document.createElement('b'); b.textContent = '🎯 Goal: ';
    g.append(b, TX.make('span', level.goalText));
    const p = document.createElement('div'); p.className = 'progress'; const f = document.createElement('div'); f.id = 'goalBar'; p.append(f); g.append(p);
  }

  // ---------- input ----------
  const view = { cx: 0, cy: 0, px: 1 };
  const stage = CF.stage($('cv'));
  const toWorld = (x, y) => [(x - view.cx) / view.px, (y - view.cy) / view.px];
  $('cv').addEventListener('click', (e) => {
    const r = $('cv').getBoundingClientRect();
    const [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top);
    const R = S.coreRadius(sim) + 2.5;
    const th = Math.atan2(wy, wx); // fire in from the edge nearest the click
    const sx = Math.cos(Math.atan2(wy, wx)) * R, sy = Math.sin(Math.atan2(wy, wx)) * R;
    S.fire(sim, sx, sy, wx, wy);
    gun = { x: sx, y: sy, tx: wx, ty: wy, t: performance.now(), th };
    CF.audio(); CF.sfx.click();
  });
  let gun = null;
  $('fire').addEventListener('click', () => {
    CF.audio();
    if (sim.neutrons.length === 0 && sim.nuclei.every((n) => !n.alive)) S.layout(sim);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.fire(sim, Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.cos(a) * 2, Math.sin(a) * 2); }
    CF.sfx.click();
  });
  $('reset').addEventListener('click', () => { const keep = { size: sim.size, moderator: sim.moderator, rods: sim.rods, squeeze: sim.squeeze, feedback: sim.feedback, refuel: sim.refuel }; sim = S.create(Object.assign({ seed: 7 }, keep)); st.inBand = 0; });
  let muted = false;
  $('mute').addEventListener('click', () => { muted = !muted; CF.setMuted(muted); $('mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on'; });

  // ---------- drawing ----------
  const NUC = CF.glow('190,232,96'), FLASH = CF.glow('255,170,80'), FRAG_A = CF.glow('235,90,90'), FRAG_B = CF.glow('170,120,255'), SLOWN = CF.glow('90,220,255');
  function draw(now) {
    const { ctx, W, H } = stage;
    if (!W) return;
    const base = level.setup.size;
    view.cx = W / 2; view.cy = H / 2;
    view.px = Math.min(W, H) * 0.42 / (Math.max(sim.size, base) + 2);
    const px = view.px, R = S.coreRadius(sim) * px, sc = S.scale(sim);
    // background
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#050a16'; ctx.fillRect(0, 0, W, H);
    // heat glow
    const heat = clamp(sim.heat / 3, 0, 1);
    const bg = ctx.createRadialGradient(view.cx, view.cy, 0, view.cx, view.cy, R * 1.8);
    bg.addColorStop(0, `rgba(${40 + heat * 160},${40 + heat * 40},${70 - heat * 40},0.55)`); bg.addColorStop(1, 'rgba(5,10,22,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // moderator water
    if (sim.moderator) {
      const dens = 1 / (sc * sc);
      const w = ctx.createRadialGradient(view.cx, view.cy, R * 0.2, view.cx, view.cy, R);
      w.addColorStop(0, `rgba(40,110,200,${Math.min(0.45, 0.22 * dens)})`); w.addColorStop(1, `rgba(40,110,200,${Math.min(0.3, 0.12 * dens)})`);
      ctx.fillStyle = w; ctx.beginPath(); ctx.arc(view.cx, view.cy, R, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(217,178,111,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(view.cx, view.cy, R, 0, TAU); ctx.stroke();
    // squeezing force arrows
    if (sim.squeeze > 1.02) {
      const f = sim.squeeze - 1, L = 30 + f * 60;
      ctx.strokeStyle = 'rgba(240,211,154,0.9)'; ctx.fillStyle = 'rgba(240,211,154,0.9)'; ctx.lineWidth = 3 + f * 3;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU + now / 4000, r1 = R + 18 + L + Math.sin(now / 200 + i) * 4, r0 = R + 14;
        const x1 = view.cx + Math.cos(a) * r1, y1 = view.cy + Math.sin(a) * r1, x0 = view.cx + Math.cos(a) * r0, y0 = view.cy + Math.sin(a) * r0;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.stroke();
        const hx = Math.cos(a), hy = Math.sin(a), hs = 8 + f * 6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + hx * hs - hy * hs * 0.6, y0 + hy * hs + hx * hs * 0.6); ctx.lineTo(x0 + hx * hs + hy * hs * 0.6, y0 + hy * hs - hx * hs * 0.6); ctx.closePath(); ctx.fill();
      }
    }
    // control rods
    for (const r of S.rodsAt(sim)) {
      const x = view.cx + r.x0 * px, w = (r.x1 - r.x0) * px, y0 = view.cy + r.y0 * px, y1 = view.cy + r.y1 * px;
      if (y1 <= y0) continue;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#3b4252'); g.addColorStop(0.5, '#8a93a6'); g.addColorStop(1, '#2c3240');
      ctx.fillStyle = g; ctx.fillRect(x, y0, w, y1 - y0);
    }
    // nuclei
    ctx.globalCompositeOperation = 'lighter';
    const ns = Math.max(6, px * 0.62);
    for (const n of sim.nuclei) {
      if (n.x == null) continue;
      const x = view.cx + n.x * px, y = view.cy + n.y * px;
      if (n.alive) CF.blit(ctx, NUC, x, y, ns * (1 + (sim.squeeze - 1) * 0.1), 0.85);
      else CF.blit(ctx, NUC, x, y, ns * 0.35, 0.18);
    }
    // fission flashes and the two fragments flying apart
    for (const e of sim.events) {
      const k = (sim.t - e.t) / 1.2, x = view.cx + e.x * px, y = view.cy + e.y * px;
      CF.blit(ctx, FLASH, x, y, ns * (1.5 + k * 5), (1 - k) * 0.9);
      const d = k * px * 1.6, ca = Math.cos(e.a), sa = Math.sin(e.a);
      CF.blit(ctx, FRAG_A, x + ca * d, y + sa * d, ns * 0.7, 1 - k);
      CF.blit(ctx, FRAG_B, x - ca * d, y - sa * d, ns * 0.6, 1 - k);
    }
    // neutrons: fast ones as streaks, slow ones as soft dots
    ctx.globalAlpha = 0.9; ctx.strokeStyle = 'rgb(225,235,255)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const n of sim.neutrons) {
      if (!n.fast) continue;
      const x = view.cx + n.x * px, y = view.cy + n.y * px;
      ctx.moveTo(x, y); ctx.lineTo(x - n.vx * px * 0.035, y - n.vy * px * 0.035);
    }
    ctx.stroke();
    for (const n of sim.neutrons) if (!n.fast) CF.blit(ctx, SLOWN, view.cx + n.x * px, view.cy + n.y * px, Math.max(7, px * 0.32), 0.9);
    // neutron gun beam
    if (gun && now - gun.t < 400) {
      ctx.globalAlpha = 1 - (now - gun.t) / 400; ctx.strokeStyle = 'rgb(240,211,154)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(view.cx + gun.x * px, view.cy + gun.y * px); ctx.lineTo(view.cx + gun.tx * px, view.cy + gun.ty * px); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawGraph() {
    const c = $('graph'), r = c.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = r.width, H = r.height;
    g.clearRect(0, 0, W, H);
    const hist = sim.history;
    const y = (n) => H - 8 - (Math.log10(1 + n) / Math.log10(1 + S.MAX_N)) * (H - 16);
    if (level.band) {
      g.fillStyle = 'rgba(53,196,149,0.12)';
      const yb = (p) => H - 8 - (p / 60) * (H - 16);
      g.fillRect(0, yb(level.band[1]), W, yb(level.band[0]) - yb(level.band[1]));
    }
    g.strokeStyle = '#d9b26f'; g.lineWidth = 2.5; g.beginPath();
    hist.forEach((h, i) => { const x = (i / 119) * W; if (i) g.lineTo(x, y(h.n)); else g.moveTo(x, y(h.n)); });
    g.stroke();
    if (level.band) {
      g.strokeStyle = '#35c495'; g.lineWidth = 2; g.beginPath();
      hist.forEach((h, i) => { const x = (i / 119) * W, yy = H - 8 - (Math.min(60, h.p) / 60) * (H - 16); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); });
      g.stroke();
    }
  }

  // ---------- readouts, goals, sound ----------
  let lastFissions = 0, lastPop = 0, lastScram = false;
  function hud(now, dt) {
    const k = sim.k;
    const alive = sim.neutrons.length;
    $('kval').textContent = alive || sim.power > 0.5 ? `k ≈ ${k.toFixed(2)}` : 'k = –';
    const word = !alive ? 'No chain reaction running. Fire some neutrons.' : k < 0.95 ? 'Subcritical: the chain reaction is dying out.' : k <= 1.05 ? 'Critical: steady, self-sustaining.' : 'Supercritical: the chain reaction is growing.';
    if ($('kword').dataset.w !== word) { TX.render($('kword'), word); $('kword').dataset.w = word; }
    $('kval').style.color = !alive ? '' : k < 0.95 ? '#56b4e9' : k <= 1.05 ? '#35c495' : '#e69f00';
    $('rN').textContent = alive.toLocaleString();
    $('rP').textContent = Math.round(sim.power).toLocaleString();
    $('rF').textContent = `${Math.round(100 * sim.nuclei.filter((n) => n.alive).length / Math.max(1, sim.nuclei.length))}%`;
    $('rH').textContent = sim.heat < 0.3 ? 'cool' : sim.heat < 1.5 ? 'warm' : sim.heat < 3 ? 'hot' : 'very hot';
    // goal progress
    if (level.band) {
      const inb = sim.power >= level.band[0] && sim.power <= level.band[1] && !sim.scrammed;
      if (inb) st.inBand += dt;
    }
    const prog = level.check(sim, st);
    $('goalBar').style.width = `${Math.round(prog * 100)}%`;
    if (prog >= 1 && !st.won) {
      st.won = true; done[level.id] = true;
      try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch (e) { /* ignore */ }
      renderLevels();
      const b = $('banner'); TX.render(b, '✅ ' + level.lesson); b.classList.remove('hidden');
      CF.sfx.chime();
    }
    if (sim.scrammed && !lastScram) {
      const b = $('banner'); TX.render(b, '🚨 SCRAM! The power ran away, so every control rod dropped in and stopped the chain reaction. Pull the rods out a little and try again.'); b.classList.remove('hidden');
      if (CONTROL.rods.input) { CONTROL.rods.input.value = 1; CONTROL.rods.sync(); }
      st.inBand = 0;
      CF.sfx.boom(0.3);
    }
    lastScram = sim.scrammed;
    // sound: a soft tick for splits, a rumble that grows with power
    const newF = sim.fissionsTotal - lastFissions;
    if (newF > 0 && now - lastPop > 60) { CF.sfx.pop(); lastPop = now; }
    lastFissions = sim.fissionsTotal;
  }

  loadLevel(LEVELS[0]);
  let last = performance.now(), graphT = 0;
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    S.step(sim, dt);
    draw(now);
    hud(now, dt);
    graphT += dt;
    if (graphT > 0.25) { drawGraph(); graphT = 0; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__cm = { get sim() { return sim; }, loadLevel: (i) => loadLevel(LEVELS[i]) };
})();
