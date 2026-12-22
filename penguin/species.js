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
  king: {head: 1.0, foot: 1.0, deep: [0.95, 0.88, 0.88, 0.92], wide: [0.94, 0.84, 0.85, 0.92], wingL: 1.04, wingW: 1.0, tailL: 1.15, tailUp: 3, lean: 0},
  gentoo: {head: 1.12, foot: 1.22, deep: [1.05, 1.06, 1.04, 1.12], wide: [1.02, 1.06, 1.04, 1.1], wingL: 1.08, wingW: 1.12, tailL: 1.75, tailUp: 15, lean: 0.004},
  adelie: {head: 1.2, foot: 1.2, deep: [1.08, 1.12, 1.1, 1.18], wide: [1.06, 1.12, 1.1, 1.18], wingL: 1.08, wingW: 1.16, tailL: 1.7, tailUp: 14, lean: 0.006},
  african: {head: 1.28, foot: 1.3, deep: [1.06, 1.05, 1.08, 1.2], wide: [1.04, 1.06, 1.08, 1.2], wingL: 1.12, wingW: 1.15, tailL: 0.95, tailUp: 5, lean: 0.01},
  little: {head: 1.5, foot: 1.35, deep: [1.14, 1.22, 1.24, 1.34], wide: [1.12, 1.2, 1.22, 1.34], wingL: 1.05, wingW: 1.2, tailL: 0.7, tailUp: 5, lean: 0.018},
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
const curve = (ys, vs, y) => {
  if (y <= ys[0]) return vs[0];
  for (let i = 1; i < ys.length; i++) if (y < ys[i]) return vs[i - 1] + (vs[i] - vs[i - 1]) * ss(ys[i - 1], ys[i], y);
  return vs[vs.length - 1];
};
const TOP = 1.05, A0 = -0.1, A1 = 1.2, N = 520;
const WING = [0, 0.79], TAIL = [-0.075, 0.165]; // 肩膀、尾巴根部
/** 身體前後的中線（皇帝企鵝的側面量的） */
const mid = (y) => curve([0, 0.1, 0.3, 0.6, 0.8, 0.9, 1], [-0.01, -0.01, 0.0, 0.015, 0.03, 0.045, 0.05], y);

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
  for (const k of ['H', 'dH', 'X', 'dX', 'C', 'dC', 'kx', 'dkx', 'kz', 'dkz']) T[k] = new Float32Array(N + 1);
  let H = 0;
  for (let i = 0; i <= N; i++) {
    const y = A0 + i * dy, [h, f] = w(y);
    T.dH[i] = h * s.head + f * s.foot + (1 - h - f) * body;
    T.H[i] = H;
    H += (() => { const [a, b] = w(y + dy / 2); return (a * s.head + b * s.foot + (1 - a - b) * body) * dy; })();
    const ys = [0.12, 0.34, 0.66, 0.85];
    const kx = curve(ys, s.deep, y) * (1 - h - f) + h * s.head + f * s.foot, kz = curve(ys, s.wide, y) * (1 - h - f) + h * s.head + f * (0.5 + 0.5 * s.foot);
    (T.kx[i] = kx), (T.kz[i] = kz), (T.C[i] = mid(y)), (T.X[i] = mid(y) + s.lean * ss(0.5, 0.95, y));
  }
  const at0 = T.H[Math.round(-A0 / dy)];
  for (let i = 0; i <= N; i++) T.H[i] -= at0;
  for (const [a, b] of [['X', 'dX'], ['C', 'dC'], ['kx', 'dkx'], ['kz', 'dkz']]) for (let i = 0; i <= N; i++) T[b][i] = (T[a][Math.min(N, i + 1)] - T[a][Math.max(0, i - 1)]) / (dy * (Math.min(N, i + 1) - Math.max(0, i - 1)));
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
    }
    const [x, y, z] = p;
    const kx = get('kx', y), kz = get('kz', y), hy = get('dH', y), c = get('C', y);
    const xy = get('dX', y) + get('dkx', y) * (x - c) - kx * get('dC', y), zy = get('dkz', y) * z;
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
