// 台灣高鐵 700T，一列 12 節。單位公尺，整列在 root 縮成 1/6（和飛機一樣）。
// x 往 1 車的車頭（南、左營那頭），y 往上（軌面 0），z 往右。1 車車頭尖端在 x ≈ 0，整列往 -x 排到 12 車。
// 外殼、轉向架、車廂裡的牆和地板、駕駛室：Sketchfab 上 Basic Hsu 做的 700T 車頭和客車廂（CC BY 4.0），
//   照實車尺寸校正、拆成零件（tools/train_export.py → train/sk/）。1、12 車用車頭那一節（12 車轉 180 度），2–11 車用客車廂。
// 座位不用模型裡的：照高鐵官網的座位圖一節一節排（977 個），標準車廂青綠色、商務車廂酒紅紫；花紋、頭枕巾、椅背的板子照車廂實車照片。
// 集電弓、特高壓電線、主變壓器、主變流器、輔助電源、馬達、車頭燈、鐵軌是這裡畫的示意（位置照編組推，見第四層的說明）。
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import SK_ZIP from './sk/train.bin';
import SK_META from './sk/train.json';
import T_LIVERY from './sk/tex/THSR_Color_blinn.jpg';
import T_PANEL from './sk/tex/Ctrl_Panel_blinn.jpg';
import T_VEND from './sk/tex/Auto_Sale_blinn.jpg';
import T_FLOOR from './sk/tex/Color_Ground_blinn.jpg';
import T_INSIDE from './sk/tex/Color_Gray_Inside.jpg';
import T_DOOR from './sk/tex/Color_Door_Gray.jpg';
import T_MARK from './sk/tex/Marker_blinn.jpg';
import T_CARNO from './sk/tex/Car_No.jpg';
import {CARS} from './data.js';
import {refine, splitParts} from '../kit/geo.js';

import {loadBins} from '../kit/load.js';
// 3D 資料：點進高鐵時才下載、解壓（preload 做完才 build）
let SK_BIN = null;
export async function preload(onp) {
  [SK_BIN] = await loadBins([SK_ZIP], onp);
}
const TEX_URL = {THSR_Color_blinn: T_LIVERY, Ctrl_Panel_blinn: T_PANEL, Auto_Sale_blinn: T_VEND, Color_Ground_blinn: T_FLOOR, Color_Gray_Inside: T_INSIDE, Color_Door_Gray: T_DOOR, Marker_blinn: T_MARK, Car_No: T_CARNO};

export const SCALE = 1 / 6;
export const FLOOR = 1.19; // 模型量到的地板（實車 1.25）
export const R_WHEEL = 0.43; // 車輪半徑（模型量到直徑 0.85 m，700 系新輪 860 mm）
const LEN_END = 27;
const LEN_MID = 25;
// 每一節的中心：1 車車頭在 x ≈ 0
export const CAR_X = CARS.map((c, i) => (i === 0 ? -LEN_END / 2 : -LEN_END - LEN_MID * (i - 1) - (i === 11 ? LEN_END / 2 : LEN_MID / 2)));
export const TRAIN_LEN = LEN_END * 2 + LEN_MID * 10;

// ---------- 讀 Sketchfab 匯出的網格 ----------
function skGeo(g) {
  const o = SK_BIN.byteOffset;
  const q = new Uint16Array(SK_BIN.buffer, o + g.pos, g.nv * 3);
  const pos = new Float32Array(g.nv * 3);
  const [x0, y0, z0, sx, sy, sz] = g.q;
  for (let i = 0; i < g.nv; i++) {
    pos[i * 3] = x0 + q[i * 3] * sx;
    pos[i * 3 + 1] = y0 + q[i * 3 + 1] * sy;
    pos[i * 3 + 2] = z0 + q[i * 3 + 2] * sz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const n8 = new Int8Array(SK_BIN.buffer, o + g.nrm, g.nv * 3);
  const nrm = new Float32Array(g.nv * 3);
  for (let i = 0; i < nrm.length; i++) nrm[i] = n8[i] / 127;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (g.uv !== undefined) {
    const u = new Uint16Array(SK_BIN.buffer, o + g.uv, g.nv * 2);
    const uv = new Float32Array(g.nv * 2);
    const [u0, v0, su, sv] = g.uq;
    for (let i = 0; i < g.nv; i++) {
      uv[i * 2] = u0 + u[i * 2] * su;
      uv[i * 2 + 1] = v0 + u[i * 2 + 1] * sv;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  geo.setIndex(new THREE.BufferAttribute(g.idx16 !== undefined ? new Uint16Array(SK_BIN.buffer, o + g.idx16, g.ni) : new Uint32Array(SK_BIN.buffer, o + g.idx, g.ni), 1));
  return geo;
}
const skGroups = (model, part) => SK_META.groups.filter((g) => g.model === model && g.part === part);

// ---------- 材質 ----------
const texCache = {};
function tex(name) {
  if (texCache[name]) return texCache[name];
  const t = new THREE.TextureLoader().load(TEX_URL[name]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (texCache[name] = t);
}
const COL = {white: '#f4f5f3', orange: '#ff6a13', black: '#16181b', teal: '#17747d', purple: '#6d2f52', cover: '#f2f0ea', frame: '#8d9297', steel: '#7c8389', glass: '#1b2a33'};
const matCache = {};
/** Sketchfab 模型的材質：照原本的顏色和貼圖，換成 three.js 的 PBR */
function skMat(name, part) {
  const key = name + '|' + part;
  if (matCache[key]) return matCache[key];
  const c = SK_META.colors[name] || {col: [0.7, 0.7, 0.7]};
  const lin = new THREE.Color().setRGB(...c.col); // Blender 材質的顏色本來就是線性的，不用再轉
  let m;
  if (name === 'Glass_blinn32' || name === 'blinn34') {
    m = new THREE.MeshPhysicalMaterial({color: COL.glass, roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: part !== 'windows', opacity: part === 'windows' ? 1 : 0.35, side: THREE.DoubleSide});
    if (part === 'windows') {
      m.emissive = new THREE.Color('#ffd08a');
      m.emissiveIntensity = 0;
      m.userData.light = 'cabin';
      m.userData.lamp = {on: 0.9, off: 0};
    }
  } else if (name === 'Light_blinn') {
    m = new THREE.MeshStandardMaterial({color: '#fff6e0', emissive: '#fff1cf', emissiveIntensity: 0.05, roughness: 0.3});
    m.userData.light = 'cabin';
    m.userData.lamp = {on: 2.2, off: 0.05};
  } else if (c.tex) {
    m = new THREE.MeshStandardMaterial({map: tex(c.tex), roughness: name === 'THSR_Color_blinn' ? 0.32 : 0.6, metalness: name === 'THSR_Color_blinn' ? 0.1 : 0});
  } else if (part === 'bogie' || part === 'wheels') {
    // 轉向架灰色、車輪是磨亮的鋼（原模型的顏色太暗，在深色畫面上看不到）
    m = part === 'bogie' ? mat.metal('#6a7077', 0.5) : mat.metal('#b3b8bd', 0.3);
  } else {
    const dark = lin.r + lin.g + lin.b < 0.1;
    m = new THREE.MeshStandardMaterial({color: lin, roughness: dark ? 0.45 : 0.5, metalness: name === 'blinn30' || name === 'blinn31' || name === 'Wheel_blinn31' ? 0.55 : 0.05});
    if (part === 'body' && name === 'Color_WH_blinn') Object.assign(m, {roughness: 0.3});
    if (part === 'body' && name === 'blinn30') (m.color.set('#3a3c3f'), (m.metalness = 0), (m.roughness = 0.75)); // 車底的裙板和百葉：深灰，不反光（照實車照片）
  }
  m.side = m.side === THREE.DoubleSide ? m.side : THREE.DoubleSide;
  return (matCache[key] = m);
}
const mat = {
  plastic: (c, r = 0.6) => new THREE.MeshStandardMaterial({color: c, roughness: r}),
  metal: (c = COL.steel, r = 0.4) => new THREE.MeshStandardMaterial({color: c, roughness: r, metalness: 0.8}),
  fabric: (c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.92}),
  lamp: (c, light, on = 3.2, off = 0.04, base = c) => {
    const m = new THREE.MeshStandardMaterial({color: base, emissive: c, emissiveIntensity: off, roughness: 0.2, side: THREE.DoubleSide});
    m.userData.light = light;
    m.userData.lamp = {on, off};
    return m;
  },
};

// ---------- 小工具 ----------
const rbox = (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
/** 沒有圓角的方塊（數量很多的東西用：座椅、枕木），一個只有 12 個三角形 */
const box = (a, b) => {
  const g = new THREE.BoxGeometry(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
};
const span = (a, b, r = 0.01, seg = 2) => {
  const g = rbox(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), r, seg);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
};
const cylX = (r, len, x, y, z, seg = 20) => {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
};
const cylZ = (r, len, x, y, z, seg = 24) => {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
};
const rod = (a, b, r, seg = 8) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
};
const merge = (gs) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g;
}));
const mesh = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
};
/** 同一份網格放到好幾節車上：合成一個網格（畫一次就好） */
function placed(geo, mats) {
  const out = [];
  for (const M of mats) out.push(geo.clone().applyMatrix4(M));
  const g = mergeGeometries(out);
  g.computeBoundingSphere();
  return g;
}
const carM = (i) => {
  const M = new THREE.Matrix4().makeTranslation(CAR_X[i], 0, 0);
  if (i === 11) M.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); // 12 車：車頭那一節轉過來朝北
  return M;
};

// ---------- 座位 ----------
// 一個位子（面向 +x），照高鐵車廂的實車照片：坐墊和椅背是布（標準車廂青綠底、淺色三角花紋；商務車廂酒紅紫），
// 頭枕披一塊白布，椅背後面一塊深灰色的板子貼著車廂說明，兩邊灰色扶手
const sideExtrude = (pts, w) => {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, {depth: w, bevelEnabled: false, curveSegments: 1});
  g.translate(0, 0, -w / 2);
  return g;
};
/** 布的貼圖座標：照面朝的方向攤平，一格 0.3 m */
const boxUV = (g) => {
  const o = g.index ? g.toNonIndexed() : g;
  const p = o.attributes.position, n = o.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const a = az > 0.7 ? p.getX(i) : p.getZ(i), b = ay > ax && ay > az ? p.getX(i) : p.getY(i);
    uv.set([a / 0.3, b / 0.3], i * 2);
  }
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  return o;
};
function seatGeo(w) {
  const y0 = FLOOR, W = w - 0.045;
  const tilt = (g) => g.rotateZ(0.2).translate(-0.27, y0 + 0.44, 0);
  const cushion = sideExtrude([[-0.27, 0.35], [0.19, 0.33], [0.245, 0.37], [0.25, 0.43], [0.2, 0.475], [0.05, 0.47], [-0.27, 0.445]], W).translate(0, y0, 0);
  const back = tilt(sideExtrude([[0.075, -0.02], [0.085, 0.22], [0.06, 0.42], [0.07, 0.6], [0.075, 0.74], [0.04, 0.805], [-0.03, 0.81], [-0.075, 0.77], [-0.085, 0.4], [-0.08, -0.02]], W));
  const cover = tilt(sideExtrude([[0.078, 0.58], [0.086, 0.62], [0.09, 0.745], [0.048, 0.822], [-0.036, 0.827], [-0.09, 0.78], [-0.092, 0.68], [-0.08, 0.68], [-0.07, 0.76], [-0.03, 0.8], [0.03, 0.8], [0.065, 0.74]], W * 0.68));
  const frame = [box([-0.2, y0, -0.06], [0.14, y0 + 0.36, 0.06]), box([-0.22, y0, -W * 0.36], [0.16, y0 + 0.05, W * 0.36])];
  for (const s of [-1, 1]) frame.push(sideExtrude([[-0.26, 0.54], [0.17, 0.56], [0.2, 0.585], [0.19, 0.615], [-0.27, 0.615]], 0.05).translate(0, y0, s * (w / 2 - 0.004)));
  const pw = W * 0.8, ph = 0.31;
  const panel = tilt(new THREE.PlaneGeometry(pw, ph).rotateY(-Math.PI / 2).translate(-0.0885, 0.5, 0));
  return {fab: mergeGeometries([boxUV(cushion), boxUV(back)]), cover: merge([cover]), frame: merge(frame), panel};
}
/** 椅布：底色上面一格一格的淺色小三角（標準車廂）；商務車廂是很細的直紋 */
function fabricTex(base, business) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  if (business) {
    g.fillStyle = 'rgba(255,255,255,0.055)';
    for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 5, 256);
  } else {
    const col = ['#9fc9a8', '#2a6aa0', '#5fb7bd', '#c3cf9a'];
    let k = 0;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++, k++) {
      g.save();
      g.translate(x * 64 + (y % 2 ? 44 : 14), y * 64 + 30);
      g.rotate((k * 2.4) % 6.28);
      g.fillStyle = col[(k * 3 + y) % 4];
      g.beginPath();
      g.moveTo(-11, 9); g.lineTo(11, 9); g.lineTo(3, -12);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
/** 椅背後面的板子：深灰色，上面是車廂位置圖和圖示 */
function panelTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 220;
  const g = c.getContext('2d');
  g.fillStyle = '#43464a';
  g.fillRect(0, 0, 256, 220);
  g.fillStyle = '#2f3134';
  g.fillRect(16, 26, 224, 150);
  g.fillStyle = '#e8e9e6';
  g.fillRect(100, 58, 56, 28);
  g.fillStyle = '#7d8287';
  g.fillRect(34, 60, 56, 24);
  g.fillRect(166, 60, 56, 24);
  g.fillStyle = '#d9dad6';
  for (let i = 0; i < 6; i++) g.fillRect(36 + i * 32, 102, 16, 16);
  g.fillStyle = '#c8423a';
  g.fillRect(34, 132, 40, 10);
  g.fillStyle = '#d9b43a';
  g.fillRect(34, 146, 40, 14);
  g.fillStyle = '#9a9ea2';
  for (let i = 0; i < 4; i++) g.fillRect(86, 132 + i * 8, 130 - i * 14, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** 車身側面的目的地顯示器：黑底紅色點矩陣「左營 Zuoying」（1 車開在前面往左營；照實車照片） */
function destTex() {
  const W = 104, H = 36, K = 8;
  const s = document.createElement('canvas');
  s.width = W;
  s.height = H;
  const q = s.getContext('2d', {willReadFrequently: true});
  q.fillStyle = '#fff';
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.font = '700 21px "PingFang TC","Noto Sans TC",sans-serif';
  q.fillText('左', 32, 12);
  q.fillText('營', 72, 12);
  q.font = '700 11px "Helvetica Neue",Arial,sans-serif';
  q.fillText('Zuoying', 52, 30);
  const d = q.getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas');
  c.width = W * K;
  c.height = H * K;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0d0f';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ff4a2c';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 110) g.fillRect(x * K + 0.6, y * K + 0.6, K - 1.2, K - 1.2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** 圓角長方形的平面（面朝 +z，中心在原點，貼圖座標攤滿） */
function rrect(w, h, r, seg = 5) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(s, seg);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
// 標準車廂：一個位子 0.45 m 寬；A、B、C 在右手邊（+z），走道，D、E 在左手邊
const STD_Z = {A: 1.2, B: 0.75, C: 0.3, D: -0.72, E: -1.17};
const BIZ_Z = {A: 1.1, C: 0.52, D: -0.52, E: -1.1};
// 每一節第 1 排的位置（車廂中心算起）和排距
const ROW1 = {mid: 9.25, end1: 2.35, end12: 12.15};
function seatList() {
  const std = [];
  const biz = [];
  const wheel = [];
  CARS.forEach((car, i) => {
    const X = CAR_X[i];
    const pitch = car.business ? 1.12 : 1.04;
    // 1 車：第 1 排在駕駛室後面；12 車：第 1 排在南邊（接 11 車那頭）；中間車：第 1 排在南邊
    const x1 = i === 0 ? X + ROW1.end1 : i === 11 ? X + ROW1.end12 : X + ROW1.mid;
    const rowX = (r) => x1 - (r - 1) * pitch;
    const put = (list, r, letters, Z) => {
      for (const L of letters) list.push({x: rowX(r), z: Z[L], car: i});
    };
    if (car.business) {
      for (let r = car.ac[0]; r <= car.ac[1]; r++) put(biz, r, 'AC', BIZ_Z);
      for (let r = car.de[0]; r <= car.de[1]; r++) put(biz, r, 'DE', BIZ_Z);
    } else {
      for (let r = car.abc[0]; r <= car.abc[1]; r++) put(std, r, 'ABC', STD_Z);
      for (let r = car.de[0]; r <= car.de[1]; r++) put(std, r, 'DE', STD_Z);
      for (const [r, L] of car.wheel || []) wheel.push({x: rowX(r) - (r - 13) * 0.6, z: STD_Z[L], car: i});
    }
  });
  return {std, biz, wheel};
}
export const SEATS = seatList();
function seatInstances(list, geo, m) {
  const im = new THREE.InstancedMesh(geo, m, list.length);
  const M = new THREE.Matrix4();
  list.forEach((s, k) => im.setMatrixAt(k, M.makeTranslation(s.x, 0, s.z)));
  im.castShadow = true;
  im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

export function buildTrain() {
  let trackG = null;
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  const parts = {};
  const pieces = [];
  const part = (id) => (parts[id] ||= {id, meshes: [], pieces: []});
  const piece = (id, objs, vec, order) => {
    const g = new THREE.Group();
    for (const o of [].concat(objs)) {
      g.add(o);
      o.traverse((m) => {
        if (m.isMesh) {
          m.userData.part = id;
          part(id).meshes.push(m);
        }
      });
    }
    root.add(g);
    const p = {id, obj: g, vec: new THREE.Vector3(...vec), order, x: 0, v: 0, target: 0, wait: 0, hinge: 0};
    part(id).pieces.push(p);
    pieces.push(p);
    return g;
  };
  const ENDS = [0, 11].map(carM);
  const MIDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(carM);
  /** 某一類零件：車頭那一節的放到 1、12 車，客車廂的放到 2–11 車 */
  const skPart = (part, {ends = ENDS, mids = MIDS} = {}) => {
    const out = [];
    for (const [model, Ms] of [['loco', ends], ['cabin', mids]]) {
      if (!Ms.length) continue;
      for (const g of skGroups(model, part)) out.push(mesh(placed(skGeo(g), Ms), skMat(g.mat, part)));
    }
    return out;
  };

  // ================= 第一層：外面 =================
  // 車頭的流線形補細（模型的面太少，輪廓一段一段的），其他照原本
  {
    const gs = skGroups('loco', 'body');
    const curved = gs.filter((g) => ['THSR_Color_blinn', 'Glass_blinn32'].includes(g.mat));
    const fine = refine(curved.map((g) => skGeo(g)), {levels: 2, crease: 34});
    piece('nose', gs.map((g) => mesh(placed(curved.includes(g) ? fine[curved.indexOf(g)] : skGeo(g), ENDS), skMat(g.mat, 'body'))), [0, 14, 0], 1);
    // 車鼻和車身的接縫兩邊頂點對不上，補細後會裂出細縫：原本的粗網格墊在後面
    const back = skMat('THSR_Color_blinn', 'body').clone();
    Object.assign(back, {polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8});
    const under = mesh(placed(skGeo(curved.find((g) => g.mat === 'THSR_Color_blinn')), ENDS), back);
    under.castShadow = false;
    under.userData.part = 'nose';
    parts.nose.pieces[0].obj.add(under);
    parts.nose.meshes.push(under);
  }
  {
    // 車廂和車廂之間的風擋：黑色橡膠，一摺一摺的，車子轉彎時會跟著彎
    const ring = (x, k) => { // 截面：下面平、兩側直、上面圓（比車身小一圈）
      const out = [];
      const add = (z, y) => out.push([x, 2.2 + (y - 2.2) * k, z * k]);
      add(-1.5, 1.02);
      add(1.5, 1.02);
      add(1.58, 1.5); add(1.57, 2.2); add(1.52, 2.75);
      for (let a = 10; a <= 170; a += 16) add(1.5 * Math.sign(Math.cos((a * Math.PI) / 180)) * Math.abs(Math.cos((a * Math.PI) / 180)) ** 0.62, 2.72 + 0.8 * Math.sin((a * Math.PI) / 180) ** 0.8);
      add(-1.52, 2.75); add(-1.57, 2.2); add(-1.58, 1.5);
      return out;
    };
    const pos = [], idx = [];
    for (let i = 0; i < 11; i++) {
      const xj = i === 0 ? -LEN_END : -LEN_END - LEN_MID * i;
      const N = 12, base = pos.length / 3;
      let m = 0;
      for (let j = 0; j <= N; j++) {
        const r = ring(xj + 0.36 - (0.72 * j) / N, j % 2 ? 0.955 : 1);
        m = r.length;
        for (const p of r) pos.push(...p);
      }
      for (let j = 0; j < N; j++) for (let q = 0; q < m; q++) {
        const a = base + j * m + q, b = base + j * m + ((q + 1) % m);
        idx.push(a, b, a + m, b, b + m, a + m);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    const bm = new THREE.MeshStandardMaterial({color: '#1d1e20', roughness: 0.9, side: THREE.DoubleSide});
    piece('body', [...skPart('body', {ends: []}), mesh(flat, bm)], [0, 14, 0], 1);
  }
  {
    // 窗戶：模型的窗是八角形，實車是圓角。每一扇換成圓角的玻璃（外面一圈深灰色膠邊），位置、大小照模型量的；
    // 靠車門上方那個長方形是目的地顯示器
    const glass = [], rim = [], led = [], ledRim = [];
    for (const [model, Ms] of [['loco', ENDS], ['cabin', MIDS]]) {
      const g0 = skGroups(model, 'windows').find((g) => g.mat === 'Glass_blinn32');
      const boxes = [];
      splitParts(skGeo(g0), (b) => (boxes.push(b.clone()), false));
      const put = (list, w, h, r, c, s, off) => {
        const g = rrect(w, h, r);
        g.rotateX(-0.044); // 車身側面往上稍微往內收
        if (s < 0) g.rotateY(Math.PI);
        g.translate(c.x, c.y, s * (Math.abs(c.z) + off));
        for (const M of Ms) list.push(g.clone().applyMatrix4(M));
      };
      for (const b of boxes) {
        const c = b.getCenter(new THREE.Vector3()), w = b.max.x - b.min.x, h = b.max.y - b.min.y, s = Math.sign(c.z);
        if (h < 0.25) {
          put(ledRim, w + 0.09, h + 0.09, 0.03, c, s, 0.026);
          put(led, w + 0.03, h + 0.03, 0.01, c, s, 0.03);
        } else {
          const r = w > 0.5 ? 0.15 : 0.09;
          put(rim, w + 0.05, h + 0.05, r + 0.022, c, s, 0.024);
          put(glass, w - 0.005, h - 0.005, r, c, s, 0.029);
        }
      }
    }
    const t = destTex();
    const others = skPart('windows').filter((o) => o.material !== skMat('Glass_blinn32', 'windows'));
    const flat = (l, m) => { const o = mesh(mergeGeometries(l), m); o.castShadow = false; return o; };
    piece('windows', [...others, flat(rim, mat.plastic('#4b4f54', 0.6)), flat(glass, skMat('Glass_blinn32', 'windows')), flat(ledRim, mat.plastic('#131416', 0.4)),
      flat(led, new THREE.MeshStandardMaterial({map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.7, roughness: 0.4}))], [0, 14, 0], 1);
  }
  {
    // 集電弓（4、9 車）：單臂式，底座、下臂、上臂、頂上的弓（碰電線那一條）
    const geo = [], frame = [], fair = [], ins = [], strip = [];
    const roof = 3.65;
    for (const i of CARS.map((c, k) => (c.panto ? k : -1)).filter((k) => k >= 0)) {
      const x = CAR_X[i] + 6.5;
      // 兩邊的擋風板：減少風聲；前後各一個斜斜的罩子，把絕緣礙子包起來
      for (const s of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.moveTo(-3.6, -0.16); sh.lineTo(3.6, -0.16); sh.lineTo(2.5, 0.4); sh.quadraticCurveTo(2.25, 0.52, 1.95, 0.52);
        sh.lineTo(-1.95, 0.52); sh.quadraticCurveTo(-2.25, 0.52, -2.5, 0.4);
        sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, {depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6});
        g.translate(x, roof, s * 1.02 - 0.035);
        fair.push(g);
        const h = new THREE.Shape();
        h.moveTo(1.35, -0.1); h.lineTo(3.5, -0.1); h.lineTo(2.55, 0.26); h.quadraticCurveTo(2.35, 0.34, 2.1, 0.34); h.lineTo(1.6, 0.34); h.quadraticCurveTo(1.35, 0.34, 1.35, 0.1);
        h.closePath();
        const e = new THREE.ExtrudeGeometry(h, {depth: 1.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 2, curveSegments: 6});
        e.translate(0, 0, -0.65);
        if (s < 0) e.rotateY(Math.PI);
        e.translate(x, roof, 0);
        fair.push(e);
      }
      // 礙子（一片一片的白色瓷盤）撐著底框
      for (const dx of [-0.75, 0.75]) for (const z of [-0.45, 0.45]) {
        ins.push(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 12).translate(x + dx, roof + 0.12, z));
        for (let k = 0; k < 4; k++) ins.push(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 18).translate(x + dx, roof + 0.03 + k * 0.06, z));
      }
      const B = roof + 0.3;
      for (const z of [-0.45, 0.45]) frame.push(span([x - 0.95, B - 0.03, z - 0.035], [x + 0.95, B + 0.03, z + 0.035], 0.012));
      for (const dx of [-0.75, 0, 0.75]) frame.push(span([x + dx - 0.03, B - 0.025, -0.45], [x + dx + 0.03, B + 0.025, 0.45], 0.01));
      frame.push(cylZ(0.05, 0.5, x - 0.7, B + 0.06, 0, 16)); // 下臂的轉軸
      frame.push(cylX(0.045, 0.55, x - 0.3, B + 0.07, 0.2, 14)); // 升弓的氣缸
      // 下臂、平行桿、上臂（兩根往上收）
      geo.push(rod([x - 0.7, B + 0.06, 0], [x + 0.62, B + 0.62, 0], 0.045, 14), rod([x - 0.55, B + 0.02, 0.1], [x + 0.66, B + 0.54, 0.08], 0.015));
      geo.push(cylZ(0.055, 0.2, x + 0.62, B + 0.62, 0, 16));
      for (const s of [-1, 1]) geo.push(rod([x + 0.62, B + 0.62, s * 0.05], [x - 0.42, B + 1.17, s * 0.22], 0.022, 10));
      geo.push(rod([x + 0.5, B + 0.66, 0], [x - 0.4, B + 1.1, 0], 0.011));
      geo.push(cylZ(0.022, 0.62, x - 0.42, B + 1.17, 0, 12));
      // 弓頭：兩條碳滑板，兩端往下彎的角
      for (const dx of [-0.13, 0.13]) {
        geo.push(span([x - 0.42 + dx - 0.025, B + 1.21, -0.52], [x - 0.42 + dx + 0.025, B + 1.245, 0.52], 0.008));
        strip.push(span([x - 0.42 + dx - 0.02, B + 1.245, -0.5], [x - 0.42 + dx + 0.02, B + 1.27, 0.5], 0.005));
        for (const s of [-1, 1]) {
          const cv = new THREE.CatmullRomCurve3([[0.5, 1.235], [0.68, 1.225], [0.82, 1.16], [0.9, 1.05]].map(([z, y]) => new THREE.Vector3(x - 0.42 + dx, B + y, s * z)));
          geo.push(new THREE.TubeGeometry(cv, 12, 0.014, 8));
        }
      }
      for (const s of [-1, 1]) geo.push(span([x - 0.57, B + 1.17, s * 0.3 - 0.015], [x - 0.27, B + 1.215, s * 0.3 + 0.015], 0.006));
    }
    piece('pantograph', [mesh(merge(fair), new THREE.MeshStandardMaterial({color: '#eceeed', roughness: 0.35})), mesh(merge(ins), mat.plastic('#e9e6dc', 0.3)), mesh(merge(frame), mat.metal('#8c9298', 0.4)),
      mesh(merge(geo), mat.metal('#5c6268', 0.35)), mesh(merge(strip), mat.plastic('#1a1b1d', 0.7))], [0, 1.2, 0], 4);
  }

  // ================= 第二層：裡面 =================
  piece('cab', skPart('cab', {mids: []}), [0, 9.5, 0], 2);
  {
    const s = seatGeo(0.45);
    const b = seatGeo(0.55);
    const coverM = mat.fabric(COL.cover);
    const frameM = mat.plastic('#8b9095', 0.5);
    const panelM = new THREE.MeshStandardMaterial({map: panelTex(), roughness: 0.6});
    const stdM = new THREE.MeshStandardMaterial({map: fabricTex(COL.teal, false), roughness: 0.92});
    const bizM = new THREE.MeshStandardMaterial({map: fabricTex(COL.purple, true), roughness: 0.92});
    const seats = (list, g, m) => [seatInstances(list, g.fab, m), seatInstances(list, g.cover, coverM), seatInstances(list, g.frame, frameM), seatInstances(list, g.panel, panelM)];
    piece('standard', seats(SEATS.std, s, stdM), [0, 9.5, 0], 2);
    piece('business', seats(SEATS.biz, b, bizM), [0, 9.5, 0], 2);
    // 7 車的輪椅位：地上一塊藍色的區域＋4 個位子
    const x7 = SEATS.wheel.reduce((a, s) => a + s.x, 0) / SEATS.wheel.length;
    const pad = mesh(span([x7 - 1.3, FLOOR, -1.45], [x7 + 1.3, FLOOR + 0.012, 1.45], 0.005), mat.plastic('#2f6fd6', 0.7));
    piece('accessible', [pad, ...seats(SEATS.wheel, s, stdM)], [0, 9.5, 0], 2);
  }
  piece('racks', skPart('racks'), [0, 11, 0], 2);
  {
    // 廁所：車頭那一節模型裡有一間（在車尾那頭），複製到有廁所的車廂（1、3、5、7、9、11 車）的北邊那頭
    const toiletCars = CARS.map((c, k) => (c.toilet ? k : -1)).filter((k) => k >= 0);
    const out = [];
    for (const g of skGroups('loco', 'toilet')) {
      const geo = skGeo(g);
      geo.computeBoundingBox();
      const bx = geo.boundingBox;
      const lx = (bx.min.x + bx.max.x) / 2; // 原本的位置（車頭那一節的車尾）
      const Ms = toiletCars.map((k) => new THREE.Matrix4().makeTranslation(CAR_X[k] + (k === 0 ? lx : -LEN_MID / 2 + 1.6), 0, 0));
      out.push(mesh(placed(geo.translate(-lx, 0, 0), Ms), skMat(g.mat, 'toilet')));
    }
    piece('toilet', out, [0, 9.5, 0], 2);
  }
  {
    const vendCars = CARS.map((c, k) => (c.vending ? k : -1)).filter((k) => k >= 0);
    const out = [];
    for (const g of skGroups('loco', 'vending')) {
      const geo = skGeo(g);
      geo.computeBoundingBox();
      const lx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2;
      const Ms = vendCars.map((k) => new THREE.Matrix4().makeTranslation(CAR_X[k] + (k === 0 ? lx : -LEN_MID / 2 + 1.0), 0, 0));
      out.push(mesh(placed(geo.translate(-lx, 0, 0), Ms), skMat(g.mat, 'vending')));
    }
    piece('vending', out, [0, 9.5, 0], 2);
  }
  // 地板、牆、玄關、天花板（12 車的那一節沒有廁所和販賣機，模型裡本來就是分開的零件）
  piece('saloon', skPart('interior'), [0, 7.5, 0], 2); // 第四層的集電弓、車頂電線在車頂上方，裡面的東西要抬得比它們高

  // ================= 第三層：車底 =================
  piece('bogie', skPart('bogie'), [0, -0.3, -4.5], 3); // 車底的東西往旁邊（鏡頭這邊，左邊）移出來，放在鐵軌旁邊
  // 車輪：每一根車軸一組（兩個車輪＋車軸），整列 48 組，用 InstancedMesh 才能每組各自轉（下載模型的輪子合成一塊，轉不了）
  // 車軸位置：客車廂量到轉向架中心 +8.69、-8.47 m、軸距 2.53 m；車頭那節量到 +9.21、+6.71、-8.18、-10.68 m（12 車轉過來）
  const AXLES = [];
  for (const [i, c] of CARS.entries()) {
    const xs = c.type === 'Tc' ? [9.21, 6.71, -8.18, -10.68].map((x) => (i === 11 ? -x : x)) : [8.69, -8.47].flatMap((b) => [b + 1.265, b - 1.265]);
    for (const x of xs) AXLES.push({x: CAR_X[i] + x, motor: c.type !== 'T' && c.type !== 'Tc'});
  }
  const wheelGeo = (r) => {
    const parts = [];
    for (const z of [-0.7175, 0.7175]) {
      parts.push(cylZ(r, 0.13, 0, 0, z, 28));
      parts.push(cylZ(r + 0.03, 0.025, 0, 0, z - Math.sign(z) * 0.07, 28)); // 輪緣：卡在鐵軌內側的那一圈
      parts.push(cylZ(r * 0.45, 0.16, 0, 0, z, 16)); // 輪轂
    }
    parts.push(cylZ(0.08, 1.6, 0, 0, 0, 12));
    // 輪輻上的記號：轉起來看得出來
    for (const z of [-0.79, 0.79]) parts.push(box([-0.03, -r * 0.8, z - 0.006], [0.03, r * 0.8, z + 0.006]));
    return merge(parts);
  };
  const spinWheels = [];
  const wheelIM = (list, r, m) => {
    const im = new THREE.InstancedMesh(wheelGeo(r), m, list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    spinWheels.push({im, list});
    return im;
  };
  const wheelM = mat.metal('#b3b8bd', 0.3);
  piece('wheels', [wheelIM(AXLES, R_WHEEL, wheelM)], [0, -0.3, -7], 3);
  {
    // 牽引馬達：有馬達的車（1、5、12 車以外）每根車軸一個，掛在轉向架上、兩根車軸中間
    // 客車廂模型量到：轉向架中心在 +8.69、-8.47 m，軸距 2.53 m
    const g = {};
    for (const [i, car] of CARS.entries()) {
      if (car.type === 'T' || car.type === 'Tc') continue;
      for (const b of [8.69, -8.47]) for (const a of [-1, 1]) (g[i] ||= []).push(cylZ(0.25, 0.6, CAR_X[i] + b + a * 0.6, R_WHEEL + 0.02, a * 0.15, 20));
    }
    // 每個馬達推的那一根車軸和兩個車輪、齒輪箱：拆到動力那一層時看得出只有動力車的輪子有馬達（比車輪小一點點，組起來時藏在車輪裡面）
    for (const [i, car] of CARS.entries()) {
      if (car.type === 'T' || car.type === 'Tc') continue;
      for (const b of [8.69, -8.47])
        for (const a of [-1, 1]) {
          const x = CAR_X[i] + b + a * 1.265;
          (g[i] ||= []).push(span([x - a * 0.12 - 0.14, R_WHEEL - 0.14, a * 0.15 - 0.16], [x - a * 0.12 + 0.14, R_WHEEL + 0.14, a * 0.15 + 0.16], 0.03)); // 齒輪箱
        }
    }
    const motorM = mat.metal('#b07a35', 0.4);
    const axleM = mat.metal('#a9aeb3', 0.3);
    piece('motors', [...Object.values(g).map((gs) => mesh(merge(gs), motorM)), wheelIM(AXLES.filter((a) => a.motor), R_WHEEL - 0.012, axleM)], [0, 0, 0], 4); // 第四層（動力）：留在原位，看得出在哪一節
  }

  // ---------- 燈：車頭燈（白）、車尾燈（紅）：1 車往南開，車頭燈亮；12 車是車尾，尾燈亮 ----------
  {
    const head = [];
    const tail = [];
    // 700T 的頭燈在擋風玻璃下緣（模型裡那片燈板：離車頭尖端約 2.3 m、軌面上 2.14 m），左右各兩顆圓燈
    for (const z of [-0.45, -0.28, 0.28, 0.45]) {
      const l = new THREE.SphereGeometry(0.068, 20, 12).scale(0.4, 0.72, 1).rotateZ(0.45).translate(CAR_X[0] + 11.31, 2.145, z);
      head.push(l);
      tail.push(l.clone().translate(CAR_X[11] - CAR_X[0] - 11.33 * 2, 0, 0));
    }
    const lights = [mesh(merge(head), mat.lamp('#fff6dc', 'head', 4, 0.04, '#d9dee2')), mesh(merge(tail), mat.lamp('#ff2a1a', 'tail', 3.5, 0.04, '#7a1c16'))];
    for (const l of lights) l.castShadow = false;
    parts.nose.pieces[0].obj.add(...lights);
    for (const l of lights) {
      l.userData.part = 'nose';
      parts.nose.meshes.push(l);
    }
  }

  // ---------- 鐵軌（不是零件，拆開也留在地上）：兩條鋼軌＋枕木 ----------
  {
    const x0 = 40;
    const x1 = -TRAIN_LEN - 40;
    const rails = [];
    for (const z of [-0.7175, 0.7175]) {
      rails.push(box([x1, -0.17, z - 0.035], [x0, 0, z + 0.035]));
      rails.push(box([x1, -0.17, z - 0.075], [x0, -0.14, z + 0.075]));
    }
    const ties = [];
    for (let x = x1; x < x0; x += 0.6) ties.push(box([x - 0.13, -0.38, -1.3], [x + 0.13, -0.17, 1.3]));
    const slab = box([x1, -0.62, -1.7], [x0, -0.38, 1.7]);
    const track = new THREE.Group();
    track.add(mesh(merge(rails), mat.metal('#8a8f94', 0.3)), mesh(merge(ties), mat.plastic('#9a968e', 0.9)), mesh(slab, mat.plastic('#b7b2a8', 0.95)));
    track.position.y = 0.62;
    root.add(track);
    trackG = track;
  }
  // 整列往上抬：鐵軌的道床底在地面上
  /** 每一節各自一個網格（名牌才會貼在真的那一台機器上，不會落在整列的正中間） */
  const perCar = (byCar, m) => Object.values(byCar).map((gs) => mesh(merge(gs), m));
  const addTo = (byCar, i, g) => (byCar[i] ||= []).push(g);
  // ================= 第四層：動力 =================
  // 每 4 節是一組動力單元（3 節有馬達、1 節沒有）：1–4、5–8、9–12 車。
  // 集電弓在 4、9 車；車頂的特高壓電線把電送到三組；單元之間（4–5、8–9 車）有電線的接頭。
  // 每節車底下放什麼，高鐵沒有公布：照 700T 的原型日本 700 系的放法（M 車放主變壓器、M1 車一台主變流器、M2 車兩台、T 車放輔助電源和空壓機）
  //   套到 700T 的編組代號（Tc-M2-MP-M1-T-M1s-MP-M2-M1-MP-M2-Tc）：主變壓器在 3、7、10 車，主變流器 2、8、11 車各兩台、4、6、9 車各一台，輔助電源在 1、5、12 車。
  {
    const ROOF = 3.65;
    const idx = (f) => CARS.map((c, k) => (f(c) ? k : -1)).filter((k) => k >= 0);
    // 特高壓電線：車頂上從 3 車拉到 10 車，接到兩支集電弓；單元交界有接頭；主變壓器那三節有一段往下接
    const cab = [];
    const x3 = CAR_X[2] + LEN_MID / 2 - 1;
    const x10 = CAR_X[9] - LEN_MID / 2 + 1;
    cab.push(cylX(0.045, x3 - x10, (x3 + x10) / 2, ROOF + 0.12, 0.55, 10));
    for (const i of idx((c) => c.panto)) cab.push(rod([CAR_X[i] + 6.5, ROOF + 0.12, 0.55], [CAR_X[i] + 6.5, ROOF + 0.25, 0.1], 0.04));
    for (const i of [3, 7]) cab.push(cylX(0.12, 0.6, (CAR_X[i] + CAR_X[i + 1]) / 2, ROOF + 0.12, 0.55, 14)); // 4–5、8–9 車中間的接頭
    for (const i of idx((c) => c.type === 'MP')) cab.push(rod([CAR_X[i], ROOF + 0.12, 0.55], [CAR_X[i], ROOF - 0.05, 0.55], 0.04));
    piece('hvCable', [mesh(merge(cab), mat.plastic('#d8572a', 0.5))], [0, 1.2, 0], 4);
    // 主變壓器（3、7、10 車）：車底中間一個大箱子，旁邊有散熱風扇
    const tr = {};
    for (const i of idx((c) => c.type === 'MP')) {
      const x = CAR_X[i];
      addTo(tr, i, box([x - 1.5, 0.55, -1.15], [x + 1.5, 1.12, 1.15]));
      for (const dx of [-0.8, 0.8]) addTo(tr, i, cylZ(0.24, 0.08, x + dx, 0.83, 1.18, 18));
    }
    piece('transformer', perCar(tr, mat.metal('#4a5f7a', 0.45)), [0, 0, 0], 4);
    // 主變流器：M2 車（2、8、11）兩台、M1 車（4、6、9）一台
    const cv = {};
    for (const [i, c] of CARS.entries()) {
      const n = c.type === 'M2' ? 2 : c.type === 'M1' || c.type === 'M1s' ? 1 : 0;
      for (let k = 0; k < n; k++) addTo(cv, i, box([CAR_X[i] + (k ? -4.4 : 2.4), 0.6, -1.0], [CAR_X[i] + (k ? -2.4 : 4.4), 1.1, 1.0]));
    }
    piece('converter', perCar(cv, mat.metal('#3f7a6b', 0.45)), [0, 0, 0], 4);
    // 輔助電源和空氣壓縮機（沒有馬達的 1、5、12 車）
    const ax = {};
    for (const i of idx((c) => c.type === 'T' || c.type === 'Tc')) {
      const x = CAR_X[i] + (i === 0 ? -1 : i === 11 ? 1 : 0);
      addTo(ax, i, box([x - 1.2, 0.6, -1.0], [x + 1.2, 1.1, 1.0]));
      addTo(ax, i, cylX(0.22, 1.2, x + 2.2, 0.8, 0.4, 16));
    }
    piece('aux', perCar(ax, mat.metal('#8e949b', 0.45)), [0, 0, 0], 4);
    // 地上的牌子：每一節一塊，寫「幾車・動力車／拖車」。平常藏在地面下，拆到動力那一層才冒出來，排在鐵軌旁邊（鏡頭這一邊）
    const plate = (i, motor) => {
      const len = (i === 0 || i === 11 ? LEN_END : LEN_MID) - 1.2;
      const t = (() => {
        const c = document.createElement('canvas');
        c.width = 1280;
        c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = motor ? '#e8742c' : '#9aa0a6';
        g.beginPath();
        g.roundRect(4, 4, 1272, 120, 40);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '700 72px "Noto Sans TC", "PingFang TC", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`${i + 1} 車・${motor ? '動力車' : '拖車'}`, 640, 68);
        const tx = new THREE.CanvasTexture(c);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = 8;
        return tx;
      })();
      const g = new THREE.PlaneGeometry(len, len / 10);
      g.rotateX(-Math.PI / 2);
      g.translate(CAR_X[i], -1.2, 3.3);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map: t, roughness: 0.8, transparent: true}));
      m.receiveShadow = true;
      return m;
    };
    piece('motorCars', CARS.map((c, i) => (c.type.startsWith('M') ? plate(i, true) : null)).filter(Boolean), [0, 1.24, 0], 4);
    piece('trailerCars', CARS.map((c, i) => (c.type.startsWith('M') ? null : plate(i, false))).filter(Boolean), [0, 1.24, 0], 4);
  }

  for (const p of pieces) p.obj.position.y += 0.62;

  // 轉輪子：每組車輪繞自己的車軸轉 a（弧度）
  const M4 = new THREE.Matrix4();
  const RZ = new THREE.Matrix4();
  let wheelA = null;
  const setWheels = (a) => {
    if (a === wheelA) return; // 停著就不用重算
    wheelA = a;
    RZ.makeRotationZ(-a);
    for (const {im, list} of spinWheels) {
      list.forEach((w, k) => im.setMatrixAt(k, M4.makeTranslation(w.x, R_WHEEL, 0).multiply(RZ)));
      im.instanceMatrix.needsUpdate = true;
    }
  };
  setWheels(0);
  for (const {im} of spinWheels) im.computeBoundingSphere();
  return {root, parts, pieces, track: trackG, setWheels};
}
