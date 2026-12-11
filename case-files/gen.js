/* Case Files: logic-mystery generator and solver.
 * A case is a hidden assignment of each suspect to one room, one tool and one arrival time.
 * Clues are true statements about it, added until exactly one assignment fits all of them,
 * then trimmed so no clue is redundant. Everything is solvable by logic alone. */
(function (global) {
  'use strict';
  const N = 4;
  const CAST = [
    ['Dr. Ada Okafor', 'chemist'], ['Dr. Ben Novak', 'physicist'], ['Dr. Chen Wei', 'biologist'], ['Dr. Dana Ruiz', 'engineer'],
    ['Dr. Eli Haddad', 'astronomer'], ['Dr. Freya Lind', 'geologist'], ['Dr. Gus Mensah', 'roboticist'], ['Dr. Hana Sato', 'virologist'],
  ];
  const ROOMS = ['Cold Room', 'Clean Room', 'Laser Lab', 'Greenhouse', 'Workshop', 'Library', 'Observatory', 'Server Room'];
  const TOOLS = ['liquid nitrogen', 'centrifuge', 'laser cutter', 'Bunsen burner', 'microscope', '3D printer', 'oscilloscope', 'magnet'];
  const TIMES = ['9:00', '10:00', '11:00', '12:00'];
  const MOTIVES = [
    'to delay a rival\'s result', 'to hide a failed experiment', 'over a stolen idea', 'to win the grant money',
    'to cover up a broken machine', 'because their name was left off a paper',
  ];
  const DAMAGE = [
    'the cloned glow-in-the-dark plants were found frozen solid', 'the prize crystal sample was cracked clean in two',
    'the robot arm was found re-wired to wave instead of weld', 'a year of seed samples was mixed into one jar',
    'the telescope mirror was smeared with fingerprints', 'the superconducting magnet was switched off overnight',
  ];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const shuffle = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const PERMS = (function perms(n) { if (n === 1) return [[0]]; const out = []; for (const p of perms(n - 1)) for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]); return out; })(N);

  // a solution: room[s], tool[s], time[s] for each suspect s
  const CATS = ['room', 'tool', 'time'];
  const valueOf = (sol, s, cat) => sol[cat][s];
  const whoHas = (sol, cat, v) => (cat === 'suspect' ? v : sol[cat].indexOf(v));

  /** Does the clue hold for this solution? */
  function holds(c, sol) {
    switch (c.t) {
      case 'is': return valueOf(sol, c.s, c.cat) === c.v;
      case 'not': return valueOf(sol, c.s, c.cat) !== c.v;
      case 'link': return whoHas(sol, c.catA, c.vA) === whoHas(sol, c.catB, c.vB);
      case 'unlink': return whoHas(sol, c.catA, c.vA) !== whoHas(sol, c.catB, c.vB);
      case 'either': { const v = valueOf(sol, c.s, c.cat); return v === c.v1 || v === c.v2; }
      case 'before': { const a = whoHas(sol, c.catA, c.vA), b = whoHas(sol, c.catB, c.vB); return a !== b && sol.time[a] < sol.time[b]; }
      case 'hourAfter': { const a = whoHas(sol, c.catA, c.vA), b = whoHas(sol, c.catB, c.vB); return sol.time[a] === sol.time[b] + 1; }
      default: return false;
    }
  }
  /** Count solutions consistent with the clues (stops at `limit`). */
  function count(clues, limit) {
    let n = 0;
    for (const room of PERMS) {
      for (const tool of PERMS) {
        for (const time of PERMS) {
          const sol = { room, tool, time };
          let ok = true;
          for (const c of clues) if (!holds(c, sol)) { ok = false; break; }
          if (ok && ++n >= limit) return n;
        }
      }
    }
    return n;
  }

  // describe a person by a category value, e.g. "whoever had the laser cutter"
  const ref = (cs, cat, v) => cat === 'suspect' ? cs.names[v] : cat === 'room' ? `whoever was in the ${cs.rooms[v]}` : cat === 'tool' ? `whoever used the ${cs.tools[v]}` : `whoever arrived at ${TIMES[v]}`;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function text(c, cs) {
    const val = (cat, v) => (cat === 'room' ? `the ${cs.rooms[v]}` : cat === 'tool' ? `the ${cs.tools[v]}` : TIMES[v]);
    const verb = (cat) => (cat === 'room' ? 'was in' : cat === 'tool' ? 'used' : 'arrived at');
    const nverb = (cat) => (cat === 'room' ? 'was not in' : cat === 'tool' ? 'did not use' : 'did not arrive at');
    const who = (cat, v) => (cat === 'suspect' ? cs.names[v] : ref(cs, cat, v));
    switch (c.t) {
      case 'is': return `${cs.names[c.s]} ${verb(c.cat)} ${val(c.cat, c.v)}.`;
      case 'not': return `${cs.names[c.s]} ${nverb(c.cat)} ${val(c.cat, c.v)}.`;
      case 'link': return `${cap(ref(cs, c.catA, c.vA))} ${{ room: 'was also in', tool: 'also used', time: 'also arrived at' }[c.catB]} ${val(c.catB, c.vB)}.`;
      case 'unlink': return `${cap(ref(cs, c.catA, c.vA))} ${nverb(c.catB)} ${val(c.catB, c.vB)}.`;
      case 'either': { const [a, b] = c.cat === 'time' ? [Math.min(c.v1, c.v2), Math.max(c.v1, c.v2)] : [c.v1, c.v2]; return `${cs.names[c.s]} ${verb(c.cat)} either ${val(c.cat, a)} or ${val(c.cat, b)}.`; }
      case 'before': return `${cap(who(c.catA, c.vA))} arrived earlier than ${who(c.catB, c.vB)}.`;
      case 'hourAfter': return `${cap(who(c.catA, c.vA))} arrived exactly one hour after ${who(c.catB, c.vB)}.`;
      default: return '';
    }
  }

  function candidateClues(r, sol) {
    const pool = [];
    const someCat = () => CATS[Math.floor(r() * 3)];
    const anyRef = () => { const cat = ['suspect', 'room', 'tool'][Math.floor(r() * 3)]; return [cat, Math.floor(r() * N)]; };
    const personOf = (cat, v) => (cat === 'suspect' ? v : whoHas(sol, cat, v));
    for (let k = 0; k < 160; k++) {
      const t = r();
      if (t < 0.05) { const s = Math.floor(r() * N), cat = someCat(); pool.push({ t: 'is', s, cat, v: valueOf(sol, s, cat) }); }
      else if (t < 0.26) { const s = Math.floor(r() * N), cat = someCat(), v = Math.floor(r() * N); if (valueOf(sol, s, cat) !== v) pool.push({ t: 'not', s, cat, v }); }
      else if (t < 0.42) { const [ca, cb] = shuffle(r, CATS).slice(0, 2), vA = Math.floor(r() * N); pool.push({ t: 'link', catA: ca, vA, catB: cb, vB: valueOf(sol, whoHas(sol, ca, vA), cb) }); }
      else if (t < 0.58) { const [ca, cb] = shuffle(r, CATS).slice(0, 2), vA = Math.floor(r() * N), vB = Math.floor(r() * N); if (valueOf(sol, whoHas(sol, ca, vA), cb) !== vB) pool.push({ t: 'unlink', catA: ca, vA, catB: cb, vB }); }
      else if (t < 0.7) { const s = Math.floor(r() * N), cat = someCat(), v = valueOf(sol, s, cat); let o = Math.floor(r() * N); if (o === v) o = (o + 1) % N; const pair = r() < 0.5 ? [v, o] : [o, v]; pool.push({ t: 'either', s, cat, v1: pair[0], v2: pair[1] }); }
      else if (t < 0.87) { const [ca, va] = anyRef(), [cb, vb] = anyRef(); const a = personOf(ca, va), b = personOf(cb, vb); if (a !== b && sol.time[a] < sol.time[b]) pool.push({ t: 'before', catA: ca, vA: va, catB: cb, vB: vb }); }
      else { const [ca, va] = anyRef(), [cb, vb] = anyRef(); const a = personOf(ca, va), b = personOf(cb, vb); if (a !== b && sol.time[a] === sol.time[b] + 1) pool.push({ t: 'hourAfter', catA: ca, vA: va, catB: cb, vB: vb }); }
    }
    return pool;
  }

  function generate(seed) {
    const r = rng(seed);
    const pick = shuffle(r, CAST.map((_, i) => i)).slice(0, N);
    const cs = {
      seed, names: pick.map((i) => CAST[i][0]), roles: pick.map((i) => CAST[i][1]),
      rooms: shuffle(r, ROOMS).slice(0, N), tools: shuffle(r, TOOLS).slice(0, N),
      motive: MOTIVES[Math.floor(r() * MOTIVES.length)], damage: DAMAGE[Math.floor(r() * DAMAGE.length)],
    };
    const sol = { room: PERMS[Math.floor(r() * PERMS.length)], tool: PERMS[Math.floor(r() * PERMS.length)], time: PERMS[Math.floor(r() * PERMS.length)] };
    const scene = Math.floor(r() * N);           // the room where it happened
    const culprit = whoHas(sol, 'room', scene);
    // never hand the answer over directly: no clue may state the culprit's room or tool outright
    const pool = candidateClues(r, sol).filter((c) => !(c.t === 'is' && c.s === culprit && c.cat !== 'time')
      && !(c.t === 'link' && ((c.catA === 'room' && c.vA === scene) || (c.catB === 'room' && c.vB === scene))));
    const clues = [];
    for (const c of pool) {
      if (!holds(c, sol)) continue;
      clues.push(c);
      if (count(clues, 2) === 1) break;
    }
    // trim clues that are not needed
    for (let i = clues.length - 1; i >= 0; i--) {
      const without = clues.slice(0, i).concat(clues.slice(i + 1));
      if (count(without, 2) === 1) clues.splice(i, 1);
    }
    const order = shuffle(r, clues.map((_, i) => i));
    cs.clues = order.map((i) => clues[i]);
    cs.sol = sol; cs.scene = scene; cs.culprit = culprit; cs.tool = sol.tool[culprit];
    cs.unique = count(cs.clues, 2) === 1;
    cs.text = cs.clues.map((c) => text(c, cs));
    return cs;
  }

  global.CaseGen = { generate, count, holds, N, TIMES };
})(typeof window !== 'undefined' ? window : globalThis);
