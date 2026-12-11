/* Firework Forge (Curiosity Freak): design shells, launch them over a night city, and learn why
 * each metal glows its own colour. Stars move with gravity and air drag; the boom arrives late
 * because sound travels at about 343 m/s while light is effectively instant. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2, clamp = CF.clamp;
  const G = 9.8, SOUND = 343, RISE = 2.6; // RISE: gravity plus air drag on the climbing shell, so a 200 m climb takes about 4 s as for real shells

  const TERMS = [
    { key: 'salt', name: 'Metal salt', match: ['metal salts', 'metal salt', 'salts', 'salt'], def: 'A compound of a metal with other elements, like strontium carbonate or copper chloride. In a hot flame the metal atoms (or small molecules containing them) glow with their own colours.' },
    { key: 'excited', name: 'Excited electron', match: ['excited', 'jump up', 'energy level', 'energy levels'], def: 'Heat gives an electron extra energy, so it jumps to a higher energy level. When it falls back, it gives the energy out as light. The size of the jump sets the colour.' },
    { key: 'emission', name: 'Emission spectrum', match: ['emission spectrum', 'spectrum', 'spectral lines', 'spectral line'], def: 'The set of colours an element gives off when heated. Each element has its own pattern, like a barcode, which is how astronomers know what stars are made of.' },
    { key: 'wavelength', name: 'Wavelength', match: ['wavelength', 'nm', 'nanometres'], def: 'The distance between two crests of a light wave. Violet light is about 400 nm, red about 700 nm. A nanometre (nm) is a millionth of a millimetre.' },
    { key: 'incandescence', name: 'Incandescence', match: ['incandescence', 'white-hot', 'glowing hot'], def: 'Light from something simply being very hot, like a light-bulb filament or a sparkler. It gives a mix of all colours, so it looks white, gold or orange depending on temperature.' },
    { key: 'strontium', name: 'Strontium', match: ['strontium'], def: 'A soft metal (element 38). Its compounds give fireworks their deep red.' },
    { key: 'barium', name: 'Barium', match: ['barium'], def: 'A metal (element 56) whose compounds glow green in a flame.' },
    { key: 'copper', name: 'Copper', match: ['copper'], def: 'A metal (element 29). Copper chloride glows blue, the hardest firework colour: if it gets too hot, the molecule breaks apart and the blue washes out.' },
    { key: 'sodium', name: 'Sodium', match: ['sodium'], def: 'A metal (element 11) that glows a strong yellow at 589 nm, the colour of old orange-yellow street lights. Even a trace of sodium can swamp other colours.' },
    { key: 'calcium', name: 'Calcium', match: ['calcium'], def: 'A metal (element 20) whose compounds glow orange.' },
    { key: 'magnesium', name: 'Magnesium and aluminium', match: ['magnesium', 'aluminium'], def: 'Metals that burn extremely hot and bright, giving brilliant white light and sparks.' },
    { key: 'titanium', name: 'Titanium', match: ['titanium'], def: 'A strong metal (element 22). Its burning flakes make bright silver-white sparks.' },
    { key: 'charcoal', name: 'Charcoal and iron', match: ['charcoal', 'iron'], def: 'Tiny bits of burning charcoal or iron glow orange-gold as they fall, which makes the long gold trails of willow fireworks.' },
    { key: 'star', name: 'Star (firework)', match: ['stars', 'star'], def: 'In fireworks, a "star" is a small pellet of fuel, oxidiser and colourant that burns as it flies, making one glowing dot or trail.' },
    { key: 'oxidiser', name: 'Oxidiser', match: ['oxidiser', 'oxygen'], def: 'A chemical that supplies oxygen, so the fuel inside a star can burn fast even though it is packed tight, without needing air.' },
    { key: 'shell', name: 'Shell', match: ['shell', 'shells'], def: 'The ball launched from a tube. A lift charge throws it up, a time fuse burns while it climbs, and a burst charge then scatters the stars in a pattern.' },
    { key: 'drag', name: 'Air drag', match: ['drag', 'air resistance'], def: 'Air pushing back on anything moving through it. It slows the stars quickly, which is why a burst spreads fast and then hangs and falls.' },
    { key: 'gravity', name: 'Gravity', match: ['gravity'], def: 'Pulls every star down at 9.8 m/s every second, curving their paths into drooping arcs.' },
    { key: 'sound-speed', name: 'Speed of sound', match: ['speed of sound', '343 m/s', 'sound travels'], def: 'About 343 metres per second in air at 20 °C. Light is about a million times faster, so you see the burst first and hear the boom later.' },
    { key: 'light-speed', name: 'Speed of light', match: ['speed of light'], def: 'About 300,000 km per second: from a firework to your eyes, effectively instant.' },
  ];
  const TX = CF.terms(TERMS);

  // colour chemistry
  const SALTS = [
    { key: 'sr', name: 'Strontium', colour: 'red', rgb: '255,52,40', band: [600, 680], text: 'Strontium compounds glow red. The light comes mainly from small strontium molecules in the flame, in bands around 600-680 nm.' },
    { key: 'ca', name: 'Calcium', colour: 'orange', rgb: '255,140,30', band: [595, 625], text: 'Calcium compounds give orange, mostly around 600-620 nm.' },
    { key: 'na', name: 'Sodium', colour: 'yellow', rgb: '255,212,60', line: 589, text: 'Sodium gives one sharp, intense yellow line at 589 nm. Even a trace of sodium can swamp other colours.' },
    { key: 'ba', name: 'Barium', colour: 'green', rgb: '92,255,110', band: [505, 535], text: 'Barium compounds glow green, in bands around 505-535 nm.' },
    { key: 'cu', name: 'Copper', colour: 'blue', rgb: '70,120,255', band: [420, 460], text: 'Copper chloride glows blue around 420-460 nm. Blue is the hardest firework colour: too hot and the copper chloride breaks apart, losing the blue.' },
    { key: 'srcu', name: 'Strontium + copper', colour: 'purple', rgb: '185,95,255', band: [420, 460], band2: [600, 680], text: 'Purple is a mix: strontium red plus copper blue together.' },
    { key: 'mg', name: 'Magnesium', colour: 'white', rgb: '255,255,255', white: true, text: 'Magnesium and aluminium burn so hot that the glowing particles give out every colour at once: white-hot incandescence.' },
    { key: 'fe', name: 'Charcoal & iron', colour: 'gold', rgb: '255,190,100', warm: true, text: 'Gold trails are glowing hot sparks of charcoal and iron: incandescence, cooler than white, so it looks orange-gold.' },
    { key: 'ti', name: 'Titanium', colour: 'silver', rgb: '228,236,255', white: true, text: 'Titanium flakes burn into bright silver-white sparks.' },
  ];
  const PATTERNS = [
    ['peony', 'Peony', 'A ball of coloured stars, the classic firework.'],
    ['chrys', 'Chrysanthemum', 'Like a peony, but each star leaves a long sparkling trail.'],
    ['willow', 'Willow', 'Slow, long-burning stars that droop like the branches of a willow tree.'],
    ['ring', 'Ring', 'Stars packed in a flat circle, so you see a ring (an ellipse if it is tilted).'],
    ['palm', 'Palm', 'A few big, bright comets that shoot out and curve down like palm leaves.'],
    ['crossette', 'Crossette', 'Comets that each split into four smaller stars halfway out.'],
    ['glitter', 'Glitter', 'Stars that flicker and crackle as they burn.'],
  ];
  const SIZES = { 1: { label: 'small', n: 70, v: 42 }, 2: { label: 'medium', n: 120, v: 60 }, 3: { label: 'large', n: 190, v: 78 } };

  // ---------- builder ----------
  const design = { pattern: 'peony', salts: ['sr'], size: 2, height: 180 };
  let dist = 600;
  PATTERNS.forEach(([k, label]) => { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.addEventListener('click', () => { design.pattern = k; syncBuilder(); }); $('patterns').append(b); });
  SALTS.forEach((s) => {
    const b = document.createElement('button'); b.dataset.k = s.key;
    const i = document.createElement('i'); i.style.setProperty('--c', `rgb(${s.rgb})`);
    b.append(i, `${s.name} (${s.colour})`);
    b.addEventListener('click', () => {
      const at = design.salts.indexOf(s.key);
      if (at >= 0) { if (design.salts.length > 1) design.salts.splice(at, 1); }
      else { design.salts.push(s.key); if (design.salts.length > 2) design.salts.shift(); }
      syncBuilder();
    });
    $('salts').append(b);
  });
  const saltBy = (k) => SALTS.find((s) => s.key === k);
  function syncBuilder() {
    document.querySelectorAll('#patterns button').forEach((b) => b.classList.toggle('active', b.dataset.k === design.pattern));
    document.querySelectorAll('#salts button').forEach((b) => { const on = design.salts.includes(b.dataset.k); b.classList.toggle('active', on); });
    $('sizeOut').textContent = SIZES[design.size].label;
    $('heightOut').textContent = `${design.height} m`;
    $('distOut').textContent = `${dist} m · boom arrives ${(Math.hypot(dist, design.height) / SOUND).toFixed(1)} s after the flash`;
    renderInfo();
  }
  $('size').addEventListener('input', () => { design.size = +$('size').value; syncBuilder(); });
  $('height').addEventListener('input', () => { design.height = +$('height').value; syncBuilder(); });
  $('dist').addEventListener('input', () => { dist = +$('dist').value; syncBuilder(); });
  let muted = false;
  $('mute').addEventListener('click', () => { muted = !muted; CF.setMuted(muted); $('mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on'; });

  const show = [];
  const describe = (d) => `${SIZES[d.size].label} ${d.salts.map((k) => saltBy(k).colour).join(' + ')} ${PATTERNS.find((p) => p[0] === d.pattern)[1].toLowerCase()}`;
  function renderQueue() {
    const q = $('queue'); q.textContent = '';
    if (!show.length) { const s = document.createElement('span'); s.textContent = 'empty'; s.style.opacity = 0.6; q.append(s); }
    show.forEach((d, i) => { const s = document.createElement('span'); s.textContent = `${i + 1}. ${describe(d)}`; q.append(s); });
  }
  $('launch').addEventListener('click', () => { CF.audio(); launch(Object.assign({}, design, { salts: design.salts.slice() })); lastLaunched = Object.assign({}, design, { salts: design.salts.slice() }); if (mystery) $('check').disabled = false; });
  $('addShow').addEventListener('click', () => { if (show.length >= 10) { CF.toast('A show holds 10 shells.'); return; } show.push(Object.assign({}, design, { salts: design.salts.slice() })); renderQueue(); });
  $('clearShow').addEventListener('click', () => { show.length = 0; renderQueue(); });
  $('playShow').addEventListener('click', () => {
    if (!show.length) { CF.toast('Add some shells first.'); return; }
    CF.audio();
    show.forEach((d, i) => setTimeout(() => launch(d, (i % 5 - 2) * 0.18), i * 1100));
  });

  // challenge: copy the mystery shell
  let mystery = null, lastLaunched = null;
  $('mystery').addEventListener('click', () => {
    CF.audio();
    const r = Math.random;
    const salts = [SALTS[Math.floor(r() * SALTS.length)].key];
    if (r() < 0.5) { const s2 = SALTS[Math.floor(r() * SALTS.length)].key; if (s2 !== salts[0]) salts.push(s2); }
    mystery = { pattern: PATTERNS[Math.floor(r() * PATTERNS.length)][0], salts, size: 1 + Math.floor(r() * 3), height: 100 + Math.round(r() * 18) * 10 };
    launch(mystery, 0.25);
    $('check').disabled = true;
    TX.render($('banner'), '❓ Watch the mystery shell, then design and launch a copy. Press "Check my match" when ready. (Press Mystery again to replay a new one.)');
    $('banner').classList.remove('hidden');
  });
  $('check').addEventListener('click', () => {
    if (!mystery || !lastLaunched) return;
    const a = mystery, b = lastLaunched;
    const inter = a.salts.filter((s) => b.salts.includes(s)).length, union = new Set([...a.salts, ...b.salts]).size;
    const pts = (a.pattern === b.pattern ? 40 : 0) + Math.round(40 * inter / union) + (a.size === b.size ? 10 : 0) + (Math.abs(a.height - b.height) <= 40 ? 10 : 0);
    const answer = `${describe(a)} at ${a.height} m`;
    const why = a.salts.map((k) => saltBy(k)).map((s) => `${s.colour} came from ${s.name.toLowerCase()}`).join('; ');
    TX.render($('banner'), `${pts >= 90 ? '🏆' : pts >= 60 ? '👏' : '🤔'} ${pts}/100. The mystery was a ${answer}. The ${why}.`);
    $('banner').classList.remove('hidden');
    if (pts >= 90) CF.sfx.chime();
    mystery = null; $('check').disabled = true;
  });

  // ---------- info panel ----------
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    add(TX.make('h2', 'Why it glows that colour'));
    for (const k of design.salts) {
      const s = saltBy(k);
      const card = add(document.createElement('div')); card.className = 'card';
      card.append(TX.make('h3', `${s.name}: ${s.colour}`));
      const sp = document.createElement('div'); sp.className = 'spectrum';
      const pos = (nm) => `${clamp((nm - 380) / (750 - 380), 0, 1) * 100}%`;
      const band = (b) => { const d = document.createElement('div'); d.className = 'band'; d.style.left = pos(b[0]); d.style.width = `calc(${pos(b[1])} - ${pos(b[0])})`; sp.append(d); };
      if (s.line) { const l = document.createElement('div'); l.className = 'line'; l.style.left = pos(s.line); sp.append(l); }
      if (s.band) band(s.band);
      if (s.band2) band(s.band2);
      if (s.white || s.warm) { sp.style.opacity = s.white ? 1 : 0.85; if (s.warm) sp.style.background = 'linear-gradient(90deg, rgba(60,40,20,0.6), #ff9a3c 70%, #ffd27a)'; }
      card.append(sp);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.innerHTML = '<span>400 nm violet</span><span>550 green</span><span>700 nm red</span>'; card.append(nm);
      card.append(TX.make('p', s.text, 'sub'));
    }
    const how = add(document.createElement('div')); how.className = 'card';
    how.append(TX.make('h3', 'How the colour is made'));
    how.append(TX.make('p', 'The burst heats the metal atoms. Heat makes their electrons jump up to a higher energy level; when they fall back down they give off light. Each element\'s jumps are a fixed size, so each element glows its own colours: its emission spectrum. White and gold are different: that is incandescence, light from something simply being very hot.', 'sub'));
    const phys = add(document.createElement('div')); phys.className = 'card';
    phys.append(TX.make('h3', 'The physics of the burst'));
    const p = PATTERNS.find((x) => x[0] === design.pattern);
    phys.append(TX.make('p', `${p[1]}: ${p[2]}`, 'sub'));
    phys.append(TX.make('p', `The burst charge throws stars out at about ${SIZES[design.size].v} m/s. Air drag slows them within a second or two, then gravity pulls them into drooping arcs. Standing ${dist} m away, you see the flash at once (the speed of light), but sound travels at about 343 m/s, so the boom reaches you ${(Math.hypot(dist, design.height) / SOUND).toFixed(1)} seconds later.`, 'sub'));
    const h = add(document.createElement('div')); h.className = 'history';
    const b = document.createElement('b'); b.textContent = '🔭 History';
    h.append(b, TX.make('span', 'Fireworks began in China, using black powder invented around the 9th century; for centuries they were only orange and gold. Bright reds, greens and blues became possible in the 1800s, after chemists made new compounds such as potassium chlorate (1786) that burn hot enough to make metal salts glow. In 1859-60 Robert Bunsen and Gustav Kirchhoff showed that every element has its own spectral lines, and used them to discover two new elements, caesium and rubidium.'));
  }

  // ---------- simulation ----------
  let scenery = null; // painted sky and city, rebuilt when the window resizes
  const stage = CF.stage($('cv'), () => { scenery = null; });
  let shells = [], stars = [], sparks = [], flashes = [];
  const SCALE = () => stage.H * 0.82 / 320; // pixels per metre (320 m of sky)
  function launch(d, xFrac) {
    const x = (xFrac == null ? (Math.random() - 0.5) * 0.5 : xFrac) * 180; // metres from the centre
    const v0 = Math.sqrt(2 * G * RISE * d.height); // fast launch; gravity plus air drag slow it to a stop at the burst height
    shells.push({ d, x, y: 0, vx: (Math.random() - 0.5) * 4, vy: v0, t: 0 });
    CF.sfx.whoosh(dist / SOUND * 0.3);
  }
  function burst(sh) {
    const d = sh.d, S = SIZES[d.size];
    const cols = d.salts.map((k) => saltBy(k));
    const push = (o) => stars.push(Object.assign({ x: sh.x, y: sh.y, t: 0, trail: [], drag: 1.2, grav: 1, flicker: false, split: false }, o));
    let n = S.n, life = [1.6, 2.4], trail = 4;
    const tilt = Math.random() * Math.PI, ringFlat = 0.25 + Math.random() * 0.6;
    if (d.pattern === 'chrys') { trail = 14; life = [1.8, 2.6]; }
    if (d.pattern === 'willow') { trail = 22; life = [3.5, 4.6]; }
    if (d.pattern === 'palm') n = 8;
    if (d.pattern === 'crossette') n = 14;
    for (let i = 0; i < n; i++) {
      const c = cols[i % cols.length];
      let vx, vy;
      if (d.pattern === 'ring') { const a = i / n * TAU; const rx = Math.cos(a), ry = Math.sin(a) * ringFlat; vx = (rx * Math.cos(tilt) - ry * Math.sin(tilt)) * S.v; vy = (rx * Math.sin(tilt) + ry * Math.cos(tilt)) * S.v; }
      else { // a uniform sphere of directions, seen from the side
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - u * u);
        const sp = S.v * (d.pattern === 'palm' ? 1.25 : d.pattern === 'willow' ? 0.6 : 0.9 + Math.random() * 0.2);
        vx = r * Math.cos(a) * sp; vy = u * sp;
      }
      push({
        vx, vy, rgb: d.pattern === 'willow' ? (c.key === 'fe' || Math.random() < 0.6 ? '255,180,90' : c.rgb) : c.rgb,
        life: life[0] + Math.random() * (life[1] - life[0]), trailLen: d.pattern === 'palm' ? 26 : d.pattern === 'crossette' ? 10 : trail,
        drag: d.pattern === 'willow' ? 0.9 : d.pattern === 'palm' ? 0.7 : 1.2, grav: d.pattern === 'willow' ? 1.25 : 1,
        size: d.pattern === 'palm' ? 2.4 : d.pattern === 'crossette' ? 1.6 : 1, flicker: d.pattern === 'glitter', split: d.pattern === 'crossette',
      });
    }
    flashes.push({ x: sh.x, y: sh.y, rgb: cols[0].rgb, t: 0, size: d.size });
    const delay = Math.hypot(dist, sh.y) / SOUND;
    CF.sfx.boom(0.5 + d.size * 0.35, delay);
    if (d.pattern === 'glitter' || d.pattern === 'chrys') CF.sfx.crackle(delay + 0.4, d.pattern === 'glitter' ? 30 : 12);
    if (d.pattern === 'crossette') CF.sfx.crackle(delay + 0.75, 10);
  }
  function update(dt) {
    for (const sh of shells) {
      sh.t += dt;
      sh.vy -= G * RISE * dt;
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      if (Math.random() < 0.9) sparks.push({ x: sh.x, y: sh.y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6, life: 0.5 + Math.random() * 0.4 });
      if (sh.vy <= 0 || sh.y >= sh.d.height) { sh.dead = true; burst(sh); }
    }
    shells = shells.filter((s) => !s.dead);
    const born = [];
    for (const s of stars) {
      s.t += dt;
      s.trail.push([s.x, s.y]); if (s.trail.length > s.trailLen) s.trail.shift();
      s.vx -= s.drag * s.vx * dt; s.vy -= (s.drag * s.vy + G * s.grav) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.split && s.t > 0.7) {
        s.split = false; s.dead = true;
        for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.atan2(s.vy, s.vx) + Math.PI / 4; born.push(Object.assign({}, s, { vx: Math.cos(a) * 26 + s.vx * 0.3, vy: Math.sin(a) * 26 + s.vy * 0.3, t: 0, life: 1.1, trail: [], trailLen: 8, size: 0.9, split: false, dead: false })); }
      }
    }
    stars = stars.filter((s) => !s.dead && s.t < s.life).concat(born);
    for (const p of sparks) { p.life -= dt; p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    sparks = sparks.filter((p) => p.life > 0);
    for (const f of flashes) f.t += dt;
    flashes = flashes.filter((f) => f.t < 1.2);
  }

  // ---------- drawing ----------
  function makeScenery(W, H) {
    const c = document.createElement('canvas'), dpr = stage.dpr;
    c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#02040c'); sky.addColorStop(0.7, '#0a1430'); sky.addColorStop(1, '#16223f');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const r = CF.rng(42);
    for (let i = 0; i < 320; i++) { g.fillStyle = `rgba(230,235,255,${0.2 + r() * 0.6})`; g.beginPath(); g.arc(r() * W, r() * H * 0.75, r() * 1.2 + 0.2, 0, TAU); g.fill(); }
    // hills and a city skyline
    const base = H - 40;
    g.fillStyle = '#0b1222';
    g.beginPath(); g.moveTo(0, base);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, base - 30 - Math.sin(x / 140) * 18 - Math.sin(x / 47) * 6);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    for (let x = 0; x < W;) {
      const w = 18 + r() * 40, h = 30 + r() * 110 * (0.4 + 0.6 * Math.exp(-Math.pow((x - W / 2) / (W * 0.25), 2)));
      g.fillStyle = '#070c18'; g.fillRect(x, base - h, w, h + 40);
      for (let wy = base - h + 6; wy < base - 4; wy += 9) for (let wx = x + 4; wx < x + w - 4; wx += 7) if (r() < 0.22) { g.fillStyle = `rgba(255,${200 + r() * 40 | 0},120,${0.35 + r() * 0.4})`; g.fillRect(wx, wy, 3, 4); }
      x += w + r() * 6;
    }
    return c;
  }
  const sprites = {};
  const spr = (rgb) => sprites[rgb] || (sprites[rgb] = CF.glow(rgb));
  function draw() {
    const { ctx, W, H } = stage;
    if (!W) return;
    if (!scenery) scenery = makeScenery(W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(scenery, 0, 0, W, H);
    const k = SCALE(), gx = W / 2, gy = H - 40;
    const X = (m) => gx + m * k, Y = (m) => gy - m * k;
    ctx.globalCompositeOperation = 'lighter';
    // sky lit by bursts
    for (const f of flashes) {
      const a = Math.max(0, 1 - f.t / 1.2);
      CF.blit(ctx, spr(f.rgb), X(f.x), Y(f.y), k * 260 * (0.6 + f.size * 0.3), a * 0.35);
      CF.blit(ctx, spr('255,255,255'), X(f.x), Y(f.y), k * 60, Math.max(0, 1 - f.t * 4));
    }
    // rising shells and their spark tails
    for (const p of sparks) CF.blit(ctx, spr('255,190,110'), X(p.x), Y(p.y), 6, p.life * 1.4);
    for (const sh of shells) CF.blit(ctx, spr('255,220,160'), X(sh.x), Y(sh.y), 12, 1);
    // stars with trails; colour cools towards orange as they burn out
    for (const s of stars) {
      const life = s.t / s.life;
      let a = life < 0.75 ? 1 : 1 - (life - 0.75) / 0.25;
      if (s.flicker && Math.random() < 0.45) a *= 0.15;
      const rgb = life > 0.8 ? '255,120,60' : s.rgb;
      if (s.trail.length > 1) {
        ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = 2.2 * s.size;
        for (let i = 1; i < s.trail.length; i++) {
          ctx.globalAlpha = a * (i / s.trail.length) * 0.5;
          ctx.beginPath(); ctx.moveTo(X(s.trail[i - 1][0]), Y(s.trail[i - 1][1])); ctx.lineTo(X(s.trail[i][0]), Y(s.trail[i][1])); ctx.stroke();
        }
      }
      CF.blit(ctx, spr(rgb), X(s.x), Y(s.y), 15 * s.size * (1.2 - life * 0.5), a);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  syncBuilder(); renderQueue();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__fw = { launch: (d) => launch(Object.assign({}, design, d)), design };
})();
