/* Quarry (Curiosity Freak): carve a block of layered rock into a target shape with explosive charges.
 * Blast model: pressure ∝ power / (distance² + 1), reduced by the solid rock in between,
 * boosted next to a free face; damage from several charges adds up; a cell breaks when its
 * accumulated damage exceeds the rock's strength. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2, clamp = CF.clamp;
  const COLS = 64, ROWS = 40, K = 40, ATT = 0.07, FREE_FACE = 1.35, BUDGET = 12;

  const TERMS = [
    { key: 'explosion', name: 'Explosion', match: ['explosion', 'explosive', 'explosives', 'blast', 'detonate', 'detonation', 'charge', 'charges'], def: 'A very fast release of energy that makes hot gas expand violently. The push of that gas, and the shockwave it sends out, is what breaks rock.' },
    { key: 'shock', name: 'Shockwave', match: ['shockwave', 'shock wave', 'shock'], def: 'A pressure wave that travels faster than sound, with a sudden jump in pressure at its front. It spreads out from the blast in every direction.' },
    { key: 'pressure', name: 'Pressure', match: ['pressure'], def: 'Force spread over an area. A blast creates huge pressure for a split second; where it is greater than the rock\'s strength, the rock cracks.' },
    { key: 'inverse', name: 'Inverse-square law', match: ['inverse-square law', 'square of distance', 'square of the distance'], def: 'As a blast spreads out, its energy is shared over a bigger and bigger area, so the push falls with distance squared: twice as far, a quarter as strong; three times as far, a ninth.' },
    { key: 'strength', name: 'Rock strength', match: ['strength', 'strong', 'stronger', 'weaker'], def: 'How much pressure a rock can take before it breaks. Granite is very strong, limestone medium, sandstone weak.' },
    { key: 'sandstone', name: 'Sandstone', match: ['sandstone'], def: 'Rock made of sand grains cemented together. It is fairly weak and breaks easily.' },
    { key: 'limestone', name: 'Limestone', match: ['limestone'], def: 'Rock made mostly from the shells and skeletons of ancient sea creatures (calcium carbonate). Medium strength.' },
    { key: 'granite', name: 'Granite', match: ['granite'], def: 'A very hard rock that formed from slowly cooled magma deep underground. It takes a big blast to break.' },
    { key: 'free-face', name: 'Free face', match: ['free face', 'free faces', 'open face'], def: 'A rock surface with open air next to it. Rock is much weaker when pulled (tension) than when squeezed, and next to a free face the blast can pull it apart, so it breaks there first. Quarry blasters plan around this.' },
    { key: 'tension', name: 'Tension', match: ['tension'], def: 'Being pulled apart. Rock can resist about ten times more squeezing than pulling.' },
    { key: 'absorb', name: 'Absorption', match: ['soaks up', 'absorbs', 'absorbed'], def: 'As the blast pushes through solid rock it spends energy cracking and shaking it, so less reaches rock further away.' },
    { key: 'debris', name: 'Debris', match: ['debris', 'rubble'], def: 'The broken pieces thrown out by the blast. Gravity pulls them back down in curved paths.' },
    { key: 'gravity', name: 'Gravity', match: ['gravity'], def: 'The pull of the Earth, which makes every flying piece curve back down at the same rate (about 9.8 m/s every second).' },
    { key: 'energy', name: 'Energy', match: ['energy'], def: 'The ability to do work, like breaking rock or throwing it. Bigger charges release more energy.' },
    { key: 'quarry', name: 'Quarry', match: ['quarry', 'quarrying'], def: 'A place where stone is cut or blasted out of the ground for building.' },
    { key: 'powder', name: 'Black powder', match: ['black powder', 'gunpowder'], def: 'The first explosive, invented in China around the 9th century. It was first recorded being used to break rock in a mine in 1627.' },
    { key: 'dynamite', name: 'Dynamite', match: ['dynamite'], def: 'A safer-to-handle explosive patented by Alfred Nobel in 1867. Nobel later left his fortune to create the Nobel Prizes.' },
    { key: 'iou', name: 'Match score', match: ['match score', 'match'], def: 'How well your rock fits the outline: the overlap between them divided by everything either one covers. 100% is a perfect fit.' },
  ];
  const TX = CF.terms(TERMS);

  const ROCKS = [
    { key: 'sandstone', name: 'Sandstone', strength: 1.0, rgb: [214, 178, 126] },
    { key: 'limestone', name: 'Limestone', strength: 1.7, rgb: [196, 190, 172] },
    { key: 'granite', name: 'Granite', strength: 2.6, rgb: [128, 132, 146] },
  ];
  $('rockLegend').append(...ROCKS.map((r) => { const s = document.createElement('span'); s.style.setProperty('--c', `rgb(${r.rgb})`); renderInto(s, `${r.name} (strength ${r.strength})`); return s; }));
  function renderInto(el, text) { TX.render(el, text); return el; }

  // ---------- target shapes, drawn in a 1×1 box ----------
  const SHAPES = [
    ['Arch', (g) => { g.rect(0.12, 0.18, 0.76, 0.82); g.moveTo(0.72, 1); g.ellipse(0.5, 1, 0.22, 0.5, 0, 0, Math.PI, true); }],
    ['Pyramid', (g) => { g.moveTo(0.08, 1); g.lineTo(0.5, 0.1); g.lineTo(0.92, 1); g.closePath(); }],
    ['Heart', (g) => { g.moveTo(0.5, 0.98); g.bezierCurveTo(0.05, 0.62, 0.02, 0.28, 0.27, 0.16); g.bezierCurveTo(0.42, 0.1, 0.5, 0.24, 0.5, 0.3); g.bezierCurveTo(0.5, 0.24, 0.58, 0.1, 0.73, 0.16); g.bezierCurveTo(0.98, 0.28, 0.95, 0.62, 0.5, 0.98); }],
    ['Castle', (g) => { g.rect(0.1, 0.42, 0.8, 0.58); g.rect(0.1, 0.2, 0.18, 0.3); g.rect(0.72, 0.2, 0.18, 0.3); for (let x = 0.32; x < 0.68; x += 0.12) g.rect(x, 0.34, 0.07, 0.1); g.rect(0.1, 0.12, 0.05, 0.1); g.rect(0.23, 0.12, 0.05, 0.1); g.rect(0.72, 0.12, 0.05, 0.1); g.rect(0.85, 0.12, 0.05, 0.1); }, (g) => { g.moveTo(0.58, 1); g.ellipse(0.5, 1, 0.08, 0.2, 0, 0, Math.PI, true); }],
    ['Rocket', (g) => { g.moveTo(0.5, 0.04); g.lineTo(0.6, 0.26); g.lineTo(0.6, 0.78); g.lineTo(0.74, 0.98); g.lineTo(0.26, 0.98); g.lineTo(0.4, 0.78); g.lineTo(0.4, 0.26); g.closePath(); }],
    ['Mushroom', (g) => { g.moveTo(0.1, 0.48); g.ellipse(0.5, 0.48, 0.4, 0.34, 0, Math.PI, 0); g.closePath(); g.rect(0.4, 0.46, 0.2, 0.54); }],
    ['Star', (g) => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.48; const x = 0.5 + Math.cos(a) * r, y = 0.55 + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); }],
    ['Bridge', (g) => { g.rect(0.03, 0.32, 0.94, 0.68); }, (g) => { g.moveTo(0.46, 1); g.ellipse(0.3, 1, 0.16, 0.46, 0, 0, Math.PI, true); g.moveTo(0.86, 1); g.ellipse(0.7, 1, 0.16, 0.46, 0, 0, Math.PI, true); }],
    ['Rabbit', (g) => { g.ellipse(0.5, 0.72, 0.3, 0.26, 0, 0, TAU); g.moveTo(0.62, 0.42); g.ellipse(0.5, 0.42, 0.13, 0.13, 0, 0, TAU); g.moveTo(0.48, 0.32); g.ellipse(0.43, 0.18, 0.05, 0.16, -0.15, 0, TAU); g.moveTo(0.62, 0.32); g.ellipse(0.57, 0.18, 0.05, 0.16, 0.15, 0, TAU); }],
  ];
  function targetMask(index) {
    const c = document.createElement('canvas'); c.width = COLS; c.height = ROWS;
    const g = c.getContext('2d');
    const [, add, cut] = SHAPES[index];
    const m = 3; // margin in cells
    g.setTransform(COLS - 2 * m, 0, 0, ROWS - m, m, m);
    g.fillStyle = '#fff'; g.beginPath(); add(g); g.fill();
    if (cut) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); cut(g); g.fill(); }
    const d = g.getImageData(0, 0, COLS, ROWS).data, mask = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    return mask;
  }

  // ---------- game state ----------
  let puzzle = null; // { seed, shape, daily }
  let solid, rock, strength, damage, colour, target, charges = [], debris = [], dust = [], flashes = [], phase = 'aim', blastT = 0, removed = 0, shake = 0;
  let power = 2, rockDirty = true, result = null;
  const idx = (i, j) => j * COLS + i;

  function newPuzzle(seed, daily) {
    const r = CF.rng(seed);
    const shape = Math.floor(r() * SHAPES.length);
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    puzzle = { seed, daily, shape, order, phase: r() * 10 };
    freshRock();
  }
  function freshRock() {
    const r = CF.rng(puzzle.seed * 7 + 1);
    const n = COLS * ROWS;
    solid = new Uint8Array(n).fill(1); rock = new Uint8Array(n); strength = new Float32Array(n); damage = new Float32Array(n); colour = new Array(n);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const f = j / ROWS + 0.07 * Math.sin(i * 0.13 + puzzle.phase) + 0.035 * Math.sin(i * 0.37 + puzzle.phase * 2);
      const t = puzzle.order[clamp(Math.floor(f * 3), 0, 2)];
      const k = idx(i, j);
      rock[k] = t; strength[k] = ROCKS[t].strength * (0.82 + 0.36 * r());
      const v = 0.86 + 0.24 * r(), [cr, cg, cb] = ROCKS[t].rgb;
      colour[k] = [cr * v | 0, cg * v | 0, cb * v | 0];
    }
    target = targetMask(puzzle.shape);
    charges = []; debris = []; dust = []; flashes = []; phase = 'aim'; removed = 0; result = null; rockDirty = true;
    $('banner').classList.add('hidden');
    $('title').textContent = `${puzzle.daily ? `Today's puzzle #${puzzle.daily}: ` : 'Free play: '}${SHAPES[puzzle.shape][0]}`;
    renderSide(); renderInfo();
  }

  // ---------- controls ----------
  const SIZES = [[1, '🧨 Small'], [2, '💣 Medium'], [3, '💥 Large']];
  SIZES.forEach(([p, label]) => { const b = document.createElement('button'); b.textContent = label; b.dataset.p = p; b.addEventListener('click', () => { power = p; renderSide(); }); $('sizes').append(b); });
  const used = () => charges.reduce((s, c) => s + c.p, 0);
  function renderSide() {
    document.querySelectorAll('#sizes button').forEach((b) => b.classList.toggle('active', +b.dataset.p === power));
    const left = BUDGET - used();
    TX.render($('budgetText'), `Explosive left: ${left} of ${BUDGET} (small uses 1, medium 2, large 3).`);
    $('budget').textContent = '🟧'.repeat(used()) + '⬜'.repeat(left);
    $('boom').disabled = phase !== 'aim' || !charges.length;
    $('undo').disabled = phase !== 'aim' || !charges.length;
  }
  $('undo').addEventListener('click', () => { charges.pop(); renderSide(); });
  $('retry').addEventListener('click', freshRock);
  $('random').addEventListener('click', () => newPuzzle(Math.floor(Math.random() * 1e9), 0));
  $('daily').addEventListener('click', () => newPuzzle(CF.dayNumber() * 2654435761 >>> 0, CF.dayNumber()));
  let muted = false;
  $('mute').addEventListener('click', () => { muted = !muted; CF.setMuted(muted); $('mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on'; });

  const view = { ox: 0, oy: 0, cs: 1 };
  const stage = CF.stage($('cv'), () => { rockDirty = true; });
  $('cv').addEventListener('click', (e) => {
    if (phase !== 'aim') return;
    const r = $('cv').getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - view.ox) / view.cs), j = Math.floor((e.clientY - r.top - view.oy) / view.cs);
    if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return;
    const near = charges.findIndex((c) => Math.hypot(c.i - i, c.j - j) < 3);
    if (near >= 0) { charges.splice(near, 1); renderSide(); return; }
    if (!solid[idx(i, j)]) { CF.toast('Charges go inside the rock.'); return; }
    if (used() + power > BUDGET) { CF.toast('Not enough explosive left. Pick a smaller charge or remove one.'); return; }
    charges.push({ i, j, p: power });
    CF.audio(); CF.sfx.click();
    renderSide();
  });
  $('boom').addEventListener('click', () => {
    if (phase !== 'aim' || !charges.length) return;
    CF.audio();
    phase = 'blast'; blastT = 0;
    charges.forEach((c, k) => { c.at = k * 0.14; c.done = false; });
    renderSide();
  });

  // ---------- the blast ----------
  const OFFS = [];
  for (let dj = -14; dj <= 14; dj++) for (let di = -14; di <= 14; di++) { const d = Math.hypot(di, dj); if (d <= 14) OFFS.push([di, dj, d]); }
  OFFS.sort((a, b) => a[2] - b[2]);
  function solidBetween(i0, j0, i1, j1) {
    const d = Math.hypot(i1 - i0, j1 - j0), steps = Math.floor(d * 2);
    let n = 0;
    for (let s = 1; s < steps - 1; s++) { const t = s / steps, i = Math.round(i0 + (i1 - i0) * t), j = Math.round(j0 + (j1 - j0) * t); if (solid[idx(i, j)]) n++; }
    return n / 2;
  }
  function detonate(c) {
    const P = K * c.p;
    let broken = 0;
    for (const [di, dj, d] of OFFS) {
      const i = c.i + di, j = c.j + dj;
      if (i < 0 || j < 0 || i >= COLS || j >= ROWS) continue;
      const k = idx(i, j);
      if (!solid[k]) continue;
      let p = P / (d * d + 1) * Math.exp(-ATT * solidBetween(c.i, c.j, i, j));
      const open = (i > 0 && !solid[k - 1]) || (i < COLS - 1 && !solid[k + 1]) || (j > 0 && !solid[k - COLS]) || (j === 0) || (j < ROWS - 1 && !solid[k + COLS]);
      if (open) p *= FREE_FACE;
      if (p < 0.05) continue;
      damage[k] += p;
      if (damage[k] > strength[k]) {
        solid[k] = 0; broken++;
        const sp = Math.sqrt(p) * 9 + 4, ang = Math.atan2(dj, di) + (Math.random() - 0.5) * 0.6;
        if (debris.length < 2600) debris.push({ x: i + 0.5, y: j + 0.5, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 6, c: colour[k], s: 0.6 + Math.random() * 0.5, life: 3 + Math.random() * 1.5, rest: false });
      }
    }
    removed += broken;
    for (let n = 0; n < 8 + c.p * 5; n++) dust.push({ x: c.i + 0.5, y: c.j + 0.5, vx: (Math.random() - 0.5) * 14 * c.p, vy: (Math.random() - 0.7) * 12 * c.p, r: 1.5 + Math.random() * 2 * c.p, life: 1.4 + Math.random() * 1.2 });
    flashes.push({ x: c.i + 0.5, y: c.j + 0.5, p: c.p, t: 0 });
    shake = Math.max(shake, 0.25 + c.p * 0.12);
    CF.sfx.boom(c.p * 0.5);
    rockDirty = true;
  }

  function score() {
    let inter = 0, uni = 0;
    for (let k = 0; k < solid.length; k++) { const a = solid[k], b = target[k]; if (a && b) inter++; if (a || b) uni++; }
    const pct = uni ? Math.round(inter / uni * 100) : 0;
    const stars = pct >= 85 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0;
    // 12 × 7 emoji picture of the result
    let grid = '';
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 12; gx++) {
        let both = 0, extra = 0, miss = 0, none = 0;
        for (let j = Math.floor(gy * ROWS / 7); j < Math.floor((gy + 1) * ROWS / 7); j++) for (let i = Math.floor(gx * COLS / 12); i < Math.floor((gx + 1) * COLS / 12); i++) {
          const k = idx(i, j); if (solid[k] && target[k]) both++; else if (solid[k]) extra++; else if (target[k]) miss++; else none++;
        }
        const m = Math.max(both, extra, miss, none);
        grid += m === both ? '🟨' : m === extra ? '🟫' : m === miss ? '⬛' : '🟦';
      }
      grid += '\n';
    }
    const key = `quarry.best.${puzzle.daily}`;
    let best = 0;
    if (puzzle.daily) { try { best = +localStorage.getItem(key) || 0; if (pct > best) localStorage.setItem(key, String(pct)); } catch (e) { /* ignore */ } }
    result = { pct, stars, grid, best: Math.max(best, pct), charges: charges.length, power: used() };
    if (stars === 3) CF.sfx.chime();
    renderInfo();
    const b = $('banner');
    TX.render(b, pct >= 85 ? `🏆 ${pct}% match! Sculpted.` : pct >= 50 ? `${pct}% match. Not bad: try placing charges closer to the rock you want gone.` : `${pct}% match. The shape is in there somewhere… try again.`);
    b.classList.remove('hidden');
  }

  // ---------- info panel ----------
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    if (result) {
      add(TX.make('h2', 'Result'));
      const s = add(document.createElement('div')); s.className = 'score'; s.textContent = `${result.pct}%`;
      add(TX.make('p', 'match score', 'sub'));
      const st = add(document.createElement('div')); st.className = 'stars'; st.textContent = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      const ul = add(document.createElement('ul')); ul.className = 'facts';
      [['Charges used', `${result.charges} (${result.power} of ${BUDGET} explosive)`], ['Rock removed', `${removed} cells`], puzzle.daily ? ['Your best today', `${result.best}%`] : null]
        .filter(Boolean).forEach(([k, v]) => { const li = document.createElement('li'); li.append(TX.make('span', k), TX.make('span', v)); ul.append(li); });
      const text = `Curiosity Freak · Quarry ${puzzle.daily ? '#' + puzzle.daily : '(free play)'} · ${SHAPES[puzzle.shape][0]}\n${result.pct}% ${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)} · ${result.charges} charges\n${result.grid}`;
      CF.shareCard(box, text, CF.challengeUrl(puzzle.seed, result.pct));
      const ch = CF.challenge();
      if (ch.seed === puzzle.seed && ch.score != null) add(TX.make('p', result.pct > ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${ch.score}%)!` : result.pct === ch.score ? '🤝 A tie!' : `${ch.name || 'Your friend'} still leads with ${ch.score}%.`, 'lead'));
    } else {
      add(TX.make('h2', 'How blasting works'));
      add(TX.make('p', 'Gold dashes show the shape to keep. Everything outside it has to go, but the rock inside the outline must survive.', 'lead'));
    }
    const card = add(document.createElement('div')); card.className = 'card';
    card.append(TX.make('h3', 'The physics'));
    [
      'Blast pressure falls with the square of distance (the inverse-square law): a cell twice as far away gets a quarter of the push.',
      'Solid rock soaks up part of the blast, so rock behind other rock is shielded. Charges near a free face break out more rock.',
      'Strong granite needs a bigger push than weak sandstone. Damage from overlapping charges adds up, so two small charges can crack what one cannot.',
      'Broken pieces become debris that flies out and falls back under gravity.',
    ].forEach((t) => card.append(TX.make('p', t, 'sub')));
    const h = add(document.createElement('div')); h.className = 'history';
    const b = document.createElement('b'); b.textContent = '🔭 History';
    h.append(b, TX.make('span', 'Black powder was invented in China around the 9th century. In 1627 it was first recorded being used to blast rock, in a mine at Banská Štiavnica in today\'s Slovakia. Alfred Nobel patented dynamite in 1867, which made quarrying, mining and tunnel building far safer and faster.'));
  }

  // ---------- drawing ----------
  let rockCanvas = null;
  function paintRock() {
    const cs = view.cs, dpr = stage.dpr;
    if (!rockCanvas) rockCanvas = document.createElement('canvas');
    rockCanvas.width = Math.ceil(COLS * cs * dpr); rockCanvas.height = Math.ceil(ROWS * cs * dpr);
    const g = rockCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const k = idx(i, j);
      if (!solid[k]) continue;
      let [r, gg, b] = colour[k];
      if (j === 0 || !solid[k - COLS]) { r += 30; gg += 30; b += 30; }              // lit top surface
      if (j < ROWS - 1 && !solid[k + COLS]) { r -= 35; gg -= 35; b -= 35; }         // shadowed underside
      const crack = clamp(damage[k] / strength[k], 0, 1);
      if (crack > 0.35) { r -= 40 * crack; gg -= 40 * crack; b -= 40 * crack; }    // cracked but standing
      g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
      g.fillRect(i * cs, j * cs, cs + 0.6, cs + 0.6);
    }
    rockDirty = false;
  }
  const FIRE = CF.glow('255,170,70'), WHITE = CF.glow('255,250,235'), SMOKE = CF.glow('120,112,104', false);
  function draw(dt) {
    const { ctx, W, H } = stage;
    if (!W) return;
    const cs = Math.max(2, Math.min((W - 60) / COLS, (H - 90) / ROWS));
    if (cs !== view.cs) { view.cs = cs; rockDirty = true; }
    view.ox = (W - COLS * cs) / 2; view.oy = H - 30 - ROWS * cs;
    if (rockDirty) paintRock();
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake * 18, (Math.random() - 0.5) * shake * 18); shake = Math.max(0, shake - dt * 1.4); }
    // sky and ground
    ctx.clearRect(-20, -20, W + 40, H + 40);
    ctx.fillStyle = '#2b2620'; ctx.fillRect(-20, view.oy + ROWS * cs, W + 40, 60);
    ctx.drawImage(rockCanvas, view.ox, view.oy, COLS * cs, ROWS * cs);
    // target outline
    ctx.strokeStyle = 'rgba(240,211,154,0.95)'; ctx.lineWidth = Math.max(1.5, cs * 0.28); ctx.setLineDash([cs * 0.9, cs * 0.6]);
    ctx.beginPath();
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      if (!target[idx(i, j)]) continue;
      const x = view.ox + i * cs, y = view.oy + j * cs;
      if (j === 0 || !target[idx(i, j - 1)]) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
      if (j === ROWS - 1 || !target[idx(i, j + 1)]) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
      if (i === 0 || !target[idx(i - 1, j)]) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
      if (i === COLS - 1 || !target[idx(i + 1, j)]) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
    }
    ctx.stroke(); ctx.setLineDash([]);
    // charges
    if (phase === 'aim') {
      for (const c of charges) {
        const x = view.ox + (c.i + 0.5) * cs, y = view.oy + (c.j + 0.5) * cs, r = cs * (0.9 + c.p * 0.45);
        ctx.fillStyle = '#c8402e'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffe1a6'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(r * 1.1)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(c.p), x, y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.strokeStyle = 'rgba(255,200,120,0.35)'; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(x, y, Math.sqrt(K * c.p) * cs * 0.85, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // debris
    for (const d of debris) {
      const a = clamp(d.life, 0, 1);
      ctx.globalAlpha = a; ctx.fillStyle = `rgb(${d.c})`;
      const s = cs * d.s;
      ctx.fillRect(view.ox + d.x * cs - s / 2, view.oy + d.y * cs - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    // fire, flash, shock ring, smoke
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flashes) {
      const x = view.ox + f.x * cs, y = view.oy + f.y * cs, k = f.t;
      CF.blit(ctx, WHITE, x, y, cs * (8 + f.p * 6) * (0.4 + k * 2), Math.max(0, 1 - k * 2.2));
      CF.blit(ctx, FIRE, x, y, cs * (10 + f.p * 8) * (0.5 + k * 1.6), Math.max(0, 1 - k * 1.2) * 0.9);
      ctx.globalAlpha = Math.max(0, 1 - k * 1.6) * 0.8; ctx.strokeStyle = 'rgb(255,236,200)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, cs * (2 + k * 40 * (0.6 + f.p * 0.3)), 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const s of dust) CF.blit(ctx, SMOKE, view.ox + s.x * cs, view.oy + s.y * cs, cs * s.r * 3, clamp(s.life / 2.6, 0, 1) * 0.28);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function update(dt) {
    if (phase === 'blast') {
      blastT += dt;
      for (const c of charges) if (!c.done && blastT >= c.at) { c.done = true; detonate(c); }
      if (charges.every((c) => c.done) && blastT > charges[charges.length - 1].at + 2.6) { phase = 'done'; score(); renderSide(); }
    }
    for (const d of debris) {
      d.life -= dt;
      if (d.rest) continue;
      d.vy += 60 * dt; d.vx *= 1 - 0.6 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y > ROWS - 0.3) { d.y = ROWS - 0.3; d.vy *= -0.25; d.vx *= 0.6; if (Math.abs(d.vy) < 1) d.rest = true; }
      const i = Math.floor(d.x), j = Math.floor(d.y);
      if (i >= 0 && j >= 0 && i < COLS && j < ROWS && solid[idx(i, j)]) { d.vy = -Math.abs(d.vy) * 0.3; d.vx *= 0.5; d.y = j - 0.05; }
    }
    debris = debris.filter((d) => d.life > 0 && d.x > -20 && d.x < COLS + 20);
    for (const s of dust) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 1.2 * dt; s.vy = s.vy * (1 - 1.2 * dt) - 3 * dt; s.r += dt * 1.5; }
    dust = dust.filter((s) => s.life > 0);
    for (const f of flashes) f.t += dt;
    flashes = flashes.filter((f) => f.t < 1);
  }

  const chal = CF.challenge();
  if (chal.seed != null) { newPuzzle(chal.seed, 0); CF.challengeBanner($('banner'), 'Quarry', (x) => `${x}%`); }
  else newPuzzle(CF.dayNumber() * 2654435761 >>> 0, CF.dayNumber());
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    update(dt); draw(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__quarry = { place: (i, j, p) => { charges.push({ i, j, p }); renderSide(); }, boom: () => $('boom').click(), tick: (secs) => { for (let t = 0; t < secs; t += 1 / 30) update(1 / 30); }, get result() { return result; } };
})();
