// 企鵝寶寶：身形照實拍照片（葫蘆形的身體、短脖子、圓頭、小翅膀），在網頁裡直接做出來，不用下載模型。
// 絨毛見 fur.js；花紋（白臉、黑帽、白肚子）每一種企鵝各畫一張小貼圖。
import * as THREE from 'three';
import {furry, coat as wear} from './fur.js';

const ss = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
const mixC = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// back 背、belly 肚子、head 頭、face 臉（沒有就跟頭一樣）、beak 嘴、foot 腳
const LOOK = {
  emperor: {back: '#b9bcbe', belly: '#a19d98', head: '#17171a', face: '#f3f1ec', beak: '#17171a', foot: '#28272a'},
  king: {back: '#7a563a', belly: '#84603f', head: '#6a4a32', beak: '#2a2322', foot: '#38312f'},
  gentoo: {back: '#8b8d91', belly: '#f0eee8', head: '#74767b', face: '#d9d8d4', beak: '#c8643a', foot: '#d98a52'},
  adelie: {back: '#7b756e', belly: '#8d867d', head: '#4a4643', beak: '#241f20', foot: '#6d5552'},
  african: {back: '#6d5443', belly: '#cdbda6', head: '#604a3b', beak: '#262122', foot: '#3a3331'},
  little: {back: '#54493f', belly: '#ddd6cb', head: '#4c423a', beak: '#2b292b', foot: '#d8b3a6'},
};
// 由下到上：[高度, 前後中心, 前後半徑, 左右半徑]
const RINGS = [
  [0.007, -0.003, 0.004, 0.004], [0.009, -0.003, 0.027, 0.030], [0.018, -0.004, 0.041, 0.044], [0.042, -0.004, 0.050, 0.051], [0.072, -0.002, 0.050, 0.049],
  [0.098, 0.001, 0.043, 0.042], [0.117, 0.005, 0.035, 0.035], [0.130, 0.009, 0.030, 0.031], [0.146, 0.013, 0.0325, 0.0320], [0.162, 0.014, 0.0320, 0.0312],
  [0.176, 0.011, 0.0255, 0.025], [0.187, 0.009, 0.0120, 0.0120], [0.189, 0.009, 0.0001, 0.0001],
];
const ring = (t) => {
  const f = t * (RINGS.length - 1), i = Math.min(RINGS.length - 2, f | 0), u = f - i, P = [-1, 0, 1, 2].map((d) => RINGS[Math.min(RINGS.length - 1, Math.max(0, i + d))]);
  return [0, 1, 2, 3].map((q) => {
    const [a, b, c, d] = P.map((r) => r[q]);
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  });
};
const EYE = {a: 0.80, y: 0.157}; // 眼睛在頭的哪個方向（從正前方往旁邊轉多少）、多高

/** 一張網子：fn(u, v) → [x, y, z]；len(p) 這裡的毛多長 */
function sheet(nu, nv, fn, len) {
  const p = [], uv = [], l = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const q = fn(i / nu, j / nv);
    p.push(...q), uv.push(i / nu, j / nv), l.push(len(q));
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i;
    idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRest', g.attributes.position);
  g.setAttribute('aLen', new THREE.Float32BufferAttribute(l, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 繞一圈接起來的地方法線要一樣
  const n = g.attributes.normal, v = new THREE.Vector3(), e = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const a = j * w, b = a + nu;
    v.fromBufferAttribute(n, a).add(e.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z), n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}
const TW = 256, TH = 256;
function paint(id, wing) {
  const L = LOOK[id] || LOOK.emperor, C = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, hex(v)])), d = new Uint8Array(TW * TH * 4);
  for (let j = 0; j < TH; j++) {
    const [y] = ring((j + 0.5) / TH);
    for (let i = 0; i < TW; i++) {
      const a = ((i + 0.5) / TW) * 2 * Math.PI - Math.PI, s = Math.abs(a), o = (j * TW + i) * 4; // a：0＝正前方
      const wob = 0.05 * Math.sin(a * 9 + y * 260) + 0.03 * Math.sin(a * 23 - y * 410);
      let c = wing ? C.back : mixC(C.belly, C.back, ss(0.85, 1.35, s + wob));
      if (!wing) {
        const hd = ss(0.127, 0.133, y + 0.003 * Math.cos(a) + wob * 0.03);
        let h = C.head;
        if (id === 'emperor') {
          // 白臉一圈包住眼睛和下巴，中間從嘴巴到頭頂一條黑的
          const e = Math.hypot((s - 0.86) / 0.62, (y - 0.152) / 0.0165), chin = Math.hypot(s / 0.75, (y - 0.137) / 0.0075);
          h = mixC(h, C.face, 1 - ss(0.88, 1.02, Math.min(e, chin) + wob * 0.6));
        } else if (id === 'gentoo') h = mixC(h, C.face, Math.max(1 - ss(0.5, 1.1, Math.hypot((s - 0.8) / 0.45, (y - 0.158) / 0.011)), 0.9 * (1 - ss(0.8, 1.2, Math.hypot(s / 0.9, (y - 0.137) / 0.009)))));
        else if (id === 'african' || id === 'little') h = mixC(h, C.belly, 0.55 * (1 - ss(0.6, 1.2, Math.hypot(s / 0.9, (y - 0.136) / 0.010))));
        c = mixC(c, h, hd);
      }
      for (let q = 0; q < 3; q++) d[o + q] = c[q];
      d[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, TW, TH);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const LAYERS = 20, FUR = {n: LAYERS, dens: 1070, crown: 0.135, lay: 0.52, long: 1.45, curl: 2.3, root: 0.70, tip: 1.12};

export function makeChick() {
  const group = new THREE.Group(), meshes = [], tex = {};
  // role：換種類時要換花紋的（材質外面會再複製一份，所以記在網格上，不記材質）
  const add = (geo, mat, to = group, role = '') => {
    const m = new THREE.Mesh(geo, mat);
    m.userData.role = role;
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    meshes.push(m);
    return m;
  };
  const skinM = new THREE.MeshStandardMaterial({roughness: 1}), furM = furry(new THREE.MeshStandardMaterial({roughness: 1}), FUR);
  const wSkin = skinM.clone(), wFur = furry(new THREE.MeshStandardMaterial({roughness: 1}), FUR);
  for (const m of [skinM, wSkin]) m.color.setScalar(0.6); // 毛底下比較暗
  const coat = (geo, base, fur, to = group) => {
    const role = to === group ? 'body' : 'wing';
    add(geo, base, to, role);
    const im = wear(geo, fur, LAYERS);
    im.userData.role = role;
    to.add(im);
    meshes.push(im);
  };
  const face = (x, y, z) => Math.hypot(x - 0.043, y - 0.153, z); // 離嘴巴根部多遠
  const body = (u, v) => {
    const [y, cx, rx, rz] = ring(v), a = u * 2 * Math.PI - Math.PI, c = Math.cos(a), s = Math.sin(a);
    const muzzle = 0.0048 * Math.exp(-((a / 0.42) ** 2) - ((y - 0.152) / 0.0085) ** 2); // 嘴巴根部鼓出來
    return [cx + c * rx + muzzle, y, s * rz];
  };
  coat(sheet(112, 104, body, ([x, y, z]) => {
    const head = ss(0.122, 0.136, y);
    let l = 0.011 * (1 - head) + 0.0053 * head;
    l *= 1 + 0.10 * Math.sin(x * 830 + z * 460) * Math.cos(y * 580 - z * 700);
    l *= 0.18 + 0.82 * ss(0.0038, 0.008, Math.hypot(x - 0.0365, y - EYE.y, Math.abs(z) - 0.023));
    if (y > 0.14) l *= 0.25 + 0.75 * ss(0.004, 0.017, face(x, y, z));
    return l * (1 - 0.45 * (1 - ss(0.008, 0.02, y)));
  }), skinM, furM);

  // 翅膀：扁扁的小槳，肩膀那裡可以動
  const wings = [];
  for (const side of [1, -1]) {
    const hold = new THREE.Group();
    hold.position.set(-0.001, 0.108, side * 0.038);
    group.add(hold);
    const W = [[0, 0.004, 0.003], [0.08, 0.010, 0.0058], [0.35, 0.0125, 0.0055], [0.65, 0.0110, 0.0042], [0.9, 0.0075, 0.003], [1, 0.0008, 0.0006]];
    const at = (v) => { let i = 0; while (i < W.length - 2 && v > W[i + 1][0]) i++; const k = ss(W[i][0], W[i + 1][0], v); return [1, 2].map((q) => W[i][q] + (W[i + 1][q] - W[i][q]) * k); };
    const g = sheet(28, 40, (u, v) => {
      const [w, t] = at(v), a = (1 - u) * 2 * Math.PI;
      return [Math.cos(a) * w - 0.010 * v * v, -0.064 * v, Math.sin(a) * t + side * 0.006 * Math.sin(Math.PI * v)];
    }, ([, y]) => 0.0055 - 0.002 * ss(0.03, 0.064, -y));
    coat(g, wSkin, wFur, hold);
    wings.push({hold, side});
  }

  // 眼睛：黑亮的，外面一圈細細的眼皮
  const eyes = [];
  const eyeM = new THREE.MeshStandardMaterial({color: '#0a0808', roughness: 0.14, envMapIntensity: 1.3}), lidM = new THREE.MeshStandardMaterial({color: '#2b2a2c', roughness: 0.7});
  eyeM.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec2 vIris;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIris = position.xy / .004;');
    sh.fragmentShader = 'varying vec2 vIris;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float r = length(vIris);
      diffuseColor.rgb += vec3(.061,.032,.016)*smoothstep(.50,.59,r)*(1.-smoothstep(.72,.95,r));
      diffuseColor.rgb += vec3(.52,.65,.77)*(1.-smoothstep(.047,.145,length(vIris-vec2(-.25,.36))));`);
  };
  for (const side of [1, -1]) {
    let v = 0;
    while (ring(v)[0] < EYE.y) v += 0.002;
    const p = new THREE.Vector3(...body((EYE.a * side + Math.PI) / (2 * Math.PI), v)), dir = new THREE.Vector3(Math.cos(EYE.a), 0.08, Math.sin(EYE.a) * side).normalize();
    const e = add(new THREE.SphereGeometry(0.004, 32, 24), eyeM);
    e.position.copy(p).addScaledVector(dir, 0.0006);
    const lid = add(new THREE.TorusGeometry(0.00395, 0.00049, 10, 32), lidM);
    lid.position.copy(p).addScaledVector(dir, 0.0012);
    lid.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    e.quaternion.copy(lid.quaternion);
    eyes.push({e, lid});
  }

  // 嘴：上下兩片，尖端微微往下彎
  const beakM = new THREE.MeshStandardMaterial({roughness: 0.42}), footM = new THREE.MeshStandardMaterial({roughness: 0.75}), clawM = new THREE.MeshStandardMaterial({color: '#141315', roughness: 0.4});
  const none = () => 0;
  const beak = (y0, len, h, w, drop) => sheet(20, 18, (u, v) => {
    const a = u * 2 * Math.PI, r = Math.sqrt(1 - v ** 1.7), s = Math.sin(a);
    return [0.040 + len * v, y0 - drop * v * v + s * h * r * (s < 0 ? 0.55 : 1), Math.cos(a) * w * r];
  }, none);
  const jaw = new THREE.Group();
  group.add(jaw);
  add(beak(0.1525, 0.025, 0.0048, 0.0056, 0.0036), beakM, group, 'beak');
  add(beak(0.1492, 0.0215, 0.0026, 0.0046, 0.0016), beakM, jaw, 'beak');

  // 腳：三根腳趾、小爪子
  for (const side of [1, -1]) {
    const heel = new THREE.Vector3(0.017, 0.006, side * 0.021);
    const pad = add(new THREE.SphereGeometry(0.0095, 20, 14), footM, group, 'foot');
    pad.position.copy(heel), pad.scale.set(1.15, 0.55, 0.9);
    for (const k of [-1, 0, 1]) {
      const a = k * 0.40 - side * -0.10, len = k ? 0.026 : 0.030, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const toe = add(sheet(12, 16, (u, v) => {
        const t = u * 2 * Math.PI, r = (0.0043 - 0.0012 * v + 0.0005 * Math.sin(v * 20)) * Math.sqrt(Math.max(0, 1 - v ** 9)) , y = 0.0052 - 0.0014 * v + 0.0016 * Math.sin(Math.PI * v);
        return [len * v, y + Math.sin(t) * r * 0.85, Math.cos(t) * r];
      }, none), footM, group, 'foot');
      toe.position.set(heel.x, 0, heel.z), (toe.rotation.y = -a);
      const claw = add(new THREE.ConeGeometry(0.0015, 0.0062, 10), clawM);
      claw.position.set(heel.x + d.x * (len + 0.0025), 0.0034, heel.z + d.z * (len + 0.0025));
      claw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().setY(-0.38).normalize());
    }
  }

  // 前後、身高、左右寬度和嘴長。以腳底和嘴角為縮放中心。
  const shape = {
    emperor: [1, 1, 1, 1], king: [1.07, 1.08, 1.09, 1.15], gentoo: [1.03, .95, 1.06, 1.07],
    adelie: [.99, .94, 1.01, .93], african: [.98, .91, 1, 1.03], little: [.96, .83, .98, .90],
  };
  const setKind = (id) => {
    const [x, y, z, bill] = shape[id] || shape.emperor;
    group.scale.set(x, y, z);
    const t = (tex[id] ||= [paint(id, false), paint(id, true)]), L = LOOK[id] || LOOK.emperor;
    for (const o of meshes) {
      const m = o.material, r = o.userData.role;
      if (r === 'beak') {
        o.scale.x = bill;
        o.position.x = 0.040 * (1 - bill);
      }
      if (r === 'body' || r === 'wing') {
        if (!m.map) m.needsUpdate = true;
        m.map = t[r === 'body' ? 0 : 1];
      } else if (r) m.color.set(L[r]), m.userData.base?.color?.set(L[r]);
    }
  };
  setKind('emperor');
  /** open：翅膀張多開（0～1）；cry：嘴張多開 */
  const pose = (open, cry, blink = 0) => {
    for (const {e, lid} of eyes) {
      e.scale.set(1, .91 * (1 - .96 * blink), .63 * (1 - .82 * blink));
      lid.scale.y = .88 * (1 - .93 * blink);
    }
    for (const w of wings) w.hold.rotation.set(-w.side * (0.18 + 1.12 * open), 0, 0.10);
    // 下嘴繞著嘴角往下開
    jaw.rotation.z = -0.32 * cry;
    jaw.position.set(0.040 - (0.040 * Math.cos(-0.32 * cry) - 0.150 * Math.sin(-0.32 * cry)), 0.150 - (0.040 * Math.sin(-0.32 * cry) + 0.150 * Math.cos(-0.32 * cry)), 0);
  };
  pose(0, 0);
  return {group, meshes, setKind, pose};
}
