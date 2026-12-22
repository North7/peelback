// 皇帝企鵝。單位公尺（站著大約 1.05 公尺高），在 root 放大 SCALE 倍（和共用介面的鏡頭距離配合）。
// x 往前（肚子）、y 往上、z 往右。形狀、羽毛、寶寶都是 tools/penguin_build.py、penguin_export.py 在 Blender 用程式建的 → penguin/sk/。
// 羽毛有兩層：底下是把一根一根羽絲畫成的貼圖，外面再長大約 5.7 萬片小羽片（InstancedMesh）；變淡、透視時羽片縮起來，只留貼圖。
import * as THREE from 'three';
import SK_ZIP from './sk/penguin.bin';
import META from './sk/penguin.json';
import T_FEATHER from './sk/tex/feather.jpg';
import T_FEATHER_N from './sk/tex/feather_n.jpg';
import T_SKIN from './sk/tex/skin.jpg';
import T_SKIN_N from './sk/tex/skin_n.jpg';
import T_CARD from './sk/tex/card.png';
import {loadBins} from '../kit/load.js';
let BIN = null;
export async function preload(onp) {
  [BIN] = await loadBins([SK_ZIP], onp);
}
export const SCALE = 4;
const PIVOT = {wings: [0, 0.79, -0.118], wingBones: [0, 0.79, -0.118], feet: [-0.012, 0.062, -0.067]}; // 肩膀、腳踝（模型檔裡的那一邊，z 是負的；鏡射的另一邊 z 相反）
const NO_BEND = ['wings', 'wingBones', 'feet', 'tail', 'chick']; // 脖子彎的時候不用跟著彎形狀的（翅膀是整支跟著肩膀移）

const arr = (T, off, n) => new T(BIN.buffer, BIN.byteOffset + off, n);
function dequant(g, n) {
  const q = arr(Uint16Array, g.pos, n * 3);
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = g.q[i % 3] + q[i] * g.q[3 + (i % 3)];
  return p;
}
function geoOf(g, flip) {
  const pos = dequant(g, g.nv);
  const n8 = arr(Int8Array, g.nor, g.nv * 3);
  const nor = new Float32Array(g.nv * 3);
  for (let i = 0; i < nor.length; i++) nor[i] = n8[i] / 127;
  const src = g.idx16 !== undefined ? arr(Uint16Array, g.idx16, g.ni) : arr(Uint32Array, g.idx, g.ni);
  const idx = src.slice();
  if (flip) {
    for (let i = 2; i < pos.length; i += 3) (pos[i] = -pos[i]), (nor[i] = -nor[i]);
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (g.uv !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(arr(Float32Array, g.uv, g.nv * 2).slice(), 2));
  if (g.col !== undefined) {
    const c = arr(Uint8Array, g.col, g.nv * 3);
    const f = new Float32Array(g.nv * 3);
    for (let i = 0; i < f.length; i++) f[i] = toLin(c[i] / 255);
    geo.setAttribute('color', new THREE.BufferAttribute(f, 3));
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** 一片羽毛：從根部往外、尖端微微翹起；kind 是貼圖的第幾格（白、黑背、絨毛） */
function cardGeo(kind) {
  const rows = [[0, 0], [0.5, kind === 2 ? 0.42 : 0.11], [1, kind === 2 ? 0.62 : 0.16]];
  const pos = [], uv = [], nor = [], idx = [];
  rows.forEach(([s, h], i) => {
    for (const a of [-1, 1]) {
      pos.push(s, h, a);
      nor.push(-0.12 * s, 1, a * 0.28);
      uv.push((kind + 0.5 + a * 0.49) / 3, 0.004 + s * 0.992);
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function buildPenguin() {
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  const att = new THREE.Group(); // 姿勢：游泳時整隻放平
  root.add(att);
  const parts = {};
  const pieces = [];
  const loadTex = (u, srgb) => {
    const t = new THREE.TextureLoader().load(u);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
  const T = {feather: loadTex(T_FEATHER, true), featherN: loadTex(T_FEATHER_N), skin: loadTex(T_SKIN, true), skinN: loadTex(T_SKIN_N), card: loadTex(T_CARD, true)};
  const mats = {};
  const matOf = (name, hasCol) => {
    if (mats[name]) return mats[name];
    const d = META.mats[name];
    const m = new THREE.MeshStandardMaterial({color: new THREE.Color().setRGB(...d.col), roughness: d.coat ? Math.max(0.3, d.rough) : d.rough});
    if (hasCol) (m.vertexColors = true), m.color.set('#ffffff');
    if (name === 'feather') Object.assign(m, {map: T.feather, normalMap: T.featherN, roughness: 0.72}), m.color.set('#ffffff'), m.normalScale.set(0.9, 0.9);
    if (['foot', 'claw', 'beak', 'beak_plate'].includes(name)) Object.assign(m, {map: T.skin, normalMap: T.skinN}), m.color.set('#ffffff');
    if (name === 'air') Object.assign(m, {transparent: true, opacity: d.alpha, depthWrite: false});
    if (name === 'eye' || name === 'chick_eye') m.envMapIntensity = 1.6;
    if (SOFT.includes(name)) soften(m, name);
    return (mats[name] = m);
  };
  // 絨毛感：不要亮點（沒有鏡面反光），邊緣有一圈柔柔的光；沒有自己貼圖的（翅膀、褲管、尾巴、寶寶）借身體的羽絲紋路
  const SOFT = ['feather', 'flipper', 'white_feather', 'black_feather', 'chick', 'down'];
  const uSoft = {value: 1}; // 那圈柔光的強度（晚上、深海調小）
  const soften = (m, name) => {
    const detail = name !== 'feather', moves = name === 'flipper'; // 翅膀會彎：紋路照沒彎之前的位置貼，才不會在表面上滑
    m.roughness = 1;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDet = {value: T.feather};
      sh.uniforms.uSoft = uSoft;
      sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + (moves ? 'attribute vec3 rest; attribute vec3 restN;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (moves ? 'vOP = rest; vON = restN;' : 'vOP = position; vON = normal;'));
      sh.fragmentShader = 'varying vec3 vOP; varying vec3 vON; uniform sampler2D uDet; uniform float uSoft;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (detail ? `{
          vec2 q = abs(vON.z) > abs(vON.x) ? vOP.xy : vOP.zy;
          vec2 w = 1.0 - abs(fract(q * vec2(4.7, 4.1)) * 2.0 - 1.0); // 來回鋪，接縫看不出來
          vec3 pale = texture2D(uDet, vec2(0.40 + 0.20 * w.x, 0.62 + 0.16 * w.y)).rgb * 1.1;
          vec3 dark = texture2D(uDet, vec2(0.02 + 0.13 * w.x, 0.46 + 0.22 * w.y)).rgb;
          float isDark = 1.0 - smoothstep(0.05, 0.25, diffuseColor.g);
          diffuseColor.rgb = mix(diffuseColor.rgb * pale, mix(diffuseColor.rgb, dark, 0.25), isDark);
        }` : ''))
        .replace('#include <opaque_fragment>', `{
          float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
          outgoingLight = (outgoingLight - totalSpecular * 0.35) * (1.0 + 0.12 * rim) + (diffuseColor.rgb * 0.06 + vec3(0.012, 0.014, 0.018)) * rim * uSoft;
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'soft' + detail + moves;
  };
  const bend = {outer: [], inner: []};
  const wing = {skin: [], bone: []};

  // 同一個零件、同一邊的網格和羽片合成一塊；翅膀、腳另外包一層轉軸
  const slot = new Map();
  const slotOf = (part, side, ex) => {
    // 肝、胃這種只有一塊的沒有左右
    const key = part + '|' + side + '|' + ex.map((v) => v.toFixed(3)).join();
    if (slot.has(key)) return slot.get(key);
    const obj = new THREE.Group();
    const s = {obj, part, side, ex, meshes: [], hold: obj, pivot: null};
    if (PIVOT[part]) {
      const [x, y, z] = PIVOT[part];
      s.pivot = new THREE.Group();
      s.pivot.position.set(x, y, z * (side || 1));
      s.hold = new THREE.Group();
      s.hold.position.set(-x, -y, -z * (side || 1));
      s.pivot.add(s.hold);
      obj.add(s.pivot);
    }
    slot.set(key, s);
    return s;
  };
  const sidesOf = (g) => (g.mirror ? [1, -1] : [0]);
  for (const g of META.groups)
    for (const side of sidesOf(g)) {
      const m = new THREE.Mesh(geoOf(g, side === -1), matOf(g.mat, g.col !== undefined));
      m.castShadow = m.receiveShadow = true;
      const s = slotOf(g.part, side, [g.ex[0], g.ex[1], g.ex[2] * (side || 1)]);
      s.meshes.push(m);
      s.hold.add(m);
      if (g.part === 'wings') wing.skin.push({m, f: -(side || 1)});
      if (g.part === 'wingBones') wing.bone.push({m, f: -(side || 1)});
      if (['head', 'beak', 'eyes', 'belly', 'back'].includes(g.part)) bend.outer.push({m});
      else if (!NO_BEND.includes(g.part)) bend.inner.push({m});
    }
  // ---- 羽片 ----
  const feathers = [];
  const uFar = {value: 0}; // 1＝離得很遠：羽片不看單根羽絲，用平均的顏色和身體的方向
  const geos = [cardGeo(0), cardGeo(1), cardGeo(2)];
  const M4 = new THREE.Matrix4();
  const vT = new THREE.Vector3(), vN = new THREE.Vector3(), vB = new THREE.Vector3(), vP = new THREE.Vector3(), col = new THREE.Color();
  for (const g of META.cards)
    for (const side of sidesOf(g)) {
      const pos = dequant(g, g.n), nor = arr(Int8Array, g.nor, g.n * 3), tan = arr(Int8Array, g.tan, g.n * 3), c = arr(Uint8Array, g.col, g.n * 3), sz = arr(Uint8Array, g.size, g.n * 2);
      const light = g.light != null ? arr(Uint8Array, g.light, g.n) : null;
      const f = side || 1;
      // 背上、翅膀上白色的羽片用白色那一格
      const sets = light ? [[g.kind, (i) => !light[i]], [0, (i) => light[i]]] : [[g.kind, () => true]];
      for (const [kind, pick] of sets) {
        const ids = [];
        for (let i = 0; i < g.n; i++) if (pick(i)) ids.push(i);
        if (!ids.length) continue;
        const grow = {value: 1};
        const m = new THREE.MeshStandardMaterial({map: T.card, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1});
        m.alphaToCoverage = true;
        m.onBeforeCompile = (sh) => {
          sh.uniforms.uGrow = grow;
          sh.uniforms.uFar = uFar;
          sh.uniforms.uKeep = {value: g.name === 'fur_bill' ? 1 : 0}; // 嘴巴根部的短毛一直留著
          sh.uniforms.uAvg = {value: [0.93, 0.4, 0.85][kind]};
          sh.vertexShader = 'uniform float uGrow; uniform float uFar; uniform float uKeep;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mix(objectNormal, vec3(0.0, 1.0, 0.0), uFar);').replace('#include <begin_vertex>', `#include <begin_vertex>
            transformed *= uGrow;`)
            .replace('#include <project_vertex>', `#include <project_vertex>
            {
              // 離得遠：正對鏡頭的羽片收起來（只看貼圖，才不會一粒一粒的）；輪廓那一圈每撮毛都轉過來面對鏡頭，從身體往外翹
              vec3 root = (modelViewMatrix * instanceMatrix[3]).xyz;
              vec3 vT = mat3(modelViewMatrix) * instanceMatrix[0].xyz, vN = normalize(mat3(modelViewMatrix) * instanceMatrix[1].xyz), vB = mat3(modelViewMatrix) * instanceMatrix[2].xyz;
              float L = length(vT), W = length(vB);
              vec3 V = normalize(-root);
              float edge = (1.0 - smoothstep(0.08, 0.42, abs(dot(vN, V)))) * uGrow;
              vec3 dir = normalize(vT / L + vN * 0.42);
              vec3 tuft = root - vN * L * 0.12 + (dir * position.x * L * 0.85 + normalize(cross(dir, V)) * position.z * W) * edge;
              mvPosition.xyz = mix(mvPosition.xyz, tuft, uFar * (1.0 - uKeep));
              gl_Position = projectionMatrix * mvPosition;
            }`);
          sh.fragmentShader = 'uniform float uFar; uniform float uAvg;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(uAvg), uFar * 0.85); diffuseColor.a = mix(diffuseColor.a, 1.0, uFar * step(0.2, diffuseColor.a));')
            .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', 'normal *= mix(faceDirection, 1.0, uFar);'));
        };
        m.customProgramCacheKey = () => 'feather';
        const im = new THREE.InstancedMesh(geos[kind], m, ids.length);
        ids.forEach((i, k) => {
          vN.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2] * f).normalize();
          vT.set(tan[i * 3], tan[i * 3 + 1], tan[i * 3 + 2] * f);
          vT.addScaledVector(vN, -vT.dot(vN)).normalize();
          vB.crossVectors(vT, vN);
          const L = (sz[i * 2] / 255) * g.smax[0], W = (sz[i * 2 + 1] / 255) * g.smax[1];
          vP.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2] * f).addScaledVector(vN, 0.0002);
          M4.makeBasis(vT.multiplyScalar(L), vN.multiplyScalar(L), vB.multiplyScalar(W)).setPosition(vP);
          im.setMatrixAt(k, M4);
          im.setColorAt(k, col.setRGB(toLin(c[i * 3] / 255), toLin(c[i * 3 + 1] / 255), toLin(c[i * 3 + 2] / 255)));
        });
        im.receiveShadow = true;
        im.userData.noAO = true;
        im.raycast = () => {}; // 點的時候點底下的皮膚就好
        Object.defineProperty(im, 'castShadow', {get: () => false, set() {}}); // 影子由底下的身體投，幾萬片羽毛不用再畫一次
        const s = slotOf(g.part, side, [g.ex[0], g.ex[1], g.ex[2] * f]);
        s.meshes.push(im);
        s.hold.add(im);
        feathers.push({im, grow, part: g.part});
        if (g.part === 'wings') wing.skin.push({m: im, inst: true, f: -f});
        if (['head', 'belly', 'back'].includes(g.part)) bend.outer.push({m: im, inst: true});
        else if (g.part === 'down') bend.inner.push({m: im, inst: true});
      }
    }
  let order = 0;
  const pivots = {wings: [], wingBones: [], feet: []};
  for (const s of slot.values()) {
    const p = (parts[s.part] ||= {id: s.part, meshes: [], pieces: []});
    for (const m of s.meshes) m.userData.part = s.part;
    att.add(s.obj);
    p.meshes.push(...s.meshes);
    const pc = {obj: s.obj, id: s.part, vec: new THREE.Vector3(...s.ex), order: order++, x: 0, v: 0, target: 0, wait: 0};
    p.pieces.push(pc);
    pieces.push(pc);
    if (s.pivot) pivots[s.part].push({g: s.pivot, side: s.side || 1});
  }

  // ---- 脖子：從肩膀下面 0.48 公尺就慢慢開始彎（彎太急後頸會凹進去），到頭的下緣為止，頭整個跟著轉。正的抬頭（游泳時往前看），負的低頭（看寶寶） ----
  const Y0 = 0.48, Y1 = 0.915, YH = 0.70, N = 64;
  const cx = (y) => 0.015 + (y - Y0) * 0.02; // 彎的時候長度不變的那條線：偏後面一點，後頸才不會擠在一起
  const pathX = new Float32Array(N + 1), pathY = new Float32Array(N + 1);
  const sm = (k) => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k));
  /** 高度比例 k 的地方彎了幾成：大部分由身體上段慢慢彎，剩下的由頭和脖子交接的地方轉 */
  const share = (k) => 0.65 * sm(k) + 0.35 * sm((k * (Y1 - Y0) + Y0 - YH) / (Y1 - YH));
  let bendA = 0;
  const setPath = (A) => {
    pathX[0] = cx(Y0);
    pathY[0] = Y0;
    const dy = (Y1 - Y0) / N;
    for (let i = 0; i < N; i++) {
      const a = A * share((i + 0.5) / N);
      pathX[i + 1] = pathX[i] + 0.02 * dy - Math.sin(a) * dy;
      pathY[i + 1] = pathY[i] + Math.cos(a) * dy;
    }
  };
  /** 把一點彎過去，回傳角度 */
  const out = [0, 0, 0];
  const bendPt = (x, y) => {
    const k = Math.min(1, (y - Y0) / (Y1 - Y0));
    const a = bendA * share(k);
    const fi = Math.min(N - 1e-4, k * N), i = Math.floor(fi), t = fi - i;
    const px = pathX[i] + (pathX[i + 1] - pathX[i]) * t, py = pathY[i] + (pathY[i + 1] - pathY[i]) * t;
    const dx = x - cx(Math.min(y, Y1)), dy = Math.max(0, y - Y1);
    out[0] = px + Math.cos(a) * dx - Math.sin(a) * dy;
    out[1] = py + Math.sin(a) * dx + Math.cos(a) * dy;
    out[2] = a;
  };
  const apply = (b) => {
    if (!b.src) {
      const a = b.inst ? b.m.instanceMatrix.array : b.m.geometry.attributes.position.array;
      b.src = a.slice();
      b.ids = [];
      const st = b.inst ? 16 : 3, oy = b.inst ? 13 : 1;
      for (let i = oy; i < a.length; i += st) if (a[i] > Y0) b.ids.push((i - oy) / st);
      if (!b.inst) b.nsrc = b.m.geometry.attributes.normal.array.slice();
    }
    if (!b.ids.length) return;
    if (b.inst) {
      const a = b.m.instanceMatrix.array, s = b.src;
      for (const id of b.ids) {
        const o = id * 16;
        bendPt(s[o + 12], s[o + 13]);
        const c = Math.cos(out[2]), n = Math.sin(out[2]);
        for (let q = 0; q < 12; q += 4) (a[o + q] = c * s[o + q] - n * s[o + q + 1]), (a[o + q + 1] = n * s[o + q] + c * s[o + q + 1]);
        a[o + 12] = out[0];
        a[o + 13] = out[1];
      }
      b.m.instanceMatrix.needsUpdate = true;
    } else {
      const P = b.m.geometry.attributes.position, Q = b.m.geometry.attributes.normal, a = P.array, nn = Q.array, s = b.src, ns = b.nsrc;
      for (const id of b.ids) {
        const o = id * 3;
        bendPt(s[o], s[o + 1]);
        const c = Math.cos(out[2]), n = Math.sin(out[2]);
        a[o] = out[0];
        a[o + 1] = out[1];
        nn[o] = c * ns[o] - n * ns[o + 1];
        nn[o + 1] = n * ns[o] + c * ns[o + 1];
      }
      P.needsUpdate = Q.needsUpdate = true;
    }
  };
  let doneOut = 0, doneIn = 0;
  const setBend = (A, inner) => {
    bendA = A;
    if (Math.abs(A - doneOut) < 0.002 && (!inner || Math.abs(A - doneIn) < 0.002)) return;
    if (Math.abs(A) < 0.002) bendA = A = 0;
    setPath(A);
    if (A !== doneOut) for (const b of bend.outer) apply(b);
    doneOut = A;
    // 肩膀跟著身體上段移一點，翅膀才不會脫開
    for (const id of ['wings', 'wingBones'])
      for (const w of pivots[id]) {
        const [x, y] = PIVOT[id];
        bendPt(x, y);
        w.g.position.x = out[0];
        w.g.position.y = out[1];
      }
    if (inner && A !== doneIn) {
      for (const b of bend.inner) apply(b);
      doneIn = A;
    }
  };
  // ---- 翅膀：從肩膀到翼尖切成很多小段，每段各自轉一點，整支才會彎、會扭（只算 z 是正的那一邊，f＝1；另一邊鏡射） ----
  const WN = 72, WY1 = 0.28, [WX, WY] = PIVOT.wings, WZ = -PIVOT.wings[2];
  const stOf = (y) => Math.min(WN, Math.max(0, ((WY - y) / (WY - WY1)) * WN));
  // 翅膀的中線：每一段取前後緣、內外面的中間
  const mid = [];
  {
    const a = wing.skin.find((w) => !w.inst && w.f === 1).m.geometry.attributes.position.array;
    const box = Array.from({length: WN + 1}, () => [9, -9, 9, -9]);
    for (let i = 0; i < a.length; i += 3)
      for (let d = -2; d <= 2; d++) {
        const b = box[Math.round(stOf(a[i + 1])) + d];
        if (b) (b[0] = Math.min(b[0], a[i])), (b[1] = Math.max(b[1], a[i])), (b[2] = Math.min(b[2], a[i + 2])), (b[3] = Math.max(b[3], a[i + 2]));
      }
    let last = [WX, WZ];
    for (let i = 0; i <= WN; i++) {
      const b = box[i];
      if (b[0] < 9) last = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2];
      mid.push(new THREE.Vector3(last[0], WY + ((WY1 - WY) * i) / WN, last[1]));
    }
    for (let r = 0; r < 6; r++) for (let i = 1; i < WN; i++) (mid[i].x = (mid[i - 1].x + 2 * mid[i].x + mid[i + 1].x) / 4), (mid[i].z = (mid[i - 1].z + 2 * mid[i].z + mid[i + 1].z) / 4);
  }
  // 收著的時候翅膀根部是斜斜往外的，張開時要拉直，記下每一段斜多少
  const slope = mid.map((_, i) => {
    const a = mid[Math.max(0, i - 2)], b = mid[Math.min(WN, i + 2)];
    return Math.atan2(b.z - a.z, a.y - b.y);
  });
  for (const w of [...wing.skin, ...wing.bone]) {
    const a = w.inst ? w.m.instanceMatrix.array : w.m.geometry.attributes.position.array, st = w.inst ? 16 : 3, oy = w.inst ? 13 : 1;
    w.src = a.slice();
    w.at = new Float32Array(a.length / st);
    for (let i = 0; i < w.at.length; i++) w.at[i] = stOf(a[i * st + oy]);
    w.m.frustumCulled = false;
    if (w.inst) w.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    else {
      const G = w.m.geometry;
      w.nsrc = G.attributes.normal.array.slice();
      G.setAttribute('rest', new THREE.BufferAttribute(w.src, 3));
      G.setAttribute('restN', new THREE.BufferAttribute(w.nsrc, 3));
      G.boundingSphere = new THREE.Sphere(new THREE.Vector3(WX, WY, WZ * w.f), 0.62); // 點得到的範圍：翅膀伸到哪都算
    }
  }
  const seg = new Float32Array((WN + 1) * 12); // 每段：3×3 轉多少 ＋ 位移
  const wq = new THREE.Quaternion(), wp = new THREE.Vector3(), wd = new THREE.Vector3(), wm = new THREE.Matrix4();
  /** turn(s, q, slope)：把離肩膀 s（0～1）那一段要轉的角度寫進 q；inner＝骨頭也要動（看得到的時候才算） */
  const setWings = (turn, inner) => {
    wp.set(WX, WY, WZ);
    wd.copy(mid[0]).sub(wp);
    for (let i = 0; i <= WN; i++) {
      turn(i / WN, wq, slope[i]);
      wp.add(wd.applyQuaternion(wq));
      const e = wm.makeRotationFromQuaternion(wq).elements, c = mid[i], o = i * 12;
      for (let r = 0; r < 3; r++) {
        seg[o + r * 4] = e[r];
        seg[o + r * 4 + 1] = e[r + 4];
        seg[o + r * 4 + 2] = e[r + 8];
        seg[o + r * 4 + 3] = wp.getComponent(r) - (e[r] * c.x + e[r + 4] * c.y + e[r + 8] * c.z);
      }
      if (i < WN) wd.copy(mid[i + 1]).sub(c);
    }
    const t = new Float32Array(12);
    for (const w of inner ? [...wing.skin, ...wing.bone] : wing.skin) {
      const s = w.src, f = w.f, n = w.at.length, a = w.inst ? w.m.instanceMatrix.array : w.m.geometry.attributes.position.array, nn = w.inst ? null : w.m.geometry.attributes.normal.array, ns = w.nsrc;
      for (let i = 0; i < n; i++) {
        const u = w.at[i], j = Math.min(WN - 1, u | 0), k = u - j, o = j * 12;
        for (let q = 0; q < 12; q++) t[q] = seg[o + q] + (seg[o + q + 12] - seg[o + q]) * k;
        if (w.inst) {
          const m = i * 16;
          for (let q = 0; q < 16; q += 4) {
            const x = s[m + q], y = s[m + q + 1], z = s[m + q + 2] * f, h = q === 12 ? 1 : 0;
            a[m + q] = t[0] * x + t[1] * y + t[2] * z + t[3] * h;
            a[m + q + 1] = t[4] * x + t[5] * y + t[6] * z + t[7] * h;
            a[m + q + 2] = (t[8] * x + t[9] * y + t[10] * z + t[11] * h) * f;
          }
        } else {
          const m = i * 3, x = s[m], y = s[m + 1], z = s[m + 2] * f, X = ns[m], Y = ns[m + 1], Z = ns[m + 2] * f;
          a[m] = t[0] * x + t[1] * y + t[2] * z + t[3];
          a[m + 1] = t[4] * x + t[5] * y + t[6] * z + t[7];
          a[m + 2] = (t[8] * x + t[9] * y + t[10] * z + t[11]) * f;
          nn[m] = t[0] * X + t[1] * Y + t[2] * Z;
          nn[m + 1] = t[4] * X + t[5] * Y + t[6] * Z;
          nn[m + 2] = (t[8] * X + t[9] * Y + t[10] * Z) * f;
        }
      }
      if (w.inst) w.m.instanceMatrix.needsUpdate = true;
      else w.m.geometry.attributes.position.needsUpdate = w.m.geometry.attributes.normal.needsUpdate = true;
    }
  };
  // 彎脖子時包圍盒不重算：先放大一點，頭才不會在畫面邊緣被當成看不到
  for (const b of bend.outer) b.m.frustumCulled = false;
  return {root, att, parts, pieces, feathers, pivots, setBend, setWings, uFar, uSoft};
}
