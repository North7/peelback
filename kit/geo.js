// 幾何小工具：把下載模型上太少面的地方補細、把開口蓋起來、把一塊網格裡的小零件拆出來。四台車共用。
import * as THREE from 'three';

const K = (x, y, z) => Math.round(x * 2000) + ',' + Math.round(y * 2000) + ',' + Math.round(z * 2000);

/** 每個頂點的「位置編號」：同一個位置（0.5 mm 內）的點算同一點 */
function weld(geo) {
  const P = geo.attributes.position, map = new Map(), id = new Int32Array(P.count), rep = [];
  for (let i = 0; i < P.count; i++) {
    const k = K(P.getX(i), P.getY(i), P.getZ(i));
    let v = map.get(k);
    if (v === undefined) map.set(k, (v = rep.length)), rep.push(i);
    id[i] = v;
  }
  return {id, rep};
}

/**
 * 把面數太少、輪廓看得到一段一段折線的曲面補細（PN 三角形）：每個三角形切成 4^levels 個，新的點照頂點法線彎出去。
 * 夾角大於 crease 度的邊當成稜線，兩邊的光影分開算；同一個位置的點用同一個方向彎，接縫不會裂開。
 * 好幾塊要接在一起的網格（引擎外殼和進氣口）一起傳進來，接縫才會對得上。只處理位置、法線、uv。
 */
export function refine(geos, {levels = 1, crease = 40} = {}) {
  const list = [].concat(geos);
  const cosOf = [].concat(crease).map((c) => Math.cos((c * Math.PI) / 180)); // 可以每一塊給不同的角度
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  // 每個位置：周圍每個面的法線（照面積加權）
  const at = new Map();
  const tris = list.map((g) => {
    const P = g.attributes.position, I = g.index, cnt = I ? I.count : P.count, out = [];
    for (let t = 0; t + 2 < cnt; t += 3) {
      const v = [0, 1, 2].map((j) => (I ? I.getX(t + j) : t + j));
      a.fromBufferAttribute(P, v[0]); b.fromBufferAttribute(P, v[1]); c.fromBufferAttribute(P, v[2]);
      n.subVectors(c, b).cross(a.clone().sub(b));
      const area = n.length();
      if (area < 1e-12) continue;
      const fn = n.clone().divideScalar(area);
      const ks = [a, b, c].map((p) => K(p.x, p.y, p.z));
      ks.forEach((k) => (at.get(k) || at.set(k, []).get(k)).push([fn, area]));
      out.push({v, ks, p: [a.clone(), b.clone(), c.clone()], fn});
    }
    return out;
  });
  const smooth = new Map(); // 位置 → 全部平均（彎曲用，不會裂）
  for (const [k, l] of at) {
    const s = new THREE.Vector3();
    for (const [f, w] of l) s.addScaledVector(f, w);
    smooth.set(k, s.lengthSq() ? s.normalize() : l[0][0].clone());
  }
  const shade = (k, fn, cosC) => { // 光影用：只平均夾角小的面
    const s = new THREE.Vector3();
    for (const [f, w] of at.get(k)) if (f.dot(fn) > cosC) s.addScaledVector(f, w);
    return s.lengthSq() ? s.normalize() : fn;
  };
  const N = 1 << levels;
  const res = list.map((g, gi) => {
    const U = g.attributes.uv, pos = [], nor = [], uv = [];
    for (const {v, ks, p, fn} of tris[gi]) {
      const ns = ks.map((k) => smooth.get(k)), sn = ks.map((k) => shade(k, fn, cosOf[gi] ?? cosOf[0]));
      // 控制點：稜線上的方向和這一面差太多時不彎（保持平的）
      const ctl = (i, j) => {
        const q = p[i].clone().multiplyScalar(2).add(p[j]).divideScalar(3);
        if (ns[i].dot(fn) < 0.5) return q;
        return q.addScaledVector(ns[i], -(p[j].clone().sub(p[i]).dot(ns[i])) / 3);
      };
      const b210 = ctl(0, 1), b120 = ctl(1, 0), b021 = ctl(1, 2), b012 = ctl(2, 1), b102 = ctl(2, 0), b201 = ctl(0, 2);
      const E = b210.clone().add(b120).add(b021).add(b012).add(b102).add(b201).divideScalar(6);
      const V = p[0].clone().add(p[1]).add(p[2]).divideScalar(3);
      const b111 = E.clone().addScaledVector(E.clone().sub(V), 0.5);
      const ev = (i, j) => { // 重心座標 w0=1-u-v, w1=u, w2=v
        const u = i / N, vv = j / N, w = 1 - u - vv;
        const o = new THREE.Vector3()
          .addScaledVector(p[0], w * w * w).addScaledVector(p[1], u * u * u).addScaledVector(p[2], vv * vv * vv)
          .addScaledVector(b210, 3 * w * w * u).addScaledVector(b120, 3 * w * u * u).addScaledVector(b201, 3 * w * w * vv)
          .addScaledVector(b021, 3 * u * u * vv).addScaledVector(b102, 3 * w * vv * vv).addScaledVector(b012, 3 * u * vv * vv)
          .addScaledVector(b111, 6 * w * u * vv);
        const m = new THREE.Vector3().addScaledVector(sn[0], w).addScaledVector(sn[1], u).addScaledVector(sn[2], vv).normalize();
        pos.push(o.x, o.y, o.z); nor.push(m.x, m.y, m.z);
        if (U) uv.push(U.getX(v[0]) * w + U.getX(v[1]) * u + U.getX(v[2]) * vv, U.getY(v[0]) * w + U.getY(v[1]) * u + U.getY(v[2]) * vv);
      };
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N - i; j++) {
          ev(i, j); ev(i + 1, j); ev(i, j + 1);
          if (j < N - i - 1) ev(i + 1, j), ev(i + 1, j + 1), ev(i, j + 1);
        }
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (U) o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    o.computeBoundingBox();
    o.computeBoundingSphere();
    return o;
  });
  return Array.isArray(geos) ? res : res[0];
}

/** 找出網格上的開口：回傳 [{pts: 照順序排好的點, c: 中心, box}]。pick 篩掉不要的 */
export function openings(geo, pick = () => true) {
  const P = geo.attributes.position, I = geo.index, cnt = I ? I.count : P.count, {id, rep} = weld(geo);
  const E = new Map();
  for (let t = 0; t + 2 < cnt; t += 3) {
    const v = [0, 1, 2].map((j) => id[I ? I.getX(t + j) : t + j]);
    for (let j = 0; j < 3; j++) {
      const x = v[j], y = v[(j + 1) % 3];
      if (x === y) continue;
      const k = x < y ? x + ',' + y : y + ',' + x;
      E.set(k, (E.get(k) || 0) + 1);
    }
  }
  const nb = new Map();
  const link = (x, y) => (nb.get(x) || nb.set(x, []).get(x)).push(y);
  for (const [k, c] of E) if (c === 1) {
    const [x, y] = k.split(',').map(Number);
    link(x, y); link(y, x);
  }
  const seen = new Set(), out = [];
  for (const s of nb.keys()) {
    if (seen.has(s)) continue;
    const loop = [];
    let cur = s;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      loop.push(new THREE.Vector3().fromBufferAttribute(P, rep[cur]));
      cur = nb.get(cur).find((x) => !seen.has(x));
    }
    if (loop.length < 3) continue;
    const box = new THREE.Box3().setFromPoints(loop), c = box.getCenter(new THREE.Vector3());
    const o = {pts: loop, c, box};
    if (pick(o)) out.push(o);
  }
  return out;
}
/** 把一個開口蓋起來：從中心連到邊上的扇形。push：中心往哪個方向推多遠 */
export function capOf({pts, c}, push = new THREE.Vector3()) {
  const pos = [], m = c.clone().add(push);
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length];
    pos.push(...m.toArray(), ...pts[i].toArray(), ...q.toArray());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 網格裡哪些點連在一起（root：每個點屬於哪一塊，boxes：每一塊的外框）。同一份網格常常連續拆好幾次，算過就記住 */
const blocks = new WeakMap();
function blocksOf(geo) {
  const P = geo.attributes.position, I = geo.index, old = blocks.get(geo);
  if (old && old.P === P && old.I === I) return old;
  const cnt = I ? I.count : P.count, {id} = weld(geo), par = new Int32Array(P.count).map((_, i) => i);
  const f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const V = (t, j) => (I ? I.getX(t + j) : t + j);
  for (let t = 0; t + 2 < cnt; t += 3) { const r = f(id[V(t, 0)]); par[f(id[V(t, 1)])] = r; par[f(id[V(t, 2)])] = f(r); }
  const boxes = new Map(), p = new THREE.Vector3(), root = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const r = (root[i] = f(id[i]));
    (boxes.get(r) || boxes.set(r, new THREE.Box3()).get(r)).expandByPoint(p.fromBufferAttribute(P, i));
  }
  const now = {P, I, root, boxes};
  blocks.set(geo, now);
  return now;
}
/** 依連在一起的塊把網格分成兩份：test(box) 為真的塊放到 out，其他留在 rest（用到哪一份才做哪一份）。拆之前不要直接改網格裡的點 */
export function splitParts(geo, test) {
  const I = geo.index, {root, boxes} = blocksOf(geo), cnt = I ? I.count : root.length;
  const V = (t, j) => (I ? I.getX(t + j) : t + j);
  const hit = new Map([...boxes].map(([r, b]) => [r, !!test(b)]));
  const pick = (want) => {
    const idx = [];
    for (let t = 0; t + 2 < cnt; t += 3) if (hit.get(root[V(t, 0)]) === want) idx.push(V(t, 0), V(t, 1), V(t, 2));
    const g = new THREE.BufferGeometry();
    for (const [k, at2] of Object.entries(geo.attributes)) g.setAttribute(k, at2);
    g.setIndex(idx);
    // 只留用到的點，外框才會算對
    const o = g.toNonIndexed();
    o.computeBoundingBox();
    o.computeBoundingSphere();
    return o;
  };
  return {
    get out() { return pick(true); },
    get rest() { return pick(false); },
  };
}

/**
 * 輪胎：胎壁有凸線和輪框護緣，胎面有直溝和細橫紋。軸在 z，寬 w、外半徑 R、輪框半徑 r。
 * grooves：直溝的位置（−1～1，胎面寬的比例）。回傳幾何和貼圖座標（u 繞一圈、v 沿著剖面），配 tireMat 用。
 */
export function tireGeo({R, r, w, grooves = [-0.62, -0.22, 0.22, 0.62], depth = 0.01, seg = 96}) {
  const h = w / 2, H = R - r, p = [];
  const side = (s) => [ // 從輪框往外
    [r - 0.004, h * 0.8], [r + H * 0.06, h * 0.93], [r + H * 0.12, h * 0.95], [r + H * 0.14, h * 0.915], [r + H * 0.3, h * 0.975], [r + H * 0.5, h],
    [r + H * 0.66, h * 0.992], [r + H * 0.67, h * 1.006], [r + H * 0.7, h * 1.006], [r + H * 0.71, h * 0.985], [r + H * 0.84, h * 0.945], [r + H * 0.93, h * 0.885], [r + H * 0.98, h * 0.8],
  ].map(([a, b]) => [a, b * s]);
  const tw = h * 0.76;
  p.push(...side(-1));
  p.push([R - depth * 0.15, -tw]);
  for (const g of grooves) {
    const y = g * tw, gw = w * 0.018;
    p.push([R, y - gw * 1.3], [R - depth, y - gw], [R - depth, y + gw], [R, y + gw * 1.3]);
  }
  p.push([R - depth * 0.15, tw]);
  p.push(...side(1).reverse());
  const g = new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  g.rotateX(Math.PI / 2);
  // v 改成照剖面的位置：0–0.3 內側胎壁、0.3–0.7 胎面、0.7–1 外側胎壁
  const uv = g.attributes.uv, P = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const z = P.getZ(i), rr = Math.hypot(P.getX(i), P.getY(i));
    const tread = rr > r + H * 0.9 && Math.abs(z) <= tw + 1e-4;
    uv.setY(i, tread ? 0.5 + (z / tw) * 0.18 : z < 0 ? 0.3 * Math.min(1, (rr - r) / H) : 1 - 0.3 * Math.min(1, (rr - r) / H));
  }
  return g;
}
let _tireTex = null;
/** 輪胎材質：胎面的細橫紋、胎壁一圈很淡的刻痕，都很暗，遠看只是黑色橡膠 */
export function tireMat(rep = 44) {
  if (!_tireTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#26272a';
    g.fillRect(0, 0, 128, 512);
    g.fillStyle = '#2c2d30';
    g.fillRect(0, 170, 128, 172);
    g.strokeStyle = '#0b0b0c';
    g.lineCap = 'round';
    for (const [y0, y1, k] of [[166, 200, 1], [214, 240, -1], [246, 268, 1], [274, 298, -1], [312, 346, 1]]) {
      for (const x of [16, 48, 80, 112]) {
        g.lineWidth = x % 64 === 16 ? 5 : 2.5;
        g.beginPath();
        g.moveTo(x - 7 * k, y0);
        g.lineTo(x + 7 * k, y1);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.035)'; // 胎壁上很細的防滑線
    for (const y of [120, 392]) for (let x = 0; x < 128; x += 8) g.fillRect(x, y, 3, 16);
    _tireTex = c;
  }
  const t = new THREE.CanvasTexture(_tireTex);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(rep, 1);
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({color: '#ffffff', map: t, roughness: 0.88});
}

/** 用一個垂直 x 軸的平面把網格切成兩塊：lo 是 x 比較小的那一塊，hi 是比較大的；切到的三角形會補出新的點 */
export function cutX(geo, x) {
  const g = geo.index ? geo.toNonIndexed() : geo, A = Object.entries(g.attributes), P = g.attributes.position;
  const row = (i) => A.map(([, a]) => Array.from({length: a.itemSize}, (_, k) => a.getComponent(i, k)));
  const px = A.findIndex(([k]) => k === 'position');
  const side = (s) => {
    const out = A.map(() => []);
    for (let t = 0; t + 2 < P.count; t += 3) {
      const v = [row(t), row(t + 1), row(t + 2)], poly = [];
      for (let j = 0; j < 3; j++) {
        const a = v[j], b = v[(j + 1) % 3], da = (a[px][0] - x) * s, db = (b[px][0] - x) * s;
        if (da >= 0) poly.push(a);
        if (da * db < 0) poly.push(a.map((q, m) => q.map((c, k) => c + ((b[m][k] - c) * da) / (da - db))));
      }
      for (let j = 1; j + 1 < poly.length; j++) for (const p of [poly[0], poly[j], poly[j + 1]]) p.forEach((q, m) => out[m].push(...q));
    }
    const r = new THREE.BufferGeometry();
    A.forEach(([k, a], m) => r.setAttribute(k, new THREE.Float32BufferAttribute(out[m], a.itemSize)));
    r.computeBoundingBox();
    r.computeBoundingSphere();
    return r;
  };
  return {lo: side(-1), hi: side(1)};
}
