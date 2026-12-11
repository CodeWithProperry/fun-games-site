/* Atom Kitchen (Curiosity Freak): Atom Forge, Molecule Lab and the Periodic Table. */
(function () {
  'use strict';
  const EL = window.ELEMENTS, G = window.Glossary, Nuc = window.Nuclear, Chem = window.Chem;
  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const fmt = (x, d = 0) => (x == null || !isFinite(x) ? '–' : Number(x).toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d }));
  const SUP = { '-': '⁻', '+': '⁺', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (s) => String(s).split('').map((c) => SUP[c] || c).join('');
  const kelvinText = (T) => `${fmt(T, T < 100 ? 1 : 0)} K (${fmt(T - 273.15, 0)} °C)`;

  // ---------- explained words + tooltips ----------
  function renderTerms(el, text) {
    el.textContent = '';
    for (const tok of G.tokenize(text)) {
      if (typeof tok === 'string') { el.append(tok); continue; }
      const s = document.createElement('span');
      s.className = 'term'; s.tabIndex = 0; s.dataset.key = tok.key; s.textContent = tok.text;
      el.append(s);
    }
    return el;
  }
  const T_ = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) renderTerms(e, text); return e; };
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
    tip.style.left = `${clamp(r.left, 8, innerWidth - tw - 8)}px`;
    tip.style.top = `${r.bottom + th + 12 > innerHeight ? r.top - th - 10 : r.bottom + 10}px`;
  }
  const hideTip = () => { tip.classList.add('hidden'); tipFor = null; };
  document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('.term'); if (el) showTip(el); });
  document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest('.term')) hideTip(); });
  document.addEventListener('focusin', (e) => { if (e.target.classList && e.target.classList.contains('term')) showTip(e.target); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('.term'); if (el) { e.preventDefault(); if (tipFor === el) hideTip(); else showTip(el); } else if (tipFor) hideTip(); });
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 2800); }

  // ---------- tabs, dictionary ----------
  let tab = 'forge';
  function openTab(id) {
    tab = id;
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
    ['forge', 'lab', 'table'].forEach((t) => $(t).classList.toggle('hidden', t !== id));
    hideTip();
    resizeAll();
  }
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));
  function renderDict() {
    const q = $('dictSearch').value.trim().toLowerCase(), grid = $('dictGrid');
    grid.textContent = '';
    G.TERMS.slice().sort((a, b) => a.name.localeCompare(b.name))
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.def.toLowerCase().includes(q))
      .forEach((t) => { const c = document.createElement('article'); c.className = 'dict-card'; const h = document.createElement('h3'); h.textContent = t.name; const p = document.createElement('p'); p.textContent = t.def; c.append(h, p); grid.append(c); });
  }
  $('openDict').addEventListener('click', () => { renderDict(); $('dictionary').classList.remove('hidden'); $('dictSearch').focus(); });
  $('closeDict').addEventListener('click', () => $('dictionary').classList.add('hidden'));
  $('dictSearch').addEventListener('input', renderDict);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('dictionary').classList.add('hidden'); $('viewer3d').classList.add('hidden'); } });

  // ---------- canvases ----------
  const stages = {};
  function setupCanvas(id) {
    const c = $(id), ctx = c.getContext('2d');
    const s = { c, ctx, W: 0, H: 0, dpr: 1 };
    stages[id] = s;
    return s;
  }
  function resizeAll() {
    for (const s of Object.values(stages)) {
      const r = s.c.getBoundingClientRect();
      s.dpr = Math.min(3, devicePixelRatio || 1);
      s.W = r.width; s.H = r.height;
      s.c.width = Math.max(1, Math.round(r.width * s.dpr)); s.c.height = Math.max(1, Math.round(r.height * s.dpr));
      s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    }
  }
  addEventListener('resize', resizeAll);
  const forgeS = setupCanvas('forgeCanvas'), labS = setupCanvas('labCanvas');

  const ballCache = new Map();
  function ball(hex) { // shaded sphere sprite
    if (ballCache.has(hex)) return ballCache.get(hex);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = parseInt(hex.slice(0, 2), 16), gg = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    const gr = g.createRadialGradient(46, 42, 6, 64, 64, 62);
    gr.addColorStop(0, `rgb(${Math.min(255, r + 90)},${Math.min(255, gg + 90)},${Math.min(255, b + 90)})`);
    gr.addColorStop(0.45, `rgb(${r},${gg},${b})`);
    gr.addColorStop(1, `rgb(${r * 0.35 | 0},${gg * 0.35 | 0},${b * 0.35 | 0})`);
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    ballCache.set(hex, c);
    return c;
  }
  const glowCache = new Map();
  function glow(rgb) {
    if (glowCache.has(rgb)) return glowCache.get(rgb);
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, `rgba(${rgb},0.9)`); gr.addColorStop(0.5, `rgba(${rgb},0.25)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    glowCache.set(rgb, c);
    return c;
  }
  const lum = (hex) => { const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16); return 0.299 * r + 0.587 * g + 0.114 * b; };

  // temperature: log scale 10 K … 20,000 K
  const sliderToT = (v) => Math.pow(10, 1 + (v / 1000) * (Math.log10(20000) - 1));
  const tToSlider = (T) => Math.round((Math.log10(T) - 1) / (Math.log10(20000) - 1) * 1000);
  const MARKS = [[77, 'liquid nitrogen'], [298, 'room'], [373, 'water boils'], [1811, 'iron melts'], [5772, 'Sun\'s surface']];

  // =====================================================================
  // ATOM FORGE
  // =====================================================================
  const F = { Z: 1, N: 0, E: 1, P: 0, born: performance.now(), fuseFlash: 0 };
  const counters = {};
  document.querySelectorAll('.counter').forEach((row) => {
    const p = row.dataset.p, input = row.querySelector('input');
    counters[p] = input;
    row.querySelector('.inc').addEventListener('click', () => setForge({ [p]: F[p] + 1 }));
    row.querySelector('.dec').addEventListener('click', () => setForge({ [p]: Math.max(0, F[p] - 1) }));
    input.addEventListener('change', () => setForge({ [p]: Math.max(0, Math.round(+input.value || 0)) }));
  });
  function setForge(patch, quiet) {
    Object.assign(F, patch);
    F.Z = clamp(F.Z, 0, 140); F.N = clamp(F.N, 0, 250); F.E = clamp(F.E, 0, 140); F.P = clamp(F.P, 0, 20);
    for (const k of ['Z', 'N', 'E', 'P']) counters[k].value = F[k];
    F.born = performance.now();
    layoutNucleus();
    renderForgeInfo();
    if (!quiet) $('forgeBanner').classList.add('hidden');
  }
  $('neutral').addEventListener('click', () => setForge({ E: F.Z, P: 0 }));
  $('stabilise').addEventListener('click', () => { if (F.Z > 0) setForge({ N: Nuc.bestN(F.Z) }); });
  const FORGE_PRESETS = [
    ['Hydrogen', 1, 0, 1], ['Deuterium', 1, 1, 1], ['Helium-4', 2, 2, 2], ['Carbon-12', 6, 6, 6], ['Carbon-14', 6, 8, 6],
    ['Oxygen-16', 8, 8, 8], ['Iron-56', 26, 30, 26], ['Gold-197', 79, 118, 79], ['Uranium-235', 92, 143, 92],
    ['A lone neutron', 0, 1, 0], ['Two electrons', 0, 0, 2], ['Electron + positron', 0, 0, 1, 1], ['Two protons', 2, 0, 0],
    ['Chloride ion', 17, 18, 18], ['Oganesson-294', 118, 176, 118],
  ];
  FORGE_PRESETS.forEach(([label, Z, N, E, P]) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => setForge({ Z, N, E, P: P || 0 })); $('forgePresets').append(b); });
  const PARTNERS = [['+ proton', 1, 0], ['+ neutron', 0, 1], ['+ deuterium', 1, 1], ['+ helium-4', 2, 2], ['+ carbon-12', 6, 6], ['+ itself', null, null]];
  PARTNERS.forEach(([label, Z, N]) => {
    const b = document.createElement('button'); b.textContent = label;
    b.addEventListener('click', () => doFuse(Z == null ? { Z: F.Z, N: F.N } : { Z, N }, label.slice(2)));
    $('fusePartners').append(b);
  });
  const nucName = (Z, N) => {
    if (Z === 0) return N === 1 ? 'a neutron' : `${N} neutrons`;
    if (Z === 1 && N === 0) return 'a proton';
    const e = EL[Z - 1];
    return `${e ? e.name : 'element ' + Z}-${Z + N}`;
  };
  function doFuse(b, label) {
    if (F.Z + F.N === 0) { toast('Add some protons or neutrons first.'); return; }
    const a = { Z: F.Z, N: F.N };
    const r = Nuc.fuse(a, b);
    const banner = $('forgeBanner');
    if (r.Q == null) { banner.textContent = `${nucName(a.Z, a.N)} + ${label}: nothing holds together. The pieces just bounce apart.`; banner.classList.remove('hidden'); return; }
    let text = `${nucName(a.Z, a.N)} + ${label} → ${nucName(r.Z, r.N)}`;
    if (r.ejecta) text += ` + ${r.ejecta}`;
    if (r.weak) text += ' + a positron + a neutrino (one proton turned into a neutron)';
    text += r.Q >= 0 ? `. Releases ${fmt(r.Q, 2)} MeV.` : `. Costs ${fmt(-r.Q, 2)} MeV: it needs energy put in.`;
    if (r.barrier > 0) text += ` Coulomb barrier ${fmt(r.barrier, 2)} MeV, about ${fmt(r.tempK / 1e9, 1)} billion K head-on; stars manage at millions of K thanks to quantum tunnelling.`;
    renderTerms(banner, text);
    banner.classList.remove('hidden');
    F.fuseFlash = performance.now();
    setForge({ Z: r.Z, N: r.N, E: r.Z, P: 0 }, true);
  }

  function forgeState() {
    const pairs = Math.min(F.E, F.P);
    const e = F.E - pairs, pos = F.P - pairs;
    const nuc = Nuc.analyse(F.Z, F.N);
    let held = e, lost = 0;
    if (F.Z > 0) {
      const el = EL[F.Z - 1];
      const maxHeld = F.Z + (el && el.ea != null && el.ea > 0 ? 1 : 0);
      if (e > maxHeld) { held = maxHeld; lost = e - maxHeld; }
    } else { held = 0; lost = e; }
    return { pairs, e, pos, nuc, held, lost };
  }

  function renderForgeInfo() {
    const box = $('forgeInfo');
    box.textContent = '';
    const st = forgeState(), { Z, N } = F, A = Z + N;
    const add = (el) => { box.append(el); return el; };
    const verdict = (cls, title, body) => { const v = document.createElement('div'); v.className = 'verdict ' + cls; const b = T_('b', title); v.append(b, T_('span', body)); add(v); };
    const facts = (rows) => { const ul = document.createElement('ul'); ul.className = 'facts'; rows.forEach(([k, v]) => { const li = document.createElement('li'); li.append(T_('span', k), T_('span', String(v))); ul.append(li); }); add(ul); };

    if (st.pairs > 0) verdict('warn', `💥 ${st.pairs} electron–positron pair${st.pairs > 1 ? 's' : ''} annihilate`, `Each pair vanishes into two gamma rays of 0.511 MeV each: all of their mass becomes energy.`);

    if (A === 0) {
      const big = add(document.createElement('div')); big.className = 'big-sym'; big.textContent = st.e ? 'e⁻' : st.pos ? 'e⁺' : '∅';
      if (st.e > 1) verdict('warn', 'Electrons push each other away', 'Like charges repel. With no protons to hold them, the electrons fly apart.');
      else if (st.e === 1) verdict('good', 'A free electron', 'Stable forever on its own. Add a proton and it will be captured to make a hydrogen atom.');
      if (st.pos > 1) verdict('warn', 'Positrons push each other away', 'They are all positive, so they repel. Bring an electron and a positron will annihilate with it.');
      else if (st.pos === 1) verdict('good', 'A free positron', 'Antimatter. It lasts until it meets an electron.');
      if (!st.e && !st.pos && !st.pairs) add(T_('p', 'Empty. Add some particles on the left.', 'lead'));
      drawChart(box, null);
      return;
    }
    const el = Z >= 1 && Z <= 118 ? EL[Z - 1] : null;
    const name = Z === 0 ? (N === 1 ? 'Neutron' : `${N} neutrons`) : el ? el.name : `Element ${Z}`;
    const head = add(document.createElement('div'));
    head.className = 'big-sym';
    head.textContent = Z === 0 ? 'n' : (el ? el.sym : '?');
    const h2 = add(document.createElement('h2')); h2.textContent = Z === 0 ? name : `${name}-${A}`;
    if (Z > 118) add(T_('p', `No element with ${Z} protons has ever been made. The heaviest known is oganesson (118).`, 'sub'));
    else if (el) add(T_('p', `${el.block} · atomic number ${Z} · discovered ${el.year === 'Ancient' ? 'in ancient times' : el.year}`, 'sub'));

    const n = st.nuc;
    const MODE = {
      stable: ['good', '✅ Stable nucleus', 'This combination holds together and will not decay.'],
      'beta-minus': ['warn', '☢️ Radioactive: beta-minus decay', `Too many neutrons. A neutron will turn into a proton and shoot out an electron, making ${Z + 1 <= 118 && EL[Z] ? EL[Z].name : 'the next element'}.`],
      'beta-plus': ['warn', '☢️ Radioactive: beta-plus decay or electron capture', `Too many protons. A proton will turn into a neutron, making ${Z - 1 >= 1 ? EL[Z - 2].name : 'a neutron'}.`],
      alpha: ['warn', '☢️ Radioactive: alpha decay', `Too heavy. It will throw out an alpha particle (2 protons + 2 neutrons), making ${Z - 2 >= 1 && EL[Z - 3] ? EL[Z - 3].name : 'a lighter element'}.`],
      fission: ['bad', '💥 Splits apart: fission', 'So many protons that their electric push beats the nuclear glue. It breaks into two smaller nuclei almost at once.'],
      unbound: ['bad', '💨 Unbound: falls apart instantly', Z === 0 ? 'Neutrons alone cannot stick together.' : n.notes.includes('proton') ? 'Too many protons for the neutrons to hold: a proton drips off instantly.' : n.notes.includes('neutron') ? 'Too many neutrons: the extra ones drip off instantly.' : 'There is no bound nucleus with this mix. It falls apart in far less than a trillionth of a second.'],
      none: ['', '', ''],
    }[n.mode];
    if (Z === 0 && N === 1) verdict('warn', '☢️ A free neutron decays', 'On its own a neutron lasts about 15 minutes, then turns into a proton, an electron and an antineutrino.');
    else if (MODE[1]) verdict(MODE[0], MODE[1], MODE[2] + (n.half ? ` Half-life: ${n.half}.` : n.mode !== 'stable' && n.mode !== 'unbound' && n.mode !== 'fission' ? ' Half-life: not in the game\'s table (the model predicts only the type of decay).' : ''));
    if (Z > 0 && n.mode !== 'unbound' && n.mode !== 'fission') {
      const best = Nuc.bestN(Z);
      if (best !== N) add(T_('p', `Tip: the most stable isotope of ${name.toLowerCase()} has about ${best} neutrons.`, 'sub'));
    }

    // electrons and charge
    if (Z > 0) {
      const charge = Z - st.held;
      if (st.lost > 0) verdict('warn', `${st.lost} extra electron${st.lost > 1 ? 's' : ''} fly off`, st.held > Z ? 'A single atom can hold at most one extra electron; more get pushed away by the others.' : `${name} does not hold on to an extra electron.`);
      if (charge === 0) add(T_('p', 'Neutral atom: as many electrons as protons.', 'sub'));
      else add(T_('p', charge > 0 ? `A positive ion (cation), charge ${sup(charge + '+')}: it is missing ${charge} electron${charge > 1 ? 's' : ''}.` : `A negative ion (anion), charge ${sup(-charge + '-')}: it has an extra electron.`, 'sub'));
      if (st.pos > 0) add(T_('p', `${st.pos} leftover positron${st.pos > 1 ? 's are' : ' is'} pushed away by the positive nucleus.`, 'sub'));
    }
    const shells = Nuc.shells(st.held);
    facts([
      ['Protons (atomic number)', Z], ['Neutrons', N], ['Mass number', A], ['Electrons held', st.held],
      ['Electron shells', shells.length ? shells.join(' · ') : '–'],
      ['Binding energy', isFinite(n.B) && n.B > 0 ? `${fmt(n.B, 1)} MeV` : '–'],
      ['Binding energy per particle', isFinite(n.BA) && n.BA > 0 ? `${fmt(n.BA, 2)} MeV` : '–'],
      ['Source', n.measured ? 'measured' : A > 1 ? 'liquid-drop model estimate' : '–'],
    ]);
    if (el && st.held === Z && el.config) add(T_('p', `Electron configuration: ${el.config}`, 'sub'));
    drawChart(box, isFinite(n.BA) && n.BA > 0 ? { A, BA: n.BA } : null);
  }

  /** Binding energy per particle across all nuclei: the "curve of binding energy". */
  function drawChart(box, point) {
    const w = 560, h = 260, pad = 44;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('class', 'chart');
    const x = (A) => pad + (A / 260) * (w - pad - 14), y = (v) => h - pad + 10 - (v / 9.5) * (h - pad - 24);
    let d = '';
    for (let A = 2; A <= 260; A++) {
      let Z = Math.round(A / (2 + 0.0155 * Math.pow(A, 2 / 3)));
      const k = Nuc.known(Z, A - Z) || Nuc.known(Z + 1, A - Z - 1) || Nuc.known(Z - 1, A - Z + 1);
      const B = Nuc.binding(Z, A - Z);
      const v = isFinite(B) && B > 0 ? B / A : (k ? k[0] / A : null);
      if (v == null || v <= 0) continue;
      d += (d ? 'L' : 'M') + x(A).toFixed(1) + ' ' + y(v).toFixed(1);
    }
    const mk = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; svg.append(e); return e; };
    mk('line', { x1: pad, y1: y(0), x2: w - 10, y2: y(0), stroke: 'rgba(243,241,234,0.3)' });
    mk('line', { x1: pad, y1: y(0), x2: pad, y2: 10, stroke: 'rgba(243,241,234,0.3)' });
    mk('path', { d, fill: 'none', stroke: '#d9b26f', 'stroke-width': 2.5 });
    mk('text', { x: x(56) - 12, y: y(8.8) - 8, fill: '#f0d39a', 'font-size': 13 }, 'iron peak');
    mk('text', { x: pad + 4, y: 22, fill: '#b3bdd0', 'font-size': 12 }, 'MeV per particle');
    mk('text', { x: w - 120, y: h - 10, fill: '#b3bdd0', 'font-size': 12 }, 'mass number →');
    mk('text', { x: x(12), y: y(3), fill: '#7f8ba3', 'font-size': 12 }, '← fusion releases energy');
    mk('text', { x: x(150), y: y(3), fill: '#7f8ba3', 'font-size': 12 }, 'fission releases energy →');
    if (point) {
      mk('circle', { cx: x(point.A), cy: y(point.BA), r: 7, fill: '#56b4e9', stroke: '#fff', 'stroke-width': 2 });
      mk('text', { x: x(point.A) + 10, y: y(point.BA) - 10, fill: '#fff', 'font-size': 13 }, 'you are here');
    }
    const h3 = T_('h3', 'Where your nucleus sits on the curve of binding energy');
    box.append(h3, svg);
  }

  // nucleus layout for drawing
  let nucleons = [];
  function layoutNucleus() {
    const A = F.Z + F.N;
    nucleons = [];
    let pz = F.Z, pn = F.N, seed = 7;
    for (let i = 0; i < A; i++) {
      seed = (seed * 16807) % 2147483647;
      const wantP = pz > 0 && (pn === 0 || (seed / 2147483647) < pz / (pz + pn));
      if (wantP) pz--; else pn--;
      const r = Math.sqrt(i + 0.5), th = i * 2.39996;
      nucleons.push({ p: wantP, x: Math.cos(th) * r, y: Math.sin(th) * r, z: (i % 7) / 7, vx: Math.cos(th * 3.7), vy: Math.sin(th * 2.3) });
    }
    nucleons.sort((a, b) => b.x * b.x + b.y * b.y - (a.x * a.x + a.y * a.y)); // draw the outside first
  }
  const PROTON = ball('E2664F'), NEUTRON = ball('8FA3C2'), ELEC = glow('86,180,233'), POSI = glow('229,139,208'), GAMMA = glow('255,230,150');

  function drawForge(now) {
    const { ctx, W, H } = forgeS;
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    const st = forgeState(), A = F.Z + F.N;
    const cx = W / 2, cy = H / 2, R = Math.min(W, H);
    const age = (now - F.born) / 1000;
    const unstable = st.nuc.mode === 'unbound' || st.nuc.mode === 'fission';
    const size = clamp(R * 0.05 / Math.pow(Math.max(1, A), 0.18), 6, 40);
    const spread = size * 0.6;
    // fusion flash
    const ff = (now - F.fuseFlash) / 1000;
    if (ff < 1.2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - ff / 1.2; ctx.drawImage(GAMMA, cx - R * 0.5 * (0.4 + ff), cy - R * 0.5 * (0.4 + ff), R * (0.4 + ff), R * (0.4 + ff)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // nucleus
    const explode = unstable ? (age % 3) / 3 : 0;
    for (const n of nucleons) {
      let x = cx + n.x * spread, y = cy + n.y * spread;
      x += Math.sin(now / 180 + n.z * 9) * size * 0.06; y += Math.cos(now / 210 + n.z * 7) * size * 0.06;
      if (unstable) { x += n.vx * explode * R * 0.45; y += n.vy * explode * R * 0.45; }
      ctx.globalAlpha = unstable ? 1 - explode * 0.8 : 1;
      ctx.drawImage(n.p ? PROTON : NEUTRON, x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    // radioactive: a particle leaves now and then
    const mode = st.nuc.mode;
    if (['beta-minus', 'beta-plus', 'alpha'].includes(mode) || (F.Z === 0 && F.N === 1)) {
      const k = (age % 2.4) / 2.4, a = 0.7;
      const px = cx + Math.cos(a) * k * R * 0.6, py = cy + Math.sin(a) * k * R * 0.6;
      const spr = mode === 'alpha' ? ball('D9B26F') : mode === 'beta-plus' ? POSI : ELEC;
      ctx.globalAlpha = 1 - k;
      ctx.drawImage(spr, px - size * 0.8, py - size * 0.8, size * 1.6, size * 1.6);
      ctx.globalAlpha = 1;
    }
    // electron shells
    const coreR = Math.sqrt(Math.max(1, A)) * spread + size;
    const shells = Nuc.shells(st.held);
    const gap = Math.max(18, (R * 0.46 - coreR) / Math.max(1, shells.length));
    shells.forEach((count, i) => {
      const rr = coreR + gap * (i + 0.8);
      ctx.strokeStyle = 'rgba(86,180,233,0.22)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
      const speed = 0.9 / (i + 1);
      for (let j = 0; j < count; j++) {
        const th = j / count * TAU + now / 1000 * speed;
        const s = clamp(size * 0.9, 10, 22);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(ELEC, cx + Math.cos(th) * rr - s, cy + Math.sin(th) * rr - s, s * 2, s * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    });
    // free electrons / positrons drifting away, and annihilation flashes
    const drift = (n, spr, phase) => {
      for (let j = 0; j < n; j++) {
        const th = j * 2.1 + phase, k = ((age * 0.25 + j * 0.13) % 1);
        const rr = (A === 0 ? 0.05 : 0.35) * R + k * R * 0.5;
        ctx.globalAlpha = 1 - k; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(spr, cx + Math.cos(th) * rr - 14, cy + Math.sin(th) * rr - 14, 28, 28);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    };
    drift(st.lost, ELEC, 0.3);
    drift(st.pos, POSI, 1.7);
    if (st.pairs > 0) {
      const k = (age % 1.6) / 1.6;
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < st.pairs; j++) {
        const ox = cx + (j - (st.pairs - 1) / 2) * 60, oy = cy - R * 0.32;
        ctx.globalAlpha = 1 - k;
        ctx.drawImage(GAMMA, ox - 30 - k * 40, oy - 30 - k * 40, 60 + k * 80, 60 + k * 80);
        ctx.strokeStyle = 'rgba(255,230,150,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ox - k * R * 0.3, oy); ctx.lineTo(ox - k * R * 0.3 - 30, oy); ctx.moveTo(ox + k * R * 0.3, oy); ctx.lineTo(ox + k * R * 0.3 + 30, oy); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  // =====================================================================
  // MOLECULE LAB
  // =====================================================================
  let RD = null;
  window.initRDKitModule({ locateFile: () => '../vendor/rdkit/RDKit_minimal.wasm' })
    .then((m) => { RD = m; computeLab(); })
    .catch(() => toast('The RDKit chemistry engine could not load; showing basic results.'));

  const pot = {};
  let seed = 1, labResult = null, labT = sliderToT(+$('temp').value);
  const MAX_ATOMS = 40;
  const potCount = () => Object.values(pot).reduce((s, n) => s + n, 0);
  function addAtom(sym, d) {
    const n = (pot[sym] || 0) + d;
    if (d > 0 && potCount() >= MAX_ATOMS) { toast(`The pot holds up to ${MAX_ATOMS} atoms.`); return; }
    if (n <= 0) delete pot[sym]; else pot[sym] = n;
    computeLab();
  }
  function renderTray() {
    const tray = $('tray');
    tray.textContent = '';
    const syms = Object.keys(pot);
    if (!syms.length) { const s = document.createElement('span'); s.className = 'empty'; s.textContent = 'Empty. Tap elements above.'; tray.append(s); return; }
    for (const sym of syms) {
      const it = document.createElement('span'); it.className = 'item';
      const b = document.createElement('b'); b.textContent = `${sym} × ${pot[sym]}`;
      const minus = document.createElement('button'); minus.textContent = '−'; minus.addEventListener('click', () => addAtom(sym, -1));
      const plus = document.createElement('button'); plus.textContent = '+'; plus.addEventListener('click', () => addAtom(sym, 1));
      it.append(b, minus, plus); tray.append(it);
    }
  }
  const BLOCK_COL = { 'Alkali metal': 'F0A07A', 'Alkaline earth metal': 'F3C98B', 'Transition metal': '9CC3E6', 'Post-transition metal': 'A9D5C4', 'Metalloid': 'C9D98F', 'Nonmetal': '8FE0B0', 'Halogen': 'F2E38A', 'Noble gas': 'C7B3EF', 'Lanthanide': 'F2B6C9', 'Actinide': 'E8A3A3' };
  const blockCol = (b) => '#' + (BLOCK_COL[b] || 'B0B6C8');
  function buildMiniTable() {
    const box = $('miniTable');
    for (const e of EL) {
      const b = document.createElement('button');
      b.textContent = e.sym; b.title = `${e.name} (${e.z})`;
      b.style.gridRow = e.row > 7 ? e.row : e.row; b.style.gridColumn = e.col;
      b.style.background = blockCol(e.block);
      b.addEventListener('click', () => addAtom(e.sym, 1));
      box.append(b);
    }
    const gap = document.createElement('div'); gap.style.gridRow = 8; gap.style.height = '6px'; box.append(gap);
  }
  const LAB_PRESETS = [['Water', { H: 2, O: 1 }], ['Carbon dioxide', { C: 1, O: 2 }], ['Methane', { C: 1, H: 4 }], ['Ammonia', { N: 1, H: 3 }],
    ['Table salt', { Na: 1, Cl: 1 }], ['Oxygen gas', { O: 2 }], ['Nitrogen gas', { N: 2 }], ['Ozone', { O: 3 }], ['Ethanol', { C: 2, H: 6, O: 1 }],
    ['Carbon monoxide', { C: 1, O: 1 }], ['Hydrogen peroxide', { H: 2, O: 2 }], ['Sulfur hexafluoride', { S: 1, F: 6 }], ['Xenon tetrafluoride', { Xe: 1, F: 4 }],
    ['Rust', { Fe: 2, O: 3 }], ['Bronze', { Cu: 3, Sn: 1 }], ['Glucose', { C: 6, H: 12, O: 6 }], ['Helium (try it!)', { He: 2 }]];
  LAB_PRESETS.forEach(([label, c]) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => { Object.keys(pot).forEach((k) => delete pot[k]); Object.assign(pot, c); seed = 1; computeLab(); }); $('labPresets').append(b); });
  $('clearPot').addEventListener('click', () => { Object.keys(pot).forEach((k) => delete pot[k]); computeLab(); });
  $('rearrange').addEventListener('click', () => { seed = (seed * 48271) % 2147483647; computeLab(); toast('Same atoms, a different arrangement (isomer).'); });

  // temperature slider + marks
  function setT(T) { labT = clamp(T, 10, 20000); $('temp').value = tToSlider(labT); $('tempOut').textContent = kelvinText(labT); renderLabInfo(); }
  $('temp').addEventListener('input', () => setT(sliderToT(+$('temp').value)));
  MARKS.forEach(([T, label], i) => { const s = document.createElement('span'); s.textContent = label; s.style.left = `${tToSlider(T) / 10}%`; s.style.top = i % 2 ? '1.05rem' : '0'; s.addEventListener('click', () => setT(T)); $('tempMarks').append(s); });

  // RDKit helpers
  function rdkitInfo(smi) {
    if (!RD) return null;
    let mol = null;
    try { mol = RD.get_mol(smi); } catch (e) { mol = null; }
    if (!mol || !mol.is_valid()) { if (mol) mol.delete(); return { valid: false }; }
    const out = { valid: true, canon: mol.get_smiles() };
    try { out.desc = JSON.parse(mol.get_descriptors()); } catch (e) { out.desc = null; }
    mol.delete();
    // keep every hydrogen as a real atom for the drawing and the geometry
    let molH = null;
    try { molH = RD.get_mol(smi, JSON.stringify({ removeHs: false })); } catch (e) { molH = null; }
    if (molH && molH.is_valid()) {
      try { out.svg = molH.get_svg_with_highlights(JSON.stringify({ width: 460, height: 300, bondLineWidth: 2, addStereoAnnotation: false, clearBackground: false })); } catch (e) { out.svg = null; }
      try { molH.set_new_coords(true); out.molblock = molH.get_molblock(); } catch (e) { out.molblock = null; }
    }
    if (molH) molH.delete();
    return out;
  }
  function coordsFromMolblock(mb) {
    if (!mb) return null;
    const lines = mb.split('\n');
    const n = parseInt(lines[3].slice(0, 3), 10);
    const xy = [];
    for (let i = 0; i < n; i++) { const l = lines[4 + i]; xy.push([parseFloat(l.slice(0, 10)), parseFloat(l.slice(10, 20))]); }
    return xy;
  }

  // PubChem lookups (structure only), cached in this browser
  const PC_KEY = 'atom-kitchen.pubchem.v1';
  let pcCache = {};
  try { pcCache = JSON.parse(localStorage.getItem(PC_KEY)) || {}; } catch (e) { pcCache = {}; }
  const pcPending = {};
  const PUG = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug';
  function pubchem(smi) {
    if (pcCache[smi]) return Promise.resolve(pcCache[smi]);
    if (pcPending[smi]) return pcPending[smi];
    pcPending[smi] = fetch(`${PUG}/compound/smiles/property/Title,IUPACName,MolecularFormula/JSON`, { method: 'POST', body: new URLSearchParams({ smiles: smi }) })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (j) => {
        const p = j && j.PropertyTable && j.PropertyTable.Properties && j.PropertyTable.Properties[0];
        if (!p || !p.CID) return { cid: 0 };
        const out = { cid: p.CID, title: p.Title || '', iupac: p.IUPACName || '' };
        try {
          const d = await fetch(`${PUG}/compound/cid/${p.CID}/description/JSON`).then((r) => (r.ok ? r.json() : null));
          const info = d && d.InformationList && d.InformationList.Information.find((x) => x.Description);
          if (info) { out.desc = info.Description; out.descSource = info.DescriptionSourceName || ''; }
        } catch (e) { /* description is optional */ }
        return out;
      })
      .catch(() => ({ cid: -1 }))
      .then((out) => {
        if (out.cid >= 0) { pcCache[smi] = out; try { localStorage.setItem(PC_KEY, JSON.stringify(pcCache)); } catch (e) { /* full */ } }
        delete pcPending[smi];
        return out;
      });
    return pcPending[smi];
  }

  function computeLab() {
    renderTray();
    if (!potCount()) { labResult = null; renderLabInfo(); resetChamber(); return; }
    const res = Chem.build(pot, seed);
    const products = [];
    for (const g of res.groups) {
      const p = { group: g, kind: g.kind, formula: g.formula };
      if (g.kind === 'metallic') { products.push(p); continue; }
      const s = Chem.smiles(res, g, false);
      p.smiles = s.smiles;
      const info = rdkitInfo(s.smiles);
      p.rd = info;
      p.canon = info && info.valid ? info.canon : s.smiles;
      // coordinates for geometry (ions joined by their contacts so the cluster has a shape)
      let xy = null, order = s.order;
      if (g.kind === 'ionic') { const sb = Chem.smiles(res, g, true); const gi = rdkitInfo(sb.smiles); xy = gi && gi.valid ? coordsFromMolblock(gi.molblock) : null; order = sb.order; }
      else xy = info && info.valid ? coordsFromMolblock(info.molblock) : null;
      const coords = new Map();
      if (xy && xy.length === order.length) order.forEach((id, i) => coords.set(id, xy[i]));
      else g.atoms.forEach((id, i) => coords.set(id, [Math.cos(i / g.atoms.length * TAU) * 1.5, Math.sin(i / g.atoms.length * TAU) * 1.5]));
      p.coords = coords;
      p.th = Chem.groupThermo(res, g, coords);
      products.push(p);
    }
    labResult = { res, products };
    resetChamber();
    renderLabInfo();
    // ask PubChem about each distinct product
    [...new Set(products.filter((p) => p.canon).map((p) => p.canon))].forEach((smi) => pubchem(smi).then(() => renderLabInfo()));
  }

  function unique(products) {
    const map = new Map();
    for (const p of products) {
      const k = p.kind === 'metallic' ? 'metal:' + p.formula : p.canon;
      if (!map.has(k)) map.set(k, { p, n: 0 });
      map.get(k).n++;
    }
    return [...map.values()];
  }

  function renderLabInfo() {
    const box = $('labInfo');
    box.textContent = '';
    if (!labResult) { box.append(T_('h2', 'Your pot is empty'), T_('p', 'Pick any elements from the periodic table on the left, or try a recipe. Any combination works: the kitchen uses electronegativity and valence to decide how atoms bond.', 'lead')); return; }
    const T = labT;
    const add = (el) => { box.append(el); return el; };
    const list = unique(labResult.products);
    add(T_('h2', 'What formed'));
    add(T_('p', list.map(({ p, n }) => `${n > 1 ? n + ' × ' : ''}${p.formula}`).join('  +  '), 'lead'));

    // thermodynamics for the whole pot
    const ths = labResult.products.filter((p) => p.th && p.th.bondList.length);
    if (ths.length) {
      const dH = ths.reduce((s, p) => s + p.th.dH, 0);
      const dS = ths.reduce((s, p) => s + p.th.dS(T), 0);
      const TdS = -T * dS / 1000, dG = dH + TdS;
      const card = add(document.createElement('div')); card.className = 'mol-card';
      card.append(T_('h3', `Energy vs entropy at ${kelvinText(T)}`));
      const bars = document.createElement('div'); bars.className = 'bars';
      const scale = Math.max(Math.abs(dH), Math.abs(TdS), Math.abs(dG), 1);
      const bar = (label, v, col) => {
        const row = document.createElement('div'); row.className = 'bar';
        const track = document.createElement('div'); track.className = 'track';
        const fill = document.createElement('div'); fill.className = 'fill';
        const w = Math.abs(v) / scale * 50;
        fill.style.width = `${w}%`; fill.style.left = v < 0 ? `${50 - w}%` : '50%'; fill.style.background = col;
        const mid = document.createElement('div'); mid.className = 'mid';
        track.append(fill, mid);
        row.append(T_('span', label), track, T_('span', `${fmt(v, 0)} kJ/mol`, 'val'));
        bars.append(row);
      };
      bar('ΔH (bonds)', dH, '#56b4e9');
      bar('−TΔS (entropy)', TdS, '#e69f00');
      bar('ΔG (total)', dG, dG < 0 ? '#35c495' : '#e2664f');
      card.append(bars);
      const holds = dG < 0;
      const v = document.createElement('div'); v.className = 'verdict ' + (holds ? 'good' : 'bad');
      v.append(T_('b', holds ? '✅ The bonds win: it holds together' : '💨 Entropy wins: it falls apart into atoms'),
        T_('span', `Forming the bonds releases ${fmt(-dH, 0)} kJ/mol (enthalpy, ΔH). But locking atoms together removes freedom: entropy changes by ${fmt(dS, 0)} J/mol·K, which at this temperature is worth ${fmt(TdS, 0)} kJ/mol. ΔG = ΔH − TΔS = ${fmt(dG, 0)} kJ/mol, so ${holds ? 'the molecules stay together' : 'the atoms prefer to fly apart'}. These are estimates.`));
      card.append(v);
      const ul = document.createElement('ul'); ul.className = 'facts';
      for (const { p } of list) {
        if (!p.th || !p.th.bondList.length) continue;
        const li = document.createElement('li');
        const bt = p.th.breakT;
        const btText = bt === Infinity ? 'holds past 200,000 K' : bt === 0 ? 'never holds' : `falls apart above ≈ ${fmt(bt, 0)} K`;
        li.append(T_('span', `${p.formula}: ${fmt(p.th.intact(T) * 100, 0)}% intact now`), T_('span', btText));
        ul.append(li);
      }
      card.append(ul);
    }

    for (const { p, n } of list) {
      const card = add(document.createElement('div')); card.className = 'mol-card';
      if (p.kind === 'metallic') {
        const syms = p.group.atoms.map((id) => labResult.res.atoms[id].el);
        const mp = syms.reduce((s, e) => s + (e.mp || 1000), 0) / syms.length, bp = syms.reduce((s, e) => s + (e.bp || 3000), 0) / syms.length;
        const pure = new Set(syms.map((e) => e.sym)).size === 1;
        card.append(T_('h3', `${p.formula}: ${pure ? 'a metal' : 'an alloy'}`));
        card.append(T_('p', 'Metal atoms do not form separate molecules. They pool their outer electrons into a shared sea (a metallic bond) and stack into a crystal lattice.', 'desc'));
        const state = T < mp ? 'solid' : T < bp ? 'liquid' : 'gas';
        card.append(T_('p', `At ${kelvinText(T)} it is a ${state} (melting point ≈ ${fmt(mp, 0)} K, boiling point ≈ ${fmt(bp, 0)} K${pure ? '' : ', averaged'}).`, 'lead'));
        continue;
      }
      const pc = p.canon && pcCache[p.canon];
      const title = pc && pc.cid > 0 ? (pc.title || pc.iupac) : null;
      card.append(T_('h3', `${n > 1 ? n + ' × ' : ''}${title ? title.charAt(0).toUpperCase() + title.slice(1) : p.formula}`));
      const badge = p.kind === 'ionic' ? 'ionic compound' : p.kind === 'atom' ? 'single atom' : 'covalent molecule';
      card.append(T_('p', `${p.formula} · ${badge}`, 'sub'));
      if (p.kind === 'atom') {
        const e = labResult.res.atoms[p.group.atoms[0]].el;
        card.append(T_('p', e.block === 'Noble gas' ? `${e.name} is a noble gas: its outer shell is full, so it does not bond.` : `${e.name} had nothing left to bond with.`, 'desc'));
        continue;
      }
      if (p.rd && p.rd.svg) { const d = document.createElement('div'); d.className = 'mol-svg'; d.innerHTML = p.rd.svg; card.append(d); }
      else if (p.rd && p.rd.valid === false) card.append(T_('p', 'RDKit says this arrangement breaks normal valence rules, so it would be very unusual.', 'desc'));
      if (pc && pc.cid > 0) {
        const kn = T_('p', '✅ Known to science: ', 'sub');
        const a = document.createElement('a'); a.href = `https://pubchem.ncbi.nlm.nih.gov/compound/${pc.cid}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = `PubChem CID ${pc.cid}`;
        kn.append(a); card.append(kn);
        if (pc.desc) card.append(T_('p', pc.desc.length > 420 ? pc.desc.slice(0, 420) + '…' : pc.desc, 'desc'));
      } else if (pc && pc.cid === 0) card.append(T_('p', '🔍 Not found in PubChem. This exact arrangement may be unknown, unstable, or a rare isomer.', 'sub'));
      else if (pc && pc.cid < 0) card.append(T_('p', 'PubChem could not be reached (offline?).', 'sub'));
      else card.append(T_('p', 'Asking PubChem…', 'sub'));
      if (p.group.radicals) card.append(T_('p', `It has ${p.group.radicals} unpaired electron${p.group.radicals > 1 ? 's' : ''}: a radical, so it is very reactive.`, 'desc'));
      if (p.kind === 'ionic') card.append(T_('p', 'As a solid, ions stack into a crystal lattice. The energies here are for one cluster of ions in the gas phase.', 'desc'));
      const bl = document.createElement('ul'); bl.className = 'facts';
      const seen = new Map();
      for (const b of p.th.bondList) {
        const A = labResult.res.atoms[b.a].el.sym, B = labResult.res.atoms[b.b].el.sym;
        const k = `${A < B ? A + '–' + B : B + '–' + A} ${b.ionic ? 'ionic' : ['', 'single', 'double', 'triple'][b.order]}`;
        if (!seen.has(k)) seen.set(k, { n: 0, kJ: b.kJ, est: b.estimated });
        seen.get(k).n++;
      }
      for (const [k, v] of seen) { const li = document.createElement('li'); li.append(T_('span', `${v.n} × ${k} bond`), T_('span', `${fmt(v.kJ)} kJ/mol${v.est ? ' (estimate)' : ''}`)); bl.append(li); }
      card.append(bl);
      const row = document.createElement('div'); row.className = 'row';
      const b3 = document.createElement('button'); b3.textContent = '🧊 View in 3D';
      b3.addEventListener('click', () => open3d(p, title));
      row.append(b3);
      card.append(row);
      card.append(T_('p', `SMILES: ${p.canon}`, 'smiles'));
    }
    add(T_('p', 'How it works: bonds come from electronegativity, oxidation states and valence rules; RDKit checks and draws the molecule; PubChem (NIH) is asked whether it is known, by structure only. Enthalpy uses average bond energies; entropy uses ideal-gas formulas (translation + rotation).', 'fine'));
  }

  // 3D viewer
  let viewer = null;
  async function open3d(p, title) {
    $('viewer3d').classList.remove('hidden');
    $('v3dTitle').textContent = title || p.formula;
    const note = $('v3dNote');
    note.textContent = 'Loading…';
    if (!viewer) viewer = window.$3Dmol.createViewer($('v3d'), { backgroundColor: '#0e1a33' });
    viewer.clear();
    let data = null, fmtName = 'sdf';
    const pc = pcCache[p.canon];
    if (pc && pc.cid > 0) {
      try { const r = await fetch(`${PUG}/compound/cid/${pc.cid}/record/SDF?record_type=3d`); if (r.ok) { data = await r.text(); note.textContent = '3D shape from PubChem. Drag to turn it, scroll to zoom.'; } } catch (e) { data = null; }
    }
    if (!data && p.rd && p.rd.molblock) { data = p.rd.molblock; note.textContent = 'No 3D record for this one, so this is the flat 2D layout. Drag to turn it.'; }
    if (!data) { note.textContent = 'No structure available.'; return; }
    viewer.addModel(data, fmtName);
    viewer.setStyle({}, { stick: { radius: 0.16 }, sphere: { scale: 0.3 } });
    viewer.zoomTo(); viewer.render(); viewer.spin('y', 0.5);
  }
  $('close3d').addEventListener('click', () => { $('viewer3d').classList.add('hidden'); if (viewer) viewer.spin(false); });

  // ---------- the reaction chamber ----------
  let instances = [];
  function resetChamber() {
    instances = [];
    if (!labResult) return;
    const atomsN = labResult.res.atoms.length;
    const copies = clamp(Math.floor(36 / Math.max(1, atomsN)), 1, 6);
    const { W, H } = labS;
    for (let c = 0; c < copies; c++) {
      for (const p of labResult.products) {
        const els = p.group.atoms.map((id) => labResult.res.atoms[id]);
        const inst = {
          p, u: Math.random(), fresh: true, x: 0, y: 0, vx: 0, vy: 0, rot: Math.random() * TAU, vr: 0,
          atoms: els.map((a) => ({ a, x: Math.random() * W, y: Math.random() * H * 0.7, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60 })),
        };
        if (p.kind === 'metallic') inst.grid = Math.ceil(Math.sqrt(els.length));
        instances.push(inst);
      }
    }
  }
  const radiusPx = (e) => clamp((e.radius || 180) / 9, 11, 26);
  function drawLab(now, dt) {
    const { ctx, W, H } = labS;
    if (!W) return;
    const T = labT;
    // background warms with temperature
    const heat = clamp((Math.log10(T) - 2.3) / 1.6, 0, 1);
    const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.7);
    g.addColorStop(0, `rgb(${lerp(20, 70, heat) | 0},${lerp(36, 30, heat) | 0},${lerp(74, 26, heat) | 0})`);
    g.addColorStop(1, '#08101f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!labResult) {
      ctx.fillStyle = 'rgba(243,241,234,0.6)'; ctx.font = '600 22px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Add atoms to start cooking', W / 2, H / 2); ctx.textAlign = 'left';
      return;
    }
    const floorY = H - 170; // keep clear of the temperature panel
    const speed = Math.sqrt(T / 300) * 40;
    const zoom = clamp(Math.min(W, H) / 700, 1, 2.4);
    const pxPerA = 30 * zoom;
    for (const inst of instances) { // place new molecules once the stage has a size
      if (!inst.fresh) continue;
      inst.fresh = false;
      inst.x = 80 + Math.random() * (W - 160); inst.y = 80 + Math.random() * (floorY - 120);
      inst.atoms.forEach((o) => { o.x = inst.x + (Math.random() - 0.5) * 40; o.y = inst.y + (Math.random() - 0.5) * 40; });
    }
    const bonds = labResult.res.bonds;
    for (const inst of instances) {
      const p = inst.p;
      let intact = false;
      if (p.kind === 'metallic') {
        const els = inst.atoms.map((o) => o.a.el);
        const mp = els.reduce((s, e) => s + (e.mp || 1000), 0) / els.length, bp = els.reduce((s, e) => s + (e.bp || 3000), 0) / els.length;
        inst.state = T < mp ? 'solid' : T < bp ? 'liquid' : 'gas';
        intact = inst.state !== 'gas';
      } else if (p.th && p.th.bondList.length) intact = inst.u < p.th.intact(T);
      const broke = inst.intact === true && !intact; // just fell apart: the atoms burst outward
      const massSum = p.th ? p.th.mass : 50;
      // move the whole molecule
      const jig = speed / Math.sqrt(Math.max(1, massSum) / 10);
      inst.vx += (Math.random() - 0.5) * jig * dt * 30; inst.vy += (Math.random() - 0.5) * jig * dt * 30;
      inst.vx *= 0.98; inst.vy *= 0.98;
      inst.x += inst.vx * dt; inst.y += inst.vy * dt;
      inst.vr += (Math.random() - 0.5) * dt * jig * 0.05; inst.vr *= 0.97; inst.rot += inst.vr * dt;
      if (inst.x < 60) { inst.x = 60; inst.vx = Math.abs(inst.vx); } if (inst.x > W - 60) { inst.x = W - 60; inst.vx = -Math.abs(inst.vx); }
      if (inst.y < 60) { inst.y = 60; inst.vy = Math.abs(inst.vy); } if (inst.y > floorY) { inst.y = floorY; inst.vy = -Math.abs(inst.vy); }
      const cos = Math.cos(inst.rot), sin = Math.sin(inst.rot);
      inst.atoms.forEach((o, i) => {
        let tx = null, ty = null;
        if (intact) {
          if (p.kind === 'metallic') {
            const gx = i % inst.grid, gy = Math.floor(i / inst.grid);
            const wob = inst.state === 'liquid' ? 9 : 2 * Math.sqrt(T / 300);
            tx = inst.x + (gx - inst.grid / 2) * 34 + Math.sin(now / 300 + i) * wob; ty = inst.y + (gy - inst.grid / 2) * 34 + Math.cos(now / 340 + i * 2) * wob;
          } else {
            const c = p.th.xy[p.group.atoms.indexOf(o.a.id)] || [0, 0];
            const vib = Math.sqrt(T / 300) * 1.2;
            const lx = c[0] * pxPerA, ly = -c[1] * pxPerA;
            tx = inst.x + lx * cos - ly * sin + Math.sin(now / 90 + i * 1.7) * vib; ty = inst.y + lx * sin + ly * cos + Math.cos(now / 80 + i) * vib;
          }
          o.x = lerp(o.x, tx, 0.18); o.y = lerp(o.y, ty, 0.18);
          o.vx = (tx - o.x) * 2; o.vy = (ty - o.y) * 2;
        } else { // a free atom: flies around faster when hot or light
          const v = speed * 2.2 / Math.sqrt((o.a.el.mass || 10) / 10);
          if (broke) { const dx = o.x - inst.x, dy = o.y - inst.y, d = Math.hypot(dx, dy) || 1; o.vx = dx / d * v * 1.3 + (Math.random() - 0.5) * v; o.vy = dy / d * v * 1.3 + (Math.random() - 0.5) * v; }
          o.vx += (Math.random() - 0.5) * v * dt * 8; o.vy += (Math.random() - 0.5) * v * dt * 8;
          const sp = Math.hypot(o.vx, o.vy), cap = v * 1.4 + 20;
          if (sp > cap) { o.vx *= cap / sp; o.vy *= cap / sp; }
          o.x += o.vx * dt; o.y += o.vy * dt;
          if (o.x < 20) { o.x = 20; o.vx = Math.abs(o.vx); } if (o.x > W - 20) { o.x = W - 20; o.vx = -Math.abs(o.vx); }
          if (o.y < 20) { o.y = 20; o.vy = Math.abs(o.vy); } if (o.y > floorY + 40) { o.y = floorY + 40; o.vy = -Math.abs(o.vy); }
        }
      });
      inst.intact = intact;
    }
    // bonds first, then atoms
    for (const inst of instances) {
      if (!inst.intact || inst.p.kind === 'metallic') continue;
      const ids = inst.p.group.atoms;
      for (const b of bonds) {
        const ia = ids.indexOf(b.a); if (ia < 0) continue;
        const ib = ids.indexOf(b.b); if (ib < 0) continue;
        const A = inst.atoms[ia], B = inst.atoms[ib];
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        ctx.strokeStyle = b.ionic ? 'rgba(243,241,234,0.35)' : 'rgba(243,241,234,0.75)';
        ctx.lineWidth = 3;
        ctx.setLineDash(b.ionic ? [5, 6] : []);
        const offs = b.order === 1 ? [0] : b.order === 2 ? [-3.5, 3.5] : [-6, 0, 6];
        for (const o of offs) { ctx.beginPath(); ctx.moveTo(A.x + nx * o, A.y + ny * o); ctx.lineTo(B.x + nx * o, B.y + ny * o); ctx.stroke(); }
        ctx.setLineDash([]);
      }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const inst of instances) {
      for (const o of inst.atoms) {
        const e = o.a.el, r = radiusPx(e) * zoom * 0.62;
        ctx.drawImage(ball(e.cpk.length === 6 ? e.cpk : 'B0B6C8'), o.x - r, o.y - r, r * 2, r * 2);
        ctx.fillStyle = lum(e.cpk) > 150 ? '#0b1426' : '#f3f1ea';
        ctx.font = `700 ${Math.round(r * 0.8)}px system-ui, sans-serif`;
        ctx.fillText(e.sym, o.x, o.y + 1);
        if (o.a.charge && inst.p.kind === 'ionic') {
          ctx.fillStyle = '#f0d39a'; ctx.font = `700 ${Math.round(r * 0.6)}px system-ui, sans-serif`;
          ctx.fillText(sup(Math.abs(o.a.charge) > 1 ? Math.abs(o.a.charge) + (o.a.charge > 0 ? '+' : '-') : o.a.charge > 0 ? '+' : '-'), o.x + r * 0.85, o.y - r * 0.85);
        }
      }
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  // =====================================================================
  // PERIODIC TABLE
  // =====================================================================
  let selected = EL[5];
  let tableT = 298;
  const STATE_COL = { solid: '#9CC3E6', liquid: '#F3C98B', gas: '#F2B6C9', unknown: '#7F8BA3' };
  function stateAt(e, T) {
    if (e.mp == null && e.bp == null) return 'unknown';
    if (e.mp != null && T < e.mp) return 'solid';
    if (e.bp != null && T < e.bp) return 'liquid';
    if (e.bp == null) return 'unknown';
    return 'gas';
  }
  function colourOf(e, mode) {
    if (mode === 'state') return STATE_COL[stateAt(e, tableT)];
    if (mode === 'en') {
      if (e.en == null) return '#7F8BA3';
      const k = clamp((e.en - 0.7) / 3.3, 0, 1);
      return `rgb(${lerp(110, 240, k) | 0},${lerp(170, 200, k) | 0},${lerp(240, 110, k) | 0})`;
    }
    if (mode === 'year') {
      const y = e.year === 'Ancient' ? 0 : parseInt(e.year, 10);
      if (!y) return '#F0D39A';
      const k = clamp((y - 1650) / 370, 0, 1);
      return `rgb(${lerp(160, 230, k) | 0},${lerp(220, 150, k) | 0},${lerp(200, 230, k) | 0})`;
    }
    return blockCol(e.block);
  }
  function buildBigTable() {
    const box = $('bigTable');
    box.textContent = '';
    const mode = $('colourBy').value;
    for (const e of EL) {
      const c = document.createElement('button');
      c.className = 'cell' + (e === selected ? ' sel' : '');
      c.style.gridRow = e.row; c.style.gridColumn = e.col;
      c.style.background = colourOf(e, mode);
      c.title = e.name;
      const zn = document.createElement('span'); zn.className = 'zn'; zn.textContent = e.z;
      const sy = document.createElement('span'); sy.className = 'sy'; sy.textContent = e.sym;
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name;
      c.append(zn, sy, nm);
      c.addEventListener('click', () => { selected = e; buildBigTable(); renderCard(); });
      box.append(c);
    }
    const gap = document.createElement('div'); gap.className = 'fgap'; gap.style.gridRow = 8; box.append(gap);
    const lg = $('legend'); lg.textContent = '';
    const entries = mode === 'state' ? Object.entries(STATE_COL) : mode === 'block' ? Object.entries(BLOCK_COL).map(([k, v]) => [k, '#' + v]) : mode === 'en' ? [['low (≈0.7)', 'rgb(110,170,240)'], ['high (≈4)', 'rgb(240,200,110)']] : [['ancient', '#F0D39A'], ['1650', 'rgb(160,220,200)'], ['2020', 'rgb(230,150,230)']];
    for (const [k, v] of entries) { const s = document.createElement('span'); s.style.setProperty('--c', v); s.textContent = k; lg.append(s); }
  }
  function renderCard() {
    const e = selected, box = $('elementCard');
    box.textContent = '';
    const big = document.createElement('div'); big.className = 'big-sym'; big.textContent = e.sym;
    const h = document.createElement('h2'); h.textContent = e.name;
    box.append(big, h, T_('p', `${e.block} · atomic number ${e.z}`, 'sub'));
    const ul = document.createElement('ul'); ul.className = 'facts';
    const rows = [
      ['Atomic mass', e.mass != null ? `${fmt(e.mass, 3)} u` : '–'],
      ['Discovered', e.year === 'Ancient' ? 'Known since ancient times' : e.year],
      ['State at room temperature', e.state || '–'],
      ['Melting point', e.mp != null ? kelvinText(e.mp) : '–'],
      ['Boiling point', e.bp != null ? kelvinText(e.bp) : '–'],
      ['Density', e.density != null ? `${e.density} g/cm³` : '–'],
      ['Electronegativity', e.en != null ? e.en : '–'],
      ['Ionization energy', e.ie != null ? `${e.ie} eV` : '–'],
      ['Electron affinity', e.ea != null ? `${e.ea} eV` : '–'],
      ['Oxidation states', e.ox.length ? e.ox.map((x) => (x > 0 ? '+' + x : String(x))).join(', ') : '–'],
      ['Electron configuration', e.config || '–'],
      ['Most stable isotope (about)', `${e.name}-${e.z + Nuc.bestN(e.z)}`],
    ];
    rows.forEach(([k, v]) => { const li = document.createElement('li'); li.append(T_('span', k), T_('span', String(v))); ul.append(li); });
    box.append(ul);
    const row = document.createElement('div'); row.className = 'row';
    const b1 = document.createElement('button'); b1.className = 'primary'; b1.textContent = '⚛️ Build it in the Forge';
    b1.addEventListener('click', () => { setForge({ Z: e.z, N: Nuc.bestN(e.z), E: e.z, P: 0 }); openTab('forge'); });
    const b2 = document.createElement('button'); b2.textContent = '🧪 Add to the Molecule Lab';
    b2.addEventListener('click', () => { addAtom(e.sym, 1); openTab('lab'); });
    row.append(b1, b2); box.append(row);
    box.append(T_('p', 'Element data: PubChem (NIH), public domain.', 'fine'));
  }
  $('colourBy').addEventListener('change', () => { $('tableTempWrap').classList.toggle('hidden', $('colourBy').value !== 'state'); buildBigTable(); });
  $('tableTemp').addEventListener('input', () => { tableT = sliderToT(+$('tableTemp').value); $('tableTempOut').textContent = kelvinText(tableT); buildBigTable(); });

  // ---------- start ----------
  buildMiniTable();
  buildBigTable();
  renderCard();
  $('tableTemp').value = tToSlider(298); $('tableTempOut').textContent = kelvinText(298);
  setForge({ Z: 1, N: 0, E: 1, P: 0 });
  Object.assign(pot, { H: 2, O: 1 });
  setT(298);
  computeLab();
  resizeAll();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (tab === 'forge') drawForge(now);
    else if (tab === 'lab') drawLab(now, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__kitchen = { setForge, addAtom, pot, computeLab, openTab, setT, forgeState };
})();
