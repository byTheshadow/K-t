/** 意识之海粒子场：待机小多边形，滑到中间变形为成图。对齐 world-hall-v2。 */

import {
  N,
  RED,
  TAU,
  clamp,
  easeBack,
  easeIO,
  makePair,
  mulberry32,
  unit,
  type Shape,
} from './hallShapes';

type Vec = [number, number, number];

type Body = {
  A: Shape;
  B: Shape;
  mode: 'flow' | 'assemble';
  delay: Float32Array;
  sw: Float32Array;
  gd: Float32Array;
  go: Float32Array;
  ga: Float32Array;
  seed: number;
  spinDir: number;
  m: number;
  sx: Float32Array;
  sy: Float32Array;
  ss: Float32Array;
  q: Float32Array;
  ox: Float32Array;
  oy: Float32Array;
  scr: { x: number; y: number; r: number; d: number };
};

const THOUGHTS = ['记忆', '梦', '回声', '未寄出的信', '潮汐', '某个名字', '03:17', '雨声', '那个下午', '门', '遗忘', '灯塔', '余温', '呼吸', '倒影'];

export type HallSeaHandle = {
  setIndex: (index: number) => void;
  setCount: (count: number, keys?: string[]) => void;
  pointer: (x: number, y: number, down: boolean) => void;
  destroy: () => void;
};

function makeBody(key: string, index: number): Body {
  const pair = makePair(key, index);
  const r = pair.rng;
  const delay = new Float32Array(N);
  const sw = new Float32Array(N * 3);
  for (let k = 0; k < N; k += 1) {
    delay[k] = r() * 0.55 + (k / N) * 0.45;
    const u = unit(r);
    sw[k * 3] = u[0];
    sw[k * 3 + 1] = u[1];
    sw[k * 3 + 2] = u[2];
  }
  const gn = pair.form.gn;
  const gd = new Float32Array(gn);
  const go = new Float32Array(gn * 3);
  const ga = new Float32Array(gn * 2);
  for (let g = 0; g < gn; g += 1) {
    const c: Vec = [pair.form.GC[g * 3], pair.form.GC[g * 3 + 1], pair.form.GC[g * 3 + 2]];
    const u = unit(r);
    const l = Math.hypot(...c) || 1;
    const k = 0.55 + r() * 0.55;
    const d: Vec = [c[0] / l * 0.9 + u[0] * 0.6, c[1] / l * 0.9 + u[1] * 0.6, c[2] / l * 0.9 + u[2] * 0.6];
    const dl = Math.hypot(...d) || 1;
    go[g * 3] = (d[0] / dl) * k;
    go[g * 3 + 1] = (d[1] / dl) * k;
    go[g * 3 + 2] = (d[2] / dl) * k;
    ga[g * 2] = (r() - 0.5) * 2.8;
    ga[g * 2 + 1] = (r() - 0.5) * 2.2;
    gd[g] = r() * 0.55 + clamp((c[1] + 1) / 2) * 0.35;
  }
  return {
    A: pair.idle,
    B: pair.form,
    mode: pair.kind.mode,
    delay,
    sw,
    gd,
    go,
    ga,
    seed: r(),
    spinDir: index % 2 ? -1 : 1,
    m: 0,
    sx: new Float32Array(N),
    sy: new Float32Array(N),
    ss: new Float32Array(N),
    q: new Float32Array(N),
    ox: new Float32Array(N),
    oy: new Float32Array(N),
    scr: { x: 0, y: 0, r: 0, d: 9 },
  };
}

export function mountHallSea(canvas: HTMLCanvasElement, options: {
  count: number;
  index: number;
  keys?: string[];
  reduced: boolean;
  onIndex: (index: number) => void;
}): HallSeaHandle {
  const surface = canvas.getContext('2d');
  if (!surface) return { setIndex() {}, setCount() {}, pointer() {}, destroy() {} };
  const ctx = surface;

  const reduced = options.reduced;
  let keys = options.keys ?? [];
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
  const tB: Vec = [0, 0, 0];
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
  function makeBodies(n: number, nextKeys: string[]) {
    keys = nextKeys;
    bodies = Array.from({ length: n }, (_, i) => makeBody(nextKeys[i] ?? `idle-${i}`, i));
  }
  makeBodies(count, keys);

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
    const m = clamp(o.m);
    const me = easeIO(m);
    const A = o.A;
    const B = o.B;
    const assemble = o.mode === 'assemble';
    const spin = o.seed * 6 + (reduced ? 0 : t * 0.24 * o.spinDir);
    const sway = B.face + (reduced ? 0 : Math.sin(t * 0.33 + o.seed * 5) * 0.28);
    const diff = (((spin - sway) % TAU) + TAU * 1.5) % TAU - Math.PI;
    const ry = sway + diff * (1 - me) + mx * 0.32;
    const rx = B.tilt * me + 0.2 * (1 - me) + my * 0.15;
    const rz = reduced ? 0 : Math.sin(t * 0.41 + o.seed * 3) * 0.06;
    const cY = Math.cos(ry);
    const sY = Math.sin(ry);
    const cX = Math.cos(rx);
    const sX = Math.sin(rx);
    const cZ = Math.cos(rz);
    const sZ = Math.sin(rz);
    const S = U * (0.56 + 0.44 * me);
    const P = A.P;
    const Q = B.P;
    const TA = A.T;
    const TB = B.T;
    const G = B.G;
    const GC = B.GC;
    const mm = m * 1.55;
    const isC = ad < 0.5;
    for (let i = 0; i < N; i += 1) {
      const i3 = i * 3;
      tA[0] = P[i3];
      tA[1] = P[i3 + 1];
      tA[2] = P[i3 + 2];
      if (A.breath && !reduced) {
        const k = A.breath;
        tA[0] += Math.sin(t * 0.8 + i * 1.3) * k;
        tA[1] += Math.cos(t * 0.7 + i * 0.9) * k;
        tA[2] += Math.sin(t * 0.6 + i * 0.4) * k;
      }
      if (A.anim && !reduced) A.anim(tA, TA[i], t, i);
      tB[0] = Q[i3];
      tB[1] = Q[i3 + 1];
      tB[2] = Q[i3 + 2];
      if (B.anim && !reduced) B.anim(tB, TB[i], t, i);
      let x: number;
      let y: number;
      let z: number;
      if (assemble) {
        const g = G[i];
        const p = clamp(mm - o.gd[g] * 0.55);
        o.q[i] = p;
        let s: number;
        let f: number;
        if (p < 0.42) {
          f = easeIO(p / 0.42);
          s = 1;
        } else {
          f = 1;
          s = 1 - easeBack((p - 0.42) / 0.58);
        }
        const cx = GC[g * 3];
        const cy = GC[g * 3 + 1];
        const cz = GC[g * 3 + 2];
        const rx0 = tB[0] - cx;
        const ry0 = tB[1] - cy;
        const rz0 = tB[2] - cz;
        const az = o.ga[g * 2] * s;
        const ay = o.ga[g * 2 + 1] * s;
        const ca = Math.cos(az);
        const sa = Math.sin(az);
        const cb = Math.cos(ay);
        const sb = Math.sin(ay);
        const x1a = rx0 * ca - ry0 * sa;
        const y1a = rx0 * sa + ry0 * ca;
        const x2a = x1a * cb + rz0 * sb;
        const z2a = -x1a * sb + rz0 * cb;
        const bx = cx + x2a + o.go[g * 3] * s;
        const by = cy + y1a + o.go[g * 3 + 1] * s;
        const bz = cz + z2a + o.go[g * 3 + 2] * s;
        if (p < 0.42) {
          x = tA[0] + (bx - tA[0]) * f;
          y = tA[1] + (by - tA[1]) * f;
          z = tA[2] + (bz - tA[2]) * f;
        } else {
          x = bx;
          y = by;
          z = bz;
        }
      } else {
        const q = easeIO(clamp(mm - o.delay[i] * 0.55));
        o.q[i] = q;
        const swirl = reduced ? 0 : Math.sin(Math.PI * q) * 0.65;
        x = tA[0] + (tB[0] - tA[0]) * q + o.sw[i3] * swirl;
        y = tA[1] + (tB[1] - tA[1]) * q + o.sw[i3 + 1] * swirl;
        z = tA[2] + (tB[2] - tA[2]) * q + o.sw[i3 + 2] * swirl;
      }
      const x1 = x * cZ - y * sZ;
      const y1 = x * sZ + y * cZ;
      const x2 = x1 * cY + z * sY;
      const z2 = -x1 * sY + z * cY;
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

    const fy = CY + (bob + U * (0.72 + 0.48 * me)) * s0 - lift;
    const rx2 = U * (0.5 + 0.32 * me) * s0;
    const ry2 = rx2 * 0.16;
    ctx.lineWidth = 1;
    if (isC && me > 0.02) {
      ctx.globalAlpha = fog * 0.8 * me;
      ctx.strokeStyle = accent;
      ctx.setLineDash([2, 6]);
      ctx.lineDashOffset = reduced ? 0 : -t * 14;
      ctx.beginPath();
      ctx.ellipse(o.scr.x, fy, rx2, ry2, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = fog * 0.25 * me;
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.ellipse(o.scr.x, fy, rx2 * 1.4, ry2 * 1.4, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = fog * 0.3 * (1 - me * 0.6);
    ctx.strokeStyle = ink;
    ctx.setLineDash([1, 5]);
    ctx.beginPath();
    ctx.ellipse(o.scr.x, fy, rx2 * 0.8, ry2 * 0.8, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    const qq = o.q;
    const thr = assemble ? 0.42 : 0.96;
    const seg = (L: Uint16Array, lo: boolean, col: string, al: number, lw: number) => {
      if (!L.length || al < 0.01) return;
      ctx.globalAlpha = al;
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let k = 0; k < L.length; k += 2) {
        const a = L[k];
        const b = L[k + 1];
        if (lo ? qq[a] > 0.04 || qq[b] > 0.04 : qq[a] < thr || qq[b] < thr) continue;
        ctx.moveTo(o.sx[a], o.sy[a]);
        ctx.lineTo(o.sx[b], o.sy[b]);
      }
      ctx.stroke();
    };
    const la = fog * 0.26;
    const lb = fog * 0.52;
    seg(A.L, true, ink, la, 0.7);
    seg(A.LR, true, accent, la * 1.4, 0.8);
    seg(B.L, false, ink, lb, 0.7);
    seg(B.LR, false, accent, Math.min(1, lb * 1.6), 1);

    const base = 1.05 * s0;
    const gh = isC || ad < 1.5 ? clamp(Math.abs(dispVel) / 3) : 0;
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
        const red = (me > 0.5 ? TB[i] : TA[i]) & RED;
        if (!!red !== !!pass) continue;
        const nz = clamp((o.ss[i] - 0.88) / 0.26);
        const sz = base * (1 + nz * 1.5) * (pass ? 1.25 : 1);
        ctx.globalAlpha = fog * (0.32 + 0.68 * nz) * (pass ? 1 : 0.92);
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
    setCount(next: number, nextKeys: string[] = []) {
      const n = Math.max(1, next);
      const same =
        n === count &&
        nextKeys.length === keys.length &&
        nextKeys.every((key, i) => key === keys[i]);
      if (same) return;
      count = n;
      makeBodies(count, nextKeys);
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
