# 皇帝企鵝的檢查圖：讀 penguin_build.py 存的 penguin.blend，出指定角度的圖（透明底）。
# 用法：Blender -b out_dir/penguin.blend -P tools/penguin_render.py -- out_dir side,front,L1… [取樣數]
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = os.path.abspath(argv[0]); SHOTS = argv[1].split(','); SPP = int(argv[2]) if len(argv) > 2 else 32; SCALE = int(argv[3]) if len(argv) > 3 else 100
SC = bpy.context.scene
PIECES = [(o, o['layer'], o['part'], np.array(o['ex'])) for o in SC.objects if 'layer' in o]
def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
# ================= 出圖 =================
W_ = bpy.data.worlds.new('w'); SC.world = W_; bg = next((n for n in W_.node_tree.nodes if n.type == 'BACKGROUND'), None)
bg.inputs[0].default_value = (*lin('#eef0ee'), 1); bg.inputs[1].default_value = .42
def area(loc, tgt, size, e, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); SC.collection.objects.link(o)
area((1.8, -2.0, 2.6), (0, 0, .5), 1.2, 105, (1, .97, .92)); area((1.2, 2.6, 1.4), (0, 0, .5), 2.0, 22, (.9, .95, 1)); area((-2.2, -.6, 2.0), (0, 0, .6), 1.2, 45)
me = bpy.data.meshes.new('floor'); me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('floor', me); fl.is_shadow_catcher = True; SC.collection.objects.link(fl)
SC.render.engine = 'CYCLES'; SC.render.use_persistent_data = True; SC.cycles.samples = SPP; SC.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; SC.cycles.device = 'GPU'
except Exception as e: print('gpu', e)
SC.cycles_curves.shape = 'RIBBONS'; SC.cycles_curves.subdivisions = 2; SC.render.film_transparent = True; SC.cycles.transparent_max_bounces = 32; SC.view_settings.view_transform = 'Khronos PBR Neutral'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 85
def look(az, el, dist, tgt, res):
    """dist = 0：自動取景，剛好框住看得到的零件"""
    a, e = math.radians(az), math.radians(el); d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e))); q = (-d).to_track_quat('-Z', 'Y'); cam.rotation_euler = q.to_euler()
    SC.render.resolution_x, SC.render.resolution_y = res; SC.render.resolution_percentage = SCALE; tgt = Vector(tgt)
    if not dist:
        bpy.context.view_layer.update(); R, U = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
        P = [o.matrix_world @ Vector(c) for o, *_ in PIECES if not o.hide_render for c in o.bound_box]; x = [p @ R for p in P]; y = [p @ U for p in P]; z = [p @ d for p in P]
        tgt = R * (max(x) + min(x)) / 2 + U * (max(y) + min(y)) / 2 + d * (max(z) + min(z)) / 2; t = 36 / 2 / cam.data.lens; m = max(res)
        dist = max((max(x) - min(x)) / 2 / (t * res[0] / m), (max(y) - min(y)) / 2 / (t * res[1] / m)) * 1.04 + (max(z) - min(z)) / 2 * .6
    cam.location = tgt + d * dist
# 淡淡的身體輪廓：讓骨頭、內臟看得出在身體哪裡
GM = bpy.data.materials.new('ghost'); nt = GM.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); em = nt.nodes.new('ShaderNodeEmission'); lw = nt.nodes.new('ShaderNodeLayerWeight'); mt = nt.nodes.new('ShaderNodeMath')
em.inputs[0].default_value = (*lin('#7f98a6'), 1); mt.operation = 'MULTIPLY_ADD'; mt.inputs[1].default_value = .30; mt.inputs[2].default_value = .015; lw.inputs[0].default_value = .25
nt.links.new(lw.outputs['Facing'], mt.inputs[0]); nt.links.new(mt.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
GHOSTS = []
for o, l, p, e in PIECES:
    if o.type == 'MESH' and l == 1 and p in ('head', 'belly', 'back', 'wings', 'beak'):
        g = bpy.data.objects.new('g', o.data.copy()); g.data.materials.clear(); g.data.materials.append(GM); g.visible_shadow = False; SC.collection.objects.link(g); GHOSTS.append(g)
def show(layer, ex, ghost=False, only=False):
    for o, l, p, e in PIECES:
        o.hide_render = (l != layer if only else l < layer) if layer else l != 1; o.location = Vector(e * (ex if l == max(layer, 1) else 0))
    for g in GHOSTS: g.hide_render = not ghost
    fl.hide_render = bool(ghost); fl.location.z = min([0] + [e[2] * ex for o, l, p, e in PIECES if l == max(layer, 1)])
VIEWS = {  # 名字：(層, 拆開多少, 方位角, 仰角, 距離, 看哪裡, 解析度)。方位角 -90 是正側面（面向畫面右邊）
    'side': (0, 0, 90, 2, 3.25, (.03, 0, .53), (900, 1200)), 'front': (0, 0, 8, 3, 3.25, (0, 0, .53), (900, 1200)), 'hero': (0, 0, 48, 6, 3.25, (.03, 0, .53), (900, 1200)), 'rear': (0, 0, 205, 8, 3.25, (0, 0, .53), (900, 1200)), 'photo': (0, 0, 62, 3, 3.25, (.03, 0, .53), (900, 1200)),
    'face': (0, 0, 60, 6, 1.5, (.12, 0, .93), (1100, 900)), 'feet': (0, 0, 40, 14, 1.5, (.02, 0, .12), (1100, 800)),
    'fur': (0, 0, 75, 4, .75, (.0, .1, .72), (1100, 900)), 'furback': (0, 0, 165, 8, .8, (-.1, .1, .62), (1100, 900)), 'hem': (0, 0, 40, 8, .8, (.02, .03, .10), (1100, 800)), 'eyecu': (0, 0, 70, 4, .55, (.13, 0, .97), (1100, 800)),
    'L1': (1, 1, 50, 8, 0, (0, 0, 0), (1400, 1200)), 'L2': (2, 1, 62, 8, 0, (0, 0, 0), (1400, 1200)), 'L3': (3, 1, 40, 5, 0, (0, 0, 0), (1400, 1200)),
    'L4': (4, 1, 52, 6, 0, (0, 0, 0), (1400, 1200), 0, 1), 'L5': (5, 1, -52, 6, 3.25, (.03, 0, .53), (1400, 1200), 1, 1),
    'A3': (3, 0, 60, 4, 3.25, (.03, 0, .53), (900, 1200)), 'A4': (4, 0, 82, 3, 3.25, (.03, 0, .53), (900, 1200), 1, 1), 'A4f': (4, 0, 20, 3, 3.25, (.0, 0, .53), (900, 1200), 1, 1), 'A5': (5, 0, -68, 4, 3.25, (.03, 0, .53), (900, 1200), 1, 1), 'skull': (4, 0, 66, 6, .9, (.12, 0, .96), (1100, 800), 0, 1)}
for s in SHOTS:
    if s not in VIEWS: continue
    l, ex_, az, el, dist, tgt, res, *g = VIEWS[s]; show(l, ex_, *g); look(az, el, dist, tgt, res); SC.render.filepath = os.path.join(OUT, s + '.png'); bpy.ops.render.render(write_still=True); print('SHOT', s)
