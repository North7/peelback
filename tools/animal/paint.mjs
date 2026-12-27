// 皮膚的顏色、毛多長、毛往哪個方向長。顏色照動物園和野外照片抓。
import {noise, fbm, ss, mix, clamp} from '../dino/geo.mjs';
import {nrm, sub, dot, lerp3, len3} from './body.mjs';
const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255), c3 = (a, b, t) => lerp3(a, b, clamp(t, 0, 1)), mul = (c, k) => c.map((v) => v * k);

/** 回傳 (p, n) → {c 毛或皮的顏色, skin 毛底下皮膚的顏色, len 毛長（公尺）, dir 毛的方向, bare 光禿禿的皮 0～1, wet 濕濕亮亮 0～1} */
export function painter(F) {
  const {K, id, U, tubes: {body, head, trunk, hind, fore, tail}} = F, eye = K.eye, nose = K.nose;
  const legF = (T, L, p) => { const d = T.dist(...p), n = L.r.length - 1, f = T.lf / T.M * n, i = Math.min(n - 1, Math.floor(f)); return [d, mix(L.r[i][0], L.r[i + 1][0], f - i), [T.r[3], T.r[4], T.r[5]]]; };
  const C = {
    bear: {a: hex('#e6ddca'), b: hex('#d8c8a6'), c: hex('#efe9de'), pad: hex('#1d1a1a'), skin: hex('#23201f')},
    capy: {a: hex('#7f5e42'), b: hex('#5f4734'), c: hex('#a68a63'), pad: hex('#3b2d27'), skin: hex('#6b5346'), face: hex('#4e3a2e')},
    eleph: {a: hex('#7d736b'), b: hex('#5f5751'), c: hex('#988b7f'), pad: hex('#4b433e'), skin: hex('#7d736b'), pink: hex('#a88679')},
    chimp: {a: hex('#2b2523'), b: hex('#1b1817'), c: hex('#4a403a'), pad: hex('#2f2724'), skin: hex('#4b3c35'), face: hex('#5e4a41')},
  }[id];
  return (p, n, er) => { // er：耳朵上的點 [角度, 半徑, 哪一面]
    const [x, y, z0] = p, z = Math.abs(z0), q = [x, y, z], hx = ss(K.headJ[0] - .06 * U, K.headJ[0] + .06 * U, x + (y - K.headJ[1]) * .4);
    const [dH, sH, tH] = legF(hind, K.hind, q), [dF, sF, tF] = legF(fore, K.fore, q), dB = body.dist(...q), kH = ss(K.k * .15, -K.k * .15, dH - dB) * ss(.2, .7, sH), kF = ss(K.k * .15, -K.k * .15, dF - dB) * ss(.2, .7, sF);
    const leg = Math.max(kH, kF), low = Math.max(kH * ss(1.6, 2.4, sH), kF * ss(1.6, 2.4, sF)), foot = ss(.10 * U, .03 * U, y) * leg, sole = ss(-.75, -.95, n[1]) * ss(.03 * U, .012 * U, y);
    const eD = len3(sub(q, eye)), nD = Math.hypot(x - nose[0], y - nose[1], z), earK = er ? 1 : 0, inEar = er && er[2] > 0 ? ss(1, .9, er[1]) : 0, ed = er && sub(q, K.ear.at), eu = er ? dot(ed, F.ear.back) : 0, ev = er ? dot(ed, F.ear.up) : 0;
    const nn = noise(x * 9 / U, y * 9 / U, z * 9 / U), fb = fbm(x * 4 / U, y * 4 / U, z * 4 / U), up = n[1];
    // 毛的方向：身體往後往下、腿往下、頭從鼻子往後
    let d = [-1, -.42 - .5 * ss(.3, 1, z / (K.body[4][5])), 0];
    if (kH > .01) d = lerp3(d, tH, kH); if (kF > .01) d = lerp3(d, tF, kF);
    if (foot > .01) d = lerp3(d, [1, -.35, 0], foot * .8);
    const back = nrm([-1, .10 + (y - nose[1]) * 2.2 / U * .4, z / (.12 * U) * .22]); d = lerp3(d, back, hx * (1 - leg));
    if (earK) d = K.ear.big ? F.ear.back : F.ear.up;
    const r = {c: C.a, skin: C.skin, len: 0, bare: 0, wet: 0, dir: d};
    const mouth = F.mouthD(x, y), lip = x > K.mouth.from[0] - .01 * U ? Math.exp(-((mouth[0] / (.007 * U)) ** 2)) * ss(-.1, .15, mouth[1]) : 0, hl = ss(K.headJ[0], nose[0], x);
    if (id === 'bear') {
      r.c = c3(c3(C.a, C.b, .55 * fb + .45 * ss(.2, -.6, up)), C.c, .5 * ss(.1, .9, up) + .35 * (nn - .5));
      r.c = c3(r.c, C.b, .45 * low); r.len = mix(.075, .040, hx); r.len *= 1 + .55 * ss(.1, -.7, up) * (1 - hx); r.len = mix(r.len, .072, kF * .8 + kH * .5); r.len += .035 * kF * ss(.2, -.6, dot(n, [1, 0, 0])) * ss(2, 1, sF);
      const muz = ss(1.06, 1.20, x); r.len = mix(r.len, .0085, muz); r.len = mix(r.len, .030, ss(.5, 1, foot)); if (earK) r.len = inEar ? .018 : .030;
      const pad = Math.max(ss(.030, .020, nD + Math.max(0, nose[1] - .022 - y) * 1.6), lip * .85), ey = ss(K.eyeR * 1.75, K.eyeR * 1.2, eD); if (earK) r.bare = 0; else r.bare = Math.max(pad, ey, sole * .9); r.wet = ss(.030, .020, nD);
      r.c = c3(r.c, C.pad, r.bare); r.c = c3(r.c, [.42, .36, .29], .35 * muz * ss(.09, .02, nD)); r.len *= 1 - ss(.15, .6, r.bare); if (inEar) r.c = c3(r.c, [.62, .54, .45], .35);
    } else if (id === 'capy') {
      r.c = c3(c3(C.b, C.a, .3 + .9 * fb), C.c, .55 * ss(.25, -.75, up) + .28 * (nn - .5) + .20 * ss(.4, 1, up) * nn); r.c = c3(r.c, C.b, .55 * low);
      r.len = mix(.043, .017, hx); r.len = mix(r.len, .030, leg * .7); r.len = mix(r.len, .0085, low); r.len *= 1 + .22 * ss(0, -.7, up) * (1 - hx);
      const muz = ss(.50, .585, x); r.len = mix(r.len, .0048, muz); const cheek = ss(.02, .06, Math.abs(z)) * ss(.6, .3, muz) * hx; void cheek;
      const np = Math.max(ss(.036, .018, Math.hypot(x - .618, (y - .540) * .85, (z - .012) * .66)), lip * .7), ey = ss(K.eyeR * 1.7, K.eyeR * 1.15, eD), ft = ss(.85, 1, Math.max(kF * sF / 3, kH * sH / 3)) + ss(.036, .02, y) * leg; r.bare = Math.max(np, ey, clamp(ft, 0, 1) * .75, sole); r.wet = np * .3 + ey * .3;
      r.c = c3(r.c, C.face, .55 * muz); r.c = c3(r.c, C.pad, r.bare); if (earK) (r.len = inEar ? .003 : .006), (r.c = C.pad), (r.bare = .5); r.len *= 1 - ss(.15, .7, r.bare);
    } else if (id === 'eleph') {
      const dirt = ss(.45, .75, fbm(x * 1.3 + 3, y * 1.6, z * 1.3)) * ss(1.2, 3.0, y);
      r.c = c3(c3(C.b, C.a, .25 + 1.1 * fb), C.c, .45 * ss(.2, 1, up) + .45 * dirt); r.bare = 1; r.c = c3(r.c, C.b, .35 * low + .3 * ss(.3, -.6, up)); r.len = .0;
      const t = trunk.dist(...q) < .05 ? trunk.lf / trunk.M : 0, pk = noise(x * 17, y * 17, z * 17); if (t > .1) r.c = c3(r.c, C.pink, .30 * ss(.50, .72, pk) * ss(.1, .5, t)); if (earK) { r.c = c3(r.c, C.pink, .14 * ss(.40, .75, fbm(eu * 6, ev * 6, 2)) + .06 * inEar + .16 * ss(.86, 1, er[1])); }
      const ey = ss(K.eyeR * 2.0, K.eyeR * 1.15, eD); r.c = c3(r.c, C.pad, .8 * ey); r.c = c3(r.c, C.pink, .5 * lip); r.c = c3(r.c, mul(C.b, .8), sole);
      const q3 = noise(x * 31, y * 31, z * 31); r.len = (.020 + .035 * q3) * (.3 + .7 * hx) * (earK ? 0 : 1) * ss(.02, .1, y);
    } else {
      r.c = c3(c3(C.b, C.a, .4 + .8 * fb), C.c, .40 * ss(.3, 1, up) + .5 * (nn - .5)); r.len = mix(.052, .030, hx); r.len = mix(r.len, .050, leg * .6); r.len *= 1 - .45 * ss(.2, -.7, up) * (1 - leg) * (1 - hx);
      r.c = c3(r.c, hex('#4a413c'), .42 * Math.exp(-(((x + .30) / .13) ** 2)) * ss(0, .7, up)); // 大人的背後面會變灰
      // 臉：眉毛、眼睛、鼻子、嘴巴光光的；耳朵、手、腳也是
      const fq = ((Math.abs(y - .782) / (y > .782 ? .066 : .085)) ** 2.6 + (z / (.057 - .10 * Math.max(0, .775 - y))) ** 2.6) ** (1 / 2.6), fc = ss(1.10, .90, fq + .10 * (fb - .5)) * ss(.372, .392, x), hand = kF * ss(2.35, 2.65, sF) + ss(.075, .060, y) * kF, ft = kH * ss(2.25, 2.55, sH) + ss(.050, .036, y) * kH; const beard = ss(.735, .705, y) * ss(.455, .490, x) * hx;
      r.bare = clamp(Math.max(fc * (1 - .8 * beard), hand, ft, earK), 0, 1); r.len *= 1 - ss(.10, .75, r.bare); if (r.bare < .5 && x > .36 && fc < .1 && y < .80) r.len *= .8;
      let sk = c3(C.face, C.skin, .55 * ss(.835, .85, y) + .5 * (fb - .4)); sk = c3(sk, hex('#7d6356'), .45 * ss(.450, .485, x) + .25 * ss(.77, .72, y)); sk = c3(sk, C.pad, clamp(hand + ft, 0, 1) * .75); if (earK) sk = c3(C.face, C.pad, .2 + .3 * (1 - inEar)); sk = c3(sk, hex('#2c2320'), ss(K.eyeR * 1.9, K.eyeR * 1.1, eD) * .8); sk = c3(sk, hex('#3a2a26'), lip * .8); r.skin = c3(C.skin, sk, r.bare);
      r.c = c3(r.c, sk, ss(.2, .8, r.bare)); if (beard > .1 && r.bare < .8) r.c = c3(r.c, hex('#c9bfb2'), beard * .8); if (beard > .3) r.len = Math.max(r.len, .012 * beard);
    }
    if (tail && id === 'eleph') { const q2 = tail.dist(...q), t = tail.lf / tail.M; if (q2 < .04 && t > .72) { r.len = .24 * ss(.72, .86, t); r.c = c3(r.c, hex('#2a2523'), ss(.8, .95, t)); r.bare = 1 - ss(.72, .8, t); d = [-.12, -1, 0]; } }
    r.dir = d; const k = dot(d, n), t = nrm([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); r.dir = z0 < 0 ? t : t; void hl; void head;
    return r;
  };
}
