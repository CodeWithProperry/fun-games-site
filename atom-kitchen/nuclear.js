/* Atom Kitchen nuclear engine.
 * Any number of protons, neutrons, electrons and positrons. Binding energies come
 * from measured values for light and well-known nuclei, otherwise from the
 * Weizsäcker-Bethe liquid-drop model. Decay modes follow from mass differences. */
(function (global) {
  'use strict';
  const MP = 938.272, MN = 939.565, ME = 0.511; // MeV
  const SEC = { s: 1, min: 60, h: 3600, d: 86400, y: 31557600 };

  // Measured binding energies (MeV, rounded, from the Atomic Mass Evaluation) and half-lives.
  // key "Z,N": [binding energy, decay mode or 'stable', half-life text]
  const KNOWN = {
    '1,0': [0, 'stable', ''], '0,1': [0, 'beta-minus', '14.7 minutes'],
    '1,1': [2.2246, 'stable', ''], '1,2': [8.4818, 'beta-minus', '12.3 years'],
    '2,1': [7.7180, 'stable', ''], '2,2': [28.2957, 'stable', ''],
    '3,3': [31.994, 'stable', ''], '3,4': [39.245, 'stable', ''], '2,4': [29.27, 'beta-minus', '0.8 seconds'],
    '4,3': [37.600, 'beta-plus', '53 days'], '4,4': [56.50, 'alpha', '8 × 10⁻¹⁷ seconds'],
    '2,6': [31.41, 'beta-minus', '0.12 seconds'], '3,5': [41.277, 'beta-minus', '0.84 seconds'],
    '3,6': [45.34, 'beta-minus', '0.18 seconds'], '5,3': [37.738, 'beta-plus', '0.77 seconds'],
    '4,5': [58.165, 'stable', ''], '4,6': [64.977, 'beta-minus', '1.4 million years'],
    '5,5': [64.751, 'stable', ''], '5,6': [76.205, 'stable', ''],
    '6,5': [73.440, 'beta-plus', '20.4 minutes'], '6,6': [92.162, 'stable', ''],
    '6,7': [97.108, 'stable', ''], '6,8': [105.285, 'beta-minus', '5,730 years'],
    '7,6': [94.105, 'beta-plus', '10 minutes'], '7,7': [104.659, 'stable', ''], '7,8': [115.492, 'stable', ''],
    '8,7': [111.956, 'beta-plus', '2 minutes'], '8,8': [127.619, 'stable', ''],
    '8,9': [131.763, 'stable', ''], '8,10': [139.807, 'stable', ''],
    '9,9': [137.369, 'beta-plus', '110 minutes'], '9,10': [147.801, 'stable', ''],
    '10,10': [160.645, 'stable', ''], '11,11': [174.145, 'beta-plus', '2.6 years'], '11,12': [186.564, 'stable', ''],
    '19,21': [341.523, 'beta-minus', '1.25 billion years'], '26,30': [492.254, 'stable', ''],
    '27,33': [524.800, 'beta-minus', '5.3 years'], '38,52': [782.631, 'beta-minus', '28.8 years'],
    '53,78': [1103.32, 'beta-minus', '8 days'], '55,82': [1149.29, 'beta-minus', '30 years'],
    '82,126': [1636.43, 'stable', ''], '86,136': [1708.18, 'alpha', '3.8 days'],
    '88,138': [1731.61, 'alpha', '1,600 years'], '92,143': [1783.87, 'alpha', '704 million years'],
    '92,146': [1801.69, 'alpha', '4.5 billion years'], '94,145': [1806.92, 'alpha', '24,100 years'],
  };

  function semf(Z, N) {
    const A = Z + N;
    if (A < 1) return 0;
    let B = 15.75 * A - 17.8 * Math.pow(A, 2 / 3) - 0.711 * Z * (Z - 1) / Math.cbrt(A) - 23.7 * (N - Z) * (N - Z) / A;
    if (Z % 2 === 0 && N % 2 === 0) B += 11.18 / Math.sqrt(A);
    else if (Z % 2 === 1 && N % 2 === 1) B -= 11.18 / Math.sqrt(A);
    return B;
  }
  function known(Z, N) { return KNOWN[Z + ',' + N] || null; }
  function binding(Z, N) {
    if (Z < 0 || N < 0) return -Infinity;
    const k = known(Z, N);
    if (k) return k[0];
    const A = Z + N;
    if (A <= 1) return 0;
    if (A <= 8 || Z === 0) return -Infinity; // every bound nucleus this light is in the table; no neutron-only nuclei
    return semf(Z, N);
  }
  const atomMass = (Z, N) => Z * (MP + ME) + N * MN - binding(Z, N); // neutral-atom mass, MeV

  /** Where would this nucleus go next? */
  function analyse(Z, N) {
    const A = Z + N;
    const out = { Z, N, A, B: 0, BA: 0, mode: 'none', half: '', measured: false, notes: [] };
    if (A === 0) return out;
    const k = known(Z, N);
    const B = binding(Z, N);
    out.B = B; out.BA = A > 0 && isFinite(B) ? B / A : 0;
    if (k) { out.measured = true; out.mode = k[1]; out.half = k[2]; return out; }
    if (!isFinite(B) || B <= 0) { out.mode = 'unbound'; return out; }
    const Sn = N >= 1 ? B - binding(Z, N - 1) : Infinity;
    const Sp = Z >= 1 ? B - binding(Z - 1, N) : Infinity;
    if (Sn < 0) { out.mode = 'unbound'; out.notes.push('neutron'); return out; }
    if (Sp < 0) { out.mode = 'unbound'; out.notes.push('proton'); return out; }
    if (Z * Z / A > 47) { out.mode = 'fission'; return out; }
    const M = atomMass(Z, N);
    const qBm = N >= 1 ? M - atomMass(Z + 1, N - 1) : -1;
    const qBp = Z >= 1 ? M - atomMass(Z - 1, N + 1) : -1;
    const qA = Z >= 3 && N >= 3 ? M - atomMass(Z - 2, N - 2) - atomMass(2, 2) : -1;
    const margin = 1.0; // the model is only good to about an MeV, so small Q values count as "stable"
    if (qBm > margin || qBp > margin) out.mode = qBm > qBp ? 'beta-minus' : 'beta-plus';
    else if (qA > 4.2 && A >= 140) out.mode = 'alpha';
    else out.mode = 'stable';
    out.q = { betaMinus: qBm, betaPlus: qBp, alpha: qA };
    return out;
  }

  /** Neutron count that makes the most tightly bound (lowest-mass) atom for Z protons. */
  function bestN(Z) {
    if (Z <= 0) return 0;
    if (Z === 1) return 0;
    // the valley of stability: Z ≈ A / (2 + 0.0155 A^(2/3))
    let A = 2 * Z;
    for (let i = 0; i < 20; i++) A = Z * (2 + 0.0155 * Math.pow(A, 2 / 3));
    const guess = Z <= 20 ? Z : Math.round(A - Z); // light elements are most stable with N ≈ Z
    // prefer a measured stable isotope near the guess
    const measured = Object.entries(KNOWN).map(([k, v]) => [k.split(',').map(Number), v[1]])
      .filter(([[z], mode]) => z === Z && mode === 'stable').map(([[, n]]) => n)
      .sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess));
    if (measured.length && Math.abs(measured[0] - guess) <= 3) return measured[0];
    for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const N = guess + d;
      if (N >= 0 && analyse(Z, N).mode === 'stable') return N;
    }
    return Math.max(0, guess);
  }

  /** Electrons per shell, filling sub-shells in Madelung order. */
  const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p', '8s'];
  const CAP = { s: 2, p: 6, d: 10, f: 14 };
  function shells(e) {
    const per = [];
    let left = Math.max(0, e);
    for (const o of ORDER) {
      if (left <= 0) break;
      const n = +o[0], c = Math.min(left, CAP[o[1]]);
      per[n - 1] = (per[n - 1] || 0) + c;
      left -= c;
    }
    if (left > 0) per.push(left);
    return per.map((x) => x || 0);
  }

  /** Two nuclei fusing: energy released (Q) and the electric barrier they must overcome. */
  function fuse(a, b) {
    let Z = a.Z + b.Z, N = a.N + b.N, weak = false, ejecta = '';
    const B12 = binding(a.Z, a.N) + binding(b.Z, b.N);
    let Q = binding(Z, N) - B12;
    const bound = (z, n) => z + n > 0 && isFinite(binding(z, n)) && analyse(z, n).mode !== 'unbound';
    if (!bound(Z, N)) {
      // the product falls apart at once, so it throws out the particles that won't stay
      const HE4 = 28.2957;
      const opts = [[0, 1, 'a neutron', 0], [1, 0, 'a proton', 0], [0, 2, 'two neutrons', 0], [2, 0, 'two protons', 0],
        [2, 2, 'an alpha particle', HE4], [2, 3, 'an alpha particle and a neutron', HE4], [3, 2, 'an alpha particle and a proton', HE4], [4, 4, 'two alpha particles', 2 * HE4]];
      let best = null;
      for (const [dz, dn, label, bej] of opts) {
        const z = Z - dz, n = N - dn;
        if (z < 0 || n < 0 || !bound(z, n)) continue;
        const q = binding(z, n) + bej - B12;
        if (!best || q > best.q) best = { z, n, label, q };
      }
      if (best && best.q > 0) { Z = best.z; N = best.n; Q = best.q; ejecta = best.label; } else Q = -Infinity;
    }
    if (!isFinite(Q) && Z > 0 && isFinite(binding(Z - 1, N + 1))) {
      // no bound product, but one proton can turn into a neutron (the weak force), as in the Sun's p + p → deuterium
      weak = true;
      Q = binding(Z - 1, N + 1) - binding(a.Z, a.N) - binding(b.Z, b.N) - (MN - MP) - ME;
      Z -= 1; N += 1;
    }
    const A1 = a.Z + a.N, A2 = b.Z + b.N;
    const barrier = a.Z * b.Z === 0 ? 0 : 1.44 * a.Z * b.Z / (1.2 * (Math.cbrt(A1) + Math.cbrt(A2)) + 0.5); // MeV
    const tempK = barrier * 2 / (3 * 8.617e-11); // temperature where average motion matches the barrier
    return { Z, N, Q: isFinite(Q) ? Q : null, barrier, tempK, weak, ejecta };
  }

  global.Nuclear = { analyse, binding, bestN, shells, fuse, semf, known, MP, MN, ME, SEC };
})(window);
