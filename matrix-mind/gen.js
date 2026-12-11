/* Matrix Mind puzzle generator: 3×3 visual matrices in the style of classic reasoning tests.
 * Each attribute (shape, number, fill, colour, size, turn) follows one rule across the rows:
 * constant, step (goes up or down by one), or "all three" (each row holds the same three values).
 * The bottom-right cell is hidden; five wrong options each break exactly one rule. */
(function (global) {
  'use strict';
  const ATTRS = {
    shape: { values: 5, names: ['circle', 'square', 'triangle', 'star', 'hexagon'] },
    count: { values: 4, names: ['one', 'two', 'three', 'four'] },
    fill: { values: 3, names: ['outlined', 'striped', 'solid'] },
    colour: { values: 3, names: ['gold', 'teal', 'coral'] },
    size: { values: 3, names: ['small', 'medium', 'large'] },
    turn: { values: 4, names: ['upright', 'turned 45°', 'turned 90°', 'turned 135°'] },
  };
  const ORDER = ['count', 'colour', 'fill', 'shape', 'size', 'turn'];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const shuffle = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /** How many attributes change, by question number (0-based). */
  const activeFor = (q) => (q < 3 ? 1 : q < 7 ? 2 : q < 11 ? 3 : 4);

  function makeRule(r, attr, offset) {
    const off = offset || 0;
    const n = ATTRS[attr].values - off;
    const kinds = n >= 3 ? ['step', 'three', 'row'] : ['row'];
    const kind = pick(r, kinds);
    if (kind === 'step') {
      const dir = r() < 0.5 ? 1 : -1;
      // each row starts somewhere that leaves room for two steps
      const starts = [0, 1, 2].map(() => (dir > 0 ? Math.floor(r() * (n - 2)) : 2 + Math.floor(r() * (n - 2))));
      return { attr, kind, dir, starts, at: (row, col) => off + starts[row] + dir * col };
    }
    if (kind === 'three') {
      const vals = shuffle(r, [...Array(n).keys()].map((v) => v + off)).slice(0, 3);
      const shift = r() < 0.5 ? 1 : 2;
      return { attr, kind, vals, at: (row, col) => vals[(col + row * shift) % 3] };
    }
    // "row": the same within a row, different between rows
    const vals = shuffle(r, [...Array(n).keys()].map((v) => v + off)).slice(0, 3);
    return { attr, kind, vals, at: (row) => vals[row] };
  }

  function puzzle(seed, q) {
    const r = rng(seed * 31 + q * 7919 + 17);
    const nActive = activeFor(q);
    let attrs = shuffle(r, ORDER).slice(0, nActive);
    const fixed = {};
    // circles look the same at every angle, so if turning matters, never use circles
    const turnActive = attrs.includes('turn');
    for (const a of ORDER) if (!attrs.includes(a)) fixed[a] = Math.floor(r() * ATTRS[a].values);
    if (turnActive && !attrs.includes('shape') && fixed.shape === 0) fixed.shape = 1 + Math.floor(r() * 4);
    const rules = attrs.map((a) => makeRule(r, a, a === 'shape' && turnActive ? 1 : 0)); // no circles when turning matters
    const cell = (row, col) => {
      const c = Object.assign({}, fixed);
      for (const rule of rules) c[rule.attr] = rule.at(row, col);
      return c;
    };
    const grid = [];
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) grid.push(cell(row, col));
    const answer = grid[8];
    // wrong options: change exactly one attribute to a value that appears elsewhere in the puzzle
    const key = (c) => ORDER.map((a) => c[a]).join(',');
    const seen = new Set([key(answer)]);
    const options = [answer];
    let guard = 0;
    while (options.length < 6 && guard++ < 300) {
      const useActive = r() < 0.8 || !Object.keys(fixed).length;
      const attr = useActive ? pick(r, attrs) : pick(r, Object.keys(fixed));
      const pool = [...new Set(grid.map((g) => g[attr]))];
      let v = pick(r, pool.length > 1 ? pool : [...Array(ATTRS[attr].values).keys()]);
      if (v === answer[attr]) v = (v + 1 + Math.floor(r() * (ATTRS[attr].values - 1))) % ATTRS[attr].values;
      const o = Object.assign({}, answer, { [attr]: v });
      if (turnActive && o.shape === 0) continue;
      const k = key(o);
      if (seen.has(k)) continue;
      seen.add(k); options.push(o);
    }
    const order = shuffle(r, options.map((_, i) => i));
    return { q, grid, options: order.map((i) => options[i]), correct: order.indexOf(0), rules, difficulty: nActive };
  }

  function explain(rule) {
    const A = ATTRS[rule.attr];
    const name = { shape: 'Shape', count: 'Number of shapes', fill: 'Fill', colour: 'Colour', size: 'Size', turn: 'Turn' }[rule.attr];
    if (rule.kind === 'step') return `${name}: goes ${rule.dir > 0 ? 'up' : 'down'} by one step along each row.`;
    if (rule.kind === 'three') return `${name}: every row contains ${rule.vals.map((v) => A.names[v]).join(', ')}, each once.`;
    return `${name}: stays the same along a row (${rule.vals.map((v) => A.names[v]).join(' / ')}).`;
  }

  global.MatrixGen = { puzzle, explain, ATTRS, ORDER, QUESTIONS: 15 };
})(typeof window !== 'undefined' ? window : globalThis);
