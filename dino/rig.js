// 骨架：36 根骨頭，自己算每一根的位置（不用 three.js 的骨頭樹，腳才能固定在地上）。
// 單位是場景單位（每種大約 9 單位長），x 往前、y 往上、z 往右；角度是弧度。
import * as THREE from 'three';

// 0 骨盆、1–2 身體、3–7 脖子、8 頭、9 下巴、10–17 尾巴、18–21 右後腳、22–25 左後腳、26–29 右前腳、30–33 左前腳、34／35 鐮刀爪
export const NB = 36;
const LEGS = [18, 26, 22, 30]; // 右後、右前、左後、左前
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = Qn(), q2 = Qn(), a = V(), b = V(), c = V(), d = V(), e = V(), m4 = new THREE.Matrix4(), s3 = V();

/** 一個姿勢，全部歸零 */
export const pose0 = () => ({
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, // 骨盆（整個身體）
  by: 0, bp: 0, // 身體前半往旁邊、往上下彎
  ny: 0, np: 0, hy: 0, hp: 0, hr: 0, jaw: 0, // 脖子左右／上下、頭左右／上下／歪、嘴巴張開
  ty: 0, tp: 0, wave: 0, wp: 0, // 尾巴左右／上下、甩的幅度和相位
  arm: 0, elbow: 0, hand: 0, claw: 0, bulge: 0, breath: 0,
  legs: LEGS.map(() => ({x: 0, y: 0, z: 0, m: 0, t: 0, load: 0, drive: 0, swing: 0, plant: 0})),
});

export class Rig {
  constructor() {
    this.pos = Array.from({length: NB}, V);
    this.rot = Array.from({length: NB}, Qn);
    this.M = Array.from({length: NB}, () => new THREE.Matrix4());
    this.J = Array.from({length: NB}, V);
    this.S = new Float32Array(NB).fill(1); // 每根骨頭放大幾倍（寶寶用）
    this.fat = new Float32Array(NB).fill(1);
    this.frame = 0;
    // 給顯示卡的骨頭：內容由這裡寫，不讓 three.js 自己算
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
  /** 換一副骨架：joints 是每根骨頭的轉軸位置 */
  set(joints, free) {
    for (let i = 0; i < NB; i++) this.J[i].fromArray(joints[i]);
    this.free = free;
    this.solve(pose0());
  }
  put(i) {
    const s = this.S[i], f = s * this.fat[i];
    m4.compose(this.pos[i], this.rot[i], s3.set(i >= 3 && i <= 7 ? s : f, f, f));
    this.M[i].copy(m4).multiply(m4.makeTranslation(-this.J[i].x, -this.J[i].y, -this.J[i].z));
  }
  at(p, i, out) { return out.copy(this.J[i]).sub(this.J[p]).multiplyScalar(this.S[p]).applyQuaternion(this.rot[p]).add(this.pos[p]); }
  child(p, i, yaw, pitch, roll = 0) {
    this.at(p, i, this.pos[i]);
    this.rot[i].copy(this.rot[p]).multiply(q1.setFromAxisAngle(Y, yaw)).multiply(q1.setFromAxisAngle(Z, pitch));
    if (roll) this.rot[i].multiply(q1.setFromAxisAngle(X, roll));
    this.put(i);
  }
  solve(P) {
    const {J, S, pos, rot} = this;
    this.frame++;
    this.fat[1] = this.fat[2] = 1 + 0.012 * P.breath;
    for (let i = 3; i < 8; i++) this.fat[i] = 1 + P.bulge * [0.05, 0.10, 0.13, 0.10, 0.04][i - 3];
    // 骨盆多高：腳的長短變了（寶寶）就跟著降低
    const y0 = (J[0].y - J[18].y) * S[0] + (J[18].y - J[21].y) * S[18] + J[21].y * S[21];
    pos[0].set(J[0].x * S[0] + P.x, y0 + P.y, P.z);
    rot[0].setFromAxisAngle(Y, P.yaw).multiply(q1.setFromAxisAngle(Z, P.pitch)).multiply(q1.setFromAxisAngle(X, P.roll));
    this.put(0);
    this.child(0, 1, P.by * 0.5, P.bp * 0.5);
    this.child(1, 2, P.by * 0.5, P.bp * 0.5);
    for (let i = 0; i < 5; i++) this.child(i ? 2 + i : 2, 3 + i, P.ny / 5, P.np / 5);
    this.child(7, 8, P.hy, P.hp, P.hr);
    this.child(8, 9, 0, -P.jaw);
    for (let i = 0; i < 8; i++) this.child(i ? 9 + i : 0, 10 + i, P.ty / 8 + P.wave * Math.sin(P.wp - i * 0.62) * (0.35 + 0.1 * i), P.tp / 8);
    for (let k = 0; k < 4; k++) {
      const h = LEGS[k], fore = k % 2 === 1, T = P.legs[k], top = fore ? 2 : 0;
      this.at(top, h, pos[h]);
      if (fore && this.free) { // 小手：從肩膀垂下來，跟著身體動
        rot[h].copy(rot[2]).multiply(q1.setFromAxisAngle(Z, P.arm + T.m));
        this.put(h);
        this.child(h, h + 1, 0, P.elbow);
        this.child(h + 1, h + 2, 0, P.hand);
        this.child(h + 2, h + 3, 0, P.hand * 0.6);
        continue;
      }
      // 腳掌固定在地上的某一點，往上推出腳踝，再算膝蓋要彎多少
      const s = S[h], B = pos[h + 3].set(this.fx(h, fore) + T.x, J[h + 3].y * S[h + 3] + T.y, J[h].z * S[top] + (J[h + 3].z - J[h].z) * s + T.z);
      rot[h + 2].setFromAxisAngle(Z, T.m);
      const A = pos[h + 2].copy(J[h + 2]).sub(J[h + 3]).multiplyScalar(s).applyQuaternion(rot[h + 2]).add(B);
      rot[h + 3].setFromAxisAngle(Z, T.t);
      a.copy(J[h + 1]).sub(J[h]).multiplyScalar(s); b.copy(J[h + 2]).sub(J[h + 1]).multiplyScalar(s); // 大腿、小腿
      const l1 = a.length(), l2 = b.length();
      c.copy(J[h + 2]).sub(J[h]).multiplyScalar(s);
      e.copy(A).sub(pos[h]);
      let L = e.length();
      const max = (l1 + l2) * 0.997;
      if (L > max) { B.addScaledVector(e, max / L - 1); A.copy(pos[h]).addScaledVector(e, max / L); // 搆不到地：整隻腳一起收，腳趾不要留在原地
        e.multiplyScalar(max / L); L = max; }
      const u0 = d.copy(c).normalize(); // 原本從屁股到腳踝的方向
      const pole = c.copy(a).addScaledVector(u0, -a.dot(u0)).normalize();
      q2.setFromUnitVectors(u0, e.normalize());
      pole.applyQuaternion(q2);
      const k1 = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hh = Math.sqrt(Math.max(0, l1 * l1 - k1 * k1));
      const K = pos[h + 1].copy(pos[h]).addScaledVector(e, k1).addScaledVector(pole, hh);
      rot[h].setFromUnitVectors(a.normalize(), d.copy(K).sub(pos[h]).normalize());
      rot[h + 1].setFromUnitVectors(b.normalize(), d.copy(A).sub(K).normalize());
      for (let i = 0; i < 4; i++) this.put(h + i);
    }
    // 鐮刀爪：跟著腳掌，另外可以翹
    for (const [i, p] of [[34, 20], [35, 24]]) this.child(p, i, 0, P.claw);
    this.flex?.(P.legs, this);
  }
  /** 腳掌平常踩在哪（照身體不動時的屁股、肩膀往下），身體前後晃的時候腳不跟著動 */
  fx(h, fore) {
    const {J, S} = this, x = (i, p) => (J[i].x - J[p].x) * S[p];
    return J[0].x * S[0] + (fore ? x(1, 0) + x(2, 1) + x(h, 2) : x(h, 0)) + (J[h + 3].x - J[h].x) * S[h];
  }
  foot(k) { const h = LEGS[k]; return [this.fx(h, k % 2 === 1), this.J[h + 3].z]; }
}
