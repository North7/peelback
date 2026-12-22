# 皇帝企鵝的網頁版：跑 penguin_build.py 建好整隻，再減面、把羽絲畫成貼圖、挑出網頁用的羽片，做企鵝寶寶。
# 輸出 penguin/sk/：penguin.bin（zlib；量化的位置、法線、顏色、羽片）、penguin.json、tex/feather.jpg、feather_n.jpg（身體）、skin.jpg、skin_n.jpg（腳、嘴）、card.png（一片羽毛）
# 用法：Blender -b -P tools/penguin_export.py -- penguin/sk
import bpy, sys, os, json, zlib, math, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DST = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(DST + '/tex', exist_ok=True)
PLUMES = []; CLK = time.time()
sys.argv = ['x', '--', bpy.app.tempdir]
exec(compile(open(os.path.join(HERE, 'penguin_build.py')).read(), 'penguin_build.py', 'exec'))
def log(*a): print('EXPORT', f'{time.time() - CLK:.0f}s', *a, flush=True)
log('built', len(PLUMES), 'plumes')

# ================= 企鵝寶寶：灰色絨毛、黑頭、白臉，站在爸爸腳上 =================
CEX = (.30, 0, .02)
def chick(P):
    d = sus([ell(P, (.122, 0, .094), (.050, .047, .066)), ell(P, (.146, 0, .170), (.034, .031, .031)), cone(P, (.128, 0, .12), (.142, 0, .16), .034, .028)], .018)
    return su(d, np.minimum(ell(P, (.114, .047, .098), (.014, .010, .042)), ell(P, (.114, -.047, .098), (.014, .010, .042))), .010)
V, F = march(chick, (.06, -.06, .025), (.185, .06, .205), .0026)
def chick_col(P):
    x, y, z = P.T; n = len(P); c = np.tile(srgb('#a3a8ac'), (n, 1)); c = c + (srgb('#c9ccce') - c) * (ss(.13, .165, x) * (1 - ss(.10, .14, z)))[:, None]
    head = ss(.136, .146, z + (x - .146) * .15); r = np.sqrt(((x - .176) / .034) ** 2 + ((np.abs(y) - .012) / .026) ** 2 + ((z - .168) / .021) ** 2); white = 1 - ss(.93, 1.05, r)
    c = c + (srgb('#17181b') - c) * head[:, None]; return c + (srgb('#f4f2ec') - c) * (white * head)[:, None]
lin3 = lambda c: np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
obj('chick', V, F, mat('chick', rough=.95, vcol=True), 1, 'chick', CEX, col=lin3(chick_col(V)))
P, N, _ = scatter(V, F, .0036)
if ((P - [.13, 0, .11]) * N).sum(1).mean() < 0: N = -N
hd = P[:, 2] > .142; T = np.where(hd[:, None], np.stack([np.full(len(P), -1.), P[:, 1] * 6, (P[:, 2] - .17) * 3 - .5], 1), np.array([-.15, 0, -1.]))
m = np.hypot(P[:, 0] - .171, P[:, 2] - .179) > .0058
plume('fur_chick', P[m], N[m], T[m], chick_col(P[m]), None, np.where(hd[m], .0065, .0125), np.where(hd[m], .0021, .0034), .003, 3, .0002, M_FLUFF, 1, 'chick', CEX)
eyV, eyF = march(lambda P: np.minimum(ell(P, (.1705, .0235, .179), (.0052, .0042, .0052)), ell(P, (.1705, -.0235, .179), (.0052, .0042, .0052))), (.16, -.03, .17), (.18, .03, .19), .0008)
obj('chick_eye', eyV, eyF, mat('chick_eye', '#0b0b0c', .06), 1, 'chick', CEX)
V, F = march(lambda P: su(cone(P, (.172, 0, .1695), (.194, 0, .165), .0062, .0024), cone(P, (.194, 0, .165), (.199, 0, .1615), .0024, .0010), .002), (.165, -.01, .155), (.205, .01, .178), .0009); obj('chick_beak', V, F, mat('chick_beak', '#1d1c1f', .4), 1, 'chick', CEX)
V, F = march(lambda P: np.minimum(ell(P, (.146, .021, .034), (.022, .011, .007)), ell(P, (.146, -.021, .034), (.022, .011, .007))), (.12, -.035, .025), (.17, .035, .043), .0014); obj('chick_foot', V, F, mat('chick_foot', '#2b2725', .6), 1, 'chick', CEX)

# ================= 身體羽毛畫成貼圖 =================
def body_tex(size=2048, ssaa=2):
    W = size * ssaa; vg = np.linspace(0, 1, 700); tg = np.linspace(-PI, PI, 560, endpoint=False); vv, tt = np.meshgrid(vg, tg, indexing='ij'); G = surf(vv, tt); kd = KDTree(G.shape[0] * G.shape[1])
    for i, q in enumerate(G.reshape(-1, 3)): kd.insert(q, i)
    kd.balance(); e = 1e-3; z = np.full(W * W, -1e9, np.float32); col = np.repeat((IMG_UNDER.reshape(1024, 1024, 3).repeat(W // 1024, 0).repeat(W // 1024, 1).reshape(-1, 3) * 255).astype(np.uint8), 1, 0)
    for pl in PLUMES:
        if pl['name'] not in ('fur_head', 'fur_nape', 'fur_belly', 'fur_back'): continue
        P, N, Q, C = pl['P'], pl['N'], pl['Q'], pl['C']; i = np.array([kd.find(p)[1] for p in P]); v0, t0 = vg[i // 560], tg[i % 560]
        J = lambda v, t: (np.stack([surf(np.minimum(v + e, 1), t) - surf(np.maximum(v - e, 0), t), surf(v, t + e) - surf(v, t - e)], 1) / (2 * e))
        j = J(v0, t0); inv = np.linalg.pinv(np.swapaxes(j, 1, 2)); d0 = np.einsum('nij,nj->ni', inv, P - surf(v0, t0)); v0 = v0 + d0[:, 0]; t0 = t0 + d0[:, 1]
        s = np.linspace(0, 4, 26); a = np.minimum(s.astype(int), 3); f = (s - a)[:, None]
        for b in range(0, len(P), 2500):
            q = Q[b:b + 2500] - P[b:b + 2500, None, None]; c = np.broadcast_to(C[b:b + 2500], q.shape); q = q[:, :, a] * (1 - f) + q[:, :, a + 1] * f; c = c[:, :, a] * (1 - f) + c[:, :, a + 1] * f
            h = np.einsum('nfsk,nk->nfs', q, N[b:b + 2500]); o = np.einsum('nik,nfsk->nfsi', inv[b:b + 2500], q)
            for w in (-.45, .45):
                y = np.clip((v0[b:b + 2500, None, None] + o[..., 0]) * W, 0, W - 1).astype(int); x = ((t0[b:b + 2500, None, None] + o[..., 1]) / (2 * PI) + .5) * W + w; x = np.floor(x).astype(int) % W
                k = (y * W + x).ravel(); hh = (h - .00004 * abs(w)).ravel().astype(np.float32); od = np.argsort(hh); k = k[od]; hh = hh[od]; cc = c.reshape(-1, 3)[od]; up = hh > z[k]; k, hh, cc = k[up], hh[up], cc[up]
                z[k] = hh; col[k] = (np.clip(np.where(cc > .0031308, 1.055 * np.maximum(cc, 1e-9) ** (1 / 2.4) - .055, cc * 12.92), 0, 1) * 255).astype(np.uint8)
        log('baked', pl['name'])
    z = np.where(z < -1, -.0004, z).reshape(W, W); col = col.reshape(W, W, 3).astype(np.float32) / 255
    def blur(A, r):
        for ax in (0, 1):
            c_ = np.cumsum(np.pad(A, [(r + 1, r) if q == ax else (0, 0) for q in range(2)], 'wrap' if ax else 'edge'), axis=ax, dtype=np.float64); n = A.shape[ax]
            A = ((np.take(c_, range(2 * r + 1, n + 2 * r + 1), ax) - np.take(c_, range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
        return A
    z = np.maximum(z, blur(z, 9) - .00035); lum = blur(col.mean(-1), 9); lo = .55 + .34 * np.clip((lum - .25) / .4, 0, 1); ao = np.clip(1 - (blur(z, 7) - z) * 520 * (1.25 - lo), lo, 1.06); col = col * ao[..., None]  # 白羽毛的縫很淡，不要變成黑線
    m = np.stack([np.linalg.norm(np.gradient(surf(vg, np.full(700, 1.3)), axis=0), axis=1)]) * 700; mv = np.interp(np.linspace(0, 1, W), vg, m[0]); mt = np.maximum(ring(np.linspace(0, 1, W))[:, 4], .02) * 2 * PI
    z = blur(z, 1); gy = np.gradient(z, axis=0) * W / np.maximum(mv, .3)[:, None]; gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2 * W / mt[:, None]; k_ = .8
    n = np.stack([-gx * k_, -gy * k_, np.ones_like(z)], -1); n /= np.linalg.norm(n, axis=-1)[..., None]
    dn = lambda A: A.reshape(size, ssaa, size, ssaa, 3).mean((1, 3)); return dn(col), dn(n) * .5 + .5
def save(arr, name, q=86):
    h, w = arr.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=arr.shape[2] == 4); px = np.ones((h, w, 4), np.float32); px[..., :arr.shape[2]] = np.clip(arr, 0, 1); im.pixels.foreach_set(px.ravel()); png = name.endswith('.png')
    im.file_format = 'PNG' if png else 'JPEG'; im.filepath_raw = f'{DST}/tex/{name}'; im.save(quality=q) if not png else im.save(); log(name, os.path.getsize(f'{DST}/tex/{name}') // 1024, 'KB')
IMG_UNDER = paint(1024, 1024).astype(np.float32); c, n = body_tex(); save(c, 'feather.jpg', 84); save(n, 'feather_n.jpg', 84)

# ================= 一片羽毛的小貼圖（白、黑背、絨毛三種，橫排；透明的地方是羽絲之間的縫）=================
def card(w=128, h=256):
    out = np.zeros((h, w * 3, 4), np.float32); r = np.random.default_rng(3); yy = (np.arange(h) + .5) / h
    for k in range(3):
        A = np.zeros((h, w)); Lm = np.zeros((h, w)); nb = (26, 24, 20)[k]
        for i in r.permutation(nb * 2):
            a = (i / (nb * 2 - 1) - .5) * 2; ln = 1 - .30 * a * a + r.normal(0, .035 if k < 2 else .10)
            side = a * np.interp(yy / ln, [0, .3, .55, .8, 1], [.30, .80, 1, .88, .45]) * .84 + (r.normal(0, .05) * yy ** 2 if k < 2 else .10 * np.sin(yy * 9 + r.random() * 6) * yy)
            wd = (2.3 if k < 2 else 1.7) * np.interp(yy / ln, [0, .7, 1], [1, 1, .25]); xc = (side * .5 + .5) * w; x = np.arange(w)[None] + .5; cov = np.clip(wd[:, None] - np.abs(x - xc[:, None]) + .5, 0, 1) * (yy < ln)[:, None]; b = 1 + r.normal(0, .07)
            sh = b * (.80 + .20 * np.clip(1 - np.abs(x - xc[:, None]) / np.maximum(wd[:, None], .1), 0, 1)); Lm = Lm * (1 - cov) + sh * cov; A = np.maximum(A, cov)
        g = {0: .84 + .16 * ss(0, .5, yy), 1: .22 + .78 * ss(.35, .85, yy), 2: .80 + .20 * ss(0, .7, yy)}[k]; Lm = np.where(A > 0, Lm, .8) * g[:, None]
        out[:, k * w:(k + 1) * w, :3] = Lm[..., None]; out[:, k * w:(k + 1) * w, 3] = A
    return out
save(card(), 'card.png')

# ================= 腳和嘴的皮：烘成一張貼圖 =================
def bake_skin(size=1024):
    src = [bpy.data.objects[n] for n in ('foot', 'claws', 'beak_up', 'beak_low', 'beak_plate')]; tgt = {'foot': 6500, 'claws': 1000, 'beak_up': 1500, 'beak_low': 1100, 'beak_plate': 1000}; cp = []
    for o in src:
        c = o.copy(); c.data = o.data.copy(); SC.collection.objects.link(c); c.data.calc_loop_triangles(); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tgt[o.name] / len(c.data.loop_triangles)); cp.append(c)
    for o in bpy.context.selected_objects: o.select_set(False)
    for c in cp: c.select_set(True)
    bpy.context.view_layer.objects.active = cp[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = 'SKIN'
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UV'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
    SC.render.engine = 'CYCLES'; SC.cycles.samples = 4; SC.cycles.device = 'CPU'
    for kind, nm in (('DIFFUSE', 'skin.jpg'), ('NORMAL', 'skin_n.jpg')):
        im = bpy.data.images.new('bk_' + kind, size, size); im.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'
        for m in o.data.materials: nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.nodes.active = t
        bpy.ops.object.bake(type=kind, pass_filter={'COLOR'} if kind == 'DIFFUSE' else set(), margin=6, use_clear=True)
        px = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(px); save(px.reshape(size, size, 4)[..., :3], nm, 84)
    return o
SKIN = bake_skin()

# ================= 輸出網格和羽片 =================
BIN = bytearray(); META = {'groups': [], 'cards': [], 'mats': {}, 'fish': None}
def put(a):
    while len(BIN) % 4: BIN.append(0)
    o = len(BIN); BIN.extend(np.ascontiguousarray(a).tobytes()); return o
W3 = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # Blender → 網頁：x 前、y 上、z 右
def quant(P):
    lo = P.min(0); sp = np.maximum(P.max(0) - lo, 1e-6); return np.round((P - lo) / sp * 65535).astype(np.uint16), [round(float(x), 7) for x in (*lo, *(sp / 65535))]
TARGET = {'eye': 700, 'lid': 260, 'flipper': 3000, 'tail': 2600, 'trouser': 2600, 'legm': 4500, 'skull': 9000, 'jaw': 2600, 'ring': 400, 'pelvis': 5000, 'sternum': 5000, 'heart': 4000, 'gut': 7000, 'stomach': 5000, 'chick': 2600, 'chick_eye': 500, 'chick_beak': 500, 'chick_foot': 500, 'ribs': 6000, 'legbone': 7000, 'wingbone': 4500}
# 皮膚、絨毛、脂肪的殼：重新用比較少的格子做
for n in ('head', 'belly', 'back', 'down_front', 'down_rear', 'fat_front', 'fat_rear'): bpy.data.objects.remove(bpy.data.objects[n])
n0 = len(PIECES)
shell('head', .0, V_NECK, -PI, PI, D1 * .7, 0, M_FEATHER, 1, 'head', (.06, 0, .22), nv=52, nt=64, m_in=M_INNER)
PIECES[-1][0].data.flip_normals()  # 頭是從最上面開始的整圈，面會朝內
shell('belly', V_NECK - .008, 1, lambda v: -th_split(v), th_split, D1, .0004, M_FEATHER, 1, 'belly', (.38, 0, 0), nv=72, nt=48, m_in=M_INNER)
shell('back', V_NECK - .008, 1, lambda v: th_split(v) - .03, lambda v: 2 * PI - th_split(v) + .03, D1, .0008, M_FEATHER, 1, 'back', (-.38, 0, 0), nv=72, nt=48, m_in=M_INNER)
for q in PIECES[-3:]:  # 切口那一圈也用羽毛的顏色，接縫才不會露出淺色的線
    me = q[0].data; nq = {'head': (52, 64), 'belly': (72, 48), 'back': (72, 48)}[q[0].name]; k = 2 * (nq[0] - 1) * (nq[1] - 1); mi = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); mi[k:] = 0; me.polygons.foreach_set('material_index', mi)
for nm, a, b, sgn in (('front', -H2, H2, 1), ('rear', H2, 3 * H2, -1)):
    shell('down_' + nm, V0, .985, a, b, D2, D1 + .001, M_DOWN, 2, 'down', (.46 * sgn, 0, .0), nv=52, nt=36); shell('fat_' + nm, V0, .975, a, b, D3, D2 + .001, M_FAT, 2, 'fat', (.23 * sgn, 0, .0), nv=52, nt=36)
for o, l, p, e in PIECES[n0:]: o['layer'] = l; o['part'] = p; o['ex'] = [float(x) for x in e]
for o, l, p, e in PIECES:
    try: o.name
    except ReferenceError: continue
    if 'layer' not in o: o['layer'] = l; o['part'] = p; o['ex'] = [float(x) for x in e]
def export(o, part, ex, mirror, only=None, target=None):
    if target:
        o.data.calc_loop_triangles(); nt = len(o.data.loop_triangles)
        if nt > target: m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = target / nt
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.calc_loop_triangles(); nl = len(me.loops)
    vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3); uv = None
    if me.uv_layers: uv = np.zeros(nl * 2, np.float32); me.uv_layers[0].uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2)
    ca = me.color_attributes.get('Col'); cc = None
    if ca: cc = np.zeros(len(ca.data) * 4, np.float32); ca.data.foreach_get('color_srgb', cc); cc = cc.reshape(-1, 4)[:, :3]; cc = cc[vi] if ca.domain == 'POINT' else cc
    lt = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3); mi = np.zeros(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', mi)
    for k in np.unique(mi):
        mn = o.data.materials[k].name
        if only and mn not in only: continue
        L_ = lt[mi == k]; useuv = uv is not None and mn in ('feather', 'foot', 'claw', 'beak', 'beak_plate'); f = L_.ravel()
        key = np.concatenate([vi[f, None], np.round(no[f] * 40).astype(np.int64)] + ([np.round(uv[f] * 8192).astype(np.int64)] if useuv else []), 1); _, fi, ix = np.unique(key, axis=0, return_index=True, return_inverse=True); f = f[fi]; ix = ix.reshape(-1)
        q, qq = quant(W3(co[vi[f]])); g = dict(name=o.name, part=part, mat=mn, ex=[round(ex[0], 4), round(ex[2], 4), round(-ex[1], 4)], nv=len(f), ni=len(ix), q=qq, pos=put(q), nor=put(np.round(W3(no[f]) * 127).astype(np.int8)))
        g['idx16' if len(f) < 65536 else 'idx'] = put(ix.astype(np.uint16 if len(f) < 65536 else np.uint32))
        if useuv: g['uv'] = put(uv[f].astype(np.float32))
        if cc is not None and mn not in ('foot',): g['col'] = put((np.clip(cc[f], 0, 1) * 255).astype(np.uint8))
        if mirror: g['mirror'] = 1
        META['groups'].append(g); m = o.data.materials[k]; b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if b: META['mats'][mn] = dict(col=[round(float(x), 4) for x in b.inputs['Base Color'].default_value[:3]], rough=round(b.inputs['Roughness'].default_value, 3), coat=round(b.inputs['Coat Weight'].default_value, 3), alpha=round(b.inputs['Alpha'].default_value, 3))
    ev.to_mesh_clear()
names = {o.name for o in SC.objects}; tris = {}
for o in sorted([o for o in SC.objects if 'layer' in o and o.type == 'MESH'], key=lambda o: (o['layer'], o.name)):
    if o.name.endswith('_L') or o.name in ('foot', 'claws', 'beak_up', 'beak_low', 'beak_plate', 'SKIN'): continue
    b0 = len(META['groups']); export(o, o['part'], list(o['ex']), o.name + '_L' in names, target=None if o.name in ('head', 'belly', 'back') or o.name[:4] in ('down', 'fat_') else TARGET.get(o.name, 3600))
export(SKIN, 'feet', (.10, .20, 0), True, only=('foot', 'claw')); export(SKIN, 'beak', (.24, 0, .20), False, only=('beak', 'beak_plate'))
# 羽片：挑比較稀的一組，每片放大一點蓋滿
CARD = {'fur_head': (.0025, 1.45, 1.7), 'fur_nape': (.0025, 1.45, 1.7), 'fur_belly': (.0043, 1.30, 1.75), 'fur_back': (.0042, 1.12, 1.35), 'fur_leg': (.0043, 1.15, 1.8), 'fur_flipper': (.0030, 1.5, 1.7), 'fur_tail': (.0040, 1.3, 1.6), 'fur_bill': (.0025, 1.3, 1.6), 'fluff_front': (.0078, 1.6, 1.8), 'fluff_rear': (.0078, 1.6, 1.8), 'fur_chick': (.0037, 1.0, 1.0)}
for pl in PLUMES:
    r_, kl, kw = CARD[pl['name']]; P = pl['P']; n = len(P); kd = KDTree(n)
    for i, q in enumerate(P): kd.insert(q, i)
    kd.balance(); al = np.ones(n, bool)
    for i in rng.permutation(n):
        if al[i]:
            for _, k, _ in kd.find_range(P[i], r_):
                if k != i: al[k] = False
    P = P[al]; N = pl['N'][al]; T = pl['T'][al]; C = pl['col'][al]; kind = 0; light = C.mean(1) > .5  # 底色是白的才算白羽毛（尖端的灰藍不算）
    if pl['tip'] is not None:
        k = np.broadcast_to(np.asarray(pl['tipk'], float), (n,))[al][:, None]; k = np.clip(k * (.70 + .5 * rng.random((len(P), 1))), 0, 1); C = C * (1 - k) + np.broadcast_to(pl['tip'], C.shape) * k; kind = 1 if pl['name'] in ('fur_back', 'fur_flipper') else 0
    if pl['name'].startswith('fluff') or pl['name'] == 'fur_chick': kind = 2
    C = np.clip(C * (1 + rng.normal(0, .03, (len(P), 1))), 0, 1)
    q, qq = quant(W3(P)); SZ = np.stack([pl['L'][al] * kl, pl['W'][al] * kw], 1) * (1 + rng.normal(0, .09, (len(P), 1))); sm = SZ.max(0)
    META['cards'].append(dict(name=pl['name'], part=pl['part'], ex=[pl['ex'][0], pl['ex'][2], -pl['ex'][1]], n=len(P), kind=kind, q=qq, pos=put(q), nor=put(np.round(W3(N) * 127).astype(np.int8)), tan=put(np.round(W3(T) * 127).astype(np.int8)), col=put((C * 255).astype(np.uint8)), size=put((SZ / sm * 255).astype(np.uint8)), smax=[float(x) for x in sm], light=put((light * kind == 1).astype(np.uint8)) if kind == 1 else None, **({'mirror': 1} if pl['mirror'] else {})))
z = zlib.compress(bytes(BIN), 9); open(DST + '/penguin.bin', 'wb').write(z); json.dump(META, open(DST + '/penguin.json', 'w'), separators=(',', ':'))
t = sum(g['ni'] / 3 * (2 if g.get('mirror') else 1) for g in META['groups']); log('TRIS', int(t), 'CARDS', sum(g['n'] * (2 if g.get('mirror') else 1) for g in META['cards']), 'BIN', len(z) // 1024, 'KB')
for g in META['groups']: print('G', g['name'], g['mat'], g['part'], g['ni'] // 3)
print('MATS', json.dumps(META['mats']))
