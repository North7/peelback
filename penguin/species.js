// 六種企鵝。骨頭、內臟、羽片的位置都用皇帝企鵝的那一份，換種類時照每一種的比例把形狀拉一拉（warp）；
// 花紋、嘴巴、腳的顏色另外有自己的檔案（tools/penguin_species.py 做的），選到哪一種才下載哪一種。
import K_BIN from './sk/king/sp.bin';
import K_META from './sk/king/sp.json';
import K_F from './sk/king/feather.jpg';
import K_FS from './sk/king/feather_s.jpg';
import K_S from './sk/king/skin.jpg';
import K_SN from './sk/king/skin_n.jpg';
import G_BIN from './sk/gentoo/sp.bin';
import G_META from './sk/gentoo/sp.json';
import G_F from './sk/gentoo/feather.jpg';
import G_FS from './sk/gentoo/feather_s.jpg';
import G_S from './sk/gentoo/skin.jpg';
import G_SN from './sk/gentoo/skin_n.jpg';
import A_BIN from './sk/adelie/sp.bin';
import A_META from './sk/adelie/sp.json';
import A_F from './sk/adelie/feather.jpg';
import A_FS from './sk/adelie/feather_s.jpg';
import A_S from './sk/adelie/skin.jpg';
import A_SN from './sk/adelie/skin_n.jpg';
import B_BIN from './sk/african/sp.bin';
import B_META from './sk/african/sp.json';
import B_F from './sk/african/feather.jpg';
import B_FS from './sk/african/feather_s.jpg';
import B_S from './sk/african/skin.jpg';
import B_SN from './sk/african/skin_n.jpg';
import L_BIN from './sk/little/sp.bin';
import L_META from './sk/little/sp.json';
import L_F from './sk/little/feather.jpg';
import L_FS from './sk/little/feather_s.jpg';
import L_S from './sk/little/skin.jpg';
import L_SN from './sk/little/skin_n.jpg';

export const FILES = {
  king: {bin: K_BIN, meta: K_META, feather: K_F, small: K_FS, skin: K_S, skinN: K_SN},
  gentoo: {bin: G_BIN, meta: G_META, feather: G_F, small: G_FS, skin: G_S, skinN: G_SN},
  adelie: {bin: A_BIN, meta: A_META, feather: A_F, small: A_FS, skin: A_S, skinN: A_SN},
  african: {bin: B_BIN, meta: B_META, feather: B_F, small: B_FS, skin: B_S, skinN: B_SN},
  little: {bin: L_BIN, meta: L_META, feather: L_F, small: L_FS, skin: L_S, skinN: L_SN},
};

// 身形（和皇帝企鵝比，總高先拉成一樣高，真正的高矮在「比身高」才看得到）：
// head 頭的大小；foot 腳的大小；deep／wide 身體前後、左右的厚度，由下到上四個高度（腳邊、肚子、胸口、脖子）；
// wingL／wingW 翅膀的長、寬；tailL 尾巴多長、tailUp 尾巴往上翹幾度；lean 上半身往前多少（公尺）
export const SHAPE = {
  king: {head: 1.0, foot: 1.0, deep: [0.96, 0.976, 0.937, 0.90], wide: [0.97, 0.946, 0.91, 0.90], wingL: 1.04, wingW: 1.0, tailL: 1.15, tailUp: 3, lean: 0},
  gentoo: {head: 1.16, foot: 1.15, deep: [1.05, 1.06, 1.04, 1.12], wide: [1.02, 1.06, 1.04, 1.1], wingL: 1.08, wingW: 1.12, tailL: 1.75, tailUp: 15, lean: 0.034},
  adelie: {head: 1.2, foot: 1.15, deep: [1.08, 1.12, 1.1, 1.18], wide: [1.06, 1.12, 1.1, 1.18], wingL: 1.08, wingW: 1.16, tailL: 1.7, tailUp: 14, lean: 0.024},
  african: {head: 1.28, foot: 1.21, deep: [1.06, 1.05, 1.08, 1.2], wide: [1.04, 1.06, 1.08, 1.2], wingL: 1.12, wingW: 1.15, tailL: 0.95, tailUp: 5, lean: 0.032},
  little: {head: 1.54, foot: 1.35, deep: [1.18, 1.39, 1.33, 1.28], wide: [1.19, 1.37, 1.28, 1.30], wingL: 1.05, wingW: 1.2, tailL: 0.7, tailUp: 5, lean: 0.075},
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
const curve = (ys, vs, y) => {
  if (y <= ys[0]) return vs[0];
  for (let i = 1; i < ys.length; i++) if (y < ys[i]) return vs[i - 1] + (vs[i] - vs[i - 1]) * ss(ys[i - 1], ys[i], y);
  return vs[vs.length - 1];
};
/** 身體坐低一點：真的企鵝站著時肚子的羽毛幾乎垂到腳背，腿只露出短短一截，羽毛在腳跟散開，尾巴碰到地。
 *  建模時腿露太長，像兩根柱子；這裡把身體下半段往下垂（腳不動）。就地改 p、法線 n、沿表面的方向 t。 */
const LOW = 0.05, STILL = ['feet', 'chick', 'head', 'beak', 'eyes'];
const RUMP = ['back', 'belly', 'down', 'fat'], TD = [-0.6, -0.8]; // 尾巴朝哪裡長（往後下方）
export function settle(part, leg, p, n, t) {
  const wing = part === 'wings' || part === 'wingBones';
  if (STILL.includes(part) || (p[1] > 0.5 && !wing)) return;
  const move = (q) => {
    let [x, y, z] = q;
    if (wing) {
      // 翅膀：肩膀窄、手肘那裡最寬，前緣往前鼓，越往翼尖越窄、微微往後彎，中段順著身體鼓出去、尖端收回來
      const u = clamp((0.8 - y) / 0.516, 0, 1), c = curve([0, 0.2, 0.42, 0.7, 0.9, 1], [0.84, 1.02, 1.04, 0.84, 0.62, 0.5], u);
      return [0.004 + (x - 0.004) * c + 0.014 * Math.sin(Math.PI * u) - 0.034 * u ** 3, y, z + Math.sign(z) * (0.006 * Math.sin(Math.PI * u) - 0.012 * u * u)];
    }
    if (leg) {
      // 上面往外張開接到肚子，像倒過來的錐子；最下面的羽毛在腳跟散開
      const g = 1 - ss(0.022, 0.06, y), up = ss(0.045, 0.115, y) * (1 - ss(0.14, 0.22, y)), cz = 0.07 * Math.sign(z), k = 1 + 0.1 * g + 0.34 * up;
      return [-0.004 + (x + 0.004) * k - 0.004 * g, y - 0.014 * g, cz + (z - cz) * k];
    }
    if (RUMP.includes(part)) {
      // 屁股往尾巴的方向收成一個尖尖的錐形，羽毛順著包住尾巴的根部
      const a = x + 0.092, b = y - 0.155, r = 0.062 * Math.exp(-((z / 0.055) ** 2) - (a * a + b * b) / 0.048 ** 2);
      (x += TD[0] * r), (y += TD[1] * r);
    } else if (part === 'tail') {
      // 上下兩層尾羽併攏成一片，根部收窄
      const a = x + 0.087, b = y - 0.177, l = a * TD[0] + b * TD[1], h = a * TD[1] - b * TD[0];
      (x = -0.087 + l * TD[0] + h * 0.45 * TD[1]), (y = 0.177 + l * TD[1] - h * 0.45 * TD[0]), (z *= 0.72 + 0.2 * ss(0.03, 0.15, l));
    }
    let d = LOW * (1 - ss(0.1, 0.48, y));
    if (part === 'legBones' || part === 'legMuscle') d *= ss(0.05, 0.22, y); // 腳踝留在原地
    else if (part === 'tail') d *= 0.86;
    const w = part === 'tail' || part === 'tailBone' ? 1 : 1 + 0.06 * (1 - ss(0.12, 0.4, y));
    return [x * w, y - d, z * w];
  };
  const a = move(p), h = 1e-3;
  for (const [v, tangent] of [[t, true], [n, false]]) {
    if (!v) continue;
    // 往上一點點、往旁邊一點點各差多少：方向跟著形狀變
    const J = [0, 1, 2].map((i) => { const q = [...p]; q[i] += h; return move(q).map((c, r) => (c - a[r]) / h); });
    if (tangent) {
      const o = [0, 1, 2].map((r) => J[0][r] * v[0] + J[1][r] * v[1] + J[2][r] * v[2]);
      (v[0] = o[0]), (v[1] = o[1]), (v[2] = o[2]);
    } else {
const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const A = X(J[1], J[2]), B = X(J[2], J[0]), C = X(J[0], J[1]), o = [0, 1, 2].map((r) => A[r] * v[0] + B[r] * v[1] + C[r] * v[2]), l = Math.hypot(...o) || 1;
      (v[0] = o[0] / l), (v[1] = o[1] / l), (v[2] = o[2] / l);
    }
  }
  (p[0] = a[0]), (p[1] = a[1]), (p[2] = a[2]);
}

const TOP = 1.05, A0 = -0.1, A1 = 1.2, N = 520;
const WING = [0, 0.79], TAIL = [-0.075, 0.125]; // 肩膀、尾巴根部
/** 身體前後的中線（皇帝企鵝的側面量的） */
const mid = (y) => curve([0, 0.1, 0.3, 0.6, 0.8, 0.9, 1], [-0.01, -0.01, 0.0, 0.015, 0.03, 0.045, 0.05], y);

const FOOT = ['feet', 'legs', 'legBones', 'legMuscle', 'chick']; // 這些照腳的大小放大
/** 做一個變形：pt(part, p, n) 就地改 p（和法線 n）；y(h) 只算高度。沒有 SHAPE（皇帝企鵝）就什麼都不改。 */
export function makeWarp(id) {
  const s = SHAPE[id];
  if (!s) return null;
  // 高度：每一段拉長多少的比例。頭、腳照自己的大小，中間那一段補到總高一樣
  const w = (y) => [ss(0.86, 0.93, y), 1 - ss(0.07, 0.16, y)];
  const dy = (A1 - A0) / N;
  let fixed = 0, free = 0;
  for (let i = 0; i < N; i++) {
    const y = A0 + (i + 0.5) * dy;
    if (y < 0 || y > TOP) continue;
    const [h, f] = w(y);
    fixed += (h * s.head + f * s.foot) * dy;
    free += (1 - h - f) * dy;
  }
  const body = (TOP - fixed) / free;
  const T = {};
  for (const k of ['H', 'dH', 'X', 'dX', 'C', 'dC', 'kx', 'dkx', 'kz', 'dkz', 'bx', 'dbx', 'bz', 'dbz']) T[k] = new Float32Array(N + 1);
  let H = 0;
  for (let i = 0; i <= N; i++) {
    const y = A0 + i * dy, [h, f] = w(y);
    T.dH[i] = h * s.head + f * s.foot + (1 - h - f) * body;
    T.H[i] = H;
    H += (() => { const [a, b] = w(y + dy / 2); return (a * s.head + b * s.foot + (1 - a - b) * body) * dy; })();
    const ys = [0.12, 0.34, 0.66, 0.85];
    const kx = curve(ys, s.deep, y) * (1 - h - f) + h * s.head + f * s.foot, kz = curve(ys, s.wide, y) * (1 - h - f) + h * s.head + f * (0.5 + 0.5 * s.foot);
    (T.bx[i] = curve(ys, s.deep, y) * (1 - h) + h * s.head), (T.bz[i] = curve(ys, s.wide, y) * (1 - h) + h * s.head); // 身體自己的：不跟著腳放大
    (T.kx[i] = kx), (T.kz[i] = kz), (T.C[i] = mid(y)), (T.X[i] = mid(y) + s.lean * ss(0.5, 0.95, y));
  }
  const at0 = T.H[Math.round(-A0 / dy)];
  for (let i = 0; i <= N; i++) T.H[i] -= at0;
  for (const [a, b] of [['X', 'dX'], ['C', 'dC'], ['kx', 'dkx'], ['kz', 'dkz'], ['bx', 'dbx'], ['bz', 'dbz']]) for (let i = 0; i <= N; i++) T[b][i] = (T[a][Math.min(N, i + 1)] - T[a][Math.max(0, i - 1)]) / (dy * (Math.min(N, i + 1) - Math.max(0, i - 1)));
  const get = (k, y) => {
    const u = clamp((y - A0) / dy, 0, N - 1e-3), i = u | 0;
    return T[k][i] + (T[k][i + 1] - T[k][i]) * (u - i);
  };
  const up = (s.tailUp * Math.PI) / 180, cu = Math.cos(up), su = Math.sin(up);
  const J = {};
  /** p＝[x,y,z]；n＝法線（可省略）；ts＝沿著表面的方向（可省略，羽片用） */
  const pt = (part, p, n, t) => {
    if (part === 'wings' || part === 'wingBones') {
      // 先在原來的身體上把翅膀拉長、加寬，再跟著身體變
      const wx = 0.004;
      p[0] = wx + (p[0] - wx) * s.wingW;
      p[1] = WING[1] + (p[1] - WING[1]) * s.wingL;
      if (n) (n[0] /= s.wingW), (n[1] /= s.wingL);
      if (t) (t[0] *= s.wingW), (t[1] *= s.wingL);
    } else if (part === 'tail') {
      const k = ss(0, 0.05, TAIL[0] - p[0]);
      const dx = (p[0] - TAIL[0]) * (1 + (s.tailL - 1) * k), d = (p[1] - TAIL[1]) * (1 + (s.tailL - 1) * k);
      p[0] = TAIL[0] + cu * dx + su * d;
      p[1] = TAIL[1] - su * dx + cu * d;
      for (const v of [n, t]) if (v) { const a = v[0], b = v[1]; (v[0] = cu * a + su * b), (v[1] = -su * a + cu * b); }
    } else if (up > 0.01 && RUMP.includes(part)) {
      // 尾巴翹起來，包住根部的羽毛也跟著往上抬
      const g = 1.7 * up * Math.exp(-((p[2] / 0.07) ** 2) - ((p[0] + 0.125) ** 2 + (p[1] - 0.075) ** 2) / 0.055 ** 2), c = Math.cos(g), e = Math.sin(g), dx = p[0] - TAIL[0], d = p[1] - TAIL[1];
      p[0] = TAIL[0] + c * dx + e * d;
      p[1] = TAIL[1] - e * dx + c * d;
      for (const v of [n, t]) if (v) { const a = v[0], b = v[1]; (v[0] = c * a + e * b), (v[1] = -e * a + c * b); }
    }
    const [x, y, z] = p;
    const f = part === 'legs' ? 1 - ss(0.035, 0.1, y) : FOOT.includes(part) ? 1 : 0; // 褲管下面跟腳、上面跟身體
    const two = (k, h) => get(k + 'k' + h, y) * f + get(k + 'b' + h, y) * (1 - f);
    const kx = two('', 'x'), kz = two('', 'z'), hy = get('dH', y), c = get('C', y);
    const xy = get('dX', y) + two('d', 'x') * (x - c) - kx * get('dC', y), zy = two('d', 'z') * z;
    p[0] = get('X', y) + kx * (x - c);
    p[1] = get('H', y);
    p[2] = kz * z;
    if (n) {
      const a = n[0] / kx, b = n[2] / kz, e = (n[1] - xy * a - zy * b) / hy, l = Math.hypot(a, b, e) || 1;
      (n[0] = a / l), (n[1] = e / l), (n[2] = b / l);
    }
    if (t) (t[0] = kx * t[0] + xy * t[1]), (t[2] = kz * t[2] + zy * t[1]), (t[1] = hy * t[1]);
    J.k = Math.cbrt(kx * kz * hy); // 這裡平均放大多少
  };
  return {pt, y: (h) => get('H', h), J};
}
