/** 意识之海粒子场：对齐 world-hall-v2 的海面、尘粒、念头与待机形体。 */

const TAU = Math.PI * 2;
const N = 320;
const RED = 1;
const WAVE = 2;

type Vec = [number, number, number];
type Anim = (p: Vec, tag: number, t: number, i: number) => void;

type Shape = {
  P: Float32Array;
  T: Uint8Array;
  L: Uint16Array;
  LR: Uint16Array;
  breath: number;
  anim: Anim | null;
};

type Body = {
  shape: Shape;
  seed: number;
  spinDir: number;
  m: number;
  sx: Float32Array;
  sy: Float32Array;
  ss: Float32Array;
  scr: { x: number; y: number; r: number; d: number };
};

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function rotXp(p: Vec, a: number): Vec {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
function unit(r: () => number): Vec {
  const u = r() * 2 - 1;
  const t = r() * TAU;
  const s = Math.sqrt(1 - u * u);
  return [s * Math.cos(t), u, s * Math.sin(t)];
}

class Bd {
  r: () => number;
  p: Vec[] = [];
  t: number[] = [];
  l: Array<[number, number]> = [];
  constructor(r: () => number) {
    this.r = r;
  }
  add(p: Vec, tag = 0) {
    this.p.push(p);
    this.t.push(tag);
    return this.p.length - 1;
  }
  poly(points: Vec[], count: number, tag = 0, closed = false) {
    const q = closed ? [...points, points[0]] : points;
    const lengths: number[] = [];
    let total = 0;
    for (let i = 0; i < q.length - 1; i += 1) {
      const d = dist(q[i], q[i + 1]);
      lengths.push(d);
      total += d;
    }
    const start = this.p.length;
    for (let k = 0; k < count; k += 1) {
      let d = (closed ? (k / count) * total : count > 1 ? (k / (count - 1)) * total : 0);
      let i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) {
        d -= lengths[i];
        i += 1;
      }
      const u = lengths[i] ? Math.min(1, d / lengths[i]) : 0;
      const a = q[i];
      const b = q[i + 1];
      this.add([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], tag);
      if (k > 0) this.l.push([start + k - 1, start + k]);
    }
    if (closed && count > 2) this.l.push([start + count - 1, start]);
    return this;
  }
  cluster(c: Vec, count: number, rad: number, tag = 0) {
    for (let k = 0; k < count; k += 1) {
      const u = unit(this.r);
      const q = rad * Math.cbrt(this.r());
      this.add([c[0] + u[0] * q, c[1] + u[1] * q, c[2] + u[2] * q], tag);
    }
    return this;
  }
  finish(opt: { breath?: number; anim?: Anim } = {}): Shape {
    const r = this.r;
    while (this.p.length < N) {
      const j = (r() * this.p.length) | 0;
      const q = this.p[j];
      this.add([q[0] + (r() - 0.5) * 0.04, q[1] + (r() - 0.5) * 0.04, q[2] + (r() - 0.5) * 0.04], this.t[j]);
    }
    if (this.p.length > N) {
      this.p.length = N;
      this.t.length = N;
      this.l = this.l.filter(([a, b]) => a < N && b < N);
    }
    const P = new Float32Array(N * 3);
    const T = new Uint8Array(N);
    for (let i = 0; i < N; i += 1) {
      P[i * 3] = this.p[i][0];
      P[i * 3 + 1] = this.p[i][1];
      P[i * 3 + 2] = this.p[i][2];
      T[i] = this.t[i];
    }
    const ink: number[] = [];
    const red: number[] = [];
    for (const [a, b] of this.l) ((T[a] & RED) && (T[b] & RED) ? red : ink).push(a, b);
    return { P, T, L: new Uint16Array(ink), LR: new Uint16Array(red), breath: opt.breath ?? 0, anim: opt.anim ?? null };
  }
}

const IDLE = [
  (r: () => number) => {
    const b = new Bd(r);
    for (let i = 0; i < N; i += 1) {
      const u = unit(r);
      const q = 0.98 * Math.pow(r(), 0.5);
      b.add([u[0] * q, u[1] * q * 0.86, u[2] * q], r() < 0.04 ? RED : 0);
    }
    return b.finish({ breath: 0.06 });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const g = (1 + Math.sqrt(5)) / 2;
    let v: Vec[] = [
      [-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0],
      [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g],
      [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1],
    ];
    const k = 0.9 / Math.hypot(1, g);
    v = v.map((p) => p.map((c) => c * k) as Vec);
    for (let i = 0; i < 12; i += 1) {
      for (let j = i + 1; j < 12; j += 1) {
        if (Math.abs(dist(v[i], v[j]) - 2 * k) < 1e-3) b.poly([v[i], v[j]], 10);
      }
    }
    v.forEach((p, i) => b.cluster(p, 4, 0.035, i % 4 === 0 ? RED : 0));
    return b.finish({ breath: 0.008 });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const s1: Vec[] = [];
    const s2: Vec[] = [];
    for (let i = 0; i <= 70; i += 1) {
      const t = i / 70;
      const a = t * 2.3 * TAU;
      const y = -0.95 + 1.9 * t;
      s1.push([Math.cos(a) * 0.44, y, Math.sin(a) * 0.44]);
      s2.push([Math.cos(a + Math.PI) * 0.44, y, Math.sin(a + Math.PI) * 0.44]);
    }
    b.poly(s1, 120).poly(s2, 120);
    return b.finish({ breath: 0.01 });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const T = 0.42;
    const c1: Vec[] = [];
    const c2: Vec[] = [];
    for (let k = 0; k < 48; k += 1) {
      const a = (k / 48) * TAU;
      c1.push(rotXp([Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52], T));
      c2.push(rotXp([Math.cos(a), 0, Math.sin(a)], T));
    }
    b.poly(c1, 48, 0, true).poly(c2, 72, 0, true);
    b.cluster([0, 0, 0], 48, 0.15, RED);
    return b.finish({ breath: 0.012 });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const gx = 18;
    const gz = 16;
    for (let j = 0; j < gz; j += 1) {
      const s = b.p.length;
      for (let i = 0; i < gx; i += 1) {
        b.add([-0.95 + (1.9 * i) / (gx - 1), 0, -0.95 + (1.9 * j) / (gz - 1)], WAVE | (j === 8 && i % 3 === 0 ? RED : 0));
        if (i) b.l.push([s + i - 1, s + i]);
      }
    }
    return b.finish({
      anim(p, tag, t) {
        if (tag & WAVE) p[1] += 0.12 * Math.sin(p[0] * 3.6 + t * 1.3) + 0.08 * Math.sin(p[2] * 4.4 + t * 0.9);
      },
    });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const h = 0.68;
    const c = [-h, 0, h];
    for (let ax = 0; ax < 3; ax += 1) {
      for (const a of c) {
        for (const e of c) {
          const o = [0, 1, 2].filter((i) => i !== ax);
          const p0: Vec = [0, 0, 0];
          const p1: Vec = [0, 0, 0];
          p0[o[0]] = p1[o[0]] = a;
          p0[o[1]] = p1[o[1]] = e;
          p0[ax] = -h;
          p1[ax] = h;
          b.poly([p0, p1], 14, a === 0 && e === 0 && ax === 1 ? RED : 0);
        }
      }
    }
    return b.finish({ breath: 0.008 });
  },
  (r: () => number) => {
    const b = new Bd(r);
    const stars: Vec[] = [];
    for (let k = 0; k < 12; k += 1) {
      const u = unit(r);
      const q = 0.5 + 0.45 * r();
      stars.push([u[0] * q, u[1] * q, u[2] * q]);
    }
    const seen = new Set<string>();
    stars.forEach((p, i) => {
      stars
        .map((q, j) => [j, dist(p, q)] as const)
        .filter((x) => x[0] !== i)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 2)
        .forEach(([j]) => {
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!seen.has(key)) {
            seen.add(key);
            b.poly([stars[i], stars[j]], 12);
          }
        });
    });
    stars.forEach((p, i) => b.cluster(p, 5, 0.04, i % 5 === 0 ? RED : 0));
    return b.finish({ breath: 0.012 });
  },
];

const THOUGHTS = ['记忆', '梦', '回声', '未寄出的信', '潮汐', '某个名字', '03:17', '雨声', '那个下午', '门', '遗忘', '灯塔', '余温', '呼吸', '倒影'];

export type HallSeaHandle = {
  setIndex: (index: number) => void;
  setCount: (count: number) => void;
  pointer: (x: number, y: number, down: boolean) => void;
  destroy: () => void;
};

export function mountHallSea(canvas: HTMLCanvasElement, options: {
  count: number;
  index: number;
  reduced: boolean;
  onIndex: (index: number) => void;
}): HallSeaHandle {
  const surface = canvas.getContext('2d');
  if (!surface) return { setIndex() {}, setCount() {}, pointer() {}, destroy() {} };
  const ctx = surface;

  const reduced = options.reduced;
  let count = Math.max(1, options.count);
  let target = options.index;
  let pos = options.index;
  let vel = 0;
  let dispVel = 0;
  let prevPos = pos;
  let lastIdx = -1;
  let mx = 0;
  let my = 0;
  let tmx = 0;
  let tmy = 0;
  let W = 1;
  let H = 1;
  let DPR = 1;
  let U = 120;
  let SP = 280;
  let F = 900;
  let CX = 0;
  let CY = 0;
  let mobile = false;
  const tA: Vec = [0, 0, 0];
  const sea = { cols: 0, rows: 0, z: [] as number[] };
  const dust: Array<{ x: number; y: number; z: number; s: number; p: number; red: boolean }> = [];
  const thoughts: Array<{ w: string; x: number; y: number; z: number; p: number; sp: number }> = [];
  const ripples: Array<{ x: number; z: number; a: number; t: number }> = [];
  let bodies: Body[] = [];
  let alive = true;
  let frameId = 0;
  const t0 = performance.now();
  let tPrev = t0;

  {
    const r = mulberry32(7);
    for (let i = 0; i < 120; i += 1) {
      dust.push({ x: r(), y: r() * 2 - 1, z: 200 + r() * 2600, s: 0.6 + r() * 1.1, p: r() * TAU, red: i < 5 });
    }
  }
  {
    const r = mulberry32(11);
    THOUGHTS.forEach((w) => thoughts.push({ w, x: r(), y: -0.85 + r() * 1.1, z: 500 + r() * 2600, p: r() * TAU, sp: 0.5 + r() }));
  }

  function wrapD(d: number, n: number) {
    d = ((d % n) + n) % n;
    return d > n / 2 ? d - n : d;
  }
  function curIndex() {
    return ((Math.round(pos) % count) + count) % count;
  }
  function makeBodies(n: number) {
    bodies = Array.from({ length: n }, (_, i) => {
      const r = mulberry32(1000 + i * 97);
      return {
        shape: IDLE[i % IDLE.length](r),
        seed: r(),
        spinDir: i % 2 ? -1 : 1,
        m: 0,
        sx: new Float32Array(N),
        sy: new Float32Array(N),
        ss: new Float32Array(N),
        scr: { x: 0, y: 0, r: 0, d: 9 },
      };
    });
  }
  makeBodies(count);

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    mobile = W < 680;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    U = Math.min(W * (mobile ? 0.3 : 0.26), H * 0.24);
    SP = mobile ? U * 1.95 : Math.max(W * 0.33, U * 2.6);
    F = Math.max(900, W * 0.9);
    CX = W / 2;
    CY = H * (mobile ? 0.44 : 0.45);
    sea.cols = mobile ? 34 : 62;
    sea.rows = mobile ? 24 : 32;
    sea.z = [];
    for (let k = 0; k < sea.rows; k += 1) sea.z.push(-F * 0.32 + Math.pow(k / (sea.rows - 1), 1.7) * (F * 4.2));
  }
  resize();
  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  function seaY(x: number, z: number, t: number) {
    let y = Math.sin(x * 0.0055 + t * 0.55) * 16 + Math.sin(z * 0.0075 - t * 0.8) * 11 + Math.sin((x * 0.7 + z) * 0.011 + t * 1.05) * 6;
    const cx = pos * SP * 1.2;
    const r0 = Math.hypot(x - cx, z - 120);
    y += Math.sin(r0 * 0.024 - t * 1.5) * 10 * Math.exp(-r0 * 0.0011);
    for (const ripple of ripples) {
      const age = t - ripple.t;
      if (age > 6) continue;
      const rr = Math.hypot(x - ripple.x, z - ripple.z);
      const front = age * 420;
      if (rr < front) y += Math.sin((rr - front) * 0.03) * ripple.a * Math.exp(-age * 0.55) * Math.exp(-(front - rr) * 0.004);
    }
    return y;
  }

  function color(name: string, fallback: string) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function drawSea(t: number, ink: string, accent: string) {
    const floor = U * 1.85;
    const shift = pos * SP * 1.2;
    const cols = sea.cols;
    for (let k = 0; k < sea.rows; k += 1) {
      const z = sea.z[k];
      const s = F / (F + z);
      if (s <= 0) continue;
      const half = (W * 0.62) / s;
      const dx = (half * 2) / cols;
      const ph = ((shift % dx) + dx) % dx;
      const lift = (1 - s) * H * 0.09;
      const fog = clamp(s * 1.25) * clamp((1.15 - s) * 3 + 0.3);
      const sz = Math.max(0.8, 1.7 * s);
      ctx.beginPath();
      let first = true;
      const pts: number[] = [];
      for (let c = -1; c <= cols; c += 1) {
        const xs = -half + c * dx - ph;
        const xw = xs + shift;
        const y = seaY(xw, z, t);
        const sy = CY + (floor - y) * s - lift;
        const sx = CX + xs * s;
        pts.push(sx, sy, y);
        if (first) {
          ctx.moveTo(sx, sy);
          first = false;
        } else ctx.lineTo(sx, sy);
      }
      ctx.globalAlpha = fog * 0.07;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.6;
      ctx.stroke();
      for (let j = 0; j < pts.length; j += 3) {
        const sx = pts[j];
        const sy = pts[j + 1];
        const y = pts[j + 2];
        if (sx < -4 || sx > W + 4 || sy > H + 4) continue;
        const crest = clamp((y - 6) / 22);
        ctx.globalAlpha = fog * (0.2 + 0.45 * crest);
        ctx.fillStyle = crest > 0.8 && s > 0.5 ? accent : ink;
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawAir(t: number, ink: string, accent: string) {
    const span = SP * count * 1.2;
    for (const p of dust) {
      const wx = ((((p.x * span - pos * SP * 0.5) % span) + span) % span) - span / 2;
      const s = F / (F + p.z);
      const y = p.y * H * 0.7 + (reduced ? 0 : Math.sin(t * 0.25 + p.p) * 18);
      const x = CX + wx * s + (reduced ? 0 : Math.cos(t * 0.2 + p.p) * 10) - mx * 20 * s;
      const yy = CY + y * s - my * 12 * s;
      ctx.globalAlpha = (p.red ? 0.7 : 0.18) * clamp(s * 1.6);
      ctx.fillStyle = p.red ? accent : ink;
      const sz = p.s * s * 2;
      ctx.fillRect(x, yy, sz, sz);
    }
    ctx.font = `300 ${mobile ? 10 : 11}px "Noto Serif SC","Songti SC",serif`;
    ctx.textAlign = 'center';
    for (const p of thoughts) {
      const wx = ((((p.x * span - pos * SP * 0.62) % span) + span) % span) - span / 2;
      const s = F / (F + p.z);
      const breath = 0.5 + 0.5 * Math.sin(t * 0.35 * p.sp + p.p);
      const x = CX + wx * s - mx * 26 * s;
      const y = CY + (p.y * H * 0.55 + (reduced ? 0 : Math.sin(t * 0.18 + p.p) * 22)) * s - my * 14 * s;
      ctx.globalAlpha = (0.08 + 0.22 * breath) * clamp(s * 1.5);
      ctx.fillStyle = ink;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s * 1.3, s * 1.3);
      ctx.fillText(p.w, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawObj(o: Body, d: number, t: number, fog: number, ink: string, accent: string) {
    const ad = Math.abs(d);
    const oz = (ad * 1.05 + d * d * 0.4) * SP;
    const s0 = F / (F + oz);
    const ox = d * SP * 1.2;
    const bob = reduced ? 0 : Math.sin(t * 0.55 + o.seed * 7) * U * 0.08;
    const lift = (1 - s0) * H * 0.09;
    const me = o.m;
    const spin = o.seed * 6 + (reduced ? 0 : t * 0.24 * o.spinDir);
    const ry = spin + mx * 0.32;
    const rx = 0.2 + my * 0.15;
    const rz = reduced ? 0 : Math.sin(t * 0.41 + o.seed * 3) * 0.06;
    const cY = Math.cos(ry);
    const sY = Math.sin(ry);
    const cX = Math.cos(rx);
    const sX = Math.sin(rx);
    const cZ = Math.cos(rz);
    const sZ = Math.sin(rz);
    const S = U * (0.72 + 0.28 * me);
    const P = o.shape.P;
    const T = o.shape.T;
    for (let i = 0; i < N; i += 1) {
      const i3 = i * 3;
      tA[0] = P[i3];
      tA[1] = P[i3 + 1];
      tA[2] = P[i3 + 2];
      if (o.shape.breath && !reduced) {
        const k = o.shape.breath * (1 + me);
        tA[0] += Math.sin(t * 0.8 + i * 1.3) * k;
        tA[1] += Math.cos(t * 0.7 + i * 0.9) * k;
        tA[2] += Math.sin(t * 0.6 + i * 0.4) * k;
      }
      if (o.shape.anim && !reduced) o.shape.anim(tA, T[i], t, i);
      const x1 = tA[0] * cZ - tA[1] * sZ;
      const y1 = tA[0] * sZ + tA[1] * cZ;
      const x2 = x1 * cY + tA[2] * sY;
      const z2 = -x1 * sY + tA[2] * cY;
      const y3 = y1 * cX - z2 * sX;
      const z3 = y1 * sX + z2 * cX;
      const wz = oz + z3 * S;
      const s = F / (F + wz);
      o.sx[i] = CX + (ox + x2 * S) * s;
      o.sy[i] = CY + (bob - y3 * S) * s - lift;
      o.ss[i] = s / s0;
    }
    o.scr.x = CX + ox * s0;
    o.scr.y = CY + bob * s0 - lift;
    o.scr.r = U * s0 * 1.15;
    o.scr.d = d;

    const fy = CY + (bob + U * 0.78) * s0 - lift;
    const rx2 = U * (0.5 + 0.2 * me) * s0;
    ctx.lineWidth = 1;
    ctx.globalAlpha = fog * 0.3 * (1 - me * 0.4);
    ctx.strokeStyle = ink;
    ctx.setLineDash([1, 5]);
    ctx.beginPath();
    ctx.ellipse(o.scr.x, fy, rx2 * 0.8, rx2 * 0.13, 0, 0, TAU);
    ctx.stroke();
    if (ad < 0.5 && me > 0.02) {
      ctx.setLineDash([2, 6]);
      ctx.lineDashOffset = reduced ? 0 : -t * 14;
      ctx.globalAlpha = fog * 0.8 * me;
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.ellipse(o.scr.x, fy, rx2, rx2 * 0.16, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const drawSeg = (L: Uint16Array, col: string, al: number) => {
      if (!L.length || al < 0.01) return;
      ctx.globalAlpha = al;
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let k = 0; k < L.length; k += 2) {
        ctx.moveTo(o.sx[L[k]], o.sy[L[k]]);
        ctx.lineTo(o.sx[L[k + 1]], o.sy[L[k + 1]]);
      }
      ctx.stroke();
    };
    drawSeg(o.shape.L, ink, fog * 0.28);
    drawSeg(o.shape.LR, accent, fog * 0.42);

    const base = 1.05 * s0;
    const gh = ad < 1.5 ? clamp(Math.abs(dispVel) / 3) : 0;
    if (gh > 0.03) {
      ctx.fillStyle = accent;
      for (let i = 0; i < N; i += 2) {
        const sz = base * (1 + clamp((o.ss[i] - 0.88) / 0.26) * 1.4);
        ctx.globalAlpha = fog * gh * 0.35;
        ctx.fillRect(o.sx[i] - dispVel * SP * 0.018 * s0 - sz / 2, o.sy[i] - sz / 2, sz, sz);
      }
    }
    for (let pass = 0; pass < 2; pass += 1) {
      ctx.fillStyle = pass ? accent : ink;
      for (let i = 0; i < N; i += 1) {
        const red = T[i] & RED;
        if (!!red !== !!pass) continue;
        const nz = clamp((o.ss[i] - 0.88) / 0.26);
        const sz = base * (1 + nz * 1.5) * (pass ? 1.25 : 1);
        ctx.globalAlpha = fog * (0.32 + 0.68 * nz);
        ctx.fillRect(o.sx[i] - sz / 2, o.sy[i] - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now: number) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - tPrev) / 1000);
    tPrev = now;
    const t = (now - t0) / 1000;
    mx += (tmx - mx) * (1 - Math.exp(-dt * 2.4));
    my += (tmy - my) * (1 - Math.exp(-dt * 2.4));
    if (reduced) {
      pos = target;
      vel = 0;
    } else {
      const w = 6.8;
      vel += (w * w * (target - pos) - 2 * w * vel) * dt;
      pos += vel * dt;
      if (Math.abs(target - pos) < 0.0004 && Math.abs(vel) < 0.002) {
        pos = target;
        vel = 0;
      }
    }
    const inst = (pos - prevPos) / Math.max(dt, 0.001);
    prevPos = pos;
    dispVel += (inst - dispVel) * (1 - Math.exp(-dt * 10));
    const ci = curIndex();
    if (ci !== lastIdx) {
      lastIdx = ci;
      options.onIndex(ci);
    }
    for (let i = 0; i < count; i += 1) {
      const o = bodies[i];
      const d = Math.abs(wrapD(i - pos, count));
      const tg = d < 0.2 && Math.abs(dispVel) < 2.2 ? 1 : 0;
      if (reduced) o.m = tg;
      else o.m += tg > o.m ? Math.min(dt * 0.72, tg - o.m) : -Math.min(dt * 1.5, o.m - tg);
    }
    document.documentElement.style.setProperty('--core', bodies[ci]?.m.toFixed(3) ?? '0');
    document.documentElement.style.setProperty('--gx', `${(-mx * 16 - dispVel * 6).toFixed(1)}px`);
    document.documentElement.style.setProperty('--gy', `${(-my * 10).toFixed(1)}px`);

    const ink = color('--ink', '#161616');
    const accent = color('--accent', '#e0242b');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSea(t, ink, accent);
    drawAir(t, ink, accent);
    const list = bodies
      .map((o, i) => ({ o, d: wrapD(i - pos, count) }))
      .filter((x) => Math.abs(x.d) < 3.5)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    for (const { o, d } of list) {
      const ad = Math.abs(d);
      let fog = clamp(1 - (ad - 0.25) * 0.3);
      if (ad > 3) fog *= clamp((3.5 - ad) * 2);
      if (fog > 0.005) drawObj(o, d, t, fog, ink, accent);
    }
    frameId = requestAnimationFrame(frame);
  }
  frameId = requestAnimationFrame(frame);

  return {
    setIndex(index: number) {
      if (!count) return;
      const cur = curIndex();
      const n = count;
      let delta = ((index - cur) % n + n) % n;
      if (delta > n / 2) delta -= n;
      target = Math.round(pos) + delta;
    },
    setCount(next: number) {
      count = Math.max(1, next);
      makeBodies(count);
      pos = ((Math.round(pos) % count) + count) % count;
      target = pos;
    },
    pointer(x, y, down) {
      tmx = (x / W - 0.5) * 2;
      tmy = (y / H - 0.5) * 2;
      if (down) {
        const t = (performance.now() - t0) / 1000;
        ripples.push({ x: pos * SP * 1.2 + (x - CX) * 1.6, z: 260, a: 16, t });
        if (ripples.length > 6) ripples.shift();
      }
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
    },
  };
}
