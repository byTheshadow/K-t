/** 意识之海待机多边形 + 成图形体，对齐 world-hall-v2。 */

export const TAU = Math.PI * 2;
export const N = 520;
export const RED = 1;
export const WAVE = 2;
export const WL = 4;
export const WR = 8;
export const SAND = 32;
export const RISE = 64;

export type Vec = [number, number, number];
export type Anim = (p: Vec, tag: number, t: number, i: number) => void;
export type Rng = () => number;

export type Shape = {
  P: Float32Array;
  T: Uint8Array;
  G: Uint16Array;
  GC: Float32Array;
  gn: number;
  L: Uint16Array;
  LR: Uint16Array;
  breath: number;
  anim: Anim | null;
  face: number;
  tilt: number;
};

export type RealmKind = {
  idle: keyof typeof IDLE;
  form: keyof typeof FORM;
  mode: 'flow' | 'assemble';
};

export const REALM_KINDS: RealmKind[] = [
  { idle: 'cloud', form: 'crane', mode: 'flow' },
  { idle: 'icosa', form: 'gate', mode: 'assemble' },
  { idle: 'helix', form: 'keyhole', mode: 'assemble' },
  { idle: 'ring', form: 'crescent', mode: 'flow' },
  { idle: 'sheet', form: 'whale', mode: 'flow' },
  { idle: 'lattice', form: 'hourglass', mode: 'assemble' },
  { idle: 'stars', form: 'tree', mode: 'flow' },
];

export function mulberry32(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(value: string) {
  let h = 2166136261;
  for (const ch of value) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const easeIO = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
export const easeBack = (u: number) => {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
};
const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function rotXp(p: Vec, a: number): Vec {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
function rotYp(p: Vec, a: number, v: Vec = [0, 0, 0]): Vec {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = p[0] - v[0];
  const z = p[2] - v[2];
  return [v[0] + x * c + z * s, p[1], v[2] - x * s + z * c];
}
export function unit(r: Rng): Vec {
  const u = r() * 2 - 1;
  const t = r() * TAU;
  const s = Math.sqrt(1 - u * u);
  return [s * Math.cos(t), u, s * Math.sin(t)];
}

class Bd {
  r: Rng;
  p: Vec[] = [];
  t: number[] = [];
  g: number[] = [];
  l: Array<[number, number]> = [];
  gc = 0;
  constructor(r: Rng) {
    this.r = r;
  }
  add(p: Vec, tag = 0, g?: number) {
    this.p.push(p);
    this.t.push(tag);
    this.g.push(g === undefined ? this.gc++ : g);
    return this.p.length - 1;
  }
  poly(points: Vec[], count: number, tag = 0, closed = false, link = true, chunk = 22) {
    const q = closed ? [...points, points[0]] : points;
    const lengths: number[] = [];
    let total = 0;
    for (let i = 0; i < q.length - 1; i += 1) {
      const d = dist(q[i], q[i + 1]);
      lengths.push(d);
      total += d;
    }
    const start = this.p.length;
    const g0 = this.gc;
    for (let k = 0; k < count; k += 1) {
      let d = closed ? (k / count) * total : count > 1 ? (k / (count - 1)) * total : 0;
      let i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) {
        d -= lengths[i];
        i += 1;
      }
      const u = lengths[i] ? Math.min(1, d / lengths[i]) : 0;
      const a = q[i];
      const b = q[i + 1];
      this.add([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], tag, g0 + Math.floor(k / chunk));
      if (link && k > 0) this.l.push([start + k - 1, start + k]);
    }
    if (link && closed && count > 2) this.l.push([start + count - 1, start]);
    this.gc = g0 + Math.ceil(count / chunk);
    return this;
  }
  tri(a: Vec, b: Vec, c: Vec, count: number, tag = 0) {
    const r = this.r;
    const g = this.gc++;
    for (let k = 0; k < count; k += 1) {
      const r1 = Math.sqrt(r());
      const r2 = r();
      const wa = 1 - r1;
      const wb = r1 * (1 - r2);
      const wc = r1 * r2;
      this.add([a[0] * wa + b[0] * wb + c[0] * wc, a[1] * wa + b[1] * wb + c[1] * wc, a[2] * wa + b[2] * wb + c[2] * wc], tag, g);
    }
    return this;
  }
  cluster(c: Vec, count: number, rad: number, tag = 0) {
    const r = this.r;
    const g = this.gc++;
    for (let k = 0; k < count; k += 1) {
      const u = unit(r);
      const q = rad * Math.cbrt(r());
      this.add([c[0] + u[0] * q, c[1] + u[1] * q, c[2] + u[2] * q], tag, g);
    }
    return this;
  }
  finish(opt: { breath?: number; anim?: Anim; face?: number; tilt?: number; fit?: number } = {}): Shape {
    const r = this.r;
    if (opt.fit) {
      const c: Vec = [0, 0, 0];
      for (const p of this.p) {
        c[0] += p[0];
        c[1] += p[1];
        c[2] += p[2];
      }
      c[0] /= this.p.length;
      c[1] /= this.p.length;
      c[2] /= this.p.length;
      let m = 0;
      for (const p of this.p) m = Math.max(m, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
      const k = opt.fit / (m || 1);
      for (const p of this.p) {
        p[0] = (p[0] - c[0]) * k;
        p[1] = (p[1] - c[1]) * k;
        p[2] = (p[2] - c[2]) * k;
      }
    }
    while (this.p.length < N) {
      const j = (r() * this.p.length) | 0;
      const q = this.p[j];
      this.add([q[0] + (r() - 0.5) * 0.04, q[1] + (r() - 0.5) * 0.04, q[2] + (r() - 0.5) * 0.04], this.t[j], this.g[j]);
    }
    if (this.p.length > N) {
      this.p.length = N;
      this.t.length = N;
      this.g.length = N;
      this.l = this.l.filter(([a, b]) => a < N && b < N);
    }
    const idx = [...Array(N).keys()].sort((a, b) => this.p[a][1] - this.p[b][1] || this.p[a][0] - this.p[b][0]);
    const inv = new Int32Array(N);
    idx.forEach((o, n) => {
      inv[o] = n;
    });
    const gmap = new Map<number, number>();
    let gn = 0;
    const P = new Float32Array(N * 3);
    const T = new Uint8Array(N);
    const G = new Uint16Array(N);
    idx.forEach((o, n) => {
      P[n * 3] = this.p[o][0];
      P[n * 3 + 1] = this.p[o][1];
      P[n * 3 + 2] = this.p[o][2];
      T[n] = this.t[o];
      let g = gmap.get(this.g[o]);
      if (g === undefined) {
        g = gn;
        gn += 1;
        gmap.set(this.g[o], g);
      }
      G[n] = g;
    });
    const GC = new Float32Array(gn * 3);
    const cnt = new Float32Array(gn);
    for (let i = 0; i < N; i += 1) {
      const g = G[i];
      GC[g * 3] += P[i * 3];
      GC[g * 3 + 1] += P[i * 3 + 1];
      GC[g * 3 + 2] += P[i * 3 + 2];
      cnt[g] += 1;
    }
    for (let g = 0; g < gn; g += 1) {
      GC[g * 3] /= cnt[g];
      GC[g * 3 + 1] /= cnt[g];
      GC[g * 3 + 2] /= cnt[g];
    }
    const ink: number[] = [];
    const red: number[] = [];
    for (const [a, b] of this.l) {
      const A = inv[a];
      const B = inv[b];
      ((T[A] & RED) && (T[B] & RED) ? red : ink).push(A, B);
    }
    return {
      P,
      T,
      G,
      GC,
      gn,
      L: new Uint16Array(ink),
      LR: new Uint16Array(red),
      breath: opt.breath ?? 0,
      anim: opt.anim ?? null,
      face: opt.face ?? 0,
      tilt: opt.tilt ?? 0,
    };
  }
}

const IDLE = {
  cloud(r: Rng) {
    const b = new Bd(r);
    for (let i = 0; i < N; i += 1) {
      const u = unit(r);
      const q = 0.98 * Math.pow(r(), 0.5);
      b.add([u[0] * q, u[1] * q * 0.86, u[2] * q], r() < 0.04 ? RED : 0);
    }
    return b.finish({ breath: 0.06 });
  },
  icosa(r: Rng) {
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
        if (Math.abs(dist(v[i], v[j]) - 2 * k) < 1e-3) b.poly([v[i], v[j]], 13);
      }
    }
    v.forEach((p, i) => b.cluster(p, 5, 0.035, i % 4 === 0 ? RED : 0));
    return b.finish({ breath: 0.008 });
  },
  helix(r: Rng) {
    const b = new Bd(r);
    const s1: Vec[] = [];
    const s2: Vec[] = [];
    for (let i = 0; i <= 90; i += 1) {
      const t = i / 90;
      const a = t * 2.3 * TAU;
      const y = -0.95 + 1.9 * t;
      s1.push([Math.cos(a) * 0.44, y, Math.sin(a) * 0.44]);
      s2.push([Math.cos(a + Math.PI) * 0.44, y, Math.sin(a + Math.PI) * 0.44]);
    }
    b.poly(s1, 160).poly(s2, 160);
    for (let k = 0; k < 20; k += 1) {
      const i = Math.round(((k + 0.5) / 20) * 90);
      b.poly([s1[i], s2[i]], 9, k % 5 === 2 ? RED : 0);
    }
    return b.finish({ breath: 0.01 });
  },
  ring(r: Rng) {
    const b = new Bd(r);
    const T = 0.42;
    const c1: Vec[] = [];
    const c2: Vec[] = [];
    for (let k = 0; k < 48; k += 1) {
      const a = (k / 48) * TAU;
      c1.push(rotXp([Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52], T));
      c2.push(rotXp([Math.cos(a), 0, Math.sin(a)], T));
    }
    b.poly(c1, 60, 0, true).poly(c2, 90, 0, true);
    for (let i = 0; i < 300; i += 1) {
      const a = r() * TAU;
      const q = 0.52 + 0.48 * Math.pow(r(), 0.9);
      b.add(rotXp([Math.cos(a) * q, (r() - 0.5) * 0.03, Math.sin(a) * q], T));
    }
    b.cluster([0, 0, 0], 60, 0.15, RED);
    return b.finish({ breath: 0.012 });
  },
  sheet(r: Rng) {
    const b = new Bd(r);
    const gx = 23;
    const gz = 22;
    for (let j = 0; j < gz; j += 1) {
      const s = b.p.length;
      for (let i = 0; i < gx; i += 1) {
        b.add([-0.95 + (1.9 * i) / (gx - 1), 0, -0.95 + (1.9 * j) / (gz - 1)], WAVE | (j === 11 && i % 3 === 0 ? RED : 0));
        if (i) b.l.push([s + i - 1, s + i]);
      }
    }
    return b.finish({
      anim(p, tag, t) {
        if (tag & WAVE) p[1] += 0.12 * Math.sin(p[0] * 3.6 + t * 1.3) + 0.08 * Math.sin(p[2] * 4.4 + t * 0.9);
      },
    });
  },
  lattice(r: Rng) {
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
          b.poly([p0, p1], 18, a === 0 && e === 0 && ax === 1 ? RED : 0);
        }
      }
    }
    return b.finish({ breath: 0.008 });
  },
  stars(r: Rng) {
    const b = new Bd(r);
    const stars: Vec[] = [];
    for (let k = 0; k < 15; k += 1) {
      const u = unit(r);
      const q = 0.5 + 0.45 * r();
      stars.push([u[0] * q, u[1] * q, u[2] * q]);
    }
    const seen = new Set<string>();
    const list: Array<[number, number]> = [];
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
            list.push([i, j]);
          }
        });
    });
    let tot = 0;
    list.forEach(([i, j]) => {
      tot += dist(stars[i], stars[j]);
    });
    list.forEach(([i, j]) => b.poly([stars[i], stars[j]], Math.max(3, Math.round((dist(stars[i], stars[j]) / tot) * 350))));
    stars.forEach((p, i) => b.cluster(p, 6, 0.04, i % 5 === 0 ? RED : 0));
    for (let k = 0; k < 60; k += 1) {
      const u = unit(r);
      const q = 1.05 * Math.cbrt(r());
      b.add([u[0] * q, u[1] * q, u[2] * q]);
    }
    return b.finish({ breath: 0.012 });
  },
};

const FORM = {
  crane(r: Rng) {
    const b = new Bd(r);
    const K: Vec = [0, -0.3, 0];
    const F: Vec = [0.3, 0, 0];
    const Bk: Vec = [-0.3, 0, 0];
    const T: Vec = [0, 0.14, 0];
    const WLp: Vec = [-0.08, 0.5, -1];
    const WRp: Vec = [-0.08, 0.5, 1];
    const Nb: Vec = [0.1, -0.2, 0];
    const Nk: Vec = [0.78, 0.66, 0];
    const H: Vec = [1, 0.52, 0];
    const Tb: Vec = [-0.1, -0.2, 0];
    const Tl: Vec = [-0.95, 0.7, 0];
    b.poly([F, K, Bk, T], 38, 0, true).poly([F, Bk], 12);
    b.poly([F, WLp], 32, WL).poly([Bk, WLp], 32, WL).poly([T, WLp], 30, WL);
    b.poly([F, WRp], 32, WR).poly([Bk, WRp], 32, WR).poly([T, WRp], 30, WR);
    b.poly([F, Nk], 26).poly([Nb, Nk], 28).poly([Nk, H], 10, RED);
    b.poly([Bk, Tl], 28).poly([Tb, Tl], 28);
    b.tri(F, Bk, WLp, 46, WL).tri(F, Bk, WRp, 46, WR).tri(F, Nb, Nk, 20).tri(Bk, Tb, Tl, 20).tri(F, K, Bk, 16).cluster(H, 8, 0.03, RED);
    return b.finish({
      face: 1.05,
      tilt: 0.42,
      anim(p, tag, t) {
        if (tag & (WL | WR)) p[1] += Math.sin(t * 1.7) * 0.18 * Math.abs(p[2]);
      },
    });
  },
  gate(r: Rng) {
    const b = new Bd(r);
    const w = 0.55;
    const yb = -1;
    const ys = 0.26;
    const out = (ww: number, z: number) => {
      const P: Vec[] = [[-ww, yb, z], [-ww, ys, z]];
      for (let k = 1; k <= 20; k += 1) {
        const a = Math.PI - (k / 20) * Math.PI;
        P.push([Math.cos(a) * ww, ys + Math.sin(a) * ww, z]);
      }
      P.push([ww, yb, z]);
      return P;
    };
    b.poly(out(w + 0.15, 0.14), 84).poly(out(w, 0.14), 78).poly(out(w, -0.14), 68);
    [[-w, yb], [-w, ys], [0, ys + w], [w, ys], [w, yb]].forEach(([x, y]) => b.poly([[x, y, 0.14], [x, y, -0.14]], 4));
    const hinge: Vec = [-w, 0, 0];
    const lw = w - 0.03;
    b.poly(out(lw, 0).map((p) => rotYp(p, -0.8, hinge)), 88, 0, true);
    const rect = (x0: number, y0: number, x1: number, y1: number) =>
      ([ [x0, y0, 0], [x0, y1, 0], [x1, y1, 0], [x1, y0, 0] ] as Vec[]).map((p) => rotYp(p, -0.8, hinge));
    b.poly(rect(-lw + 0.1, -0.9, lw - 0.1, -0.36), 36, 0, true).poly(rect(-lw + 0.1, -0.24, lw - 0.1, 0.3), 36, 0, true);
    b.cluster(rotYp([lw - 0.12, -0.3, 0], -0.8, hinge), 12, 0.035, RED);
    b.poly([[-w - 0.15, yb, 0.14], [w + 0.15, yb, 0.14]], 30, RED);
    for (let k = 0; k < 50; k += 1) {
      const x = (r() * 2 - 1) * w * 0.9;
      const top = ys + Math.sqrt(Math.max(0, w * w - x * x)) * 0.9;
      b.add([x, yb + r() * (top - yb), -0.16 - r() * 0.3]);
    }
    return b.finish({ face: 0.42, tilt: 0.08 });
  },
  keyhole(r: Rng) {
    const b = new Bd(r);
    const cy = 0.3;
    const R = 0.3;
    const a = 0.5;
    const path = (z: number) => {
      const P: Vec[] = [];
      for (let k = 0; k <= 26; k += 1) {
        const t = -Math.PI / 2 + a + (k / 26) * (TAU - 2 * a);
        P.push([Math.cos(t) * R, cy + Math.sin(t) * R, z]);
      }
      P.push([-0.24, -0.72, z], [0.24, -0.72, z]);
      return P;
    };
    b.poly(path(0.12), 110, 0, true).poly(path(-0.12), 90, 0, true);
    [[R, cy], [-R, cy], [0, cy + R], [-0.24, -0.72], [0.24, -0.72]].forEach(([x, y]) => b.poly([[x, y, 0.12], [x, y, -0.12]], 5));
    const c1: Vec[] = [];
    const c2: Vec[] = [];
    for (let k = 0; k < 64; k += 1) {
      const t = (k / 64) * TAU;
      c1.push([Math.cos(t), Math.sin(t), 0.12]);
      c2.push([Math.cos(t) * 0.86, Math.sin(t) * 0.86, 0.12]);
    }
    b.poly(c1, 88, 0, true).poly(c2, 68, 0, true);
    [1, 3, 5, 7].forEach((k) => b.cluster([Math.cos((k * Math.PI) / 4) * 0.93, Math.sin((k * Math.PI) / 4) * 0.93, 0.12], 4, 0.02));
    for (let k = 0; k < 80; k += 1) {
      let x = 0;
      let y = 0;
      do {
        x = (r() * 2 - 1) * 0.3;
        y = -0.7 + r() * 1.3;
      } while (!((x * x + (y - cy) * (y - cy) < R * R * 0.8) || (y < cy && Math.abs(x) < 0.06 + (0.14 * (cy - y)) / (cy + 0.72))));
      b.add([x, y, (r() - 0.5) * 0.2], RED | RISE);
    }
    return b.finish({
      face: 0.2,
      tilt: 0.04,
      anim(p, tag, t, i) {
        if (tag & RISE) {
          p[0] += Math.sin(t * 1.3 + i) * 0.012;
          p[2] += Math.cos(t * 1.1 + i * 0.7) * 0.02;
        }
      },
    });
  },
  crescent(r: Rng) {
    const b = new Bd(r);
    const R = 0.9;
    const C = [0.4, 0.14];
    const R2 = 0.75;
    const zf = (x: number, y: number) => -Math.sqrt(Math.max(0, R * R - x * x - y * y)) * 0.5;
    const outer: Vec[] = [];
    const inner: Vec[] = [];
    for (let k = 0; k <= 240; k += 1) {
      const a = Math.PI + (k / 240 - 0.5) * TAU;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      if (Math.hypot(x - C[0], y - C[1]) > R2) outer.push([x, y, zf(x, y)]);
    }
    for (let k = 0; k <= 240; k += 1) {
      const a = Math.PI + (k / 240 - 0.5) * TAU;
      const x = C[0] + Math.cos(a) * R2;
      const y = C[1] + Math.sin(a) * R2;
      if (Math.hypot(x, y) < R) inner.push([x, y, zf(x, y)]);
    }
    b.poly(outer, 140).poly(inner, 100, RED);
    let c = 0;
    while (c < 210) {
      const x = (r() * 2 - 1) * R;
      const y = (r() * 2 - 1) * R;
      if (x * x + y * y > R * R) continue;
      const d = Math.hypot(x - C[0], y - C[1]);
      if (d < R2) continue;
      if (r() > Math.pow(Math.min(1, (d - R2) / 0.35), 0.6)) continue;
      b.add([x, y, zf(x, y)]);
      c += 1;
    }
    const ring: Vec[] = [];
    for (let k = 0; k < 60; k += 1) {
      const a = (k / 60) * TAU;
      ring.push(rotXp([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], 1.38));
    }
    b.poly(ring, 60, 0, true);
    b.cluster([1.05, 0.55, 0], 5, 0.03, RED);
    return b.finish({ face: -0.15, tilt: 0 });
  },
  whale(r: Rng) {
    const b = new Bd(r);
    const x0 = -0.85;
    const x1 = 0.95;
    const rad = (x: number) => {
      const u = (x - x0) / (x1 - x0);
      return 0.38 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, u * 1.04))), 0.72);
    };
    for (let k = 1; k <= 11; k += 1) {
      const x = x0 + ((x1 - x0) * k) / 12;
      const q = rad(x);
      if (q < 0.03) continue;
      const P: Vec[] = [];
      for (let j = 0; j < 24; j += 1) {
        const a = (j / 24) * TAU;
        P.push([x, Math.sin(a) * q * 1.05, Math.cos(a) * q * 0.8]);
      }
      b.poly(P, 20, 0, true);
    }
    for (let j = 0; j < 8; j += 1) {
      const a = (j / 8) * TAU;
      const P: Vec[] = [];
      for (let k = 0; k <= 30; k += 1) {
        const x = x0 + ((x1 - x0) * k) / 30;
        const q = rad(x);
        P.push([x, Math.sin(a) * q * 1.05, Math.cos(a) * q * 0.8]);
      }
      b.poly(P, 20);
    }
    b.poly([[x0, 0, 0], [-1.32, 0.08, -0.5], [-1.12, 0.04, 0], [-1.32, 0.08, 0.5]], 60, 0, true)
      .tri([x0, 0, 0], [-1.32, 0.08, -0.5], [-1.12, 0.04, 0], 12)
      .tri([x0, 0, 0], [-1.32, 0.08, 0.5], [-1.12, 0.04, 0], 12);
    b.cluster([0.6, 0.04, 0.17], 6, 0.025, RED).cluster([0.6, 0.04, -0.17], 6, 0.025, RED);
    b.poly([[0.93, -0.04, 0], [0.46, -0.13, 0.18]], 10).poly([[0.93, -0.04, 0], [0.46, -0.13, -0.18]], 10);
    for (let k = 0; k < 18; k += 1) b.add([0.72 + (r() - 0.5) * 0.08, 0.32, (r() - 0.5) * 0.08], RISE);
    return b.finish({
      face: 0.7,
      tilt: 0.34,
      anim(p, tag, t, i) {
        if (p[0] < -0.3) {
          const k = -0.3 - p[0];
          p[1] += Math.sin(t * 1.6 - p[0] * 2) * 0.14 * k;
        }
        if (tag & RISE) {
          p[1] += (((t * 0.16 + i * 0.137) % 1) + 1) % 1 * 0.75;
          p[0] += Math.sin(t + i) * 0.03;
        }
      },
    });
  },
  hourglass(r: Rng) {
    const b = new Bd(r);
    const pf = (y: number) => 0.07 + 0.55 * Math.pow(Math.abs(y) / 0.82, 1.5);
    for (let k = 0; k <= 12; k += 1) {
      const y = -0.82 + (1.64 * k) / 12;
      const q = pf(y);
      const P: Vec[] = [];
      for (let j = 0; j < 20; j += 1) {
        const a = (j / 20) * TAU;
        P.push([Math.cos(a) * q, y, Math.sin(a) * q]);
      }
      b.poly(P, 16, 0, true);
    }
    for (let j = 0; j < 6; j += 1) {
      const a = (j / 6) * TAU;
      const P: Vec[] = [];
      for (let k = 0; k <= 30; k += 1) {
        const y = -0.82 + (1.64 * k) / 30;
        const q = pf(y);
        P.push([Math.cos(a) * q, y, Math.sin(a) * q]);
      }
      b.poly(P, 18);
    }
    [0.9, 0.98, -0.9, -0.98].forEach((y) => {
      const P: Vec[] = [];
      for (let j = 0; j < 30; j += 1) {
        const a = (j / 30) * TAU;
        P.push([Math.cos(a) * 0.72, y, Math.sin(a) * 0.72]);
      }
      b.poly(P, 22, 0, true);
    });
    [0, 1, 2].forEach((k) => {
      const a = (k / 3) * TAU + 0.5;
      b.poly([[Math.cos(a) * 0.66, -0.9, Math.sin(a) * 0.66], [Math.cos(a) * 0.66, 0.9, Math.sin(a) * 0.66]], 13);
    });
    for (let k = 0; k < 26; k += 1) {
      const y = 0.18 + r() * 0.3;
      const q = pf(y) * 0.8 * Math.sqrt(r());
      const a = r() * TAU;
      b.add([Math.cos(a) * q, y, Math.sin(a) * q], RED);
    }
    for (let k = 0; k < 28; k += 1) {
      const y = -0.82 + r() * 0.24;
      const q = pf(y) * 0.85 * Math.sqrt(r()) * (1 - (y + 0.82) / 0.3);
      const a = r() * TAU;
      b.add([Math.cos(a) * q, y, Math.sin(a) * q], RED);
    }
    for (let k = 0; k < 24; k += 1) b.add([(r() - 0.5) * 0.02, 0.1, (r() - 0.5) * 0.02], RED | SAND);
    return b.finish({
      face: 0.3,
      tilt: 0.22,
      anim(p, tag, t, i) {
        if (tag & SAND) p[1] -= (((t * 0.5 + i * 0.0384) % 1) + 1) % 1 * 0.82;
      },
    });
  },
  tree(r: Rng) {
    const b = new Bd(r);
    const lines: Array<{ P: Vec[]; d: number; len?: number }> = [];
    const curl = [0.14, 0.62, 0.95, 1.4];
    function br(p: Vec, ang: number, len: number, d: number, dir: number) {
      const P: Vec[] = [p];
      let a = ang;
      let x = p[0];
      let y = p[1];
      let z = p[2];
      const st = 14;
      for (let s = 1; s <= st; s += 1) {
        const u = s / st;
        a += dir * (0.04 + u * u * 0.5) * curl[d];
        x += Math.cos(a) * (len / st);
        y += Math.sin(a) * (len / st);
        z += (r() - 0.5) * 0.03;
        P.push([x, y, z]);
      }
      lines.push({ P, d });
      if (d < 3) {
        const kids = d === 0 ? 3 : 2;
        for (let k = 0; k < kids; k += 1) {
          const at = P[Math.floor(st * (0.42 + (0.45 * k) / kids))];
          br(at, a + (k % 2 ? 0.75 : -0.75) * (0.6 + r() * 0.4), len * 0.62, d + 1, k % 2 ? 1 : -1);
        }
      }
    }
    br([0, -1, 0], Math.PI / 2, 1.15, 0, 1);
    lines.push({ P: lines[0].P.map((p) => [p[0] + 0.05, p[1], p[2]] as Vec), d: 0 });
    let tot = 0;
    lines.forEach((l) => {
      let s = 0;
      for (let i = 1; i < l.P.length; i += 1) s += dist(l.P[i - 1], l.P[i]);
      l.len = s;
      tot += s;
    });
    lines.forEach((l) => b.poly(l.P, Math.max(4, Math.round(((l.len ?? 0) / tot) * 400))));
    [-1.2, 0.6, 2.4].forEach((a) => {
      const P: Vec[] = [[0.02, -1, 0]];
      let x = 0.02;
      let y = -1;
      let an = a;
      for (let s = 0; s < 8; s += 1) {
        an += 0.12;
        x += Math.cos(an) * 0.04;
        y += Math.sin(an) * 0.02 - 0.002;
        P.push([x, y, (r() - 0.5) * 0.04]);
      }
      b.poly(P, 8);
    });
    b.poly([[-0.08, -1, -0.06], [-0.08, -0.75, -0.06], [0.11, -0.75, -0.06], [0.11, -1, -0.06]], 36, 0, true).cluster([0.07, -0.88, -0.07], 7, 0.018, RED);
    return b.finish({ fit: 1.02, face: 0.1, tilt: 0.05 });
  },
};

export function pickKind(key: string, index: number): RealmKind {
  const hashed = hashStr(key || String(index));
  return REALM_KINDS[(hashed + index) % REALM_KINDS.length];
}

export function makePair(key: string, index: number) {
  const kind = pickKind(key, index);
  const r = mulberry32(1000 + index * 97 + hashStr(key));
  return { kind, idle: IDLE[kind.idle](r), form: FORM[kind.form](r), rng: r };
}
