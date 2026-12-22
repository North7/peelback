// 尾門背面：下載的模型只有外皮、尾燈和玻璃，掀起來看是薄薄一片、兩個角還有破邊。
// 這裡補上黑色塑膠內板（從後窗下緣包到尾門最下面，左右包住尾燈）、拉手、關門按鈕和鎖扣。
import * as THREE from 'three';
import {along, geoOf, geoClean, lerp, smooth, std} from './hood.js';

// 右半邊，左邊對稱。O 是外皮的邊，R 是內板的邊，一點對一點
const TOP_O = [[-2.181, 1.277, 0], [-2.177, 1.275, 0.156], [-2.157, 1.27, 0.357], [-2.124, 1.269, 0.438], [-2.085, 1.268, 0.516], [-2.069, 1.27, 0.539], [-2.028, 1.262, 0.572], [-1.984, 1.258, 0.601], [-1.942, 1.253, 0.618], [-1.896, 1.248, 0.635]];
const TOP_R = [[-2.15, 1.25, 0], [-2.146, 1.248, 0.155], [-2.126, 1.243, 0.352], [-2.094, 1.241, 0.43], [-2.056, 1.24, 0.507], [-2.04, 1.24, 0.53], [-2.0, 1.236, 0.562], [-1.965, 1.235, 0.59], [-1.935, 1.234, 0.608], [-1.9, 1.234, 0.622]];
const SIDE_O = [[-1.896, 1.248, 0.635], [-1.96, 1.222, 0.665], [-2.03, 1.178, 0.7], [-2.047, 1.129, 0.743], [-2.067, 1.11, 0.768], [-2.065, 1.056, 0.787], [-2.044, 0.988, 0.804], [-2.1, 0.977, 0.785], [-2.152, 0.977, 0.743], [-2.191, 0.978, 0.666], [-2.2, 0.98, 0.622], [-2.218, 0.913, 0.618], [-2.246, 0.815, 0.612], [-2.276, 0.723, 0.606], [-2.277, 0.636, 0.593]];
const SIDE_R = [[-1.9, 1.234, 0.622], [-1.945, 1.2, 0.655], [-1.98, 1.155, 0.695], [-1.99, 1.105, 0.735], [-2.0, 1.08, 0.752], [-2.005, 1.045, 0.765], [-2.01, 1.0, 0.775], [-2.045, 0.985, 0.755], [-2.08, 0.978, 0.715], [-2.115, 0.97, 0.655], [-2.135, 0.96, 0.605], [-2.165, 0.905, 0.6], [-2.2, 0.81, 0.596], [-2.23, 0.72, 0.592], [-2.243, 0.648, 0.582]];
const BOT_O = [[-2.325, 0.655, 0], [-2.322, 0.654, 0.2], [-2.307, 0.648, 0.4], [-2.297, 0.64, 0.5], [-2.277, 0.636, 0.593]];
const BOT_R = [[-2.29, 0.662, 0], [-2.287, 0.66, 0.2], [-2.272, 0.655, 0.4], [-2.262, 0.65, 0.5], [-2.243, 0.648, 0.582]];
const MID = [[-2.15, 1.25, 0], [-2.1, 1.2, 0], [-2.085, 1.13, 0], [-2.1, 1.06, 0], [-2.155, 0.99, 0], [-2.205, 0.92, 0], [-2.24, 0.81, 0], [-2.265, 0.72, 0], [-2.29, 0.662, 0]];

export function gateInner({mesh, merge, rbox}) {
  const out = [], add = (g, m) => { const o = mesh(g, m); out.push(o); return o; };
  const black = std('#1f2022', 0.8), gloss = std('#0e0f11', 0.45), steel = std('#8b9096', 0.38, {metalness: 0.85});
  /** 右半邊的格子 → 左右兩邊的面 */
  const both = (G) => {
    const pos = [];
    for (const k of [1, -1]) for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < G[i].length; j++) {
      const q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]].map(([x, y, z]) => [x, y, z * k]);
      const [a, b, c, d] = k > 0 ? [q[0], q[3], q[2], q[1]] : q;
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    return pos;
  };
  // 內板：四條邊圍起來的曲面，v 0 上、1 下，t 0 中線、1 邊
  const NV = 56, NT = 36, top = along(TOP_R), side = along(SIDE_R), bot = along(BOT_R), mid = along(MID), c00 = TOP_R[0], c01 = SIDE_R[0], c10 = BOT_R[0], c11 = BOT_R[BOT_R.length - 1];
  const P = (v, t) => {
    const a = top(t), b = bot(t), l = mid(v), r = side(v);
    const p = [0, 1, 2].map((k) => (1 - v) * a[k] + v * b[k] + (1 - t) * l[k] + t * r[k] - ((1 - v) * (1 - t) * c00[k] + (1 - v) * t * c01[k] + v * (1 - t) * c10[k] + v * t * c11[k]));
    // 下半塊壓一圈淺淺的凹槽，看起來是一整片飾板；邊緣收圓
    const e = Math.min(v, 1 - v, 1 - t), dent = smooth(0.6, 0.64, v) * (1 - smooth(0.9, 0.94, v)) * (1 - smooth(0.8, 0.86, t));
    p[0] += 0.006 * smooth(0, 0.05, e) - 0.009 * dent;
    return p;
  };
  add(geoOf(both(Array.from({length: NV + 1}, (_, i) => Array.from({length: NT + 1}, (_, j) => P(i / NV, j / NT)))), 0.8), black);
  // 內板和外皮之間的側牆
  const wall = (O, R, n) => {
    const G = [[], [], []];
    const cut = (L) => (k) => { const g = k * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return L[i].map((v, m) => lerp(v, L[i + 1][m], g - i)); };
    const o = cut(O), r = cut(R);
    for (let i = 0; i <= n; i++) {
      const a = o(i / n), b = r(i / n);
      G[0].push(a);
      G[1].push([lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.35), lerp(a[2], b[2], 0.35)]);
      G[2].push(b);
    }
    return both(G);
  };
  add(geoOf([...wall(TOP_O, TOP_R, 36), ...wall(SIDE_O, SIDE_R, 56), ...wall(BOT_O, BOT_R, 16)], 0.6), black);

  // 五金：下緣中間的鎖扣、旁邊的關門按鈕、一個往下拉的凹把手
  const at = (v, t, k) => { const p = P(v, t); return [p[0], p[1], p[2] * k]; };
  const box = (sx, sy, sz, [x, y, z], r, dx = 0) => { const g = rbox(sx, sy, sz, r, 3); g.rotateZ(-0.16); g.translate(x + dx, y, z); return g; };
  const lock = at(0.955, 0, 1), hook = new THREE.TorusGeometry(0.013, 0.0035, 8, 18, Math.PI);
  hook.rotateZ(-Math.PI / 2);
  hook.translate(lock[0] + 0.004, lock[1], 0);
  add(geoClean(merge([box(0.01, 0.032, 0.08, lock, 0.003), hook])), steel);
  add(geoClean(box(0.012, 0.07, 0.15, at(0.76, 0.42, 1), 0.005, -0.003)), gloss);
  const btn = new THREE.CylinderGeometry(0.013, 0.013, 0.01, 24);
  btn.rotateZ(Math.PI / 2 - 0.16);
  btn.translate(...at(0.955, 0.3, -1));
  add(geoClean(btn), std('#d9dbdd', 0.4));
  return out;
}

// ---------- 車身這一邊：尾門開口兩側的收邊 ----------
// 原模型的車尾外皮和 D 柱在開口的地方就斷掉，看得到裡面是空的；從外皮的邊往裡封到後車廂的側牆
const PILLAR_A = [[-2.081, 1.268, 0.518], [-2.061, 1.271, 0.542], [-1.981, 1.259, 0.601], [-1.894, 1.25, 0.635], [-1.8, 1.294, 0.624]];
const PILLAR_B = [[-2.09, 1.252, 0.517], [-2.04, 1.246, 0.535], [-1.95, 1.237, 0.565], [-1.871, 1.229, 0.592], [-1.8, 1.225, 0.606]];
const OPEN_E = [[-1.894, 1.25, 0.635], [-1.94, 1.215, 0.666], [-1.983, 1.184, 0.693], [-2.041, 1.135, 0.737], [-2.056, 1.121, 0.759], [-2.067, 1.084, 0.78], [-2.063, 1.053, 0.789], [-2.043, 0.992, 0.804], [-2.085, 0.976, 0.794], [-2.125, 0.977, 0.764], [-2.183, 0.977, 0.686], [-2.2, 0.979, 0.625], [-2.218, 0.911, 0.62], [-2.275, 0.723, 0.608], [-2.276, 0.64, 0.595]];
const OPEN_J = [[-1.8, 1.226, 0.608], [-1.85, 1.2, 0.625], [-1.88, 1.15, 0.64], [-1.9, 1.1, 0.64], [-1.92, 1.07, 0.64], [-1.94, 1.04, 0.64], [-1.97, 1.01, 0.64], [-2.0, 1.0, 0.64], [-2.06, 0.985, 0.64], [-2.1, 0.975, 0.638], [-2.13, 0.965, 0.634], [-2.16, 0.94, 0.63], [-2.18, 0.88, 0.628], [-2.225, 0.73, 0.628], [-2.23, 0.64, 0.62]];
export function gateOpening({mesh, paint}) {
  const M = 4, dense = (L) => L.slice(0, -1).flatMap((p, i) => Array.from({length: M}, (_, k) => p.map((v, m) => lerp(v, L[i + 1][m], k / M)))).concat([L[L.length - 1]]);
  const E = dense(OPEN_E), J = dense(OPEN_J), at = (k, lift = 0) => E.map((p, i) => { const q = p.map((v, m) => lerp(v, J[i][m], k)); q[0] -= lift; return q; });
  const both = (rings) => {
    const pos = [];
    for (const s of [1, -1]) for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i + 1 < rings[j].length; i++) {
      const [a, b, c, d] = [rings[j][i], rings[j + 1][i], rings[j + 1][i + 1], rings[j][i + 1]].map(([x, y, z]) => [x, y, z * s]);
      pos.push(...(s > 0 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...c, ...b, ...a, ...d, ...c]));
    }
    return pos;
  };
  const black = std('#1b1c1e', 0.85), front = J.map((p) => [-1.34, Math.max(p[1], 0.98), 0.645]);
  const top = J.slice(0, 7 * M + 1), n = top.length;
  return [
    mesh(geoOf(both([at(0), at(0.16)]), 0.7), paint),
    mesh(geoOf(both([at(0.16), at(0.17, 0.011), at(0.21, 0.014), at(0.25, 0.011), at(0.26)]), 1.2), std('#0c0d0e', 0.9)), // 橡膠條
    mesh(geoOf(both([at(0.16), at(0.6), at(1)]), 0.7), black),
    mesh(geoOf([...both([dense(PILLAR_A), dense(PILLAR_B)]), ...both([top, front.slice(0, n)])], 0.7), black), // D 柱的末端、後車廂側牆上面那一塊
  ];
}
