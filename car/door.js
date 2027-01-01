// 車門的內側和門邊：下載的模型只有一片外皮加一片懸空的內板，門一打開看得到中間是空的。
// 這裡照外皮量到的輪廓，一圈一圈往車裡縮，做出烤漆門邊、橡膠防水條、內框，再裝上內飾板、扶手、氣氛燈、門鎖和絞鍊
// （照新款 Model Y 實車照片：黑色窗台、一條藍色氣氛燈、灰色織布、淺灰飾板、彎彎的黑色扶手、下面黑色置物袋）。
// 座標和 model.js 一樣（x 往車頭、y 往上、z 往外）；左邊的門把 z 反過來。
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

// 外皮的輪廓 [x, y, z]：下緣（後→前）、前緣（下→上）、上緣（後→前）、後緣（下→上）
const FRONT = {
  bottom: [[-0.204, 0.314, 0.874], [0.194, 0.305, 0.882], [0.717, 0.294, 0.894], [0.956, 0.289, 0.9]],
  front: [[0.956, 0.289, 0.9], [0.961, 0.327, 0.909], [0.97, 0.395, 0.923], [0.98, 0.483, 0.934], [0.989, 0.56, 0.941], [0.995, 0.691, 0.937], [0.995, 0.773, 0.93], [0.991, 0.861, 0.915], [0.984, 0.933, 0.893], [0.975, 0.991, 0.867], [0.968, 1.018, 0.845], [0.946, 1.059, 0.799]],
  top: [[-0.273, 1.122, 0.824], [-0.172, 1.117, 0.824], [0.024, 1.107, 0.823], [0.436, 1.085, 0.818], [0.946, 1.059, 0.799]],
  rear: [[-0.204, 0.314, 0.874], [-0.199, 0.34, 0.88], [-0.191, 0.399, 0.893], [-0.178, 0.5, 0.926], [-0.179, 0.593, 0.91], [-0.187, 0.701, 0.914], [-0.202, 0.847, 0.917], [-0.214, 0.943, 0.914], [-0.23, 0.99, 0.894], [-0.242, 1.025, 0.873], [-0.26, 1.085, 0.84], [-0.273, 1.122, 0.824]],
};
const REAR = {
  bottom: [[-0.929, 0.325, 0.919], [-0.669, 0.322, 0.893], [-0.432, 0.318, 0.883], [-0.208, 0.314, 0.874]],
  front: [[-0.208, 0.314, 0.874], [-0.203, 0.345, 0.881], [-0.196, 0.399, 0.893], [-0.183, 0.5, 0.926], [-0.184, 0.594, 0.91], [-0.192, 0.702, 0.914], [-0.206, 0.847, 0.917], [-0.219, 0.943, 0.914], [-0.234, 0.99, 0.894], [-0.246, 1.023, 0.875], [-0.265, 1.085, 0.84], [-0.277, 1.122, 0.823]],
  top: [[-1.255, 1.197, 0.735], [-1.168, 1.188, 0.744], [-1.04, 1.175, 0.756], [-0.914, 1.166, 0.768], [-0.6, 1.143, 0.795], [-0.277, 1.122, 0.823]],
  rear: [[-0.929, 0.325, 0.919], [-0.936, 0.405, 0.932], [-0.95, 0.489, 0.943], [-0.983, 0.582, 0.95], [-1.026, 0.661, 0.952], [-1.089, 0.728, 0.954], [-1.155, 0.782, 0.956], [-1.221, 0.812, 0.958], [-1.245, 0.884, 0.95], [-1.261, 0.945, 0.929], [-1.274, 0.996, 0.914], [-1.29, 1.056, 0.885], [-1.306, 1.112, 0.856], [-1.299, 1.137, 0.805], [-1.288, 1.159, 0.755], [-1.276, 1.175, 0.746], [-1.255, 1.197, 0.735]],
};
const Z_IN = 0.765; // 內框那一面
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 一扇門的骨架：任意往內縮 d 公尺的輪廓、門板面上任一點 */
function frameOf(C) {
  // 逆時針一整圈（從車外的 +z 往裡看）：下、前、上（反過來）、後（反過來）
  const loop = [], tag = [];
  const push = (list, name) => list.slice(0, -1).forEach((p) => (loop.push(p), tag.push(name)));
  push(C.bottom, 'bottom');
  push(C.front, 'front');
  push([...C.top].reverse(), 'top');
  push([...C.rear].reverse(), 'rear');
  const n = loop.length;
  const N = loop.map((p, i) => { // 每一邊朝門裡面的方向
    const q = loop[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
    return [-dy / l, dx / l];
  });
  /** 每一邊往內推 d，相鄰兩邊的交點就是新的角；上緣（窗台）只縮一點點，讓內飾板的窗台蓋到玻璃旁邊 */
  const inset = (d) => loop.map((p, i) => {
    const j = (i + n - 1) % n, a = N[j], b = N[i], da = d * (tag[j] === 'top' ? 0.12 : 1), db = d * (tag[i] === 'top' ? 0.12 : 1);
    const det = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(det) < 0.02) return [p[0] + (a[0] * da + b[0] * db) / 2, p[1] + (a[1] * da + b[1] * db) / 2, p[2]];
    return [p[0] + (da * b[1] - db * a[1]) / det, p[1] + (a[0] * db - b[0] * da) / det, p[2]];
  });
  // 沿著一圈切細：每一邊大約 1.5 公分一段，所有圈都用同一組位置，才能一圈一圈接起來
  const at = [];
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % n], k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.015));
    for (let s = 0; s < k; s++) at.push([i, s / k]);
  });
  const ring = (d, z) => {
    const R = inset(d);
    return at.map(([i, t]) => { const a = R[i], b = R[(i + 1) % n], zo = lerp(a[2], b[2], t); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), z(zo)]; });
  };
  return {inset, ring, at, tag, n, loop};
}
const zIn = (zo) => Math.min(Z_IN, zo - 0.058);

/** 把一圈圈的點接成面；only：只留哪幾邊 */
function bands(rings, at, only, tag) {
  const pos = [], m = at.length;
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < m; i++) {
      if (!only(tag[at[i][0]])) continue;
      const j = (i + 1) % m, A = rings[r], B = rings[r + 1];
      pos.push(...A[i], ...B[j], ...A[j], ...A[i], ...B[i], ...B[j]);
    }
  }
  return pos;
}

export function doorInner(rear, side, {mat, mesh, merge, rbox, canvasTex, paint}) {
  const C = rear ? REAR : FRONT, F = frameOf(C), out = [];
  /** 位置陣列 → 幾何：左邊的門鏡射；夾角大的邊保持銳利 */
  const geo = (pos, crease = 0.6) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return finish(g, crease);
  };
  const finish = (g, crease) => {
    let o = g.index ? g.toNonIndexed() : g;
    if (side < 0) {
      const p = o.attributes.position.array, nn = o.attributes.normal?.array;
      for (let i = 0; i < p.length; i += 9) {
        for (const a of [p, nn]) {
          if (!a) continue;
          for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
          a[i + 2] *= -1; a[i + 5] *= -1; a[i + 8] *= -1;
        }
      }
    }
    if (crease) o = toCreasedNormals(o, crease);
    o.computeBoundingBox();
    o.computeBoundingSphere();
    return o;
  };
  const add = (g, m) => { const o = mesh(g, m); out.push(o); return o; };
  const std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({color, roughness, side: THREE.DoubleSide, ...o});
  const M = {soft: std('#26272a', 0.82), lower: std('#222326', 0.88), cloth: std('#85878a', 0.95), light: std('#c6c7c6', 0.6), rubber: std('#0d0e0f', 0.85), dark: std('#0a0b0c', 0.95), steel: std('#8b9096', 0.38, {metalness: 0.85}), gloss: std('#0c0d0f', 0.28)};

  // ---- 門邊：烤漆的翻邊 → 放橡膠條的台階 → 往車裡的牆 → 內框 ----
  const notTop = (t) => t !== 'top', isTop = (t) => t === 'top';
  const rings = [
    F.ring(0.0012, (z) => z - 0.001), F.ring(0.0025, (z) => z - 0.03), F.ring(0.006, (z) => z - 0.036), F.ring(0.03, (z) => z - 0.04),
    F.ring(0.035, (z) => Math.min(z - 0.044, zIn(z) + 0.012)), F.ring(0.041, (z) => zIn(z) + 0.003), F.ring(0.047, zIn), F.ring(0.062, zIn),
  ];
  add(geo(bands(rings, F.at, notTop, F.tag)), paint);
  add(geo(bands([F.ring(0.011, (z) => z - 0.036), F.ring(0.013, (z) => z - 0.047), F.ring(0.018, (z) => z - 0.051), F.ring(0.023, (z) => z - 0.047), F.ring(0.025, (z) => z - 0.038)], F.at, notTop, F.tag), 1.2), M.rubber);

  // ---- 內飾板 ----
  const T = 0.026, edge = 0.06; // 飾板厚度、離門邊多遠
  const trimZ = (z) => zIn(z) - T;
  add(geo([
    ...bands([F.ring(0.052, (z) => zIn(z) + 0.004), F.ring(0.052, (z) => zIn(z) - T * 0.6), F.ring(0.0545, (z) => zIn(z) - T * 0.88), F.ring(edge, trimZ), F.ring(edge + 0.008, (z) => trimZ(z) + 0.003)], F.at, notTop, F.tag),
    ...bands([F.ring(0, (z) => z - 0.002), F.ring(0.03, (z) => zIn(z) + 0.012), F.ring(0.052, (z) => zIn(z) - T * 0.6), F.ring(0.0545, (z) => zIn(z) - T * 0.88), F.ring(edge, trimZ), F.ring(edge + 0.008, (z) => trimZ(z) + 0.003)], F.at, isTop, F.tag),
  ], 0.9), M.soft);
  // （最後一圈再往裡、往下伸一點，墊在板面下面，接縫才不會透光）
  // 板面：四條邊圍起來的曲面，v 是高度（0 下緣、1 窗台），u 是前後（0 後、1 前）
  const I = F.inset(edge).map((p) => [p[0], p[1], trimZ(p[2])]);
  const nb = C.bottom.length - 1, nf = C.front.length - 1, nt = C.top.length - 1, get = (i) => I[i % F.n];
  const chain = (a, k) => Array.from({length: k + 1}, (_, i) => get(a + i));
  const E = {b: chain(0, nb), f: chain(nb, nf), t: chain(nb + nf, nt).reverse(), r: chain(nb + nf + nt, F.n - nb - nf - nt).reverse()};
  const walk = (L, ax) => (k) => {
    const w = lerp(L[0][ax], L[L.length - 1][ax], k);
    let i = 0;
    while (i < L.length - 2 && w > L[i + 1][ax]) i++;
    const s = (w - L[i][ax]) / (L[i + 1][ax] - L[i][ax]);
    return L[i].map((q, m) => lerp(q, L[i + 1][m], Math.min(1, Math.max(0, s))));
  };
  const eb = walk(E.b, 0), et = walk(E.t, 0), er = walk(E.r, 1), ef = walk(E.f, 1);
  const c00 = E.b[0], c10 = E.b[nb], c01 = E.t[0], c11 = E.t[nt];
  const bulge = (u, v) => 0.014 * smooth(0, 0.12, u) * smooth(0, 0.12, 1 - u) * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.8;
  const surf = (u, v, h = 0) => {
    const b = eb(u), t = et(u), l = er(v), r = ef(v);
    const p = [0, 1, 2].map((k) => (1 - v) * b[k] + v * t[k] + (1 - u) * l[k] + u * r[k] - ((1 - u) * (1 - v) * c00[k] + u * (1 - v) * c10[k] + (1 - u) * v * c01[k] + u * v * c11[k]));
    p[2] -= bulge(u, v) + h;
    return p;
  };
  /** 一條飾板：v 從 lo(u) 到 hi(u)，中間鼓 h、上下邊緣收圓，接縫看得到一條細溝 */
  const U = 72;
  const strip = (lo, hi, h, rows) => {
    const pos = [], pt = (i, j) => { const u = i / U, w = j / rows, e = Math.min(1, Math.min(w, 1 - w) * rows * 0.5); return surf(u, lerp(lo(u), hi(u), w), h * Math.sqrt(1 - (1 - e) ** 2)); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < U; i++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    return geo(pos, 0.9);
  };
  const c = (k) => () => k;
  const lightLo = rear ? (u) => 0.46 + 0.1 * u : (u) => 0.44 + 0.13 * u * u;
  add(strip(c(0), lightLo, 0.003, 26), M.lower);
  add(strip(lightLo, c(0.79), 0.006, 18), M.light);
  add(strip(c(0.79), c(0.9), 0.003, 8), M.cloth);
  add(strip(c(0.9), c(1), 0.006, 8), M.soft);
  {
    const pts = Array.from({length: 40}, (_, i) => new THREE.Vector3(...surf(0.012 + (i / 39) * 0.976, 0.9, 0.003)));
    add(finish(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0028, 6)), mat.lamp('#7fb3ff', 'ambient', 2.6));
  }
  /** 門板面上 (x, y) 那一點的 z：從 u、v 反推 */
  const zW = et(1)[0] - et(0)[0], zH = c11[1] - c10[1], zMemo = new Map();
  const zAt = (x, y) => {
    const key = x + ',' + y, old = zMemo.get(key); // 扶手一圈 19 點問的是同一個位置
    if (old !== undefined) return old;
    let u = 0.5, v = 0.5, p;
    for (let k = 0; k < 14; k++) {
      p = surf(u, v);
      const u2 = Math.min(1, Math.max(0, u + (x - p[0]) / zW)), v2 = Math.min(1, Math.max(0, v + (y - p[1]) / zH));
      if (u2 === u && v2 === v) break; // 不會再動了
      (u = u2), (v = v2);
    }
    zMemo.set(key, p[2]);
    return p[2];
  };

  // ---- 扶手：前面高高的拉手，往後彎下來變成平的扶手 ----
  const path = new THREE.CatmullRomCurve3((rear
    ? [[-0.36, 0.915], [-0.42, 0.9], [-0.5, 0.84], [-0.58, 0.79], [-0.7, 0.768], [-0.86, 0.762], [-1.0, 0.762]]
    : [[0.53, 0.89], [0.47, 0.878], [0.37, 0.815], [0.27, 0.757], [0.14, 0.732], [-0.02, 0.724], [-0.13, 0.722]]).map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const armPt = (s, th, grow = 0) => {
    const p = path.getPointAt(s), t = path.getTangentAt(s), cap = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - s / 0.05) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (1 - s) / 0.05) ** 2));
    const h = lerp(0.024, 0.031, smooth(0.2, 0.6, s)) * lerp(0.35, 1, cap) + grow, d = (lerp(0.05, 0.072, smooth(0.2, 0.65, s)) * cap) + grow;
    const pow = (q) => Math.sign(q) * Math.abs(q) ** 0.5, y = pow(Math.sin(th)) * h, z = pow(Math.cos(th)) * d;
    // 垂直路徑的方向（在門板平面上），th = +90° 朝上
    const nx = t.y, ny = -t.x, x0 = p.x + nx * y, y0 = p.y + ny * y;
    return [x0, y0, zAt(p.x, p.y) + 0.006 - z];
  };
  {
    const pos = [], S = 60, A = 18, G = [];
    for (let i = 0; i <= S; i++) G.push(Array.from({length: A + 1}, (_, j) => armPt(i / S, (j / A - 0.5) * Math.PI)));
    for (let i = 0; i < S; i++) for (let j = 0; j < A; j++) pos.push(...G[i][j], ...G[i + 1][j + 1], ...G[i + 1][j], ...G[i][j], ...G[i][j + 1], ...G[i + 1][j + 1]);
    add(geo(pos, 1.0), std('#17181a', 0.62));
    // 縫線
    const st = [];
    for (let i = 0; i < 62; i++) {
      const a = armPt(0.06 + i * 0.0145, 0.62, 0.0004), b = armPt(0.06 + (i + 0.6) * 0.0145, 0.62, 0.0004);
      const A2 = new THREE.Vector3(...a), B2 = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(0.0007, 0.0007, A2.distanceTo(B2), 4);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B2.clone().sub(A2).normalize()));
      g.translate(...A2.add(B2).multiplyScalar(0.5).toArray());
      st.push(g);
    }
    add(finish(merge(st)), std('#a9abad', 0.8));
  }
  // 扶手上面：開窗戶的按鍵（駕駛座四個，其他一個）；拉手最上面：開門的按鈕
  {
    const keys = [], plate = [];
    const put = (list, s, w, t, d, lift, dz = 0) => {
      const p = armPt(s, Math.PI / 2), tan = path.getTangentAt(s), q = path.getPointAt(s), g = rbox(w, t, d, Math.min(t, d) * 0.3, 2);
      g.rotateZ(Math.atan2(-tan.y, -tan.x));
      const n = [tan.y, -tan.x];
      g.translate(p[0] + n[0] * lift, p[1] + n[1] * lift, zAt(q.x, q.y) - 0.034 + dz);
      list.push(g);
    };
    const four = !rear && side < 0;
    put(plate, 0.72, four ? 0.115 : 0.075, 0.006, 0.05, 0.001);
    for (const [ds, dz] of four ? [[-0.035, -0.011], [-0.035, 0.012], [0.035, -0.011], [0.035, 0.012]] : [[0, 0]]) put(keys, 0.72 + ds, 0.036, 0.007, four ? 0.018 : 0.026, 0.005, dz);
    put(plate, 0.13, 0.05, 0.006, 0.034, 0.001, 0.004);
    add(finish(merge(plate)), M.gloss);
    add(finish(merge(keys)), std('#2b2d30', 0.45));
  }
  // ---- 置物袋：橢圓形的開口，外面一圈凸起來的邊；前門前下角是喇叭 ----
  const drape = (g, lift) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, zAt(p.getX(i), p.getY(i)) - lift);
    return g;
  };
  {
    const [x0, x1, y0, y1] = rear ? [-0.82, -0.36, 0.445, 0.585] : [-0.06, 0.6, 0.42, 0.575];
    const r = (y1 - y0) / 2, S = new THREE.Shape();
    S.moveTo(x0 + r, y0);
    S.lineTo(x1 - r, y0);
    S.absarc(x1 - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
    S.lineTo(x0 + r, y1);
    S.absarc(x0 + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5);
    const rim = S.getSpacedPoints(64).slice(0, 64).map((p) => new THREE.Vector3(p.x, p.y, zAt(p.x, p.y) - 0.005));
    // 開口的面切成一格一格，才會貼著門板的弧度
    const g = [], K = 40;
    for (let i = 0; i < K; i++) {
      const X = (k) => lerp(x0 + 0.002, x1 - 0.002, k / K), H = (x) => { const e = Math.max(0, x0 + r - x, x - (x1 - r)); return Math.sqrt(Math.max(0, r * r - e * e)); };
      const a = X(i), b = X(i + 1), ym = y0 + r;
      for (let j = 0; j < 6; j++) {
        const Y = (x, k) => ym + H(x) * (k / 3 - 1), q = (x, k) => { const y = Y(x, k); return [x, y, zAt(x, y) - 0.0045]; };
        g.push(...q(a, j), ...q(b, j + 1), ...q(b, j), ...q(a, j), ...q(a, j + 1), ...q(b, j + 1));
      }
    }
    add(geo(g), M.dark);
    add(finish(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 120, 0.0075, 8, true)), M.soft);
    // 袋口前面的擋板：下半截蓋著，東西才不會掉出來
    const f = [];
    for (let i = 0; i < K; i++) {
      const X = (k) => lerp(x0 + 0.012, x1 - 0.012, k / K), H = (x) => { const e = Math.max(0, x0 + r - x, x - (x1 - r)); return Math.sqrt(Math.max(0, r * r - e * e)); };
      const bow = (x, w) => 0.03 * Math.sqrt(Math.max(0, 1 - (Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 4)) * smooth(0, 0.7, w) + 0.006;
      const q = (x, w) => { const lo = y0 + r - H(x), y = lerp(lo, Math.max(lo, y0 + r * 1.15), w); return [x, y, zAt(x, y) - bow(x, w)]; };
      for (let j = 0; j < 8; j++) f.push(...q(X(i), j / 8), ...q(X(i + 1), (j + 1) / 8), ...q(X(i + 1), j / 8), ...q(X(i), j / 8), ...q(X(i), (j + 1) / 8), ...q(X(i + 1), (j + 1) / 8));
    }
    add(geo(f, 1.0), M.lower);
  }
  if (!rear) {
    const tex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#1b1c1e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#050506';
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { g.beginPath(); g.arc(x * 8 + (y % 2) * 4 + 2, y * 8 + 4, 2.3, 0, 7); g.fill(); }
    });
    const d = new THREE.RingGeometry(0.0001, 0.078, 40, 6);
    d.translate(0.775, 0.47, 0);
    add(finish(drape(d, 0.005), 0.9), new THREE.MeshStandardMaterial({map: tex, roughness: 0.85, side: THREE.DoubleSide}));
    const ring = Array.from({length: 48}, (_, i) => { const a = (i / 48) * Math.PI * 2, x = 0.775 + Math.cos(a) * 0.08, y = 0.47 + Math.sin(a) * 0.08; return new THREE.Vector3(x, y, zAt(x, y) - 0.004); });
    add(finish(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 96, 0.0035, 6, true)), M.soft);
  }

  // ---- 門邊上的五金：後緣的門鎖、前緣的兩個絞鍊 ----
  {
    const onWall = (L, y, d) => { // 門邊的牆在高度 y 的位置和方向
      let i = 0;
      while (i < L.length - 2 && y > L[i + 1][1]) i++;
      const a = L[i], b = L[i + 1], k = (y - a[1]) / (b[1] - a[1]), s = L === C.front ? -1 : 1;
      return {x: lerp(a[0], b[0], k) + s * d, y, rot: -Math.atan2(b[0] - a[0], b[1] - a[1]), zo: lerp(a[2], b[2], k)};
    };
    const block = (w, sx, sy, sz, z, dx = 0, dy = 0, r = 0.002) => {
      const g = rbox(sx, sy, sz, r, 2);
      g.translate(dx, dy, 0);
      g.rotateZ(w.rot);
      g.translate(w.x, w.y, z);
      return g;
    };
    const w = onWall(C.rear, rear ? 0.9 : 0.74, 0.033), z = (w.zo - 0.04 + zIn(w.zo)) / 2;
    const steel = [block(w, 0.005, 0.1, 0.05, z)], slot = [block(w, 0.007, 0.03, 0.03, z - 0.008)];
    for (const [dy, dz] of [[0.036, 0.014], [-0.036, 0.014], [0, 0.018]]) {
      const s = new THREE.CylinderGeometry(0.006, 0.006, 0.009, 12);
      s.rotateZ(Math.PI / 2);
      s.translate(0, dy, 0);
      s.rotateZ(w.rot);
      s.translate(w.x, w.y, z + dz);
      steel.push(s);
    }
    for (const y of [0.52, 0.86]) {
      const h = onWall(C.front, y, 0.026), hz = (h.zo - 0.04 + zIn(h.zo)) / 2;
      steel.push(block(h, 0.018, 0.075, 0.055, hz));
      const pin = new THREE.CylinderGeometry(0.008, 0.008, 0.09, 14);
      pin.translate(h.x + 0.008, h.y, hz + 0.02);
      steel.push(pin);
    }
    add(finish(merge(steel)), M.steel);
    add(finish(merge(slot)), M.dark);
  }
  return out;
}
