// 把身材變成一張連續的皮：場（管子、耳朵、腳趾揉在一起）→ 不等距格子上挖出表面 → 貼回表面、拉勻 → 骨頭權重、顏色、毛的長短和方向。
import {Tube, Field, noise, fbm, ss, mix, clamp, smin} from '../dino/geo.mjs';
import {KINDS} from './kinds.mjs';

/** 兩頭是圓的管子（原本的管子兩端是平切的，接到身體上會有一道痕） */
export class RTube extends Tube {
  constructor(st, o = {}) { super(st, o); this.cap = o.cap || [1, 1]; const r = this.at(0), q = this.at(this.M); this.c0 = Math.min(r[12] + r[13], 2 * r[14]) * .5 * this.cap[0]; this.c1 = Math.min(q[12] + q[13], 2 * q[14]) * .5 * this.cap[1]; for (const [k, c, s] of [[r, this.c0, -1], [q, this.c1, 1]]) for (let i = 0; i < 3; i++) { const v = k[i] + s * k[3 + i] * c; this.bb[i] = Math.min(this.bb[i], v); this.bb[i + 3] = Math.max(this.bb[i + 3], v); } }
  dist(x, y, z) {
    const f = this.closest(x, y, z), r = this.at(f, this.r), dx = x - r[0], dy = y - r[1], dz = z - r[2];
    const b = dx * r[6] + dy * r[7] + dz * r[8], a = Math.abs(dx * r[9] + dy * r[10] + dz * r[11]), e = dx * r[3] + dy * r[4] + dz * r[5];
    const h = Math.max(1e-5, b > 0 ? r[12] : r[13]), w = Math.max(1e-5, r[14]), n = b > 0 ? r[15] : r[16], A = a / w, V = Math.abs(b) / h;
    let rho = (A ** n + V ** n) ** (1 / n) || 1e-9, m = Math.min(w, h);
    this.lf = f; this.la = a; this.lb = b;
    const o = f <= 1e-6 && e < 0 ? -e / this.c0 : f >= this.M - 1e-6 && e > 0 ? e / this.c1 : 0;
    if (o > 0) { const c = f < 1 ? this.c0 : this.c1, k = Math.hypot(rho, o), gx = rho / k / (rho < .3 ? m : Math.hypot(a, b) / rho), go = o / k / c; this.rho = k; return (k - 1) / Math.max(1e-6, Math.hypot(gx, go)); }
    this.rho = rho;
    if (rho < .25) return -(1 - rho) * m;
    return Math.max((rho - 1) / (rho ** (1 - n) * Math.hypot(A ** (n - 1) / w, V ** (n - 1) / h)), -m);
  }
}
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const len3 = (a) => Math.hypot(...a);
export const nrm = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// 骨頭編號（和 animal/rig.js 一樣）
export const B = {pelvis: 0, sp1: 1, sp2: 2, sp3: 3, nk1: 4, nk2: 5, head: 6, jaw: 7, tail: 8, hind: 11, fore: 19, trunk: 29, ear: 37, lipU: 41, lipD: 42};
export const NB = 43;
export const mirror = (b) => (b >= 11 && b < 15 ? b + 4 : b >= 15 && b < 19 ? b - 4 : b >= 19 && b < 24 ? b + 5 : b >= 24 && b < 29 ? b - 5 : b === 37 || b === 38 ? b + 2 : b === 39 || b === 40 ? b - 2 : b);

/** 腿的管子：沿著關節走，轉彎的地方磨圓 */
function limb(L) {
  const at = (s) => { const i = Math.min(L.j.length - 2, Math.floor(s)), t = s - i; return lerp3(L.j[i], L.j[i + 1], t); };
  const st = L.r.map(([s, f, b, w]) => { let p = at(s); const c = Math.round(s); if (Math.abs(s - c) < .001 && c > 0 && c < 3) p = lerp3(p, lerp3(at(s - .3), at(s + .3), .5), .35); return [...p, f, b, w]; });
  return new RTube(st, {M: 200, tw: 12});
}
const poly = (P, x, y) => { // 多邊形的 2D 距離（裡面是負的）
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
};
const round = (P, n) => { let a = P; for (let k = 0; k < n; k++) { const o = []; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; o.push([p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]); } a = o; } return a; };
// 非洲象的耳朵：像一張非洲地圖。u 往後、v 往上
const EAR = round([[-.06, .30], [.10, .50], [.40, .60], [.82, .53], [1.10, .36], [1.15, .04], [1.04, -.22], [.86, -.37], [.74, -.59], [.52, -.77], [.35, -.91], [.23, -.67], [.12, -.42], [.0, -.20], [-.08, .0]], 3);

// 鼻翼、鼻道和周圍的皮膚共用一張網，鼻孔底部的深度也用來決定顏色。
export function nostril(id, x, y, z) {
  if (id === 'capy') return Math.hypot((z - .036 - .48*(y-.554))/.0108, (y-.554)/.0064, (x-.625)/.023);
  return Math.hypot((z - .0112 + .72*(y-.777))/.0066, (y-.777)/.0057, (x-.458)/.020);
}

export function makeShape(id) {
  const K = KINDS[id], body = new RTube(K.body, {M: 260, cap: K.bodyCap}), head = new RTube(K.head, {M: 200, tw: 4, cap: K.headCap}), jaw = K.jaw && new RTube(K.jaw, {M: 90, cap: K.jawCap}), hind = limb(K.hind), fore = limb(K.fore), trunk = K.trunk && new RTube(K.trunk.st, {M: 260, tw: 6}), tail = K.tail && new RTube(K.tail, {M: 80});
  const parts = [{n: 'body', tube: body, k: 0}, {n: 'head', tube: head, k: K.k * .75}, ...(jaw ? [{n: 'jaw', tube: jaw, k: K.jawK || K.k * .35}] : []), ...(trunk ? [{n: 'trunk', tube: trunk, k: .12}] : []), {n: 'hind', tube: hind, k: K.hind.k}, {n: 'fore', tube: fore, k: K.fore.k}, ...(tail ? [{n: 'tail', tube: tail, k: K.k * .3}] : [])];
  const cap = (x, y, z, a, b, ra, rb, flat = 1) => { // 一節錐形膠囊；flat 上下壓扁
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1), r = mix(ra, rb, t), qx = px - dx * t, qy = (py - dy * t) / flat, qz = pz - dz * t;
    return (Math.hypot(qx, qy, qz) - r) * (flat < 1 ? Math.max(flat, .7) : 1);
  };
  const digits = []; // [a, b, ra, rb, 揉合]
  const toes = (T, L, name) => T && T.forEach(([dz, ang, l, r], i) => {
    const a = (ang * Math.PI) / 180, b0 = L.j[3], p0 = [b0[0] - l * .15, Math.max(b0[1], r * 1.2), b0[2] + dz * .92], m = [b0[0] + Math.cos(a) * l * .5, r * 1.42, b0[2] + dz + Math.sin(a) * l * .5], e = [b0[0] + Math.cos(a) * l, r * .98, b0[2] + dz + Math.sin(a) * l];
    digits.push({n: name, i, a: p0, b: m, ra: r * .95, rb: r * 1.05, k: r * .55}, {n: name, i, a: m, b: e, ra: r * 1.05, rb: r * .86, k: r * .30, tip: true, dir: [Math.cos(a), 0, Math.sin(a)]});
  });
  toes(K.toesH, K.hind, 'hind'); toes(K.toesF, K.fore, 'fore');
  if (id === 'chimp') {
    // 手：指節撐地。手掌直直往下，手指先往前、中間那一節貼地、指尖往回收
    const M = K.fore.j[3];
    for (let i = 0; i < 4; i++) {
      const z = M[2] + (i - 1.5) * .0205, k = [0, .006, .004, -.004][i], c0 = [M[0], M[1] + .004, z], c1 = [M[0] + .036 + k, .0225, z * 1.0 + (i - 1.5) * .002], c2 = [M[0] + .006 + k, .0120, z + (i - 1.5) * .002], c3 = [M[0] - .012 + k, .024, z + (i - 1.5) * .001];
      digits.push({n: 'fore', i, a: c0, b: c1, ra: .0125, rb: .0118, k: .004}, {n: 'fore', i, a: c1, b: c2, ra: .0118, rb: .0105, k: .003}, {n: 'fore', i, a: c2, b: c3, ra: .0103, rb: .0088, k: .003, tip: true, dir: [-.6, .8, 0]});
    }
    const w = K.fore.j[2];
    digits.push({n: 'fore', i: 4, a: [w[0] + .004, w[1] - .022, w[2] - .024], b: [w[0] + .024, w[1] - .058, w[2] - .038], ra: .0125, rb: .0098, k: .010}, {n: 'fore', i: 4, a: [w[0] + .024, w[1] - .058, w[2] - .038], b: [w[0] + .032, w[1] - .088, w[2] - .036], ra: .0095, rb: .0076, k: .003, tip: true, dir: [.2, -.97, 0]});
    // 腳：大拇趾往旁邊張開，像手一樣可以抓東西
    const H = K.hind.j[3];
    for (let i = 0; i < 4; i++) { const z = H[2] + (i - 1.0) * .0190, l = [.076, .078, .072, .060][i], a = [H[0] - .012, .027, z], m = [H[0] + l * .52, .0185, z + (i - 1) * .004], e = [H[0] + l, .0115, z + (i - 1) * .006]; digits.push({n: 'hind', i, a, b: m, ra: .0135, rb: .0108, k: .006}, {n: 'hind', i, a: m, b: e, ra: .0108, rb: .0095, k: .003, tip: true, dir: [1, -.05, 0]}); }
    digits.push({n: 'hind', i: 4, a: [H[0] - .065, .030, H[2] - .020], b: [H[0] - .020, .021, H[2] - .056], ra: .0165, rb: .0130, k: .014}, {n: 'hind', i: 4, a: [H[0] - .020, .021, H[2] - .056], b: [H[0] + .022, .0140, H[2] - .066], ra: .0130, rb: .0108, k: .004, tip: true, dir: [.92, 0, -.3]});
  }
  if (K.hind.heel) { const a = K.hind.j[2], b = K.hind.j[3], r = K.hind.r.at(-2)[3]; const hp = [a[0] - K.hind.heel * .55, r * .52, a[2]]; digits.push({n: 'hind', i: 9, a: hp, b: [b[0], r * .46, b[2]], ra: r * .56, rb: r * .52, k: r * .8}); }
  for (const [n, L] of [['hind', K.hind], ['fore', K.fore]]) if (L.col) { const b = L.j[3]; digits.push({n, i: 9, col: true, c: [b[0] + L.toe * .5, 0, b[2]], r: L.col, k: .06}); }

  // ---- 耳朵：一顆壓扁、捏彎的球，獨立一片插在頭上（不和頭揉在一起，薄薄的邊才不會破） ----
  const E = K.ear, eN = nrm(E.face), eV = nrm(sub(E.up, eN.map((q) => q * dot(E.up, eN)))), eU0 = nrm(cross(eV, eN)), eU = eU0[0] < 0 ? eU0 : eU0.map((v) => -v); // u 往後、v 往上、n 往外
  const ec = E.big ? [.47, -.10] : [0, 0], rad = E.big ? (th) => { const c = Math.cos(th), s = Math.sin(th); let best = 0; for (let i = 0; i < EAR.length; i++) { const p = EAR[i], q = EAR[(i + 1) % EAR.length], ax = p[0] - ec[0], ay = p[1] - ec[1], bx = q[0] - ec[0] - ax, by = q[1] - ec[1] - ay, d = c * by - s * bx; if (Math.abs(d) < 1e-9) continue; const t = (ax * by - ay * bx) / d, k = (ax * s - ay * c) / d; if (t > 0 && k >= -1e-6 && k <= 1 + 1e-6) best = Math.max(best, t); } return best; } : (th) => 1 / Math.hypot(Math.cos(th) / E.r[0], Math.sin(th) / E.r[1]) * (id === 'chimp' ? 1 + .06 * Math.sin(th * 2 + .5) : 1);
  /** 耳朵上的一點：th 繞一圈的角度、r 0 中間～1 邊緣、side 1 外面（朝前）-1 背面 */
  const earAt = (th, r, side) => {
    const R = rad(th), u = ec[0] + Math.cos(th) * R * r, v = ec[1] + Math.sin(th) * R * r, edge = Math.sqrt(Math.max(0, 1 - r ** 6)); let w;
    if (E.big) {
      const sc = E.scale, tip = ss(.67, 1, r);
      // 耳根厚、外緣薄。沿耳根放射的褶、外緣反折和不規則的缺口。
      const fold = Math.atan2(v + .18, u + .08);
      w = .13 * Math.sin(u * 3.55) - .12 * ss(.65, 1.12, u) + .062 * ss(-.3, -.87, v);
      w += (.013 * Math.sin(9 * fold + 3 * r) + .008 * Math.sin(18 * fold - 4 * u)) * ss(.14, .77, u);
      w += tip * (.026 * Math.sin(th * 7 + 1) + .011 * Math.cos(th * 17)) - .067 * ss(.79, 1, r) * ss(.15, .51, v);
      w += side * mix(.059, .014, ss(-.05, .50, u)) * edge;
      const notch = tip * (.011 * Math.sin(23 * th) + .008 * Math.sin(37 * th));
      return add(add(add(E.at, eU, (u + notch * Math.cos(th)) * sc), eV, (v + notch * Math.sin(th)) * sc), eN, w * sc);
    }
    if (id === 'chimp') {
      // 耳輪在耳垂處收細，對耳輪向上分岔。凹下去的耳甲連同背面一起往裡推。
      const a = u / E.r[0], b = v / E.r[1], bell = x => Math.exp(-x * x);
      const lobe = ss(-.30, -.94, b), canal = bell((a+.23)/.31) * bell((b+.18)/.29);
      const helix = bell((r-.87+.044*a-.04*b)/.124) * (1-.74*lobe) * ss(-.90,-.45,a);
      const fork = bell((a-.38+.88*(b-.02)**2)/.14) * ss(-.60,-.22,b) * ss(.69,.44,b);
      const upper = bell((b-.22+.32*a)/.103) * ss(-.58,-.24,a)*ss(.44,.23,a);
      const tragus = bell((a+.56)/.19)*bell((b+.19)/.21);
      const lower = bell((a-.015)/.20)*bell((b+.48)/.152);
      w = .010*(r*r-.36) - .006*canal - .0025*lobe + .003*a;
      w += side * E.t * edge * (.67+.25*lobe);
      if (side > 0) w += edge * (.007*helix + .0058*fork + .004*upper + .008*tragus + .0047*lower);
      const back = u*(1-.24*lobe+.085*b) - .003*lobe;
      return add(add(add(E.at,eU,back),eV,v-.0025*a*a),eN,w);
    }
    const m = Math.min(...E.r), rim = E.rim ? .25 * Math.exp(-(((r - .90) / .10) ** 2)) : 0;
    w = m * (E.cup * (r * r * .75 - .35) + (side > 0 ? rim : 0) + (E.rim && side > 0 ? .16 * Math.exp(-(((r - .55) / .12) ** 2)) * ss(-1, .4, Math.cos(th - 2.6)) - .30 * Math.exp(-((Math.hypot(u / E.r[0] + .15, v / E.r[1] + .2) / .28) ** 2)) : 0)) + side * E.t * edge;
    if (E.rim && side > 0) {
      const a = u/E.r[0], b = v/E.r[1];
      const inner = Math.hypot((a-.02)/.59,(b+.11)/.54);
      w += edge*m*(.18*Math.exp(-(((inner-.87)/.22)**2)) - .17*Math.exp(-((inner/.41)**2))
        + .23*Math.exp(-(((a+.52)/.24)**2+((b+.24)/.23)**2)));
    }
    return add(add(add(E.at, eU, u), eV, v), eN, w);
  };

  const M = K.mouth, U = K.eyeR / .0165; // U：細節的尺度，北極熊是 1
  const eyeN = nrm(K.eyeDir), mouthD = (x, y) => { const ax = M.to[0] - M.from[0], ay = M.to[1] - M.from[1], l = Math.hypot(ax, ay), t = ((x - M.from[0]) * ax + (y - M.from[1]) * ay) / (l * l), c = clamp(t, 0, 1.15); return [Math.hypot(x - M.from[0] - ax * c, y - M.from[1] - ay * c - M.sag * Math.sin(Math.PI * clamp(c, 0, 1))), t]; };
  // 皺紋、鼻孔、嘴巴的線、眼窩這些小地方（正的＝凸出來）
  const extra = (x, y, z) => {
    let v = 0;
    if (x > K.headJ[0]) {
      const [md, mt] = mouthD(x, y);
      if (md < .03 * U && mt > -.05) v -= .0050 * U * Math.exp(-((md / (.0032 * U)) ** 2)) * ss(-.05, .1, mt);
      const e = K.eye, d = Math.hypot(x - e[0], y - e[1], z - e[2]), r = K.eyeR; // 眼睛：周圍一圈眼皮，中間凹進去放眼球
      if (d < r * 3.5) {
        const dy = (y - e[1]) / r, h = Math.hypot((x - e[0]) / r, (z - e[2]) / r);
        const rim = Math.hypot(h, dy * 1.32);
        v += r * (.17 * Math.exp(-(((rim - 1.22) / .38) ** 2)) - .51 * Math.exp(-((rim / .82) ** 2)));
        v += r * .22 * Math.exp(-(((dy - 1.24) / .62) ** 2 + (h / 1.7) ** 2));
      }
      if (id === 'bear') {
        // 鼻背一路接到鼻革，嘴角下方保留厚實的下顎。
        v += .013 * Math.exp(-(((x-1.302)/.044)**2 + ((y-1.132)/.041)**2 + (z/.044)**2));
        if (x > 1.25) v -= .004 * ss(.007, 0, z) * ss(1.30, 1.34, x) * ss(1.087, 1.05, y);
        v += .010 * Math.exp(-(((x - 1.247) / .066) ** 2 + ((y - 1.065) / .029) ** 2 + ((z - .065) / .034) ** 2));
      }
      if (id === 'capy') {
        v -= .003 * ss(.005, 0, z) * ss(.59, .628, x) * ss(.544, .51, y) * ss(.458, .48, y);
        v += .008 * Math.exp(-(((x - .570) / .049) ** 2 + ((y - .484) / .03) ** 2 + ((z - .062) / .036) ** 2));
      }
      if (id === 'chimp' && x > .38) {
        // 連續眉弓和眼下隆起，鼻翼旁的溝一路收向嘴角。
        const brow = .829 + .006 * Math.sin(z*52) - .011 * (z/.062) ** 3;
        v += .006 * Math.exp(-(((y - brow) / .010) ** 2 + ((x - .426) / .022) ** 2)) * ss(.071, .044, z);
        v -= .007 * Math.exp(-(((z - .027 - (.78 - y) * .45) / .006) ** 2 + ((y - .764) / .028) ** 2)) * ss(.42, .453, x);
        v += .003 * Math.exp(-(((x - .464) / .024) ** 2 + ((y - .748) / .017) ** 2));
      }
    }
    if (id === 'eleph') {
      if (y < 2.0 && x > 1.9) { const f = trunk.closest(x, y, z), s = trunk.at(f)[17], r = trunk.r, dx = x - trunk.at(f)[0], dy = y - trunk.at(f)[1], front = dx * r[6] + dy * r[7], t = f / trunk.M; const w = (s + .012 * noise(z * 14, s * 6, 3)) * mix(13, 20, t), ring = Math.abs(Math.sin(w * Math.PI)); v += (.0100 * ring ** .7 - .006) * ss(.10, .28, t) * mix(1, .45, ss(.75, 1, t)) * ss(-.6, .35, front / .15) + .003 * (1 - ring) * 0;
        // 象鼻的尖端：上下各一根「手指」、兩個鼻孔
        if (t > .86) { const e = K.trunk.st.at(-1), h = [x - e[0], y - e[1]]; v += .075 * Math.exp(-(((h[0] - .015) / .05) ** 2 + ((h[1] - .058) / .035) ** 2 + (z / .045) ** 2)) + .055 * Math.exp(-(((h[0] - .005) / .045) ** 2 + ((h[1] + .052) / .035) ** 2 + (z / .05) ** 2)); v -= .10 * Math.exp(-(((h[0] - .045) / .075) ** 2 + (h[1] / .024) ** 2 + ((z - .034) / .020) ** 2)); } }
      // 大塊的皮褶：膝蓋、腋下、脖子
      for (const L of [K.fore, K.hind]) for (const [q, amp] of [[1, .010], [2, .012]]) { const p = L.j[q], d = Math.hypot(x - p[0], y - p[1], z - p[2]); if (d < .5) v += amp * Math.sin((y + .03 * noise(x * 5, z * 5, 1)) * 40) * Math.exp(-((d / .24) ** 2)) * .6; }
      // 顳部內收，鼻根兩側沿著象牙往下形成隆起的牙槽。
      if (x > 1.38 && y > 1.55 && y < 3.14) {
        const ridge = (dx, dy, dz) => Math.exp(-(dx*dx + dy*dy + dz*dz));
        v -= .046 * ridge((x-1.73)/.22, (y-2.64)/.17, (z-.467)/.121);
        v -= .030 * ridge((x-2.16)/.23, (y-2.54)/.178, z/.35);
        v += .038 * ridge((x-2.19+.48*(y-2.17))/.19, (y-2.17)/.35, (z-.177)/.108);
        v -= .034 * ridge((x-2.25)/.18, (y-2.06)/.32, (z-.22)/.037);
        v += .042 * ridge((x-1.87)/.17, (y-2.22)/.103, (z-.373)/.11);
      }
      const e = K.eye, orbit = Math.hypot(x-e[0], (y-e[1])*1.25, z-e[2]);
      if (orbit < .32) {
        const line = orbit + .021*noise(x*18,y*22,z*15) + .010*Math.sin((x-e[0])*24 + z*12);
        v += .0014 * Math.sin(line*124) * ss(.05,.091,orbit)*ss(.22,.10,orbit);
        v += .021 * Math.exp(-(((y-e[1]-.094)/.043)**2+((x-e[0])/.127)**2+((z-e[2])/.09)**2));
      }
      const bodyK = ss(1.0, 1.5, y); v += bodyK * .012 * (fbm(x * 2.2, y * 3.4, z * 2.6 + 4) - .5) * (x < 1.3 ? 1 : .4);
      const nk = Math.exp(-(((x - 1.13) / .16) ** 2)) * ss(2.9, 2.3, y); v += nk * .012 * Math.sin((x + .06 * noise(y * 3, z * 3, 5)) * 50);
    }
    return v;
  };
  const base = new Field(parts, K.bumps, extra);
  const evalF = (x, y, z) => {
    const az = Math.abs(z);
    let v = base.eval(x, y, z);
    if (id === 'capy' && x > .56 && y > .50 && y < .608) {
      const wing = Math.hypot((x-.610)/.018, (y-.554)/.016, (az-.035)/.021);
      v = smin(v, (wing-1)*.016, .012);
      v = -smin(-v, (nostril(id,x,y,az)-1)*.008, .0025);
    }
    if (id === 'chimp' && x > .402 && y > .749 && y < .823) {
      const wing = Math.hypot((x-.439)/.016, (y-.779)/.012, (az-.014)/.015);
      const ridge = Math.hypot((x-.439)/.016, (y-.787)/.018, az/.013);
      v = smin(v, (wing-1)*.012, .016);
      v = smin(v, (ridge-1)*.013, .010);
      v = -smin(-v, (nostril(id,x,y,az)-1)*.005, .0016);
    }
    for (const d of digits) {
      if (d.col) { const h = Math.hypot(x - d.c[0], az - d.c[2]) - d.r * mix(1, .93, ss(.03, .20, y)) + .02 * ss(.05, 0, y), q = Math.max(h, y - .22, -y + .004); if (h < .3 && y < .5) v = smin(v, q, d.k); continue; }
      const m = d.b; if (Math.abs(x - m[0]) > .25 * U * 1.4 || y > d.ra * 6 + Math.max(d.a[1], d.b[1])) continue;
      v = smin(v, cap(x, y, az, d.a, d.b, d.ra, d.rb), d.k);
    }
    return Math.max(v, .0008 * U - y); // 腳底踩平
  };
  const F = {eval: evalF, earAt, ear: {n: eN, up: eV, back: eU}, mouthD, digits, parts, tubes: {body, head, jaw, trunk, hind, fore, tail}, K, id, U, EAR};
  F.grad = Field.prototype.grad; F.project = Field.prototype.project; F.normal = Field.prototype.normal;
  // 眼睛：從頭裡面往眼睛看的方向推到皮膚，眼球露出一點點
  const e0 = K.eye.slice(); K.eye = [90, 0, 0];
  { let a = 0, b = .5 * U; const p0 = add(e0, eyeN, -.045 * U); for (let i = 0; i < 26; i++) { const m = (a + b) / 2; evalF(...add(p0, eyeN, m)) < 0 ? (a = m) : (b = m); } K.eye = add(p0, eyeN, a - K.eyeR * (K.eyeIn ?? .62)); }
  F.joints = joints(F);
  return F;
}

/** 每根骨頭的轉軸 */
function joints(F) {
  const {K, tubes: {body, trunk, tail}} = F, J = Array.from({length: NB}, () => [0, 0, 0]);
  K.spine.forEach((s, i) => { const r = body.at(body.f(s)); J[i] = [r[0], r[1] + r[12] * (i < 4 ? .38 : .15), 0]; });
  J[B.head] = [K.headJ[0], K.headJ[1], 0]; J[B.jaw] = [K.hinge[0], K.hinge[1], 0];
  for (let i = 0; i < 3; i++) { if (tail) { const r = tail.at(tail.M * [.12, .38, .66][i]); J[B.tail + i] = [r[0], r[1], 0]; } else J[B.tail + i] = [K.body[1][0], K.body[1][1] + .02, 0]; }
  const put = (b, p) => { J[b] = p.slice(); J[mirror(b)] = [p[0], p[1], -p[2]]; };
  K.hind.j.forEach((p, i) => put(B.hind + i, p));
  put(B.fore, K.fore.scap); K.fore.j.forEach((p, i) => put(B.fore + 1 + i, p));
  for (let i = 0; i < 8; i++) { if (trunk) { const r = trunk.at(trunk.M * [.06, .19, .32, .45, .58, .70, .81, .91][i]); J[B.trunk + i] = [r[0], r[1], 0]; } else J[B.trunk + i] = [K.nose[0], K.nose[1], 0]; }
  const E = K.ear; put(B.ear, E.at); put(B.ear + 1, add(E.at, E.big ? F.ear.back : F.ear.up, E.big ? .60 : E.r[1] * .3));
  J[B.lipU] = [mix(K.mouth.from[0], K.mouth.to[0], .5), K.mouth.to[1] + .02 * F.U, 0]; J[B.lipD] = [mix(K.mouth.from[0], K.mouth.to[0], .5), K.mouth.to[1] - .02 * F.U, 0];
  return J;
}

/** 不等距格子的 surface nets，只挖 z≥0 那一半，中線的三角形接到鏡射的點（編號 ≥ n 的是左邊） */
export function skinMesh(F) {
  const {K} = F, [H, h] = K.h, lo = [1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of F.parts) { const b = p.tube.bb; lo[0] = Math.min(lo[0], b[0]); hi[0] = Math.max(hi[0], b[3]); hi[1] = Math.max(hi[1], b[4]); hi[2] = Math.max(hi[2], b[5]); }
  const line = (a, b, f) => { const o = [a]; while (o.at(-1) < b) { const x = o.at(-1), s = f(x); o.push(x + Math.min(s, o.length > 1 ? (x - o.at(-2)) * 1.12 : s)); } return o; };
  const near = (x, [a, b]) => { const d = Math.max(a - x, x - b, 0); return Math.min(H, h + d * .16); };
  // 在眉骨、眼窩、口鼻加密，軀幹維持原本解析度。
  const focus = (x, a, b) => h * (F.id === 'chimp' ? .47 : .54) + .25 * Math.max(0, a - x, x - b);
  const X = line(lo[0] - H, hi[0] + H, (x) => Math.min(near(x, K.fine.x), focus(x, K.eye[0] - K.eyeR * 3, K.ear.big ? 2.04 : K.nose[0] + K.eyeR * 2))), Y = line(-H * .8, hi[1] + H, (y) => Math.min(near(y, K.fine.y), H)), Z = line(0, hi[2] + H, (z) => Math.min(H, h * 1.15 + z * (K.ear.big ? .035 : .09), focus(z, K.ear.big ? .28 : 0, K.eye[2] + K.eyeR * 1.4)));
  // 頭附近上下也要細
  const Yh = [K.mouth.to[1] - .10 * F.U, K.eye[1] + .10 * F.U], Y2 = line(-H * .8, hi[1] + H, (y) => Math.min(near(y, K.fine.y), near(y, Yh), focus(y, K.ear.big ? 2.14 : K.mouth.to[1] - K.eyeR, K.eye[1] + K.eyeR * 2.3)));
  const ys = Y2, nx = X.length, ny = ys.length, nz = Z.length, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k); void Y;
  // 先粗算，離表面遠的不用細算
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { let skip = 0; for (let i = 0; i < nx; i++) { if (skip > 0) { V[at(i, j, k)] = V[at(i - 1, j, k)]; skip -= X[i] - X[i - 1]; if (skip > 0) continue; } const v = F.eval(X[i], ys[j], Z[k]); V[at(i, j, k)] = v; skip = Math.abs(v) * .55 - H * 1.6; } }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0, m = 0; const g = [];
    for (let q = 0; q < 8; q++) { const v = V[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; g.push(v); if (v < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const d of [1, 2, 4]) { if (q & d) continue; const r = q | d; if ((g[q] < 0) === (g[r] < 0)) continue; const t = g[q] / (g[q] - g[r]); x += (q & 1) + (d === 1 ? t : 0); y += ((q >> 1) & 1) + (d === 2 ? t : 0); z += (q >> 2) + (d === 4 ? t : 0); c++; }
    id[at(i, j, k)] = P.length;
    P.push([mix(X[i], X[i + 1], x / c), mix(ys[j], ys[j + 1], y / c), mix(Z[k], Z[k + 1], z / c)]);
  }
  const n = P.length, cell = (i, j, k) => (k < 0 ? (id[at(i, j, 0)] < 0 ? -1 : id[at(i, j, 0)] + n) : id[at(i, j, k)]);
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[at(i, j, k)] < 0;
    if (v !== V[at(i + 1, j, k)] < 0) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !v);
    if (v !== V[at(i, j + 1, k)] < 0) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !v);
    if (v !== V[at(i, j, k + 1)] < 0) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !v);
  }
  // 鄰居（左邊的點當成右邊鏡射）→ 拉勻、貼回表面
  const nb = Array.from({length: n}, () => new Set());
  for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { const p = I[t + a]; if (p >= n) continue; for (const b of [I[t + (a + 1) % 3], I[t + (a + 2) % 3]]) nb[p].add(b); }
  const get = (q) => (q < n ? P[q] : [P[q - n][0], P[q - n][1], -P[q - n][2]]), e = h * .35;
  // 只留最大的一塊
  const seen = new Int32Array(n).fill(-1); let best = 0, bs = 0, gid = 0;
  for (let s = 0; s < n; s++) { if (seen[s] >= 0) continue; let c = 0; const st = [s]; seen[s] = gid; while (st.length) { const v = st.pop(); c++; for (const w of nb[v]) { const u = w % n; if (seen[u] < 0) (seen[u] = gid), st.push(u); } } if (c > bs) (bs = c), (best = gid); gid++; }
  for (let it = 0; it < 5; it++) {
    const Q = P.map((p, i) => { const s = [0, 0, 0]; let c = 0; for (const q of nb[i]) { const g = get(q); s[0] += g[0]; s[1] += g[1]; s[2] += g[2]; c++; } return c ? lerp3(p, [s[0] / c, s[1] / c, s[2] / c], .5) : p; });
    for (let i = 0; i < n; i++) if (seen[i] === best) { const z0 = P[i][2]; P[i] = F.project(Q[i], e, 0, 3, H * 1.2); if (P[i][2] < h * .15) P[i][2] = Math.max(h * .15, Math.min(z0, h * .5)); }
  }
  // 重新編號（丟掉碎塊）
  const map = new Int32Array(n).fill(-1), P2 = []; for (let i = 0; i < n; i++) if (seen[i] === best) (map[i] = P2.length), P2.push(P[i]);
  const m = P2.length, I2 = []; for (let t = 0; t < I.length; t += 3) { const a = [0, 1, 2].map((q) => { const v = I[t + q], u = map[v % n]; return u < 0 ? -1 : v < n ? u : u + m; }); if (a.every((v) => v >= 0)) I2.push(...a); }
  const nb2 = Array.from({length: m}, () => []); for (let i = 0; i < n; i++) if (map[i] >= 0) for (const q of nb[i]) if (map[q % n] >= 0) nb2[map[i]].push(q < n ? map[q] : map[q - n] + m);
  const N = P2.map((p) => F.normal(p, e * (p[0] > K.headJ[0] ? .74 : 1.6)));
  // 接上耳朵
  const nt = K.ear.big ? 112 : F.id === 'chimp' ? 64 : 46, nr = K.ear.big || F.id === 'chimp' ? 21 : 13, e0 = m, ear = [];
  const rs = []; for (let i = 0; i < nr; i++) rs.push(Math.sin(((i + 1) / nr) * Math.PI / 2) ** .9); // 越靠近邊越密
  const rings = [[0, 1], ...rs.map((r) => [r, 1]), ...rs.slice(0, -1).reverse().map((r) => [r, -1]), [0, -1]];
  const nE = 2 + (rings.length - 2) * nt, vid = (i, j) => e0 + (i === 0 ? 0 : i === rings.length - 1 ? nE - 1 : 1 + (i - 1) * nt + (j % nt));
  rings.forEach(([r, sd], i) => { for (let j = 0; j < (i === 0 || i === rings.length - 1 ? 1 : nt); j++) { const th = (j / nt) * Math.PI * 2; P2.push(F.earAt(th, r, sd)); ear.push([th, r, sd]); } });
  const It = []; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < nt; j++) { const a = vid(i, j), b = vid(i, j + 1), c = vid(i + 1, j), d = vid(i + 1, j + 1); if (i > 0) It.push([a, c, b]); if (i < rings.length - 2) It.push([b, c, d]); }
  // 方向：外面那一側的法線要朝外
  { const t = It[2], a = P2[t[0]], q = cross(sub(P2[t[1]], a), sub(P2[t[2]], a)), fl = dot(q, F.ear.n) < 0; if (fl) It.forEach((t) => t.reverse()); }
  const total = m + nE, I3 = I2.map((v) => (v >= m ? v - m + total : v)); for (const l of nb2) for (let q = 0; q < l.length; q++) if (l[q] >= m) l[q] += nE;
  const EN = Array.from({length: nE}, () => [0, 0, 0]); for (let i = 0; i < nE; i++) nb2.push([]);
  for (const t of It) { const q = cross(sub(P2[t[1]], P2[t[0]]), sub(P2[t[2]], P2[t[0]])); for (const v of t) { const g = EN[v - m]; g[0] += q[0]; g[1] += q[1]; g[2] += q[2]; for (const w of t) if (w !== v && !nb2[v].includes(w)) nb2[v].push(w); } I3.push(...t); }
  return {P: P2, N: [...N, ...EN.map(nrm)], I: I3, nb: nb2, n: total, ear0: m, ear};
}

/** 每個點歸哪根骨頭管、管幾成 */
export function weights(F, M) {
  const {K, tubes: {body, head, jaw, trunk, hind, fore, tail}, digits, id, U} = F, s0 = K.k * .42;
  const ramp = (f, js, bs, soft) => { // f 在哪兩根骨頭之間；soft 過渡多寬
    const o = []; let left = 1;
    for (let i = js.length - 1; i >= 0; i--) { const t = ss(js[i] - soft[i], js[i] + soft[i], f), w = left * t; if (w > 0) o.push([bs[i], w]); left -= w; if (left <= 1e-6) break; }
    if (left > 0) o.push([bs.length > js.length ? bs[js.length] : bs[0], left]);
    return o;
  };
  const sp = K.spine.map((s) => body.f(s)), wsp = sp.map((s, i) => Math.max(6, .5 * Math.min(i ? s - sp[i - 1] : 99, i < 5 ? sp[i + 1] - s : 99)));
  const spineW = (f) => ramp(f, sp, [0, 1, 2, 3, 4, 5], wsp).map((w) => w);
  F.spineW = spineW;
  const W = M.P.map((p, vi) => {
    if (vi >= M.ear0) { const E = K.ear, d = sub(p, E.at), u = dot(d, F.ear.back), v = dot(d, F.ear.up), sc = E.scale || 1, q = E.big ? ss(-.05, .20, u / sc) : ss(-.85, -.2, v / E.r[1]), q2 = E.big ? ss(.36, .72, u / sc) : 0; return new Map([[6, 1 - q], [B.ear, q * (1 - q2)], [B.ear + 1, q * q2]].filter((l) => l[1] > 1e-4)); }
    const [x, y, z] = p, c = [], m = new Map(), put = (b, w) => w > 1e-4 && m.set(b, (m.get(b) || 0) + w);
    const fb = body.closest(x, y, 0), dB = body.dist(x, y, z), hj = ss(K.headJ[0] - .10 * U * (id === 'eleph' ? 1.2 : 1), K.headJ[0] + .08 * U, x + (y - K.headJ[1]) * .45);
    c.push([dB, (w) => { for (const [b, v] of spineW(fb)) put(b, v * w * (1 - hj)); put(6, w * hj); }]);
    const [, mt] = F.mouthD(x, y), my = K.mouth.from[1] + (K.mouth.to[1] - K.mouth.from[1]) * clamp(mt, -.9, 1.1), hinge = clamp((x - K.hinge[0]) / (K.mouth.from[0] - K.hinge[0]), 0, 1), low = ss(.012 * U, -.012 * U, y - mix(K.hinge[1] - .055 * U, my, hinge)) * ss(-.15, .7, hinge);
    c.push([head.dist(x, y, z), (w) => { put(7, w * low); put(6, w * (1 - low)); }]);
    if (jaw) c.push([jaw.dist(x, y, z), (w) => { const q = ss(.02, .35, jaw.lf / jaw.M); put(7, w * q); put(6, w * (1 - q)); }]);
    if (trunk) c.push([trunk.dist(x, y, z), (w) => { const js = [.06, .19, .32, .45, .58, .70, .81, .91].map((t) => t * trunk.M); for (const [b, v] of ramp(trunk.lf, [-1, ...js], [6, ...js.map((_, i) => B.trunk + i)], [0, ...js.map(() => trunk.M * .055)])) put(b, v * w); }, 1.6]);
    if (tail) c.push([tail.dist(x, y, z), (w) => { const js = [.12, .38, .66].map((t) => t * tail.M); for (const [b, v] of ramp(tail.lf, [-1, ...js], [0, 8, 9, 10], [0, ...js.map(() => tail.M * .10)])) put(b, v * w); }]);
    const leg = (T, L, hb, top, scap) => {
      let d = T.dist(x, y, z); for (const g of digits) if (g.n === (scap ? 'fore' : 'hind')) { if (g.col) { d = Math.min(d, Math.max(Math.hypot(x - g.c[0], z - g.c[2]) - g.r, y - .22)); continue; } const t = clamp(dot(sub(p, g.a), sub(g.b, g.a)) / dot(sub(g.b, g.a), sub(g.b, g.a)), 0, 1); d = Math.min(d, len3(sub(p, lerp3(g.a, g.b, t))) - mix(g.ra, g.rb, t)); }
      c.push([d, (w) => {
        const N = L.r.length - 1, f = T.lf / T.M * N, i = Math.min(N - 1, Math.floor(f)); let s = mix(L.r[i][0], L.r[i + 1][0], f - i); // 走到第幾個關節
        const J = L.j, toe = ss(J[3][0] - .012 * U, J[3][0] + .02 * U, x) * ss(J[3][1] + .10 * U, J[3][1] + .02 * U, y) * (id === 'eleph' ? .0 : 1); if (y < J[2][1] * .55) s = Math.max(s, 2.2);
        const up = ss(-.05, .34, s), a = ss(.80, 1.20, s), b2 = ss(1.86, 2.16, s), l = [[hb, (1 - a)], [hb + 1, a * (1 - b2)], [hb + 2, b2 * (1 - toe)], [hb + 3, b2 * toe]];
        for (const [b, v] of l) put(b, v * w * (b === hb ? up : 1));
        put(top, w * (1 - a) * (1 - up));
      }]);
    };
    leg(hind, K.hind, B.hind, 0, false); leg(fore, K.fore, B.fore + 1, B.fore, true);
    const dm = Math.min(...c.map((q) => q[0])); let sum = 0; const ks = c.map((q) => { const v = Math.exp(-(q[0] - dm) / (s0 * .5 * (q[2] || 1))); sum += v; return v; });
    c.forEach((q, i) => ks[i] > .003 * sum && q[1](ks[i] / sum));
    // 肩膀：肩胛骨帶著附近的皮一起動
    const S = K.fore.scap, A = K.fore.j[0], t = clamp(dot(sub(p, S), sub(A, S)) / dot(sub(A, S), sub(A, S)), 0, 1), q = lerp3(S, A, t), dS = Math.hypot(x - q[0], y - q[1], (z - q[2]) * .8), kS = .62 * Math.exp(-((dS / (K.k * 1.15)) ** 2)) * ss(.02 * U, .12 * U, z) * (1 - hj);
    let tot = 0; for (const [b, v] of m) if (b < 6) { const g = v * kS; m.set(b, v - g); tot += g; } if (tot > 0) put(B.fore, tot);
    return m;
  });
  // 沿著皮膚抹勻幾次
  let cur = W; for (let it = 0; it < 4; it++) cur = cur.map((m, i) => { const o = new Map(); for (const [b, v] of m) o.set(b, v * .5); const l = M.nb[i], k = .5 / l.length; for (const q of l) for (const [b, v] of cur[q % M.n]) { const bb = q < M.n ? b : mirror(b); o.set(bb, (o.get(bb) || 0) + v * k); } return o; });
  return cur.map((m) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0); return l.map(([b, v]) => [b, v / s]); });
}
