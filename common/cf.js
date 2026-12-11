/* Curiosity Freak shared helpers: explained words (tooltips + dictionary), toast,
 * high-resolution canvases, glow sprites, seeded random numbers, and synthesized sound. */
(function (global) {
  'use strict';
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  // ---------- explained words ----------
  function terms(TERMS) {
    const byKey = {}, alias = {};
    for (const t of TERMS) { byKey[t.key] = t; for (const m of t.match) alias[m.toLowerCase()] = t.key; }
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}-])(${Object.keys(alias).sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\p{N}-])`, 'giu');
    function tokenize(text) {
      const out = [], seen = new Set();
      let last = 0, m;
      pattern.lastIndex = 0;
      while ((m = pattern.exec(text))) {
        const key = alias[m[2].toLowerCase()];
        if (seen.has(key)) continue;
        seen.add(key);
        const start = m.index + m[1].length;
        if (start > last) out.push(text.slice(last, start));
        out.push({ text: m[2], key });
        last = start + m[2].length;
      }
      if (last < text.length) out.push(text.slice(last));
      return out;
    }
    function render(el, text) {
      el.textContent = '';
      for (const tok of tokenize(String(text))) {
        if (typeof tok === 'string') { el.append(tok); continue; }
        const s = document.createElement('span');
        s.className = 'term'; s.tabIndex = 0; s.dataset.key = tok.key; s.textContent = tok.text;
        el.append(s);
      }
      return el;
    }
    const make = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) render(e, text); return e; };
    document.querySelectorAll('[data-terms]').forEach((el) => render(el, el.textContent));

    // tooltip
    const tip = document.createElement('div');
    tip.className = 'tip hidden'; tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
    let tipFor = null;
    const show = (el) => {
      const t = byKey[el.dataset.key];
      if (!t) return;
      tipFor = el;
      tip.textContent = '';
      const b = document.createElement('b'); b.textContent = t.name;
      tip.append(b, t.def);
      tip.classList.remove('hidden');
      const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = `${clamp(r.left, 8, innerWidth - tw - 8)}px`;
      tip.style.top = `${r.bottom + th + 12 > innerHeight ? r.top - th - 10 : r.bottom + 10}px`;
    };
    const hide = () => { tip.classList.add('hidden'); tipFor = null; };
    document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('.term'); if (el) show(el); });
    document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest('.term')) hide(); });
    document.addEventListener('focusin', (e) => { if (e.target.classList && e.target.classList.contains('term')) show(e.target); });
    document.addEventListener('focusout', hide);
    document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('.term'); if (el) { e.preventDefault(); if (tipFor === el) hide(); else show(el); } else if (tipFor) hide(); });

    // dictionary overlay, opened by any element with [data-open-dict]
    const ov = document.createElement('section');
    ov.className = 'overlay hidden';
    ov.innerHTML = '<div class="overlay-inner"><header class="page-head"><div><h2>📖 Dictionary</h2><p class="lead">Every science word in this game, in plain words.</p></div><button class="close">✕ Close</button></header><input class="search" type="search" placeholder="Search a word…" aria-label="Search the dictionary"><div class="dict-grid"></div></div>';
    document.body.append(ov);
    const grid = ov.querySelector('.dict-grid'), search = ov.querySelector('.search');
    const fill = () => {
      const q = search.value.trim().toLowerCase();
      grid.textContent = '';
      TERMS.slice().sort((a, b) => a.name.localeCompare(b.name)).filter((t) => !q || t.name.toLowerCase().includes(q) || t.def.toLowerCase().includes(q))
        .forEach((t) => { const c = document.createElement('article'); c.className = 'dict-card'; const h = document.createElement('h3'); h.textContent = t.name; const p = document.createElement('p'); p.textContent = t.def; c.append(h, p); grid.append(c); });
    };
    search.addEventListener('input', fill);
    ov.querySelector('.close').addEventListener('click', () => ov.classList.add('hidden'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ov.classList.add('hidden'); });
    document.querySelectorAll('[data-open-dict]').forEach((b) => b.addEventListener('click', () => { fill(); ov.classList.remove('hidden'); search.focus(); }));
    return { render, make, tokenize, byKey, hideTip: hide };
  }

  // ---------- toast ----------
  let toastEl = null;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast hidden'; document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.remove('hidden');
    clearTimeout(toast.h); toast.h = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  // ---------- canvas at full device resolution ----------
  function stage(canvas, onResize) {
    const s = { c: canvas, ctx: canvas.getContext('2d'), W: 0, H: 0, dpr: 1 };
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      s.dpr = Math.min(3, devicePixelRatio || 1);
      s.W = r.width; s.H = r.height;
      canvas.width = Math.max(1, Math.round(r.width * s.dpr)); canvas.height = Math.max(1, Math.round(r.height * s.dpr));
      s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      s.ctx.imageSmoothingQuality = 'high';
      if (onResize) onResize(s);
    };
    addEventListener('resize', fit);
    s.fit = fit;
    fit();
    return s;
  }

  // ---------- glow sprites ----------
  const cache = new Map();
  function glow(rgb, core) {
    const k = rgb + (core === false ? ':soft' : '');
    if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    if (core !== false) gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(core === false ? 0 : 0.14, `rgba(${rgb},0.95)`);
    gr.addColorStop(0.45, `rgba(${rgb},0.28)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    cache.set(k, c);
    return c;
  }
  function blit(ctx, spr, x, y, size, a) {
    if (a <= 0.004 || size < 0.3) return;
    ctx.globalAlpha = a > 1 ? 1 : a;
    ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
  }

  // ---------- seeded random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** Day number since the site's start date (UTC), the same for everyone on a given day. */
  const dayNumber = () => Math.floor((Date.now() - Date.UTC(2026, 11, 1)) / 86400000) + 1;

  // ---------- sound (Web Audio, synthesized, no files) ----------
  let ac = null, muted = false;
  function audio() {
    if (!ac) { try { ac = new (global.AudioContext || global.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function noise(dur, f0, f1, vol, delay) {
    const a = audio(); if (!a || muted) return;
    const t0 = a.currentTime + (delay || 0);
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0);
  }
  function tone(freq, freqEnd, dur, vol, type, delay) {
    const a = audio(); if (!a || muted) return;
    const t0 = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(Math.max(10, freqEnd), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  const sfx = {
    boom(size, delay) { const s = size || 1; noise(1.6 + s, 1800, 40, Math.min(1, 0.45 + s * 0.25), delay); tone(80, 25, 1.2 + s * 0.5, Math.min(0.9, 0.3 + s * 0.25), 'sine', delay); },
    pop(delay) { noise(0.14, 4200, 900, 0.08, delay); },
    whoosh(delay) { noise(0.9, 600, 3500, 0.12, delay); },
    crackle(delay, n) { for (let i = 0; i < (n || 14); i++) noise(0.05, 6000, 2500, 0.05, (delay || 0) + Math.random() * 1.2); },
    click() { tone(1200, 900, 0.06, 0.06, 'square'); },
    chime() { tone(660, 650, 1.6, 0.08, 'triangle'); tone(990, 980, 1.8, 0.05, 'triangle', 0.15); },
  };
  const setMuted = (m) => { muted = m; };

  // ---------- scores, sharing and friend challenges ----------
  /** Read ?seed=…&s=…&n=… from the URL: a friend's challenge on an exact puzzle. */
  function challenge() {
    const q = new URLSearchParams(location.search);
    const seedRaw = q.get('seed'), scoreRaw = q.get('s');
    return {
      seed: seedRaw != null && /^\d{1,10}$/.test(seedRaw) ? +seedRaw : null,
      score: scoreRaw != null && /^\d{1,9}$/.test(scoreRaw) ? +scoreRaw : null,
      name: (q.get('n') || '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 20),
    };
  }
  function challengeUrl(seed, score) {
    const u = new URL(location.href.split('?')[0].split('#')[0]);
    u.searchParams.set('seed', String(seed));
    if (score != null) u.searchParams.set('s', String(score));
    const name = getName();
    if (name) u.searchParams.set('n', name);
    return u.toString();
  }
  const getName = () => { try { return localStorage.getItem('cf.name') || ''; } catch (e) { return ''; } };
  const setName = (n) => { try { localStorage.setItem('cf.name', String(n).slice(0, 20)); } catch (e) { /* ignore */ } };
  /** Best score per key; returns { best, isNew }. */
  function best(key, value, higherIsBetter) {
    const k = 'cf.best.' + key;
    let old = null;
    try { old = localStorage.getItem(k); } catch (e) { old = null; }
    const prev = old == null ? null : +old;
    const isNew = prev == null || (higherIsBetter === false ? value < prev : value > prev);
    if (isNew) try { localStorage.setItem(k, String(value)); } catch (e) { /* ignore */ }
    // remember for the hub's "today" card
    try {
      const log = JSON.parse(localStorage.getItem('cf.log') || '{}');
      log[key] = { value: isNew ? value : prev, at: Date.now() };
      localStorage.setItem('cf.log', JSON.stringify(log));
    } catch (e) { /* ignore */ }
    return { best: isNew ? value : prev, isNew };
  }
  function getBest(key) { try { const v = localStorage.getItem('cf.best.' + key); return v == null ? null : +v; } catch (e) { return null; } }
  /** Share text + challenge link: uses the phone share sheet when there is one, else copies. */
  function share(text, url) {
    const full = `${text}\n${url}`;
    if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      navigator.share({ text, url }).catch(() => {});
      return;
    }
    const done = () => toast('Copied! Paste it to a friend: the link opens this exact puzzle.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full).then(done, () => window.prompt('Copy this:', full));
    else window.prompt('Copy this:', full);
  }
  /** A ready-made "share your score" card: preview text, name box, share button. */
  function shareCard(box, text, url) {
    const card = document.createElement('div'); card.className = 'card';
    const pre = document.createElement('div'); pre.className = 'share-text'; pre.textContent = `${text}\n${url}`;
    const nameRow = document.createElement('label'); nameRow.className = 'name-row';
    nameRow.append('Your name on challenges: ');
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 20; inp.value = getName(); inp.placeholder = 'optional';
    nameRow.append(inp);
    const row = document.createElement('div'); row.className = 'row';
    const b = document.createElement('button'); b.className = 'primary big'; b.textContent = '📣 Challenge a friend';
    b.addEventListener('click', () => { setName(inp.value.trim()); const u = new URL(url); if (inp.value.trim()) u.searchParams.set('n', inp.value.trim()); else u.searchParams.delete('n'); share(text, u.toString()); });
    row.append(b);
    card.append(pre, nameRow, row);
    box.append(card);
    return card;
  }
  /** Show a friend's challenge banner if the page was opened from a challenge link. */
  function challengeBanner(el, gameName, scoreLabel) {
    const c = challenge();
    if (c.seed == null || c.score == null || !el) return c;
    el.textContent = `🥊 ${c.name || 'A friend'} scored ${scoreLabel(c.score)} on this exact ${gameName} puzzle. Can you beat it?`;
    el.classList.remove('hidden');
    return c;
  }

  global.CF = { terms, toast, stage, glow, blit, rng, dayNumber, sfx, audio, setMuted, clamp, challenge, challengeUrl, best, getBest, share, shareCard, challengeBanner, getName };
})(window);
