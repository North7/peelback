// 恐龍的模型：六種共用一副骨架和同一套外皮格子（所以可以一點一點變成另一種），角、骨板、羽毛這些各自長出來、縮回去。
// 形狀由 tools/dino_build.mjs 算好，存在 sk/<種類>.bin，點進哪一種才下載。
import * as THREE from 'three';
import {loadBins} from '../kit/load.js';
import {openBin} from './bin.js';
import {breathe, offload} from '../kit/work.js';
import {Rig, pose0} from './rig.js';
import {materials, fuzz, U, warmTextures} from './skin.js';
import {warmLeaves} from './scene.js';
import {limbMuscles, prepareTissue, tissueAttributes} from './tissue.js';
import {KINDS, ORDER} from './kinds.js';
import TREX from './sk/trex.bin';
import TRIKE from './sk/trike.bin';
import STEGO from './sk/stego.bin';
import BRACHIO from './sk/brachio.bin';
import RAPTOR from './sk/raptor.bin';
import ANKYLO from './sk/ankylo.bin';

const BIN = {trex: TREX, trike: TRIKE, stego: STEGO, brachio: BRACHIO, raptor: RAPTOR, ankylo: ANKYLO};
const ready = {}, busy = {};
/** 拆開一種恐龍的檔案；同一種只做一次 */
async function get(id, onp) {
  if (ready[id]) return onp?.(1), ready[id];
  const [raw] = await loadBins([BIN[id]], onp);
  // 拆檔在背後做，整理的部分切成小段：下載別種的時候，眼前這隻照樣動
  return (ready[id] ||= await (busy[id] ||= offload(openBin, raw).then(prepare).finally(() => delete busy[id])));
}
/** 換種類用：連肌肉怎麼動也先算好，按下去就能開始變 */
async function load(id, onp) {
  const B = await get(id, onp);
  await breathe();
  B.tissue ||= prepareTissue(B);
  return B;
}
export const preload = (onp) => Promise.all([get(ORDER[0], onp), warmTextures(), warmLeaves()]);

const SKIN = ['tail', 'back', 'belly', 'head', 'legs', 'arms'];
// 每一塊：[零件, 材質, 左右分開]。沒有的那幾種就是空的
const SLOTS = [
  ...SKIN.map((p) => [p, 'skin']), ['eyes', 'eye'], ['eyes', 'scute'], ['mouth', 'flesh'], ['teeth', 'tooth'], ['legs', 'horn'], ['arms', 'horn'], ['back', 'scute'], ['tail', 'scute'], ['head', 'scute'], ['horns', 'horn'], ['frill', 'plate'], ['frill', 'horn'], ['plates', 'plate'], ['spikes', 'horn'], ['feathers', 'feather'], ['sickle', 'horn'], ['armor', 'scute'], ['armor', 'horn'], ['club', 'scute'],
  ...['backMuscle', 'tailMuscle', 'neckMuscle', 'bellyMuscle', 'thighMuscle', 'calfMuscle', 'armMuscle', 'jawMuscle'].map((p) => [p, 'muscle']),
  ...['skull', 'jaw', 'neckBones', 'spine', 'tailBones', 'ribs', 'gastralia', 'shoulder', 'armBones', 'hips', 'legBones'].map((p) => [p, 'bone']),
  ...['brain', 'windpipe', 'gullet', 'lungs', 'airSacs', 'heart', 'liver', 'stomach', 'gut'].map((p) => [p, 'organ']),
];
const SPLIT = new Set(['belly', 'legs', 'arms', 'thighMuscle', 'calfMuscle', 'armMuscle', 'bellyMuscle', 'ribs', 'legBones', 'armBones', 'shoulder', 'lungs', 'airSacs', 'plates']);
// 拆開時往哪裡移（單位：場景）；分左右的 z 會自己加正負號
const VEC = {
  tail: [-1.5, 0.35, 0], back: [0, 2.0, 0], belly: [0, 0.1, 2.3], head: [1.5, 0.75, 0], legs: [-0.2, 0, 2.7], arms: [0.5, 0, 2.6], eyes: [1.75, 1.0, 0], mouth: [1.5, 0.5, 0], horns: [2.0, 1.5, 0], frill: [0.9, 1.6, 0], plates: [0, 2.9, 0.5], spikes: [-2.1, 0.7, 0], feathers: [0.2, 1.6, 0], sickle: [0.7, 0.9, 0], armor: [0, 2.7, 0], club: [-2.1, 0.5, 0],
  backMuscle: [0, 1.45, 0], tailMuscle: [-1.2, 0.2, 0], neckMuscle: [0.7, 1.0, 0], bellyMuscle: [0, 0, 1.75], thighMuscle: [-0.2, 0, 2.0], calfMuscle: [-0.4, 0, 2.0], armMuscle: [0.4, 0, 1.9], jawMuscle: [1.2, 0.95, 0],
  skull: [1.2, 0.6, 0], jaw: [1.2, 0.15, 0], teeth: [1.2, 0.6, 0], neckBones: [0.6, 0.6, 0], spine: [0, 1.0, 0], tailBones: [-1.1, 0.15, 0], ribs: [0, 0.1, 1.2], gastralia: [0, -0.5, 0], shoulder: [0.2, 0.3, 1.8], armBones: [0.4, 0, 1.6], hips: [-0.3, 0.55, 0], legBones: [-0.2, 0, 1.5],
  brain: [1.0, 1.1, 0], windpipe: [0.6, 0.55, 0], gullet: [0.6, 0.15, 0], lungs: [0.15, 0.65, 0.75], airSacs: [-0.1, 0.5, 1.15], heart: [0.7, -0.15, 0], liver: [0.25, -0.75, 0], stomach: [-0.1, 0.05, -0.9], gut: [-0.75, -0.55, 0],
};

const pad = (a, n, w, k, T) => { const o = new T(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[i * 4 + c] = a[i * w + c]; void k; return o; };
function attrs(m) { // 一份頂點資料
  const A = {position: new THREE.BufferAttribute(m.p, 3), normal: new THREE.BufferAttribute(pad(m.nn, m.n, 3, 0, Int8Array), 4, true), aCol: new THREE.BufferAttribute(pad(m.c, m.n, 3, 0, Uint8Array), 4, true), skinIndex: new THREE.BufferAttribute(m.b, 4), skinWeight: new THREE.BufferAttribute(m.w, 4, true)};
  if (m.u) A.aUv = new THREE.BufferAttribute(m.u, 2, true);
  return A;
}
function geoOf(A, index) {
  const g = new THREE.BufferGeometry();
  for (const k in A) g.setAttribute(k, A[k]);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const P = A.position.array, b = (g.boundingBox = new THREE.Box3()), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let k = 0; k < index.length; k++) for (let c = 0, o = index[k] * 3; c < 3; c++) { const v = P[o + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  if (index.length) (b.min.fromArray(lo), b.max.fromArray(hi));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
  return g;
}
const EMPTY = () => geoOf({position: new THREE.BufferAttribute(new Float32Array(3), 3), normal: new THREE.BufferAttribute(new Int8Array(4), 4, true), aCol: new THREE.BufferAttribute(new Uint8Array(4), 4, true), aUv: new THREE.BufferAttribute(new Uint8Array(2), 2, true), skinIndex: new THREE.BufferAttribute(new Uint8Array(4), 4), skinWeight: new THREE.BufferAttribute(new Uint8Array([255, 0, 0, 0]), 4, true)}, new Uint32Array(0));
/** 把三角形分成左右兩份 */
const halves = (i, P) => { const R = [], L = []; for (let k = 0; k < i.length; k += 3) (P[i[k] * 3 + 2] + P[i[k + 1] * 3 + 2] + P[i[k + 2] * 3 + 2] >= 0 ? R : L).push(i[k], i[k + 1], i[k + 2]); return [new Uint32Array(R), new Uint32Array(L)]; };
/** 粗一點的三角形（點選、遠遠看的時候用）：同一小格裡的點併成一個 */
function coarse(P, index, h) {
  const map = new Map(), rep = new Map(), out = [], of = (v) => {
    if (rep.has(v)) return rep.get(v);
    const k = ((Math.round(P[v * 3] / h) + 5000) * 10000 + Math.round(P[v * 3 + 1] / h) + 5000) * 10000 + Math.round(P[v * 3 + 2] / h) + 5000;
    if (!map.has(k)) map.set(k, v);
    rep.set(v, map.get(k));
    return map.get(k);
  };
  for (let k = 0; k < index.length; k += 3) { const a = of(index[k]), b = of(index[k + 1]), c = of(index[k + 2]); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return new Uint32Array(out);
}
async function prepare(d) {
  const B = {id: d.id, d, geo: {}, A: {skin: attrs(d.skin)}, src: {}};
  tissueAttributes(B.A.skin);
  // 背上的骨片：長在尾巴上的歸尾巴，拆開的時候才會一起走
  const bk = d.feats.find((m) => m.part === 'back' && m.mat === 'scute');
  if (bk) {
    const a = [], t = [];
    for (let k = 0; k < bk.i.length; k += 3) (bk.b[bk.i[k] * 4] >= 10 && bk.b[bk.i[k] * 4] < 18 ? t : a).push(bk.i[k], bk.i[k + 1], bk.i[k + 2]);
    bk.i = new Uint32Array(a);
    d.feats.push({...bk, part: 'tail', i: new Uint32Array(t)});
  }
  for (const m of [...d.feats, ...d.ins]) { await breathe(); B.A[m.part + '/' + m.mat] = attrs(m); B.src[m.part + '/' + m.mat] = m; }
  for (const name of limbMuscles) {
    const mesh = B.A[name + '/muscle'];
    if (mesh) tissueAttributes(mesh);
    await breathe();
  }
  for (const [part, mat] of SLOTS) {
    const key = part + '/' + mat, A = mat === 'skin' ? B.A.skin : B.A[key], i = mat === 'skin' ? d.skin.parts[part] : B.src[key]?.i;
    if (!A) continue;
    await breathe();
    let list = [i];
    if (SPLIT.has(part)) list = part === 'lungs' || part === 'airSacs' ? lumps(i, A.position.array) : halves(i, A.position.array);
    if (part === 'teeth') { const u = [], l = []; for (let k = 0; k < i.length; k += 3) (B.src[key].b[i[k] * 4] === 9 ? l : u).push(i[k], i[k + 1], i[k + 2]); list = [new Uint32Array(u), new Uint32Array(l)]; }
    B.geo[key] = list.map((x) => geoOf(A, x));
  }
  const J = (B.J = Array.from({length: 36}, (_, i) => d.joints[i] || [0, 0, 0]));
  B.H = J[18][1]; // 屁股高
  if (d.id === 'raptor') B.fuzz = fluff(d, B.A.skin);
  return B;
}
/** 整塊整塊分左右：肺靠到中線的時候，照位置切會切掉一塊 */
function lumps(ix, P) {
  const n = P.length / 3, up = Int32Array.from({length: n}, (_, i) => i), z = new Float64Array(n), out = [[], []];
  const root = (v) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; };
  for (let k = 0; k < ix.length; k += 3) (up[root(ix[k])] = root(ix[k + 1])), (up[root(ix[k + 1])] = root(ix[k + 2]));
  for (let k = 0; k < ix.length; k++) z[root(ix[k])] += P[ix[k] * 3 + 2];
  for (let k = 0; k < ix.length; k += 3) out[z[root(ix[k])] >= 0 ? 0 : 1].push(ix[k], ix[k + 1], ix[k + 2]);
  return out.map((x) => new Uint32Array(x));
}
/** 伶盜龍哪裡有絨毛、多長：身體最長，臉、小腿、手腳沒有 */
function fluff(d, A) {
  const n = d.skin.n, L = new Uint8Array(n), {b, w, p} = d.skin, by = new Float32Array(36), u = d.u, ex = d.eye[0];
  for (let i = 0; i <= 9; i++) by[i] = 1;
  for (let i = 10; i < 18; i++) by[i] = 0.8 - 0.05 * (i - 10);
  by[9] = 0; by[8] = 0.22;
  for (const s of [0, 4]) (by[18 + s] = 0.95), (by[19 + s] = 0.42), (by[26 + s] = 0.7), (by[27 + s] = 0.4);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += by[b[i * 4 + k]] * w[i * 4 + k] / 255;
    const x = p[i * 3], face = 1 - THREE.MathUtils.smoothstep(x, ex - d.head * 0.22, ex + d.head * 0.09), eyeD = Math.hypot(x - ex, p[i * 3 + 1] - d.eye[1], Math.abs(p[i * 3 + 2]) - d.eye[2]);
    v *= Math.max(face, 0) * THREE.MathUtils.smoothstep(eyeD, d.eyeR * 1.6, d.eyeR * 4.6);
    L[i] = Math.min(255, v * 255);
  }
  void u;
  const lens = new Float32Array(n);
  for (let i = 0; i < n; i++) lens[i] = (L[i] / 255) * 0.135;
  const all = [];
  for (const k of ['tail', 'back', 'belly', 'head', 'legs', 'arms']) { const i = d.skin.parts[k]; for (let q = 0; q < i.length; q += 3) if (L[i[q]] > 6 || L[i[q + 1]] > 6 || L[i[q + 2]] > 6) all.push(i[q], i[q + 1], i[q + 2]); }
  return {...A, aLen: new THREE.BufferAttribute(lens, 1), index: new THREE.BufferAttribute(new Uint32Array(all), 1)};
}

const I4 = new THREE.Matrix4(), ray = new THREE.Ray(), inv = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), hitP = new THREE.Vector3();
/** 一塊跟著骨架動的網格 */
function skinned(geo, mat, rig) {
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bindMode = 'detached';
  m.bind(rig.skeleton, I4);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  // 有的種類沒有這個零件：給一個空盒子，不然量大小會壞掉
  Object.defineProperty(m, 'boundingBox', {get: () => (m.geometry.boundingBox ||= new THREE.Box3()), set() {}, configurable: true});
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  // 點選：用粗一點的三角形，位置照現在的姿勢算
  m.raycast = (rc, hits) => {
    const g = m.geometry, P = g.attributes.position.array;
    if (!g.index.count) return;
    const c = (g.userData.lo ||= coarse(P, g.index.array, 0.13)), sI = g.attributes.skinIndex.array, sW = g.attributes.skinWeight.array;
    let W = g.userData.w;
    if (g.userData.wf !== rig.frame || g.userData.wr !== rig) {
      W = g.userData.w ||= new Float32Array(P.length);
      g.userData.wf = rig.frame; g.userData.wr = rig;
      const done = (g.userData.list ||= [...new Set(c)]);
      for (const i of done) { let x = 0, y = 0, z = 0; const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = sW[i * 4 + k] / 255; if (!w) continue; const e = rig.M[sI[i * 4 + k]].elements; x += w * (e[0] * px + e[4] * py + e[8] * pz + e[12]); y += w * (e[1] * px + e[5] * py + e[9] * pz + e[13]); z += w * (e[2] * px + e[6] * py + e[10] * pz + e[14]); } W[i * 3] = x; W[i * 3 + 1] = y; W[i * 3 + 2] = z; }
    }
    ray.copy(rc.ray).applyMatrix4(inv.copy(m.matrixWorld).invert());
    let best = null, bd = 1e9;
    for (let k = 0; k < c.length; k += 3) {
      v.forEach((q, n) => q.fromArray(W, c[k + n] * 3));
      if (ray.intersectTriangle(v[0], v[1], v[2], false, hitP)) { const d = ray.origin.distanceToSquared(hitP); if (d < bd) (bd = d), (best = hitP.clone()); }
    }
    if (!best) return;
    best.applyMatrix4(m.matrixWorld);
    const d = rc.ray.origin.distanceTo(best);
    if (d >= rc.near && d <= rc.far) hits.push({distance: d, point: best, object: m});
  };
  return m;
}

/** 寶寶：同一份形狀，換一副比例不同的骨架（頭大、腿粗、尾巴短），角和骨板還很小 */
const GROW = {horns: 0.30, frill: 0.72, plates: 0.42, spikes: 0.30, armor: 0.85, club: 0.42, sickle: 0.8, feathers: 0.45, teeth: 0.5};
function babyGeo(B) {
  if (B.baby) return B.baby;
  const by = {}, all = [];
  for (const k of SKIN) all.push(B.d.skin.parts[k]);
  const join = (l) => { const o = new Uint32Array(l.reduce((s, a) => s + a.length, 0)); let n = 0; for (const a of l) o.set(a, n), (n += a.length); return o; };
  by.skin = geoOf(B.A.skin, join(all));
  for (const m of B.d.feats) {
    const g = GROW[m.part] ?? (m.part === 'eyes' ? 1.05 : 1), p = new Float32Array(m.p.length);
    for (let i = 0; i < p.length; i++) p[i] = m.a[i] + (m.p[i] - m.a[i]) * g;
    (by[m.mat] ||= []).push({...m, p});
  }
  for (const k in by) {
    if (k === 'skin') continue;
    const l = by[k], n = l.reduce((s, m) => s + m.n, 0), o = {n, p: new Float32Array(n * 3), nn: new Int8Array(n * 3), c: new Uint8Array(n * 3), b: new Uint8Array(n * 4), w: new Uint8Array(n * 4)};
    if (k === 'feather') o.u = new Uint8Array(n * 2);
    let at = 0; const idx = [];
    for (const m of l) { o.p.set(m.p, at * 3); o.nn.set(m.nn, at * 3); o.c.set(m.c, at * 3); o.b.set(m.b, at * 4); o.w.set(m.w, at * 4); if (o.u && m.u) o.u.set(m.u, at * 2); idx.push(m.i.map((x) => x + at)); at += m.n; }
    by[k] = geoOf(attrs(o), join(idx));
  }
  return (B.baby = by);
}
function babyRig(B) {
  const r = new Rig(), S = r.S, big = B.id === 'brachio';
  S[8] = S[9] = big ? 2.3 : B.id === 'trike' ? 1.12 : B.id === 'raptor' ? 1.5 : 1.42;
  for (let i = 3; i < 8; i++) S[i] = big ? 0.80 : 0.95;
  for (let i = 10; i < 18; i++) S[i] = 0.80;
  for (let i = 18; i < 34; i++) S[i] = big ? 0.98 : 1.06;
  S[34] = S[35] = 1;
  S[0] = S[1] = S[2] = 0.94;
  r.set(B.J, B.d.free);
  if (!B.d.free) { // 前腿剛好從肩膀搆到地
    const k = Math.max(S[26], r.pos[26].y / r.J[26].y);
    for (let i = 26; i < 34; i++) S[i] = k;
    r.set(B.J, B.d.free);
  }
  return r;
}

export function buildDino() {
  const B0 = ready[ORDER[0]], root = new THREE.Group(), rig = new Rig(), mat = materials(), parts = {}, pieces = [], slots = [];
  rig.set(B0.J, B0.d.free);
  let cur = B0;
  const part = (id) => (parts[id] ||= {id, meshes: [], pieces: [], mats: []});
  const hold = {};
  const piece = (id, side) => { // side：0 不分、1 右、-1 左、2 下排牙齒
    const k = id + side;
    if (hold[k]) return hold[k];
    const obj = new THREE.Group(), [x, y, z] = VEC[id];
    root.add(obj);
    const p = {obj, id, vec: new THREE.Vector3(x, side === 2 ? VEC.jaw[1] : y, side === 1 ? z : side === -1 ? -z : z), order: pieces.length, x: 0, v: 0, target: 0, wait: 0};
    part(id).pieces.push(p);
    pieces.push(p);
    return (hold[k] = p);
  };
  for (const [id, mt] of SLOTS) {
    const key = id + '/' + mt, sides = SPLIT.has(id) ? [1, -1] : id === 'teeth' ? [0, 2] : [0];
    const s = {key, id, mt, meshes: sides.map((sd, i) => {
      const m = skinned(cur.geo[key]?.[i] || EMPTY(), mat[mt], rig);
      m.userData.part = id;
      m.userData.frontAO = mt === 'skin';
      piece(id, sd).obj.add(m);
      part(id).meshes.push(m);
      return m;
    })};
    slots.push(s);
  }
  // 絨毛（伶盜龍）
  const NF = 14, fuzzM = fuzz(NF), fuzzy = new THREE.SkinnedMesh(EMPTY(), fuzzM);
  fuzzy.bindMode = 'detached';
  fuzzy.bind(rig.skeleton, I4);
  fuzzy.frustumCulled = false;
  fuzzy.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40); // 不給的話，第一次出現時會一點一點去量，卡一下
  fuzzy.receiveShadow = true;
  fuzzy.raycast = () => {};
  fuzzy.userData.noAO = true;
  fuzzy.renderOrder = 1;
  fuzzy.visible = false;
  root.add(fuzzy);
  const fuzzGeo = (B) => (B.fuzzG ||= (() => {
    const g = new THREE.InstancedBufferGeometry();
    for (const k in B.fuzz) k === 'index' ? g.setIndex(B.fuzz.index) : g.setAttribute(k, B.fuzz[k]);
    g.instanceCount = NF;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
    return g;
  })());

  // ---- 寶寶 ----
  const baby = {group: new THREE.Group(), body: new THREE.Group(), rig: babyRig(B0), meshes: {}, nest: new THREE.Group()};
  baby.group.add(baby.nest, baby.body);
  root.add(baby.group);
  const bp = {obj: baby.group, id: 'baby', vec: new THREE.Vector3(), order: 0, x: 0, v: 0, target: 0, wait: 0};
  part('baby').pieces.push(bp);
  pieces.push(bp);
  const babyMesh = (k, i) => {
    const m = skinned(EMPTY(), k === 'fuzz' ? fuzz(NF) : mat[k], baby.rig);
    m.userData.part = 'baby';
    m.userData.slot = k;
    m.userData.frontAO = k === 'skin';
    if (k === 'fuzz') (m.raycast = () => {}), (m.userData.noAO = true), Object.defineProperty(m, 'castShadow', {get: () => false, set() {}});
    baby.body.add(m);
    parts.baby.meshes.push(m);
    baby.meshes[k] = m;
    void i;
  };
  for (const k of ['skin', 'eye', 'flesh', 'tooth', 'horn', 'scute', 'plate', 'feather', 'fuzz']) babyMesh(k);
  const setBaby = (B) => {
    if (baby.of === B.id) return;
    baby.of = B.id;
    const g = babyGeo(B), r = babyRig(B);
    baby.rig.S.set(r.S);
    baby.rig.set(B.J, B.d.free);
    for (const k in baby.meshes) baby.meshes[k].geometry = k === 'fuzz' ? (B.fuzz ? fuzzGeo(B) : EMPTY()) : g[k] || EMPTY();
    baby.meshes.fuzz.visible = !!B.fuzz;
    baby.k = (KINDS[B.id].baby * B.d.S) / ((B.d.box[1] - B.d.box[0]) * 0.92);
    baby.body.scale.setScalar(baby.k);
  };

  // ---- 換種類 ----
  const faceOf = (id) => { const d = ready[id]?.d; return d ? new THREE.Vector3(d.eye[0] - d.head * 0.62, d.eye[0] - d.head * 0.02, (KINDS[id].skin.tile / d.head) * 8.8) : new THREE.Vector3(90, 91, 2); }; // 臉從哪裡開始（鱗片變小）
  const look = (id) => {
    const K = KINDS[id].skin;
    return {tile: K.tile, mix: K.fold, bump: K.bump, big: K.big, iris: new THREE.Color(K.iris), lid: new THREE.Color(K.lid), face: faceOf(id), beak: new THREE.Vector3(...(ready[id]?.d.beak || [90, 0, 0]))};
  };
  const setLook = (a, b, e) => {
    U.uTile.value = THREE.MathUtils.lerp(a.tile, b.tile, e); U.uMix.value = THREE.MathUtils.lerp(a.mix, b.mix, e); U.uBump.value = THREE.MathUtils.lerp(a.bump, b.bump, e); U.uBig.value = THREE.MathUtils.lerp(a.big, b.big, e);
    U.uIris.value.lerpColors(a.iris, b.iris, e); U.uLid.value.lerpColors(a.lid, b.lid, e); U.uFace.value.lerpVectors(a.face, b.face, e); U.uBeak.value.lerpVectors(a.beak, b.beak, e);
  };
  setLook(look(cur.id), look(cur.id), 1);
  const recentre = () => { for (const p of pieces) if (p.off && p.id !== 'baby') { const b = new THREE.Box3(); for (const c of p.obj.children) if (c.geometry.boundingBox && !c.geometry.boundingBox.isEmpty()) b.union(c.geometry.boundingBox); b.isEmpty() ? p.off.set(0, 0, 0) : b.getCenter(p.off); } };
  const show = (B) => { for (const s of slots) s.meshes.forEach((m, i) => (m.geometry = B.geo[s.key]?.[i] || EMPTY())); };
  let mo = null;
  rig.flex = (legs, r) => {
    if (mo) return;
    cur.tissue ||= prepareTissue(cur);
    cur.tissue(legs, r);
  };
  const morphStart = (B) => {
    // 變身到一半會改骨頭編號和權重，不能寫回舊種類的快取。
    const from = cur.A.skin, to = B.A.skin;
    const A = cur, n = A.d.skin.n, W = attrs({n, p: from.position.array.slice(), nn: A.d.skin.nn, c: A.d.skin.c, b: A.d.skin.b.slice(), w: A.d.skin.w.slice()});
    W.aRest = W.position;
    W.aBindN = W.normal;
    W.aStrain = A.A.skin.aStrain;
    B.tissue ||= prepareTissue(B);
    B.tissue(pose0().legs, rig);
    mo = {A, B, W, from, to, half: false, la: look(A.id), lb: look(B.id), feats: []};
    for (const s of slots) if (s.mt === 'skin') s.meshes.forEach((m, i) => (m.geometry = geoOf(W, A.geo[s.key][i].index.array)));
    // 角、牙、骨板…：舊的縮回去、新的再長出來（各自複製一份位置來動）
    for (const s of slots) if (!['skin', 'bone', 'muscle', 'organ'].includes(s.mt)) for (const [X, dir] of [[A, -1], [B, 1]]) {
      const src = X.src[s.key];
      if (!src) continue;
      const at = {...X.A[s.key], position: new THREE.BufferAttribute(src.p.slice(), 3)};
      mo.feats.push({s, dir, src, at, geo: X.geo[s.key].map((g) => geoOf(at, g.index.array))});
    }
    for (const f of mo.feats) if (f.dir < 0) f.s.meshes.forEach((m, i) => (m.geometry = f.geo[i]));
    cur = B;
    fuzzy.visible = false;
  };
  const morphStep = (e) => {
    const {A, B, W, from, to} = mo, a = A.d.skin, b = B.d.skin, P = W.position.array, N = W.normal.array, C = W.aCol.array, n = a.n, E = Math.round(e * 256), F = 256 - E;
    const src = from.position.array, dst = to.position.array;
    for (let k = 0, m = n * 3; k < m; k++) P[k] = src[k] + (dst[k] - src[k]) * e;
    for (let k = 0, i = 0, o = 0; k < n; k++, i += 3, o += 4) for (let c = 0; c < 3; c++) (N[o + c] = (from.normal.array[o + c] * F + to.normal.array[o + c] * E) >> 8), (C[o + c] = (a.c[i + c] * F + b.c[i + c] * E) >> 8);
    W.position.needsUpdate = W.normal.needsUpdate = W.aCol.needsUpdate = true;
    setLook(mo.la, mo.lb, e);
    for (const f of mo.feats) {
      const g = f.dir < 0 ? 1 - THREE.MathUtils.smoothstep(e, 0, 0.34) : THREE.MathUtils.smoothstep(e, 0.62, 1), {p, a: q} = f.src, O = f.at.position.array;
      if (f.g === g) continue;
      f.g = g;
      for (let k = 0; k < O.length; k++) O[k] = q[k] + (p[k] - q[k]) * g;
      f.at.position.needsUpdate = true;
    }
    if (e >= 0.5 && !mo.half) half();
  };
  // 換到一半（這時站得直直的，骨頭怎麼分都一樣）：骨架、骨頭、內臟換成新的
  const half = () => {
    const {B, W} = mo;
    mo.half = true;
    rig.set(B.J, B.d.free);
    W.skinIndex.array.set(B.d.skin.b); W.skinWeight.array.set(B.d.skin.w);
    W.skinIndex.needsUpdate = W.skinWeight.needsUpdate = true;
    for (const s of slots) if (['bone', 'muscle', 'organ'].includes(s.mt)) s.meshes.forEach((m, i) => (m.geometry = B.geo[s.key]?.[i] || EMPTY()));
    for (const s of slots) if (!['skin', 'bone', 'muscle', 'organ'].includes(s.mt)) { const f = mo.feats.find((x) => x.s === s && x.dir > 0); s.meshes.forEach((m, i) => (m.geometry = f ? f.geo[i] : EMPTY())); }
    recentre();
  };
  const morphEnd = () => {
    if (!mo) return;
    if (!mo.half) half();
    setLook(mo.la, mo.lb, 1);
    const old = mo;
    show(mo.B);
    for (const f of old.feats) f.at.position = null;
    mo = null;
    fuzzy.geometry = cur.fuzz ? fuzzGeo(cur) : EMPTY();
  };

  // ---- 比大小用的：一整隻，三角形少一點，自己有一副骨架 ----
  const buildSmall = async (id) => {
    const B = await get(id), g = new THREE.Group(), r = new Rig(), by = {}, K = look(id), own = {};
    r.set(B.J, B.d.free);
    const join = (l) => { let n = 0; const o = new Uint32Array(l.reduce((s, a) => s + a.length, 0)); for (const a of l) o.set(a, n), (n += a.length); return o; };
    if (!B.small) {
      B.small = [[ 'skin', geoOf(B.A.skin, coarse(B.A.skin.position.array, join(SKIN.map((k) => B.d.skin.parts[k])), 0.045))]];
      for (const m of B.d.feats) B.small.push([m.mat, geoOf(B.A[m.part + '/' + m.mat], m.mat === 'eye' ? m.i : coarse(m.p, m.i, 0.03))]);
    }
    // 每一種的鱗片大小不同：材質各自一份數值
    const mats = (mt) => (own[mt] ||= (() => {
      const src = mat[mt], c = src.clone();
      c.onBeforeCompile = (sh, x) => { src.onBeforeCompile(sh, x); for (const [k, val] of [['uTile', K.tile], ['uMix', K.mix], ['uBump', K.bump], ['uBig', K.big], ['uIris', K.iris], ['uLid', K.lid], ['uFace', K.face], ['uBeak', K.beak]]) if (sh.uniforms[k]) sh.uniforms[k] = {value: val}; };
      c.customProgramCacheKey = src.customProgramCacheKey;
      return c;
    })());
    for (const [mt, geo] of B.small) { const m = skinned(geo, mats(mt), r); m.userData.species = id; g.add(m); void by; }
    g.userData.rig = r;
    g.userData.B = B;
    return g;
  };

  const api = {
    root, parts, pieces, rig, baby, slots, fuzzy, NF, hold, U,
    load, buildSmall, setBaby, morphStart, morphStep, morphEnd, recentre,
    get kind() { return cur.id; },
    get B() { return cur; },
    get morphing() { return !!mo; },
    pose: pose0,
  };
  return api;
}
