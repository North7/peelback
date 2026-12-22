// 前蓋打開看得到的東西。下載的模型只有一片外皮，下面直接看到底盤；實車的置物槽四周是一整圈黑色塑膠蓋板，
// 把避震器、車架都蓋住，前蓋背面也有一片壓出凹槽的內板。
//   hoodLiner：車身這一邊——烤漆的邊溝、橡膠條、黑色蓋板（中間留置物槽的口）、鎖扣、緩衝墊、雨刷水的加水口
//   hoodInner：前蓋那一邊——包邊和內板
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

// 前蓋外皮的輪廓 [x, y, z]，右半邊；左邊對稱
const FRONT = [[2.296, 0.771, 0], [2.295, 0.771, 0.107], [2.291, 0.772, 0.213], [2.282, 0.774, 0.33], [2.272, 0.777, 0.447], [2.258, 0.781, 0.509]];
const SIDE = [[2.258, 0.781, 0.509], [2.187, 0.822, 0.531], [2.115, 0.863, 0.554], [2.04, 0.895, 0.575], [1.964, 0.927, 0.596], [1.885, 0.954, 0.615], [1.806, 0.98, 0.633], [1.725, 1.001, 0.649], [1.644, 1.021, 0.662], [1.561, 1.037, 0.675], [1.478, 1.052, 0.685], [1.394, 1.066, 0.694], [1.31, 1.079, 0.702], [1.216, 1.095, 0.705], [1.1, 1.114, 0.711]];
const REAR = [[1.1, 1.114, 0.711], [1.128, 1.116, 0.626], [1.147, 1.119, 0.567], [1.184, 1.123, 0.427], [1.213, 1.13, 0.285], [1.224, 1.131, 0.143], [1.225, 1.134, 0]];
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mir = (L) => L.map(([x, y, z]) => [x, y, -z]);
/** 沿著折線等距取點（k 0–1） */
export function along(L) {
  const d = [0];
  for (let i = 1; i < L.length; i++) d.push(d[i - 1] + Math.hypot(...L[i].map((v, k) => v - L[i - 1][k])));
  return (k) => {
    const w = k * d[d.length - 1];
    let i = 0;
    while (i < L.length - 2 && w > d[i + 1]) i++;
    const s = Math.min(1, (w - d[i]) / (d[i + 1] - d[i]));
    return L[i].map((v, m) => lerp(v, L[i + 1][m], s));
  };
}
export const geoOf = (pos, crease) => {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (crease) g = toCreasedNormals(g, crease);
  else g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};
export const std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({color, roughness, side: THREE.DoubleSide, ...o});

/** yAt(x, z)：前蓋外皮的高度，蓋板要一直在它下面。mouth：置物槽的上口 [中心 x, 前後長, 左右寬, 圓角]，yM 上口的高度 */
export function hoodLiner(mouth, yM, yAt, {mesh, merge, rbox, paint}) {
  const out = [], add = (g, m) => { const o = mesh(g, m); out.push(o); return o; };
  const black = std('#1d1e20', 0.78), rubber = std('#0c0d0e', 0.9), steel = std('#8b9096', 0.38, {metalness: 0.85});
  // 外圈（前蓋的邊）和內圈（置物槽的口）切成一樣多的點，一對一連起來。四段：前、右、後、左
  const [cx, l, w, r] = mouth, c = r * (1 - Math.SQRT1_2), X0 = cx - l / 2, X1 = cx + l / 2, Z = w / 2;
  const corner = (x, z, a0) => Array.from({length: 7}, (_, i) => { const a = a0 + (i / 6) * (Math.PI / 4); return [x + Math.cos(a) * r, 0, z + Math.sin(a) * r]; });
  const Q = Math.PI / 4;
  const chains = [
    [[...mir(FRONT).reverse(), ...FRONT.slice(1)], [...corner(X1 - r, -Z + r, -Q), ...corner(X1 - r, Z - r, 0)], 40, 'front'],
    [SIDE, [...corner(X1 - r, Z - r, Q), ...corner(X0 + r, Z - r, Q * 2)], 44, 'side'],
    [[...REAR, ...mir(REAR).reverse().slice(1)], [...corner(X0 + r, Z - r, Q * 3), ...corner(X0 + r, -Z + r, Q * 4)], 48, 'rear'],
    [mir(SIDE).reverse(), [...corner(X0 + r, -Z + r, Q * 5), ...corner(X1 - r, -Z + r, Q * 6)], 44, 'side'],
  ];
  const spokes = [], seams = [];
  for (const [O, I, n, tag] of chains) {
    const o = along(O), m = along(I);
    seams.push(spokes.length);
    for (let i = 0; i < n; i++) spokes.push({o: o(i / n), m: m(i / n), tag, pow: 3 + 4 * (tag === 'rear' ? 1 : tag === 'side' ? smooth(0.5, 0.95, O === SIDE ? i / n : 1 - i / n) : 0)}); // pow：槽口旁邊升得多快，後面要蓋過避震器，陡一點
  }
  const n = spokes.length;
  for (const s of spokes) s.len = Math.hypot(s.m[0] - s.o[0], s.m[2] - s.o[2]);
  /** 從外圈往裡走 d 公尺、比前蓋的邊低 h */
  const edge = (d, h) => spokes.map((s) => { const k = d / s.len; return [lerp(s.o[0], s.m[0], k), s.o[1] - h, lerp(s.o[2], s.m[2], k)]; });
  const D0 = 0.036, H0 = 0.03;
  // 前蓋關起來時的高度，先量一張粗的表（左右對稱）再內插
  const NX = 18, NZ = 6, half = (x) => { let i = 0; while (i < SIDE.length - 2 && x < SIDE[i + 1][0]) i++; return lerp(SIDE[i][2], SIDE[i + 1][2], Math.min(1, Math.max(0, (x - SIDE[i][0]) / (SIDE[i + 1][0] - SIDE[i][0])))) - 0.004; };
  const xs = (i) => lerp(1.24, 2.25, i / NX), tab = Array.from({length: NX + 1}, (_, i) => Array.from({length: NZ + 1}, (_, j) => yAt(xs(i), (half(xs(i)) * j) / NZ)));
  const roof = (x, z) => {
    const a = Math.min(NX - 1e-6, Math.max(0, ((x - 1.24) / 1.01) * NX)), b = Math.min(NZ - 1e-6, (Math.abs(z) / half(x)) * NZ), i = Math.floor(a), j = Math.floor(b);
    return lerp(lerp(tab[i][j], tab[i][j + 1], b - j), lerp(tab[i + 1][j], tab[i + 1][j + 1], b - j), a - i);
  };
  /** 蓋板：k 0 是外圈、1 是槽口；從槽口旁邊很快往上升，蓋過避震器和車架 */
  const plate = (s, k) => {
    const kk = lerp(D0 / s.len, 1, k), yo = s.o[1] - H0, yi = yM - 0.003;
    const x = lerp(s.o[0], s.m[0], kk), z = lerp(s.o[2], s.m[2], kk);
    return [x, Math.min(lerp(yi, yo, 1 - k ** s.pow), roof(x, z) - 0.042), z];
  };
  const skin = (rings, want) => {
    const pos = [];
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
      if (want && !want(spokes[i].tag)) continue;
      const q = (i + 1) % n, A = rings[j], B = rings[j + 1];
      pos.push(...A[i], ...A[q], ...B[q], ...A[i], ...B[q], ...B[i]);
    }
    return pos;
  };
  const gutter = [edge(-0.004, 0.008), edge(0.002, 0.012), edge(0.006, 0.028), edge(0.014, 0.033), edge(D0 + 0.004, 0.033)];
  add(geoOf(skin(gutter, (t) => t === 'side'), 0.7), paint);
  add(geoOf(skin(gutter, (t) => t !== 'side'), 0.7), black);
  add(geoOf(skin([edge(0.017, 0.034), edge(0.018, 0.024), edge(0.023, 0.02), edge(0.028, 0.024), edge(0.029, 0.034)]), 1.2), rubber);
  add(geoOf(skin([edge(D0 - 0.004, 0.036), ...Array.from({length: 23}, (_, j) => spokes.map((s) => plate(s, j / 22)))]), 0.7), black);
  // 蓋板是四片拼起來的：四個角各一條接縫，兩顆塑膠扣
  const line = [], clip = [];
  for (const i of seams) {
    const s = spokes[i], pts = Array.from({length: 14}, (_, j) => { const p = plate(s, 0.02 + (j / 13) * 0.9); return new THREE.Vector3(p[0], p[1] + 0.0002, p[2]); });
    line.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0016, 5));
  }
  const up = new THREE.Vector3(0, 1, 0);
  const seat = (i, k) => { // 蓋板上某一點和它的法線
    const s = spokes[i % n], a = new THREE.Vector3(...plate(s, k)), b = new THREE.Vector3(...plate(s, k + 0.02)), d = new THREE.Vector3(...plate(spokes[(i + 1) % n], k));
    const nn = b.sub(a).cross(d.sub(a)).normalize();
    if (nn.y < 0) nn.negate();
    return {p: a, q: new THREE.Quaternion().setFromUnitVectors(up, nn)};
  };
  const put = (g, {p, q}) => g.applyQuaternion(q).translate(p.x, p.y, p.z);
  for (const i of seams) for (const di of [-4, 4]) clip.push(put(new THREE.CylinderGeometry(0.0075, 0.009, 0.005, 16), seat(i + di + n, 0.22)));
  add(geoClean(merge(line)), rubber);
  add(geoClean(merge(clip)), std('#2c2e31', 0.6));
  // 雨刷水的加水口：後面那片蓋板上一個藍色的蓋子
  {
    const i = seams[2] + 9, at = seat(i, 0.36);
    add(geoClean(put(new THREE.CylinderGeometry(0.036, 0.04, 0.012, 32), at)), std('#141517', 0.6));
    const cap = new THREE.CylinderGeometry(0.027, 0.029, 0.026, 28), bar = rbox(0.046, 0.012, 0.011, 0.004, 2);
    cap.translate(0, 0.012, 0);
    bar.translate(0, 0.029, 0);
    add(geoClean(put(merge([cap, bar]), at)), std('#2468b8', 0.5));
  }
  // 最前面中間的鎖扣、兩邊的橡膠緩衝墊
  {
    const f = [], hook = new THREE.TorusGeometry(0.014, 0.0035, 8, 20, Math.PI);
    f.push(rboxAt(rbox, 0.03, 0.006, 0.07, 2.222, 0.762, 0));
    hook.translate(2.222, 0.763, 0);
    f.push(hook);
    add(geoClean(merge(f)), steel);
    const b = [];
    for (const k of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.011, 0.014, 0.018, 18);
      g.translate(2.205, 0.768, k * 0.4);
      b.push(g);
    }
    add(geoClean(merge(b)), rubber);
  }
  return out;
}
export const geoClean = (g) => { g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const rboxAt = (rbox, a, b, c, x, y, z) => { const g = rbox(a, b, c, Math.min(a, b, c) * 0.3, 2); g.translate(x, y, z); return g; };

/** 前蓋的內板：沿著外皮往下 2 公分，邊緣收起來和外皮夾在一起，中間壓出一格一格的凹槽。yAt(x, z)：外皮的高度 */
export function hoodInner(yAt, {mesh}) {
  const f = along(FRONT), s = along(SIDE), b = along(REAR);
  // t：0 中線、1 邊；v：0 前、1 後
  const at = (v, t) => {
    const F = f(t), B = b(1 - t), S = s(v), c0 = FRONT[0], c1 = REAR[REAR.length - 1], F1 = SIDE[0], B1 = SIDE[SIDE.length - 1];
    const C = c0.map((q, k) => lerp(q, c1[k], v));
    return [0, 2].map((k) => (1 - v) * F[k] + v * B[k] + (1 - t) * C[k] + t * S[k] - ((1 - v) * (1 - t) * c0[k] + v * (1 - t) * c1[k] + (1 - v) * t * F1[k] + v * t * B1[k]));
  };
  // 外皮高度先量一張粗的表，再平滑內插
  const NV = 14, NT = 10, tab = [];
  for (let i = 0; i <= NV; i++) {
    tab.push([]);
    for (let j = 0; j <= NT; j++) {
      const v = i / NV, t = j / NT, [x, z] = at(v, t);
      tab[i].push(i === 0 ? f(t)[1] : i === NV ? b(1 - t)[1] : j === NT ? s(v)[1] : yAt(x, z));
    }
  }
  const cr = (p, k) => 0.5 * (2 * p[1] + (p[2] - p[0]) * k + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * k * k + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * k ** 3);
  const row = (i, t) => { const g = t * NT, j = Math.min(NT - 1, Math.floor(g)), R = tab[i], e = (q) => (q < 0 ? R[-q] : q > NT ? 2 * R[NT] - R[NT - 1] : R[q]); return cr([e(j - 1), e(j), e(j + 1), e(j + 2)], g - j); };
  const top = (v, t) => { const g = v * NV, i = Math.min(NV - 1, Math.floor(g)), e = (q) => (q < 0 ? 2 * row(0, t) - row(1, t) : q > NV ? 2 * row(NV, t) - row(NV - 1, t) : row(q, t)); return cr([e(i - 1), e(i), e(i + 1), e(i + 2)], g - i); };
  // 凹槽：左右各兩排、前後三格，中間留一條脊
  const cell = (q, a, c, e) => smooth(a, a + e, q) * (1 - smooth(c - e, c, q));
  const pocket = (v, t) => {
    let k = 0;
    for (const [a, c] of [[0.1, 0.34], [0.39, 0.63], [0.68, 0.9]]) for (const [p, q] of [[0.05, 0.44], [0.5, 0.86]]) k = Math.max(k, cell(v, a, c, 0.035) * cell(t, p, q, 0.045));
    return k;
  };
  // 邊緣密一點：前後、左右都在最外面 3 公分收邊
  const vs = [0, 0.004, 0.012, 0.022, 0.034, 0.05, ...Array.from({length: 49}, (_, i) => 0.066 + (i / 48) * 0.868), 0.95, 0.966, 0.978, 0.988, 0.996, 1];
  const ts = [...Array.from({length: 43}, (_, i) => (i / 42) * 0.93), 0.948, 0.964, 0.977, 0.987, 0.995, 1];
  const P = (v, t) => {
    const [x, z] = at(v, t), e = Math.min(Math.min(v, 1 - v) * 1.15, (1 - t) * 0.62); // 離邊多遠（公尺）
    const h = 0.0025 + 0.0215 * smooth(0.001, 0.03, e);
    return [x, top(v, t) - h + 0.017 * pocket(v, t), z];
  };
  const G = vs.map((v) => ts.map((t) => P(v, t))), pos = [];
  for (const k of [1, -1]) for (let i = 0; i + 1 < vs.length; i++) for (let j = 0; j + 1 < ts.length; j++) {
    const q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]].map(([x, y, z]) => [x, y, z * k]);
    const [a, c, d, e] = k > 0 ? q : [q[0], q[3], q[2], q[1]];
    pos.push(...a, ...c, ...d, ...a, ...d, ...e);
  }
  return [mesh(geoOf(pos, 0.8), std('#5c5c61', 0.5, {metalness: 0.4, envMapIntensity: 0.7}))];
}
