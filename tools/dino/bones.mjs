// 骨頭、肌肉、內臟：都照同一副身體的尺寸算，所以一定裝得進皮膚裡。
import {Tube, Field, Mesh, loft, spindle, nets, noise, ss, mix, clamp, smin} from './geo.mjs';

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const len3 = (a) => Math.hypot(...a);
export const nrm = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// 頭骨的洞：[x, y, 半寬, 半高, 斜幾度]，單位是「頭長」，從眼睛算起（x 往前、y 往上）
const HOLES = {
  trex: {eye: [.0, -.035, .046, .100, -10], list: [[.20, -.12, .095, .078, 16], [.36, -.17, .030, .022, 20], [-.135, -.12, .046, .100, -10], [.565, -.13, .060, .032, 14]], jaw: [[.10, .5, .060, .026, 0]]},
  trike: {eye: [.0, .0, .040, .046, 0], list: [[.36, -.13, .105, .095, 0], [-.13, -.22, .030, .040, 10]], jaw: []},
  stego: {eye: [.0, .0, .090, .068, 0], list: [[.50, -.06, .075, .038, 8], [-.19, .0, .050, .085, -10]], jaw: [[.12, .5, .055, .026, 0]]},
  brachio: {eye: [.0, -.01, .078, .100, -8], list: [[.215, .03, .085, .120, 14], [.18, -.135, .060, .055, 20], [-.13, -.05, .036, .120, -12]], jaw: []},
  raptor: {eye: [.0, .0, .090, .085, 0], list: [[.205, -.065, .075, .062, 8], [.33, -.10, .028, .020, 0], [-.165, -.03, .048, .090, -8], [.62, -.075, .050, .026, 10]], jaw: [[.12, .5, .060, .022, 0]]},
  ankylo: {eye: [.0, .0, .052, .046, 0], list: [[.50, -.05, .046, .040, 0]], jaw: []},
};
const COUNT = {trex: [10, 13, 5, 42], trike: [9, 12, 8, 42], stego: [10, 16, 4, 44], brachio: [13, 12, 5, 48], raptor: [9, 13, 5, 28], ankylo: [8, 11, 7, 26]};

export function inside(id, K, R) {
  const {body, jaw, F, W, J, LEN} = R, out = [], HL = LEN.head, e = LEN.e;
  const put = (part, mat, m, o = {}) => { let g = out.find((x) => x.part === part && x.mat === mat); if (!g) out.push((g = {part, mat, m: new Mesh()})); g.m.add(m, o); };
  const both = (part, mat, m) => { put(part, mat, m); put(part, mat, m, {flip: true, map: R.mirror}); };
  const rigid = (m, b) => m.skin(() => [[b, 1]]);
  const V3 = (p, s) => { const n = noise(p[0] / LEN.u * 9, p[1] / LEN.u * 9, p[2] / LEN.u * 9), k = .86 + .22 * n; return [s[0] * k, s[1] * k, s[2] * k]; };
  const BONE = [.90, .85, .73], bone = (m) => m.paint((p) => V3(p, BONE));

  const tuck = (p, d) => { const q = F.project(p, e, -d, 5, LEN.u * .25); return F.eval(...q) > -d * .3 || len3(sub(q, p)) > LEN.u * .25 ? p : q; };
  // ---- 頭骨、下巴 ----
  const Hs = HOLES[id], T = K.skin * .75, eye = K.eye, occ = body.at(body.f(K.headAt + .6))[0], cut = body.f(K.headAt + .45); // 頭骨從頭的第一節開始，不要把脖子那截也算進去
  const headF = new Field([{tube: body, k: 0, lo: cut}], K.bumps.filter((b) => b[0] > occ - HL * .1).map((b) => [b[0], b[1], b[2] * .9, b[3], b[4], b[5], b[6] * .8]));
  const pit = (K.pitch * Math.PI) / 180, cp = Math.cos(pit), sp = Math.sin(pit), hole = (h, x, y, ox = eye[0], oy = eye[1]) => { const a = (h[4] * Math.PI) / 180, X = x - ox, Y = y - oy, dx = X * cp - Y * sp - h[0] * HL, dy = X * sp + Y * cp - h[1] * HL, u = (dx * Math.cos(a) + dy * Math.sin(a)) / (h[2] * HL), v = (-dx * Math.sin(a) + dy * Math.cos(a)) / (h[3] * HL); return (Math.hypot(u, v) - 1) * Math.min(h[2], h[3]) * HL; };
  const th = HL * .032, h = HL / 84, smax = (a, b, k) => -smin(-a, -b, k);
  const headBox = (t, lo) => { const b = [1e9, 1e9, -1e9, -1e9, 0]; for (let f = lo; f <= t.M; f += 4) { const r = t.at(f), q = Math.max(r[12], r[13]) * 1.25; b[0] = Math.min(b[0], r[0] - q * .2); b[1] = Math.min(b[1], r[1] - q); b[2] = Math.max(b[2], r[0] + q * .3); b[3] = Math.max(b[3], r[1] + q); b[4] = Math.max(b[4], r[14] * 1.3); } return [[b[0], b[1], -b[4]], [b[2], b[3], b[4]]]; };
  {
    const skull = nets((x, y, z) => {
      const o = smax(headF.eval(x, y, z) + T, occ - HL * .02 - x, HL * .05), az = Math.abs(z);
      let v = Math.max(o, -(o + th));
      v = Math.min(v, Math.max(o, Math.abs(z) - HL * .012)); // 中間的隔板
      const hs = [Hs.eye, ...Hs.list];
      for (const q of hs) v = smax(v, -Math.max(hole(q, x, y), HL * .022 - az), HL * .012);
      return smax(v, -(Math.hypot((x - occ) / 2, y - body.at(cut + 6)[1] - HL * .03, z) - HL * .045), HL * .01); // 後面有一個洞，脊髓從這裡出來
    }, headBox(body, cut), h);
    put('skull', 'bone', rigid(skull.paint((p) => { const o = headF.eval(...p) + T, k = mix(.16, 1, ss(-th * 2.2, -th * .5, o)); return V3(p, BONE).map((v) => v * k); }), R.B.head));
    const jF = new Field([{tube: jaw, k: 0}]), corner = jaw.at(jaw.f(jaw.st.length * .55));
    const man = nets((x, y, z) => {
      const o = jF.eval(x, y, z) + Math.min(T * .7, jaw.r[13] * .16), az = Math.abs(z), r = jaw.r, f = jaw.lf / jaw.M;
      let v = smax(o, Math.min(r[14] * .5, r[14] - HL * .035) - ss(.72, .9, f) * r[14] - az, HL * .01);
      for (const q of Hs.jaw) v = smax(v, -hole(q, x, y, K.hinge[0] + HL * .12, corner[1] - HL * .5 + HL * .03), HL * .01);
      return v;
    }, headBox(jaw, 0), h);
    put('jaw', 'bone', rigid(bone(man), R.B.jaw));
  }

  // ---- 脊椎：一節一節 ----
  const N = COUNT[id];
  const tmpl = (kind) => nets((x, y, z) => {
    const az = Math.abs(z), r = Math.hypot(y, z);
    let v = Math.max(r - .40 - .10 * (x * 2) ** 2, Math.abs(x) - .46); // 椎體：兩頭粗、中間細
    if (kind !== 'end') {
      v = smin(v, Math.max(Math.hypot(Math.max(Math.abs(x + .05) - .17, 0), Math.max(Math.abs(y - 1.05) - .72, 0), Math.max(az - .035, 0)) - .05, -9), .12); // 上面的棘突
      v = smin(v, Math.max(Math.hypot(Math.max(Math.abs(x) - .10, 0), Math.max(Math.abs(y - .42) - .03, 0), Math.max(az - 1.05, 0)) - .065, -9), .12); // 兩邊的橫突
      v = smin(v, Math.hypot(Math.abs(x) - .42, y - .60, az - .2) - .11, .12);
    }
    if (kind === 'tail') v = smin(v, Math.hypot(Math.max(Math.abs(x + .2 + (y + .8) * .25) - .05, 0), Math.max(Math.abs(y + 1.05) - .55, 0), Math.max(az - .02, 0)) - .055, .06); // 下面的脈弧
    return v;
  }, [[-.62, -1.8, -1.25], [.62, 1.95, 1.25]], kind === 'end' ? .13 : .115);
  const TV = {neck: tmpl('neck'), back: tmpl('back'), tail: tmpl('tail'), end: tmpl('end')};
  const col = (f) => { // 脊椎走在身體裡多高
    const r = body.at(f), a = ss(body.f(K.hip) * .3, body.f(K.hip), f), b = ss(body.f(K.neck) - 14, body.f(K.neck) + 14, f), k = mix(mix(K.column[0], K.column[1], a), K.column[2], b);
    return {r: r.slice(), c: [r[0] + r[6] * r[12] * k, r[1] + r[7] * r[12] * k, 0], k};
  };
  const vert = (part, f, L, type, thick) => {
    const {r, c, k} = col(f), R0 = L * thick, up = Math.max(R0 * .8, r[12] * (1 - k) - K.skin * 1.4), dn = Math.max(R0, (r[13] + r[12] * k) * .72), wd = Math.max(R0, Math.min(r[14] * .62, R0 * 2.1)), m = new Mesh(), t = TV[type];
    for (let i = 0; i < t.p.length; i += 3) {
      let [x, y, z] = [t.p[i] * L * .96, t.p[i + 1], t.p[i + 2]];
      y = y > .4 ? .4 * R0 + ((y - .4) / 1.42) * (up - .4 * R0) : y < -.42 ? -.42 * R0 - ((-y - .42) / 1.24) * (Math.min(dn, up * 1.1) - .42 * R0) : y * R0;
      z = Math.abs(z) > .42 ? Math.sign(z) * (.42 * R0 + ((Math.abs(z) - .42) / .70) * (wd - .42 * R0)) : z * R0;
      if (y > .4 * R0) x -= (y - .4 * R0) * (type === 'neck' ? .1 : .28);
      m.p.push(c[0] + r[3] * x + r[6] * y, c[1] + r[4] * x + r[7] * y, z);
    }
    m.i = t.i.slice();
    m.normals();
    const w = R.spineW(f);
    put(part, 'bone', bone(m).skin(() => w));
  };
  const arc = (f) => body.at(f)[17], fAt = (s) => { let a = 0, b = body.M; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; arc(m) < s ? (a = m) : (b = m); } return a; };
  const sH0 = arc(body.f(K.hip - .55)), sH1 = arc(body.f(K.hip + .62)), sN = arc(body.f(K.neck)), sHd = arc(body.f(K.headAt + .62)), hipR = body.at(body.f(K.hip));
  const run = (part, a, b, n, type, tk0, tk1, pw = 1) => { const cs = []; for (let i = 0; i < n; i++) cs.push(mix(a, b, ((i + .5) / n) ** pw)); cs.forEach((s, i) => { const L = Math.abs((i ? s - cs[i - 1] : cs[1] - s)); vert(part, fAt(s), L, typeof type === 'function' ? type(i / n) : type, mix(tk0, tk1, i / n)); }); };
  run('neckBones', sN, sHd - (sHd - sN) * .01, N[0], 'neck', id === 'trike' ? .9 : .62, id === 'brachio' ? .36 : .62);
  run('spine', sH0, sH1, N[2], 'back', .62, .62);
  run('spine', sH1, sN, N[1], 'back', .60, .62);
  run('tailBones', sH0, arc(body.M) * 0 + LEN.body * .004, N[3], (t) => (t < (id === 'raptor' ? .35 : .62) ? 'tail' : 'end'), .62, .30, 1.12);

  // ---- 肋骨、肚子的肋骨 ----
  const tk = LEN.trunk * .0125;
  const surf = (f, a, k) => body.surf(f, a, k);
  for (let i = 0; i < N[1]; i++) {
    const s = mix(sH1, sN, (i + .5) / N[1]), f = fAt(s), u = i / (N[1] - 1), short = Math.sin(Math.PI * clamp(.14 + u * .82, 0, 1)) ** .5, end = (mix(70, K.ribs[2], short) * Math.PI) / 180, {r, c} = col(f), st = [];
    const n = 9;
    for (let q = 0; q <= n; q++) {
      const t = q / n, a = mix(.42, end, t), p = surf(clamp(f - (LEN.trunk * .16 * t * t / LEN.step), 2, body.M), a, K.ribs[1] - .03 * t);
      if (q === 0) st.push([c[0], c[1] + tk * 1.2, tk * 2.2, tk * 1.1, tk * 1.1, tk * .8]);
      st.push([p[0], p[1], p[2], tk * mix(1.25, .75, t), tk * mix(1.25, .75, t), tk * .62]);
    }
    const w = R.spineW(f);
    both('ribs', 'bone', bone(spindle(st, 22, 7, {lat: [1, 0, 0]})).skin(() => w));
  }
  if (K.belly) for (let i = 0; i < 14; i++) {
    const f = fAt(mix(sH1 - (sN - sH1) * .02, sN - (sN - sH1) * .22, i / 13)), st = [];
    for (let q = 0; q <= 6; q++) { const p = surf(f + (q * LEN.trunk * .012) / LEN.step, Math.PI - q * .115, .90); st.push([p[0], p[1], q ? p[2] : .0001, tk * .55 * (1 - q * .1), tk * .55 * (1 - q * .1), tk * .5]); }
    const w = R.spineW(f);
    both('gastralia', 'bone', bone(spindle(st, 12, 6, {lat: [1, 0, 0]})).skin(() => w));
  }

  // ---- 長骨：兩頭粗、中間細 ----
  const long = (a, b, r, h0 = 1.75, h1 = 1.7, bow = [0, 0, 0]) => { const st = [0, .035, .11, .3, .55, .8, .91, .97, 1].map((t, i) => { const q = [.35 * h0, .9 * h0, h0, 1.05, .92, 1.08, h1, .92 * h1, .4 * h1][i] * r, p = add(lerp3(a, b, t), bow, Math.sin(Math.PI * t)); return [...p, q, q * .92, q]; }); return bone(spindle(st, 24, 12)); };
  const L = K.hind.j, A = K.fore.j, R1 = (j, s) => { const v = j.r.reduce((p, q) => (Math.abs(q[0] - s) < Math.abs(p[0] - s) ? q : p)); return Math.min(v[1], v[2], v[3]); };
  const rh = R1(K.hind, 1), rf = R1(K.fore, 1), an = R1(K.hind, 2), wr = R1(K.fore, 2);
  both('legBones', 'bone', rigid(long(add(L[0], [0, 0, -LEN.u * .02]), L[1], rh * .40, 1.6, 1.9, [rh * .25, 0, 0]), R.B.fem));
  both('legBones', 'bone', rigid(long(add(L[1], [0, -rh * .5, -rh * .14]), L[2], rh * .33, 1.9, 1.35, [rh * .1, 0, 0]), R.B.tib));
  both('legBones', 'bone', rigid(long(add(L[1], [-rh * .35, -rh * .6, rh * .42]), add(L[2], [-an * .05, 0, an * .42]), rh * .13, 1.8, 1.6), R.B.tib));
  const digits = (part, set, base, from, r, bMeta, bToe, free) => {
    if (free) return set.forEach((t) => { const a = (t[0] * Math.PI) / 180, d = nrm([Math.cos(a), -.35, Math.sin(a)]), hd = add(base, [0, 0, t[5]]), n = Math.max(2, Math.min(3, Math.round(t[1] / t[2] / 3))); both(part, 'bone', rigid(long(add(from, [0, 0, t[5] * .7]), hd, t[2] * .5, 1.3, 1.4), bMeta)); for (let q = 0; q < n; q++) both(part, 'bone', rigid(long(add(hd, d, (t[1] * q) / n), add(hd, d, (t[1] * (q + .92)) / n), t[2] * .42, 1.4, 1.35), bToe)); });
    set.forEach((t, i) => {
      const fan = t[5], hd = [base[0], base[1], base[2] + fan];
      both(part, 'bone', rigid(long(add(from, [0, -r * .2, fan * .55]), add(hd, [0, t[2] * .1, 0]), Math.max(t[2] * .42, r * .16), 1.25, 1.35), bMeta));
      const a = (t[0] * Math.PI) / 180, d = [Math.cos(a), 0, Math.sin(a)], y0 = Math.max(t[2], base[1]), n = Math.max(1, Math.min(4, Math.round(t[1] / t[2] / 1.35)));
      for (let q = 0; q < n; q++) { const p = add(hd, d, (t[1] * q) / n), z = add(hd, d, (t[1] * (q + .92)) / n); p[1] = mix(y0, t[3], q / n); z[1] = mix(y0, t[3], (q + .92) / n); both(part, 'bone', rigid(long(p, z, t[2] * .36, 1.4, 1.35), bToe)); }
    });
  };
  digits('legBones', K.toes, L[3], L[2], an, R.B.met, R.B.toe);
  const uz = nrm(sub(A[2], A[1]));
  both('armBones', 'bone', rigid(long(A[0], A[1], rf * .42, 1.85, 1.75), R.B.hum));
  both('armBones', 'bone', rigid(long(add(A[1], uz, -rf * .7), add(A[2], [-wr * .25, 0, wr * .2]), rf * .26, 1.5, 1.4), R.B.uln));
  both('armBones', 'bone', rigid(long(add(A[1], [rf * .35, 0, -rf * .1]), add(A[2], [wr * .25, 0, -wr * .2]), rf * .22, 1.7, 1.5), R.B.uln));
  digits('armBones', K.fingers, A[3], A[2], wr, R.B.han, R.B.fin, K.fore.free);

  // ---- 肩胛骨、屁股的骨頭 ----
  {
    const n = 8, st = [], f0 = body.closest(A[0][0], A[0][1], 0), a1 = .62, tilt = (LEN.trunk * (id === 'brachio' ? .22 : .34)) / LEN.step;
    let a0 = 1.9; { let best = 1e9; for (let a = .6; a < 2.9; a += .03) { const p = surf(f0, a, .9), q = Math.abs(p[1] - A[0][1]); if (q < best) (best = q), (a0 = a); } }
    for (let i = 0; i <= n; i++) { const t = i / n, p = surf(f0 + (1 - t) * 3 - tilt * t, mix(a0, a1, t), .93), w = LEN.trunk * (i === 0 ? .03 : mix(.052, .034, Math.sin(Math.PI * t)) + .018 * t ** 3); st.push([...p, w, w, tk * 1.1]); }
    const q = surf(f0 + 3, a0 + .35, .92);
    st.unshift([...q, LEN.trunk * .045, LEN.trunk * .045, tk], [...surf(f0 + 5, a0 + .6, .92), tk, tk, tk * .5].slice(0, 6));
    [st[0], st[1]] = [st[1], st[0]];
    both('shoulder', 'bone', bone(spindle(st, 26, 14, {lat: nrm(sub(surf(f0, (a0 + a1) / 2, 1), surf(f0, (a0 + a1) / 2, .5)))})).skin(() => R.spineW(f0)));
    if (K.belly) { const sL = [0, 1, 2, 3, 4].map((i) => { const p = surf(f0 + 10 - i * 1.2, Math.PI - i * .24, .9); return [p[0], p[1], i ? p[2] : .0001, tk * .8, tk * .8, tk * .7]; }); both('shoulder', 'bone', bone(spindle(sL, 12, 8, {lat: [1, 0, 0]})).skin(() => R.spineW(f0))); }
  }
  {
    const H = L[0], z = Math.max(H[2] * .62, tk * 3), g = LEN.trunk, up = hipR[12] * .72, fw = id === 'raptor' ? .2 : .26, px = (x, y, a, b, c, zz = z) => [H[0] + x * g, y, zz, a * g, b * g, c * g], top = hipR[1] + hipR[12] * .52;
    const P = R.B.pelvis, bl = K.hips === 'bird';
    both('hips', 'bone', rigid(bone(spindle([px(-fw * .95, top - g * .03, .01, .01, .008), px(-fw * .7, top, .05, .05, .014), px(-fw * .25, top - g * .01, .075, (top - H[1]) / g * .75, .018), px(.02, top - g * .012, .08, (top - H[1]) / g * .95, .022), px(fw * .45, top - g * .02, .07, .055, .018, z * 1.1), px(fw * (bl ? 1.35 : .85), top - g * (bl ? .055 : .03), .05, .06, .014, z * (bl ? 1.7 : 1.25)), px(fw * (bl ? 1.75 : 1.0), top - g * (bl ? .085 : .04), .01, .01, .006, z * (bl ? 1.95 : 1.3))], 28, 14)), P));
    const low = hipR[1] - hipR[13] * .86, d = H[1] - low;
    const isch = [[...add(H, [-g * .02, -d * .08, z - H[2]]), g * .03, g * .03, g * .02], [H[0] - g * .12, H[1] - d * .36, z * .8, g * .020, g * .020, g * .014], [H[0] - g * .24, H[1] - d * .68, z * .45, g * .016, g * .016, g * .012], [H[0] - g * .31, H[1] - d * .84, z * .25, g * .022, g * .022, g * .012]];
    both('hips', 'bone', rigid(bone(spindle(isch, 16, 10)), P));
    if (bl) {
      both('hips', 'bone', rigid(bone(spindle(isch.map((s) => [s[0] + g * .022, s[1] - g * .035, s[2] * 1.02, s[3] * .55, s[4] * .55, s[5] * .6]), 14, 8)), P)); // 鳥臀：恥骨往後，跟坐骨並排
      both('hips', 'bone', rigid(bone(spindle([[...add(H, [g * .02, -d * .1, z - H[2]]), g * .02, g * .02, g * .014], [H[0] + g * .16, H[1] - d * .22, z * .95, g * .024, g * .024, g * .010], [H[0] + g * .30, H[1] - d * .26, z * 1.0, g * .028, g * .028, g * .009], [H[0] + g * .36, H[1] - d * .26, z * 1.0, g * .012, g * .012, g * .005]], 16, 10)), P));
    } else {
      const back = id === 'raptor' ? -1 : 1; // 蜥臀：恥骨往前往下；伶盜龍像鳥，恥骨往後斜
      const pt = [H[0] + back * g * (back > 0 ? .13 : .10), low + d * .06, z * .3];
      both('hips', 'bone', rigid(bone(spindle([[...add(H, [g * .02, -d * .08, z - H[2]]), g * .032, g * .032, g * .02], [...lerp3([H[0], H[1], z], pt, .45), g * .022, g * .022, g * .018], [...lerp3([H[0], H[1], z], pt, .88), g * .024, g * .024, g * .018], [...pt, g * .045, g * .06, g * .02], [...add(pt, [0, -g * .02, 0]), g * .015, g * .02, g * .01]], 20, 10)), P));
    }
  }

  // ---- 肌肉：一束一束，壓在皮膚底下 ----
  const RED = [.60, .18, .15], TEN = [.86, .74, .66], sk = K.skin * .9;
  const muscle = (part, st, w, {nu = 34, nv = 30, pair = true, lat} = {}) => {
    const t = new Tube(st, {M: 120, ...(lat ? {lat} : {})}), m = loft(t, Array.from({length: nu}, (_, i) => (i / (nu - 1)) * t.M), nv), P = m.p;
    for (let i = 0; i < P.length; i += 3) {
      const v = F.eval(P[i], P[i + 1], P[i + 2]) + sk;
      if (v > 0) { // 凸出皮膚的，往這一束的中心縮
        const p = [P[i], P[i + 1], P[i + 2]], r = t.at(clamp(Math.floor(i / 3 / nv) / (nu - 1), 0, 1) * t.M), o = [r[0], r[1], r[2]];
        let a = 0, b = 1, c = F.eval(...o) + sk < 0 ? o : tuck(o, sk * 2.2);
        for (let q = 0; q < 7; q++) { const h = (a + b) / 2; F.eval(...lerp3(c, p, h)) + sk < 0 ? (a = h) : (b = h); }
        [P[i], P[i + 1], P[i + 2]] = lerp3(c, p, a);
      }
      if (pair) P[i + 2] = Math.max(P[i + 2], LEN.u * .004);
    }
    m.normals();
    m.c = [];
    for (let i = 0; i < m.count; i++) {
      const r = i < nu * nv ? Math.floor(i / nv) / (nu - 1) : i === nu * nv ? 0 : 1, j = i % nv, ten = Math.max(1 - ss(0, .13, r), ss(.85, 1, r)), g = .80 + .34 * noise(j * 1.7, r * 2.2, 3) + ((j & 1) - .5) * .16;
      m.c.push(...[0, 1, 2].map((q) => clamp(mix(RED[q], TEN[q], ten * .85) * g, 0, 1)));
    }
    m.skin(typeof w === 'function' ? w : () => w);
    pair ? both(part, 'muscle', m) : put(part, 'muscle', m);
  };
  const g = LEN.trunk, P0 = (f, a, k) => surf(f, a, k), Wp = (p) => W(p);
  { // 背肌、尾巴的大肌肉
    const seg = (f0, f1, a, k, w0, h0) => Array.from({length: 9}, (_, i) => { const t = i / 8, f = mix(f0, f1, t), p = P0(f, a, k), r = body.at(f), s = Math.sin(Math.PI * clamp(.06 + t * .88, 0, 1)) ** .6; return [...p, r[12] * h0 * s, r[12] * h0 * s, r[14] * w0 * s]; });
    muscle('backMuscle', seg(body.f(K.hip) - 6, body.f(K.neck), .42, .72, .30, .26), Wp, {nu: 60});
    muscle('backMuscle', seg(body.f(K.hip) - 4, body.f(K.neck) - 6, .95, .80, .22, .28), Wp, {nu: 60});
    muscle('tailMuscle', seg(body.f(K.hip) - 2, body.f(K.hip * .32), .62, .60, .40, .42), Wp, {nu: 50});
    const cf = seg(body.f(K.hip) - 1, body.f(K.hip * .36), 1.95, .56, .50, .62); // 從尾巴拉大腿的那一條
    cf.unshift([...lerp3(L[0], L[1], .42), g * .015, g * .02, g * .012]);
    muscle('tailMuscle', cf, Wp, {nu: 60});
    muscle('neckMuscle', seg(body.f(K.neck) - 10, body.f(K.headAt) + 2, .7, .60, .46, .48), Wp, {nu: 44});
    muscle('neckMuscle', seg(body.f(K.neck) - 8, body.f(K.headAt) + 1, 1.75, .62, .42, .52), Wp, {nu: 44});
    muscle('neckMuscle', seg(body.f(K.neck) - 6, body.f(K.headAt) + 1, 2.6, .60, .34, .42), Wp, {nu: 44});
    muscle('bellyMuscle', seg(body.f(K.hip) + 4, body.f(K.neck) - 12, 2.55, .86, .36, .16), Wp, {nu: 50});
    muscle('bellyMuscle', seg(body.f(K.hip) + 8, body.f(K.neck) - 16, 1.75, .92, .10, .42), Wp, {nu: 50});
  }
  { // 大腿、小腿
    const ax = nrm(sub(L[1], L[0])), fo = [-ax[1], ax[0], 0], at = (t, f, l) => add(add(lerp3(L[0], L[1], t), fo, f * rh), [0, 0, 1], l * rh), z1 = .35;
    const th2 = K.hind.r.find((r) => r[0] >= .4), F0 = th2[1] / rh, B0 = th2[2] / rh, S0 = th2[3] / rh;
    const mk = (pts, w) => muscle('thighMuscle', pts, w, {nu: 30, nv: 24});
    mk([[...at(-.28, F0 * .5, .4), rh * .15, rh * .15, rh * .1], [...at(0, F0 * .5, .55), rh * F0 * .36, rh * F0 * .36, rh * S0 * .36], [...at(.45, F0 * .52, .55), rh * F0 * .40, rh * F0 * .36, rh * S0 * .42], [...at(.8, F0 * .40, .3), rh * F0 * .26, rh * F0 * .22, rh * S0 * .32], [...at(1.0, .75, 0), rh * .2, rh * .15, rh * .25], [...at(1.1, .75, 0), rh * .08, rh * .06, rh * .1]], Wp);
    mk([[...at(-.3, 0, .6), rh * .15, rh * .15, rh * .1], [...at(0, -.1, .9), rh * F0 * .34, rh * B0 * .30, rh * S0 * .30], [...at(.45, -.1, 1.0), rh * F0 * .30, rh * B0 * .30, rh * S0 * .32], [...at(.85, -.2, .8), rh * .4, rh * .4, rh * .26], [...at(1.08, 0, .7), rh * .12, rh * .12, rh * .1]], Wp);
    mk([[...at(-.2, -B0 * .55, .3), rh * .15, rh * .15, rh * .1], [...at(.05, -B0 * .55, .45), rh * B0 * .34, rh * B0 * .34, rh * S0 * .36], [...at(.5, -B0 * .52, .45), rh * B0 * .34, rh * B0 * .34, rh * S0 * .40], [...at(.9, -B0 * .30, .3), rh * .42, rh * .42, rh * .34], [...at(1.15, -.85, .2), rh * .14, rh * .14, rh * .12]], Wp);
    const bx = nrm(sub(L[2], L[1])), bo = [-bx[1], bx[0], 0], bt = (t, f, l) => add(add(lerp3(L[1], L[2], t), bo, f * rh), [0, 0, 1], l * rh), cb = K.hind.r.find((r) => r[0] >= 1.2)[2] / rh;
    muscle('calfMuscle', [[...bt(-.06, -.4, .1), rh * .15, rh * .15, rh * .12], [...bt(.1, -cb * .48, .1), rh * cb * .40, rh * cb * .42, rh * .60], [...bt(.3, -cb * .50, .1), rh * cb * .40, rh * cb * .42, rh * .62], [...bt(.62, -.45, .05), rh * .3, rh * .3, rh * .34], [...bt(.96, -an / rh * .7, 0), an * .22, an * .22, an * .22], [...bt(1.04, -an / rh * .8, 0), an * .12, an * .12, an * .12]], Wp, {nu: 30, nv: 22});
    muscle('calfMuscle', [[...bt(-.02, .3, .25), rh * .12, rh * .12, rh * .1], [...bt(.18, .42, .28), rh * .34, rh * .34, rh * .40], [...bt(.5, .3, .2), rh * .25, rh * .25, rh * .28], [...bt(.98, .1, .1), an * .22, an * .22, an * .22], [...bt(1.1, .1, .1), an * .1, an * .1, an * .1]], Wp, {nu: 26, nv: 18});
  }
  { // 肩膀、手臂
    const ax = nrm(sub(A[1], A[0])), fo = [-ax[1], ax[0], 0], w = K.fore.r[1], at = (t, f, l) => add(add(lerp3(A[0], A[1], t), fo, f), [0, 0, 1], l), f0 = body.closest(A[0][0], A[0][1], 0), dz = w[3];
    muscle('armMuscle', [[...surf(f0 - (g * .16) / LEN.step, .75, .90), w[1] * .2, w[1] * .2, dz * .2], [...surf(f0 - (g * .08) / LEN.step, 1.15, .95), w[1] * .7, w[1] * .7, dz * .35], [...at(-.05, 0, dz * .4), w[1] * .62, w[2] * .62, dz * .5], [...at(.35, 0, dz * .5), w[1] * .42, w[1] * .42, dz * .42], [...at(.72, 0, dz * .3), w[1] * .14, w[1] * .14, dz * .16]], Wp, {nu: 32, nv: 26});
    muscle('armMuscle', [[...at(-.15, w[1] * .4, 0), w[1] * .15, w[1] * .15, dz * .15], [...at(.3, w[1] * .42, .1 * dz), w[1] * .36, w[1] * .3, dz * .5], [...at(.75, rf * .5, 0), rf * .5, rf * .4, rf * .5], [...at(1.08, rf * .5, 0), rf * .14, rf * .14, rf * .14]], Wp, {nu: 24, nv: 20});
    muscle('armMuscle', [[...at(-.2, -w[2] * .5, .1 * dz), w[2] * .15, w[2] * .15, dz * .15], [...at(.25, -w[2] * .46, .2 * dz), w[2] * .42, w[2] * .42, dz * .55], [...at(.7, -rf * .7, .1 * dz), rf * .62, rf * .62, rf * .62], [...at(1.0, -rf * .85, 0), rf * .2, rf * .2, rf * .2]], Wp, {nu: 24, nv: 20});
    const lo = (t, f, l) => add(lerp3(A[1], A[2], t), [f, 0, l]);
    muscle('armMuscle', [[...lo(-.05, 0, rf * .3), rf * .2, rf * .2, rf * .2], [...lo(.2, 0, rf * .25), rf * .72, rf * .72, rf * .6], [...lo(.55, 0, rf * .15), rf * .5, rf * .5, rf * .46], [...lo(.97, 0, 0), wr * .3, wr * .3, wr * .3], [...lo(1.05, 0, 0), wr * .15, wr * .15, wr * .15]], Wp, {nu: 24, nv: 20});
  }
  { // 咬東西的肌肉
    const hj = K.hinge, z = body.at(body.f(K.headAt + 1))[14], y1 = eye[1];
    muscle('jawMuscle', [[hj[0] - HL * .02, y1 + HL * .06, z * .55, HL * .02, HL * .02, z * .12], [hj[0] + HL * .0, mix(y1, hj[1], .3), z * .80, HL * .085, HL * .085, z * .26], [hj[0] + HL * .03, mix(y1, hj[1], .8), z * .88, HL * .10, HL * .09, z * .26], [hj[0] + HL * .06, hj[1] - HL * .08, z * .82, HL * .08, HL * .07, z * .2], [hj[0] + HL * .08, hj[1] - HL * .13, z * .74, HL * .02, HL * .02, z * .08]], (p) => { const t = ss(hj[1] + HL * .08, hj[1] - HL * .06, p[1]); return [[R.B.head, 1 - t], [R.B.jaw, t]]; }, {nu: 26, nv: 22});
  }

  // ---- 裡面 ----
  const org = (part, st, c, w, o = {}) => { const t = new Tube(st, {M: 160, ...(o.lat ? {lat: o.lat} : {})}), nu = o.nu || 34, nv = o.nv || 26, m = loft(t, Array.from({length: nu}, (_, i) => (i / (nu - 1)) * t.M), nv, (p) => { const k = (o.lump || 0) * (noise(p[0] / g * (o.q || 22), p[1] / g * (o.q || 22), p[2] / g * (o.q || 22)) - .5); return [p[0] + k * g * .3, p[1] + k * g, p[2] + k * g * (p[2] >= 0 ? 1 : -1)]; }).normals(); m.paint((p) => { const n = .84 + .3 * noise(p[0] / g * 30, p[1] / g * 30, p[2] / g * 30); return c.map((v) => clamp(v * n, 0, 1)); }).skin(w || Wt); (o.pair ? both : put)(part, 'organ', m); };
  const Wt = (p) => R.spineW(body.closest(p[0], p[1], 0));
  const Q = (u, y, z = 0) => { const f = fAt(mix(sH1, sN, u)), r = body.at(f), h = y > 0 ? r[12] : r[13]; return [r[0] + r[6] * h * y, r[1] + r[7] * h * y, r[14] * z]; }; // u 0 屁股～1 脖子根、y -1～1、z 0～1
  const S = (p, a, b, c) => [...p, a * g, b * g, c * g];
  org('lungs', [S(Q(.98, .30, .28), .01, .01, .01), S(Q(.9, .28, .36), .07, .08, .055), S(Q(.72, .28, .42), .10, .12, .075), S(Q(.55, .30, .40), .085, .10, .07), S(Q(.44, .32, .36), .01, .01, .01)], [.86, .52, .50], null, {pair: true, lump: .02});
  if (K.hips === 'lizard') {
    org('airSacs', [S(Q(.42, .34, .36), .01, .01, .01), S(Q(.34, .30, .40), .055, .07, .055), S(Q(.18, .22, .42), .06, .085, .06), S(Q(.02, .18, .36), .045, .06, .05), S(Q(-.05, .18, .34), .01, .01, .01)], [.62, .76, .86], null, {pair: true});
    org('airSacs', [S(Q(1.12, .1, .22), .01, .01, .01), S(Q(1.04, .0, .3), .05, .06, .05), S(Q(.96, -.12, .3), .045, .06, .05), S(Q(.9, -.2, .28), .01, .01, .01)], [.62, .76, .86], null, {pair: true});
  }
  org('heart', [S(Q(.86, .08), .015, .015, .015), S(Q(.83, .0), .055, .05, .055), S(Q(.79, -.14), .070, .065, .068), S(Q(.75, -.30), .045, .045, .042), S(Q(.735, -.38), .01, .01, .01)], [.62, .12, .12], null, {nu: 26});
  org('heart', [S(Q(.84, .02, .05), .02, .02, .02), S(Q(.88, .16, .04), .02, .02, .02), S(Q(.84, .27, .02), .02, .02, .02), S(Q(.70, .30, 0), .018, .018, .018), S(Q(.45, .32, 0), .012, .012, .012), S(Q(.2, .34, 0), .006, .006, .006)], [.74, .20, .18], null, {nu: 40, nv: 12});
  org('liver', [S(Q(.72, -.30, .02), .01, .01, .01), S(Q(.66, -.34, .1), .07, .09, .13), S(Q(.58, -.36, .12), .075, .10, .15), S(Q(.50, -.36, .08), .03, .05, .07), S(Q(.47, -.36, .06), .005, .005, .005)], [.44, .15, .12], null, {lump: .015});
  org('stomach', [S(Q(.62, .06, -.12), .02, .02, .02), S(Q(.55, -.02, -.22), .07, .08, .07), S(Q(.46, -.14, -.30), .10, .11, .09), S(Q(.37, -.22, -.22), .075, .085, .08), S(Q(.31, -.20, -.05), .03, .03, .03), S(Q(.29, -.2, 0), .008, .008, .008)], [.82, .55, .45], null, {});
  const throat = (y, r0, u1) => { const st = [], a = fAt(sN + (sHd - sN) * 1.04), b = fAt(mix(sH1, sN, u1)); for (let i = 0; i <= 12; i++) { const f = mix(a, b, i / 12), q = body.at(f), h = q[13]; st.push([q[0] - q[6] * h * y, q[1] - q[7] * h * y, 0, r0 * g, r0 * g, r0 * g]); } return st; };
  org('windpipe', throat(.56, .016, .86), [.90, .84, .74], Wt, {nu: 120, nv: 12});
  { const m = out.find((o) => o.part === 'windpipe').m; for (let i = 0; i < m.count; i++) { const k = Math.floor(i / 12) % 4 < 2 ? 1.05 : .72; for (let q = 0; q < 3; q++) m.c[i * 3 + q] = Math.min(1, m.c[i * 3 + q] * k); } }
  org('gullet', throat(.30, .014, .62), [.80, .42, .38], Wt, {nu: 60, nv: 12});
  { // 腸子：彎來彎去
    const st = [], big = K.hips === 'bird' || id === 'brachio', n = big ? 54 : 36, r = big ? .034 : .026;
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * (big ? 9 : 6.5) * Math.PI, u = mix(.40, -.04, t) + .03 * Math.sin(a * .5), p = Q(u, -.36 + .30 * Math.cos(a) * (.75 + .25 * Math.sin(t * 9)), .46 * Math.sin(a)); st.push([...p, r * g, r * g, r * g]); }
    st[n][3] = st[n][4] = st[n][5] = r * g * .4;
    org('gut', st, [.87, .60, .54], Wt, {nu: 300, nv: 12, lat: [1, 0, 0]});
  }
  { // 腦：很小，在眼睛後面
    const b = HL * {trex: .042, trike: .028, stego: .05, brachio: .05, raptor: .07, ankylo: .045}[id], p = [eye[0] - HL * .10, eye[1] + HL * (id === 'trex' ? -.03 : .0), 0];
    org('brain', [[p[0] + b * 2.6, p[1] - b * .3, 0, b * .2, b * .2, b * .3], [p[0] + b * 1.9, p[1] - b * .15, 0, b * .42, b * .38, b * .6], [p[0] + b * .5, p[1] + b * .1, 0, b * .95, b * .7, b * 1.05], [p[0] - b * .7, p[1], 0, b * .8, b * .7, b * .8], [p[0] - b * 1.9, p[1] - b * .5, 0, b * .4, b * .4, b * .4], [p[0] - b * 3.2, p[1] - b * 1.1, 0, b * .28, b * .28, b * .28]], [.90, .62, .60], () => [[R.B.head, 1]], {nu: 30, nv: 24, lump: .0});
  }
  // 顏色交代：肋骨等會被裁到皮膚外的（幾乎不會發生）往內收
  for (const o of out) if (['bone', 'organ'].includes(o.mat) && !['skull', 'jaw', 'legBones', 'armBones', 'tailBones'].includes(o.part)) { const P = o.m.p; for (let i = 0; i < P.length; i += 3) if (F.eval(P[i], P[i + 1], P[i + 2]) > -K.skin * .5) { const s = Math.sign(P[i + 2]) || 1, q = tuck([P[i], P[i + 1], Math.abs(P[i + 2])], K.skin * .6); P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2] * s; } }
  return out;
}
