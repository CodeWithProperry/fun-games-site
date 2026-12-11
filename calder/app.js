/* Calder (Curiosity Freak): hang five shapes with hidden weights on a two-level mobile so it balances.
 * Torque = weight × distance. The small mobile hangs from hook +3 of the big beam, so its total
 * weight acts there. A beam's tilt shows the leftover torque. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, clamp = CF.clamp;
  const TERMS = [
    { key: 'torque', name: 'Torque', match: ['torques', 'torque', 'turning effects', 'turning effect'], def: 'How strongly a force turns something around a pivot: weight × distance from the pivot. Twice the distance gives twice the turning effect, so a light shape far out can balance a heavy one close in.' },
    { key: 'pivot', name: 'Pivot', match: ['pivot'], def: 'The point a beam turns around, here where its string is tied.' },
    { key: 'balance', name: 'Balance', match: ['balance', 'balances', 'balanced'], def: 'When the turning effects on the left and right are equal, the beam hangs level.' },
    { key: 'lever', name: 'Law of the lever', match: ['lever'], def: 'Archimedes worked it out around 250 BC: weights balance when weight × distance is the same on both sides. He reportedly said "give me a place to stand, and I will move the Earth".' },
    { key: 'weight', name: 'Weight', match: ['weight', 'weights', 'heavy', 'light'], def: 'How hard gravity pulls on something. Here each shape weighs a whole number of units, from 1 to 6.' },
    { key: 'mobile', name: 'Mobile', match: ['mobile', 'mobiles'], def: 'A hanging sculpture of balanced beams, invented by the American artist Alexander Calder in the early 1930s.' },
  ];
  const TX = CF.terms(TERMS);
  const TOP = [-4, -3, -2, -1, 1, 2, 4];   // hook +3 holds the small mobile
  const SUB = [-2, -1, 1, 2];
  const SUB_AT = 3;
  const COLS = ['#d9b26f', '#3fc1c9', '#f27059', '#8fe0b0', '#b48cff'];
  const SHAPES = ['circle', 'square', 'triangle', 'hexagon', 'star'];
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ---------- puzzle ----------
  const HOOKS = [...TOP.map((x) => ({ beam: 0, x })), ...SUB.map((x) => ({ beam: 1, x }))];
  function balanced(weights, place) { // place[i] = hook index for item i
    let top = 0, sub = 0, subW = 0;
    weights.forEach((w, i) => { const h = HOOKS[place[i]]; if (h.beam === 0) top += w * h.x; else { sub += w * h.x; subW += w; } });
    return sub === 0 && top + subW * SUB_AT === 0;
  }
  function solutions(weights, limit) {
    let n = 0;
    const used = new Array(HOOKS.length).fill(false), place = [];
    (function rec(i) {
      if (n >= limit) return;
      if (i === weights.length) { if (balanced(weights, place)) n++; return; }
      for (let h = 0; h < HOOKS.length; h++) { if (used[h]) continue; used[h] = true; place[i] = h; rec(i + 1); used[h] = false; }
    })(0);
    return n;
  }
  function makePuzzle(seed) {
    const r = CF.rng(seed);
    for (let tries = 0; tries < 400; tries++) {
      const w = [0, 0, 0, 0, 0].map(() => 1 + Math.floor(r() * 6));
      if (new Set(w).size < 4) continue; // mostly different weights
      const n = solutions(w, 60);
      if (n >= 1 && n <= 40) return { weights: w, count: n };
    }
    return { weights: [1, 2, 3, 4, 6], count: solutions([1, 2, 3, 4, 6], 60) };
  }

  // ---------- state ----------
  const ch = CF.challenge(), day = CF.dayNumber();
  let seed, daily, P, place, sel = null, moves = 0, t0 = 0, started = false, solved = false, finalTime = 0;
  const ang = [0, 0], vel = [0, 0];
  function load(s, d) {
    seed = s; daily = d; P = makePuzzle(seed);
    place = new Array(5).fill(-1); sel = null; moves = 0; started = false; solved = false;
    renderInfo();
    $('banner').classList.add('hidden');
    if (ch.seed === seed) CF.challengeBanner($('banner'), 'Calder', (x) => fmt(x));
  }
  const torques = () => {
    let top = 0, sub = 0, subW = 0;
    P.weights.forEach((w, i) => { if (place[i] < 0) return; const h = HOOKS[place[i]]; if (h.beam === 0) top += w * h.x; else { sub += w * h.x; subW += w; } });
    return { top: top + subW * SUB_AT, sub, subW };
  };
  const allHung = () => place.every((p) => p >= 0);
  function act(itemOrHook) {
    if (solved) return;
    if (!started) { started = true; t0 = performance.now(); }
    CF.audio();
    if (itemOrHook.item != null) {
      const i = itemOrHook.item;
      if (place[i] >= 0) { place[i] = -1; moves++; sel = null; CF.sfx.click(); }
      else sel = sel === i ? null : i;
    } else if (sel != null) {
      const h = itemOrHook.hook;
      const occupant = place.indexOf(h);
      if (occupant >= 0) place[occupant] = -1;
      place[sel] = h; moves++; sel = null; CF.sfx.click();
    }
    if (allHung()) { const t = torques(); if (t.top === 0 && t.sub === 0) win(); }
    renderInfo();
  }
  function win() {
    solved = true; finalTime = Math.round((performance.now() - t0) / 1000);
    CF.sfx.chime();
  }

  // ---------- drawing ----------
  const stage = CF.stage($('cv'));
  let hit = [];
  function shapePath(ctx, kind, x, y, r) {
    ctx.beginPath();
    if (kind === 'circle') ctx.arc(x, y, r, 0, TAU);
    else if (kind === 'square') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else {
      const n = kind === 'triangle' ? 3 : kind === 'hexagon' ? 6 : 10;
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + k * TAU / n, rr = kind === 'star' && k % 2 ? r * 0.5 : r * (kind === 'triangle' ? 1.15 : 1.05); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath();
    }
  }
  function drawItem(ctx, i, x, y, r, glow) {
    ctx.save();
    if (glow) { ctx.shadowColor = '#f0d39a'; ctx.shadowBlur = 24; }
    shapePath(ctx, SHAPES[i], x, y, r);
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, COLS[i]); g.addColorStop(1, '#1a1a1a');
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0b1426'; ctx.font = `800 ${Math.round(r * 0.7)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(solved ? String(P.weights[i]) : '?', x, y + 1);
  }
  function draw(dt) {
    const { ctx, W, H } = stage;
    if (!W || !P) return;
    ctx.clearRect(0, 0, W, H);
    const t = torques();
    // beams swing towards the tilt their torque demands, like a damped pendulum
    const target = [-clamp(t.top / 30, -1, 1) * 0.32, -clamp(t.sub / 14, -1, 1) * 0.32]; // up to about 18°, proportional to the imbalance
    for (let b = 0; b < 2; b++) { vel[b] += ((target[b] - ang[b]) * 18 - vel[b] * 4.5) * dt; ang[b] += vel[b] * dt; }
    const unit = Math.min(W / 11.5, H / 7.5);
    const px = W / 2, py = H * 0.24, rItem = unit * 0.36;
    hit = [];
    ctx.strokeStyle = 'rgba(243,241,234,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, py); ctx.stroke();
    const beam = (cx, cy, a, half, hooks, beamIdx) => {
      const c = Math.cos(a), s = Math.sin(a);
      ctx.save();
      ctx.lineCap = 'round'; ctx.strokeStyle = '#c9cfdc'; ctx.lineWidth = unit * 0.12;
      ctx.beginPath(); ctx.moveTo(cx - c * half * unit, cy - s * half * unit); ctx.lineTo(cx + c * half * unit, cy + s * half * unit); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#f0d39a'; ctx.beginPath(); ctx.arc(cx, cy, unit * 0.1, 0, TAU); ctx.fill();
      const pts = {};
      for (const x of hooks) {
        const hx = cx + c * x * unit, hy = cy + s * x * unit;
        pts[x] = [hx, hy];
        const hookIdx = HOOKS.findIndex((h) => h.beam === beamIdx && h.x === x);
        if (hookIdx < 0) continue;
        const occupant = place.indexOf(hookIdx);
        const ly = hy + unit * 0.9;
        ctx.strokeStyle = 'rgba(243,241,234,0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, occupant >= 0 ? ly - rItem : hy + unit * 0.35); ctx.stroke();
        if (occupant >= 0) { drawItem(ctx, occupant, hx, ly, rItem, false); hit.push({ x: hx, y: ly, r: Math.max(rItem * 1.2, 22), item: occupant }); }
        else {
          ctx.strokeStyle = sel != null ? '#f0d39a' : 'rgba(240,211,154,0.5)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(hx, hy + unit * 0.45, unit * 0.12, 0, Math.PI); ctx.stroke();
          hit.push({ x: hx, y: hy + unit * 0.5, r: Math.max(unit * 0.45, 22), hook: hookIdx });
        }
        ctx.fillStyle = 'rgba(179,189,208,0.8)'; ctx.font = `600 ${Math.round(unit * 0.2)}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText(String(x > 0 ? '+' + x : x), hx, hy - unit * 0.18);
      }
      return pts;
    };
    const topPts = beam(px, py, ang[0], 4.4, [...TOP, SUB_AT], 0);
    // small mobile hangs from +3
    const [sx, sy] = topPts[SUB_AT];
    const subY = sy + unit * 1.5;
    ctx.strokeStyle = 'rgba(243,241,234,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, subY); ctx.stroke();
    beam(sx, subY, ang[1], 2.4, SUB, 1);
    // tray of shapes not yet hung
    const trayY = H - unit * 0.9;
    ctx.fillStyle = 'rgba(243,241,234,0.05)'; ctx.fillRect(0, trayY - unit * 0.8, W, unit * 1.6);
    const free = [0, 1, 2, 3, 4].filter((i) => place[i] < 0);
    free.forEach((i, k) => {
      const x = W / 2 + (k - (free.length - 1) / 2) * unit * 1.2;
      drawItem(ctx, i, x, trayY, rItem, sel === i);
      hit.push({ x, y: trayY, r: Math.max(rItem * 1.2, 22), item: i });
    });
    if (!free.length && !solved) { ctx.fillStyle = 'rgba(240,211,154,0.85)'; ctx.font = `600 ${Math.round(unit * 0.26)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('All hung… is it level?', W / 2, trayY + 6); }
    if (solved) { ctx.fillStyle = '#35c495'; ctx.font = `800 ${Math.round(unit * 0.4)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('⚖️ Perfectly balanced!', W / 2, trayY + 8); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  $('cv').addEventListener('click', (e) => {
    const r = $('cv').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const h = hit.find((o) => Math.hypot(o.x - x, o.y - y) < o.r);
    if (h) act(h);
  });

  // ---------- info ----------
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    if (solved) {
      add(TX.make('h2', '⚖️ Balanced!'));
      const c = add(document.createElement('div')); c.className = 'clock'; c.textContent = fmt(finalTime);
      add(TX.make('p', `in ${moves} moves (the fewest possible is 5). Weights: ${P.weights.map((w, i) => `${SHAPES[i]} ${w}`).join(', ')}.`, 'lead'));
      const b = daily ? CF.best(`calder.${daily}`, finalTime, false) : { best: finalTime, isNew: false };
      if (daily) add(TX.make('p', b.isNew ? '⭐ Your fastest today.' : `Your fastest today: ${fmt(b.best)}`, 'sub'));
      if (ch.seed === seed && ch.score != null) add(TX.make('p', finalTime < ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${fmt(ch.score)})!` : `${ch.name || 'Your friend'} was faster (${fmt(ch.score)}).`, 'lead'));
      CF.shareCard(box, `⚖️ Calder ${daily ? '#' + daily : ''} balanced in ${fmt(finalTime)} · ${moves} moves${moves === 5 ? ' (perfect!)' : ''}\nFive hidden weights, one tilt. Can you do it faster?`, CF.challengeUrl(seed, finalTime));
      const row = add(document.createElement('div')); row.className = 'row';
      const again = document.createElement('button'); again.textContent = '🎲 Another mobile'; again.addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0)); row.append(again);
      return;
    }
    add(TX.make('h2', 'Time'));
    const c = add(document.createElement('div')); c.className = 'clock'; c.id = 'clock'; c.textContent = '0:00';
    add(TX.make('p', `Moves: ${moves}. The clock starts with your first move.`, 'sub'));
    const t = torques();
    const ul = add(document.createElement('ul')); ul.className = 'facts';
    [['Big beam', t.top === 0 ? 'level' : t.top > 0 ? 'tips right' : 'tips left'], ['Small beam', t.sub === 0 ? 'level' : t.sub > 0 ? 'tips right' : 'tips left'], ['Shapes still to hang', String(place.filter((p) => p < 0).length)]]
      .forEach(([k, v]) => { const li = document.createElement('li'); li.append(TX.make('span', k), TX.make('span', v)); ul.append(li); });
    add(TX.make('p', `This mobile has ${P.count} balanced arrangement${P.count > 1 ? 's' : ''} (mirror images count separately). Find any one.`, 'sub'));
    const h = add(document.createElement('div')); h.className = 'history';
    const hb = document.createElement('b'); hb.textContent = '🔭 History';
    h.append(hb, TX.make('span', 'Archimedes stated the law of the lever around 250 BC. Alexander Calder turned it into art: his hanging mobiles, first shown in Paris in 1932, were named by his friend Marcel Duchamp.'));
  }

  $('today').addEventListener('click', () => load(day * 2654435761 >>> 0, day));
  $('practice').addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0));
  if (ch.seed != null) load(ch.seed, 0); else load(day * 2654435761 >>> 0, day);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    draw(dt);
    const el = $('clock'); if (el && started && !solved) el.textContent = fmt((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__calder = { get P() { return P; }, hang: (i, h) => { sel = i; act({ hook: h }); }, solutions, HOOKS };
})();
