/* Case Files (Curiosity Freak): a daily lab-sabotage logic mystery. Fastest correct solve wins. */
(function () {
  'use strict';
  const C = window.CaseGen, $ = (id) => document.getElementById(id);
  const PENALTY = 120;
  const TERMS = [
    { key: 'deduction', name: 'Deduction', match: ['deduction', 'deduce', 'logic'], def: 'Reaching a conclusion that must be true because of what you already know. If the clues are true, the answer follows with certainty: no guessing needed.' },
    { key: 'elimination', name: 'Elimination', match: ['elimination', 'eliminate', 'rule out'], def: 'Crossing off what cannot be true. When only one option is left, it must be the answer.' },
    { key: 'grid', name: 'Logic grid', match: ['logic grid', 'grid'], def: 'A table for keeping track: put ✗ where a pairing is impossible and ✓ where it is certain. Every row and column in a box has exactly one ✓.' },
    { key: 'culprit', name: 'Culprit', match: ['culprit', 'saboteur'], def: 'The person who did it.' },
    { key: 'scene', name: 'Scene', match: ['scene'], def: 'The room where the sabotage happened. Whoever was in that room is the culprit.' },
    { key: 'penalty', name: 'Penalty', match: ['penalty'], def: 'Each wrong accusation adds 2 minutes to your time, so guessing does not pay.' },
  ];
  const TX = CF.terms(TERMS);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  const ch = CF.challenge();
  const day = CF.dayNumber();
  let cs = null, seed = 0, daily = 0, started = false, solved = false, t0 = 0, wrong = 0, finalTime = 0, tick = null;
  let pickS = null, pickT = null;
  const marks = new Map(); // "r:c" -> 0 empty, 1 ✗, 2 ✓
  let autoCross = true;

  function load(s, d) {
    seed = s; daily = d; cs = C.generate(seed);
    started = false; solved = false; wrong = 0; pickS = pickT = null; marks.clear();
    clearInterval(tick);
    renderFile(); renderGrid(); renderInfo();
    $('banner').classList.add('hidden');
    if (ch.seed === seed) CF.challengeBanner($('banner'), 'Case Files', (x) => fmt(x));
  }

  // ---------- the case file ----------
  function renderFile() {
    const f = $('file'); f.textContent = '';
    f.append(TX.make('h2', daily ? `Case #${daily}` : ch.seed === seed ? 'A friend\'s case' : 'Practice case'));
    f.append(TX.make('p', `Last night at the Curiosity Institute, ${cs.damage}. Four scientists were in the building, each in a different room, each using a different tool, each arriving at a different hour.`, 'lead'));
    const sc = document.createElement('div'); sc.className = 'scene';
    sc.append(TX.make('b', `🚨 It happened in the ${cs.rooms[cs.scene]}.`), TX.make('div', 'Whoever was in that room is the culprit. Name them and the tool they used.', 'sub'));
    f.append(sc);
    f.append(TX.make('h3', 'Suspects'));
    const ul = document.createElement('ul'); ul.className = 'facts';
    cs.names.forEach((n, i) => { const li = document.createElement('li'); li.append(TX.make('span', n), TX.make('span', cs.roles[i])); ul.append(li); });
    f.append(ul);
    f.append(TX.make('h3', 'Clues (tap one to cross it off)'));
    const ol = document.createElement('ol'); ol.className = 'clues' + (started ? '' : ' blur'); ol.id = 'clues';
    cs.text.forEach((t) => { const li = document.createElement('li'); li.textContent = t; li.addEventListener('click', () => li.classList.toggle('done')); ol.append(li); });
    f.append(ol);
    f.append(TX.make('p', 'Every clue is true, and together they point to exactly one answer. Pure deduction: no luck needed.', 'fine'));
  }

  // ---------- the logic grid ----------
  // rows: suspects then times then tools; columns: rooms | tools | times (staircase layout)
  function renderGrid() {
    const st = $('stage'); st.textContent = '';
    const N = C.N;
    const colGroups = [['room', cs.rooms], ['tool', cs.tools], ['time', C.TIMES]];
    const rowGroups = [['who', cs.names, 3], ['time', C.TIMES, 2], ['tool', cs.tools, 1]];
    const t = document.createElement('table'); t.className = 'lg' + (started ? '' : ' blur');
    const head = document.createElement('tr');
    head.append(document.createElement('th'));
    colGroups.forEach(([, vals]) => vals.forEach((v) => { const th = document.createElement('th'); th.className = 'col'; th.textContent = v; head.append(th); }));
    t.append(head);
    rowGroups.forEach(([rk, rvals, ncols], gi) => {
      rvals.forEach((rv, ri) => {
        const tr = document.createElement('tr');
        if (ri === 0 && gi > 0) tr.className = 'bt';
        const th = document.createElement('th'); th.className = 'row'; th.textContent = rk === 'who' ? rv.replace('Dr. ', '') : rv; tr.append(th);
        colGroups.forEach(([ck, cvals], cgi) => {
          cvals.forEach((cv, ci) => {
            const td = document.createElement('td');
            if (cgi >= ncols) { td.className = 'gap'; tr.append(td); return; }
            if (ci === 0 && cgi > 0) td.classList.add('bl');
            const key = `${rk}${ri}:${ck}${ci}`;
            const v = marks.get(key) || 0;
            td.textContent = v === 1 ? '✗' : v === 2 ? '✓' : '';
            if (v === 1) td.classList.add('x'); if (v === 2) td.classList.add('y');
            td.addEventListener('click', () => { if (!started || solved) return; cycle(rk, ri, ck, ci); });
            td.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!started || solved) return; set(rk, ri, ck, ci, marks.get(`${rk}${ri}:${ck}${ci}`) === 1 ? 0 : 1); });
            tr.append(td);
          });
        });
        t.append(tr);
      });
    });
    const wrap = document.createElement('div');
    wrap.className = 'grid-wrap';
    wrap.append(t);
    const tools = document.createElement('div'); tools.className = 'row'; tools.style.justifyContent = 'center';
    const ac = document.createElement('label'); ac.className = 'sub'; ac.style.display = 'flex'; ac.style.gap = '0.4rem'; ac.style.alignItems = 'center';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = autoCross; cb.addEventListener('change', () => { autoCross = cb.checked; });
    ac.append(cb, 'When I tick ✓, cross out the rest of that row and column');
    const clr = document.createElement('button'); clr.className = 'small'; clr.textContent = 'Clear grid'; clr.addEventListener('click', () => { marks.clear(); renderGrid(); });
    tools.append(ac, clr);
    wrap.append(tools, TX.make('p', 'Click a square: ✗ then ✓ then blank. Right-click for a quick ✗.', 'fine'));
    if (!started) {
      const go = document.createElement('div'); go.style.textAlign = 'center'; go.style.marginTop = '1rem';
      const b = document.createElement('button'); b.className = 'primary big'; b.textContent = '🔎 Open the case (the clock starts)';
      b.addEventListener('click', begin);
      go.append(b); wrap.prepend(go);
    }
    st.append(wrap);
  }
  function set(rk, ri, ck, ci, v) { marks.set(`${rk}${ri}:${ck}${ci}`, v); renderGrid(); }
  function cycle(rk, ri, ck, ci) {
    const key = `${rk}${ri}:${ck}${ci}`, v = ((marks.get(key) || 0) + 1) % 3;
    marks.set(key, v);
    if (v === 2 && autoCross) {
      for (let k = 0; k < C.N; k++) {
        if (k !== ci && (marks.get(`${rk}${ri}:${ck}${k}`) || 0) === 0) marks.set(`${rk}${ri}:${ck}${k}`, 1);
        if (k !== ri && (marks.get(`${rk}${k}:${ck}${ci}`) || 0) === 0) marks.set(`${rk}${k}:${ck}${ci}`, 1);
      }
    }
    renderGrid();
  }

  // ---------- clock, accusation, result ----------
  function begin() {
    started = true; t0 = performance.now();
    CF.audio(); CF.sfx.click();
    renderFile(); renderGrid(); renderInfo();
    tick = setInterval(() => { const el = $('clock'); if (el) el.textContent = fmt(elapsed()); }, 250);
  }
  const elapsed = () => (solved ? finalTime : (performance.now() - t0) / 1000 + wrong * PENALTY);
  function accuse() {
    if (pickS == null || pickT == null) { CF.toast('Pick a suspect and a tool first.'); return; }
    if (pickS === cs.culprit && pickT === cs.tool) {
      finalTime = Math.round(elapsed()); solved = true;
      clearInterval(tick);
      CF.sfx.chime();
      renderInfo();
      return;
    }
    wrong++;
    CF.sfx.pop();
    const box = $('info'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    const half = pickS === cs.culprit ? 'Right person… wrong tool.' : 'Not them.';
    CF.toast(`${half} +2:00 penalty.`);
    renderInfo();
  }
  function renderInfo() {
    const box = $('info'); box.textContent = '';
    const add = (e) => { box.append(e); return e; };
    if (solved) {
      add(TX.make('h2', '🕵️ Case closed!'));
      const c = add(document.createElement('div')); c.className = 'clock'; c.textContent = fmt(finalTime);
      add(TX.make('p', `${cs.names[cs.culprit]} did it in the ${cs.rooms[cs.scene]} with the ${cs.tools[cs.tool]}, ${cs.motive}. ${wrong ? `${wrong} wrong accusation${wrong > 1 ? 's' : ''} (+${fmt(wrong * PENALTY)}).` : 'No wrong accusations: flawless.'}`, 'lead'));
      const b = daily ? CF.best(`case.${daily}`, finalTime, false) : { best: finalTime, isNew: false };
      if (daily) add(TX.make('p', b.isNew ? '⭐ Your fastest time today.' : `Your fastest today: ${fmt(b.best)}`, 'sub'));
      if (ch.seed === seed && ch.score != null) add(TX.make('p', finalTime < ch.score ? `🏆 You beat ${ch.name || 'your friend'} (${fmt(ch.score)})!` : finalTime === ch.score ? '🤝 Dead heat!' : `${ch.name || 'Your friend'} was faster (${fmt(ch.score)}). Rematch tomorrow?`, 'lead'));
      const text = `🕵️ Case Files ${daily ? '#' + daily : ''} cracked in ${fmt(finalTime)}${wrong ? ` (${wrong} wrong)` : ' · flawless'}\nWho sabotaged the ${cs.rooms[cs.scene]}? Can you solve it faster?`;
      CF.shareCard(box, text, CF.challengeUrl(seed, finalTime));
      const row = add(document.createElement('div')); row.className = 'row';
      const prac = document.createElement('button'); prac.textContent = '🎲 Practice case'; prac.addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0));
      row.append(prac);
      return;
    }
    add(TX.make('h2', 'Time'));
    const c = add(document.createElement('div')); c.className = 'clock'; c.id = 'clock'; c.textContent = started ? fmt(elapsed()) : '0:00';
    add(TX.make('p', started ? `Wrong accusations: ${wrong} (each adds a 2:00 penalty)` : 'The clock starts when you open the case. Fastest correct solve wins.', 'sub'));
    if (!started) {
      const best = daily ? CF.getBest(`case.${daily}`) : null;
      if (best != null) add(TX.make('p', `Your fastest today: ${fmt(best)}`, 'sub'));
    }
    add(TX.make('h3', 'Who did it?'));
    const ps = add(document.createElement('div')); ps.className = 'pick';
    cs.names.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.className = pickS === i ? 'active' : ''; b.disabled = !started; b.addEventListener('click', () => { pickS = i; renderInfo(); }); ps.append(b); });
    add(TX.make('h3', 'With which tool?'));
    const pt = add(document.createElement('div')); pt.className = 'pick';
    cs.tools.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.className = pickT === i ? 'active' : ''; b.disabled = !started; b.addEventListener('click', () => { pickT = i; renderInfo(); }); pt.append(b); });
    const row = add(document.createElement('div')); row.className = 'row';
    const acc = document.createElement('button'); acc.className = 'primary big'; acc.textContent = '⚖️ Accuse'; acc.disabled = !started; acc.addEventListener('click', accuse);
    row.append(acc);
    const prac = document.createElement('button'); prac.textContent = '🎲 Practice case'; prac.addEventListener('click', () => load(Math.floor(Math.random() * 1e9), 0));
    const today = document.createElement('button'); today.textContent = '📅 Today\'s case'; today.addEventListener('click', () => load(day * 2654435761 >>> 0, day));
    const r2 = add(document.createElement('div')); r2.className = 'row'; r2.append(today, prac);
    const h = add(document.createElement('div')); h.className = 'history';
    const hb = document.createElement('b'); hb.textContent = '🔭 History';
    h.append(hb, TX.make('span', 'Puzzles like this are often called "Einstein\'s riddle", though there is no evidence Einstein wrote one; the famous "Zebra Puzzle" was published in Life International in 1962. Lewis Carroll, author of Alice in Wonderland, was also a logician who wrote books of logic puzzles.'));
  }

  if (ch.seed != null) load(ch.seed, 0);
  else load(day * 2654435761 >>> 0, day);
  window.__case = { get cs() { return cs; }, begin, pick: (s, t) => { pickS = s; pickT = t; }, accuse };
})();
