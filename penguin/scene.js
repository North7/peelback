// 腳下的地方（冰、碎石、雪、沙灘、沙丘）和寶寶的家（石頭巢、地洞）。全部用程式做，單位是場景單位（1 公尺＝4）。
import * as THREE from 'three';

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), C = new THREE.Color();

/** 一塊圓圓的地，邊緣慢慢淡掉 */
function patch(cols, r, seed, more) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'), rnd = rng(seed);
  g.fillStyle = cols[0];
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    g.globalAlpha = 0.10 + rnd() * 0.25;
    g.fillStyle = cols[1 + ((rnd() * (cols.length - 1)) | 0)];
    g.beginPath();
    g.arc(rnd() * 512, rnd() * 512, 0.6 + rnd() * 1.6, 0, 7);
    g.fill();
  }
  more?.(g, rnd);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  const gr = g.createRadialGradient(256, 256, 60, 256, 256, 256);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(0.5, 'rgba(0,0,0,.8)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({map: t, roughness: 1, transparent: true, depthWrite: false}));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.0006;
  m.renderOrder = -2;
  m.receiveShadow = true;
  m.userData.noAO = true;
  return m;
}
/** 冰上的裂縫：彎彎曲曲的細線，旁邊亮一點 */
function cracks(g, rnd) {
  g.lineJoin = 'round';
  for (let i = 0; i < 9; i++) {
    let x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.283;
    const pts = [[x, y]];
    for (let k = 0; k < 14; k++) (a += (rnd() - 0.5) * 0.9), (x += Math.cos(a) * 20), (y += Math.sin(a) * 20), pts.push([x, y]);
    for (const [c, w, o, d] of [['#ffffff', 3.2, 0.7, 1.4], ['#86b4cc', 1.3, 0.75, 0]]) {
      g.globalAlpha = o;
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([u, v], k) => g[k ? 'lineTo' : 'moveTo'](u + d, v + d));
      g.stroke();
    }
  }
}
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
/** 散在周圍的位置，不要擋在企鵝前面 */
function around(n, r0, r1, seed, size) {
  const rnd = rng(seed), out = [];
  while (out.length < n) {
    const a = rnd() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(rnd()), s = size[0] + (size[1] - size[0]) * rnd() ** 2;
    out.push([Math.cos(a) * r, s * 0.35, Math.sin(a) * r, s]);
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
  const m = new THREE.Mesh(rockGeo(seed, 4, flat), new THREE.MeshStandardMaterial({color: col, roughness: 0.95}));
  m.scale.setScalar(r);
  m.position.set(x, r * 0.32, z);
  m.rotation.y = seed * 2;
  m.castShadow = m.receiveShadow = true;
  return m;
};

const GREYS = ['#6d7278', '#868a8c', '#575c62', '#9a9891', '#7b7568'];
const LANDS = {
  // 海冰：藍白色的冰面、幾條冰裂縫、幾塊翹起來的冰
  ice: () => [patch(['#dcecf5', '#c6dfec', '#f4fafd', '#b7d5e5'], 4.8, 3, cracks), floe(-2.3, 2.2, 0.85, 0.5, 1), floe(-3.0, 1.1, 0.5, 0.32, 2), floe(-2.6, -1.3, 0.7, 0.4, 3), floe(-1.5, 3.1, 0.42, 0.26, 4)],
  gravel: () => [patch(['#9a9c98', '#6e7274', '#b9b7ae', '#7f8382'], 4.6, 5), stones(around(150, 0.95, 3.6, 21, [0.05, 0.16]), GREYS, 8), grass([[-2.3, 1.9, 0.75], [-2.7, 1.2, 0.6], [-1.7, 2.6, 0.7], [-2.5, -1.5, 0.5]], ['#7d8b46', '#94a052', '#6b7a3c'], 9)],
  snow: () => [patch(['#fbfdff', '#e3edf4', '#ffffff', '#d7e4ee'], 4.6, 6), boulder(-2.1, 2.3, 0.8, '#f4f9fd', 1.1, 0.42), boulder(-2.7, -1.0, 0.62, '#eef5fa', 2.2, 0.4), stones(around(38, 1.1, 3.2, 33, [0.05, 0.12]), GREYS, 8)],
  sand: () => [patch(['#e2d5ba', '#cdb993', '#efe5cf', '#bfa981'], 4.8, 7), boulder(-2.4, 1.7, 0.95, '#b3a28c', 0.6, 0.72), boulder(-1.7, 2.9, 0.62, '#a5937d', 1.7, 0.7), boulder(-2.7, -1.1, 0.42, '#bdac96', 2.6, 0.7), grass([[-1.7, 1.0, 0.36], [-3.1, 0.4, 0.42], [-2.5, 2.8, 0.45]], ['#5f7f43', '#75924e', '#8aa05f'], 11)],
  dune: () => [patch(['#dccfb0', '#c5b288', '#e9dec4', '#b5a079'], 4.8, 12), grass([[-1.9, 1.6, 0.8], [-2.4, 0.8, 0.95], [-1.4, 2.4, 0.75], [-2.5, 2.3, 1.0], [-2.4, -1.3, 0.7], [-3.0, -0.4, 0.8], [-1.6, -2.0, 0.55]], ['#8f9d58', '#a9b06a', '#77894a', '#c0b87a'], 13)],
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
    const col = land === 'sand' ? '#cdb58c' : '#b59a6d', g = new THREE.Group();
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
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1}));
    m.scale.set(1.5, 1.35, 1.2);
    m.castShadow = m.receiveShadow = true;
    g.add(m, grass([[-0.75, -0.2, 0.5], [0.85, -0.1, 0.55], [-1.3, 0.5, 0.45], [1.35, 0.45, 0.4]], ['#7f8f4c', '#95a25c', '#6d7f42'], 17));
    g.position.set(-0.7, -0.05, 2.0);
    g.rotation.y = 2.35; // 洞口（z 正）轉過去對著鏡頭
    return [g];
  },
};

export function makePlace() {
  const root = new THREE.Group(), cache = {};
  const of = (key, make) => (cache[key] ||= (() => {
    const g = new THREE.Group();
    for (const o of make()) g.add(o);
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
    update(k, nk, night) {
      if (!land) return;
      land.visible = k > 0.01;
      land.children.forEach((o, i) => {
        if (i === 0 && o.material?.map) (o.material.opacity = k * (1 - 0.35 * night)), o.material.color.setScalar(1 - 0.62 * night);
        else o.scale.y = (o.userData.sy ||= o.scale.y) * Math.max(0.001, k), (o.position.y = (o.userData.py ??= o.position.y) * k - (1 - k) * 0.02), (o.visible = k > 0.02);
      });
      nest.visible = nk > 0.01;
      if (nest.visible) nest.scale.setScalar(nk);
    },
  };
}
