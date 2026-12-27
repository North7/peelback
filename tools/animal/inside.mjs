import {facialFeatures} from './face.mjs';
// 皮膚裡面：骨頭、肌肉、內臟，還有牙齒、舌頭、眼睛、爪子、象牙。全部照同一副身體的尺寸算，所以裝得進皮膚裡。
import {Tube, Field, Mesh, loft, spindle, nets, noise, ss, mix, clamp, smin} from '../dino/geo.mjs';
import {add, sub, lerp3, len3, nrm, cross, dot, B, mirror} from './body.mjs';

const smax = (a, b, k) => -smin(-a, -b, k);
/** 嘴巴的線：x 的位置嘴線多高（往後接到下巴的關節） */
export const lineY = (K, x) => { const M = K.mouth, t = (x - M.from[0]) / (M.to[0] - M.from[0]); return t < 0 ? mix(M.from[1], K.hinge[1], clamp((M.from[0] - x) / (M.from[0] - K.hinge[0]), 0, 1.4)) : M.from[1] + (M.to[1] - M.from[1]) * Math.min(t, 1.1) + M.sag * Math.sin(Math.PI * clamp(t, 0, 1)); };

/** 眼睛、爪子、嘴巴裡面、牙齒、象牙 */
export function features(F) {
  const {K, id, U, digits} = F, out = [];
  const put = (part, mat, m, o = {}) => { let g = out.find((x) => x.part === part && x.mat === mat); if (!g) out.push((g = {part, mat, m: new Mesh()})); g.m.add(m, o); };
  const both = (part, mat, m, anchor) => { put(part, mat, m, {anchor}); put(part, mat, m, {flip: true, map: mirror, anchor}); };
  const rigid = (m, b) => m.skin(() => [[b, 1]]), flat = (c, k = .1) => (p) => { const n = 1 - k + 2 * k * noise(p[0] * 60 / U, p[1] * 60 / U, p[2] * 60 / U); return c.map((v) => clamp(v * n, 0, 1)); };
  { // 眼球：顏色欄存「往哪個方向」，虹膜和眼皮在著色器裡畫
    const f = nrm(K.eyeDir), rt = nrm(cross([0, 1, 0], f)), up = cross(f, rt), m = new Mesh(), nu = 26, nv = 36;
    for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { const a = (i / nu) * Math.PI * .72, b = (j / nv) * Math.PI * 2, l = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], d = [0, 1, 2].map((c) => rt[c] * l[0] + up[c] * l[1] + f[c] * l[2]); m.p.push(...add(K.eye, d, K.eyeR)); m.n.push(...d); m.c.push(l[0] * .5 + .5, l[1] * .5 + .5, l[2] * .5 + .5); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = i * nv + j, r = i * nv + (j + 1) % nv; m.i.push(q, q + nv, r, r, q + nv, r + nv); }
    rigid(m, B.head); put('eyes', 'eye', m, {anchor: K.eye}); const m2 = new Mesh(); m2.add(m, {flip: true}); put('eyes', 'eye', m2, {anchor: [K.eye[0], K.eye[1], -K.eye[2]]}); // 左眼左右顛倒沒關係，視線另外算
  }
  facialFeatures(F, put, both, lineY);
  // ---- 爪子、蹄子、指甲 ----
  const CL = K.claw;
  if (CL) for (const g of digits.filter((d) => d.tip)) {
    const s = CL.hoof ? .9 : 1, o = add(g.b, g.dir, g.rb * .35), tip = add(add(o, g.dir, CL.l * s), [0, -g.rb * (CL.hoof ? .35 : .62), 0]), mid = add(add(o, g.dir, CL.l * .5), [0, CL.hoof ? g.rb * .22 : g.rb * .30, 0]), r = CL.r;
    const m = spindle([[...add(o, [0, g.rb * .25, 0]), r * .5, r * .5, r * .5], [...add(o, [0, g.rb * .30, 0]), r, r * .9, r * (CL.hoof ? 1.25 : .82)], [...mid, r * .85, r * .8, r * (CL.hoof ? 1.15 : .66)], [...lerp3(mid, tip, .6), r * .55, r * .5, r * (CL.hoof ? .9 : .42)], [...tip, r * .12, r * .12, r * (CL.hoof ? .5 : .12)]], 16, 12);
    rigid(m.paint(flat(CL.c)), (g.n === 'fore' ? B.fore + 4 : B.hind + 3)); both('claws', 'horn', m, o);
  }
  if (id === 'chimp') for (const g of digits.filter((d) => d.tip)) {
    const hand = g.n === 'fore' && g.i < 4, d = nrm(sub(g.b, g.a)), up = g.n === 'fore' ? (g.i < 4 ? [-.85, -.35, 0] : [.75, .1, -.6]) : [-.05, 1, 0], n = nrm(sub(up, d.map((v) => v * dot(up, d)))), c = add(add(g.b, d, g.rb * .05), n, g.rb * (hand ? .72 : .74)), sd = nrm(cross(d, n));
    const m = new Mesh(); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const a = i / 6 * 2 - 1, b = j / 6 * 2 - 1, w = Math.sqrt(1 - .35 * a * a), q = add(add(add(c, d, a * g.rb * .78), sd, b * g.rb * .72 * w), n, g.rb * .20 * (1 - b * b) * (1 - .3 * a * a)); m.p.push(...q); } for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const q = i * 7 + j; m.i.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } m.normals(); if (dot([m.n[72], m.n[73], m.n[74]], n) < 0) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); }
    rigid(m.paint(flat([.20, .165, .145])), g.n === 'fore' ? (g.i < 4 ? B.fore + 4 : B.fore + 3) : B.hind + 3); both('claws', 'horn', m, c);
  }
  if (id === 'eleph') for (const [n, L, list] of [['fore', K.fore, K.nailsF], ['hind', K.hind, K.nailsH]]) { // 趾甲：一片一片貼在柱子前面
    const c = [L.j[3][0] + L.toe * .5, 0, L.j[3][2]];
    for (const [deg, w] of list) { const a = (deg * Math.PI) / 180, d = [Math.cos(a), 0, Math.sin(a)], s = [-d[2], 0, d[0]], R = L.col * .985, m = new Mesh(); for (let i = 0; i <= 10; i++) for (let j = 0; j <= 8; j++) { const u = j / 8 * 2 - 1, v = i / 10, ww = w * Math.sqrt(Math.max(0, 1 - Math.max(0, v - .35) ** 2 / .43)), t = Math.max(0, 1 - Math.abs(u) ** 3) * Math.min(1, (1 - v) * 5, v * 9 + .4), y = .008 + v * w * 1.75, th = (u * ww) / R, q = [Math.cos(th) * d[0] + Math.sin(th) * s[0], 0, Math.cos(th) * d[2] + Math.sin(th) * s[2]]; m.p.push(c[0] + q[0] * (R + .016 * t - .008), y, c[2] + q[2] * (R + .016 * t - .008)); } for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) { const q = i * 9 + j; m.i.push(q, q + 9, q + 1, q + 1, q + 9, q + 10); } m.normals(); if (dot([m.n[147], 0, m.n[149]], d) < 0) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); } rigid(m.paint((p) => { const k = .9 + .3 * noise(p[0] * 40, p[1] * 90, p[2] * 40); return [.60 * k, .53 * k, .45 * k]; }), n === 'fore' ? B.fore + 3 : B.hind + 2); both('claws', 'horn', m, [c[0] + d[0] * R, .05, c[2] + d[2] * R]); }
  }
  if (K.tusk) { const st = K.tusk.map(([x, y, z, r]) => [x, y, z, r, r, r * .93]), m = spindle(st, 46, 22); rigid(m.paint((p) => { const t = ss(2.1, 2.6, p[0]), k = .92 + .14 * noise(p[0] * 7, p[1] * 26, p[2] * 26); return [mix(.72, .95, t) * k, mix(.60, .90, t) * k, mix(.42, .78, t) * k]; }), B.head); both('tusks', 'ivory', m, K.tusk[0].slice(0, 3)); }

  // ---- 嘴巴裡面：上顎、下面、舌頭 ----
  const M = K.mouth, open = id !== 'eleph';
  const wide = (x, y) => { let a = 0, b = .16 * U * 1.2; if (F.eval(x, y, .0005) > 0) return 0; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; F.eval(x, y, m) < 0 ? (a = m) : (b = m); } return a; };
  if (open) {
    // 嘴線終點可能已在皮膚外。沿嘴線從內側找出真正的唇緣。
    let start = M.from[0], end = M.to[0] + .045 * U;
    for (let i = 0; i < 22; i++) {
      const mid = (start + end) * .5;
      if (F.eval(mid, lineY(K, mid), .0005) < 0) start = mid;
      else end = mid;
    }
    const xt = start - .002 * U;
    const x0 = M.from[0] - .012 * U, curve = []; const N = 26; for (let i = 0; i <= N; i++) { const t = i / N, x = mix(x0, xt, Math.sin(t * Math.PI / 2)); curve.push([x, i === N ? 0 : Math.max(0, wide(x, lineY(K, x)) - .0022 * U)]); }
    const lip = [...curve.map(([x, z]) => [x, z]), ...curve.slice(0, -1).reverse().map(([x, z]) => [x, -z])];
    const sheet = (up) => { const m = new Mesh(), nr = 8; for (let r = 0; r <= nr; r++) for (const [x, z] of lip) { const k = r / nr, cx = mix(x, Math.min(x, xt - .022 * U), k), q = Math.sin(k * Math.PI / 2), h = (up ? .020 : -.016) * U * q * ss(x0 - .002 * U, x0 + .03 * U, x) * (id === 'chimp' ? .8 : 1); const q3 = [cx, lineY(K, cx) + (up ? .0006 : -.0006) * U + h, z * (1 - k)]; for (let i = 0; i < 30 && F.eval(...q3) > -(cx < x0 + .03 * U ? .0055 : .0026) * U; i++) (q3[0] -= .0012 * U), (q3[2] *= .93); m.p.push(...q3); } const w = lip.length; for (let r = 0; r < nr; r++) for (let j = 0; j < w - 1; j++) { const q = r * w + j; up ? m.i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1) : m.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } m.normals(); let s = 0; for (let i = 1; i < m.n.length; i += 3) s += m.n[i]; if ((up && s > 0) || (!up && s < 0)) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); } return m.paint((p) => { const e = ss(1, .82, Math.abs(p[2]) / Math.max(1e-4, wide(p[0], lineY(K, p[0])))); return id === 'bear' ? [mix(.12, .52, e), mix(.09, .30, e), mix(.10, .34, e)] : [mix(.30, .70, e), mix(.15, .33, e), mix(.14, .32, e)]; }); };
    put('mouth', 'flesh', rigid(sheet(true), B.head), {anchor: [x0, M.from[1], 0]}); put('mouth', 'flesh', rigid(sheet(false), B.jaw), {anchor: [x0, M.from[1], 0]});
    // 口腔後壁和兩側頰黏膜。上下緣分別跟著頭骨和下顎，嘴角略向內捲。
    const cheek = new Mesh(), rows = 10, cols = 60;
    const reach = {bear: .24, capy: .52, chimp: .36}[id];
    for (let i = 0; i <= rows; ++i) {
      const t = i / rows, soft = Math.sin(t * Math.PI);
      for (let j = 0; j <= cols; ++j) {
        // 兩端沿著內頰往回包到嘴角，避免斜視時從牙列後方看見背景。
        const u = (j - cols / 2) / 20, corner = Math.max(0, Math.abs(u) - 1) * 2;
        const a = clamp(u, -1, 1) * Math.PI * .5, side = Math.sin(a), edge = Math.abs(side);
        const x = mix(x0, xt, reach * (1 - Math.cos(a)) * (1 - .18 * soft) * (1 - corner));
        const y = lineY(K, x), w = wide(x,y);
        // 嘴角末端藏在皮下，隨皮膚一起收攏，張嘴時也不會從臉頰穿出。
        const inset = mix(.008 + .004 * soft, .018, corner);
        const z = side * Math.max(0, w - inset * U);
        cheek.p.push(x, y + (.011 - .020 * t) * U, z);
        const jawWeight = mix(t, .5, ss(.48, 1, corner));
        cheek.w.push([[B.head, 1 - jawWeight], [B.jaw, jawWeight]]);
        const k = (.42 + .58 * edge ** 3) * (1 - .18 * soft);
        cheek.c.push(.35 * k, .121 * k, .138 * k);
        if (!i || !j) continue;
        const ix = i * (cols + 1) + j, prev = ix - cols - 1;
        cheek.i.push(prev-1, prev, ix, prev-1, ix, ix-1);
      }
    }
    put('mouth', 'flesh', cheek.normals(), {anchor: [x0, M.from[1], 0]});
    const w0 = wide(mix(x0, xt, .5), lineY(K, mix(x0, xt, .5))), tg = [0, .25, .5, .75, .92, 1].map((t, i) => { const x = mix(x0 - .01 * U, xt - (id === 'chimp' ? .026 : .020) * U, t), w = w0 * [.40, .50, .50, .45, .32, .12][i]; return [x, lineY(K, x) - .004 * U, 0, .009 * U * [1, 1.1, 1.1, 1, .8, .3][i], .009 * U, w]; });
    put('mouth', 'flesh', rigid(spindle(tg, 26, 18).paint(flat(id === 'bear' ? [.40, .27, .36] : [.80, .42, .42])), B.jaw), {anchor: [x0, M.from[1], 0]});
    // 牙齒：沿著嘴唇裡面排。s 是從前面數起，沿著曲線走多遠
    const inner = curve.map(([x, z]) => [x - .008 * U * (z < .02 * U ? 1 : 0), Math.max(0, z - .010 * U)]).reverse(), arc = [0]; for (let i = 1; i < inner.length; i++) arc.push(arc[i - 1] + Math.hypot(inner[i][0] - inner[i - 1][0], inner[i][1] - inner[i - 1][1]));
    const on = (s) => { s = clamp(s, 0, arc.at(-1)); let i = 1; while (i < arc.length - 1 && arc[i] < s) i++; const t = (s - arc[i - 1]) / (arc[i] - arc[i - 1] || 1); return [mix(inner[i - 1][0], inner[i][0], t), mix(inner[i - 1][1], inner[i][1], t)]; };
    const IV = [.93, .89, .78], tooth = (s, up, h, a, b, kind) => { // h 露出多長、a 沿著牙床多寬、b 厚
      const p = on(s), q = on(s + .001 * U), t = nrm([q[0] - p[0], 0, q[1] - p[1]]), y = lineY(K, p[0]), sg = up ? -1 : 1, root = [p[0], y - sg * h * .75, p[1]], base = [p[0], y - sg * h * .15, p[1]], tip = [p[0] + (kind === 'canine' ? -.10 * h : 0), y + sg * h * .85, p[1] + (kind === 'canine' ? .06 * h : 0)];
      const fat = kind === 'canine' ? [1, .72, .10] : kind === 'molar' ? [1, 1.04, .82] : [.92, 1, .75], m = spindle([[...root, a * .5, a * .5, b * .5], [...lerp3(root, base, .5), a * .85, a * .85, b * .85], [...base, a * fat[0], a * fat[0], b], [...lerp3(base, tip, .55), a * fat[1], a * fat[1], b * (kind === 'incisor' ? .7 : fat[1])], [...tip, a * fat[2], a * fat[2], b * (kind === 'incisor' ? .22 : fat[2])]], 12, 10, {lat: nrm([t[2], 0, -t[0]])});
      for (let it = 0; it < 14; it++) { // 閉著嘴的時候牙齒不能露出來：最凸的那一點還在外面，就整顆往裡面移
        let w = -1e9, wi = 0; for (let k = 0; k < m.p.length; k += 3) { const v = F.eval(m.p[k], m.p[k + 1], m.p[k + 2]); if (v > w) (w = v), (wi = k); }
        const d = w + .0035 * U; if (d <= 0) break; const g = F.grad(m.p[wi], m.p[wi + 1], m.p[wi + 2], .002 * U), l = Math.hypot(g[0], g[2]) || 1, gl = Math.hypot(...g), q = Math.min(d / Math.max(.4, l / gl), .012 * U); for (let k = 0; k < m.p.length; k += 3) (m.p[k] -= g[0] / l * q), (m.p[k + 2] = m.p[k + 2] - g[2] / l * q);
      }
      if (kind === 'incisor' || kind === 'canine') { const c = [0, 0, 0]; void c; let w = 0; for (let k = 0; k < m.p.length; k += 3) w = Math.max(w, F.eval(m.p[k], m.p[k + 1], m.p[k + 2])); if (w > -.001 * U) for (let k = 0; k < m.p.length; k += 3) { const dy = m.p[k + 1] - y; if (dy * sg > 0) m.p[k + 1] = y + dy * .55; } } // 還是塞不下就短一點
      both('teeth', 'tooth', rigid(m.paint(flat(id === 'capy' && kind === 'incisor' ? [.80,.62,.39] : IV, .05)), up ? B.head : B.jaw), [p[0], y, p[1]]);
    };
    const L = arc.at(-1), T = {
      bear: [[.007, 'incisor', .011, .0058, .005], [.019, 'incisor', .012, .006, .005], [.032, 'incisor', .014, .0068, .006], [.056, 'canine', .040, .0115, .0095], [.098, 'molar', .007, .006, .005], [.135, 'molar', .015, .013, .008], [.166, 'molar', .013, .015, .010], [.198, 'molar', .010, .016, .010]],
      capy: [[.0065, 'incisor', .030, .0062, .0045], [.088, 'molar', .007, .0085, .006], [.106, 'molar', .007, .0085, .006], [.124, 'molar', .007, .0085, .006], [.143, 'molar', .007, .0095, .006]],
      chimp: [[.0052, 'incisor', .0085, .0050, .0032], [.0145, 'incisor', .0080, .0043, .0031], [.0245, 'canine', .0145, .0046, .0042], [.0335, 'molar', .0060, .0036, .0040], [.0412, 'molar', .0058, .0036, .0040], [.0500, 'molar', .0055, .0048, .0046], [.0598, 'molar', .0054, .0048, .0046], [.0692, 'molar', .0052, .0045, .0044]],
    }[id];
    const mxs = T.at(-1)[0] + T.at(-1)[3], k = Math.min(1, (L * .97) / mxs); for (const up of [true, false]) for (const [s, kd, h, a, b] of T) { const sh = !up && kd === 'canine' ? -.011 * U : !up && kd === 'molar' ? -.004 * U : 0; tooth((s + sh) * k + (up ? 0 : .001 * U), up, h * (up ? 1 : .88), a * Math.min(1, k * 1.02), b, kd); }
  } else {
    // 大象：上下左右各一顆大大的臼齒，像一塊磚頭
    for (const up of [true, false]) { const x = 1.80, y = up ? 2.02 : 1.90, m = nets((X, Y, Z) => { const dx = Math.abs(X - x) - .155, dy = Math.abs(Y - y) - .052, dz = Math.abs(Z - .105) - .036; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - .018 + .010 * Math.sin((X - x) * 120) * ss(up ? .0 : .0, .05, (up ? -1 : 1) * (Y - y)); }, [[x - .20, y - .09, .02], [x + .20, y + .09, .19]], .0105); const c = -.52, s = Math.sin(c), co = Math.cos(c); for (let k = 0; k < m.p.length; k += 3) { const X = m.p[k] - x, Y = m.p[k + 1] - 1.96; m.p[k] = x + X * co - Y * s; m.p[k + 1] = 1.96 + X * s + Y * co; } for (let k = 0; k < m.p.length; k += 3) for (let i = 0; i < 40 && F.eval(m.p[k], m.p[k + 1], m.p[k + 2]) > -.03; i++) (m.p[k + 2] *= .95), (m.p[k + 1] += .003), (m.p[k] -= .002); m.normals(); both('teeth', 'tooth', rigid(m.paint((p) => { const q = .5 + .5 * Math.sin((p[0] - x) * 135 + (p[1] - y) * 60); return [mix(.72, .93, q), mix(.62, .88, q), mix(.46, .76, q)]; }), up ? B.head : B.jaw), [x, 1.96, .1]); }
    put('mouth', 'flesh', rigid(spindle([[1.56, 2.06, 0, .02, .02, .03], [1.66, 2.00, 0, .05, .05, .055], [1.84, 1.90, 0, .055, .05, .055], [1.99, 1.79, 0, .035, .035, .04], [2.06, 1.735, 0, .01, .01, .012]], 24, 16).paint(flat([.78, .46, .44])), B.jaw), {anchor: [1.6, 2.02, 0]});
  }
  return out;
}

/** 骨頭、肌肉、內臟 */
export function inside(F, skinW) {
  const {K, id, U, digits, tubes: {body, head, jaw, trunk, tail, hind, fore}} = F, out = [], T = K.skinT, e = .004 * U;
  const put = (part, mat, m, o = {}) => { let g = out.find((x) => x.part === part && x.mat === mat); if (!g) out.push((g = {part, mat, m: new Mesh()})); g.m.add(m, o); };
  const both = (part, mat, m) => { put(part, mat, m); put(part, mat, m, {flip: true, map: mirror}); };
  const rigid = (m, b) => m.skin(() => [[b, 1]]), BONE = [.90, .85, .73], V3 = (p) => { const n = noise(p[0] * 26 / U, p[1] * 26 / U, p[2] * 26 / U), k = .86 + .22 * n; return BONE.map((v) => v * k); }, bone = (m) => m.paint(V3);
  const tuck = (p, d) => { const q = F.project(p, e, -d, 6, .5 * U); return q.every(Number.isFinite) && F.eval(...q) < -d * .3 ? q : p; };
  const arcF = (f) => body.at(f)[17], fAt = (s) => { let a = 0, b = body.M; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; arcF(m) < s ? (a = m) : (b = m); } return a; };
  const f0 = body.f(K.spine[0]), fN = body.f(K.spine[4] + .25), s0 = arcF(f0), sN = arcF(fN), sE = arcF(body.M), g = sN - s0, sT = mix(sN, s0, K.chest); // g：身體（屁股到脖子根）多長
  const HL = K.nose[0] - head.at(0)[0] + head.c0;

  // ---- 頭骨、下巴 ----
  {
    const headF = new Field([{tube: head, k: 0}, ...(jaw ? [{tube: jaw, k: K.jawK || .08}] : [])], K.bumps.filter((b) => b[0] > K.headJ[0]).map((b) => b.slice())), Th = T * {bear: 1.15, capy: 1.25, eleph: 2.0, chimp: 1.15}[id], h = {bear: .0092, capy: .0046, eleph: .023, chimp: .0034}[id], th = h * 2.7;
    const E = K.eye, ed = nrm(K.eyeDir), er = K.eyeR * {bear: 2.0, capy: 1.75, eleph: 2.7, chimp: 1.55}[id], ln = (x) => lineY(K, x), sdw = {bear: .82, capy: .84, eleph: .86, chimp: .97}[id]; // 頭骨比臉窄：肉在兩邊
    const cyl = (x, y, z, o, d, r) => { const p = [x - o[0], y - o[1], z - o[2]], t = dot(p, d); return Math.max(len3(add(p, d, -t)) - r - Math.max(0, t) * .1, -t - r * 1.6); };
    const eo = [E[0], E[1], E[2] * sdw], fos = {bear: [-.085, .012, .042, .046], capy: [-.052, -.010, .022, .020], eleph: [-.24, .06, .10, .15], chimp: [-.040, .002, .012, .020]}[id]; // 眼睛後面的凹洞（咬東西的肌肉從這裡穿過去）
    const nz = {bear: [1.312, 1.082, .024, .021], capy: [.622, .552, .016, .015], eleph: [2.06, 2.36, .20, .10], chimp: [.452, .776, .0085, .0115]}[id];
    const shape = (x, y, z) => { const az = Math.abs(z) / sdw; let v = headF.eval(x, y, az) + Th; if (id === 'capy' || id === 'bear') { const q = Math.hypot((x - (E[0] + fos[0] * .55)) / (.075 * U), (y - (E[1] - .035 * U)) / (.018 * U), (Math.abs(z) - E[2] * 1.06) / (.018 * U)); v = smin(v, (q - 1) * .018 * U, .012 * U); } return v; };
    const box = (() => { const b = [head.bb[0], Math.min(head.bb[1], jaw ? jaw.bb[1] : 9), head.bb[3], head.bb[4], head.bb[5]]; return [[b[0], b[1], -b[4]], [b[2] + .02, b[3], b[4]]]; })();
    const occ = [head.at(0)[0] - head.c0 + Th, K.headJ[1] - (id === 'eleph' ? .10 : 0)];
    const skull = nets((x, y, z) => {
      const az = Math.abs(z), o = shape(x, y, z); let v = Math.max(o, -(o + th)); v = Math.min(v, Math.max(o, az - th * .35)); // 外殼＋中間一片
      { const floor = Math.max(o, Math.abs(y - (ln(x) + .012 * U)) - th * .6, K.hinge[0] - .03 * U - x); v = Math.min(v, floor); }
      v = smax(v, ln(x) + .003 * U - y, .004 * U); // 嘴線以上
      v = smax(v, -cyl(x, y, az, eo, ed, er), .006 * U); // 眼窩
      v = Math.min(v, Math.max(o, Math.abs(len3([x - eo[0] + ed[0] * er * .9, y - eo[1], az - eo[2] + ed[2] * er * .9]) - er * 1.05) - th * .4, (x - eo[0]) * ed[0] + (az - eo[2]) * ed[2] + er * .35)); // 眼窩後面的骨壁
      v = smax(v, -Math.max(Math.hypot((x - E[0] - fos[0]) / fos[2], (y - E[1] - fos[1]) / fos[3]) * Math.min(fos[2], fos[3]) - Math.min(fos[2], fos[3]), E[2] * .55 - az), .006 * U);
      v = smax(v, -Math.max(Math.hypot((y - nz[1]) / nz[3], az / nz[2]) * Math.min(nz[2], nz[3]) - Math.min(nz[2], nz[3]), nz[0] - (id === 'eleph' ? .55 : .05 * U) - x), .004 * U); // 鼻孔（大象的又高又大）
      return smax(v, -(Math.hypot((x - occ[0]) / 2, y - occ[1], z) - .020 * U * (id === 'eleph' ? 1.2 : 1)), .004 * U);
    }, box, h);
    put('skull', 'bone', rigid(skull.paint((p) => { const o = shape(...p), k = mix(.22, 1, ss(-th * 2.4, -th * .6, o)); return V3(p).map((v) => v * k); }), B.head));
    const zc = Math.max(id === 'eleph' ? .055 : .012 * U, h * 2.4);
    const man = nets((x, y, z) => {
      const az = Math.abs(z), o = shape(x, y, z) - Th * .62, H = K.hinge, ram = ss(K.mouth.from[0] + .01 * U, H[0], x); // ram：往關節升上去的那一片
      const top = mix(ln(x) - .004 * U, H[1] + .012 * U, ram); let v = smax(o, y - top, .006 * U);
      v = smax(v, H[0] - .035 * U - x + (y - H[1]) * .25, .008 * U);
      let w = 0; { let a = 0, b = E[2] * 2.2; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; shape(x, Math.min(y, top - .006 * U), m) - Th * .62 < 0 ? (a = m) : (b = m); } w = a; }
      const front = ss(K.mouth.to[0] - .055 * U, K.mouth.to[0] - .012 * U, x); v = smax(v, w - zc * mix(1, 1.4, ram) - front * w - az, .004 * U); // 中間空的，前面接起來
      return Math.min(v, Math.max(Math.hypot(x - H[0], y - H[1]) - .013 * U * (id === 'eleph' ? 1.5 : 1), Math.abs(az - E[2] * (id === 'chimp' ? 1.5 : 1)) - .018 * U));
    }, box, h);
    put('jaw', 'bone', rigid(bone(man), B.jaw));
  }

  // ---- 脊椎 ----
  const tmpl = (kind) => nets((x, y, z) => {
    const az = Math.abs(z), r = Math.hypot(y, z); let v = Math.max(r - .42 - .10 * (x * 2) ** 2, Math.abs(x) - .46);
    if (kind !== 'end') {
      v = smin(v, Math.hypot(Math.max(Math.abs(x + .05) - .17, 0), Math.max(Math.abs(y - 1.05) - .72, 0), Math.max(az - .05, 0)) - .06, .12);
      v = smin(v, Math.hypot(Math.max(Math.abs(x) - .12, 0), Math.max(Math.abs(y - .36) - .04, 0), Math.max(az - 1.05, 0)) - .075, .12);
      v = smin(v, Math.hypot(Math.abs(x) - .42, y - .60, az - .2) - .12, .12);
    }
    return v;
  }, [[-.62, -.7, -1.25], [.62, 1.95, 1.25]], kind === 'end' ? .13 : .115);
  const TV = {on: tmpl('on'), end: tmpl('end')};
  const col = (f) => { const r = body.at(f), t = (arcF(f) - s0) / g, k = mix(mix(K.col[0], K.col[1], clamp(t, 0, 1)), K.col[2], ss(.94, 1.25, t)); return {r, c: [r[0] + r[6] * r[12] * k, r[1] + r[7] * r[12] * k, 0], k}; };
  const place = (part, c, tx, ty, L, R0, up, wd, type, w, lean) => { const m = new Mesh(), t = TV[type]; for (let i = 0; i < t.p.length; i += 3) { let [x, y, z] = [t.p[i] * L * .95, t.p[i + 1], t.p[i + 2]]; y = y > .4 ? .4 * R0 + ((y - .4) / 1.42) * (up - .4 * R0) : y * R0; z = Math.abs(z) > .42 ? Math.sign(z) * (.42 * R0 + ((Math.abs(z) - .42) / .70) * (wd - .42 * R0)) : z * R0; if (y > .4 * R0) x -= (y - .4 * R0) * lean; m.p.push(c[0] + tx * x - ty * y, c[1] + ty * x + tx * y, z); } m.i = t.i.slice(); m.normals(); put(part, 'bone', bone(m).skin(() => w)); };
  const vert = (part, f, L, thick, wd = 2.1, lean = .3, spk = 1) => { const {r, c, k} = col(f), R0 = L * thick, up = Math.max(R0 * .8, (r[12] * (1 - k) - T * 1.5) * spk); place(part, c, r[3], r[4], L, R0, up, Math.min(r[14] * .5, R0 * wd), 'on', F.spineW(f), lean); };
  const run = (part, a, b, n, fn) => { for (let i = 0; i < n; i++) fn(fAt(mix(a, b, (i + .5) / n)), Math.abs(b - a) / n, i / Math.max(1, n - 1), i); };
  const [nC, nT, nL, nS, nK] = K.count, sL0 = mix(s0, sT, -.02), thk = {bear: .62, capy: .60, eleph: .78, chimp: .62}[id], sTop = {bear: .8, capy: .8, eleph: .95, chimp: .75}[id];
  run('neckBones', sN, sE + (id === 'eleph' ? .10 : .02 * U), nC, (f, L, t) => vert('neckBones', f, L, mix(thk * .95, .66, t), 1.6, .1, .55));
  run('spine', sL0, sT, nL, (f, L) => vert('spine', f, L, thk * .92, 2.5, .05, .62));
  run('spine', sT, sN, nT, (f, L, t) => vert('spine', f, L, thk * mix(1, .95, t), 1.8, mix(.25, .5, t), mix(.6, sTop, t)));
  { // 薦骨和尾巴
    const {r, c} = col(f0), L = g * .19 / nS, d = nrm([-1, id === 'chimp' ? -.55 : tail ? -.05 : -.35, 0]); let p = [c[0], c[1], 0], dir = d; const R = g / (nL + nT) * thk;
    for (let i = 0; i < nS; i++) { const q = add(p, dir, L * .5 * (i ? 1 : .6)); place('hips', q, -dir[0], -dir[1], L * 1.06, R * mix(1, .6, i / nS), R * 1.5, R * mix(2.4, 1.3, i / nS), 'on', [[0, 1]], -.1); p = add(p, dir, L); }
    if (tail) { const a = tail.f(.9) , pts = []; let from = p; for (let i = 0; i < nK; i++) { const f = mix(a, tail.M * .985, (i + 1) / nK), q = tail.at(f), to = [q[0], q[1], 0]; pts.push([lerp3(from, to, .5), nrm(sub(to, from)), len3(sub(to, from)), Math.min(q[12], q[14]) - T * .5, tail.M * 0 + f / tail.M]); from = to; } for (const [q, dr, l, r2, t] of pts) place('tailBones', q, -dr[0], -dr[1], l * .98, Math.max(Math.min(r2 * .62, l * .55), .003 * U), Math.max(r2 * .8, .004 * U), Math.max(r2, .004 * U), t < .5 ? 'on' : 'end', t < .38 ? [[8, 1]] : t < .66 ? [[9, 1]] : [[10, 1]], 0); }
    else for (let i = 0; i < nK; i++) { const q = add(p, dir, L * .62 * (i + .6)); place('tailBones', q, -dir[0], -dir[1], L * .6, R * .45 * (1 - i / nK * .6), R * .5, R * .5, 'end', [[0, 1]], 0); }
    void r;
  }
  // ---- 肋骨、胸骨 ----
  const tk = g * {bear: .0125, capy: .012, eleph: .0145, chimp: .0115}[id], surf = (f, a, k) => body.surf(f, a, k), rk = {bear: .84, capy: .86, eleph: .88, chimp: .86}[id];
  for (let i = 0; i < nT; i++) {
    const s = mix(sT, sN, (i + .5) / nT), f = fAt(s), u = i / (nT - 1), long = u > .42, end = long ? mix(2.78, 2.86, u) : mix(1.55, 2.5, u / .42), {c} = col(f), st = [], back = g * .16;
    for (let q = 0; q <= 10; q++) { const t = q / 10, a = mix(.34, end, t), ff = fAt(clamp(s - back * Math.sin(t * 1.9) * (long ? 1 : .8) + (long ? back * .55 * t ** 3 : 0), 2 * 1e-3, sE)), p = surf(ff, a, mix(rk, rk - .05, t) - (q === 0 ? .10 : 0)); if (q === 0) st.push([c[0], c[1] + tk * .8, tk * 2.4, tk, tk, tk * .8]); st.push([p[0], p[1], p[2], tk * mix(1.35, .85, t), tk * mix(1.35, .85, t), tk * .6]); }
    both('ribs', 'bone', bone(spindle(st, 26, 8, {lat: [1, 0, 0]})).skin(() => F.spineW(f)));
  }
  { const st = []; for (let i = 0; i <= 9; i++) { const s = mix(mix(sT, sN, .40), mix(sT, sN, .95), i / 9), p = surf(fAt(s), Math.PI, rk - .06); st.push([p[0], p[1], 0, tk * 1.2, tk * 1.2, tk * (i % 2 ? 1.6 : 2.4) * (i === 0 || i === 9 ? .5 : 1)]); } put('ribs', 'bone', bone(spindle(st, 40, 10)).skin((p) => F.spineW(body.closest(p[0], p[1], 0)))); }

  // ---- 手腳的長骨 ----
  const lng = (a, b, r, h0 = 1.75, h1 = 1.7, bow = [0, 0, 0], fl = 1) => { const st = [0, .035, .11, .3, .55, .8, .91, .97, 1].map((t, i) => { const q = [.35 * h0, .9 * h0, h0, 1.05, .92, 1.08, h1, .92 * h1, .4 * h1][i] * r, p = add(lerp3(a, b, t), bow, Math.sin(Math.PI * t)); return [...p, q, q * .92, q * fl]; }); return bone(spindle(st, 26, 13)); };
  const L = K.hind.j, A = K.fore.j, R1 = (j, s) => { const v = j.r.reduce((p, q) => (Math.abs(q[0] - s) < Math.abs(p[0] - s) ? q : p)); return Math.min(v[1], v[2], v[3]); };
  const rh = R1(K.hind, 1), rf = R1(K.fore, 1), an = R1(K.hind, 2), wr = R1(K.fore, 2), bk = {bear: .34, capy: .42, eleph: .40, chimp: .42}[id];
  both('legBones', 'bone', rigid(lng(add(L[0], [0, 0, -.012 * U]), L[1], rh * bk, 1.7, 1.85, [rh * .08, 0, 0]), B.hind));
  { const h = add(L[0], [0, rh * .06, -rh * .30]); both('legBones', 'bone', rigid(bone(spindle([[...add(h, [0, 0, -rh * bk * 1.4]), .001, .001, .001], [...add(h, [0, 0, -rh * bk * .9]), rh * bk, rh * bk, rh * bk], [...h, rh * bk * 1.25, rh * bk * 1.25, rh * bk * 1.25], [...add(L[0], [0, 0, 0]), rh * bk * .9, rh * bk * .9, rh * bk]], 14, 14)), B.hind)); }
  both('legBones', 'bone', rigid(lng(add(L[1], [0, -rh * .3, -rh * .1]), L[2], rh * bk * .86, 1.85, 1.35, [rh * .06, 0, 0]), B.hind + 1));
  both('legBones', 'bone', rigid(lng(add(L[1], [-rh * .20, -rh * .42, rh * .46]), add(L[2], [-an * .05, 0, an * .42]), rh * bk * .36, 1.7, 1.6), B.hind + 1));
  { const d = nrm(sub(lerp3(L[0], L[2], .5), L[1])), p = add(L[1], d, -rh * .62); both('legBones', 'bone', rigid(bone(spindle([[...add(p, [0, rh * .34, 0]), .002 * U, .002 * U, .002 * U], [...p, rh * .20, rh * .20, rh * .28], [...add(p, [0, -rh * .34, 0]), .002 * U, .002 * U, .002 * U]], 12, 12)), B.hind + 1)); } // 膝蓋骨
  const uz = nrm(sub(A[2], A[1]));
  both('armBones', 'bone', rigid(lng(A[0], A[1], rf * bk * 1.02, 1.95, 1.8), B.fore + 1));
  both('armBones', 'bone', rigid(lng(add(A[1], uz, -rf * .72), add(A[2], [-wr * .30, 0, wr * .28]), rf * bk * .68, 1.5, 1.4), B.fore + 2));
  both('armBones', 'bone', rigid(lng(add(A[1], [rf * .26, 0, -rf * .1]), add(A[2], [wr * .28, 0, -wr * .22]), rf * bk * .62, 1.6, 1.6), B.fore + 2));
  // 手掌腳掌：掌骨＋一節一節的趾骨
  for (const [n, J3, part, bb] of [['hind', L, 'legBones', B.hind + 2], ['fore', A, 'armBones', B.fore + 3]]) {
    const from = J3[2], base = J3[3], ar = n === 'hind' ? an : wr, list = digits.filter((d) => d.n === n && !d.col && d.i < 9), ids = [...new Set(list.map((d) => d.i))];
    for (const i of ids) { const ds = list.filter((d) => d.i === i), thumb = i === 4 && id === 'chimp', p0 = thumb ? ds[0].a : lerp3(ds[0].a, ds[0].b, id === 'chimp' && n === 'fore' ? 0 : .35), r = ds[0].ra; both(part, 'bone', rigid(lng(add(from, [ar * .15, -ar * .5, (p0[2] - from[2]) * .55]), p0, r * .40, 1.25, 1.45), bb)); ds.forEach((d, q) => { const a = q === 0 && !thumb && !(id === 'chimp' && n === 'fore') ? p0 : d.a; both(part, 'bone', rigid(lng(lerp3(a, d.b, .05), lerp3(a, d.b, d.tip ? 1.02 : .95), mix(d.ra, d.rb, .5) * .38, 1.45, d.tip ? .8 : 1.35), thumb ? bb : bb + 1)); }); }
    if (id === 'eleph') for (let i = 0; i < 5; i++) { const a = ((i - 2) * 33 * Math.PI) / 180, Rr = (n === 'hind' ? K.hind.col : K.fore.col), t = add(base, [Math.cos(a) * Rr * .72, -.085, Math.sin(a) * Rr * .72]), m = lerp3(from, t, .62); both(part, 'bone', rigid(lng(add(from, [Math.cos(a) * ar * .35, -ar * .35, Math.sin(a) * ar * .45]), m, .034, 1.3, 1.35), bb)); both(part, 'bone', rigid(lng(lerp3(m, t, .06), lerp3(m, t, .52), .030, 1.3, 1.2), bb)); both(part, 'bone', rigid(lng(lerp3(m, t, .58), t, .026, 1.2, .9), bb)); }
    for (let i = 0; i < 5; i++) { const a = i * 1.257, q = add(from, [Math.cos(a) * ar * .38, -ar * .18, Math.sin(a) * ar * .42]), r = ar * .30; both(part, 'bone', rigid(bone(spindle([[...add(q, [0, r, 0]), r * .3, r * .3, r * .3], [...add(q, [0, r * .5, 0]), r * .95, r * .95, r * .95], [...add(q, [0, -r * .5, 0]), r * .9, r * .9, r * .9], [...add(q, [0, -r, 0]), r * .3, r * .3, r * .3]], 9, 10)), bb)); }
    if (n === 'hind' && id !== 'eleph') { const h = [from[0] - (K.hind.heel || .02) * .8 - ar * .4, Math.max(ar * .45, .020 * U * .7), from[2]]; both(part, 'bone', rigid(lng(add(from, [0, -ar * .15, 0]), h, ar * .32, 1.2, 1.5), bb)); }
    if (id === 'eleph') { const c = [base[0] - .04, .085, base[2]], m = spindle([[c[0], .195, c[2], .03, .03, .03], [c[0], .175, c[2], .13, .13, .13], [c[0], .10, c[2], .175, .175, .175], [c[0], .035, c[2], .185, .185, .185], [c[0], .022, c[2], .03, .03, .03]], 18, 22, {lat: [0, 0, 1]}); both('footPad', 'organ', rigid(m.paint((p) => { const k = .9 + .2 * noise(p[0] * 40, p[1] * 40, p[2] * 40); return [.93 * k, .80 * k, .52 * k]; }), bb)); }
  }
  // ---- 肩胛骨、鎖骨、骨盆 ----
  {
    const S = K.fore.scap, a = A[0], zt = (x, y, d) => { let lo = 0, hi = 1.2 * U * 4; if (F.eval(x, y, 0) > 0) return S[2]; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; body.dist(x, y, m) < -d ? (lo = m) : (hi = m); } return lo; }, l = Math.hypot(S[0] - a[0], S[1] - a[1]), n = 9, st = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = mix(a[0], S[0], t), y = mix(a[1], S[1] - T, t), z = Math.min(mix(a[2], zt(x, y, T * 1.6), ss(0, .4, t)), zt(x, y, T * 1.3) + (t < .2 ? .05 * U : 0)), w = l * [.13, .11, .12, .16, .21, .25, .28, .29, .25, .08][i]; st.push([x, y, z, w, w, tk * (i === 0 ? 2.2 : 1.05)]); }
    both('shoulder', 'bone', rigid(bone(spindle(st, 30, 16)), B.fore));
    { const m = st.map((q, i) => [q[0], q[1], q[2] + tk * 1.3, tk * .7, tk * .7, tk * (i < 1 || i > 8 ? .4 : 1.7)]); both('shoulder', 'bone', rigid(bone(spindle(m, 24, 8)), B.fore)); } // 肩胛骨中間的一條脊
    if (id === 'chimp') { const t = surf(fAt(sN + .01), Math.PI - .12, .72); both('shoulder', 'bone', rigid(bone(spindle([[t[0], t[1], .008, .004, .004, .004], [t[0] + .012, t[1] + .02, .05, .0055, .0055, .0055], [a[0] + .012, a[1] + .03, a[2] * .72, .005, .005, .005], [a[0] + .002, a[1] + .024, a[2] * .95, .006, .006, .006]], 20, 9)), B.fore)); }
  }
  {
    const H = L[0], {c} = col(f0), G = g * {bear: 1, capy: 1.05, eleph: 1, chimp: .95}[id], up = c[1] - H[1], z0 = H[2] * .62, wide = {bear: .11, capy: .085, eleph: .23, chimp: .105}[id], fwd = {bear: .10, capy: .15, eleph: .13, chimp: .16}[id], hi = {bear: 1.12, capy: 1.0, eleph: 1.10, chimp: 1.25}[id];
    const P = (x, y, z, a, b, cc) => [H[0] + x * G, H[1] + y, z, a * G, b * G, cc * G], tz = {bear: .15, capy: .062, eleph: .56, chimp: .088}[id];
    both('hips', 'bone', rigid(bone(spindle([P(-.005, -.02 * G, z0, .032, .032, .030), P(.012, up * .25, z0 * 1.0, .036, .036, .022), P(fwd * .45, up * .62, mix(z0, tz, .5), wide * .7, wide * .7, .014), P(fwd * .8, up * .92, mix(z0, tz, .85), wide, wide, .012), P(fwd, up * hi, tz, wide * .85, wide * .85, .012), P(fwd * 1.05, up * hi + G * .02, tz, wide * .3, wide * .3, .006)], 30, 18, {lat: nrm([0, .25, 1])})), 0));
    const low = Math.min(.40 * up + .10 * G, H[1] * .4);
    both('hips', 'bone', rigid(bone(spindle([P(-.01, 0, z0, .032, .032, .024), P(-.10, -low * .35, z0 * .95, .018, .018, .016), P(-.135, -low * .7, z0 * .9, .026, .030, .018), P(-.15, -low * .95, z0 * .8, .010, .010, .010)], 20, 11)), 0));
    both('hips', 'bone', rigid(bone(spindle([P(.0, -.01 * G, z0, .030, .030, .022), P(.045, -low * .55, z0 * .62, .016, .016, .015), P(.03, -low * .95, z0 * .22, .024, .024, .020), P(-.02, -low * 1.0, z0 * .06, .022, .022, .014), P(-.09, -low * .95, z0 * .5, .013, .013, .011), P(-.14, -low * .92, z0 * .8, .012, .012, .010)], 34, 10)), 0));
  }

  // ---- 肌肉：一束一束，壓在皮膚底下 ----
  const RED = [.60, .18, .15], TEN = [.88, .77, .69], sk = T;
  const muscle = (part, st, {nu = 30, nv = 24, pair = true, lat} = {}) => {
    const t = new Tube(st, {M: 120, tw: 3, ...(lat ? {lat} : {})}), m = loft(t, Array.from({length: nu}, (_, i) => (i / (nu - 1)) * t.M), nv), P = m.p;
    for (let i = 0; i < P.length; i += 3) {
      if (F.eval(P[i], P[i + 1], P[i + 2]) + sk > 0) { const p = [P[i], P[i + 1], P[i + 2]], r = t.at(clamp(Math.floor(i / 3 / nv) / (nu - 1), 0, 1) * t.M), o = [r[0], r[1], r[2]]; let a = 0, b = 1; const c = F.eval(...o) + sk < 0 ? o : tuck(o, sk * 2.2); for (let q = 0; q < 8; q++) { const h = (a + b) / 2; F.eval(...lerp3(c, p, h)) + sk < 0 ? (a = h) : (b = h); } [P[i], P[i + 1], P[i + 2]] = lerp3(c, p, a); }
      if (pair) P[i + 2] = Math.max(P[i + 2], .0015 * U);
    }
    m.normals(); m.c = [];
    for (let i = 0; i < m.count; i++) { const r = i < nu * nv ? Math.floor(i / nv) / (nu - 1) : i === nu * nv ? 0 : 1, j = i % nv, ten = Math.max(1 - ss(0, .13, r), ss(.86, 1, r)), k = .80 + .34 * noise(j * 1.7, r * 2.2, 3) + ((j & 1) - .5) * .18; m.c.push(...[0, 1, 2].map((q) => clamp(mix(RED[q], TEN[q], ten * .85) * k, 0, 1))); }
    m.skin((p) => skinW(p)); pair ? both(part, 'muscle', m) : put(part, 'muscle', m);
  };
  const X = (s) => fAt(s0 + s * g), seg = (a, b, an0, k, w0, h0, n = 9) => Array.from({length: n}, (_, i) => { const t = i / (n - 1), f = X(mix(a, b, t)), r = body.at(f), p = surf(f, typeof an0 === 'function' ? an0(t) : an0, k), s = Math.sin(Math.PI * clamp(.06 + t * .88, 0, 1)) ** .6; return [...p, r[12] * h0 * s, r[12] * h0 * s, r[14] * w0 * s]; });
  const nE = (sE - s0) / g;
  muscle('backMuscle', seg(-.04, 1.0, .32, .78, .34, .26), {nu: 60});
  muscle('backMuscle', seg(-.03, .92, .82, .82, .26, .34), {nu: 60});
  muscle('backMuscle', [...Array.from({length: 7}, (_, i) => { const t = i / 6, f = X(mix(.18, .72, t)), p = surf(f, mix(.75, 1.35, t), .93), r = body.at(f); return [...p, r[12] * mix(.10, .42, t), r[12] * mix(.10, .42, t), r[14] * .09]; }), [...lerp3(surf(X(.84), 1.6, .92), A[0], .5), rf * 1.2, rf * 1.2, rf * .5], [...add(A[0], [-.02 * U, -.05 * U, 0]), rf * .3, rf * .3, rf * .3]], {nu: 44}); // 背闊肌
  muscle('neckMuscle', seg(.88, nE + .02, .45, .66, .42, .42), {nu: 40}); muscle('neckMuscle', seg(.92, nE + .02, 1.35, .72, .30, .48), {nu: 40}); muscle('neckMuscle', seg(.94, nE + .01, 2.45, .66, .40, .42), {nu: 40});
  muscle('bellyMuscle', seg(.0, .74, 2.78, .90, .34, .14), {nu: 46}); muscle('bellyMuscle', seg(.0, .72, 2.12, .90, .17, .56), {nu: 46}); muscle('bellyMuscle', seg(.06, .70, 1.46, .90, .15, .50), {nu: 46});
  muscle('thighMuscle', [[-.10, .55, .5], [-.02, .8, .95], [.06, 1.1, 1.05], [.13, 1.5, .8]].map(([u, a, k], i) => { const p = surf(X(Math.max(u, .004)), a, .84), rr0 = body.at(X(Math.max(u, .004))); return [p[0] + Math.min(0, u) * g, p[1], p[2], rr0[12] * .42 * k, rr0[12] * .42 * k, rr0[14] * .30 * k * (i === 0 ? .7 : 1)]; }), {nu: 34, nv: 26}); // 屁股
  for (let i = 0; i < 4; i++) muscle('bellyMuscle', [0, .33, .66, 1].map((t) => { const p = surf(X(mix(.56 + i * .075, .50 + i * .075, t)), mix(1.35, 2.45, t), .95), r = body.at(X(.6)); return [...p, g * .035 * Math.sin(Math.PI * mix(.15, .85, t)), g * .035 * Math.sin(Math.PI * mix(.15, .85, t)), r[14] * .055]; }), {nu: 18, nv: 14, lat: [1, 0, 0]}); // 前鋸肌：一格一格
  muscle('armMuscle', [...[0, .3, .6].map((t) => { const p = surf(X(mix(.80, .98, t)), mix(2.95, 2.5, t), .90), r = body.at(X(.9)); return [...p, r[12] * .22, r[12] * .22, r[14] * .20 * (t ? 1 : .5)]; }), [...lerp3(A[0], A[1], .25), rf * .6, rf * .6, rf * .4], [...lerp3(A[0], A[1], .45), rf * .15, rf * .15, rf * .15]], {nu: 28}); // 胸肌
  const limb = (J, a, b, R, o) => { const ax = nrm(sub(J[b], J[a])), fo = nrm([-ax[1], ax[0], 0]), sg = fo[0] > 0 ? 1 : -1, z = [0, 0, 1]; return (part, list, opt) => muscle(part, list.map(([t, f, l, w, h]) => [...add(add(lerp3(J[a], J[b], t), fo, sg * f * R), z, l * R), w * R, w * R, h * R]), opt); };
  const rr = (Lk, s) => { let i = 0; while (i < Lk.r.length - 2 && Lk.r[i + 1][0] < s) i++; const t = clamp((s - Lk.r[i][0]) / (Lk.r[i + 1][0] - Lk.r[i][0]), 0, 1); return [1, 2, 3].map((q) => mix(Lk.r[i][q], Lk.r[i + 1][q], t)); };
  { // 大腿、小腿
    const [f1, b1, w1] = rr(K.hind, .4), th = limb(L, 0, 1, 1), y = .05;
    th('thighMuscle', [[-.35, f1 * .1, w1 * .1, f1 * .2, w1 * .2], [-.1, f1 * .40, w1 * .30, f1 * .48, w1 * .45], [.35, f1 * .52, w1 * .25, f1 * .46, w1 * .52], [.75, f1 * .42, w1 * .1, f1 * .34, w1 * .42], [1.0, rh * .72, 0, rh * .30, rh * .42], [1.12, rh * .70, 0, rh * .1, rh * .16]], {nu: 34});
    th('thighMuscle', [[-.42, -b1 * .15, w1 * .2, b1 * .2, w1 * .2], [-.12, -b1 * .25, w1 * .42, b1 * .48, w1 * .40], [.3, -b1 * .15, w1 * .55, b1 * .46, w1 * .40], [.75, -b1 * .1, w1 * .5, b1 * .34, w1 * .30], [1.12, -rh * .1, rh * .75, rh * .30, rh * .20], [1.25, 0, rh * .7, rh * .1, rh * .1]], {nu: 34});
    th('thighMuscle', [[-.25, -b1 * .75, w1 * .05, b1 * .15, w1 * .15], [.05, -b1 * .68, w1 * .1, b1 * .36, w1 * .48], [.5, -b1 * .58, w1 * .1, b1 * .34, w1 * .50], [.95, -rh * .7, rh * .1, rh * .52, rh * .55], [1.3, -rh * .75, rh * .1, rh * .16, rh * .2]], {nu: 34});
    void y;
    const [f2, b2, w2] = rr(K.hind, 1.35), cf = limb(L, 1, 2, 1);
    cf('calfMuscle', [[-.10, -rh * .5, 0, rh * .2, rh * .25], [.08, -b2 * .42, 0, b2 * .52, w2 * .78], [.32, -b2 * .42, 0, b2 * .54, w2 * .80], [.62, -b2 * .40, 0, b2 * .30, w2 * .42], [.92, -an * .72, 0, an * .22, an * .26], [1.02, -an * .72, 0, an * .10, an * .12]], {nu: 32});
    cf('calfMuscle', [[-.02, f2 * .3, w2 * .2, f2 * .14, w2 * .2], [.18, f2 * .46, w2 * .22, f2 * .46, w2 * .62], [.5, f2 * .42, w2 * .15, f2 * .36, w2 * .48], [.88, an * .45, 0, an * .28, an * .32], [1.05, an * .4, 0, an * .10, an * .14]], {nu: 28, nv: 18});
  }
  { // 肩膀、手臂
    const S = K.fore.scap, [f1, b1, w1] = rr(K.fore, .3), ar = limb(A, 0, 1, 1), zS = (t) => { const p = lerp3(S, A[0], t); return p; };
    for (const [dx, k] of [[.075, .6], [-.09, .75]]) muscle('armMuscle', [0, .25, .55, .85, 1.02].map((t, i) => { const p = zS(t), q = tuck([p[0] + dx * U * 2.4 * (1 - t) * (id === 'eleph' ? 1.6 : id === 'bear' ? 1 : .7), p[1] - T, Math.max(p[2], .03 * U) + .25 * U], T * 1.4 + w1 * .22), w = f1 * k * [.25, .62, .66, .50, .2][i]; return [...q, w, w, w1 * [.12, .26, .32, .32, .15][i]]; }), {nu: 28}); // 肩胛骨上的兩塊
    ar('armMuscle', [[-.30, 0, w1 * .2, f1 * .2, w1 * .15], [-.05, 0, w1 * .48, f1 * .66, w1 * .46], [.3, f1 * .1, w1 * .56, f1 * .50, w1 * .40], [.65, f1 * .08, w1 * .45, f1 * .16, w1 * .16]], {nu: 26}); // 三角肌
    ar('armMuscle', [[-.1, f1 * .42, 0, f1 * .15, w1 * .18], [.25, f1 * .50, w1 * .05, f1 * .40, w1 * .55], [.65, f1 * .42, 0, f1 * .32, w1 * .45], [1.0, rf * .55, 0, rf * .20, rf * .25], [1.12, rf * .5, 0, rf * .08, rf * .1]], {nu: 28});
    ar('armMuscle', [[-.22, -b1 * .5, 0, b1 * .22, w1 * .2], [.1, -b1 * .52, w1 * .1, b1 * .50, w1 * .62], [.5, -b1 * .50, w1 * .05, b1 * .44, w1 * .58], [.86, -rf * .72, 0, rf * .44, rf * .52], [1.04, -rf * .8, 0, rf * .15, rf * .2]], {nu: 30});
    const [f2, b2, w2] = rr(K.fore, 1.3), lo = limb(A, 1, 2, 1);
    lo('armMuscle', [[-.08, f2 * .1, w2 * .2, f2 * .2, w2 * .2], [.14, f2 * .40, w2 * .2, f2 * .52, w2 * .68], [.45, f2 * .36, w2 * .12, f2 * .44, w2 * .56], [.85, wr * .4, 0, wr * .30, wr * .4], [1.05, wr * .35, 0, wr * .12, wr * .18]], {nu: 28, nv: 20});
    lo('armMuscle', [[-.05, -b2 * .3, 0, b2 * .2, w2 * .2], [.16, -b2 * .42, w2 * .05, b2 * .50, w2 * .70], [.45, -b2 * .38, 0, b2 * .42, w2 * .56], [.85, -wr * .45, 0, wr * .28, wr * .38], [1.05, -wr * .4, 0, wr * .12, wr * .18]], {nu: 28, nv: 20});
  }
  { // 咬東西的肌肉：太陽穴一塊、臉頰一塊
    const H = K.hinge, E = K.eye, q = (x, y, d) => tuck([x, y, .3 * U], d), hh = E[1] - H[1], v = .001 * U; void v;
    const w = {bear: .046, capy: .034, eleph: .16, chimp: .022}[id], c0 = q(E[0] - w * 1.5, E[1] + w * 1.05, T + w * .3), c1 = q(E[0] - w * 1.4, E[1] + w * .1, T + w * .4), c2 = q(mix(H[0], K.mouth.from[0], .45), mix(H[1], E[1], .05), T + w * .5), c3 = q(mix(H[0], K.mouth.from[0], .4), H[1] - w * .9, T + w * .4);
    const jm = (st) => { const n = out.length; muscle('jawMuscle', st, {nu: 24, nv: 18}); void n; };
    jm([[...add(c0, [0, w * .5, 0]), w * .2, w * .2, w * .1], [...c0, w * 1.05, w * 1.05, w * .36], [...c1, w * .85, w * .85, w * .40], [...lerp3(c1, c2, .7), w * .4, w * .4, w * .3], [...c2, w * .12, w * .12, w * .12]]);
    jm([[...add(c2, [w * .3, w * .35, 0]), w * .2, w * .2, w * .1], [...add(c2, [w * .1, 0, 0]), w * .8, w * .8, w * .36], [...lerp3(c2, c3, .55), w * .85, w * .8, w * .38], [...c3, w * .5, w * .5, w * .25], [...add(c3, [0, -w * .3, 0]), w * .1, w * .1, w * .1]]);
    void hh;
  }
  if (trunk) { // 象鼻：滿滿都是肌肉，沒有骨頭。外圈一條一條直的，中間兩根管子
    const nu = 90, nv = 48, fs = Array.from({length: nu}, (_, i) => mix(.02, .985, i / (nu - 1)) * trunk.M), m = loft(trunk, fs, nv, (p, i, j, th) => { const r = trunk.at(fs[i]), k = 1 - T * 1.1 / r[14] - .035 * (.5 + .5 * Math.cos(th * 12)); return lerp3([r[0], r[1], r[2]], p, k); }).normals(); m.c = []; for (let i = 0; i < m.count; i++) { const j = i % nv, row = Math.floor(i / nv), k = .72 + .34 * (.5 - .5 * Math.cos(j / nv * Math.PI * 2 * 12)) + .12 * noise(j * 2.1, row * .5, 1); m.c.push(.62 * k, .20 * k, .17 * k); } m.skin((p) => skinW(p)); put('trunkMuscle', 'muscle', m);
  }
  if (id === 'bear') { // 脂肪：皮膚底下厚厚一層
    const fs = Array.from({length: 40}, (_, i) => mix(-.02, .985, i / 39) * (body.M)), nv = 56, m = loft(body, fs.map((f) => clamp(f, 0, body.M)), nv, (p, i, j, th) => { let q = body.surf(clamp(fs[i], 0, body.M), th, .955); if (i === 0) q = add(q, [-body.c0 * .55, 0, 0]); const o = body.at(clamp(fs[i], 0, body.M)); return i === 0 ? lerp3([o[0] - body.c0 * .62, o[1], 0], q, .72) : q; }).normals(); m.paint((p) => { const n = noise(p[0] * 13, p[1] * 13, p[2] * 13), k = .90 + .18 * n; return [.96 * k, .86 * k, .62 * k]; }).skin((p) => skinW(p)); put('fat', 'fat', m); }

  // ---- 裡面 ----
  const Wt = (p) => F.spineW(body.closest(p[0], p[1], 0));
  const org = (part, st, c, w, o = {}) => { const t = new Tube(st, {M: 160, tw: 2, ...(o.lat ? {lat: o.lat} : {})}), nu = o.nu || 34, nv = o.nv || 26, m = loft(t, Array.from({length: nu}, (_, i) => (i / (nu - 1)) * t.M), nv, (p) => { const k = (o.lump || 0) * (noise(p[0] / g * (o.q || 22), p[1] / g * (o.q || 22), p[2] / g * (o.q || 22)) - .5); return [p[0] + k * g * .3, p[1] + k * g, p[2] + k * g * (p[2] >= 0 ? 1 : -1)]; }).normals(); m.paint((p) => { const n = .84 + .3 * noise(p[0] / g * 30, p[1] / g * 30, p[2] / g * 30); return c.map((v) => clamp(v * n, 0, 1)); }).skin(w || Wt); (o.pair ? both : put)(part, 'organ', m); };
  const Q = (u, y, z = 0) => { const f = X(u), r = body.at(f), h = y > 0 ? r[12] : r[13]; return [r[0] + r[6] * h * y, r[1] + r[7] * h * y, r[14] * z]; }, kr = body.at(X(.5))[14] / g / .30, og = {bear: 1.24, capy: 1.28, eleph: 1.30, chimp: 1.10}[id], S = (p, a, b, c) => [...p, a * g * og, b * g * kr * og, c * g * kr * og]; // kr：身體多胖
  const cu = mix(1 - K.chest, 1, .5); // 胸腔中間
  org('lungs', [S(Q(cu + .30, .20, .24), .01, .01, .01), S(Q(cu + .22, .24, .34), .07, .10, .07), S(Q(cu + .06, .30, .42), .10, .155, .10), S(Q(cu - .10, .36, .44), .09, .13, .095), S(Q(cu - .22, .42, .38), .012, .012, .012)], [.88, .56, .54], null, {pair: true, lump: .02});
  org('heart', [S(Q(cu + .15, .06), .012, .012, .012), S(Q(cu + .13, -.04), .055, .055, .058), S(Q(cu + .09, -.20), .068, .070, .070), S(Q(cu + .05, -.38), .044, .046, .044), S(Q(cu + .035, -.47), .008, .008, .008)], [.64, .13, .13], null, {nu: 26});
  org('heart', [S(Q(cu + .14, -.02, .05), .02, .02, .02), S(Q(cu + .18, .14, .04), .02, .02, .02), S(Q(cu + .13, .30, .02), .02, .02, .02), S(Q(cu - .02, .36, 0), .018, .018, .018), S(Q(.3, .40, 0), .012, .012, .012), S(Q(.04, .42, 0), .006, .006, .006)], [.76, .22, .20], null, {nu: 40, nv: 12});
  const du = 1 - K.chest * .62; // 橫膈膜後面
  org('liver', [S(Q(du + .05, -.20, .1), .01, .01, .01), S(Q(du + .02, -.22, .25), .055, .11, .14), S(Q(du - .02, -.24, .18), .060, .13, .16), S(Q(du - .07, -.28, .06), .035, .08, .10), S(Q(du - .10, -.30, 0), .005, .005, .005)], [.46, .16, .13], null, {lump: .015});
  org('stomach', [S(Q(du + .02, .14, -.10), .018, .018, .018), S(Q(du - .02, .06, -.30), .065, .085, .075), S(Q(du - .07, -.10, -.42), .085, .115, .090), S(Q(du - .13, -.28, -.26), .06, .08, .075), S(Q(du - .16, -.30, -.04), .028, .028, .028), S(Q(du - .17, -.28, .06), .008, .008, .008)], [.84, .58, .48], null, {});
  const throat = (y, r0, u1) => { const st = [], a = body.M * .995, b = X(u1); for (let i = 0; i <= 12; i++) { const f = mix(a, b, i / 12), q = body.at(f), h = q[13]; st.push([q[0] - q[6] * h * y, q[1] - q[7] * h * y, 0, r0 * g, r0 * g, r0 * g]); } const e0 = lerp3([st[0][0], st[0][1], 0], [K.hinge[0], K.hinge[1] - .02 * U, 0], .8); st.unshift([...e0, r0 * g, r0 * g, r0 * g]); return st; };
  const cb = {bear: 1, capy: .95, eleph: .9, chimp: .95}[id];
  org('windpipe', throat(.52, .019 * cb, cu + .13), [.92, .86, .76], Wt, {nu: 120, nv: 12});
  { const m = out.find((o) => o.part === 'windpipe').m; for (let i = 0; i < m.count; i++) { const k = Math.floor(i / 12) % 4 < 2 ? 1.05 : .72; for (let q = 0; q < 3; q++) m.c[i * 3 + q] = Math.min(1, m.c[i * 3 + q] * k); } }
  org('gullet', throat(.22, .013 * cb, du + .02), [.82, .44, .40], Wt, {nu: 60, nv: 12});
  { // 小腸、大腸、盲腸
    const G = {bear: [9, .036, .36, .52, 0], capy: [8, .030, .30, .44, 1], eleph: [7, .036, .32, .46, 1], chimp: [8, .029, .32, .44, .5]}[id], st = [], n = 60, hiU = du - .16, loU = .0;
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * G[0] * Math.PI, u = mix(hiU, loU, t) + .02 * Math.sin(a * .5), p = Q(u, -.36 + G[2] * Math.cos(a) * (.75 + .25 * Math.sin(t * 9)), G[3] * Math.sin(a)); st.push([...p, G[1] * g, G[1] * g, G[1] * g]); } st[n][3] = st[n][4] = st[n][5] = G[1] * g * .4;
    org('gut', st, [.90, .64, .58], Wt, {nu: 320, nv: 12, lat: [1, 0, 0]});
    if (G[4]) { // 吃草、吃葉子的：盲腸和大腸又大又長
      const k = G[4] === 1 ? 1 : .62, sc = [[.06, -.50, .30, .02], [.10, -.52, .50, .070], [.20, -.50, .52, .092], [.30, -.52, .34, .090], [.33, -.58, .0, .080], [.27, -.55, -.30, .066], [.17, -.50, -.44, .058], [.06, -.38, -.40, .046], [.0, -.20, -.22, .036], [-.05, -.05, -.05, .026], [-.12, .0, 0, .020]];
      org('cecum', sc.map(([u, y, z, r]) => { const p = Q(u, y, z * .92), q = r * k * g * (id === 'eleph' ? 1.30 : id === 'capy' ? 1.45 : 1.25); return [...p, q, q, q]; }), [.74, .50, .34], Wt, {nu: 150, nv: 22, lump: .012, q: 34, lat: [1, 0, 0]}); const m = out.find((o) => o.part === 'cecum').m; void m;
    } else org('cecum', [[.30, -.05, .42, .008], [.29, .04, .46, .030], [.18, .10, .50, .032], [.06, .04, .40, .030], [-.02, .0, .16, .028], [-.10, .02, 0, .020]].map(([u, y, z, r]) => [...Q(u, y, z), r * g, r * g, r * g]), [.78, .52, .42], Wt, {nu: 60, nv: 16, lump: .008, q: 40, lat: [1, 0, 0]});
  }
  org('kidneys', [S(Q(.30, .34, .24), .006, .006, .006), S(Q(.27, .33, .27), .036, .040, .034), S(Q(.22, .33, .27), .040, .040, .036), S(Q(.17, .34, .25), .032, .036, .032), S(Q(.145, .35, .23), .006, .006, .006)], [.52, .16, .15], null, {pair: true, nu: 22});
  { // 腦
    const E = K.eye, b = {bear: .052, capy: .021, eleph: .165, chimp: .049}[id], p = {bear: [.990, 1.195], capy: [.375, .572], eleph: [1.44, 2.42], chimp: [.338, .832]}[id], r = id === 'chimp' ? [1.12, .92, 1.10] : id === 'eleph' ? [.95, .80, 1.15] : [1.0, .74, .84], m = nets((x, y, z) => { const az = Math.abs(z), X0 = (x - p[0]) / b, Y0 = (y - p[1]) / b, Z0 = az / b; let v = Math.hypot(X0 / r[0], Y0 / r[1], (Z0 - .28) / (r[2] - .22)) - 1; v = smin(v, (Math.hypot((X0 + r[0] * .85) / .5, (Y0 + r[1] * .55) / .42, Z0 / .62) - 1) * .5, .1); v += .10 * Math.exp(-((Z0 / .07) ** 2)) * ss(-.7, .1, Y0); const q = [X0 * 5 + 2.2 * noise(X0 * 3, Y0 * 3, Z0 * 3), Y0 * 5 + 2.2 * noise(X0 * 3 + 7, Y0 * 3, Z0 * 3), Z0 * 5]; return (v + (id === 'capy' ? .02 : .06) * Math.sin(q[0] + 1.6 * Math.sin(q[1] * 1.3)) * Math.sin(q[1] + 1.4 * Math.sin(q[2] * 1.2))) * b * .6; }, [[p[0] - b * 1.9, p[1] - b * 1.4, -b * 1.5], [p[0] + b * 1.5, p[1] + b * 1.3, b * 1.5]], b * .075);
    put('brain', 'organ', rigid(m.paint((q) => { const n = .86 + .26 * noise(q[0] / b * 6, q[1] / b * 6, q[2] / b * 6); return [.92 * n, .66 * n, .64 * n]; }), B.head)); void E; void HL;
  }
  for (const o of out) if (['ribs', 'spine', 'neckBones', 'shoulder', 'hips', 'lungs', 'heart', 'liver', 'stomach', 'gut', 'cecum', 'kidneys', 'windpipe', 'gullet'].includes(o.part)) { const P = o.m.p; for (let i = 0; i < P.length; i += 3) if (F.eval(P[i], P[i + 1], P[i + 2]) > -T * .5) { const s = Math.sign(P[i + 2]) || 1, q = tuck([P[i], P[i + 1], Math.abs(P[i + 2])], T * .7); P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2] * s; } }
  return out;
}
