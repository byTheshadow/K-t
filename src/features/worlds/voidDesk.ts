/** 空世界粒子场：对齐 视觉参考/void.src.html 的雾、星、点阵行星与「虚无」微粒。 */

const TAU = Math.PI * 2;
const FONT = '"Noto Serif SC","Songti SC","STSong","SimSun",serif';
const STAR = new Path2D('M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z');
const LVA = [0.16, 0.34, 0.58, 0.88];
const LX = -0.55 / Math.hypot(-0.55, -0.45, 0.7);
const LY = -0.45 / Math.hypot(-0.55, -0.45, 0.7);
const LZ = 0.7 / Math.hypot(-0.55, -0.45, 0.7);
const LA = Math.atan2(LY, LX);

type Body = {
  r: number;
  n: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  bb: Float32Array;
  pitch: number;
  roll: number;
  spin: number;
  yaw0: number;
  solid: boolean;
  fx?: number;
  fy?: number;
  x: number;
  y: number;
  pulse: number;
  ring: { n: number; R: Float32Array; phi: Float32Array; w: Float32Array; a: Float32Array } | null;
  moon: { R: number; pitch: number; roll: number; th0: number; w: number; r: number } | null;
  name: string;
  orb?: { rad: number; a0: number };
};

type Star = { a: number; d: number; z: number; k: number; s: number; x: boolean; b: number; tw: number; p: number; dl: number };
type Fog = {
  px: number;
  py: number;
  r: number;
  a: number;
  sp?: number;
  ph: number;
  pole?: boolean;
  title?: boolean;
  halo?: boolean;
  dr?: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
function sm(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function rnd(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mkSprite(channel: string, size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  (
    [
      [0, 1],
      [0.15, 0.8],
      [0.3, 0.52],
      [0.5, 0.24],
      [0.7, 0.08],
      [0.88, 0.015],
      [1, 0],
    ] as Array<[number, number]>
  ).forEach(([stop, alpha]) => gradient.addColorStop(stop, `rgba(${channel},${alpha})`));
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return canvas;
}

function mkBody(options: {
  seed: number;
  n: number;
  r: number;
  fx?: number;
  fy?: number;
  pitch: number;
  roll: number;
  spin: number;
  yaw0: number;
  bands: number;
  ring: boolean;
  moon: boolean;
  solid: boolean;
  name: string;
}): Body {
  const r = rnd(options.seed);
  const m = options.n;
  const px = new Float32Array(m);
  const py = new Float32Array(m);
  const pz = new Float32Array(m);
  const bb = new Float32Array(m);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < m; i++) {
    const y = clamp(1 - (2 * (i + 0.5)) / m + (r() - 0.5) * 1.2 / m, -1, 1);
    const rr = Math.sqrt(1 - y * y);
    const th = i * golden + (r() - 0.5) * 0.35;
    px[i] = Math.cos(th) * rr;
    py[i] = y;
    pz[i] = Math.sin(th) * rr;
    const lat = Math.asin(y);
    bb[i] = clamp(0.62 + 0.38 * Math.sin(lat * options.bands + Math.sin(th * 2) * 0.5) + (r() - 0.5) * 0.25, 0.25, 1);
  }
  const body: Body = {
    r: options.r,
    n: m,
    px,
    py,
    pz,
    bb,
    pitch: options.pitch,
    roll: options.roll,
    spin: options.spin,
    yaw0: options.yaw0,
    solid: options.solid,
    fx: options.fx,
    fy: options.fy,
    x: 0,
    y: 0,
    pulse: 0,
    ring: null,
    moon: null,
    name: options.name,
  };
  if (options.ring) {
    const rn = Math.round(clamp(options.r * 6.2, 360, 720));
    const R = new Float32Array(rn);
    const phi = new Float32Array(rn);
    const w = new Float32Array(rn);
    const a = new Float32Array(rn);
    for (let j = 0; j < rn; j++) {
      const q = r();
      let lo = 1.62;
      let hi = 2;
      if (q < 0.05) {
        lo = 1.12;
        hi = 2.4;
      } else if (q < 0.55) {
        lo = 1.28;
        hi = 1.48;
      }
      R[j] = lo + (hi - lo) * r();
      phi[j] = r() * TAU;
      w[j] = 0.09 * Math.pow(R[j], -1.5);
      a[j] = 0.3 + 0.7 * r();
    }
    body.ring = { n: rn, R, phi, w, a };
  }
  if (options.moon) body.moon = { R: 2.55, pitch: 0.55, roll: 0.35, th0: 1.1, w: 0.32, r: Math.max(3.5, options.r * 0.07) };
  return body;
}

function parseRgb(color: string): [number, number, number] {
  const hex = color.trim();
  if (hex.startsWith('#') && hex.length === 7) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  }
  const m = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return [0, 0, 0];
}

export type VoidDeskHandle = {
  destroy: () => void;
  rebuild: () => void;
  kick: () => void;
  pulseBody: (name: 'BODY-01' | 'BODY-02') => void;
  scatter: (x: number, y: number) => void;
  gather: () => void;
  titleBox: () => { x: number; y: number; w: number; h: number };
  pole: () => { x: number; y: number };
  bodies: () => Array<{ name: string; x: number; y: number; r: number }>;
};

export function mountVoidDesk(
  stage: HTMLElement,
  fog: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  options: { reduced: boolean; onLog?: (text: string, hot?: boolean) => void },
): VoidDeskHandle {
  const reduced = options.reduced;
  const fogCtx = fog.getContext('2d');
  const ctx = canvas.getContext('2d');
  if (!fogCtx || !ctx) {
    return {
      destroy() {},
      rebuild() {},
      kick() {},
      pulseBody() {},
      scatter() {},
      gather() {},
      titleBox: () => ({ x: 0, y: 0, w: 0, h: 0 }),
      pole: () => ({ x: 0, y: 0 }),
      bodies: () => [],
    };
  }
  const fx: CanvasRenderingContext2D = fogCtx;
  const cx: CanvasRenderingContext2D = ctx;

  const sprites = { w: mkSprite('255,255,255', 128), k: mkSprite('0,0,0', 128) };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let mobile = true;
  let fogW = 8;
  let fogH = 8;
  let time = 0;
  let t0 = performance.now();
  let last = performance.now();
  let armed = false;
  let cycle = 0;
  let skyA = 0;
  let spinV = 0;
  const BASE = reduced ? 0 : 0.018;
  let dragging = false;
  let qx = 0;
  let qy = 0;
  let qtx = 0;
  let qty = 0;
  const reveal = { fog: -1, stars: -1, bodies: -1 };
  const pointer = { on: false, x: -999, y: -999, touch: false };
  const ripples: Array<{ x: number; y: number; r: number; max: number }> = [];
  let paper = false;
  let bgS = 'rgb(0,0,0)';
  let fgS = '#fff';
  let accent = '#e0242b';

  let n = 0;
  let hx = new Float32Array(0);
  let hy = new Float32Array(0);
  let sx = new Float32Array(0);
  let sy = new Float32Array(0);
  let dx = new Float32Array(0);
  let dy = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let ph = new Float32Array(0);
  let sz = new Float32Array(0);
  let ox = new Float32Array(0);
  let oy = new Float32Array(0);
  let sz2 = new Float32Array(0);
  let vis = new Uint8Array(0);
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let hcx = 0;
  let hcy = 0;
  const motes: Array<{ x: number; y: number; v: number; s: number; z: number; p: number }> = [];
  const pole = { x: 0, y: 0 };
  let r0 = 1;
  let stars: Star[] = [];
  const starA = {
    x: new Float32Array(0),
    y: new Float32Array(0),
    l: new Int8Array(0),
    tr: new Float32Array(0),
    cx: new Float32Array(0),
    cy: new Float32Array(0),
    an: new Float32Array(0),
  };
  let planA: Body | null = null;
  let planB: Body | null = null;
  let fogs: Fog[] = [];
  const bokeh: Array<{ x: number; y: number; r: number; a: number; v: number; p: number }> = [];
  let tap: { x: number; y: number; sx: number; sy: number; t: number; done: boolean; pinned?: boolean; h?: number } | null = null;
  let sd: { id: number; x: number; y: number; t: number; moved: number } | null = null;
  let raf = 0;
  let resizeTimer = 0;
  let bootTimers: number[] = [];

  function rev(key: keyof typeof reveal, duration: number) {
    if (reduced) return 1;
    if (reveal[key] < 0) return 0;
    return sm(0, 1, (time - reveal[key]) / duration);
  }

  function readTheme() {
    const style = getComputedStyle(stage);
    const paperColor = style.getPropertyValue('--paper').trim() || '#000000';
    const inkColor = style.getPropertyValue('--ink').trim() || '#ffffff';
    accent = style.getPropertyValue('--accent').trim() || '#e0242b';
    const rgb = parseRgb(paperColor);
    const lum = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000;
    paper = lum >= 128;
    bgS = paperColor.startsWith('#') ? paperColor : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    fgS = inkColor || (paper ? '#000' : '#fff');
    stage.classList.toggle('is-paper', paper);
  }

  function form(t: number) {
    if (t < 4) return sm(0, 4, t);
    if (t < 10) return 1;
    if (t < 13) return 1 - sm(10, 13, t);
    return 0;
  }

  function layoutSky() {
    const r = rnd(23);
    const big = Math.max(width, height);
    const s = Math.min(width, height);
    if (mobile) {
      pole.x = width * 0.8;
      pole.y = height * 0.47;
    } else {
      pole.x = width * 0.62;
      pole.y = height * 0.37;
    }
    r0 =
      Math.max(
        Math.hypot(pole.x, pole.y),
        Math.hypot(width - pole.x, pole.y),
        Math.hypot(pole.x, height - pole.y),
        Math.hypot(width - pole.x, height - pole.y),
      ) + 24;
    const count = clamp(Math.round((Math.PI * r0 * r0) / 2500), 180, 1800);
    stars = [];
    for (let i = 0; i < count; i++) {
      const z = 0.1 + 0.9 * Math.pow(r(), 1.4);
      stars.push({
        a: r() * TAU,
        d: Math.sqrt(r()) * r0,
        z,
        k: 0.3 + 0.7 * z,
        s: r() < 0.1 ? 2 : 1,
        x: r() < 0.045,
        b: 0.35 + 0.65 * r(),
        tw: 0.5 + r() * 1.8,
        p: r() * TAU,
        dl: r(),
      });
    }
    starA.x = new Float32Array(count);
    starA.y = new Float32Array(count);
    starA.l = new Int8Array(count);
    starA.tr = new Float32Array(count);
    starA.cx = new Float32Array(count);
    starA.cy = new Float32Array(count);
    starA.an = new Float32Array(count);
    const ar = mobile ? Math.min(width * 0.21, height * 0.105) : Math.min(width * 0.13, height * 0.17);
    planA = mkBody({
      seed: 5,
      n: clamp(Math.round(ar * ar * 0.17), 600, 2600),
      r: ar,
      fx: mobile ? 0.82 : 0.87,
      fy: mobile ? 0.2 : 0.25,
      pitch: 0.42,
      roll: -0.38,
      spin: 0.3,
      yaw0: 0.6,
      bands: 9,
      ring: true,
      moon: true,
      solid: true,
      name: 'BODY-01',
    });
    const br = mobile ? Math.max(18, width * 0.06) : Math.max(26, s * 0.045);
    planB = mkBody({
      seed: 9,
      n: clamp(Math.round(br * br * 0.5), 240, 900),
      r: br,
      pitch: 0.3,
      roll: 0.5,
      spin: -0.42,
      yaw0: 2,
      bands: 6,
      ring: false,
      moon: false,
      solid: false,
      name: 'BODY-02',
    });
    const bx = mobile ? width * 0.1 : width * 0.78;
    const by = mobile ? height * 0.6 : height * 0.8;
    planB.orb = { rad: Math.hypot(bx - pole.x, by - pole.y), a0: Math.atan2(by - pole.y, bx - pole.x) };
    fogs = [
      { px: 0, py: 0, r: big * 0.62, a: 0.085, sp: 0.45, ph: 0, pole: true },
      { px: 0, py: 0, r: Math.max(width, height * 0.7) * 0.7, a: 0.03, ph: 1, title: true },
      { px: width * 0.14, py: height * 0.12, r: big * 0.7, a: 0.05, sp: 0.11, ph: 2, dr: 0.05 },
      { px: width * 0.95, py: height * 0.9, r: big * 0.55, a: 0.04, sp: 0.09, ph: 3, dr: 0.04 },
      { px: 0, py: 0, r: ar * 3.4, a: 0.1, sp: 0.3, ph: 4, halo: true },
    ];
    bokeh.length = 0;
    for (let q = 0; q < 8; q++) bokeh.push({ x: r() * width, y: r() * height, r: 16 + r() * 34, a: 0.025 + r() * 0.035, v: 2 + r() * 5, p: r() * 6 });
  }

  function build() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fogW = Math.max(8, Math.ceil(width / 4));
    fogH = Math.max(8, Math.ceil(height / 4));
    fog.width = fogW;
    fog.height = fogH;
    mobile = width < 720;
    const fontSize = Math.min(mobile ? width * 0.4 : width * 0.26, height * (mobile ? (height < 700 ? 0.26 : 0.26) : 0.52));
    const yc = height * (mobile ? (height < 700 ? 0.71 : 0.75) : 0.66);
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const ocx = off.getContext('2d');
    if (!ocx) return;
    ocx.font = `900 ${fontSize}px ${FONT}`;
    ocx.textBaseline = 'alphabetic';
    const x0 = width * 0.06;
    const base = yc + fontSize * 0.34;
    const w1 = ocx.measureText('虚').width * 0.95;
    ocx.fillStyle = '#fff';
    ocx.fillText('虚', x0, base);
    ocx.strokeStyle = '#fff';
    ocx.lineWidth = Math.max(2, fontSize * 0.014);
    ocx.strokeText('无', x0 + w1, base);
    const step = Math.max(3, Math.round(fontSize / 52));
    const data = ocx.getImageData(0, 0, width, height).data;
    const pts: Array<[number, number]> = [];
    const r = rnd(7);
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (data[((y | 0) * width + (x | 0)) * 4 + 3] > 110) pts.push([x + (r() - 0.5) * step * 0.6, y + (r() - 0.5) * step * 0.6]);
      }
    }
    const filtered = pts.length > 5200 ? pts.filter((_, i) => i % (pts.length / 5200) < 1) : pts;
    n = filtered.length;
    hx = new Float32Array(n);
    hy = new Float32Array(n);
    sx = new Float32Array(n);
    sy = new Float32Array(n);
    dx = new Float32Array(n);
    dy = new Float32Array(n);
    vx = new Float32Array(n);
    vy = new Float32Array(n);
    ph = new Float32Array(n);
    sz = new Float32Array(n);
    ox = new Float32Array(n);
    oy = new Float32Array(n);
    sz2 = new Float32Array(n);
    vis = new Uint8Array(n);
    filtered.forEach((p, i) => {
      hx[i] = p[0];
      hy[i] = p[1];
      const a = r() * TAU;
      const rad = 30 + r() * Math.min(width, height) * 0.34;
      sx[i] = p[0] + Math.cos(a) * rad;
      sy[i] = p[1] + Math.sin(a) * rad - r() * 70;
      ph[i] = r() * TAU;
      sz[i] = step * (0.3 + r() * 0.22);
    });
    box = { x: x0, y: yc - fontSize * 0.55, w: w1 * 2, h: fontSize * 1.1 };
    hcx = x0 + w1;
    hcy = yc;
    motes.length = 0;
    const m = Math.round((width * height) / 16000);
    for (let i = 0; i < m; i++) motes.push({ x: r() * width, y: r() * height, v: 3 + r() * 8, s: r() < 0.2 ? 2 : 1, z: 0.2 + r() * 0.8, p: r() * 6 });
    layoutSky();
  }

  function drawFog(formed: number, af: number) {
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, fogW, fogH);
    if (af <= 0) return;
    const spr = paper ? sprites.k : sprites.w;
    const k = fogW / width;
    const breath = reduced ? 0.9 : 0.82 + 0.18 * Math.sin(time * 0.45);
    for (const g of fogs) {
      let x = g.px;
      let y = g.py;
      let a = g.a;
      if (g.pole) {
        x = pole.x;
        y = pole.y;
        a *= breath;
      } else if (g.title) {
        x = hcx;
        y = hcy;
        a = 0.03 + 0.055 * formed;
      } else if (g.halo && planA) {
        x = planA.x;
        y = planA.y;
        a *= 0.8 + 0.2 * Math.sin(time * 0.3);
      } else if (!reduced && g.sp && g.dr) {
        x += Math.sin(time * g.sp + g.ph) * width * g.dr;
        y += Math.cos(time * g.sp * 0.8 + g.ph) * height * g.dr * 0.7;
      }
      fx.globalAlpha = clamp(a * af * (g.halo ? rev('bodies', 3.2) : 1), 0, 1);
      fx.drawImage(spr, (x - g.r) * k, (y - g.r) * k, g.r * 2 * k, g.r * 2 * k);
    }
    for (const b of bokeh) {
      const by = b.y - (reduced ? 0 : (time * b.v) % (height + 80));
      const yy = ((by % (height + 80)) + (height + 80)) % (height + 80) - 40;
      fx.globalAlpha = b.a * af * (0.6 + 0.4 * Math.sin(time * 0.5 + b.p));
      fx.drawImage(spr, (b.x - b.r) * k, (yy - b.r) * k, b.r * 2 * k, b.r * 2 * k);
    }
    fx.globalAlpha = 1;
  }

  function drawSky(af: number) {
    cx.lineWidth = 1;
    cx.lineCap = 'round';
    if (af > 0) {
      const kk = clamp(Math.min(width, height) / 600, 0.6, 1.4);
      const rr = [58, 118, 206];
      for (let q = 0; q < 3; q++) {
        cx.globalAlpha = (0.13 - q * 0.035) * af;
        cx.strokeStyle = fgS;
        cx.setLineDash(q % 2 ? [2, 9] : [16, 10]);
        cx.lineDashOffset = -skyA * rr[q] * kk * (q % 2 ? -1 : 1);
        cx.beginPath();
        cx.arc(pole.x, pole.y, rr[q] * kk, 0, TAU);
        cx.stroke();
      }
      cx.setLineDash([]);
      cx.globalAlpha = 1;
    }
    const om = reduced ? 0 : BASE + spinV;
    for (let i = 0; i < stars.length; i++) {
      const S = stars[i];
      const ra = clamp((af * 1.7 - S.dl) / 0.7, 0, 1);
      if (ra <= 0) {
        starA.l[i] = -1;
        continue;
      }
      const an = S.a + skyA * S.k;
      const ccx = pole.x - qx * 16 * S.z;
      const ccy = pole.y - qy * 16 * S.z;
      let x = ccx + Math.cos(an) * S.d;
      let y = ccy + Math.sin(an) * S.d;
      if (x < -40 || x > width + 40 || y < -40 || y > height + 40) {
        starA.l[i] = -1;
        continue;
      }
      const tw = reduced ? 1 : 0.58 + 0.42 * Math.sin(time * S.tw + S.p);
      let lv = (S.b * tw * ra * 4) | 0;
      if (lv > 3) lv = 3;
      let tr = clamp(om * S.k * 1.9, -1.1, 1.1);
      for (const rp of ripples) {
        const ex = x - rp.x;
        const ey = y - rp.y;
        const l = Math.hypot(ex, ey) || 1;
        const dd = Math.abs(l - rp.r);
        if (dd < 24) {
          const s2 = (1 - dd / 24) * (1 - rp.r / rp.max) * 3.4;
          x += (ex / l) * s2;
          y += (ey / l) * s2;
          tr = 0;
        }
      }
      starA.x[i] = x;
      starA.y[i] = y;
      starA.l[i] = lv;
      starA.tr[i] = tr;
      starA.cx[i] = ccx;
      starA.cy[i] = ccy;
      starA.an[i] = an;
    }
    cx.fillStyle = fgS;
    cx.strokeStyle = fgS;
    for (let L = 0; L < 4; L++) {
      const tp = new Path2D();
      const fp = new Path2D();
      for (let i = 0; i < stars.length; i++) {
        if (starA.l[i] !== L) continue;
        const S = stars[i];
        const t = starA.tr[i];
        if (Math.abs(t) * S.d > 1.4) {
          const a0 = starA.an[i] - t;
          tp.moveTo(starA.cx[i] + Math.cos(a0) * S.d, starA.cy[i] + Math.sin(a0) * S.d);
          tp.arc(starA.cx[i], starA.cy[i], S.d, a0, starA.an[i], t < 0);
        }
        fp.rect(starA.x[i], starA.y[i], S.s, S.s);
        if (S.x && L > 1) {
          fp.rect(starA.x[i] - 3, starA.y[i], 7, 1);
          fp.rect(starA.x[i], starA.y[i] - 3, 1, 7);
        }
      }
      cx.globalAlpha = LVA[L] * 0.55;
      cx.stroke(tp);
      cx.globalAlpha = LVA[L];
      cx.fill(fp);
    }
    cx.globalAlpha = 1;
    cx.lineCap = 'butt';
  }

  function drawPole(af: number) {
    if (af <= 0) return;
    cx.save();
    cx.globalAlpha = af * 0.9;
    cx.strokeStyle = fgS;
    cx.lineWidth = 1;
    cx.setLineDash([2, 4]);
    cx.lineDashOffset = reduced ? 0 : -time * 6;
    cx.beginPath();
    cx.arc(pole.x, pole.y, 22, 0, TAU);
    cx.stroke();
    cx.setLineDash([]);
    const z = ((reduced ? 1 : 0.85 + 0.2 * Math.sin(time * 1.4)) * 7) / 100;
    cx.translate(pole.x, pole.y);
    cx.rotate(skyA * 0.5);
    cx.scale(z, z);
    cx.translate(-50, -50);
    cx.fillStyle = fgS;
    cx.fill(STAR);
    cx.restore();
    cx.fillStyle = accent || '#e0242b';
    cx.globalAlpha = af;
    cx.fillRect(pole.x - 1.5, pole.y - 1.5, 3, 3);
    cx.globalAlpha = 1;
  }

  function ringPass(pl: Body, front: boolean, al: number) {
    const rg = pl.ring;
    if (!rg) return;
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    const cp = Math.cos(pl.pitch);
    const sp = Math.sin(pl.pitch);
    const cr = Math.cos(pl.roll);
    const sr = Math.sin(pl.roll);
    const T_ = reduced ? 0 : time;
    for (let i = 0; i < rg.n; i++) {
      const ph_ = rg.phi[i] + T_ * rg.w[i];
      const ex = rg.R[i] * Math.cos(ph_);
      const ez = rg.R[i] * Math.sin(ph_);
      const y1 = -ez * sp;
      const z1 = ez * cp;
      if (z1 > 0 !== front) continue;
      const xs = ex * cr - y1 * sr;
      const ys = ex * sr + y1 * cr;
      let lv = (rg.a[i] * (front ? 1 : 0.65) * 3) | 0;
      if (lv > 2) lv = 2;
      paths[lv].rect(pl.x + xs * pl.r, pl.y + ys * pl.r, 1.3, 1.3);
    }
    cx.fillStyle = fgS;
    for (let l = 0; l < 3; l++) {
      cx.globalAlpha = [0.22, 0.42, 0.7][l] * al;
      cx.fill(paths[l]);
    }
    cx.globalAlpha = 1;
  }

  function moonPos(pl: Body): [number, number, number] {
    const m = pl.moon!;
    const th = m.th0 + (reduced ? 0 : time * m.w);
    const cp = Math.cos(m.pitch);
    const sp = Math.sin(m.pitch);
    const cr = Math.cos(m.roll);
    const sr = Math.sin(m.roll);
    const ex = m.R * Math.cos(th);
    const ez = m.R * Math.sin(th);
    const y1 = -ez * sp;
    const z1 = ez * cp;
    return [pl.x + (ex * cr - y1 * sr) * pl.r, pl.y + (ex * sr + y1 * cr) * pl.r, z1];
  }

  function drawMoon(mx: number, my: number, mr: number, al: number) {
    cx.globalAlpha = al * 0.7;
    cx.strokeStyle = fgS;
    cx.lineWidth = 1;
    cx.beginPath();
    cx.arc(mx, my, mr, 0, TAU);
    cx.stroke();
    cx.globalAlpha = al * 0.95;
    cx.fillStyle = fgS;
    cx.beginPath();
    cx.arc(mx, my, mr, LA - Math.PI / 2, LA + Math.PI / 2);
    cx.closePath();
    cx.fill();
    cx.globalAlpha = 1;
  }

  function drawBody(pl: Body, al: number) {
    if (al <= 0.002) return;
    const X = pl.x;
    const Y = pl.y;
    const r = pl.r;
    const T_ = reduced ? 0 : time;
    const yaw = pl.yaw0 + T_ * pl.spin;
    const cy_ = Math.cos(yaw);
    const sy_ = Math.sin(yaw);
    const cp = Math.cos(pl.pitch);
    const sp = Math.sin(pl.pitch);
    const cr = Math.cos(pl.roll);
    const sr = Math.sin(pl.roll);
    let mp: [number, number, number] | null = null;
    if (pl.moon) {
      mp = moonPos(pl);
      cx.globalAlpha = 0.13 * al;
      cx.strokeStyle = fgS;
      cx.lineWidth = 1;
      cx.setLineDash([2, 6]);
      cx.beginPath();
      const m = pl.moon;
      const mc = Math.cos(m.pitch);
      const ms = Math.sin(m.pitch);
      const mrc = Math.cos(m.roll);
      const mrs = Math.sin(m.roll);
      for (let i = 0; i <= 72; i++) {
        const th = (i / 72) * TAU;
        const ex = m.R * Math.cos(th);
        const ez = m.R * Math.sin(th);
        const y1 = -ez * ms;
        const qx_ = pl.x + (ex * mrc - y1 * mrs) * r;
        const qy_ = pl.y + (ex * mrs + y1 * mrc) * r;
        if (i) cx.lineTo(qx_, qy_);
        else cx.moveTo(qx_, qy_);
      }
      cx.stroke();
      cx.setLineDash([]);
      cx.globalAlpha = 1;
      if (mp[2] <= 0) drawMoon(mp[0], mp[1], pl.moon.r, al);
    }
    if (pl.ring) ringPass(pl, false, al);
    if (pl.solid) {
      cx.globalAlpha = al;
      cx.fillStyle = bgS;
      cx.beginPath();
      cx.arc(X, Y, r * 0.985, 0, TAU);
      cx.fill();
      cx.globalAlpha = 1;
    }
    const pa = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < pl.n; i++) {
      const xr = pl.px[i] * cy_ + pl.pz[i] * sy_;
      const zr = -pl.px[i] * sy_ + pl.pz[i] * cy_;
      const yr = pl.py[i] * cp - zr * sp;
      const z = pl.py[i] * sp + zr * cp;
      const qx0 = xr * cr - yr * sr;
      const qy0 = xr * sr + yr * cr;
      const lit = qx0 * LX + qy0 * LY + z * LZ;
      let a = 0.05;
      let s = 0.9;
      if (z > 0) {
        if (lit > 0) {
          a = (0.14 + 0.86 * Math.pow(lit, 0.8)) * pl.bb[i] * (1 + pl.pulse * 0.9);
          s = 1.1 + lit * 1.1;
        } else {
          a = 0.08;
          s = 1;
        }
      } else if (pl.solid) continue;
      let lv = (a * 5) | 0;
      if (lv > 4) lv = 4;
      pa[lv].rect(X + qx0 * r, Y + qy0 * r, s, s);
    }
    cx.fillStyle = fgS;
    for (let l = 0; l < 5; l++) {
      cx.globalAlpha = [0.1, 0.3, 0.5, 0.72, 0.95][l] * al;
      cx.fill(pa[l]);
    }
    cx.strokeStyle = fgS;
    cx.lineWidth = 1;
    cx.globalAlpha = 0.16 * al;
    cx.setLineDash([2, 5]);
    cx.beginPath();
    cx.arc(X, Y, r, 0, TAU);
    cx.stroke();
    cx.setLineDash([]);
    cx.globalAlpha = (0.5 + 0.4 * pl.pulse) * al;
    cx.lineWidth = 1.2;
    cx.beginPath();
    cx.arc(X, Y, r, LA - 1.25, LA + 1.25);
    cx.stroke();
    cx.globalAlpha = 0.2 * al;
    cx.setLineDash([1, 4]);
    cx.beginPath();
    cx.arc(X, Y, r, LA - 0.9, LA + 0.9);
    cx.stroke();
    cx.setLineDash([]);
    if (pl.pulse > 0.02) {
      cx.globalAlpha = pl.pulse * 0.5 * al;
      cx.beginPath();
      cx.arc(X, Y, r * (1.05 + (1 - pl.pulse) * 0.5), 0, TAU);
      cx.stroke();
    }
    cx.globalAlpha = 1;
    if (pl.ring) ringPass(pl, true, al);
    if (mp && mp[2] > 0 && pl.moon) drawMoon(mp[0], mp[1], pl.moon.r, al);
  }

  const TA = [0.55, 0.8, 1];
  function stepTitle(formed: number) {
    const calm = reduced ? 0 : 1;
    const R = pointer.touch ? 88 : mobile ? 70 : 100;
    const R2 = R * R;
    for (let i = 0; i < n; i++) {
      let bx = sx[i] + (hx[i] - sx[i]) * formed;
      let by = sy[i] + (hy[i] - sy[i]) * formed;
      const a = calm * (1 - formed * 0.92) * 14;
      const j = calm * (1.2 + (1 - formed) * a);
      bx += Math.sin(time * 0.5 + ph[i]) * j;
      by += Math.cos(time * 0.4 + ph[i] * 1.3) * j - (1 - formed) * calm * Math.sin(time * 0.2 + ph[i]) * 6;
      let x = bx + dx[i];
      let y = by + dy[i];
      if (!reduced) {
        if (pointer.on) {
          const ex = x - pointer.x;
          const ey = y - pointer.y;
          const q = ex * ex + ey * ey;
          if (q < R2 && q > 1) {
            const s = (1 - q / R2) * (1 - q / R2) * 2.2;
            const l = Math.sqrt(q);
            vx[i] += (ex / l) * s;
            vy[i] += (ey / l) * s;
          }
        }
        for (const rp of ripples) {
          const ex2 = x - rp.x;
          const ey2 = y - rp.y;
          const l2 = Math.hypot(ex2, ey2) || 1;
          const dd = Math.abs(l2 - rp.r);
          if (dd < 16) {
            const s2 = (1 - dd / 16) * (1 - rp.r / rp.max) * 1.6;
            vx[i] += (ex2 / l2) * s2;
            vy[i] += (ey2 / l2) * s2;
          }
        }
        vx[i] += -dx[i] * 0.035;
        vy[i] += -dy[i] * 0.035;
        vx[i] *= 0.9;
        vy[i] *= 0.9;
        dx[i] += vx[i];
        dy[i] += vy[i];
      }
      vis[i] = formed < 0.7 && Math.sin(time * 2.2 + ph[i] * 9) > 0.86 ? 0 : 1;
      ox[i] = x;
      oy[i] = y;
      sz2[i] = sz[i] * (0.55 + 0.45 * formed);
    }
  }

  function drawTitle() {
    cx.fillStyle = fgS;
    for (let b = 0; b < 3; b++) {
      cx.globalAlpha = TA[b];
      for (let i = b; i < n; i += 3) {
        if (vis[i]) cx.fillRect(ox[i], oy[i], sz2[i], sz2[i]);
      }
    }
    cx.globalAlpha = 1;
  }

  function drawMotes(dt: number) {
    cx.fillStyle = fgS;
    for (const o of motes) {
      if (!reduced) {
        o.y -= o.v * dt;
        if (o.y < -4) {
          o.y = height + 4;
          o.x = Math.random() * width;
        }
      }
      if (Math.sin(time * 1.3 + o.p) > -0.5) {
        cx.globalAlpha = 0.55;
        cx.fillRect(o.x + qx * -14 * o.z, o.y, o.s, o.s);
      }
    }
    cx.globalAlpha = 1;
  }

  function drawFx(dt: number) {
    cx.strokeStyle = fgS;
    cx.lineWidth = 1;
    for (let q = ripples.length - 1; q >= 0; q--) {
      const p = ripples[q];
      p.r += dt * 130;
      if (p.r > p.max) {
        ripples.splice(q, 1);
        continue;
      }
      const u = p.r / p.max;
      cx.globalAlpha = (1 - u) * 0.9;
      cx.setLineDash([3 + u * 2, 2 + u * 38]);
      cx.lineDashOffset = -p.r * 0.5;
      cx.beginPath();
      cx.arc(p.x, p.y, p.r, 0, TAU);
      cx.stroke();
      if (p.r > 40) {
        cx.globalAlpha = (1 - u) * 0.45;
        cx.setLineDash([2, 3 + u * 30]);
        cx.beginPath();
        cx.arc(p.x, p.y, p.r * 0.62, 0, TAU);
        cx.stroke();
      }
    }
    cx.setLineDash([]);
    cx.globalAlpha = 1;
    if (tap && !tap.done && !reduced) {
      const pg = clamp((performance.now() - tap.t) / 560, 0, 1);
      if (pg > 0.14) {
        cx.save();
        cx.strokeStyle = accent;
        cx.globalAlpha = 0.25 + 0.5 * pg;
        cx.lineWidth = 1;
        cx.setLineDash([2, 4]);
        cx.beginPath();
        cx.arc(tap.sx, tap.sy, 40, 0, TAU);
        cx.stroke();
        cx.setLineDash([]);
        cx.lineWidth = 1.6;
        cx.globalAlpha = 0.9;
        cx.beginPath();
        cx.arc(tap.sx, tap.sy, 40, -Math.PI / 2, -Math.PI / 2 + TAU * pg);
        cx.stroke();
        cx.fillStyle = accent;
        const s = 2 + 4 * pg;
        cx.fillRect(tap.sx - s / 2, tap.sy - s / 2, s, s);
        cx.restore();
      }
    }
  }

  function render(dt: number) {
    readTheme();
    const f = reduced ? 1 : armed ? form(cycle) : 0;
    const af = rev('fog', 4);
    const as = rev('stars', 3.6);
    const ab = rev('bodies', 3.2);
    if (planA) {
      planA.x = (planA.fx ?? 0.82) * width + (reduced ? 0 : Math.sin(time * 0.07) * 6);
      planA.y = (planA.fy ?? 0.2) * height + (reduced ? 0 : Math.cos(time * 0.05) * 5);
      planA.pulse *= Math.exp(-dt * 2.2);
    }
    if (planB?.orb) {
      const oa = planB.orb.a0 + skyA * 0.6;
      planB.x = pole.x + Math.cos(oa) * planB.orb.rad;
      planB.y = pole.y + Math.sin(oa) * planB.orb.rad;
      planB.pulse *= Math.exp(-dt * 2.2);
    }
    drawFog(f, af);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, width, height);
    drawSky(as);
    if (planB) drawBody(planB, ab * 0.9);
    if (planA) drawBody(planA, ab);
    drawPole(as);
    stepTitle(f);
    drawMotes(dt);
    drawTitle();
    drawFx(dt);
  }

  function rel(event: PointerEvent) {
    const rect = stage.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top] as const;
  }
  function ripple(x: number, y: number) {
    if (reduced) return;
    ripples.push({ x, y, r: 0, max: Math.min(width, height) * 0.7 });
    if (ripples.length > 5) ripples.shift();
  }
  function hitBody(q: readonly [number, number]) {
    const list = [planA, planB].filter(Boolean) as Body[];
    for (const b of list) {
      if (Math.hypot(q[0] - b.x, q[1] - b.y) < b.r * 1.15 + (mobile ? 8 : 0)) return b;
    }
    return null;
  }

  function onDown(event: PointerEvent) {
    if (!event.isPrimary) return;
    if ((event.target as HTMLElement).closest('.np, .desk-ctl, .desk-sheet, .desk-store, .desk-confirm, .tag')) return;
    const q = rel(event);
    pointer.on = true;
    pointer.touch = event.pointerType !== 'mouse';
    pointer.x = q[0];
    pointer.y = q[1];
    tap = { x: event.clientX, y: event.clientY, sx: q[0], sy: q[1], t: performance.now(), done: false };
    sd = { id: event.pointerId, x: q[0], y: q[1], t: event.timeStamp, moved: 0 };
    dragging = false;
    kick();
  }
  function onMove(event: PointerEvent) {
    if ((event.target as HTMLElement).closest('.np')) return;
    const q = rel(event);
    if (event.pointerType === 'mouse' || tap) {
      pointer.on = true;
      pointer.touch = event.pointerType !== 'mouse';
      pointer.x = q[0];
      pointer.y = q[1];
    }
    if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > (event.pointerType === 'mouse' ? 8 : 11)) {
      tap.done = true;
    }
    if (!reduced) {
      qtx = q[0] / width - 0.5;
      qty = q[1] / height - 0.5;
    }
    if (sd && event.pointerId === sd.id && tap && tap.done && !tap.pinned) {
      const rx = q[0] - pole.x;
      const ry = q[1] - pole.y;
      const mx = q[0] - sd.x;
      const my = q[1] - sd.y;
      const dth = clamp((rx * my - ry * mx) / Math.max(rx * rx + ry * ry, 3600), -0.3, 0.3);
      const dts = Math.max(0.008, (event.timeStamp - sd.t) / 1000);
      skyA += dth;
      sd.moved += Math.abs(dth);
      if (!reduced) {
        spinV = clamp(spinV * 0.55 + (dth / dts) * 0.45, -2.4, 2.4);
        dragging = true;
      }
      sd.x = q[0];
      sd.y = q[1];
      sd.t = event.timeStamp;
    } else if (sd && event.pointerId === sd.id) {
      sd.x = q[0];
      sd.y = q[1];
      sd.t = event.timeStamp;
    }
    kick();
  }
  function onUp(event: PointerEvent) {
    if (event.pointerType !== 'mouse') {
      pointer.on = false;
      qtx = 0;
      qty = 0;
    }
    if (sd && event.pointerId === sd.id) {
      if (event.timeStamp - sd.t > 90) spinV *= 0.2;
      if (reduced) spinV = 0;
      dragging = false;
      if (sd.moved > 0.12) options.onLog?.(`> 天球被拨动 · ω ${(reduced ? 0 : BASE + spinV).toFixed(2)} rad/s`, true);
      sd = null;
    }
    if (!tap) return;
    const t = tap;
    tap = null;
    if (t.done) return;
    if (Math.hypot(event.clientX - t.x, event.clientY - t.y) < (event.pointerType === 'mouse' ? 8 : 11)) {
      const q = rel(event);
      ripple(q[0], q[1]);
      const hb = hitBody(q);
      if (hb) {
        hb.pulse = 1;
        options.onLog?.(
          hb.name === 'BODY-01'
            ? '> BODY-01 · 无名 · 无人抵达'
            : '> BODY-02 · 空心 · 没有地面',
          true,
        );
      } else if (Math.hypot(q[0] - pole.x, q[1] - pole.y) < 40) {
        spinV = 0;
        options.onLog?.('> 极点 · 无北 · 角速度重新归零', true);
      } else if (q[0] > box.x && q[0] < box.x + box.w && q[1] > box.y && q[1] < box.y + box.h && cycle > 4 && cycle < 10) {
        cycle = 10;
        scatter(q[0], q[1]);
        options.onLog?.('> 虚无被惊动 · 正在散开', true);
      } else if (cycle >= 10 && armed) {
        cycle = 0;
        options.onLog?.('> 微粒回聚 · 虚无重新成形', true);
      } else options.onLog?.(`> echo(${q[0] | 0}, ${q[1] | 0})`, true);
    }
    kick();
  }
  function onLeave(event: PointerEvent) {
    if (event.pointerType === 'mouse') pointer.on = false;
  }
  function onCancel() {
    tap = null;
    sd = null;
    dragging = false;
    pointer.on = false;
  }

  function tick(now: number) {
    const dt = reduced ? 0 : Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time = (now - t0) / 1000;
    if (!reduced) {
      cycle = (cycle + dt) % 16;
      if (!dragging) {
        spinV *= Math.exp(-dt * 1.2);
        skyA += (BASE + spinV) * dt;
      }
      qx += (qtx - qx) * Math.min(1, dt * 5);
      qy += (qty - qy) * Math.min(1, dt * 5);
    }
    render(dt);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    tick(now);
  }
  function kick() {
    if (reduced) tick(performance.now());
  }

  function scatter(x: number, y: number) {
    for (let i = 0; i < n; i++) {
      const ex = hx[i] - x;
      const ey = hy[i] - y;
      const l = Math.hypot(ex, ey) || 1;
      const s = (3 + Math.random() * 7) * clamp(1.4 - l / (width * 0.5), 0.2, 1);
      vx[i] += (ex / l) * s;
      vy[i] += (ey / l) * s;
    }
  }

  function boot() {
    if (reduced) {
      armed = true;
      reveal.fog = 0;
      reveal.stars = 0;
      reveal.bodies = 0;
      options.onLog?.('> state = void · 角色 0 · 规则 0');
      kick();
      return;
    }
    options.onLog?.('> world.create() → ok');
    bootTimers = [
      window.setTimeout(() => {
        stage.classList.add('s1');
        reveal.fog = time;
        options.onLog?.('> void ······· breathing');
      }, 600),
      window.setTimeout(() => {
        reveal.stars = time;
        options.onLog?.('> stars ······ igniting');
      }, 1500),
      window.setTimeout(() => {
        stage.classList.add('s2');
        options.onLog?.('> pins ×4 ····· ok');
      }, 2500),
      window.setTimeout(() => {
        stage.classList.add('s3');
        options.onLog?.('> threads ×4 · pulling', true);
      }, 3300),
      window.setTimeout(() => {
        reveal.bodies = time;
        options.onLog?.('> bodies ×2 ··· drifting');
      }, 4000),
      window.setTimeout(() => {
        armed = true;
        cycle = 0;
        options.onLog?.('> gathering ··· 虚无', true);
      }, 5000),
      window.setTimeout(() => {
        stage.classList.add('s5');
        options.onLog?.('> nothing has happened yet.');
      }, 9200),
    ];
  }

  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      build();
      kick();
    }, 200);
  }
  function onVis() {
    cancelAnimationFrame(raf);
    if (!document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  build();
  readTheme();
  boot();
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('pointercancel', onCancel);
  window.addEventListener('resize', onResize);
  if (reduced) {
    kick();
    stage.classList.add('s1', 's2', 's3', 's5');
  } else {
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', onVis);
  }

  return {
    destroy() {
      cancelAnimationFrame(raf);
      bootTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(resizeTimer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    },
    rebuild() {
      build();
      kick();
    },
    kick,
    pulseBody(name) {
      const body = name === 'BODY-01' ? planA : planB;
      if (body) body.pulse = 1;
    },
    scatter,
    gather() {
      cycle = 0;
    },
    titleBox: () => box,
    pole: () => ({ ...pole }),
    bodies: () =>
      [planA, planB]
        .filter(Boolean)
        .map((b) => ({ name: b!.name, x: b!.x, y: b!.y, r: b!.r })),
  };
}
