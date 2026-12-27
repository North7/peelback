// 骨架：43 根骨頭，自己算每一根的位置（腳才能固定在地上）。單位是場景單位，x 往前、y 往上、z 往右；角度是弧度。
import * as THREE from 'three';

// 0 骨盆、1–3 身體、4–5 脖子、6 頭、7 下巴、8–10 尾巴、11–14 右後腳、15–18 左後腳、19–23 右前腳（肩胛、上臂、前臂、手、手指）、24–28 左前腳、29–36 象鼻、37–38 右耳、39–40 左耳、41 上唇、42 下唇
export const NB = 43;
const HIND = [11, 15], FORE = [19, 24];
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = Qn(), q2 = Qn(), a = V(), b = V(), c = V(), d = V(), e = V(), g = V(), m4 = new THREE.Matrix4(), s3 = V();

/** 一個姿勢，全部歸零。legs 順序：右後、右前、左後、左前 */
export const pose0 = () => ({
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, // 骨盆（整個身體）
  by: 0, bp: 0, br: 0, // 身體前半往旁邊、往上下彎、扭
  ny: 0, np: 0, hy: 0, hp: 0, hr: 0, jaw: 0, pout: 0, // 脖子、頭、嘴巴張開、噘嘴
  ty: 0, tp: 0, // 尾巴
  earL: 0, earR: 0, earF: 0, // 耳朵：各自動、一起往前張
  kp: 0, kc: 0, ky: 0, kt: 0, kw: 0, kq: 0, // 象鼻：上面抬、尖端捲、左右、尖端左右、波浪大小和相位
  breath: 0,
  // x y z 腳移到哪、m 腳掌轉、t 腳趾；h 0＝踩地 1＝手由身體帶著，hx hy hz 手在胸口前面的哪裡（手臂長度的幾倍）、hm 手掌轉、eo 手肘往外張
  legs: [0, 1, 2, 3].map(() => ({x: 0, y: 0, z: 0, m: 0, t: 0, load: 0, swing: 0, stride: 0, h: 0, hx: 0, hy: 0, hz: 0, hm: 0, eo: 0})),
});
const PHASE = new Set(['kq']);
export const addPose = (P, q, k) => {
  for (const n in q) {
    if (n === 'legs') q.legs.forEach((l, i) => { const o = P.legs[i]; for (const f in l) if (f === 'hx' || f === 'hy' || f === 'hz' || f === 'hm' || f === 'eo') l.h && (o[f] = l[f]); else o[f] += l[f] * k; });
    else if (PHASE.has(n)) q[n] && (P[n] = q[n]);
    else P[n] += q[n] * k;
  }
};
export const scalePose = (P, k) => {
  if (k > 0.999) return;
  for (const n in P) if (n === 'legs') for (const l of P.legs) { for (const f of ['x', 'y', 'z', 'm', 't', 'h', 'load', 'swing', 'stride']) l[f] *= k; } else if (!PHASE.has(n)) P[n] *= k;
};

export class Rig {
  constructor() {
    this.pos = Array.from({length: NB}, V);
    this.rot = Array.from({length: NB}, Qn);
    this.M = Array.from({length: NB}, () => new THREE.Matrix4());
    this.J = Array.from({length: NB}, V);
    this.S = new Float32Array(NB).fill(1); // 每根骨頭放大幾倍（寶寶用）
    this.fat = new Float32Array(NB).fill(1);
    this.frame = 0;
    const bones = Array.from({length: NB}, () => new THREE.Bone()), sk = (this.skeleton = new THREE.Skeleton(bones));
    let seen = -1;
    sk.update = () => {
      if (seen === this.frame) return;
      seen = this.frame;
      for (let i = 0; i < NB; i++) this.M[i].toArray(sk.boneMatrices, i * 16);
      if (sk.boneTexture) sk.boneTexture.needsUpdate = true;
    };
    const cbt = sk.computeBoneTexture.bind(sk);
    sk.computeBoneTexture = () => (cbt(), (seen = -1), sk.update(), sk);
  }
  /** 換一副骨架：joints 每根骨頭的轉軸；ear 耳朵繞著哪個方向搧；hang 尾巴是不是垂下來的 */
  set(joints, {earUp, hang}) {
    for (let i = 0; i < NB; i++) this.J[i].fromArray(joints[i]);
    this.eR = new THREE.Vector3(...earUp).normalize();
    this.eL = new THREE.Vector3(earUp[0], earUp[1], -earUp[2]).normalize();
    this.hang = hang;
    this.solve(pose0());
  }
  put(i) {
    const s = this.S[i], f = s * this.fat[i];
    m4.compose(this.pos[i], this.rot[i], s3.set(s, f, f));
    this.M[i].copy(m4).multiply(m4.makeTranslation(-this.J[i].x, -this.J[i].y, -this.J[i].z));
  }
  // 沿骨軸以外的方向加厚，兩個關節的位置不變。皮膚、毛根和透視肌肉使用同一組矩陣。
  flex(i, amount) {
    if (!amount) return;
    const axis = a.copy(this.J[i+1]).sub(this.J[i]).normalize();
    const {x, y, z} = axis, p = this.J[i], s = amount;
    const t = b.copy(axis).multiplyScalar(axis.dot(p)).sub(p).multiplyScalar(s);
    this.M[i].multiply(m4.set(
      1+s*(1-x*x), -s*x*y, -s*x*z, t.x,
      -s*x*y, 1+s*(1-y*y), -s*y*z, t.y,
      -s*x*z, -s*y*z, 1+s*(1-z*z), t.z,
      0, 0, 0, 1));
  }
  at(p, i, out) { return out.copy(this.J[i]).sub(this.J[p]).multiplyScalar(this.S[p]).applyQuaternion(this.rot[p]).add(this.pos[p]); }
  child(p, i, yaw, pitch, roll = 0) {
    this.at(p, i, this.pos[i]);
    this.rot[i].copy(this.rot[p]).multiply(q1.setFromAxisAngle(Y, yaw)).multiply(q1.setFromAxisAngle(Z, pitch));
    if (roll) this.rot[i].multiply(q1.setFromAxisAngle(X, roll));
    this.put(i);
  }
  spin(p, i, axis, ang) {
    this.at(p, i, this.pos[i]);
    this.rot[i].copy(this.rot[p]).multiply(q1.setFromAxisAngle(axis, ang));
    this.put(i);
  }
  /** 骨頭 i 帶著的一點（沒動之前的位置 p）現在在哪 */
  carry(i, p, out) { return out.set(...p).applyMatrix4(this.M[i]); }
  solve(P) {
    const {J, S, pos, rot} = this;
    this.frame++;
    this.fat[2] = this.fat[3] = 1 + 0.012 * P.breath;
    this.fat[1] = 1 + 0.008 * P.breath;
    const y0 = (J[0].y - J[11].y) * S[0] + (J[11].y - J[14].y) * S[11] + J[14].y * S[14];
    pos[0].set(J[0].x * S[0] + P.x, y0 + P.y, P.z);
    rot[0].setFromAxisAngle(Y, P.yaw).multiply(q1.setFromAxisAngle(Z, P.pitch)).multiply(q1.setFromAxisAngle(X, P.roll));
    this.put(0);
    for (let i = 1; i < 4; i++) this.child(i - 1, i, P.by / 3, P.bp / 3, P.br / 3);
    this.child(3, 4, P.ny * 0.5, P.np * 0.5);
    this.child(4, 5, P.ny * 0.5, P.np * 0.5);
    this.child(5, 6, P.hy, P.hp, P.hr);
    this.child(6, 7, 0, -P.jaw);
    for (const [i, p] of [[41, 6], [42, 7]]) { // 噘嘴：上下嘴唇一起往前
      this.child(p, i, 0, 0);
      if (P.pout) (pos[i].add(a.set(P.pout, i === 41 ? -P.pout * 0.18 : P.pout * 0.35, 0).multiplyScalar(S[p]).applyQuaternion(rot[p])), this.put(i));
    }
    for (let i = 0; i < 3; i++) this.child(i ? 7 + i : 0, 8 + i, this.hang ? 0 : P.ty * [0.3, 0.35, 0.35][i], P.tp * [0.4, 0.3, 0.3][i], this.hang ? -P.ty * [0.4, 0.35, 0.25][i] : 0);
    for (const [i, ax, v] of [[37, this.eR, P.earR + P.earF], [39, this.eL, -P.earL - P.earF]]) (this.spin(6, i, ax, v * 0.65), this.spin(i, i + 1, ax, v * 0.45));
    for (let i = 0; i < 8; i++) {
      const u = i / 7, up = Math.max(0, 1 - u * 1.35) / 2.9, tip = Math.max(0, u - 0.18) / 3.1;
      this.child(i ? 28 + i : 6, 29 + i, 0, P.kp * up + P.kc * tip + P.kw * Math.sin(P.kq - i * 0.7) * (0.25 + 0.75 * u), 0);
      const s = P.ky * up + P.kt * tip + P.kw * 0.6 * Math.sin(P.kq * 0.63 - i * 0.6 + 1) * (0.25 + 0.75 * u); // 垂著的鼻子左右擺：繞著前後軸轉
      if (s) (rot[29 + i].multiply(q1.setFromAxisAngle(X, s)), this.put(29 + i));
    }
    for (let k = 0; k < 4; k++) {
      const fore = k % 2 === 1, T = P.legs[k], sd = k < 2 ? 1 : -1, root = (fore ? FORE : HIND)[k >> 1];
      let h = root, top = 0;
      if (fore) { // 肩胛骨跟著腳前後滑一點，走路的時候背上看得到
        const sw = THREE.MathUtils.clamp(T.x / Math.max(0.2, this.arm(k)), -0.5, 0.5);
        this.child(3, root, 0, sw * .40 * (1 - T.h) + T.h * 0.20, 0);
        h = root + 1;
        top = root;
      }
      this.at(top, h, pos[h]);
      const drive = T.stride * (1-T.h);
      pos[h].x += T.x * (fore ? .10 : .085) * drive;
      pos[h].y += this.arm(k) * (.022*T.swing - .013*T.load);
      const s = S[h], B = pos[h + 3];
      B.set(this.fx(k) + T.x, J[h + 3].y * S[h + 3] + T.y, J[h].z * S[top] + (J[h + 3].z - J[h].z) * s + T.z);
      rot[h + 2].setFromAxisAngle(Z, T.m);
      if (T.h > 0.001) { // 手離開地面：由胸口帶著
        const l = this.arm(k);
        g.set(T.hx * l, T.hy * l, T.hz * l * sd).applyQuaternion(rot[3]).add(pos[h]);
        B.lerp(g, T.h);
        rot[h + 2].slerp(q2.copy(rot[3]).multiply(q1.setFromAxisAngle(Z, T.hm)), T.h);
      }
      const A = pos[h + 2].copy(J[h + 2]).sub(J[h + 3]).multiplyScalar(s).applyQuaternion(rot[h + 2]).add(B);
      rot[h + 3].copy(rot[h + 2]).multiply(q1.setFromAxisAngle(Z, T.t - (T.h > 0.001 ? 0 : T.m)));
      a.copy(J[h + 1]).sub(J[h]).multiplyScalar(s); b.copy(J[h + 2]).sub(J[h + 1]).multiplyScalar(s);
      const l1 = a.length(), l2 = b.length();
      c.copy(J[h + 2]).sub(J[h]).multiplyScalar(s);
      e.copy(A).sub(pos[h]);
      let L = e.length();
      const max = (l1 + l2) * 0.997, min = Math.abs(l1 - l2) + 0.12 * (l1 + l2);
      if (L > max || L < min) {
        // 接近伸直時由肩帶或髖部補足距離，落腳點留在原來的位置。
        const length = THREE.MathUtils.clamp(L, min, max);
        const excess = 1 - length / Math.max(1e-6, L);
        pos[h].addScaledVector(e, excess * drive);
        B.addScaledVector(e, -excess * (1 - drive));
        A.addScaledVector(e, -excess * (1 - drive));
        e.subVectors(A, pos[h]);
        L = length;
      }
      const u0 = d.copy(c).normalize(), pole = c.copy(a).addScaledVector(u0, -a.dot(u0)).normalize();
      if (T.eo) (pole.z += T.eo * sd, pole.normalize());
      q2.setFromUnitVectors(u0, e.normalize());
      pole.applyQuaternion(q2).addScaledVector(e, -pole.dot(e)).normalize();
      const k1 = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hh = Math.sqrt(Math.max(0, l1 * l1 - k1 * k1));
      const K = pos[h + 1].copy(pos[h]).addScaledVector(e, k1).addScaledVector(pole, hh);
      rot[h].setFromUnitVectors(a.normalize(), d.copy(K).sub(pos[h]).normalize());
      rot[h + 1].setFromUnitVectors(b.normalize(), d.copy(A).sub(K).normalize());
      for (let i = 0; i < 4; i++) this.put(h + i);
      const tone = this.hang ? .55 : 1; // 象腿的厚皮讓肌肉輪廓較不明顯
      this.flex(h, tone * (.048*T.load + .031*T.swing));
      this.flex(h+1, tone * (.026*T.load + .043*T.swing));
    }
  }
  /** 手臂多長（肩膀到手腕） */
  arm(k) { const h = k % 2 ? FORE[k >> 1] + 1 : HIND[k >> 1], {J, S} = this; return (J[h].distanceTo(J[h + 1]) + J[h + 1].distanceTo(J[h + 2])) * S[h]; }
  /** 腳掌平常踩在哪（照身體不動時往下），身體前後晃的時候腳不跟著動 */
  fx(k) {
    const {J, S} = this, fore = k % 2 === 1, r = (fore ? FORE : HIND)[k >> 1], x = (i, p) => (J[i].x - J[p].x) * S[p], h = fore ? r + 1 : r;
    return J[0].x * S[0] + (fore ? x(1, 0) + x(2, 1) + x(3, 2) + x(r, 3) + x(h, r) : x(h, 0)) + (J[h + 3].x - J[h].x) * S[h];
  }
  foot(k) { const h = k % 2 ? FORE[k >> 1] + 1 : HIND[k >> 1]; return [this.fx(k), this.J[h + 3].z]; }
}
