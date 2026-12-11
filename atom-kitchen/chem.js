/* Atom Kitchen chemistry engine.
 * build(counts) decides how ANY set of atoms bonds (ionic, covalent or metallic) using
 * electronegativity, oxidation states and valence rules, and returns molecules as graphs.
 * thermo() estimates enthalpy from bond energies and entropy from ideal-gas statistical
 * mechanics (Sackur-Tetrode translational + rigid-rotor rotational), then ΔG = ΔH − TΔS. */
(function (global) {
  'use strict';
  const EL = global.ELEMENTS;
  const bySym = {};
  EL.forEach((e) => { bySym[e.sym] = e; });

  const R = 8.314462618, kB = 1.380649e-23, h = 6.62607015e-34, amu = 1.66053906660e-27, P0 = 1e5;
  const NONMETAL = new Set(['Nonmetal', 'Halogen', 'Noble gas', 'Metalloid']);
  const isNonmetal = (e) => NONMETAL.has(e.block);
  const isNoble = (e) => e.block === 'Noble gas';
  const chi = (e) => (e.en == null ? 1.5 : e.en);

  const COVALENT_VALENCE = {
    H: [1], B: [3], C: [4], N: [3], O: [2], F: [1], Si: [4], P: [3, 5], S: [2, 4, 6], Cl: [1, 3, 5, 7],
    Ge: [4], As: [3, 5], Se: [2, 4, 6], Br: [1, 3, 5], Sb: [3, 5], Te: [2, 4, 6], I: [1, 3, 5, 7],
    At: [1], Po: [2, 4], He: [0], Ne: [0], Ar: [0], Kr: [0, 2], Xe: [0, 2, 4, 6], Rn: [0, 2], Og: [0],
  };
  function valenceOptions(e) {
    if (COVALENT_VALENCE[e.sym]) return COVALENT_VALENCE[e.sym].slice();
    const pos = [...new Set(e.ox.filter((x) => x > 0))];
    return pos.length ? pos : [1];
  }

  // Average bond enthalpies in kJ/mol (common textbook values). [a, b, order, kJ/mol]
  const TABLE = [
    ['H', 'H', 1, 436], ['C', 'H', 1, 413], ['N', 'H', 1, 391], ['O', 'H', 1, 463], ['F', 'H', 1, 565],
    ['Cl', 'H', 1, 431], ['Br', 'H', 1, 366], ['I', 'H', 1, 299], ['S', 'H', 1, 363], ['Si', 'H', 1, 318],
    ['P', 'H', 1, 322], ['B', 'H', 1, 389], ['Se', 'H', 1, 276], ['Ge', 'H', 1, 288],
    ['C', 'C', 1, 348], ['C', 'N', 1, 305], ['C', 'O', 1, 358], ['C', 'F', 1, 485], ['C', 'Cl', 1, 328],
    ['C', 'Br', 1, 276], ['C', 'I', 1, 240], ['C', 'S', 1, 259], ['C', 'Si', 1, 301], ['C', 'P', 1, 264],
    ['N', 'N', 1, 163], ['N', 'O', 1, 201], ['N', 'F', 1, 272], ['N', 'Cl', 1, 200],
    ['O', 'O', 1, 146], ['O', 'F', 1, 190], ['O', 'Cl', 1, 203], ['O', 'Si', 1, 452], ['O', 'P', 1, 335], ['O', 'S', 1, 265],
    ['F', 'F', 1, 155], ['Cl', 'Cl', 1, 242], ['Br', 'Br', 1, 193], ['I', 'I', 1, 151], ['Cl', 'F', 1, 253],
    ['Br', 'Cl', 1, 218], ['Cl', 'I', 1, 208], ['F', 'S', 1, 327], ['Cl', 'S', 1, 253], ['F', 'Si', 1, 565],
    ['Cl', 'Si', 1, 381], ['F', 'P', 1, 490], ['Cl', 'P', 1, 326], ['B', 'F', 1, 613], ['B', 'Cl', 1, 456],
    ['F', 'Xe', 1, 133], ['S', 'S', 1, 266], ['P', 'P', 1, 201], ['Si', 'Si', 1, 226], ['Se', 'Se', 1, 172],
    ['B', 'B', 1, 293], ['Li', 'Li', 1, 105], ['Na', 'Na', 1, 72], ['K', 'K', 1, 49], ['Ge', 'Ge', 1, 188],
    ['As', 'As', 1, 146], ['Sn', 'Sn', 1, 146], ['Te', 'Te', 1, 126], ['Sb', 'Sb', 1, 121],
    ['C', 'C', 2, 614], ['C', 'N', 2, 615], ['C', 'O', 2, 799], ['N', 'N', 2, 418], ['N', 'O', 2, 607],
    ['O', 'O', 2, 495], ['C', 'S', 2, 573], ['O', 'S', 2, 523], ['O', 'P', 2, 544], ['S', 'S', 2, 425],
    ['C', 'C', 3, 839], ['C', 'N', 3, 891], ['C', 'O', 3, 1072], ['N', 'N', 3, 941],
  ];
  const key = (a, b, o) => (a < b ? a + '-' + b : b + '-' + a) + o;
  const BOND = {};
  TABLE.forEach(([a, b, o, v]) => { BOND[key(a, b, o)] = v; });

  /** Bond enthalpy in kJ/mol; table value, otherwise Pauling's electronegativity estimate. */
  function bondEnergy(ea, eb, order, ionic) {
    const t = BOND[key(ea.sym, eb.sym, order)];
    if (t) return { kJ: t, estimated: false };
    const self = (e) => BOND[key(e.sym, e.sym, 1)] || (isNonmetal(e) ? 150 : 80);
    const d = Math.abs(chi(ea) - chi(eb));
    let single = BOND[key(ea.sym, eb.sym, 1)] || (0.5 * (self(ea) + self(eb)) + (ionic || d >= 1.6 ? 48 : 96.5) * d * d);
    const f = order === 1 ? 1 : order === 2 ? 1.75 : 2.4;
    return { kJ: Math.round(single * f), estimated: true };
  }

  // approximate covalent radii (Å) for bond lengths; others scaled from the van der Waals radius
  const RCOV = { H: 0.31, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.2, I: 1.39, Xe: 1.40, Na: 1.66, K: 2.03, Li: 1.28, Mg: 1.41, Ca: 1.76, Al: 1.21 };
  const rcov = (e) => RCOV[e.sym] || (e.radius ? e.radius / 100 * 0.6 : 1.3);

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  /** rng for "Rearrange": shuffles tie-breaks so a different isomer can appear */
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function build(counts, seed) {
    const rnd = makeRng(seed || 1);
    const atoms = [];
    for (const [sym, n] of Object.entries(counts)) for (let i = 0; i < n; i++) atoms.push({ id: atoms.length, el: bySym[sym], charge: 0 });
    const res = { atoms, bonds: [], groups: [], notes: [] };
    if (!atoms.length) return res;
    let pool = atoms.slice();

    // 1. ionic: metals hand electrons to strongly electronegative non-metals
    const metals = [...new Set(pool.filter((a) => !isNonmetal(a.el)).map((a) => a.el.sym))];
    const nonmetals = [...new Set(pool.filter((a) => isNonmetal(a.el) && !isNoble(a.el)).map((a) => a.el.sym))];
    const pairs = [];
    for (const m of metals) for (const x of nonmetals) {
      const d = chi(bySym[x]) - chi(bySym[m]);
      const xCharge = (bySym[x].ox.filter((o) => o < 0)[0] || 0) * -1;
      if (d >= 1.2 && xCharge > 0) pairs.push([m, x, d, xCharge]);
    }
    pairs.sort((p, q) => q[2] - p[2]);
    for (const [m, x, , xc] of pairs) {
      const mc = bySym[m].ox.find((o) => o > 0) || 1;
      const g = gcd(mc, xc), nm = xc / g, nx = mc / g;
      for (;;) {
        const ms = pool.filter((a) => a.el.sym === m), xs = pool.filter((a) => a.el.sym === x);
        if (ms.length < nm || xs.length < nx) break;
        const unit = ms.slice(0, nm).concat(xs.slice(0, nx));
        unit.forEach((a) => { a.charge = a.el.sym === m ? mc : -xc; });
        // each anion touches a cation, so the unit holds together as one gas-phase "ion cluster"
        xs.slice(0, nx).forEach((xa, i) => res.bonds.push({ a: ms[i % nm].id, b: xa.id, order: 1, ionic: true }));
        pool = pool.filter((a) => !unit.includes(a));
        res.groups.push({ kind: 'ionic', atoms: unit.map((a) => a.id) });
      }
    }

    // 2. metallic: metals with no non-metal partner left pool their electrons
    const leftNon = pool.filter((a) => isNonmetal(a.el));
    const leftMetal = pool.filter((a) => !isNonmetal(a.el));
    let covalentPool = pool;
    if (leftMetal.length && !leftNon.length) {
      res.groups.push({ kind: 'metallic', atoms: leftMetal.map((a) => a.id) });
      covalentPool = [];
    }

    // 3. covalent: share electrons until every atom's valence is used
    covalent(covalentPool, res, rnd);

    // connected components become molecules
    const comp = components(atoms, res.bonds);
    for (const ids of comp) {
      if (res.groups.some((g) => g.kind === 'metallic' && g.atoms.includes(ids[0]))) continue;
      if (res.groups.some((g) => g.kind === 'ionic' && g.atoms.includes(ids[0]))) continue;
      res.groups.push({ kind: ids.length === 1 ? 'atom' : 'molecule', atoms: ids });
    }
    for (const g of res.groups) {
      g.radicals = g.atoms.reduce((s, id) => s + Math.max(0, atoms[id].free || 0), 0);
      g.formula = formula(g.atoms.map((id) => atoms[id].el.sym));
    }
    return res;
  }

  function covalent(list, res, rnd) {
    if (!list.length) return;
    const hasFO = list.some((a) => a.el.sym === 'F' || a.el.sym === 'O');
    for (const a of list) {
      a.opts = valenceOptions(a.el);
      if (isNoble(a.el)) a.opts = hasFO ? a.opts.filter((v) => v > 0) : [0];
      if (!a.opts.length) a.opts = [0];
      a.vi = 0; a.val = a.opts[0]; a.free = a.val; a.tie = rnd();
    }
    // give central atoms enough room for the terminal atoms (e.g. sulfur needs 6 bonds in SF₆)
    for (let guard = 0; guard < 40; guard++) {
      const term = list.filter((a) => a.val === 1).length;
      const cen = list.filter((a) => a.val > 1);
      const cap = cen.reduce((s, a) => s + a.val, 0);
      if (!cen.length || cap >= term + 2 * (cen.length - 1)) break;
      const bump = cen.filter((a) => a.vi < a.opts.length - 1).sort((p, q) => chi(p.el) - chi(q.el))[0];
      if (!bump) break;
      bump.vi++; bump.val = bump.opts[bump.vi]; bump.free = bump.val;
    }
    const order = list.slice().sort((p, q) => (q.val - p.val) || (chi(p.el) - chi(q.el)) || (p.tie - q.tie));
    const placed = [];
    const bondOf = (a, b) => res.bonds.find((x) => (x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id));
    const addBond = (a, b) => { res.bonds.push({ a: a.id, b: b.id, order: 1 }); a.free--; b.free--; };
    for (const a of order) {
      if (a.val > 0) {
        const targets = placed.filter((p) => p.free > 0);
        if (targets.length) {
          targets.sort((p, q) => (q.free - p.free) || (chi(p.el) - chi(q.el)) || (q.placedAt - p.placedAt));
          addBond(a, targets[0]);
        }
      }
      a.placedAt = placed.length;
      placed.push(a);
    }
    const byId = (id) => list.find((x) => x.id === id);
    const upgrade = () => {
      for (let changed = true; changed;) {
        changed = false;
        const cand = res.bonds.filter((b) => !b.ionic && b.order < 3 && byId(b.a) && byId(b.b) && byId(b.a).free > 0 && byId(b.b).free > 0)
          .sort((p, q) => Math.min(byId(q.a).free, byId(q.b).free) - Math.min(byId(p.a).free, byId(p.b).free));
        if (cand.length) { const b = cand[0]; b.order++; byId(b.a).free--; byId(b.b).free--; changed = true; }
      }
    };
    upgrade();
    // an atom next to unpaired electrons may use a higher valence (S in SO₂, P in PCl₅)
    for (let guard = 0; guard < 20; guard++) {
      const lonely = list.filter((a) => a.free > 0);
      if (!lonely.length) break;
      const host = list.find((a) => a.vi < a.opts.length - 1 && lonely.some((l) => l !== a && bondOf(a, l)));
      if (!host) break;
      host.vi++; const add = host.opts[host.vi] - host.val; host.val += add; host.free += add;
      upgrade();
    }
    // two unpaired electrons next to O or N: share one of its lone pairs instead (C≡O as [C-]#[O+])
    for (const a of list) {
      if (a.free !== 2) continue;
      const nb = res.bonds.find((b) => !b.ionic && b.order < 3 && (b.a === a.id || b.b === a.id) &&
        ['O', 'N'].includes(byId(b.a === a.id ? b.b : b.a).el.sym) && byId(b.a === a.id ? b.b : b.a).charge === 0);
      if (!nb) continue;
      const other = byId(nb.a === a.id ? nb.b : nb.a);
      nb.order++; a.free = 0; a.charge = -1; other.charge = 1;
    }
    // still unpaired: close a ring or link fragments
    for (let guard = 0; guard < 20; guard++) {
      const lonely = list.filter((a) => a.free > 0);
      let done = false;
      for (let i = 0; i < lonely.length && !done; i++) {
        for (let j = i + 1; j < lonely.length && !done; j++) {
          if (!bondOf(lonely[i], lonely[j])) { addBond(lonely[i], lonely[j]); done = true; }
        }
      }
      if (!done) break;
      upgrade();
    }
  }

  function components(atoms, bonds) {
    const parent = atoms.map((a) => a.id);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    bonds.forEach((b) => { parent[find(b.a)] = find(b.b); });
    const groups = {};
    atoms.forEach((a) => { const r = find(a.id); (groups[r] = groups[r] || []).push(a.id); });
    return Object.values(groups);
  }

  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  function formula(syms) { // Hill order: C, H, then alphabetical
    const c = {};
    syms.forEach((s) => { c[s] = (c[s] || 0) + 1; });
    let keys;
    if (c.C && Object.keys(c).length > 1) { // organic: C, H, then alphabetical (Hill order)
      keys = Object.keys(c).sort((a, b) => {
        if (a === 'C') return -1; if (b === 'C') return 1; if (a === 'H') return -1; if (b === 'H') return 1;
        return a.localeCompare(b);
      });
    } else { // inorganic: the more metallic element first (NaCl, SF₆); H first only in acids and water (HCl, H₂O)
      const others = Object.keys(c).filter((s) => s !== 'H');
      const acid = others.length && others.every((s) => [16, 17].includes(bySym[s].group));
      keys = others.sort((a, b) => chi(bySym[a]) - chi(bySym[b]));
      if (c.H) { if (acid) keys.unshift('H'); else keys.push('H'); }
    }
    return keys.map((k) => k + (c[k] > 1 ? String(c[k]).split('').map((d) => SUB[+d]).join('') : '')).join('');
  }

  /** SMILES for one group. Ionic groups are written as separate ions ([Na+].[Cl-]). */
  function smiles(res, group, withIonBonds) {
    const atoms = res.atoms;
    const ids = group.atoms;
    const bonds = res.bonds.filter((b) => ids.includes(b.a) && (withIonBonds || !b.ionic));
    const adj = new Map(ids.map((i) => [i, []]));
    bonds.forEach((b) => { adj.get(b.a).push({ to: b.b, b }); adj.get(b.b).push({ to: b.a, b }); });
    const bracket = (i) => {
      const a = atoms[i];
      const c = a.charge && !(withIonBonds && group.kind === 'ionic') ?(a.charge > 0 ? '+' : '-') + (Math.abs(a.charge) > 1 ? Math.abs(a.charge) : '') : '';
      return '[' + a.el.sym + c + ']';
    };
    const bch = (o) => (o === 2 ? '=' : o === 3 ? '#' : '');
    const visited = new Set(), tree = new Set(), ring = new Set(), order = [];
    const dfs = (u, pb) => {
      visited.add(u);
      for (const e of adj.get(u)) {
        if (e.b === pb) continue;
        if (!visited.has(e.to)) { tree.add(e.b); dfs(e.to, e.b); } else if (!tree.has(e.b)) ring.add(e.b);
      }
    };
    const open = new Map();
    let digit = 1;
    const seen = new Set();
    const emit = (u, pb) => {
      seen.add(u); order.push(u);
      let s = bracket(u);
      for (const e of adj.get(u)) {
        if (!ring.has(e.b)) continue;
        if (open.has(e.b)) { const d = open.get(e.b); s += bch(e.b.order) + (d < 10 ? d : '%' + d); open.delete(e.b); }
        else if (!seen.has(e.to)) { const d = digit++; open.set(e.b, d); s += d < 10 ? d : '%' + d; }
      }
      const kids = adj.get(u).filter((e) => tree.has(e.b) && e.b !== pb && !seen.has(e.to));
      kids.forEach((e, k) => { const sub = bch(e.b.order) + emit(e.to, e.b); s += k < kids.length - 1 ? '(' + sub + ')' : sub; });
      return s;
    };
    const parts = [];
    for (const start of ids.slice().sort((p, q) => (atoms[p].el.sym === 'H') - (atoms[q].el.sym === 'H'))) {
      if (visited.has(start)) continue;
      dfs(start, null);
      parts.push(emit(start, null));
    }
    return { smiles: parts.join('.'), order };
  }

  // ---------- thermodynamics ----------
  /** Ground-state degeneracy 2J+1 of a free atom from Hund's rules (s and p outer shells; others 1). */
  function groundDegeneracy(e) {
    const m = /(\d)([sp])(\d+)(?!.*\d[spdf]\d)/.exec((e.config || '').replace(/\(.*\)/, ''));
    if (!m) return 1;
    const l = m[2] === 's' ? 0 : 1, n = +m[3], orbitals = 2 * l + 1;
    if (n === 0 || n === 2 * orbitals) return 1;
    const unpaired = n <= orbitals ? n : 2 * orbitals - n;
    const S = unpaired / 2;
    // total orbital angular momentum L of the filled m_l slots
    const mls = []; for (let ml = l; ml >= -l; ml--) mls.push(ml);
    let L = 0;
    for (let i = 0; i < n; i++) L += mls[i % orbitals];
    L = Math.abs(L);
    const J = n <= orbitals ? Math.abs(L - S) : L + S; // less than half full: J = |L−S|; more: J = L+S
    return Math.round(2 * J + 1);
  }
  function sTrans(massAmu, T) {
    const m = massAmu * amu;
    return R * (Math.log(Math.pow(2 * Math.PI * m * kB * T / (h * h), 1.5) * kB * T / P0) + 2.5);
  }
  /** Rotational entropy from 2D coordinates (Å) of the molecule. */
  function sRot(coords, masses, T, symmetric) {
    const n = coords.length;
    if (n < 2) return 0;
    let M = 0, cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { M += masses[i]; cx += masses[i] * coords[i][0]; cy += masses[i] * coords[i][1]; }
    cx /= M; cy /= M;
    let ixx = 0, iyy = 0, ixy = 0;
    for (let i = 0; i < n; i++) {
      const x = coords[i][0] - cx, y = coords[i][1] - cy;
      ixx += masses[i] * y * y; iyy += masses[i] * x * x; ixy -= masses[i] * x * y;
    }
    const tr = ixx + iyy, det = ixx * iyy - ixy * ixy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const iA = tr / 2 - disc, iB = tr / 2 + disc, iC = iA + iB; // amu·Å²
    const toSI = amu * 1e-20;
    const theta = (I) => h * h / (8 * Math.PI * Math.PI * I * toSI * kB);
    const sigma = symmetric ? 2 : 1;
    if (iA < 1e-3 * iB) return R * (Math.log(T / (sigma * theta(iB))) + 1); // linear
    return R * (Math.log(Math.sqrt(Math.PI) / sigma * Math.pow(T, 1.5) / Math.sqrt(theta(iA) * theta(iB) * theta(iC))) + 1.5);
  }

  /** coords: Map atomId -> [x, y] (any units; rescaled to realistic bond lengths). */
  function groupThermo(res, group, coords) {
    const atoms = res.atoms;
    const ids = group.atoms;
    const bonds = res.bonds.filter((b) => ids.includes(b.a));
    let dH = 0, estimated = false;
    const bondList = bonds.map((b) => {
      const e = bondEnergy(atoms[b.a].el, atoms[b.b].el, b.order, b.ionic);
      dH -= e.kJ; estimated = estimated || e.estimated;
      return { a: b.a, b: b.b, order: b.order, ionic: !!b.ionic, kJ: e.kJ, estimated: e.estimated };
    });
    const masses = ids.map((id) => atoms[id].el.mass || 1);
    const M = masses.reduce((s, m) => s + m, 0);
    // scale 2D coordinates so bonds have realistic lengths
    let xy = ids.map((id) => (coords && coords.get(id)) || [0, 0]);
    if (bonds.length) {
      let have = 0, want = 0;
      for (const b of bonds) {
        const p = xy[ids.indexOf(b.a)], q = xy[ids.indexOf(b.b)];
        have += Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        want += (rcov(atoms[b.a].el) + rcov(atoms[b.b].el)) * (1 - 0.1 * (b.order - 1));
      }
      const k = want / have;
      xy = xy.map(([x, y]) => [x * k, y * k]);
    }
    const symmetric = (ids.length === 2 && atoms[ids[0]].el.sym === atoms[ids[1]].el.sym);
    const S = (T) => sTrans(M, T) + sRot(xy, masses, T, symmetric);
    const SAtoms = (T) => ids.reduce((s, id) => s + sTrans(atoms[id].el.mass || 1, T) + R * Math.log(groundDegeneracy(atoms[id].el)), 0);
    const dS = (T) => S(T) - SAtoms(T);                // J/mol·K (negative when atoms are locked together)
    const dG = (T) => dH * 1000 - T * dS(T);            // J/mol
    let breakT = null;
    if (bonds.length) {
      if (dG(5) >= 0) breakT = 0;
      else if (dG(200000) < 0) breakT = Infinity;
      else { let lo = 5, hi = 200000; for (let i = 0; i < 60; i++) { const mid = Math.sqrt(lo * hi); if (dG(mid) < 0) lo = mid; else hi = mid; } breakT = lo; }
    }
    const intact = (T) => (bonds.length ? 1 / (1 + Math.exp(Math.min(50, dG(T) / (R * T)))) : 0);
    return { dH, dS, dG, breakT, intact, bondList, estimated, mass: M, xy };
  }

  global.Chem = { build, smiles, groupThermo, formula, bondEnergy, bySym, isNonmetal, valenceOptions };
})(window);
