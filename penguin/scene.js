// 腳邊的東西（冰塊、石頭、草）和寶寶的家（石頭巢、地洞）。全部用程式做，單位是場景單位（1 公尺＝4）。
import * as THREE from 'three';

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), C = new THREE.Color();

/** 一塊翹起來的冰：有稜有角 */
function floe(x, z, r, h, seed) {
  const rnd = rng(seed * 991 + 7), n = 6, s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd() * 0.6) / n) * 6.283, d = r * (0.75 + rnd() * 0.35);
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d * 0.75);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {depth: h * 0.55, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3});
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: '#d3e9f5', roughness: 0.42}));
  m.position.set(x, -0.02, z);
  m.rotation.set((rnd() - 0.5) * 0.35, rnd() * 6, 0.12 + rnd() * 0.16);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** 石頭：把球捏得不規則 */
function rockGeo(seed, detail = 2, flat = 0.7) {
  const g = detail > 2 ? new THREE.SphereGeometry(1, 40, 26) : new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  const k = [1.7 + seed, 2.3, 1.1 + seed * 0.7];
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i);
    const n = 1 + 0.16 * Math.sin(V.x * k[0] + seed * 3) * Math.cos(V.z * k[1]) + 0.12 * Math.sin(V.y * 3.1 + V.x * k[2] * 2);
    p.setXYZ(i, V.x * n, V.y * n * flat, V.z * n);
  }
  g.computeVertexNormals();
  return g;
}
function stones(list, cols, seed) {
  const m = new THREE.InstancedMesh(rockGeo(1.3, 1), new THREE.MeshStandardMaterial({roughness: 0.95}), list.length), rnd = rng(seed);
  list.forEach(([x, y, z, r], i) => {
    m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rnd() * 0.7, rnd() * 6, rnd() * 0.7)), S3.set(r * (0.8 + rnd() * 0.5), r, r * (0.8 + rnd() * 0.4))));
    m.setColorAt(i, C.set(cols[(rnd() * cols.length) | 0]).multiplyScalar(0.8 + rnd() * 0.35));
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
/** 石頭的表面：粗粗的顆粒、深淺不一的斑、上面被太陽曬得淡一點（不是光滑的一團） */
function rocky(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vRk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRk = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vRk;
      float r3(vec3 p){ p = fract(p * 0.1031 + 0.11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float rn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(r3(i), r3(i + vec3(1,0,0)), f.x), mix(r3(i + vec3(0,1,0)), r3(i + vec3(1,1,0)), f.x), f.y), mix(mix(r3(i + vec3(0,0,1)), r3(i + vec3(1,0,1)), f.x), mix(r3(i + vec3(0,1,1)), r3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float rh(vec3 p){ return rn(p * 3.0) * 0.10 + rn(p * 9.0) * 0.035 + rn(p * 30.0) * 0.010; }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 0.62 + 0.38 * rn(vRk * 2.2) + 0.30 * rn(vRk * 11.0) + 0.22 * (rn(vRk * 55.0) - 0.4);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.02, h = rh(vRk); vec3 g = vec3(rh(vRk + vec3(e, 0, 0)) - h, rh(vRk + vec3(0, e, 0)) - h, rh(vRk + vec3(0, 0, e)) - h) / e;
          g = (viewMatrix * vec4(g, 0.0)).xyz; normal = normalize(normal - (g - dot(g, normal) * normal) * 0.9); }`);
  };
  m.customProgramCacheKey = () => 'rocky';
  return m;
}
const PATH = 0.8;
/** 散在周圍的位置，不要擋在企鵝前面 */
function around(n, r0, r1, seed, size) {
  const rnd = rng(seed), out = [];
  while (out.length < n) {
    const a = rnd() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(rnd()), s = size[0] + (size[1] - size[0]) * rnd() ** 2;
    const z = Math.sin(a) * r;
    out.push([Math.cos(a) * r, s * 0.35, Math.abs(z) < PATH ? Math.sign(z) * (PATH + rnd() * 0.6) : z, s]); // 中間留一條路給企鵝走
  }
  return out;
}
/** 一叢一叢的草 */
function grass(spots, cols, seed) {
  const N = 26, geo = new THREE.BufferGeometry(), rnd = rng(seed);
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.36, 0.5, 0.05, 0.36, 0.5, 0.05, 0, 1, 0.28], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3], 3));
  geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({roughness: 1, side: THREE.DoubleSide}), spots.length * N);
  let i = 0;
  for (const [x, z, h] of spots)
    for (let k = 0; k < N; k++) {
      const a = rnd() * 6.283, r = rnd() * 0.13 * h, l = h * (0.55 + rnd() * 0.55);
      m.setMatrixAt(i, M.compose(V.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r), Q.setFromEuler(E.set(0.15 + rnd() * 0.6, Math.PI / 2 - a, 0, 'YXZ')), S3.set(0.035 * (0.7 + h), l, l)));
      m.setColorAt(i++, C.set(cols[(rnd() * cols.length) | 0]).multiplyScalar(0.8 + rnd() * 0.4));
    }
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}
const boulder = (x, z, r, col, seed, flat) => {
  const m = new THREE.Mesh(rockGeo(seed, 4, flat), rocky(new THREE.MeshStandardMaterial({color: col, roughness: 0.95})));
  m.scale.setScalar(r);
  m.position.set(x, r * 0.32, z);
  m.rotation.y = seed * 2;
  m.castShadow = m.receiveShadow = true;
  return m;
};

export {rockGeo, rocky, stones};
const GREYS = ['#6d7278', '#868a8c', '#575c62', '#9a9891', '#7b7568'];
const LANDS = {
  // 海冰：幾塊翹起來的冰（地面本身、海和天空在 env.js）
  ice: () => [floe(-2.3, 2.2, 0.85, 0.5, 1), floe(-3.0, 1.1, 0.5, 0.32, 2), floe(-2.6, -1.3, 0.7, 0.4, 3), floe(-1.5, 3.1, 0.42, 0.26, 4)],
  gravel: () => [stones(around(150, 0.95, 3.6, 21, [0.05, 0.16]), GREYS, 8), grass([[-2.3, 1.9, 0.75], [-2.7, 1.2, 0.6], [-1.7, 2.6, 0.7], [-2.5, -1.5, 0.5]], ['#7d8b46', '#94a052', '#6b7a3c'], 9)],
  snow: () => [boulder(-2.1, 2.3, 0.8, '#f4f9fd', 1.1, 0.42), boulder(-2.7, -1.0, 0.62, '#eef5fa', 2.2, 0.4), stones(around(38, 1.1, 3.2, 33, [0.05, 0.12]), GREYS, 8)],
  sand: () => [boulder(-2.4, 1.7, 0.95, '#b3a28c', 0.6, 0.72), boulder(-1.7, 2.9, 0.62, '#a5937d', 1.7, 0.7), boulder(-2.7, -1.1, 0.42, '#bdac96', 2.6, 0.7), grass([[-1.7, 1.0, 0.36], [-3.1, 0.4, 0.42], [-2.5, 2.8, 0.45]], ['#5f7f43', '#75924e', '#8aa05f'], 11)],
  dune: () => [grass([[-1.9, 1.6, 0.8], [-2.4, 0.8, 0.95], [-1.4, 2.4, 0.75], [-2.5, 2.3, 1.0], [-2.4, -1.3, 0.7], [-3.0, -0.4, 0.8], [-1.6, -2.0, 0.55]], ['#8f9d58', '#a9b06a', '#77894a', '#c0b87a'], 13)],
};
const NESTS = {
  feet: () => [],
  // 石頭圍一圈，裡面低、外面高，寶寶坐在大人的腳前面
  stones: () => {
    const rnd = rng(77), out = [];
    for (let i = 0; i < 230; i++) {
      const a = rnd() * 6.283, k = rnd(), r = 0.92 + (k - 0.5) * 0.5, s = 0.055 + rnd() * 0.045;
      out.push([0.42 + Math.cos(a) * r * 1.02, Math.max(0.02, (0.15 - Math.abs(k - 0.5) * 0.26) * (0.4 + rnd() * 0.8)), Math.sin(a) * r, s]);
    }
    for (let i = 0; i < 70; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.75;
      out.push([0.42 + Math.cos(a) * r, 0.005, Math.sin(a) * r, 0.045]);
    }
    return [stones(out, GREYS, 5)];
  },
  // 地洞：一個小土堆，洞口朝鏡頭
  burrow: (land) => {
    const col = land === 'sand' ? '#d9ccb4' : '#cdb98e', g = new THREE.Group();
    const geo = new THREE.SphereGeometry(1, 48, 28), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i);
      const n = 1 + 0.05 * Math.sin(V.x * 5 + 1) * Math.cos(V.y * 6) + 0.04 * Math.sin(V.z * 7);
      // 正面（z 正）挖一個洞進去
      const d = Math.hypot(V.x / 0.5, (V.y - 0.26) / 0.42), hole = V.z > 0 ? 1 - THREE.MathUtils.smoothstep(d, 0.72, 1) : 0;
      p.setXYZ(i, V.x * n, V.y * n, V.z * n - hole * 1.15);
    }
    geo.computeVertexNormals();
    const c = new Float32Array(p.count * 3);
    const a = new THREE.Color(col), b = new THREE.Color('#1c130b');
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i);
      const d = Math.hypot(V.x / 0.5, (V.y - 0.26) / 0.42);
      C.copy(a).lerp(b, d < 1.05 && V.z < 0.72 && V.z > -0.6 ? 1 - THREE.MathUtils.smoothstep(d, 0.75, 1.05) : 0).toArray(c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(geo, rocky(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1})));
    m.scale.set(1.5, 1.35, 1.2);
    m.castShadow = m.receiveShadow = true;
    g.add(m, grass([[-0.75, -0.2, 0.5], [0.85, -0.1, 0.55], [-1.3, 0.5, 0.45], [1.35, 0.45, 0.4]], ['#7f8f4c', '#95a25c', '#6d7f42'], 17));
    g.position.set(-0.7, -0.05, 2.0);
    g.rotation.y = 2.35; // 洞口（z 正）轉過去對著鏡頭
    return [g];
  },
};

// 走路時東西跟著地面往後退：每樣東西前後各多放幾份，走到底的繞回前面
const TILE = 8, TILES = 5, SPAN = TILE * TILES;
const wrapX = (x) => ((((x + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;
const edge = (x) => 1 - THREE.MathUtils.smoothstep(Math.abs(x), SPAN / 2 - 5, SPAN / 2 - 1); // 最遠的地方慢慢縮掉
function repeat(o) {
  const out = [];
  if (o.isInstancedMesh) {
    const n = o.count, m = new THREE.InstancedMesh(o.geometry, o.material, n * TILES);
    for (let k = 0; k < TILES; k++) for (let i = 0; i < n; i++) {
      o.getMatrixAt(i, M);
      M.elements[12] += k * TILE;
      if (Math.abs(M.elements[14]) < 0.62) M.elements[14] += 1.2; // 草不要長在路中間
      if (k) M.elements[14] *= 1 + 0.25 * Math.sin(k * 5 + 1); // 每一份排得不太一樣
      m.setMatrixAt(k * n + i, M);
      o.getColorAt(i, C);
      m.setColorAt(k * n + i, C);
    }
    m.castShadow = o.castShadow;
    m.receiveShadow = o.receiveShadow;
    m.frustumCulled = false;
    m.userData.src = m.instanceMatrix.array.slice();
    out.push(m);
  } else for (let k = 0; k < TILES; k++) {
    const c = k ? o.clone() : o;
    c.position.x += k * TILE + (k ? Math.sin(k * 7) * 1.5 : 0);
    if (k) (c.rotation.y += k * 1.7), (c.position.z *= 1 + 0.3 * Math.sin(k * 3));
    c.position.z = Math.max(1.6, Math.abs(c.position.z)); // 大塊的都放在企鵝後面，不擋路、也不擋住牠
    c.userData = {...o.userData, px: c.position.x};
    out.push(c);
  }
  return out;
}
/** 腳印：三根腳趾，走過去慢慢不見 */
export function makePrints() {
  const N = 48, geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), k = new Float32Array(N);
  const at = new THREE.InstancedBufferAttribute(k, 1);
  geo.setAttribute('aK', at);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
    uniforms: {uC: {value: new THREE.Color('#6f8aa3')}, uK: {value: 0}},
    vertexShader: 'attribute float aK; varying float vK; varying vec2 vQ; void main(){ vK = aK; vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float vK; varying vec2 vQ; uniform vec3 uC; uniform float uK;
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
      void main(){
        vec2 h = vec2(-0.26, 0.0);
        float d = min(min(cap(vQ, h, vec2(0.34, 0.0), 0.075), cap(vQ, h, vec2(0.24, 0.24), 0.07)), cap(vQ, h, vec2(0.24, -0.24), 0.07));
        float web = smoothstep(0.05, -0.08, cap(vQ, h, vec2(0.12, 0.0), 0.17));
        float a = max(smoothstep(0.035, -0.03, d), 0.45 * web) * vK * uK;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uC, a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.InstancedMesh(geo, mat, N);
  m.frustumCulled = false;
  m.renderOrder = -3;
  m.userData.noAO = true;
  m.raycast = () => {};
  const P = Array.from({length: N}, () => ({x: 0, z: 0, r: 0, k: 0}));
  let n = 0;
  return {
    mesh: m,
    clear: () => P.forEach((p) => (p.k = 0)),
    add: (x, z, r) => (P[n++ % N] = {x, z, r, k: 1}),
    update(walk, dt, k, col) {
      mat.uniforms.uK.value = k;
      mat.uniforms.uC.value.copy(col);
      m.visible = k > 0.01 && P.some((p) => p.k > 0);
      if (!m.visible) return;
      P.forEach((p, i) => {
        p.k = Math.max(0, p.k - dt / 14);
        m.setMatrixAt(i, M.compose(V.set(p.x - walk, 0.0012, p.z), Q.setFromEuler(E.set(0, p.r, 0)), S3.setScalar(0.58)));
        k && (at.array[i] = Math.min(1, p.k * 2.5));
      });
      m.instanceMatrix.needsUpdate = at.needsUpdate = true;
    },
  };
}

export function makePlace() {
  const root = new THREE.Group(), cache = {};
  const of = (key, make) => (cache[key] ||= (() => {
    const g = new THREE.Group();
    for (const o of make()) g.add(...(key[0] === 'l' ? repeat(o) : [o]));
    g.visible = false;
    root.add(g);
    return g;
  })());
  let land = null, nest = null;
  return {
    root,
    set(l, n) {
      land && (land.visible = false);
      nest && (nest.visible = false);
      land = of('l' + l, () => LANDS[l]());
      nest = of('n' + n + (n === 'burrow' ? l : ''), () => NESTS[n](l));
    },
    /** k：地方看得到幾成（下水、剝開時收掉）；nk：寶寶的家長出來幾成 */
    update(k, nk, walk = 0) {
      if (!land) return;
      if (land.userData.walk !== walk) {
        land.userData.walk = walk;
        for (const o of land.children) {
          if (!o.isInstancedMesh) {
            const x = wrapX(o.userData.px - walk), e = edge(x);
            o.position.x = x;
            o.scale.x = o.scale.z = (o.userData.sx ||= o.scale.x) * Math.max(0.001, e);
            o.userData.e = e;
            continue;
          }
          const s = o.userData.src, a = o.instanceMatrix.array;
          for (let i = 0; i < a.length; i += 16) {
            const x = wrapX(s[i + 12] - walk), e = edge(x);
            for (let q = 0; q < 12; q++) a[i + q] = s[i + q] * e;
            a[i + 12] = x;
          }
          o.instanceMatrix.needsUpdate = true;
        }
      }
      land.visible = k > 0.01;
      land.children.forEach((o) => {
        o.scale.y = (o.userData.sy ||= o.scale.y) * Math.max(0.001, k * (o.userData.e ?? 1)), (o.position.y = (o.userData.py ??= o.position.y) * k - (1 - k) * 0.02), (o.visible = k > 0.02);
      });
      nest.visible = nk > 0.01;
      if (nest.visible) nest.scale.setScalar(nk);
    },
  };
}
