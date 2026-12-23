#!/usr/bin/env node
// 產生恐龍的 3D 資料：node tools/dino_build.mjs [trex trike …] → dino/sk/<種類>.bin
// 身材在 tools/dino/kinds.mjs；外皮、肌肉、骨頭、內臟全部由同一副身體算出來。六種的外皮是同一套格子，所以可以一點一點變成另一種。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {Tube, Field, Mesh, loft, spindle, nets, noise, fbm, ss, mix, clamp, smin} from './dino/geo.mjs';
import {face} from './dino/face.mjs';
import {KINDS, PAINT, ORDER} from './dino/kinds.mjs';
import {inside, add, sub, nrm, cross, lerp3, len3} from './dino/bones.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = {pelvis: 0, spine1: 1, spine2: 2, neck: 3, head: 8, jaw: 9, tail: 10, fem: 18, tib: 19, met: 20, toe: 21, hum: 26, uln: 27, han: 28, fin: 29, claw: 34};
const mirror = (b) => (b >= 18 && b <= 21) || (b >= 26 && b <= 29) ? b + 4 : b === 34 ? 35 : b;
const NV = 112, HR = [96, 84, 48, 146]; // 一圈幾格；尾巴、身體、脖子、頭各幾圈

function build(id) {
  const t0 = Date.now(), {at: hAt, uv: hUV, um: hUM, ...K0} = KINDS[id], K = Object.assign(structuredClone(K0), {at: hAt, uv: hUV, um: hUM}), P = PAINT[id];
  { const a = ((K.shut || 0) * Math.PI) / 180, [hx, hy] = K.hinge; K.jaw.forEach((q) => { const t = ss(0, 2.2, K.jaw.indexOf(q)), x = q[0] - hx, y = q[1] - hy, c = Math.cos(a * t), s = Math.sin(a * t); q[0] = hx + x * c - y * s; q[1] = hy + x * s + y * c; }); } // 嘴巴平常是閉著的
  // 嘴尖收成圓的
  const round = (st) => { const e = st[st.length - 1], p = st[st.length - 2], l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, d = [(e[0] - p[0]) / l, (e[1] - p[1]) / l], r = Math.min(e[2], e[3], e[4]); st.push([e[0] + d[0] * r * .55, e[1] + d[1] * r * .55, e[2] * .72, e[3] * .72, e[4] * .74], [e[0] + d[0] * r * .9, e[1] + d[1] * r * .9, e[2] * .30, e[3] * .30, e[4] * .32]); };
  round(K.body); round(K.jaw);
  const body = new Tube(K.body.map((b) => [b[0], b[1], 0, b[2], b[3], b[4], b[5], b[6]]), {M: 520}), jaw = new Tube(K.jaw.map((b) => [b[0], b[1], 0, b[2], b[3], b[4], b[5], b[6]]), {M: 160});
  const fH = body.f(K.hip), fN = body.f(K.neck), fHd = body.f(K.headAt), fMo = body.f(K.mouth), fE = body.M;
  const tip = K.body[K.body.length - 3], hd = body.at(fHd), hipR = body.at(fH).slice(), neckR = body.at(fN).slice();
  const LEN = {head: Math.hypot(tip[0] - hd[0], tip[1] - hd[1]), trunk: neckR[17] - hipR[17], body: body.len, step: body.len / body.M, u: K.len / 10};
  LEN.e = LEN.u * .004;
  const HL = LEN.head, small = K.blend * .35;

  // ---- 腿：關節連成一根管子 ----
  const limb = (L) => {
    const J = L.j, pt = (s) => { if (s < 0) return add(J[0], sub(J[0], J[1]), -s * .9); const i = Math.min(2, Math.floor(s)); return s >= 3 ? J[3] : lerp3(J[i], J[i + 1], s - i); };
    const st = L.r.map((r) => { const p = pt(Math.min(3, r[0])); if (r[0] < 0) p[2] = Math.min(p[2], J[0][2] * .8); if (r[0] > 3) p[1] = mix(J[3][1], L.end[1], .5); return [...p, r[1], r[2], r[3]]; });
    const q = L.r.map((r) => r[0]);
    if (L.free) st.push([L.end[0], L.end[1], J[3][2], L.end[2], L.end[3], L.end[4]]);
    else st.push([L.end[0], L.end[1], J[3][2], L.end[2], L.end[3], L.end[4]], [L.end[0], L.end[1] * .3, J[3][2], L.end[2] * .8, L.end[3] * .8, L.end[4] * .8]);
    q.push(3.3); if (!L.free) q.push(3.4);
    const t = new Tube(st, {M: 220, tw: 11});
    t.q = (f) => { const x = (f / t.M) * (q.length - 1), i = Math.min(q.length - 2, Math.floor(x)); return mix(q[i], q[i + 1], x - i); };
    return t;
  };
  const hind = limb(K.hind), fore = limb(K.fore);
  // 腳趾：每隻腳固定 6 格、每隻手 5 格，沒有的那幾格縮成一點藏在腳掌裡（換種類時才對得起來）
  const claws = [];
  const digits = (set, base, n, foot) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = set[i];
      if (!t) { out.push(null); continue; }
      const a = (t[0] * Math.PI) / 180, d = [Math.cos(a), 0, Math.sin(a)], o = [base[0], 0, base[2] + t[5]], r0 = t[2], r1 = t[3], gy = foot ? 0 : null, y = (r) => (foot ? r : base[1]);
      const drop = foot ? 0 : -.35, at = (s, r) => [o[0] + d[0] * t[1] * s, (foot ? r * .92 : base[1] + drop * t[1] * s), o[2] + d[2] * t[1] * s];
      const st = [[...at(-.35, r0), r0 * .7, r0 * .7, r0 * .8], [...at(0, r0), r0, r0 * .92, r0], [...at(.3, r0 * .92), r0 * .92, r0 * .86, r0 * .98], [...at(.48, r0 * .86), r0 * .84, r0 * .80, r0 * .86], [...at(.68, mix(r0, r1, .6)), mix(r0, r1, .5), mix(r0, r1, .55), mix(r0, r1, .4)], [...at(.86, r1), r1 * .96, r1 * .92, r1], [...at(.97, r1 * .9), r1 * .7, r1 * .8, r1 * .75], [...at(1.02, r1 * .8), r1 * .3, r1 * .4, r1 * .3]];
      out.push(new Tube(st, {M: 60, lat: [-d[2], 0, d[0]]}));
      if (t[4]) claws.push({p: at(.93, r1), d: foot ? d : nrm([d[0], drop, d[2]]), l: Math.abs(t[4]), r: r1, hoof: t[4] < 0, bone: set === K.fingers ? B.fin : B.toe, foot});
    }
    return out;
  };
  const toesH = digits(K.toes, K.hind.end[1] > .015 && K.toes.length < 4 ? [K.hind.j[3][0], K.hind.j[3][1], K.hind.j[3][2]] : [K.hind.j[3][0] + K.hind.end[3] * .3, 0, K.hind.j[3][2]], 6, true);
  const toesF = digits(K.fingers, K.fore.free ? K.fore.j[3] : [K.fore.j[3][0] + K.fore.end[3] * .25, 0, K.fore.j[3][2]], 5, !K.fore.free);
  const spare = (slot, o) => { // 後面、抬起來的腳趾：[x 偏, 高, z 偏, 粗, 尖, 爪長]
    const J = K.hind.j, b = lerp3(J[2], J[3], .72), e = [J[3][0] + o[0] , o[1] , J[3][2] + o[2]], r = o[3] * .5;
    return {b, e, r};
  };
  if (K.hallux) { const o = K.hallux, J = K.hind.j, b = lerp3(J[2], J[3], .62), e = [J[3][0] + o[0], o[1] * .62, J[3][2] + o[2]], r = K.toes[0][3] * .72; toesH[4] = new Tube([[...b, r, r, r], [...lerp3(b, e, .5), r, r, r], [...lerp3(b, e, .9), r * .8, r * .8, r * .8], [...e, r * .3, r * .3, r * .3]], {M: 60}); claws.push({p: lerp3(b, e, .9), d: nrm([o[0], -.35 * Math.abs(o[0]) - r, o[2]]), l: o[5], r: r * .9, bone: B.met}); }
  let sickle = null;
  if (K.sickle) { const o = K.sickle, J = K.hind.j, b = [J[3][0] - .002, J[3][1] + .002, J[3][2] - .014], m = [b[0] + .026, .040, b[2] - .001], e = [b[0] + .044, .060, b[2] - .001], r = .0088; toesH[5] = new Tube([[...b, r, r, r], [...lerp3(b, m, .7), r, r, r * .9], [...m, r * .95, r * .95, r * .9], [...lerp3(m, e, .7), r * .9, r * .9, r * .85], [...e, r * .5, r * .5, r * .5]], {M: 60}); sickle = {p: lerp3(m, e, .75), l: o[3]}; }

  // ---- 眼睛的位置：從外面往裡找到臉的表面 ----
  const headOnly = new Field([{tube: body, k: 0, lo: fHd}], K.bumps);
  const surfZ = (x, y) => { let a = 0, b = K.body[5][4] * 3; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; headOnly.eval(x, y, m) < 0 ? (a = m) : (b = m); } return a; };
  const er = K.eye[2], eye = [K.eye[0], K.eye[1], 0], ear = [K.ear[0], K.ear[1], surfZ(K.ear[0], K.ear[1])];
  const cx = body.at(fMo)[0], hx = K.hinge[0];
  const folds = LEN.u * ({raptor: 0, brachio: .0048, trike: .0048}[id] ?? .0062);
  // 臉的起伏：骨頭的稜、凹下去的地方、咬東西的肌肉、嘴唇、角質喙的邊
  const segD = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t); };
  const beakAt = (x, y) => { if (!K.beak) return -1; const [u, h] = K.uv(x, y); return u - K.beak[0] - K.beak[1] * h + .012 * Math.sin(h * 46 + 1); };
  const relief = (x, y, z) => {
    const q = K.uv(x, y); if (q[0] < -.05 || q[0] > 1.1 || Math.abs(q[1]) > .6) return 0;
    let v = 0; const side = ss(.012, .055, z / HL);
    for (const l of K.ridges) { let d = 9; for (let i = 1; i < l.p.length; i++) d = Math.min(d, segD(q, l.p[i - 1], l.p[i])); if (d < l.w * 2.4) v += l.h * side * Math.exp(-((d / l.w) ** 2)); }
    const b = beakAt(x, y), bk = ss(-.008, .008, b), f = 1 / (HL * .05), n = fbm(x * f, y * f, z * f + 3) - .5, top = ss(.02, .25, q[1]) * ss(.0, .12, q[0]);
    v += K.rough * n * 2.2 * (.45 + top) * (1 - bk) + bk * .007;
    if (K.tiles) { // 甲龍：頭上一塊一塊的骨片
      const g = [q[0] / K.tiles, z / HL / K.tiles], i = g.map(Math.floor); let d0 = 9, d1 = 9; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const o = [i[0] + a, i[1] + e], d = Math.hypot(o[0] + .15 + .7 * noise(o[0] * 7.3 + .5, Math.abs(o[1] + .5) * 5.7, 2.5) - g[0], o[1] + .15 + .7 * noise(o[0] * 3.1 + 9.5, Math.abs(o[1] + .5) * 8.7, 7.5) - g[1]); d < d0 ? ((d1 = d0), (d0 = d)) : d < d1 && (d1 = d); }
      v += (.016 * ss(.02, .30, d1 - d0) - .006) * ss(.16, .25, q[1]) * ss(.05, .15, q[0]) * (1 - bk);
    }
    return v * HL;
  };
  const headForm = face(id, K, body, eye, relief);
  const extra = (x, y, z) => {
    let v = relief(x, y, z);
    const da = Math.hypot(x - ear[0], y - ear[1], z - ear[2]), eR = K.ear[2];
    if (da < eR * 3) v -= eR * .5 * Math.exp(-((da / (eR * .6)) ** 2));
    if (folds && x < hx) { // 皮膚的皺褶：脖子、肩膀後面、大腿前面、肚子
      const s = body.closest(x, y, 0), bn = ss(fN - 60, fN + 10, s) * (1 - ss(fHd - 30, fHd + 4, s)) * .9 + ss(fH + 4, fH + 40, s) * (1 - ss(fH + 40, fH + 95, s)) * .6 + .28;
      const w = noise(s * .33 + 1.4 * noise(x / LEN.u * 1.6, y / LEN.u * 1.6, z / LEN.u * 1.6), y / LEN.u * 1.2, z / LEN.u * 1.2 + 4);
      // 頸側的斜肌和喉部摺線，靠近肩胛和大腿才出現的肌肉分界。
      const neck = ss(fN+4, fN+18, s)*ss(fHd+3,fHd-15,s)*ss(K.fore.j[0][0]+K.fore.r[1][1],K.fore.j[0][0]+K.fore.r[1][1]*1.9,x);
      const ridge = a => Math.exp(-a*a);
      if (neck > .001) {
        const r = body.at(s), h = ((x-r[0])*r[6]+(y-r[1])*r[7])/r[13];
        const t = (s-fN)/(fHd-fN), side = ss(.1,.78,z/r[14]);
        const tendon = h-.22+.30*t;
        const phase = (x-.35*y+.20*z)/LEN.u*28+3.2*w;
        v += neck*r[14]*(side*(.075*ridge(tendon/.18)-.042*ridge((tendon+.25)/.105)) +
          .035*ss(.16,-.74,h)*(Math.sin(phase)+.27*Math.cos(phase*2.1)));
      }
      for (const L of [K.hind,K.fore]) {
        const [a,b]=L.j, size=L.r[1][1];
        const t=(y-a[1])/(b[1]-a[1]);
        if (t<-.42 || t>1.12 || Math.abs(x-a[0])>size*2) continue;
        const q=(x-mix(a[0],b[0],t))/size, out=ss(.28,.91,z/a[2]);
        const muscle=out*ss(-.22,.21,t)*ss(1.04,.68,t)*(L === K.fore ? (id === 'trike' ? 0 : .36) : .60);
        v += size*muscle*(.109*ridge((q+.34-.45*t)/.56) - .022*ridge((q-.43+.32*t)/.19)
          - .016*ridge((q+.88-.29*t)/.19)+.046*ridge((q-.63+.26*t)/.29));
      }
      v -= folds * bn * (1 - ss(0, .34, Math.abs(w - .5))) * 1.7;
      v += folds * .9 * (fbm(x / LEN.u * 2.2, y / LEN.u * 2.2, z / LEN.u * 2.2) - .5);
    }
    return v;
  };
  const HD = 14, NK = 22; // 頭那段從哪裡開始、脖子那段到哪裡為止（取樣點）
  const parts = [{tube: body, k: 0, hi: fHd + NK}, {tube: jaw, k: (x) => K.blend * .9 * ss(cx + (cx - hx) * .02, hx + (cx - hx) * .25, x) * Math.min(1, HL / LEN.u / .9)}, {tube: hind, k: K.blend * 1.7}, {tube: fore, k: K.blend * (K.fore.free ? .9 : 1.7)}];
  for (const t of toesH) t && parts.push({tube: t, k: small * .55, toe: 1});
  for (const t of toesF) t && parts.push({tube: t, k: small * (K.fore.free ? .10 : .5), toe: 2});
  // 揉的量沿著頭的方向收掉，在脖子那段的切口之前就要是 0，不然後腦會有一圈台階
  const pc = Math.cos((K.pitch * Math.PI) / 180), ps = Math.sin((K.pitch * Math.PI) / 180), along = (x, y) => (x - hd[0]) * pc - (y - hd[1]) * ps, cut = body.at(fHd + NK), cutU = along(cut[0], cut[1]);
  parts.push({tube: body, k: (x, y) => Math.max(K.blend * 1.3 * (1 - ss(-cutU * .8, cutU * .92, along(x, y))), parts[1].k(x)), lo: fHd + HD}); // 頭和脖子分兩段再揉起來：同一根管子折過去，折角那裡會斷開
  const F = new Field(parts, K.bumps, extra), FI = new Field(parts, K.bumps);

  // ---- 骨架 ----
  const spine = []; // [骨頭, 轉軸在哪一個取樣點]，從尾尖到頭
  const arcAt = (s) => { let a = 0, b = body.M; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; body.at(m)[17] < s ? (a = m) : (b = m); } return a; };
  const sH = hipR[17], sN = neckR[17], sD = hd[17];
  for (let i = 7; i >= 0; i--) spine.push([B.tail + i, arcAt(sH * (1 - .055 - .945 * (i / 8) ** .9))]);
  spine.push([B.pelvis, fH], [B.spine1, arcAt(mix(sH, sN, .30))], [B.spine2, arcAt(mix(sH, sN, .64))]);
  for (let i = 0; i < 5; i++) spine.push([B.neck + i, arcAt(mix(sN, sD, i / 5))]);
  spine.push([B.head, fHd]);
  // 每一根管這一段：尾巴往尖端長、其他往頭長
  const owner = []; // 由尾到頭：骨頭, 起點, 終點
  for (let i = 0; i < 8; i++) owner.push([spine[i][0], i ? spine[i - 1][1] : 0, spine[i][1]]);
  owner.push([B.pelvis, spine[7][1], spine[9][1]]);
  for (let i = 9; i < spine.length; i++) owner.push([spine[i][0], spine[i][1], i + 1 < spine.length ? spine[i + 1][1] : fE]);
  const spineW = (f) => {
    let i = owner.findIndex((o) => f <= o[2]);
    if (i < 0) i = owner.length - 1;
    const o = owner[i], half = (q) => (owner[q][2] - owner[q][1]) * .5;
    const lo = i > 0 ? Math.min(half(i), half(i - 1)) : 0, hi = i < owner.length - 1 ? Math.min(half(i), half(i + 1)) : 0;
    const a = lo ? (f - o[1]) / lo : 9, b = hi ? (o[2] - f) / hi : 9;
    if (a < 1) { const t = .5 + .5 * ss(-1, 1, a) * 2 - .5; return [[o[0], t], [owner[i - 1][0], 1 - t]]; }
    if (b < 1) { const t = ss(-1, 1, b); return [[o[0], t], [owner[i + 1][0], 1 - t]]; }
    return [[o[0], 1]];
  };
  const limbW = (q, b0) => {
    const k = [[1, .22], [2, .16], [3, .10]]; let w = [1, 0, 0, 0];
    for (const [i, [j, r]] of k.entries()) { const t = ss(j - r, j + r, q); w[i + 1] = w[i] * t; w[i] *= 1 - t; }
    return w.map((v, i) => [b0 + i, v]).filter((v) => v[1] > .002);
  };
  /** 一點跟著哪幾根骨頭動。hint：這一點原本是哪一塊的 */
  const W = (p, hint, own = -1, ring = -1) => { // ring：腿上的點在自己那根腿的第幾圈
    // own：這一點本來在第幾圈。脖子轉彎很急的地方，「最近的一節」會跳來跳去，要照自己那一圈
    const [x, y] = p, z = Math.abs(p[2]), d1 = body.dist(x, y, z, 0, fHd + NK), f1 = body.lf, d2 = body.dist(x, y, z, fHd + HD), dB = Math.min(d1, d2), near = d1 < d2 ? f1 : Math.max(body.lf, fHd), fb = hint === 'jaw' ? Math.max(near, fHd + 6) : own > fHd - 110 ? mix(near, own, ss(fHd - 110, fHd - 80, own)) : near, out = [];
    const right = p[2] >= 0, put = (list, k) => { for (const [b, v] of list) out.push([right ? b : mirror(b), v * k]); };
    let rest = 1;
    if (x > hx - HL * .35 && (hint !== 'body' || x < cx + HL * .06)) {
      const dJ = jaw.dist(x, y, z), fwd = ss(hx - (cx - hx) * .30, cx, x), own = hint === 'jaw' ? 1 : ss(-K.blend * .7, K.blend * .7, dB - dJ);
      // 嘴角的皮沿著下頜逐漸拉開，張嘴時不能在一排頂點上突然切斷。
      const corner = ss(cx + HL * .06, cx - HL * .21, x);
      const j = hint === 'jaw' ? fwd : hint === 'body' ? own * fwd * corner : own * fwd;
      put([[B.jaw, 1]], j); rest -= j;
    }
    for (const [t, b0, kk, toes, code] of [[hind, B.fem, K.blend * 1.5, toesH, 1], [fore, B.hum, K.blend * (K.fore.free ? .8 : 1.3), toesF, 2]]) {
      if (code === 1 ? hint === 'fore' || hint === 'toe2' : hint === 'hind' || hint === 'toe1') continue; // 手不跟著腳動
      if (t.far(x, y, z) > K.blend * 2 && (code === 1 ? y > K.hind.j[3][1] * 3 : true) && !(hint === 'toe' + code)) continue;
      const dL = t.dist(x, y, z), q = t.q(ring >= 0 && hint === (code === 1 ? 'hind' : 'fore') ? ring : t.lf); // 手肘、膝蓋內側「最近的一節」會跳，照自己那一圈才不會被扯開
      let dT = 1e9; for (const o of toes) if (o) dT = Math.min(dT, o.far(x, y, z) > .3 * LEN.u ? 1e9 : o.dist(x, y, z));
      let inf = Math.min(1, ss(-kk, kk, dB - Math.min(dL, dT)));
      if (hint === 'hind' && code === 1 || hint === 'fore' && code === 2) inf = Math.max(inf, ss(.35, .9, q));
      if (hint === 'toe' + code) inf = 1;
      if (inf < .002) continue;
      let list = limbW(q, b0);
      const tt = dT < 1e8 ? ss(-.5, .5, (dL - dT) / (small * .6)) * (code === 1 ? 1 - ss(K.hind.j[3][1] * 1.6, K.hind.j[3][1] * 2.4, y) : 1) : 0;
      if (tt > 0) list = [...list.map(([b, v]) => [b, v * (1 - tt)]), [b0 + 3, tt]];
      put(list, inf * rest); rest *= 1 - inf;
    }
    if (rest > .002) put(spineW(fb).map((v) => v), rest);
    const m = new Map(); for (const [b, v] of out) m.set(b, (m.get(b) || 0) + v);
    const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0) || 1;
    return l.map(([b, v]) => [b, v / s]);
  };

  // ---- 顏色 ----
  const U = LEN.u, c3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const PINK = [.54, .255, .218], DARKP = [.29, .102, .092], KER = {trike: [.40, .34, .24], stego: [.34, .30, .20], ankylo: [.38, .31, .21]}[id];
  const color = (p, n, hint) => {
    const [x, y] = p, z = Math.abs(p[2]), fb = body.closest(x, y, 0), r = body.at(fb), b = (x - r[0]) * r[6] + (y - r[1]) * r[7], v0 = clamp(b / (b > 0 ? r[12] : r[13]), -1.2, 1.2);
    const n1 = fbm(x / U * 1.3, y / U * 1.3, p[2] / U * 1.3), n2 = fbm(x / U * 4 + 9, y / U * 4, p[2] / U * 4), n3 = noise(x / U * 14, y / U * 14, p[2] / U * 14), tailK = 1 - ss(fH * .75, fH * 1.05, fb), headK = ss(fHd - 12, fHd + 10, fb), v = b > 0 ? v0 : clamp(b / mix(r[13], Math.max(r[13], r[12] * 1.15), headK), -1.2, 1.2);
    const leg = hint === 'hind' || hint === 'fore' || hint?.startsWith('toe');
    let c = c3(P.belly, P.side, ss(-.75, -.12, v + (n1 - .5) * .5 + tailK * .35 + headK * .25));
    if (id === 'raptor' && leg && !hint.startsWith('fore')) c = c3(P.side, P.belly, .25 * ss(.2, -.4, n[2] * Math.sign(p[2] || 1)));
    c = c3(c, P.back, ss(.12, .78, v + (n1 - .5) * .7) * .92);
    const dl = leg ? 1 : ss(-K.blend, K.blend, body.dist(x, y, z) - Math.min(hind.dist(x, y, z), fore.dist(x, y, z)));
    if (dl > 0) { const low = 1 - ss(K.hind.j[3][1], K.hind.j[1][1] * 1.1, y); let l = c3(c3(P.side, P.limb, .7), P.limb, low); if (id !== 'raptor') l = c3(l, P.belly, .35 * (1 - ss(-.2, .5, n[2] * Math.sign(p[2] || 1) + .3)) * (1 - low)); else l = c3(P.side, P.limb, ss(K.hind.j[1][1] * 1.0, K.hind.j[1][1] * .72, y)); c = c3(c, l, dl * (hint === 'fore' && K.fore.free ? .6 : ss(K.hind.j[0][1] * 1.02, K.hind.j[0][1] * .55, y))); }
    if (headK > 0) c = c3(c, P.head, headK * .6 * ss(-.9, .1, v));
    if (hint === 'jaw' || hint === 'cheek') { jaw.dist(x, y, z); const q = jaw.lb / (jaw.lb > 0 ? jaw.r[12] : jaw.r[13]), top = c3(P.head, P.side, .35); const jc = c3(P.belly, top, ss(-.95, -.15, q + (n1 - .5) * .7)); c = hint === 'cheek' ? jc : c3(jc, c, ss(cx - (cx - hx) * .1, hx + (cx - hx) * .2, x) * ss(-.9, -.2, q)); }
    // 花紋
    const band = (per, sharp, wob = 1.1) => { const s = r[17] / U / per + (n1 - .5) * wob; return ss(.5 - sharp, .5 + sharp, .5 + .5 * Math.sin(s * 6.283)); };
    let m = 0;
    if (id === 'trex') m = band(.50, .30, 1.6) * ss(.0, .75, v + (n2 - .5) * .7) * .66 * (1 - headK * .8) + ss(.60, .74, n2) * .28;
    if (id === 'trike') m = ss(.53, .66, fbm(x / U * 2.1, y / U * 2.1, p[2] / U * 2.1)) * ss(-.25, .4, v) * .62 * (1 - headK * .7);
    if (id === 'stego') m = band(mix(.52, .40, tailK), .28, 1.0) * ss(-.35, .35, v + (n2 - .5) * .5) * mix(.50, .8, tailK) * (1 - headK);
    if (id === 'brachio') { let d0 = 9, d1 = 9; const q = [x / U * 1.15, y / U * 1.15, p[2] / U * 1.15], i = q.map(Math.floor); for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) for (let g = -1; g < 2; g++) { const o = [i[0] + a, i[1] + e, i[2] + g], d = Math.hypot(...o.map((w, k) => w + .15 + .7 * noise(o[0] * 7.3 + k * 11.1 + .5, o[1] * 5.7 + .5, o[2] * 9.1 + .5) - q[k])); d < d0 ? ((d1 = d0), (d0 = d)) : d < d1 && (d1 = d); } m = ss(.05, .22, d1 - d0 + (n2 - .5) * .15) * ss(-.35, .35, v) * .50 * (1 - headK * .6); }
    if (id === 'raptor') m = Math.max(band(.62, .16, .4) * tailK * .92, ss(.52, .66, n2) * .42 * (1 - tailK) * ss(-.3, .4, v));
    if (id === 'ankylo') m = ss(.42, .66, n1 * .6 + n2 * .4) * ss(.0, .5, v) * .55;
    c = c3(c, P.mark, clamp(m, 0, 1) * (1 - dl * .55));
    // 臉：眼睛周圍深一點、重點色
    const de = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
    c = c3(c, P.mark, (id === 'raptor' ? .75 : .38) * (1 - ss(er * 1.0, er * 2.6, de)));
    if (headK > .2 && !leg) {
      const [u,h] = K.uv(x,y), [ex,ey]=K.uv(...eye);
      const e = (h-ey + (u-ex)*.22)*K.headL/er, behind=ss(ex+.12,ex-.02,u)*ss(-.22,.08,u);
      const mask = Math.exp(-((e/1.04+n2-.5)**2))*behind;
      c = c3(c,P.mark,mask*(id==='raptor'?.82:.57));
      const brow = Math.exp(-(((e-1.72)/.79)**2))*behind;
      c = c3(c, id==='trex' ? P.hot : P.belly, brow*.25);
      if (id==='trex') {
        const t = ss(.05,.28,u)*ss(1.02,.82,u), bridge = ss(.21,.44,h+(n2-.5)*.19);
        c = c3(c,P.hot,t*bridge*.22);
        c = c3(c,P.belly,t*.36*Math.exp(-(((h-.026)/.038)**2)));
      }
    }
    if (id === 'trex' && headK > .3) c = c3(c, P.hot, .35 * Math.exp(-(((x - K.bumps[0][0]) / (HL * .11)) ** 2 + ((y - K.bumps[0][1]) / (HL * .06)) ** 2)) + .18 * ss(.45, .7, n2) * ss(.2, .7, v));
    if (id === 'raptor' && headK > .2) { c = c3(c, P.mark, .42 * ss(eye[0] + HL * .10, eye[0] + HL * .50, x)); c = c3(c, P.mark, .55 * Math.exp(-(((y - eye[1] + (x - eye[0]) * .28) / (er * .8)) ** 2)) * ss(eye[0] - er * 6, eye[0], x)); c = c3(c, P.belly, .8 * Math.exp(-(((y - eye[1] - er * 2.0) / (er * .8)) ** 2)) * ss(eye[0] + er * 5, eye[0], x)); }
    if (id === 'brachio' && headK > .5) c = c3(c, P.hot, .35 * ss(.4, .9, v) * ss(eye[0], eye[0] + HL * .2, x));
    const g = .84 + .20 * n3 + .18 * (n2 - .5); c = c.map((q) => q * g);
    // 嘴裡面、角質的嘴
    if (hint === 'body' && x > cx - (cx - hx) * .4 && fb > fHd && K.uv(x,y)[0] < .955) { const q = ss(-.62, -.80, v0) * ss(cx - (cx - hx) * .4, cx, x) * (1 - ss(.57, .79, z / Math.max(1e-4, r[14]))); c = c3(c, c3(DARKP, PINK, ss(cx, cx + HL * .3, x)), q); }
    if (hint === 'jaw' && x > hx && K.uv(x,y)[0] < .91) { jaw.dist(x, y, z); const vj = jaw.lb / jaw.r[12]; const q = ss(.62, .80, vj) * (1 - ss(.57, .79, z / Math.max(1e-4, jaw.r[14]))); c = c3(c, c3(DARKP, PINK, ss(hx, cx + HL * .3, x)), q); }
    if (KER) { const b = beakAt(x, y), q = ss(-.004, .006, b), st = noise(x / HL * 9, y / HL * 60, z / HL * 60); c = c3(c, KER.map((w) => w * (.62 + .45 * st + .25 * n3) * mix(1, .45, ss(.08, .24, b))), q); c = c.map((w) => w * (1 - .45 * Math.exp(-((b / .010) ** 2)))); }
    if (headK > .5) { const [u, h] = K.uv(x, y); let a = 0; for (const l of K.ridges) { let d = 9; for (let i = 1; i < l.p.length; i++) d = Math.min(d, segD([u, h], l.p[i - 1], l.p[i])); a += Math.sign(l.h) * Math.exp(-((d / l.w) ** 2)); } c = c.map((w) => w * (1 + .16 * clamp(a, -1.3, 1))); } // 凹的地方深一點、稜線亮一點
    if (leg) { const q = 1 - ss(0, K.hind.j[3][1] * 1.6, y); if (!(hint !== 'hind' && hint !== 'toe1' && K.fore.free)) c = c3(c, [.36, .30, .23], q * .35); }
    return c.map((q) => clamp(q, .012, 1));
  };
  const ao = (p, n) => { let s = 0, w = 0; for (const [h, k] of [[.05, 1], [.14, .9], [.34, .8], [.8, .7]]) { const d = h * U, v = FI.d(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d); s += k * clamp(v / d, -.1, 1); w += k; } const under = Math.max(0, -n[1]) * .16; return clamp(mix(.34, 1, ss(.15, .95, s / w)) - under, .2, 1); };

  // ---- 外皮：身體、下巴、四條腿、腳趾 ----
  const skin = new Mesh(), idx = {}, addI = (part, list, o) => { const a = (idx[part] ||= []); for (const v of list) a.push(v + o); };
  const lerpR = (a, b, n) => Array.from({length: n}, (_, i) => a + ((b - a) * i) / n);
  // 一半照長度、一半照節數：嘴尖那幾節很密，不要把格子都用在那裡
  const even = (t, a, b, n) => { const l0 = t.at(a)[17], l1 = t.at(b)[17], g = (f) => .72 * (t.at(f)[17] - l0) / (l1 - l0) + .28 * (f - a) / (b - a); return Array.from({length: n}, (_, i) => { let p = a, q = b; for (let k = 0; k < 26; k++) { const m = (p + q) / 2; g(m) < i / n ? (p = m) : (q = m); } return i ? (p + q) / 2 : a; }); };
  const rings = [...lerpR(1.5, fH, HR[0]), ...lerpR(fH, fN, HR[1]), ...lerpR(fN, fHd, HR[2]), ...even(body, fHd, fE - .25, HR[3] - 1), fE - .25];
  const lay = (tube, fs, nv, hint, self) => {
    const nu = fs.length, m = new Mesh(), hf = nv / 2, sym = hint === 'body' || hint === 'jaw', P = new Float64Array((nu * nv + 2) * 3), N = P.slice(), C = P.slice(), WW = Array(nu * nv + 2);
    const Q = [], own = Float64Array.from({length: nu * nv + 2}, (_, k) => fs[Math.min(nu - 1, Math.floor(k / nv))]), bur = new Uint8Array(nu * nv + 2), nape = new Float64Array(nu * nv + 2), meshN = [];
    const shaped = new Float32Array(nu * nv), shades = new Float32Array(nu * nv).fill(1);
    const one = (p, k) => {
      let q = p;
      const others = F.d(p[0], p[1], p[2], self), kk = hint === 'body' ? K.blend : hint === 'jaw' ? parts[1].k(p[0]) : small;
      let buried = others < -Math.max(kk * (hint === 'jaw' ? .10 : .55), LEN.e * 2) && hint !== 'toe0';
      const sink = () => { const c = tube.at(fs[Math.floor(k / nv)]); q = lerp3(p, [c[0], c[1], c[2]], .16); };
      if (buried) sink();
      else {
        q = F.project(p, LEN.e, 0, 6, U * 1.2);
        const r = tube.r2 || (tube.r2 = new Float64Array(18)); tube.at(fs[Math.floor(k / nv)], r);
        if (hint === 'jaw' && p[0] < cx && jaw.dist(q[0], q[1], Math.abs(q[2])) - F.d(q[0], q[1], q[2], self) > kk * .10) (buried = true), sink(); // 這裡已經是脖子或臉的皮了，下巴這層藏進去
        else if (len3(sub(q, p)) > Math.max(r[12], r[14]) * 1.1 + kk) q = p; // 兩頭收尖的地方不要被推飛
      }
      if (hint !== 'body' && hint !== 'jaw' && !(K.fore.free && (hint === 'fore' || hint === 'toe2'))) q[1] = Math.max(q[1], U * .003); // 腳底是平的
      Q[k] = q; bur[k] = buried ? 1 : 0;
    };
    const fin = (q, k) => {
      const buried = bur[k];
      if (sym && !shaped[k] && nape[k] < .3 && F.eval(q[0], q[1], q[2]) > LEN.e * 1.5) { // 拉平後跑到身體外面的點：往自己這根管子的中心收，不要貼到對面去（喉嚨那條溝，一邊是脖子、一邊是下巴）
        const c = tube.at(own[k]), t = [c[0], c[1], q[2] * .5]; let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2, u = lerp3(q, t, m); F.eval(u[0], u[1], u[2]) > 0 ? (a = m) : (b = m); }
        q = lerp3(q, t, b);
      }
      let n = F.normal(q, LEN.e * 1.2);
      if (meshN[k]) n = nrm(lerp3(n, meshN[k], ss(.02, .4, nape[k])));
      P.set(q, k * 3); N.set(n, k * 3);
      const a = buried && nape[k] < .3 ? .72 : ao(q, n), c = color(q, n, hint);
      C.set(c.map((v) => v * shades[k] * mix(a, .97 - .10 * Math.max(0, -n[1]), shaped[k])), k * 3); WW[k] = W(q, hint, hint === 'body' ? own[k] : -1, hint === 'hind' || hint === 'fore' ? own[k] : -1);
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (!(sym && j > hf)) one(tube.surf(fs[i], (j / nv) * Math.PI * 2), i * nv + j);
    if (hint === 'body') { // 脖子和頭轉彎的地方、下巴後面，圈圈會疊在一起：來回拉平幾次，再貼回表面
      const at = (i, j) => { j = ((j % nv) + nv) % nv; const m = j > hf, q = Q[i * nv + (m ? nv - j : j)]; return m ? [q[0], q[1], -q[2]] : q; };
      const wt = fs.map((f) => (hint === 'body' ? ss(fHd - 78, fHd - 48, f) * (1 - ss(fHd + 18, fHd + 40, f)) : 0));
      for (let it = 0; it < 420; it++) { const N2 = Q.slice(), O2 = own.slice(); for (let i = 1; i < nu - 1; i++) if (wt[i] > .01) for (let j = 0; j <= hf; j++) { const k = i * nv + j, q = Q[k], a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), w = wt[i] * .7; O2[k] = own[k] + ((own[k - nv] + own[k + nv]) * .32 + own[k] * .36 - own[k]) * w; let p = [0, 1, 2].map((e) => q[e] + ((a[e] + b[e]) * .32 + (c[e] + d[e]) * .18 - q[e]) * w); if (!bur[k] && it > 300 && it % 12 === 11) p = F.project(p, LEN.e, 0, 5, U * .8); if (j === 0 || j === hf) p[2] = 0; N2[k] = p; } for (let k = 0; k < N2.length; k++) Q[k] = N2[k]; own.set(O2); }
    }
    if (hint === 'fore' || hint === 'hind') { // 手肘、膝蓋內側的圈圈會疊在一起，伸直時變成一道黑縫：攤平再貼回表面
      const wt = fs.map((f) => { const q = tube.q(f); return ss(.55, .85, q) * (1 - ss(1.2, 1.5, q)); });
      for (let it = 0; it < 120; it++) { const N2 = Q.slice(), O2 = own.slice(); for (let i = 1; i < nu - 1; i++) if (wt[i] > .01) for (let j = 0; j < nv; j++) { const k = i * nv + j, q = Q[k], a = Q[k - nv], b = Q[k + nv], c = Q[i * nv + (j + nv - 1) % nv], d = Q[i * nv + (j + 1) % nv], w = wt[i] * .7; O2[k] = own[k] + ((own[k - nv] + own[k + nv]) * .32 + own[k] * .36 - own[k]) * w; let p = [0, 1, 2].map((e) => q[e] + ((a[e] + b[e]) * .32 + (c[e] + d[e]) * .18 - q[e]) * w); if (!bur[k] && it % 8 === 7) p = F.project(p, LEN.e, 0, 5, U * .8); N2[k] = p; } for (let k = 0; k < N2.length; k++) Q[k] = N2[k]; own.set(O2); }
    }
    const throat = id === 'trex' || id === 'trike'; // 這兩種脖子前面往內凹，喉嚨也拉成一片平順的皮
    // 後腦：頭和脖子兩段接起來的那條細縫，直接抹平（不再貼回表面），方向也照抹平後的格子算
    if (hint === 'body') {
      const at = (i, j) => { j = ((j % nv) + nv) % nv; const m = j > hf, q = Q[i * nv + (m ? nv - j : j)]; return m ? [q[0], q[1], -q[2]] : q; };
      for (let i = 1; i < nu - 1; i++) for (let j = 0; j <= hf; j++) nape[i * nv + j] = Math.max(ss(fHd - 30, fHd - 5, fs[i]) * (1 - ss(fHd + 38, fHd + 58, fs[i])) * (1 - ss(hf * .45, hf * .68, j)), throat ? ss(fHd - (id === 'trike' ? 33 : 44), fHd - (id === 'trike' ? 27 : 32), fs[i]) * (1 - ss(fHd - 12, fHd + 4, fs[i])) * ss(hf * (id === 'trike' ? .72 : .5), hf * (id === 'trike' ? .86 : .7), j) : 0);
      for (let it = 0; it < (id === 'trex' ? 160 : 60); it++) { const N2 = Q.slice(); for (let i = 1; i < nu - 1; i++) for (let j = 0; j <= hf; j++) { const k = i * nv + j, w = nape[k] * .7; if (w < .01) continue; const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1); N2[k] = [0, 1, 2].map((e) => Q[k][e] + ((a[e] + b[e]) * .4 + (c[e] + d[e]) * .1 - Q[k][e]) * w); if (j === 0 || j === hf) N2[k][2] = 0; } for (let k = 0; k < N2.length; k++) Q[k] = N2[k]; }
      for (let i = 1; i < nu - 1; i++) for (let j = 0; j <= hf; j++) if (nape[i * nv + j] > .01) { const n = nrm(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))), m = F.normal(Q[i * nv + j], LEN.e * 1.2), g = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1; meshN[i * nv + j] = n.map((v) => v * g); }
    }
    if (sym) {
      headForm.sculpt(Q, fs, nv, tube, hint === 'jaw', shaped, shades);
      // 頸部轉彎後的環線有疏有密，沿縱向放鬆交界，保留眼窩和嘴唇。
      if (hint === 'body') for (let t = 0; t < 20; t++) {
        const copy = Q.slice();
        for (let i = 1; i < nu - 1; i++) {
          const a = ss(fHd-14, fHd+4, fs[i]) * ss(body.f(K.headAt+2.1),fHd+8,fs[i]);
          if (!a) continue;
          for (let j = 0; j <= hf; j++) {
            const k=i*nv+j;
            Q[k] = lerp3(copy[k],lerp3(copy[k-nv],copy[k+nv],.5),a*.82);
          }
        }
      }
      const at = (i, j) => {
        if (j >= 0 && j <= hf) return Q[i * nv + j];
        const p = Q[i * nv + (j < 0 ? 1 : hf - 1)];
        return [p[0], p[1], -p[2]];
      };
      for (let i = 1; i < nu; i++) for (let j = 0; j <= hf; j++) {
        const k = i * nv + j;
        if (!shaped[k] && !(hint === 'body' && fs[i] > fHd-12 && j < hf*.55)) continue;
        meshN[k] = nrm(cross(sub(at(i,j+1), at(i,j-1)), sub(at(Math.min(nu-1,i+1),j), at(i-1,j))));
        // 新舊形狀的交界也用實際曲面的法線，避免後頸出現一道暗環。
        nape[k] = 1;
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const k = i * nv + j;
      if (sym && j > hf) { const o = i * nv + (nv - j); for (const X of [P, N, C]) (X[k * 3] = X[o * 3]), (X[k * 3 + 1] = X[o * 3 + 1]), (X[k * 3 + 2] = X === C ? X[o * 3 + 2] : -X[o * 3 + 2]); WW[k] = WW[o].map(([b, v]) => [mirror(b), v]); }
      else fin(Q[k], k);
    }
    [[0, 0], [nu - 1, 1]].forEach(([i, q]) => { const k = nu * nv + q, r = tube.at(fs[i]), sg = q ? 1 : -1; { const o = [0, 0, 0]; for (let j = 0; j < nv; j++) for (let c = 0; c < 3; c++) o[c] += P[(i * nv + j) * 3 + c] / nv; P.set(o, k * 3); void r; } N.set([r[3] * sg, r[4] * sg, r[5] * sg], k * 3); C.set(C.slice(i * nv * 3, i * nv * 3 + 3), k * 3); WW[k] = WW[i * nv]; });
    m.p = Array.from(P); m.n = Array.from(N); m.c = Array.from(C); m.w = WW;
    return m;
  };
  const faces = (nu, nv, pick, o) => {
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv; j++) { const q = i * nv + j, r = i * nv + ((j + 1) % nv); addI(pick(i, j), [q, r, q + nv, r, r + nv, q + nv], o); }
    const A = nu * nv; for (let j = 0; j < nv; j++) { const r = (j + 1) % nv; addI(pick(0, j), [A, r, j], o); addI(pick(nu - 2, j), [A + 1, (nu - 1) * nv + j, (nu - 1) * nv + r], o); }
  };
  { // 身體：尾巴、背、肚子、頭（含脖子前段）
    const m = lay(body, rings, NV, 'body', 0), cutT = HR[0] - 14, cutN = HR[0] + HR[1] + 20;
    faces(rings.length, NV, (i, j) => (i < cutT ? 'tail' : i >= cutN ? 'head' : Math.abs(((j + .5) / NV) * 2 - 1) > .47 ? 'back' : 'belly'), skin.count); // j 在上面那一半＝背
    skin.add(m, {anchor: [0, 0, 0]});
  }
  { const fs = [...even(jaw, 1, jaw.M - .4, 89), jaw.M - .4], m = lay(jaw, fs, 72, 'jaw', 1); faces(90, 72, () => 'head', skin.count); skin.add(m, {anchor: [0, 0, 0]}); }
  const sideBoth = (m, nu, nv, part) => { faces(nu, nv, () => part, skin.count); skin.add(m, {anchor: [0, 0, 0]}); const o = skin.count, i0 = idx[part].length; faces(nu, nv, () => part, o); for (let k = i0; k < idx[part].length; k += 3) [idx[part][k + 1], idx[part][k + 2]] = [idx[part][k + 2], idx[part][k + 1]]; skin.add({...m, i: [], u: [], a: [], count: m.count}, {flip: true, map: mirror, anchor: [0, 0, 0]}); };
  for (const [t, hint, part, self] of [[hind, 'hind', 'legs', 2], [fore, 'fore', 'arms', 3]]) { const fs = [...lerpR(t.M * .02, t.M - .3, 95), t.M - .3]; sideBoth(lay(t, fs, 48, hint, self), 96, 48, part); }
  const toeSet = (set, hint, part, base) => set.forEach((t) => {
    const fs = [...lerpR(1, 59.7, 17), 59.7];
    if (t) return sideBoth(lay(t, fs, 16, hint, parts.findIndex((p) => p.tube === t)), 18, 16, part);
    const n = 18 * 16 + 2, m = new Mesh(); for (let i = 0; i < n; i++) { m.p.push(...base); m.n.push(0, 1, 0); m.c.push(.3, .25, .2); m.w.push([[hint === 'toe1' ? B.met : B.han, 1]]); } sideBoth(m, 18, 16, part);
  });
  toeSet(toesH, 'toe1', 'legs', [K.hind.j[3][0], Math.max(K.hind.j[3][1], .001), K.hind.j[3][2]]); toeSet(toesF, 'toe2', 'arms', K.fore.j[3]);

  // ---- 長在外面的東西：眼睛、牙齒、爪子、角、骨板…（換種類時縮回去、長出來） ----
  const feats = [], put = (part, mat, m, o = {}) => { let g = feats.find((x) => x.part === part && x.mat === mat); if (!g) feats.push((g = {part, mat, m: new Mesh()})); g.m.add(m, o); };
  const both = (part, mat, m, anchor) => { put(part, mat, m, {anchor}); put(part, mat, m, {flip: true, map: mirror, anchor}); };
  const rigid = (m, b) => m.skin(() => [[b, 1]]);
  // 角質：根部淺、尖端深，一圈一圈的紋
  const horny = (m, a, b, c0, c1, ringN = 0) => { const d = sub(b, a), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return m.paint((p) => { const q = sub(p, a), t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / l2, 0, 1), n = noise(p[0] / U * 24, p[1] / U * 24, p[2] / U * 24), k = .82 + .3 * n + (ringN ? .07 * Math.sin(t * ringN * 6.283) : 0); return c3(c0, c1, ss(.1, .95, t)).map((v) => clamp(v * k, 0, 1)); }); };
  { // 上下眼皮從眼角往外展開，邊緣埋入眼窩
    const {globe, lids, n, rows} = headForm.eyes();
    let vi = 0;
    lids.paint((p, normal) => {
      const k = Math.floor(vi++ / n) / rows;
      const tone = c3(P.mark, color(p, normal, 'body'), ss(.02, .70, k));
      return tone.map(v => v * (.52 + .44 * ss(0, .15, k) - .14 * Math.exp(-(((k-.38)/.089)**2))));
    });
    both('eyes', 'scute', rigid(lids, B.head), eye);
    both('eyes', 'eye', rigid(globe, B.head), eye);
  }

  { // 舌頭、嘴角的皮
    const st = []; for (let i = 0; i <= 8; i++) { const t = i / 8, f = mix(jaw.f(1.74), jaw.M * .75, t), r = jaw.at(f), w = Math.sin(Math.PI * clamp(.12 + t * .86, 0, 1)) ** .5; st.push([r[0] + r[6] * r[12] * 1.20, r[1] + r[7] * r[12] * 1.20, 0, r[12] * .50 * w, r[12] * .5 * w, r[14] * .50 * w]); }
    const t = new Tube(st), m = loft(t, Array.from({length: 26}, (_, i) => (i / 25) * t.M), 20).normals(); m.paint((p) => PINK.map((v) => v * (.92 + .25 * noise(p[0] / HL * 40, p[1] / HL * 40, p[2] / HL * 40)))); put('mouth', 'flesh', rigid(m, B.jaw), {anchor: [hx, K.hinge[1], 0]});
    const nu = 22, nw = 16, g = new Mesh();
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
      const u = i / nu, v = j / nw, arc = Math.sin(Math.PI*v);
      const x = mix(hx-.04*HL, cx+(K.hips === 'bird' ? .067 : .045)*HL, u) - .076*HL*arc*u;
      const a = body.surf(body.closest(x,K.hinge[1],0), 1.83, .91);
      const b = jaw.surf(jaw.closest(x,a[1]-.08*HL,0), 1.36, .91);
      const p = lerp3(a,b,v);
      p[2] *= 1 - (.11+.08*u)*arc + .016*Math.sin(23*u+v*3)*arc;
      g.p.push(...p);
      g.c.push(...c3(PINK,DARKP,.85-.55*u+.11*arc));
      g.w.push([[B.head,1-v],[B.jaw,v]]);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const q = i * (nw + 1) + j; g.i.push(q, q + 1, q + nw + 1, q + 1, q + nw + 2, q + nw + 1); }
    g.normals();
    if (K.hips === 'bird') { g.paint((p, n) => color(p, n, 'cheek').map((v) => v * .86)); both('head', 'scute', g, [hx, K.hinge[1], 0]); } else both('mouth', 'flesh', g, [hx, K.hinge[1], 0]);
  }
  { // 牙齒：每一顆高低不一樣
    const sh = K.teeth.shape;
    for (const [side, t, tube, b] of [['up', K.teeth.up, body, B.head], ['low', K.teeth.low, jaw, B.jaw]]) {
      const [n, lat, h, r, a0 = .02, a1 = .94] = t, end = tube.f(tube.st.length - (side === 'up' ? (sh === 'leaf' ? 5 : 4.6) : sh === 'leaf' ? 3.9 : 3.5)), pt = (K.pitch * Math.PI) / 180, uv = [Math.sin(pt), Math.cos(pt)], back = side === 'up' ? (sh === 'leaf' ? body.f(K.mouth - 1.7) : fMo + 1) : jaw.closest(cx + HL * .01, jaw.at(jaw.M * .5)[1], 0);
      for (let i = 0; i < n; i++) {
        const u = mix(a0, a1, i / (n - 1)), f = mix(end - (sh === 'leaf' ? 0 : tube.f(side === 'up' ? .42 : .55)), back, u), q = tube.at(f).slice(), dn = side === 'up' ? -1 : 1, hh = side === 'up' ? q[13] : q[12], big = sh === 'spike' ? (side === 'up' ? mix(.62, 1, ss(.05, .3, u)) * mix(1, .5, ss(.45, 1, u)) : mix(.85, .55, u)) * (.80 + .36 * noise(i * 3.7, side === 'up' ? 1 : 7, 2)) : .85 + .2 * noise(i * 3.1, 5, 1), H = h * big, R0 = r * Math.sqrt(big);
        const leafy = sh === 'leaf', kb = leafy ? .56 : sh === 'spike' && side === 'up' ? .52 : .60, z = q[14] * (leafy ? .70 : side === 'up' ? .72 : .73) * mix(lat * .30, lat, ss(0, .20, u)), base = [q[0] + q[6] * dn * hh * kb, q[1] + q[7] * dn * hh * kb, z], out = [uv[0] * dn - uv[1] * .10 * (sh === 'leaf' ? 0 : 1), uv[1] * dn + uv[0] * .10, .05], tipP = add(base, nrm(out), H + hh * (leafy ? .30 : .28)), mid = add(lerp3(base, tipP, .55), [q[3], q[4], 0], H * (sh === 'spike' ? .07 : 0));
        const wz = sh === 'leaf' ? .55 : .72, m = spindle([[...base, R0, R0, R0 * wz], [...lerp3(base, mid, .6), R0 * 1.02, R0 * 1.02, R0 * wz * 1.02], [...mid, R0 * .84, R0 * .84, R0 * wz * .85], [...lerp3(mid, tipP, .62), R0 * (sh === 'peg' ? .8 : .52), R0 * (sh === 'peg' ? .8 : .52), R0 * wz * .55], [...lerp3(mid, tipP, .92), R0 * .22, R0 * .22, R0 * .18], [...tipP, R0 * .04, R0 * .04, R0 * .04]], 11, 9);
        const cc = [.82, .76, .61]; m.paint((p) => { const k = clamp(len3(sub(p, base)) / H, 0, 1); return c3([.62, .47, .30], cc, ss(.15, .55, k)); });
        both('teeth', 'tooth', rigid(m, b), base);
      }
    }
  }
  for (const c of claws) { // 爪子、蹄
    const k = {trex: [.13, .11, .09], raptor: [.10, .085, .075]}[id] || [.27, .23, .17], k0 = c3(k, [.5, .42, .3], .4);
    let m, e;
    if (c.hoof) { const d = c.d, l = c.l, r = c.r * 1.12; e = add(c.p, d, l * .7); m = spindle([[...add(c.p, d, -l * .45), r * .5, r * .5, r * .8], [...add(c.p, d, -l * .1), r * 1.02, r * .95, r * 1.10], [...add([c.p[0], c.p[1] * .86, c.p[2]], d, l * .25), r * .84, r * .84, r * 1.10], [...add([c.p[0], c.p[1] * .62, c.p[2]], d, l * .52), r * .48, r * .56, r * .92], [...add([c.p[0], c.p[1] * .5, c.p[2]], d, l * .66), r * .12, r * .3, r * .5]], 14, 14, {lat: [-d[2], 0, d[0]]}); }
    else { const d = c.d, l = c.l, r = c.r * .82, y = (t) => (c.foot === true ? mix(c.p[1] * 1.05, r * .18, ss(.1, 1, t)) : c.p[1] + d[1] * l * t - l * .42 * t * t), at = (t) => [c.p[0] + d[0] * l * t, y(t), c.p[2] + d[2] * l * t]; e = at(1); m = spindle([[...at(-.18), r * .6, r * .6, r * .5], [...at(0), r, r, r * .82], [...at(.3), r * .86, r * .82, r * .68], [...at(.6), r * .58, r * .56, r * .46], [...at(.85), r * .3, r * .28, r * .24], [...at(1), r * .05, r * .05, r * .05]], 16, 12, {lat: [-d[2], 0, d[0]]}); }
    both(c.bone === B.fin ? 'arms' : 'legs', 'horn', c.hoof ? ((w) => horny(m, c.p, e, k0, k).skin(() => w))(W(add(c.p, c.d, -c.l * .35), c.bone === B.fin ? 'toe2' : 'toe1')) : rigid(horny(m, c.p, e, k0, k), c.bone), c.p); // 蹄跟旁邊的皮用同一組骨頭，不會飛離腳掌
  }
  if (sickle) { // 鐮刀爪
    const [x, y, z] = sickle.p, L = sickle.l, st = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = 1.25 - t * 2.25, R = L * .52, r = .0088 * (1 - t * .93); st.push([x + R * (Math.sin(t * 2.25 - 1.25) + Math.sin(1.25)) * .95, y + R * (Math.cos(t * 2.25 - 1.25) - Math.cos(1.25)) * 1.0, z, r * 1.25, r * 1.25, r * .6]); }
    const m = spindle(st, 24, 12); both('sickle', 'horn', rigid(horny(m, [x, y, z], st[8], [.34, .28, .2], [.09, .075, .065]), B.claw), sickle.p);
  }
  // 身體表面上的一點和朝外的方向
  const onSkin = (f, th) => {
    // 用四個相鄰頂點內插，讓鼻甲、冠羽跟著重塑後的臉和後頸走。
    if (f > fHd - 34) {
      const i = clamp(rings.findIndex(r => r >= Math.min(f, rings.at(-1))) - 1, 0, rings.length-2);
      const v = clamp((f - rings[i])/(rings[i+1]-rings[i]),0,1);
      const a = ((th/(2*Math.PI))%1+1)%1*NV, j = Math.floor(a);
      const at = (m, r, t) => m.slice((r*NV+t%NV)*3,(r*NV+t%NV)*3+3);
      const row = (m, r) => lerp3(at(m,r,j),at(m,r,j+1),a-j);
      const sample = m => lerp3(row(m,i),row(m,i+1),v);
      return {p: sample(skin.p), n: nrm(sample(skin.n)), w: skin.w[(i+Math.round(v))*NV+Math.round(a)%NV]};
    }
    const p = F.project(body.surf(f, th), LEN.e, 0, 5), n = F.normal(p, LEN.e * 3);
    return {p, n};
  };
  /** 一塊骨質的鱗甲：橢圓的底貼著皮膚，中間有一條脊 */
  const scute = (f, th, rf, ra, h, keel, col, spike = null, nr = 4, na = 14) => {
    const m = new Mesh(), r = body.at(f), r0 = (r[12] + r[14]) * .5, dt = .07, rad = clamp(len3(sub(onSkin(f, th + dt).p, onSkin(f, th - dt).p)) / (2 * dt), r0 * .5, r0 * 3), stp = clamp(len3(sub(onSkin(clamp(f + 2, 1, body.M - 1), th).p, onSkin(clamp(f - 2, 1, body.M - 1), th).p)) / 4, LEN.step * .6, LEN.step * 2.5), mid = onSkin(f, th), T = [r[3], r[4], r[5]], ring = [];
    for (let i = 0; i <= nr; i++) for (let j = 0; j < (i ? na : 1); j++) {
      const k = i / nr, a = (j / na) * 6.283, u = Math.cos(a) * k, v = Math.sin(a) * k, w = 1 + .06 * Math.sin(a * 3 + f), s = onSkin(clamp(f + (u * rf * w) / stp, 1, body.M - 1), th + (v * ra * w) / rad), hh = h * ((1 - k * k) * .45 + keel * Math.max(0, 1 - Math.abs(v) * 1.7) * Math.max(0, 1 - u * u) * .75) - h * .12 * (k > .99 ? 1.4 : 0);
      let p = add(s.p, mid.n, hh);
      if (spike && k < .8) p = add(p, spike, h * (1 - k / .8) ** 1.4);
      m.p.push(...p);
    }
    const at = (i, j) => (i ? 1 + (i - 1) * na + ((j + na) % na) : 0);
    for (let j = 0; j < na; j++) { m.i.push(0, at(1, j), at(1, j + 1)); for (let i = 1; i < nr; i++) m.i.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
    m.normals();
    { let s = 0; for (let k = 0; k < m.n.length; k += 3) s += m.n[k] * mid.n[0] + m.n[k + 1] * mid.n[1] + m.n[k + 2] * mid.n[2]; if (s < 0) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); } }
    let vi = 0; m.paint((p) => { const k = vi ? (1 + Math.floor((vi - 1) / na)) / nr : 0, n = noise(p[0] / U * 22, p[1] / U * 22, p[2] / U * 22); vi++; return c3(col[0], col[1], ss(.35, 1, k) * .8).map((q) => clamp(q * (.78 + .4 * n), 0, 1)); });
    const w = mid.w || W(mid.p, 'x'); return {m: m.skin(() => w), a: mid.p};
  };
  const two = (part, mat, s, th) => { if (Math.abs(th) < .01) put(part, mat, s.m, {anchor: s.a}); else both(part, mat, s.m, s.a); };
  const sAt = (u) => (u < 0 ? arcAt(sH * (1 + u)) : u < 1 ? arcAt(mix(sH, sN, u)) : arcAt(mix(sN, sD, u - 1))); // -1 尾尖、0 屁股、1 脖子根、2 頭根
  const seeds = (n) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

  if (id === 'trex') { const rnd = seeds(11), col = [c3(P.back, P.belly, .28), P.mark]; for (let i = 0; i < 74; i++) { const u = mix(-.82, 1.9, i / 73), f = sAt(u), s = U * mix(.022, .042, Math.sin(Math.PI * i / 73)); two('back', 'scute', scute(f, 0, s * 1.5, s * .8, s * 1.0, 1.3, col, null, 3, 10), 0); } for (let i = 0; i < 90; i++) { const u = mix(-.5, 1.7, rnd()), th = .25 + rnd() * .75, s = U * (.012 + .018 * rnd()); two('back', 'scute', scute(sAt(u), th, s * 1.2, s, s * .55, .6, col, null, 2, 8), th); } }
  // 眼上和鼻骨上的角質鱗片，大小不一，底部跟著同一張臉移動。
  if (id === 'trex') {
    const rnd = seeds(33);
    const col = [c3(P.head,P.belly,.075),c3(P.head,P.mark,.31)];
    for (const [row,angle,count,step,size] of [[2.45,.52,7,.19,.026],[4.3,.39,10,.37,.016],[3.53,1.26,5,.24,.008]]) {
      for (let i=0;i<count;i++) {
        const f = body.f(K.headAt+.35+row+i*step);
        const th = angle+.22*(rnd()-.5), r = size*K.headL*(.67+.53*rnd());
        two('head','scute',scute(f,th,r*1.2,r,r*.31,.31,col,null,4,11),th);
      }
    }
  }
  if (id === 'trike') {
    const mv = (pts, d) => pts.map((q) => [q[0] + d[0], q[1] + d[1], ...q.slice(2)]), dE = [K.eye[0] - 3.70, K.eye[1] - 1.80], nT = hAt(...K.um(.765, .275)), dN = [nT[0] - 4.40, nT[1] - 1.64], cT = hAt(...K.um(.27, .05)), dC = [cT[0] - 3.50, cT[1] - 1.40], eyeH = [3.72 + dE[0], 1.98 + dE[1], .24], hornC = [[.55, .49, .37], [.16, .13, .10]];
    const mkHorn = (pts) => { const m = spindle(pts, 34, 20); return horny(m, pts[0].slice(0, 3), pts[pts.length - 1].slice(0, 3), ...hornC, 9); };
    both('horns', 'horn', rigid(mkHorn(mv([[3.62, 1.935, .17, .12, .12, .11], [3.74, 2.075, .225, .135, .13, .12], [3.92, 2.25, .29, .115, .112, .105], [4.14, 2.40, .335, .092, .09, .086], [4.40, 2.54, .37, .064, .062, .06], [4.62, 2.62, .385, .034, .034, .032], [4.76, 2.655, .39, .004, .004, .004]], dE)), B.head), eyeH);
    put('horns', 'horn', rigid(mkHorn(mv([[4.37, 1.58, 0, .11, .12, .07], [4.42, 1.70, 0, .10, .10, .062], [4.47, 1.82, 0, .066, .066, .046], [4.52, 1.92, 0, .03, .03, .022], [4.545, 1.965, 0, .004, .004, .004]], dN)), B.head), {anchor: [4.4 + dN[0], 1.6 + dN[1], 0]});
    // 頭盾：薄薄一大片，往後上方張開，像馬鞍一樣彎；邊緣一圈小三角
    const na = 72, nr = 26, m = new Mesh(), base = [3.36 + dE[0] * .8, 1.93 + dE[1]], R = (a) => 1 + .035 * Math.max(0, Math.cos(a * 11)) ** 2 * ss(1.95, 1.5, Math.abs(a));
    const pt = (a, k, s) => { const c = Math.cos(a), len = c > 0 ? 1.26 : .50, r = (.20 + (1 - .20) * k * (k > .9 ? R(a) : 1)) * mix(1, .62, ss(1.75, 2.35, Math.abs(a))), u = c * len * r, z = Math.sin(a) * 1.06 * r, bow = .16 * z * z - .10 * Math.sin(Math.PI * k) * (1 - z * z) + .10 * k * k, t = .042 * (1 - .45 * k) * (k > .97 ? .4 : 1); return [base[0] - u * .74 - bow * .55 - s * t * .72, base[1] + u * .80 - bow * .52 - .10 * z * z + s * t * .70 * -1 * -1, z]; };
    for (const s of [1, -1]) for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) m.p.push(...pt(mix(-2.35, 2.35, j / na), i / nr, s));
    const w = na + 1, off = (nr + 1) * w;
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const q = i * w + j; m.i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1, off + q, off + q + 1, off + q + w, off + q + 1, off + q + w + 1, off + q + w); }
    for (let j = 0; j < na; j++) { const q = nr * w + j; m.i.push(q, off + q, q + 1, q + 1, off + q, off + q + 1); } // 邊
    for (const j of [0, na]) for (let i = 0; i < nr; i++) { const q = i * w + j, r = q + w; j ? m.i.push(q, r, off + q, r, off + r, off + q) : m.i.push(q, off + q, r, r, off + q, off + r); }
    m.normals();
    // 前面（朝鏡頭）的那一面：法線要朝前上
    { const q = (12 * w + 36) * 3; if (m.n[q] < 0) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); } }
    m.c = [];
    for (let v = 0; v < m.count; v++) { const q = v % off, i = Math.floor(q / w) / nr, a = mix(-2.35, 2.35, (q % w) / na), [x, y, z] = m.p.slice(v * 3, v * 3 + 3), n1 = fbm(x * 3, y * 3, z * 3), n2 = noise(x * 16, y * 16, z * 16); let c = c3(P.head, P.side, .4); const eyeD = Math.hypot((Math.abs(a) - .72) / .34, (i - .62) / .24); if (v < off) { c = c3(c, P.hot, .85 * ss(1.25, .75, eyeD + (n1 - .5) * .5)); c = c3(c, P.mark, .8 * ss(.62, .40, eyeD + (n1 - .5) * .3)); c = c3(c, P.belly, .5 * Math.exp(-(((eyeD - 1.35) / .16) ** 2))); c = c3(c, P.hot, .45 * ss(.86, .95, i)); } c = c3(c, [.55, .47, .34], .6 * ss(.965, 1, i)); m.c.push(...c.map((g) => clamp(g * (.76 + .3 * n2 + .2 * n1) * mix(.62, 1, ss(0, .3, i)), 0, 1))); }
    put('frill', 'plate', rigid(m, B.head), {anchor: [3.3 + dE[0], 2.0 + dE[1], 0]});
    for (let i = 0; i < 10; i++) { const a = i * .205, p = pt(a, 1.0, 0), q = pt(a, 1.075, 0), d = pt(a + .1, 1, 0), wd = len3(sub(d, p)) * .98; if (i > 9) break; const t = spindle([[...lerp3(p, q, -.35), wd * .72, wd * .72, .045], [...p, wd * .80, wd * .80, .042], [...lerp3(p, q, .5), wd * .62, wd * .62, .034], [...q, wd * .22, wd * .22, .016]], 9, 12, {lat: nrm(cross(sub(q, p), sub(d, p)))}); horny(t, p, q, [.56, .47, .34], [.40, .33, .24]); a < .01 ? put('frill', 'horn', rigid(t, B.head), {anchor: p}) : both('frill', 'horn', rigid(t, B.head), p); }
    both('horns', 'horn', rigid(horny(spindle(mv([[3.52, 1.42, .40, .07, .07, .05], [3.45, 1.34, .47, .065, .065, .05], [3.38, 1.26, .525, .035, .035, .03], [3.34, 1.21, .55, .004, .004, .004]], dC), 14, 12), [3.52 + dC[0], 1.42 + dC[1], .4], [3.34 + dC[0], 1.21 + dC[1], .55], ...hornC), B.head), [3.5 + dC[0], 1.4 + dC[1], .4]);
    const rnd = seeds(5), col = [c3(P.side, P.belly, .35), P.mark]; for (let i = 0; i < 190; i++) { const u = mix(-.55, .98, rnd()), th = .12 + rnd() * 1.5, s = U * (.022 + .040 * rnd() ** 2); two('back', 'scute', scute(sAt(u), th, s * 1.1, s, s * .42, .45, col, null, 2, 8), th); }
  }
  if (id === 'stego') {
    // 骨板：17 片，左右交錯兩排；屁股後面那幾片最大
    const S = [[1.86, .13], [1.70, .17], [1.52, .22], [1.32, .28], [1.10, .35], [.93, .42], [.76, .50], [.58, .58], [.39, .67], [.20, .76], [.02, .84], [-.10, .88], [-.205, .82], [-.31, .70], [-.42, .55], [-.53, .41], [-.63, .29]];
    S.forEach(([u, h], i) => {
      const side = i % 2 ? 1 : -1, f = sAt(u), s = onSkin(f, .20), r = body.at(f), T = nrm([r[3], r[4], 0]), up = nrm([r[6] * .95 - T[0] * .22, r[7] * .95 - T[1] * .22, .16]), nm = nrm(cross(T, up)), m = new Mesh(), na = 40, nr = 9, w = h * mix(.50, .60, ss(.2, .8, h));
      const out = (a) => { const c = Math.cos(a), si = Math.sin(a), y = si > 0 ? si ** (.92) : si * .26, tipK = ss(.55, 1, y), x = c * w * (1 - .42 * tipK) * (y < 0 ? .72 : mix(.86, 1, ss(0, .35, y))) - .10 * h * y; return [x * (1 + .035 * noise(a * 5 + i * 9, 2, i) ), (y * .80 + .20 * tipK * y) * h + .10 * h]; };
      const row = []; for (const sd of [1, -1]) for (let k = 0; k <= nr; k++) for (let j = 0; j < na; j++) { const a = (j / na) * 6.283, q = out(a), g = k / nr, x = q[0] * g, y = mix(.30 * h, q[1], g), th = h * .034 * (1 - g ** 3) * mix(1.6, .8, ss(0, h, y)) + h * .0025, vein = h * .006 * (noise(Math.atan2(x, y + h * .35) * 13 + i * 5, y / h * 2.2, 3) - .5) * ss(1, .8, g); m.p.push(...[0, 1, 2].map((e) => s.p[e] + T[e] * x + up[e] * (y - .03 * h) + nm[e] * sd * (th + vein))); row.push([x, y, g]); }
      const O = (nr + 1) * na; for (const o of [0, O]) for (let k = 0; k < nr; k++) for (let j = 0; j < na; j++) { const q = o + k * na + j, z = o + k * na + ((j + 1) % na); o ? m.i.push(q, z, q + na, z, z + na, q + na) : m.i.push(q, q + na, z, z, q + na, z + na); } for (let j = 0; j < na; j++) { const q = nr * na + j, z = nr * na + ((j + 1) % na); m.i.push(q, O + q, z, z, O + q, O + z); }
      m.normals(); { const q = 3 * na * 3; if (m.n[q] * nm[0] + m.n[q + 1] * nm[1] + m.n[q + 2] * nm[2] < 0) { for (let k = 0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]]; m.normals(); } }
      m.c = []; row.forEach(([x, y, g], v) => { const n = noise(Math.atan2(x, y + h * .35) * 15 + i * 5, y / h * 3, 7), n2 = noise(x / h * 14, y / h * 14, i), t = ss(.05, .9, y / h); let c = c3(P.side, P.hot, ss(.08, .6, t)); c = c3(c, [.80, .50, .26], .55 * ss(.62, 1, g) * t); c = c3(c, P.mark, .62 * ss(.55, .30, n) * (1 - .5 * g)); m.c.push(...c.map((q) => clamp(q * (.78 + .34 * n2), 0, 1))); });
      const wt = W([s.p[0], s.p[1], .0001], 'x'); m.skin(() => wt); put('plates', 'plate', m, {flip: side < 0, anchor: s.p});
    });
    const f0 = sAt(-.80), f1 = sAt(-.885); for (const [f, L] of [[f0, .66], [f1, .60]]) { const r = body.at(f), b = [r[0], r[1] + r[12] * .3, r[14] * .3], d = nrm([-.62, .20, .80]), at = (t) => [b[0] + d[0] * L * t - .04 * t * t, b[1] + d[1] * L * t + .05 * t * t, b[2] + d[2] * L * t], q = L * .072; const m = horny(spindle([[...at(0), q, q, q], [...at(.12), q * 1.2, q * 1.2, q * 1.2], [...at(.3), q * .98, q * .98, q * .98], [...at(.6), q * .62, q * .62, q * .62], [...at(.88), q * .24, q * .24, q * .24], [...at(1), q * .03, q * .03, q * .03]], 24, 14), at(0), at(1), [.60, .52, .38], [.20, .16, .12], 5), w = W([b[0], b[1], .0001], 'x'); both('spikes', 'horn', m.skin(() => w), b); }
    const rnd = seeds(9), col = [c3(P.belly, P.side, .3), P.mark]; for (let i = 0; i < 70; i++) { const u = mix(1.05, 1.85, rnd()), th = 2.3 + rnd() * .75, s = U * (.013 + .009 * rnd()); two('head', 'scute', scute(sAt(u), th, s, s, s * .6, .2, col, null, 2, 8), th); }
  }
  if (id === 'brachio') { const rnd = seeds(3), col = [c3(P.back, P.belly, .3), P.mark]; for (let i = 0; i < 110; i++) { const f = mix(sAt(-.93), sAt(1.93), i / 109), s = U * mix(.018, .034, Math.sin(Math.PI * i / 109)); two('back', 'scute', scute(f, 0, s * 1.5, s * .7, s * 1.5, 1.4, col, null, 3, 10), 0); } void rnd; }
  if (id === 'ankylo') {
    const col = [c3(P.belly, [.60, .50, .36], .5), c3(P.mark, P.side, .35)], rnd = seeds(21);
    // 背上一排一排的骨甲：中間兩排最大，越往兩邊越小；最外側是尖的
    for (let i = 0; i < 15; i++) { const u = mix(-.30, .97, i / 14), f = sAt(u), s = U * mix(.080, .125, Math.sin(Math.PI * clamp((i + 1) / 16, 0, 1)));
      for (const [th, k, h] of [[.17, .86, .8], [.52, 1.0, .85], [.86, .9, .8], [1.15, .72, .9]]) two('armor', 'scute', scute(f + ((th > .5 && th < .9) ? 4 : 0), th, s * k * 1.05, s * k * .82, s * h * .62, 1, col, null, 5, 18), th);
      const pr = onSkin(f, 1.42), sp = nrm([-.35, .12, 1]); two('armor', 'scute', scute(f, 1.40, s * .95, s * .62, s * mix(.7, 1.65, Math.sin(Math.PI * clamp(i / 14, .05, .95))), .5, col, sp, 6, 18), 1.4); void pr; }
    for (let i = 0; i < 13; i++) { const u = mix(-.36, -.80, i / 12), f = sAt(u), s = U * mix(.075, .035, i / 12); for (const [th, k] of [[.4, 1], [1.45, 1.1]]) two('armor', 'scute', scute(f, th, s * k, s * .75, s * .9 * k, 1.1, col, th > 1 ? nrm([-.5, 0, 1]) : null, 4, 14), th); }
    for (const [u, n] of [[1.18, 5], [1.62, 4]]) for (let q = 0; q < n; q++) { const th = .16 + q * .34; two('armor', 'scute', scute(sAt(u), th, U * .105, U * .085, U * .085, 1.2, col, q === n - 1 ? nrm([-.2, 0, 1]) : null, 5, 18), th); } // 脖子的兩圈
    for (let i = 0; i < 240; i++) { const u = mix(-.45, 1.9, rnd()), th = .05 + rnd() * 1.5, s = U * (.012 + .012 * rnd()); two('armor', 'scute', scute(sAt(u), th, s, s, s * .6, .3, col, null, 2, 7), th); }
    const horn = (pts) => both('armor', 'horn', rigid(horny(spindle(pts, 16, 14), pts[0].slice(0, 3), pts[pts.length - 1].slice(0, 3), [.58, .49, .36], [.34, .27, .19]), B.head), pts[0].slice(0, 3));
    // 頭後面兩對三角形的角：貼著頭的後角往外往後長
    const hw = K.headL * K.um(1, 1)[1], hp = (u, y, z, a, b, c) => [...hAt(...K.um(u, y)), z * hw * K.wide, a * hw, b * hw, c * hw];
    horn([hp(.20, .24, .36, .13, .10, .085), hp(.13, .275, .43, .115, .085, .075), hp(.06, .305, .50, .062, .05, .045), hp(.01, .325, .545, .006, .006, .006)]);
    horn([hp(.24, .03, .39, .12, .095, .07), hp(.19, -.01, .46, .10, .08, .06), hp(.13, -.06, .52, .052, .045, .038), hp(.09, -.09, .55, .006, .006, .006)]);
    { const rn = seeds(77), pts = []; for (let i = 0; i < 46; i++) { const f = mix(body.f(K.headAt + 1.8), body.f(K.mouth + 1.62), rn()), th = rn() * 1.25; if (pts.some((q) => Math.hypot((q[0] - f) * 1.0, (q[1] - th) * 26) < 9)) continue; pts.push([f, th]); const s = K.headL * (.040 + .028 * rn()); const p = onSkin(f, th); if (Math.hypot(p.p[0] - eye[0], p.p[1] - eye[1], p.p[2] - eye[2]) < er * 3) continue; two('head', 'scute', scute(f, th, s, s, s * .34, .22, [c3(P.head, P.belly, .14), P.mark], null, 3, 9), th < .08 ? 0 : th); } }
    // 尾槌
    const e = body.at(8), cxx = e[0] - .05, cy = e[1], ell = (x, y, z, X, Y, Z, a, b, c) => (Math.hypot((x - X) / a, (y - Y) / b, (z - Z) / c) - 1) * Math.min(a, b, c);
    const m = nets((x, y, z) => { const az = Math.abs(z); let v = ell(x, y, az, cxx - .02, cy, .125, .245, .115, .135); v = smin(v, ell(x, y, az, cxx - .26, cy - .005, .05, .10, .09, .09), .05); v = smin(v, ell(x, y, az, cxx + .22, cy, 0, .28, .085, .085), .08); return v + .012 * (noise(x * 16, y * 16, z * 16) - .5) + .006 * noise(x * 46, y * 46, z * 46); }, [[cxx - .42, cy - .16, -.31], [cxx + .56, cy + .16, .31]], .017);
    m.paint((p) => { const n = fbm(p[0] * 9, p[1] * 9, p[2] * 9); return c3([.42, .33, .22], [.66, .55, .40], ss(.3, .7, n)); }); put('club', 'scute', rigid(m, B.tail + 7), {anchor: [cxx + .2, cy, 0]});
  }
  if (id === 'raptor') { // 手臂和尾巴的大羽毛、頭上短短的冠羽
    const feather = (part, p, d, nm, L, w, bone, tone, curl = .12) => { const m = new Mesh(), nu = 10, side = nrm(cross(d, nm)); for (let i = 0; i <= nu; i++) for (const e of [-1, 0, 1]) { const t = i / nu, ww = w * Math.sin(Math.PI * clamp(.10 + t * .82, 0, 1)) ** .45 * (t < .08 ? .35 : 1), q = add(add(add(p, d, L * t), nm, -curl * L * t * t + (e ? -.10 * w : 0)), side, e * ww); m.p.push(...q); m.n.push(...nrm(add(nm, side, e * .22))); m.u.push(e * .5 + .5, t); m.c.push(...tone(t)); } for (let i = 0; i < nu; i++) for (const e of [0, 1]) { const q = i * 3 + e; m.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } for (let v = 0; v < m.count; v++) m.w.push(...[bone]); return m; };
    const J = K.fore.j, bar = (a, b) => (t) => c3(a, b, ss(.42, .58, .5 + .5 * Math.sin(t * 15 - 1.5)) * .85 * ss(.15, .3, t));
    for (let i = 0; i < 15; i++) { const t = i / 14, p = t < .5 ? lerp3(J[1], J[2], t * 2) : lerp3(J[2], add(J[3], [.03, -.02, 0]), t * 2 - 1), d = nrm([mix(-1, -.62, t), mix(-.40, -.86, t), mix(.10, .26, t)]), n = nrm([.12, .10, 1]), L = mix(.115, .185, Math.sin(Math.PI * clamp(.12 + t * .72, 0, 1))), m = feather('feathers', add(p, [0, -.006, .006 + .0006 * i]), d, n, L, .0145, t < .5 ? [[B.uln, 1]] : [[B.han, 1]], bar(P.side, P.mark)); both('feathers', 'feather', m, p); }
    for (let i = 0; i < 16; i++) { const t = i / 15, p = t < .5 ? lerp3(J[1], J[2], t * 2) : lerp3(J[2], J[3], t * 2 - 1), d = nrm([mix(-1, -.7, t), mix(-.30, -.7, t), .14]), m = feather('feathers', add(p, [0, 0, .010 + .0004 * i]), d, nrm([.12, .16, 1]), .062, .0105, t < .5 ? [[B.uln, 1]] : [[B.han, 1]], (q) => c3(P.side, P.belly, .35 + .3 * q)); both('feathers', 'feather', m, p); }
    for (let i = 0; i < 20; i++) { const t = i / 19, f = mix(sAt(-.52), 6, t), r = body.at(f), a = 1.35, p = body.surf(f, a, .9), d = nrm([-1, .02, mix(.55, .16, t)]), m = feather('feathers', p, d, nrm([0, 1, -.12]), mix(.09, .19, ss(.1, .9, t)), .0135, W([p[0], p[1], .0001], 'x'), bar(P.side, P.mark), .03); both('feathers', 'feather', m, p); void r; }
    for (let i = 0; i < 64; i++) { const t = i / 63, f = mix(fHd + 30, fHd - 30, t), a = .03 + .50 * ((i * .618) % 1), s = onSkin(f, a), r = body.at(f), d = nrm(add([-r[3], -r[4], 0], s.n, .22 + .16 * noise(i * 2.3, 1, 1))), m = feather('feathers', add(s.p, s.n, -.003), d, s.n, .010 + .010 * Math.sin(Math.PI * t) * (.7 + .5 * noise(i * 1.7, 4, 2)), .00135, W(s.p, 'x'), (q) => c3(P.back, P.hot, .5 * q), .1); both('feathers', 'feather', m, s.p); }
  }

  // ---- 裡面 ----
  const R = {body, jaw, F: FI, W, B, LEN, spineW, mirror, hind, fore};
  const ins = inside(id, K, R);
  // 三角龍的頭盾和角也有骨頭
  if (id === 'trike') for (const g of feats.filter((g) => ['frill', 'horns'].includes(g.part))) { const m = new Mesh(); for (let k = 0; k < g.m.p.length; k += 3) { m.p.push(g.m.p[k] - g.m.n[k] * .014, g.m.p[k + 1] - g.m.n[k + 1] * .014, g.m.p[k + 2] - g.m.n[k + 2] * .014); const n = noise(g.m.p[k] * 9, g.m.p[k + 1] * 9, g.m.p[k + 2] * 9), q = .84 + .24 * n; m.c.push(.88 * q, .83 * q, .71 * q); } m.n = g.m.n.slice(); m.i = g.m.i.slice(); m.w = g.m.w; const s = ins.find((o) => o.part === 'skull'); s.m.add(m, {anchor: [0, 0, 0]}); }

  // ---- 檢查 ----
  let bad = 0; for (const m of [skin, ...feats.map((g) => g.m), ...ins.map((g) => g.m)]) for (const v of m.p) if (!Number.isFinite(v)) bad++;

  if (bad) throw new Error(`${id} 有 ${bad} 個無效頂點座標`);

  // ---- 寫檔：位置 16 位元、法線 8 位元、顏色 8 位元、骨頭 4＋4 ----
  const S = K.S, box = [1e9, -1e9]; for (let k = 0; k < skin.p.length; k += 3) (box[0] = Math.min(box[0], skin.p[k])), (box[1] = Math.max(box[1], skin.p[k])); const mx = (box[0] + box[1]) / 2;
  const T3 = (p) => [(p[0] - mx) * S, p[1] * S, p[2] * S];
  const bufs = []; let at = 0; const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4, o = at; bufs.push(b, Buffer.alloc(pad)); at += b.length + pad; return [o, ta.length]; };
  const enc = (m, extra = {}) => {
    const n = m.count, q = {n, ...extra}, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P = new Float64Array(n * 3);
    for (let k = 0; k < n; k++) { const t = T3([m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2]]); for (let c = 0; c < 3; c++) { P[k * 3 + c] = t[c]; lo[c] = Math.min(lo[c], t[c]); hi[c] = Math.max(hi[c], t[c]); } }
    q.lo = lo.map((v) => +v.toFixed(5)); q.sz = hi.map((v, c) => +Math.max(1e-5, v - q.lo[c] + 1e-5).toFixed(5));
    const planar16 = (f) => { const a = new Uint8Array(n * 6); for (let c = 0; c < 3; c++) { let last = 0; for (let k = 0; k < n; k++) { const v = f(k, c), d = (v - last) & 65535; last = v; a[c * n * 2 + k] = d & 255; a[c * n * 2 + n + k] = d >> 8; } } return a; };
    const planar8 = (f, w) => { const a = new Uint8Array(n * w); for (let c = 0; c < w; c++) { let last = 0; for (let k = 0; k < n; k++) { const v = f(k, c) & 255; a[c * n + k] = (v - last) & 255; last = v; } } return a; };
    q.p = push(planar16((k, c) => clamp(Math.round(((P[k * 3 + c] - q.lo[c]) / q.sz[c]) * 65535), 0, 65535)));
    q.nn = push(planar8((k, c) => Math.round(clamp(m.n[k * 3 + c], -1, 1) * 127), 3));
    q.c = push(planar8((k, c) => Math.round(clamp(m.c[k * 3 + c], 0, 1) * 255), 3));
    q.b = push(planar8((k, c) => m.w[k][c]?.[0] ?? 0, 4));
    // 四個整數加起來一定要剛好 255：少 1 的話，離原點 6 公尺的頭會偏掉 2 公分多，皮就破成一片一片
    const w8 = m.w.map((w) => { const o = [0, 1, 2, 3].map((c) => Math.round((w[c]?.[1] ?? 0) * 255)); o[o.indexOf(Math.max(...o))] += 255 - o.reduce((a, b) => a + b); return o; });
    q.w = push(planar8((k, c) => w8[k][c], 4));
    if (extra.anchor) { delete q.anchor; q.a = push(planar16((k, c) => { const t = T3([m.a[k * 3], m.a[k * 3 + 1], m.a[k * 3 + 2]])[c]; return Math.round(clamp((t - q.lo[c] + q.sz[c]) / (3 * q.sz[c]), 0, 1) * 65535); })); }
    if (m.u.length) q.u = push(planar8((k, c) => Math.round(clamp(m.u[k * 2 + c], 0, 1) * 255), 2));
    return q;
  };
  const encI = (i, n) => { const a = new Uint8Array(i.length * 4); let last = 0; i.forEach((v, k) => { const d = (v - last) | 0, z = (d << 1) ^ (d >> 31); last = v; for (let c = 0; c < 4; c++) a[c * i.length + k] = (z >>> (c * 8)) & 255; }); void n; return push(a); };
  const J3 = (p) => T3(p).map((v) => +v.toFixed(4)), joints = {};
  spine.forEach(([b, f]) => { const r = body.at(f); joints[b] = J3([r[0], r[1], 0]); });
  joints[B.jaw] = J3([K.hinge[0], K.hinge[1], 0]);
  K.hind.j.forEach((p, i) => { joints[B.fem + i] = J3(p); joints[B.fem + 4 + i] = J3([p[0], p[1], -p[2]]); });
  K.fore.j.forEach((p, i) => { joints[B.hum + i] = J3(p); joints[B.hum + 4 + i] = J3([p[0], p[1], -p[2]]); });
  const sk = sickle ? sickle.p : K.hind.j[3]; joints[34] = J3(sk); joints[35] = J3([sk[0], sk[1], -sk[2]]);
  const hs = [0, 0]; for (let k = 0; k < skin.p.length; k += 3) hs[0] = Math.max(hs[0], skin.p[k + 1]);
  let beak = [90, 0, 0]; // 角質喙的分界面（給皮膚的著色器）
  if (K.beak) { const pr = (K.pitch * Math.PI) / 180, c = Math.cos(pr), s = Math.sin(pr), n = [c - K.beak[1] * s, -(s + K.beak[1] * c)], l = Math.hypot(...n), o = K.at(0, 0); beak = [((K.beak[0] * K.headL + n[0] * o[0] + n[1] * o[1]) / l - (n[0] / l) * mx) * S, Math.atan2(n[1], n[0]), 1]; }
  const head = {id, S, mx, beak, joints, eye: J3(eye), eyeR: er * S, head: HL * S, trunk: LEN.trunk * S, u: U * S, height: hs[0] * S, box: [(box[0] - mx) * S, (box[1] - mx) * S], free: !!K.fore.free, hipY: body.at(fH)[1] * S,
    skin: {...enc(skin), parts: Object.fromEntries(Object.entries(idx).map(([k, v]) => [k, encI(v)]))},
    feats: feats.map((g) => ({part: g.part, mat: g.mat, ...enc(g.m, {anchor: true}), i: encI(g.m.i)})), ins: ins.map((g) => ({part: g.part, mat: g.mat, ...enc(g.m), i: encI(g.m.i)}))};
  const js = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - ((js.length + 4) % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(js.length + pad.length);
  const z = zlib.deflateSync(Buffer.concat([len, js, pad, ...bufs]), {level: 9});
  fs.mkdirSync(path.join(ROOT, 'dino/sk'), {recursive: true}); fs.writeFileSync(path.join(ROOT, `dino/sk/${id}.bin`), z);
  const tri = (g) => g.m.i.length / 3; console.log(id, `外皮 ${skin.count} 點`, '外面', feats.map((g) => `${g.part}/${g.mat} ${tri(g)}`).join(' '), '｜裡面', ins.map((g) => `${g.part} ${tri(g)}`).join(' '), `｜${(z.length / 1024).toFixed(0)} KB ${((Date.now() - t0) / 1000).toFixed(1)} 秒`, bad ? `壞點 ${bad}` : '');
}
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : ORDER) build(id);
