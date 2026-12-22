// 星宇航空 A350-1000「空山金」：全部用程式產生，單位公尺（真實大小），整台在 root 縮成 1/6 放進場景。
// x 往機頭，y 往上，z 往右翼。尺寸照 Airbus 公開規格：機長 73.79、翼展 64.75、機高 17.08、機身寬 5.96。
// 外觀照真的那架 B-58554（2026 年 8 月交機後的實機照片：Air Data News、Aviation Wire）：香檳金的機身和引擎、
// 淺灰的機翼、灰色的水平尾翼、機身一行白字、垂直尾翼兩片白色葉形加一顆八角星、機腹深灰的流線、深色的尾錐。
// 機頂和機腹的大字報導有寫、照片看得到一部分，確切位置是估的；翼尖小翼的金色照星宇公布的圖。
// 2026-11-24 起：機翼、尾翼、舵面、引擎（Trent XWB）、起落架換成 Sketchfab 下載的精細模型（tools/plane_export.py → plane/sk/），
// 機身還是程式畫，但每一站的寬高照下載的 A350-1000 外殼量（plane_meas.json），塗裝、窗戶燈、拆開的方式都不變。
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import SK_ZIP from './sk/plane.bin';
import SK_META from './sk/plane.json';
import MEAS from './sk/plane_meas.json';
import {refine, openings, capOf, splitParts} from '../kit/geo.js';

export const SCALE = 1 / 6;
export const LEN = 73.79;
const NOSE_X = LEN / 2;
const SK_DX = NOSE_X - SK_META.NOSE_X; // 下載的模型機頭在 37.06，挪到這裡的機頭
export const CY = MEAS.CY; // 機身中心離地（量的：5.92）
const RZ = 3.07;
export const FLOOR_Y = CY - 0.95; // 客艙地板
const CARGO_Y = CY - 2.66;
// 起落架、引擎位置照 Airbus ACAP（A350 Aircraft Characteristics，FIGURE 2-2-0、7-2-0）
export const XMG = NOSE_X - 37.11; // 主起落架中軸離機頭 37.11 m
const XNG = NOSE_X - 4.63; // 鼻輪離機頭 4.63 m
const MAIN_Z = 10.734 / 2; // 主輪距 10.734 m
export const R_MAIN = 0.68; // 主輪半徑（1400 mm 輪胎）
export const R_NOSE = 0.53;
const ENG = {x: NOSE_X - 25.78 - (5.23 - 3.19) * 0.761, y: 0.76 + (4.145 - 1.49) * 0.761, z: 10.5}; // 風扇中心（唇緣離機頭 25.78 m、短艙離地 0.76 m）

// ---------- 下載的模型 ----------
import {loadBins} from '../kit/load.js';
// 3D 資料：點進飛機時才下載、解壓（preload 做完才 build）
let SK_BIN = null;
export async function preload(onp) {
  [SK_BIN] = await loadBins([SK_ZIP], onp);
}
function skGeo(g) {
  const q = new Uint16Array(SK_BIN.buffer, SK_BIN.byteOffset + g.pos, g.nv * 3);
  const pos = new Float32Array(g.nv * 3);
  const [x0, y0, z0, sx, sy, sz] = g.q;
  for (let i = 0; i < g.nv; i++) {
    pos[i * 3] = x0 + q[i * 3] * sx + SK_DX;
    pos[i * 3 + 1] = y0 + q[i * 3 + 1] * sy;
    pos[i * 3 + 2] = z0 + q[i * 3 + 2] * sz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const o = SK_BIN.byteOffset;
  geo.setIndex(new THREE.BufferAttribute(g.idx16 !== undefined ? new Uint16Array(SK_BIN.buffer, o + g.idx16, g.ni) : new Uint32Array(SK_BIN.buffer, o + g.idx, g.ni), 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}
/** 某個零件的幾組網格：tag 是「R|cowl」「L|tire|0.77,-6.05」這種，side 篩左右（R、L、C） */
const skGroups = (part, side = null, kind = null) =>
  SK_META.groups.filter((g) => g.part === part && (!side || g.tag.startsWith(side + '|')) && (!kind || g.tag.split('|')[1] === kind));
/** 一組網格的頂點（世界座標） */
const vertsOf = (meshes) => {
  const out = [];
  for (const m of meshes) {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i));
  }
  return out;
};
/** 舵面的轉軸：前緣（x 最大）在內側和外側（或下面和上面）各取一點 */
function hingeOf(meshes, along, rear = false) {
  const v = vertsOf(meshes);
  const lo = Math.min(...v.map((p) => p[along]));
  const hi = Math.max(...v.map((p) => p[along]));
  const pick = (a, b) => v.filter((p) => p[along] >= a && p[along] <= b).reduce((m, p) => (rear ? p.x < m.x : p.x > m.x) ? p : m, new THREE.Vector3(rear ? 1e9 : -1e9, 0, 0));
  const span = hi - lo;
  return [pick(lo, lo + span * 0.08), pick(hi - span * 0.08, hi)];
}
const DOORS = [6.82, 23.3, 42.38, 59.53]; // 機門中心離機頭的距離（Airbus ACAP FIGURE 2-7-0）
const xAt = (t) => NOSE_X - t;

const COL = {
  gold: '#b9a478', belly: '#55565c', wing: '#d3d7da', stab: '#b7bbbf', white: '#f3f3f0', cream: '#ebe5d8', dark: '#16181b', glass: '#1b2630', tire: '#1c1d1f',
  metal: '#8d939a', strut: '#c9ccd0', red: '#d8352a', green: '#2fbf62',
};
const mat = {
  gold: () => new THREE.MeshPhysicalMaterial({color: COL.gold, metalness: 0.5, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 0.8}),
  white: () => new THREE.MeshPhysicalMaterial({color: COL.white, roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 0.75}),
  cream: () => new THREE.MeshStandardMaterial({color: COL.cream, roughness: 0.8}),
  chrome: () => new THREE.MeshStandardMaterial({color: '#dcdee1', roughness: 0.3, metalness: 1}),
  dark: () => new THREE.MeshStandardMaterial({color: COL.dark, roughness: 0.6}),
  metal: () => new THREE.MeshStandardMaterial({color: COL.metal, roughness: 0.4, metalness: 0.8}),
  strut: () => new THREE.MeshStandardMaterial({color: COL.strut, roughness: 0.3, metalness: 0.9}),
  tire: () => new THREE.MeshStandardMaterial({color: COL.tire, roughness: 0.9}),
  plastic: (c, r = 0.6) => new THREE.MeshStandardMaterial({color: c, roughness: r}),
  // light：屬於哪一組燈（燈光面板開關）；on：打開時的發光強度
  lamp: (c, e = 0.8, light = null, on = 3) => {
    const m = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: light ? 0.04 : e, roughness: 0.2});
    if (light) {
      m.userData.light = light;
      m.userData.lamp = {on, off: 0.04};
    }
    return m;
  },
};

// ---------- 小工具 ----------
const rbox = (w, h, d, r = 0.03, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
const span = (a, b, r = 0.02, seg = 3) => {
  const g = rbox(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), r, seg);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
};
const cylX = (r, len, x, y, z, seg = 24) => {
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
const rod = (a, b, r, seg = 12) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
};
const clean = (g) => {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
};
const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)).map(clean), false);
const mesh = (geo, m) => {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
};
function canvasTex(w, h, draw, {flip = true} = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = flip;
  return t;
}

/** 沿 z 鏡像（左右對稱的零件），同時把三角形翻面，正面才會朝外。 */
function flipZ(g) {
  g = g.index ? g.toNonIndexed() : g;
  g.scale(1, 1, -1);
  for (const k of ['position', 'normal', 'uv']) {
    const a = g.attributes[k];
    if (!a) continue;
    const n = a.itemSize;
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < n; c++) {
        const t = a.array[(i + 1) * n + c];
        a.array[(i + 1) * n + c] = a.array[(i + 2) * n + c];
        a.array[(i + 2) * n + c] = t;
      }
  }
  g.computeVertexNormals();
  return g;
}

// ---------- 機身外形：沿著機身每一站的寬、高、中心偏移，用單調三次曲線接起來 ----------
// [離機頭距離 t, 半寬 rz, 半高 ry, 中心往上偏 dy]
// 照下載的 A350-1000 外殼量的（tools/plane_export.py）；機翼根部那幾站被機翼、整流罩擋住量不準，跳過
const STATIONS = [
  [0, 0.0, 0.0, -1.45],
  ...MEAS.STATIONS.filter(([t, rz, ry]) => t > 0.2 && (t < 6.2 || t > 53 || Math.abs(ry - rz) < 0.2) && t < 72.5),
  [LEN, 0.22, 0.22, 1.36],
];
function monotone(xs, ys) {
  const n = xs.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = ys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const s = Math.min(1, Math.max(0, (x - xs[i]) / h));
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
const fRz = monotone(STATIONS.map((s) => s[0]), STATIONS.map((s) => s[1]));
const fRy = monotone(STATIONS.map((s) => s[0]), STATIONS.map((s) => s[2]));
const fDy = monotone(STATIONS.map((s) => s[0]), STATIONS.map((s) => s[3]));
/** 機身表面一點：θ = 0 在正上方，90° 右邊，180° 正下方，270° 左邊。 */
export const fusePoint = (t, th, grow = 0) => new THREE.Vector3(xAt(t), CY + fDy(t) + (fRy(t) + grow) * Math.cos(th), (fRz(t) + grow) * Math.sin(th));
/** 機身側面某個高度 y 的 θ（右邊 side=1、左邊 -1）。 */
const thetaAtY = (t, y, side) => {
  const c = Math.min(1, Math.max(-1, (y - CY - fDy(t)) / fRy(t)));
  const a = Math.acos(c);
  return side > 0 ? a : Math.PI * 2 - a;
};
/** 機身在離機頭 t、高度 y 那一圈的半寬（機頭、機尾變窄的地方，裡面的東西要縮進來） */
const halfWidth = (t, y) => {
  const k = (y - CY - fDy(t)) / fRy(t);
  return fRz(t) * Math.sqrt(Math.max(0, 1 - k * k));
};
const SEAM_N = 5.9; // 1 號門（中心 6.82 m）整片都在機身上，不跨接口
const SEAM_T = 66;
const smooth01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** 下載的機頭、機尾外殼：照「離機頭多遠、繞機身幾度」算 uv，和程式畫的機身用同一張塗裝貼圖 */
function skinGeo(g) {
  const geo = skGeo(g);
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const left = g.tag.startsWith('L');
  for (let i = 0; i < p.count; i++) {
    const t = NOSE_X - p.getX(i);
    let th = Math.atan2(p.getZ(i) / Math.max(0.05, fRz(t)), (p.getY(i) - CY - fDy(t)) / Math.max(0.05, fRy(t)));
    if (left) th += Math.PI * 2;
    else if (th < 0) th = 0;
    uv[i * 2] = t / LEN;
    uv[i * 2 + 1] = th / (Math.PI * 2);
    // 接口：離機頭 6.4 m、66 m 是外殼和程式畫的機身接起來的地方。最後 1 公尺慢慢貼到程式畫的機身表面上，
    // 形狀和光影才會接得一模一樣，看不出一圈
    const k = Math.max(smooth01((t - (SEAM_N - 1.0)) / 1.0) * (t <= SEAM_N + 0.01 ? 1 : 0), smooth01((SEAM_T + 1.0 - t) / 1.0) * (t >= SEAM_T - 0.01 ? 1 : 0));
    if (k > 0) {
      const q = fusePoint(t, th);
      p.setXYZ(i, p.getX(i) + (q.x - p.getX(i)) * k, p.getY(i) + (q.y - p.getY(i)) * k, p.getZ(i) + (q.z - p.getZ(i)) * k);
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
const T_SAMPLES = (() => {
  const a = [0, 0.03, 0.08, 0.15];
  for (let t = 0.25; t < 7.5; t += 0.18) a.push(t);
  for (let t = 7.5; t < 52; t += 1.5) a.push(t);
  for (let t = 52; t < LEN; t += 0.4) a.push(t);
  a.push(LEN);
  return a;
})();
/** 機身的一塊：t0–t1、θ0–θ1。uv 用 (t/LEN, θ/2π)，和塗裝貼圖對齊。inside 時往內縮、反面朝內（客艙內牆）。 */
function fuseGeo(t0, t1, th0, th1, {grow = 0, inside = false} = {}) {
  const ts = [t0, ...T_SAMPLES.filter((t) => t > t0 + 0.01 && t < t1 - 0.01), t1];
  const nth = Math.max(4, Math.round(((th1 - th0) / (Math.PI * 2)) * 96));
  const pos = [];
  const uv = [];
  for (const t of ts)
    for (let j = 0; j <= nth; j++) {
      const th = th0 + ((th1 - th0) * j) / nth;
      const p = fusePoint(t, th, grow);
      pos.push(p.x, p.y, p.z);
      uv.push(t / LEN, th / (Math.PI * 2));
    }
  const idx = [];
  const W = nth + 1;
  for (let i = 0; i < ts.length - 1; i++)
    for (let j = 0; j < nth; j++) {
      const a = i * W + j;
      const b = a + W;
      const c = a + 1;
      const d = b + 1;
      if (inside) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- 翼面：一段一段剖面（前緣點、弦長、厚度方向）接起來 ----------
// NACA 四位數翼型，camber 是彎度。shape(f, sec) 可以改成別的上下表面（例如貼在上面的擾流板）。
const naca = (f, t, camber = 0) => {
  const yt = 5 * t * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4);
  const p = 0.4;
  const yc = camber ? (f < p ? (camber / (p * p)) * (2 * p * f - f * f) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * f - f * f)) : 0;
  return [yc + yt, yc - yt, yc];
};
const CHORD_DIR = new THREE.Vector3(-1, 0, 0);
/** sec: {le: Vector3, c, t, up: Vector3, camber}。回傳封閉的實心翼面。 */
function loft(secs, f0 = 0, f1 = 1, {nF = 14, shape = null} = {}) {
  const ring = (s) => {
    const fs = [];
    for (let k = 0; k <= nF; k++) fs.push(f0 + (f1 - f0) * (0.5 - 0.5 * Math.cos((Math.PI * k) / nF)));
    const pts = [];
    const at = (f, which) => {
      const [yu, yl] = shape ? shape(f, s) : naca(f, s.t, s.camber || 0).map((v) => v * s.c);
      return s.le.clone().addScaledVector(CHORD_DIR, f * s.c).addScaledVector(s.up, which ? yu : yl);
    };
    for (const f of fs) pts.push(at(f, true));
    for (let k = fs.length - 1; k >= 0; k--) if (!(f0 === 0 && k === 0) && !(k === fs.length - 1 && f1 === 1)) pts.push(at(fs[k], false));
    return pts;
  };
  const rings = secs.map(ring);
  const n = rings[0].length;
  const pos = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  const idx = [];
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const a = i * n + k;
      const b = i * n + ((k + 1) % n);
      const c = a + n;
      const d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  // 兩端蓋起來
  const capAt = (ri, away) => {
    const base = pos.length / 3;
    const cen = rings[ri].reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / n);
    pos.push(cen.x, cen.y, cen.z);
    for (let k = 0; k < n; k++) {
      const a = ri * n + k;
      const b = ri * n + ((k + 1) % n);
      const pa = rings[ri][k];
      const pb = rings[ri][(k + 1) % n];
      const nrm = pa.clone().sub(cen).cross(pb.clone().sub(cen));
      if (nrm.dot(away) >= 0) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  };
  const last = rings.length - 1;
  capAt(0, secs[0].le.clone().sub(secs[1].le));
  capAt(last, secs[last].le.clone().sub(secs[last - 1].le));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // 邊的方向要朝外：拿上表面中間一點檢查，反了就整個翻過來（蓋子是各自算的，翻的時候只翻側面）
  g.computeVertexNormals();
  const mid = Math.floor(rings.length / 2) * n + Math.floor(nF / 2);
  const nr = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, mid);
  if (nr.dot(secs[Math.floor(rings.length / 2)].up) < 0) {
    const sides = (rings.length - 1) * n * 6;
    for (let i = 0; i < sides; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}
/** 翼面的平面形狀：給一串 [位置, 前緣 x, 弦長, 高度, 厚度]，內插出任一個位置的剖面。 */
function planform(rows, toSec) {
  const at = (s) => {
    let i = 0;
    while (i < rows.length - 2 && s > rows[i + 1][0]) i++;
    const [s0, ...a] = rows[i];
    const [s1, ...b] = rows[i + 1];
    const k = (s - s0) / (s1 - s0);
    return toSec(s, ...a.map((v, j) => v + (b[j] - v) * k));
  };
  const range = (s0, s1) => {
    const ss = [s0, ...rows.map((r) => r[0]).filter((s) => s > s0 + 0.01 && s < s1 - 0.01), s1];
    const out = [];
    for (let i = 0; i < ss.length - 1; i++) {
      const steps = Math.max(1, Math.ceil((ss[i + 1] - ss[i]) / 3));
      for (let j = 0; j < steps; j++) out.push(ss[i] + ((ss[i + 1] - ss[i]) * j) / steps);
    }
    out.push(s1);
    return out.map(at);
  };
  return {at, range};
}
const hingePoint = (sec, fh) => sec.le.clone().addScaledVector(CHORD_DIR, fh * sec.c).addScaledVector(sec.up, naca(fh, sec.t, sec.camber || 0)[2] * sec.c);

// ---------- 字：照實機照片描的「STARLUX」「AIRSORAYAMA」和機號（一個字高 = 175 單位，y 往下 147–322） ----------
// 每一筆是中心線；['a', cx, cy, r, 起, 迄, 反向] 是圓弧（度），['q', 控制點, 終點] 是彎角
const MARKS = {
  STARLUX: {x0: 40, x1: 1712, lw: 31, d: [
    [[262, 162], [96, 162], ['a', 96, 195, 33, -90, 90, 1], [205, 228], ['a', 205, 267, 39.5, -90, 90], [58, 307]],
    [[290, 162], [490, 162]], [[390, 162], [390, 335]],
    [[452, 335], [590, 162], [612, 162], [750, 335]],
    [[768, 162], [930, 162], ['a', 930, 199, 37, -90, 90], [808, 236]], [[915, 236], [992, 335]],
    [[1040, 140], [1040, 307], [1208, 307]],
    [[1245, 140], [1245, 262], ['q', 1245, 307, 1290, 307], [1366, 307], ['q', 1411, 307, 1411, 262], [1411, 140]],
    [[1452, 140], [1694, 330]], [[1694, 140], [1452, 330]],
  ]},
  AIRSORAYAMA: {x0: 40, x1: 2790, lw: 31, d: [
    [[72, 335], [205, 162], [225, 162], [330, 307], [388, 307], [390, 140]],
    [[445, 162], [612, 162], ['a', 612, 199, 37, -90, 90], [488, 236]],
    [[598, 236], [652, 307], [905, 307], ['a', 905, 267, 40, 90, -90, 1], [760, 227], ['a', 760, 194.5, 32.5, 90, 270], [945, 162]],
    [[1205, 162], [1330, 162], ['a', 1330, 199, 37, -90, 90], [1212, 236]],
    [[1318, 236], [1372, 307], [1436, 307], [1568, 162], [1590, 162], [1745, 335]],
    [[1655, 140], [1815, 252], [1815, 335]], [[1815, 252], [1935, 140]],
    [[1890, 335], [2010, 162], [2030, 162], [2172, 307], [2222, 307], [2204, 162], [2268, 162], ['q', 2308, 162, 2316, 200], [2338, 335]],
    [[2300, 190], ['q', 2312, 162, 2350, 162], [2390, 162], ['q', 2432, 162, 2440, 200], [2462, 335]],
    [[2492, 335], [2612, 162], [2632, 162], [2772, 335]],
  ], o: [1083, 235, 108, 74]},
  'B-58554': {x0: 40, x1: 1015, lw: 30, d: (() => {
    const five = (x) => [[x + 110, 162], [x + 15, 162], [x + 15, 222], [x + 80, 222], ['a', x + 80, 264.5, 42.5, -90, 90], [x, 307]];
    return [
      [[60, 162], [140, 162], ['a', 140, 197, 35, -90, 90], [60, 232], [60, 162]], [[60, 232], [148, 232], ['a', 148, 269.5, 37.5, -90, 90], [60, 307], [60, 232]],
      [[235, 236], [310, 236]],
      five(355), five(645), five(790 - 10),
      [[535, 162], [585, 162], ['q', 612, 162, 612, 197], ['q', 612, 232, 585, 232], [535, 232], ['q', 508, 232, 508, 197], ['q', 508, 162, 535, 162]],
      [[535, 232], [585, 232], ['q', 616, 232, 616, 270], ['q', 616, 307, 585, 307], [535, 307], ['q', 504, 307, 504, 270], ['q', 504, 232, 535, 232]],
      [[985, 335], [985, 162], [915, 272], [1012, 272]],
    ];
  })()},
};
/** 把一個字標畫在 g 上：左上角 (0, 0)，字高 h 像素 */
function drawMark(g, name, h, color = '#f6f4ee') {
  const M = MARKS[name], k = h / 175;
  g.save();
  g.scale(k, k);
  g.translate(-M.x0, -147);
  g.beginPath();
  g.rect(M.x0, 147, M.x1 - M.x0, 175); // 斜筆畫的頭尾切平
  g.clip();
  g.strokeStyle = g.fillStyle = color;
  g.lineWidth = M.lw;
  g.lineJoin = 'round';
  const D = Math.PI / 180;
  for (const path of M.d) {
    g.beginPath();
    path.forEach((q, i) => {
      if (q[0] === 'a') g.arc(q[1], q[2], q[3], q[4] * D, q[5] * D, q[4] === -90 && q[6] ? true : !!q[6]);
      else if (q[0] === 'q') g.quadraticCurveTo(q[1], q[2], q[3], q[4]);
      else if (i) g.lineTo(q[0], q[1]);
      else g.moveTo(q[0], q[1]);
    });
    g.stroke();
  }
  if (M.o) { // AIRSORAYAMA 中間的 O：扁圓環，一條橫線、中間一顆球
    const [x, y, a, b] = M.o;
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillRect(x - a, y - 5, a * 2, 10);
    g.beginPath();
    g.arc(x, y, 20, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
const markAspect = (name) => (MARKS[name].x1 - MARKS[name].x0) / 175;
/** 字標貼圖（透明底），回傳貼圖和長寬比 */
function markTex(name, h = 150) {
  const pad = Math.round(h * 0.06), W = Math.ceil(markAspect(name) * h) + pad * 2;
  const tex = canvasTex(W, h + pad * 2, (g) => {
    g.translate(pad, pad);
    drawMark(g, name, h);
  });
  return {tex, aspect: W / (h + pad * 2), padFrac: pad / (h + pad * 2)};
}
/** 貼在曲面上的一張貼紙：surf(a, b) 回傳表面點和法線，a、b 是 0–1。 */
function decal(surf, na, nb, lift = 0.025) {
  const pos = [];
  const uv = [];
  for (let j = 0; j <= nb; j++)
    for (let i = 0; i <= na; i++) {
      const a = i / na;
      const b = j / nb;
      const [p, n] = surf(a, b);
      p.addScaledVector(n, lift);
      pos.push(p.x, p.y, p.z);
      uv.push(a, b);
    }
  const idx = [];
  for (let j = 0; j < nb; j++)
    for (let i = 0; i < na; i++) {
      const a = j * (na + 1) + i;
      idx.push(a, a + 1, a + na + 1, a + 1, a + na + 2, a + na + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 機身側面的一行字：side 1 右邊、-1 左邊；兩邊都從看的人的左邊讀到右邊。 */
function fuseText(name, tStart, yBottom, cap, side) {
  const {tex, aspect, padFrac} = markTex(name);
  const hTot = cap / (1 - 2 * padFrac);
  const len = hTot * aspect;
  const geo = decal((a, b) => {
    // 左邊：讀的方向＝往機尾（t 變大）；右邊：讀的方向＝往機頭
    const t = side < 0 ? tStart + a * len : tStart + len - a * len;
    const y = yBottom - padFrac * hTot + b * hTot;
    const th = thetaAtY(t, y, side);
    const p = fusePoint(t, th);
    const q = fusePoint(t, th, 1).sub(p).normalize();
    return [p, q];
  }, Math.ceil(len / 0.5), 8, 0.02);
  // 讀的方向和 uv 的 u 要一致：右邊的 a 是從機尾往機頭，所以 u 不用翻；兩邊的 v 都是往上
  const m = new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false});
  const o = new THREE.Mesh(geo, m);
  o.renderOrder = 1;
  return o;
}

/** 機身塗裝貼圖：香檳金底、機腹深灰的流線、機腹的大字。u = t/LEN、v = θ/2π（v = 0 在正上方，0.5 在正下方）。 */
function fuseLivery() {
  const W = 4096;
  const H = 1024;
  const X = (t) => (t / LEN) * W;
  const Y = (deg) => (deg / 360) * H;
  return canvasTex(W, H, (g) => {
    g.fillStyle = COL.gold;
    g.fillRect(0, 0, W, H);
    // 很淡的蒙皮接縫
    g.strokeStyle = 'rgba(70,55,30,0.16)';
    g.lineWidth = 1.4;
    for (const t of [3.1, 12.6, 19.4, 28.2, 38.6, 46.2, 53.4, 60.9]) {
      g.beginPath();
      g.moveTo(X(t), 0);
      g.lineTo(X(t), H);
      g.stroke();
    }
    // 機腹：深灰色，往前收成一個尖角（實機照片：從前起落架後面開始，到機腹整流罩變寬），前面還有一道金色斜斜切過去
    const EDGE = [[11.5, 0], [15, 11], [19, 21], [23, 29], [28, 35], [36, 37], [48, 36], [54, 30], [60, 21], [66, 11], [71, 0]];
    g.fillStyle = COL.belly;
    g.beginPath();
    const side = (sg) => {
      const pts = (sg > 0 ? EDGE : [...EDGE].reverse()).map(([t, a]) => [X(t), Y(180 + sg * a)]);
      pts.forEach(([x, y], i) => {
        if (!i) return sg > 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        const [px, py] = pts[i - 1];
        g.bezierCurveTo(px + (x - px) * 0.5, py + (y - py) * 0.42, px + (x - px) * 0.5, py + (y - py) * 0.58, x, y);
      });
    };
    side(1);
    side(-1);
    g.fill();
    g.fillStyle = COL.gold;
    for (const sg of [1, -1]) {
      g.beginPath();
      g.moveTo(X(12.5), Y(180));
      g.quadraticCurveTo(X(18), Y(180 + sg * 7), X(24.5), Y(180 + sg * 33));
      g.lineTo(X(21.6), Y(180 + sg * 30));
      g.quadraticCurveTo(X(16.5), Y(180 + sg * 9), X(12.5), Y(180));
      g.fill();
    }
    // 機腹的大字：站在飛機左邊往上看是正的（往機尾讀）
    const cap = 1.25;
    const h = (cap / (2 * Math.PI * RZ)) * H;
    const kx = W / LEN / (H / (2 * Math.PI * RZ));
    g.save();
    g.translate(X(18.6), Y(180) + h / 2);
    g.scale(kx, -1);
    drawMark(g, 'STARLUX', h);
    g.translate((markAspect('STARLUX') + 1.1) * h, 0);
    drawMark(g, 'AIRSORAYAMA', h);
    g.restore();
  }, {flip: false});
}

/** 機腹整流罩：包住機翼根部的大鼓包。下載模型的這一塊是皺的，所以照它的長寬高（離機頭 25–48 m、半寬 3.7 m、底部離地 2.34 m）用平滑的截面重畫 */
function wingFairing() {
  const T0 = 24.6, T1 = 49, NT = 56, NH = 72, A0 = 104;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= NT; i++) {
    const t = T0 + ((T1 - T0) * i) / NT;
    const grow = smooth01((t - T0) / 5.2) * smooth01((T1 - t) / 8.5);
    for (let j = 0; j <= NH; j++) {
      const a = A0 + ((360 - 2 * A0) * j) / NH, th = (a * Math.PI) / 180, d = Math.min(a, 360 - a);
      const c = Math.cos(th), s = Math.sin(th), base = fusePoint(t, th);
      const n = 2.75, R = (Math.abs(s / 3.72) ** n + Math.abs(c / 3.58) ** n) ** (-1 / n); // 下半圈方一點的截面
      const r0 = Math.hypot(base.y - CY, base.z), k = grow * smooth01((d - A0 - 1) / 27);
      const r = r0 + (R - r0) * k - (k < 0.002 ? 0.02 : 0);
      pos.push(xAt(t), CY + r * c, r * s);
      uv.push(t / LEN, a / 360);
    }
  }
  const W = NH + 1;
  for (let i = 0; i < NT; i++) for (let j = 0; j < NH; j++) {
    const p = i * W + j, q = p + W;
    idx.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 客艙窗戶：一扇一扇真的做出來（圓角長方形的玻璃＋淺色窗框），貼在機身表面，近看邊緣才會利落 */
function cabinWindows(side) {
  const glass = {pos: [], idx: []}, rim = {pos: [], idx: []};
  const n = 20;
  const yc = FLOOR_Y + 1.1;
  // 超橢圓：比橢圓方一點，照實機的窗形
  const pt = (t, w, h, k, lift) => {
    const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.74;
    const tt = t + Math.sign(c) * Math.abs(c) ** e * (w / 2), y = yc + Math.sign(s) * Math.abs(s) ** e * (h / 2);
    return fusePoint(tt, thetaAtY(tt, y, side), lift).toArray();
  };
  const quad = (o, a, b, c, d) => (side > 0 ? o.idx.push(a, b, c, b, d, c) : o.idx.push(a, c, b, b, c, d));
  for (let t = 8.62; t < 58.6; t += 0.635) {
    if (DOORS.some((d) => Math.abs(d - t) < 0.98)) continue;
    let b = glass.pos.length / 3;
    glass.pos.push(...fusePoint(t, thetaAtY(t, yc, side), 0.009).toArray());
    for (let k = 0; k < n; k++) glass.pos.push(...pt(t, 0.25, 0.37, k, 0.009));
    for (let k = 0; k < n; k++) {
      const p = b + 1 + k, q = b + 1 + ((k + 1) % n);
      side > 0 ? glass.idx.push(b, q, p) : glass.idx.push(b, p, q);
    }
    b = rim.pos.length / 3;
    for (let k = 0; k < n; k++) rim.pos.push(...pt(t, 0.25, 0.37, k, 0.009), ...pt(t, 0.275, 0.395, k, 0.02), ...pt(t, 0.32, 0.445, k, 0.008));
    for (let k = 0; k < n; k++) for (const j of [0, 1]) {
      const p = b + k * 3 + j, q = b + ((k + 1) % n) * 3 + j;
      quad(rim, p, q, p + 1, q + 1);
    }
  }
  return [glass, rim].map((o) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setIndex(o.idx);
    g.computeVertexNormals();
    return g;
  });
}

// 垂直尾翼：左右兩面的圖案一樣（都是星星在後、葉形跟著前緣斜），直接從側面投影上去
const FIN = {x0: -37.2, y0: 7.6, w: 15.4, h: 10.2};
function finTex() {
  const K = 132;
  return canvasTex(Math.round(FIN.w * K), Math.round(FIN.h * K), (g, w, h) => {
    const X = (x) => (x - FIN.x0) * K, Y = (y) => h - (y - FIN.y0) * K;
    g.fillStyle = COL.gold;
    g.fillRect(0, 0, w, h);
    // 前緣上半段是銀色的金屬包邊
    const le = (y) => -33.4 + (17.4 - y) * 0.97;
    g.fillStyle = '#d3d5d8';
    g.beginPath();
    g.moveTo(X(le(17.0) - 0.34), Y(16.9)); g.lineTo(X(le(17.0) + 1.2), Y(17.0)); g.lineTo(X(le(11.9) + 1.2), Y(11.9)); g.lineTo(X(le(11.9) - 0.34), Y(11.75));
    g.closePath();
    g.fill();
    g.fillStyle = '#f4f2ec';
    // 兩片葉形：後上角、前下角是尖的，前上角、後下角是圓的（四個角的位置從實機照片換算）
    for (const [a, b, c, d] of [[[-34.2, 14.93], [-32.51, 14.98], [-30.57, 13.07], [-32.15, 13.02]], [[-33.92, 12.89], [-32.34, 12.96], [-30.32, 10.97], [-31.84, 10.9]]]) {
      const P = ([x, y]) => [X(x), Y(y)], L = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const [A, B, C, D] = [a, b, c, d].map(P);
      g.beginPath();
      g.moveTo(...A);
      g.lineTo(...L(A, B, 0.68)); g.quadraticCurveTo(...B, ...L(B, C, 0.22));
      g.lineTo(...C);
      g.lineTo(...L(C, D, 0.62)); g.quadraticCurveTo(...D, ...L(D, A, 0.22));
      g.lineTo(...L(D, A, 0.86)); g.quadraticCurveTo(...L(D, A, 0.97), ...A);
      g.fill();
    }
    // 八角星：上下、左右四根長的，中間四根短的
    g.beginPath();
    const R = [0.76, 0.3, 0.6, 0.3];
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.12 : R[(i / 2) % 4];
      g.lineTo(X(-34.39) + Math.cos(an) * r * K, Y(13.85) + Math.sin(an) * r * K);
    }
    g.closePath();
    g.fill();
  });
}
const planar = (geo, fu, fv) => {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv[i * 2] = fu(p.getX(i), p.getY(i), p.getZ(i)), uv[i * 2 + 1] = fv(p.getX(i), p.getY(i), p.getZ(i));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
};

// 機翼：從正上方投影的一張圖，左右共用：淺灰底、前緣一條銀色金屬、縫翼和翼板的細接縫
const WING = {x0: -14, w: 25.6, z0: 2.8, d: 28.2};
const WING_LE = monotone([3, 4.5, 6, 7.5, 10.5, 13.5, 30.5], [10.37, 9.58, 8.4, 7.25, 5.26, 2.9, -9.0]);
const WING_TE = monotone([3, 9, 10.5, 13.5, 30.5], [-2.7, -2.92, -3.15, -4.16, -11.1]);
function wingTex() {
  return canvasTex(2048, 2048, (g, w, h) => {
    const X = (x) => ((x - WING.x0) / WING.w) * w, Z = (z) => h - ((z - WING.z0) / WING.d) * h;
    const at = (z, f) => [X(WING_LE(z) - f * (WING_LE(z) - WING_TE(z))), Z(z)];
    g.fillStyle = COL.wing;
    g.fillRect(0, 0, w, h);
    const line = (f, za, zb) => {
      g.beginPath();
      for (let z = za; z <= zb + 1e-6; z += (zb - za) / 24) g.lineTo(...at(z, f));
      g.stroke();
    };
    // 前緣的金屬（起飛時會伸出去的縫翼，前面沒有上漆）
    g.fillStyle = '#a9afb6';
    g.beginPath();
    for (let z = 4.5; z <= 30; z += 0.5) g.lineTo(X(WING_LE(z) + 1.5), Z(z));
    for (let z = 30; z >= 4.5; z -= 0.5) g.lineTo(X(WING_LE(z) - 0.42 - (WING_LE(z) - WING_TE(z)) * 0.018), Z(z));
    g.fill();
    g.strokeStyle = 'rgba(70,76,84,0.62)';
    g.lineWidth = 2.2;
    line(0.13, 4.6, 29.6);
    for (const z of [4.6, 10.1, 13.9, 17.8, 21.7, 25.7, 29.6]) { // 內側一片下垂前緣＋外側六片縫翼（分段的位置是估的）
      g.beginPath();
      g.moveTo(X(WING_LE(z) + 1), Z(z));
      g.lineTo(...at(z, 0.13));
      g.stroke();
    }
    g.strokeStyle = 'rgba(70,76,84,0.3)';
    g.lineWidth = 1.4;
    line(0.2, 3.2, 30);
    line(0.58, 3.2, 30);
    for (const z of [6.4, 10.4, 14.8, 19.2, 23.6, 27.8]) {
      g.beginPath();
      g.moveTo(...at(z, 0.2));
      g.lineTo(...at(z, 0.58));
      g.stroke();
    }
  });
}

/** 駕駛艙的六片窗：黑色框裡面一片一片的玻璃（正前方兩片大的、兩側各兩片），照實機照片。u = 繞機身的角度、v = 從前到後 */
function cockpitTex(thMax) {
  return canvasTex(2048, 512, (g, w, h) => {
    const X = (deg) => (deg / thMax / 2 + 0.5) * w;
    g.fillStyle = '#17181b';
    g.fillRect(0, 0, w, h);
    const pane = (pts, r) => {
      const q = pts.map(([d, v]) => [X(d), v * h]);
      const n = q.length;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = q[(i + n - 1) % n], b = q[i];
        i ? 0 : g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        g.arcTo(b[0], b[1], q[(i + 1) % n][0], q[(i + 1) % n][1], r);
      }
      g.closePath();
      const f = g.createLinearGradient(0, h * 0.1, 0, h * 0.95);
      f.addColorStop(0, '#5f7280');
      f.addColorStop(1, '#33414c');
      g.fillStyle = f;
      g.fill();
      g.strokeStyle = '#8d9297';
      g.lineWidth = 5;
      g.stroke();
    };
    for (const s of [1, -1]) {
      pane([[s * 1.8, 0.14], [s * 33, 0.14], [s * 28, 0.88], [s * 1.8, 0.88]], 34);
      pane([[s * 37, 0.14], [s * 54, 0.16], [s * 50, 0.86], [s * 32, 0.87]], 30);
      pane([[s * 58, 0.18], [s * 70, 0.3], [s * 66, 0.8], [s * 54, 0.85]], 30);
    }
  }, {flip: false});
}

// ---------- 主體 ----------
export function buildPlane() {
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  // 姿態：att 繞著主輪著地點抬頭；roll 繞著機身中心側傾
  const att = new THREE.Group();
  att.position.set(XMG, 0, 0);
  const body = new THREE.Group();
  body.position.set(-XMG, 0, 0);
  const rollG = new THREE.Group();
  rollG.position.set(0, CY, 0);
  const inner = new THREE.Group();
  inner.position.set(0, -CY, 0);
  root.add(att);
  att.add(body);
  body.add(rollG);
  rollG.add(inner);

  const parts = {};
  const pieces = [];
  const part = (id) => (parts[id] ||= {id, meshes: [], pieces: []});
  const piece = (id, objs, vec, order, parent = inner) => {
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
    parent.add(g);
    const p = {id, obj: g, vec: new THREE.Vector3(...vec), order, x: 0, v: 0, target: 0, wait: 0, hinge: 0};
    part(id).pieces.push(p);
    pieces.push(p);
    return g;
  };
  /** 會轉的東西（舵面、起落架）：外層 pivot 在轉軸上，裡面的網格往回移。 */
  const pivoted = (objs, pivot) => {
    const pg = new THREE.Group();
    pg.position.copy(pivot);
    for (const o of objs) {
      o.position.sub(pivot);
      pg.add(o);
    }
    return pg;
  };

  const goldM = mat.gold();
  const creamM = mat.cream();
  const livery = fuseLivery();
  livery.wrapT = THREE.RepeatWrapping;
  const liveryM = mat.gold();
  liveryM.color.set('#ffffff');
  liveryM.map = livery;
  const wingM = mat.white();
  wingM.color.set('#ffffff');
  wingM.map = wingTex();
  const stabM = mat.white();
  stabM.color.set(COL.stab);
  const greyM = mat.white();
  greyM.color.set(COL.wing);
  const wingUV = (geo) => planar(geo, (x) => (x - WING.x0) / WING.w, (x, y, z) => (Math.abs(z) - WING.z0) / WING.d);
  // 客艙窗戶：平常是深藍灰的玻璃，客艙燈打開時從裡面亮起來
  const windowM = new THREE.MeshPhysicalMaterial({color: '#25303d', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#ffd08a', emissiveIntensity: 0, side: THREE.DoubleSide});
  windowM.userData.light = 'cabin';
  windowM.userData.lamp = {on: 1.8, off: 0};
  const rimWinM = mat.plastic('#d8d3c4', 0.4);
  rimWinM.side = THREE.DoubleSide;

  // ================= 第一層：機身外殼 =================
  const deg = Math.PI / 180;
  const T_NOSE = SEAM_N;
  const T_TAIL = SEAM_T;
  {
    // 機頭：含駕駛艙窗戶，往前拆
    const out = [...skGroups('noseSkin').map((g) => mesh(skinGeo(g), liveryM)), mesh(fuseGeo(1.3, T_NOSE, 0, Math.PI * 2, {grow: -0.2, inside: true}), creamM)];
    // 駕駛艙窗戶：下載的模型（A350 招牌的「浣熊眼罩」黑框窗）
    const glassMs = skGroups('nose').map((g) => mesh(skGeo(g), null));
    {
      // 每個角度，玻璃從離機頭多遠開始、到多遠結束：貼圖的 v 照這個攤平，窗框就會跟著眼罩的弧度走
      const vs = glassMs.flatMap((m) => {
        const p = m.geometry.attributes.position;
        return [...Array(p.count).keys()].map((i) => {
          const t = NOSE_X - p.getX(i);
          return {t, a: (Math.atan2(p.getZ(i), p.getY(i) - CY - fDy(t)) * 180) / Math.PI};
        });
      });
      const thMax = Math.max(...vs.map((v) => Math.abs(v.a)));
      const st = [];
      for (let a = -thMax; a <= thMax + 0.01; a += thMax / 24) {
        const near = vs.filter((v) => Math.abs(v.a - a) < 3.2).map((v) => v.t);
        if (near.length) st.push([a, Math.min(...near), Math.max(...near)]);
      }
      const lo = monotone(st.map((q) => q[0]), st.map((q) => q[1])), hi = monotone(st.map((q) => q[0]), st.map((q) => q[2]));
      const ang = (x, y, z) => (Math.atan2(z, y - CY - fDy(NOSE_X - x)) * 180) / Math.PI;
      const glassM = new THREE.MeshPhysicalMaterial({color: '#ffffff', map: cockpitTex(thMax), roughness: 0.14, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide});
      for (const m of glassMs) {
        planar(m.geometry, (x, y, z) => ang(x, y, z) / thMax / 2 + 0.5, (x, y, z) => {
          const a = ang(x, y, z), l = lo(a), h = hi(a);
          return h - l < 0.02 ? 0.5 : (NOSE_X - x - l) / (h - l);
        });
        m.material = glassM;
      }
      out.push(...glassMs);
      // 雨刷：停在正中間的柱子兩邊，直直收著
      const rc = new THREE.Raycaster(), wp = [];
      for (const s2 of [-1, 1]) {
        const line = [];
        for (let t = 1.75; t <= 2.95; t += 0.15) {
          rc.set(new THREE.Vector3(NOSE_X - t, 30, s2 * 0.06), new THREE.Vector3(0, -1, 0));
          const h = rc.intersectObjects(glassMs, false)[0];
          if (h) line.push(h.point.add(new THREE.Vector3(0.012, 0.035, 0)));
        }
        if (line.length > 2) wp.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 16, 0.017, 6));
      }
      if (wp.length) out.push(mesh(merge(wp), mat.plastic('#26282b', 0.5)));
    }
    // 接口蓋一圈 4 公分的細帶（同樣的塗裝，凸出 4 mm），把兩塊網格接縫的細縫蓋住；真的飛機這裡也有一圈蒙皮接縫
    out.push(mesh(fuseGeo(SEAM_N - 0.02, SEAM_N + 0.02, 0, Math.PI * 2, {grow: 0.004}), liveryM));
    piece('nose', out, [11, 1.5, 0], 1);
    // 空速管：機頭兩側各兩根 L 形的小管子，量飛機飛多快
    {
      const g = [];
      for (const s2 of [-1, 1])
        for (const [t, dy] of [[4.4, -0.35], [4.9, -0.75]]) {
          const th = thetaAtY(t, CY + dy, s2);
          const p = fusePoint(t, th);
          const q = fusePoint(t, th, 0.22);
          g.push(rod([p.x, p.y, p.z], [q.x, q.y, q.z], 0.025, 8));
          g.push(rod([q.x, q.y, q.z], [q.x + 0.28, q.y, q.z], 0.02, 8));
        }
      piece('pitot', [mesh(merge(g), mat.chrome())], [13, 2.5, 0], 1);
    }
  }
  {
    // 機身中段切成四塊：上蓋、左右兩面牆、肚子
    const TOP = [298 * deg, 422 * deg];
    const R = [62 * deg, 125 * deg];
    const BOT = [125 * deg, 235 * deg];
    const L = [235 * deg, 298 * deg];
    const shell = (a, b) => [mesh(fuseGeo(T_NOSE, T_TAIL, a, b), liveryM), mesh(fuseGeo(T_NOSE, T_TAIL, a, b, {grow: -0.1, inside: true}), creamM)];
    const lid = shell(...TOP);
    // 機頂正中間的大字（從左邊看是正的）；機身兩側的字在兩面牆上
    {
      const cap = 1.25;
      let t0 = 9;
      for (const w of ['STARLUX', 'AIRSORAYAMA']) {
        const {tex, aspect, padFrac} = markTex(w);
        const hTot = cap / (1 - 2 * padFrac), len = hTot * aspect, t1 = t0;
        const o = new THREE.Mesh(
          decal((a, b) => {
            const t = t1 + a * len, th = ((b - 0.5) * hTot) / RZ;
            return [fusePoint(t, th), new THREE.Vector3(0, Math.cos(th), Math.sin(th))];
          }, Math.ceil(len / 0.6), 6, 0.015),
          new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false}),
        );
        o.renderOrder = 1;
        lid.push(o);
        t0 += len + cap * 1.1;
      }
    }
    // 防撞燈（上）：機身頂上一顆紅燈
    {
      const b = new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      b.scale(1.4, 0.8, 1);
      const p = fusePoint(33, 0);
      b.translate(p.x, p.y, 0);
      lid.push(mesh(b, mat.lamp('#ff2a1a', 0.04, 'beacon', 4)));
    }
    piece('fuselage', lid, [0, 16, 0], 1);
    const wr = shell(...R);
    const wl = shell(...L);
    // 機身兩側：窗戶上面一行字（STARLUX 在 1、2 號門中間，AIRSORAYAMA 從 2 號門後面開始）、機號在 1 號門後面窗戶下和 4 號門前面窗戶上
    for (const [w, side] of [[wr, 1], [wl, -1]]) {
      w.push(fuseText('STARLUX', 15.0, CY + 0.66, 0.7, side), fuseText('AIRSORAYAMA', 24.5, CY + 0.66, 0.7, side));
      w.push(fuseText('B-58554', 7.95, CY - 0.5, 0.27, side), fuseText('B-58554', 56.6, CY + 0.62, 0.27, side));
      const [gl, rim] = cabinWindows(side);
      const a = new THREE.Mesh(gl, windowM), b = new THREE.Mesh(rim, rimWinM);
      a.receiveShadow = b.receiveShadow = true;
      w.push(a, b);
    }
    piece('fuselage', wr, [0, 4, 10], 1);
    piece('fuselage', wl, [0, 4, -10], 1);
    // 肚子：機身底部加上機腹整流罩（包住機翼根部和主起落架艙），塗裝接著機身：兩側金色、底下深灰
    const belly = shell(...BOT);
belly.push(mesh(wingFairing(), liveryM));
    // 防撞燈（下）；降落燈在機翼根部的前緣裡
    {
      const b = new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      b.scale(1.4, 0.8, 1);
      b.translate(xAt(40), CY - 2.2 - 1.4, 0);
      belly.push(mesh(b, mat.lamp('#ff2a1a', 0.04, 'beacon', 4)));
    }
    piece('fuselage', belly, [0, -1.2, 0], 1);
    // 天線：機背兩片、機腹兩片小刀片
    {
      const blade = (t, top) => {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0);
        sh.lineTo(-0.55, 0);
        sh.lineTo(-0.62, 0.42);
        sh.lineTo(-0.45, 0.42);
        sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, {depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2});
        g.translate(0.3, 0, -0.025);
        if (!top) g.scale(1, -1, 1);
        const p = top ? fusePoint(t, 0) : new THREE.Vector3(xAt(t), CY - (t > 26 && t < 52 ? 3.55 : 3.0), 0);
        g.translate(p.x, p.y - (top ? 0.03 : -0.03), 0);
        return g;
      };
      const am = mat.plastic('#dcdcd6', 0.4);
      // 機背後段的白色大鼓包：衛星上網的天線罩（實機照片在 3、4 號門中間，大小照照片估）
      const dome = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1.45, 0.5, 0.72);
      const dp = fusePoint(50, 0);
      dome.translate(dp.x, dp.y - 0.1, 0);
      piece('antennas', [mesh(merge([blade(20, true), blade(38, true)]), am), mesh(dome, mat.white())], [0, 17.5, 0], 1);
      piece('antennas', [mesh(merge([blade(15, false), blade(56, false)]), am)], [0, -2.2, 0], 1);
    }
    // 機門：8 片，比機身凸一點點，跟著兩面牆拆
    const doorT = canvasTex(320, 560, (g, w, h) => {
      g.fillStyle = COL.gold;
      g.fillRect(0, 0, w, h);
      const box = (d, r, c, lw) => {
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.beginPath();
        g.roundRect(d, d, w - d * 2, h - d * 2, r);
        g.stroke();
      };
      box(3, 40, 'rgba(60,48,26,0.75)', 4); // 門縫
      box(15, 34, '#f2efe6', 15); // 白色框線
      g.fillStyle = '#d8d3c4'; // 門上的小窗
      g.beginPath();
      g.arc(w / 2, h * 0.36, 27, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#25303d';
      g.beginPath();
      g.arc(w / 2, h * 0.36, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(50,42,26,0.7)'; // 把手
      g.beginPath();
      g.roundRect(w / 2 - 34, h * 0.5, 68, 15, 5);
      g.fill();
    });
    const doorM = mat.gold();
    doorM.color.set('#ffffff');
    doorM.map = doorT;
    for (const side of [1, -1]) {
      const objs = DOORS.map((d) =>
        mesh(
          decal((a, b) => {
            const t = side < 0 ? d - 0.535 + a * 1.07 : d + 0.535 - a * 1.07;
            const th = thetaAtY(t, FLOOR_Y + b * 1.93, side);
            const p = fusePoint(t, th);
            return [p, fusePoint(t, th, 1).sub(p).normalize()];
          }, 3, 8, 0.03),
          doorM,
        ),
      );
      piece('doors', objs, [0, 4, side * 11.5], 1);
    }
  }
  {
    // 機尾：往後拆；尾巴最後面是輔助動力（APU）的排氣口
    const out = [...skGroups('tailSkin').map((g) => mesh(skinGeo(g), liveryM)), mesh(fuseGeo(T_TAIL, 71.4, 0, Math.PI * 2, {grow: -0.1, inside: true}), creamM)];
    // 尾巴最尖端：輔助動力的排氣口。實機最後一截是沒上金漆的深色金屬，中間是空的
    {
      const T = LEN / 2 + 35.13; // 下載的機尾外殼到這裡為止
      const r = fRz(T), c = CY + fDy(T);
      const prof = [[r * 1.0, 0], [r * 0.93, 0.25], [r * 0.8, 0.55], [r * 0.76, 0.6], [r * 0.7, 0.58], [r * 0.72, 0.2], [r * 0.7, -0.35], [0.001, -0.36]];
      const g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 40);
      g.rotateZ(Math.PI / 2); // 軸朝機尾（−x）
      g.scale(1, fRy(T) / r, 1);
      g.translate(xAt(T), c, 0);
      out.push(mesh(g, new THREE.MeshStandardMaterial({color: '#4d4f53', roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide})));
      // 白色的尾燈：排氣口上面
      const p = fusePoint(T - 0.12, 0);
      out.push(mesh(span([p.x - 0.14, p.y - 0.03, -0.06], [p.x + 0.12, p.y + 0.07, 0.06], 0.03), mat.lamp('#ffffff', 0.04, 'nav', 3)));
    }
    out.push(mesh(fuseGeo(SEAM_T - 0.02, SEAM_T + 0.02, 0, Math.PI * 2, {grow: 0.004}), liveryM));
    piece('tailcone', out, [-11, 2.5, 0], 1);
  }

  // 垂直尾翼和方向舵（下載的模型）
  const surf = {flaps: [], ailerons: [], spoilers: [], elevators: [], rudder: null, slats: []};
  const ray = new THREE.Raycaster();
  /** 從 o 往 d 打一條線，打到 meshes 的第一個點和法線 */
  const castOn = (meshes, o, d) => {
    ray.set(o, d);
    const h = ray.intersectObjects(meshes, false)[0];
    return h ? {p: h.point.clone(), n: h.face.normal.clone()} : null;
  };
  /** 某個高度（或某個 z）附近，網格最前面的 x（前緣） */
  const leAt = (verts, key, v) => {
    // 頂點很稀：先每 0.5 公尺取一次前緣，沒有點的地方用上下兩站內插
    const cache = (verts.__le ||= {});
    if (!cache[key]) {
      const lo = Math.min(...verts.map((p) => p[key]));
      const hi = Math.max(...verts.map((p) => p[key]));
      const rows = [];
      for (let s = lo; s <= hi + 1e-6; s += 0.5) {
        const near = verts.filter((p) => Math.abs(p[key] - s) < 0.4);
        if (near.length) rows.push([s, Math.max(...near.map((p) => p.x))]);
      }
      cache[key] = rows;
    }
    const rows = cache[key];
    if (v <= rows[0][0]) return rows[0][1];
    for (let i = 0; i < rows.length - 1; i++)
      if (v <= rows[i + 1][0]) return rows[i][1] + ((rows[i + 1][1] - rows[i][1]) * (v - rows[i][0])) / (rows[i + 1][0] - rows[i][0]);
    return rows[rows.length - 1][1];
  };
  let logoC = new THREE.Vector3(-28, 11.7, 0);
  {
    const finLM = mat.gold();
    finLM.color.set('#ffffff');
    finLM.map = finTex();
    const finUV = (geo) => planar(geo, (x) => (x - FIN.x0) / FIN.w, (x, y) => (y - FIN.y0) / FIN.h);
    const finM = skGroups('fin').map((g) => mesh(finUV(skGeo(g)), finLM));
    const out = [...finM];
    const fv = vertsOf(finM);
    logoC = new THREE.Vector3(-32.2, 13, 0);
    // 尾翼頂端的白色閃光燈
    const ymax = Math.max(...fv.map((p) => p.y));
    const top = fv.filter((p) => p.y > ymax - 0.2);
    const tx = top.reduce((m, p) => m + p.x, 0) / top.length;
    out.push(mesh(span([tx - 0.15, ymax - 0.05, -0.08], [tx + 0.15, ymax + 0.09, 0.08], 0.03), mat.lamp('#ffffff', 0.04, 'strobe', 5)));
    piece('fin', out, [-5, 9, 0], 1);
    const rm = skGroups('rudder').map((g) => mesh(finUV(skGeo(g)), finLM));
    const [A, B] = hingeOf(rm, 'y');
    const pg = pivoted(rm, A);
    surf.rudder = {grp: pg, axis: B.clone().sub(A).normalize()};
    piece('rudder', [pg], [-9, 9, 0], 1);
  }
  // 水平尾翼和升降舵（左右各一）
  for (const side of [1, -1]) {
    const S = side > 0 ? 'R' : 'L';
    const sm = skGroups('stab', S).map((g) => mesh(skGeo(g), stabM));
    const out = [...sm];
    // 標誌燈：水平尾翼上面一顆燈，往上照著垂直尾翼的標誌
    {
      const sv = vertsOf(sm);
      const zz = side * 7.4;
      let near = sv.filter((p) => Math.abs(p.z - zz) < 0.6);
      if (near.length < 2) near = sv.filter((p) => Math.abs(p.z - zz) < 2.5);
      const le = near.length ? Math.max(...near.map((p) => p.x)) : -30;
      const te = near.length ? Math.min(...near.map((p) => p.x)) : -33;
      const lx = le - 0.35 * (le - te);
      const h = castOn(sm, new THREE.Vector3(lx, 40, zz), new THREE.Vector3(0, -1, 0));
      const lp = h ? h.p : new THREE.Vector3(lx, CY + 1.6, zz);
      out.push(mesh(span([lp.x - 0.15, lp.y - 0.02, lp.z - 0.08], [lp.x + 0.15, lp.y + 0.1, lp.z + 0.08], 0.03), mat.lamp('#fff3dc', 0.04, 'logo', 3)));
      const spot = new THREE.SpotLight('#fff1d8', 2.2, 9, 0.38, 0.7, 1);
      spot.position.copy(lp).add(new THREE.Vector3(0, 0.15, 0));
      spot.target.position.copy(logoC);
      spot.userData.light = 'logo';
      out.push(spot, spot.target);
    }
    piece('stab', out, [-8, 1, side * 6], 1);
    const em = skGroups('elevator', S).map((g) => mesh(skGeo(g), stabM));
    const [A, B] = hingeOf(em, 'z');
    const pg = pivoted(em, A);
    const axis = B.clone().sub(A).normalize();
    if (axis.z < 0) axis.negate();
    surf.elevators.push({grp: pg, axis});
    piece('elevator', [pg], [-11, 1, side * 7], 1);
  }

  // ================= 第三層：機翼（下載的模型） =================
  // 機翼每一站的前緣、後緣、高度（tools/plane_export.py 切出來的）：給油箱、翼尖燈、擾流板定位
  const WT = SK_META.WING.map(([z, le, te, yle, ytop, ybot]) => ({z, le: le + SK_DX, te: te + SK_DX, yle, ytop, ybot}));
  const wingAt = (z) => {
    let i = 0;
    while (i < WT.length - 2 && z > WT[i + 1].z) i++;
    const a = WT[i];
    const b = WT[i + 1];
    const k = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
    const o = {};
    for (const key of ['yle', 'ytop', 'ybot']) o[key] = a[key] + (b[key] - a[key]) * k;
    // 前緣、後緣用整理過的輪廓：切出來的數字在引擎吊架、襟翼滑軌那幾站會量到別的零件
    o.le = WING_LE(z);
    o.te = WING_TE(z);
    return o;
  };
  const wingSec = (z, side) => {
    const w = wingAt(z);
    const c = w.le - w.te;
    return {le: new THREE.Vector3(w.le, w.yle, side * z), c, t: Math.min(0.14, (w.ytop - w.ybot) / c), camber: 0.02, up: new THREE.Vector3(0, 1, 0)};
  };
  /** 一塊有厚度的薄板：top 是上表面的格點（nu × nv），往下長 th */
  const slab = (top, nu, nv, th) => {
    const pos = [];
    for (const p of top) pos.push(p.x, p.y, p.z);
    for (const p of top) pos.push(p.x, p.y - th, p.z);
    const idx = [];
    const N = top.length;
    const at = (u, v) => u * nv + v;
    for (let u = 0; u < nu - 1; u++)
      for (let v = 0; v < nv - 1; v++) {
        const a = at(u, v);
        const b = at(u + 1, v);
        const c = at(u, v + 1);
        const d = at(u + 1, v + 1);
        idx.push(a, c, b, b, c, d, a + N, b + N, c + N, b + N, d + N, c + N);
      }
    const ring = [];
    for (let u = 0; u < nu; u++) ring.push(at(u, 0));
    for (let v = 1; v < nv; v++) ring.push(at(nu - 1, v));
    for (let u = nu - 2; u >= 0; u--) ring.push(at(u, nv - 1));
    for (let v = nv - 2; v > 0; v--) ring.push(at(0, v));
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      idx.push(a, b, a + N, b, b + N, a + N);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const fuelM = new THREE.MeshStandardMaterial({color: '#f0a43a', emissive: '#a0520a', emissiveIntensity: 0.25, roughness: 0.5, transparent: true, opacity: 0.85});
  const fuelObjs = [];
  // 引擎外殼上的導流片在模型裡和機翼、縫翼混在一起，又浮在外殼上面：先拆出來，等引擎畫好再貼回外殼
  const strakes = {L: [], R: []};
  const sideMeshes = (part, S, kind = null, m = wingM) =>
    skGroups(part, S, kind).map((g) => {
      let geo = skGeo(g);
      if (part === 'wings' || part === 'slats') {
        const {out, rest} = splitParts(geo, (b) => b.min.x > 8.6 && b.max.x < 9.4 && b.max.x - b.min.x < 0.6);
        if (out.attributes.position.count) strakes[S].push(out), (geo = rest);
      }
      return mesh(m === wingM ? wingUV(geo) : geo, m);
    });
  for (const side of [1, -1]) {
    const S = side > 0 ? 'R' : 'L';
    const wm = sideMeshes('wings', S);
    const main = [...wm];
    // 降落燈：機翼根部前緣的凹洞裡，外面蓋一片透明的罩子
    for (const w of wm)
      for (const o of openings(w.geometry, ({box: b, c}) => c.x > 9.4 && c.x < 9.9 && b.max.x - b.min.x < 0.4)) {
        const refl = mat.chrome();
        refl.side = THREE.DoubleSide;
        main.push(mesh(capOf(o, new THREE.Vector3(-0.1, 0, 0)), refl));
        const l = mesh(new THREE.SphereGeometry(0.075, 18, 12), mat.lamp('#fff8e6', 0.04, 'landing', 5));
        l.position.copy(o.c).add(new THREE.Vector3(-0.02, 0, 0));
        main.push(l);
        const cover = mesh(capOf(o, new THREE.Vector3(0.015, 0, 0)), new THREE.MeshPhysicalMaterial({color: '#cfd8de', roughness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false}));
        cover.castShadow = false;
        main.push(cover);
      }
    // 主起落架收進去的凹槽：機翼下面這塊本來就是開口，裡面放一片深色的頂板，才不會直接看穿
    {
      const bay = mesh(span([-0.9, 5.08, side * 3.1], [2.5, 5.13, side * 5.7], 0.02), mat.plastic('#4a4e54', 0.7));
      bay.castShadow = false;
      main.push(bay);
    }
    // 翼尖的導航燈（左紅右綠）和白色閃光燈
    {
      const tip = WT[WT.length - 1];
      const y = tip.yle;
      const z = side * (tip.z + 0.05);
      main.push(mesh(span([tip.le - 0.55, y - 0.06, z - 0.08], [tip.le - 0.25, y + 0.06, z + 0.08], 0.03), mat.lamp(side > 0 ? COL.green : COL.red, 0.04, 'nav', 3.2)));
      main.push(mesh(span([tip.le - 0.9, y - 0.05, z - 0.07], [tip.le - 0.65, y + 0.05, z + 0.07], 0.03), mat.lamp('#ffffff', 0.04, 'strobe', 5)));
    }
    piece('wings', main, [0, 2.5, side * 7], 3);
    // 縫翼（機翼根部的下垂前緣）：起飛降落時往前、往下伸出來；轉軸在後緣
    {
      const sm = sideMeshes('slats', S);
      const [A, B] = hingeOf(sm, 'z', true);
      const pg = pivoted(sm, A);
      const axis = B.clone().sub(A).normalize();
      if (axis.z < 0) axis.negate();
      surf.slats.push({grp: pg, axis, base: pg.position.clone(), side});
      piece('slats', [pg], [3.5, 3.2, side * 7], 3);
    }
    // 襟翼滑軌罩：機翼下面像小船一樣的長條
    piece('fairings', sideMeshes('fairings', S, null, greyM), [0, 1.0, side * 7], 3);
    // 翼尖小翼：往上彎起來
    piece('winglets', sideMeshes('winglets', S, null, goldM), [0, 4, side * 11], 3);
    // 襟翼（內側、外側兩段）：繞著前緣往下轉，同時往後滑
    for (const k of ['in', 'out']) {
      const fm = sideMeshes('flaps', S, k);
      const [A, B] = hingeOf(fm, 'z');
      const pg = pivoted(fm, A);
      const axis = B.clone().sub(A).normalize();
      if (axis.z < 0) axis.negate();
      surf.flaps.push({grp: pg, axis, base: pg.position.clone(), side});
      piece('flaps', [pg], [-4, 1.6, side * 7], 3);
    }
    // 副翼
    {
      const am = sideMeshes('ailerons', S);
      const [A, B] = hingeOf(am, 'z');
      const pg = pivoted(am, A);
      const axis = B.clone().sub(A).normalize();
      if (axis.z < 0) axis.negate();
      surf.ailerons.push({grp: pg, axis, side});
      piece('ailerons', [pg], [-4, 3, side * 8.5], 3);
    }
    // 擾流板：襟翼前面、貼在上表面的六片薄板（照機翼真正的上表面一點一點打下來），前緣是轉軸
    const spM = mat.plastic('#cbd0d4', 0.4);
    spM.side = THREE.DoubleSide;
    const flapV = vertsOf(sideMeshes('flaps', S));
    // 襟翼前緣：內側、外側兩段各是一條直線
    const flapLE = (a, b) => {
      const at = (z) => Math.max(...flapV.filter((p) => Math.abs(Math.abs(p.z) - z) < 0.5 && Math.abs(p.z) >= a - 0.01 && Math.abs(p.z) <= b + 0.01).map((p) => p.x));
      const xa = at(a), xb = at(b);
      return (z) => xa + ((xb - xa) * (z - a)) / (b - a);
    };
    const inn = flapLE(3.1, 10.54), outn = flapLE(10.57, 20.1);
    for (const [za, zb] of [[4.0, 7.15], [7.25, 10.4], [10.7, 13.0], [13.1, 15.4], [15.5, 17.7], [17.8, 19.95]]) {
      const fle = zb < 10.5 ? inn : outn;
      const NU = 6;
      const NV = 4;
      const top = [];
      // 每一站：在擾流板前緣和它前面 1 公尺各打一條線量機翼表面，照這個斜度往後延伸，板子才會平平貼著、不會翹起來
      const topY = (x, z) => castOn(wm, new THREE.Vector3(x, 40, side * z), new THREE.Vector3(0, -1, 0))?.p.y;
      const prof = [za, zb].map((z) => {
        const x0 = fle(z) + 1.08, y0 = topY(x0, z), y1 = topY(x0 + 1, z), y2 = topY(x0 + 2, z);
        const s1 = y1 - y0, s2 = y2 - y1;
        return {z, x0, y0, s: s1 + (s1 - s2) / 2, c: (s1 - s2) / 2};
      });
      for (let u = 0; u < NU; u++)
        for (let v = 0; v < NV; v++) {
          const k = u / (NU - 1), d = (1.05 * v) / (NV - 1);
          const [a, b] = prof.map((q) => new THREE.Vector3(q.x0 - d, q.y0 - q.s * d - q.c * d * d + 0.014, side * q.z));
          top.push(a.lerp(b, k));
        }
      const A = top[0].clone();
      const B = top[(NU - 1) * NV].clone();
      const pg = pivoted([mesh(slab(side > 0 ? top : top, NU, NV, 0.05), spM)], A);
      const axis = B.clone().sub(A).normalize();
      if (axis.z < 0) axis.negate();
      surf.spoilers.push({grp: pg, axis, side});
      piece('spoilers', [pg], [0, 5, side * 7], 3);
    }
    // 油箱：翅膀裡面的一大塊（看透視才看得到）
    // 每一站在弦長 40% 的地方往上、往下打線，量真的上下表面，油箱放正中間、厚度留六成
    const tank = [];
    for (let z = 3.6; z <= 27; z += 1.2) {
      const w = wingAt(z);
      const c = w.le - w.te;
      const x = w.le - 0.4 * c;
      const up = castOn(wm, new THREE.Vector3(x, -10, side * z), new THREE.Vector3(0, 1, 0));
      const dn = castOn(wm, new THREE.Vector3(x, 40, side * z), new THREE.Vector3(0, -1, 0));
      if (!up || !dn) continue;
      const mid = (up.p.y + dn.p.y) / 2;
      const th = (dn.p.y - up.p.y) * 0.6;
      const tc = c * 0.42;
      tank.push({le: new THREE.Vector3(w.le - 0.19 * c, mid, side * z), c: tc, t: Math.max(0.02, th / tc / 1.0), camber: 0, up: new THREE.Vector3(0, 1, 0)});
    }
    fuelObjs.push(mesh(loft(tank, 0.02, 0.98), fuelM));
  }
  fuelObjs.push(mesh(span([xAt(37.5), CY - 2.55, -1.1], [xAt(31.5), CY - 1.6, 1.1], 0.3), fuelM)); // 中央油箱（翼根中間）
  piece('fuelTank', fuelObjs, [0, 1.2, 0], 3);

  // ================= 第二層：客艙 =================
  {
    // 客艙地板
    // 地板：從 1 號門前（5.0 m）到後廚房後面（62.6 m），兩邊照機身弧度收（機頭、機尾比較窄）
    const flG = (() => {
      const pos = [];
      const idx = [];
      const ts = [];
      for (let t = 5.0; t <= 62.6 + 1e-6; t += 0.4) ts.push(t);
      ts.forEach((t, i) => {
        const w = Math.min(2.82, halfWidth(t, FLOOR_Y - 0.08) - 0.04);
        pos.push(xAt(t), FLOOR_Y, -w, xAt(t), FLOOR_Y, w, xAt(t), FLOOR_Y - 0.08, -w, xAt(t), FLOOR_Y - 0.08, w);
        if (i) {
          const a = (i - 1) * 4;
          const b = i * 4;
          idx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    })();
    const flM = mat.plastic('#45434a', 0.9);
    flM.side = THREE.DoubleSide;
    const fl = mesh(flG, flM);
    const aisle = [];
    for (const z of [-0.95, 0.95]) aisle.push(span([xAt(60.3), FLOOR_Y, z - 0.25], [xAt(8.4), FLOOR_Y + 0.005, z + 0.25], 0.002)); // 兩條走道：頭等艙到後廚房
    const cl = [14, 30, 46, 60].map((t) => {
      const l = new THREE.PointLight('#ffe9c8', 1.1, 3.2, 1.6);
      l.position.set(xAt(t), FLOOR_Y + 2.0, 0);
      l.userData.light = 'cabin';
      return l;
    });
    piece('cabinFloor', [fl, mesh(merge(aisle), mat.plastic('#5d5a62', 0.95)), ...cl], [0, 3, 0], 2);
  }
  // 座椅：用 InstancedMesh，一種艙等一種顏色
  const seatGeo = (w, depth, back) =>
    merge([
      span([-depth / 2, 0.42, -w / 2], [depth / 2, 0.52, w / 2], 0.04),
      (() => {
        const b = span([-0.06, 0, -w / 2], [0.06, back, w / 2], 0.05);
        b.rotateZ(-0.16);
        b.translate(-depth / 2 + 0.02, 0.5, 0);
        return b;
      })(),
      span([-0.18, 0, -w / 2 + 0.04], [0.18, 0.42, w / 2 - 0.04], 0.02),
    ]);
  /** 機身在某一站、某個高度的半寬（機尾往上翹、變窄，那裡的靠窗座位放不下） */
  const halfW = (t, y) => {
    const k = (y - CY - fDy(t)) / fRy(t);
    return fRz(t) * Math.sqrt(Math.max(0, 1 - k * k));
  };
  const instanced = (geo, m, spots0, id, vec) => {
    const spots = spots0.filter(([x, z]) => Math.abs(z) + 0.3 < halfW(NOSE_X - x, FLOOR_Y + 0.7) - 0.12);
    const im = new THREE.InstancedMesh(geo, m, spots.length);
    const M = new THREE.Matrix4();
    spots.forEach(([x, z, ry = 0], i) => {
      M.makeRotationY(ry).setPosition(x, FLOOR_Y, z);
      im.setMatrixAt(i, M);
    });
    im.castShadow = im.receiveShadow = true;
    piece(id, [im], vec, 2);
    parts[id].count = spots.length;
    return im;
  };
  {
    // 頭等艙：4 間有牆的小套房（1-2-1）
    const suite = merge([
      span([-1.1, 0, -0.5], [1.1, 1.25, -0.44], 0.02),
      span([-1.1, 0, 0.44], [1.1, 1.25, 0.5], 0.02),
      span([1.04, 0, -0.5], [1.1, 1.25, 0.5], 0.02),
      span([-0.2, 0, -0.4], [0.5, 0.5, 0.4], 0.06),
      (() => {
        const b = span([-0.08, 0, -0.38], [0.08, 0.95, 0.38], 0.05);
        b.translate(0.46, 0.45, 0);
        return b;
      })(),
      span([-1.0, 0, -0.35], [-0.5, 0.65, 0.35], 0.04),
    ]);
    // 位置照 aeroLOPA 的星宇 A350-1000 座位圖，用 Airbus ACAP 的四個機門位置對齊量出來（離機頭幾公尺）
    instanced(suite, mat.plastic('#c8b08a', 0.5), [[xAt(9.59), -2.0], [xAt(9.59), -0.55], [xAt(9.59), 0.55], [xAt(9.59), 2.0]], 'first', [0, 6, 0]);
    // 商務艙：40 個（1-2-1，10 排）
    const pod = merge([seatGeo(0.62, 0.66, 0.95), span([-0.8, 0, -0.38], [-0.7, 1.05, 0.38], 0.03), span([-0.75, 0, 0.32], [0.45, 0.72, 0.38], 0.03)]);
    const biz = [];
    for (let r = 0; r < 10; r++) for (const z of [-2.0, -0.55, 0.55, 2.0]) biz.push([xAt(10.89 + r * 1.125), z]); // 第 2–11 排，間距 44 吋
    instanced(pod, mat.plastic('#8a6444', 0.55), biz, 'business', [0, 6.5, 0]);
    // 豪華經濟艙：36 個（2-4-2，最後一排只有中間 4 個）
    const pe = [];
    for (let r = 0; r < 5; r++) for (const z of r < 4 ? [-2.25, -1.75, -0.75, -0.25, 0.25, 0.75, 1.75, 2.25] : [-2.25, -1.75, 1.75, 2.25]) pe.push([xAt(26.2 + r * 1.03), z]); // 第 20–24 排，最後一排只有靠窗兩側
    instanced(seatGeo(0.48, 0.5, 0.82), mat.plastic('#6f5845', 0.6), pe, 'premium', [0, 7.5, 0]);
    // 經濟艙：270 個（3-3-3）。第 30 排只有中間 3 個；31–41 排；3 號門後第 50 排只有中間、51–53 排；
    // 後段兩側第 55–69 排、中間第 54–68 排（中間的排號比兩側少一號），中間最後多一排第 69 排。機尾變窄，第 66 排以後兩側往內挪 10 公分
    const L3 = [-2.3, -1.84, -1.38];
    const C3 = [-0.46, 0, 0.46];
    const R3 = [1.38, 1.84, 2.3];
    const ecGeo = seatGeo(0.44, 0.46, 0.78);
    const ecMat = mat.plastic('#4a3c33', 0.6);
    const ec = [];
    const row = (t, zs) => zs.forEach((z) => ec.push([xAt(t), z]));
    row(30.84, C3);
    for (let r = 0; r < 11; r++) row(32.24 + r * 0.802, [...L3, ...C3, ...R3]);
    row(42.87, C3);
    for (const t of [43.69, 44.47, 45.25]) row(t, [...L3, ...C3, ...R3]);
    for (let r = 0; r < 15; r++) {
      const t = 46.05 + r * 0.8;
      const k = t > 56.8 ? 0.2 : t > 55.6 ? 0.1 : 0;
      row(t, [...L3.map((z) => z + k), ...C3, ...R3.map((z) => z - k)]);
    }
    row(58.08, C3);
    instanced(ecGeo, ecMat, ec, 'economy', [0, 8.5, 0]);
    const ecCount = parts.economy.count;
    parts.economy.count = ecCount;
  }
  {
    // 駕駛艙（A350）：6 片一樣的 15 吋螢幕（兩位駕駛前面各 2 片、中間上下各 1 片），兩側各一支側桿（沒有駕駛盤），
    // 中間台座有油門桿和兩個鍵盤游標控制器，遮光板上的自動駕駛面板、頭頂的頂板
    const out = [];
    const FL = CY - 1.0; // 駕駛艙地板；擋風玻璃下緣離機頭約 2 m，駕駛坐在 3.8 m，後面的隔間牆在 4.75 m（前面的廚房、廁所從 5.0 m 開始）
    const seat = merge([seatGeo(0.55, 0.55, 0.9)]);
    for (const z of [-0.55, 0.55]) {
      const s2 = mesh(seat, mat.plastic('#2c2f33', 0.7));
      s2.position.set(xAt(3.80), FL, z);
      out.push(s2);
    }
    const panelM = mat.plastic('#2a2d31', 0.6);
    // 主儀表板（往後斜）、遮光板
    out.push(mesh(span([xAt(2.55), FL, -1.15], [xAt(2.20), FL + 1.05, 1.15], 0.06), panelM));
    out.push(mesh(span([xAt(2.65), FL + 1.05, -1.1], [xAt(2.15), FL + 1.16, 1.1], 0.05), panelM));
    out.push(mesh(span([xAt(2.67), FL + 1.08, -0.5], [xAt(2.64), FL + 1.14, 0.5], 0.01), mat.plastic('#121416', 0.4)));
    const scr = new THREE.MeshStandardMaterial({color: '#0f1b2b', emissive: '#2a6fd6', emissiveIntensity: 0.55, roughness: 0.3});
    const disp = [];
    for (const z of [-1.0, -0.62, 0.62, 1.0]) disp.push(span([xAt(2.57), FL + 0.62, z - 0.16], [xAt(2.55), FL + 0.92, z + 0.16], 0.01));
    disp.push(span([xAt(2.57), FL + 0.62, -0.16], [xAt(2.55), FL + 0.92, 0.16], 0.01));
    out.push(mesh(merge(disp), scr));
    // 中間台座：下面那片螢幕斜放在上面、兩支油門桿、兩個鍵盤游標控制器
    out.push(mesh(span([xAt(4.20), FL, -0.22], [xAt(2.55), FL + 0.62, 0.22], 0.05), panelM));
    {
      const g = span([-0.15, -0.005, -0.16], [0.15, 0.005, 0.16], 0.005);
      g.rotateZ(-0.35);
      g.translate(xAt(2.85), FL + 0.6, 0);
      out.push(mesh(g, scr));
    }
    for (const z of [-0.07, 0.07]) out.push(mesh(rod([xAt(3.25), FL + 0.62, z], [xAt(3.15), FL + 0.8, z], 0.018, 8), mat.dark()));
    for (const z of [-0.15, 0.15]) out.push(mesh(span([xAt(3.80), FL + 0.62, z - 0.06], [xAt(3.50), FL + 0.65, z + 0.06], 0.01), mat.plastic('#3a3e43', 0.5)));
    // 兩側的側桿（機長左手、副駕駛右手）
    for (const z of [-1.0, 1.0]) {
      out.push(mesh(span([xAt(4.10), FL, z - 0.13], [xAt(3.20), FL + 0.62, z + 0.13], 0.04), panelM));
      out.push(mesh(rod([xAt(3.50), FL + 0.62, z], [xAt(3.54), FL + 0.82, z], 0.02, 10), mat.dark()));
    }
    // 頭頂的頂板
    {
      const g = span([xAt(3.80), CY + 0.62, -0.45], [xAt(2.80), CY + 0.7, 0.45], 0.03);
      out.push(mesh(g, mat.plastic('#5d6268', 0.55)));
    }
    // 駕駛艙後面的隔間牆（有門）
    out.push(mesh(span([xAt(4.80), FL, -1.4], [xAt(4.75), CY + 1.0, 1.4], 0.02), mat.plastic('#d9d4c8', 0.8)));
    piece('cockpit', out, [9, 6, 0], 2);
  }
  {
    // 廚房：1、2、4 號門旁邊；洗手間：2、3、4 號門旁邊
    // 每個位置各自一塊，名牌和鏡頭才會指到真的東西（合成一塊的話中心會落在中間空的地方）
    const gMat = mat.plastic('#d6d8db', 0.45);
    const tMat = mat.metal();
    // [前, 後, 左 z, 右 z]：照座位圖量的（離機頭幾公尺）
    const GALLEYS = [[5.0, 5.98, 0.4, 2.5], [7.06, 7.92, -0.9, 0.9], [21.62, 23.26, -0.9, 0.9], [24.32, 25.18, -0.9, 0.9], [57.93, 58.79, -2.4, -0.9], [57.93, 58.79, 0.9, 2.4], [58.73, 59.61, -0.9, 0.9], [60.4, 62.4, -1.1, 1.1]];
    /** 照機身的弧度縮進來：取這一段最窄的地方（前後兩端、頂上），留 10 公分 */
    const fit = (t0, t1, z0, z1, h) => {
      const w = Math.min(...[t0, t1].flatMap((t) => [halfWidth(t, FLOOR_Y + h), halfWidth(t, FLOOR_Y + 0.05)])) - 0.1;
      return [Math.max(z0, -w), Math.min(z1, w)];
    };
    for (const [t0, t1, z0r, z1r] of GALLEYS) {
      const [z0, z1] = fit(t0, t1, z0r, z1r, 2.0);
      const box = span([xAt(t1), FLOOR_Y, z0], [xAt(t0), FLOOR_Y + 2.0, z1], 0.05);
      const trim = [];
      for (let k = 0; k < 4; k++) for (const x of [xAt(t1) - 0.012, xAt(t0) + 0.012]) trim.push(span([x - 0.01, FLOOR_Y + 0.25 + k * 0.42, z0 + 0.1], [x + 0.01, FLOOR_Y + 0.29 + k * 0.42, z1 - 0.1], 0.004));
      piece('galley', [mesh(box, gMat), mesh(merge(trim), tMat)], [0, 10, 0], 2);
    }
    // 洗手間：全機 10 間（1 號門前左 1、2 號門前左右 2 和門後右 1、3 號門前中間 2 和左右 2、4 號門後左右 2）
    const lMat = mat.plastic('#f1f2f3', 0.4);
    const LAVS = [
      [[5.01, 5.97, -2.3, -0.8]],
      [[21.72, 22.58, -2.4, -1.1], [21.72, 22.58, 1.1, 2.4], [24.17, 25.03, 1.1, 2.4]],
      [[40.32, 41.78, -0.95, 0], [40.32, 41.78, 0, 0.95], [40.87, 41.63, -2.4, -1.4], [40.87, 41.63, 1.4, 2.4]],
      [[60.38, 61.79, -2.0, -1.15], [60.38, 61.79, 1.15, 2.0]],
    ];
    for (const group of LAVS) {
      const l = group.map(([t0, t1, z0r, z1r]) => {
        const [z0, z1] = fit(t0, t1, z0r, z1r, 2.0);
        return span([xAt(t1), FLOOR_Y, z0 + 0.02], [xAt(t0), FLOOR_Y + 2.0, z1 - 0.02], 0.06);
      });
      piece('lav', [mesh(merge(l), lMat)], [0, 10, 0], 2);
    }
    // 衣櫃、隔板（1 號門後左右、2 號門後左、豪華經濟艙後面左右）
    const cl = [[7.71, 8.31, -2.4, -1.3], [7.71, 8.31, 1.3, 2.4], [24.17, 25.28, -2.4, -1.1], [30.97, 31.46, -2.4, -1.3], [30.97, 31.46, 1.3, 2.4], [41.82, 42.04, -0.95, 0.95]];
    piece('galley', [mesh(merge(cl.map(([t0, t1, z0r, z1r]) => {
      const [z0, z1] = fit(t0, t1, z0r, z1r, 1.9);
      return span([xAt(t1), FLOOR_Y, z0], [xAt(t0), FLOOR_Y + 1.9, z1], 0.04);
    })), gMat)], [0, 10, 0], 2);
    // 行李櫃：兩邊和中間
    const bMat = mat.plastic('#ece9e2', 0.45);
    for (const [t0, t1] of [[8.4, 21.5], [25.6, 40.2], [42.3, 57.6]]) {
      const b = [];
      for (const s of [-1, 1]) b.push(span([xAt(t1), FLOOR_Y + 1.62, s * 1.75], [xAt(t0), FLOOR_Y + 2.05, s * 2.42], 0.06));
      b.push(span([xAt(t1), FLOOR_Y + 1.78, -0.62], [xAt(t0), FLOOR_Y + 2.12, 0.62], 0.06));
      // 行李櫃下緣的燈條（客艙燈）
      const strip = [-1, 1].map((s2) => span([xAt(t1) + 0.1, FLOOR_Y + 1.6, s2 * 1.76 - 0.04], [xAt(t0) - 0.1, FLOOR_Y + 1.63, s2 * 1.76 + 0.04], 0.01));
      piece('bins', [mesh(merge(b), bMat), mesh(merge(strip), mat.lamp('#ffe7c2', 0.04, 'cabin', 2))], [0, 12, 0], 2);
    }
  }

  // ================= 第四層：肚子（貨艙、起落架） =================
  {
    // LD3 貨櫃：兩個並排，外側下角斜切
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.78, 0);
    sh.lineTo(1.0, 0.45);
    sh.lineTo(1.0, 1.63);
    sh.lineTo(0, 1.63);
    sh.closePath();
    const ld3 = new THREE.ExtrudeGeometry(sh, {depth: 1.53, bevelEnabled: false});
    ld3.rotateY(-Math.PI / 2);
    const left = flipZ(ld3.clone());
    const pair = merge([ld3, left]);
    const cMat = mat.plastic('#b9bec4', 0.45);
    let n = 0;
    // 貨艙（ACAP FIGURE 2-6-0）：前貨艙約 7.9–27.9 m 放 24 個 LD3（12 排）、後貨艙約 39.6–55.7 m 放 20 個（10 排）
    for (const [t0, rows] of [[8.8, 12], [39.0, 10]]) {
      const im = new THREE.InstancedMesh(pair, cMat, rows);
      const M = new THREE.Matrix4();
      for (let r = 0; r < rows; r++) {
        M.makeTranslation(xAt(t0 + r * (t0 > 30 ? 1.56 : 1.6)), CARGO_Y, 0);
        im.setMatrixAt(r, M);
      }
      im.castShadow = im.receiveShadow = true;
      piece('cargo', [im], [0, 3, 0], 4);
      n += rows * 2;
    }
    parts.cargo.count = n;
  }
  const wheelSpin = [];
  const gear = {mains: [], nose: null};
  const tireM = mat.tire();
  const rimM = mat.plastic('#b9bdc2', 0.3);
  rimM.metalness = 0.7;
  const strutM = mat.strut();
  /** 起落架：支柱一組，每顆輪子（輪胎＋輪框）各自一組，繞自己的軸轉 */
  const gearObjs = (part, S, R) => {
    const objs = skGroups(part, S, 'strut').map((g) => mesh(skGeo(g), strutM));
    const wheels = {};
    for (const g of SK_META.groups.filter((g) => g.part === part && g.tag.startsWith(S + '|') && g.tag.split('|')[1] !== 'strut')) {
      const [, kind, at] = g.tag.split('|');
      (wheels[at] ||= []).push(mesh(skGeo(g), kind === 'tire' ? tireM : rimM));
    }
    for (const [at, ms] of Object.entries(wheels)) {
      const [x, z] = at.split(',').map(Number);
      const w = pivoted(ms, new THREE.Vector3(x + SK_DX, R, z));
      w.userData.R = R;
      wheelSpin.push(w);
      objs.push(w);
    }
    return objs;
  };
  // 主起落架：每邊 6 個輪子（3 排 × 2），往機身中間收
  for (const side of [1, -1]) {
    const objs = gearObjs('mainGear', side > 0 ? 'R' : 'L', R_MAIN);
    const pg = pivoted(objs, new THREE.Vector3(XMG, 4.75, side * MAIN_Z));
    gear.mains.push({grp: pg, side});
    piece('mainGear', [pg], [-4, 0, side * 2], 4);
  }
  {
    const objs = gearObjs('noseGear', 'C', R_NOSE);
    // 滑行燈
    objs.push(mesh(span([XNG + 0.32, 1.9, -0.12], [XNG + 0.42, 2.1, 0.12], 0.03), mat.lamp('#fff6dc', 0.04, 'taxi', 5)));
    const pivotY = 3.05;
    const pg = pivoted(objs, new THREE.Vector3(XNG, pivotY, 0));
    // 鼻輪艙門：起落架放下時往下打開，收起來以後關上
    const doors = [];
    const by = fusePoint(NOSE_X - XNG, Math.PI).y + 0.05;
    for (const s2 of [-1, 1]) {
      const hinge = new THREE.Vector3(XNG + 0.9, by, s2 * 0.6);
      const d = pivoted([mesh(span([XNG - 0.2, by - 0.5, s2 * 0.6 - 0.012], [XNG + 1.9, by, s2 * 0.6 + 0.012], 0.01), goldM)], hinge);
      doors.push({grp: d, side: s2});
    }
    gear.nose = {grp: pg, doors};
    piece('noseGear', [pg, ...doors.map((d) => d.grp)], [6, 0, 0], 4);
  }

  // ================= 第五層：引擎（Rolls-Royce Trent XWB，下載的模型） =================
  const fans = [];
  const chromeM = mat.chrome();
  chromeM.side = THREE.DoubleSide;
  const bladeM = new THREE.MeshStandardMaterial({color: '#6c7076', roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide});
  const coreM = new THREE.MeshStandardMaterial({color: '#a9adb2', roughness: 0.38, metalness: 0.75, side: THREE.DoubleSide});
  const coreDM = new THREE.MeshStandardMaterial({color: '#6d7278', roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide});
  const nozzleM = new THREE.MeshStandardMaterial({color: '#8b867e', roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide});
  const cowlM = mat.gold();
  cowlM.side = THREE.DoubleSide;
  cowlM.color.set('#ffffff');
  cowlM.map = canvasTex(1024, 512, (g, w, h) => {
    const X = (x) => ((x - 5) / 6.2) * w;
    g.fillStyle = COL.gold;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,34,20,0.8)'; // 外殼蓋子的接縫
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(X(9.7), 0); g.lineTo(X(9.7), h);
    g.stroke();
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(X(9.7), h * 0.36); g.lineTo(X(10.8), h * 0.4);
    g.stroke();
    g.fillStyle = '#b3343a'; // 紅線：發動機運轉時不要站在這裡
    g.fillRect(X(9.44), h * 0.56, 4, h * 0.26);
  }, {flip: false});
  const cowlPlainM = mat.gold();
  cowlPlainM.side = THREE.DoubleSide;
  const lipM = new THREE.MeshStandardMaterial({color: '#cfd2d5', roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide});
  const linerM = new THREE.MeshStandardMaterial({color: '#85898e', roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide});
  const pylonM = mat.white();
  pylonM.color.set(COL.wing);
  pylonM.side = THREE.DoubleSide;
  const plugM = new THREE.MeshStandardMaterial({color: '#6e6057', roughness: 0.45, metalness: 0.75, side: THREE.DoubleSide});
  const spinnerM = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide, map: canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#1d1e21';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#e9e4d6';
    g.lineCap = 'round';
    g.lineWidth = 9;
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2 * 1.35, r = 8 + (i / 80) * 72;
      g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
    }
    g.stroke();
  })});
  const rrM = new THREE.MeshStandardMaterial({roughness: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(208, 336, (g, w, h) => {
    const bd = (d, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(d, d, w - d * 2, h - d * 2, r);
      g.fill();
    };
    bd(0, 26, '#1f2126');
    bd(5, 22, '#d9dadb');
    bd(12, 17, '#1f2126');
    g.fillStyle = '#d9dadb';
    g.fillRect(12, 66, w - 24, 6);
    g.fillRect(12, h - 72, w - 24, 6);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 42px "Helvetica Neue", Arial, sans-serif';
    g.fillText('ROLLS', w / 2, 42, w - 40);
    g.fillText('ROYCE', w / 2, h - 38, w - 40);
    g.font = '400 176px "Times New Roman", Times, serif';
    g.fillText('R', w / 2 - 20, h / 2 - 8);
    g.lineWidth = 9;
    g.strokeStyle = '#1f2126';
    g.strokeText('R', w / 2 + 20, h / 2 + 14);
    g.fillText('R', w / 2 + 20, h / 2 + 14);
  })});
  for (const side of [1, -1]) {
    const S = side > 0 ? 'R' : 'L';
    const byKind = (part, kind, m) => skGroups(part, S, kind).map((g) => mesh(skGeo(g), m));
    // 外殼（金色）、進氣口唇緣（沒上漆的金屬）：原模型一圈只有 32 段，補細一次，近看才是圓的
    const cowlG = skGroups('engine', S, 'cowl').map(skGeo), lipG = skGroups('engine', S, 'lip').map(skGeo);
    const fine = refine([...cowlG, ...lipG], {levels: 1, crease: 38});
    const cowls = [];
    const eng = [];
    fine.forEach((geo, i) => {
      if (i >= cowlG.length) return eng.push(mesh(geo, lipM));
      // 進氣道裡面那一圈是灰色的吸音內襯，不是金色
      const {out, rest} = splitParts(geo, (b) => b.max.y - b.min.y < 3.3 && b.max.y - b.min.y > 2 && b.max.x > 10.5);
      eng.push(mesh(out, linerM));
      const c = mesh(planar(rest, (x) => (x - 5) / 6.2, (x, y, z) => Math.abs(Math.atan2(z - side * ENG.z, y - 2.78)) / Math.PI), cowlM);
      cowls.push(c);
      eng.push(c);
    });
    // 導流片：從外面往引擎中心打線，貼到外殼表面上
    root.updateMatrixWorld(true);
    for (const g of strakes[S]) {
      const c = g.boundingBox.getCenter(new THREE.Vector3());
      const d = new THREE.Vector3(0, 2.78 - c.y, side * ENG.z - c.z).normalize();
      const h = castOn(cowls, c.clone().addScaledVector(d, -3), d);
      if (h) {
        const v = h.p.clone().sub(c).addScaledVector(d, -0.07);
        g.translate(v.x, v.y, v.z);
        eng.push(mesh(g, cowlPlainM));
      }
    }
    // 勞斯萊斯的廠徽：外殼兩側，照實機照片的位置和大小
    for (const s2 of [1, -1]) {
      const g = decal((a, b) => {
        const x = 9.27 + (s2 > 0 ? 1 : -1) * (a - 0.5) * 0.42, y = 2.9 + (b - 0.5) * 0.68, z = side * ENG.z;
        const h = castOn(cowls, new THREE.Vector3(x, y, z + s2 * 4), new THREE.Vector3(0, 0, -s2));
        return h ? [h.p, new THREE.Vector3(0, 0, s2)] : [new THREE.Vector3(x, y, z + s2 * 2), new THREE.Vector3(0, 0, s2)];
      }, 5, 8, 0.012);
      const o = new THREE.Mesh(g, rrM);
      o.renderOrder = 1;
      eng.push(o);
    }
    piece('engine', eng, [0, -1.2, side * 3], 5);
    {
      // 吊架：淺灰色；最前面原本是空的，蓋起來
      const py = skGroups('pylon', S).map((g) => mesh(skGeo(g), pylonM));
      for (const m of [...py]) for (const o of openings(m.geometry)) py.push(mesh(capOf(o, new THREE.Vector3(0.16, 0, 0)), pylonM));
      piece('pylon', py, [0, 2.5, side * 3], 5);
    }
    // 整流錐：黑色，上面一圈白色的螺旋（轉起來才看得到風扇在轉），從正前方投影上去
    const spinner = byKind('fan', 'spinner', spinnerM);
    for (const m of spinner) planar(m.geometry, (x, y, z) => (z - side * ENG.z) / 0.9 + 0.5, (x, y) => (y - ENG.y) / 0.9 + 0.5);
    // 風扇：22 片彎彎的葉片＋整流錐，整組繞引擎的軸轉
    const spin = pivoted([...byKind('fan', 'blade', bladeM), ...spinner], new THREE.Vector3(ENG.x, ENG.y, side * ENG.z));
    fans.push(spin);
    piece('fan', [spin], [8, -1.2, side * 3], 5);
    // 核心：壓縮機、燃燒室、渦輪、排氣口
    piece('core', [...byKind('core', 'core', coreM), ...byKind('core', 'core_d', coreDM), ...byKind('core', 'nozzle', nozzleM), ...byKind('core', 'plug', plugM)], [-8, -1.2, side * 3], 5);
  }
  {
    // 輔助動力（APU）：尾巴裡的小引擎
    // 位置照機尾的外形放，整個藏在尾錐裡面；排氣管通到最後面的排氣口
    const at = (t) => [xAt(t), CY + fDy(t), 0];
    const g = [rod(at(67.6), at(69.2), 0.4, 28), rod(at(69.2), at(70.0), 0.3, 24), rod(at(70.0), at(71.9), 0.19, 20)];
    for (const t of [67.7, 68.1, 68.9, 69.3, 69.9]) g.push(rod(at(t), at(t + 0.06), t < 69 ? 0.44 : 0.34, 28));
    const q = at(68.4);
    g.push(span([q[0] - 0.35, q[1] + 0.3, -0.22], [q[0] + 0.35, q[1] + 0.62, 0.22], 0.05), span([q[0] - 0.5, q[1] - 0.56, -0.2], [q[0] + 0.1, q[1] - 0.3, 0.2], 0.05));
    piece('apu', [mesh(merge(g), mat.plastic('#8f949a', 0.35))], [-6, 2, 0], 5);
  }

  return {root, att, rollG, parts, pieces, surf, gear, fans, wheelSpin};
}
