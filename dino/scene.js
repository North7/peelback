// 恐龍住的地方：照化石地層裡找到的植物做。地獄溪（開花的樹、針葉樹、蕨）、莫里遜（蕨、木賊、蘇鐵、樹蕨、南洋杉、銀杏）、德加多克他（沙丘和矮灌木）。
// 那時候還沒有草原，所以地上都是泥土、落葉和蕨，不畫草。單位是場景單位，u＝一公尺有幾個單位。
import * as THREE from 'three';
import {offload} from '../kit/work.js';
import {rockGeo, rocky, stones} from '../penguin/scene.js';

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

export const LANDS = {
  creek: {top: '#5f97c6', hor: '#dfe6df', a: '#8d7a5c', b: '#6d6247', seaN: '#7c9a86', seaF: '#5d8290', shore: 34, peb: 0.06, grain: 0.14, rip: 0.05, far: '#5f7a55', hill: 0.05, block: 0, cloud: 0.7, wood: 1, leaf: 1},
  morrison: {top: '#5795cc', hor: '#ecdfc9', a: '#a98663', b: '#86704f', seaN: '#8fa28c', seaF: '#62838a', shore: 40, peb: 0.12, grain: 0.15, rip: 0.1, far: '#6f7f58', hill: 0.075, block: 0, cloud: 0.5, wood: 0.8, leaf: 0.65},
  dune: {top: '#5b97cf', hor: '#f0dfc2', a: '#dcb27c', b: '#c79660', seaN: '#c79660', seaF: '#c79660', shore: 999, peb: 0.05, grain: 0.18, rip: 1, far: '#cf9f6c', hill: 0.085, block: 0, cloud: 0.3, wood: 0, leaf: 0},
};
export const PRINT = {creek: '#4a3b29', morrison: '#64492f', dune: '#9a6c3f'};

// ---------- 植物：全部是一片一片的小三角形，顏色寫在頂點上 ----------
export class Leafy {
  constructor(seed) { this.p = []; this.n = []; this.c = []; this.i = []; this.u = []; this.rnd = rng(seed); }
  v(x, y, z, nx, ny, nz, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b); this.u.push(0, 0, 0); return this.p.length / 3 - 1; }
  tint(a, b) { return C.set(a).lerp(new THREE.Color(b), this.rnd()).multiplyScalar(0.82 + 0.36 * this.rnd()).clone(); }
  /** 樹幹：路徑一圈一圈接起來 */
  tube(path, r, c0, c1, sides = 9, rough = 1) {
    const base = this.p.length / 3, a = new THREE.Color(c0), b = new THREE.Color(c1);
    path.forEach((q, i) => {
      const d = new THREE.Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize(), s = new THREE.Vector3(1, 0, 0.01).cross(d).normalize(), t = new THREE.Vector3().crossVectors(d, s);
      for (let k = 0; k < sides; k++) {
        const w = (k / sides) * 6.2832, nx = s.x * Math.cos(w) + t.x * Math.sin(w), ny = s.y * Math.cos(w) + t.y * Math.sin(w), nz = s.z * Math.cos(w) + t.z * Math.sin(w), rr = r[i] * (1 + rough * (0.16 * this.rnd() - 0.08));
        this.v(q.x + nx * rr, q.y + ny * rr, q.z + nz * rr, nx, ny, nz, C.copy(a).lerp(b, this.rnd() * 0.7 + 0.3 * (i / path.length)).clone());
      }
      if (i) for (let k = 0; k < sides; k++) { const o = base + (i - 1) * sides, k2 = (k + 1) % sides; this.i.push(o + k, o + sides + k, o + k2, o + k2, o + sides + k, o + sides + k2); }
    });
  }
  /** 一片葉子：從 o 往 d 長 l、寬 w */
  leaf(o, d, l, w, c, up = UP, bend = 0.12) {
    const s = new THREE.Vector3().crossVectors(d, up);
    if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
    s.normalize();
    const n = new THREE.Vector3().crossVectors(s, d).normalize();
    if (n.y < 0) n.negate();
    n.lerp(UP, 0.45).normalize();
    const a = this.v(o.x, o.y, o.z, n.x, n.y, n.z, C.copy(c).multiplyScalar(0.7).clone()), m = 0.45, q = (k, sd, dr) => [o.x + d.x * l * k + s.x * w * sd, o.y + d.y * l * k + s.y * w * sd - dr * l, o.z + d.z * l * k + s.z * w * sd];
    const b = this.v(...q(m, 0.5, 0), n.x, n.y, n.z, c), e = this.v(...q(m, -0.5, 0), n.x, n.y, n.z, c), t = this.v(...q(1, 0, bend), n.x, n.y, n.z, C.copy(c).multiplyScalar(1.14).clone());
    this.i.push(a, b, e, b, t, e);
  }
  /** 一小枝：一張卡片，葉子的形狀在著色器裡畫。type 1 闊葉、2 針葉、3 銀杏那種扇形 */
  card(o, d, l, w, c, type, up = UP) {
    const s = new THREE.Vector3().crossVectors(d, up);
    if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
    s.normalize();
    const n = new THREE.Vector3().crossVectors(s, d).normalize();
    if (n.y < 0) n.negate();
    n.lerp(up, 0.6).normalize();
    const r = this.rnd(), b = this.p.length / 3;
    for (const [a, k] of [[-0.5, 0], [0.5, 0], [-0.5, 0.55], [0.5, 0.55], [-0.5, 1], [0.5, 1]]) {
      this.v(o.x + s.x * w * a + d.x * l * k, o.y + s.y * w * a + d.y * l * k - 0.16 * l * k * k, o.z + s.z * w * a + d.z * l * k, n.x, n.y, n.z, C.copy(c).multiplyScalar(0.78 + 0.34 * k).clone());
      this.u.splice(-3, 3, a, k, type + r * 0.9);
    }
    this.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4);
  }
  /** 一支蕨葉：中間一條梗，兩邊小葉片越往外越短 */
  frond(o, az, el, l, w, n, c0, c1, droop = 1) {
    const h = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), sd = new THREE.Vector3(-h.z, 0, h.x), q = o.clone(), d = new THREE.Vector3(), c = this.tint(c0, c1);
    let e = el;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), st = l / n;
      d.copy(h).multiplyScalar(Math.cos(e)).addScaledVector(UP, Math.sin(e));
      const q2 = q.clone().addScaledVector(d, st), len = w * Math.sin(Math.PI * (0.10 + 0.86 * k) ** 0.8) * (0.85 + 0.3 * this.rnd()) + 0.02 * w;
      const nn = new THREE.Vector3().crossVectors(sd, d).normalize();
      if (nn.y < 0) nn.negate();
      for (const s of [1, -1]) { const g = sd.clone().multiplyScalar(s).addScaledVector(d, 0.45).addScaledVector(UP, -0.12).normalize(); this.leaf(q, g, len, st * 1.25, C.copy(c).multiplyScalar(0.86 + 0.28 * this.rnd()).clone(), nn, 0.08); }
      q.copy(q2);
      e -= (droop * (0.5 + 1.2 * k)) / n;
    }
    return q;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aL', new THREE.Float32BufferAttribute(this.u, 3));
    g.setIndex(this.i);
    return g;
  }
}
export const at = (x, y, z) => new THREE.Vector3(x, y, z);
// 每種植物都做成大約 1 公尺高（或寬），擺的時候再放大
export const PLANTS = {
  fern(s) { const L = new Leafy(s), n = 11; for (let i = 0; i < n; i++) L.frond(at(0, 0.02, 0), (i / n) * 6.28 + L.rnd() * 0.5, 1.05 + 0.3 * L.rnd(), 1.0 + 0.25 * L.rnd(), 0.24, 13, '#3f6326', '#718c3b', 1.7); return L.geo(); },
  horsetail(s) {
    const L = new Leafy(s);
    for (let i = 0; i < 12; i++) {
      const x = (L.rnd() - 0.5) * 0.5, z = (L.rnd() - 0.5) * 0.5, h = 0.6 + 0.5 * L.rnd(), lx = (L.rnd() - 0.5) * 0.16, lz = (L.rnd() - 0.5) * 0.16;
      L.tube([0, 0.33, 0.66, 1].map((k) => at(x + lx * k, h * k, z + lz * k)), [0.018, 0.016, 0.013, 0.004], '#5c7f3a', '#87a558', 5);
      for (let j = 1; j < 7; j++) for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28 + j, kk = j / 7.5; L.leaf(at(x + lx * kk, h * kk, z + lz * kk), at(Math.cos(a) * 0.8, 0.62, Math.sin(a) * 0.8).normalize(), 0.15 * (1.15 - kk), 0.014, L.tint('#5f8538', '#8fae5a')); }
    }
    return L.geo();
  },
  cycad(s) {
    const L = new Leafy(s), path = [0, 0.12, 0.26, 0.40, 0.48].map((y) => at(0, y, 0));
    L.tube(path, [0.17, 0.20, 0.19, 0.17, 0.06], '#5d4630', '#86694a', 10);
    for (let i = 0; i < 130; i++) { const a = i * 2.4, y = 0.03 + (i / 130) * 0.4; L.leaf(at(Math.cos(a) * 0.17, y, Math.sin(a) * 0.17), at(Math.cos(a), 0.7, Math.sin(a)).normalize(), 0.07, 0.05, L.tint('#5b452f', '#8c6d4b')); }
    for (let i = 0; i < 24; i++) L.frond(at(0, 0.46, 0), i * 2.4, 0.25 + (i / 24) * 1.0, 0.85 + 0.2 * L.rnd(), 0.17, 16, '#3a5a2e', '#637f42', 0.95);
    return L.geo();
  },
  treefern(s) {
    const L = new Leafy(s), top = at(0.05, 0.72, 0.03);
    L.tube([at(0, 0, 0), at(0.02, 0.2, 0.01), at(0.01, 0.45, 0.02), top], [0.055, 0.038, 0.034, 0.045], '#4e3b29', '#7a6046', 8);
    for (let i = 0; i < 16; i++) L.frond(top, i * 2.4, 0.15 + (i / 16) * 1.05, 0.50 + 0.1 * L.rnd(), 0.12, 15, '#375c29', '#688539', 1.35);
    return L.geo();
  },
  /** 針葉樹：一層一層往外伸的枝，越上面越短 */
  conifer(s, {bare = 0.18, wide = 0.20, c0 = '#33532f', c1 = '#5c7a42', layers = 30, per = 9} = {}) {
    const L = new Leafy(s);
    L.tube([0, 0.25, 0.5, 0.75, 1].map((k) => at(0.012 * Math.sin(k * 5), k * 0.97, 0.010 * Math.cos(k * 4))), [0.026, 0.019, 0.014, 0.008, 0.002], '#4f3c2b', '#7d644b', 8);
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1), y = bare + (0.985 - bare) * k, r = wide * (1 - k) ** 0.75 * (0.75 + 0.4 * L.rnd()) + 0.012;
      for (let j = 0; j < per; j++) {
        const a = (j / per) * 6.28 + i * 1.3 + L.rnd() * 0.5, d = at(Math.cos(a), 0.28 - 0.42 * (1 - k), Math.sin(a)).normalize(), rr = r * (0.7 + 0.45 * L.rnd());
        L.card(at(0, y, 0), d, rr, rr * 0.62, L.tint(c0, c1), 2);
        L.card(at(0, y - 0.004, 0).addScaledVector(d, rr * 0.3), d.clone().add(at(0, -0.35, 0)).normalize(), rr * 0.72, rr * 0.5, L.tint(c0, c1).multiplyScalar(0.8), 2);
      }
    }
    return L.geo();
  },
  /** 南洋杉那一類：光光的長樹幹，頂上像一把傘 */
  umbrella(s) {
    const L = new Leafy(s);
    L.tube([0, 0.3, 0.6, 0.9].map((k) => at(0.02 * Math.sin(k * 4), k, 0.015 * Math.sin(k * 3 + 1))), [0.030, 0.021, 0.017, 0.008], '#594331', '#8a6e52', 8);
    for (let i = 0; i < 46; i++) {
      const k = i / 46, a = i * 2.4, y = 0.62 + 0.30 * k, l = (0.26 - 0.13 * k) * (0.8 + 0.4 * L.rnd()), d = at(Math.cos(a), 0.12 + 0.5 * k, Math.sin(a)).normalize(), e = at(0, y, 0).addScaledVector(d, l);
      L.tube([at(0, y, 0), at(0, y - 0.01, 0).addScaledVector(d, l * 0.5), e], [0.006, 0.005, 0.003], '#5d4835', '#7c6248', 4);
      for (let q = 0; q < 13; q++) { const w = L.rnd() * 6.28, up = L.rnd(), g = at(Math.cos(w), up * 1.2 - 0.1, Math.sin(w)).normalize(); L.card(at(0, y, 0).addScaledVector(d, l * (0.40 + 0.6 * L.rnd())), g, 0.085, 0.058, L.tint('#2f4a2a', '#5b7440'), 2); }
    }
    return L.geo();
  },
  /** 有葉子的樹：一團一團的葉子 */
  tree(s, {c0 = '#48702f', c1 = '#86a347', low = 0.34, n = 1150, flower = null, type = 1} = {}) {
    const L = new Leafy(s), blobs = [];
    L.tube([at(0, 0, 0), at(0.015, 0.2, 0.01), at(-0.01, 0.42, 0.02), at(0.02, 0.66, 0)], [0.036, 0.026, 0.021, 0.010], '#5a4735', '#8d765b', 9);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, k = i / 10, r = 0.27 * Math.sin(Math.PI * (0.22 + 0.7 * k)), o = at(Math.cos(a) * r, low + 0.13 + (0.85 - low) * k, Math.sin(a) * r);
      blobs.push([o, 0.13 + 0.07 * L.rnd()]);
      L.tube([at(0, low + 0.3 * k, 0), at(o.x * 0.5, (low + 0.3 * k + o.y) / 2 - 0.02, o.z * 0.5), o], [0.012, 0.008, 0.003], '#5a4735', '#84694e', 5);
    }
    for (let i = 0; i < n; i++) {
      const [o, r] = blobs[i % blobs.length], d = at(L.rnd() * 2 - 1, L.rnd() * 2 - 0.8, L.rnd() * 2 - 1).normalize(), q = o.clone().addScaledVector(d, r * (0.55 + 0.5 * L.rnd())), g = d.clone().add(at(L.rnd() - 0.5, -0.35, L.rnd() - 0.5)).normalize(), l = 0.095 + 0.05 * L.rnd();
      const c = L.tint(c0, c1).multiplyScalar(0.62 + 0.5 * Math.max(0, d.y * 0.5 + 0.5));
      flower && i % 30 === 0 ? [0, 1, 2, 3, 4].forEach((f) => L.leaf(q, at(Math.cos(f * 1.26), 0.75, Math.sin(f * 1.26)).normalize(), 0.03, 0.022, L.tint(...flower))) : L.card(q, g, l, l * 0.78, c, type, d);
    }
    return L.geo();
  },
  shrub(s, {c0 = '#4c7430', c1 = '#87a64c', flower = null, n = 420, lw = 0.55, l = 0.2, sparse = 0, type = 1} = {}) {
    const L = new Leafy(s);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.16 + 0.26 * L.rnd(); L.tube([at(0, 0, 0), at(Math.cos(a) * r * 0.4, 0.3, Math.sin(a) * r * 0.4), at(Math.cos(a) * r, 0.6 + 0.3 * L.rnd(), Math.sin(a) * r)], [0.016, 0.010, 0.003], '#6b553d', '#978062', 4); }
    for (let i = 0; i < n; i++) {
      const a = L.rnd() * 6.28, y = L.rnd(), r = 0.46 * Math.sqrt(L.rnd()) * Math.sin(Math.PI * (0.16 + 0.72 * y)) * (1 + sparse * 0.3 * L.rnd()), q = at(Math.cos(a) * r, 0.08 + y * 0.9, Math.sin(a) * r), d = at(Math.cos(a) + L.rnd() - 0.5, 0.35 + 0.6 * L.rnd(), Math.sin(a) + L.rnd() - 0.5).normalize();
      const c = L.tint(c0, c1).multiplyScalar(0.55 + 0.55 * (r / 0.46) * 0.6 + 0.3 * y);
      flower && i % 26 === 0 ? [0, 1, 2, 3, 4, 5].forEach((f) => L.leaf(q, at(Math.cos(f * 1.05), 0.8, Math.sin(f * 1.05)).normalize(), 0.06, 0.036, L.tint(...flower))) : sparse ? L.leaf(q, d, l * (0.7 + 0.6 * L.rnd()), l * lw, c) : L.card(q, d, l * (0.7 + 0.6 * L.rnd()), l * 0.8, c, type);
    }
    return L.geo();
  },
  log(s) {
    const L = new Leafy(s), n = 12;
    L.tube(Array.from({length: n}, (_, i) => at(i / (n - 1) - 0.5, 0.066 + 0.006 * Math.sin(i * 0.5), 0.022 * Math.sin(i * 0.45))), Array.from({length: n}, (_, i) => 0.078 - 0.0022 * i), '#4f3e2d', '#7a6349', 16, 0.22);
    for (let i = 0; i < 60; i++) L.leaf(at(L.rnd() - 0.5, 0.13 + 0.02 * L.rnd(), (L.rnd() - 0.5) * 0.10), at(L.rnd() - 0.5, 0.8, L.rnd() - 0.5).normalize(), 0.05, 0.03, L.tint('#4f6b2c', '#7c9440'));
    return L.geo();
  },
};

// 每個地方有哪些植物：[種類, 幾棵, 最近, 最遠, 幾公尺高（小～大）, 前面也可以有嗎, 選項]
export const GROW = {
  creek: [['fern', 90, 1.7, 15, [0.45, 1.0], true], ['shrub', 26, 4.2, 18, [1.2, 2.6], false, {c0: '#3d5727', c1: '#6f8a3e', flower: ['#f6ead2', '#fffaf0']}], ['shrub', 26, 4.4, 20, [1.0, 2.4], false, {c0: '#34532b', c1: '#5d7d3d', l: 0.26}], ['tree', 14, 9.5, 30, [9, 15], false, {c0: '#3a5426', c1: '#6d873c', flower: ['#f3e3c8', '#ffffff']}], ['tree', 14, 11, 34, [10, 17], false, {c0: '#32502a', c1: '#5a7736'}], ['conifer', 12, 13, 38, [16, 26], false, {wide: 0.16, c0: '#34522c', c1: '#647d42'}], ['treefern', 6, 7, 18, [3, 5], false], ['log', 5, 4, 14, [5, 8], false]],
  morrison: [['fern', 100, 1.7, 15, [0.45, 1.1], true], ['horsetail', 44, 2.6, 14, [0.7, 1.5], true], ['cycad', 24, 3.6, 17, [1.3, 2.4], false], ['treefern', 15, 6, 22, [3.5, 6.5], false], ['umbrella', 18, 9.5, 36, [16, 28], false], ['conifer', 12, 12, 38, [15, 26], false, {wide: 0.14, bare: 0.3, c0: '#2c4729', c1: '#526b3c'}], ['tree', 9, 10, 30, [9, 15], false, {c0: '#76883a', c1: '#b3a548', type: 3}], ['log', 4, 4, 14, [5, 9], false]],
  dune: [['shrub', 26, 3.4, 26, [0.25, 0.6], false, {c0: '#7d8a58', c1: '#aab07c', n: 260, lw: 0.22, l: 0.16, sparse: 1}], ['shrub', 18, 4.5, 30, [0.3, 0.7], false, {c0: '#94884f', c1: '#bfae78', n: 170, lw: 0.2, l: 0.2, sparse: 1}], ['horsetail', 14, 4, 20, [0.18, 0.4], false]],
};
// 石頭的顏色；沒寫的照 morrison
export const STONES = {dune: ['#c98d58', '#b77f50', '#d6a672'], creek: ['#7e776a', '#94897a', '#6b665c'], morrison: ['#a08970', '#8b7560', '#b39c82']};
const SPAN = 84;
const wrapX = (x) => ((((x + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;
const ss = THREE.MathUtils.smoothstep;
/** 葉子圖：闊葉、針葉、銀杏各四種。只在第一次用到時畫一次；存的是「離葉子邊緣多遠」，放大縮小邊緣都是利的 */
let leafTex = null;
function leafBytes() { // 只算數字：可以搬到背後去算
  const N = 160, W = N * 4, H = N * 3, D = new Uint8Array(W * H * 4), h1 = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); }, cl = (v) => Math.min(1, Math.max(0, v));
  const ell = (x, y, cx, cy, a, l, w) => { x -= cx; y -= cy; const X = x * Math.cos(a) + y * Math.sin(a), Y = -x * Math.sin(a) + y * Math.cos(a), k = Y / l; return Math.abs(X) - w * Math.sqrt(Math.max(0, k * (1 - k))) * 2 * (1.25 - 0.5 * k) + Math.max(0, Math.abs(Y - l / 2) - l / 2) * 4; };
  for (let ty = 0; ty < 3; ty++) for (let v = 0; v < 4; v++) {
    const sd = v * 11.3 + 1.7, L = [];
    if (ty === 0) for (let i = 0; i < 8; i++) { const s = i % 2 ? -1 : 1, r = h1(i + sd); L.push(i === 7 ? [0, 0.74, 0, 0.26, 0.085, r] : [0, 0.05 + i * 0.105, -s * (0.75 + 0.4 * r), 0.42 - 0.02 * i, 0.075 + 0.02 * r, r]); }
    if (ty === 2) for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, r = h1(i + sd); L.push([s * 0.10, 0.14 + i * 0.13, -s * (0.5 + 0.5 * r), r]); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N, ax = Math.abs(x);
      let d = ax - 0.010 + Math.max(0, y - 0.8), id = 0;
      if (ty === 0) for (const q of L) { const e = ell(x, y, q[0], q[1], q[2], q[3], q[4]); if (e < d) (d = e), (id = q[5]); }
      else if (ty === 1) {
        const t = cl(y / 0.25), k0 = y * 26 - ax * 13, kf = Math.floor(k0), k = k0 + 0.8 * h1(kf + sd), env = 0.46 * Math.max(0, 1 - y) ** 0.55 * (0.55 + 0.45 * t * t * (3 - 2 * t));
        d = Math.min(Math.max(ax - env * (0.7 + 0.5 * h1(kf * 1.3 + sd)), (Math.abs(k - Math.floor(k) - 0.5) - 0.30) * 0.06), ax - 0.012);
        id = h1(Math.floor(k) + 3);
      } else for (const q of L) { const X = x - q[0], Y = y - q[1], a = Math.atan2(X * Math.cos(q[2]) + Y * Math.sin(q[2]), -X * Math.sin(q[2]) + Y * Math.cos(q[2])), l = Math.hypot(X, Y), e = Math.max(l - 0.23 - 0.02 * Math.sin(a * 9), (Math.abs(a) - 0.95) * l); if (e < d) (d = e), (id = q[3]); }
      const o = ((ty * N + j) * W + v * N + i) * 4;
      D[o] = cl(0.5 - d * (ty === 1 ? 14 : 4)) * 255;
      D[o + 1] = id * 255;
      D[o + 3] = 255;
    }
  }
  return {D, W, H};
}
/** 下載的時候先在背後畫好葉子 */
export const warmLeaves = () => leafTex || offload(leafBytes).then((x) => void leafMap(x));
function leafMap(x) {
  if (leafTex) return leafTex;
  const {D, W, H} = x || leafBytes();
  leafTex = new THREE.DataTexture(D, W, H);
  leafTex.magFilter = THREE.LinearFilter;
  leafTex.minFilter = THREE.LinearMipmapLinearFilter;
  leafTex.generateMipmaps = true;
  leafTex.anisotropy = 4;
  leafTex.needsUpdate = true;
  return leafTex;
}

const uWind = {value: 0}, uDay = {value: 1};
export const setDay = (k) => (uDay.value = k);
const leafM = () => {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.78, side: THREE.DoubleSide});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = uWind;
    sh.uniforms.uDay = uDay;
    sh.uniforms.uLeaf = {value: leafMap()};
    // 風：越高的地方搖得越多，每一棵不同步
    sh.vertexShader = 'uniform float uWind; attribute vec3 aL; varying vec3 vL; varying vec3 vPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vL = aL; vPos = position * vec3(30.0, 6.0, 30.0);
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.0 + instanceMatrix[3].z * 1.7, hh = max(position.y, 0.0);
        transformed.x += hh * hh * 0.030 * sin(uWind * 1.1 + ph) + hh * 0.008 * sin(uWind * 3.1 + position.x * 14.0 + ph);
        transformed.z += hh * hh * 0.022 * sin(uWind * 0.9 + ph * 1.3) + hh * 0.008 * sin(uWind * 2.7 + position.z * 14.0);
      #endif`);
    // 葉子背光的時候會透光
    sh.fragmentShader = `varying vec3 vL, vPos;
      float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
      float bark(vec3 p){ return 0.5 + 0.25 * sin(p.x * 1.7 + 2.0 * sin(p.y * 0.9)) + 0.25 * sin(p.z * 1.9 + 2.0 * sin(p.y * 1.3 + 1.0)); }
      uniform sampler2D uLeaf;
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (vL.z < 0.99) {
          float ridge = bark(vPos * 6.0 + 1.8 * bark(vPos * 2.0));
          diffuseColor.rgb *= (.67 + .66 * bark(vPos)) * (.78 + .44 * ridge);
        }
        else {
          float ty = floor(vL.z), sd = floor(fract(vL.z) * 4.4);
          vec4 lf = texture2D(uLeaf, (vec2(clamp(vL.x + 0.5, 0.012, 0.988), clamp(vL.y, 0.012, 0.988)) + vec2(sd, ty - 1.0)) / vec2(4.0, 3.0));
          float d = 0.5 - lf.r, id = lf.g;
          float aa = fwidth(d) + 1e-4;
          diffuseColor.a = clamp(0.5 - d / aa, 0.0, 1.0);
          if (diffuseColor.a < 0.35) discard;
          diffuseColor.rgb *= 0.74 + 0.52 * id;
        }`)
        .replace('#include <opaque_fragment>', `
          // 遠處樹叢降低對比，讓動物的輪廓和背景分開。
          float haze = smoothstep(5.0, 35.0, vViewPosition.z);
          outgoingLight = mix(outgoingLight, mix(vec3(.011,.019,.029),vec3(.35,.41,.41),uDay), haze*.25);
          #include <opaque_fragment>`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vL.z > 0.99) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.20, 0.24, 0.06) * directLit;`)
        .replace('void main() {', 'uniform float uDay; void main() { float directLit = uDay;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'dinoleaf';
  return m;
};
let leafMat = null;

/** 一個地方：植物、石頭。kind 不同，u（公尺換成單位）不同，植物看起來就有高有矮 */
function buildPlace(land, u, clear) {
  const g = new THREE.Group(), sets = [];
  leafMat ||= leafM();
  let seed = 31;
  for (const [type, n, r0, r1, [h0, h1], front, opt] of GROW[land]) {
    seed += 97;
    // 大型恐龍旁邊的小草本太小會變成雜點：小的種多一點、做成一叢
    const rnd = rng(seed), small = h1 <= 3, count = Math.round(n * (small ? 1 + 0.5 * ss(1.2 / u, 0.8, 2.2) : 1));
    const m = new THREE.InstancedMesh(PLANTS[type](seed, opt), leafMat, count), items = [];
    for (let i = 0; i < count; i++) {
      const h = h0 + (h1 - h0) * rnd() ** 1.5, far = (r0 + (r1 - r0) * rnd() ** 0.8), x = (rnd() - 0.5) * SPAN;
      let z = Math.max(far, clear + (small ? 0.35 : 2.2) + h * u * 0.25 * (type === 'fern' ? 1 : 0.6));
      if (front && rnd() < 0.36) z = -Math.max(clear + 0.9 + rnd() * 2.2, 0);
      else if (!small && rnd() < 0.25) z = -Math.max(z, 24 + rnd() * 10); // 轉到另一邊看，遠遠的也有樹
      const s = type === 'log' ? h * u : h * u * (small && u < 1.2 ? 1.25 : 1);
      items.push({x, z, s, sx: s * (0.85 + 0.3 * rnd()), r: rnd() * 6.28, tall: s});
      m.setColorAt(i, C.setScalar(0.82 + 0.36 * rnd()));
    }
    m.userData.noAO = true; // 縫隙陰影那一道不認得葉子的鏤空，會把整張卡片當成方板，樹幹被壓成黑的
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.raycast = () => {};
    sets.push({m, items});
    g.add(m);
  }
  // 石頭
  const rnd = rng(77), list = [], col = STONES[land] || STONES.morrison;
  for (let i = 0; i < 90; i++) { const r = (0.03 + 0.10 * rnd() ** 3) * Math.max(0.8, u ** 0.4); list.push([(rnd() - 0.5) * SPAN, r * 0.3, (rnd() < 0.4 ? -1 : 1) * (clear + 0.2 + rnd() ** 1.5 * 9), r]); }
  const st = stones(list, col, 9);
  st.userData.noAO = true;
  st.raycast = () => {};
  sets.push({m: st, src: st.instanceMatrix.array.slice()});
  g.add(st);
  const big = new THREE.InstancedMesh(rockGeo(1.7, 4, 0.7), rocky(new THREE.MeshStandardMaterial({color: col[1], roughness: 0.95})), 7);
  sets.push({m: big, items: Array.from({length: 7}, (_, i) => { const r = 0.5 + 0.8 * rnd(); return {x: (i / 7 - 0.5) * SPAN + rnd() * 5, z: clear + 2.4 + r + rnd() * 9, s: r, sx: r * (1 + 0.4 * rnd()), r: rnd() * 6, tall: r, y: r * 0.25}; })});
  big.castShadow = big.receiveShadow = true;
  big.frustumCulled = false;
  big.raycast = () => {};
  g.add(big);
  g.userData.sets = sets;
  g.visible = false;
  return g;
}

/** 蛋：一頭圓一頭尖；e 拉長幾倍 */
function eggGeo(e) {
  const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.14 * y * (e > 1.2 ? 1 : 0.2); p.setXYZ(i, p.getX(i) * k, y * e, p.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
}
const eggM = (a, b) => {
  const m = new THREE.MeshStandardMaterial({color: a, roughness: 0.62});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uB = {value: new THREE.Color(b)};
    sh.vertexShader = 'varying vec3 vE;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = position + vec3(instanceMatrix[3].x * 40.0, 0.0, 0.0);');
    sh.fragmentShader = `varying vec3 vE; uniform vec3 uB; float e3(vec3 p){ p = fract(p * 0.1031 + 0.11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float en(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(e3(i), e3(i + vec3(1,0,0)), f.x), mix(e3(i + vec3(0,1,0)), e3(i + vec3(1,1,0)), f.x), f.y), mix(mix(e3(i + vec3(0,0,1)), e3(i + vec3(1,0,1)), f.x), mix(e3(i + vec3(0,1,1)), e3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, uB, smoothstep(0.60, 0.70, en(vE * 7.0)) * 0.75) * (0.88 + 0.2 * en(vE * 38.0));');
  };
  m.customProgramCacheKey = () => 'dinoegg';
  return m;
};
// 巢：蛋多大（公尺，半徑）、拉長幾倍、幾顆、顏色、斑
const NEST = {
  long: {r: 0.075, e: 2.0, n: 9, a: '#d9cdb2', b: '#8d7a5c', ring: 0.55}, round: {r: 0.075, e: 1.35, n: 11, a: '#ddd2ba', b: '#a08a68', ring: 0.45},
  sand: {r: 0.07, e: 1.02, n: 17, a: '#d8ccb6', b: '#b7a485', ring: 0.45}, blue: {r: 0.032, e: 1.9, n: 10, a: '#6fa39c', b: '#3d5f58', ring: 0.17},
};
export function buildNest(type, land, u) {
  const N = NEST[type], g = new THREE.Group(), rnd = rng(55), R = N.ring * 1.75 * u;
  // 土堆：中間凹下去
  const geo = new THREE.CircleGeometry(1, 64, 0, 6.2832), pos = [], idx = [], RN = 18, SG = 64;
  geo.dispose();
  for (let i = 0; i <= RN; i++) for (let k = 0; k < SG; k++) {
    const q = i / RN, a = (k / SG) * 6.2832, h = 0.20 * Math.exp(-(((q - 0.62) / 0.20) ** 2)) * (1 + 0.18 * Math.sin(a * 5 + 1) + 0.12 * Math.sin(a * 11)) + 0.02 * (1 - q);
    pos.push(Math.cos(a) * q * R * (1 + 0.04 * Math.sin(a * 3)), q > 0.98 ? -0.03 : h * R, Math.sin(a) * q * R * (1 + 0.04 * Math.sin(a * 4)));
    if (i) { const b = i * SG + k, c = i * SG + ((k + 1) % SG); idx.push(b - SG, c - SG, b, c - SG, c, b); }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setIndex(idx);
  bg.computeVertexNormals();
  const mound = new THREE.Mesh(bg, rocky(new THREE.MeshStandardMaterial({color: land === 'dune' ? '#c99a66' : '#7a634a', roughness: 1, side: THREE.DoubleSide})));
  mound.receiveShadow = mound.castShadow = true;
  g.add(mound);
  // 枯葉和小枝
  if (land !== 'dune') {
    const L = new Leafy(5);
    for (let i = 0; i < 420; i++) { const a = L.rnd() * 6.28, q = 0.42 + 0.5 * L.rnd(), h = 0.20 * Math.exp(-(((q - 0.62) / 0.20) ** 2)); L.leaf(at(Math.cos(a) * q * R, h * R + 0.012 * R, Math.sin(a) * q * R), at(L.rnd() - 0.5, 0.15 * L.rnd(), L.rnd() - 0.5).normalize(), 0.16 * R, 0.035 * R, L.tint('#6b5434', '#a88d5a')); }
    leafMat ||= leafM();
    const f = new THREE.Mesh(L.geo(), leafMat);
    f.castShadow = f.receiveShadow = true;
    g.add(f);
  }
  const eggs = new THREE.InstancedMesh(eggGeo(N.e), eggM(N.a, N.b), N.n);
  for (let i = 0; i < N.n; i++) {
    const inner = type === 'sand' && i > 10, a = (i / (type === 'sand' ? 11 : N.n)) * 6.2832 + rnd() * 0.2, q = R * (inner ? 0.12 + 0.1 * rnd() : N.e > 1.5 ? 0.36 : 0.32), lie = N.e > 1.2 ? 1.15 + 0.2 * rnd() : rnd() * 3;
    eggs.setMatrixAt(i, M.compose(V.set(Math.cos(a) * q, N.r * u * 0.8, Math.sin(a) * q), Q.setFromEuler(E.set(0, -a, 0)).multiply(new THREE.Quaternion().setFromEuler(E.set(0, 0, lie))), S3.setScalar(N.r * u * (0.94 + 0.1 * rnd()))));
  }
  eggs.castShadow = eggs.receiveShadow = true;
  eggs.frustumCulled = false;
  g.add(eggs);
  g.traverse((o) => (o.raycast = () => {}));
  g.userData.R = R;
  return g;
}

/** 飛在天上的翼龍：遠遠的三隻，慢慢繞圈 */
export function makeFlyers() {
  const g = new THREE.Group(), pos = [], idx = [];
  const add = (pts, tris) => { const b = pos.length / 3; for (const p of pts) pos.push(...p); for (const t of tris) idx.push(b + t); };
  add([[0.62, 0.02, 0], [0.2, 0.05, 0.05], [0.2, 0.05, -0.05], [-0.28, 0, 0], [0.30, 0.13, 0], [0.12, -0.05, 0]], [0, 1, 4, 0, 4, 2, 1, 3, 4, 4, 3, 2, 0, 5, 1, 0, 2, 5, 1, 5, 3, 2, 3, 5]);
  for (const s of [1, -1]) add([[0.16, 0.03, 0.05 * s], [0.24, 0.03, 0.55 * s], [-0.16, 0.03, 1.35 * s], [-0.10, 0.03, 0.55 * s], [-0.18, 0.02, 0.05 * s]], [0, 1, 4, 1, 3, 4, 1, 2, 3]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: {uK: {value: 1}, uC: {value: new THREE.Color('#5c5a55')}, uF: {value: 0}},
    vertexShader: 'uniform float uF; void main(){ vec3 p = position; float a = abs(p.z); p.y += a * (0.10 + 0.34 * uF) - 0.16 * a * a * uF; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uK; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, uK);\n#include <colorspace_fragment>\n }',
  });
  const L = [0, 1, 2].map((i) => { const x = new THREE.Mesh(geo, m.clone()); x.userData.noAO = true; x.raycast = () => {}; x.frustumCulled = false; x.renderOrder = -3; x.scale.setScalar(2.4 - i * 0.5); g.add(x); return x; });
  g.userData.update = (t, k, dark) => {
    g.visible = k > 0.02;
    L.forEach((x, i) => {
      const a = t * (0.045 + i * 0.006) + i * 0.5 + 2.0, R = 62 + i * 7;
      x.position.set(Math.cos(a) * R, 25 + i * 3 + 2 * Math.sin(t * 0.2 + i), Math.sin(a) * R);
      x.rotation.set(-0.28, -a - Math.PI / 2, 0, 'YXZ');
      const w = (t * 0.12 + i * 0.37) % 1; // 拍幾下、滑行一陣子
      x.material.uniforms.uF.value = w < 0.34 ? Math.sin((w / 0.34) * 6.2832 * 3) : 0.12 * Math.sin(t + i);
      x.material.uniforms.uK.value = k * (1 - 0.6 * dark) * 0.85;
      x.material.uniforms.uC.value.set('#6a6962').lerp(C.set('#1a2233'), dark);
    });
  };
  return g;
}

/** 腳印：三根腳趾（兩隻腳走的）、兩根（伶盜龍）、圓圓的（四隻腳走的），走過去慢慢不見 */
export function makePrints() {
  const N = 80, geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), k = new Float32Array(N), type = new Float32Array(N), aK = new THREE.InstancedBufferAttribute(k, 1), aT = new THREE.InstancedBufferAttribute(type, 1);
  geo.setAttribute('aK', aK);
  geo.setAttribute('aT', aT);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
    uniforms: {uC: {value: new THREE.Color('#4a3b29')}, uK: {value: 0}},
    vertexShader: 'attribute float aK, aT; varying float vK, vT; varying vec2 vQ; void main(){ vK = aK; vT = aT; vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float vK, vT; varying vec2 vQ; uniform vec3 uC; uniform float uK;
      float cap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, d = b - a; float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * t) - mix(ra, rb, t); }
      void main(){
        float d;
        if (vT < 0.5) { d = min(min(cap(vQ, vec2(-0.20, 0.0), vec2(0.40, 0.0), 0.10, 0.035), cap(vQ, vec2(-0.18, 0.0), vec2(0.24, 0.27), 0.09, 0.035)), cap(vQ, vec2(-0.18, 0.0), vec2(0.24, -0.27), 0.09, 0.035)); }
        else if (vT < 1.5) { d = min(cap(vQ, vec2(-0.20, 0.0), vec2(0.40, 0.06), 0.085, 0.03), cap(vQ, vec2(-0.18, 0.0), vec2(0.28, -0.20), 0.08, 0.03)); }
        else if (vT > 5.5) { vec2 vP = vT > 6.5 ? vec2(vQ.x, -vQ.y) : vQ; d = min(cap(vP, vec2(-0.30, 0.0), vec2(0.10, 0.02), 0.10, 0.13), cap(vP, vec2(-0.05, 0.05), vec2(0.12, 0.30), 0.05, 0.04)); for (int i = 0; i < 4; i++) d = min(d, length(vP - vec2(0.30 - 0.02 * float(i), 0.10 - 0.075 * float(i))) - 0.042); } // 黑猩猩的腳：大拇趾往旁邊
        else if (vT > 4.5) { d = 1.0; for (int i = 0; i < 4; i++) d = min(d, length((vQ - vec2(0.0, -0.21 + 0.14 * float(i))) * vec2(0.8, 1.0)) - 0.065); } // 手指關節：四個點
        else if (vT > 3.5) { d = length(vQ * vec2(0.92, 1.0)) - 0.42; } // 大象：圓圓的
        else if (vT > 2.5) { d = length((vQ + vec2(0.06, 0.0)) * vec2(1.25, 0.95)) - 0.27; for (int i = -2; i <= 2; i++) { float a = float(i) * 0.36; d = min(d, length(vQ - vec2(cos(a) * 0.36 - 0.02, sin(a) * 0.42)) - 0.072); } } // 北極熊：寬寬的掌、五根腳趾
        else { d = length((vQ + vec2(0.05, 0.0)) * vec2(0.95, 1.05)) - 0.30; for (int i = -1; i <= 1; i++) { float a = float(i) * 0.62; d = min(d, length(vQ - vec2(cos(a), sin(a)) * 0.31) - 0.095); } }
        float a = (smoothstep(0.03, -0.05, d) * 0.85 + 0.35 * smoothstep(0.10, 0.02, abs(d + 0.0))) * vK * uK;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uC, a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.InstancedMesh(geo, mat, N);
  Object.assign(m, {frustumCulled: false, renderOrder: -3, raycast: () => {}});
  m.userData.noAO = true;
  const P = Array.from({length: N}, () => ({x: 0, z: 0, r: 0, k: 0, s: 1, t: 0}));
  let n = 0;
  return {
    mesh: m,
    clear: () => P.forEach((p) => (p.k = 0)),
    add: (x, z, r, s, t) => (P[n++ % N] = {x, z, r, s, t, k: 1}),
    update(walk, dt, kk, col) {
      mat.uniforms.uK.value = kk;
      mat.uniforms.uC.value.copy(col);
      m.visible = kk > 0.01 && P.some((p) => p.k > 0);
      if (!m.visible) return;
      P.forEach((p, i) => {
        p.k = Math.max(0, p.k - dt / 22);
        m.setMatrixAt(i, M.compose(V.set(p.x - walk, 0.002, p.z), Q.setFromEuler(E.set(0, p.r, 0)), S3.setScalar(p.s)));
        k[i] = Math.min(1, p.k * 2.5);
        type[i] = p.t;
      });
      m.instanceMatrix.needsUpdate = aK.needsUpdate = aT.needsUpdate = true;
    },
  };
}

export function makePlace() {
  const root = new THREE.Group(), cache = {}, last = {};
  let now = null, nest = null;
  return {
    root,
    set(id, land, u, clear, type) {
      if (now) now.visible = false;
      if (nest) nest.visible = false;
      if (!cache[id]) root.add((cache[id] = buildPlace(land, u, clear)));
      now = cache[id];
      last.k = -1;
      if (!type) return void (nest = null); // 沒有巢（哺乳類）
      const nk = 'n' + id;
      if (!cache[nk]) root.add((cache[nk] = buildNest(type, land, u)));
      nest = cache[nk];
      nest.visible = false;
      last.k = -1;
    },
    get nest() { return nest; },
    /** k 看得到幾成；nk 巢長出來幾成；walk 走了多遠；cam／tar 鏡頭和它看的地方：擋在中間的樹先縮下去 */
    update(k, nk, walk, cam, tar, t) {
      uWind.value = t;
      if (!now) return;
      now.visible = k > 0.01;
      if (nest) nest.visible = nk > 0.01;
      if (nest?.visible) nest.scale.setScalar(nk);
      const moved = Math.abs((last.x ?? 1e9) - cam.x) + Math.abs((last.z ?? 1e9) - cam.z) + Math.abs((last.tx ?? 0) - tar.x) + Math.abs((last.tz ?? 0) - tar.z);
      if (!now.visible || (last.k === k && last.nk === nk && last.walk === walk && moved < 0.02)) return;
      Object.assign(last, {k, nk, walk, x: cam.x, z: cam.z, tx: tar.x, tz: tar.z});
      const dx = tar.x - cam.x, dz = tar.z - cam.z, d2 = dx * dx + dz * dz || 1, d1 = Math.sqrt(d2), low = 1 + Math.max(0, cam.y);
      for (const {m, items, src} of now.userData.sets) {
        const a = m.instanceMatrix.array;
        if (src) {
          for (let i = 0; i < a.length; i += 16) { const x = wrapX(src[i + 12] - walk), e = k * (1 - ss(Math.abs(x), SPAN / 2 - 6, SPAN / 2 - 1)); for (let q = 0; q < 12; q++) a[i + q] = src[i + q] * e; a[i + 12] = x; }
        } else items.forEach((p, i) => {
          const x = wrapX(p.x - walk), px = x - cam.x, pz = p.z - cam.z, along = (px * dx + pz * dz) / d2, side = Math.abs(px * dz - pz * dx) / d1;
          const dist = Math.hypot(px, pz), wide = p.tall * 0.35;
          let s = k * (1 - ss(Math.abs(x), SPAN / 2 - 7, SPAN / 2 - 1)) * ss(dist, 1.2 + wide, 3.0 + wide * 1.6);
          if (p.tall > 0.8 && along < 1) s *= Math.max(ss(along, 0.86, 1.0), ss(side, 4.6 + wide, 7.5 + wide), 1 - ss(p.tall, 0.8, 1.4));
          // 鏡頭靠近寶寶時，矮蕨也足以遮住整隻，讓巢前的植物退開。
          if (nk > 0 && along > 0 && along < 1.15) s *= 1 - nk * (1 - ss(side, 1.05 + wide, 1.85 + wide));
          s = Math.max(s, 0.0001);
          const c = Math.cos(p.r), n = Math.sin(p.r), o = i * 16, w = p.sx * s, h = p.s * s;
          a[o] = c * w; a[o + 1] = 0; a[o + 2] = -n * w; a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 8] = n * w; a[o + 9] = 0; a[o + 10] = c * w; a[o + 12] = x; a[o + 13] = (p.y || 0) * s; a[o + 14] = p.z; a[o + 15] = 1;
        });
        m.instanceMatrix.needsUpdate = true;
      }
      void low;
    },
  };
}
