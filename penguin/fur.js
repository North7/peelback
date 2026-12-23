// 絨毛：同一塊網格疊好幾層（一層一個 instance），每一層往外推一點、只留下毛的位置，越外層越稀。
// 網格要有 aLen（那裡的毛多長，公尺）和 aRest（沒彎之前的位置，毛才不會在身上滑動）。
import * as THREE from 'three';

const GLSL = `
  vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    #define N(a) h3(i + a).x
    return mix(mix(mix(N(vec3(0,0,0)), N(vec3(1,0,0)), f.x), mix(N(vec3(0,1,0)), N(vec3(1,1,0)), f.x), f.y), mix(mix(N(vec3(0,0,1)), N(vec3(1,0,1)), f.x), mix(N(vec3(0,1,1)), N(vec3(1,1,1)), f.x), f.y), f.z); }
`;

/** crown 這個高度以上是頭：毛從嘴巴往後長，不是往下；back 整隻的毛都順著身體往後長（恐龍）；n 層數；dens 一公尺幾根；lay 往下倒多少（1＝貼著身體）；long 毛順著往下拉長幾倍；root／tip 毛根、毛尖的明暗 */
export function furry(m, {n, dens, lay = 0.5, long = 1, root = 0.56, tip = 1.06, curl = 2.6, crown = 0, back = false}) {
  const was = m.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '', f = (v) => v.toFixed(4);
  const uN = {value: n};
  m.alphaToCoverage = true;
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    sh.uniforms.uN = uN;
    sh.vertexShader = 'uniform float uN; attribute float aLen; attribute vec3 aRest; varying float vT, vFL; varying vec3 vR;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vT = (float(gl_InstanceID) + 1.0) / uN;
      vR = aRest;
      vFL = aLen;
      vec3 lay = ${crown ? `mix(vec3(-0.25, -1.0, 0.0), vec3(-1.0, -0.3, 0.0), smoothstep(${f(crown - 0.08)}, ${f(crown + 0.05)}, aRest.y))` : back ? 'vec3(-1.0, -0.22, 0.0)' : 'vec3(-0.25, -1.0, 0.0)'}; lay -= normal * dot(lay, normal);
      vec3 transformed = position + (normal * vT * ${f(1 - lay * 0.45)} + lay * vT * vT * ${f(lay)}) * aLen;`);
    sh.fragmentShader = 'varying float vT, vFL; varying vec3 vR;\n' + GLSL + sh.fragmentShader.replace('#include <alphatest_fragment>', `
      {
        if (vFL < 0.0002) discard;
        // 一小撮一小撮靠在一起：越往毛尖，越往那一撮的中間收
        ${crown
          ? `float hd = smoothstep(${f(crown - 0.08)}, ${f(crown + 0.05)}, vR.y); vec3 R = vec3(vR.x, vR.y - ${f(crown)}, vR.z) * mix(vec3(1.0, ${f(1 / long)}, 1.0), vec3(${f(1 / long)}, 1.0, 1.0), hd) + 1.0;`
          : back ? `vec3 R = vR * vec3(${f(1 / long)}, 1.0, 1.0);` : `vec3 R = vR * vec3(1.0, ${f(1 / long)}, 1.0);`}
        float tuft = n3(R * ${f(dens * 0.26)}), big = n3(R * ${f(dens * 0.076)} + 7.0), k = ${f(dens * 0.34)};
        vec3 q = R * ${f(dens)} + (vec3(n3(R * k + 3.0), n3(R * k + 19.0), n3(R * k + 41.0)) - 0.5) * ${f(curl)} * vT;
        vec3 rn = h3(floor(q));
        float d = length(fract(q) - 0.5 - (rn - 0.5) * 0.3), tall = (0.45 + 0.55 * rn.y) * (0.62 + 0.55 * tuft);
        float hair = smoothstep(0.0, 0.16, tall * (1.25 - d * 1.1) - vT);
        float mean = 1.0 - smoothstep(0.25, 0.95, vT * (1.25 - 0.45 * tuft)); // 離得遠看不到一根一根：用平均的疏密
        float far = smoothstep(0.55, 1.5, max(length(dFdx(q)), length(dFdy(q))));
        float a = mix(hair, mean, far);
        ${back ? 'float few = smoothstep(0.0, 0.055, vFL); a *= mix(step(rn.x, few), few, far); // 毛短的地方也變稀，邊界才不會是一條線' : ''}
        if (a < 0.06) discard;
        diffuseColor.a = a;
        diffuseColor.rgb *= mix(${f(root)}, ${f(tip)}, vT) * (0.90 + 0.20 * big) * mix(0.92 + 0.16 * rn.z, 1.0, far);
      }`);
  };
  m.customProgramCacheKey = () => key + 'fur' + [n, dens, lay, long, root, tip, curl, crown, back];
  m.userData.setLayers = (im, k) => (im.count = uN.value = k); // 離得遠的時候少畫幾層，毛還是一樣長
  return m;
}

/** 幫一塊網格穿上毛；網格本身的形狀怎麼變，毛都跟著 */
export function coat(geo, mat, n) {
  const im = new THREE.InstancedMesh(geo, mat, n), I = new THREE.Matrix4();
  for (let i = 0; i < n; i++) im.setMatrixAt(i, I);
  im.receiveShadow = true;
  Object.defineProperty(im, 'castShadow', {get: () => false, set() {}}); // 影子由底下的身體投，毛不用一層一層再畫
  im.raycast = () => {}; // 點的時候點底下的皮膚就好
  im.userData.noAO = true;
  im.frustumCulled = false;
  im.renderOrder = 1;
  return im;
}
