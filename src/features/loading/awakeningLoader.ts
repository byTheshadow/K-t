/** 对齐 视觉参考/awakening-loader-v3.html */

const STAR = new Path2D('M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z');
const PAPER = '236,235,230';
const COB = '138,163,255';
const BK: Array<[string, number]> = [
  ['236,235,230', 0.32],
  [COB, 0.9],
  ['172,188,255', 0.92],
  ['205,212,250', 0.94],
  ['224,226,240', 0.95],
  [PAPER, 0.96],
];
const B = 6.8;
const END = 8.2;
/** 时间轴按参考写，播放加快一截（约 5.7s 播完）。 */
const PLAY_RATE = 1.45;

type Dot = { hx: number; hy: number; d: number; x0: number; y0: number; ra: number; sp: number; ph: number; rank: number; ux: number; uy: number; r0: number };
type Dust = { x: number; y: number; sp: number; ph: number; s: number };

function cl(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function st(t: number, a: number, b: number) {
  return cl((t - a) / (b - a));
}
function lp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}
function eo(x: number) {
  return 1 - Math.pow(1 - x, 3);
}
function hs(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function rgba(c: string, a: number) {
  return `rgba(${c},${cl(a).toFixed(3)})`;
}
function FONT(s: number) {
  return `900 ${s}px "Noto Serif SC","Songti SC","Source Han Serif SC",serif`;
}

export function mountAwakening(
  root: HTMLElement,
  options: {
    reduced: boolean;
    onStatus?: (text: string) => void;
    canSkip?: () => boolean;
    onSkip?: () => void;
    onFinished?: () => void;
  },
) {
  const cv = root.querySelector<HTMLCanvasElement>('#aw-cv');
  const gh = root.querySelector<HTMLCanvasElement>('#aw-gh');
  const so = root.querySelector<HTMLCanvasElement>('#aw-so');
  const bloom = root.querySelector<HTMLElement>('#aw-bloom');
  const g1 = root.querySelector<HTMLElement>('#aw-g1');
  const g2 = root.querySelector<HTMLElement>('#aw-g2');
  const flash = root.querySelector<HTMLElement>('#aw-flash');
  const pn = root.querySelector<HTMLElement>('#aw-pn');
  const stt = root.querySelector<HTMLElement>('#aw-stt');
  const lines = [...root.querySelectorAll<HTMLElement>('.aw-pms p')];
  const g = cv?.getContext('2d');
  if (!cv || !gh || !so || !bloom || !g1 || !g2 || !flash || !pn || !stt || !g) {
    return { destroy() {} };
  }
  const canvas = cv;
  const glyphStroke = gh;
  const glyphFill = so;
  const ink = g;
  const bloomEl = bloom;
  const glowA = g1;
  const glowB = g2;
  const flashEl = flash;
  const percentEl = pn;
  const statusEl = stt;

  const reduced = options.reduced;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let cx = 0;
  let cy = 0;
  let fs = 80;
  let lay: Array<{ c: string; x: number; y: number }> = [];
  let P: Dot[] = [];
  let D: Dust[] = [];
  let ready = false;
  let T0 = 0;
  let last = 0;
  let done = false;
  let mx = 0;
  let my = 0;
  let tmx = 0;
  let tmy = 0;
  let lastP = -1;
  let lastPh = -1;
  let hbP = 0;
  let raf = 0;
  let rz = 0;

  function layout() {
    cx = width / 2;
    cy = height * 0.5;
    const vert = width / height < 0.8;
    fs = vert ? Math.min(width * 0.6, height * 0.27) : Math.min(width * 0.36, height * 0.5);
    const gap = fs * 0.98;
    lay = vert
      ? [
          { c: '唤', x: cx, y: cy - gap * 0.52 },
          { c: '醒', x: cx, y: cy + gap * 0.52 },
        ]
      : [
          { c: '唤', x: cx - gap * 0.5, y: cy },
          { c: '醒', x: cx + gap * 0.5, y: cy },
        ];
  }

  function paint(canvas: HTMLCanvasElement, mode: 'fill' | 'stroke') {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const x = canvas.getContext('2d');
    if (!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    try {
      x.filter = 'url(#aw-rough)';
    } catch {
      /* some browsers reject SVG filter on 2d */
    }
    x.font = FONT(fs);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (mode === 'fill') {
      x.fillStyle = '#ecebe6';
      lay.forEach((l) => x.fillText(l.c, l.x, l.y));
    } else {
      x.strokeStyle = 'rgba(236,235,230,.9)';
      x.lineWidth = 1.3;
      lay.forEach((l) => x.strokeText(l.c, l.x, l.y));
    }
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = root.clientWidth;
    height = root.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    layout();
    paint(glyphStroke, 'stroke');
    paint(glyphFill, 'fill');
    const t = document.createElement('canvas');
    t.width = width;
    t.height = height;
    const x = t.getContext('2d');
    if (!x) return;
    x.font = FONT(fs);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    lay.forEach((l) => x.fillText(l.c, l.x, l.y));
    const data = x.getImageData(0, 0, width, height).data;
    const step = Math.max(4, Math.round(fs / 70));
    const rs = step * 0.866;
    P = [];
    let row = 0;
    let maxd = 1;
    for (let y = rs / 2; y < height; y += rs, row++) {
      for (let px = (row % 2) * (step / 2); px < width; px += step) {
        if (data[((y | 0) * width + (px | 0)) * 4 + 3] > 140) {
          const d = Math.hypot(px - cx, y - cy);
          maxd = Math.max(maxd, d);
          P.push({ hx: px, hy: y, d, x0: 0, y0: 0, ra: 0, sp: 0, ph: 0, rank: 0, ux: 0, uy: 0, r0: 0 });
        }
      }
    }
    P.forEach((p, i) => {
      p.x0 = hs(i) * width;
      p.y0 = hs(i + 7) * height;
      p.ra = 6 + 22 * hs(i + 13);
      p.sp = 0.15 + 0.35 * hs(i + 21);
      p.ph = hs(i + 31) * 6.283;
      p.rank = (0.5 * hs(i + 41) + 0.5 * (p.d / maxd)) * 0.88;
      const l = Math.hypot(p.hx - cx, p.hy - cy) || 1;
      p.ux = (p.hx - cx) / l;
      p.uy = (p.hy - cy) / l;
      p.r0 = step * 0.3;
    });
    D = Array.from({ length: 150 }, (_, i) => ({
      x: hs(i + 60) * width,
      y: hs(i + 80) * height,
      sp: 0.05 + 0.25 * hs(i + 99),
      ph: hs(i + 120) * 6.283,
      s: 0.8 + 1.8 * hs(i + 140),
    }));
    if (!ready) {
      ready = true;
      reset(performance.now());
    }
  }

  function reset(ts: number) {
    T0 = ts;
    done = false;
    lastP = -1;
    lastPh = -1;
    hbP = 0;
  }

  function hair(x1: number, y1: number, x2: number, y2: number, a: number) {
    const gr = ink.createLinearGradient(x1, y1, x2, y2);
    gr.addColorStop(0, rgba(PAPER, 0));
    gr.addColorStop(0.5, rgba(PAPER, a));
    gr.addColorStop(1, rgba(PAPER, 0));
    ink.strokeStyle = gr;
    ink.lineWidth = 1;
    ink.beginPath();
    ink.moveTo(x1, y1);
    ink.lineTo(x2, y2);
    ink.stroke();
  }

  function frame(ts: number) {
    raf = requestAnimationFrame(frame);
    if (!ready) return;
    const dt = Math.min(0.05, (ts - last) / 1000 || 0) * (reduced ? 0.15 : 1);
    last = ts;
    const t = reduced ? END + 1 : ((ts - T0) / 1000) * PLAY_RATE;
    mx = lp(mx, tmx, 0.05);
    my = lp(my, tmy, 0.05);
    const p = reduced ? 1 : cl((t - 0.5) / (B - 0.5));
    const pf = (1 - Math.cos(Math.PI * p)) / 2;
    const q = t - B;
    const bd = q > 0 ? Math.exp(-q * 1.3) : 0;
    const awake = eo(st(t, B, B + 1.6));
    const solid = eo(st(t, B + 0.15, B + 1.5));
    hbP += dt * (2.2 + 4 * pf);
    const hb = Math.pow(Math.max(0, Math.sin(hbP)), 10);

    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.fillStyle = '#07070b';
    ink.fillRect(0, 0, width, height);

    const Lh = eo(st(t, 1.8, 4.2));
    const la = 0.5 + 0.4 * bd + 0.1 * awake;
    if (Lh > 0) {
      hair(cx - Lh * width * 0.62, cy, cx + Lh * width * 0.62, cy, la);
      hair(cx, cy - Lh * height * 0.62, cx, cy + Lh * height * 0.62, la);
    }
    const fa = 0.45 * eo(st(t, 2.6, 4.8));
    if (fa > 0) {
      ink.strokeStyle = rgba(PAPER, fa);
      ink.lineWidth = 1;
      const ox = mx * 12;
      const oy = my * 8;
      ink.strokeRect(cx - fs * 1.15 + ox, cy - fs * 0.62 + oy, fs * 1.3, fs);
      ink.strokeRect(cx - fs * 0.15 + ox * 1.6, cy - fs * 0.38 + oy * 1.6, fs * 1.4, fs * 0.85);
    }

    const da = eo(st(t, 0.2, 1.8));
    ink.fillStyle = rgba(PAPER, 1);
    for (const d of D) {
      ink.globalAlpha = da * (0.12 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.8 + d.ph)));
      ink.fillRect(d.x + Math.cos(t * d.sp + d.ph) * 20, d.y + Math.sin(t * d.sp * 1.2 + d.ph) * 20, d.s, d.s);
    }

    const ps = BK.map(() => new Path2D());
    const pulse = q > 0 ? 55 * Math.exp(-q * 3) : 0;
    const da2 = eo(st(t, 0.3, 2.2)) * (1 - 0.93 * solid);
    for (const o of P) {
      const a = eo(cl((pf - o.rank) / 0.12));
      const dx = o.x0 + Math.cos(t * o.sp + o.ph) * o.ra;
      const dy = o.y0 + Math.sin(t * o.sp * 1.3 + o.ph) * o.ra;
      const sw = Math.sin(Math.PI * a) * 0.22;
      let x = dx + (o.hx - dx) * a - (o.hy - dy) * sw;
      let y = dy + (o.hy - dy) * a + (o.hx - dx) * sw;
      x += o.ux * pulse;
      y += o.uy * pulse;
      const b = a < 0.001 ? 0 : 1 + Math.min(4, Math.floor(a * 4.999));
      const s = o.r0 * (0.8 + 0.5 * a) * (1 + 0.5 * awake);
      ps[b].moveTo(x + s, y);
      ps[b].arc(x, y, s, 0, 6.283);
    }
    BK.forEach((k, i) => {
      ink.globalAlpha = da2 * k[1];
      ink.fillStyle = rgba(k[0], 1);
      ink.fill(ps[i]);
    });
    ink.globalAlpha = 1;

    if (q > 0) {
      for (const dl of [0, 0.2]) {
        const r = Math.max(0, q - dl);
        if (r > 0) {
          ink.strokeStyle = rgba(PAPER, 0.6 * Math.exp(-r * 1.5));
          ink.lineWidth = 1;
          ink.beginPath();
          ink.arc(cx, cy, r * Math.max(width, height) * 0.7 + 20, 0, 6.283);
          ink.stroke();
        }
      }
    }

    const base = t < 0.9 ? 0 : 14 * eo(st(t, 0.9, 1.8)) + 46 * Math.pow(pf, 1.5);
    const s = (base * (1 + 0.35 * hb) + (q > 0 ? 210 * Math.exp(-q * 2.2) : 0)) * (1 + 0.04 * Math.sin(t * 2)) + (q > 0 ? 16 * awake : 0);
    if (s > 0.5) {
      ink.save();
      ink.translate(cx - s / 2, cy - s / 2);
      ink.scale(s / 100, s / 100);
      ink.shadowColor = '#2a4bff';
      ink.shadowBlur = 28 * dpr;
      ink.fillStyle = '#fff';
      ink.globalAlpha = t < 1 ? 0 : 0.55 + 0.45 * Math.max(hb, pf);
      ink.fill(STAR);
      ink.restore();
      ink.globalAlpha = 1;
    }

    const bl = Math.min(1, 0.06 + 0.3 * Math.pow(pf, 2) + 0.07 * hb + 0.5 * bd + 0.26 * awake);
    bloomEl.style.opacity = String((t < 0.6 ? 0 : bl) * (0.92 + 0.08 * Math.sin(t * 1.3)));
    bloomEl.style.scale = (0.5 + 0.5 * bl + (q > 0 ? 0.35 * bd : 0)).toFixed(3);
    glowA.style.opacity = String(0.08 + 0.2 * pf + 0.3 * awake);
    glowB.style.opacity = String(0.06 + 0.14 * pf + 0.26 * awake);
    glowA.style.translate = `${(mx * 80 + Math.sin(t * 0.2) * 40).toFixed(0)}px ${(my * 40 + Math.cos(t * 0.17) * 30).toFixed(0)}px`;
    glowB.style.translate = `${(-mx * 50 + Math.cos(t * 0.15) * 40).toFixed(0)}px ${(Math.sin(t * 0.2) * 30).toFixed(0)}px`;
    glyphStroke.style.opacity = String((0.14 + 0.36 * pf) * (1 - 0.5 * solid));
    glyphFill.style.opacity = String(solid);
    flashEl.style.opacity = String(t < B - 0.2 ? 0 : t < B ? 0.36 * Math.pow(st(t, B - 0.2, B), 2) : 0.36 * Math.exp(-q * 2.6));

    const pct = Math.floor(pf * 100 + (p >= 1 ? 0.5 : 0));
    if (pct !== lastP) {
      lastP = pct;
      percentEl.textContent = `${String(pct).padStart(3, '0')} / 100`;
    }
    const ph = t < 2.2 ? 0 : t < B ? 1 : 2;
    if (ph !== lastPh) {
      lastPh = ph;
      lines.forEach((el, i) => el.classList.toggle('on', i === ph));
      const label = ['Dormant', 'Gathering', 'Awake'][ph] ?? 'Dormant';
      statusEl.textContent = label;
      options.onStatus?.(label);
    }
    if (!done && t >= END) {
      done = true;
      options.onFinished?.();
    }
  }

  function onMove(event: PointerEvent) {
    tmx = (event.clientX / innerWidth - 0.5) * 2;
    tmy = (event.clientY / innerHeight - 0.5) * 2;
  }
  function onClick(event: MouseEvent) {
    if (!options.canSkip?.()) return;
    event.preventDefault();
    event.stopPropagation();
    options.onSkip?.();
  }
  function onResize() {
    window.clearTimeout(rz);
    rz = window.setTimeout(build, 150);
  }

  function start() {
    build();
    raf = requestAnimationFrame(frame);
  }

  root.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('click', onClick);
  window.addEventListener('resize', onResize);
  if (document.fonts?.load) {
    void Promise.race([document.fonts.load('900 100px "Noto Serif SC"', '唤醒'), new Promise((resolve) => setTimeout(resolve, 2000))]).then(start);
  } else start();

  return {
    destroy() {
      cancelAnimationFrame(raf);
      window.clearTimeout(rz);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
    },
  };
}
