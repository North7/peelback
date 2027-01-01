// 把 animal/sk/*.bin 拆開：頭 4 個位元組是目錄長度，接著 JSON 目錄，後面是一段段頂點資料（高低位元組分開、存差值，壓得比較小）。
// 皮膚只存右半邊，左半邊在這裡鏡射出來：右邊的點 0～n-1，左邊的是 n～2n-1。
export function openBin(raw) { // 會整段搬到背後去算（kit/work.js），不能用到外面的東西
  const mir = (b) => (b >= 11 && b < 15 ? b + 4 : b >= 15 && b < 19 ? b - 4 : b >= 19 && b < 24 ? b + 5 : b >= 24 && b < 29 ? b - 5 : b === 37 || b === 38 ? b + 2 : b === 39 || b === 40 ? b - 2 : b);
  const n0 = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n0))), base = 4 + n0;
  const at = ([o, l]) => raw.subarray(base + o, base + o + l);
  const i16 = (r, n) => { const a = at(r), out = new Uint16Array(n * 3); for (let c = 0; c < 3; c++) for (let k = 0, v = 0, o = c * n * 2; k < n; k++) { v = (v + a[o + k] + (a[o + n + k] << 8)) & 65535; out[k * 3 + c] = v; } return out; };
  // 直接攤成 4 欄（顯示卡喜歡 4 的倍數）；cap 多留一半給鏡射
  const i8 = (r, n, w, cap = n) => { const a = at(r), out = new Uint8Array(cap * 4); for (let c = 0; c < w; c++) for (let k = 0, v = 0, o = c * n; k < n; k++) { v = (v + a[o + k]) & 255; out[k * 4 + c] = v; } return out; };
  const idx = (r) => { const a = at(r), m = a.length / 4, out = new Uint32Array(m); for (let k = 0, v = 0; k < m; k++) { const z = a[k] | (a[m + k] << 8) | (a[2 * m + k] << 16) | (a[3 * m + k] << 24); v += (z >>> 1) ^ -(z & 1); out[k] = v; } return out; };
  const pos = (q, cap) => { const p = i16(q.p, q.n), P = new Float32Array(cap * 3); for (let k = 0; k < p.length; k++) P[k] = q.lo[k % 3] + (p[k] / 65535) * q.sz[k % 3]; return P; };
  const mesh = (q) => {
    const m = {n: q.n, part: q.part, mat: q.mat, p: pos(q, q.n), nn: new Int8Array(i8(q.nn, q.n, 3).buffer), c: i8(q.c, q.n, 3), b: i8(q.b, q.n, 4), w: i8(q.w, q.n, 4), i: idx(q.i)};
    if (q.a) { const a = i16(q.a, q.n); m.a = new Float32Array(q.n * 3); for (let k = 0; k < m.a.length; k++) m.a[k] = q.lo[k % 3] - q.sz[k % 3] + (a[k] / 65535) * 3 * q.sz[k % 3]; }
    return m;
  };
  const skin = (q) => {
    const n = q.n, N = n * 2, m = {n: N, half: n, p: pos(q, N), nn: new Int8Array(i8(q.nn, n, 3, N).buffer), c: i8(q.c, n, 3, N), k: i8(q.k, n, 3, N), d: new Int8Array(i8(q.d, n, 3, N).buffer)};
    for (let k = 0; k < n; k++) { const a = k * 3, b = (k + n) * 3; m.p[b] = m.p[a]; m.p[b + 1] = m.p[a + 1]; m.p[b + 2] = -m.p[a + 2]; }
    for (const f of ['nn', 'c', 'k', 'd']) m[f].copyWithin(n * 4, 0, n * 4);
    for (let k = n; k < N; k++) { m.nn[k * 4 + 2] *= -1; m.d[k * 4 + 2] *= -1; }
    if (q.b) { m.b = i8(q.b, n, 4, N); m.w = i8(q.w, n, 4, N); m.w.copyWithin(n * 4, 0, n * 4); for (let k = 0; k < n * 4; k++) m.b[n * 4 + k] = mir(m.b[k]); }
    if (q.parts) m.parts = Object.fromEntries(Object.entries(q.parts).map(([name, r]) => { const i = idx(r), o = []; for (let k = 0; k < i.length; k += 3) { const a = i[k], b = i[k + 1], c = i[k + 2]; o.push(a, b, c); if (a < n && b < n && c < n) o.push(a + n, c + n, b + n); } return [name, new Uint32Array(o)]; }));
    return m;
  };
  return head.from ? {from: head.from, to: head.to, ...skin(head)} : {...head, skin: skin(head.skin), feats: head.feats.map(mesh), ins: head.ins.map(mesh)};
}
