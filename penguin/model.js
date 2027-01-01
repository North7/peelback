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
import {loadBin, loadBins} from '../kit/load.js';
import {furry, coat} from './fur.js';
import {makeChick} from './chick.js';
import {FILES, SHAPE, makeWarp, settle} from './species.js';
let BIN = null;
export async function preload(onp) {
  [BIN] = await loadBins([SK_ZIP], onp);
}
export const SCALE = 4;
// 眼睛的顏色（虹膜）、眨眼時眼皮的顏色
const IRIS = {emperor: '#3a2114', king: '#4a2c18', gentoo: '#7a4420', adelie: '#6b452c', african: '#4a3020', little: '#93a7b5'};
const LID = {all: '#17181b', little: '#3c4b5a'};
const PIVOT = {wings: [0, 0.79, -0.118], wingBones: [0, 0.79, -0.118], feet: [-0.012, 0.062, -0.067]}; // 肩膀、腳踝（模型檔裡的那一邊，z 是負的；鏡射的另一邊 z 相反）
const NO_BEND = ['wings', 'wingBones', 'feet', 'tail', 'chick']; // 脖子彎的時候不用跟著彎形狀的（翅膀是整支跟著肩膀移）

const arr = (T, off, n, B = BIN) => new T(B.buffer, B.byteOffset + off, n);
function dequant(g, n, B) {
  const q = arr(Uint16Array, g.pos, n * 3, B);
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) p[i] = g.q[i % 3] + q[i] * g.q[3 + (i % 3)];
  return p;
}
/** 頭和身體是兩塊，抬頭時接縫會裂開一條細線：頭的下緣往下、往裡接一小圈同色的襯裡，從裂縫看進去還是羽毛 */
function lining(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, idx = geo.index.array, N = p.length / 3;
  const ids = new Map(), w = new Uint32Array(N);
  for (let i = 0; i < N; i++) {
    const k = [0, 1, 2].map((q) => Math.round(p[i * 3 + q] * 2e4)).join();
    if (!ids.has(k)) ids.set(k, ids.size);
    w[i] = ids.get(k);
  }
  const edge = new Map(); // 只有一個三角形用到的邊＝開口
  const rim = (i) => n[i * 3 + 1] < -0.6 && p[i * 3 + 1] < 0.92; // 羽毛厚度朝下的那一面不算，要從最外面那圈接，不然會翹到身體外面
  for (let i = 0; i < idx.length; i += 3) for (let q = 0; q < 3; q++) {
    if (rim(idx[i]) && rim(idx[i + 1]) && rim(idx[i + 2])) continue;
    const i0 = idx[i + q], i1 = idx[i + ((q + 1) % 3)], a = w[i0], b = w[i1], k = a < b ? a * 1e6 + b : b * 1e6 + a;
    edge.set(k, edge.has(k) ? null : [i0, i1]);
  }
  const src = [], at = new Map(), tri = [];
  const low = (i) => (at.has(i) || (at.set(i, N + src.length), src.push(i)), at.get(i));
  for (const e of edge.values()) {
    if (!e || p[e[0] * 3 + 1] > 0.92 || p[e[1] * 3 + 1] > 0.92) continue; // 只有脖子那一圈，嘴巴那邊不用
    const [i, j] = e;
    tri.push(j, i, low(i), j, low(i), low(j));
  }
  const seam = src.map((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  for (const [k, A] of Object.entries(geo.attributes)) {
    const z = A.itemSize, a = new Float32Array(A.array.length + src.length * z);
    a.set(A.array);
    src.forEach((i, m) => {
      for (let q = 0; q < z; q++) a[(N + m) * z + q] = A.array[i * z + q];
      if (k !== 'position') return;
      const ny = n[i * 3 + 1], d = [ny * n[i * 3], ny * ny - 1, ny * n[i * 3 + 2]], l = Math.hypot(...d) || 1;
      for (let q = 0; q < 3; q++) a[(N + m) * 3 + q] += (d[q] / l) * 0.008 - n[i * 3 + q] * 0.0022;
    });
    geo.setAttribute(k, new THREE.BufferAttribute(a, z));
  }
  const I = new Uint32Array(idx.length + tri.length);
  I.set(idx);
  I.set(tri, idx.length);
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.userData.seam = seam;
}
function geoOf(g, flip, B = BIN) {
  const pos = dequant(g, g.nv, B);
  const n8 = arr(Int8Array, g.nor, g.nv * 3, B);
  const nor = new Float32Array(g.nv * 3);
  for (let i = 0; i < nor.length; i++) nor[i] = n8[i] / 127;
  if (B === BIN) {
    const p = [0, 0, 0], n = [0, 0, 0], leg = g.mat === 'white_feather';
    for (let i = 0; i < pos.length; i += 3) {
      for (let q = 0; q < 3; q++) (p[q] = pos[i + q]), (n[q] = nor[i + q]);
      settle(g.part, leg, p, n);
      for (let q = 0; q < 3; q++) (pos[i + q] = p[q]), (nor[i + q] = n[q]);
    }
  }
  const src = g.idx16 !== undefined ? arr(Uint16Array, g.idx16, g.ni, B) : arr(Uint32Array, g.idx, g.ni, B);
  const idx = src.slice();
  if (flip) {
    for (let i = 2; i < pos.length; i += 3) (pos[i] = -pos[i]), (nor[i] = -nor[i]);
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (g.uv !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(arr(Float32Array, g.uv, g.nv * 2, B).slice(), 2));
  if (g.col !== undefined) {
    const c = arr(Uint8Array, g.col, g.nv * 3, B);
    const f = new Float32Array(g.nv * 3);
    for (let i = 0; i < f.length; i++) f[i] = toLin(c[i] / 255);
    geo.setAttribute('color', new THREE.BufferAttribute(f, 3));
  }
  else if (B !== BIN) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.nv * 3).fill(1), 3)); // 顏色都在貼圖裡
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  if (g.name === 'head' && g.mat === 'feather') lining(geo);
  // 保留靜止時的座標，羽絲的方向和細紋不會在轉頭、踏步時游移。
  if (['feather', 'white_feather', 'black_feather', 'down'].includes(g.mat)) {
    geo.setAttribute('plumeP', geo.attributes.position.clone());
  }
  if (g.name === 'eye') {
    // 眼珠：每一點在眼球上的位置（中心 0、邊緣 1，z 正的朝外），虹膜和瞳孔在著色器裡畫
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3()), h = geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5), e = new Float32Array(pos.length), s = Math.sign(c.z);
    for (let i = 0; i < pos.length; i += 3) (e[i] = (pos[i] - c.x) / h.x), (e[i + 1] = (pos[i + 1] - c.y) / h.y), (e[i + 2] = ((pos[i + 2] - c.z) / h.z) * s);
    geo.setAttribute('eyeP', new THREE.BufferAttribute(e, 3));
  }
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
  // 換種類時花紋慢慢換：uMix 0＝全是上一種的貼圖，1＝全是現在這一種
  const uMix = {value: 1}, uPrev = {feather: {value: T.feather}, skin: {value: T.skin}};
  const mixMap = (sh, prev, own) => {
    sh.uniforms.uMix = uMix;
    sh.uniforms.uPrevMap = prev;
    // 嘴巴、腳每一種的貼圖攤法不一樣：uvPrev 記著上一種的位置（z：1＝只用舊的，-1＝只用新的）
    if (own) sh.vertexShader = 'attribute vec3 uvPrev; varying vec3 vUvP;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUvP = uvPrev;');
    sh.fragmentShader = (own ? 'varying vec3 vUvP; ' : '') + 'uniform float uMix; uniform sampler2D uPrevMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 mapNow = texture2D(map, vMapUv);
      if (uMix < 1.0) mapNow = mix(texture2D(uPrevMap, ${own ? 'vUvP.xy' : 'vMapUv'}), mapNow, clamp(uMix${own ? ' - vUvP.z' : ''}, 0.0, 1.0));
      diffuseColor *= mapNow;`);
  };
  const matOf = (name, hasCol) => {
    if (mats[name]) return mats[name];
    const d = META.mats[name];
    const m = new THREE.MeshStandardMaterial({color: new THREE.Color().setRGB(...d.col), roughness: d.coat ? Math.max(0.3, d.rough) : d.rough});
    // 皇帝企鵝的喙和爪有空白的黑色頂點色，這幾塊的顏色已經烘在貼圖上。
    if (hasCol && !['beak', 'beak_plate', 'claw'].includes(name)) (m.vertexColors = true), m.color.set('#ffffff');
    if (name === 'feather') Object.assign(m, {map: T.feather, normalMap: T.featherN, roughness: 0.72}), m.color.set('#ffffff'), m.normalScale.set(.66, .66);
    if (['foot', 'claw', 'beak', 'beak_plate'].includes(name)) Object.assign(m, {map: T.skin, normalMap: T.skinN}), m.color.set('#ffffff'), (m.onBeforeCompile = (sh) => mixMap(sh, uPrev.skin, true)), (m.customProgramCacheKey = () => 'skinmix');
    if (name === 'white_feather') m.color.set('#fbfaf6'); // 腿和肚子是同一種白
    if (name === 'foot' || name === 'beak' || name === 'beak_plate' || name === 'claw') hide(m, name);
    if (name === 'air') Object.assign(m, {transparent: true, opacity: d.alpha, depthWrite: false});
    if (name === 'eye' || name === 'chick_eye') m.envMapIntensity = 1.6;
    if (name === 'eye') eyeball(m);
    if (SOFT.includes(name)) soften(m, name);
    return (mats[name] = m);
  };
  // 絨毛感：不要亮點（沒有鏡面反光），邊緣有一圈柔柔的光；沒有自己貼圖的（翅膀、褲管、尾巴、寶寶）借身體的羽絲紋路
  const SOFT = ['feather', 'flipper', 'white_feather', 'black_feather', 'chick', 'down'];
  // 腳的皮：乾乾的，腳趾上一節一節的橫紋、一片一片的鱗，凹的地方卡著灰；嘴巴和爪子是角質，有直的細紋
  const hide = (m, name) => {
    const was = m.onBeforeCompile, foot = name === 'foot';
    if (foot) m.normalScale.set(1.5, 1.5);
    m.onBeforeCompile = (sh, r) => {
      was.call(m, sh, r);
      sh.vertexShader = 'varying vec3 vHP, vHN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHP = position; vHN = normal;');
      sh.fragmentShader = `varying vec3 vHP, vHN;
        float hh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float hn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float hideH;\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float soft = hn(vHP * 55.0), fine = hn(vHP * 420.0);
          ${foot ? `
          float s = vHP.x * 150.0 + 0.7 * hn(vHP * 90.0), band = abs(fract(s) - 0.5) * 2.0; // 橫紋
          float toe = smoothstep(0.075, 0.105, vHP.x) * smoothstep(0.1, 0.7, vHN.y) * (0.5 + 0.7 * soft), keep = 1.0 - smoothstep(0.25, 0.7, fwidth(s));
          float groove = smoothstep(0.62, 1.0, band) * toe * keep;
          hideH = (fine * 0.35 - groove * 1.4 + soft * 0.4) * 0.0009;
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
          diffuseColor.rgb *= 0.72 + 0.50 * soft + 0.22 * (fine - 0.5);
          diffuseColor.rgb *= 1.0 - 0.34 * groove;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.145, 0.13) + diffuseColor.rgb * 0.7, (0.10 + 0.22 * smoothstep(0.45, 0.8, soft)) * smoothstep(0.1, 0.9, vHN.y)); // 上面沾了灰
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(1.05, 0.98, 0.95), 0.12);`
          : `
          float line = hn(vHP * vec3(70.0, 900.0, 900.0));
          hideH = (line * 0.5 + fine * 0.25) * 0.00035;
          diffuseColor.rgb *= 0.78 + 0.30 * line + 0.18 * soft;`}
        }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(${foot ? '0.80 + 0.18 * hn(vHP * 160.0)' : '0.42 + 0.26 * hn(vHP * 130.0)'}, 0.0, 1.0);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float dt = dot(sx, r1); vec2 dh = vec2(dFdx(hideH), dFdy(hideH)) * 4.0; // 模型放大四倍
          normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2));
        }`);
    };
    m.customProgramCacheKey = () => 'hide' + name;
  };
  const uBlink = {value: 0}, uIris = {value: new THREE.Color(IRIS.emperor)}, uLid = {value: new THREE.Color('#17181b')};
  const uLook = {value: new THREE.Vector2()}, uDive = {value: new THREE.Vector3()};
  const eyeball = (m, id) => {
    m.roughness = .15;
    m.envMapIntensity = .58;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {uBlink, uIris, uLid, uLook, uSoft});
      if (id) { // 比身高時，六隻的虹膜和眼瞼各用自己的顏色
        sh.uniforms.uIris = {value: new THREE.Color(IRIS[id])};
        sh.uniforms.uLid = {value: new THREE.Color(LID[id] || LID.all)};
      }
      sh.vertexShader = 'attribute vec3 eyeP; varying vec3 vEye;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye = eyeP;');
      sh.fragmentShader = `varying vec3 vEye;
        uniform float uBlink, uSoft; uniform vec3 uIris, uLid; uniform vec2 uLook;
        float lidK, clearEye;\n` + sh.fragmentShader.replace('#include <color_fragment>', `{
          vec3 eye=normalize(vEye);
          vec2 xy=vec2(.932*eye.x-.362*eye.z,eye.y-.045*eye.z);
          // 眼球是橢球形，虹膜在角膜下維持圓形。眼瞼和眼眶不跟瞳孔一起移動。
          vec2 uv=(xy-uLook*eye.z)*vec2(1.14,.97);
          float r=length(uv), a=atan(uv.y,uv.x), aa=clamp(fwidth(r),.007,.13);
          float ray=sin(19.*a+2.3*sin(7.*a)+7.*r);
          float streak=sin(83.*a+3.*ray+8.*r)*sin(51.*a+5.*r);
          float pigment=.68+.32*smoothstep(.32,.62,r)+(.17*ray+.36*streak)*(1.-smoothstep(.01,.064,aa));
          vec3 iris=uIris*pigment*(1.-.92*smoothstep(.57,.79,r));
          iris+=uIris*vec3(.42,.27,.13)*(1.-smoothstep(.38,.52,r+.035*ray));
          vec3 c=mix(vec3(.0012,.0014,.0017),iris,smoothstep(.395-aa,.395+aa,r));
          float arc=pow(max(0.,1.-xy.x*xy.x*1.18),.64);
          float up=mix(.72,-.11,uBlink)*arc-xy.y+.12*xy.x;
          float down=mix(.66,.11,uBlink)*arc+xy.y-.12*xy.x;
          float gap=min(up,down);
          lidK=max(smoothstep(.95,1.,uBlink),1.-smoothstep(-.04,.015,gap));
          clearEye=(1.-lidK)*smoothstep(0.,.12,gap);
          c*=.32+.68*smoothstep(.0,.49,up);
          vec3 lid=uLid*(.42+.56*smoothstep(.0,.12,-gap)+.06*sin(gap*65.));
          diffuseColor.rgb=mix(c,lid,lidK);
        }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(.15,.81,lidK);')
          .replace('#include <opaque_fragment>', `{
            vec3 reflected=reflect(-normalize(vViewPosition),normal);
            float glint=dot(reflected,normalize(vec3(-.46,.56,.67)));
            outgoingLight+=clearEye*uSoft*(vec3(.023,.036,.053)*smoothstep(.23,.7,reflected.y)+vec3(.85,.93,1.)*(.64*smoothstep(.977,.999,glint)+.065*smoothstep(.82,.999,glint)));
          }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'eyeball';
  };
  const uSoft = {value: 1}; // 那圈柔光的強度（晚上、深海調小）
  const soften = (m, name) => {
    const detail = name !== 'feather', moves = name === 'flipper', scaly = moves; // 翅膀會彎：紋路照沒彎之前的位置貼，才不會在表面上滑
    m.roughness = 1;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDet = {value: T.feather};
      sh.uniforms.uSoft = uSoft;
      sh.uniforms.uDive = uDive;
      if (!detail) mixMap(sh, uPrev.feather, false);
      sh.vertexShader = 'varying vec3 vOP, vON, vWaterP;\n' + (moves ? 'attribute vec3 rest; attribute vec3 restN;\n' : 'attribute vec3 plumeP;\n') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (moves ? 'vOP = rest; vON = restN;' : 'vOP = plumeP; vON = normal;') + ' vWaterP = (modelMatrix * vec4(position,1.)).xyz;');
      sh.fragmentShader = `varying vec3 vOP, vON, vWaterP; uniform vec3 uDive; uniform sampler2D uDet; uniform float uSoft;
        float fh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
        float fh3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float fn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(fh3(i), fh3(i + vec3(1,0,0)), f.x), mix(fh3(i + vec3(0,1,0)), fh3(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh3(i + vec3(0,0,1)), fh3(i + vec3(1,0,1)), f.x), mix(fh3(i + vec3(0,1,1)), fh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        \n` + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (detail ? `{
          vec2 q = abs(vON.z) > abs(vON.x) ? vOP.xy : vOP.zy;
          vec2 w = 1.0 - abs(fract(q * vec2(4.7, 4.1)) * 2.0 - 1.0); // 來回鋪，接縫看不出來
          vec3 pale = texture2D(uDet, vec2(0.40 + 0.20 * w.x, 0.62 + 0.16 * w.y)).rgb * 1.1;
          vec3 dark = texture2D(uDet, vec2(0.02 + 0.13 * w.x, 0.46 + 0.22 * w.y)).rgb;
          float isDark = 1.0 - smoothstep(0.05, 0.25, diffuseColor.g);
          diffuseColor.rgb = mix(diffuseColor.rgb * pale, mix(diffuseColor.rgb, dark, 0.25), isDark);
          ${scaly ? `// 翅膀上的羽毛很小、像魚鱗一排一排，尖端淺一點
          vec2 g = vOP.xy * vec2(300.0, 210.0) + 1.1 * vec2(fn(vOP.xy * 90.0), fn(vOP.xy * 90.0 + 31.0)); g.x += 0.5 * mod(floor(g.y), 2.0);
          vec2 gf = fract(g) - 0.5; float gpx = max(fwidth(g.x), fwidth(g.y));
          float tipK = (1.-smoothstep(0.10, 0.42, length(gf * vec2(1.0, 1.15) + vec2(0.0, 0.16)))) * (0.6 + 0.8 * fh(floor(g)));
          diffuseColor.rgb += mix(vec3(-0.02), vec3(0.026, 0.030, 0.036), isDark) * mix(tipK, 0.3, smoothstep(0.3, 0.9, gpx));` : ''}
        }` : '') + `
        float darkK = 1.0 - smoothstep(0.03, 0.22, dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)));
        // 真的黑羽毛不是全黑：帶一點灰，一絲一絲深淺不同
        // 紋路順著毛長：身上往下、頭上從嘴巴往後（不能用繞一圈的角度算，頭頂會變成一個圓心、往外發散）
        float hd = smoothstep(0.79, 0.91, vOP.y);
        float wet=uDive.x;
        float fibrePx=max(length(dFdx(vOP)),length(dFdy(vOP)));
        vec3 plume=vOP;
        float eddy=fn3(plume*vec3(54.,31.,54.))-.5;
        plume+=.004*eddy*vec3(.7,1.,.8);
        float strand = mix(fn3(plume * vec3(805.,76.,805.)), fn3(plume * vec3(89.,875.,875.)), hd);
        strand = mix(strand, 0.5, smoothstep(0.4, 1.1, max(length(dFdx(vOP)), length(dFdy(vOP))) * 700.0));
        diffuseColor.rgb += vec3(.0035,.0043,.0060) * darkK * (0.35 + 1.3 * strand);
        {
          // 羽毛一撮一撮、順著往下長：深淺有一點不一樣，不是整片同一個顏色
          float tuft = mix(0.6 * fn3(vOP * vec3(95.0, 9.0, 95.0) + 40.0) + 0.4 * fn3(vOP * vec3(240.0, 24.0, 240.0) + 90.0), 0.4 * fn3(vOP * vec3(22.0, 60.0, 60.0) + 40.0) + 0.6 * fn3(vOP * vec3(50.0, 210.0, 210.0) + 90.0), hd) - 0.5;
          // 胸前的羽束相疊，羽尖的投影在暗處更清楚。細節縮小時淡出。
          float fine=1.-smoothstep(.00075,.0024,fibrePx);
          float bunch=fn3(plume*vec3(167.,48.,167.)+4.*eddy)-.5;
          float edge=smoothstep(.27,.47,bunch)*(1.-smoothstep(.002,.006,fibrePx));
          float lightness=.94+.24*tuft+.14*bunch-.10*edge+.30*(strand-.5)*fine;
          diffuseColor.rgb*=mix(lightness,1.+.68*tuft+.31*bunch+.69*(strand-.5)*fine,darkK);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.81,.92),wet);
          diffuseColor.rgb*=1.-wet*(.18+.21*darkK);
          diffuseColor.rgb*=1.-.18*exp(-pow(abs(vOP.y-.16)*14.,2.0))*smoothstep(.06,.20,abs(vOP.z));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.93, 0.89, 0.82), (1.0 - darkK) * (1.0 - smoothstep(0.02, 0.24, vOP.y)) * (0.5 + tuft)); // 靠近腳的白毛會沾到一點髒
        }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=mix(.91-.14*darkK,.435+.085*strand,wet);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          // 潛水時羽枝貼緊，保留羽流方向、壓低細碎反光。
          normal=normalize(mix(normal,nonPerturbedNormal,wet*.57));`)
        .replace('#include <opaque_fragment>', `{
          // 深色的羽毛整齊貼著，迎光那邊有一大片柔柔的光澤（照身體的方向算，不看羽絲，才不會閃）
          #if NUM_DIR_LIGHTS > 0
          vec3 nB = normalize(vNormal), lB = directionalLights[0].direction, hB = normalize(lB + normalize(vViewPosition));
          outgoingLight += directionalLights[0].color * vec3(0.80, 0.92, 1.10) * 0.014 * darkK * (0.25 + 1.1 * strand) * pow(max(dot(nB, hB), 0.0), 4.0) * smoothstep(-0.1, 0.4, dot(nB, lB));
          #endif
          float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
          outgoingLight = (outgoingLight - totalSpecular * (.36-.34*wet)) * (1.0 + 0.12 * rim) + (diffuseColor.rgb * 0.06 + vec3(0.012, 0.014, 0.018)) * rim * uSoft;
          if(wet>.001){
            // 水面投下的光紋經過身體，與羽毛自己的紋理分開。
            vec2 wave=vWaterP.xz*2.4+vec2(uDive.y*.57,uDive.y*.21)+vWaterP.y*.45;
            float lens=sin(wave.x+1.4*sin(wave.y*1.32))+sin(wave.y+1.75*cos(wave.x*.8+uDive.y*.19));
            float band=exp(-5.8*abs(lens));
            float lit=clamp(normalize(normal * mat3(viewMatrix)).y+.33,0.,1.);
            outgoingLight*=(1.+wet*uSoft*lit*(.54*band-.075));
            outgoingLight=mix(outgoingLight,vec3(.028,.19,.25)*uSoft,.095*wet);
          }
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'soft' + name;
  };
  const all = []; // 換種類時要改形狀的：原來的形狀第一次換的時候記下來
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
    for (const side of g.part === 'chick' ? [] : sidesOf(g)) {
      const m = new THREE.Mesh(geoOf(g, side === -1), matOf(g.mat, g.col !== undefined));
      m.castShadow = m.receiveShadow = true;
      const s = slotOf(g.part, side, [g.ex[0], g.ex[1], g.ex[2] * (side || 1)]);
      s.meshes.push(m);
      s.hold.add(m);
      all.push({m, part: g.part, mat: g.mat, side, gi: META.groups.indexOf(g)});
      if (g.part === 'wings') wing.skin.push({m, f: -(side || 1)});
      if (g.part === 'wingBones') wing.bone.push({m, f: -(side || 1)});
      if (['head', 'beak', 'eyes', 'belly', 'back'].includes(g.part)) bend.outer.push({m});
      else if (!NO_BEND.includes(g.part)) bend.inner.push({m});
    }
  // ---- 短絨毛：頭上像絲絨，身體上短短一層貼著往下倒 ----
  const furs = [], furM = {};
  const COAT = {head: {crown: 0.88, n: 12, dens: 1150, lay: 0.75, long: 2.6, root: 0.60, tip: 1.22, curl: 1.6}, body: {n: 9, dens: 820, lay: 0.85, long: 3.0, root: 0.80, tip: 1.05, curl: 2.0}};
  for (const s of slot.values())
    for (const m of [...s.meshes]) {
      const o = all.find((v) => v.m === m);
      if (!((o.mat === 'feather' && ['head', 'belly', 'back'].includes(o.part)) || o.mat === 'white_feather' || (o.part === 'head' && o.mat === 'black_feather' && META.groups[o.gi].name === 'head'))) continue;
      const kind = o.part === 'head' ? 'head' : 'body', G = m.geometry, p = G.attributes.position.array, n = p.length / 3, len = new Float32Array(n), nv = META.groups[o.gi].nv;
      for (let i = 0; i < Math.min(n, nv); i++) {
        const x = p[i * 3], y = p[i * 3 + 1];
        // 頭和身體的接縫：那一圈的毛長一點，往下蓋過去
        let near = 1;
        for (const q of G.userData.seam || []) near = Math.min(near, Math.hypot(x - q[0], y - q[1], p[i * 3 + 2] - q[2]));
        if (kind === 'head') len[i] = 0.007 * (1 - ss01(near / 0.03)) + (o.mat === 'black_feather' ? 0.0016 : 0.0024 + 0.0014 * ss01((0.15 - x) / 0.12)) * ss01((Math.hypot(x - 0.1454, y - 0.9915) - 0.0075) / 0.009);
        else len[i] = 0.0040 + 0.0035 * (1 - ss01((y - 0.05) / 0.15));
      }
      G.setAttribute('aLen', new THREE.BufferAttribute(len, 1));
      G.setAttribute('aRest', G.attributes.plumeP);
      const key = kind + o.mat;
      if (!furM[key]) {
        const c = m.material.clone();
        (c.onBeforeCompile = m.material.onBeforeCompile), (c.customProgramCacheKey = m.material.customProgramCacheKey);
        furM[key] = furry(c, COAT[kind]);
      }
      const im = coat(G, furM[key], COAT[kind].n);
      s.meshes.push(im);
      s.hold.add(im);
      furs.push({im, m, n: COAT[kind].n, layers: furM[key].userData.setLayers});
    }
  // ---- 羽片 ----
  const feathers = [];
  const uFar = {value: 0}; // 1＝離得很遠：羽片不看單根羽絲，用平均的顏色和身體的方向
  const geos = [cardGeo(0), cardGeo(1), cardGeo(2)];
  const M4 = new THREE.Matrix4(), sP = [0, 0, 0], sN = [0, 0, 0], sT = [0, 0, 0];
  const vT = new THREE.Vector3(), vN = new THREE.Vector3(), vB = new THREE.Vector3(), vP = new THREE.Vector3(), col = new THREE.Color();
  for (const g of META.cards)
    for (const side of g.part === 'chick' ? [] : sidesOf(g)) {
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
          sh.uniforms.uFar = g.part === 'down' ? uFar : {value: 1}; // 身上的羽片只留輪廓那一圈：靠近時一片片長出來會像鱗片，質感交給絨毛；剝開後的底絨才長出來
          sh.uniforms.uKeep = {value: g.name === 'fur_bill' ? 1 : 0}; // 嘴巴根部的短毛一直留著
          sh.uniforms.uRim = {value: g.part === 'wings' ? 0 : 1}; // 翅膀邊緣是平滑的，遠看不要一點一點翹出來
          sh.uniforms.uAvg = {value: [0.93, 0.4, 0.85][kind]};
          sh.vertexShader = 'uniform float uGrow; uniform float uFar; uniform float uKeep; uniform float uRim;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mix(objectNormal, vec3(0.0, 1.0, 0.0), uFar);').replace('#include <begin_vertex>', `#include <begin_vertex>
            transformed *= uGrow * mix(1., .34, uKeep);`)
            .replace('#include <project_vertex>', `#include <project_vertex>
            {
              // 離得遠：正對鏡頭的羽片收起來（只看貼圖，才不會一粒一粒的）；輪廓那一圈每撮毛都轉過來面對鏡頭，從身體往外翹
              vec3 root = (modelViewMatrix * instanceMatrix[3]).xyz;
              vec3 vT = mat3(modelViewMatrix) * instanceMatrix[0].xyz, vN = normalize(mat3(modelViewMatrix) * instanceMatrix[1].xyz), vB = mat3(modelViewMatrix) * instanceMatrix[2].xyz;
              float L = length(vT), W = length(vB);
              vec3 V = normalize(-root);
              float edge = (1.0 - smoothstep(0.08, 0.42, abs(dot(vN, V)))) * uGrow * uRim;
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
          for (let q = 0; q < 3; q++) (sP[q] = pos[i * 3 + q]), (sN[q] = nor[i * 3 + q] / 127), (sT[q] = tan[i * 3 + q] / 127);
          settle(g.part, g.name === 'fur_leg', sP, sN, sT);
          vN.set(sN[0], sN[1], sN[2] * f).normalize();
          vT.set(sT[0], sT[1], sT[2] * f);
          vT.addScaledVector(vN, -vT.dot(vN)).normalize();
          vB.crossVectors(vT, vN);
          const L = (sz[i * 2] / 255) * g.smax[0], W = (sz[i * 2 + 1] / 255) * g.smax[1];
          vP.set(sP[0], sP[1], sP[2] * f).addScaledVector(vN, 0.0002);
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
        all.push({m: im, inst: true, part: g.part, side, ids, card: META.cards.indexOf(g), dark: kind === 1});
        if (g.part === 'wings') wing.skin.push({m: im, inst: true, f: -f});
        if (['head', 'belly', 'back'].includes(g.part)) bend.outer.push({m: im, inst: true});
        else if (g.part === 'down') bend.inner.push({m: im, inst: true});
      }
    }
  // 寶寶：站在大人腳背上，和大人面對同一邊
  const chick = makeChick();
  chick.group.position.set(0.146, 0.037, 0);
  {
    const s = slotOf('chick', 0, [0.30, 0.02, 0]);
    s.meshes.push(...chick.meshes);
    s.hold.add(chick.group);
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
  let Y0 = 0.48, Y1 = 0.915, YH = 0.70, CX = 0.015, CS = 0.02;
  const N = 64;
  const cx = (y) => CX + (y - Y0) * CS; // 彎的時候長度不變的那條線：偏後面一點，後頸才不會擠在一起
  const sm = (k) => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k));
  /** 高度比例 k 的地方彎了幾成：大部分由身體上段慢慢彎，剩下的由頭和脖子交接的地方轉 */
  const share = (k) => 0.65 * sm(k) + 0.35 * sm((k * (Y1 - Y0) + Y0 - YH) / (Y1 - YH));
  const turnAt = (k) => sm((k - 0.6) / 0.4); // 轉頭主要是脖子在轉，肩膀只帶一點
  // 每一段高度一組：3×3 轉多少 ＋ 那一段中心移到哪裡。順序是點頭 → 轉頭 → 側傾 → 整條彎
  const NK = 12, neck = new Float32Array((N + 1) * NK), FN = 1024, fine = new Float32Array((FN + 1) * NK);
  const nm = new THREE.Matrix4(), nr = new THREE.Matrix4(), nt = new THREE.Vector3(), nc = new THREE.Vector3();
  /** [彎, 轉, 側傾, 點頭] */
  const setPath = ([A, yaw, roll, nod]) => {
    const dy = (Y1 - Y0) / N;
    nc.set(cx(Y0), Y0, 0);
    for (let i = 0; i <= N; i++) {
      const k = i / N, up = turnAt(k);
      nm.makeRotationZ(A * share(k)).multiply(nr.makeRotationX(roll * sm(k))).multiply(nr.makeRotationY(yaw * up)).multiply(nr.makeRotationZ(nod * sm((k - 0.58) / 0.42)));
      const e = nm.elements, o = i * NK;
      for (let r = 0; r < 3; r++) (neck[o + r * 4] = e[r]), (neck[o + r * 4 + 1] = e[r + 4]), (neck[o + r * 4 + 2] = e[r + 8]), (neck[o + r * 4 + 3] = nc.getComponent(r));
      nc.add(nt.set(CS * dy, dy, 0).applyMatrix4(nm));
    }
    // 切細成 1024 段，每一點直接查最近的一段，不用再內插
    for (let j = 0; j <= FN; j++) {
      const f = (j / FN) * N, i = Math.min(N - 1, f | 0), t = f - i, o = i * NK;
      for (let q = 0; q < NK; q++) fine[j * NK + q] = neck[o + q] + (neck[o + q + NK] - neck[o + q]) * t;
    }
  };
  const nk = new Float32Array(NK);
  /** 高度 y 的那一段：寫進 nk */
  const at = (y) => {
    const f = Math.min(N - 1e-4, Math.max(0, ((y - Y0) / (Y1 - Y0)) * N)), i = f | 0, t = f - i, o = i * NK;
    for (let q = 0; q < NK; q++) nk[q] = neck[o + q] + (neck[o + q + NK] - neck[o + q]) * t;
  };
  const put = (a, o, x, y, z, h) => {
    a[o] = nk[0] * x + nk[1] * y + nk[2] * z + (h ? nk[3] : 0);
    a[o + 1] = nk[4] * x + nk[5] * y + nk[6] * z + (h ? nk[7] : 0);
    a[o + 2] = nk[8] * x + nk[9] * y + nk[10] * z + (h ? nk[11] : 0);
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
    const s = b.src, st = b.inst ? 16 : 3, po = b.inst ? 12 : 0, n = b.ids.length;
    if (!b.loc) {
      // 每一點在哪一段、離中心多遠：形狀不變就不用再算
      b.loc = new Float32Array(n * 3);
      b.seg = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        const o = b.ids[i] * st + po, y = s[o + 1];
        b.loc[i * 3] = s[o] - cx(Math.min(y, Y1));
        b.loc[i * 3 + 1] = Math.max(0, y - Y1);
        b.loc[i * 3 + 2] = s[o + 2];
        b.seg[i] = Math.round(Math.min(1, (y - Y0) / (Y1 - Y0)) * FN) * NK;
      }
    }
    const {ids, loc, seg} = b, m = fine;
    const a = b.inst ? b.m.instanceMatrix.array : b.m.geometry.attributes.position.array, nn = b.inst ? null : b.m.geometry.attributes.normal.array, ns = b.nsrc;
    for (let i = 0; i < n; i++) {
      const g = seg[i], o = ids[i] * st, l = i * 3, x = loc[l], y = loc[l + 1], z = loc[l + 2];
      const m0 = m[g], m1 = m[g + 1], m2 = m[g + 2], m4 = m[g + 4], m5 = m[g + 5], m6 = m[g + 6], m8 = m[g + 8], m9 = m[g + 9], m10 = m[g + 10];
      a[o + po] = m0 * x + m1 * y + m2 * z + m[g + 3];
      a[o + po + 1] = m4 * x + m5 * y + m6 * z + m[g + 7];
      a[o + po + 2] = m8 * x + m9 * y + m10 * z + m[g + 11];
      if (nn) {
        const X = ns[o], Y = ns[o + 1], Z = ns[o + 2];
        nn[o] = m0 * X + m1 * Y + m2 * Z;
        nn[o + 1] = m4 * X + m5 * Y + m6 * Z;
        nn[o + 2] = m8 * X + m9 * Y + m10 * Z;
      } else
        for (let q = o; q < o + 12; q += 4) {
          const X = s[q], Y = s[q + 1], Z = s[q + 2];
          a[q] = m0 * X + m1 * Y + m2 * Z;
          a[q + 1] = m4 * X + m5 * Y + m6 * Z;
          a[q + 2] = m8 * X + m9 * Y + m10 * Z;
        }
    }
    if (b.inst) b.m.instanceMatrix.needsUpdate = true;
    else b.m.geometry.attributes.position.needsUpdate = b.m.geometry.attributes.normal.needsUpdate = true;
  };
  let doneOut = [0, 0, 0, 0], doneIn = [0, 0, 0, 0], morph = null; // morph：正在從一種變成另一種，這時脖子和翅膀先不動
  const far = (a, b) => a.some((v, i) => Math.abs(v - b[i]) >= 0.002);
  const sh = [0, 0, 0];
  /** 彎脖子 A（正的抬頭）、轉頭 yaw、側傾 roll、只有頭點 nod；inner＝裡面的骨頭也要跟著 */
  const setBend = (A, inner, yaw = 0, roll = 0, nod = 0) => {
    if (morph) return;
    const v = [A, yaw, roll, nod].map((x) => (Math.abs(x) < 0.002 ? 0 : x));
    const doOut = far(v, doneOut), doIn = inner && far(v, doneIn);
    if (!doOut && !doIn) return;
    setPath(v);
    if (doOut) {
      for (const b of bend.outer) apply(b);
      doneOut = v;
    }
    // 翅膀整支跟著肩膀那一段身體走：位置照身體算，轉頭時肩膀轉多少翅膀就轉多少，才不會在身上滑開
    at(WY);
    const ky = (WY - Y0) / (Y1 - Y0);
    for (const id of ['wings', 'wingBones']) for (const w of pivots[id]) {
      const z = (w.z0 ??= Math.sign(w.g.position.z));
      put(sh, 0, WX - cx(WY), 0, z * Math.abs(WZ), true);
      w.g.position.set(...sh);
      w.g.rotation.set(v[2] * sm(ky) * 0.5, v[1] * turnAt(ky), 0);
    }
    if (doIn) {
      for (const b of bend.inner) apply(b);
      doneIn = v;
    }
  };
  // ---- 翅膀：從肩膀到翼尖切成很多小段，每段各自轉一點，整支才會彎、會扭（只算 z 是正的那一邊，f＝1；另一邊鏡射） ----
  const WN = 72;
  let WY1 = 0.28, [WX, WY] = PIVOT.wings, WZ = -PIVOT.wings[2];
  const stOf = (y) => Math.min(WN, Math.max(0, ((WY - y) / (WY - WY1)) * WN));
  // 翅膀的中線：每一段取前後緣、內外面的中間
  const mid = [], slope = [];
  const findMid = () => {
    mid.length = slope.length = 0;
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
    // 收著的時候翅膀根部是斜斜往外的，張開時要拉直，記下每一段斜多少
    mid.forEach((_, i) => {
      const a = mid[Math.max(0, i - 2)], b = mid[Math.min(WN, i + 2)];
      slope.push(Math.atan2(b.z - a.z, a.y - b.y));
    });
  };
  const initWing = (w) => {
    const a = w.inst ? w.m.instanceMatrix.array : w.m.geometry.attributes.position.array, st = w.inst ? 16 : 3, oy = w.inst ? 13 : 1;
    w.src = a.slice();
    w.at = new Float32Array(a.length / st);
    for (let i = 0; i < w.at.length; i++) w.at[i] = stOf(a[i * st + oy]);
    w.m.frustumCulled = false;
    if (w.inst) {
      if (!w.set) w.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      w.set = true;
    } else {
      const G = w.m.geometry;
      w.nsrc = G.attributes.normal.array.slice();
      G.setAttribute('rest', new THREE.BufferAttribute(w.src, 3));
      G.setAttribute('restN', new THREE.BufferAttribute(w.nsrc, 3));
      G.boundingSphere = new THREE.Sphere(new THREE.Vector3(WX, WY, WZ * w.f), 0.62); // 點得到的範圍：翅膀伸到哪都算
    }
  };
  const initWings = () => {
    findMid();
    for (const w of [...wing.skin, ...wing.bone]) initWing(w);
  };
  initWings();
  const segs = {1: new Float32Array((WN + 1) * 12), '-1': new Float32Array((WN + 1) * 12)}; // 每段：3×3 轉多少 ＋ 位移
  const wq = new THREE.Quaternion(), wp = new THREE.Vector3(), wd = new THREE.Vector3(), wm = new THREE.Matrix4();
  const segOf = (turn, side) => {
    const seg = segs[side];
    wp.set(WX, WY, WZ);
    wd.copy(mid[0]).sub(wp);
    for (let i = 0; i <= WN; i++) {
      turn(i / WN, wq, slope[i], side);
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
  };
  /** turn(s, q, slope, side)：把離肩膀 s（0～1）那一段要轉的角度寫進 q，side 1＝右邊、-1＝左邊（左邊會自己鏡射）；inner＝骨頭也要動（看得到的時候才算） */
  const setWings = (turn, inner) => {
    if (morph) return;
    for (const f of [1, -1]) segOf(turn, f);
    const t = new Float32Array(12);
    for (const w of inner ? [...wing.skin, ...wing.bone] : wing.skin) {
      const seg = segs[w.f], s = w.src, f = w.f, n = w.at.length, a = w.inst ? w.m.instanceMatrix.array : w.m.geometry.attributes.position.array, nn = w.inst ? null : w.m.geometry.attributes.normal.array, ns = w.nsrc;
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
  // ---- 腿：游泳時往後收。褲管縮進身體、下面收窄，腳移到褲管中間，不會看到切平的底 ----
  const legs = all.filter((o) => o.part === 'belly' && (o.mat === 'white_feather' || (o.inst && META.cards[o.card].name === 'fur_leg'))).map((o) => ({o}));
  const ankles = all.filter((o) => o.part === 'feet' && o.mat === 'foot').map((o) => ({o})); // 腳踝上面那一段平常藏在褲管裡，腳往後轉時要收掉
  let legK = 0, ankK = 0, legMoved = false, LEG = {top: 0.21, low: 0.03, s: 1};
  /** 腳踝在哪裡（站好的時候） */
  const footRest = (f) => (f.rest ||= f.g.position.clone());
  // 腳掌長度、腳踝位置因種類而異。把腳趾與爪尖旋轉後的最低點存成表，避免每一幀重算。
  const soles = new Map();
  const footLift = (angle) => {
    if (!angle || morph) return 0;
    let table = soles.get(species);
    if (!table) {
      const pivot = footRest(pivots.feet[0]);
      table = new Float32Array(41);
      for (let i = 0; i < table.length; i++) {
        const a = (i - 28) / 55, sn = Math.sin(a), cs = Math.cos(a);
        let low = Infinity;
        for (const m of parts.feet.meshes) {
          const pos = m.geometry.attributes.position.array;
          for (let j = 0; j < pos.length; j += 3)
            low = Math.min(low, (pos[j] - pivot.x) * sn + (pos[j + 1] - pivot.y) * cs);
        }
        table[i] = low;
      }
      soles.set(species, table);
    }
    const u = THREE.MathUtils.clamp(angle * 55 + 28, 0, 40), i = Math.min(39, Math.floor(u));
    return table[28] - THREE.MathUtils.lerp(table[i], table[i + 1], u - i);
  };
  /** k：游泳時收幾成；off：[{side, x, y, z}] 走路時每隻腳離開原位多少，褲管下面跟著拉過去 */
  const setLegs = (k, off = null) => {
    if (k < 0.002) k = 0;
    const same = Math.abs(k - legK) < 0.002;
    if (morph || (same && !off && !legMoved)) return;
    const kA = Math.max(k, off ? 0.85 : 0), swim = Math.abs(kA - ankK) > 0.002; // 走路時腳掌會翹，腳踝上段也要收，才不會穿出褲管
    ankK = kA;
    legK = k;
    legMoved = !!off;
    const {top, low, s} = LEG, f0 = pivots.feet[0], r0 = footRest(f0);
    const cx = r0.x + 0.008 * s, cz = Math.abs(r0.z), up = 0.045 * s * k;
    for (const l of legs) {
      const {o} = l, st = o.inst ? 16 : 3, at = o.inst ? 12 : 0, B = o.inst ? o.m.instanceMatrix : o.m.geometry.attributes.position, a = B.array;
      l.src ||= a.slice();
      const d = off?.find((v) => v.side === (o.side || 1)), c = -cz * Math.sign(o.side); // 模型檔裡的那一邊 z 是負的
      for (let i = at; i < a.length; i += st) {
        const x = l.src[i], y = l.src[i + 1], z = l.src[i + 2], g = 1 - ss01((y - low) / (top - low)), t = k * g;
        a[i] = cx - 0.030 * s * t + (x - cx) * (1 - 0.42 * t);
        a[i + 1] = y + up + 0.022 * s * t;
        a[i + 2] = c + (z - c) * (1 - 0.36 * t);
        if (d) (a[i] += d.x * g), (a[i + 1] += d.y * g), (a[i + 2] += d.z * g);
      }
      B.needsUpdate = true;
    }
    if (swim)
      for (const l of ankles) {
        const B = l.o.m.geometry.attributes.position, a = B.array, cut = 0.046 * s;
        l.src ||= a.slice();
        for (let i = 0; i < a.length; i += 3) {
          const x = l.src[i], y = l.src[i + 1], over = Math.max(0, y - cut), t = kA * ss01(over / (0.02 * s));
          a[i] = x + (r0.x - 0.004 * s - x) * 0.35 * t;
          a[i + 1] = y - over * 0.9 * kA;
        }
        B.needsUpdate = true;
      }
    for (const f of pivots.feet) {
      const r = footRest(f), d = off?.find((v) => v.side === f.side);
      f.g.position.set(r.x + 0.012 * s * k + (d?.x || 0), r.y + up + (d?.y || 0), r.z + (d?.z || 0));
    }
  };
  // 腿的骨頭和肌肉：腳骨整塊跟著腳轉，往上越靠近膝蓋動得越少
  const legIn = all.filter((o) => (o.part === 'legBones' || o.part === 'legMuscle') && !o.inst).map((o) => ({o}));
  const lv = new THREE.Vector3();
  let legInMoved = false;
  const setLegBones = (on) => {
    if (morph || (!on && !legInMoved)) return;
    legInMoved = on;
    const s = LEG.s, knee = LEG.top + 0.09;
    for (const l of legIn) {
      const {o} = l, B = o.m.geometry.attributes.position, a = B.array;
      l.src ||= a.slice();
      if (!on) a.set(l.src);
      else {
        const f = pivots.feet.find((v) => v.side === (o.side || 1)), r = footRest(f), p = f.g.position, q = f.g.quaternion;
        const dx = p.x - r.x, dy = p.y - r.y, dz = p.z - r.z;
        for (let i = 0; i < a.length; i += 3) {
          const x = l.src[i], y = l.src[i + 1], z = l.src[i + 2], foot = 1 - ss01((y - 0.055 * s) / (0.05 * s)), g = 1 - ss01((y - LEG.low) / (knee - LEG.low));
          lv.set(x - r.x, y - r.y, z - r.z).applyQuaternion(q).add(p);
          a[i] = x + dx * g + (lv.x - x - dx * g) * foot;
          a[i + 1] = y + dy * g + (lv.y - y - dy * g) * foot;
          a[i + 2] = z + dz * g + (lv.z - z - dz * g) * foot;
        }
      }
      B.needsUpdate = true;
    }
  };
  // 彎脖子時包圍盒不重算：先放大一點，頭才不會在畫面邊緣被當成看不到
  for (const b of bend.outer) b.m.frustumCulled = false;

  // ---- 換一種企鵝：骨頭、內臟、羽片照比例拉一拉；嘴巴、腳、花紋換成那一種的 ----
  const P3 = [0, 0, 0], N3 = [0, 0, 0], T3 = [0, 0, 0];
  const vA = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3();
  const texOf = {emperor: T};
  const EMPTY = () => {
    const g = new THREE.BufferGeometry(); // 這一種沒有這塊（嘴側的橘色片）：三個點疊在一起，看不到
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3));
    return g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  };
  let species = 'emperor';
  /** 把一塊網格照 warp 改形狀（從原來的 P、N 算到 a、b） */
  const warpGeo = (W, part, P, Q, a, b) => {
    for (let i = 0; i < P.length; i += 3) {
      for (let q = 0; q < 3; q++) (P3[q] = P[i + q]), (N3[q] = Q[i + q]);
      W?.pt(part, P3, N3);
      for (let q = 0; q < 3; q++) (a[i + q] = P3[q]), (b[i + q] = N3[q]);
    }
  };
  const wp0 = (o) => (o.part === 'belly' && (o.mat === 'white_feather' || (o.inst && META.cards[o.card].name === 'fur_leg')) ? 'legs' : o.part); // 褲管算在肚子裡，但大小跟著腳
  const isSkin = (o) => ['foot', 'claw', 'beak', 'beak_plate'].includes(o.mat);
  const lin3 = (o) => new THREE.Color().setRGB(...o);
  // 嘴巴裡的骨頭：身材照比例變了以後，還要照這一種自己的嘴（多長、多厚、往哪裡彎）貼進去，不然透視時會凸到嘴巴外面
  const BN = 14;
  const billShape = (arrs) => {
    let x0 = 9, x1 = -9;
    for (const a of arrs) for (let i = 0; i < a.length; i += 3) if (a[i + 1] > 0.5) (x0 = Math.min(x0, a[i])), (x1 = Math.max(x1, a[i]));
    const lo = new Array(BN + 1).fill(9), hi = new Array(BN + 1).fill(-9), wz = new Array(BN + 1).fill(0);
    for (const a of arrs)
      for (let i = 0; i < a.length; i += 3) {
        if (a[i + 1] < 0.5) continue; // 空的零件
        const u = ((a[i] - x0) / (x1 - x0)) * BN;
        for (const k of [Math.floor(u), Math.ceil(u)]) (lo[k] = Math.min(lo[k], a[i + 1])), (hi[k] = Math.max(hi[k], a[i + 1])), (wz[k] = Math.max(wz[k], Math.abs(a[i + 2])));
      }
    for (let k = 1; k <= BN; k++) if (hi[k] < 0) (lo[k] = lo[k - 1]), (hi[k] = hi[k - 1]), (wz[k] = wz[k - 1]);
    return {x0, x1, c: lo.map((v, k) => (v + hi[k]) / 2), h: lo.map((v, k) => Math.max(0.001, (hi[k] - v) / 2)), w: wz.map((v) => Math.max(0.001, v))};
  };
  const fitBill = () => {
    const bill = all.filter((o) => o.part === 'beak' && !o.inst);
    const E = billShape(bill.map((o) => o.src)), D = billShape(bill.map((o) => o.m.geometry.attributes.position.array));
    const at = (t, u) => {
      const v = Math.min(BN - 1e-3, Math.max(0, u * BN)), i = v | 0;
      return t[i] + (t[i + 1] - t[i]) * (v - i);
    };
    for (const o of all) {
      if (o.part !== 'skull' || o.inst) continue;
      const s = o.src, B = o.m.geometry.attributes.position, a = B.array;
      for (let i = 0; i < a.length; i += 3) {
        const u = (s[i] - E.x0) / (E.x1 - E.x0), k = ss01(u / 0.4), v = Math.max(0.2, u), sq = (t) => Math.min(1.5, Math.max(0.5, at(D[t], v) / at(E[t], v)));
        if (!k) continue;
        const x = D.x0 + Math.min(u, 0.985) * (D.x1 - D.x0), y = at(D.c, v) + (s[i + 1] - at(E.c, v)) * sq('h'), z = s[i + 2] * sq('w');
        (a[i] += (x - a[i]) * k), (a[i + 1] += (y - a[i + 1]) * k), (a[i + 2] += (z - a[i + 2]) * k);
      }
      B.needsUpdate = true;
      o.m.geometry.computeBoundingSphere();
    }
  };
  const setSpecies = (id, B) => {
    if (id === species) return;
    // 先回到站好、翅膀收著的樣子，再換
    setBend(0, true);
    setLegs(0);
    setLegBones(false);
    const W = makeWarp(id), F = FILES[id], M = F?.meta;
    chick.setKind(id);
    for (const o of all) {
      if (o.inst) {
        const a = o.m.instanceMatrix.array, c = o.m.instanceColor.array;
        const w = wing.skin.find((x) => x.m === o.m);
        if (!o.src) (o.src = (w ? w.src : a).slice()), (o.csrc = c.slice());
        const s = o.src;
        const card = M?.cards.find((k, i) => k.name === META.cards[o.card].name && k.n === META.cards[o.card].n);
        const cc = card && arr(Uint8Array, card.col, card.n * 3, B);
        for (let i = 0; i < o.ids.length; i++) {
          const m = i * 16;
          if (!W) for (let q = 0; q < 16; q++) a[m + q] = s[m + q];
          else {
            const L = Math.hypot(s[m], s[m + 1], s[m + 2]), Z = Math.hypot(s[m + 8], s[m + 9], s[m + 10]);
            for (let q = 0; q < 3; q++) (P3[q] = s[m + 12 + q]), (T3[q] = s[m + q] / L), (N3[q] = s[m + 4 + q] / L);
            W.pt(wp0(o), P3, N3, T3);
            vC.set(...N3).normalize();
            vA.set(...T3).addScaledVector(vC, -vC.dot(vA)).normalize();
            vD.crossVectors(vA, vC);
            const k = W.J.k * (o.part === 'tail' ? 1.25 : 1) * (id === 'little' && META.cards[o.card].name === 'fur_bill' ? 0.01 : 1); // 小藍嘴角的白毛太大片，像鱗，不要
            for (let q = 0; q < 3; q++) (a[m + q] = vA.getComponent(q) * L * k), (a[m + 4 + q] = vC.getComponent(q) * L * k), (a[m + 8 + q] = vD.getComponent(q) * Z * k), (a[m + 12 + q] = P3[q]);
          }
          const j = o.ids[i];
          for (let q = 0; q < 3; q++) c[i * 3 + q] = cc ? toLin(cc[j * 3 + q] / 255) : o.csrc[i * 3 + q];
          if (cc && o.dark) {
            // 皇帝背上用深色羽片的地方，這一種可能是白的：把顏色補亮，才不會變成一點一點黑
            const g = 1 + 2.2 * ss01((c[i * 3 + 1] - 0.12) / 0.3);
            for (let q = 0; q < 3; q++) c[i * 3 + q] *= g;
          }
        }
        o.m.instanceMatrix.needsUpdate = o.m.instanceColor.needsUpdate = true;
      } else {
        const w = [...wing.skin, ...wing.bone].find((x) => x.m === o.m);
        const G0 = (o.geo ||= o.m.geometry);
        if (!o.src) (o.src = (w ? w.src : G0.attributes.position.array).slice()), (o.nsrc = (w ? w.nsrc : G0.attributes.normal.array).slice());
        let G = G0;
        if (isSkin(o)) {
          // 嘴巴和腳：每一種有自己的一塊
          if (M) {
            const g = M.groups.find((k) => k.part === o.part && k.mat === o.mat);
            o.own?.dispose();
            G = o.own = g ? geoOf(g, o.side === -1, B) : EMPTY();
            const P = G.attributes.position.array, Q = G.attributes.normal?.array;
            if (Q) warpGeo(W, wp0(o), P, Q, P, Q);
          } else warpGeo(null, o.part, o.src, o.nsrc, G.attributes.position.array, G.attributes.normal.array);
          o.m.geometry = G;
        } else warpGeo(W, wp0(o), o.src, o.nsrc, G.attributes.position.array, G.attributes.normal.array);
        for (const k of ['position', 'normal']) if (G.attributes[k]) G.attributes[k].needsUpdate = true;
        // 翅膀外面那一面的深色、尾巴的顏色
        if (o.mat === 'flipper') {
          const c = G.attributes.color;
          o.csrc ||= c.array.slice();
          const t = M?.wing;
          for (let i = 0; i < c.array.length; i += 3) {
            const s = o.csrc, l = s[i + 1], k = t ? 1 - ss01((l - 0.05) / 0.3) : 0; // 原來是深色的地方才換
            for (let q = 0; q < 3; q++) c.array[i + q] = s[i + q] * (1 - k) + (k ? t[q] * k : 0);
          }
          c.needsUpdate = true;
        }
        // 尾巴、眼皮、嘴巴根部那一圈的底色（app.js 變淡時會從 userData.base.color 算，要一起改）
        if (o.part === 'tail' || (o.part === 'head' && o.mat === 'black_feather')) {
          const m = o.m.material, b = m.userData.base;
          m.userData.c0 ||= m.userData.c0 || (b?.color || m.color).clone();
          const c = !M ? m.userData.c0 : o.part === 'tail' ? lin3(M.tail) : id === 'little' ? new THREE.Color('#3c4b5a') : m.userData.c0;
          b?.color?.copy(c);
          m.color.copy(c);
        }
        if (!w) G.computeBoundingSphere();
      }
    }
    // 貼圖
    if (!texOf[id]) texOf[id] = {feather: loadTex(F.feather, true), skin: loadTex(F.skin, true), skinN: loadTex(F.skinN)};
    const X = texOf[id];
    for (const o of all) {
      const m = o.m.material;
      if (o.mat === 'feather') m.map = X.feather;
      if (isSkin(o)) (m.map = X.skin), (m.normalMap = X.skinN);
    }
    // 轉軸、脖子、翅膀的中線跟著變
    const at = (part, p) => {
      p = p.slice();
      W?.pt(part, p);
      return p;
    };
    for (const pid of ['wings', 'wingBones', 'feet'])
      for (const p of pivots[pid]) {
        const [x, y, z] = at(pid, PIVOT[pid]);
        p.g.position.set(x, y, z * p.side);
        p.g.children[0].position.set(-x, -y, -z * p.side);
      }
    [WX, WY, WZ] = at('wings', PIVOT.wings);
    WZ = -WZ;
    WY1 = at('wings', [0, 0.28, 0])[1];
    const c0 = at('head', [0.015, 0.48, 0]), c1 = at('head', [0.0237, 0.915, 0]);
    (Y0 = c0[1]), (Y1 = c1[1]), (YH = at('head', [0, 0.7, 0])[1]), (CX = c0[0]), (CS = (c1[0] - c0[0]) / (Y1 - Y0));
    if (M) fitBill();
    for (const b of [...bend.outer, ...bend.inner]) b.src = b.nsrc = b.loc = null;
    doneOut = [0, 0, 0, 0];
    doneIn = [0, 0, 0, 0];
    initWings();
    for (const l of [...legs, ...ankles]) l.src = null;
    for (const f of pivots.feet) f.rest = null;
    LEG = {top: at('legs', [0, 0.21, 0])[1], low: at('legs', [0, 0.03, 0])[1], s: SHAPE[id]?.foot || 1};
    species = id;
  };
  // ---- 慢慢變：記下現在每一點的位置和顏色，換好之後從那裡一點一點移到新的位置 ----
  const OUTER = ['head', 'beak', 'eyes', 'belly', 'back', 'wings', 'tail', 'feet'];
  const keep = (o, k, a) => {
    if (!a) return (o[k] = null);
    if (o[k]?.length !== a.length) o[k] = new Float32Array(a.length);
    o[k].set(a);
    return o[k];
  };
  const mixTo = (a, f, t, e) => {
    for (let i = 0; i < a.length; i++) a[i] = f[i] + (t[i] - f[i]) * e;
  };
  const geoData = (G) => ({p: G.attributes.position.array.slice(), n: G.attributes.normal.array.slice(), c: G.attributes.color?.array.slice(), u: G.attributes.uv.array.slice(), i: G.index?.array});
  const boxOf = (p) => {
    const b = [9, 9, 9, -9, -9, -9];
    for (let i = 0; i < p.length; i++) (b[i % 3] = Math.min(b[i % 3], p[i])), (b[(i % 3) + 3] = Math.max(b[(i % 3) + 3], p[i]));
    return b;
  };
  /** A 的每一點在 B 上對到哪一點：兩個都先拉成一樣大（bA、bB 是各自的範圍）再找最近、朝向也差不多的 */
  const nearest = (A, bA, B, bB) => {
    const unit = (D, b) => Float32Array.from(D.p, (v, i) => (v - b[i % 3]) / (b[(i % 3) + 3] - b[i % 3] || 1));
    const a = unit(A, bA), b = unit(B, bB), r = new Uint32Array(a.length / 3);
    for (let i = 0; i < a.length; i += 3) {
      let best = 1e9;
      for (let j = 0; j < b.length; j += 3) {
        const x = a[i] - b[j], y = a[i + 1] - b[j + 1], z = a[i + 2] - b[j + 2];
        let d = x * x + y * y + z * z;
        if (d < best && (d += 0.01 * (1 - A.n[i] * B.n[j] - A.n[i + 1] * B.n[j + 1] - A.n[i + 2] * B.n[j + 2])) < best) (best = d), (r[i / 3] = j / 3);
      }
    }
    return r;
  };
  /** 嘴巴、腳：兩種的三角形不一定一樣，變的時候另外用一塊「每個角都分開」的網格 */
  const skinMorph = (o, F, D, bF, bD) => {
    const base = D.i ? D : F, n = base.i.length, sink = 0.006;
    const v = {};
    for (const k of ['fp', 'fn', 'fc', 'tp', 'tn', 'tc', 'uvPrev']) v[k] = new Float32Array(n * 3);
    v.uv = new Float32Array(n * 2);
    const same = F.i && D.i && o.part === 'feet' && F.i.length === D.i.length; // 腳是同一塊，角的順序也一樣
    const other = !D.i ? bD : !F.i ? bF : null; // 有一邊沒有這塊（嘴側的橘色片）：收進嘴巴裡面
    const map = same ? null : other ? nearest(base, (D.i ? bD : bF).box, other, other.box) : nearest(D, boxOf(D.p), F, boxOf(F.p));
    const put = (P, N, X, j, k, off) => {
      for (let q = 0; q < 3; q++) (P[k * 3 + q] = X.p[j * 3 + q] - X.n[j * 3 + q] * off), (N[k * 3 + q] = X.n[j * 3 + q]);
    };
    for (let k = 0; k < n; k++) {
      const j = base.i[k], m = same ? F.i[k] : map[j];
      if (!other) put(v.fp, v.fn, F, m, k, 0), put(v.tp, v.tn, D, j, k, 0);
      else if (D.i) put(v.fp, v.fn, other, m, k, sink), put(v.tp, v.tn, D, j, k, 0);
      else put(v.fp, v.fn, F, j, k, 0), put(v.tp, v.tn, other, m, k, sink);
      const f = other ? base : F, fj = other ? j : m;
      for (let q = 0; q < 3; q++) (v.fc[k * 3 + q] = f.c ? f.c[fj * 3 + q] : 1), (v.tc[k * 3 + q] = base.c ? base.c[j * 3 + q] : 1);
      for (let q = 0; q < 2; q++) (v.uv[k * 2 + q] = base.u[j * 2 + q]), (v.uvPrev[k * 3 + q] = f.u[fj * 2 + q]);
      v.uvPrev[k * 3 + 2] = !D.i ? 1 : !F.i ? -1 : 0;
    }
    const G = new THREE.BufferGeometry();
    for (const [k, a] of [['position', v.fp.slice()], ['normal', v.fn.slice()], ['color', v.fc.slice()], ['uvPrev', v.uvPrev]]) G.setAttribute(k, new THREE.BufferAttribute(a, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(v.uv, 2));
    G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.2);
    return {o, G, end: o.m.geometry, v};
  };
  const morphStep = (e) => {
    if (!morph) return;
    uMix.value = e;
    uIris.value.lerpColors(morph.iris[0], morph.iris[1], e);
    uLid.value.lerpColors(morph.iris[2], morph.iris[3], e);
    for (const o of morph.list) {
      if (o.inst) {
        mixTo(o.m.instanceMatrix.array, o.fp, o.tp, e);
        mixTo(o.m.instanceColor.array, o.fc, o.tc, e);
        o.m.instanceMatrix.needsUpdate = o.m.instanceColor.needsUpdate = true;
      } else {
        const A = o.m.geometry.attributes;
        for (const [k, f, t] of [['position', o.fp, o.tp], ['normal', o.fn, o.tn], ['color', o.fc, o.tc]]) if (f && t) mixTo(A[k].array, f, t, e), (A[k].needsUpdate = true);
      }
    }
    for (const {G, v} of morph.skin) for (const [k, f, t] of [['position', v.fp, v.tp], ['normal', v.fn, v.tn], ['color', v.fc, v.tc]]) mixTo(G.attributes[k].array, f, t, e), (G.attributes[k].needsUpdate = true);
    for (const c of morph.mats) c.b.lerpColors(c.f, c.t, e), c.m.color.copy(c.b);
  };
  const morphEnd = () => {
    if (!morph) return;
    morphStep(1);
    for (const x of morph.skin) (x.o.m.geometry = x.end), x.G.dispose();
    morph = null;
  };
  /** 換成 id，但先停在原來的樣子；之後一直叫 morphStep(0～1)，最後 morphEnd()。seeIn＝裡面也看得到 */
  const morphTo = (id, B, seeIn) => {
    morphEnd();
    if (id === species) return;
    const list = all.filter((o) => o.part !== 'chick' && (seeIn || OUTER.includes(o.part))), skin = list.filter(isSkin), rest = list.filter((o) => !isSkin(o));
    const from = new Map(skin.map((o) => [o, geoData(o.m.geometry)]));
    // 游泳時脖子彎著，肩膀跟著移了一點：算進翅膀的位置裡
    const w = pivots.wings[0].g, dx = w.position.x + w.children[0].position.x, dy = w.position.y + w.children[0].position.y;
    for (const o of rest) {
      const A = o.inst ? null : o.m.geometry.attributes, a = keep(o, 'fp', o.inst ? o.m.instanceMatrix.array : A.position.array);
      if (o.part === 'wings' || o.part === 'wingBones') for (let i = o.inst ? 12 : 0; i < a.length; i += o.inst ? 16 : 3) (a[i] += dx), (a[i + 1] += dy);
      keep(o, 'fn', A?.normal.array);
      keep(o, 'fc', o.inst ? o.m.instanceColor.array : A.color?.array);
    }
    const cols = [...new Set(rest.map((o) => o.m.material))].filter((m) => m.userData.base?.color).map((m) => ({m, b: m.userData.base.color, f: m.userData.base.color.clone()}));
    uPrev.feather.value = texOf[species].feather;
    uPrev.skin.value = texOf[species].skin;
    const was = species;
    setSpecies(id, B);
    for (const o of rest) {
      const A = o.inst ? null : o.m.geometry.attributes;
      keep(o, 'tp', o.inst ? o.m.instanceMatrix.array : A.position.array);
      keep(o, 'tn', A?.normal.array);
      keep(o, 'tc', o.inst ? o.m.instanceColor.array : A.color?.array);
    }
    const to = new Map(skin.map((o) => [o, geoData(o.m.geometry)])), bill = skin.find((o) => o.mat === 'beak');
    const bF = from.get(bill), bD = to.get(bill);
    (bF.box = boxOf(bF.p)), (bD.box = boxOf(bD.p));
    const pieces = skin.filter((o) => from.get(o).i || to.get(o).i).map((o) => skinMorph(o, from.get(o), to.get(o), bF, bD));
    for (const x of pieces) x.o.m.geometry = x.G;
    morph = {iris: [IRIS[was], IRIS[id], LID[was] || LID.all, LID[id] || LID.all].map((c) => new THREE.Color(c)), list: rest, skin: pieces, mats: cols.filter((c) => !c.f.equals(c.b)).map((c) => ({...c, t: c.b.clone()}))};
    morphStep(0);
  };
  /** 下載一種企鵝的資料（貼圖也先解好，換的時候才不會閃一下舊的花紋） */
  const coming = {};
  const loadSpecies = (id) => (coming[id] ||= fetchSpecies(id).finally(() => delete coming[id])); // 背後正在抓的，按下去就接著等同一份
  const fetchSpecies = async (id) => {
    if (id === 'emperor') return null;
    const F = FILES[id];
    const wait = (u, srgb) => new Promise((ok, no) => {
      const t = new THREE.TextureLoader().load(u, () => ok(t), undefined, no);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.wrapS = THREE.RepeatWrapping;
    });
    const [B, feather, skin, skinN] = await Promise.all([loadBin(F.bin), ...(texOf[id] ? [texOf[id].feather, texOf[id].skin, texOf[id].skinN] : [wait(F.feather, true), wait(F.skin, true), wait(F.skinN)])]);
    texOf[id] = {feather, skin, skinN};
    return B;
  };
  /** 比身高用的一隻：只有外面、沒有羽片，小張貼圖 */
  const buildSmall = async (id) => {
    const F = FILES[id], M = F?.meta, W = makeWarp(id);
    const B = F ? await loadBin(F.bin) : null;
    const wait = (u, srgb) => new Promise((ok, no) => {
      const t = new THREE.TextureLoader().load(u, () => ok(t), undefined, no);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.wrapS = THREE.RepeatWrapping;
    });
    const [feather, skin] = F ? await Promise.all([wait(F.small, true), wait(F.skin, true)]) : [T.feather, T.skin];
    const g = new THREE.Group(), own = [];
    for (const o of all) {
      if (o.inst || !['head', 'beak', 'eyes', 'belly', 'back', 'wings', 'tail', 'feet'].includes(o.part) || o.mat === 'feather_in') continue;
      const sk = isSkin(o), gg = sk && M ? M.groups.find((k) => k.part === o.part && k.mat === o.mat) : META.groups[o.gi];
      if (!gg) continue;
      const G = geoOf(gg, o.side === -1, sk && M ? B : BIN), P = G.attributes.position.array, Q = G.attributes.normal.array;
      warpGeo(W, wp0(o), P, Q, P, Q);
      let m = mats[o.mat];
      if (o.mat === 'feather' || sk) (m = m.clone()), (m.map = sk ? skin : feather), sk && M && (m.normalMap = null);
      if (o.part === 'tail' && M) (m = m.clone()), m.color.copy(lin3(M.tail));
      if (o.mat === 'flipper') {
        G.setAttribute('rest', G.attributes.position);
        G.setAttribute('restN', G.attributes.normal);
        const c = G.attributes.color.array;
        if (M) for (let i = 0; i < c.length; i += 3) {
          const k = 1 - ss01((c[i + 1] - 0.05) / 0.3);
          for (let q = 0; q < 3; q++) c[i + q] = c[i + q] * (1 - k) + M.wing[q] * k;
        }
      }
      if (m !== mats[o.mat]) (m.onBeforeCompile = mats[o.mat].onBeforeCompile), (m.customProgramCacheKey = mats[o.mat].customProgramCacheKey), own.push(m);
      if (o.mat === 'eye') {
        m = m.clone();
        eyeball(m, id);
        own.push(m);
      }
      const me = new THREE.Mesh(G, m);
      me.castShadow = me.receiveShadow = true;
      me.userData.species = id;
      g.add(me);
      own.push(G);
    }
    g.userData.own = own;
    return g;
  };
  return {root, att, parts, pieces, feathers, pivots, setBend, setWings, setLegs, setLegBones, chick, furs, footRest, footLift, uBlink, uFar, uSoft, uLook, uDive, setSpecies, morphTo, morphStep, morphEnd, loadSpecies, buildSmall, get species() { return species; }};
}
const ss01 = (k) => ((k = Math.min(1, Math.max(0, k))), k * k * (3 - 2 * k));
