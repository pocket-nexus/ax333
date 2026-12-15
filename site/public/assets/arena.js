// The arena (#arena): one radar per framework on three trials, the grail they
// reach for, the token frontier, and the PSP runtime bars. Checks and tokens come
// from ax333-data.json; PSP work per frame comes from the stress table below.
// The model toggle redraws everything for Frontier or DeepSeek-V4.1-Flash.

// PSP stress test: the same dynamic list in each framework on PPSSPPHeadless at
// 333 MHz, unminified, no model involved. Same numbers as the table in
// #wb-psp-template. `ms` is total work per frame; null is a cold eval that
// timed out. `kb` is the unminified bundle.
const PSP_STRESS = {
  rezor: { ms: 5.78, kb: 182 },
  vanilla: { ms: 6.26, kb: 136 },
  solid: { ms: 6.78, kb: 188 },
  'vue-vapor': { ms: 7.2, kb: 352 },
  svelte: { ms: 7.25, kb: 326 },
  'effect-ui': { ms: 26.79, kb: 1368 },
  react: { ms: 29.3, kb: 588 },
  angular: { ms: null, kb: 2330 }
};
const ORDER = ['solid', 'rezor', 'vue-vapor', 'svelte', 'react', 'effect-ui', 'angular', 'vanilla'];
const MODELS = {
  frontier: { name: 'Gemini 4 Neon High' },
  deepseek: { name: 'DeepSeek-V4.1-Flash (1017)' },
  deepseek1214: { name: 'DeepSeek-V4.1-Flash (1214, n=3)' },
  minimax: { name: 'MiniMax-M4' }
};
const BUDGET_MS = 16.67;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (n) => n.toFixed(1);
const millions = (n) => `${(n / 1e6).toFixed(2)}M`;

const fmtChecks = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function contenders(data, model) {
  const list = data[model] || [];
  return ORDER.filter((fw) => list.some((r) => r.fw === fw)).map((fw) => {
    const row = list.find((r) => r.fw === fw);
    return {
      id: fw,
      name: row.label,
      checks: row.checksPassed,
      tokens: row.avgTokensPerTask,
      psp: PSP_STRESS[fw].ms,
      kb: PSP_STRESS[fw].kb,
      baseline: fw === 'vanilla'
    };
  });
}

/** The three trials, each 0..1 against the best contender (or every check). */
function scorer(rows, total) {
  const fastest = Math.min(...rows.filter((c) => c.psp != null).map((c) => c.psp));
  const frugal = Math.min(...rows.map((c) => c.tokens));
  return (c) => ({
    correct: c.checks / total,
    fast: c.psp == null ? 0 : fastest / c.psp,
    frugal: frugal / c.tokens
  });
}

// Radar: Correct at the top, Fast lower right, Frugal lower left.
const RC = { x: 120, y: 108, r: 86 };
const ANGLES = [-90, 30, 150].map((d) => (d * Math.PI) / 180);
const at = (axis, v) => [RC.x + Math.cos(ANGLES[axis]) * RC.r * v, RC.y + Math.sin(ANGLES[axis]) * RC.r * v];
const tri = (a, b, c) => [at(0, a), at(1, b), at(2, c)].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function radar(values, label) {
  const rings = [0.25, 0.5, 0.75].map((k) => `<polygon class="rg" points="${tri(k, k, k)}"/>`).join('');
  const spokes = [0, 1, 2].map((i) => {
    const [x, y] = at(i, 1);
    return `<line class="rg" x1="${RC.x}" y1="${RC.y}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
  }).join('');
  const [tx, ty] = at(0, 1), [rx, ry] = at(1, 1), [lx, ly] = at(2, 1);
  const axes = `<text x="${tx}" y="${(ty - 10).toFixed(1)}" text-anchor="middle">I<tspan> · Correct</tspan></text>`
    + `<text x="${rx.toFixed(1)}" y="${(ry + 22).toFixed(1)}" text-anchor="middle">II<tspan> · Fast</tspan></text>`
    + `<text x="${lx.toFixed(1)}" y="${(ly + 22).toFixed(1)}" text-anchor="middle">III<tspan> · Frugal</tspan></text>`;
  let shape;
  if (values) {
    const dots = values.map((v, i) => {
      const [x, y] = at(i, v);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`;
    }).join('');
    shape = `<polygon class="shape" points="${tri(...values)}"/><g class="dots">${dots}</g>`;
  } else {
    shape = `<text class="open" x="${RC.x}" y="${RC.y + 14}" text-anchor="middle">?</text>`;
  }
  return `<svg class="ct-radar" viewBox="0 0 240 190" role="img" aria-label="${esc(label)}">${rings}${spokes}`
    + `<polygon class="grail" points="${tri(1, 1, 1)}"/>${shape}<g class="ax">${axes}</g></svg>`;
}

function renderContenders(rows, score, total) {
  const cards = rows.map((c) => {
    const s = score(c);
    const speed = c.psp == null ? '<b>Did not boot</b><span>timed out</span>' : `<b>${c.psp.toFixed(2)} ms</b><span>per frame on PSP</span>`;
    const label = `${c.name}: ${fmtChecks(c.checks)} of ${total} checks; ${c.psp == null ? 'did not boot on PSP' : `${c.psp.toFixed(2)} ms per frame on PSP`}; ${millions(c.tokens)} tokens per app.`;
    return `<article class="ct${c.baseline ? ' base' : ''}${c.psp == null ? ' fallen' : ''}">`
      + `<header><h3>${esc(c.name)}</h3>${c.baseline ? '<span>No framework</span>' : ''}</header>`
      + radar([s.correct, s.fast, s.frugal], label)
      + `<dl><div><dt>I</dt><dd><b>${fmtChecks(c.checks)}/${total}</b><span>checks passed</span></dd></div>`
      + `<div><dt>II</dt><dd>${speed}</dd></div>`
      + `<div><dt>III</dt><dd><b>${millions(c.tokens)}</b><span>tokens per app</span></dd></div></dl></article>`;
  }).join('');
  const open = '<article class="ct open-seat"><header><h3>Your framework</h3><span>Open seat</span></header>'
    + radar(null, 'An empty radar: the seat for your own framework.')
    + `<p>Any renderer that speaks <code>@pocketjs/framework/adapter</code> drives the same native tree, and can run the same four apps and ${total} checks.</p>`
    + '<a href="#adapter">Add your framework →</a></article>';
  return cards + open;
}

/** Every contender's shape inside the grail, none filling it. */
function renderEmblem(rows, score) {
  const c = { x: 160, y: 168 }, r = 128;
  const pt = (axis, v) => `${(c.x + Math.cos(ANGLES[axis]) * r * v).toFixed(1)},${(c.y + Math.sin(ANGLES[axis]) * r * v).toFixed(1)}`;
  const poly = (a, b, d) => [pt(0, a), pt(1, b), pt(2, d)].join(' ');
  const rings = [44, 88, 132, 176, 220].map((k, i) => `<circle cx="${c.x}" cy="${c.y}" r="${k}" style="--i:${i}"/>`).join('');
  const shapes = rows.map((x, i) => {
    const s = score(x);
    return `<polygon class="sh${x.baseline ? ' base' : ''}" style="--i:${i}" points="${poly(s.correct, s.fast, s.frugal)}"/>`;
  }).join('');
  const rx = c.x + Math.cos(ANGLES[1]) * r, ry = c.y + Math.sin(ANGLES[1]) * r, lx = c.x - (rx - c.x);
  return `<svg viewBox="0 0 320 300"><g class="rings">${rings}</g><polygon class="grail" points="${poly(1, 1, 1)}"/>${shapes}`
    + `<text x="${c.x}" y="${c.y - r - 12}" text-anchor="middle">I · CORRECT</text>`
    + `<text x="${rx.toFixed(1)}" y="${(ry + 22).toFixed(1)}" text-anchor="middle">II · FAST</text>`
    + `<text x="${lx.toFixed(1)}" y="${(ry + 22).toFixed(1)}" text-anchor="middle">III · FRUGAL</text></svg>`;
}

/** The legend's gold outline: the best measured on every trial, at once. */
function renderGrail(rows, score) {
  const top = Math.max(...rows.map((c) => c.checks));
  const correct = rows.filter((c) => c.checks === top).map((c) => c.name).join(' and ');
  const fastest = Math.min(...rows.filter((c) => c.psp != null).map((c) => c.psp));
  const fast = rows.find((c) => c.psp === fastest).name;
  const frugal = rows.find((c) => c.tokens === Math.min(...rows.map((x) => x.tokens))).name;
  const holders = rows.filter((c) => Object.values(score(c)).every((v) => v >= 0.9999)).map((c) => c.name);
  const verdict = holders.length ? `${holders.join(' and ')} holds it.` : 'No contender holds it yet.';
  return `<svg viewBox="0 0 30 27" aria-hidden="true"><polygon points="15,2 28.5,25 1.5,25"/></svg><p><b>The grail</b> is the gold outline: as correct as ${esc(correct)}, as fast as ${esc(fast)}, as frugal as ${esc(frugal)}, all at once. ${verdict}</p>`;
}

const hits = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// Each chart is drawn twice: a wide frame, and a narrow one that phones show at
// about its own size, so its text stays readable instead of scaling down.
const FRAMES = {
  wide: { W: 520, H: 330, L: 50, R: 506, T: 18, B: 280 },
  narrow: { W: 340, H: 300, L: 30, R: 330, T: 18, B: 250 }
};

/** Checks passed against tokens per app, with the frontier as a staircase. */
function pareto(rows, total, model, frame) {
  const { W, H, L, R, T, B } = FRAMES[frame];
  const runs = rows.map((c) => ({ c, checks: c.checks, tokens: c.tokens }));
  const lo = Math.min(...runs.map((r) => r.tokens)) / 1e6, hi = Math.max(...runs.map((r) => r.tokens)) / 1e6;
  const step = hi - lo > 8 ? 2 : hi - lo > 4 ? 1 : 0.5;
  const x0 = Math.floor((lo - step * 0.5) / step) * step, x1 = Math.ceil((hi + step * 0.4) / step) * step;
  const y0 = Math.min(44, Math.floor((Math.min(...runs.map((r) => r.checks)) - 2) / 5) * 5 - 1), y1 = total + 2;
  const sx = (m) => L + ((m - x0) / (x1 - x0)) * (R - L);
  const sy = (k) => T + ((y1 - k) / (y1 - y0)) * (B - T);

  // A contender is on the frontier when none spends fewer tokens and passes as many checks.
  const sorted = [...runs].sort((a, b) => a.tokens - b.tokens);
  const front = [];
  for (const r of sorted) if (!front.length || r.checks > front[front.length - 1].checks) front.push(r);

  let grid = '';
  for (let k = Math.ceil((y0 + 1) / 5) * 5; k < total - 2; k += 5) grid += `<line class="gl" x1="${L}" x2="${R}" y1="${sy(k)}" y2="${sy(k)}"/><text class="tk" x="${L - 8}" y="${sy(k) + 4}" text-anchor="end">${k}</text>`;
  for (let m = x0; m <= x1 + 1e-9; m += step) {
    const label = step < 1 ? m.toFixed(1) : String(m);
    grid += `<line class="gl v" x1="${sx(m)}" x2="${sx(m)}" y1="${T}" y2="${B}"/><text class="tk" x="${sx(m)}" y="${B + 18}" text-anchor="middle">${label}M</text>`;
  }
  const all = sy(total);
  grid += `<line class="all" x1="${L}" x2="${R}" y1="${all}" y2="${all}"/><text class="tk all-t" x="${L - 8}" y="${all + 4}" text-anchor="end">${total}</text>`;

  // The staircase starts at the first frontier point; the shade under it reaches the axis.
  let stair = `M${sx(front[0].tokens / 1e6)},${sy(front[0].checks)}`;
  for (let i = 0; i < front.length; i++) {
    if (i) stair += ` V${sy(front[i].checks)}`;
    stair += i + 1 < front.length ? ` H${sx(front[i + 1].tokens / 1e6)}` : ` H${R}`;
  }
  const shade = `M${sx(front[0].tokens / 1e6)},${B} V${sy(front[0].checks)} ${stair.slice(stair.indexOf(' ') + 1)} V${B} Z`;

  const lines = [{ x0: L, x1: R, y0: all - 3, y1: all + 3 }];
  front.forEach((r, i) => {
    const x = sx(r.tokens / 1e6), y = sy(r.checks);
    const next = i + 1 < front.length ? sx(front[i + 1].tokens / 1e6) : R;
    lines.push({ x0: x, x1: next, y0: y - 3, y1: y + 3 });
    if (i) lines.push({ x0: x - 3, x1: x + 3, y0: y, y1: sy(front[i - 1].checks) });
  });
  const placed = runs.map((r) => {
    const x = sx(r.tokens / 1e6), y = sy(r.checks);
    return { x0: x - 7, y0: y - 7, x1: x + 7, y1: y + 7 };
  });
  // Dots closer than their own size share one label, names in left-to-right order.
  // The frontier is labelled first, then left to right, each where it collides with nothing drawn.
  const order = [...front, ...sorted.filter((r) => !front.includes(r))];
  const groups = [];
  for (const r of order) {
    const near = groups.find((g) => g.some((o) => Math.hypot(sx(o.tokens / 1e6) - sx(r.tokens / 1e6), sy(o.checks) - sy(r.checks)) < 14));
    if (near) near.push(r); else groups.push([r]);
  }
  const labels = groups.map((g) => {
    g.sort((a, b) => a.tokens - b.tokens);
    const text = g.map((r) => r.c.name).join(' · ');
    const x = g.reduce((sum, r) => sum + sx(r.tokens / 1e6), 0) / g.length, y = sy(g[0].checks);
    const half = (sx(g[g.length - 1].tokens / 1e6) - sx(g[0].tokens / 1e6)) / 2;
    const w = text.length * 6.6 + 4;
    const tries = [[x + half + 11, y + 4, 'start'], [x - half - 11, y + 4, 'end'], [x, y - 12, 'middle'], [x, y + 20, 'middle'],
      [x + half + 8, y + 18, 'start'], [x - half - 8, y + 18, 'end'], [x + half + 8, y - 10, 'start'], [x - half - 8, y - 10, 'end'],
      [x, y + 32, 'middle'], [x, y - 24, 'middle']];
    for (const t of tries) {
      const bx = t[2] === 'start' ? t[0] : t[2] === 'end' ? t[0] - w : t[0] - w / 2;
      const box = { x0: bx, y0: t[1] - 11, x1: bx + w, y1: t[1] + 3 };
      if (box.x0 < L + 2 || box.x1 > R + 12 || box.y0 < T - 14 || box.y1 > B - 2) continue;
      if (placed.some((p) => hits(p, box)) || lines.some((p) => hits(p, box))) continue;
      placed.push(box);
      const on = g.some((r) => front.includes(r));
      return `<text class="lb${on ? ' on' : ''}" x="${t[0].toFixed(1)}" y="${t[1].toFixed(1)}" text-anchor="${t[2]}">${esc(text)}</text>`;
    }
    console.warn(`[AX333 arena] no room for ${text}'s label in the ${frame} ${model} frontier; the dot keeps its tooltip`);
    return '';
  }).join('');
  const marks = runs.map((r) => {
    const x = sx(r.tokens / 1e6), y = sy(r.checks);
    const on = front.includes(r);
    const tip = `${r.c.name}|${fmtChecks(r.checks)} of ${total} checks|${millions(r.tokens)} tokens per app${on ? '|On the frontier' : ''}`;
    return `<g class="pt${on ? ' on' : ''}${r.c.baseline ? ' base' : ''}" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip.replace(/\|/g, ', '))}">`
      + `<circle class="hit" cx="${x}" cy="${y}" r="14"/><circle class="dot" cx="${x}" cy="${y}" r="${on ? 6 : 5}"/></g>`;
  }).join('') + labels;

  const axes = `<text class="axt" x="${R}" y="${H - 4}" text-anchor="end">Tokens per app → fewer is better</text>`
    + `<text class="axt" x="${Math.max(0, L - 40)}" y="${T - 6}">Checks passed ↑</text>`;
  const name = MODELS[model].name;
  const svg = `<svg class="pf ${frame}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Checks passed against tokens per app for ${esc(name)}; the frontier holds ${esc(front.map((r) => r.c.name).join(' and '))}.">`
    + `${grid}<path class="shade" d="${shade}"/><path class="stair" d="${stair}"/>${marks}${axes}</svg>`;
  const names = front.map((r) => r.c.name);
  const note = names.length === 1
    ? `With ${name}, <b>${esc(names[0])}</b> holds the frontier alone: no other framework passes as many checks for fewer tokens.`
    : `With ${name}, <b>${esc(names.slice(0, -1).join(', '))}</b> and <b>${esc(names[names.length - 1])}</b> hold the frontier: no other framework passes as many checks for fewer tokens.`;
  return { svg, note };
}

/** PSP work per frame, fastest first, against the 60 fps budget. */
function runtime(rows, frame) {
  const sorted = [...rows].sort((a, b) => (a.psp ?? Infinity) - (b.psp ?? Infinity));
  const wide = frame === 'wide';
  const W = FRAMES[frame].W, L = wide ? 104 : 80, rowH = 34, top = 30;
  const max = Math.max(...rows.filter((c) => c.psp != null).map((c) => c.psp)), scale = (W - L - (wide ? 168 : 72)) / max;
  const H = top + sorted.length * rowH + 8;
  const budgetX = L + BUDGET_MS * scale;
  const bars = sorted.map((c, i) => {
    const y = top + i * rowH;
    const name = `<text class="nm" x="${L - 12}" y="${y + 15}" text-anchor="end">${esc(c.name)}</text>`;
    if (c.psp == null) return `${name}<text class="val dim" x="${L}" y="${y + 15}">did not boot</text>`;
    const over = c.psp > BUDGET_MS;
    const w = c.psp * scale;
    return `${name}<rect class="bar${over ? ' over' : ''}${c.baseline ? ' base' : ''}" x="${L}" y="${y + 3}" width="${w.toFixed(1)}" height="16" rx="4"/>`
      + `<text class="val" x="${(L + w + 8).toFixed(1)}" y="${y + 15}">${c.psp.toFixed(2)} ms${over && wide ? ' · drops frames' : ''}</text>`;
  }).join('');
  return `<svg class="rt ${frame}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Work per frame on a 333 MHz PSP: ${sorted.map((c) => `${c.name} ${c.psp == null ? 'did not boot' : `${c.psp.toFixed(2)} ms`}`).join(', ')}.">`
    + `<line class="budget" x1="${budgetX}" x2="${budgetX}" y1="${top - 12}" y2="${H}"/>`
    + `<text class="budget-t" x="${budgetX + 6}" y="${top - 14}">16.67 ms · 60 fps</text>${bars}</svg>`;
}

function runtimeNote(rows) {
  const floor = rows.find((c) => c.baseline);
  const nonBase = rows.filter((c) => !c.baseline && c.psp != null).sort((a, b) => a.psp - b.psp);
  const fastestFw = nonBase[0];
  const over = rows.filter((c) => c.psp != null && c.psp > BUDGET_MS).sort((a, b) => a.psp - b.psp).map((c) => c.name);
  const lead = fastestFw.psp < floor.psp
    ? `<b>${esc(fastestFw.name)}</b> runs faster than Vanilla's hand-written native calls (<b>${fastestFw.psp.toFixed(2)} ms</b> vs ${floor.psp.toFixed(2)} ms).`
    : `<b>${esc(fastestFw.name)}</b> runs within <b>${Math.round(((fastestFw.psp - floor.psp) / floor.psp) * 100)}%</b> of Vanilla's hand-written native calls.`;
  return `<p class="pf-note">${lead} ${esc(over.join(' and '))} need more than a whole 60 fps frame of work for every frame.</p>`
    + rows.filter((c) => c.psp == null).map((c) => `<p class="pf-note dim">${esc(c.name)}'s ${(c.kb / 1000).toFixed(1)} MB bundle timed out before its first frame.</p>`).join('');
}

function mountTooltip(box) {
  const tip = box.querySelector('.pf-tip');
  const hide = () => { tip.hidden = true; };
  const show = (point) => {
    const [name, ...lines] = point.dataset.tip.split('|');
    tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: name }), ...lines.flatMap((line, i) => [i ? document.createElement('br') : '', line]));
    const dot = point.querySelector('.dot').getBoundingClientRect();
    const wrap = box.getBoundingClientRect();
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(dot.left + dot.width / 2 - wrap.left, half), wrap.width - half)}px`;
    tip.style.top = `${dot.top - wrap.top}px`;
  };
  // A mouse shows the tip while it hovers; a tap keeps it until the next tap elsewhere.
  box.addEventListener('pointerover', (e) => { const p = e.target.closest?.('.pt'); if (p) show(p); });
  box.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && e.target.closest?.('.pt') && !e.relatedTarget?.closest?.('.pt')) hide(); });
  box.addEventListener('focusin', (e) => { const p = e.target.closest?.('.pt'); if (p) show(p); });
  box.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.pt')) hide(); });
  return hide;
}

export async function initArena(dataUrl = './assets/ax333-data.json') {
  const section = document.getElementById('arena');
  if (!section) return;
  const res = await fetch(dataUrl, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load ${dataUrl}: ${res.status}`);
  const data = await res.json();
  const total = data.totalChecks;
  const el = (key) => section.querySelector(`[data-arena-${key}]`);
  const emblem = section.querySelector('[data-emblem]');
  const frontier = el('frontier');
  frontier.insertAdjacentHTML('beforeend', '<div class="pf-tip" hidden></div>');
  const hideTip = mountTooltip(frontier);

  const draw = (model) => {
    const rows = contenders(data, model);
    const score = scorer(rows, total);
    emblem.innerHTML = renderEmblem(rows, score);
    el('grail').innerHTML = renderGrail(rows, score);
    el('contenders').innerHTML = renderContenders(rows, score, total);
    const wide = pareto(rows, total, model, 'wide'), narrow = pareto(rows, total, model, 'narrow');
    frontier.querySelectorAll('svg').forEach((svg) => svg.remove());
    frontier.insertAdjacentHTML('afterbegin', wide.svg + narrow.svg);
    el('note').innerHTML = wide.note;
    el('runtime').innerHTML = runtime(rows, 'wide') + runtime(rows, 'narrow') + runtimeNote(rows);
    hideTip();
  };

  const buttons = [...section.querySelectorAll('[data-arena-model]')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const b of buttons) {
        const on = b === button;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      }
      draw(button.dataset.arenaModel);
    });
  }
  draw('frontier');

  // The contenders' shapes rise inside the grail when the emblem comes into view.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { emblem.classList.add('in'); io.disconnect(); }
    });
    io.observe(emblem);
  }
}
