# 皇帝企鵝：外型、羽毛、絨毛、脂肪、肌肉、骨頭、內臟，全部在 Blender 用程式建（實際大小，公尺）。
# 外型照維基共享資源上的側面實拍量（Emperor-Penguin-59、107、48），骨頭位置照柏林自然史博物館的輪廓骨架、
# 芬蘭自然史博物館的皇帝企鵝骨架。照片只用來看，不放進倉庫。
# 座標：x 往前（肚子）、z 往上、y 往旁邊；輸出網頁時換成 x、y 往上。
# 用法：Blender -b -P tools/penguin_build.py -- out_dir   （出圖用 tools/penguin_render.py）
import bpy, bmesh, sys, os, math
import numpy as np
import openvdb as vdb
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
HERE = globals().get('HERE') or os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(argv[0]); 
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
rng = np.random.default_rng(7)

def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
def srgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cr(pts, n):
    """Catmull-Rom：經過每個控制點，取 n 個點"""
    p = np.asarray(pts, float); p = p[:, None] if p.ndim == 1 else p
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    u = np.linspace(0, len(p) - 1, n); i = np.minimum(u.astype(int), len(p) - 2); f = (u - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)

# ================= 材質 =================
def mat(name, col=None, rough=0.6, img=None, bump=None, bump_d=0.0015, sss=0.0, alpha=1.0, coat=0.0, vcol=False, two=False):
    m = bpy.data.materials.new(name); nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    if col is not None: b.inputs['Base Color'].default_value = (*lin(col), 1)
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.012, 0.006, 0.004); b.inputs['Subsurface Scale'].default_value = 1
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.15
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if vcol:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if bump:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bump; t.image.colorspace_settings.name = 'Non-Color'
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump_d
        nt.links.new(t.outputs['Color'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def image(name, arr):
    h, w = arr.shape[:2]
    if arr.ndim == 2: arr = np.repeat(arr[..., None], 3, 2)
    im = bpy.data.images.new(name, w, h); px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); return im

# ================= 網格 =================
PIECES = []  # (物件, 層, 零件, 拆開的方向)
def obj(name, V, F, m, layer, part, ex, uv=None, col=None, smooth=True, fix=True, mirror=False):
    V = np.asarray(V, float)
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], [list(map(int, f)) for f in F]); me.validate()
    if uv is not None:
        lay = me.uv_layers.new(name='UV'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
        lay.data.foreach_set('uv', np.asarray(uv, np.float32)[li].ravel())
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(V), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    if fix:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.materials.append(m)
    o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    PIECES.append((o, layer, part, np.array(ex, float)))
    if mirror:
        V2 = V * [1, -1, 1]
        obj(name + '_L', V2, F, m, layer, part, np.array(ex, float) * [1, -1, 1], uv, col, smooth, True)
    return o
def gridF(nu, nv, closed=False, off=0):
    F = []
    for i in range(nu - 1):
        for j in range(nv if closed else nv - 1):
            k = (j + 1) % nv
            F.append((off + i * nv + j, off + i * nv + k, off + (i + 1) * nv + k, off + (i + 1) * nv + j))
    return F
def sweep(path, ra, rb=None, up=(1, 0, 0), n=60, k=14, cap=True, frame=None):
    """沿曲線掃出管子；ra 沿 up 方向的半徑、rb 垂直方向的半徑"""
    P = cr(path, n); ra = cr(ra, n)[:, 0] if np.ndim(ra) else np.full(n, ra); rb = ra if rb is None else (cr(rb, n)[:, 0] if np.ndim(rb) else np.full(n, rb))
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    A = np.tile(np.array(up, float), (n, 1)); A -= (A * T).sum(1)[:, None] * T; A /= np.linalg.norm(A, axis=1)[:, None]
    B = np.cross(T, A); th = np.linspace(0, 2 * math.pi, k, endpoint=False)
    V = (P[:, None] + np.cos(th)[None, :, None] * (A * ra[:, None])[:, None] + np.sin(th)[None, :, None] * (B * rb[:, None])[:, None]).reshape(-1, 3)
    F = gridF(n, k, True)
    if cap:
        V = np.vstack([V, P[0] - T[0] * ra[0] * .4, P[-1] + T[-1] * ra[-1] * .4])
        F += [(j, (j + 1) % k, n * k) for j in range(k)] + [((n - 1) * k + (j + 1) % k, (n - 1) * k + j, n * k + 1) for j in range(k)]
    return V, F
def join(parts):
    V = []; F = []; o = 0
    for v, f in parts:
        V.append(v); F += [tuple(i + o for i in q) for q in f]; o += len(v)
    return np.vstack(V), F

# ---- 距離場 ----
def cone(P, a, b, ra, rb):
    a = np.array(a, float); b = np.array(b, float); d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def ell(P, c, r, R=None):
    q = P - np.array(c, float)
    if R is not None: q = q @ R
    r = np.array(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def su(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def sus(ds, k):
    r = ds[0]
    for d in ds[1:]: r = su(r, d, k)
    return r
def cut(a, b, k=.002): return -su(-a, b, k)
def rot(deg, ax='y'):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array({'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def march(fn, lo, hi, vox, pad=4):
    lo = np.array(lo, float) - pad * vox; hi = np.array(hi, float) + pad * vox
    n = np.ceil((hi - lo) / vox).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * vox for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    D = np.concatenate([fn(P[i:i + 400000]) for i in range(0, len(P), 400000)]).reshape(n)
    g = vdb.FloatGrid(4 * vox); g.copyFromArray(np.clip(D, -4 * vox, 4 * vox).astype(np.float32))
    v, t, q = g.convertToPolygons(0.0, 0.0)
    return np.asarray(v, float) * vox + lo, [tuple(x) for x in t] + [tuple(x) for x in q]

# ================= 身體的外型 =================
S = 0.001047
def H(px, py): return (.025 + (581 - px) * S, (1085 - py) * S)
RINGS = [  # (肚子那側的點, 背那側的點, 半寬)
    (H(404, 181), H(399, 138), .015), (H(425, 189), H(425, 122), .028), (H(445, 203), H(455, 103), .041), (H(460, 214), H(495, 85), .050),
    (H(468, 222), H(545, 83), .054), (H(467, 232), H(592, 108), .057), (H(461, 246), H(628, 152), .064),
    ((.152, .845), (-.062, .922), .086), ((.160, .805), (-.104, .860), .117), ((.169, .745), (-.139, .782), .148), ((.175, .675), (-.163, .690), .169),
    ((.177, .600), (-.173, .600), .180), ((.175, .500), (-.171, .500), .183), ((.167, .390), (-.158, .385), .175), ((.150, .275), (-.136, .265), .158),
    ((.124, .180), (-.116, .175), .134), ((.092, .128), (-.098, .125), .106), ((.045, .103), (-.055, .103), .055), ((.004, .098), (-.008, .098), .006)]
RT = np.array([(*f, *d, w) for f, d, w in RINGS])
FATK = np.interp(np.arange(len(RINGS)), [6, 9, 15, 18], [0, 1, 1, .6]); RT[:, 0] *= 1 + .07 * FATK; RT[:, 2] *= 1 + .07 * FATK; RT[:, 4] *= 1 + .12 * FATK
NR = 320
def ring(v):
    """v 0～1（嘴巴到屁股）→ 肚側點、背側點、半寬"""
    T = cr(RT, 2000); i = np.clip(np.asarray(v) * 1999, 0, 1999); a = np.floor(i).astype(int); b = np.minimum(a + 1, 1999); f = (i - a)[..., None]
    return T[a] * (1 - f) + T[b] * f
def surf(v, th, inset=0.0):
    r = ring(v); F_, D_, W = r[..., 0:2], r[..., 2:4], r[..., 4]
    inset = inset * np.interp(v, [5 / 18, 9.5 / 18], [.34, 1])  # 脖子、頭上的羽毛和脂肪比較薄
    C = (F_ + D_) / 2; h = (F_ - D_) / 2; L = np.linalg.norm(h, axis=-1)
    kh = np.maximum(L - inset, L * .12) / np.maximum(L, 1e-9); kw = np.maximum(W - inset, W * .12)
    c = np.cos(th); s = np.sin(th); e = .94
    c = np.sign(c) * np.abs(c) ** e; s = np.sign(s) * np.abs(s) ** e
    # 底部往上縮，內層才不會穿出外層
    z = C[..., 1] + c * h[..., 1] * kh + np.clip((v - .86) / .14, 0, 1) * inset
    return np.stack([C[..., 0] + c * h[..., 0] * kh, s * kw, z], -1)
def vz(z, front=True):
    v = np.linspace(.35, .97, 3000); r = ring(v)[:, 1 if front else 3]; return v[np.argmin(abs(r - z))]
XB = np.array([(.10, -.085), (.17, -.075), (.24, -.052), (.33, -.022), (.45, .0), (.6, .018), (.70, .032), (.78, .046), (.86, .052), (.925, .055)])
def xb(z): return np.interp(z, XB[:, 0], XB[:, 1])
V_NECK = 7.0 / (len(RINGS) - 1)

# ---- 羽毛的顏色（照照片的界線畫）----
PALE = np.array([(395, 226), (430, 221), (462, 217), (500, 204), (543, 185), (535, 157), (529, 127), (543, 114), (568, 117), (600, 140), (628, 176), (622, 207), (590, 214), (556, 204), (552, 262), (395, 262)], float)
def polyd(P, poly):
    d = np.full(len(P), 1e9); ins = np.zeros(len(P), bool)
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; e = b - a; w = P - a
        t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, np.linalg.norm(w - t[:, None] * e, axis=1))
        c = ((a[1] <= P[:, 1]) & (b[1] > P[:, 1])) | ((b[1] <= P[:, 1]) & (a[1] > P[:, 1]))
        ins ^= c & (P[:, 0] < a[0] + (P[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) * e[0])
    return np.where(ins, -d, d)
PALE = cr(np.vstack([PALE, PALE[:1]]), 120)[:-1]  # 圓順的邊
def tone(x, z):
    """身體表面某一點的羽毛顏色（sRGB）、白色的程度"""
    pat = np.stack([581 - (x - .025) / S, 1085 - z / S], -1)
    hd = np.full(x.shape, 1e3); m = z > .82; hd[m] = polyd(pat[m], PALE) * S
    bd = np.where(z > .925, .05, xb(z) - x)  # 正的＝背
    d = np.minimum(hd, bd); white = 1 - ss(-.0011, .0011, d)
    head = ss(.845, .935, z + np.clip(x - .06, 0, .1) * .05)
    band = (1 - ss(.012, .030, bd)) * ss(.64, .72, z); band = np.maximum(band, head)[..., None]
    dark = srgb('#222427') * (1 - band) + srgb('#121112') * band
    pale = np.broadcast_to(srgb('#fcfaf5'), dark.shape)
    def over(c, col, k): k = k[..., None]; return c * (1 - k) + srgb(col) * k
    pale = over(pale, '#f7e3a0', ss(.74, .885, z) * ss(.0, .05, x) * .75)
    pale = over(pale, '#f6b73a', ss(.845, .905, z) * ss(.05, .12, x) * .22)
    pt = (1 - ss(536, 585, pat[..., 0])) * ss(.905, .935, z) * ss(524, 536, pat[..., 0]) * (1 - ss(190, 214, pat[..., 1]))
    pale = over(pale, '#fbd765', (1 - ss(580, 632, pat[..., 0])) * ss(.915, .935, z) * ss(518, 540, pat[..., 0]) * .6)
    pale = over(pale, '#f08a12', pt)
    pale = over(pale, '#77797a', ss(596, 634, pat[..., 0]) * (z > .86) * .85)
    return pale * white[..., None] + dark * (1 - white[..., None]), white, band[..., 0]
def paint(TW, TH):
    v = (np.arange(TH) + .5) / TH; th = ((np.arange(TW) + .5) / TW - .5) * 2 * math.pi
    vv, tt = np.meshgrid(v, th, indexing='ij'); P = surf(vv, tt); c, w, _ = tone(P[..., 0], P[..., 2]); return c * (.62 + .36 * w[..., None])  # 羽毛底下的影子
SPECIES = globals().get('SPECIES')  # 其他種類的企鵝（tools/penguin_species.py）：花紋、嘴巴、腳色換掉，做到腳就停
if SPECIES: exec(compile(open(os.path.join(HERE, 'penguin_tones.py')).read(), 'penguin_tones.py', 'exec')); tone = lambda x, z: (lambda c, w, b: (c, w, b))(*tone_sp(np.stack([x, np.full_like(x, .05), z], -1)))
IM_BODY = image('body_col', paint(1024, 1024))
M_FEATHER = mat('feather', rough=.85, img=IM_BODY)
M_INNER = mat('feather_in', '#d8d3c6', .95)
M_BLACK = mat('black_feather', '#17191d', .55)
M_DOWN = mat('down', '#dcdcda', 1.0); M_FAT = mat('fat', '#f7e6bf', .45, sss=.3)

# ================= 羽毛：一片一片長出來，每片由好幾根羽絲組成 =================
from mathutils.kdtree import KDTree
def fibre_mat(name, rough, spec=.5, thru=0):
    m = bpy.data.materials.new(name); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if thru:  # 白羽毛會透光，看起來才是蓬鬆的白，不是灰
        o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); tl = nt.nodes.new('ShaderNodeBsdfTranslucent'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = thru
        nt.links.new(a.outputs['Color'], tl.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    return m
M_FIB = fibre_mat('fibre', .42); M_VELVET = fibre_mat('fibre_head', .6, .3); M_FLUFF = fibre_mat('fibre_down', .9, .1, .5); M_SATIN = fibre_mat('fibre_white', .45, .35, .5)
def scatter(V, F, r, attrs=(), keep=None):
    """在網格上撒點，彼此至少隔 r（不規則但均勻，不會排成格子）→ 點、法線、內插的屬性"""
    V = np.asarray(V, float); T = np.array([t for f in F for t in ([f[:3]] if len(f) == 3 else [f[:3], (f[0], f[2], f[3])] if len(f) == 4 else [])])
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; fn = np.cross(b - a, c - a); ar = np.linalg.norm(fn, axis=1) / 2
    vn = np.zeros_like(V)
    for q in range(3): np.add.at(vn, T[:, q], fn)
    if keep is not None: ar = ar * keep(V[T].mean(1))
    n = int(ar.sum() / (r * r) * 3.5); t = rng.choice(len(T), n, p=ar / ar.sum()); u, w = rng.random(n), rng.random(n); m = u + w > 1; u[m] = 1 - u[m]; w[m] = 1 - w[m]
    B = np.stack([1 - u - w, u, w], 1); lerp = lambda A: (A[T[t]] * B.reshape(n, 3, *[1] * (A.ndim - 1))).sum(1); P = lerp(V)
    kd = KDTree(n)
    for i, q in enumerate(P): kd.insert(q, i)
    kd.balance(); alive = np.ones(n, bool)
    for i in range(n):
        if alive[i]:
            for _, k, _ in kd.find_range(P[i], r):
                if k > i: alive[k] = False
    N = lerp(vn); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    return P[alive], N[alive], [lerp(np.asarray(A, float))[alive] for A in attrs]
S_ = np.array([0, .3, .55, .8, 1.0]); SIDE = np.array([.12, .72, 1, .92, .5]); RISE = np.array([-.35, .55, 1, .85, .3])
def swirl(P, k=26):
    """慢慢變化的亂數，讓羽毛的方向和顏色有自然的起伏"""
    return (np.sin(P[:, 0] * k * 1.1 + 3 * np.sin(P[:, 2] * k * .7) + 1.3) + np.sin(P[:, 1] * k * 1.3 + 2 * np.sin(P[:, 2] * k * .9 + P[:, 0] * k)) + np.sin(P[:, 2] * k * 1.7 + P[:, 1] * k * .8)) / 3
def plume(name, P, N, T, col, tip, L, W, lift, nb, rad, m, layer, part, ex, tipk=None, wild=.12, fluff=0, mirror=False, calm=1.0, lay=False):
    """P 根部、N 法線、T 羽毛順的方向、col 顏色、tip 尖端顏色（都是 sRGB）；L 長、W 半寬、lift 拱起多高、nb 每片幾根羽絲"""
    n = len(P); f = lambda x: np.broadcast_to(np.asarray(x, float), (n,))[:, None, None]
    T = T - (T * N).sum(1)[:, None] * N; T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]; B = np.cross(N, T)
    an = swirl(P) * .16 + rng.normal(0, .10, n); T, B = T * np.cos(an)[:, None] + B * np.sin(an)[:, None], B * np.cos(an)[:, None] - T * np.sin(an)[:, None]
    a = np.linspace(-1, 1, nb)[None] + rng.normal(0, .5 / nb, (n, nb)); size = (1 + rng.normal(0, .07 if lay else .14, n))[:, None, None]
    al = f(L) * size * S_ * (1 - .26 * a[..., None] ** 2) * (1 + rng.normal(0, .07, (n, nb, 1)))
    si = f(W) * size * (a[..., None] * SIDE + rng.normal(0, wild, (n, nb, 1)) * S_ ** 2)
    ri = f(lift) * ((np.array([0, .45, .8, 1, .95]) if lay else RISE) * (1 - .55 * a[..., None] ** 2) + rng.normal(0, .09 if lay else .22, (n, nb, 1)) * S_ ** 2) * (1 + (.12 if lay else .5) * rng.random((n, 1, 1)))
    if fluff:  # 絨毛：往外散開、捲捲的
        ph = rng.random((n, nb, 1)) * 6.283; si = si + fluff * S_ * np.sin(S_ * 5 + ph); al = al * .7 + fluff * S_ * np.cos(S_ * 4 + ph * 1.7); ri = f(lift) * S_ ** .7 * (.45 + .75 * rng.random((n, nb, 1)))
    Q = P[:, None, None] + T[:, None, None] * al[..., None] + B[:, None, None] * si[..., None] + N[:, None, None] * ri[..., None]
    k = np.zeros((n, nb, 5)) if tipk is None else np.clip(np.broadcast_to(np.asarray(tipk), (n,))[:, None, None] * ss(.35, .85, S_) * (1 - .5 * a[..., None] ** 2) * (.55 + .9 * rng.random((n, 1, 1))), 0, 1)
    C = col[:, None, None] * (1 - k[..., None]) + (np.broadcast_to(tip, (n, 3)) if tip is not None else col)[:, None, None] * k[..., None]
    C = C * (1 + rng.normal(0, .035 * calm, (n, 1, 1, 1)) + rng.normal(0, .03 * calm, (n, nb, 1, 1))) * (1 - .14 * calm + .14 * calm * ss(0, .5, S_))[None, None, :, None]; C = np.clip(C, 0, 1); C = np.where(C > .04045, ((C + .055) / 1.055) ** 2.4, C / 12.92)
    if 'PLUMES' in globals(): PLUMES.append(dict(name=name, P=P, N=N, T=T, col=np.array(np.broadcast_to(col, (n, 3))), tip=tip, tipk=tipk, L=np.array(np.broadcast_to(np.asarray(L, float), (n,))), W=np.array(np.broadcast_to(np.asarray(W, float), (n,))), layer=layer, part=part, ex=ex, mirror=mirror, Q=Q, C=C)); return  # 給網頁用：只記下來（tools/penguin_export.py）
    R = rad * np.array([.8, 1, 1, .8, .22]) * np.ones((n, nb, 1))
    for sg in ((1, -1) if mirror else (1,)):
        hc = bpy.data.hair_curves.new(name); hc.add_curves([5] * (n * nb)); hc.attributes['position'].data.foreach_set('vector', (Q * [1, sg, 1]).astype(np.float32).ravel())
        r_ = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT'); r_.data.foreach_set('value', R.astype(np.float32).ravel())
        c_ = hc.attributes.new('Col', 'FLOAT_COLOR', 'POINT'); cc = np.ones((n * nb * 5, 4), np.float32); cc[:, :3] = C.reshape(-1, 3); c_.data.foreach_set('color', cc.ravel())
        hc.materials.append(m); o = bpy.data.objects.new(name + ('_L' if sg < 0 else ''), hc); SC.collection.objects.link(o); PIECES.append((o, layer, part, np.array(ex, float) * [1, sg, 1]))
    print('PLUME', name, n, 'feathers', n * nb * (2 if mirror else 1), 'fibres')
def body_mesh(v0, v1, inset=0.0, nv=420, nt=360):
    vv, tt = np.meshgrid(np.linspace(v0, v1, nv), np.linspace(-math.pi, math.pi, nt, endpoint=False), indexing='ij'); V = surf(vv, tt, inset)
    T = surf(np.minimum(vv + .002, 1), tt, inset) - surf(vv - .002 * (vv > .002), tt, inset); F = [f[::-1] for f in gridF(nv, nt, True)]
    # 法線朝外
    a, b, c = (V.reshape(-1, 3)[list(F[len(F) // 2])[q]] for q in range(3)); ctr = V[nv // 2].mean(0)
    if np.cross(b - a, c - a) @ (a - ctr) < 0: F = [f[::-1] for f in F]
    return V.reshape(-1, 3), F, vv.ravel(), T.reshape(-1, 3)

def th_split(v):
    """黑白交界的角度：外層羽毛從這裡分成肚子、背兩片"""
    t = np.linspace(.05, math.pi - .05, 400); P = surf(np.full(400, v), t); return t[np.argmin(abs(P[:, 0] - xb(P[:, 2])))]
def shell(name, v0, v1, t0, t1, din, dout, m, layer, part, ex, nv=150, nt=90, fuzz=0, uv=True, m_in=None):
    """厚厚一片：外面、裡面、四邊。t0/t1 可以是 v 的函式；din 可以是 (v, k) 的函式（k 0～1 沿角度）"""
    v = np.linspace(v0, v1, nv); k = np.linspace(0, 1, nt); vv, kk = np.meshgrid(v, k, indexing='ij')
    a = np.array([t0(q) if callable(t0) else t0 for q in v])[:, None]; b = np.array([t1(q) if callable(t1) else t1 for q in v])[:, None]
    tt = a + (b - a) * kk; full = not callable(t0) and abs(t1 - t0 - 2 * math.pi) < 1e-6
    do = dout(vv, kk) if callable(dout) else np.full(vv.shape, dout); di = din(vv, kk) if callable(din) else np.full(vv.shape, din)
    if fuzz: do = do + rng.normal(0, fuzz, do.shape)
    A = surf(vv, tt, do).reshape(-1, 3); B = surf(vv, tt, di).reshape(-1, 3); n = nv * nt
    UV = np.stack([(tt / (2 * math.pi) + .5), vv], -1).reshape(-1, 2)
    F = gridF(nv, nt) + [tuple(reversed(f)) for f in gridF(nv, nt, off=n)]; inner = len(gridF(nv, nt))
    for i in range(nv - 1):
        if not full:
            F.append((i * nt, (i + 1) * nt, n + (i + 1) * nt, n + i * nt)); F.append((n + i * nt + nt - 1, n + (i + 1) * nt + nt - 1, (i + 1) * nt + nt - 1, i * nt + nt - 1))
    for j in range(nt - 1):
        F.append((j + 1, j, n + j, n + j + 1)); q = (nv - 1) * nt; F.append((q + j, q + j + 1, n + q + j + 1, n + q + j))
    o = obj(name, np.vstack([A, B]), F, m, layer, part, ex, uv=np.vstack([UV, UV]), fix=False)
    me = o.data
    if m_in:
        me.materials.append(m_in); idx = np.zeros(len(me.polygons), np.int32); idx[inner:] = 1
        if v0 < .01: me.materials.append(M_BLACK); idx[[i for i, q in enumerate(me.polygons) if i >= inner and min(j % n // nt for j in q.vertices) < 14]] = 2
        me.polygons.foreach_set('material_index', idx)
    if v0 > .01: me.flip_normals()  # 左右範圍由負到正的片，面會朝內：翻過來
    e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = math.radians(50)
    return o

# ---------- 第 1 層：外面 ----------
D1, D2, D3 = .010, .018, .046  # 外層羽毛、絨毛、脂肪各自到多深
PI = math.pi
shell('head', .0, V_NECK, -PI, PI, D1 * .7, 0, M_FEATHER, 1, 'head', (.06, 0, .22), nv=130, nt=150, m_in=M_INNER)
shell('belly', V_NECK, 1, lambda v: -th_split(v), th_split, D1, 0, M_FEATHER, 1, 'belly', (.38, 0, 0), nv=200, nt=130, m_in=M_INNER)
shell('back', V_NECK, 1, th_split, lambda v: 2 * PI - th_split(v), D1, 0, M_FEATHER, 1, 'back', (-.38, 0, 0), nv=200, nt=130, m_in=M_INNER)
EYE = np.array([H(466, 138)[0], 0, H(466, 138)[1]])
def eye_far(P, r=.0088): return np.hypot((P[:, 0] - EYE[0]) / 1.12, (P[:, 2] - EYE[2]) / .92) > r
V, F, vv_, T_ = body_mesh(.035, V_NECK); P, N, (T,) = scatter(V, F, .0017, [T_]); m = eye_far(P, .0080); P, N, T = P[m], N[m], T[m]
c, w, _ = tone(P[:, 0], P[:, 2]) if not SPECIES else tone_sp(P); g = ss(.045, .16, np.interp(P[:, 0], [-.06, .19], [.25, 0]))  # 越靠近嘴越短
for nm, m, mt in (('fur_head', w < .5, M_VELVET), ('fur_nape', w >= .5, M_SATIN)): plume(nm, P[m], N[m], T[m], c[m], None, .0040 + .0050 * g[m], .0011 + .0007 * g[m], .0007 + .0006 * g[m], 7, .00015, mt, 1, 'head', (.06, 0, .22), lay=True)
V, F, vv_, T_ = body_mesh(V_NECK - .004, .995); P, N, (T, v_) = scatter(V, F, .0040, [T_, vv_]); c, w, band = tone(P[:, 0], P[:, 2]) if not SPECIES else tone_sp(P)
fr = P[:, 0] > xb(P[:, 2]); up = 1 - ss(.70, .86, P[:, 2])
for nm, part, ex, m, tk in (('fur_back', 'back', (-.38, 0, 0), ~fr, .92),):
    pal = w[m] > .5; low = 1 - ss(.10, .22, P[m, 2])
    tk = None if tk is None else np.where(pal, 0, tk * (1 - .92 * band[m])) * (.8 + .3 * swirl(P[m], 40))
    plume(nm, P[m] - N[m] * .0009, N[m], T[m], c[m], srgb(TIP if SPECIES else '#858f99'), .0082 + .0036 * up[m], .0021 + .0005 * up[m], .0013 + .0007 * up[m], 11, .00021, M_FIB, 1, part, ex, tipk=tk)
P, N, (T,) = scatter(V, F, .0031, [T_], keep=lambda q: q[:, 0] > xb(q[:, 2]) - .001); m = P[:, 0] > xb(P[:, 2]); P, N, T = P[m], N[m], T[m]; c, w, _ = tone(P[:, 0], P[:, 2]) if not SPECIES else tone_sp(P); low = 1 - ss(.11, .24, P[:, 2]); nk = ss(.74, .86, P[:, 2])
plume('fur_belly', P, N, T, c, None, .0105 + .004 * low - .0022 * nk, .0021 - .0004 * nk, .0016 + .0005 * low - .0004 * nk, 13, .00017, M_SATIN, 1, 'belly', (.38, 0, 0), wild=.16, calm=.45, lay=True)
# 腿上白色的羽毛褲子
M_WHITE = mat('white_feather', '#efece2', .85)
def trouser(P):
    d = cone(P, (.004, .060, .185), (-.004, .070, .060), .080, .047)
    a = np.arctan2(P[:, 1] - .070, P[:, 0]); return d + .0008 * np.sin(a * 17 + np.sin(P[:, 2] * 70 + a * 3) * 1.3) * (1 - ss(.045, .12, P[:, 2]))
V, F = march(lambda P: np.maximum(trouser(P), .024 - P[:, 2]), (-.10, -.02, .02), (.10, .165, .28), .0030); TR = (V, F); obj('trouser', V, F, M_WHITE, 1, 'belly', (.38, 0, 0), mirror=True)

V, F = TR; ctr = np.array([0, .07, .15]); P, N, _ = scatter(V, F, .0032, keep=lambda q: q[:, 2] > .0255)
if ((P - ctr) * N).sum(1).mean() < 0: N = -N
low = 1 - ss(.030, .065, P[:, 2]); T = np.tile([0., 0, -1], (len(P), 1))
plume('fur_leg', P, N, T, np.tile(srgb('#faf7ef'), (len(P), 1)) * (1 - .06 * low[:, None]), None, .0130 + .008 * low, .0022, .0017 + .0016 * low, 13, .00017, M_SATIN, 1, 'belly', (.38, 0, 0), wild=.2, calm=.5, mirror=True, lay=True)
# 嘴：上面黑、下面有一條橘粉色
def skin(m, scale, dist, cols=None, rough=None, stretch=(1, 1, 1), kind='noise'):
    """表皮的細紋：noise 是角質的細條紋，cell 是一顆一顆的鱗片"""
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); N_ = nt.nodes.new; ln = nt.links.new
    co = N_('ShaderNodeTexCoord'); mp = N_('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; ln(co.outputs['Object'], mp.inputs[0])
    ns = N_('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = scale * (.22 if kind == 'cell' else 1); ns.inputs['Detail'].default_value = 5; ln(mp.outputs[0], ns.inputs['Vector']); h = ns.outputs['Fac']
    if kind == 'cell':
        wr = N_('ShaderNodeVectorMath'); wr.operation = 'MULTIPLY_ADD'; wr.inputs[1].default_value = (.004,) * 3; ln(ns.outputs['Color'], wr.inputs[0]); ln(mp.outputs[0], wr.inputs[2])
        vo = N_('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale; ln(wr.outputs[0], vo.inputs['Vector'])
        mr = N_('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Max'].default_value = .30; ln(vo.outputs['Distance'], mr.inputs[0]); h = mr.outputs[0]
        ad = N_('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 1.2; ln(ns.outputs['Fac'], ad.inputs[0]); ln(h, ad.inputs[2]); hh = ad.outputs[0]
    else: hh = h
    bp = N_('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = dist; ln(hh, bp.inputs['Height']); ln(bp.outputs[0], b.inputs['Normal'])
    if cols:
        r = N_('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*lin(cols[0]), 1); r.color_ramp.elements[1].color = (*lin(cols[1]), 1)
        if kind != 'cell': r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        ln(h, r.inputs[0]); ln(r.outputs[0], b.inputs['Base Color'])
    if rough:
        q = N_('ShaderNodeMapRange'); q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = rough; ln(ns.outputs['Fac'], q.inputs[0]); ln(q.outputs[0], b.inputs['Roughness'])
    return m
M_BEAK = skin(mat('beak', '#1a1a1e', .4), 260, .0007, ('#121114', '#2b272a'), (.28, .62), (.22, 1, 1)); M_PLATE = skin(mat('beak_plate', '#e8795a', .4, sss=.25), 160, .0004, ('#dd6a55', '#ee8a62'), (.30, .55), (.3, 1, 1))
def beak_loft(top, bot, w, n=70, k=24):
    T = cr([H(*p) for p in top], n); B = cr([H(*p) for p in bot], n); W = cr(w, n)[:, 0]; th = np.linspace(0, 2 * PI, k, endpoint=False)
    C = (T + B) / 2; h = (T - B) / 2; co, si = np.cos(th), np.sin(th)
    V = np.stack([C[:, None, 0] + co * h[:, None, 0], W[:, None] * np.sign(si) * abs(si) ** .85, C[:, None, 1] + co * h[:, None, 1]], -1).reshape(-1, 3)
    return V, gridF(n, k, True) + [tuple(range(k)), tuple(range((n - 1) * k, n * k))]
if SPECIES:
    def beak_mat(m):  # 顏色照每一點，再乘一點角質的細紋
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); l = b.inputs['Base Color'].links[0]; src = l.from_socket; v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'; mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(src, mx.inputs[0]); nt.links.new(v.outputs['Color'], mx.inputs[1]); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
    M_BEAK.name = 'beak_x'; M_PLATE.name = 'plate_x'
    M_BEAK = skin(mat('beak', '#1a1a1e', .4), 260, .0007, ('#d8d8d8', '#ffffff'), (.28, .60), (.22, 1, 1)); beak_mat(M_BEAK)
    BK1 = beak_loft(*BEAK[:3]); BK2 = beak_loft(*BEAK[3:]); obj('beak_up', *BK1, M_BEAK, 1, 'beak', (.24, 0, .20), col=beak_col(BK1[0])); obj('beak_low', *BK2, M_BEAK, 1, 'beak', (.24, 0, .20), col=beak_col(BK2[0]))
else:
    V, F = beak_loft([(425, 126), (398, 137), (370, 152), (340, 164), (315, 179), (301, 195)], [(432, 163), (400, 164), (365, 171), (335, 181), (314, 190), (302, 197)], [.026, .0172, .0125, .009, .006, .0015])
    BK1 = (V, F); obj('beak_up', V, F, M_BEAK, 1, 'beak', (.24, 0, .20))
    V, F = beak_loft([(432, 160), (400, 160), (365, 167), (335, 177), (316, 187), (305, 194)], [(432, 188), (402, 183), (370, 184), (340, 190), (318, 195), (308, 197)], [.025, .0162, .0115, .008, .005, .0015])
    obj('beak_low', V, F, M_BEAK, 1, 'beak', (.24, 0, .20))
    BK2 = (V, F)
for (V_, F_), ry, up_ in ((BK1, 404, .35), (BK2, 392, .0)):
    P, N, _ = scatter(V_, F_, .0016, keep=lambda q: (q[:, 0] < H(ry, 0)[0]) & (q[:, 0] > H(431, 0)[0])); m = P[:, 0] < H(ry, 0)[0] - .013 * np.abs(rng.random(len(P)) ** 2) - .10 * np.abs(P[:, 1]); P, N = P[m], N[m]
    ax_ = np.array([P[:, 0].mean(), 0, P[:, 2].mean()]); N = np.where((((P - ax_) * N)[:, 1:].sum(1) < 0)[:, None], -N, N); T = np.tile([-1., 0, up_], (len(P), 1)) + np.array([0, .3, 0]) * np.sign(P[:, 1:2])
    plume('fur_bill', P, N, T, np.tile(srgb('#121112'), (len(P), 1)), None, .0046, .0011, .0006, 7, .00015, M_VELVET, 1, 'head', (.06, 0, .22), lay=True)
if not SPECIES or PLATE: V, F = beak_loft(*PLATE) if SPECIES else beak_loft([(446, 156), (425, 157), (395, 160), (365, 168), (348, 177)], [(446, 161), (425, 170), (395, 176), (365, 180), (348, 180)], [.0366, .0292, .0168, .0126, .0085])
if not SPECIES or PLATE: obj('beak_plate', V, F, M_PLATE if not SPECIES else skin(mat('beak_plate', '#f0803c', .4), 160, .0004, ('#ee7a3a', '#f79a55'), (.30, .55), (.3, 1, 1)), 1, 'beak', (.24, 0, .20))

# 眼睛
ex, ez = H(466, 138)
def head_y(x, z):
    vv, tt = np.meshgrid(np.linspace(0, V_NECK, 300), np.linspace(.02, PI - .02, 300), indexing='ij'); P = surf(vv, tt).reshape(-1, 3); return P[np.argmin((P[:, 0] - x) ** 2 + (P[:, 2] - z) ** 2), 1]
ey = head_y(ex, ez)
V, F = march(lambda P: ell(P, (ex, ey - .0040, ez), (.0090, .0070, .0076)), (ex - .01, ey - .012, ez - .01), (ex + .01, ey + .006, ez + .01), .0007)
r_ = np.hypot(V[:, 0] - ex, V[:, 2] - ez); ecol = np.where((r_ < .0040)[:, None], lin('#060607'), lin('#24150e'))
obj('eye', V, F, mat('eye', rough=.05, vcol=True, coat=1), 1, 'eyes', (.16, .09, .27), col=ecol, mirror=True)
# 眼皮：一圈黑色的細邊，杏仁形
a_ = np.linspace(0, 2 * PI, 40); V, F = sweep(np.stack([ex + .0090 * np.cos(a_) , ey - .0002 - .0012 * np.cos(a_) ** 2, ez + 0.0058 * np.sin(a_) + .0014 * np.cos(a_)], -1), .0011, up=(0, 1, 0), n=80, k=8)
obj('lid', V, F, M_BLACK, 1, 'head', (.06, 0, .22), mirror=True)

# 翅膀
SH = np.array([0.0, .150, .765])
FC = cr([(.006, .104, .800), (.010, .160, .765), (.013, .200, .695), (.013, .219, .600), (.004, .223, .500), (-.010, .219, .400), (-.028, .210, .320), (-.040, .205, .285)], 120)
FW = np.maximum(cr([.012, .034, .046, .054, .055, .048, .034, .008], 120)[:, 0], .004); FT = cr([.008, .020, .0150, .0115, .0095, .0075, .0055, .0025], 120)[:, 0]
def flipper(scale=1.0, k=44, bias=.15):
    th = np.linspace(0, 2 * PI, k, endpoint=False); co, si = np.cos(th), np.sin(th)
    x = FC[:, None, 0] + FW[:, None] * scale * co; y = FC[:, None, 1] + FT[:, None] * scale * np.sign(si) * abs(si) ** .8 * (1 + bias * co) - .10 * (x - FC[:, None, 0]) ** 2 / .05
    z = np.repeat(FC[:, None, 2], k, 1) + .12 * (x - FC[:, None, 0]); return np.stack([x, y, z], -1).reshape(-1, 3), gridF(120, k, True) + [tuple(range(k)), tuple(range(119 * k, 120 * k))], th
V, F, th = flipper(k=160); s_ = np.repeat(np.arange(120) / 119, 160); t_ = np.tile(th, 120)
row = np.floor(s_ * 119); lat = np.cos(t_)
inside = ss(-.10, -.32, np.sin(t_)) * ss(.0, .06, 1 - s_ - .05)
stripe = np.clip(np.sin(np.arange(len(V)) * 0 + lat * 62) * .5 + .4, 0, 1); fc = lin('#2a2e34')[None] * (1 - .15 * stripe[:, None]) + lin('#7b8590')[None] * (.13 * stripe[:, None])
fc = fc * (1 - inside[:, None]) + lin('#efece2')[None] * inside[:, None]
edge = np.clip(1 - np.abs(t_ - PI) / .16, 0, 1) * ss(.12, .25, s_) * (1 - ss(.85, .95, s_)); fc = fc * (1 - edge[:, None]) + lin('#dcdcd4') * edge[:, None]
fc = lin('#1c1f24')[None] * (1 - inside[:, None]) + lin('#d8d4c8')[None] * inside[:, None]
obj('flipper', V, F, mat('flipper', rough=.7, vcol=True), 1, 'wings', (0, .22, 0), col=fc, mirror=True)
q = V.reshape(120, 160, 3); T_ = np.gradient(q, axis=0).reshape(-1, 3); P, N, (T, sx, cx, sn) = scatter(V, F, .0021, [T_, s_, lat, np.sin(t_)])
if (N[:, 1] * np.sign(sn)).mean() < 0: N = -N
ins = ss(-.10, -.32, sn) * ss(.0, .06, 1 - sx - .05); ed = ss(-.90, -.975, cx) * ss(.10, .22, sx) * (1 - ss(.88, .96, sx)); ed2 = ss(-.72, -.95, cx) * ss(.10, .25, sx)
T = T / np.linalg.norm(T, axis=1)[:, None] + np.array([-1., 0, 0]) * (.10 + .55 * ed2[:, None])
c = srgb('#24272c') * (1 - ins[:, None]) + srgb('#f1eee4') * ins[:, None]; c = c * (1 - ed[:, None]) + srgb('#d9dad6') * ed[:, None]
plume('fur_flipper', P - N * .0004, N, T, c, srgb('#868f98'), .0036 + .0050 * ed2, .0010 + .0002 * ed2, .0008, 5, .00020, M_FIB, 1, 'wings', (0, .22, 0), tipk=(.55 + .12 * swirl(P, 60)) * (1 - ins) * (1 - ed), wild=.06, mirror=True)

# 尾巴：一排硬硬的窄羽毛
parts = []
for lay, n_, L_ in ((0, 9, .150), (1, 8, .125)):
    for i in range(n_):
        a = (i / (n_ - 1) - .5) * 2; r0 = np.array([-.088 - .010 * lay, a * .040, .165 + lay * .012]); d = np.array([-.62, a * .34, -.80 + .10 * abs(a)]); d /= np.linalg.norm(d); L = L_ * (1 - .22 * abs(a))
        parts.append(sweep([r0, r0 + d * L * .5, r0 + d * L * .85 + [-.002, 0, 0], r0 + d * L + [-.005, 0, 0]], [.0022, .0024, .0018, .0008], [.008, .0125, .0095, .002], up=(-.8, 0, .6), n=24, k=10))
V, F = join(parts); obj('tail', V, F, M_BLACK, 1, 'tail', (-.52, 0, -.03))
P, N, _ = scatter(V, F, .0026); T = np.stack([np.full(len(P), -.62), P[:, 1] * 5, np.full(len(P), -.78)], 1)
plume('fur_tail', P - N * .0003, N, T, np.tile(srgb('#1a1b1e'), (len(P), 1)), srgb('#5d6166'), .010, .0011, .0006, 6, .00016, M_FIB, 1, 'tail', (-.52, 0, -.03), tipk=.35, wild=.05, lay=True)

# 腳：黑色、有鱗片，三根趾頭加蹼、大爪子
M_FOOT = skin(mat('foot', rough=.6), 400, .0008, FOOT if SPECIES else ('#1a1513', '#3b312b'), (.40, .68), kind='cell'); M_CLAW = skin(mat('claw', '#0e0e10', .35), 300, .0005, CLAW if SPECIES else ('#0c0b0c', '#2a2422'), (.25, .55), (.2, 1, 1))
TOES = [((-.005, .068, .030), (.062, .100, .017), (.098, .112, .012)), ((-.005, .066, .030), (.074, .070, .019), (.124, .071, .013)), ((-.005, .062, .030), (.062, .040, .017), (.100, .030, .012))]
def foot(P):
    ds = [cone(P, (-.022, .066, .072), (-.004, .067, .034), .019, .022), cone(P, (-.020, .066, .020), (.0, .067, .026), .013, .020)]
    for a, b, c in TOES: ds += [cone(P, a, b, .0170, .0130), cone(P, b, c, .0130, .0100)]
    d = sus(ds, .012)
    web = np.maximum(np.abs(P[:, 2] - (.022 - .10 * np.clip(P[:, 0], 0, .1))) - .0042, np.maximum(np.abs(P[:, 1] - (.0675 + .03 * np.clip(P[:, 0], 0, 1))) - (.018 + .33 * np.clip(P[:, 0], 0, .1)), np.maximum(P[:, 0] - .070, -P[:, 0])))
    d = su(d, web, .008)
    # 趾頭上一圈一圈的皺褶
    d = d + .0011 * np.maximum(0, np.cos(P[:, 0] * 560 + 2.2 * np.sin(P[:, 1] * 130))) ** 6 * (P[:, 2] > .010)
    return np.maximum(d, .001 - P[:, 2])
V, F = march(foot, (-.055, .005, 0), (.145, .135, .1), .0017)
k = np.clip(np.cos(V[:, 0] * 900) * np.cos((V[:, 1] + V[:, 2] * .6) * 900), 0, 1)[:, None]; col = lin('#1b1a1c') * (1 - k) + lin('#4a4442') * k
obj('foot', V, F, M_FOOT, 1, 'feet', (.06, .05, -.14), col=col, mirror=True)
parts = []
for a, b, c in TOES:
    c = np.array(c); d = c - np.array(b); d[2] = 0; d /= np.linalg.norm(d)
    parts.append(sweep([c + [0, 0, .001], c + d * .016 + [0, 0, .004], c + d * .028 + [0, 0, -.001], c + d * .036 + [0, 0, -.009]], [.0080, .0068, .0045, .0008], [.0068, .0056, .0036, .0007], up=(0, 0, 1), n=24, k=14))
V, F = join(parts); obj('claws', V, F, M_CLAW, 1, 'feet', (.06, .05, -.14), mirror=True)

if SPECIES: raise StopIteration  # 骨頭、內臟、絨毛和皇帝企鵝共用

# ---------- 第 2 層：保暖（絨毛、脂肪）----------
H2 = PI / 2
V0 = 3.2 / (len(RINGS) - 1)
for nm, a, b, sgn in (('front', -H2, H2, 1), ('rear', H2, 3 * H2, -1)):
    shell('down_' + nm, V0, .985, a, b, D2, D1 + .001, M_DOWN, 2, 'down', (.46 * sgn, 0, .0), nv=210, nt=160, fuzz=.0013)
    shell('fat_' + nm, V0, .975, a, b, D3, D2 + .001, M_FAT, 2, 'fat', (.23 * sgn, 0, .0), nv=140, nt=90)

V, F, vv_, T_ = body_mesh(V0 + .004, .98, D1 + .001); P, N, (T, co) = scatter(V, F, .0052, [T_, np.tile(np.cos(np.linspace(-PI, PI, 360, endpoint=False)), 420)])
for nm, m, sgn in (('front', co > 0, 1), ('rear', co <= 0, -1)):
    plume('fluff_' + nm, P[m] - N[m] * .003, N[m], T[m], np.tile(srgb('#f1f0ed'), (m.sum(), 1)), None, .0085, .0040, .0075, 16, .00016, M_FLUFF, 2, 'down', (.46 * sgn, 0, 0), wild=.5, fluff=.0028)

# ---------- 第 3 層：肌肉 ----------
def muscle_mat(name, a): return mat(name, rough=.42, vcol=True, sss=.25)
M_MUS = muscle_mat('muscle', 0)
def patch(name, v0, v1, t0, t1, d0, thick, part, ex, fib=(30, 6), nv=120, nt=90, cols=('#e79283', '#cf6a5f'), mirror=True):
    """一塊肌肉：中間厚、邊緣薄，表面有一條一條的纖維，兩頭接白色的肌腱"""
    v = np.linspace(0, 1, nv); k = np.linspace(0, 1, nt); vv, kk = np.meshgrid(v, k, indexing='ij')
    A0 = np.interp(v, np.linspace(0, 1, len(t0)), t0)[:, None]; A1 = np.interp(v, np.linspace(0, 1, len(t1)), t1)[:, None]
    A0, A1 = [np.convolve(np.pad(q[:, 0], 12, 'edge'), np.hanning(25) / np.hanning(25).sum(), 'valid')[:, None] for q in (A0, A1)]
    r = np.maximum(np.abs(2 * vv - 1) ** 3.2, 0) + np.abs(2 * kk - 1) ** 3.2; e = np.sqrt(np.clip(1 - r, 0, 1))
    q_ = kk * fib[0] * 1.5 + vv * fib[1] * 1.5; fibre = .6 * np.sin(q_ * 2 * PI + .8 * np.sin(vv * 9 + kk * 5)) + .4 * np.sin(q_ * .37 * 2 * PI + 2 * np.sin(vv * 4 + 1)); T = A0 + (A1 - A0) * kk; VV = v0 + (v1 - v0) * vv
    mid = d0 + thick * .5
    o_ = mid - thick * .5 * e - .0009 * fibre * e; i_ = mid + thick * .5 * e
    A = surf(VV, T, o_).reshape(-1, 3); B = surf(VV, T, i_).reshape(-1, 3); n = nv * nt
    tend = np.clip(1 - e * 1.6, 0, 1).reshape(-1, 1) ** 1.5; f01 = (.5 + .5 * fibre).reshape(-1, 1)
    c = (lin(cols[0]) * f01 + lin(cols[1]) * (1 - f01)) * (1 - tend) + lin('#f3e6dc') * tend
    F = gridF(nv, nt) + [tuple(reversed(f)) for f in gridF(nv, nt, off=n)]
    ev = np.tile(e.ravel(), 2); F = [f for f in F if max(ev[i] for i in f) > 0]
    return obj(name, np.vstack([A, B]), F, M_MUS, 3, part, ex, col=np.vstack([c, c]), mirror=mirror)
d3 = D3 + .001
patch('pect', vz(.775), vz(.34), [.25, .05, .035, .035, .04, .06, .15], [1.75, 1.62, 1.45, 1.25, 1.0, .75, .45], d3, .030, 'pectoral', (.20, .20, 0), fib=(20, 7), nv=170, nt=130)
patch('supra', vz(.735), vz(.40), [.28, .12, .10, .10, .14, .2], [1.15, 1.05, .9, .75, .6, .4], d3 + .032, .020, 'supra', (.10, .10, .0), fib=(4, 13), cols=('#ef9f8b', '#d06d60'))
patch('backm', vz(.76, False), vz(.27, False), [2.35, 2.25, 2.3, 2.45, 2.6], [3.08, 3.08, 3.08, 3.08, 3.06], d3, .020, 'backMuscle', (-.24, .05, 0), fib=(9, 1))
patch('neckm', 4.4 / 18, 8.6 / 18, [.12, .10, .12], [3.0, 3.02, 3.0], d3, .034, 'neckMuscle', (.0, .17, .05), fib=(22, 5), cols=('#ea9583', '#cb6357'))
def legm(P):
    h, kn, an = (-.085, .062, .335), (.018, .082, .262), (-.022, .066, .085)
    d = sus([cone(P, h, kn, .038, .030), cone(P, kn, (-.008, .074, .185), .033, .030), cone(P, (-.008, .074, .185), an, .029, .009), ell(P, (-.05, .075, .27), (.045, .024, .062))], .018)
    a = np.arctan2(P[:, 1] - .07, P[:, 0]); return d + .0005 * np.sin(a * 34 + P[:, 2] * 50)
V, F = march(legm, (-.14, .01, .06), (.07, .13, .39), .0026); a = np.arctan2(V[:, 1] - .07, V[:, 0]); f01 = (.5 - .5 * np.sin(a * 34 + V[:, 2] * 50))[:, None]; te = (1 - ss(.09, .15, V[:, 2]))[:, None]
obj('legm', V, F, M_MUS, 3, 'legMuscle', (.03, .15, -.03), col=(lin('#e79283') * f01 + lin('#cf6a5f') * (1 - f01)) * (1 - te) + lin('#f3e6dc') * te, mirror=True)

# ---------- 第 4 層：骨頭 ----------
M_BONE = mat('bone', '#e9dcc0', .5, sss=.12); M_BONE2 = mat('bone2', '#dccba8', .5, sss=.1)
# 頭骨
def hp(px, py, y=0): x, z = H(px, py); return np.array([x, y, z])
def skull(P):
    Q = P.copy(); Q[:, 1] = np.abs(Q[:, 1])
    d = ell(P, hp(530, 132), (.036, .027, .027), rot(12)); d = su(d, ell(P, hp(500, 122), (.026, .020, .019)), .012)
    beak = sus([cone(P, hp(478, 128), hp(425, 139), .013, .0085), cone(P, hp(425, 139), hp(360, 160), .0085, .0055), cone(P, hp(360, 160), hp(303, 193), .0055, .0014)], .006); d = su(d, beak, .009)
    d = su(d, cone(Q, hp(538, 160, .022), hp(440, 163, .013), .0032, .0030), .004)  # 顴骨
    d = su(d, cone(Q, hp(440, 163, .013), hp(350, 170, .004), .0030, .0024), .004)
    d = su(d, ell(P, hp(562, 140), (.010, .021, .017)), .008)
    d = cut(d, ell(Q, hp(488, 135, .0265), (.0235, .0245, .0205)), .003)  # 眼窩
    d = cut(d, cone(Q, hp(432, 148, .009), hp(385, 158, .006), .0032, .0018), .002)  # 鼻孔
    d = cut(d, ell(Q, hp(508, 112, .021), (.020, .0035, .0045), rot(20)), .003)  # 鹽腺的溝
    return d
V, F = march(skull, (*hp(585, 0)[:1], -.036, .915), (.325, .036, 1.055), .0014); obj('skull', V, F, M_BONE, 4, 'skull', (.08, 0, .13))
def jaw(P):
    Q = P.copy(); Q[:, 1] = np.abs(Q[:, 1]); return sus([cone(Q, hp(548, 172, .023), hp(500, 180, .021), .0040, .0048), cone(Q, hp(500, 180, .021), hp(430, 179, .012), .0048, .0036), cone(Q, hp(430, 179, .012), hp(312, 196, .0008), .0036, .0014)], .004)
V, F = march(jaw, (.03, -.03, .91), (.325, .03, .965), .0013); obj('jaw', V, F, M_BONE2, 4, 'skull', (.08, 0, .10))
a_ = np.linspace(0, 2 * PI, 40); c0 = hp(488, 135, .0185); V, F = sweep(np.stack([c0[0] +   .0125 * np.cos(a_), np.full(40, c0[1]), c0[2] + .0125 * np.sin(a_)], -1),   .0010, .0024, up=(0, 1, 0), n=70, k=8)
obj('ring', V, F, M_BONE2, 4, 'skull', (.08, 0, .13), mirror=True)
# 脊椎：一節一節
def vert(P, c, T, r, L, proc, wing):
    T = T / np.linalg.norm(T); Y = np.array([0, 1., 0]); D = np.cross(T, Y)  # D：往背的方向
    if D[0] > 0 and abs(T[2]) > .3: D = -D
    q = P - c; t, y, d = q @ T, q @ Y, q @ D; L2 = np.stack([t, y, d], -1)
    b = np.maximum(np.hypot(y, d) - r * (.82 + .30 * (2 * t / L) ** 2), np.abs(t) - L * .43)
    s = cone(L2, (0, 0, r * .6), (-L * .12, 0, r * .7 + proc), r * .42, r * .26); y2 = L2.copy(); y2[:, 1] = np.abs(y2[:, 1])
    w = cone(y2, (0, r * .5, r * .3), (-L * .15, r * .7 + wing, r * .5), r * .40, r * .24); z = cone(y2, (L * .42, r * .55, r * .95), (-L * .5, r * .5, r * 1.05), r * .24, r * .24)
    return sus([b, s, w, z], r * .28)
NECK = cr([(.040, 0, .952), (.004, 0, .925), (-.012, 0, .885), (.012, 0, .843), (.040, 0, .806), (.040, 0, .772), (.006, 0, .752), (-.040, 0, .738)], 400)
TRNK = cr([(-.040, 0, .738), (-.078, 0, .695), (-.100, 0, .635), (-.110, 0, .570), (-.112, 0, .505), (-.106, 0, .440)], 400)
def arcpts(C, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; q = (np.arange(n) + .5) / n * s[-1]; P = np.stack([np.interp(q, s, C[:, i]) for i in range(3)], -1); G = np.gradient(C, axis=0); return P, np.stack([np.interp(q, s, G[:, i]) for i in range(3)], -1), s[-1] / n
def column(C, n, r0, r1, proc, wing, name, part, ex):
    P0, T0, L = arcpts(C, n); parts = []
    for i in range(n):
        f = i / (n - 1); r = r0 + (r1 - r0) * f; c = P0[i]; R = max(r * 2.2, r + max(proc, wing) + .004)
        parts.append(march(lambda P: vert(P, c, -T0[i], r, L, proc, wing), c - R - .002, c + R + .002, .0013))
    V, F = join(parts); obj(name, V, F, M_BONE, 4, part, ex)
column(NECK, 13, .0066, .0098, .008, .010, 'neck', 'neckBones', (-.03, 0, .06))
column(TRNK, 9, .0100, .0105, .012, .011, 'spine', 'spine', (-.22, 0, .02))
# 薦椎＋骨盆
def pelvis(P):
    Q = P.copy(); Q[:, 1] = np.abs(Q[:, 1])
    mid = sus([cone(P, (-.106, 0, .432), (-.090, 0, .320), .0115, .010), cone(P, (-.090, 0, .320), (-.094, 0, .235), .010, .006)], .006)
    il = np.minimum.reduce([ell(Q, (-.110, .017, .395), (.0065, .017, .058), rot(-6)), ell(Q, (-.098, .030, .315), (.0070, .024, .042), rot(8))]); isc = ell(Q, (-.088, .043, .262), (.013, .0045, .050), rot(4))
    d = sus([mid, il, isc], .009); d = cut(d, ell(Q, (-.082, .050, .322), (.0105, .02, .0105)), .003); pub = cone(Q, (-.078, .048, .300), (-.066, .054, .175), .0030, .0022)
    return su(d, pub, .004)
V, F = march(pelvis, (-.13, -.07, .165), (-.045, .07, .465), .0019); obj('pelvis', V, F, M_BONE, 4, 'pelvis', (-.22, 0, -.05))
P0, T0, L = arcpts(cr([(-.094, 0, .232), (-.104, 0, .205), (-.120, 0, .172), (-.137, 0, .140)], 100), 7); parts = []
for i in range(7):
    c = P0[i]; r = .0062 - .0004 * i; parts.append(march(lambda P: vert(P, c, -T0[i], r, L, .003, .005) if i < 6 else ell(P, c + [-.004, 0, -.006], (.007, .0035, .017), rot(25)), c - .022, c + .022, .0011))
V, F = join(parts); obj('tailbone', V, F, M_BONE, 4, 'tailBone', (-.24, 0, -.09))
# 胸骨（龍骨突）
def keel(P):
    x, y, z = P.T; ay = np.abs(y); zz = np.array([.345, .40, .50, .60, .665, .705]); xb0 = np.interp(z, zz, [.066, .064, .062, .058, .055, .052]); xf = np.interp(z, zz, [.072, .088, .108, .124, .131, .128])
    plate = np.maximum(np.abs(x - (xb0 - 1.6 * y * y / .05 * .35)) - .0024, np.maximum(ay - np.interp(z, zz, [.030, .044, .050, .052, .048, .034]), np.maximum(z - .700, .345 - z)))
    blade = np.maximum(ay - .0022 - .003 * ss(.012, 0, xf - x), np.maximum(x - xf, xb0 - x - .002)); blade = np.maximum(blade, np.maximum(z - (.692 + .9 * np.clip(x - .085, 0, 1)), .345 - z)); d = su(plate, blade, .008)
    n = P.copy(); n[:, 1] = ay; return cut(d, ell(n, (.066, .026, .365), (.03, .009, .055)), .003)  # 下緣的缺口
V, F = march(keel, (.02, -.06, .335), (.135, .06, .715), .0018); obj('sternum', V, F, M_BONE, 4, 'sternum', (.24, 0, -.02))
# 肩膀：烏喙骨、叉骨、肩胛骨
def shoulder(P): return sus([cone(P, (.050, .028, .692), (.030, .070, .742), .0125, .0075), cone(P, (.030, .070, .742), (.008, .104, .792), .0075, .0105), ell(P, (.012, .106, .785), (.013, .010, .013))], .008)
V, F = march(shoulder, (-.02, .01, .67), (.075, .125, .81), .0016); obj('coracoid', V, F, M_BONE, 4, 'shoulder', (.05, .10, .05), mirror=True)
V, F = sweep([(.010, .098, .797), (.060, .088, .800), (.098, .058, .775), (.113, .025, .742), (.115, 0, .728), (.113, -.025, .742), (.098, -.058, .775), (.060, -.088, .800), (.010, -.098, .797)], [.007, .0065, .005, .0042, .0052, .0042, .005, .0065, .007], [.0035, .0035, .0035, .0035, .0042, .0035, .0035, .0035, .0035], up=(0, 0, 1), n=110, k=12)
obj('furcula', V, F, M_BONE2, 4, 'wishbone', (.27, 0, .06))
V, F = sweep([(.004, .108, .788), (-.030, .108, .745), (-.062, .100, .680), (-.082, .088, .605), (-.086, .078, .550)], [.0032, .003, .0028, .0026, .0022], [.007, .012, .021, .026, .012], up=(0, 1, 0), n=60, k=16); obj('scapula', V, F, M_BONE2, 4, 'shoulder', (-.09, .10, .05), mirror=True)
# 肋骨：背後接脊椎，前面折一下接胸骨
P0, T0, L = arcpts(TRNK, 9); parts = []
for i in range(8):
    s0 = P0[i + 1 if i < 8 else 8] + [.004, .012, 0]; w = [.070, .084, .093, .099, .102, .101, .096, .088][i]; e = np.array([-.012 + .001 * i, w, s0[2] - .060 - .006 * i]); st = np.array([.052, .047 - .001 * i, .665 - i * .036])
    m1 = np.array([(s0[0] + e[0]) / 2 - .022, w * .86, s0[2] - .012 - .002 * i])
    parts.append(sweep([s0, (s0 * .55 + m1 * .45) + [-.006, .004, .004], m1, e], [.0030, .0030, .0028, .0026], [.0042, .0050, .0054, .0046], up=(0, 1, 0), n=40, k=10)); parts.append(sweep([e, (e + st) / 2 + [0, .006, -.012], st], [.0024, .0024, .0026], [.0040, .0036, .0038], up=(0, 1, 0), n=26, k=10))
    if i < 7:
        q = (m1 * .35 + e * .65) + [0, .003, 0]; parts.append(sweep([q, q + [-.012, .001, .012], q + [-.024, -.003, .022]], [.0014, .0014, .001], [.0036, .0034, .002], up=(0, 1, 0), n=12, k=8))
V, F = join(parts); obj('ribs', V, F, M_BONE, 4, 'ribs', (.0, .06, 0), mirror=True)
# 翅膀骨：扁平、像船槳
def flat(a, b, wa, wb, t): return lambda P: _flat(P, np.array(a, float), np.array(b, float), wa, wb, t)
def _flat(P, a, b, wa, wb, t):
    d = b - a; L = np.linalg.norm(d); T = d / L; X = np.array([1., 0, 0]); X = X - (X @ T) * T; X /= np.linalg.norm(X); N = np.cross(T, X); q = P - a; s = q @ T; f = np.clip(s / L, 0, 1)
    w = wa + (wb - wa) * f + .0035 * (2 * f - 1) ** 4 - .0035; k = np.stack([(q @ X) / w * t, q @ N, s - f * L], -1); return (np.linalg.norm(k, axis=1) - t) * .8
WY = lambda p: (p[0], p[1] + .020 * float(ss(.78, .69, p[2]) if False else np.clip((.78 - p[2]) / .09, 0, 1)), p[2])
flat0 = flat; flat = lambda a, b, *k: flat0(WY(a), WY(b), *k)
WB = [flat((.004, .124, .784), (.008, .181, .685), .0135, .0165, .0065), flat((.021, .183, .673), (.019, .193, .575), .0085, .0085, .0045), flat((.000, .184, .673), (.002, .194, .575), .0105, .0080, .0045),
      flat((.014, .195, .563), (.006, .197, .478), .0095, .0080, .0040), flat((.001, .195, .555), (-.005, .197, .478), .0060, .0055, .0036), flat((.003, .197, .470), (-.006, .195, .415), .0085, .0065, .0036), flat((-.012, .197, .468), (-.018, .195, .420), .0055, .0035, .0032), flat((-.007, .195, .408), (-.020, .191, .345), .0062, .0025, .0032)]
parts = [march(f, l, h_, .0014) for f, l, h_ in zip(WB, [(-.02, .10, .67), (.0, .17, .56), (-.02, .17, .56), (-.005, .18, .465), (-.02, .18, .465), (-.02, .18, .40), (-.03, .18, .41), (-.035, .18, .335)], [(.035, .22, .80), (.04, .23, .69), (.02, .23, .69), (.035, .23, .575), (.015, .23, .57), (.02, .23, .48), (.0, .23, .48), (.01, .23, .42)])]
parts.append(march(lambda P: ell(P, (-.013, .206, .680), (.006, .005, .008)), (-.02, .20, .67), (-.005, .215, .69), .0012))
V, F = join(parts); obj('wingbone', V, F, M_BONE, 4, 'wingBones', (0, .20, 0), mirror=True)
# 腿骨：大腿骨（藏在身體裡）、膝蓋骨、小腿骨、腳骨
def femur(P): return sus([cone(P, (-.080, .058, .322), (.012, .082, .272), .0072, .0076), ell(P, (-.082, .052, .322), (.011, .012, .011)), ell(P, (.012, .082, .268), (.012, .013, .012))], .008)
def tibia(P): return sus([cone(P, (.010, .082, .245), (-.022, .066, .090), .0085, .0062), ell(P, (.012, .082, .247), (.012, .014, .010)), ell(P, (-.022, .066, .086), (.009, .012, .009)), cone(P, (.004, .096, .240), (-.010, .083, .150), .0034, .0014)], .007)
def tmt(P):
    d = ell(P, (-.022, .066, .068), (.010, .014, .008))
    for y in (.054, .067, .080): d = su(d, cone(P, (-.020, .066 + (y - .067) * .5, .066), (.002, y, .030), .0052, .0055), .004)
    return d
parts = [march(femur, (-.10, .035, .25), (.03, .10, .34), .0016), march(tibia, (-.035, .05, .07), (.03, .115, .265), .0016), march(tmt, (-.04, .04, .02), (.015, .1, .085), .0013), march(lambda P: ell(P, (.031, .084, .262), (.006, .009, .011)), (.02, .07, .245), (.04, .1, .28), .0012)]
for a, b, c in TOES:
    C = cr([a, b, c, np.array(c) + (np.array(c) - b) * .55 + [0, 0, -.005]], 60); C[:, 2] = np.maximum(C[:, 2] - .002, .008); q = arcpts(C[3:], 4)[0]; e = q[1] - q[0]
    ends = [C[3], *(q[:-1] + q[1:]) / 2, C[-1]]
    for i in range(4):
        u, w = ends[i], ends[i + 1]; g = (w - u) * .06; r = .0056 - .0008 * i
        parts.append(march(lambda P: su(cone(P, u + g, w - g, r * .78, r * .62 if i < 3 else .001), np.minimum(np.linalg.norm(P - u - g, axis=1) - r, np.linalg.norm(P - w + g, axis=1) - (r * .85 if i < 3 else -1)), .003), np.minimum(u, w) - .008, np.maximum(u, w) + .008, .0012))
V, F = join(parts); obj('legbone', V, F, M_BONE, 4, 'legBones', (.05, .06, -.07), mirror=True)

# ---------- 第 5 層：肚子裡 ----------
def organ(n, c, **k): return mat(n, c, .32, sss=.3, coat=.25, **k)
def heart(P):
    d = ell(P, (.022, .004, .640), (.030, .029, .034)); d = su(d, cone(P, (.024, .004, .635), (.036, .012, .590), .029, .009), .012); d = su(d, ell(P, (.010, .022, .668), (.015, .014, .013)), .005); d = su(d, ell(P, (.010, -.018, .668), (.016, .014, .013)), .005)
    return cut(d, np.abs(P[:, 2] - .655 + .25 * (P[:, 0] - .02)) - .0004, .004) if False else d
V, F = march(heart, (-.02, -.04, .57), (.07, .05, .70), .0016); obj('heart', V, F, organ('heart', '#e2574f'), 5, 'heart', (.17, 0, .03))
V, F = join([sweep([(.016, .002, .668), (.012, .002, .692), (-.006, .004, .700), (-.030, .004, .690), (-.050, .004, .66)], [.0078, .0076, .0070, .006, .005], up=(0, 1, 0)), sweep([(.020, -.004, .668), (.024, .014, .690), (.022, .035, .700)], [.006, .0052, .004], up=(1, 0, 0), n=24)]); obj('vessel', V, F, organ('artery', '#ee8074'), 5, 'heart', (.17, 0, .03))
def lung(P):
    d = ell(P, (-.066, .046, .610), (.021, .031, .070), rot(-10)); r = np.sin((P[:, 2] - .53) * 2 * PI / .026); return np.maximum(d, -.0 + (-P[:, 1] + .012)) + .0018 * np.clip(r, 0, 1) * ss(-.055, -.075, P[:, 0])
V, F = march(lung, (-.10, .005, .53), (-.03, .085, .69), .0019); obj('lung', V, F, organ('lung', '#f3a6a6'), 5, 'lungs', (-.13, .06, .06), mirror=True)
M_AIR = mat('air', '#a9dcf2', .15, alpha=.42)
def sac(P): return sus([ell(P, (-.052, .055, .455), (.034, .030, .078)), ell(P, (-.045, .052, .365), (.030, .028, .045))], .02)
V, F = march(sac, (-.09, .015, .31), (-.005, .095, .54), .0026); obj('sac', V, F, M_AIR, 5, 'airSacs', (-.10, .16, -.02), mirror=True)
V, F = sweep([hp(478, 190), hp(515, 192), (.055, 0, .885), (.052, 0, .845), (.074, 0, .800), (.070, 0, .752), (.040, 0, .715), (.014, 0, .704)], .0065, up=(0, 1, 0), n=260, k=16)
V = V.reshape(-1, 3); n_ = 260; C = V[:n_ * 16].reshape(n_, 16, 3); m_ = C.mean(1, keepdims=True); C = m_ + (C - m_) * (1 + .11 * np.sin(np.arange(n_) * 2 * PI / 4))[:, None, None]; V[:n_ * 16] = C.reshape(-1, 3)
parts = [(V, F)] + [sweep([(.014, 0, .704), (-.012, s * .014, .688), (-.045, s * .032, .655)], [.0052, .0048, .004], up=(1, 0, 0), n=30) for s in (1, -1)]
V, F = join(parts); obj('trachea', V, F, organ('trachea', '#cfe3ea'), 5, 'windpipe', (.10, 0, .05))
def gullet(P): return None
V, F = sweep([hp(470, 178), hp(510, 184), (.040, -.010, .890), (.036, -.016, .845), (.054, -.020, .800), (.048, -.022, .750), (-.008, -.022, .700), (-.028, -.020, .620), (-.026, -.020, .540), (-.018, -.018, .480)], [.009, .009, .0085, .009, .010, .010, .0095, .010, .012, .016], up=(0, 1, 0), n=160, k=18); obj('gullet', V, F, organ('gullet', '#f4b7a0'), 5, 'gullet', (0, -.10, .05))
# 胃：很大、可以裝很多魚；側面開一個窗，看得到裡面的魚
def stom0(P): return sus([ell(P, (-.012, -.018, .420), (.040, .036, .070), rot(-8)), ell(P, (.008, -.012, .345), (.030, .030, .032))], .02)
def stom(P):
    d = np.maximum(stom0(P), -(stom0(P) + .0045)); return cut(d, ell(P, (-.008, -.062, .412), (.031, .040, .050)), .003)
V, F = march(stom, (-.06, -.06, .305), (.045, .03, .5), .0019); obj('stomach', V, F, organ('stomach', '#f2a05f'), 5, 'stomach', (.02, -.19, -.02))
def fish(c, L, ang):
    R = rot(ang) ; T = np.linspace(0, 1, 40); prof = np.interp(T, [0, .06, .2, .4, .65, .85, .9, 1], [.02, .09, .135, .14, .09, .035, .03, .03]) * L; k = 16; th = np.linspace(0, 2 * PI, k, endpoint=False)
    V = np.stack([np.repeat((T - .5) * L, k), (prof[:, None] * .55 * np.sin(th)).ravel(), (prof[:, None] * np.cos(th)).ravel()], -1); F = gridF(40, k, True) + [tuple(range(k)), tuple(range(39 * k, 40 * k))]
    t = np.array([(.46, 0, 0), (.62, 0, .12), (.57, 0, 0), (.62, 0, -.12), (.46, .012, 0), (.57, .012, 0)]) * L; o = len(V); V = np.vstack([V, t]); F = F + [(o, o + 1, o + 2), (o, o + 2, o + 3), (o + 4, o + 2, o + 1), (o + 4, o + 3, o + 2)]
    for s in (1, -1):
        e = sphere((-.40 * L, s * .055 * L, .03 * L), .016 * L); EYES.append((e[0] @ R.T + c, e[1]))
    return V @ R.T + np.array(c), F
def sphere(c, r):
    a = np.linspace(0, PI, 9); b = np.linspace(0, 2 * PI, 12, endpoint=False); V = np.array([(c[0] + r * math.sin(i) * math.cos(j), c[1] + r * math.sin(i) * math.sin(j), c[2] + r * math.cos(i)) for i in a for j in b]); return V, gridF(9, 12, True)
EYES = []; fs = [fish((-.018, -.022, .447), .048, 20), fish((-.012, -.028, .426), .056, -14), fish((-.013, -.022, .404), .056, 12), fish((-.006, -.026, .383), .050, -20)]
V, F = join(fs); obj('fish', V, F, mat('fish', '#8fb9cf', .25, coat=.6), 5, 'stomach', (.02, -.19, -.02)); V, F = join(EYES); obj('fisheye', V, F, mat('fisheye', '#15181c', .2), 5, 'stomach', (.02, -.19, -.02))
def liver(P):
    Q = P.copy(); s = np.sign(Q[:, 1]); Q[:, 1] = np.abs(Q[:, 1]); lobe = sus([ell(Q, (.030, .030, .540), (.022, .030, .046)), ell(Q, (.036, .026, .485), (.016, .022, .044))], .02); return np.maximum(lobe, -(Q[:, 1] - .0025))
V, F = march(liver, (0, -.07, .43), (.065, .07, .6), .0019); obj('liver', V, F, organ('liver', '#a8505a'), 5, 'liver', (.17, .0, -.05))
q = []
for i in range(7):  # 一圈一圈疊起來
    for a in np.arange(0, 2 * PI, PI / 4): q.append((.022 + (.026 - .010 * (i % 2)) * math.cos(a), (.044 - .012 * (i % 2)) * math.sin(a), .372 - (i + a / (2 * PI)) * .0165))
q += [(.030, -.010, .252), (.0, .004, .240), (-.040, 0, .225), (-.070, 0, .205)]
V, F = sweep(q, .0082, up=(0, 0, 1), n=560, k=14); obj('gut', V, F, organ('gut', '#f3b4b8'), 5, 'gut', (.15, 0, -.11))
def kid(P): return sus([ell(P, (-.082, .018, .418), (.009, .012, .020)), ell(P, (-.078, .020, .385), (.009, .012, .019)), ell(P, (-.074, .021, .350), (.010, .014, .022))], .006)
V, F = march(kid, (-.1, 0, .32), (-.06, .04, .45), .0015); obj('kidney', V, F, organ('kidney', '#b5605c'), 5, 'kidneys', (-.13, .02, -.08), mirror=True)

# 內臟在身體裡塞得滿滿的：各自放大一點
for part, k, mv in (('heart', 1.25, (0, 0, .008)), ('liver', 1.22, (.006, 0, 0)), ('lungs', 1.2, (0, .006, 0)), ('stomach', 1.22, (0, 0, .004)), ('gut', 1.3, (0, 0, -.022)), ('kidneys', 1.2, (0, 0, 0)), ('airSacs', 1.1, (0, 0, 0))):
    for side in ((1, -1) if part in ('lungs', 'kidneys', 'airSacs') else (0,)):
        os_ = [o for o, l, p, e in PIECES if p == part and (side == 0 or (o.name.endswith('_L')) == (side < 0))]
        A = [np.array([v.co for v in o.data.vertices]) for o in os_]; P = np.vstack(A); c = (P.max(0) + P.min(0)) / 2
        for o, a in zip(os_, A): o.data.vertices.foreach_set('co', (c + (a - c) * k + np.array(mv) * [1, side or 1, 1]).ravel()); o.data.update()
for o, l, p, e in PIECES: o['layer'] = l; o['part'] = p; o['ex'] = [float(x) for x in e]
st = {}
for o, l, p, e in PIECES:
    if o.type != 'MESH': continue
    o.data.calc_loop_triangles(); st[(l, p)] = st.get((l, p), 0) + len(o.data.loop_triangles)
print('TRIS', sum(st.values()), 'PARTS', len(st))
if 'PLUMES' not in globals(): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'penguin.blend'), compress=False)
