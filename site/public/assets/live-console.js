// live-console.js — Boots real compiled PocketJS WASM apps inside Sony PSP and iPod touch shells.
// Uses isolated hidden iframes (app-instance.html) so multiple live apps run simultaneously
// with zero global collision, full pointer/touch/scroll interaction, and clickable PSP buttons.

const APPS = {
  affine: {
    id: 'affine',
    title: 'AFFiNE Edgeless',
    device: 'psp',
    art: './assets/psp.webp',
    poster: './assets/theme-edgeless-aqua-active.png',
    viewport: [480, 272],
    density: 2,
    js: './assets/apps/affine.js',
    pak: './assets/apps/affine.pak',
    hint: 'Drag cards, pan canvas, click toolbar tools, or press PSP buttons'
  },
  linear: {
    id: 'linear',
    title: 'Pocket Linear',
    device: 'psp',
    art: './assets/psp.webp',
    poster: './assets/theme-linear-win98.png',
    viewport: [480, 272],
    density: 2,
    js: './assets/apps/linear.js',
    pak: './assets/apps/linear.pak',
    hint: 'Click issues, scroll list, open Cmd+K or filters, or use PSP D-pad'
  },
  lody: {
    id: 'lody',
    title: 'Lody',
    device: 'psp',
    art: './assets/psp.webp',
    poster: './assets/theme-lody-aqua.png',
    viewport: [480, 272],
    density: 2,
    js: './assets/apps/lody.js',
    pak: './assets/apps/lody.pak',
    hint: 'Switch sessions, expand tool cards, approve actions, or toggle diff'
  },
  clear: {
    id: 'clear',
    title: 'Clear',
    device: 'ipod',
    art: './assets/ipod-touch-5.webp',
    poster: './assets/clear-todos.png',
    viewport: [320, 568],
    density: 2,
    js: './assets/apps/clear.js',
    pak: './assets/apps/clear.pak',
    hint: 'Swipe rows right to complete, pull down to add, or tap items'
  }
};

// PocketJS BTN bitmasks (contracts/spec/spec.ts)
const BTN = {
  SELECT: 1 << 0,
  START: 1 << 3,
  UP: 1 << 4,
  RIGHT: 1 << 5,
  DOWN: 1 << 6,
  LEFT: 1 << 7,
  LTRIGGER: 1 << 8,
  RTRIGGER: 1 << 9,
  TRIANGLE: 1 << 12,
  CIRCLE: 1 << 13,
  CROSS: 1 << 14,
  SQUARE: 1 << 15
};

const KEY_MAP = {
  ArrowUp: BTN.UP,
  ArrowDown: BTN.DOWN,
  ArrowLeft: BTN.LEFT,
  ArrowRight: BTN.RIGHT,
  KeyX: BTN.CROSS,
  KeyZ: BTN.CIRCLE,
  Enter: BTN.CIRCLE,
  KeyA: BTN.SQUARE,
  KeyS: BTN.TRIANGLE,
  KeyQ: BTN.LTRIGGER,
  KeyE: BTN.RTRIGGER,
  Space: BTN.START
};

// Pixel-verified PSP physical button hotspot coordinates (% of 2408x1042 psp.webp frame)
const PSP_HOTSPOTS = [
  { bit: BTN.LTRIGGER, label: 'L Trigger',   style: 'left:4.5%;top:8.8%;width:11.8%;height:7.2%;border-radius:12px 6px 4px 4px' },
  { bit: BTN.RTRIGGER, label: 'R Trigger',   style: 'left:83.7%;top:8.8%;width:11.8%;height:7.2%;border-radius:6px 12px 4px 4px' },
  { bit: BTN.UP,       label: 'D-Pad Up',    style: 'left:8.8%;top:29.8%;width:5.2%;height:11.4%;border-radius:6px' },
  { bit: BTN.DOWN,     label: 'D-Pad Down',  style: 'left:8.8%;top:51.8%;width:5.2%;height:11.4%;border-radius:6px' },
  { bit: BTN.LEFT,     label: 'D-Pad Left',  style: 'left:4.2%;top:41.2%;width:5.4%;height:10.6%;border-radius:6px' },
  { bit: BTN.RIGHT,    label: 'D-Pad Right', style: 'left:13.4%;top:41.2%;width:5.4%;height:10.6%;border-radius:6px' },
  { bit: BTN.TRIANGLE, label: 'Triangle',    style: 'left:85.1%;top:27.0%;width:5.0%;height:11.2%;border-radius:50%' },
  { bit: BTN.CROSS,    label: 'Cross',       style: 'left:85.1%;top:54.8%;width:5.0%;height:11.2%;border-radius:50%' },
  { bit: BTN.SQUARE,   label: 'Square',      style: 'left:79.1%;top:40.9%;width:5.0%;height:11.2%;border-radius:50%' },
  { bit: BTN.CIRCLE,   label: 'Circle',      style: 'left:91.2%;top:40.9%;width:5.0%;height:11.2%;border-radius:50%' },
  { bit: BTN.SELECT,   label: 'Select',      style: 'left:68.1%;top:89.0%;width:6.4%;height:6.2%;border-radius:999px' },
  { bit: BTN.START,    label: 'Start',       style: 'left:74.8%;top:89.0%;width:6.4%;height:6.2%;border-radius:999px' }
];

class LivePocketConsole {
  constructor(shellEl, appKey) {
    this.shell = shellEl;
    this.appKey = appKey;
    this.cfg = APPS[appKey];
    this.disposed = false;
    this.visible = false;
    this.booting = false;
    this.booted = false;
    this.raf = 0;
    this.heldButtons = 0;
    this.contacts = new Map();
    this.pointer = null;
    this.scrollX = 0;
    this.scrollY = 0;
    this.iframe = null;
    this.api = null;
    this.canvas = null;
    this.ctx = null;
    this.imgData = null;
    this.hotspotsEl = null;
    this.badgeEl = null;
    this.listeners = [];
    this.mountDOM();
    this.observeVisibility();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.listeners.push([target, type, fn, opts]);
  }

  mountDOM() {
    const screen = this.shell.querySelector('.shell-screen');
    if (!screen) return;

    // Remove previous live canvas / hotspots / status if re-initializing
    screen.querySelectorAll('canvas.live-canvas').forEach((n) => n.remove());
    this.shell.querySelectorAll('.psp-hotspots, .live-pill').forEach((n) => n.remove());

    const [vw, vh] = this.cfg.viewport;
    const d = this.cfg.density;
    const canvas = document.createElement('canvas');
    canvas.className = 'live-canvas';
    canvas.width = vw * d;
    canvas.height = vh * d;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', `${this.cfg.title} live PocketJS app`);
    screen.appendChild(canvas);

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.imgData = new ImageData(canvas.width, canvas.height);

    // Subtle status indicator inside bottom-right of screen while booting, fades out once live
    const status = document.createElement('span');
    status.className = 'live-pill';
    status.textContent = 'Booting WASM…';
    screen.appendChild(status);
    this.badgeEl = status;

    // Clickable hardware buttons on PSP shells
    if (this.cfg.device === 'psp') {
      const hs = document.createElement('div');
      hs.className = 'psp-hotspots';
      for (const h of PSP_HOTSPOTS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'psp-btn-hit';
        b.title = h.label;
        b.setAttribute('aria-label', h.label);
        b.setAttribute('style', h.style);
        const down = (e) => {
          e.preventDefault();
          b.setPointerCapture?.(e.pointerId);
          b.classList.add('down');
          this.heldButtons |= h.bit;
          this.ensureBooted();
        };
        const up = () => {
          b.classList.remove('down');
          this.heldButtons &= ~h.bit;
        };
        this.on(b, 'pointerdown', down);
        this.on(b, 'pointerup', up);
        this.on(b, 'pointercancel', up);
        this.on(b, 'lostpointercapture', up);
        hs.appendChild(b);
      }
      this.shell.appendChild(hs);
      this.hotspotsEl = hs;
    }

    this.bindInput(canvas);
  }

  logicalCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const [vw, vh] = this.cfg.viewport;
    const x = Math.max(0, Math.min(vw - 1, ((e.clientX - rect.left) / (rect.width || 1)) * vw));
    const y = Math.max(0, Math.min(vh - 1, ((e.clientY - rect.top) / (rect.height || 1)) * vh));
    return { x, y };
  }

  bindInput(canvas) {
    const asTouch = this.cfg.id === 'clear';

    this.on(canvas, 'pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture?.(e.pointerId);
      const pt = this.logicalCoords(e);
      if (asTouch) {
        this.contacts.set(e.pointerId, { surface: 0, id: 0, x: pt.x, y: pt.y, cancelled: false });
      } else {
        this.pointer = { x: pt.x, y: pt.y, buttons: 1 };
      }
      this.ensureBooted();
    });

    this.on(canvas, 'pointermove', (e) => {
      const pt = this.logicalCoords(e);
      if (asTouch) {
        if (this.contacts.has(e.pointerId)) {
          this.contacts.set(e.pointerId, { surface: 0, id: 0, x: pt.x, y: pt.y, cancelled: false });
        }
      } else {
        this.pointer = { x: pt.x, y: pt.y, buttons: e.buttons & 1 ? 1 : 0 };
      }
    });

    const endPtr = (e) => {
      if (asTouch) {
        this.contacts.delete(e.pointerId);
      } else {
        const pt = this.logicalCoords(e);
        this.pointer = { x: pt.x, y: pt.y, buttons: 0 };
      }
    };
    this.on(canvas, 'pointerup', endPtr);
    this.on(canvas, 'pointercancel', (e) => {
      this.contacts.delete(e.pointerId);
      this.pointer = null;
    });
    this.on(canvas, 'pointerleave', () => {
      if (!asTouch && (!this.pointer || this.pointer.buttons === 0)) {
        this.pointer = null;
      }
    });

    this.on(canvas, 'wheel', (e) => {
      if (!this.booted) return;
      e.preventDefault();
      const mult = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.cfg.viewport[1] : 1;
      this.scrollX += e.deltaX * mult;
      this.scrollY += e.deltaY * mult;
    }, { passive: false });

    this.on(canvas, 'keydown', (e) => {
      const bit = KEY_MAP[e.code];
      if (bit) {
        e.preventDefault();
        this.heldButtons |= bit;
      }
    });
    this.on(canvas, 'keyup', (e) => {
      const bit = KEY_MAP[e.code];
      if (bit) {
        e.preventDefault();
        this.heldButtons &= ~bit;
      }
    });
    this.on(canvas, 'blur', () => {
      this.heldButtons = 0;
      this.contacts.clear();
    });
  }

  observeVisibility() {
    this.observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      this.visible = !!entry?.isIntersecting;
      if (this.visible) {
        this.ensureBooted();
        this.wake();
      } else {
        this.pause();
      }
    }, { rootMargin: '220px 0px', threshold: 0.01 });
    this.observer.observe(this.shell);

    this.on(document, 'visibilitychange', () => {
      if (this.visible && !document.hidden) this.wake();
      else this.pause();
    });
  }

  async ensureBooted() {
    if (this.booted || this.booting || this.disposed) return;
    this.booting = true;
    try {
      const iframe = document.createElement('iframe');
      iframe.hidden = true;
      iframe.tabIndex = -1;
      iframe.setAttribute('aria-hidden', 'true');
      const loaded = new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        iframe.addEventListener('error', () => reject(new Error('WASM frame failed')), { once: true });
      });
      iframe.src = './assets/wasm/app-instance.html';
      document.body.appendChild(iframe);
      this.iframe = iframe;
      await loaded;
      if (this.disposed) return;

      const base = new URL('./', window.location.href);
      this.api = await iframe.contentWindow.PocketAppInstance.create({
        packageId: `ax333-${this.cfg.id}`,
        viewport: this.cfg.viewport,
        rasterDensity: this.cfg.density,
        wasmUrl: new URL('./assets/wasm/pocketjs.wasm', base).href,
        bundleUrl: new URL(this.cfg.js, base).href,
        pakUrl: new URL(this.cfg.pak, base).href,
        text: false,
        runtimeGlyphs: false
      });
      if (this.disposed) {
        this.api.dispose();
        return;
      }
      // Step initial frames so app settles its layout
      this.stepOnce();
      this.stepOnce();
      this.blit();
      this.booted = true;
      this.booting = false;
      this.canvas.classList.add('ready');
      if (this.badgeEl) {
        this.badgeEl.classList.add('done');
        this.badgeEl.textContent = 'LIVE · 60 Hz';
      }
      if (this.visible && !document.hidden) this.wake();
    } catch (err) {
      this.booting = false;
      if (this.badgeEl) {
        this.badgeEl.textContent = 'Preview';
        this.badgeEl.classList.add('done');
      }
      console.warn('[AX333 LiveConsole]', this.appKey, err);
    }
  }

  stepOnce() {
    if (!this.api) return;
    const facts = { buttons: this.heldButtons };
    if (this.contacts.size > 0) {
      facts.contacts = [...this.contacts.values()];
    }
    if (this.pointer) {
      facts.pointer = this.pointer;
    }
    if (this.scrollX !== 0 || this.scrollY !== 0) {
      facts.scroll = [this.scrollX, this.scrollY];
      this.scrollX = 0;
      this.scrollY = 0;
    }
    this.api.stepInput(facts, 1);
  }

  blit() {
    if (!this.api || !this.ctx) return;
    const px = this.api.render(this.cfg.density);
    if (px && px.length === this.imgData.data.length) {
      this.imgData.data.set(px);
      this.ctx.putImageData(this.imgData, 0, 0);
    }
    if (this.api.cursor) {
      this.canvas.style.cursor = this.api.cursor();
    }
  }

  wake() {
    if (this.disposed || this.raf || !this.booted || !this.visible || document.hidden) return;
    let last = performance.now();
    let acc = 0;
    const loop = (now) => {
      this.raf = 0;
      if (this.disposed || !this.visible || document.hidden) return;
      acc += Math.min(120, now - last);
      last = now;
      let steps = 0;
      try {
        while (acc >= 1000 / 60 && steps < 3) {
          this.stepOnce();
          acc -= 1000 / 60;
          steps++;
        }
        if (steps > 0) this.blit();
        this.raf = requestAnimationFrame(loop);
      } catch (err) {
        console.warn('[AX333 LiveConsole tick]', this.appKey, err);
        this.pause();
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  pause() {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.heldButtons = 0;
  }

  async reset() {
    const key = this.appKey;
    this.dispose();
    return new LivePocketConsole(this.shell, key);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.pause();
    this.observer?.disconnect();
    for (const [t, type, fn, opts] of this.listeners) {
      t.removeEventListener(type, fn, opts);
    }
    this.listeners = [];
    try { this.api?.dispose(); } catch {}
    this.iframe?.remove();
    this.api = null;
    this.iframe = null;
  }
}

const REGISTRY = new WeakMap();

export function mountLiveConsole(shellEl, appKey, opts = {}) {
  const prev = REGISTRY.get(shellEl);
  if (prev) prev.dispose();
  const cfg = APPS[appKey];
  if (!cfg) return null;

  // Update shell frame class, artwork, and poster image cleanly
  const isLg = shellEl.classList.contains('lg');
  shellEl.className = `hw-shell ${cfg.device}${isLg ? ' lg' : ''}`;
  const art = shellEl.querySelector('img.shell-art');
  if (art) art.src = cfg.art;
  const poster = shellEl.querySelector('.shell-screen img');
  if (poster) poster.src = cfg.poster;

  const inst = new LivePocketConsole(shellEl, appKey);
  REGISTRY.set(shellEl, inst);
  if (opts.eager) inst.ensureBooted();
  return inst;
}

export function resetLiveConsole(shellEl) {
  const cur = REGISTRY.get(shellEl);
  if (!cur) return;
  const appKey = cur.appKey;
  mountLiveConsole(shellEl, appKey, { eager: true });
}

export function initAllLiveConsoles() {
  document.querySelectorAll('[data-live-app]').forEach((shell) => {
    const key = shell.getAttribute('data-live-app');
    if (key) mountLiveConsole(shell, key);
  });

  document.querySelectorAll('[data-reset-console]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-reset-console');
      const el = document.getElementById(targetId);
      if (el) resetLiveConsole(el);
    });
  });
}

export { APPS };
