// 把 dino/sk/*.bin 拆開：頭 4 個位元組是目錄長度，接著 JSON 目錄，後面是一段段頂點資料（高低位元組分開、存差值，壓得比較小）。
export function openBin(raw) {
  const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n;
  const at = ([o, l]) => raw.subarray(base + o, base + o + l);
  const i16 = (r, n) => { const a = at(r), out = new Uint16Array(n * 3); for (let c = 0; c < 3; c++) for (let k = 0, v = 0, o = c * n * 2; k < n; k++) { v = (v + a[o + k] + (a[o + n + k] << 8)) & 65535; out[k * 3 + c] = v; } return out; };
  const i8 = (r, n, w) => { const a = at(r), out = new Uint8Array(n * w); for (let c = 0; c < w; c++) for (let k = 0, v = 0, o = c * n; k < n; k++) { v = (v + a[o + k]) & 255; out[k * w + c] = v; } return out; };
  const idx = (r) => { const a = at(r), m = a.length / 4, out = new Uint32Array(m); for (let k = 0, v = 0; k < m; k++) { const z = a[k] | (a[m + k] << 8) | (a[2 * m + k] << 16) | (a[3 * m + k] << 24); v += (z >>> 1) ^ -(z & 1); out[k] = v; } return out; };
  const mesh = (q) => {
    const m = {n: q.n, part: q.part, mat: q.mat}, p = i16(q.p, q.n), P = (m.p = new Float32Array(q.n * 3));
    for (let k = 0; k < P.length; k++) P[k] = q.lo[k % 3] + (p[k] / 65535) * q.sz[k % 3];
    m.nn = new Int8Array(i8(q.nn, q.n, 3).buffer);
    m.c = i8(q.c, q.n, 3); m.b = i8(q.b, q.n, 4); m.w = i8(q.w, q.n, 4);
    if (q.a) { const a = i16(q.a, q.n); m.a = new Float32Array(q.n * 3); for (let k = 0; k < m.a.length; k++) m.a[k] = q.lo[k % 3] - q.sz[k % 3] + (a[k] / 65535) * 3 * q.sz[k % 3]; }
    if (q.u) m.u = i8(q.u, q.n, 2);
    if (q.i) m.i = idx(q.i);
    if (q.parts) m.parts = Object.fromEntries(Object.entries(q.parts).map(([k, r]) => [k, idx(r)]));
    return m;
  };
  return {...head, skin: mesh(head.skin), feats: head.feats.map(mesh), ins: head.ins.map(mesh)};
}
