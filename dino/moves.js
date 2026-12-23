// 恐龍怎麼動：走路的步伐、站著時會做的事、每一種的絕招。只算角度和位移，套到骨架上在 rig.js。
// 走路方式照足跡化石和現在的大動物推想：兩隻腳的左右輪流；四隻腳的一次抬一隻，後腳先、同一邊的前腳接著。
const c01 = (k) => Math.min(1, Math.max(0, k));
export const sm = (k) => ((k = c01(k)), k * k * (3 - 2 * k));
/** 漸入漸出：t 秒，總長 d，頭尾各花 a、b 秒 */
const env = (t, d, a = 0.4, b = 0.5) => sm(t / a) * sm((d - t) / b);
/** 一下子：在 t0 達到最高，前面花 a 秒、後面花 b 秒 */
const hit = (t, t0, a, b) => (t < t0 ? sm((t - t0 + a) / a) : sm((t0 + b - t) / b));

// T 一個循環幾秒（越大隻越慢）、s 腳踩著時往後推多遠（屁股高的幾倍）、duty 踩地的時間占幾成、lift 抬多高、sway 左右晃、bob 上下、roll／yaw 身體斜和扭、m 腳跟抬多少、head 頭跟著點
export const GAIT = {
  trex: {T: 1.55, s: 0.42, duty: 0.62, lift: 0.15, sway: 0.10, bob: 0.045, roll: 0.05, yaw: 0.075, m: 1, head: 0.045, tail: 0.10},
  trike: {T: 1.75, s: 0.36, duty: 0.68, lift: 0.10, sway: 0.06, bob: 0.025, roll: 0.04, yaw: 0.04, m: 0.6, head: 0.05, tail: 0.10},
  stego: {T: 1.9, s: 0.32, duty: 0.70, lift: 0.09, sway: 0.06, bob: 0.02, roll: 0.045, yaw: 0.05, m: 0.55, head: 0.06, tail: 0.13},
  brachio: {T: 2.7, s: 0.34, duty: 0.70, lift: 0.08, sway: 0.05, bob: 0.02, roll: 0.03, yaw: 0.03, m: 0.45, head: 0.06, tail: 0.10},
  raptor: {T: 0.72, s: 0.46, duty: 0.56, lift: 0.20, sway: 0.03, bob: 0.05, roll: 0.03, yaw: 0.05, m: 1.15, head: 0.05, tail: 0.05},
  ankylo: {T: 1.6, s: 0.34, duty: 0.70, lift: 0.10, sway: 0.05, bob: 0.02, roll: 0.05, yaw: 0.05, m: 0.55, head: 0.05, tail: 0.14},
};
/** 走一個循環前進多少（屁股高的幾倍） */
export const stride = (G) => G.s / G.duty;
const PH2 = [0, 0, 0.5, 0.5], PH4 = [0, 0.27, 0.5, 0.77]; // 右後、右前、左後、左前
export const phases = (free) => (free ? PH2 : PH4);

/** 一隻腳在循環裡的哪裡（p 0～1）。x 前後、y 高、m 腳跟抬多少、t 腳趾翹多少 */
export function footAt(p, G, H, out) {
  const s = G.s * H;
  if (p < G.duty) {
    const u = p / G.duty;
    out.x = s * (0.5 - u);
    out.y = 0;
    out.m = (0.10 * (1 - u) - 0.50 * sm((u - 0.45) / 0.55) - 0.08 * u) * G.m;
    out.t = 0.048 * (1 - sm(u / 0.14)) * G.m;
  } else {
    const v = (p - G.duty) / (1 - G.duty);
    // 前擺和踩地交界處的水平速度相同。離地後先收腳，落地前伸直，垂直速度收回零。
    const h = 16 * v*v * (1-v)*(1-v) * (1.24 - .48*v);
    out.x = s * (sm(v) - 0.5 + (sm(v)-v) * (1-G.duty)/G.duty);
    out.y = G.lift * H * h;
    out.m = (-0.58 * (1 - sm(v * 1.25)) - 0.35 * h * (1 - v) + 0.10 * sm(v)) * G.m;
    out.t = (-0.60 * sm((v-.06)/.37) * sm((.79-v)/.36) + 0.048 * sm((v - 0.7) / 0.3)) * G.m;
  }
  return out;
}
const F = {};
/** 走路的整個姿勢加進 P。w 走了幾成、H 屁股高 */
export function walkAt(P, ph, G, H, w, free, lead) {
  const W = 2 * Math.PI, off = phases(free), mid = G.duty / 2;
  for (let k = 0; k < 4; k++) {
    if (free && k % 2) continue;
    const p = ((ph + off[k]) % 1 + 1) % 1;
    footAt(p, G, H, F);
    const L = P.legs[k];
    // 承重、後蹬和回收各有自己的峰值，腳掌離地後小腿仍短暫出力。
    const u = p / G.duty, v = (p-G.duty)/(1-G.duty);
    L.load = w * sm(u/.21) * sm((1-u)/.36) * (.74 + .26 * hit(u,.24,.24,.39));
    L.drive = w * hit(p, G.duty*.79, G.duty*.54, G.duty*.21+(1-G.duty)*.17);
    L.swing = w * hit(v,.43,.51,.55);
    L.plant = w * hit(u,.12,.12,.28);
    L.x += F.x * w; L.y += F.y * w; L.m += F.m * w * (k % 2 ? -0.35 : 1); L.t += F.t * w * (k % 2 ? 0.7 : 1);
    if (free) L.z -= Math.sign(k < 2 ? 1 : -1) * 0.05 * H * w; // 兩隻腳的走路時腳往中間踩
  }
  const c = Math.cos(W * (ph - mid)), c2 = Math.cos(2 * W * (ph - mid));
  P.z += G.sway * H * c * w * (free ? 1 : 0.7);
  P.roll += G.roll * c * w * (free ? -0.6 : 0.8);
  P.yaw += G.yaw * Math.cos(W * (ph - 0.02)) * w;
  P.y += (G.bob * (free ? 1 : 0.6) * c2 - (free ? 0.045 : 0.02)) * H * w;
  // 重心跟著落地腳下沉，胸腔和骨盆錯開，讓前後腳各自吸收衝擊。
  const rear = P.legs[0].plant + P.legs[2].plant, front = P.legs[1].plant + P.legs[3].plant;
  P.y -= H * ((free ? .012 : .008) * rear + (G === GAIT.brachio ? .011*w : 0));
  P.bp += free ? .012*rear : .012*rear - .019*front;
  P.pitch += (free ? -0.025 : 0) * w + 0.012 * c2 * w;
  P.by -= G.yaw * 1.3 * Math.cos(W * (ph - 0.02)) * w;
  P.ny -= G.yaw * 0.5 * Math.cos(W * (ph - 0.08)) * w;
  P.np += G.head * Math.cos(2 * W * (ph - mid - 0.1)) * w;
  P.hp -= G.head * 0.9 * Math.cos(2 * W * (ph - mid - 0.1)) * w;
  P.wave += G.tail * w * 0.85;
  P.wp = -W * ph + 1.2;
  P.arm += 0.09 * Math.cos(2 * W * (ph - 0.1)) * w;
  void lead;
}

// 每一種頭低到地上要彎多少（[身體, 脖子, 頭]），還有脖子能左右轉多少
export const REACH = {
  trex: {low: [-0.30, -0.95, 0.10], turn: 0.75, up: 0.45}, trike: {low: [-0.05, -0.30, -0.10], turn: 0.45, up: 0.30}, stego: {low: [-0.03, -0.42, 0.12], turn: 0.75, up: 0.55},
  brachio: {low: [-0.10, -2.05, -0.10], turn: 0.95, up: 0.10}, raptor: {low: [-0.42, -1.05, 0.35], turn: 1.15, up: 0.35}, ankylo: {low: [-0.02, -0.28, 0.02], turn: 0.55, up: 0.40},
};
// 站著會做的事。(t 第幾秒, s 往哪一邊 ±1, P 姿勢, R 這一種能彎多少, k 種類, H 屁股高)
export const ACTS = {
  look: {d: 4.6, f(t, s, P, R) {
    const a = env(t, 2.3, 0.6, 0.7), b = t > 2 ? env(t - 2, 2.6, 0.7, 0.7) : 0;
    P.ny += s * R.turn * (a - 0.85 * b);
    P.hy += s * 0.28 * (a - 0.85 * b);
    P.by += s * 0.08 * (a - b);
    P.hr += s * 0.10 * b;
    P.np += 0.10 * a + 0.05 * b;
    P.ty -= s * 0.25 * (a - b);
  }},
  sniff: {d: 5.2, f(t, s, P, R) {
    const e = env(t, 5.2, 1.2, 1.1), n = e * Math.sin(t * 7) * (Math.sin(t * 1.7) > -0.2 ? 1 : 0.2);
    P.pitch += R.low[0] * e; P.np += R.low[1] * 0.92 * e; P.hp += R.low[2] * e + 0.035 * n;
    P.ny += s * 0.28 * e * Math.sin(t * 1.3);
    P.tp += -R.low[0] * 0.8 * e;
    P.jaw += 0.04 * e;
  }},
  yawn: {d: 3.8, f(t, s, P, R) {
    const e = env(t, 3.8, 1.1, 0.9);
    P.jaw += 0.62 * e; P.np += R.up * 0.5 * e; P.hp += 0.22 * e; P.hr += s * 0.12 * e; P.tp += 0.12 * e; P.breath += 1.6 * e;
  }},
  shake: {d: 1.7, f(t, s, P) {
    const e = env(t, 1.7, 0.25, 0.8), w = t * 21;
    P.hy += 0.20 * e * Math.sin(w); P.hr += 0.22 * e * Math.sin(w + 0.7); P.ny += 0.16 * e * Math.sin(w - 0.7); P.by += 0.03 * e * Math.sin(w - 1.6); P.wave += 0.04 * e; P.wp = w * 0.6;
  }},
  tail: {d: 3.4, f(t, s, P) {
    const e = env(t, 3.4, 0.6, 0.8);
    P.wave += 0.17 * e; P.wp = t * 4.2 * s; P.tp += 0.10 * e; P.yaw += 0.03 * e * Math.sin(t * 4.2);
  }},
  step: {d: 3.0, f(t, s, P, R, k, H) { // 換腳站、刨一刨地
    const e = env(t, 3.0, 0.4, 0.5), a = s > 0 ? 0 : 2, quad = !(k === 'trex' || k === 'raptor'), i = quad ? a + 1 : a, u = Math.max(0, Math.sin(t * (quad ? 5.2 : 3.6))) * e;
    const L = P.legs[i];
    L.y += (quad ? 0.10 : 0.16) * H * u; L.x += (quad ? 0.14 * Math.cos(t * 5.2) : 0.05) * H * e * (quad ? 1 : u); L.t -= 0.5 * u; L.m -= 0.3 * u * (quad ? -0.6 : 1);
    P.z -= s * 0.05 * H * e; P.np += (quad ? -0.12 : 0.04) * e;
  }},
  stretch: {d: 4.0, f(t, s, P, R) {
    const e = env(t, 4.0, 1.2, 1.0);
    P.pitch += -0.10 * e; P.np += R.up * 0.8 * e; P.hp += 0.06 * e; P.tp += 0.40 * e; P.jaw += 0.14 * e * sm(t - 1); P.arm += 0.4 * e; P.ty += s * 0.15 * e;
  }},
};
export const ACT_IDS = Object.keys(ACTS);

/** 吼叫：很多科學家覺得恐龍可能是閉著嘴、鼓起脖子發出低低的聲音，像鱷魚和鴕鳥 */
export const ROAR = {d: 3.6, f(t, s, P, R, k) {
  const e = env(t, 3.6, 0.7, 0.8), n = e * Math.sin(t * 34);
  P.pitch += (k === 'brachio' ? 0.01 : 0.05) * e; P.np += (0.16 + R.up * 0.35) * e; P.hp += -0.06 * e + 0.008 * n; P.jaw += 0.10 * e + 0.02 * n; P.bulge += 1.4 * e + 0.25 * n; P.tp += 0.12 * e; P.breath += 1.5 * e; P.ny += s * 0.16 * Math.sin(t * 1.5) * e;
}};

// 絕招：d 幾秒、hits 在第幾秒有聲音、f 姿勢
export const BEST = {
  // 暴龍：往前踏、張大嘴、用力咬下去再甩一甩
  trex: {d: 3.4, hits: [1.28], f(t, s, P, R, k, H) {
    const back = hit(t, 0.7, 0.6, 0.45), go = hit(t, 1.3, 0.45, 1.5), open = hit(t, 1.08, 0.75, 0.2), sh = t > 1.4 ? env(t - 1.4, 1.3, 0.2, 0.6) : 0;
    P.x += (-0.10 * back + 0.30 * go) * H; P.y -= 0.10 * H * go; P.pitch += 0.13 * back - 0.26 * go; P.np += 0.45 * back - 0.40 * go; P.hp += 0.18 * back + 0.10 * go; P.jaw += 0.98 * open;
    P.hy += 0.30 * sh * Math.sin(t * 15); P.ny += 0.22 * sh * Math.sin(t * 15 - 0.6); P.tp += 0.30 * go; P.wave += 0.05 * sh; P.wp = t * 15; P.arm += 0.4 * go;
    const st = sm((t - 0.85) / 0.4) * sm((3.35 - t) / 0.7); P.legs[0].x += 0.30 * H * st; P.legs[0].y += 0.12 * H * (Math.sin(Math.PI * c01((t - 0.85) / 0.4)) + Math.sin(Math.PI * c01((t - 2.65) / 0.7))); P.legs[2].m -= 0.35 * go;
  }},
  // 三角龍：低頭把角對準前面，衝一步，再往上頂
  trike: {d: 3.6, hits: [1.65], f(t, s, P, R, k, H) {
    const low = hit(t, 0.95, 0.8, 0.75), up = hit(t, 1.8, 0.4, 1.4), go = sm((t - 1.0) / 0.45) * sm((3.5 - t) / 1.1);
    P.x += (-0.12 * low * (1 - go) + 0.26 * go) * H; P.np += -0.42 * low + 0.42 * up; P.hp += -0.30 * low + 0.32 * up; P.pitch += -0.05 * low + 0.02 * up; P.hr += s * 0.16 * up; P.tp += 0.2 * low; P.wave += 0.05; P.wp = t * 6;
    for (const [i, t0] of [[1, 0.35], [3, 0.62]]) { const u = hit(t, t0, 0.14, 0.16); P.legs[i].y += 0.10 * H * u; P.legs[i].x -= 0.10 * H * u; }
    P.legs.forEach((L, i) => { const a = c01((t - 1.0 - i * 0.05) / 0.35), b = c01((t - 2.4 - i * 0.12) / 0.45); L.x += 0.26 * H * (sm(a) - sm(b)); L.y += 0.10 * H * (Math.sin(Math.PI * a) + Math.sin(Math.PI * b)); });
  }},
  // 劍龍：屁股轉過去，帶刺的尾巴往旁邊甩
  stego: {d: 4.0, hits: [1.35, 2.55], f(t, s, P, R, k, H) {
    const e = env(t, 4.0, 0.7, 0.8), sw = -Math.cos(((t - 0.15) / 1.2) * Math.PI) * e;
    P.ty += s * 1.35 * sw; P.wave += 0.12 * e; P.wp = ((t - 0.4) / 1.2) * Math.PI * s; P.yaw -= s * 0.16 * sw; P.tp += 0.16 * e; P.by += s * 0.22 * sw; P.ny += s * 0.40 * sw; P.y -= 0.03 * H * e; P.np += 0.12 * e; P.roll += s * 0.04 * sw;
  }},
  // 腕龍：低頭找一找，再把脖子伸到最高，嚼樹葉
  brachio: {d: 7.0, hits: [4.35, 4.95, 5.55], f(t, s, P) {
    const low = hit(t, 1.9, 1.7, 1.6), up = sm((t - 3.0) / 1.0) * sm((7 - t) / 1.0), ch = up * Math.max(0, Math.sin((t - 4.05) * 10.4)) * (t > 4 && t < 6 ? 1 : 0.0);
    P.np += -1.25 * low + 0.10 * up; P.ny += s * 0.35 * low + s * 0.12 * up; P.hp += 0.10 * low + 0.18 * up; P.pitch += -0.02 * low + 0.01 * up; P.jaw += 0.10 * up + 0.26 * ch; P.tp += 0.12 * up; P.hy += 0.05 * ch * s;
  }},
  // 伶盜龍：蹲下、跳起來、兩隻腳的鐮刀爪往前
  raptor: {d: 2.7, hits: [0.62, 1.42], f(t, s, P, R, k, H) {
    const cr = hit(t, 0.5, 0.45, 0.2), a = c01((t - 0.62) / 0.78), air = Math.sin(Math.PI * a), land = hit(t, 1.48, 0.12, 0.6), on = t > 0.6 && t < 1.42 ? 1 : 0;
    P.y += (-0.26 * cr + 0.50 * air - 0.22 * land) * H; P.x += (-0.06 * cr + 0.22 * sm(a) * sm((2.6 - t) / 0.8)) * H; P.pitch += -0.10 * cr + 0.42 * air - 0.10 * land; P.np += 0.25 * cr - 0.25 * air; P.hp += -0.2 * air; P.tp += -0.1 * cr - 0.55 * air + 0.2 * land;
    P.arm += 0.75 * air; P.elbow += -0.5 * air; P.jaw += 0.42 * air; P.claw += -0.55 * cr * 0.3 - 0.85 * air;
    for (const i of [0, 2]) { const L = P.legs[i]; L.y += (0.46 + (i ? 0.08 : 0)) * H * air * on; L.x += (0.42 * air * on + 0.22 * sm(a) * sm((2.6 - t) / 0.5)) * H; L.t += 0.7 * air; L.m += 0.55 * air; if (t > 2.05) L.y += 0.08 * H * Math.sin(Math.PI * c01((t - 2.05 - (i ? 0.12 : 0)) / 0.42)); }
  }},
  // 甲龍：身體壓低，尾巴的大槌子左右甩
  ankylo: {d: 4.2, hits: [1.3, 2.4, 3.3], f(t, s, P, R, k, H) {
    const e = env(t, 4.2, 0.6, 0.7), sw = -Math.cos(((t - 0.2) / 1.05) * Math.PI) * e;
    P.ty += s * 1.15 * sw; P.wave += 0.09 * e; P.wp = ((t - 0.5) / 1.05) * Math.PI * s; P.yaw -= s * 0.13 * sw; P.y -= 0.12 * H * e; P.by += s * 0.12 * sw; P.ny += s * 0.25 * sw; P.tp += 0.05 * e; P.roll += s * 0.03 * sw;
  }},
};
