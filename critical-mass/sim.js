/* Critical Mass: a 2D neutron chain-reaction simulation.
 * Fuel nuclei split when a neutron hits them (slow neutrons are far more likely to
 * cause a split), each split releases 2 or 3 fast neutrons. Neutrons are lost by
 * escaping the core, by control rods, or by being absorbed. Squeezing the core packs
 * the nuclei closer (fewer escapes, more hits); heat makes the core expand (fewer hits). */
(function (global) {
  'use strict';
  const FAST = 7, SLOW = 2;          // neutron speeds (world units per second)
  const HIT_R = 0.34;                // how close a neutron must pass to interact
  const P_FAST = 0.08, P_SLOW = 0.3; // chance of a split per close pass
  const MOD_LEN = 0.37;               // chance per unit of distance that water slows a neutron (at normal density)
  const ABSORB = 0.04;               // stray absorption per second
  const MAX_N = 2600;                // beyond this the reactor "scrams" itself

  function create(opts) {
    const s = {
      size: opts.size || 9,          // core radius (in nucleus spacings)
      moderator: opts.moderator !== false,
      rods: opts.rods || 0,          // 0 = rods out, 1 = fully in
      squeeze: opts.squeeze || 1,    // 1 = normal; 1.5 = packed 1.5× closer in each direction
      feedback: !!opts.feedback,     // heat expands the core
      refuel: !!opts.refuel,         // split nuclei slowly come back (fresh fuel)
      seed: opts.seed || 1,
      nuclei: [], neutrons: [], events: [], t: 0,
      heat: 0, expand: 1, scrammed: false,
      win: { births: 0, losses: 0, fissions: 0, t: 0 }, k: 0, power: 0, fissionsTotal: 0,
      history: [],
    };
    let a = s.seed >>> 0;
    s.rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    layout(s);
    return s;
  }

  // nuclei on a jittered triangular grid inside a circle of radius `size`
  function layout(s) {
    s.nuclei = [];
    const R = s.size, h = Math.sqrt(3) / 2;
    for (let j = -Math.ceil(R / h); j <= Math.ceil(R / h); j++) {
      for (let i = -Math.ceil(R) - 1; i <= Math.ceil(R) + 1; i++) {
        const x = i + (j & 1 ? 0.5 : 0) + (s.rnd() - 0.5) * 0.25, y = j * h + (s.rnd() - 0.5) * 0.25;
        if (x * x + y * y <= R * R) s.nuclei.push({ bx: x, by: y, alive: true, regen: 0, glow: 0 });
      }
    }
    s.grid = null;
  }

  const scale = (s) => 1 / (s.squeeze / s.expand); // world position = base position × scale
  const coreRadius = (s) => s.size * scale(s);

  function buildGrid(s) {
    const k = scale(s), cell = 1, grid = new Map();
    s.nuclei.forEach((n, i) => {
      n.x = n.bx * k; n.y = n.by * k;
      const key = Math.floor(n.x / cell) + ',' + Math.floor(n.y / cell);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(i);
    });
    s.grid = grid; s.gridScale = k;
  }

  function emit(s, x, y, n) {
    for (let i = 0; i < n; i++) {
      if (s.neutrons.length >= MAX_N) { scram(s); return; }
      const th = s.rnd() * Math.PI * 2;
      s.neutrons.push({ x, y, vx: Math.cos(th) * FAST, vy: Math.sin(th) * FAST, fast: true, skip: 0.45 * scale(s) / FAST });
      s.win.births++;
    }
  }
  function scram(s) { s.scrammed = true; s.rods = 1; }

  /** Fire one neutron from (x, y) towards (tx, ty). */
  function fire(s, x, y, tx, ty) {
    const d = Math.hypot(tx - x, ty - y) || 1;
    s.neutrons.push({ x, y, vx: (tx - x) / d * FAST, vy: (ty - y) / d * FAST, fast: true, skip: 0 });
  }

  function rodsAt(s) { // three vertical rods, lowered from the top
    const R = coreRadius(s), w = 0.55 * scale(s) + 0.15;
    const depth = s.rods * 2 * R;
    return [-R / 2, 0, R / 2].map((x) => ({ x0: x - w / 2, x1: x + w / 2, y0: -R - 1, y1: -R - 1 + depth + 1 }));
  }

  function step(s, dt) {
    s.t += dt;
    if (!s.grid || s.gridScale !== scale(s)) buildGrid(s);
    const R = coreRadius(s), R2 = (R + 1.2 * scale(s)) ** 2;
    const rods = rodsAt(s);
    const out = [];
    for (const n of s.neutrons) {
      n.x += n.vx * dt; n.y += n.vy * dt;
      if (n.skip > 0) n.skip -= dt;
      const r2 = n.x * n.x + n.y * n.y;
      if (r2 > R2) { s.win.losses++; continue; }                                   // escaped the core
      if (rods.some((r) => n.x > r.x0 && n.x < r.x1 && n.y > r.y0 && n.y < r.y1)) { s.win.losses++; continue; } // control rod
      if (s.rnd() < ABSORB * dt) { s.win.losses++; continue; }                     // absorbed by something else
      const dens = 1 / (scale(s) * scale(s)); // squeezed water is denser too
      if (n.fast && s.moderator && r2 < R * R && s.rnd() < MOD_LEN * FAST * dt * dens) { // slowed by water
        const sp = Math.hypot(n.vx, n.vy);
        n.vx = n.vx / sp * SLOW; n.vy = n.vy / sp * SLOW; n.fast = false;
      }
      let split = false;
      if (n.skip <= 0) {
        const gx = Math.floor(n.x), gy = Math.floor(n.y);
        for (let dx = -1; dx <= 1 && !split; dx++) {
          for (let dy = -1; dy <= 1 && !split; dy++) {
            const list = s.grid.get((gx + dx) + ',' + (gy + dy));
            if (!list) continue;
            for (const i of list) {
              const nu = s.nuclei[i];
              if (!nu.alive) continue;
              const ex = nu.x - n.x, ey = nu.y - n.y;
              if (ex * ex + ey * ey > HIT_R * HIT_R) continue;
              // the chance per frame is scaled so the chance per pass does not depend on frame rate
              const passTime = (2 * HIT_R) / Math.hypot(n.vx, n.vy);
              if (s.rnd() < (n.fast ? P_FAST : P_SLOW) * dt / passTime) {
                nu.alive = false; nu.regen = s.refuel ? 5 + s.rnd() * 4 : Infinity; nu.glow = 1;
                s.win.losses++; s.win.fissions++; s.fissionsTotal++;
                s.events.push({ x: nu.x, y: nu.y, t: s.t, a: s.rnd() * Math.PI * 2 });
                emit(s, nu.x, nu.y, s.rnd() < 0.43 ? 3 : 2); // about 2.4 neutrons per split, as for uranium-235
                split = true;
                break;
              }
            }
          }
        }
      }
      if (!split) out.push(n);
    }
    s.neutrons = s.scrammed ? out.slice(0, MAX_N) : out;
    for (const nu of s.nuclei) {
      if (nu.glow > 0) nu.glow = Math.max(0, nu.glow - dt * 1.5);
      if (!nu.alive && nu.regen !== Infinity) { nu.regen -= dt; if (nu.regen <= 0) nu.alive = true; }
    }
    // heat: power warms the core; it cools towards zero. Hot fuel expands.
    s.heat += (s.power * 0.02 - s.heat * 0.35) * dt;
    s.expand = s.feedback ? 1 + Math.min(0.6, s.heat * 0.12) : 1;
    // rolling measurements
    s.win.t += dt;
    if (s.win.t >= 0.5) {
      const k = s.win.losses ? s.win.births / s.win.losses : (s.win.births ? 3 : 0);
      s.k = s.k ? s.k * 0.6 + k * 0.4 : k;
      s.power = s.power * 0.5 + (s.win.fissions / s.win.t) * 0.5;
      s.history.push({ t: s.t, n: s.neutrons.length, k: s.k, p: s.power });
      if (s.history.length > 120) s.history.shift();
      s.win = { births: 0, losses: 0, fissions: 0, t: 0 };
    }
    s.events = s.events.filter((e) => s.t - e.t < 1.2);
  }

  function reset(s, keep) {
    const fresh = create(Object.assign({ size: s.size, moderator: s.moderator, rods: s.rods, squeeze: s.squeeze, feedback: s.feedback, refuel: s.refuel, seed: s.seed }, keep || {}));
    Object.assign(s, fresh);
  }

  global.CMSim = { create, step, fire, reset, layout, coreRadius, rodsAt, scale, MAX_N };
})(typeof window !== 'undefined' ? window : globalThis);
