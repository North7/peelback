// 動物的表面：皮膚（光溜溜的地方看得到皺紋，有毛的地方是毛根的顏色）和一根一根的毛。眼睛、骨頭、肌肉、內臟的材質和恐龍共用。
import * as THREE from 'three';
import {patch, std, TRI, uS, U as DU, materials as dinoMaterials} from '../dino/skin.js';

/** 全部材質共用的數值 */
export const U = {
  uIris: DU.uIris, uLid: DU.uLid, uBlink: DU.uBlink, uGaze: DU.uGaze,
  uWr: {value: 0.6}, uTl: {value: 0.4}, uWet: {value: 0}, // 皺紋多深、皺紋貼圖一張蓋多大、身上濕了幾成
  uT: {value: 0}, uPx: {value: 0.001}, // 時間；離鏡頭一個單位時一個像素多寬
  uMorph: {value: 0}, uSocket: {value: new THREE.Vector3()},
};
export const phone = () => innerWidth < 620;

const SKIN = `{
    vec3 n = normalize(vRn), w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
    vec3 p = vR / uTl, g1, g2, g3, g4;
    float mot = vn3(p * 1.3 + 4.0), fine = vn3(p * 9.0), hair = smoothstep(.015, .07, vK.x) * (1.0 - vK.y);
    // 皺紋：大的一格一格、小的橫橫直直，再加一點細顆粒
    vec3 q = p + .176 * (vec3(vn3(p * 2.1), vn3(p * 2.1 + 7.0), vn3(p * 2.1 + 13.0)) - .5);
    vec4 a = T3(uFolds, q * .80, w, g1), b = T3(uScales, q * vec3(.95, 1.25, 1.05) + .3, w, g2), c = T3(uScales, q * 2.9 + .6, w, g3), f = T3(uFolds, q * 2.3 + .2, w, g4);
    float bare = vK.y, big = smoothstep(1.2, 2.0, uWr);
    gW = (g1 * 1.13 + g2 * mix(.13, .47, big) + g3 * .38 + g4 * .63) * bare * uWr * .52;
    float h = mix(f.z * .6 + c.z * .4, a.z * .34 + b.z * .42 + f.z * .24, big);
    diffuseColor.rgb *= mix(1.0, (.52 + .74 * h) * (.88 + .24 * mot), bare * min(1.0, uWr * .85));
    // 大象有不同尺度的皮褶。鼻子與腿上是環紋，肩腹的褶沿重力向下延伸。
    if (big > .001) {
      vec3 r = vR;
      float trunk = smoothstep(1.91,2.29,r.x) * (1.-smoothstep(.27,.60,abs(r.z))) * (1.-smoothstep(2.12,2.72,r.y));
      float leg = (1.-smoothstep(1.09,1.86,r.y)) * (1.-trunk);
      float row = mix(r.y, r.y-.38*max(0.,r.x-2.30),trunk);
      float axis = mix(r.x+.105*sin(3.1*r.y+1.3*r.x),row,leg+trunk);
      float ripple = vn3(r*vec3(4.8,3.7,5.4))-.5;
      float theta = axis*mix(15.,mix(29.,51.,trunk),leg+trunk)+4.6*ripple+1.9*(fine-.5);
      float valley = abs(sin(theta));
      float depth = mix(.25,.78,max(trunk,leg))*(.34+.66*mot)*(1.-smoothstep(.51,1.8,fwidth(theta)));
      float crease = exp(-valley*3.2)*depth;
      vec3 across = mix(vec3(1.,.28*cos(r.y*3.1),0.),vec3(0.,1.,0.),leg+trunk);
      gW -= big*across*tanh(4.*sin(theta))*cos(theta)*crease*1.04;
      diffuseColor.rgb *= 1.+big*(.21*ripple-.62*crease+.22*(fine-.5));
      diffuseColor.rgb *= mix(vec3(1.),vec3(.89,.87,.84),big*(1.-smoothstep(.09,.72,r.y)));
    }
    // 短毛間仍要看得到毛流。臉上裸露的皮膚比軀幹細，眉弓上方有薄而不連續的褶。
    float pixels = max(length(dFdx(vR)),length(dFdy(vR)));
    float pores = vn3(vR*198.)-.5;
    float micro = 1.-smoothstep(.002,.009,pixels);
    diffuseColor.rgb *= 1.+.33*pores*micro+.12*(fine-.5);
    if (bare>.05) {
      gW += .24*bare*micro*vec3(pores, vn3(vR*198.+7.)-.5, vn3(vR*198.+24.)-.5);
      float ape = smoothstep(.85,1.1,uWr)*(1.-smoothstep(1.2,1.52,uWr));
      vec3 aP = vR - vec3(uSocket.xy,0.);
      float face = smoothstep(-.22,-.02,aP.x)*(1.-smoothstep(.23,.40,abs(aP.z)));
      float strip = face*smoothstep(.043,.094,aP.y)*(1.-smoothstep(.18,.26,aP.y));
      float fold = aP.y*114.+.74*sin(aP.z*21.)+1.7*(vn3(vR*17.)-.5);
      float lines = strip*exp(-abs(sin(fold))*4.);
      diffuseColor.rgb *= 1.-ape*bare*(.38*lines+.21*abs(fine-.5));
      gW.y += .21*ape*strip*bare*sin(2.*fold);
      // 眼眶周圍的短褶在眼角向外散開，跨過眼皮時收掉。
      vec3 delta = vec3(vR.xy,abs(vR.z))-uSocket;
      float ring = length(delta*vec3(1.,1.35,1.)) + .009*(fine-.5);
      float radius = mix(.05,.064,big);
      float creaseK = smoothstep(radius,1.42*radius,ring)*(1.-smoothstep(2.*radius,4.8*radius,ring));
      float arc = ring*mix(126.,93.,big)+1.58*vn3(vR*25.)+.8*vn3(vR*49.);
      float furrow = exp(-4.*abs(sin(arc)))*creaseK*bare;
      diffuseColor.rgb *= 1.-furrow*.29;
      gW += normalize(vec3(delta.xy,delta.z*sign(vR.z))+vec3(.00001)) * sin(2.*arc)*.12*creaseK;
      float muzzle = face*ape*smoothstep(.035,.14,aP.x)*(1.-smoothstep(-.2,-.11,aP.y));
      float whisk = vn3(aP*vec3(35.,38.,170.))-.5;
      diffuseColor.rgb *= 1.+muzzle*(whisk*.26+.11*pores);
      gW.z += muzzle*.21*whisk;
    }
    // 毛根：比毛尖暗，一小點一小點
    diffuseColor.rgb *= mix(1.0, .66 + .22 * fine + .14 * mot, hair);
    float wetK = max(vK.z, uWet * .7);
    diffuseColor.rgb *= 1.0 - .35 * uWet;
    skinRough = mix(mix(.93, .85 - .10 * h, bare), .40, wetK);
  }`;
export function materials() {
  const D = dinoMaterials(), uni = {...uS, uWr: U.uWr, uTl: U.uTl, uWet: U.uWet, uSocket: U.uSocket};
  const skin = patch(std({roughness: 0.85}), 'an-skin', {
    vert: TRI.vert + ' attribute vec3 aK; varying vec3 vK;', vbegin: TRI.vbegin + ' vK = aK;',
    frag: TRI.frag + ' varying vec3 vK; uniform float uWr, uTl, uWet; uniform vec3 uSocket; vec3 gW;',
    uni, color: SKIN, rough: 'roughnessFactor = skinRough;',
    normal: '{ vec3 rn = normalize(vRn), g = gW - rn * dot(gW, rn), dl = vAx * g.x + vAy * g.y + vAz * g.z; normal = normalize(normal + (dl - normal * dot(normal, dl))); }',
  });
  const ivory = patch(std({roughness: 0.36}), 'an-ivory', {...TRI, uni: uS, color: 'float iv = vn3(vR * vec3(9.0, 60.0, 60.0)) * .6 + vn3(vR * 14.0) * .4; diffuseColor.rgb *= .84 + .24 * iv;'});
  const fat = patch(std({roughness: 0.45}), 'an-fat', {...TRI, uni: uS, color: 'float ft = vn3(vR * 11.0); diffuseColor.rgb *= .86 + .26 * smoothstep(.2, .8, ft);', normal: '{ vec3 g = vec3(vn3(vR * 13.0 + 1.0), vn3(vR * 13.0 + 7.0), vn3(vR * 13.0 + 13.0)) - 0.5; normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * 0.5); }'});
  // 鼻革、眼周與唇緣的細孔固定在靜止座標上。凹處較暗，鼻脊接到小片柔光。
  const dermis = patch(std({roughness: .59, envMapIntensity: .36}), 'an-dermis', {
    ...TRI, uni: uS,
    color: `vec3 poreP = vR * 265.;
      float grain = vn3(poreP) - .5;
      float detail = 1.-smoothstep(.55,1.85,length(fwidth(poreP)));
      diffuseColor.rgb *= 1. + .4*grain*detail + .18*(vn3(vR*63.)-.5);`,
    rough: 'roughnessFactor = .61 + .19*grain*detail;',
    normal: `vec3 pits = vec3(grain, vn3(poreP+4.)-.5, vn3(poreP+7.)-.5);
      normal = normalize(normal + .31*detail*(vAx*pits.x+vAy*pits.y+vAz*pits.z));`,
  });
  // 嘴張開時兩側頰黏膜分別從內面與外面看到。
  D.flesh.side = THREE.DoubleSide;
  return {skin, dermis, eye: D.eye, bone: D.bone, muscle: D.muscle, organ: D.organ, tooth: D.tooth, horn: D.horn, flesh: D.flesh, ivory, fat};
}

/** 一根一根的毛：每根是一條細細的帶子，永遠側面對著鏡頭。morph：變身用的，帶兩隻動物的位置，不跟骨架 */
export function furMaterial({morph = false, fluff = 1} = {}) {
  const m = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, envMapIntensity: 0.8});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {uT: U.uT, uPx: U.uPx, uMorph: U.uMorph, uWet: U.uWet});
    sh.vertexShader = `#define WIDE .075
      attribute vec3 iP; attribute vec4 iN, iD, iC; ${morph ? 'attribute vec3 jP; attribute vec4 jN, jD, jC; uniform float uMorph;' : ''}
      uniform float uT, uPx, uWet, opacity; varying vec3 vFc; varying float vFt, vFx, vFr;
      ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        ${morph
          ? 'vec3 rP = mix(iP, jP, uMorph), rN = normalize(mix(iN.xyz, jN.xyz, uMorph)), rD = mix(iD.xyz, jD.xyz, uMorph); vec4 rC = mix(iC, jC, uMorph);'
          : 'vec3 rP = iP, rN = iN.xyz, rD = iD.xyz; vec4 rC = iC;'}
        float ft = position.y, r1 = iN.w * .5 + .5, r2 = iD.w * .5 + .5;
        float fl = rC.w * rC.w * 1.7 * ${fluff.toFixed(2)} * (.62 + .68 * r1) * clamp((opacity - .90) * 10.0, 0.0, 1.0) * (1.0 - .35 * uWet); // 毛長；身體變透明時收起來
        float up = mix(.47, .19, uWet) + .24 * (r2 - .5), ly = 1.0 - up * .55;
        vec3 sway = vec3(sin(uT * 1.7 + rP.x * 2.3 + rP.y * 3.1), 0.0, cos(uT * 1.3 + rP.x * 2.9 + rP.z * 2.0)) * .023;
        vec3 fT = rN * up * (1.0 - .45 * ft) + (rD * ly + sway) * (.55 + .9 * ft); // 越往毛尖越順著身體倒
        vec3 bend = (cross(rD,rN)*(.16*(r2-.5)) + rN*(.14*(r1-.5))) * (ft*ft);
        vec3 fP = rP + bend*fl + (rN * up * (ft - .225 * ft * ft) + (rD * ly + sway * ft) * (.55 * ft + .45 * ft * ft)) * fl;
        vec3 objectNormal = normalize(rN + rD * (.28 * ft - .10) + (vec3(r1, r2, fract(r1 * 7.3 + r2)) - .5) * .14);
        vFc = pow(max(rC.rgb, 0.0), vec3(2.05)); vFt = ft; vFx = position.x; vFr = r2;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = fP;')
      .replace('#include <skinning_vertex>', `
        #ifdef USE_SKINNING
          transformed = (skinMatrix * vec4(transformed, 1.0)).xyz; fT = mat3(skinMatrix) * fT;
        #endif`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        { vec3 tv = mat3(modelViewMatrix) * fT, sd = cross(tv, mvPosition.xyz); float sl = length(sd), sc = length(modelViewMatrix[0].xyz);
          float half1 = max(min(position.z, fl * WIDE) * sc * step(1e-4, fl), .48 * uPx * -mvPosition.z * (1.0 - .5 * ft) * step(1e-4, fl));
          if (position.z < .004 && fl < .25 && position.z * sc < .5 * uPx * -mvPosition.z) half1 = 0.0; // 大象稀稀的毛：遠看細到看不見，不要變粗
          mvPosition.xyz += sd / max(sl, 1e-6) * sign(position.x) * half1 * abs(position.x); }
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = '#define ROOT .69\nvarying vec3 vFc; varying float vFt, vFx, vFr; uniform float uWet;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        // 一條帶子分成五根毛：每根自己的長短、深淺，越往上越尖；遠到分不出來就不分
        float hx = (vFx * .5 + .5) * 5.0, hi = clamp(floor(hx), 0.0, 4.0), hr = fract(sin((hi + 1.0) * 12.9 + floor(vFr*254.+.5)*.308) * 437.5), fw = fwidth(hx), far = smoothstep(.86, 1.8, fw);
        float hl = .58 + .42 * hr, wd = .463 * sqrt(max(0.0, 1.0 - pow(vFt / hl, 2.4)));
        if (mix(abs(hx - hi - .5) - wd, vFt - (.68+.31*vFr), far) > 0.0) discard;
        diffuseColor.rgb *= vFc * mix(ROOT, 1.08, smoothstep(0.0, .62, vFt)) * (.84 + .32 * vFr) * mix(.78 + .44 * hr, 1.0, far) * (1.0 - .42 * uWet);
        diffuseColor.a = 1.0;`)
      .replace('#include <opaque_fragment>', `{
        float rim = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight += rim * (.055*vFc + vec3(.004,.005,.007)) * (1.-.8*uWet);
      }
      #include <opaque_fragment>`)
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
  const w = sk.sparse && !T ? 0.0035 * wide : Math.sqrt(sum / n) * 0.40 * wide, tv = [], idx = [];
  // 樣板：4 層、越往毛尖越細。x 左右、y 沿著毛、z 半寬
  for (const [y, h] of [[0, 0.8], [0.34, 1], [0.7, 0.78], [1, 0.21]]) tv.push(-1, y, w * h, 1, y, w * h);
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
    let dx = f(q.d, 0, 4) / 127 + cx * 0.43 + (r2 - 0.5) * 0.16, dy = f(q.d, 1, 4) / 127 + cy * 0.43 + (r1 - 0.5) * 0.16, dz = f(q.d, 2, 4) / 127 + cz * 0.43 + (r1 * 0.5 + r2 * 0.5 - 0.5) * 0.2;
    const e = (dx * nx + dy * ny + dz * nz) / 127; dx -= e * nx / 127; dy -= e * ny / 127; dz -= e * nz / 127; l = 126 / (Math.hypot(dx, dy, dz) || 1);
    o.D[i * 4] = dx * l; o.D[i * 4 + 1] = dy * l; o.D[i * 4 + 2] = dz * l; o.D[i * 4 + 3] = r2 * 254 - 127;
    const tone = 0.85 + 0.18 * vn(x * 2.1, y * 2.1, z * 2.1) + .12 * vn(x * 17, y * 17, z * 17); for (let k = 0; k < 3; k++) o.C[i * 4 + k] = Math.min(255, f(q.c, k, 4) * tone);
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
