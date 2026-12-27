// 一種動物的皮怎麼對到另一種：每個點記住自己在哪一根管子（身體、頭、手、腳、鼻子、尾巴、耳朵）的哪裡，換到另一種的同一個位置，再貼到牠的表面。
import {ss, mix, clamp} from '../dino/geo.mjs';
import {add, sub, lerp3, len3} from './body.mjs';
import {lineY} from './inside.mjs';

const pw = (x, a, b) => { // 分段對應，兩頭照最後一段延伸
  let i = 0; while (i < a.length - 2 && x > a[i + 1]) i++;
  return b[i] + ((x - a[i]) / (a[i + 1] - a[i] || 1)) * (b[i + 1] - b[i]);
};
export function morphTo(A, B, M, nb) {
  const ka = A.K, kb = B.K, ta = A.tubes, tb = B.tubes, spA = [0, ...ka.spine.map((s) => ta.body.f(s)), ta.body.M], spB = [0, ...kb.spine.map((s) => tb.body.f(s)), tb.body.M];
  // 在管子上的位置 → 另一根管子的同一個位置
  const local = (T, p, map, Tb) => {
    const f = T.closest(...p), r = T.at(f), d = sub(p, [r[0], r[1], r[2]]), b = d[0] * r[6] + d[1] * r[7] + d[2] * r[8], a = d[0] * r[9] + d[1] * r[10] + d[2] * r[11], e = d[0] * r[3] + d[1] * r[4] + d[2] * r[5], q = Tb.at(clamp(map(f), 0, Tb.M));
    const u = clamp(a / r[14], -1.5, 1.5), v = clamp(b / (b > 0 ? r[12] : r[13]), -1.5, 1.5), w = f < .01 ? e / T.c0 : f > T.M - .01 ? e / T.c1 : 0, c = w < 0 ? Tb.c0 : Tb.c1;
    return [0, 1, 2].map((i) => q[i] + q[9 + i] * u * q[14] + q[6 + i] * v * (b > 0 ? q[12] : q[13]) + q[3 + i] * w * c);
  };
  // 頭：前後照「後腦、耳朵、眼睛、臉的最前面」分段，上下照「頭頂、嘴線、下巴」，左右照臉的寬度
  const face = (F) => { const K = F.K, h = F.tubes.head, x0 = h.at(0)[0] - h.c0, ev = (x, y, z) => F.eval(x, y, z), cap = K.ear.at[1] + .3 * F.U * (F.id === 'eleph' ? 2 : 1); let xf = K.mouth.to[0] - .02 * F.U; const yf = F.id === 'eleph' ? 2.1 : lineY(K, K.mouth.to[0]) + .012 * F.U; if (F.id === 'eleph') xf = 2.05; for (let i = 0; i < 200 && ev(xf, yf, .001) < 0; i++) xf += .002 * F.U; if (F.id === 'eleph') xf = Math.min(xf, 2.38);
    const N = 120, x = [], top = [], bot = []; for (let i = 0; i <= N; i++) { const q = mix(x0, xf, i / N), l = lineY(K, q); let a = l; const st = .004 * F.U; while (a < cap && ev(q, a, .001) < 0) a += st; let b = l; const lim = l - (F.id === 'eleph' ? .5 : .11 * F.U); while (b > lim && ev(q, b, .001) < 0) b -= st; x.push(q); top.push(Math.max(a, l + .01 * F.U)); bot.push(Math.min(b, l - .006 * F.U)); }
    const at = (A, q) => { const t = clamp((q - x0) / (xf - x0), 0, 1) * N, i = Math.min(N - 1, Math.floor(t)); return mix(A[i], A[i + 1], t - i); };
    const wide = (q, y) => { let a = 0, b = .30 * F.U * (F.id === 'eleph' ? 1.6 : 1); if (ev(q, y, .0008) > 0) return .012 * F.U; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; ev(q, y, m) < 0 ? (a = m) : (b = m); } return Math.max(a, .012 * F.U); };
    return {ax: [x0, K.ear.at[0], K.eye[0], xf], top: (q) => at(top, q), bot: (q) => at(bot, q), wide}; };
  const fa = face(A), fb = face(B), headMap = (p) => { const x = pw(p[0], fa.ax, fb.ax), la = lineY(ka, p[0]), lb = lineY(kb, x), dy = p[1] - la, y = dy > 0 ? lb + Math.min(1.12, dy / (fa.top(p[0]) - la)) * (fb.top(x) - lb) : lb + Math.max(-1.12, dy / (la - fa.bot(p[0]))) * (lb - fb.bot(x)), cl = (q, f, X) => clamp(q, f.bot(X) + .008, f.top(X) - .008); return [x, y, p[2] / fa.wide(p[0], cl(p[1], fa, p[0])) * fb.wide(x, cl(y, fb, x))]; };
  // 腳掌：從腳中間算起，照長寬高的比例放大縮小
  const footBox = (F, n) => { const L = n === 'hind' ? F.K.hind : F.K.fore, o = L.j[3], b = [.001, L.j[2][1], .001, .001]; for (const g of F.digits) if (g.n === n) { if (g.col) { b[0] = b[2] = b[3] = g.r; continue; } for (const [q, r] of [[g.a, g.ra], [g.b, g.rb]]) { b[0] = Math.max(b[0], q[0] + r - o[0]); b[3] = Math.max(b[3], o[0] - q[0] + r); b[2] = Math.max(b[2], Math.abs(q[2] - o[2]) + r); } } return {o, b}; };
  const footMap = (n) => { const a = footBox(A, n), b = footBox(B, n); return (p) => { const dx = p[0] - a.o[0]; return [b.o[0] + dx * (dx > 0 ? b.b[0] / a.b[0] : b.b[3] / a.b[3]), p[1] * b.b[1] / a.b[1], b.o[2] + (p[2] - a.o[2]) * b.b[2] / a.b[2]]; }; }, fH = footMap('hind'), fF = footMap('fore');
  const lin = (T, Tb) => (f) => (f / T.M) * Tb.M, legMap = (La, Lb, T, Tb) => { const a = La.r.map((r) => r[0]), b = Lb.r.map((r) => r[0]), na = a.length - 1, nB = b.length - 1; return (f) => { const s = pw(f / T.M * na, a.map((_, i) => i), a); return pw(s, b, b.map((_, i) => i)) / nB * Tb.M; }; };
  const mHind = legMap(ka.hind, kb.hind, ta.hind, tb.hind), mFore = legMap(ka.fore, kb.fore, ta.fore, tb.fore), s = ka.k * .30, tailB = [tb.body.at(0)[0] - tb.body.c0 * .93, tb.body.at(0)[1] + tb.body.at(0)[12] * .22, 0];
  const legD = (n, T, p) => { let d = T.dist(...p); for (const g of A.digits) if (g.n === n) { if (g.col) { d = Math.min(d, Math.max(Math.hypot(p[0] - g.c[0], p[2] - g.c[2]) - g.r, p[1] - .22)); continue; } const v = sub(g.b, g.a), t = clamp((sub(p, g.a)[0] * v[0] + sub(p, g.a)[1] * v[1] + sub(p, g.a)[2] * v[2]) / (len3(v) ** 2), 0, 1); d = Math.min(d, len3(sub(p, lerp3(g.a, g.b, t))) - mix(g.ra, g.rb, t)); } return d; };
  let out = M.P.map((p, i) => {
    if (i >= M.ear0) { const [th, r, sd] = M.ear[i - M.ear0]; return B.earAt(th, r, sd); }
    const c = [];
    c.push([ta.body.dist(...p), () => local(ta.body, p, (f) => pw(f, spA, spB), tb.body)]);
    c.push([Math.min(ta.head.dist(...p), ta.jaw ? ta.jaw.dist(...p) : 9), () => {
      const q = headMap(p);
      { const d = len3(sub(p, ka.eye)) / ka.eyeR, w = Math.exp(-((d / 2.6) ** 2)); if (w > .01) { const o = add(kb.eye, sub(p, ka.eye), kb.eyeR / ka.eyeR); return lerp3(q, o, w); } }
      return q;
    }]);
    if (ta.trunk) c.push([ta.trunk.dist(...p), () => (tb.trunk ? local(ta.trunk, p, lin(ta.trunk, tb.trunk), tb.trunk) : (() => { const f = ta.trunk.closest(...p), r = ta.trunk.at(f), d = sub(p, [r[0], r[1], r[2]]), k = .034 * (1 - .96 * f / ta.trunk.M) * B.U; return [kb.nose[0] + .004 * B.U, kb.nose[1] + (d[0] * r[6] + d[1] * r[7]) / r[12] * k, d[2] / r[14] * k]; })()), 1.6]);
    if (ta.tail) c.push([ta.tail.dist(...p), () => (tb.tail ? local(ta.tail, p, lin(ta.tail, tb.tail), tb.tail) : (() => { const f = ta.tail.closest(...p), r = ta.tail.at(f), d = sub(p, [r[0], r[1], r[2]]), k = .05 * (1 - .96 * f / ta.tail.M) * B.U; return [tailB[0] - .01 * B.U, tailB[1] + (d[0] * r[6] + d[1] * r[7]) / r[12] * k, d[2] / r[14] * k]; })())]);
    c.push([legD('hind', ta.hind, p), () => lerp3(local(ta.hind, p, mHind, tb.hind), fH(p), ss(ka.hind.j[2][1] * .95, ka.hind.j[2][1] * .5, p[1]))]); c.push([legD('fore', ta.fore, p), () => lerp3(local(ta.fore, p, mFore, tb.fore), fF(p), ss(ka.fore.j[2][1] * .95, ka.fore.j[2][1] * .5, p[1]))]);
    const dm = Math.min(...c.map((q) => q[0])); let t = 0; const o = [0, 0, 0]; for (const [d, f, k] of c) { const w = Math.exp(-(d - dm) / (s * .5 * (k || 1))); if (w < .004) continue; const q = f(); t += w; for (let j = 0; j < 3; j++) o[j] += q[j] * w; }
    return o.map((v) => v / t);
  });
  const n = M.n, get = (q) => (q < n ? out[q] : [out[q - n][0], out[q - n][1], -out[q - n][2]]), e = kb.h[1] * .4, max = kb.k * 1.6;
  for (let it = 0; it < 7; it++) {
    const Q = out.map((p, i) => { if (i >= M.ear0) return p; const l = nb[i], a = [0, 0, 0]; if (!l.length) return p; for (const q of l) { const g = get(q); for (let c = 0; c < 3; c++) a[c] += g[c]; } return lerp3(p, a.map((v) => v / l.length), it < 5 ? .5 : .25); });
    out = Q.map((p, i) => { if (i >= M.ear0) return p; const q = B.project(p, e, 0, 4, max); const r = q.every(Number.isFinite) ? q : p; r[2] = Math.max(r[2], M.P[i][2] < ka.h[1] * .8 ? kb.h[1] * .15 : 0); return r; });
  }
  // 嘴唇的切口：上下兩邊都要剛好在嘴線上，變到一半嘴巴才不會裂開
  if (M.edge) for (const [i, up] of M.edge) out[i][1] = lineY(kb, out[i][0]) + (up ? .0003 : -.0003) * B.U;
  return {P: out, N: out.map((p, i) => (i >= M.ear0 ? null : B.normal(p, e)))};
}
