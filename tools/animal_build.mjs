// 北極熊、水豚、大象、黑猩猩：用量好的身材算出皮膚、骨頭、肌肉、內臟，寫成 animal/sk/<種類>.bin；兩種之間的變形對應表寫成 animal/sk/<多>-<少>.bin。
// 用法：node tools/animal_build.mjs [bear capy eleph chimp]（不給就全部；改了任何一種，變形表會一起重算）
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {clamp, ss, mix} from './dino/geo.mjs';
import {ORDER, RICH, KINDS} from './animal/kinds.mjs';
import {makeShape, skinMesh, weights, B, mirror, NB, sub, cross, nrm} from './animal/body.mjs';
import {painter} from './animal/paint.mjs';
import {features, inside, lineY} from './animal/inside.mjs';
import {morphTo} from './animal/morph.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'animal/sk'), t0 = Date.now(), KB = (z) => (z.length / 1024).toFixed(0) + ' KB';
fs.mkdirSync(OUT, {recursive: true});
const PARTS = ['head', 'back', 'belly', 'arms', 'legs', 'ears', 'tail', 'trunk'];

function makeSkin(id) {
  const F = makeShape(id), M = skinMesh(F), {K, U} = F, W = weights(F, M), n = M.n;
  // 嘴巴剪開：跨過嘴線的三角形拿掉，上下兩邊各自拉回線上，合起來疊一點點，才不會露出一條縫
  if (id !== 'eleph') {
    const x0 = K.mouth.from[0], t = (i) => (M.P[i % n][0] - x0) / (K.mouth.to[0] - x0), up = (i) => M.P[i % n][1] > lineY(K, M.P[i % n][0]), keep = [], edge = new Set();
    for (let k = 0; k < M.I.length; k += 3) { const a = [M.I[k], M.I[k + 1], M.I[k + 2]], u = a.map(up); if (a.every((i) => t(i) > .0 && i % n < M.ear0) && (u[0] !== u[1] || u[1] !== u[2])) a.forEach((i) => edge.add(i % n)); else keep.push(...a); }
    M.I = keep; M.edge = [...edge].map((i) => [i, up(i)]);
    for (let i = 0; i < M.ear0; i++) { const q = ss(-.02, .10, t(i)); if (q <= 0 || M.P[i][1] > K.eye[1]) continue; const u = up(i), w = new Map(W[i]), h = (w.get(B.head) || 0) + (w.get(B.jaw) || 0), j = mix((w.get(B.jaw) || 0) / (h || 1), u ? 0 : 1, q); w.set(B.head, h * (1 - j)); w.set(B.jaw, h * j); W[i] = [...w].filter((l) => l[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = W[i].reduce((a, b) => a + b[1], 0); W[i].forEach((l) => (l[1] /= s)); }
    for (const i of edge) M.P[i][1] = mix(M.P[i][1], lineY(K, M.P[i][0]) + (up(i) ? -.0011 : .0011) * U, ss(-.02, .02, t(i)));
  }
  const paint = painter(F), C = M.P.map((p, i) => paint(p, M.N[i], i >= M.ear0 ? M.ear[i - M.ear0] : null));
  // 每個點屬於哪一塊皮
  const part = M.P.map((p, i) => {
    if (i >= M.ear0) return 5;
    const s = new Float64Array(8); for (const [b, v] of W[i]) s[b === 6 || b === 7 ? 0 : b >= 8 && b <= 10 ? 6 : b >= 29 && b <= 36 ? 7 : b >= B.fore + 1 && b < B.fore + 5 ? 3 : b >= B.hind && b < B.hind + 4 ? 4 : 1] += v;
    let m = 0; for (let k = 1; k < 8; k++) if (s[k] > s[m]) m = k; if (m === 1) { const f = F.tubes.body.closest(p[0], p[1], 0), r = F.tubes.body.at(f); if ((p[0] - r[0]) * r[6] + (p[1] - r[1]) * r[7] < -r[13] * .10) m = 2; } return m;
  });
  return {F, M, W, C, part};
}

const push = (st, ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4, o = st.at; st.bufs.push(b, Buffer.alloc(pad)); st.at += b.length + pad; return [o, ta.length]; };
const planar16 = (n, f) => { const a = new Uint8Array(n * 6); for (let c = 0; c < 3; c++) { let last = 0; for (let k = 0; k < n; k++) { const v = f(k, c), d = (v - last) & 65535; last = v; a[c * n * 2 + k] = d & 255; a[c * n * 2 + n + k] = d >> 8; } } return a; };
const planar8 = (n, f, w) => { const a = new Uint8Array(n * w); for (let c = 0; c < w; c++) { let last = 0; for (let k = 0; k < n; k++) { const v = f(k, c) & 255; a[c * n + k] = (v - last) & 255; last = v; } } return a; };
const encI = (st, i) => { const a = new Uint8Array(i.length * 4); let last = 0; i.forEach((v, k) => { const d = (v - last) | 0, z = (d << 1) ^ (d >> 31); last = v; for (let c = 0; c < 4; c++) a[c * i.length + k] = (z >>> (c * 8)) & 255; }); return push(st, a); };
const w8 = (w) => { const o = [0, 1, 2, 3].map((c) => Math.round((w[c]?.[1] ?? 0) * 255)); o[o.indexOf(Math.max(...o))] += 255 - o.reduce((a, b) => a + b); return o; }; // 加起來一定要剛好 255，不然皮會裂開
const s8 = (v) => Math.round(clamp(v, -1, 1) * 127), u8 = (v) => Math.round(clamp(v, 0, 1) * 255);
/** 位置：量範圍、存 16 位元 */
const encP = (st, n, get) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P = new Float64Array(n * 3); for (let k = 0; k < n; k++) { const t = get(k); for (let c = 0; c < 3; c++) { if (!Number.isFinite(t[c])) throw new Error('壞點'); P[k * 3 + c] = t[c]; lo[c] = Math.min(lo[c], t[c]); hi[c] = Math.max(hi[c], t[c]); } } const q = {lo: lo.map((v) => +v.toFixed(5))}; q.sz = hi.map((v, c) => +Math.max(1e-5, v - q.lo[c] + 1e-5).toFixed(5)); q.p = push(st, planar16(n, (k, c) => clamp(Math.round(((P[k * 3 + c] - q.lo[c]) / q.sz[c]) * 65535), 0, 65535))); return q; };
const save = (name, head, st) => { const js = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - ((js.length + 4) % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(js.length + pad.length); const z = zlib.deflateSync(Buffer.concat([len, js, pad, ...st.bufs]), {level: 9}); fs.writeFileSync(path.join(OUT, name + '.bin'), z); return z; };
const LEN = .30; // 毛長存成 0～1，1＝30 公分
const look = (st, n, C) => ({c: push(st, planar8(n, (k, c) => u8(C[k].c[c]), 3)), k: push(st, planar8(n, (k, c) => u8(c === 0 ? C[k].len / LEN : c === 1 ? C[k].bare : C[k].wet), 3)), d: push(st, planar8(n, (k, c) => s8(C[k].dir[c]), 3))});

const sk = {}, frame = {};
for (const id of ORDER) { sk[id] = makeSkin(id); const P = sk[id].M.P, lo = Math.min(...P.map((p) => p[0])), hi = Math.max(...P.map((p) => p[0])); frame[id] = {mx: (lo + hi) / 2, S: KINDS[id].S, lo, hi, top: Math.max(...P.map((p) => p[1])), zmax: Math.max(...P.map((p) => p[2]))}; }
const T3 = (id) => { const {mx, S} = frame[id]; return (p) => [(p[0] - mx) * S, p[1] * S, p[2] * S]; };

const only = process.argv.slice(2).filter((a) => ORDER.includes(a));
for (const id of only.length ? only : ORDER) {
  const {F, M, W, C, part} = sk[id], {K} = F, {S, mx} = frame[id], t = T3(id), st = {bufs: [], at: 0}, n = M.n, J3 = (p) => t(p).map((v) => +v.toFixed(4));
  // 裡面的東西跟著最近的皮膚動
  const cell = K.k * .8, grid = new Map(), key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791, q3 = (p) => p.map((v) => Math.floor(v / cell)); M.P.forEach((p, i) => { if (i % 2 || i >= M.ear0) return; const [a, b, c] = q3(p), k = key(a, b, c); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const skinW = (p) => { const [a, b, c] = q3([p[0], p[1], Math.abs(p[2])]), l = []; for (let r = 1; r < 4 && l.length < 8; r++) { l.length = 0; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (const i of grid.get(key(a + x, b + y, c + z)) || []) l.push([(M.P[i][0] - p[0]) ** 2 + (M.P[i][1] - p[1]) ** 2 + (M.P[i][2] - Math.abs(p[2])) ** 2, i]); } if (!l.length) return [[0, 1]]; l.sort((u, v) => u[0] - v[0]); const m = new Map(), d0 = Math.sqrt(l[0][0]) + cell * .25; let s = 0; for (const [d, i] of l.slice(0, 14)) { const w = Math.exp(-d / (d0 * d0)); for (const [bn, v] of W[i]) { const q = p[2] < 0 ? mirror(bn) : bn; m.set(q, (m.get(q) || 0) + v * w); s += v * w; } } const o = [...m].sort((u, v) => v[1] - u[1]).slice(0, 4), z = o.reduce((u, v) => u + v[1], 0); void s; return o.map(([u, v]) => [u, v / z]); };
  const feats = features(F), ins = inside(F, skinW);
  const mesh = (g) => { const m = g.m, c = m.count, wt = m.w.map(w8), q = {n: c, part: g.part, mat: g.mat, ...encP(st, c, (k) => t([m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2]]))}; if (m.n.length !== m.p.length || m.c.length !== m.p.length || m.w.length !== c) throw new Error(`${id} ${g.part} 欄位數不對`); q.nn = push(st, planar8(c, (k, a) => s8(m.n[k * 3 + a]), 3)); q.c = push(st, planar8(c, (k, a) => u8(m.c[k * 3 + a]), 3)); q.b = push(st, planar8(c, (k, a) => m.w[k][a]?.[0] ?? 0, 4)); q.w = push(st, planar8(c, (k, a) => wt[k][a], 4)); q.i = encI(st, m.i); return q; };
  const withA = (g) => { const q = mesh(g), m = g.m; q.a = push(st, planar16(q.n, (k, c) => { const v = t([m.a[k * 3], m.a[k * 3 + 1], m.a[k * 3 + 2]])[c]; return Math.round(clamp((v - q.lo[c] + q.sz[c]) / (3 * q.sz[c]), 0, 1) * 65535); })); return q; };
  const sw = W.map(w8), idx = PARTS.map(() => []); for (let k = 0; k < M.I.length; k += 3) { const a = [M.I[k], M.I[k + 1], M.I[k + 2]].map((i) => part[i % n]); idx[a[0] === a[1] || a[0] === a[2] ? a[0] : a[1]].push(M.I[k], M.I[k + 1], M.I[k + 2]); }
  const skin = {n, ...encP(st, n, (k) => t(M.P[k])), nn: push(st, planar8(n, (k, c) => s8(M.N[k][c]), 3)), ...look(st, n, C), b: push(st, planar8(n, (k, c) => W[k][c]?.[0] ?? 0, 4)), w: push(st, planar8(n, (k, c) => sw[k][c], 4)), parts: Object.fromEntries(PARTS.map((p, k) => [p, idx[k]]).filter(([, l]) => l.length).map(([p, l]) => [p, encI(st, l)]))};
  const fr = frame[id], head = {id, S, mx, LEN, joints: F.joints.map(J3), eye: J3(K.eye), eyeR: K.eyeR * S, U: F.U * S, height: fr.top * S, box: [(fr.lo - mx) * S, (fr.hi - mx) * S], wide: fr.zmax * S, nose: J3([K.nose[0], K.nose[1], 0]), mouth: [J3([...K.mouth.from, 0]), J3([...K.mouth.to, 0])], earUp: F.ear.up, earN: F.ear.n, earBack: F.ear.back, skin, feats: feats.map(withA), ins: ins.map(mesh)};
  const z = save(id, head, st), tri = (g) => g.m.i.length / 3; console.log(id, `外皮 ${n * 2} 點 ${(M.I.length * 2 / 3) | 0} 三角`, feats.map((g) => `${g.part} ${tri(g)}`).join(' '), '｜', ins.map((g) => `${g.part} ${tri(g)}`).join(' '), `｜${KB(z)}`);
}
for (let i = 0; i < RICH.length; i++) for (let j = i + 1; j < RICH.length; j++) {
  const a = RICH[i], b = RICH[j]; if (only.length && !only.includes(a) && !only.includes(b)) continue;
  const A = sk[a], Bk = sk[b], {P, N} = morphTo(A.F, Bk.F, A.M, A.M.nb), n = A.M.n, st = {bufs: [], at: 0}, t = T3(b);
  // 耳朵的法線用三角形算
  const EN = P.map(() => [0, 0, 0]); for (let k = 0; k < A.M.I.length; k += 3) { const v = [A.M.I[k], A.M.I[k + 1], A.M.I[k + 2]]; if (v.some((x) => x >= n || x < A.M.ear0)) continue; const q = cross(sub(P[v[1]], P[v[0]]), sub(P[v[2]], P[v[0]])); for (const x of v) for (let c = 0; c < 3; c++) EN[x][c] += q[c]; } for (let k = A.M.ear0; k < n; k++) N[k] = nrm(EN[k]);
  const pt = painter(Bk.F), C = P.map((p, k) => pt(p, N[k], k >= A.M.ear0 ? A.M.ear[k - A.M.ear0] : null));
  const z = save(`${a}-${b}`, {from: a, to: b, n, ...encP(st, n, (k) => t(P[k])), nn: push(st, planar8(n, (k, c) => s8(N[k][c]), 3)), ...look(st, n, C)}, st); console.log(`${a} → ${b} ${KB(z)}`);
}
void NB; console.log(`${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
