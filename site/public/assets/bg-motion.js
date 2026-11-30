// bg-motion.js — Electronic PCB circuit-bus & 333 MHz oscilloscope ambient canvas for AX333.
// Renders chamfered PCB traces with traveling data packets, live digital clock waveforms,
// phosphor scanline micro-grid, and cursor-reactive hardware aura.

export function initBackgroundMotion() {
  const canvas = document.getElementById('ax-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1;
  let mouseX = 0.5, mouseY = 0.25;
  let targetX = 0.5, targetY = 0.25;

  // Deterministic pseudo-random helper so PCB topology is crisp & repeatable
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let traces = [];
  const COLORS = [
    [63, 208, 232],   // PocketJS cyan
    [255, 210, 63],   // PocketJS gold
    [255, 95, 158],   // PocketJS magenta
    [169, 139, 255]   // PocketJS violet
  ];

  function buildCircuitTraces() {
    const rand = mulberry32(33360);
    const grid = 48;
    const cols = Math.ceil(W / grid) + 2;
    const rows = Math.ceil(H / grid) + 2;
    traces = [];
    const count = Math.min(28, Math.max(14, Math.floor((W * H) / 68000)));

    for (let i = 0; i < count; i++) {
      // Favor left/right electronic margins & subtle horizontal highways
      const horizontal = rand() < 0.72;
      let x = horizontal
        ? (rand() < 0.5 ? -1 : Math.floor(rand() * (cols * 0.4))) * grid
        : Math.floor((rand() < 0.5 ? rand() * 0.28 : 0.72 + rand() * 0.28) * cols) * grid;
      let y = Math.floor(rand() * rows) * grid;

      const pts = [{ x, y }];
      const segs = 3 + Math.floor(rand() * 4);
      let dir = horizontal ? 0 : 1; // 0 = right, 1 = down
      for (let s = 0; s < segs; s++) {
        const len = (2 + Math.floor(rand() * 5)) * grid;
        if (dir === 0) {
          x += len;
          pts.push({ x, y });
          // 45-degree PCB chamfer turn
          const dy = (rand() < 0.5 ? 1 : -1) * grid;
          x += grid;
          y += dy;
          pts.push({ x, y });
          if (rand() < 0.35) dir = 1;
        } else {
          y += len * (rand() < 0.7 ? 1 : -1);
          pts.push({ x, y });
          const dx = (rand() < 0.5 ? 1 : -1) * grid;
          x += dx;
          y += grid;
          pts.push({ x, y });
          dir = 0;
        }
      }

      // Precompute cumulative segment lengths for constant-speed packet travel
      const cum = [0];
      let total = 0;
      for (let k = 1; k < pts.length; k++) {
        total += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
        cum.push(total);
      }
      traces.push({
        pts,
        cum,
        total,
        color: COLORS[i % COLORS.length],
        speed: 95 + (i % 5) * 34,
        phase: rand() * total * 2.2,
        packetLen: 54 + (i % 3) * 28
      });
    }
  }

  function pointAlong(trace, dist) {
    const d = Math.max(0, Math.min(trace.total, dist));
    for (let i = 1; i < trace.pts.length; i++) {
      if (d <= trace.cum[i]) {
        const segLen = trace.cum[i] - trace.cum[i - 1] || 1;
        const t = (d - trace.cum[i - 1]) / segLen;
        return {
          x: trace.pts[i - 1].x + (trace.pts[i].x - trace.pts[i - 1].x) * t,
          y: trace.pts[i - 1].y + (trace.pts[i].y - trace.pts[i - 1].y) * t
        };
      }
    }
    return trace.pts[trace.pts.length - 1];
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildCircuitTraces();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (e) => {
    targetX = e.clientX / (W || 1);
    targetY = e.clientY / (H || 1);
  }, { passive: true });

  const t0 = performance.now();

  function draw(now) {
    const dt = (now - t0) * 0.001;
    mouseX += (targetX - mouseX) * 0.06;
    mouseY += (targetY - mouseY) * 0.06;
    const scrollY = window.scrollY || 0;

    ctx.clearRect(0, 0, W, H);

    // 1. Electronic phosphor radial fields following cursor gently
    const cx1 = W * (0.18 + (mouseX - 0.5) * 0.14);
    const cy1 = H * (0.20 + (mouseY - 0.5) * 0.12);
    const g1 = ctx.createRadialGradient(cx1, cy1, 0, cx1, cy1, Math.max(W, H) * 0.5);
    g1.addColorStop(0, 'rgba(63, 208, 232, 0.11)');
    g1.addColorStop(0.45, 'rgba(63, 208, 232, 0.028)');
    g1.addColorStop(1, 'rgba(63, 208, 232, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const cx2 = W * (0.82 - (mouseX - 0.5) * 0.10);
    const cy2 = H * (0.72 - (mouseY - 0.5) * 0.08);
    const g2 = ctx.createRadialGradient(cx2, cy2, 0, cx2, cy2, Math.max(W, H) * 0.46);
    g2.addColorStop(0, 'rgba(255, 95, 158, 0.085)');
    g2.addColorStop(0.5, 'rgba(255, 210, 63, 0.03)');
    g2.addColorStop(1, 'rgba(255, 210, 63, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // 2. Crisp 48px electronic CAD crosshair grid + 60 Hz scan sweep illumination
    const step = 48;
    const shiftY = (scrollY * 0.22) % step;
    const scanY = ((dt * 92) % (H + 260)) - 130;

    for (let x = step * 0.5; x < W; x += step) {
      for (let y = -shiftY; y < H + step; y += step) {
        const dScan = Math.abs(y - scanY);
        const dMouse = Math.hypot(x - mouseX * W, y - mouseY * H);
        const boost = (dScan < 95 ? (1 - dScan / 95) * 0.22 : 0) + (dMouse < 180 ? (1 - dMouse / 180) * 0.18 : 0);
        if (boost > 0.03) {
          ctx.strokeStyle = `rgba(63, 208, 232, ${(0.07 + boost).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x - 3.5, y); ctx.lineTo(x + 3.5, y);
          ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y + 3.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
        }
      }
    }

    // 3. Synchronized 60 Hz CRT horizontal scan-wave
    const scanGrad = ctx.createLinearGradient(0, scanY - 42, 0, scanY + 42);
    scanGrad.addColorStop(0, 'rgba(63, 208, 232, 0)');
    scanGrad.addColorStop(0.48, 'rgba(63, 208, 232, 0.065)');
    scanGrad.addColorStop(0.5, 'rgba(255, 210, 63, 0.11)');
    scanGrad.addColorStop(0.52, 'rgba(63, 208, 232, 0.065)');
    scanGrad.addColorStop(1, 'rgba(63, 208, 232, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 42, W, 84);

    // 4. Chamfered PCB circuit bus traces + glowing data packets + solder vias
    ctx.save();
    ctx.translate(0, -((scrollY * 0.12) % 96));
    for (const tr of traces) {
      const [r, g, b] = tr.color;

      // Base copper/etched trace
      ctx.strokeStyle = `rgba(${r},${g},${b},0.095)`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(tr.pts[0].x, tr.pts[0].y);
      for (let i = 1; i < tr.pts.length; i++) ctx.lineTo(tr.pts[i].x, tr.pts[i].y);
      ctx.stroke();

      // Terminal solder pads (vias)
      const pStart = tr.pts[0], pEnd = tr.pts[tr.pts.length - 1];
      ctx.strokeStyle = `rgba(${r},${g},${b},0.26)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pStart.x, pStart.y, 2.8, 0, Math.PI * 2);
      ctx.moveTo(pEnd.x + 2.8, pEnd.y);
      ctx.arc(pEnd.x, pEnd.y, 2.8, 0, Math.PI * 2);
      ctx.stroke();

      // Traveling electronic signal packet along the trace
      const cycle = tr.total + tr.packetLen * 2.5;
      const head = ((dt * tr.speed + tr.phase) % cycle) - tr.packetLen * 0.4;
      const tail = head - tr.packetLen;
      if (head > 0 && tail < tr.total) {
        const steps = 10;
        const d0 = Math.max(0, tail);
        const d1 = Math.min(tr.total, head);
        const pHead = pointAlong(tr, d1);
        const pTail = pointAlong(tr, d0);
        const grad = ctx.createLinearGradient(pTail.x, pTail.y, pHead.x, pHead.y);
        grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
        grad.addColorStop(0.7, `rgba(${r},${g},${b},0.34)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0.78)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const p = pointAlong(tr, d0 + ((d1 - d0) * s) / steps);
          if (s === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // Bright signal head spark
        ctx.fillStyle = `rgba(${r},${g},${b},0.92)`;
        ctx.beginPath();
        ctx.arc(pHead.x, pHead.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 5. Crisp 333 MHz digital clock square-wave oscilloscope ribbon along bottom edge
    const waveBaseY = H - 34;
    const bitW = 28;
    const phasePx = (dt * 68) % (bitW * 2);
    ctx.strokeStyle = 'rgba(63, 208, 232, 0.16)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    let high = false;
    for (let x = -bitW * 2; x < W + bitW * 2; x += bitW) {
      const sx = x - phasePx;
      const amp = high ? -8 : 8;
      const nextAmp = high ? 8 : -8;
      if (x === -bitW * 2) ctx.moveTo(sx, waveBaseY + amp);
      else ctx.lineTo(sx, waveBaseY + amp);
      ctx.lineTo(sx + bitW, waveBaseY + amp);
      ctx.lineTo(sx + bitW, waveBaseY + nextAmp);
      high = !high;
    }
    ctx.stroke();

    // Secondary harmonic carrier pulse wave
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.12)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = waveBaseY + Math.sin(x * 0.018 - dt * 3.2) * 11 * Math.cos(x * 0.004 + dt * 0.7);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (!reduced) requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
}
