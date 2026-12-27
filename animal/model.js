// 四種動物的模型：共用一副骨架的編號，外皮各有各的格子；換種類時用格子比較細的那一隻，照對應表一點一點變成另一隻。
// 形狀由 tools/animal_build.mjs 算好，存在 sk/<種類>.bin，點進哪一種才下載；變身用的 sk/<多>-<少>.bin 也是換的時候才下載。
import * as THREE from 'three';
import {loadBins} from '../kit/load.js';
import {openBin} from './bin.js';
import {Rig, pose0} from './rig.js';
import {materials, furMaterial, furWeights, furGeo, U, phone} from './skin.js';
import {KINDS, ORDER} from './kinds.js';
import BEAR from './sk/bear.bin';
import CAPY from './sk/capy.bin';
import ELEPH from './sk/eleph.bin';
import CHIMP from './sk/chimp.bin';
import EC from './sk/eleph-chimp.bin';
import EB from './sk/eleph-bear.bin';
import EP from './sk/eleph-capy.bin';
import CB from './sk/chimp-bear.bin';
import CP from './sk/chimp-capy.bin';
import BP from './sk/bear-capy.bin';

const BIN = {bear: BEAR, capy: CAPY, eleph: ELEPH, chimp: CHIMP}, PAIR = {'eleph-chimp': EC, 'eleph-bear': EB, 'eleph-capy': EP, 'chimp-bear': CB, 'chimp-capy': CP, 'bear-capy': BP};
const ready = {}, pairs = {};
async function get(id, onp) {
  if (ready[id]) return onp?.(1), ready[id];
  const [raw] = await loadBins([BIN[id]], onp);
  return (ready[id] ||= prepare(openBin(raw)));
}
const pairKey = (a, b) => (PAIR[`${a}-${b}`] ? `${a}-${b}` : `${b}-${a}`);
async function getPair(a, b) {
  const k = pairKey(a, b);
  if (!pairs[k]) { const [raw] = await loadBins([PAIR[k]]); pairs[k] ||= openBin(raw); }
  return pairs[k];
}
export const preload = (onp) => get(ORDER[0], onp);

const SKIN = ['head', 'back', 'belly', 'arms', 'legs', 'ears', 'tail', 'trunk'];
const SLOTS = [
  ...SKIN.map((p) => [p, 'skin']), ['eyes', 'eye'], ['head', 'dermis'], ['mouth', 'flesh'], ['teeth', 'tooth'], ['claws', 'horn'], ['tusks', 'ivory'], ['fat', 'fat'],
  ...['jawMuscle', 'neckMuscle', 'backMuscle', 'bellyMuscle', 'armMuscle', 'thighMuscle', 'calfMuscle', 'trunkMuscle'].map((p) => [p, 'muscle']),
  ...['skull', 'jaw', 'neckBones', 'spine', 'tailBones', 'ribs', 'shoulder', 'armBones', 'hips', 'legBones'].map((p) => [p, 'bone']),
  ...['brain', 'windpipe', 'gullet', 'lungs', 'heart', 'liver', 'stomach', 'gut', 'cecum', 'kidneys', 'footPad'].map((p) => [p, 'organ']),
];
const SPLIT = new Set(['belly', 'legs', 'arms', 'ears', 'claws', 'tusks', 'thighMuscle', 'calfMuscle', 'armMuscle', 'bellyMuscle', 'ribs', 'legBones', 'armBones', 'shoulder', 'lungs', 'kidneys', 'fat', 'footPad']);
// 拆開時往哪裡移（單位：場景）；分左右的 z 會自己加正負號
const VEC = {
  tail: [-1.3, 0.3, 0], back: [0, 1.75, 0], belly: [0, 0.1, 1.95], head: [1.35, 0.65, 0], legs: [-0.25, 0, 2.2], arms: [0.45, 0, 2.2], ears: [0.9, 1.7, 0.9], trunk: [2.3, 0.2, 0], eyes: [1.6, 0.9, 0], mouth: [1.35, 0.4, 0], claws: [0.55, 0, 2.2], tusks: [2.1, 0.2, 0.5], fat: [0, 0.4, 1.4],
  backMuscle: [0, 1.2, 0], neckMuscle: [0.6, 0.9, 0], bellyMuscle: [0, 0, 1.45], thighMuscle: [-0.2, 0, 1.7], calfMuscle: [-0.35, 0, 1.7], armMuscle: [0.35, 0, 1.65], jawMuscle: [1.1, 0.85, 0], trunkMuscle: [1.8, 0.1, 0],
  skull: [1.1, 0.5, 0], jaw: [1.1, 0.1, 0], teeth: [1.1, 0.5, 0], neckBones: [0.5, 0.5, 0], spine: [0, 0.85, 0], tailBones: [-1.0, 0.15, 0], ribs: [0, 0.1, 1.0], shoulder: [0.2, 0.25, 1.5], armBones: [0.35, 0, 1.35], hips: [-0.25, 0.45, 0], legBones: [-0.2, 0, 1.3],
  brain: [0.9, 0.95, 0], windpipe: [0.5, 0.45, 0], gullet: [0.5, 0.12, 0], lungs: [0.15, 0.55, 0.65], heart: [0.6, -0.15, 0], liver: [0.25, -0.6, 0], stomach: [-0.05, 0.05, -0.8], gut: [-0.65, -0.35, 0.35], cecum: [-0.5, -0.75, -0.2], kidneys: [-0.3, 0.75, 0.3], footPad: [0, 0, 0.9],
};

const BA = THREE.BufferAttribute;
const attrs = (m) => ({position: new BA(m.p, 3), normal: new BA(m.nn, 4, true), aCol: new BA(m.c, 4, true), skinIndex: new BA(m.b, 4), skinWeight: new BA(m.w, 4, true), ...(m.k && {aK: new BA(m.k, 4, true)})});
function geoOf(A, index) {
  const g = new THREE.BufferGeometry();
  for (const k in A) g.setAttribute(k, A[k]);
  g.setIndex(new BA(index, 1));
  const P = A.position.array, b = (g.boundingBox = new THREE.Box3()), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let k = 0; k < index.length; k++) for (let c = 0, o = index[k] * 3; c < 3; c++) { const v = P[o + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  if (index.length) (b.min.fromArray(lo), b.max.fromArray(hi));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
  return g;
}
let empty = null;
const EMPTY = () => (empty ||= geoOf({position: new BA(new Float32Array(3), 3), normal: new BA(new Int8Array(4), 4, true), aCol: new BA(new Uint8Array(4), 4, true), aK: new BA(new Uint8Array(4), 4, true), skinIndex: new BA(new Uint8Array(4), 4), skinWeight: new BA(new Uint8Array([255, 0, 0, 0]), 4, true)}, new Uint32Array(0)));
const halves = (i, P) => { const R = [], L = []; for (let k = 0; k < i.length; k += 3) (P[i[k] * 3 + 2] + P[i[k + 1] * 3 + 2] + P[i[k + 2] * 3 + 2] >= 0 ? R : L).push(i[k], i[k + 1], i[k + 2]); return [new Uint32Array(R), new Uint32Array(L)]; };
const join = (l) => { let n = 0; const o = new Uint32Array(l.reduce((s, a) => s + a.length, 0)); for (const a of l) (o.set(a, n), (n += a.length)); return o; };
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
/** 整塊整塊分左右：靠到中線的器官照位置切會切掉一塊 */
function lumps(ix, P) {
  const n = P.length / 3, up = Int32Array.from({length: n}, (_, i) => i), z = new Float64Array(n), out = [[], []];
  const root = (v) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; };
  for (let k = 0; k < ix.length; k += 3) ((up[root(ix[k])] = root(ix[k + 1])), (up[root(ix[k + 1])] = root(ix[k + 2])));
  for (let k = 0; k < ix.length; k++) z[root(ix[k])] += P[ix[k] * 3 + 2];
  for (let k = 0; k < ix.length; k += 3) out[z[root(ix[k])] >= 0 ? 0 : 1].push(ix[k], ix[k + 1], ix[k + 2]);
  return out.map((x) => new Uint32Array(x));
}
function prepare(d) {
  const B = {id: d.id, d, geo: {}, A: {skin: attrs(d.skin)}, src: {}, H: d.joints[11][1]};
  d.skin.sparse = d.id === 'eleph'; // 大象的毛很少，東一根西一根
  for (const m of [...d.feats, ...d.ins]) { B.A[m.part + '/' + m.mat] = attrs(m); B.src[m.part + '/' + m.mat] = m; }
  for (const [part, mat] of SLOTS) {
    const key = part + '/' + mat, A = mat === 'skin' ? B.A.skin : B.A[key], i = mat === 'skin' ? d.skin.parts[part] : B.src[key]?.i;
    if (!A || !i) continue;
    let list = [i];
    if (SPLIT.has(part)) list = part === 'lungs' || part === 'kidneys' ? lumps(i, A.position.array) : halves(i, A.position.array);
    if (part === 'teeth') { const u = [], l = []; for (let k = 0; k < i.length; k += 3) (B.src[key].b[i[k] * 4] === 7 ? l : u).push(i[k], i[k + 1], i[k + 2]); list = [new Uint32Array(u), new Uint32Array(l)]; }
    B.geo[key] = list.map((x) => geoOf(A, x));
  }
  B.rest = {earUp: d.earUp, hang: d.id === 'eleph'};
  B.all = join(SKIN.map((k) => d.skin.parts[k]).filter(Boolean));
  return B;
}
// 一隻總共幾根毛（電腦／手機）
const HAIRS = () => (phone() ? 52000 : 150000);
const lenOf = (B) => B.d.LEN * B.d.S;
/** 照每一塊皮各自種毛：{key: [右, 左]} */
function coatOf(B, total, T, BT) {
  const list = [];
  let sum = 0;
  for (const p of SKIN) B.geo[p + '/skin']?.forEach((g, i) => { const w = furWeights(B.d.skin, g.index.array, T); if (w.sum > 0) (list.push([p, i, g.index.array, w]), (sum += w.sum)); });
  const o = {}, k = B.d.skin.sparse && !T ? 0.05 : 1;
  list.forEach(([p, i, ix, w], q) => ((o[p] ||= [])[i] = furGeo(B.d.skin, ix, w, (total * k * w.sum) / sum, {len: lenOf(B), lenT: BT && lenOf(BT), T, seed: q + 1})));
  return o;
}

const I4 = new THREE.Matrix4(), ray = new THREE.Ray(), inv = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), hitP = new THREE.Vector3();
/** 一塊跟著骨架動的網格 */
function skinned(geo, mat, rig) {
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bindMode = 'detached';
  m.bind(rig.skeleton, I4);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  Object.defineProperty(m, 'boundingBox', {get: () => (m.geometry.boundingBox ||= new THREE.Box3()), set() {}, configurable: true});
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  // 點選：用粗一點的三角形，位置照現在的姿勢算
  m.raycast = (rc, hits) => {
    const g = m.geometry, P = g.attributes.position.array;
    if (!g.index.count) return;
    const c = (g.userData.lo ||= coarse(P, g.index.array, 0.12)), sI = g.attributes.skinIndex.array, sW = g.attributes.skinWeight.array;
    let W = g.userData.w;
    if (g.userData.wf !== rig.frame || g.userData.wr !== rig) {
      W = g.userData.w ||= new Float32Array(P.length);
      g.userData.wf = rig.frame; g.userData.wr = rig;
      for (const i of (g.userData.list ||= [...new Set(c)])) { let x = 0, y = 0, z = 0; const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = sW[i * 4 + k] / 255; if (!w) continue; const e = rig.M[sI[i * 4 + k]].elements; x += w * (e[0] * px + e[4] * py + e[8] * pz + e[12]); y += w * (e[1] * px + e[5] * py + e[9] * pz + e[13]); z += w * (e[2] * px + e[6] * py + e[10] * pz + e[14]); } W[i * 3] = x; W[i * 3 + 1] = y; W[i * 3 + 2] = z; }
    }
    ray.copy(rc.ray).applyMatrix4(inv.copy(m.matrixWorld).invert());
    let best = null, bd = 1e9;
    for (let k = 0; k < c.length; k += 3) {
      v.forEach((q, n) => q.fromArray(W, c[k + n] * 3));
      if (ray.intersectTriangle(v[0], v[1], v[2], false, hitP)) { const d = ray.origin.distanceToSquared(hitP); if (d < bd) ((bd = d), (best = hitP.clone())); }
    }
    if (!best) return;
    best.applyMatrix4(m.matrixWorld);
    const d = rc.ray.origin.distanceTo(best);
    if (d >= rc.near && d <= rc.far) hits.push({distance: d, point: best, object: m});
  };
  return m;
}
/** 毛：不投影子、不能點、不算縫隙陰影 */
function furMesh(mat, rig) {
  const m = rig ? skinned(EMPTY(), mat, rig) : new THREE.Mesh(EMPTY(), mat);
  m.raycast = () => {};
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.userData.noAO = true;
  m.visible = false;
  Object.defineProperty(m, 'castShadow', {get: () => false, set() {}});
  return m;
}

/** 寶寶：同一份形狀，換一副比例不同的骨架（頭大、手腳短），象牙還沒長出來 */
const GROW = {tusks: 0.0, teeth: 0.55, claws: 0.8};
function babyGeo(B) {
  if (B.baby) return B.baby;
  const by = {}, o = {skin: geoOf(B.A.skin, B.all)};
  for (const m of B.d.feats) {
    const g = GROW[m.part] ?? (m.part === 'eyes' ? 1.12 : 1), p = new Float32Array(m.p.length);
    for (let i = 0; i < p.length; i++) p[i] = m.a[i] + (m.p[i] - m.a[i]) * g;
    (by[m.mat] ||= []).push({...m, p});
  }
  for (const k in by) {
    const l = by[k], n = l.reduce((s, m) => s + m.n, 0), q = {p: new Float32Array(n * 3), nn: new Int8Array(n * 4), c: new Uint8Array(n * 4), b: new Uint8Array(n * 4), w: new Uint8Array(n * 4)}, ix = [];
    let at = 0;
    for (const m of l) { q.p.set(m.p, at * 3); for (const f of ['nn', 'c', 'b', 'w']) q[f].set(m[f], at * 4); const a0 = at; ix.push(m.i.map((x) => x + a0)); at += m.n; }
    o[k] = geoOf(attrs(q), join(ix));
  }
  const w = furWeights(B.d.skin, B.all);
  o.fur = furGeo(B.d.skin, B.all, w, (phone() ? 14000 : 38000) * (B.d.skin.sparse ? 0.4 : 1), {len: lenOf(B) * (B.d.skin.sparse ? 1.5 : 1), wide: 1, seed: 5});
  return (B.baby = o);
}
// [頭, 脖子, 身體, 腿, 腳掌, 耳朵, 象鼻, 尾巴]
const CUB = {bear: [1.28, 0.92, 0.96, 0.90, 1.06, 0.92, 1, 1], capy: [1.16, 0.96, 0.95, 1.0, 1.05, 0.95, 1, 1], eleph: [1.06, 0.95, 0.92, 1.03, 0.95, 0.86, 0.80, 0.9], chimp: [1.36, 0.95, 0.92, 0.86, 0.92, 1.06, 1, 1]};
function babyRig(B, r = new Rig()) {
  const S = r.S, [hd, nk, bd, lg, ft, er, tk, tl] = CUB[B.id], set = (a, b, k) => { for (let i = a; i < b; i++) S[i] = k; };
  set(0, 4, bd); set(4, 6, nk); set(6, 8, hd); set(8, 11, bd * tl); set(11, 29, lg); set(29, 37, hd * tk); set(37, 41, hd * er); set(41, 43, hd);
  void ft;
  r.set(B.d.joints, B.rest);
  const k = Math.max(lg * 0.9, (r.pos[20].y / r.J[20].y) * 1.0); // 前腿剛好從肩膀搆到地
  set(20, 24, k); set(25, 29, k);
  r.set(B.d.joints, B.rest);
  return r;
}

export function buildAnimal() {
  const B0 = ready[ORDER[0]], root = new THREE.Group(), rig = new Rig(), mat = materials(), parts = {}, pieces = [], slots = [], furs = [];
  rig.set(B0.d.joints, B0.rest);
  let cur = B0;
  const part = (id) => (parts[id] ||= {id, meshes: [], pieces: [], mats: []}), hold = {};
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
  const furM = furMaterial(), furMo = furMaterial({morph: true});
  for (const [id, mt] of SLOTS) {
    const key = id + '/' + mt, sides = SPLIT.has(id) ? [1, -1] : id === 'teeth' ? [0, 2] : [0];
    slots.push({key, id, mt, meshes: sides.map((sd, i) => {
      const m = skinned(cur.geo[key]?.[i] || EMPTY(), mat[mt], rig), p = piece(id, sd);
      m.userData.part = id;
      m.userData.frontAO = mt === 'skin';
      p.obj.add(m);
      part(id).meshes.push(m);
      if (mt === 'skin') { // 毛跟著同一塊皮一起剝開；換種類時用另一種材質
        const f = furMesh(furM, rig), g = furMesh(furMo, null);
        p.obj.add(f, g);
        part(id).meshes.push(f, g);
        furs.push({id, i, f, g, skin: m});
      }
      return m;
    })});
  }
  const wear = (B) => { B.fur ||= coatOf(B, HAIRS()); for (const q of furs) q.f.geometry = B.fur[q.id]?.[q.i] || EMPTY(); };
  wear(cur);

  // ---- 寶寶 ----
  const baby = {group: new THREE.Group(), body: new THREE.Group(), rig: babyRig(B0), meshes: {}};
  baby.group.add(baby.body);
  root.add(baby.group);
  const bp = {obj: baby.group, id: 'baby', vec: new THREE.Vector3(), order: 0, x: 0, v: 0, target: 0, wait: 0};
  part('baby').pieces.push(bp);
  pieces.push(bp);
  const furB = furMaterial({fluff: 1.25});
  for (const k of ['skin', 'eye', 'dermis', 'flesh', 'tooth', 'horn', 'ivory', 'fur']) {
    const m = k === 'fur' ? furMesh(furB, baby.rig) : skinned(EMPTY(), mat[k], baby.rig);
    m.userData.part = 'baby';
    m.userData.frontAO = k === 'skin';
    if (k === 'fur') m.visible = true;
    baby.body.add(m);
    parts.baby.meshes.push(m);
    baby.meshes[k] = m;
  }
  const setBaby = (B) => {
    if (baby.of === B.id) return;
    baby.of = B.id;
    const g = babyGeo(B);
    babyRig(B, baby.rig);
    for (const k in baby.meshes) baby.meshes[k].geometry = g[k] || EMPTY();
    baby.k = (KINDS[B.id].baby * B.d.S) / (B.d.box[1] - B.d.box[0]);
    baby.body.scale.setScalar(baby.k);
  };

  // ---- 換種類 ----
  const look = (id) => { const K = KINDS[id].skin; return {socket: new THREE.Vector3(...ready[id].d.eye), wr: K.wr, tl: K.tl, iris: new THREE.Color(K.iris), lid: new THREE.Color(K.lid)}; };
  const mixN = THREE.MathUtils.lerp, sst = THREE.MathUtils.smoothstep;
  const setLook = (a, b, e) => { U.uSocket.value.lerpVectors(a.socket,b.socket,e); U.uWr.value = mixN(a.wr, b.wr, e); U.uTl.value = mixN(a.tl, b.tl, e); U.uIris.value.lerpColors(a.iris, b.iris, e); U.uLid.value.lerpColors(a.lid, b.lid, e); };
  setLook(look(cur.id), look(cur.id), 1);
  const recentre = () => { for (const p of pieces) if (p.off && p.id !== 'baby') { const b = new THREE.Box3(); for (const c of p.obj.children) if (c.geometry.boundingBox && !c.geometry.boundingBox.isEmpty()) b.union(c.geometry.boundingBox); b.isEmpty() ? p.off.set(0, 0, 0) : b.getCenter(p.off); } };
  const show = (B) => { for (const s of slots) s.meshes.forEach((m, i) => (m.geometry = B.geo[s.key]?.[i] || EMPTY())); };
  const SOFT = ['bone', 'muscle', 'organ', 'fat'];
  let mo = null;
  /** 開始變：細的那一隻當底（rich），另一隻的位置從對應表來 */
  const morphStart = (B, pair) => {
    const A = cur, R = A.id === pair.from ? A : B, back = R === B, s = R.d.skin; // back：底是新的那一隻，要倒著走
    const from = back ? pair : s, to = back ? s : pair, n = s.n;
    const w = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i += 4) w[i] = 255; // 變的時候站得直直的，全部跟骨盆就好
    const W = attrs({p: Float32Array.from(from.p), nn: from.nn.slice(), c: from.c.slice(), k: from.k.slice(), b: new Uint8Array(n * 4), w});
    pair.coat ||= coatOf(R, HAIRS(), pair, R === A ? B : A);
    mo = {A, B, R, back, W, from, to, half: false, la: look(A.id), lb: look(B.id), feats: [], hide: []};
    for (const q of slots) if (q.mt === 'skin') q.meshes.forEach((m, i) => (m.geometry = R.geo[q.key]?.[i] ? geoOf(W, R.geo[q.key][i].index.array) : EMPTY()));
    for (const q of furs) (q.g.geometry = pair.coat[q.id]?.[q.i] || EMPTY());
    // 眼睛直接滑過去；爪子、象牙、嘴巴裡面：舊的縮回去、新的再長出來
    for (const q of slots) if (q.mt !== 'skin' && !SOFT.includes(q.mt)) {
      if (q.mt === 'eye') { const a = A.src[q.key], b = B.src[q.key], at = {...A.A[q.key], position: new BA(a.p.slice(), 3), aCol: new BA(a.c.slice(), 4, true)}; mo.eye = {a, b, at}; q.meshes[0].geometry = geoOf(at, a.i); continue; }
      for (const [X, dir] of [[A, -1], [B, 1]]) { const src = X.src[q.key]; if (!src) continue; const at = {...X.A[q.key], position: new BA(src.p.slice(), 3)}; mo.feats.push({s: q, dir, src, at, geo: X.geo[q.key].map((g) => geoOf(at, g.index.array))}); }
      const f = mo.feats.find((x) => x.s === q && x.dir < 0);
      q.meshes.forEach((m, i) => (m.geometry = f ? f.geo[i] : EMPTY()));
    }
    cur = B;
  };
  const morphStep = (e) => {
    const {W, from, to, eye} = mo, P = W.position.array, N = W.normal.array, C = W.aCol.array, K = W.aK.array, E = Math.round(e * 256), F = 256 - E, a = from.p, b = to.p;
    for (let k = 0; k < P.length; k++) P[k] = a[k] + (b[k] - a[k]) * e;
    for (let k = 0; k < N.length; k++) ((N[k] = (from.nn[k] * F + to.nn[k] * E) >> 8), (C[k] = (from.c[k] * F + to.c[k] * E) >> 8), (K[k] = (from.k[k] * F + to.k[k] * E) >> 8));
    W.position.needsUpdate = W.normal.needsUpdate = W.aCol.needsUpdate = W.aK.needsUpdate = true;
    if (eye) { const o = eye.at.position.array; for (let k = 0; k < o.length; k++) o[k] = eye.a.p[k] + (eye.b.p[k] - eye.a.p[k]) * e; eye.at.position.needsUpdate = true; }
    U.uMorph.value = mo.back ? 1 - e : e;
    setLook(mo.la, mo.lb, e);
    for (const f of mo.feats) {
      const g = f.dir < 0 ? 1 - sst(e, 0, 0.34) : sst(e, 0.62, 1), {p, a: q} = f.src, O = f.at.position.array;
      if (f.g === g) continue;
      f.g = g;
      for (let k = 0; k < O.length; k++) O[k] = q[k] + (p[k] - q[k]) * g;
      f.at.position.needsUpdate = true;
    }
    if (e >= 0.5 && !mo.half) half();
  };
  // 換到一半（這時站得直直的）：骨架、骨頭、內臟換成新的
  const half = () => {
    const {B} = mo;
    mo.half = true;
    rig.set(B.d.joints, B.rest);
    for (const s of slots) if (SOFT.includes(s.mt)) s.meshes.forEach((m, i) => (m.geometry = B.geo[s.key]?.[i] || EMPTY()));
    for (const s of slots) if (s.mt !== 'skin' && s.mt !== 'eye' && !SOFT.includes(s.mt)) { const f = mo.feats.find((x) => x.s === s && x.dir > 0); s.meshes.forEach((m, i) => (m.geometry = f ? f.geo[i] : EMPTY())); }
    recentre();
  };
  const morphEnd = () => {
    if (!mo) return;
    if (!mo.half) half();
    setLook(mo.la, mo.lb, 1);
    show(mo.B);
    mo = null;
    wear(cur);
    recentre();
  };
  /** 每一格：毛要不要畫（透明的時候收起來） */
  const dress = () => {
    for (const {f, g, skin} of furs) {
      const on = skin.material.opacity > 0.905;
      f.visible = on && !mo && f.geometry !== EMPTY();
      g.visible = on && !!mo && g.geometry !== EMPTY();
    }
  };

  // ---- 比大小用的：一整隻，三角形和毛少一點，自己有一副骨架 ----
  const buildSmall = async (id) => {
    const B = await get(id), g = new THREE.Group(), r = new Rig(), K = look(id), own = {};
    r.set(B.d.joints, B.rest);
    B.small ||= [['skin', geoOf(B.A.skin, coarse(B.A.skin.position.array, B.all, 0.045))], ...B.d.feats.map((m) => [m.mat, geoOf(B.A[m.part + '/' + m.mat], ['eye','dermis'].includes(m.mat) ? m.i : coarse(m.p, m.i, 0.02))]),
      ['fur', furGeo(B.d.skin, B.all, furWeights(B.d.skin, B.all), (phone() ? 12000 : 30000) * (B.d.skin.sparse ? 0.2 : 1), {len: lenOf(B), seed: 9})]];
    // 每一種的皺紋和眼睛顏色不同：材質各自一份數值
    const mats = (mt) => (own[mt] ||= (() => {
      const src = mat[mt], c = src.clone();
      c.onBeforeCompile = (sh, x) => { src.onBeforeCompile(sh, x); for (const [k, val] of [['uSocket', K.socket], ['uWr', K.wr], ['uTl', K.tl], ['uIris', K.iris], ['uLid', K.lid]]) if (sh.uniforms[k]) sh.uniforms[k] = {value: val}; };
      c.customProgramCacheKey = src.customProgramCacheKey;
      return c;
    })());
    for (const [mt, geo] of B.small) {
      if (mt === 'fur') { const m = furMesh(furM, r); m.geometry = geo; m.visible = true; g.add(m); continue; }
      const m = skinned(geo, mats(mt), r);
      m.userData.species = id;
      g.add(m);
    }
    g.userData.rig = r;
    g.userData.B = B;
    return g;
  };

  return {
    root, parts, pieces, rig, baby, slots, furs, hold, U,
    load: async (id) => { const [B, pair] = await Promise.all([get(id), id === cur.id ? null : getPair(cur.id, id)]); return {B, pair, from: cur.id}; },
    pairFor: getPair,
    buildSmall, setBaby, morphStart, morphStep, morphEnd, recentre, dress,
    get kind() { return cur.id; },
    get B() { return cur; },
    get morphing() { return !!mo; },
    pose: pose0,
  };
}
