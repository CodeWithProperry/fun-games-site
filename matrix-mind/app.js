/* Matrix Mind (Curiosity Freak): 15 timed pattern puzzles, the same for everyone each day. */
(function () {
  'use strict';
  const G = window.MatrixGen, $ = (id) => document.getElementById(id);
  const TERMS = [
    { key: 'rule', name: 'Rule', match: ['rules', 'rule'], def: 'A hidden law that the pictures follow along each row. Finding the rules is the whole puzzle.' },
    { key: 'pattern', name: 'Pattern', match: ['pattern', 'patterns'], def: 'Something that repeats or changes in a regular way. Spotting patterns is one of the oldest tests of reasoning.' },
    { key: 'step', name: 'Step rule', match: ['Step:'], def: 'A value goes up or down by one each time you move right along a row: one dot, two dots, three dots.' },
    { key: 'three', name: '"All three" rule', match: ['All three:'], def: 'Every row contains the same three values, each exactly once, but in a different order (like a Sudoku row).' },
    { key: 'same', name: '"Same along the row" rule', match: ['Same along the row:'], def: 'The value never changes within one row, but each row has its own value.' },
    { key: 'reasoning', name: 'Abstract reasoning', match: ['reasoning'], def: 'Solving problems with shapes and rules rather than words or facts. Puzzles like these come from tests first designed by John C. Raven in 1936.' },
  ];
  const TX = CF.terms(TERMS);
  const COLOURS = ['#d9b26f', '#3fc1c9', '#f27059'];
  const TIME = 30, N = G.QUESTIONS;

  // ---------- drawing a cell ----------
  let patternId = 0;
  function polygon(n, r, rot) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rot + i * 2 * Math.PI / n; pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`); }
    return pts.join(' ');
  }
  function star(r, rot) {
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push(`${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`); }
    return pts.join(' ');
  }
  const SPOTS = [[[50, 50]], [[30, 50], [70, 50]], [[50, 30], [30, 70], [70, 70]], [[30, 30], [70, 30], [30, 70], [70, 70]]];
  function cellSVG(c) {
    const col = COLOURS[c.colour];
    const id = `h${patternId++}`;
    const r = [10, 13.5, 17][c.size] * (c.count >= 2 ? 0.78 : 1.2);
    const rot = c.turn * Math.PI / 4;
    const fill = c.fill === 2 ? col : c.fill === 1 ? `url(#${id})` : 'none';
    let shapes = '';
    for (const [x, y] of SPOTS[c.count]) {
      let el;
      if (c.shape === 0) el = `<circle r="${r}"/>`;
      else if (c.shape === 1) el = `<polygon points="${polygon(4, r * 1.2, rot + Math.PI / 4)}"/>`;
      else if (c.shape === 2) el = `<polygon points="${polygon(3, r * 1.25, rot)}"/>`;
      else if (c.shape === 3) el = `<polygon points="${star(r * 1.3, rot)}"/>`;
      else el = `<polygon points="${polygon(6, r * 1.1, rot)}"/>`;
      const tick = `<line x1="0" y1="0" x2="${(Math.sin(rot) * r * 0.85).toFixed(2)}" y2="${(-Math.cos(rot) * r * 0.85).toFixed(2)}" stroke="${c.fill === 2 ? '#0b1426' : col}" stroke-width="2.6" stroke-linecap="round"/>`;
      shapes += `<g transform="translate(${x} ${y})" fill="${fill}" stroke="${col}" stroke-width="2.6" stroke-linejoin="round">${el}${tick}</g>`;
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${col}" stroke-width="2.2"/></pattern></defs>${shapes}</svg>`;
  }

  // ---------- game flow ----------
  const ch = CF.challenge();
  let seed, daily, q = 0, answers = [], timeLeft = TIME, timer = null, locked = false, puzzles = [];
  function start(s, d) {
    seed = s; daily = d; q = 0; answers = [];
    puzzles = Array.from({ length: N }, (_, i) => G.puzzle(seed, i));
    $('banner').classList.add('hidden');
    show();
  }
  function startScreen() {
    const st = $('stage'); st.textContent = '';
    const box = document.createElement('div'); box.className = 'start';
    const day = CF.dayNumber();
    box.append(TX.make('h2', ch.seed != null ? 'A friend challenged you' : `Today's set #${day}`));
    box.append(TX.make('p', ch.seed != null ? 'Same 15 puzzles they played. Beat their score.' : 'Everyone in the world gets the same 15 puzzles today. Compare scores with friends.', 'lead'));
    const row = document.createElement('div'); row.className = 'row'; row.style.justifyContent = 'center';
    const go = document.createElement('button'); go.className = 'primary big'; go.textContent = ch.seed != null ? '🥊 Accept the challenge' : '▶ Start today\'s set';
    go.addEventListener('click', () => (ch.seed != null ? start(ch.seed, 0) : start(day * 2654435761 >>> 0, day)));
    const prac = document.createElement('button'); prac.textContent = '🎲 Practice set';
    prac.addEventListener('click', () => start(Math.floor(Math.random() * 1e9), 0));
    row.append(go, prac); box.append(row);
    const b = CF.getBest(`matrix.${day}`);
    if (b != null && ch.seed == null) box.append(TX.make('p', `Your best today: ${b.toLocaleString()} points`, 'sub'));
    st.append(box);
    CF.challengeBanner($('banner'), 'Matrix Mind', (s) => `${s.toLocaleString()} points`);
    renderSideInfo();
  }
  function show() {
    const p = puzzles[q], st = $('stage');
    st.textContent = '';
    const head = document.createElement('div'); head.className = 'qhead';
    head.innerHTML = `<span>Puzzle ${q + 1} of ${N}</span><span>${'●'.repeat(p.difficulty)}${'○'.repeat(4 - p.difficulty)} ${p.difficulty} rule${p.difficulty > 1 ? 's' : ''}</span>`;
    const tm = document.createElement('div'); tm.className = 'timer'; const bar = document.createElement('div'); tm.append(bar);
    const mx = document.createElement('div'); mx.className = 'matrix';
    p.grid.forEach((c, i) => { const d = document.createElement('div'); d.className = 'cell' + (i === 8 ? ' hole' : ''); if (i === 8) d.textContent = '?'; else d.innerHTML = cellSVG(c); mx.append(d); });
    const opts = document.createElement('div'); opts.className = 'options';
    p.options.forEach((o, i) => {
      const b = document.createElement('button'); b.className = 'cell'; b.innerHTML = cellSVG(o) + `<span class="key">${i + 1}</span>`;
      b.setAttribute('aria-label', `Option ${i + 1}`);
      b.addEventListener('click', () => choose(i, b));
      opts.append(b);
    });
    st.append(head, tm, mx, opts);
    locked = false; timeLeft = TIME;
    clearInterval(timer);
    const t0 = performance.now();
    timer = setInterval(() => {
      timeLeft = Math.max(0, TIME - (performance.now() - t0) / 1000);
      bar.style.width = `${timeLeft / TIME * 100}%`;
      bar.style.background = timeLeft < 8 ? 'var(--bad)' : 'var(--gold)';
      if (timeLeft <= 0) choose(-1, null);
    }, 100);
    renderSideInfo();
  }
  function points(p, ok, secsLeft) { return ok ? Math.round(100 * (1 + 0.25 * (p.difficulty - 1)) + 4 * secsLeft) : 0; }
  function choose(i, btn) {
    if (locked) return;
    locked = true; clearInterval(timer);
    const p = puzzles[q], ok = i === p.correct, secs = TIME - timeLeft;
    answers.push({ ok, secs, pts: points(p, ok, timeLeft), picked: i });
    const buttons = document.querySelectorAll('.options button');
    if (buttons[p.correct]) buttons[p.correct].classList.add('right');
    if (btn && !ok) btn.classList.add('wrong');
    CF.audio(); if (ok) CF.sfx.click(); else CF.sfx.pop();
    setTimeout(() => { q++; if (q < N) show(); else finish(); }, ok ? 450 : 1300);
  }
  document.addEventListener('keydown', (e) => {
    if (locked || !puzzles.length || q >= N) return;
    const n = +e.key;
    if (n >= 1 && n <= 6) { const b = document.querySelectorAll('.options button')[n - 1]; if (b) choose(n - 1, b); }
  });

  function title(total) {
    return total >= 3200 ? 'Pattern grandmaster' : total >= 2600 ? 'Brilliant' : total >= 2000 ? 'Sharp mind' : total >= 1300 ? 'Good eye' : total >= 600 ? 'Getting there' : 'Warming up';
  }
  function finish() {
    const total = answers.reduce((s, a) => s + a.pts, 0), right = answers.filter((a) => a.ok).length;
    const emoji = answers.map((a) => (!a.ok ? '🟥' : a.secs < 12 ? '🟩' : '🟨')).join('');
    const b = daily ? CF.best(`matrix.${daily}`, total, true) : { best: total, isNew: false };
    const st = $('stage'); st.textContent = '';
    const box = document.createElement('div'); box.className = 'start';
    const big = document.createElement('div'); big.className = 'bigscore'; big.textContent = total.toLocaleString();
    box.append(TX.make('h2', title(total)), big, TX.make('p', `points · ${right} of ${N} right${daily ? ` · best today ${b.best.toLocaleString()}` : ''}`, 'sub'));
    const em = document.createElement('div'); em.className = 'emoji'; em.textContent = emoji; box.append(em);
    if (ch.seed != null && ch.score != null) box.append(TX.make('p', total > ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${ch.score.toLocaleString()})!` : total === ch.score ? '🤝 A perfect tie!' : `${ch.name || 'Your friend'} still leads with ${ch.score.toLocaleString()}. Rematch?`, 'lead'));
    const row = document.createElement('div'); row.className = 'row'; row.style.justifyContent = 'center';
    const again = document.createElement('button'); again.textContent = '↺ Play again'; again.addEventListener('click', startScreen);
    row.append(again); box.append(row);
    st.append(box);
    if (right >= 13) CF.sfx.chime();
    // info: share + review
    const info = $('info'); info.textContent = '';
    info.append(TX.make('h2', 'Show off'));
    const text = `🧩 Matrix Mind ${daily ? '#' + daily : '(challenge)'}: ${total.toLocaleString()} pts · ${right}/${N}\n${emoji}\n"${title(total)}" · Can you beat me?`;
    CF.shareCard(info, text, CF.challengeUrl(seed, total));
    info.append(TX.make('h3', 'The rules you faced'));
    const rv = document.createElement('div'); rv.className = 'review';
    puzzles.forEach((p, i) => {
      const it = document.createElement('div'); it.className = 'item';
      const h = document.createElement('b'); h.textContent = `${i + 1}. ${answers[i].ok ? '✓' : '✗'} `;
      it.append(h, TX.make('span', p.rules.map(G.explain).join(' ')));
      rv.append(it);
    });
    info.append(rv);
  }
  function renderSideInfo() {
    const info = $('info'); info.textContent = '';
    info.append(TX.make('h2', 'Scoring'));
    const ul = document.createElement('ul'); ul.className = 'facts';
    [['Correct answer', '100 points'], ['Harder puzzle', '+25% per extra rule'], ['Speed bonus', '+4 per second left'], ['Wrong or out of time', '0']].forEach(([k, v]) => { const li = document.createElement('li'); li.append(TX.make('span', k), TX.make('span', v)); ul.append(li); });
    info.append(ul);
    if (answers.length) {
      const so = answers.reduce((s, a) => s + a.pts, 0);
      const d = document.createElement('div'); d.className = 'bigscore'; d.textContent = so.toLocaleString();
      info.append(TX.make('h3', 'So far'), d, TX.make('p', answers.map((a) => (!a.ok ? '🟥' : a.secs < 12 ? '🟩' : '🟨')).join(''), 'emoji'));
    }
    const h = document.createElement('div'); h.className = 'history';
    const b = document.createElement('b'); b.textContent = '🔭 History';
    h.append(b, TX.make('span', 'Puzzles like these were introduced by the British psychologist John C. Raven in 1936 to test reasoning without relying on language or school knowledge. Every puzzle here is generated fresh from rules, so there are no answers to memorise.'));
    info.append(h);
  }

  startScreen();
  window.__mm = { start, get puzzles() { return puzzles; }, choose: (i) => choose(i, document.querySelectorAll('.options button')[i]) };
})();
