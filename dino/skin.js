// 恐龍的表面：鱗片和皺褶的貼圖（網頁打開時算出來）、皮膚、眼睛、羽毛、角、骨頭、肌肉的材質。
import * as THREE from 'three';
import {furry} from '../penguin/fur.js';

const N = 512;
/** 可以拼接的鱗片／皺褶：紅綠＝凹凸的方向、藍＝高低、透明度＝每一片深淺不同 */
function cells(n, kind, seed) {
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const P = Array.from({length: n * n}, () => [rnd(), rnd(), rnd()]), H = new Float32Array(N * N), I = new Uint8Array(N * N);
  const G = 8, wn = Array.from({length: G * G * 2}, rnd), wob = (x, y, o) => { // 可以拼接的大塊起伏，讓鱗片不要排得太整齊
    const u = x * G, v = y * G, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), at = (a, b) => wn[(((b % G) + G) % G) * G + (((a % G) + G) % G) + o * G * G];
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t - 0.5;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x / N, Y = y / N, u = (X + wob(X, Y, 0) * 0.06) * n, v = (Y + wob(X, Y, 1) * 0.06) * n, i = Math.floor(u), j = Math.floor(v);
    let a = 9, b = 9, id = 0;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const c = P[(((j + q) % n + n) % n) * n + (((i + p) % n + n) % n)], w = kind === 'scale' ? 0.62 + 0.55 * c[2] : 1, d = Math.hypot(i + p + 0.12 + 0.76 * c[0] - u, j + q + 0.12 + 0.76 * c[1] - v) / w;
      if (d < a) (b = a), (a = d), (id = c[2]); else if (d < b) b = d;
    }
    const e = b - a, s = Math.min(1, Math.max(0, e / 0.34));
    // 鱗片：圓圓鼓鼓的一顆，中間淺淺的溝；皺褶：一塊一塊像大象皮，溝又細又深
    H[y * N + x] = kind === 'scale' ? Math.pow(s * s * (3 - 2 * s), 0.7) * (1 - 0.28 * a * a) * (0.80 + 0.20 * id) : 1 - Math.exp(-e * 9) * 0 - Math.pow(1 - Math.min(1, e / 0.22), 2) * 0.9 - 0.22 * a;
    I[y * N + x] = id * 255;
  }
  const D = new Uint8Array(N * N * 4), h = (x, y) => H[((y + N) % N) * N + ((x + N) % N)], k = kind === 'scale' ? 3.2 : 3.6;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    D[o] = Math.min(255, Math.max(0, 128 + (h(x - 1, y) - h(x + 1, y)) * k * 127)); D[o + 1] = Math.min(255, Math.max(0, 128 + (h(x, y - 1) - h(x, y + 1)) * k * 127));
    D[o + 2] = Math.min(255, Math.max(0, h(x, y) * 255)); D[o + 3] = I[y * N + x];
  }
  const t = new THREE.DataTexture(D, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** 全部材質共用的數值（換種類、眨眼時改這裡就好） */
export const U = {
  uScales: {value: null}, uFolds: {value: null},
  uTile: {value: 0.62}, // 鱗片貼圖一張蓋多大
  uMix: {value: 0.2}, // 0 鱗片、1 皺褶
  uBump: {value: 1}, uBig: {value: 0.5}, // 凹凸多明顯、大鱗片占幾成
  uIris: {value: new THREE.Color('#c98a2b')}, uLid: {value: new THREE.Color('#6b523c')}, uBlink: {value: 0}, uGaze: {value: new THREE.Vector2()},
  uSoft: {value: 1}, uFace: {value: new THREE.Vector3(90, 91, 2)}, uBeak: {value: new THREE.Vector3(90, 0, 0)}, // 臉從哪裡到哪裡，鱗片慢慢變小
};
export function textures() {
  U.uScales.value ||= cells(17, 'scale', 11);
  U.uFolds.value ||= cells(9, 'fold', 29);
}

const patch = (m, key, {vert = '', vbegin = '', frag = '', color = '', normal = '', rough = '', uni = {}, end = ''}) => {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = `attribute vec3 aCol; varying vec3 vC; ${vert}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vC = aCol; ${vbegin}`);
    sh.fragmentShader = `varying vec3 vC; ${frag}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= pow(max(vC, vec3(0.0)), vec3(2.05)); ${color}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${normal}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${rough}`)
      .replace('#include <opaque_fragment>', `${end}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dino-' + key;
  return m;
};
const std = (o) => new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.8, ...o});

// 三個方向各貼一次，再照法線混起來：不用攤平貼圖，接縫和拉長都看不到
const TRI = {
  vert: 'varying vec3 vR, vRn, vAx, vAy, vAz;',
  vbegin: `vR = position; vRn = normal;
    #ifdef USE_SKINNING
      mat3 sk3 = normalMatrix * mat3(skinMatrix);
    #else
      mat3 sk3 = normalMatrix;
    #endif
    vAx = sk3[0]; vAy = sk3[1]; vAz = sk3[2];`,
  frag: `varying vec3 vR, vRn, vAx, vAy, vAz; uniform sampler2D uScales, uFolds; uniform float uTile, uMix, uBump, uBig, uSoft; uniform vec3 uFace, uBeak; float beakK;
    vec4 T3(sampler2D t, vec3 p, vec3 w, out vec3 g){
      vec4 x = texture2D(t, p.zy), y = texture2D(t, p.xz), z = texture2D(t, p.xy);
      g = vec3(0.0, x.y - 0.502, x.x - 0.502) * w.x + vec3(y.x - 0.502, 0.0, y.y - 0.502) * w.y + vec3(z.x - 0.502, z.y - 0.502, 0.0) * w.z;
      return x * w.x + y * w.y + z * w.z;
    }
    vec3 gSkin; float hSkin, idSkin;
    float hn(vec3 p){ p = fract(p * 0.1031 + 0.11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hn(i), hn(i + vec3(1,0,0)), f.x), mix(hn(i + vec3(0,1,0)), hn(i + vec3(1,1,0)), f.x), f.y), mix(mix(hn(i + vec3(0,0,1)), hn(i + vec3(1,0,1)), f.x), mix(hn(i + vec3(0,1,1)), hn(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
};
const SKIN = (k) => `{
    vec3 w = pow(abs(normalize(vRn)), vec3(5.0)); w /= w.x + w.y + w.z;
    vec3 g1, g2, g3, p = vR / uTile;
    // 大面積的色斑和鱗片用不同的尺度，近看才會看得到細粒。
    float mottle = vn3(p * 2.4 + vec3(.3, 1.7, 2.4));
    p += .043 * vec3(mottle, vn3(p * 3.4), vn3(p * 2.7 + 9.0));
    float face = smoothstep(uFace.x, uFace.y, vR.x), tiny = smoothstep(0.5, 1.0, face); // 臉上的鱗片細很多
    vec4 a = T3(uScales, p * 1.65, w, g1), b = T3(uScales, p * (face > 0.5 ? uFace.z : 0.73) + 0.37, w, g2), f = T3(uFolds, p * 0.62 + 0.11, w, g3);
    float patchy = smoothstep(0.35, 0.72, vn3(vR * 1.7 + 4.0)) * uBig * (1.0 - smoothstep(0.0, 0.5, face)) + tiny * (.31 + .64 * smoothstep(.23,.72,mottle)), fold = clamp(uMix + (vn3(vR * 1.1 + 9.0) - 0.5) * 0.35 * step(0.02, uMix), 0.0, 1.0) * (1.0 - 0.8 * face);
    vec3 gs = mix(g1, g2 * 1.10, patchy); float hs = mix(a.z, b.z, patchy);
    gSkin = mix(gs, g3 * 1.5 + g1 * 0.30, fold); hSkin = mix(hs, f.z * 0.8 + a.z * 0.2, fold); idSkin = mix(mix(a.w, b.w, patchy), f.w * 0.5 + 0.25, fold);
    beakK = smoothstep(-0.02, 0.03, dot(vR.xy, vec2(cos(uBeak.y), sin(uBeak.y))) - uBeak.x) * step(0.001, uBeak.z); // 角質喙：沒有鱗片，光滑、有直的細紋
    gSkin *= 1.0 - 0.93 * beakK; hSkin = mix(hSkin, 0.78, beakK); idSkin = mix(idSkin, 0.5, beakK);
    float k = ${k.toFixed(2)};
    diffuseColor.rgb *= mix(1.0, (0.52 + 0.62 * hSkin) * (0.86 + 0.28 * idSkin), k);
    float pores = vn3(p * 126.0);
    float speck = vn3(p * 17.0 + 3.5 * mottle);
    float freckle = smoothstep(.62,.88,speck) * smoothstep(.29,.70,mottle);
    diffuseColor.rgb *= 1.0 - .36 * freckle * (1.0-smoothstep(.022,.095,length(fwidth(p))));
    float fine = 1.0 - smoothstep(.004,.022,length(fwidth(p)));
    diffuseColor.rgb *= (.66 + .67 * mottle) * (1.0 + fine * .38 * (pores - .5));
    diffuseColor.rgb *= mix(vec3(.96,.90,.83),vec3(1.05,1.08,1.12),vn3(p * 6.5));
    float stria = vn3(vR * vec3(152.,18.,148.));
    diffuseColor.rgb *= 1.0 + beakK * (.52 * stria - .26);
  }`;
const BUMP = (k) => `{ vec3 g = gSkin - vRn * dot(gSkin, vRn); normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * uBump * ${k.toFixed(2)}); }`;
const uS = {uScales: U.uScales, uFolds: U.uFolds, uTile: U.uTile, uMix: U.uMix, uBump: U.uBump, uBig: U.uBig, uSoft: U.uSoft, uFace: U.uFace, uBeak: U.uBeak};

export function materials() {
  textures();
  const tri = (key, m, col, bump, rough, extra = {}) => patch(m, key, {...TRI, uni: uS, color: SKIN(col), normal: BUMP(bump), rough, ...extra});
  const M = {
    // 皮膚：溝裡比較粗，鱗片頂端有一點點油光
    skin: tri('skin', std({roughness: 0.82}), 1, 1.02, 'roughnessFactor = mix(mix(0.96, 0.52 + 0.21 * idSkin, hSkin), 0.55, beakK);'),
    scute: tri('scute', std({roughness: 0.75}), 0.6, 0.8, 'roughnessFactor = 0.86 - 0.24 * hSkin;'),
    plate: tri('plate', std({roughness: 0.7}), 0.55, 0.65, 'roughnessFactor = 0.84 - 0.22 * hSkin;'),
    horn: patch(std({roughness: 0.42}), 'horn', {...TRI, uni: uS, color: 'float gr = .54 * vn3(vR * 22.0) + .46 * vn3(vR * vec3(94.,81.,163.)); diffuseColor.rgb *= 0.57 + 0.75 * gr;', rough: 'roughnessFactor = 0.36 + 0.26 * gr;'}),
    tooth: patch(std({roughness: 0.39}), 'tooth', {...TRI, color: 'diffuseColor.rgb *= .80 + .32 * vn3(vR * 142.0);'}),
    flesh: patch(std({roughness: 0.34}), 'flesh', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.86 + 0.28 * vn3(vR * 26.0);'}),
    eye: patch(std({roughness: 0.16, envMapIntensity: .32}), 'eye', {
      frag: 'uniform vec3 uIris, uLid; uniform float uBlink; uniform vec2 uGaze; float gLid;',
      uni: {uIris: U.uIris, uLid: U.uLid, uBlink: U.uBlink, uGaze: U.uGaze},
      color: `{
        vec3 l = normalize(vC * 2.0 - 1.0);
        vec2 irisXY = l.xy - uGaze * l.z;
        float r = length(irisXY), a = atan(irisXY.y, irisXY.x);
        float aa = clamp(fwidth(r), .006, .08);
        float grain = sin(a * 13.0 + 2.1 * sin(a * 9.0) + r * 11.0);
        float fibre = sin(a * 74.0 + grain * 3.0 + r * 14.0) * sin(a * 39.0 - r * 7.0);
        float ray = .66 + (.21 * grain + .32 * fibre) * (1.0 - smoothstep(.01, .065, aa));
        vec3 iris = uIris * .62 * ray * (1.0 - .68 * smoothstep(.36, .62, r));
        iris += uIris * vec3(.45,.31,.09) * (1.0 - smoothstep(.31,.44, r + .025 * grain));
        vec3 c = mix(vec3(.002,.0014,.001), iris, smoothstep(.295-aa, .295+aa, r));
        c = mix(c, vec3(.009,.005,.003), smoothstep(.52,.67,r));
        float edge = pow(max(0.0, 1.0 - 1.49 * l.x * l.x), .68);
        float upper = mix(.56,-.12,uBlink)*edge, lower = mix(-.55,-.12,uBlink)*edge;
        float d = min(upper-l.y,l.y-lower);
        gLid = max(smoothstep(.96,1.0,uBlink),1.0-smoothstep(-.025,.005,d));
        c *= .24 + .76 * smoothstep(.04,.46,upper-l.y);
        float fold = abs(l.y-upper+.017*sin(l.x*11.0));
        vec3 lid = uLid * (.29 + .54*smoothstep(0.0,.13,fold)) * (1.0+.09*sin(64.0*fold));
        diffuseColor.rgb = mix(c, lid,gLid);
      }`,
      rough: 'roughnessFactor = mix(.15, .85, gLid);',
      end: `{
        vec3 ray = reflect(-normalize(vViewPosition), normal);
        float glint = dot(ray, normalize(vec3(-.36,.53,.76)));
        outgoingLight += vec3(1.0,.96,.87) * (1.0-gLid) *
          (.25*smoothstep(.981,.999,glint) + .06*smoothstep(.85,.99,glint));
      }`,
    }),
    bone: patch(std({roughness: 0.62}), 'bone', {...TRI, uni: uS, color: 'float bn = vn3(vR * 30.0) * 0.6 + vn3(vR * 75.0) * 0.4; diffuseColor.rgb *= 0.88 + 0.22 * bn;', normal: '{ vec3 g = vec3(vn3(vR * 40.0 + 1.0), vn3(vR * 40.0 + 7.0), vn3(vR * 40.0 + 13.0)) - 0.5; normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * 0.16); }'}),
    muscle: patch(std({roughness: 0.40}), 'muscle', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.84 + 0.32 * vn3(vR * vec3(9.0, 34.0, 34.0));'}),
    organ: patch(std({roughness: 0.32}), 'organ', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.86 + 0.28 * vn3(vR * 20.0);'}),
    feather: patch(std({roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.5}), 'feather', {
      vert: 'attribute vec2 aUv; varying vec2 vU;', vbegin: 'vU = aUv;', frag: 'varying vec2 vU;',
      color: `{ float s = abs(vU.x - 0.5) * 2.0, barb = fract(vU.y * 34.0 + s * 3.2), w = fwidth(vU.y * 34.0);
        diffuseColor.rgb *= mix(0.80 + 0.36 * smoothstep(0.1, 0.5, barb) * smoothstep(1.0, 0.7, barb), 0.98, clamp(w, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.45, diffuseColor.rgb, smoothstep(0.02, 0.09, s));
        float edge = 0.96 - 0.10 * step(0.86, fract(vU.y * 9.0 + (vU.x > 0.5 ? 0.3 : 0.0)));
        diffuseColor.a *= step(s, edge); }`,
    }),
  };
  return M;
}

/** 伶盜龍身上的絨毛：一層一層往外疊，順著身體往後長 */
export function fuzz(n) {
  const m = patch(std({roughness: 1}), 'fuzz', {});
  return furry(m, {n, dens: 112, lay: 0.75, long: 2.45, root: 0.70, tip: 1.14, curl: 1.25, back: true});
}
