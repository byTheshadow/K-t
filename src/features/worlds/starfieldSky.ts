type Star = {
  x: number;
  y: number;
  z: number;
  r: number;
  a: number;
  tw: number;
  fl?: boolean;
  fs?: number;
  c: 'w' | 'i' | 'a';
  sp: number;
  ph: number;
};

type Meteor = { x: number; y: number; vx: number; vy: number; t: number; max: number };

const FLARE = 'M50 0C51.4 41 59 48.6 100 50 59 51.4 51.4 59 50 100 48.6 59 41 51.4 0 50 41 48.6 48.6 41 50 0Z';

function glow(rgb: [number, number, number]) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const s = rgb.join(',');
  r.addColorStop(0, `rgba(${s},1)`);
  r.addColorStop(0.22, `rgba(${s},.38)`);
  r.addColorStop(1, `rgba(${s},0)`);
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function flare(rgb: [number, number, number]) {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  if (!g) return c;
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  const s = rgb.join(',');
  r.addColorStop(0, `rgba(${s},.55)`);
  r.addColorStop(0.3, `rgba(${s},.16)`);
  r.addColorStop(1, `rgba(${s},0)`);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  g.save();
  g.translate(n / 2, n / 2);
  g.scale((n / 100) * 0.98, (n / 100) * 0.98);
  g.translate(-50, -50);
  g.fillStyle = '#fff';
  g.fill(new Path2D(FLARE));
  g.restore();
  return c;
}

function rnd(a: number, b: number) {
  return a + Math.random() * (b - a);
}

export type StarfieldHandle = {
  destroy: () => void;
  setAccent: (rgb: [number, number, number]) => void;
  setDensity: (d: number) => void;
  setMeteor: (on: boolean) => void;
};

export function mountStarfield(
  canvas: HTMLCanvasElement,
  root: HTMLElement,
  options: { density: number; rgb: [number, number, number]; meteor: boolean; reduced: boolean },
): StarfieldHandle {
  const raw = canvas.getContext('2d');
  if (!raw) {
    return { destroy() {}, setAccent() {}, setDensity() {}, setMeteor() {} };
  }
  const cx = raw;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let stars: Star[] = [];
  let meteors: Meteor[] = [];
  let rgbAcc = options.rgb;
  let density = options.density;
  let meteorOn = options.meteor;
  let sprites = { g: { w: glow([255, 255, 255]), i: glow([216, 251, 255]), a: glow(rgbAcc) }, f: { w: flare([255, 255, 255]), i: flare([216, 251, 255]), a: flare(rgbAcc) } };
  const P = { x: 0, y: 0, tx: 0, ty: 0 };
  let raf = 0;
  let last = performance.now();
  const t0 = last;
  let nextMeteor = 0;
  let layers: Array<{ el: HTMLElement; k: number }> = [];
  const reduced = options.reduced;

  function buildSprites() {
    sprites = {
      g: { w: glow([255, 255, 255]), i: glow([216, 251, 255]), a: glow(rgbAcc) },
      f: { w: flare([255, 255, 255]), i: flare([216, 251, 255]), a: flare(rgbAcc) },
    };
  }

  function build() {
    stars = [];
    const n = Math.round((W * H) / 2600 * (0.18 + (density / 100) * 1.65));
    const cols: Array<Star['c']> = ['w', 'w', 'i', 'i', 'a'];
    for (let k = 0; k < n; k++) {
      const u = Math.random();
      const s: Star =
        u < 0.6
          ? { z: 0.25, r: rnd(0.35, 0.8), a: rnd(0.22, 0.5), tw: 0, x: 0, y: 0, c: 'w', sp: 0, ph: 0 }
          : u < 0.92
            ? { z: 0.55, r: rnd(0.7, 1.25), a: rnd(0.4, 0.8), tw: 1, x: 0, y: 0, c: 'w', sp: 0, ph: 0 }
            : { z: 1, r: rnd(1.1, 1.8), a: rnd(0.7, 1), tw: 1, fl: Math.random() < 0.3, fs: rnd(9, 22), x: 0, y: 0, c: 'w', sp: 0, ph: 0 };
      s.x = Math.random() * W;
      s.y = Math.random() * H;
      s.c = cols[(Math.random() * cols.length) | 0];
      s.sp = rnd(0.3, 1.1);
      s.ph = Math.random() * Math.PI * 2;
      stars.push(s);
    }
    const nearFl = stars.filter((s) => s.fl).length;
    if (density > 0) {
      for (let q = nearFl; q < 3; q++) {
        stars.push({ z: 1, r: 1.5, a: 0.95, tw: 1, fl: true, fs: rnd(16, 26), x: Math.random() * W, y: Math.random() * H * 0.7, c: 'i', sp: rnd(0.3, 0.7), ph: rnd(0, 6) });
      }
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function spawnMeteor() {
    const ang = rnd(0.42, 0.62);
    const sp = rnd(520, 820);
    meteors.push({ x: rnd(W * 0.3, W * 1.05), y: rnd(-20, H * 0.35), vx: -Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, max: rnd(0.9, 1.4) });
  }

  function bindLayers() {
    layers = [...root.querySelectorAll<HTMLElement>('[data-k]')].map((el) => ({ el, k: Number(el.dataset.k) || 0 }));
  }

  function draw(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    const M = reduced ? 0 : 2;
    P.x += (P.tx - P.x) * Math.min(1, dt * 3);
    P.y += (P.ty - P.y) * Math.min(1, dt * 3);
    cx.clearRect(0, 0, W, H);
    const px = P.x * 26;
    const py = P.y * 18;
    for (const s of stars) {
      if (M > 0) {
        s.x -= 3.2 * s.z * dt;
        s.y -= 1.5 * s.z * dt;
        if (s.x < -40) s.x += W + 80;
        if (s.y < -40) s.y += H + 80;
      }
      const tw = M > 0 && s.tw ? 0.74 + 0.26 * Math.sin(t * s.sp + s.ph) : 1;
      const a = s.a * tw;
      const x = s.x - px * s.z;
      const y = s.y - py * s.z;
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
      if (s.z >= 0.55) {
        const gs = s.r * (s.z >= 1 ? 13 : 7);
        cx.globalAlpha = a * (s.z >= 1 ? 0.7 : 0.38);
        cx.drawImage(sprites.g[s.c], x - gs, y - gs, gs * 2, gs * 2);
      }
      if (s.fl && s.fs) {
        const fs = s.fs * (0.85 + 0.15 * tw);
        cx.globalAlpha = a * 0.95;
        cx.drawImage(sprites.f[s.c === 'a' ? 'a' : 'i'], x - fs, y - fs, fs * 2, fs * 2);
      }
      cx.globalAlpha = a;
      cx.fillStyle = s.c === 'a' ? `rgb(${rgbAcc.join(',')})` : s.c === 'i' ? '#d8fbff' : '#fff';
      cx.beginPath();
      cx.arc(x, y, s.r, 0, Math.PI * 2);
      cx.fill();
    }
    if (M === 2 && meteorOn) {
      if (now > nextMeteor) {
        if (nextMeteor) spawnMeteor();
        nextMeteor = now + rnd(8000, 17000);
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.t += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.t > m.max) {
          meteors.splice(i, 1);
          continue;
        }
        const k = Math.sin((Math.PI * m.t) / m.max);
        const tx = m.x - m.vx * 0.2;
        const ty = m.y - m.vy * 0.2;
        const g = cx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
        g.addColorStop(1, 'rgba(216,251,255,0)');
        cx.strokeStyle = g;
        cx.lineWidth = 1.4;
        cx.beginPath();
        cx.moveTo(m.x, m.y);
        cx.lineTo(tx, ty);
        cx.stroke();
      }
    }
    cx.globalAlpha = 1;
    for (const l of layers) {
      l.el.style.translate = `${(-P.x * l.k).toFixed(2)}px ${(-P.y * l.k).toFixed(2)}px`;
    }
    raf = requestAnimationFrame(draw);
  }

  function onMove(e: PointerEvent) {
    if (e.pointerType === 'touch' || reduced) return;
    P.tx = Math.max(-1, Math.min(1, (e.clientX / W - 0.5) * 2));
    P.ty = Math.max(-1, Math.min(1, (e.clientY / H - 0.5) * 2));
  }

  function onOrient(e: DeviceOrientationEvent) {
    if (reduced || e.gamma == null) return;
    P.tx = Math.max(-1, Math.min(1, e.gamma / 22));
    P.ty = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 22));
  }

  function onVis() {
    last = performance.now();
  }

  bindLayers();
  resize();
  raf = requestAnimationFrame(draw);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('deviceorientation', onOrient, { passive: true });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVis);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    },
    setAccent(rgb) {
      rgbAcc = rgb;
      buildSprites();
    },
    setDensity(d) {
      density = d;
      build();
    },
    setMeteor(on) {
      meteorOn = on;
    },
  };
}
