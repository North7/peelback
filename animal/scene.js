// 四種動物住的地方：北極的海冰、南美洲的濕地、非洲的草原、非洲的森林。植物的畫法和恐龍共用，這裡加上草、蘆葦、棕櫚、金合歡。
import * as THREE from 'three';
import {patch, std, TRI, uS} from '../dino/skin.js';
import {Leafy, at, PLANTS, GROW, STONES} from '../dino/scene.js';

export const LANDS = {
  arctic: {top: '#5a97cc', hor: '#d3e3ee', a: '#dfeaf2', b: '#b9cfdf', seaN: '#4f8199', seaF: '#335f79', shore: 26, peb: 0, grain: 0.05, rip: 1, far: '#bcd2e2', hill: 0.055, block: 1, cloud: 0.55},
  wetland: {top: '#5d9fd3', hor: '#e2ebe0', a: '#7f8f4c', b: '#6b6a3e', seaN: '#7f9c86', seaF: '#567f8b', shore: 13, peb: 0, grain: 0.13, rip: 0.05, far: '#5f7f4c', hill: 0.03, block: 0, cloud: 0.7, wood: 1, leaf: 0.35},
  savanna: {top: '#5c9bd0', hor: '#efe2c6', a: '#c3a268', b: '#a68451', seaN: '#c3a268', seaF: '#a68451', shore: 999, peb: 0.07, grain: 0.15, rip: 0.12, far: '#8f8c5b', hill: 0.05, block: 0, cloud: 0.45, wood: 0.5, leaf: 0.12},
  forest: {top: '#6fa3c4', hor: '#d5e2d2', a: '#77643f', b: '#564c2f', seaN: '#7c9a86', seaF: '#5d8290', shore: 999, peb: 0.03, grain: 0.14, rip: 0.03, far: '#3f6037', hill: 0.06, block: 0, cloud: 0.8, wood: 1.6, leaf: 1},
};
export const PRINT = {arctic: '#8fb0c8', wetland: '#3f3d22', savanna: '#7d5f36', forest: '#33281a'};
Object.assign(STONES, {arctic: ['#e6f0f7', '#cfe1ee', '#f4f9fc'], wetland: ['#7f7a66', '#91896f', '#69664f'], savanna: ['#a8804f', '#96683f', '#bb9767'], forest: ['#63604f', '#76705a', '#4f5241']});

const blade = (L, x, z, h, w, c, lean = 0.35) => { // 一根草：兩節，往外垂
  const a = L.rnd() * 6.28, k = lean * (0.4 + 0.9 * L.rnd()), d = at(Math.cos(a) * k, 1, Math.sin(a) * k).normalize(), o = at(x, 0, z), q = o.clone().addScaledVector(d, h * 0.55), d2 = at(d.x * 2.4, 0.72, d.z * 2.4).normalize();
  L.leaf(o, d, h * 0.72, w, c.clone().multiplyScalar(0.8), at(d.z, 0.2, -d.x), 0.02);
  L.leaf(q, d2, h * 0.5, w * 0.8, c, at(d.z, 0.2, -d.x), 0.10);
};
Object.assign(PLANTS, {
  grass(s, {c0 = '#5f7f30', c1 = '#9bb04c', n = 90, w = 0.034, r = 0.34, lean = 0.5, seedy = null} = {}) {
    const L = new Leafy(s);
    for (let i = 0; i < n; i++) { const a = L.rnd() * 6.28, q = r * Math.sqrt(L.rnd()), h = 0.55 + 0.5 * L.rnd(); blade(L, Math.cos(a) * q, Math.sin(a) * q, h, w, L.tint(c0, c1), lean); if (seedy && i % 7 === 0) L.leaf(at(Math.cos(a) * q, h * 0.8, Math.sin(a) * q), at(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), 0.24, 0.035, L.tint(...seedy)); }
    return L.geo();
  },
  reed(s) {
    const L = new Leafy(s);
    for (let i = 0; i < 20; i++) {
      const x = (L.rnd() - 0.5) * 0.4, z = (L.rnd() - 0.5) * 0.4, h = 0.7 + 0.35 * L.rnd(), lx = (L.rnd() - 0.5) * 0.12, c = L.tint('#6f8a3c', '#a6b35d');
      L.tube([0, 0.5, 1].map((k) => at(x + lx * k * k, h * k, z)), [0.010, 0.008, 0.005], '#728a3f', '#a2ad5c', 4);
      for (let j = 0; j < 4; j++) { const a = L.rnd() * 6.28, y = h * (0.15 + 0.2 * j); L.leaf(at(x, y, z), at(Math.cos(a) * 0.45, 0.9, Math.sin(a) * 0.45).normalize(), 0.42, 0.026, c, undefined, 0.22); }
      if (i % 3 === 0) L.tube([at(x + lx, h, z), at(x + lx, h + 0.10, z)], [0.019, 0.016], '#6b4a2a', '#8a6237', 6);
    }
    return L.geo();
  },
  palm(s) {
    const L = new Leafy(s), top = at(0.03, 0.74, 0.02);
    L.tube([at(0, 0, 0), at(0.015, 0.25, 0), at(0.02, 0.5, 0.01), top], [0.030, 0.022, 0.020, 0.024], '#7d6a4f', '#a8947a', 9);
    for (let i = 0; i < 18; i++) L.frond(top, i * 2.4, -0.1 + (i / 18) * 1.25, 0.33 + 0.07 * L.rnd(), 0.13, 15, '#4a702f', '#87a349', 1.25);
    return L.geo();
  },
  /** 金合歡：平平的像一把傘 */
  acacia(s) {
    const L = new Leafy(s);
    L.tube([at(0, 0, 0), at(0.02, 0.18, 0.01), at(-0.01, 0.38, 0.02), at(0.03, 0.55, 0)], [0.036, 0.026, 0.022, 0.014], '#5d4a38', '#86705a', 9);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.18 + 0.34 * ((i % 5) / 4), e = at(Math.cos(a) * r, 0.80 - 0.14 * r + 0.03 * L.rnd(), Math.sin(a) * r);
      L.tube([at(0.01, 0.36 + 0.02 * i, 0.01), at(e.x * 0.45, 0.62, e.z * 0.45), e], [0.014, 0.009, 0.003], '#5d4a38', '#80694f', 5);
    }
    for (let i = 0; i < 1050; i++) { const a = L.rnd() * 6.28, q = 0.60 * Math.sqrt(L.rnd()), y = 0.83 - 0.16 * q * q + (L.rnd() - 0.5) * 0.085 * (1 - 0.5 * q) + 0.025 * Math.sin(a * 3 + q * 9), d = at(Math.cos(a) * 0.8 + L.rnd() - 0.5, 0.15 + 0.5 * L.rnd(), Math.sin(a) * 0.8 + L.rnd() - 0.5).normalize(); L.card(at(Math.cos(a) * q, y, Math.sin(a) * q), d, 0.10, 0.075, L.tint('#4f6a2f', '#8c9a4c').multiplyScalar(0.7 + 0.5 * L.rnd()), 2); }
    return L.geo();
  },
  /** 白蟻丘：紅土堆成的尖塔 */
  mound(s) {
    const L = new Leafy(s);
    L.tube([0, 0.2, 0.45, 0.7, 0.9, 1].map((k) => at(0.05 * Math.sin(k * 6), k, 0.04 * Math.sin(k * 5 + 1))), [0.30, 0.25, 0.18, 0.12, 0.065, 0.01], '#8a5a36', '#b07b4c', 16, 1.6);
    L.tube([0, 0.3, 0.55, 0.66].map((k) => at(0.18 + 0.03 * k, k, 0.10)), [0.17, 0.12, 0.06, 0.01], '#8a5a36', '#a87446', 12, 1.6);
    return L.geo();
  },
});
Object.assign(GROW, {
  arctic: [],
  wetland: [['grass', 210, 1.5, 17, [0.22, 0.5], true, {}], ['grass', 60, 3.2, 22, [0.4, 0.8], false, {c0: '#7f8e3d', c1: '#bcb766', seedy: ['#a58d58', '#d2bd86']}], ['reed', 46, 4.0, 15, [0.8, 1.6], false], ['shrub', 14, 6, 20, [1.0, 2.2], false, {c0: '#456b2c', c1: '#7c9a45'}], ['palm', 12, 8, 30, [5, 9], false], ['tree', 12, 10, 32, [6, 10], false, {c0: '#3f6429', c1: '#76933f'}]],
  savanna: [['grass', 200, 2.0, 20, [0.4, 0.95], true, {c0: '#a88846', c1: '#dcc27c', lean: 0.38, w: 0.028, seedy: ['#b59355', '#e3cd95']}], ['grass', 60, 3.5, 24, [0.35, 0.8], false, {c0: '#8a8c43', c1: '#bdb364', lean: 0.45, w: 0.03}], ['shrub', 18, 5.5, 26, [1.0, 2.4], false, {c0: '#66733a', c1: '#99a052', n: 340}], ['acacia', 16, 9, 38, [6, 11], false], ['mound', 5, 7, 24, [1.6, 3.2], false]],
  forest: [['fern', 100, 1.6, 14, [0.22, 0.55], true], ['shrub', 40, 3.6, 16, [0.7, 1.6], false, {c0: '#2f5526', c1: '#5f8638', l: 0.30}], ['treefern', 9, 5.5, 18, [2.5, 4.5], false], ['tree', 22, 7, 30, [9, 16], false, {c0: '#2d5024', c1: '#567a34'}], ['tree', 14, 11, 36, [13, 22], false, {c0: '#3a5e29', c1: '#6b8a3b'}], ['palm', 8, 7, 22, [4, 8], false]],
});

/** 一池水：水豚泡水、大象噴水用 */
export function makePool() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    uniforms: {uK: {value: 0}, uT: {value: 0}, uN: {value: 0}, uR: {value: 1}, uA: {value: 0}, uB: {value: new THREE.Vector4(-2, 0, 2, 0.8)}},
    vertexShader: 'varying vec3 vW; varying vec2 vQ; void main(){ vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; varying vec2 vQ; uniform float uK, uT, uN, uR, uA; uniform vec4 uB;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float hgt(vec2 p, float d){ return n(p * 1.6 + uT * 0.3) * 0.5 + n(p * 3.7 - uT * 0.45) * 0.24 + uA * 0.42 * sin(d * 9.0 - uT * 6.0) * exp(-d * 1.1); }
      void main(){
        float r = length(vQ) * (1.0 + 0.10 * (n(vec2(atan(vQ.y, vQ.x) * 2.2, 3.0)) - 0.5) + 0.05 * sin(atan(vQ.y, vQ.x) * 5.0));
        float edge = smoothstep(1.0, 0.95, r); if (edge * uK < 0.004) discard;
        vec2 p = vW.xz, ab = uB.zw - uB.xy; // 離身體多遠：波紋從身體往外
        float d = max(0.0, length((p - vec2(uB.x, 0.0)) - vec2(clamp(p.x - uB.x, 0.0, uB.z - uB.x), 0.0)) - uB.w), e = 0.03;
        float a = hgt(p, d); vec3 nn = normalize(vec3(a - hgt(p + vec2(e, 0.0), d), 0.42, a - hgt(p + vec2(0.0, e), d)));
        vec3 v = normalize(cameraPosition - vW), rf = reflect(-v, nn); float fr = 0.05 + 0.95 * pow(1.0 - max(dot(v, nn), 0.0), 4.0);
        vec3 sky = mix(vec3(0.52, 0.60, 0.56), vec3(0.17, 0.32, 0.44), smoothstep(0.0, 0.8, rf.y)), deep = mix(vec3(0.10, 0.13, 0.075), vec3(0.055, 0.12, 0.115), smoothstep(1.0, 0.6, r));
        vec3 c = mix(deep, sky, clamp(fr * 1.25 + 0.10, 0.0, 1.0));
        c += vec3(1.0, 0.95, 0.8) * 0.8 * pow(max(dot(rf, normalize(vec3(8.0, 11.0, -4.0))), 0.0), 220.0);
        float foam = uA * smoothstep(0.16, 0.0, d) * (0.5 + 0.5 * n(p * 14.0 + uT)); c = mix(c, vec3(0.62, 0.70, 0.68), foam * 0.5);
        c = mix(c, c * vec3(0.08, 0.12, 0.20), uN);
        gl_FragColor = vec4(c, edge * uK * mix(0.72, 0.96, smoothstep(1.0, 0.86, r)));
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.CircleGeometry(1.08, 72).rotateX(-Math.PI / 2), m);
  Object.assign(o, {frustumCulled: false, renderOrder: -2, visible: false, raycast: () => {}});
  o.userData.noAO = true;
  return o;
}

/** 水滴：從一個地方噴出來，掉到地上不見 */
export function makeDrops(N = 3200) {
  const p = new Float32Array(N * 3).fill(-99), s = new Float32Array(N), g = new THREE.BufferGeometry(), V = Array.from({length: N}, () => ({l: 0, x: 0, y: 0, z: 0})), aP = new THREE.BufferAttribute(p, 3), aS = new THREE.BufferAttribute(s, 1);
  g.setAttribute('position', aP);
  g.setAttribute('aS', aS);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {uH: {value: 900}, uN: {value: 0}},
    vertexShader: 'attribute float aS; uniform float uH; varying float vA; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.0); vA = step(0.001, aS); gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, aS * uH / -v.z); }',
    fragmentShader: 'uniform float uN; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0 || vA < 0.5) discard; float a = smoothstep(1.0, 0.55, d); vec3 c = mix(vec3(0.62, 0.76, 0.84), vec3(0.97, 0.99, 1.0), smoothstep(0.55, 0.0, length(q - vec2(-0.12, -0.14)) * 2.0)); gl_FragColor = vec4(c * (1.0 - 0.7 * uN), a * 0.78);\n#include <colorspace_fragment>\n }',
  });
  const o = new THREE.Points(g, m);
  Object.assign(o, {frustumCulled: false, visible: false, raycast: () => {}});
  o.userData.noAO = true;
  let k = 0, live = 0;
  return {
    mesh: o, m,
    /** 從 o 往 v 噴 n 滴，散開 sp */
    emit(a, v, n, sp, size = 0.05) { for (let i = 0; i < n; i++) { const j = k++ % N, q = V[j], r = () => (Math.random() + Math.random() - 1) * sp; q.l = 1.8; q.x = v.x + r(); q.y = v.y + r(); q.z = v.z + r(); p[j * 3] = a.x + r() * 0.03; p[j * 3 + 1] = a.y + r() * 0.03; p[j * 3 + 2] = a.z + r() * 0.03; s[j] = size * (0.4 + Math.random()); } live = 2; },
    /** back(x, z)：那個位置的背有多高；水滴到背上會往兩邊流下來 */
    update(dt, back) {
      live -= dt;
      o.visible = live > 0;
      if (!o.visible) return;
      for (let j = 0; j < N; j++) { const q = V[j]; if (q.l <= 0) continue; q.l -= dt; q.y -= 9.5 * dt; p[j * 3] += q.x * dt; p[j * 3 + 1] += q.y * dt; p[j * 3 + 2] += q.z * dt; if (back && q.y < 0) { const z = p[j * 3 + 2], h = back(p[j * 3], z); if (p[j * 3 + 1] < h) { p[j * 3 + 1] = h; q.y = 0.5 + 0.9 * Math.random(); q.x *= 0.35; q.z = (Math.sign(z) || 1) * (0.7 + 1.5 * Math.random()); q.l = Math.max(q.l, 1.0); } } if (p[j * 3 + 1] < 0.01 || q.l <= 0) ((q.l = 0), (s[j] = 0)); }
      aP.needsUpdate = aS.needsUpdate = true;
    },
  };
}

/** 大樹的板根：黑猩猩敲的鼓。一大片立著的根擋在牠前面，越往樹幹越高（x＝0 是牠拍的那一面，z 往樹幹） */
export function makeRoot() {
  const g = new THREE.Group(), n = (x, y) => Math.sin(x * 5.1 + 2 * Math.sin(y * 3.3)) * 0.5 + Math.sin(x * 13 + y * 7) * 0.25;
  const bark = patch(std({roughness: 0.96, side: THREE.DoubleSide}), 'an-bark', {
    ...TRI, uni: uS,
    color: `float gr = vn3(vR * vec3(5.0, .9, 5.0)), fi = vn3(vR * vec3(22.0, 3.5, 22.0)), mo = smoothstep(.52, .74, vn3(vR * .9 + 3.0)) * smoothstep(3.4, .2, vR.y);
      diffuseColor.rgb *= (.52 + .62 * gr) * (.72 + .56 * fi); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .135, .035) * (.6 + .9 * fi), mo * .75);`,
    normal: '{ vec3 q = vR * vec3(16.0, 2.6, 16.0), g = vec3(vn3(q), vn3(q + 7.0) * .3, vn3(q + 13.0)) - vec3(.5, .15, .5); normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * 1.1); }',
  });
  const put = (f, NX, NY) => { // f(u, v) → 點
    const pos = [], col = [], idx = [], c = new THREE.Color(), hi = new THREE.Color('#a0948a');
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const p = f(i / NX, j / NY); pos.push(...p); c.set('#7b6f60').lerp(hi, 0.5 + 0.5 * n(p[2] * 2, p[1] * 2)); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const q = i * (NY + 1) + j, r = q + NY + 1; idx.push(q, q + 1, r, q + 1, r + 1, r); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, bark);
    o.castShadow = o.receiveShadow = true;
    o.raycast = () => {};
    g.add(o);
  };
  // 一片根：剖面繞一圈（前面、上緣、後面）
  const slab = (z0, len, top, bend) => put((u, v) => { const w = v * 2 - 1, h = 0.30 + top * u ** 1.25, e = Math.abs(w), y = h * (1 - e ** 1.0) , th = (0.10 + 0.22 * (1 - y / h) ** 3 + 0.12 * u) * Math.min(1, Math.sqrt(Math.max(0, h - y) * 5)); return [(w < 0 ? 0 : 2 * th) + bend * Math.sin(u * 3.4) + 0.05 * n(u * 5, y * 1.2) + (w < 0 ? -0.35 * (1 - y / h) ** 6 : 0.35 * (1 - y / h) ** 6), y - 0.04, z0 + len * u]; }, 44, 40);
  slab(-1.55, 4.4, 8.6, 0.16);
  // 樹幹
  put((u, v) => { const a = u * 6.2832, y = v * 16, r = (1.15 + 1.1 * Math.exp(-y * 0.7)) * (1 + 0.10 * Math.sin(a * 5 + y * 0.25) + 0.04 * Math.sin(a * 13)); return [0.5 + r * Math.cos(a), y - 0.05, 3.9 - r * Math.sin(a)]; }, 60, 40);
  g.visible = false;
  return g;
}
