// 恐龍用的幾何工具：管子（一節一節不同粗細的身體、腿、角）、把管子揉在一起的「場」、沿著管子鋪網格、從場挖出表面（頭骨）。
// 單位公尺。x 往前、y 往上、z 往右。左右對稱：場只看 |z|。
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/** 平滑的 3D 雜訊，0～1 */
export const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const a = mix(mix(h3(i, j, k), h3(i + 1, j, k), u), mix(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), b = mix(mix(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mix(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v);
  return mix(a, b, w);
};
export const fbm = (x, y, z) => 0.55 * noise(x, y, z) + 0.3 * noise(x * 2.1 + 5, y * 2.1 + 1, z * 2.1 + 8) + 0.15 * noise(x * 4.3 + 2, y * 4.3 + 9, z * 4.3 + 3);
export const smin = (a, b, k) => { if (k <= 1e-6) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
const cat = (a, b, c, d, t) => { // 不會衝過頭的平滑內插
  const m = (p, q, r) => ((q - p) * (r - q) <= 0 ? 0 : clamp((r - p) / 2, -3 * Math.min(Math.abs(q - p), Math.abs(r - q)), 3 * Math.min(Math.abs(q - p), Math.abs(r - q)))), m1 = m(a, b, c), m2 = m(b, c, d), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m2;
};
const crom = (a, b, c, d, t) => { const m1 = (c - a) / 2, m2 = (d - b) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m2; };

/**
 * 管子。每一節 [x, y, z, 上（腿是前）, 下（腿是後）, 左右, 上半的方圓 2＝橢圓、越大越方, 下半的方圓]
 * lat：左右方向（預設 z），z 固定的管子（身體）放在正中間
 */
export class Tube {
  constructor(st, {M = 260, lat = [0, 0, 1], tw = 1} = {}) { // tw：切線看前後幾個取樣點，關節折得急的腿用大一點，圈圈才不會打架
    this.st = st;
    const n = st.length, C = 8, full = st.map((s) => { const a = s.slice(); a[6] ??= 2; a[7] ??= a[6]; return a; });
    this.M = M;
    const D = (this.D = new Float64Array((M + 1) * 18)); // 0-2 中心 3-5 切線 6-8 上 9-11 左右 12 上 13 下 14 寬 15 n上 16 n下 17 弧長
    for (let i = 0; i <= M; i++) {
      const f = (i / M) * (n - 1), k = Math.min(n - 2, Math.floor(f)), t = f - k, o = i * 18;
      const P = [full[Math.max(0, k - 1)], full[k], full[k + 1], full[Math.min(n - 1, k + 2)]];
      for (let c = 0; c < 3; c++) D[o + c] = crom(P[0][c], P[1][c], P[2][c], P[3][c], t);
      for (let c = 3; c < C; c++) D[o + 9 + c] = cat(P[0][c], P[1][c], P[2][c], P[3][c], t);
    }
    let s = 0;
    for (let i = 0; i <= M; i++) {
      const o = i * 18, q = Math.min(tw, Math.max(1, i), Math.max(1, M - i)), a = Math.max(0, i - q) * 18, b = Math.min(M, i + q) * 18;
      let tx = D[b] - D[a], ty = D[b + 1] - D[a + 1], tz = D[b + 2] - D[a + 2], l = Math.hypot(tx, ty, tz) || 1;
      tx /= l; ty /= l; tz /= l;
      const d = lat[0] * tx + lat[1] * ty + lat[2] * tz;
      let bx = lat[0] - d * tx, by = lat[1] - d * ty, bz = lat[2] - d * tz;
      l = Math.hypot(bx, by, bz);
      if (i && (l < 0.45 || bx * D[o - 9] + by * D[o - 8] + bz * D[o - 7] < 0)) { const e = D[o - 9] * tx + D[o - 8] * ty + D[o - 7] * tz; bx = D[o - 9] - e * tx; by = D[o - 8] - e * ty; bz = D[o - 7] - e * tz; l = Math.hypot(bx, by, bz); } // 快要跟左右方向平行時，沿用前一圈的方向，才不會翻過去
      l ||= 1; bx /= l; by /= l; bz /= l;
      D.set([tx, ty, tz, by * tz - bz * ty, bz * tx - bx * tz, bx * ty - by * tx, bx, by, bz], o + 3);
      if (i) s += Math.hypot(D[o] - D[o - 18], D[o + 1] - D[o - 17], D[o + 2] - D[o - 16]);
      D[o + 17] = s;
    }
    this.len = s;
    this.r = new Float64Array(18);
    const bb = (this.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    for (let i = 0; i <= M; i++) { const o = i * 18, q = Math.max(D[o + 12], D[o + 13], D[o + 14]); for (let c = 0; c < 3; c++) (bb[c] = Math.min(bb[c], D[o + c] - q)), (bb[c + 3] = Math.max(bb[c + 3], D[o + c] + q)); }
  }
  /** 第 f 個取樣點（0～M，可以有小數）的整組資料 */
  at(f, r = new Float64Array(18)) {
    f = clamp(f, 0, this.M);
    const i = Math.min(this.M - 1, Math.floor(f)), t = f - i, D = this.D, o = i * 18;
    for (let c = 0; c < 18; c++) r[c] = D[o + c] + (D[o + 18 + c] - D[o + c]) * t;
    return r;
  }
  /** 第 k 節（可以有小數）在哪一個取樣點 */
  f(k) { return (k / (this.st.length - 1)) * this.M; }
  closest(x, y, z, lo = 0, hi = this.M) {
    const D = this.D, M = this.M, i0 = Math.max(0, Math.floor(lo)), i1 = Math.min(M, Math.ceil(hi));
    let best = 1e18, bi = i0;
    for (let i = i0; i <= i1; i += 5) { const o = i * 18, d = (x - D[o]) ** 2 + (y - D[o + 1]) ** 2 + (z - D[o + 2]) ** 2; if (d < best) (best = d), (bi = i); }
    const a = Math.max(i0, bi - 5), b = Math.min(i1, bi + 5);
    for (let i = a; i <= b; i++) { const o = i * 18, d = (x - D[o]) ** 2 + (y - D[o + 1]) ** 2 + (z - D[o + 2]) ** 2; if (d < best) (best = d), (bi = i); }
    const o = bi * 18, q = (x - D[o]) * D[o + 3] + (y - D[o + 1]) * D[o + 4] + (z - D[o + 2]) * D[o + 5];
    const j = q > 0 ? Math.min(M, bi + 1) : Math.max(0, bi - 1), l = Math.abs(D[j * 18 + 17] - D[o + 17]);
    return l > 1e-9 ? bi + clamp(Math.abs(q) / l, 0, 1) * Math.sign(q) : bi;
  }
  /** 至少離這麼遠（外框），用來省掉不用算的 */
  far(x, y, z) { const b = this.bb; return Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]), Math.max(b[2] - z, 0, z - b[5])); }
  /** 離表面多遠（裡面是負的）。結果的位置記在 this.lf（取樣點）、this.la（左右）、this.lb（上下）、this.rho */
  dist(x, y, z, lo = 0, hi = this.M) {
    const f = clamp(this.closest(x, y, z, lo, hi), lo, hi), r = this.at(f, this.r);
    const dx = x - r[0], dy = y - r[1], dz = z - r[2];
    const b = dx * r[6] + dy * r[7] + dz * r[8], a = Math.abs(dx * r[9] + dy * r[10] + dz * r[11]), e = dx * r[3] + dy * r[4] + dz * r[5];
    const h = Math.max(1e-5, b > 0 ? r[12] : r[13]), w = Math.max(1e-5, r[14]), n = b > 0 ? r[15] : r[16], A = a / w, V = Math.abs(b) / h;
    const rho = (A ** n + V ** n) ** (1 / n) || 1e-9;
    this.lf = f; this.la = a; this.lb = b; this.rho = rho;
    let d;
    if (rho < 0.25) d = -(1 - rho) * Math.min(w, h);
    else { const g = rho ** (1 - n) * Math.hypot(A ** (n - 1) / w, V ** (n - 1) / h); d = Math.max((rho - 1) / g, -Math.min(w, h)); }
    const over = (f <= lo + 1e-6 && e < 0) || (f >= hi - 1e-6 && e > 0) ? Math.abs(e) : 0;
    return over ? (d > 0 ? Math.hypot(d, over) : Math.max(d, over)) : d;
  }
  /** 表面上的一點：f 取樣點、th 角度（0 上、π/2 右、π 下），off 往外多少倍 */
  surf(f, th, k = 1) {
    const r = this.at(f), c = Math.cos(th), s = Math.sin(th), n = c > 0 ? r[15] : r[16], h = c > 0 ? r[12] : r[13];
    const a = Math.sign(s) * Math.abs(s) ** (2 / n) * r[14] * k, b = Math.sign(c) * Math.abs(c) ** (2 / n) * h * k;
    return [r[0] + r[6] * b + r[9] * a, r[1] + r[7] * b + r[10] * a, r[2] + r[8] * b + r[11] * a];
  }
}

/** 場：好幾根管子揉在一起＋小凸起小凹陷。parts: [{tube, k, side?}]，bumps: [[x,y,z, rx,ry,rz, 高]] */
export class Field {
  constructor(parts, bumps = [], extra = null) {
    this.parts = parts;
    this.bumps = bumps.map((b) => { const r = Math.max(b[3], b[4], b[5]) * 2.6; return [...b, r * r]; });
    this.extra = extra;
  }
  d(x, y, z, skip = -1) {
    z = Math.abs(z);
    let v = 1e9;
    for (let i = 0; i < this.parts.length; i++) {
      if (i === skip || (skip >= 0 && this.parts[i].tube === this.parts[skip].tube)) continue; // 身體分成脖子和頭兩段，要一起跳過
      const p = this.parts[i], k = typeof p.k === 'function' ? p.k(x, y, z) : p.k || 0;
      if (v < 1e8 && p.tube.far(x, y, z) > v + k) continue;
      const q = p.tube.dist(x, y, z, p.lo, p.hi);
      v = v > 1e8 ? q : smin(v, q, k);
    }
    return v;
  }
  eval(x, y, z) {
    let v = this.d(x, y, z);
    const az = Math.abs(z);
    for (const b of this.bumps) {
      const dx = x - b[0], dy = y - b[1], dz = az - b[2];
      if (dx * dx + dy * dy + dz * dz > b[7]) continue;
      v -= b[6] * Math.exp(-((dx / b[3]) ** 2 + (dy / b[4]) ** 2 + (dz / b[5]) ** 2));
    }
    return this.extra ? v - this.extra(x, y, az) : v;
  }
  grad(x, y, z, e) {
    const a = this.eval(x + e, y, z) - this.eval(x - e, y, z), b = this.eval(x, y + e, z) - this.eval(x, y - e, z), c = this.eval(x, y, z + e) - this.eval(x, y, z - e);
    return [a / (2 * e), b / (2 * e), c / (2 * e)];
  }
  /** 把一點推到表面（或離表面 off 的地方） */
  project(p, e, off = 0, it = 5, max = 1e9) {
    let [x, y, z] = p, moved = 0;
    for (let i = 0; i < it; i++) {
      const v = this.eval(x, y, z) - off;
      if (Math.abs(v) < e * 0.04) break;
      const g = this.grad(x, y, z, e), q = v / Math.max(0.25, g[0] ** 2 + g[1] ** 2 + g[2] ** 2);
      moved += Math.abs(q);
      if (moved > max) break;
      x -= g[0] * q; y -= g[1] * q; z -= g[2] * q;
    }
    return [x, y, z];
  }
  normal(p, e) { const g = this.grad(p[0], p[1], p[2], e), l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l]; }
}

export class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.w = []; this.a = []; this.u = []; }
  get count() { return this.p.length / 3; }
  /** 併進來；flip 左右鏡射、map 骨頭換邊、anchor 長出來的地方（換種類時從那裡長、縮回那裡） */
  add(m, {flip = false, map = null, anchor = null} = {}) {
    const o = this.count;
    for (let k = 0; k < m.count; k++) { const a = anchor || [m.a[k * 3], m.a[k * 3 + 1], m.a[k * 3 + 2]]; this.a.push(a[0], a[1], flip ? -a[2] : a[2]); }
    for (const v of m.u) this.u.push(v);
    for (let k = 0; k < m.p.length; k += 3) { this.p.push(m.p[k], m.p[k + 1], flip ? -m.p[k + 2] : m.p[k + 2]); this.n.push(m.n[k], m.n[k + 1], flip ? -m.n[k + 2] : m.n[k + 2]); }
    for (const v of m.c) this.c.push(v);
    for (const w of m.w) this.w.push(map ? w.map(([b, v]) => [map(b), v]) : w);
    for (let k = 0; k < m.i.length; k += 3) flip ? this.i.push(o + m.i[k], o + m.i[k + 2], o + m.i[k + 1]) : this.i.push(o + m.i[k], o + m.i[k + 1], o + m.i[k + 2]);
    return this;
  }
  /** 沒有給法線時，照三角形算平均法線 */
  normals() {
    const n = new Float64Array(this.p.length), P = this.p;
    for (let k = 0; k < this.i.length; k += 3) {
      const a = this.i[k] * 3, b = this.i[k + 1] * 3, c = this.i[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) (n[q] += x), (n[q + 1] += y), (n[q + 2] += z);
    }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
    this.n = Array.from(n);
    return this;
  }
  paint(f) { this.c = []; for (let k = 0; k < this.p.length; k += 3) this.c.push(...f([this.p[k], this.p[k + 1], this.p[k + 2]], [this.n[k], this.n[k + 1], this.n[k + 2]])); return this; }
  skin(f) { this.w = []; for (let k = 0; k < this.p.length; k += 3) this.w.push(f([this.p[k], this.p[k + 1], this.p[k + 2]])); return this; }
}

/** 沿著管子鋪網格：fs 是每一圈的取樣點、nv 一圈幾格；兩頭各收成一點 */
export function loft(tube, fs, nv, fn = null) {
  const m = new Mesh(), nu = fs.length;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const th = (j / nv) * Math.PI * 2, p = tube.surf(fs[i], th);
    m.p.push(...(fn ? fn(p, i, j, th) : p));
  }
  const a = tube.at(fs[0]), b = tube.at(fs[nu - 1]), A = m.count, B = A + 1;
  m.p.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv; j++) {
    const q = i * nv + j, r = i * nv + ((j + 1) % nv);
    m.i.push(q, r, q + nv, r, r + nv, q + nv);
  }
  for (let j = 0; j < nv; j++) { const r = (j + 1) % nv; m.i.push(A, r, j, B, (nu - 1) * nv + j, (nu - 1) * nv + r); }
  return m;
}
/** 簡單的一根（角、爪子、牙齒、肋骨、肌肉）：平滑法線 */
export const spindle = (st, nu = 14, nv = 10, opt = {}) => { const t = new Tube(st, {M: Math.max(40, nu * 3), ...opt}); return loft(t, Array.from({length: nu}, (_, i) => (i / (nu - 1)) * t.M), nv).normals(); };

/** 從場挖出表面（surface nets）。f(x,y,z) 裡面是負的；box [[x0,y0,z0],[x1,y1,z1]]、h 格子大小 */
export function nets(f, box, h) {
  const [a, b] = box, N = [0, 1, 2].map((k) => Math.ceil((b[k] - a[k]) / h) + 1), [X, Y, Z] = N, V = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), at = (i, j, k) => i + X * (j + Y * k), m = new Mesh();
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) V[at(i, j, k)] = f(a[0] + i * h, a[1] + j * h, a[2] + k * h);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0, mask = 0;
    const g = [];
    for (let q = 0; q < 8; q++) { const v = V[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; g.push(v); if (v < 0) mask |= 1 << q; }
    if (mask === 0 || mask === 255) continue;
    for (let q = 0; q < 8; q++) for (const d of [1, 2, 4]) {
      if (q & d) continue;
      const r = q | d;
      if ((g[q] < 0) === (g[r] < 0)) continue;
      const t = g[q] / (g[q] - g[r]);
      x += (q & 1) + (d === 1 ? t : 0); y += ((q >> 1) & 1) + (d === 2 ? t : 0); z += (q >> 2) + (d === 4 ? t : 0); c++;
    }
    id[at(i, j, k)] = m.count;
    m.p.push(a[0] + (i + x / c) * h, a[1] + (j + y / c) * h, a[2] + (k + z / c) * h);
  }
  const quad = (p, q, r, s, flip) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; flip ? m.i.push(p, r, q, p, s, r) : m.i.push(p, q, r, p, r, s); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const v = V[at(i, j, k)] < 0;
    if (v !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
    if (v !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
    if (v !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v);
  }
  return m.normals();
}
