// 動物的表面：皮膚（光溜溜的地方看得到皺紋，有毛的地方是毛根的顏色）和一根一根的毛。眼睛、骨頭、肌肉、內臟的材質和恐龍共用。
import * as THREE from 'three';
import {patch, std, TRI, uS, U as DU, materials as dinoMaterials} from '../dino/skin.js';

/** 全部材質共用的數值 */
export const U = {
  uIris: DU.uIris, uLid: DU.uLid, uBlink: DU.uBlink, uGaze: DU.uGaze,
  uWr: {value: 0.6}, uTl: {value: 0.4}, uWet: {value: 0}, // 皺紋多深、皺紋貼圖一張蓋多大、身上濕了幾成
  uT: {value: 0}, uPx: {value: 0.001}, // 時間；離鏡頭一個單位時一個像素多寬
  uMorph: {value: 0},
};
export const phone = () => innerWidth < 620;

const SKIN = `{
    vec3 n = normalize(vRn), w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
    vec3 p = vR / uTl, g1, g2, g3, g4;
    float mot = vn3(p * 1.3 + 4.0), fine = vn3(p * 9.0), hair = smoothstep(.015, .07, vK.x) * (1.0 - vK.y);
    // 皺紋：大的一格一格、小的橫橫直直，再加一點細顆粒
    vec3 q = p + .10 * (vec3(vn3(p * 2.1), vn3(p * 2.1 + 7.0), vn3(p * 2.1 + 13.0)) - .5);
    vec4 a = T3(uFolds, q * .80, w, g1), b = T3(uScales, q * vec3(.95, 1.25, 1.05) + .3, w, g2), c = T3(uScales, q * 2.9 + .6, w, g3), f = T3(uFolds, q * 2.3 + .2, w, g4);
    float bare = vK.y, big = smoothstep(1.2, 2.0, uWr);
    gW = (g1 * 1.0 + g2 * mix(.35, 1.05, big) + g3 * .42 + g4 * .55) * bare * uWr * .62;
    float h = mix(f.z * .6 + c.z * .4, a.z * .34 + b.z * .42 + f.z * .24, big);
    diffuseColor.rgb *= mix(1.0, (.52 + .74 * h) * (.88 + .24 * mot), bare * min(1.0, uWr * .85));
    // 毛根：比毛尖暗，一小點一小點
    diffuseColor.rgb *= mix(1.0, .66 + .22 * fine + .14 * mot, hair);
    float wetK = max(vK.z, uWet * .7);
    diffuseColor.rgb *= 1.0 - .35 * uWet;
    skinRough = mix(mix(.86, .74 - .16 * h, bare), .34, wetK);
  }`;
export function materials() {
  const D = dinoMaterials(), uni = {...uS, uWr: U.uWr, uTl: U.uTl, uWet: U.uWet};
  const skin = patch(std({roughness: 0.85}), 'an-skin', {
    vert: TRI.vert + ' attribute vec3 aK; varying vec3 vK;', vbegin: TRI.vbegin + ' vK = aK;',
    frag: TRI.frag + ' varying vec3 vK; uniform float uWr, uTl, uWet; vec3 gW;',
    uni, color: SKIN, rough: 'roughnessFactor = skinRough;',
    normal: '{ vec3 rn = normalize(vRn), g = gW - rn * dot(gW, rn), dl = vAx * g.x + vAy * g.y + vAz * g.z; normal = normalize(normal + (dl - normal * dot(normal, dl))); }',
  });
  const ivory = patch(std({roughness: 0.36}), 'an-ivory', {...TRI, uni: uS, color: 'float iv = vn3(vR * vec3(9.0, 60.0, 60.0)) * .6 + vn3(vR * 14.0) * .4; diffuseColor.rgb *= .84 + .24 * iv;'});
  const fat = patch(std({roughness: 0.45}), 'an-fat', {...TRI, uni: uS, color: 'float ft = vn3(vR * 11.0); diffuseColor.rgb *= .86 + .26 * smoothstep(.2, .8, ft);', normal: '{ vec3 g = vec3(vn3(vR * 13.0 + 1.0), vn3(vR * 13.0 + 7.0), vn3(vR * 13.0 + 13.0)) - 0.5; normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * 0.5); }'});
  return {skin, eye: D.eye, bone: D.bone, muscle: D.muscle, organ: D.organ, tooth: D.tooth, horn: D.horn, flesh: D.flesh, ivory, fat};
}

/** 一根一根的毛：每根是一條細細的帶子，永遠側面對著鏡頭。morph：變身用的，帶兩隻動物的位置，不跟骨架 */
export function furMaterial({morph = false, fluff = 1} = {}) {
  const m = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, envMapIntensity: 0.8});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {uT: U.uT, uPx: U.uPx, uMorph: U.uMorph, uWet: U.uWet});
    sh.vertexShader = `#define WIDE .16
      attribute vec3 iP; attribute vec4 iN, iD, iC; ${morph ? 'attribute vec3 jP; attribute vec4 jN, jD, jC; uniform float uMorph;' : ''}
      uniform float uT, uPx, uWet, opacity; varying vec3 vFc; varying float vFt, vFx, vFr;
      ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        ${morph
          ? 'vec3 rP = mix(iP, jP, uMorph), rN = normalize(mix(iN.xyz, jN.xyz, uMorph)), rD = mix(iD.xyz, jD.xyz, uMorph); vec4 rC = mix(iC, jC, uMorph);'
          : 'vec3 rP = iP, rN = iN.xyz, rD = iD.xyz; vec4 rC = iC;'}
        float ft = position.y, r1 = iN.w * .5 + .5, r2 = iD.w * .5 + .5;
        float fl = rC.w * rC.w * 1.7 * ${fluff.toFixed(2)} * (.70 + .52 * r1) * clamp((opacity - .90) * 10.0, 0.0, 1.0) * (1.0 - .35 * uWet); // 毛長；身體變透明時收起來
        float up = mix(.62, .26, uWet) + .22 * (r2 - .5), ly = 1.0 - up * .55;
        vec3 sway = vec3(sin(uT * 1.7 + rP.x * 2.3 + rP.y * 3.1), 0.0, cos(uT * 1.3 + rP.x * 2.9 + rP.z * 2.0)) * .035;
        vec3 fT = rN * up * (1.0 - .45 * ft) + (rD * ly + sway) * (.55 + .9 * ft); // 越往毛尖越順著身體倒
        vec3 fP = rP + (rN * up * (ft - .225 * ft * ft) + (rD * ly + sway * ft) * (.55 * ft + .45 * ft * ft)) * fl;
        vec3 objectNormal = normalize(rN + rD * (.28 * ft - .10) + (vec3(r1, r2, fract(r1 * 7.3 + r2)) - .5) * .34);
        vFc = pow(max(rC.rgb, 0.0), vec3(2.05)); vFt = ft; vFx = position.x; vFr = r2;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = fP;')
      .replace('#include <skinning_vertex>', `
        #ifdef USE_SKINNING
          transformed = (skinMatrix * vec4(transformed, 1.0)).xyz; fT = mat3(skinMatrix) * fT;
        #endif`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        { vec3 tv = mat3(modelViewMatrix) * fT, sd = cross(tv, mvPosition.xyz); float sl = length(sd), sc = length(modelViewMatrix[0].xyz);
          float half1 = max(min(position.z, fl * WIDE) * sc * step(1e-4, fl), .58 * uPx * -mvPosition.z * (1.0 - .5 * ft) * step(1e-4, fl));
          if (position.z < .004 && fl < .25 && position.z * sc < .5 * uPx * -mvPosition.z) half1 = 0.0; // 大象稀稀的毛：遠看細到看不見，不要變粗
          mvPosition.xyz += sd / max(sl, 1e-6) * sign(position.x) * half1 * abs(position.x); }
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = '#define ROOT .62\nvarying vec3 vFc; varying float vFt, vFx, vFr; uniform float uWet;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        // 一條帶子分成三根毛：每根自己的長短、深淺，越往上越尖；遠到分不出來就不分
        float hx = (vFx * .5 + .5) * 3.0, hi = clamp(floor(hx), 0.0, 2.0), hr = fract(sin((hi + 1.0) * 12.9 + vFr * 78.2) * 437.5), fw = fwidth(hx), far = smoothstep(.45, 1.1, fw);
        float hl = .66 + .34 * hr, wd = .56 * sqrt(max(0.0, 1.0 - pow(vFt / hl, 2.4)));
        if (mix(abs(hx - hi - .5) - wd, vFt - .97, far) > 0.0) discard;
        diffuseColor.rgb *= vFc * mix(ROOT, 1.08, smoothstep(0.0, .62, vFt)) * (.93 + .14 * vFr) * mix(.86 + .28 * hr, 1.0, far) * (1.0 - .42 * uWet);
        diffuseColor.a = 1.0;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.side = THREE.DoubleSide;
  m.customProgramCacheKey = () => 'an-fur' + morph + fluff;
  return m;
}

// ---------- 種毛 ----------
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t) => t * t * (3 - 2 * t);
function vn(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); }
/** 每個三角形要種幾根：面積越大、毛越長種越多；光光的地方不種 */
export function furWeights(sk, index, T) {
  const m = index.length / 3, W = new Float32Array(m), P = sk.p, K = sk.k, Q = T?.k;
  let sum = 0;
  for (let t = 0; t < m; t++) {
    const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2], l = Math.max(K[a * 4] + K[b * 4] + K[c * 4], Q ? Q[a * 4] + Q[b * 4] + Q[c * 4] : 0) / 765;
    if (l < 0.008) continue;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * 0.5;
    W[t] = s * (0.7 + 2.6 * Math.exp(-l * 13)) * (sk.sparse ? 0.4 + 5 * Math.min(1, l * l * 9) : 1);
    sum += W[t];
  }
  return {W, sum};
}
/** 種 n 根毛，回傳一塊可以直接畫的幾何。len：毛長 1 是幾個單位；T：變身的目標（同一套點） */
export function furGeo(sk, index, {W, sum}, n, {len, lenT, T = null, wide = 1, seed = 1}) {
  const g = new THREE.InstancedBufferGeometry();
  n = Math.max(1, Math.round(n));
  const w = sk.sparse && !T ? 0.0035 * wide : Math.sqrt(sum / n) * 0.62 * wide, tv = [], idx = [];
  // 樣板：4 層、越往毛尖越細。x 左右、y 沿著毛、z 半寬
  for (const [y, h] of [[0, 0.8], [0.34, 1], [0.7, 0.95], [1, 0.8]]) tv.push(-1, y, w * h, 1, y, w * h);
  for (let i = 0; i < 3; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3));
  g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(24).fill(1), 3)); // three 看到沒有法線會改成平面著色
  const mk = () => ({P: new Float32Array(n * 3), N: new Int8Array(n * 4), D: new Int8Array(n * 4), C: new Uint8Array(n * 4)}), A = mk(), B = T && mk(), I = T ? null : new Uint8Array(n * 4), J = T ? null : new Uint8Array(n * 4);
  let s = seed * 7919 + 13, t = 0, acc = W[0];
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, step = sum / n;
  const fill = (o, q, L, i, a, b, c, u, v, r1, r2) => {
    const wv = 1 - u - v, f = (X, k, st) => X[a * st + k] * wv + X[b * st + k] * u + X[c * st + k] * v;
    for (let k = 0; k < 3; k++) o.P[i * 3 + k] = f(q.p, k, 3);
    let nx = f(q.nn, 0, 4), ny = f(q.nn, 1, 4), nz = f(q.nn, 2, 4), l = 127 / (Math.hypot(nx, ny, nz) || 1);
    o.N[i * 4] = nx *= l; o.N[i * 4 + 1] = ny *= l; o.N[i * 4 + 2] = nz *= l; o.N[i * 4 + 3] = r1 * 254 - 127;
    // 一小撮一小撮：同一撮往同一邊歪
    const x = o.P[i * 3], y = o.P[i * 3 + 1], z = o.P[i * 3 + 2], cx = vn(x * 5.5, y * 5.5, z * 5.5) - 0.5, cy = vn(x * 5.5 + 31, y * 5.5, z * 5.5) - 0.5, cz = vn(x * 5.5, y * 5.5 + 47, z * 5.5) - 0.5;
    let dx = f(q.d, 0, 4) / 127 + cx * 0.62 + (r2 - 0.5) * 0.16, dy = f(q.d, 1, 4) / 127 + cy * 0.62 + (r1 - 0.5) * 0.16, dz = f(q.d, 2, 4) / 127 + cz * 0.62 + (r1 * 0.5 + r2 * 0.5 - 0.5) * 0.2;
    const e = (dx * nx + dy * ny + dz * nz) / 127; dx -= e * nx / 127; dy -= e * ny / 127; dz -= e * nz / 127; l = 126 / (Math.hypot(dx, dy, dz) || 1);
    o.D[i * 4] = dx * l; o.D[i * 4 + 1] = dy * l; o.D[i * 4 + 2] = dz * l; o.D[i * 4 + 3] = r2 * 254 - 127;
    const tone = 0.93 + 0.14 * vn(x * 2.1, y * 2.1, z * 2.1); for (let k = 0; k < 3; k++) o.C[i * 4 + k] = Math.min(255, f(q.c, k, 4) * tone);
    const hl = (f(q.k, 0, 4) / 255) * L * (0.84 + 0.42 * vn(x * 9, y * 9, z * 9)); // 毛長（單位）
    o.C[i * 4 + 3] = hl < 0.004 ? 0 : Math.min(255, Math.sqrt(hl / 1.7) * 255);
  };
  for (let i = 0; i < n; i++) {
    const at = (i + rnd()) * step; while (acc < at && t < W.length - 1) acc += W[++t];
    const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2]; let u = rnd(), v = rnd(); if (u + v > 1) (u = 1 - u), (v = 1 - v);
    const r1 = rnd(), r2 = rnd(); fill(A, sk, len, i, a, b, c, u, v, r1, r2); if (T) fill(B, T, lenT, i, a, b, c, u, v, r1, r2);
    if (I) { const o = 1 - u - v > u ? (1 - u - v > v ? a : c) : u > v ? b : c; for (let k = 0; k < 4; k++) (I[i * 4 + k] = sk.b[o * 4 + k]), (J[i * 4 + k] = sk.w[o * 4 + k]); }
  }
  const put = (k, a, c, nrm) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, c, nrm));
  put('iP', A.P, 3); put('iN', A.N, 4, true); put('iD', A.D, 4, true); put('iC', A.C, 4, true);
  if (T) (put('jP', B.P, 3), put('jN', B.N, 4, true), put('jD', B.D, 4, true), put('jC', B.C, 4, true));
  else (put('skinIndex', I, 4), put('skinWeight', J, 4, true));
  g.instanceCount = n;
  g.boundingBox = new THREE.Box3();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  return g;
}
