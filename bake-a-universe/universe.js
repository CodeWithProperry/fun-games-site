/* Bake a Universe: the deterministic model.
 * Three dials + a seed -> one outcome. No drawing here, so the same link
 * always bakes the same universe. */
(function (global) {
  'use strict';

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  function smooth(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const OUTCOMES = {
    // Okabe-Ito hues (colour-blind safe), lightened for a navy background; always shown with the icon
    LIGHT: { title: 'A Universe of Pure Light', emoji: '✨', color: '#f0e442' },
    FREEZE: { title: 'The Big Freeze', emoji: '🧊', color: '#56b4e9' },
    CRUNCH: { title: 'The Big Crunch', emoji: '💥', color: '#e69f00' },
    BARREN: { title: 'Galaxies, but No One Home', emoji: '🌌', color: '#d68bb8' },
    LIFE: { title: 'A Pale Blue Dot', emoji: '🌍', color: '#35c495' },
  };

  const ADJ = ['Velvet', 'Humming', 'Quiet', 'Restless', 'Gilded', 'Lonely', 'Dancing', 'Hollow',
    'Tangled', 'Patient', 'Wild', 'Silver', 'Drowsy', 'Burning', 'Gentle', 'Curious', 'Amber', 'Shy'];
  const NOUN = {
    LIGHT: ['Glow', 'Shine', 'Dawn', 'Halo'],
    FREEZE: ['Drift', 'Frost', 'Silence', 'Hush'],
    CRUNCH: ['Collapse', 'Heartbeat', 'Fist', 'Echo'],
    BARREN: ['Spiral', 'Archipelago', 'Lantern', 'Orchard'],
    LIFE: ['Garden', 'Cradle', 'Harbor', 'Hearth'],
  };

  const hex = (n) => (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  const randomSeed = () => Math.floor(Math.random() * 0xffffff);

  function encode(p) { return `${hex(p.seed)}.${p.matter}.${p.expansion}.${p.gravity}`; }
  function decode(code) {
    const m = /^([0-9a-f]{1,6})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(String(code || '').trim());
    if (!m) return null;
    const v = [m[2], m[3], m[4]].map(Number);
    if (v.some((x) => x > 100)) return null;
    return { seed: parseInt(m[1], 16), matter: v[0], expansion: v[1], gravity: v[2] };
  }

  function big(n) {
    if (n <= 0) return 'none';
    if (n >= 1e9) return `${Math.round(n / 1e9)} billion`;
    if (n >= 1e6) return `${Math.round(n / 1e6)} million`;
    return String(Math.round(n));
  }

  function bake(p) {
    const r = rng(p.seed);
    const s = smooth(8, 70, p.matter);        // share of matter that survives annihilation
    const b = p.gravity - p.expansion;         // the tug-of-war: >0 gravity winning
    const habit = Math.exp(-((b / 11) ** 2)) * smooth(0.15, 0.6, s) *
      Math.exp(-(((p.gravity - 52) / 24) ** 2)); // stars must live long enough
    const roll = r();

    let outcome;
    if (s < 0.06) outcome = 'LIGHT';
    else if (b < -35) outcome = 'FREEZE';
    else if (b > 35) outcome = 'CRUNCH';
    else outcome = roll < Math.min(0.75, habit * habit * 0.75) ? 'LIFE' : 'BARREN';

    const clump = outcome === 'LIGHT' ? 0
      : outcome === 'FREEZE' ? 0.12 + 0.1 * smooth(-100, -35, b)
        : outcome === 'CRUNCH' ? 1 : 1 - 0.6 * Math.abs(b) / 35;
    const halos = outcome === 'LIGHT' ? 0 : 5 + Math.floor(r() * 8);
    const snRate = p.gravity > 75 ? 0.3 : 0.05;
    const name = `The ${ADJ[Math.floor(r() * ADJ.length)]} ${NOUN[outcome][Math.floor(r() * NOUN[outcome].length)]}`;

    let galaxies = 0;
    if (outcome === 'CRUNCH') galaxies = s * 8e10 * (0.5 + r());
    else if (outcome === 'LIFE' || outcome === 'BARREN') galaxies = clump * s * 2.2e11 * (0.6 + 0.8 * r());
    const crunchAge = Math.round(4 + 36 * (1 - smooth(35, 100, b)));

    let why;
    switch (outcome) {
      case 'LIGHT': why = 'Matter and antimatter were too evenly matched, so they annihilated each other completely. Only light was left. Nudge "Matter vs antimatter" to the right.'; break;
      case 'FREEZE': why = 'Space stretched faster than gravity could pull gas together. No galaxies formed and everything drifted apart into the cold. Lower expansion or raise gravity.'; break;
      case 'CRUNCH': why = 'Gravity won the tug-of-war. Expansion slowed, reversed, and everything fell back into a single point. Raise expansion or lower gravity.'; break;
      case 'LIFE': why = 'Expansion and gravity were nearly balanced, enough matter survived, and stars lived long enough for a planet to grow life.'; break;
      default:
        if (p.gravity > 75) why = 'Strong gravity made stars burn hot and die young, before life had time to start. Try a little less gravity.';
        else if (Math.abs(b) >= 15) why = 'Expansion and gravity were a bit out of balance, so galaxies were thin and sparse. Bring the two dials closer together.';
        else if (s < 0.4) why = 'Too little matter survived the annihilation, so very few planets formed. Nudge "Matter vs antimatter" right.';
        else why = 'Everything was nearly right. Life is just rare. Same dials with a new 🎲 seed might do it.';
    }

    const matterWord = s < 0.06 ? 'none' : s < 0.3 ? 'a trace' : s < 0.7 ? 'some' : 'plenty';
    const fate = { LIGHT: 'Glows forever, empty', FREEZE: 'Drifts apart into the cold', CRUNCH: `Collapsed after ${crunchAge} billion years`, BARREN: 'Keeps gently expanding', LIFE: 'Keeps gently expanding' }[outcome];
    const stats = [
      ['Leftover matter', matterWord],
      ['Galaxies', outcome === 'FREEZE' ? 'none (gas never clumped)' : big(galaxies)],
      ['Fate', fate],
      ['Worlds with life we found', outcome === 'LIFE' ? '1, and it\'s looking back' : '0'],
    ];
    const snapAt = { LIGHT: 14, FREEZE: 27, CRUNCH: 33, BARREN: 41, LIFE: 41 }[outcome];

    return Object.assign({}, p, OUTCOMES[outcome], {
      code: encode(p), hex: hex(p.seed), s, b, habit, outcome, clump, halos, snRate,
      name, why, stats, snapAt,
    });
  }

  global.Universe = { rng, smooth, bake, encode, decode, randomSeed, hex, OUTCOMES };
})(window);
