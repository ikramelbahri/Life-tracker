/* Life Tracker — all data is stored on this device (localStorage). */
'use strict';

const KEY = 'lifeTracker.v1';
const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const AREAS = ['Health', 'Fitness', 'Mind', 'Learning', 'Faith', 'Money', 'Career', 'Relationships'];

// ---------- Storage ----------
function defaults() {
  const h = (emoji, name) => ({ id: uid(), emoji, name });
  return {
    habits: [
      h('🏃', 'Exercise 20+ min'),
      h('📖', 'Read 10 pages'),
      h('🧘', 'Pray / meditate'),
      h('🥗', 'Eat healthy'),
      h('📵', 'No phone 1h before bed'),
    ],
    goals: [],
    days: {},
  };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.days && s.habits && s.goals) return s;
  } catch (e) { /* fall through */ }
  return defaults();
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

let S = load();
const ui = { tab: 'today', date: todayKey(), range: 30 };

// ---------- Helpers ----------
function uid() { return Math.random().toString(36).slice(2, 10); }
function pad(n) { return String(n).padStart(2, '0'); }
function keyOf(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function todayKey() { return keyOf(new Date()); }
function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); }
function lastDays(n, end = todayKey()) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(end, -i)); return out; }
function fmtLong(k) { return parseKey(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); }
function fmtShort(k) { return parseKey(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); }
function fmtTiny(k) { return parseKey(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function getDay(k) { return S.days[k] || { habits: {} }; }
function ensureDay(k) { return (S.days[k] ||= { habits: {} }); }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }
function r1(n) { return n == null ? '–' : (Math.round(n * 10) / 10).toString(); }

function streak(habitId) {
  let k = todayKey();
  if (!getDay(k).habits[habitId]) k = addDays(k, -1); // today not done yet doesn't break the streak
  let n = 0;
  while (getDay(k).habits[habitId]) { n++; k = addDays(k, -1); }
  return n;
}
function bestStreak(habitId) {
  const keys = Object.keys(S.days).filter(k => S.days[k].habits[habitId]).sort();
  let best = 0, cur = 0, prev = null;
  for (const k of keys) {
    cur = prev && addDays(prev, 1) === k ? cur + 1 : 1;
    best = Math.max(best, cur); prev = k;
  }
  return best;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
}

// ---------- Views ----------
const TITLES = { today: 'Today', habits: 'Habits', goals: 'Goals', insights: 'Insights', more: 'More' };
const view = document.getElementById('view');

function render() {
  document.getElementById('title').textContent = TITLES[ui.tab];
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  view.innerHTML = VIEWS[ui.tab]();
}

const VIEWS = {
  today() {
    const k = ui.date, d = getDay(k), isToday = k === todayKey();
    const done = S.habits.filter(h => d.habits[h.id]).length;
    const pct = S.habits.length ? Math.round(done / S.habits.length * 100) : 0;
    return `
      <div class="datenav">
        <button class="iconbtn" data-act="prev" aria-label="Previous day">‹</button>
        <div><strong>${isToday ? 'Today' : esc(fmtLong(k))}</strong>
          ${isToday ? `<span class="muted small">${esc(fmtLong(k))}</span>` : '<button class="link" data-act="gotoday">Back to today</button>'}</div>
        <button class="iconbtn" data-act="next" aria-label="Next day" ${isToday ? 'disabled' : ''}>›</button>
      </div>

      <section class="card">
        <div class="row spread"><h2>Habits</h2><span class="pill">${done}/${S.habits.length}</span></div>
        <div class="bar" style="margin-bottom:12px"><i style="width:${pct}%"></i></div>
        ${S.habits.map(h => `
          <button class="check ${d.habits[h.id] ? 'on' : ''}" data-act="habit" data-id="${h.id}" aria-pressed="${!!d.habits[h.id]}">
            <span class="box">${d.habits[h.id] ? '✓' : ''}</span><span>${esc(h.emoji)}</span><span class="grow">${esc(h.name)}</span>
          </button>`).join('') || '<p class="muted">No habits yet. Add some in the Habits tab.</p>'}
      </section>

      <section class="card">
        <h2>Mood</h2>
        <div class="scale">${MOODS.map((m, i) => `<button class="pick ${d.mood === i + 1 ? 'on' : ''}" data-act="set" data-f="mood" data-v="${i + 1}" aria-label="Mood ${i + 1} of 5">${m}</button>`).join('')}</div>
      </section>

      <section class="card">
        <h2>Energy</h2>
        <div class="scale">${[1, 2, 3, 4, 5].map(n => `<button class="pick num ${d.energy === n ? 'on' : ''}" data-act="set" data-f="energy" data-v="${n}" aria-label="Energy ${n} of 5">${n}</button>`).join('')}</div>
      </section>

      <div class="two" style="margin-bottom:12px">
        <section class="card"><h2>Sleep</h2>
          <div class="stepper"><button data-act="step" data-f="sleep" data-v="-0.5" aria-label="Less sleep">−</button>
          <output>${d.sleep == null ? '–' : d.sleep + 'h'}</output>
          <button data-act="step" data-f="sleep" data-v="0.5" aria-label="More sleep">+</button></div>
        </section>
        <section class="card"><h2>Water</h2>
          <div class="stepper"><button data-act="step" data-f="water" data-v="-1" aria-label="Less water">−</button>
          <output>${d.water ?? 0} 🥛</output>
          <button data-act="step" data-f="water" data-v="1" aria-label="More water">+</button></div>
        </section>
      </div>

      <section class="card">
        <h2>Reflection</h2>
        <label class="field"><span>One win today</span><textarea data-field="win" placeholder="What went well?">${esc(d.win)}</textarea></label>
        <label class="field"><span>Grateful for</span><textarea data-field="grateful" placeholder="Something you're thankful for">${esc(d.grateful)}</textarea></label>
        <label class="field" style="margin:0"><span>Tomorrow I will improve…</span><textarea data-field="improve" placeholder="One small thing to do better">${esc(d.improve)}</textarea></label>
      </section>`;
  },

  habits() {
    const week = lastDays(7);
    return `
      <section class="card">
        <h2>Add a habit</h2>
        <div class="row">
          <input type="text" id="hEmoji" value="⭐" maxlength="4" style="width:56px;text-align:center" aria-label="Emoji">
          <input type="text" id="hName" placeholder="e.g. Walk 8,000 steps" class="grow" aria-label="Habit name">
          <button class="btn" data-act="addHabit">Add</button>
        </div>
      </section>
      ${S.habits.map(h => `
        <section class="card">
          <div class="row spread">
            <div class="row grow"><span style="font-size:1.4rem">${esc(h.emoji)}</span><strong class="grow">${esc(h.name)}</strong></div>
            <button class="del" data-act="delHabit" data-id="${h.id}" aria-label="Delete ${esc(h.name)}">✕</button>
          </div>
          <div class="row spread" style="margin-top:10px">
            <div class="dots" aria-label="Last 7 days">${week.map(k => `<i class="${getDay(k).habits[h.id] ? 'on' : ''}" title="${esc(fmtShort(k))}"></i>`).join('')}</div>
            <span class="small">🔥 <b>${streak(h.id)}</b> day streak · best ${bestStreak(h.id)}</span>
          </div>
        </section>`).join('') || '<p class="empty">No habits yet — add your first one above.</p>'}`;
  },

  goals() {
    const byArea = AREAS.map(a => [a, S.goals.filter(g => g.area === a)]).filter(([, gs]) => gs.length);
    return `
      <section class="card">
        <h2>New goal</h2>
        <label class="field"><span>Goal</span><input type="text" id="gTitle" placeholder="e.g. Lose 5 kg, Read 12 books, Save 10,000"></label>
        <div class="two">
          <label class="field"><span>Area</span><select id="gArea">${AREAS.map(a => `<option>${a}</option>`).join('')}</select></label>
          <label class="field"><span>Target</span><input type="number" id="gTarget" placeholder="12" min="1"></label>
        </div>
        <label class="field"><span>Unit (optional)</span><input type="text" id="gUnit" placeholder="books, kg, AED…"></label>
        <button class="btn" data-act="addGoal">Add goal</button>
      </section>
      ${byArea.map(([area, gs]) => `
        <h2 class="small muted" style="margin:18px 4px 8px;text-transform:uppercase;letter-spacing:.05em">${esc(area)}</h2>
        ${gs.map(g => {
          const pct = Math.min(100, Math.round(g.current / g.target * 100));
          return `
          <section class="card">
            <div class="row spread"><strong class="grow">${pct >= 100 ? '🏆 ' : ''}${esc(g.title)}</strong>
              <button class="del" data-act="delGoal" data-id="${g.id}" aria-label="Delete goal">✕</button></div>
            <div class="bar" style="margin:10px 0 6px"><i style="width:${pct}%"></i></div>
            <div class="row spread">
              <span class="small muted">${r1(g.current)} / ${r1(g.target)} ${esc(g.unit)} · ${pct}%</span>
              <div class="stepper" style="gap:6px">
                <button data-act="goalStep" data-id="${g.id}" data-v="-1" aria-label="Decrease">−</button>
                <input type="number" data-goal="${g.id}" value="${g.current}" style="width:76px;text-align:center" aria-label="Current progress">
                <button data-act="goalStep" data-id="${g.id}" data-v="1" aria-label="Increase">+</button>
              </div>
            </div>
          </section>`;
        }).join('')}`).join('') || '<p class="empty">No goals yet. Set one for each area of life you want to grow in.</p>'}`;
  },

  insights() {
    const keys = lastDays(ui.range);
    const ds = keys.map(getDay);
    const vals = f => ds.map(d => d[f]).filter(v => v != null);
    const habitSlots = S.habits.length * keys.length;
    const doneCount = ds.reduce((n, d) => n + S.habits.filter(h => d.habits[h.id]).length, 0);
    const logged = ds.filter(d => d.mood != null || d.energy != null || d.sleep != null || Object.values(d.habits).some(Boolean)).length;

    return `
      <div class="seg" role="group" aria-label="Date range">
        ${[7, 30, 90].map(n => `<button class="${ui.range === n ? 'on' : ''}" data-act="range" data-v="${n}">${n} days</button>`).join('')}
      </div>
      <div class="tiles">
        <div class="tile"><b>${vals('mood').length ? MOODS[Math.round(avg(vals('mood'))) - 1] + ' ' + r1(avg(vals('mood'))) : '–'}</b><span>Average mood / 5</span></div>
        <div class="tile"><b>${r1(avg(vals('energy')))}</b><span>Average energy / 5</span></div>
        <div class="tile"><b>${r1(avg(vals('sleep')))}h</b><span>Average sleep</span></div>
        <div class="tile"><b>${habitSlots ? Math.round(doneCount / habitSlots * 100) : 0}%</b><span>Habits completed</span></div>
      </div>

      ${insightsCard(keys)}

      ${chartCard('Mood', keys, 'mood', 5, v => `${MOODS[v - 1]} ${v}/5`)}
      ${chartCard('Energy', keys, 'energy', 5, v => `${v}/5`)}
      ${chartCard('Sleep', keys, 'sleep', Math.max(10, ...vals('sleep')), v => `${v} hours`)}

      <section class="card">
        <h2>Habit consistency <small>· ${logged} of ${keys.length} days logged</small></h2>
        ${S.habits.map(h => {
          const n = keys.filter(k => getDay(k).habits[h.id]).length;
          return `<div class="hm-label"><span>${esc(h.emoji)} ${esc(h.name)}</span><span class="muted">${n}/${keys.length}</span></div>
            ${heatStrip(keys, h)}`;
        }).join('') || '<p class="muted">No habits yet.</p>'}
        <div class="readout">Tap a square for details</div>
      </section>`;
  },

  more() {
    return `
      <section class="card">
        <h2>Install on your phone</h2>
        <p class="small"><b>iPhone (Safari):</b> tap Share → <i>Add to Home Screen</i>.<br>
        <b>Android (Chrome):</b> tap ⋮ → <i>Add to Home screen</i> / <i>Install app</i>.</p>
        <p class="small muted">Your data is saved only on this device. Use Backup to keep a copy or move it to another device.</p>
      </section>
      <section class="card">
        <h2>Backup &amp; restore</h2>
        <div class="row" style="flex-wrap:wrap">
          <button class="btn" data-act="export">⬇ Download backup</button>
          <button class="btn ghost" data-act="import">⬆ Restore backup</button>
          <input type="file" id="importFile" accept="application/json,.json" hidden>
        </div>
      </section>
      <section class="card">
        <h2>Danger zone</h2>
        <button class="btn danger" data-act="reset">Erase all data</button>
      </section>
      <p class="small muted" style="text-align:center">${Object.keys(S.days).length} days logged · ${S.habits.length} habits · ${S.goals.length} goals</p>`;
  },
};

// "What helps you" — compares mood on days a habit was done vs. not done.
function insightsCard(keys) {
  const rows = [];
  for (const h of S.habits) {
    const yes = [], no = [];
    for (const k of keys) {
      const d = getDay(k);
      if (d.mood == null) continue;
      (d.habits[h.id] ? yes : no).push(d.mood);
    }
    if (yes.length >= 3 && no.length >= 3) rows.push({ h, diff: avg(yes) - avg(no), yes: avg(yes), no: avg(no) });
  }
  const sleepDays = keys.map(getDay).filter(d => d.sleep != null && d.mood != null);
  const good = sleepDays.filter(d => d.sleep >= 7).map(d => d.mood);
  const poor = sleepDays.filter(d => d.sleep < 7).map(d => d.mood);

  const items = rows.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 3).map(r => `
    <div class="insight small">${esc(r.h.emoji)} On days you <b>${esc(r.h.name.toLowerCase())}</b>, your mood averages
      <b>${r1(r.yes)}</b> vs <b>${r1(r.no)}</b> when you don't ${r.diff >= 0.3 ? '— keep it up! 💪' : r.diff <= -0.3 ? '— interesting, worth reflecting on.' : '— about the same.'}</div>`);
  if (good.length >= 3 && poor.length >= 3) items.push(`
    <div class="insight small">😴 With <b>7h+ sleep</b> your mood averages <b>${r1(avg(good))}</b>, vs <b>${r1(avg(poor))}</b> with less.</div>`);

  return `<section class="card"><h2>What helps you</h2>${items.join('') ||
    '<p class="small muted" style="margin:0">Log your mood and habits for a few more days and patterns will show up here.</p>'}</section>`;
}

function chartCard(title, keys, field, max, fmt) {
  const W = 320, H = 110, n = keys.length, bw = W / n;
  let marks = '', hits = '';
  keys.forEach((k, i) => {
    const v = getDay(k)[field];
    const x = i * bw;
    if (v != null && v > 0) {
      const w = Math.max(1, bw - 2), h = Math.max(2, v / max * H), y = H - h, r = Math.min(4, w / 2, h);
      marks += `<path class="mark" d="M${x + 1},${H} L${x + 1},${y + r} Q${x + 1},${y} ${x + 1 + r},${y} L${x + 1 + w - r},${y} Q${x + 1 + w},${y} ${x + 1 + w},${y + r} L${x + 1 + w},${H} Z"/>`;
    }
    hits += `<rect class="hit" x="${x}" y="0" width="${bw}" height="${H}" data-tip="${esc(fmtShort(k))}: ${esc(v == null ? 'not logged' : fmt(v))}"/>`;
  });
  return `
    <section class="card">
      <h2>${title} <small>· scale 0–${r1(max)}</small></h2>
      <svg class="chart" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="${title} per day, last ${n} days">
        <line class="grid" x1="0" x2="${W}" y1="0" y2="0"/><line class="grid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/><line class="grid" x1="0" x2="${W}" y1="${H}" y2="${H}"/>
        ${marks}${hits}
        <text class="axis" x="0" y="${H + 14}">${esc(fmtTiny(keys[0]))}</text>
        <text class="axis" x="${W}" y="${H + 14}" text-anchor="end">Today</text>
      </svg>
      <div class="readout">Tap a bar for details</div>
    </section>`;
}

function heatStrip(keys, h) {
  const W = 320, H = 16, bw = W / keys.length, gap = keys.length > 60 ? 1 : 2;
  const cells = keys.map((k, i) => {
    const on = !!getDay(k).habits[h.id];
    return `<rect class="${on ? 'mark' : 'cell-off'}" x="${i * bw}" y="0" width="${Math.max(1, bw - gap)}" height="${H}" rx="${Math.min(3, bw / 4)}"
      data-tip="${esc(h.name)} · ${esc(fmtShort(k))}: ${on ? 'done ✓' : 'not done'}"/>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(h.name)} completion per day">${cells}</svg>`;
}

// ---------- Actions ----------
const ACTIONS = {
  prev() { ui.date = addDays(ui.date, -1); render(); },
  next() { if (ui.date < todayKey()) { ui.date = addDays(ui.date, 1); render(); } },
  gotoday() { ui.date = todayKey(); render(); },
  habit(b) {
    const d = ensureDay(ui.date), id = b.dataset.id;
    d.habits[id] = !d.habits[id];
    save(); render();
    const all = S.habits.every(h => d.habits[h.id]);
    if (d.habits[id] && all) toast('All habits done — amazing day! 🎉');
  },
  set(b) {
    const d = ensureDay(ui.date), f = b.dataset.f, v = Number(b.dataset.v);
    d[f] = d[f] === v ? null : v; save(); render();
  },
  step(b) {
    const d = ensureDay(ui.date), f = b.dataset.f, v = Number(b.dataset.v);
    if (f === 'sleep' && d.sleep == null) d.sleep = 7; // first tap starts at a typical 7h
    else d[f] = Math.max(0, Math.min(f === 'sleep' ? 16 : 30, (d[f] ?? 0) + v));
    save(); render();
  },
  addHabit() {
    const name = document.getElementById('hName').value.trim();
    if (!name) return toast('Type a habit name first');
    S.habits.push({ id: uid(), emoji: document.getElementById('hEmoji').value.trim() || '⭐', name });
    save(); render(); toast('Habit added');
  },
  delHabit(b) {
    const h = S.habits.find(x => x.id === b.dataset.id);
    if (h && confirm(`Delete "${h.name}"? Its history will be hidden.`)) {
      S.habits = S.habits.filter(x => x.id !== h.id); save(); render();
    }
  },
  addGoal() {
    const title = document.getElementById('gTitle').value.trim();
    const target = Number(document.getElementById('gTarget').value);
    if (!title || !(target > 0)) return toast('Add a goal name and a target number');
    S.goals.push({ id: uid(), title, area: document.getElementById('gArea').value, target, current: 0,
      unit: document.getElementById('gUnit').value.trim(), created: todayKey() });
    save(); render(); toast('Goal added 🎯');
  },
  goalStep(b) {
    const g = S.goals.find(x => x.id === b.dataset.id);
    const wasDone = g.current >= g.target;
    g.current = Math.max(0, g.current + Number(b.dataset.v));
    save(); render();
    if (!wasDone && g.current >= g.target) toast('Goal reached! 🏆');
  },
  delGoal(b) {
    if (confirm('Delete this goal?')) { S.goals = S.goals.filter(g => g.id !== b.dataset.id); save(); render(); }
  },
  range(b) { ui.range = Number(b.dataset.v); render(); },
  export() {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `life-tracker-backup-${todayKey()}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import() { document.getElementById('importFile').click(); },
  reset() {
    if (confirm('Erase ALL your data on this device? This cannot be undone.') && confirm('Are you sure?')) {
      S = defaults(); save(); ui.date = todayKey(); render(); toast('All data erased');
    }
  },
};

// ---------- Events ----------
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) { ui.tab = b.dataset.tab; render(); window.scrollTo(0, 0); }
});

view.addEventListener('click', e => {
  const tipEl = e.target.closest('[data-tip]');
  if (tipEl) showTip(tipEl);
  const b = e.target.closest('[data-act]');
  if (b && ACTIONS[b.dataset.act]) ACTIONS[b.dataset.act](b);
});
view.addEventListener('pointerover', e => {
  const tipEl = e.target.closest('[data-tip]');
  if (tipEl && e.pointerType === 'mouse') showTip(tipEl);
});
function showTip(el) {
  const card = el.closest('.card');
  card.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
  if (el.classList.contains('hit')) el.classList.add('sel');
  card.querySelector('.readout').textContent = el.dataset.tip;
}

view.addEventListener('input', e => {
  const f = e.target.dataset.field;
  if (f) { ensureDay(ui.date)[f] = e.target.value; save(); }
});
view.addEventListener('change', e => {
  if (e.target.dataset.goal) {
    const g = S.goals.find(x => x.id === e.target.dataset.goal);
    const v = Number(e.target.value);
    if (g && v >= 0) { g.current = v; save(); render(); }
  }
  if (e.target.id === 'importFile' && e.target.files[0]) {
    e.target.files[0].text().then(txt => {
      const data = JSON.parse(txt);
      if (!data.days || !data.habits || !data.goals) throw new Error('bad file');
      if (!confirm('Replace the data on this device with this backup?')) return;
      S = data; save(); render(); toast('Backup restored ✓');
    }).catch(() => toast('That file is not a valid backup'));
  }
});
view.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'hName') ACTIONS.addHabit();
});

// Roll over to the new day if the app stays open past midnight
let lastToday = todayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayKey() !== lastToday) {
    if (ui.date === lastToday) ui.date = todayKey();
    lastToday = todayKey(); render();
  }
});

if (location.hash.slice(1) in VIEWS) ui.tab = location.hash.slice(1); // e.g. index.html#insights
render();

// Offline support (works when served over https or localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js');
}
