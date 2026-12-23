// 企鵝的動作：走路的步伐、站著時會做的事。只算角度和位移，套到模型上在 vehicle.js。
// 單位和模型一樣是公尺（站著 1.05 高），角度是弧度。x 往前、y 往上、z 往右。
const DEG = Math.PI / 180;
const c01 = (k) => Math.min(1, Math.max(0, k));
const sm = (k) => ((k = c01(k)), k * k * (3 - 2 * k));
/** 漸入漸出：t 秒，總長 d，頭尾各花 a、b 秒 */
const env = (t, d, a = 0.35, b = 0.4) => sm(t / a) * sm((d - t) / b);

// 每一種的走法：cad 一秒走幾個左右循環（越小隻腳步越快）、roll 左右搖幾度、lean 往前傾幾度、yaw 身體扭幾度
export const GAIT = {
  emperor: {spread: 0.095, stroke: 0.9, cad: 0.92, roll: 13, lean: 3, yaw: 10},
  king: {spread: 0.128, stroke: 0.99, cad: 1.0, roll: 12, lean: 3, yaw: 10},
  gentoo: {spread: 0.215, stroke: 1.18, cad: 1.18, roll: 13, lean: 5, yaw: 11},
  adelie: {spread: 0.244, stroke: 1.13, cad: 1.3, roll: 12, lean: 6, yaw: 12},
  african: {spread: 0.184, stroke: 1.09, cad: 1.28, roll: 12, lean: 6, yaw: 11},
  little: {spread: 0.19, stroke: 1.29, cad: 1.55, roll: 10, lean: 14, yaw: 10},
};
const STANCE = 0.6, STEP = 0.082, LIFT = 0.05; // 腳踩在地上的時間占幾成、踩著時往後推多遠（一半）、抬多高
/** 走一個循環前進多少（公尺） */
export const STRIDE = (2 * STEP) / STANCE;

/** 一隻腳：ph 走到第幾個循環；side 1＝右邊、-1＝左邊。回傳往前多少、抬多高、腳掌翹多少 */
export function footAt(ph, side, out, inPlace = false) {
  const p = (((ph + (side > 0 ? 0 : 0.5)) % 1) + 1) % 1;
  let x, y = 0, r = 0;
  if (p < STANCE) {
    const u = p / STANCE;
    x = STEP * (1 - 2 * u);
    r = 0.22 * (1 - sm(u / 0.16)) - 0.5 * sm((u - 0.74) / 0.26); // 腳跟先著地，最後腳跟離地、用腳尖推
  } else {
    const u = (p - STANCE) / (1 - STANCE);
    x = STEP * (2 * sm(u) - 1) + STRIDE * (1 - STANCE) * (sm(u)-u);
    y = LIFT * 16 * u*u * (1-u)*(1-u) * (1.20-.4*u);
    r = -0.5 + 0.72 * sm(u / 0.75);
  }
  if (inPlace) (x = 0), (r *= 0.5);
  out.x = x;
  out.y = y;
  out.r = r;
  out.p = p;
  return out;
}
/** 身體：重心移到踩地的那隻腳上，所以左右搖；另外扭一下、上下起伏 */
export function bodyAt(ph, G, out) {
  const w = 2 * Math.PI, c = Math.cos(w * (ph - STANCE / 2));
  const contact = ((ph % .5) + .5) % .5;
  const weight = sm(contact/.075)*sm((.19-contact)/.115);
  out.roll = G.roll * DEG * (c + 0.10 * Math.cos(3 * w * (ph - STANCE / 2)));
  out.side = 0.017 * c;
  out.yaw = G.yaw * DEG * Math.cos(w * (ph - 0.06));
  out.lift = .009*Math.cos(2*w*(ph-STANCE/2)) - .005*weight;
  out.lean = -G.lean * DEG + 0.025 * Math.cos(2 * w * ph);
  out.nod = .045*Math.cos(2*w*(ph-.12)) - .021*weight;
  return out;
}

export const zero = () => ({bend: 0, nod: 0, yaw: 0, tilt: 0, roll: 0, twist: 0, lean: 0, tall: 0, open: 0, march: 0, rate: 1});
// 站著會做的事。每個都是 (t, s, p)：t 第幾秒、s 往哪一邊（±1）、把要動多少加進 p
// bend 整條脖子抬／低、nod 只有頭點、yaw 轉頭、tilt 歪頭、roll／twist／lean 身體左右斜／扭／前後、tall 伸長、open 翅膀張開、march 原地踏步
export const ACTS = {
  look: {d: 4.2, f(t, s, p) {
    const a = env(t, 2.0, 0.4, 0.5), b = env(t - 1.85, 2.3, 0.5, 0.55) * (t > 1.85 ? 1 : 0);
    p.yaw += s * (0.95 * a - 0.85 * b);
    p.twist += s * (0.10 * a - 0.09 * b);
    p.nod += 0.14 * a - 0.10 * b;
    p.tilt += s * 0.12 * b;
  }},
  flap: {d: 2.7, f(t, s, p) {
    const e = env(t, 2.7, 0.3, 0.5);
    p.open += e * (1.05 + 0.5 * Math.sin(t * 19));
    p.bend += 0.38 * e;
    p.tall += 0.035 * e + 0.006 * e * Math.sin(t * 19 + 1);
    p.lean += 0.05 * e;
  }},
  shake: {d: 1.5, f(t, s, p) {
    const e = env(t, 1.5, 0.2, 0.7), w = t * 27;
    p.yaw += 0.42 * e * Math.sin(w);
    p.tilt += 0.16 * e * Math.sin(w + 0.8);
    p.twist += 0.11 * e * Math.sin(w - 0.9);
    p.open += e * (0.22 + 0.10 * Math.sin(w * 1.3));
    p.nod -= 0.18 * e;
  }},
  call: {d: 3.6, f(t, s, p) {
    const e = env(t, 3.6, 0.7, 0.8), n = e * Math.sin(t * 8);
    p.bend += 0.92 * e + 0.05 * n;
    p.nod += 0.12 * e;
    p.yaw += 0.16 * e * Math.sin(t * 4);
    p.tall += 0.03 * e;
    p.open += e * (0.62 + 0.12 * Math.sin(t * 6));
    p.lean += 0.04 * e;
  }},
  preen: {d: 4.6, f(t, s, p) {
    const e = env(t, 4.6, 0.7, 0.7), n = e * Math.sin(t * 12) * (Math.sin(t * 2.6) > -0.3 ? 1 : 0.2);
    p.yaw += s * 1.15 * e;
    p.nod -= 0.55 * e - 0.09 * n;
    p.bend -= 0.12 * e;
    p.twist += s * 0.08 * e;
    p.roll += s * 0.05 * e;
    p.open += 0.16 * e;
  }},
  peck: {d: 3.0, f(t, s, p) {
    const e = env(t, 3.0, 0.7, 0.7);
    p.bend -= 0.72 * e;
    p.nod -= 0.28 * e - 0.08 * e * Math.sin(t * 9);
    p.yaw += s * 0.25 * e * Math.sin(t * 1.6);
    p.lean -= 0.10 * e;
    p.open += 0.18 * e;
  }},
  march: {d: 3.0, f(t, s, p) {
    const e = env(t, 3.0, 0.35, 0.45);
    p.march += e;
    p.open += 0.22 * e;
    p.yaw += s * 0.2 * e;
  }},
  stretch: {d: 3.4, f(t, s, p) {
    const e = env(t, 3.4, 0.9, 0.7);
    p.open += 0.95 * e;
    p.bend += 0.3 * e;
    p.tall += 0.045 * e;
    p.lean -= 0.03 * e;
    p.tilt += s * 0.2 * e;
  }},
};
export const ACT_IDS = Object.keys(ACTS);
