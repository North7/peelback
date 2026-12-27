// 企鵝住的地方：腳下一整片地（海冰、碎石灘、雪地、沙灘、沙丘），一直到海和天空。
// 一片地面＋一個天空球，都用著色器即時算；換種類時兩邊的顏色和形狀慢慢混過去。剝開、下水、比身高時整片淡掉。
import * as THREE from 'three';

const col = (c) => new THREE.Color(c);
/** 顏色是白天的；晚上在著色器裡壓暗、偏藍 */
const LANDS = {
  // top／hor 天空的上面和地平線；a／b 地面兩種顏色；seaN／seaF 近海、遠海；shore 海離多遠（999＝看不到海）；
  // peb 碎石、grain 顆粒、rip 風吹的紋路；far 遠處山或冰山的顏色，hill 多高，block 平頂冰山的感覺；cloud 雲多少；wood 遠處是一排樹（恐龍頁用，沒寫＝0）；leaf 地上落葉和泥土的斑
  ice: {top: '#5b9bd3', hor: '#d9e8f2', a: '#eef4f8', b: '#cfdfec', seaN: '#5d8ea6', seaF: '#3f6f8c', shore: 999, peb: 0, grain: 0.05, rip: 1, far: '#c3d7e6', hill: 0.05, block: 1, cloud: 0.5},
  gravel: {top: '#6f9dc4', hor: '#dbe4e8', a: '#94938d', b: '#6f726f', seaN: '#7da5a8', seaF: '#46707f', shore: 21, peb: 1, grain: 0.12, rip: 0, far: '#8d9c92', hill: 0.085, block: 0, cloud: 0.8},
  snow: {top: '#5f9ed2', hor: '#dbe9f2', a: '#f1f5f8', b: '#d3e0ea', seaN: '#5f93a8', seaF: '#376784', shore: 24, peb: 0.12, grain: 0.05, rip: 0.8, far: '#c9dae7', hill: 0.06, block: 1, cloud: 0.55},
  sand: {top: '#4f97d6', hor: '#d6e6ef', a: '#efe6d6', b: '#dccfb8', seaN: '#5fb7bb', seaF: '#23708c', shore: 17, peb: 0, grain: 0.16, rip: 0.25, far: '#93a6b0', hill: 0.03, block: 0, cloud: 0.35},
  dune: {top: '#6a9fcd', hor: '#e3e6e4', a: '#ecdfc0', b: '#d3c198', seaN: '#6fb2b0', seaF: '#2f7388', shore: 20, peb: 0, grain: 0.16, rip: 0.6, far: '#92a18f', hill: 0.05, block: 0, cloud: 0.55},
};
const COLS = ['top', 'hor', 'a', 'b', 'seaN', 'seaF', 'far'], NUMS = ['shore', 'peb', 'grain', 'rip', 'hill', 'block', 'cloud', 'wood', 'leaf'];
export const SEA = new THREE.Vector2(-0.45, 0.893); // 海在企鵝後面偏一邊（一開始的鏡頭看過去剛好在背後）

// 亂數先算好放在兩張 256×256 的小圖裡，著色器只要查表：地面一個點要用到兩百多個亂數，每格現算會吃掉一半以上的時間。
// tN：這一格和右、下、右下四個角的亂數（一次就查到四個）；tC：這一格的小石頭偏多少（xy）、是哪一顆（z）
function noiseTex() {
  const N = 256, fr = (x) => x - Math.floor(x), n = new Uint8Array(N * N * 4), c = new Uint8Array(N * N * 4);
  const h = (x, y) => {
    let a = fr((x & 255) * 0.1031 + 0.137), b = fr((y & 255) * 0.103 + 0.137);
    const d = a * (b + 33.33) + b * (a + 33.33);
    (a += d), (b += d);
    return fr((a + b) * a * 7.13 + b);
  };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, r = Math.round(h(x, y) * 255) / 255;
      [h(x, y), h(x + 1, y), h(x, y + 1), h(x + 1, y + 1)].forEach((v, i) => (n[k + i] = Math.round(v * 255)));
      [Math.sin(r * 41) * 0.5 + 0.5, Math.cos(r * 57) * 0.5 + 0.5, r, 1].forEach((v, i) => (c[k + i] = Math.round(v * 255)));
    }
  return [n, c].map((d) => {
    const t = new THREE.DataTexture(d, N, N); // 預設就是不內插、不做縮圖，拿到的是原來的數字
    t.needsUpdate = true;
    return t;
  });
}
const NOISE = `
  uniform sampler2D tN, tC;
  float h21(vec2 p){ return texelFetch(tN, ivec2(p) & 255, 0).r; }
  float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 h = texelFetch(tN, ivec2(i) & 255, 0); vec2 m = mix(h.xz, h.yw, f.x); return mix(m.x, m.y, f.y); }
  float fbm(vec2 p){ return 0.5 * vn(p) + 0.27 * vn(p * 2.03 + 7.1) + 0.15 * vn(p * 4.1 + 3.7) + 0.08 * vn(p * 8.3 + 1.9); }
`;
const HEAD = `uniform vec3 top, hor, a, b, seaN, seaF, far; uniform float shore, peb, grain, rip, hill, block, cloud, wood, leaf, uK, uN, uT, uZoom, uDip, uWalk; uniform vec2 uSea; uniform vec3 uSun, uNc;
  vec3 night(vec3 c){ return mix(c, c * uNc, uN); }
`;

/** extra：別的頁面自己加的地方（恐龍）；first：一開始在哪裡 */
export function makeEnv(extra, first = 'ice', moonlit = [0.040, 0.062, 0.115]) {
  const LAND = {...LANDS, ...extra};
  const u = {uNc: {value: new THREE.Vector3(...moonlit)}, uK: {value: 0}, uN: {value: 0}, uT: {value: 0}, uZoom: {value: 1}, uDip: {value: 0}, uWalk: {value: 0}, uSea: {value: SEA}, uSun: {value: new THREE.Vector3(0.6, 0.6, 0.3)}};
  for (const k of COLS) u[k] = {value: col(LAND[first][k])};
  for (const k of NUMS) u[k] = {value: LAND[first][k] ?? 0};
  const [tN, tC] = noiseTex();
  Object.assign(u, {tN: {value: tN}, tC: {value: tC}});
  const opt = {uniforms: u, transparent: true, depthWrite: false};

  const groundM = new THREE.ShaderMaterial({
    ...opt, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; ${HEAD} ${NOISE}
      // 小石頭：每一格一顆，回傳（高度、哪一顆）
      vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 9.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec3 t = texelFetch(tC, ivec2(i + g) & 255, 0).xyz; float r = t.z; vec2 o = g + 0.5 + 0.36 * (t.xy * 2.0 - 1.0) - f; o *= 1.0 + 0.35 * vec2(r - 0.5, 0.5 - r); float q = dot(o, o); if (q < d) { d = q; id = r; } } return vec2(1.0 - smoothstep(0.0, 0.42, d), id); }
      float height(vec2 p, float fine){
        float w = rip > 0.08 ? vn(vec2(p.x * 0.9 + p.y * 0.35, p.y * 3.2 - p.x * 0.9) + 1.6 * vn(p * 0.45)) : 0.0; // 風吹出來的長條
        float h = 0.0;
        if (rip > 0.0) h += rip * (0.55 * w + 0.25 * fbm(p * 1.3));
        if (rip < 1.0) h += (1.0 - rip) * 0.45 * fbm(p * 0.9);
        if (fine > 0.0) h += fine * (0.10 * vn(p * 9.0) + 0.05 * vn(p * 23.0)); // 遠的地方看不到細紋，不用算
        return h;
      }
      void main(){
        vec2 p = (vW.xz + vec2(uWalk, 0.0)) / uZoom; // 走路時地面往後退；海岸的遠近不變
        float dc = distance(vW.xz, cameraPosition.xz), px = max(fwidth(p.x), fwidth(p.y));
        float fine = 1.0 - smoothstep(0.01, 0.06, px);
        float e = 0.035 + px, h0 = height(p, fine), hx = height(p + vec2(e, 0.0), fine), hz = height(p + vec2(0.0, e), fine);
        float slope = dot(vec2(h0 - hx, h0 - hz) / e, normalize(uSun.xz));
        float big = fbm(p * 0.22 + 3.0);
        vec3 c = mix(a, b, smoothstep(0.25, 0.75, big * 0.75 + 0.3 * (1.0 - h0)));
        // 冰雪的暗處帶藍，沙的暗處帶暖
        c *= 1.0 + clamp(slope, -1.0, 1.0) * mix(0.10, 0.13, rip) * (1.0 - peb);
        c = mix(c, c * vec3(0.86, 0.95, 1.03), rip * block * smoothstep(0.1, -0.5, slope));
        // 顆粒：遠了就看不到
        float g1 = px < 0.018 ? vn(p * 55.0) - 0.5 : 0.0, g2 = px < 0.008 ? vn(p * 130.0 + 9.0) - 0.5 : 0.0;
        c *= 1.0 + grain * 2.0 * (g1 * (1.0 - smoothstep(0.004, 0.018, px)) + g2 * (1.0 - smoothstep(0.002, 0.008, px)));
        if (leaf > 0.01) { // 落葉、枯枝和濕泥：近看一片一片，遠看是深淺的斑
          float md = smoothstep(0.42, 0.66, fbm(p * 0.55 + 11.0));
          float nk = 1.0 - smoothstep(0.02, 0.11, px);
          vec2 lf = nk > 0.0 ? cells(p * 7.0 + 3.0 * vn(p * 1.3)) : vec2(0.0), l2 = vec2(0.0);
          float mk = smoothstep(0.45, 0.8, fbm(p * 1.1 + 21.0));
          if (mk > 0.0) l2 = cells(p * 15.0 + 9.0);
          vec3 dead = mix(vec3(0.20, 0.125, 0.065), vec3(0.42, 0.29, 0.15), fract(lf.y * 7.0)), moss = mix(vec3(0.13, 0.16, 0.06), vec3(0.24, 0.27, 0.10), fract(l2.y * 5.0));
          c = mix(c, c * vec3(0.62, 0.58, 0.55), md * leaf * 0.75);
          c = mix(c, dead * (0.5 + 0.7 * lf.x), smoothstep(0.12, 0.5, lf.x) * step(0.52, lf.y) * nk * leaf * 0.85);
          c = mix(c, moss * (0.6 + 0.6 * l2.x), mk * smoothstep(0.02, 0.5, l2.x) * leaf * mix(0.45, 0.85, nk));
        }
        if (peb > 0.01 && px < 0.14) {
          float nearK = 1.0 - smoothstep(0.03, 0.14, px);
          float cover = peb > 0.5 ? 1.0 : smoothstep(0.55, 0.66, fbm(p * 0.8 + 2.2 * fbm(p * 1.7) + 5.0)) * peb * 5.0;
          if (cover > 0.0) {
          vec2 s1 = cells(p * 5.5), s2 = cells(p * 13.0 + 4.0);
          float k1 = step(0.45, s1.y) * smoothstep(0.05, 0.3, s1.x), k2 = smoothstep(0.02, 0.35, s2.x);
          vec3 stone = mix(vec3(0.115, 0.125, 0.135), vec3(0.36, 0.345, 0.315), fract(s2.y * 7.0)) * (0.55 + 0.6 * s2.x);
          stone = mix(stone, mix(vec3(0.10, 0.11, 0.12), vec3(0.40, 0.385, 0.36), fract(s1.y * 9.0)) * (0.55 + 0.65 * s1.x), k1);
          c = mix(c, mix(c * 0.55, stone, max(k1, k2)), nearK * clamp(cover, 0.0, 1.0) * 0.9);
          }
        }
        // 海：岸邊濕濕的一圈、白色的浪、遠處越來越深
        float s = dot(vW.xz / uZoom, uSea) - shore / uZoom + 2.6 * (fbm(vec2(dot(p, vec2(uSea.y, -uSea.x)) * 0.16, 2.0)) - 0.5) * 2.0 / uZoom;
        float wash = 0.45 * sin(uT * 0.55) + 0.25 * sin(uT * 0.31 + 1.0), z = s * uZoom;
        c *= 1.0 - 0.34 * smoothstep(-2.6, -0.3, z + wash) * (1.0 - 0.6 * block);
        if (z > -1.5) {
          vec2 wv = vec2(dot(p, vec2(uSea.y, -uSea.x)) * 0.5, s * 2.2) * uZoom;
          float wn = vn(wv * 0.8 + vec2(uT * 0.25, -uT * 0.6)) * 0.6 + vn(wv * 2.1 - vec2(uT * 0.3, uT * 0.8)) * 0.4;
          float calm = 1.0 - smoothstep(20.0, 110.0, dc);
          vec3 w = mix(seaN, seaF, smoothstep(0.0, 26.0, z)) * (0.82 + 0.36 * mix(0.5, wn, 0.35 + 0.65 * calm));
          w = mix(w, hor, 0.16 + 0.22 * smoothstep(0.62, 0.9, wn) * calm);
          float line = fbm(vec2(wv.x * 0.7, uT * 0.12)) * 2.4;
          float foam = smoothstep(0.75, 0.15, abs(z + wash - 0.35 - line * 0.25)) + 0.75 * smoothstep(0.55, 0.1, abs(z + wash * 1.6 - 3.0 - line)) + 0.5 * smoothstep(0.6, 0.1, abs(z + wash * 2.0 - 7.5 - line * 1.8));
          foam *= 0.35 + 0.9 * vn(wv * 3.3 + uT * 0.15);
          w = mix(w, vec3(0.93, 0.96, 0.97), clamp(foam, 0.0, 0.92));
          c = mix(c, w, smoothstep(-0.25, 0.25, z + wash));
        }
        float haze = max((1.0 - exp(-dc * 0.0045)) * 0.9, smoothstep(168.0, 179.5, dc) * 0.55);
        c = mix(c, hor, clamp(haze, 0.0, 1.0));
        gl_FragColor = vec4(night(c), uK);
      }`,
  });
  Object.assign(groundM, {tN, tC}); // 離開這一頁時跟著材質一起放掉
  const ground = new THREE.Mesh(new THREE.CircleGeometry(180, 72), groundM);
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -4;

  const skyM = new THREE.ShaderMaterial({
    ...opt, side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; ${HEAD} ${NOISE}
      void main(){
        vec3 d = normalize(vD);
        float el = d.y + uDip, az = atan(d.z, d.x), edge = fwidth(el) * 1.2;
        if (uK > 0.999 && el < -0.02) { gl_FragColor = vec4(night(hor), uK); return; } // 地平線以下一定被地面蓋住
        vec3 c = mix(hor, top, 1.0 - exp(-max(el, 0.0) * 3.4));
        float sun = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0, 0.9, 0.72) * (0.10 * pow(sun, 8.0) + 0.35 * pow(sun, 180.0)) * (1.0 - uN);
        // 雲：薄薄的、拉長的
        vec2 q = d.xz / (max(el, 0.0) + 0.16);
        float cl = el > 0.0 ? fbm(vec2(q.x * 0.55 + uT * 0.004, q.y * 1.15) + 1.3 * vn(q * 0.4)) : 0.0;
        c = mix(c, vec3(0.95, 0.97, 0.98), smoothstep(0.62 - 0.28 * cloud, 0.86, cl) * 0.72 * smoothstep(0.0, 0.10, el));
        // 遠山／冰山：海的那一邊低一點（最高不到 0.13，上面的天空不用算）
        float m = 0.0;
        if (el < 0.14 + edge) {
        float seaside = shore > 900.0 ? 0.0 : smoothstep(-0.25, 0.35, dot(normalize(d.xz), uSea));
        vec2 ring = vec2(cos(az), sin(az));
        float soft = 0.35 + 0.65 * fbm(ring * 3.1 + 5.0) + 0.16 * vn(ring * 21.0);
        float n1 = vn(ring * 6.5 + 2.0), flatTop = smoothstep(0.50, 0.54, n1) * (0.55 + 0.35 * vn(ring * 2.3)) + 0.05 * vn(ring * 60.0);
        float hh = hill * mix(soft, max(flatTop, 0.35 * soft), block) * (1.0 - seaside * mix(0.86, 0.35, block));
        if (wood > 0.01) { // 一排樹：高高低低、圓的和尖的
          float t1 = vn(ring * 46.0 + 3.0), t2 = vn(ring * 120.0 + 8.0), t3 = vn(ring * 330.0), sp = az * 95.0, cone = (1.0 - abs(fract(sp) - 0.5) * 2.0) * step(0.62, h21(vec2(floor(sp), 3.0))) * (0.6 + 0.6 * h21(vec2(floor(sp), 9.0)));
          hh = max(hh, wood * (0.034 + 0.020 * t1 + 0.012 * t2 + 0.005 * t3 + 0.034 * pow(cone, 1.4)) * (1.0 - 0.45 * seaside));
        }
        m = smoothstep(hh + edge, hh - edge, el) * step(0.0008, hh);
        float shade = 0.86 + 0.24 * vn(vec2(az * 26.0, el * 120.0)) - 0.12 * (1.0 - smoothstep(0.0, max(hh, 0.001), el));
        shade *= mix(1.0, 0.72 + 0.55 * vn(vec2(az * 160.0, el * 260.0)), wood);
        c = mix(c, mix(far * shade, hor, 0.28 + 0.14 * (1.0 - smoothstep(0.0, 0.03, el))), m);
        }
        c = mix(c, hor, (1.0 - smoothstep(-0.004, 0.004, el)) * (1.0 - m * 0.6));
        c = night(c);
        // 星星
        if (uN > 0.01 && el > 0.02) { vec2 g = vec2(az * 60.0, el * 95.0), id = floor(g); float r = h21(id); vec2 o = fract(g) - 0.5 - 0.3 * vec2(sin(r * 60.0), cos(r * 91.0)); c += uN * step(0.93, r) * smoothstep(0.12, 0.0, length(o)) * (0.25 + 0.55 * fract(r * 37.0)) * (1.0 - m) * smoothstep(0.02, 0.2, el); }
        gl_FragColor = vec4(c, uK);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(188, 48, 32), skyM);
  sky.renderOrder = -5;
  for (const o of [ground, sky]) (o.frustumCulled = false), (o.userData.noAO = true), (o.raycast = () => {});
  const root = new THREE.Group();
  root.add(sky, ground);

  // 照這個地方的天空和地面反射的光：雪地會把光往上打，肚子下面才會亮
  const maps = {};
  const lightMap = (renderer, id) => (maps[id] ||= (() => {
    const L = LAND[id], s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    const m = new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {t: {value: col(L.top)}, h: {value: col(L.hor)}, g: {value: col(L.a)}}, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 t, h, g; varying vec3 v; void main(){ vec3 d = normalize(v); vec3 c = d.y > 0.0 ? mix(h * 1.1, mix(t, h, 0.45), smoothstep(0.0, 0.7, d.y)) : g * mix(0.95, 0.55, smoothstep(0.0, 0.9, -d.y));
        c += vec3(1.0, 0.94, 0.84) * 9.0 * smoothstep(0.955, 0.985, dot(d, normalize(vec3(0.66, 0.66, 0.33)))); gl_FragColor = vec4(c, 1.0); }`});
    s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 20), m));
    const t = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return t;
  })());
  const from = {}, to = {};
  const read = (o) => {
    for (const k of COLS) o[k] = u[k].value.clone();
    for (const k of NUMS) o[k] = u[k].value;
    o.zoom = u.uZoom.base ?? 1;
  };
  read(from);
  read(to);
  return {
    root, u, lightMap,
    /** 要換到哪一種地方；zoom：這一種企鵝站著看，地面的東西大幾倍（矮的企鵝看沙子比較大） */
    set(id, zoom) {
      read(from);
      for (const k of COLS) to[k] = col(LAND[id][k]);
      for (const k of NUMS) to[k] = LAND[id][k] ?? 0;
      to.zoom = zoom;
    },
    /** e：換了幾成 */
    mix(e) {
      for (const k of COLS) u[k].value.lerpColors(from[k], to[k], e);
      for (const k of NUMS) u[k].value = from[k] + (to[k] - from[k]) * e;
      // 海的遠近不能從 999 直線走（會最後一刻才出現），照倒數走
      u.shore.value = 1 / (1 / from.shore + (1 / to.shore - 1 / from.shore) * e);
      u.uZoom.base = from.zoom * (to.zoom / from.zoom) ** e;
    },
    update({k, night, t, camera, dolly, sun, walk}) {
      u.uWalk.value = walk;
      u.uK.value = k;
      u.uN.value = night;
      u.uT.value = t;
      u.uZoom.value = u.uZoom.base * dolly;
      u.uSun.value.copy(sun);
      root.visible = k > 0.004;
      sky.position.copy(camera.position);
      u.uDip.value = Math.max(0, camera.position.y) / 180; // 地面只畫到 180：山腳跟著往下接到地面的邊
    },
  };
}
