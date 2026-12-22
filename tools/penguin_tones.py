# 五種企鵝的花紋、嘴型、腳色。由 penguin_build.py 在有 SPECIES 的時候載入，蓋掉皇帝企鵝的 tone()、嘴巴和腳的顏色。
# 所有位置都畫在「皇帝企鵝的身體」上（同一套座標），身形的高矮胖瘦在網頁裡才變（penguin/species.js），所以骨頭、內臟、羽片都能共用。
# 頭的花紋用側面圖的像素座標（和 penguin_build.py 的 H() 同一套：嘴朝左、眼睛在 466,138、頭頂 y 83）。花紋照維基共享資源上的實拍照片目測。
_rv = np.linspace(.33, .97, 1500); _rr = ring(_rv); _rz = (_rr[:, 1] + _rr[:, 3]) / 2; _o = np.argsort(_rz)
_rz, _rc, _rh, _rw = _rz[_o], ((_rr[:, 0] + _rr[:, 2]) / 2)[_o], (np.abs(_rr[:, 0] - _rr[:, 2]) / 2)[_o], _rr[:, 4][_o]
def around(x, y, z):
    """離肚子正中間多遠（沿著身體表面，公尺；不分左右）"""
    a = np.arctan2(np.abs(y) / np.interp(z, _rz, _rw), (x - np.interp(z, _rz, _rc)) / np.interp(z, _rz, _rh)); return a * np.interp(z, _rz, (_rw + _rh) / 2)
def seg(P, line):
    """到折線的距離、折線上的位置（0～1）"""
    d = np.full(len(P), 1e9); at = np.zeros(len(P)); n = len(line) - 1
    for i in range(n):
        a, b = np.array(line[i], float), np.array(line[i + 1], float); e = b - a; w = P - a; t = np.clip((w @ e) / (e @ e), 0, 1); q = np.linalg.norm(w - t[:, None] * e, axis=1); m = q < d; d[m] = q[m]; at[m] = (i + t[m]) / n
    return d, at
smooth_poly = lambda p, n=140: cr(np.vstack([p, p[:1]]).astype(float), n)[:-1]
def over(c, col, k): k = np.clip(k, 0, 1)[..., None]; return c * (1 - k) + srgb(col) * k
_nz = np.random.default_rng(5); SPOT = np.stack([_nz.uniform(.0, .135, 60), _nz.uniform(.30, .73, 60), _nz.uniform(.0022, .0052, 60)], 1); SPOT = SPOT[[i for i in range(60) if all(np.hypot(*(SPOT[i, :2] - SPOT[j, :2])) > .045 for j in range(i))]][:15]
SIDE_OF = np.array([1 if i % 2 else -1 for i in range(len(SPOT))])

ZN = float(surf(np.full(60, V_NECK), np.linspace(-math.pi, math.pi, 60))[:, 2].min())
def tone_sp(P3):
    x, y, z = P3.T; pat = np.stack([581 - (x - .025) / S, 1085 - z / S], -1); px, py = pat.T; bd = xb(z) - x; body = z < .862; u = around(x, y, np.minimum(z, .87)); front = 1 - ss(-.0015, .0015, bd)
    head = ss(.835, .905, z + np.clip(x - .06, 0, .1) * .3)
    if SPECIES == 'king':
        white = np.where(z > .925, 0, front); hd = polyd(pat, PALE) * S; white = np.maximum(white * (z < .865), (hd < 0) * 1.); dark = np.tile(srgb('#59636d'), (len(x), 1)); dark = over(dark, '#8b959e', ss(.80, .87, z) * (1 - head * (px < 560)) * .75)
        dark = over(dark, '#101012', ss(.865, .885, z) * (1 - ss(575, 600, px)) + (1 - ss(.006, .014, bd)) * ss(.60, .68, z) * (z < .9)); pale = np.tile(srgb('#fbfaf6'), (len(x), 1))
        pale = over(pale, '#ffd34d', ss(.70, .80, z) * ss(-.02, .05, x) * .8); pale = over(pale, '#f9a11b', ss(.785, .855, z) * ss(.0, .06, x)); ear = polyd(pat, smooth_poly([(530, 124), (548, 113), (572, 117), (588, 138), (584, 172), (566, 204), (548, 232), (534, 236), (540, 206), (537, 165)])) * S
        pale = np.where(((hd < 0) & (z > .85) & (px > 530) & (py > 196))[:, None], srgb('#101012'), np.where(((hd < 0) & (z > .85) & (px > 530))[:, None], srgb('#8b959e'), pale)); pale = over(pale, '#17181a', (1 - ss(.0004, .0026, np.abs(ear))) * (z > .845)); pale = over(pale, '#f8a01c', (1 - ss(-.0008, .0008, ear)) * (z > .845)); band = np.maximum(head, (1 - ss(.006, .014, bd)) * ss(.6, .68, z))
    elif SPECIES == 'gentoo':
        top = .800 + .012 * np.cos(u * 14); white = front * (1 - ss(-.0025, .0025, z - top)); dark = over(np.tile(srgb('#33373c'), (len(x), 1)), '#1c1d20', head); pale = np.tile(srgb('#fbfaf7'), (len(x), 1)); band = head * .75
        patch = polyd(pat, smooth_poly([(461, 128), (474, 113), (500, 96), (526, 78), (556, 74), (556, 92), (528, 106), (502, 121), (480, 130)])) * S; white = np.maximum(white, 1 - ss(-.0012, .0012, patch)); r = np.hypot((px - 466) / 1.15, py - 138); white = np.maximum(white, ((r > 8.5) & (r < 13)) * 1.)
        fleck = (np.sin(px * 2.31 + py * 1.7) * np.sin(py * 2.9 - px * 1.1) > .965) & (px > 490) & (z > .87) & (py > 105); white = np.maximum(white, fleck * .8)
    elif SPECIES == 'adelie':
        top = .853 - .75 * np.clip(u - .02, 0, .2) ** 1.25; white = front * (1 - ss(-.0018, .0018, z - top)); dark = over(np.tile(srgb('#262c36'), (len(x), 1)), '#0f1012', head); pale = np.tile(srgb('#fcfbf9'), (len(x), 1)); band = head
        r = np.hypot((px - 466) / 1.15, py - 138); white = np.maximum(white, ((r > 7) & (r < 11.8)) * 1.)
    elif SPECIES == 'african':
        up = np.array([(424, 118), (446, 111), (478, 105), (514, 108), (550, 122), (582, 150), (606, 190), (622, 226), (636, 262)], float); lo = np.array([(424, 126), (446, 119), (480, 122), (510, 134), (529, 160), (533, 192), (520, 220), (492, 240), (462, 252), (430, 256)], float)
        stripe = polyd(pat, smooth_poly(np.vstack([up, [(560, 290), (440, 290)], lo[::-1]]), 260)) * S; hw = 1 - ss(-.0012, .0012, stripe); white = np.where(z > .845, np.maximum(hw, 0), front); white = np.where((z > .80) & (z <= .845), np.maximum(front, hw), white)
        q = np.stack([u, z], -1); d, at = seg(q, [(.0, .782), (.055, .776), (.105, .752), (.142, .705), (.158, .62), (.163, .50), (.160, .38), (.150, .27), (.135, .20)]); wd = np.interp(at, [0, .3, .5, 1], [.0085, .0125, .0125, .006]) + .0012 * np.sin(z * 130 + u * 90); bk = (1 - ss(-.001, .001, d - wd)) * (z < .83)
        for (su, sz, sr), sd in zip(SPOT, SIDE_OF): bk = np.maximum(bk, 1 - ss(-.0008, .0008, np.hypot(np.sign(y) * u - sd * su, (z - sz) * .8) - sr))
        white = white * (1 - bk); dark = over(np.tile(srgb('#232427'), (len(x), 1)), '#141416', head); pale = np.tile(srgb('#faf8f3'), (len(x), 1)); band = np.maximum(head, front * .9)
        pink = polyd(pat, smooth_poly([(426, 128), (438, 121), (452, 118), (466, 119), (477, 126), (479, 134), (470, 129), (458, 127), (446, 131), (434, 135)])) * S; pk = 1 - ss(-.0012, .0012, pink); dark = over(dark, '#e08f98', pk); pale = over(pale, '#e08f98', pk)
    elif SPECIES == 'little':
        line = np.interp(px, [400, 432, 470, 512, 545, 575, 600, 640], [168, 170, 172, 184, 208, 238, 268, 330]); dh = (py - line) * S; wh = ss(-.004, .008, dh); fr = 1 - ss(-.006, .006, bd - .012); white = np.where(z > .86, wh, np.where(z > .80, np.maximum(fr * ss(.86, .80, z) if False else fr, wh * (px < 600)), fr))
        dark = over(np.tile(srgb('#4d6074'), (len(x), 1)), '#435464', head); dark = over(dark, '#8d9aa6', (1 - ss(.004, .018, -dh)) * (z > .87) * .7); pale = over(np.tile(srgb('#fbfaf7'), (len(x), 1)), '#c9d0d6', (1 - ss(.006, .022, dh)) * (z > .87)); band = head * .35
    band = np.maximum(band, ss(ZN - .13, ZN - .005, z))  # 頭的羽毛沒有淺色尖端：身體往上慢慢淡掉，交界才沒有一條線
    return pale * white[..., None] + dark * (1 - white[..., None]), white, band
def paint(TW, TH):
    v = (np.arange(TH) + .5) / TH; th = ((np.arange(TW) + .5) / TW - .5) * 2 * math.pi; vv, tt = np.meshgrid(v, th, indexing='ij'); c, w, _ = tone_sp(surf(vv, tt).reshape(-1, 3)); return (c * (.70 + .28 * w[:, None])).reshape(TH, TW, 3)

# ---- 羽毛尖端、翅膀、尾巴、腳 ----
TIP = dict(king='#929ca6', gentoo='#6d747b', adelie='#57677e', african='#4a4d53', little='#8ba1b5')[SPECIES]
WING = dict(king='#3f4850', gentoo='#26292d', adelie='#1f242c', african='#1e1f22', little='#485c74')[SPECIES]
TAILC = dict(king='#2a2d31', gentoo='#1f2124', adelie='#17191d', african='#1a1a1c', little='#4b5d6d')[SPECIES]
FOOT = dict(king=('#191716', '#40383a'), gentoo=('#c4531c', '#f08c45'), adelie=('#b3827c', '#e6bfb6'), african=('#131214', '#4a3f42'), little=('#c39c93', '#f0d6cb'))[SPECIES]
CLAW = dict(king=('#0c0b0c', '#2a2422'), gentoo=('#1b1412', '#3d2a22'), adelie=('#17110f', '#3a2822'), african=('#0c0b0c', '#2a2422'), little=('#241a18', '#4c3a34'))[SPECIES]
# ---- 嘴：上緣、下緣、半寬（上嘴、下嘴、下嘴側面的色板）；boil 是每一點的顏色 ----
BEAK = dict(
    king=([(425, 129), (396, 140), (360, 151), (325, 160), (294, 171), (272, 187)], [(432, 163), (400, 165), (362, 170), (326, 175), (294, 181), (273, 189)], [.026, .0160, .0112, .0080, .0054, .0013],
          [(432, 160), (400, 161), (362, 166), (326, 172), (296, 179), (280, 186)], [(432, 188), (402, 182), (366, 181), (328, 183), (298, 186), (282, 189)], [.025, .0152, .0105, .0074, .0045, .0013]),
    gentoo=([(428, 130), (408, 138), (390, 146), (374, 154), (362, 164), (354, 177)], [(434, 164), (410, 165), (392, 168), (376, 172), (363, 177), (355, 180)], [.027, .0185, .0140, .0105, .0072, .0016],
            [(434, 161), (410, 162), (392, 165), (376, 169), (365, 174), (359, 178)], [(434, 189), (410, 184), (392, 182), (376, 181), (366, 181), (360, 181)], [.026, .0175, .0130, .0095, .0060, .0014]),
    adelie=([(430, 129), (414, 137), (400, 145), (389, 153), (381, 163), (377, 178)], [(436, 164), (416, 166), (402, 169), (391, 173), (382, 178), (378, 181)], [.028, .0200, .0155, .0120, .0080, .0016],
            [(436, 161), (416, 163), (402, 166), (391, 170), (385, 175), (381, 179)], [(436, 190), (416, 186), (402, 184), (391, 183), (386, 183), (382, 182)], [.027, .0190, .0145, .0105, .0065, .0014]),
    african=([(428, 126), (406, 132), (384, 139), (364, 148), (350, 160), (343, 181)], [(434, 163), (408, 165), (386, 168), (366, 173), (351, 179), (344, 184)], [.027, .0185, .0148, .0118, .0080, .0016],
             [(434, 160), (408, 162), (386, 165), (366, 170), (355, 175), (349, 181)], [(434, 189), (408, 186), (386, 187), (367, 188), (356, 187), (350, 184)], [.026, .0175, .0138, .0108, .0070, .0014]),
    little=([(428, 132), (406, 139), (384, 145), (364, 151), (350, 160), (343, 178)], [(434, 164), (408, 165), (386, 168), (366, 172), (351, 177), (344, 181)], [.027, .0165, .0122, .0094, .0066, .0014],
            [(434, 161), (408, 162), (386, 165), (366, 169), (355, 174), (349, 179)], [(434, 188), (408, 183), (386, 181), (367, 181), (356, 182), (350, 181)], [.026, .0155, .0112, .0084, .0055, .0013]))[SPECIES]
PLATE = ([(446, 156), (425, 158), (392, 161), (356, 167), (326, 175)], [(446, 163), (425, 176), (392, 181), (356, 181), (326, 180)], [.0366, .0292, .0168, .0122, .0085]) if SPECIES == 'king' else None
def beak_col(P):
    px = 581 - (P[:, 0] - .025) / S; py = 1085 - P[:, 2] / S; c = np.tile(srgb('#1b1a1c'), (len(P), 1))
    if SPECIES == 'gentoo': c = over(np.tile(srgb('#e8502a'), (len(P), 1)), '#17161a', 1 - ss(-2, 3, py - np.interp(px, [354, 374, 408, 434], [168, 161, 150, 148])))
    if SPECIES == 'adelie': c = over(np.tile(srgb('#7a3426'), (len(P), 1)), '#141316', np.maximum(ss(396, 408, px + (py - 160) * .3), 1 - ss(-2, 3, py - np.interp(px, [377, 400, 434], [160, 148, 142]))))
    if SPECIES == 'african': c = over(c, '#9d9a96', (1 - ss(4, 8, np.abs(px + (py - 165) * .25 - 366))) * .85)
    if SPECIES == 'little': c = over(np.tile(srgb('#2c3138'), (len(P), 1)), '#8f8a86', ss(172, 184, py) * ss(362, 380, px) * .7)
    return lin3_(c)
lin3_ = lambda c: np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
