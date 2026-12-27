// 皮膚的顏色、毛多長、毛往哪個方向長。顏色照動物園和野外照片抓。
import {noise, fbm, ss, mix, clamp} from '../dino/geo.mjs';
import {nostril, nrm, sub, dot, lerp3, len3} from './body.mjs';
const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255), c3 = (a, b, t) => lerp3(a, b, clamp(t, 0, 1)), mul = (c, k) => c.map((v) => v * k);

/** 回傳 (p, n) → {c 毛或皮的顏色, skin 毛底下皮膚的顏色, len 毛長（公尺）, dir 毛的方向, bare 光禿禿的皮 0～1, wet 濕濕亮亮 0～1} */
export function painter(F) {
  const {K, id, U, tubes: {body, head, trunk, hind, fore, tail}} = F, eye = K.eye, nose = K.nose;
  const legF = (T, L, p) => { const d = T.dist(...p), n = L.r.length - 1, f = T.lf / T.M * n, i = Math.min(n - 1, Math.floor(f)); return [d, mix(L.r[i][0], L.r[i + 1][0], f - i), [T.r[3], T.r[4], T.r[5]]]; };
  const C = {
    bear: {a: hex('#ddd6c6'), b: hex('#bba987'), c: hex('#f2eee7'), pad: hex('#1d1a1a'), skin: hex('#23201f')},
    capy: {a: hex('#906443'), b: hex('#604435'), c: hex('#bb9870'), pad: hex('#3b2d27'), skin: hex('#6b5346'), face: hex('#4e3a2e')},
    eleph: {a: hex('#7d736b'), b: hex('#5f5751'), c: hex('#988b7f'), pad: hex('#4b433e'), skin: hex('#7d736b'), pink: hex('#a88679')},
    chimp: {a: hex('#282524'), b: hex('#191918'), c: hex('#483e36'), pad: hex('#2f2724'), skin: hex('#4b3c35'), face: hex('#5e4a41')},
  }[id];
  return (p, n, er) => { // er：耳朵上的點 [角度, 半徑, 哪一面]
    const [x, y, z0] = p, z = Math.abs(z0), q = [x, y, z], hx = ss(K.headJ[0] - .06 * U, K.headJ[0] + .06 * U, x + (y - K.headJ[1]) * .4);
    const [dH, sH, tH] = legF(hind, K.hind, q), [dF, sF, tF] = legF(fore, K.fore, q), dB = body.dist(...q), kH = ss(K.k * .15, -K.k * .15, dH - dB) * ss(.2, .7, sH), kF = ss(K.k * .15, -K.k * .15, dF - dB) * ss(.2, .7, sF);
    const leg = Math.max(kH, kF), low = Math.max(kH * ss(1.6, 2.4, sH), kF * ss(1.6, 2.4, sF)), foot = ss(.10 * U, .03 * U, y) * leg, sole = ss(-.75, -.95, n[1]) * ss(.03 * U, .012 * U, y);
    // 眼角沿水平方向延伸，避免有毛的眼眶正面看起來是直立的黑斑。
    const eD = id === 'bear' || id === 'capy'
      ? Math.hypot(x-eye[0], (y-eye[1]) * 1.56, z-eye[2])
      : len3(sub(q, eye));
    const nD = Math.hypot(x - nose[0], y - nose[1], z), earK = er ? 1 : 0, inEar = er && er[2] > 0 ? ss(1, .9, er[1]) : 0, ed = er && sub(q, K.ear.at), eu = er ? dot(ed, F.ear.back) : 0, ev = er ? dot(ed, F.ear.up) : 0;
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
      r.c = c3(r.c, C.b, .45 * low); r.len = mix(.056, .027, hx); r.len *= 1 + .55 * ss(.1, -.7, up) * (1 - hx); r.len = mix(r.len, .057, kF * .8 + kH * .5); r.len += .035 * kF * ss(.2, -.6, dot(n, [1, 0, 0])) * ss(2, 1, sF);
      const muz = ss(1.06, 1.20, x); r.len = mix(r.len, .0085, muz); r.len = mix(r.len, .030, ss(.5, 1, foot)); if (earK) r.len = inEar ? .008 : .017;
      const pad = Math.max(ss(.049, .030, nD + Math.max(0, nose[1] - .022 - y) * 1.6), lip * .85), ey = ss(K.eyeR * 1.75, K.eyeR * 1.2, eD); if (earK) r.bare = 0; else r.bare = Math.max(pad, ey, sole * .9); r.wet = ss(.049, .030, nD);
      r.c = c3(r.c, C.pad, r.bare); r.c = c3(r.c, [.42, .36, .29], .35 * muz * ss(.09, .02, nD)); r.len *= 1 - ss(.15, .6, r.bare); if (inEar) r.c = c3(r.c, [.62, .54, .45], .35);
    } else if (id === 'capy') {
      r.c = c3(c3(C.b, C.a, .3 + .9 * fb), C.c, .55 * ss(.25, -.75, up) + .28 * (nn - .5) + .20 * ss(.4, 1, up) * nn); r.c = c3(r.c, C.b, .55 * low);
      r.len = mix(.032, .014, hx); r.len = mix(r.len, .030, leg * .7); r.len = mix(r.len, .0085, low); r.len *= 1 + .22 * ss(0, -.7, up) * (1 - hx);
      const muz = ss(.50, .585, x); r.len = mix(r.len, .0048, muz); const cheek = ss(.02, .06, Math.abs(z)) * ss(.6, .3, muz) * hx; void cheek;
      const np = Math.max(ss(.036, .018, Math.hypot(x - .618, (y - .540) * .85, (z - .012) * .66)), lip * .7), ey = ss(K.eyeR * 1.7, K.eyeR * 1.15, eD), ft = ss(.85, 1, Math.max(kF * sF / 3, kH * sH / 3)) + ss(.036, .02, y) * leg; r.bare = Math.max(np, ey, clamp(ft, 0, 1) * .75, sole); r.wet = np * .3 + ey * .3;
      r.c = c3(r.c, C.face, .55 * muz); r.c = c3(r.c, C.pad, r.bare); if (earK) (r.len = inEar ? .003 : .006), (r.c = C.pad), (r.bare = .5); r.len *= 1 - ss(.15, .7, r.bare);
    } else if (id === 'eleph') {
      const dirt = ss(.45, .75, fbm(x * 1.3 + 3, y * 1.6, z * 1.3)) * ss(1.2, 3.0, y);
      r.c = c3(c3(C.b, C.a, .25 + 1.1 * fb), C.c, .45 * ss(.2, 1, up) + .45 * dirt); r.bare = 1; r.c = c3(r.c, C.b, .35 * low + .3 * ss(.3, -.6, up)); r.len = .0;
      const t = trunk.dist(...q) < .05 ? trunk.lf / trunk.M : 0, pk = noise(x * 17, y * 17, z * 17); if (t > .1) r.c = c3(r.c, C.pink, .30 * ss(.50, .72, pk) * ss(.1, .5, t)); if (earK) { r.c = c3(r.c, C.pink, .14 * ss(.40, .75, fbm(eu * 6, ev * 6, 2)) + .06 * inEar + .16 * ss(.86, 1, er[1])); }
      const ey = ss(K.eyeR * 2.0, K.eyeR * 1.15, eD); r.c = c3(r.c, C.pad, .60 * ey);
      if (earK) {
        const fold = Math.atan2(ev+.22,eu+.05);
        const vein = Math.abs(Math.sin(29*fold + .87*Math.sin(9*eu+fold*7)));
        r.c = mul(r.c, 1-.12*Math.exp(-vein*4)*ss(.15,.55,eu) - .19*ss(.87,1,er[1]));
      }
      r.c = mul(r.c,1-.14*ss(.60,.04,y)); r.c = c3(r.c, C.pink, .5 * lip); r.c = c3(r.c, mul(C.b, .8), sole);
      const q3 = noise(x * 31, y * 31, z * 31); r.len = (.010 + .022 * q3) * (.3 + .7 * hx) * (earK ? 0 : 1) * ss(.02, .1, y);
    } else {
      r.c = c3(c3(C.b, C.a, .4 + .8 * fb), C.c, .40 * ss(.3, 1, up) + .5 * (nn - .5)); r.len = mix(.037, .021, hx); r.len = mix(r.len, .032, leg * .78); r.len *= 1 - .45 * ss(.2, -.7, up) * (1 - leg) * (1 - hx);
      r.c = c3(r.c, hex('#4a413c'), .42 * Math.exp(-(((x + .30) / .13) ** 2)) * ss(0, .7, up)); // 大人的背後面會變灰
      // 臉：眉毛、眼睛、鼻子、嘴巴光光的；耳朵、手、腳也是
      const fq = ((Math.abs(y - .789) / (y > .782 ? .073 : .090)) ** 2.6 + (z / (.070 - .16 * clamp(.787 - y, 0, .1))) ** 2.6) ** (1 / 2.6), fc = ss(1.10, .90, fq + .10 * (fb - .5)) * ss(.372, .392, x), hand = kF * ss(.175, .073, y+.017*(nn-.5)), ft = kH * ss(.126, .044, y+.023*(nn-.5)); const beard = ss(.713, .696, y) * ss(.455, .490, x) * hx;
      r.bare = clamp(Math.max(fc * (1 - .8 * beard), hand, ft, earK), 0, 1); r.len *= 1 - ss(.10, .75, r.bare); if (r.bare < .5 && x > .36 && fc < .1 && y < .80) r.len *= .8;
      let sk = c3(C.face, C.skin, .55 * ss(.835, .85, y) + .5 * (fb - .4)); sk = c3(sk, hex('#7d6356'), .45 * ss(.450, .485, x) + .25 * ss(.77, .72, y)); sk = c3(sk, C.pad, clamp(hand + ft, 0, 1) * .43); if (earK) sk = c3(C.face, C.pad, .2 + .3 * (1 - inEar)); sk = c3(sk, hex('#2c2320'), ss(K.eyeR * 1.9, K.eyeR * 1.1, eD) * .8); sk = c3(sk, hex('#3a2a26'), lip * .8); r.skin = c3(C.skin, sk, r.bare);
      r.c = c3(r.c, sk, ss(.2, .8, r.bare)); if (y < .18) r.c = c3(r.c, [.155, .138, .126], .62 * ss(.18, .065, y));
      if (beard > .1 && r.bare < .8) r.c = c3(r.c, hex('#aca290'), beard * .52); if (beard > .3) r.len = Math.max(r.len, .012 * beard);
    }
    if (tail && id === 'eleph') { const q2 = tail.dist(...q), t = tail.lf / tail.M; if (q2 < .04 && t > .72) { r.len = .24 * ss(.72, .86, t); r.c = c3(r.c, hex('#2a2523'), ss(.8, .95, t)); r.bare = 1 - ss(.72, .8, t); d = [-.12, -1, 0]; } }
    if (id !== 'eleph') {
      const socket = ss(2.24, 1.14, eD / K.eyeR);
      r.len *= 1 - socket;
      if (id === 'bear') {
        const mask = ss(1.165, 1.30, x)*ss(1.15, 1.064, y);
        r.c = c3(r.c, [.31,.26,.21], .34*mask+.25*socket);
        r.c = c3(r.c, C.pad, ss(.009,.001,mouth[0])*ss(.05,.55,mouth[1]));
        r.len *= 1-.6*mask;
      } else if (id === 'capy') {
        const throat = ss(.505,.419,y)*ss(.25,.45,x)*ss(.623,.554,x);
        r.c = c3(r.c, [.78,.60,.42], .56*throat+.26*ss(.064,.027,eD));
        r.c = c3(r.c, C.pad, .22*ss(.558,.617,x)+.5*socket);
        r.c = mul(r.c, .93+.18*noise(43*x,54*y,47*z));
        r.c = c3(r.c, [.70,.52,.38], .42*ss(.084,.01,Math.hypot(x-.38,y-.51,z-.11)));
        r.c = c3(r.c, [.59,.42,.31], .37*ss(.596,.622,x)*ss(.542,.505,y));
        r.len *= 1-.61*ss(.562,.62,x);
        const whiskerPad = ss(.55,.614,x)*ss(.552,.514,y)*ss(.444,.478,y);
        r.c = c3(r.c,[.62,.405,.245], .46*whiskerPad);
        r.len += .0036*whiskerPad;
      } else {
        const muzzle = ss(.416,.457,x)*ss(.795,.755,y)*ss(.694,.724,y);
        r.c = c3(r.c, [.23,.19,.17], muzzle*.56+socket*.34);
        r.c = mul(r.c,1-.32*ss(.713,.747,y)*ss(.40,.425,x));
        if (Math.hypot(x-.329,y-.81,z-.09)<.049) r.len *= .19;
        r.c = mul(r.c,1-.21*ss(.02,.002,Math.abs(y-.821))*ss(.382,.424,x));
        if (x > .377 && y > .709 && y < .871 && !earK) r.len *= .29;
        if (earK) {
          r.c = c3(r.c, [.43,.29,.24], .32*ss(.36,1,er[1]));
          r.c = mul(r.c,.89+.10*ss(.1,.86,er[1]));
        }
        const chin = ss(.420,.455,x)*ss(.715,.699,y)*ss(.68,.694,y);
        r.c = c3(r.c,[.57,.54,.48], .52*chin);
        r.len = mix(r.len,.008,chin);
        r.c = c3(r.c,[.40,.34,.30],.34*ss(.404,.47,x)*ss(.78,.735,y));
        if (x > .345 && y > .82) r.len *= .73 + .27*ss(.345,.315,x);
      }
      if (earK) r.c = mul(r.c, id === 'chimp' ? .86 + .16*ss(.1,.62,er[1]) : .55 + .53*ss(.17,.93,er[1]));
      if (id === 'bear') {
        r.c = mul(r.c, 1-.23*ss(1.24,1.329,x)*ss(1.16,1.07,y));
        r.len *= .91;
      }
      if ((id === 'capy' && x>.57) || (id === 'chimp' && x>.41)) {
        const hole = nostril(id, x, y, z), pad = ss(3.4,1.20,hole);
        r.c = c3(r.c, id==='capy' ? [.195,.122,.089] : [.172,.136,.115], pad);
        r.c = mul(r.c, 1-.91*ss(1.32,.99,hole));
        r.bare = Math.max(r.bare,pad);
        r.len *= 1-pad;
        r.wet = .34*pad*ss(.99,1.34,hole);
      }
      const shadow = ss(.1,.91,leg)*ss(.84,.18,up)*ss(.23,.01,y/K.body[2][1]);
      r.c = mul(r.c,1-.16*shadow);
    }
    if (!earK && id !== 'eleph') {
      // 沿頰骨繞開眼窩，頸毛和胸部毛流逐漸轉向。
      const flow = ss(4.2,1.15,eD/K.eyeR) * hx;
      d[1] += flow * .68 * Math.tanh((y-eye[1])/K.eyeR);
      d[1] -= .44*ss(.55,1,up*-1)*hx;
      if (id === 'chimp' && y>.71) d[1]+=.6*ss(.235,.375,x);
    }
    if (![...r.c, r.bare, r.wet, r.len, ...d].every(Number.isFinite)) throw Error(id+' 毛色或方向無效 '+p);
    r.dir = d; const k = dot(d, n), t = nrm([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); r.dir = z0 < 0 ? t : t; void hl; void head;
    return r;
  };
}
