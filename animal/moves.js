// 四種動物怎麼動：走路的步伐、站著時會做的事、叫聲、每一種的拿手好戲。只算角度和位移，套到骨架上在 rig.js。
// 走路的順序照真的：北極熊、水豚、大象同一邊的後腳先、前腳接著；黑猩猩用對角的手腳，手指關節撐地。
const c01 = (k) => Math.min(1, Math.max(0, k));
export const sm = (k) => ((k = c01(k)), k * k * (3 - 2 * k));
export const env = (t, d, a = 0.4, b = 0.5) => sm(t / a) * sm((d - t) / b);
export const hit = (t, t0, a, b) => (t < t0 ? sm((t - t0 + a) / a) : sm((t0 + b - t) / b));

// T 一個循環幾秒、s 腳踩著時往後推多遠（屁股高的幾倍）、duty 踩地占幾成、lift 抬多高、sway 左右晃、bob 上下、roll／yaw 斜和扭、
// m 後腳跟抬多少、f 前腳離地時手腕往後彎多少、head 頭跟著點、in 腳往中間收、ph 四隻腳的先後（右後、右前、左後、左前）
export const GAIT = {
  bear: {T: 1.30, s: 0.82, duty: 0.63, lift: 0.17, sway: 0.075, bob: 0.028, roll: 0.055, yaw: 0.075, m: 0.8, f: 1.0, head: 0.055, in: 0.05, ph: [0, 0.25, 0.5, 0.75]},
  capy: {T: 0.86, s: 0.64, duty: 0.63, lift: 0.15, sway: 0.03, bob: 0.022, roll: 0.035, yaw: 0.04, m: 0.9, f: 0.7, head: 0.05, in: 0.02, ph: [0, 0.27, 0.5, 0.77]},
  eleph: {T: 2.05, s: 0.70, duty: 0.70, lift: 0.095, sway: 0.045, bob: 0.018, roll: 0.03, yaw: 0.035, m: 0.42, f: 0.85, head: 0.045, in: 0.01, ph: [0, 0.24, 0.5, 0.74]},
  chimp: {T: 1.05, s: 0.94, duty: 0.61, lift: 0.16, sway: 0.06, bob: 0.035, roll: 0.05, yaw: 0.07, m: 1.0, f: 0.55, head: 0.045, in: 0.02, ph: [0, 0.56, 0.5, 0.06]},
};
export const stride = (G) => G.s / G.duty;
const F = {};
function footAt(p, G, H, o) {
  const s = G.s * H;
  if (p < G.duty) {
    const u = p / G.duty;
    o.x = s * (0.5 - u); o.y = 0; o.m = 0.06 * (1 - sm(u / 0.2)) - 0.52 * sm((u - 0.55) / 0.45); o.sw = 0;
  } else {
    const v = (p - G.duty) / (1 - G.duty), h = 16 * v * v * (1 - v) * (1 - v) * (1.24 - 0.48 * v);
    o.x = s * (sm(v) - 0.5 + (sm(v) - v) * (1 - G.duty) / G.duty);
    o.y = G.lift * H * h; o.m = -0.52 * (1 - sm(v * 1.4)) - 0.30 * h * (1 - v) + 0.06 * sm(v); o.sw = Math.sin(Math.PI * c01(v * 1.12)) * (1 - 0.3 * v);
  }
  return o;
}
/** 走路的整個姿勢加進 P。ph 走到循環的哪裡、H 屁股高、w 走了幾成 */
export function walkAt(P, ph, G, H, w, kind) {
  const W = 2 * Math.PI, mid = G.duty / 2, c = Math.cos(W * (ph - mid)), c2 = Math.cos(2 * W * (ph - mid));
  for (let k = 0; k < 4; k++) {
    const phase = ((ph + G.ph[k]) % 1 + 1) % 1;
    footAt(phase, G, H, F);
    const L = P.legs[k], fore = k % 2;
    // 腳跟先受力，再把重心送到趾端。原地停下、換種類時跟著步幅收回。
    const stance = phase / G.duty;
    const support = sm(stance/.17) * sm((1-stance)/.26);
    const push = hit(stance, .82, .30, .18);
    L.load = w * (.76 * support + .42 * push);
    L.swing = w * F.sw;
    L.stride = w;
    if (fore) {
      P.br += (k < 2 ? 1 : -1) * G.roll * .32 * support * w;
      P.bp -= G.bob * .42 * hit(stance, .16, .16, .3) * w;
    }
    L.x += F.x * w; L.y += F.y * w;
    const plant = kind === 'eleph' ? .16 : (fore ? .43 : G.m);
    L.m += (F.m * plant - (fore ? .80 * G.f : .20) * F.sw) * w;
    L.t -= F.sw * w * (kind === 'eleph' ? .12 : kind === 'chimp' && fore ? .55 : .32);
    L.z -= (k < 2 ? 1 : -1) * G.in * H * w;
  }
  P.z += G.sway * H * c * w; P.roll += G.roll * c * w; P.yaw += G.yaw * Math.cos(W * (ph - 0.02)) * w;
  P.y += (G.bob * c2 - 0.028) * H * w; P.pitch += 0.014 * c2 * w;
  P.by -= G.yaw * 1.5 * Math.cos(W * (ph - 0.05)) * w; P.br -= G.roll * 1.4 * Math.cos(W * (ph - mid - 0.22)) * w; P.bp += 0.018 * Math.cos(2 * W * (ph - mid - 0.25)) * w;
  P.ny += G.yaw * 0.6 * Math.cos(W * (ph - 0.1)) * w; P.np += (G.head * Math.cos(2 * W * (ph - mid - 0.12)) - (kind === 'bear' ? 0.16 : kind === 'capy' ? 0.04 : 0)) * w; P.hp -= (G.head * 0.8 * Math.cos(2 * W * (ph - mid - 0.16)) - (kind === 'bear' ? 0.10 : 0)) * w;
  P.ty += 0.30 * Math.sin(W * ph) * w;
  if (kind === 'eleph') { P.kw += 0.10 * w; P.kq = -W * ph + 0.6; P.ky += 0.16 * Math.sin(W * ph + 0.5) * w; P.earF += 0.05 * Math.sin(W * ph * 0.5) * w;
    P.kt += .16 * Math.sin(W*ph-.70) * w;
    P.kc += (.17+.12*Math.cos(2*W*ph-.36)) * w;
    P.earR += .064 * Math.sin(W*ph-.54)*w;
    P.earL -= .064 * Math.sin(W*ph-.54)*w; }
}

// 每一種頭低到地上要彎多少（身體、脖子、頭），脖子能左右轉多少
export const REACH = {
  bear: {low: [-0.10, -0.72, 0.18], turn: 0.75, up: 0.40}, capy: {low: [-0.10, -0.62, 0.05], turn: 0.55, up: 0.30},
  eleph: {low: [0, -0.10, -0.05], turn: 0.34, up: 0.16}, chimp: {low: [-0.12, -0.45, -0.20], turn: 0.72, up: 0.35},
};
// 站著會做的事：f(t 第幾秒, s 往哪一邊, P 姿勢, R 能彎多少, H 屁股高)
export const ACTS = {
  look: {d: 4.6, f(t, s, P, R) { const a = env(t, 2.3, 0.6, 0.7), b = t > 2 ? env(t - 2, 2.6, 0.7, 0.7) : 0; P.ny += s * R.turn * (a - 0.85 * b); P.hy += s * 0.32 * (a - 0.85 * b); P.by += s * 0.10 * (a - b); P.hr += s * 0.12 * b; P.np += 0.10 * a + 0.05 * b; P.earR += 0.25 * hit(t, 0.8, 0.15, 0.4); P.earL += 0.25 * hit(t, 2.9, 0.15, 0.4); }},
  sniff: {d: 5.4, f(t, s, P, R) { const e = env(t, 5.4, 1.2, 1.1), n = e * Math.sin(t * 8) * (Math.sin(t * 1.7) > -0.2 ? 1 : 0.2); P.pitch += R.low[0] * e; P.np += R.low[1] * e; P.hp += R.low[2] * e + 0.03 * n; P.ny += s * 0.30 * e * Math.sin(t * 1.3); }},
  yawn: {d: 3.8, f(t, s, P, R) { const e = env(t, 3.8, 1.1, 0.9); P.jaw += 0.60 * e; P.np += R.up * 0.5 * e; P.hp += 0.20 * e; P.hr += s * 0.12 * e; P.breath += 1.8 * e; P.earR -= 0.3 * e; P.earL -= 0.3 * e; }},
  shake: {d: 1.8, f(t, s, P) { const e = env(t, 1.8, 0.25, 0.8), w = t * 24; P.hr += 0.34 * e * Math.sin(w); P.hy += 0.12 * e * Math.sin(w + 0.6); P.br += 0.16 * e * Math.sin(w - 1.2); P.roll += 0.07 * e * Math.sin(w - 2.2); P.earR += 0.6 * e * Math.sin(w - 0.7); P.earL -= 0.6 * e * Math.sin(w - 0.7); P.ty += 0.5 * e * Math.sin(w - 3); }},
  ears: {d: 2.6, f(t, s, P) { const f = (q) => hit(t, q, 0.07, 0.16), a = f(0.4) + f(0.75) + f(1.6), b = f(0.55) + f(1.7) + f(2.0); P.earR += 0.55 * (s > 0 ? a : b); P.earL += 0.55 * (s > 0 ? b : a); P.hr += s * 0.05 * env(t, 2.6); }},
  step: {d: 3.0, f(t, s, P, R, H) { const e = env(t, 3.0, 0.4, 0.5), i = s > 0 ? 1 : 3, u = Math.max(0, Math.sin(t * 5.2)) * e, L = P.legs[i]; L.y += 0.10 * H * u; L.x += 0.15 * Math.cos(t * 5.2) * H * e; L.m -= 0.7 * u; P.z -= s * 0.04 * H * e; P.np -= 0.12 * e; }},
  stretch: {d: 4.2, f(t, s, P, R, H) { const e = env(t, 4.2, 1.2, 1.0); P.pitch -= 0.13 * e; P.y -= 0.02 * H * e; P.x -= 0.10 * H * e; P.np += R.up * 0.9 * e; P.hp += 0.05 * e; P.jaw += 0.2 * e * sm(t - 1.2); P.legs[1].x += 0.18 * H * e; P.legs[3].x += 0.10 * H * e; }},
  flap: {d: 5.0, f(t, s, P) { const e = env(t, 5.0, 0.7, 0.9), w = Math.sin(t * 5.2); P.earF += (0.30 + 0.42 * w) * e; P.np += 0.03 * e * w; P.ty += 0.6 * e * Math.sin(t * 2.6); P.kw += 0.10 * e; P.kq = t * 2.2; }}, // 大象搧耳朵散熱
  curl: {d: 5.2, f(t, s, P) { // 象鼻捲起草送進嘴巴
    const dn = hit(t, 0.9, 0.8, 0.9), up = hit(t, 2.9, 1.3, 1.5), ch = t > 2.7 && t < 4.6 ? Math.sin((t - 2.7) * 9) : 0; P.ky += s * 0.35 * dn; P.kc += 0.9 * dn - 3.7 * up; P.kp += 0.12 * dn + 0.55 * up; P.jaw += 0.22 * up + 0.05 * ch; P.np += 0.05 * up; P.earF += 0.10 * up; }},
  scratch: {d: 3.8, f(t, s, P, R, H) { // 黑猩猩用手抓抓胸口
    const e = env(t, 3.8, 0.7, 0.7), L = P.legs[s > 0 ? 1 : 3], w = Math.sin(t * 13); Object.assign(L, {h: e, hx: 0.30 + 0.05 * w, hy: -0.42 + 0.09 * w, hz: -0.22, hm: 1.4, eo: 0.5}); P.z -= s * 0.09 * H * e; P.roll += s * 0.05 * e; P.pitch += 0.05 * e; P.hr -= s * 0.16 * e; P.np -= 0.15 * e; P.ny += s * 0.25 * e; }},
};
export const IDLE = {
  bear: ['look', 'sniff', 'yawn', 'shake', 'ears', 'stretch', 'step'], capy: ['look', 'sniff', 'ears', 'yawn', 'shake', 'ears'], eleph: ['flap', 'curl', 'look', 'flap', 'step'], chimp: ['look', 'scratch', 'yawn', 'sniff', 'look'],
};

/** 叫一聲 */
export const CALL = {
  bear: {d: 3.0, f(t, s, P, R) { const e = env(t, 3.0, 0.5, 0.8), n = e * Math.sin(t * 30); P.jaw += 0.42 * e + 0.02 * n; P.np += (R.up * 0.35) * e; P.hp += 0.05 * e + 0.006 * n; P.ny += s * 0.16 * Math.sin(t * 1.6) * e; P.breath += 1.8 * e; P.earR -= 0.4 * e; P.earL -= 0.4 * e; }},
  capy: {d: 2.4, f(t, s, P, R) { const e = env(t, 2.4, 0.4, 0.6); let b = 0; for (let i = 0; i < 5; i++) b += hit(t, 0.4 + i * 0.32, 0.06, 0.14); P.jaw += 0.14 * b; P.np += R.up * 0.6 * e; P.hp += 0.05 * b; P.earR += 0.2 * b; P.earL += 0.2 * b; P.breath += 0.8 * b; }},
  eleph: {d: 3.0, f(t, s, P, R) { const e = env(t, 3.0, 0.6, 0.9), n = e * Math.sin(t * 26); P.kp += 1.75 * e; P.kc += 1.15 * e + 0.05 * n; P.np += R.up * 1.3 * e; P.jaw += 0.34 * e; P.earF += 0.75 * e; P.ty += 0.8 * e; P.tp -= 0.4 * e; P.breath += 1.6 * e; P.hr += s * 0.05 * Math.sin(t * 4) * e; }},
  chimp: {d: 4.4, f(t, s, P, R) { const e = env(t, 4.4, 0.5, 0.7), q = t < 3.2 ? 0.5 - 0.5 * Math.cos(2 * Math.PI * (t * 1.1 + t * t * 0.42)) : 1, big = sm((t - 3.0) / 0.4) * sm((4.3 - t) / 0.4); P.pout += 0.15 * e * (1 - 0.7 * big) * (0.55 + 0.45 * q); P.jaw += (0.07 + 0.10 * q) * e + 0.42 * big; P.np += (0.28 + 0.12 * q) * e * R.up * 2; P.hp += 0.10 * e; P.breath += 1.4 * q * e; P.y += 0.012 * q * e; P.br += s * 0.05 * Math.sin(t * 5) * e; }},
};

// 拿手好戲：d 幾秒、hits 在第幾秒有聲音、f 姿勢
export const BEST = {
  // 北極熊：用後腳站起來，聞一聞遠方，再放下來
  bear: {d: 6.6, hits: [5.42], f(t, s, P, R, H) {
    const cr = hit(t, 0.45, 0.4, 0.4), up = sm((t - 0.4) / 1.25) * sm((5.45 - t) / 0.75), lk = up * Math.sin((t - 1.5) * 1.7) * sm((t - 1.4) / 0.6), land = hit(t, 5.5, 0.12, 0.7), sn = up * Math.sin(t * 9) * (Math.sin(t * 2) > 0 ? 1 : 0.2);
    P.y += (-0.10 * cr + 0.10 * up - 0.10 * land) * H; P.x += (-0.10 * cr - 0.02 * up) * H; P.pitch += -0.10 * cr + 1.02 * up - 0.05 * land; P.bp += 0.38 * up; P.np += -0.40 * up; P.hp += -0.62 * up + 0.03 * sn; P.hy += 0.55 * lk; P.ny += 0.30 * lk; P.by += 0.05 * lk;
    for (const i of [1, 3]) Object.assign(P.legs[i], {h: sm((t - 0.55) / 0.55) * sm((5.42 - t) / 0.42),
      // 前腳離地後屈腕下垂，抵銷胸腔抬起帶來的旋轉。
      hx: -.56 + .048 * Math.sin(t * 1.9 + i), hy: -.54 + .036 * lk, hz: .11, hm: -1.40 * up - 1.04 + .07 * Math.sin(t * 2.3 + i), eo: .27});
    for (const i of [0, 2]) { P.legs[i].z += (i ? -1 : 1) * 0.10 * H * up; P.legs[i].x += 0.10 * H * up; }
  }},
  // 水豚：泡到水裡，只露出頭和背（往下沉在 vehicle.js）
  capy: {d: 8.6, hits: [], f(t, s, P, R, H) {
    const e = sm((t - 1.2) / 1.0) * sm((7.2 - t) / 0.9), up = t > 7.1 ? env(t - 7.1, 1.5, 0.2, 0.7) : 0, w = t * 24, pd = e * 0.9;
    P.np += 0.38 * e; P.hp += -0.10 * e; P.y += 0.02 * H * Math.sin(t * 1.9) * e; P.pitch += 0.05 * e + 0.015 * Math.sin(t * 1.9 + 1) * e; P.ny += s * 0.30 * Math.sin((t - 1.5) * 0.9) * e; const f = (q) => hit(t, q, 0.07, 0.16); P.earR += 0.6 * (f(3.0) + f(3.3) + f(5.6)); P.earL += 0.6 * (f(4.1) + f(5.5) + f(5.8));
    for (let i = 0; i < 4; i++) { P.legs[i].x += 0.16 * H * Math.sin(t * 4.2 + i * 1.6) * pd; P.legs[i].y += 0.12 * H * (1 + Math.cos(t * 4.2 + i * 1.6)) * pd; }
    P.hr += 0.36 * up * Math.sin(w); P.br += 0.16 * up * Math.sin(w - 1.2); P.roll += 0.06 * up * Math.sin(w - 2); P.earR += 0.6 * up * Math.sin(w); P.earL -= 0.6 * up * Math.sin(w);
  }},
  // 大象：鼻子吸滿水，舉高，往背上噴
  eleph: {d: 6.4, hits: [2.75], f(t, s, P, R, H) {
    const dn = hit(t, 1.0, 0.8, 0.9), up = sm((t - 1.5) / 1.1) * sm((5.9 - t) / 1.2), sp = sm((t - 2.7) / 0.2) * sm((4.7 - t) / 0.4);
    P.kp += 0.10 * dn + 3.0 * up; P.kc += 0.75 * dn + (-0.25 + 0.06 * Math.sin(t * 17) * sp) * up; P.ky += s * 0.10 * Math.sin(t * 1.4) * up; P.np += -0.06 * dn + 0.20 * up; P.hp += 0.06 * up; P.jaw += 0.16 * up; P.earF += (0.25 + 0.30 * Math.sin(t * 5)) * up; P.ty += 0.7 * Math.sin(t * 3) * up; P.breath += 1.5 * dn + sp; P.pitch += 0.015 * up; void H;
  }},
  // 黑猩猩：半站起來，兩手輪流敲大樹的板根，咚咚咚
  chimp: {d: 5.6, hits: [1.30, 1.55, 1.80, 2.05, 2.55, 2.80, 3.05, 3.30, 3.80, 4.05], f(t, s, P, R, H) {
    const up = sm((t - 0.2) / 0.7) * sm((5.4 - t) / 0.8);
    P.pitch += 0.52 * up; P.y += 0.16 * H * up; P.x += 0.04 * H * up; P.bp += 0.14 * up; P.np -= 0.34 * up; P.hp -= 0.22 * up; P.pout += 0.10 * up * (0.5 + 0.5 * Math.sin(t * 7)); P.jaw += 0.10 * up;
    this.hits.forEach((q, i) => { const k = hit(t, q, 0.10, 0.16); P.br += (i % 2 ? 1 : -1) * 0.05 * k; P.y -= 0.02 * H * k; });
    for (const [n, i] of [[0, 1], [1, 3]]) { let b = 0; this.hits.forEach((q, j) => { if (j % 2 === n) b = Math.max(b, hit(t, q, 0.17, 0.20)); }); Object.assign(P.legs[i], {h: sm((t - 0.35) / 0.5) * sm((5.2 - t) / 0.6), hx: 0.30 + 0.24 * b, hy: -0.34 - 0.62 * b, hz: -0.06, hm: 0.7 - 0.5 * b, eo: 0.45}); }
  }},
};
