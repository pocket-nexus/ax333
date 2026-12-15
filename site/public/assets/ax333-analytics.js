// AX333 ranked leaderboard, mode shift, model flip, token usage, and model
// fingerprint.
// Driven 100% by ./assets/ax333-data.json (generated deterministically by scripts/summarize.ts).

const FW_COLOR = {
  solid: '#4f88c6',
  rezor: '#8b5cf6',
  svelte: '#ff7a45',
  react: '#3fd0e8',
  'effect-ui': '#ffd23f',
  'vue-vapor': '#42b883',
  vanilla: '#a9a3b8',
  angular: '#dd0031',
};

const FW_TEXT = {
  solid: '#7cb3eb',
  rezor: '#b794f4',
  svelte: '#ff9b70',
  react: '#5ce1f6',
  'effect-ui': '#ffd23f',
  'vue-vapor': '#5fd39e',
  vanilla: '#d8d2e6',
  angular: '#ff6b81',
};

const TASKS = ['clear', 'linear', 'lody', 'affine'];

const fmtM = (n) => `${(n / 1e6).toFixed(2)}M`;
const fmtK = (n) => `${Math.round(n / 1e3)}k`;
const fmtMs = (v) => (v == null ? '—' : v >= 1000 ? `${(v / 1000).toFixed(2)}s` : `${Math.round(v)}ms`);
const fmtChk = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const scoreOf = (row, mode) => (mode === 'modern' ? row.modernAvg : row.physics333Avg);
const cellScoreOf = (cell, mode) => (mode === 'modern' ? cell.modernPct : cell.physics333Pct);

// Simple 1D vertical label relaxation to prevent overlapping SVG text labels
function relaxLabels(items, minGap = 15, topPad = 36, botPad = 360) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 14; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (Math.abs(prev.x - cur.x) < 120 && cur.ly - prev.ly < minGap) {
        const push = (minGap - (cur.ly - prev.ly)) / 2;
        prev.ly = Math.max(topPad, prev.ly - push);
        cur.ly = Math.min(botPad, cur.ly + push);
      }
    }
  }
  return sorted;
}

export async function initAX333Analytics() {
  const res = await fetch('./assets/ax333-data.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load ax333-data.json: ${res.status}`);
  const DATA = await res.json();

  const MODEL_META = {
    frontier: { key: 'frontier', label: 'Frontier (Gemini 4 Neon High)', short: 'Frontier', code: 'FR' },
    deepseek: { key: 'deepseek', label: 'DeepSeek-V4.1-Flash (1017)', short: 'DS 1017', code: '1017' },
    deepseek1214: { key: 'deepseek1214', label: 'DeepSeek-V4.1-Flash (1214 · n=3)', short: 'DS 1214', code: '1214' },
    minimax: { key: 'minimax', label: 'MiniMax-M4 (thinking=high)', short: 'MiniMax-M4', code: 'M4' },
  };
  const modelRows = (key) => DATA[key] || DATA.frontier;

  // Shared reactive state
  const state = {
    wbTab: 'fr',         // fr | ds | ds1214 | m4 | tok | psp
    wbMode: 'modern',    // modern | physics333
    wbExpanded: null,    // fw id for inline task drawer
    shiftModel: 'frontier',
    flipBase: 'ds1017-to-1214',
    flipMode: 'modern',
    baseModel: 'frontier',
    baseMode: 'modern',
    storyIdx: 0,
  };

  // Update dynamic suite metadata badges across the page
  const totalChecks = DATA.totalChecks || 69;
  document.querySelectorAll('[data-total-checks]').forEach((el) => {
    el.textContent = String(totalChecks);
  });

  // =========================================================================
  // 1. WORKBENCH RANKED DEEPSWE-STYLE LEADERBOARD CARDS + TOKEN BOARD
  // =========================================================================
  function renderWorkbench() {
    const host = document.getElementById('wb-dynamic');
    const meta = document.getElementById('wb-meta');
    if (!host) return;

    document.getElementById('wb-mode-seg').hidden = state.wbTab === 'psp';

    const modeLabel = state.wbMode === 'modern' ? 'Modern Hardware (PSP OFF)' : '333 MHz Physics (PSP ON)';

    if (state.wbTab === 'psp') {
      meta.textContent = 'Pure runtime stress test (unminified JS, no LLM) · 16.67 ms = 60 fps on PPSSPPHeadless 333 MHz';
      host.innerHTML = document.getElementById('wb-psp-template').innerHTML;
      return;
    }

    if (state.wbTab === 'tok') {
      meta.textContent = `Token Usage Leaderboard · sorted by Avg Total Tokens / App on Frontier (lower is less token burn; ${modeLabel} score shown)`;
      const dMap = Object.fromEntries(DATA.deepseek.map((r) => [r.fw, r]));
      const d12Map = DATA.deepseek1214 ? Object.fromEntries(DATA.deepseek1214.map((r) => [r.fw, r])) : null;
      const mMap = DATA.minimax ? Object.fromEntries(DATA.minimax.map((r) => [r.fw, r])) : null;
      const ordered = [...DATA.frontier].sort(
        (a, b) => a.avgTokensPerTask - b.avgTokensPerTask,
      );
      const maxTok = Math.max(...ordered.map((r) => r.avgTokensPerTask), 1);
      let html = `<div class="ds-list">`;
      ordered.forEach((fr, idx) => {
        const ds = dMap[fr.fw];
        const ds12 = d12Map ? d12Map[fr.fw] : null;
        const m4 = mMap ? mMap[fr.fw] : null;
        const col = FW_COLOR[fr.fw] || '#a9a3b8';
        const barW = Math.max(8, Math.min(100, (fr.avgTokensPerTask / maxTok) * 100));
        html += `
          <div class="ds-card">
            <div class="ds-card-head">
              <div class="ds-fw">
                <span class="ds-rank">#${idx + 1}</span>
                <i class="ds-dot" style="background:${col}"></i>
                <strong>${fr.label}</strong>
                <span class="ds-tag">FR ${scoreOf(fr, state.wbMode).toFixed(1)}% · 1017 ${scoreOf(ds, state.wbMode).toFixed(1)}%${ds12 ? ` · 1214 ${scoreOf(ds12, state.wbMode).toFixed(1)}%` : ''}${m4 ? ` · M4 ${scoreOf(m4, state.wbMode).toFixed(1)}%` : ''}</span>
              </div>
              <div class="ds-score-big" style="color:${FW_TEXT[fr.fw]}">${fmtM(fr.avgTokensPerTask)} <small>/ app</small></div>
            </div>
            <div class="ds-bar-track"><div class="ds-bar-fill" style="width:${barW.toFixed(1)}%;background:${col};opacity:0.88"></div></div>
            <div class="ds-sub">
              <span>FR <b>${fmtM(fr.avgTokensPerTask)}</b>/app</span>
              <span>1017 <b>${fmtM(ds.avgTokensPerTask)}</b>/app</span>
              ${ds12 ? `<span>1214 <b>${fmtM(ds12.avgTokensPerTask)}</b>/app</span>` : ''}
              ${m4 ? `<span>M4 <b>${fmtM(m4.avgTokensPerTask)}</b>/app</span>` : ''}
            </div>
          </div>`;
      });
      html += `</div>`;
      host.innerHTML = html;
      return;
    }

    const tabModelKey =
      state.wbTab === 'fr'
        ? 'frontier'
        : state.wbTab === 'm4'
          ? 'minimax'
          : state.wbTab === 'ds1214'
            ? 'deepseek1214'
            : 'deepseek';
    const rows = [...modelRows(tabModelKey)].sort(
      (a, b) => scoreOf(b, state.wbMode) - scoreOf(a, state.wbMode) || b.rawAvg - a.rawAvg,
    );
    const isMulti = rows.some((r) => r.reps > 1);
    meta.textContent = `${MODEL_META[tabModelKey].label} · ${rows.length} frameworks × 4 apps (${totalChecks} checks${isMulti ? ', 3-rep mean' : ''}) · ${modeLabel}`;

    let html = `<div class="ds-list">`;
    rows.forEach((r, idx) => {
      const col = FW_COLOR[r.fw] || '#a9a3b8';
      const sc = scoreOf(r, state.wbMode);
      const sd = state.wbMode === 'modern' ? r.modernStd : r.physStd;
      const delta = r.physics333Avg - r.modernAvg;
      const expanded = state.wbExpanded === r.fw;
      const pspDenom = r.pspTotal ?? 4;
      html += `
        <div class="ds-card ${expanded ? 'open' : ''}" data-expand-fw="${r.fw}">
          <div class="ds-card-head">
            <div class="ds-fw">
              <span class="ds-rank">#${idx + 1}</span>
              <i class="ds-dot" style="background:${col}"></i>
              <strong>${r.label}</strong>
              <span class="ds-tag">${fmtChk(r.checksPassed)}/${r.checksTotal} checks${sd != null ? ` · ±${sd.toFixed(1)}` : ''}</span>
              ${state.wbMode === 'physics333' && delta < -0.5 ? `<span class="ds-delta neg">${delta.toFixed(1)} vs modern</span>` : ''}
            </div>
            <div class="ds-score-big">${sc.toFixed(1)}<small>%</small></div>
          </div>
          <div class="ds-bar-track">
            <div class="ds-bar-fill" style="width:${Math.max(1.5, sc).toFixed(1)}%;background:${col}"></div>
            ${state.wbMode === 'physics333' && r.modernAvg > sc + 1 ? `<div class="ds-bar-ghost" style="left:${sc.toFixed(1)}%;width:${(r.modernAvg - sc).toFixed(1)}%" title="Modern score: ${r.modernAvg.toFixed(1)}%"></div>` : ''}
          </div>
          <div class="ds-sub">
            <span>Tokens <b>${fmtM(r.avgTokensPerTask)}</b>/app</span>
            <span>Out <b>${fmtK(r.avgOutPerTask)}</b>/app</span>
            <span>Work/f <b>${r.meanAvgWorkMs != null ? r.meanAvgWorkMs.toFixed(1) + 'ms' : 'timeout'}</b></span>
            <span>Boot <b>${fmtMs(r.meanEvalMs)}</b></span>
            <span>PSP <b>${r.pspCount}/${pspDenom}</b></span>
          </div>
          ${expanded ? `
            <div class="ds-detail">
              ${TASKS.map((t) => {
                const c = r.cells[t];
                const csc = cellScoreOf(c, state.wbMode);
                const status = !c.buildOk ? 'boot err' : !c.pspPass ? `PSP ${c.avgWorkMs != null ? c.avgWorkMs.toFixed(1) + 'ms / ' + c.maxWorkMs.toFixed(0) + 'ms pk' : 'timeout'}` : !c.perfPass ? (c.perfFailures.length ? c.perfFailures.join(', ') : 'perf gate') : `60fps (${c.avgWorkMs.toFixed(1)}ms)`;
                return `<div class="ds-detail-cell">
                  <div class="ds-dc-top"><span>${t}</span><b>${csc.toFixed(1)}%</b></div>
                  <div class="ds-dc-sub">${fmtChk(c.passed)}/${c.total} · ${status}</div>
                </div>`;
              }).join('')}
            </div>` : ''}
        </div>`;
    });
    html += `</div>`;
    host.innerHTML = html;

    host.querySelectorAll('[data-expand-fw]').forEach((card) => {
      card.addEventListener('click', () => {
        const fw = card.getAttribute('data-expand-fw');
        state.wbExpanded = state.wbExpanded === fw ? null : fw;
        renderWorkbench();
      });
    });
  }

  document.querySelectorAll('[data-wb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.wbTab = btn.getAttribute('data-wb');
      document.querySelectorAll('[data-wb]').forEach((b) => b.classList.toggle('on', b === btn));
      renderWorkbench();
    });
  });
  document.querySelectorAll('[data-wb-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.wbMode = btn.getAttribute('data-wb-mode');
      document.querySelectorAll('[data-wb-mode]').forEach((b) => b.classList.toggle('on', b === btn));
      renderWorkbench();
    });
  });

  // =========================================================================
  // 2. DUAL SLOPE CHARTS: (A) MODE SHIFT (Modern -> 333MHz), (B) MODEL FLIP (DS -> Frontier)
  // =========================================================================
  function renderSlope(svgId, series, leftHead, rightHead) {
    const svg = document.getElementById(svgId);
    if (!svg) return;
    const W = 460, H = 310, X1 = 132, X2 = 356, TOP = 46, BOT = 286;
    const yOf = (sc) => TOP + ((100 - sc) / 100) * (BOT - TOP);

    let html = '<defs>';
    series.forEach((s) => {
      html += `<linearGradient id="${svgId}-${s.fw}" gradientUnits="userSpaceOnUse" x1="${X1}" y1="0" x2="${X2}" y2="0"><stop offset="0%" stop-color="${s.col}" stop-opacity=".68"/><stop offset="100%" stop-color="${s.col}"/></linearGradient>`;
    });
    html += '</defs>';

    [100, 75, 50, 25, 0].forEach((v) => {
      const y = yOf(v);
      html += `<line x1="${X1}" y1="${y.toFixed(1)}" x2="${X2}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 4"/>`;
    });

    html += `
      <line x1="${X1}" y1="${TOP - 4}" x2="${X1}" y2="${BOT + 4}" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
      <line x1="${X2}" y1="${TOP - 4}" x2="${X2}" y2="${BOT + 4}" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
      <text x="${X1}" y="22" text-anchor="middle" fill="#a9a3b8" font-size="11.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="600">${leftHead}</text>
      <text x="${X2}" y="22" text-anchor="middle" fill="#f6f3fb" font-size="11.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">${rightHead}</text>
    `;

    const leftLbls = series.map((s) => ({ ...s, x: X1, y: yOf(s.left), ly: yOf(s.left) }));
    const rightLbls = series.map((s) => ({ ...s, x: X2, y: yOf(s.right), ly: yOf(s.right) }));
    const gap = series.length >= 8 ? 16 : 18;
    relaxLabels(leftLbls, gap, TOP, BOT);
    relaxLabels(rightLbls, gap, TOP, BOT);
    const lMap = Object.fromEntries(leftLbls.map((x) => [x.fw, x.ly]));
    const rMap = Object.fromEntries(rightLbls.map((x) => [x.fw, x.ly]));

    series.forEach((s) => {
      const y1 = yOf(s.left), y2 = yOf(s.right);
      const mx1 = X1 + (X2 - X1) * 0.42, mx2 = X1 + (X2 - X1) * 0.58;
      html += `<path d="M ${X1} ${y1.toFixed(1)} C ${mx1.toFixed(1)} ${y1.toFixed(1)}, ${mx2.toFixed(1)} ${y2.toFixed(1)}, ${X2} ${y2.toFixed(1)}" fill="none" stroke="url(#${svgId}-${s.fw})" stroke-width="${Math.abs(s.right - s.left) > 20 ? 3.2 : 2.3}"/>`;
      html += `<circle cx="${X1}" cy="${y1.toFixed(1)}" r="4.8" fill="${s.col}"/>`;
      html += `<circle cx="${X2}" cy="${y2.toFixed(1)}" r="5.2" fill="${s.col}"/>`;
      const ly = lMap[s.fw], ry = rMap[s.fw];
      if (Math.abs(ly - y1) > 4) html += `<line x1="${X1 - 7}" y1="${y1.toFixed(1)}" x2="${X1 - 15}" y2="${ly.toFixed(1)}" stroke="${s.col}" stroke-opacity="0.4" stroke-width="1"/>`;
      if (Math.abs(ry - y2) > 4) html += `<line x1="${X2 + 7}" y1="${y2.toFixed(1)}" x2="${X2 + 15}" y2="${ry.toFixed(1)}" stroke="${s.col}" stroke-opacity="0.4" stroke-width="1"/>`;
      html += `<text x="${X1 - 18}" y="${(ly + 4).toFixed(1)}" text-anchor="end" fill="${s.tCol}" font-size="11" font-weight="700">${s.name} ${s.left.toFixed(1)}</text>`;
      html += `<text x="${X2 + 18}" y="${(ry + 4).toFixed(1)}" text-anchor="start" fill="${s.tCol}" font-size="11" font-weight="700">${s.right.toFixed(1)} (${s.rRank})</text>`;
    });

    svg.innerHTML = html;
  }

  function renderModeShift() {
    const rows = modelRows(state.shiftModel);
    const sortedRight = [...rows].sort((a, b) => b.physics333Avg - a.physics333Avg);
    const rankMap = Object.fromEntries(sortedRight.map((r, i) => [r.fw, `#${i + 1}`]));
    const series = rows.map((r) => ({
      fw: r.fw,
      name: r.label,
      left: r.modernAvg,
      right: r.physics333Avg,
      col: FW_COLOR[r.fw],
      tCol: FW_TEXT[r.fw],
      rRank: rankMap[r.fw],
    }));
    renderSlope('shift-svg', series, 'Modern (PSP OFF)', '333 MHz (PSP ON)');
    const foot = document.getElementById('shift-foot');
    if (foot) {
      const biggestDrop = [...rows].sort((a, b) => (a.physics333Avg - a.modernAvg) - (b.physics333Avg - b.modernAvg))[0];
      foot.innerHTML = `Flipping 333 MHz ON leaves lean frameworks intact while cutting heavy runtimes — largest drop on ${MODEL_META[state.shiftModel].short}: <b>${biggestDrop.label}</b> (${biggestDrop.modernAvg.toFixed(1)} → ${biggestDrop.physics333Avg.toFixed(1)}).`;
    }
  }

  function renderModelFlip() {
    const isDsCompare = state.flipBase === 'ds1017-to-1214';
    const leftKey = isDsCompare ? 'deepseek' : state.flipBase;
    const rightKey = isDsCompare ? 'deepseek1214' : 'frontier';
    const leftRows = modelRows(leftKey);
    const rightRows = modelRows(rightKey);
    const leftMeta = MODEL_META[leftKey];
    const rightMeta = MODEL_META[rightKey];
    const lMap = Object.fromEntries(leftRows.map((r) => [r.fw, r]));
    const commonRight = rightRows.filter((r) => lMap[r.fw]);
    const sortedRight = [...commonRight].sort((a, b) => scoreOf(b, state.flipMode) - scoreOf(a, state.flipMode));
    const rankMap = Object.fromEntries(sortedRight.map((r, i) => [r.fw, `#${i + 1}`]));
    const series = commonRight.map((rt) => {
      const lt = lMap[rt.fw];
      return {
        fw: rt.fw,
        name: rt.label,
        left: scoreOf(lt, state.flipMode),
        right: scoreOf(rt, state.flipMode),
        col: FW_COLOR[rt.fw],
        tCol: FW_TEXT[rt.fw],
        rRank: rankMap[rt.fw],
      };
    });
    const titleEl = document.getElementById('flip-title');
    if (titleEl) {
      titleEl.innerHTML = isDsCompare
        ? `Symmetric Model Flip (DS 1017 → DS 1214 n=3)`
        : `Symmetric Model Flip (${leftMeta.code} → Frontier<sup class="fn">1</sup>)`;
    }
    const leftHead =
      leftKey === 'deepseek' ? 'DeepSeek 1017' : leftKey === 'deepseek1214' ? 'DeepSeek 1214 (n=3)' : 'MiniMax-M4';
    const rightHead = isDsCompare ? 'DeepSeek 1214 (n=3)' : 'Frontier¹';
    renderSlope('flip-svg', series, leftHead, rightHead);
    const foot = document.getElementById('flip-foot');
    if (foot) {
      const commonLeft = leftRows.filter((r) => commonRight.some((x) => x.fw === r.fw));
      const leftTop = [...commonLeft].sort((a, b) => scoreOf(b, state.flipMode) - scoreOf(a, state.flipMode))[0];
      const rightTop = sortedRight[0];
      foot.innerHTML = `Symmetric ${series.length}×4 matrix (${totalChecks} checks): ${leftMeta.short} #1 is <b>${leftTop.label}</b> (${scoreOf(leftTop, state.flipMode).toFixed(1)}), while ${rightMeta.short} #1 is <b>${rightTop.label}</b> (${scoreOf(rightTop, state.flipMode).toFixed(1)}).`;
    }
  }

  document.querySelectorAll('[data-shift-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.shiftModel = btn.getAttribute('data-shift-model');
      document.querySelectorAll('[data-shift-model]').forEach((b) => b.classList.toggle('on', b === btn));
      renderModeShift();
    });
  });
  document.querySelectorAll('[data-flip-base]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.flipBase = btn.getAttribute('data-flip-base');
      document.querySelectorAll('[data-flip-base]').forEach((b) => b.classList.toggle('on', b === btn));
      renderModelFlip();
    });
  });
  document.querySelectorAll('[data-flip-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.flipMode = btn.getAttribute('data-flip-mode');
      document.querySelectorAll('[data-flip-mode]').forEach((b) => b.classList.toggle('on', b === btn));
      renderModelFlip();
    });
  });

  // =========================================================================
  // 3. VANILLA BASELINE + AVG TOKENS / APP DUAL BAR CHART
  // =========================================================================
  function renderVanillaAndTokens() {
    const svg = document.getElementById('vanilla-svg');
    if (!svg) return;
    const rows = [...modelRows(state.baseModel)].sort(
      (a, b) => scoreOf(b, state.baseMode) - scoreOf(a, state.baseMode),
    );
    const van = rows.find((r) => r.fw === 'vanilla');
    const baseScore = van ? scoreOf(van, state.baseMode) : 50;
    const maxTok = Math.max(...rows.map((r) => r.avgTokensPerTask || 0), 1);

    const L1 = 114, R1 = 480, L2 = 640, R2 = 842, TOP = 34, ROW_H = 34;
    svg.setAttribute('viewBox', `0 0 920 ${TOP + rows.length * ROW_H + 24}`);
    const xScore = (s) => L1 + (s / 100) * (R1 - L1);
    const xBase = xScore(baseScore);
    const xTok = (t) => L2 + Math.min(1, t / maxTok) * (R2 - L2);

    let html = `
      <text x="${L1}" y="16" fill="#a9a3b8" font-size="11" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="600">SCORE VS. VANILLA BASELINE (${state.baseMode === 'modern' ? 'MODERN' : '333 MHz'})</text>
      <text x="${L2}" y="16" fill="#a9a3b8" font-size="11" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="600">AVG TOTAL TOKENS / APP (LOWER = LESS BURN)</text>
      <line x1="${xBase.toFixed(1)}" y1="24" x2="${xBase.toFixed(1)}" y2="${TOP + rows.length * ROW_H}" stroke="#a9a3b8" stroke-width="1.5" stroke-dasharray="4 4"/>
      <text x="${xBase.toFixed(1)}" y="${TOP + rows.length * ROW_H + 14}" text-anchor="middle" fill="#ddd6ea" font-size="10.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">Vanilla = ${baseScore.toFixed(1)}</text>
    `;

    rows.forEach((r, i) => {
      const y = TOP + i * ROW_H;
      const sc = scoreOf(r, state.baseMode);
      const delta = sc - baseScore;
      const isBase = r.fw === 'vanilla';
      const below = !isBase && delta < 0;
      const bw = Math.max(4, xScore(sc) - L1);
      const col = FW_COLOR[r.fw];
      const tok = r.avgTokensPerTask || 0;
      const tw = Math.max(6, xTok(tok) - L2);

      html += `
        <text x="${L1 - 12}" y="${y + 18}" text-anchor="end" fill="${isBase ? '#f6f3fb' : below ? '#ffb0cf' : '#ddd6ea'}" font-size="12.5" font-weight="${isBase ? 700 : 600}">${r.label}</text>
        <rect x="${L1}" y="${y + 6}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${col}" fill-opacity="${below ? 0.72 : 0.92}"/>
        <text x="${(L1 + bw + 8).toFixed(1)}" y="${y + 18}" fill="#f6f3fb" stroke="#17151f" stroke-width="6" stroke-linejoin="round" paint-order="stroke" font-size="11.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">${sc.toFixed(1)}</text>
        <text x="588" y="${y + 18}" text-anchor="end" fill="${isBase ? '#a9a3b8' : below ? '#ff5f9e' : '#3fd0e8'}" font-size="11.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">${isBase ? 'BASE' : (delta >= 0 ? '+' : '') + delta.toFixed(1)}</text>
        <rect x="${L2}" y="${y + 7}" width="${tw.toFixed(1)}" height="14" rx="4" fill="${col}" fill-opacity="0.45" stroke="${col}" stroke-opacity="0.7"/>
        <text x="${(L2 + tw + 8).toFixed(1)}" y="${y + 18}" fill="#ece8f4" font-size="11" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">${fmtM(tok)}</text>
      `;
    });

    svg.innerHTML = html;
  }

  document.querySelectorAll('[data-base-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.baseModel = btn.getAttribute('data-base-model');
      document.querySelectorAll('[data-base-model]').forEach((b) => b.classList.toggle('on', b === btn));
      renderVanillaAndTokens();
    });
  });
  document.querySelectorAll('[data-base-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.baseMode = btn.getAttribute('data-base-mode');
      document.querySelectorAll('[data-base-mode]').forEach((b) => b.classList.toggle('on', b === btn));
      renderVanillaAndTokens();
    });
  });

  // =========================================================================
  // 4. DYNAMIC STORY BARS
  // =========================================================================
  const STORY_COPY = [
    {
      key: 'clear',
      title: 'Clear — Gesture Choreography, Variable-Height Subtasks & Undo',
      lead: 'In 2012, Evan You built <a href="https://github.com/yyx990803/clear" target="_blank" rel="noreferrer">a web recreation</a> of Realmac\'s gesture-first Clear app. AX333 strips out pre-baked list mutations and requires continuous swipe physics, variable-height subtask reordering, cross-list bulk moves, priority filtering, responsive viewport adaptation, and transactional Undo.',
      mech: 'Tests 22 checks across 3 phases: pull-to-create/back/clear, pinch insert, inline keypad, variable-height long-press reorder with BTN.CROSS cancel, cross-list Move + Undo, priority × completion filters, and 0 idle HostOps.',
    },
    {
      key: 'linear',
      title: 'Pocket Linear — 3-Way Merge, Blockers & Optimistic Sync',
      lead: '<a href="https://linear.app" target="_blank" rel="noreferrer">Linear</a> became the reference point for local-first client state. AX333 condenses those concurrency invariants onto a 480×272 Windows 98 Classic workbench: 60 windowed issues (<= 145 live nodes), 0 ms optimistic writes across 3 panes, selective rollback, out-of-order async cancellation, 3-way field auto-merge vs conflict modal, and dependency blocker guards.',
      mech: 'Tests 16 checks across 3 phases: LIN-2 503 selective rollback, Auth/Perf stale race cancel, offline queue + LIN-5 remote delta, LIN-4 conflict modal, LIN-6 disjoint 3-way auto-merge, LIN-3 blocker jump/unblock, multi-facet sort + focus anchoring.',
    },
    {
      key: 'lody',
      title: 'Lody — Multi-Agent Orchestrator & Dual-Pane Streaming',
      lead: 'Distilled from <a href="https://github.com/LodyAI/Lody" target="_blank" rel="noreferrer">Lody (LodyAI/Lody)</a>\'s real React + Jotai workspace into Mac OS X Aqua: concurrent multi-session streams, collapsible parent/child agent trees, cascading tree Archive + Undo, interactive hunk-level Diff Accept/Reject with geometric reflow, and side-by-side Split Pin view.',
      mech: 'Tests 16 checks across 3 phases: per-session tool expansion, double-tap Approve idempotency, auto-draining queues, cascading child-tab archive/restore, Diff hunk delta updates + reflow check, and dual-pane live Pin mode.',
    },
    {
      key: 'affine',
      title: 'AFFiNE Edgeless — Spatial Infinite Canvas (From-Scratch Geometry)',
      lead: 'Distilled from <a href="https://github.com/toeverything/AFFiNE" target="_blank" rel="noreferrer">AFFiNE (toeverything/AFFiNE)</a>\'s BlockSuite Edgeless surface: zero pre-built spatial helpers—agents implement world↔screen projection, viewport culling, orthogonal connectors, SE resize handles, smart alignment snap guides, direct Minimap navigation, and Redo-stack invalidation.',
      mech: 'Tests 15 checks across 3 phases: 16 cards + 3 frames with strict culling, 2D drag, marquee group drag, frame containment & dynamic reparenting, SE resize + connector attachment across 75%/100%/125% zoom, snap guides, and Minimap jump.',
    },
  ];

  function renderStory(idx) {
    state.storyIdx = (idx + STORY_COPY.length) % STORY_COPY.length;
    const s = STORY_COPY[state.storyIdx];
    const ranked = [...DATA.frontier]
      .sort((a, b) => b.cells[s.key].physics333Pct - a.cells[s.key].physics333Pct || b.cells[s.key].modernPct - a.cells[s.key].modernPct)
      .slice(0, 5);
    const copyEl = document.getElementById('story-copy');
    if (copyEl) {
      copyEl.innerHTML = `
        <h3>${s.title}</h3>
        <p class="story-lead">${s.lead}</p>
        <p class="story-mech">${s.mech}</p>
        <div class="story-bars">
          ${ranked.map((r) => {
            const c = r.cells[s.key];
            const col = FW_COLOR[r.fw];
            const detail = !c.buildOk ? 'boot err' : `${c.passed}/${c.total} · ${c.avgWorkMs != null ? c.avgWorkMs.toFixed(1) + 'ms/f' : 'timeout'}`;
            return `
              <div class="story-bar-row">
                <span class="sb-name">${r.label}</span>
                <span class="sb-track"><i style="width:${Math.max(2, c.physics333Pct).toFixed(1)}%;background:${col}"></i></span>
                <span class="sb-val">${detail}</span>
              </div>`;
          }).join('')}
        </div>`;
    }
    return s.key;
  }

  function renderFingerprint() {
    const svg = document.getElementById('fingerprint-svg');
    if (!svg) return;
    const fMap = Object.fromEntries(DATA.frontier.map((r) => [r.fw, r]));
    const dMap = Object.fromEntries(DATA.deepseek.map((r) => [r.fw, r]));
    const d12Map = DATA.deepseek1214 ? Object.fromEntries(DATA.deepseek1214.map((r) => [r.fw, r])) : null;
    const mMap = DATA.minimax ? Object.fromEntries(DATA.minimax.map((r) => [r.fw, r])) : null;
    const order = ['solid', 'svelte', 'vue-vapor', 'react', 'effect-ui', 'vanilla', 'angular'];
    const cx = 190, cy = 122, R = 82;
    const pt = (i, frac) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / order.length;
      return [cx + Math.cos(ang) * R * frac, cy + Math.sin(ang) * R * frac];
    };
    let html = '<g stroke="rgba(255,255,255,0.10)" fill="none">';
    [1, 0.66, 0.33].forEach((f) => {
      html += `<polygon points="${order.map((_, i) => pt(i, f).map((v) => v.toFixed(1)).join(',')).join(' ')}"/>`;
    });
    order.forEach((_, i) => {
      const [x, y] = pt(i, 1);
      html += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    });
    html += '</g>';

    const dsPoly = order.map((fw, i) => pt(i, Math.max(0.06, (dMap[fw]?.modernAvg ?? 0) / 100)).map((v) => v.toFixed(1)).join(',')).join(' ');
    const frPoly = order.map((fw, i) => pt(i, Math.max(0.06, (fMap[fw]?.modernAvg ?? 0) / 100)).map((v) => v.toFixed(1)).join(',')).join(' ');
    if (mMap) {
      const m4Poly = order.map((fw, i) => pt(i, Math.max(0.06, (mMap[fw]?.modernAvg ?? 0) / 100)).map((v) => v.toFixed(1)).join(',')).join(' ');
      html += `<polygon points="${m4Poly}" fill="rgba(255,95,158,0.14)" stroke="#ff5f9e" stroke-width="2"/>`;
    }
    html += `<polygon points="${dsPoly}" fill="rgba(63,208,232,0.14)" stroke="#3fd0e8" stroke-width="2"/>`;
    if (d12Map) {
      const d12Poly = order.map((fw, i) => pt(i, Math.max(0.06, (d12Map[fw]?.modernAvg ?? 0) / 100)).map((v) => v.toFixed(1)).join(',')).join(' ');
      html += `<polygon points="${d12Poly}" fill="rgba(168,85,247,0.16)" stroke="#a855f7" stroke-width="2.2"/>`;
    }
    html += `<polygon points="${frPoly}" fill="rgba(255,210,63,0.14)" stroke="#ffd23f" stroke-width="2.4"/>`;

    order.forEach((fw, i) => {
      const [lx, ly] = pt(i, 1.22);
      const anchor = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
      const label = fMap[fw]?.label.replace(/ \d+$/, '') ?? fw;
      html += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" fill="${FW_TEXT[fw] || '#ddd6ea'}" font-size="10.5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-weight="700">${label}</text>`;
    });

    html += `
      <rect x="10" y="10" width="9" height="9" rx="2" fill="#ffd23f"/><text x="24" y="18" fill="#f6f3fb" font-size="10" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">Frontier¹</text>
      <rect x="10" y="24" width="9" height="9" rx="2" fill="#3fd0e8"/><text x="24" y="32" fill="#a9a3b8" font-size="10" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">DS 1017</text>${d12Map ? `
      <rect x="10" y="38" width="9" height="9" rx="2" fill="#a855f7"/><text x="24" y="46" fill="#d8b4fe" font-size="10" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">DS 1214 (n=3)</text>` : ''}${mMap ? `
      <rect x="10" y="52" width="9" height="9" rx="2" fill="#ff5f9e"/><text x="24" y="60" fill="#ffb0cf" font-size="10" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">MiniMax-M4</text>` : ''}`;
    svg.innerHTML = html;
  }

  // Initial render
  renderWorkbench();
  renderModeShift();
  renderModelFlip();
  renderVanillaAndTokens();
  renderFingerprint();

  return { renderStory, STORY_COUNT: STORY_COPY.length };
}
