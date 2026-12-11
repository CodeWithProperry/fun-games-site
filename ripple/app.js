/* Ripple (Curiosity Freak): wave-interference puzzle.
 * Each stone is a point source of circular waves, all in step. The swell at a point is the size of
 * the sum of the waves arriving there: A = |Σ e^{i k r} / √(r/λ + 1)|. Lilies need a big A, the frog a small one.
 * The world is 1.6 × 1 units; one wavelength λ = 0.12. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, clamp = CF.clamp;
  const WW = 1.6, WH = 1, LAMBDA = 0.12, K = TAU / LAMBDA, MAX_STONES = 3;
  const TERMS = [
    { key: 'interference', name: 'Interference', match: ['interference', 'interfere'], def: 'What happens when waves overlap: their heights add together. Two crests make a bigger crest; a crest and a trough cancel.' },
    { key: 'constructive', name: 'Constructive interference', match: ['constructive', 'add up', 'adds'], def: 'Waves arriving in step (crest with crest) add up into a bigger wave.' },
    { key: 'destructive', name: 'Destructive interference', match: ['destructive', 'cancel', 'cancels', 'cancel out'], def: 'Waves arriving out of step (crest with trough) cancel out, leaving calm water.' },
    { key: 'wavelength', name: 'Wavelength', match: ['wavelengths', 'wavelength'], def: 'The distance from one crest to the next. Here it is shown by the spacing of the rings.' },
    { key: 'crest', name: 'Crest and trough', match: ['crests', 'crest', 'trough', 'troughs'], def: 'The highest and lowest points of a wave.' },
    { key: 'swell', name: 'Amplitude', match: ['swells', 'swell', 'amplitude', 'rock'], def: 'How big the up-and-down movement is at a spot. Lily pads need a big amplitude, the frog a tiny one.' },
    { key: 'ripple', name: 'Ripple', match: ['ripples', 'ripple'], def: 'A small wave spreading out in circles from where something touched the water.' },
  ];
  const TX = CF.terms(TERMS);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const roundRect = (ctx, x, y, w, h, r) => {
    if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
    const k = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
  };

  const amp = (stones, x, y) => {
    let re = 0, im = 0;
    for (const s of stones) { const r = Math.hypot(x - s.x, y - s.y), a = 1 / Math.sqrt(r / LAMBDA + 1); re += Math.cos(K * r) * a; im += Math.sin(K * r) * a; }
    return Math.hypot(re, im);
  };

  function makePond(seed) {
    const r = CF.rng(seed);
    for (let tries = 0; tries < 200; tries++) {
      const n = r() < 0.5 ? 2 : 3;
      const hidden = Array.from({ length: n }, () => ({ x: 0.15 + r() * (WW - 0.3), y: 0.15 + r() * (WH - 0.3) }));
      if (hidden.some((a, i) => hidden.some((b, j) => i < j && Math.hypot(a.x - b.x, a.y - b.y) < 0.25))) continue;
      // sample the field, find strong and calm spots away from the stones and the edges
      const pts = [];
      for (let k = 0; k < 900; k++) {
        const x = 0.1 + r() * (WW - 0.2), y = 0.1 + r() * (WH - 0.2);
        if (hidden.some((s) => Math.hypot(x - s.x, y - s.y) < 0.18)) continue;
        pts.push({ x, y, a: amp(hidden, x, y) });
      }
      pts.sort((p, q) => q.a - p.a);
      const lilies = [];
      for (const p of pts) { if (lilies.length === 3) break; if (lilies.every((l) => Math.hypot(l.x - p.x, l.y - p.y) > 0.3)) lilies.push(p); }
      const calm = pts.slice().reverse().find((p) => lilies.every((l) => Math.hypot(l.x - p.x, l.y - p.y) > 0.22));
      if (lilies.length < 3 || !calm) continue;
      const hi = Math.min(...lilies.map((l) => l.a));
      if (hi < 0.75 || calm.a > 0.12) continue;
      return { lilies: lilies.map((l) => ({ x: l.x, y: l.y, need: l.a * 0.85 })), frog: { x: calm.x, y: calm.y, limit: Math.max(0.16, calm.a + 0.1) }, hidden };
    }
    return null;
  }

  // ---------- state ----------
  const ch = CF.challenge(), day = CF.dayNumber();
  let seed, daily, pond, stones = [], started = false, solved = false, t0 = 0, finalTime = 0, drag = null, downAt = null;
  function load(s, d) {
    seed = s; daily = d;
    pond = makePond(seed);
    if (!pond) { seed += 1; pond = makePond(seed); }
    stones = []; started = false; solved = false; drag = null; downAt = null;
    renderInfo();
    $('banner').classList.add('hidden');
    if (ch.seed === seed) CF.challengeBanner($('banner'), 'Ripple', (x) => fmt(x));
  }
  const status = () => {
    const lil = pond.lilies.map((l) => ({ l, a: amp(stones, l.x, l.y) }));
    const fa = amp(stones, pond.frog.x, pond.frog.y);
    return { lil, fa, lilOk: lil.map((o) => o.a >= o.l.need), frogOk: fa <= pond.frog.limit };
  };
  function check() {
    if (solved || !stones.length) return;
    const s = status();
    if (s.lilOk.every(Boolean) && s.frogOk) { solved = true; finalTime = Math.round((performance.now() - t0) / 1000); CF.sfx.chime(); renderInfo(); }
  }

  // ---------- input ----------
  const stage = CF.stage($('cv'));
  const view = { ox: 0, oy: 0, s: 1 };
  const toWorld = (e) => { const r = $('cv').getBoundingClientRect(); return [(e.clientX - r.left - view.ox) / view.s, (e.clientY - r.top - view.oy) / view.s]; };
  $('cv').addEventListener('pointerdown', (e) => {
    if (solved) return;
    const [x, y] = toWorld(e);
    const k = stones.findIndex((s) => Math.hypot(s.x - x, s.y - y) < 0.045);
    downAt = { x, y, k, moved: false };
    if (k >= 0) { drag = k; $('cv').setPointerCapture(e.pointerId); }
  });
  $('cv').addEventListener('pointermove', (e) => {
    if (drag == null || !stones[drag] || !downAt) return;
    const [x, y] = toWorld(e);
    stones[drag].x = clamp(x, 0.02, WW - 0.02); stones[drag].y = clamp(y, 0.02, WH - 0.02);
    downAt.moved = true;
    check();
  });
  $('cv').addEventListener('pointercancel', () => { drag = null; downAt = null; });
  $('cv').addEventListener('pointerup', (e) => {
    if (solved || !downAt) { drag = null; downAt = null; return; }
    const [x, y] = toWorld(e);
    if (!started) { started = true; t0 = performance.now(); }
    CF.audio();
    if (drag != null) { if (!downAt.moved && stones[drag]) { stones.splice(drag, 1); CF.sfx.pop(); } drag = null; }
    else if (x > 0 && y > 0 && x < WW && y < WH) {
      if (stones.length >= MAX_STONES) CF.toast('Three stones at most. Drag one, or tap it to take it out.');
      else { stones.push({ x, y, born: performance.now() }); CF.sfx.pop(); }
    }
    downAt = null;
    check(); renderInfo();
  });

  // ---------- drawing ----------
  const RES = 4; // pixels per field sample
  let img = null, field = null;
  const LILY = CF.glow('120,230,140'), FROG = CF.glow('255,120,90');
  function draw(now) {
    const { ctx, W, H } = stage;
    if (!W || !pond) return;
    view.s = Math.min((W - 40) / WW, (H - 40) / WH); view.ox = (W - WW * view.s) / 2; view.oy = (H - WH * view.s) / 2;
    const pw = Math.ceil(WW * view.s / RES), ph = Math.ceil(WH * view.s / RES);
    if (!field || field.width !== pw || field.height !== ph) { field = document.createElement('canvas'); field.width = pw; field.height = ph; img = field.getContext('2d').createImageData(pw, ph); }
    const t = now / 1000, w = 2.6;
    const d = img.data;
    for (let j = 0; j < ph; j++) {
      const y = (j + 0.5) * RES / view.s;
      for (let i = 0; i < pw; i++) {
        const x = (i + 0.5) * RES / view.s;
        let h = 0;
        for (const s of stones) { const r = Math.hypot(x - s.x, y - s.y); h += Math.cos(K * r - w * t * TAU / 2.6) / Math.sqrt(r / LAMBDA + 1); }
        const v = clamp(h * 0.55, -1, 1);
        const k = (j * pw + i) * 4;
        d[k] = 20 + 50 * Math.max(0, v) + 10 * (1 + v); d[k + 1] = 60 + 90 * Math.max(0, v) + 30 * (1 + v); d[k + 2] = 110 + 110 * Math.max(0, v) + 30 * (1 + v); d[k + 3] = 255;
      }
    }
    field.getContext('2d').putImageData(img, 0, 0);
    ctx.fillStyle = '#050a16'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.imageSmoothingEnabled = true;
    const rr = 26;
    ctx.beginPath(); roundRect(ctx, view.ox, view.oy, WW * view.s, WH * view.s, rr); ctx.clip();
    ctx.drawImage(field, view.ox, view.oy, WW * view.s, WH * view.s);
    ctx.restore();
    ctx.strokeStyle = 'rgba(217,178,111,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); roundRect(ctx, view.ox, view.oy, WW * view.s, WH * view.s, rr); ctx.stroke();
    const X = (x) => view.ox + x * view.s, Y = (y) => view.oy + y * view.s;
    const st = status();
    // lily pads and the frog
    const pad = (x, y, ok, col, label) => {
      const r = 0.045 * view.s;
      ctx.globalCompositeOperation = 'lighter';
      if (ok) CF.blit(ctx, col === 'lily' ? LILY : FROG, X(x), Y(y), r * 5, 0.6 + 0.3 * Math.sin(now / 200));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = col === 'lily' ? '#3f9a52' : '#2f7a46';
      ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0.35, TAU - 0.35); ctx.lineTo(X(x), Y(y)); ctx.closePath(); ctx.fill();
      ctx.font = `${Math.round(r * 1.2)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, X(x), Y(y) + 1);
    };
    pond.lilies.forEach((l, i) => pad(l.x, l.y, st.lilOk[i], 'lily', st.lilOk[i] ? '🪷' : '🌱'));
    pad(pond.frog.x, pond.frog.y, !st.frogOk, 'frog', st.frogOk ? '😴' : '🐸');
    // stones
    for (const s of stones) {
      const r = 0.022 * view.s;
      const g = ctx.createRadialGradient(X(s.x) - r * 0.3, Y(s.y) - r * 0.3, r * 0.1, X(s.x), Y(s.y), r);
      g.addColorStop(0, '#e8e2d6'); g.addColorStop(1, '#5c574f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), r, 0, TAU); ctx.fill();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (!stones.length) { ctx.fillStyle = 'rgba(243,241,234,0.75)'; ctx.font = '600 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Tap the pond to drop a stone', W / 2, H / 2); ctx.textAlign = 'left'; }
  }

  // ---------- info ----------
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    if (solved) {
      add(TX.make('h2', '🪷 The lilies dance, the frog sleeps'));
      const c = add(document.createElement('div')); c.className = 'clock'; c.textContent = fmt(finalTime);
      add(TX.make('p', `with ${stones.length} stone${stones.length > 1 ? 's' : ''}.${stones.length < pond.hidden.length ? ' Fewer than our own solution: impressive!' : ''}`, 'lead'));
      const b = daily ? CF.best(`ripple.${daily}`, finalTime, false) : { best: finalTime, isNew: false };
      if (daily) add(TX.make('p', b.isNew ? '⭐ Your fastest today.' : `Your fastest today: ${fmt(b.best)}`, 'sub'));
      if (ch.seed === seed && ch.score != null) add(TX.make('p', finalTime < ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${fmt(ch.score)})!` : `${ch.name || 'Your friend'} was faster (${fmt(ch.score)}).`, 'lead'));
      CF.shareCard(box, `🌊 Ripple ${daily ? '#' + daily : ''}: 🪷🪷🪷 🐸💤 in ${fmt(finalTime)} with ${stones.length} stone${stones.length > 1 ? 's' : ''}\nWave physics puzzle. Can you calm the frog faster?`, CF.challengeUrl(seed, finalTime));
      const row = add(document.createElement('div')); row.className = 'row';
      const again = document.createElement('button'); again.textContent = '🎲 Another pond'; again.addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0)); row.append(again);
      return;
    }
    add(TX.make('h2', 'Time'));
    const c = add(document.createElement('div')); c.className = 'clock'; c.id = 'clock'; c.textContent = '0:00';
    add(TX.make('p', 'The clock starts with your first stone.', 'sub'));
    if (pond) {
      const s = status();
      const ul = add(document.createElement('ul')); ul.className = 'facts'; ul.id = 'meters';
      fillMeters(ul, s);
    }
    const h = add(document.createElement('div')); h.className = 'history';
    const hb = document.createElement('b'); hb.textContent = '🔭 History';
    h.append(hb, TX.make('span', 'In 1801 Thomas Young shone light through two narrow slits and saw stripes of bright and dark: interference, just like these ripples. It proved light travels as a wave. Noise-cancelling headphones use destructive interference to make calm out of sound.'));
  }
  function fillMeters(ul, s) {
    ul.textContent = '';
    s.lil.forEach((o, i) => { const li = document.createElement('li'); li.append(TX.make('span', `Lily ${i + 1} swell`), TX.make('span', `${Math.round(clamp(o.a / o.l.need, 0, 1.5) * 100)}% ${s.lilOk[i] ? '✅' : ''}`)); ul.append(li); });
    const li = document.createElement('li'); li.append(TX.make('span', 'Frog\'s pad'), TX.make('span', s.frogOk ? 'calm ✅' : `rocking (${Math.round(s.fa / pond.frog.limit * 100)}% of the limit)`)); ul.append(li);
  }

  $('today').addEventListener('click', () => load(day * 2654435761 >>> 0, day));
  $('practice').addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0));
  if (ch.seed != null) load(ch.seed, 0); else load(day * 2654435761 >>> 0, day);
  let lastInfo = 0;
  function frame(now) {
    draw(now);
    const el = $('clock'); if (el && started && !solved) el.textContent = fmt((now - t0) / 1000);
    if (now - lastInfo > 150 && !solved && $('meters')) { fillMeters($('meters'), status()); lastInfo = now; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__ripple = { get pond() { return pond; }, place: (pts) => { stones = pts.map((p) => ({ x: p.x, y: p.y })); started = true; t0 = performance.now(); check(); renderInfo(); }, get solved() { return solved; } };
})();
