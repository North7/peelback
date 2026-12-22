# 另外五種企鵝的網頁資料：國王、巴布亞、阿德利、黑腳、小藍。和皇帝企鵝共用骨頭、內臟、羽片的位置，這裡只做不一樣的：
# 身體羽毛貼圖、每片羽毛的顏色、嘴巴和腳（形狀＋皮膚貼圖）、翅膀和尾巴的顏色。
# 用法：Blender -b -P tools/penguin_species.py -- penguin/sk king   → penguin/sk/king/{sp.bin,sp.json,feather.jpg,skin.jpg,skin_n.jpg}
import bpy, sys, os, json, zlib, math, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_, SPECIES = sys.argv[sys.argv.index('--') + 1:][:2]; ROOT_ = os.path.abspath(ROOT_); DST = os.path.join(ROOT_, SPECIES); os.makedirs(DST, exist_ok=True)
PLUMES = []; CLK = time.time(); sys.argv = ['x', '--', bpy.app.tempdir]
try: exec(compile(open(os.path.join(HERE, 'penguin_build.py')).read(), 'penguin_build.py', 'exec'))
except StopIteration: pass
def log(*a): print('SPECIES', SPECIES, f'{time.time() - CLK:.0f}s', *a, flush=True)
log('built')
SEC = open(os.path.join(HERE, 'penguin_export.py')).read().split('# ================= ')
part = lambda key: '# ' + next(s for s in SEC if s.startswith(key))
exec(part('身體羽毛畫成貼圖').replace("/tex/{name}", "/{name}").replace("save(n, 'feather_n.jpg', 84)", 'pass').replace("'feather.jpg', 84", "'feather.jpg', 80"))
im_ = bpy.data.images.load(DST + '/feather.jpg'); im_.scale(1024, 1024); im_.file_format = 'JPEG'; im_.filepath_raw = DST + '/feather_s.jpg'; im_.save(quality=80)  # 比身高用的小張
names_ = "('foot', 'claws', 'beak_up', 'beak_low', 'beak_plate')"; src_ = part('腳和嘴的皮：烘成一張貼圖')
if 'beak_plate' not in bpy.data.objects: src_ = src_.replace(names_, "('foot', 'claws', 'beak_up', 'beak_low')")
exec(src_)
exec(part('輸出網格和羽片').split('TARGET = {')[0])
exec('def export(' + part('輸出網格和羽片').split('def export(')[1].split('names = {o.name')[0])
export(SKIN, 'feet', (.10, .20, 0), True, only=('foot', 'claw')); export(SKIN, 'beak', (.24, 0, .20), False, only=('beak', 'beak_plate'))
for g in META['groups']: g.pop('col', None)
# 每片羽毛的顏色：位置用皇帝企鵝的
EM = json.load(open(ROOT_ + '/penguin.json')); EB = zlib.decompress(open(ROOT_ + '/penguin.bin', 'rb').read()); rs = np.random.default_rng(9)
for g in EM['cards']:
    if g['name'] in ('fur_chick',) or g['part'] == 'down': continue
    n = g['n']; q = np.frombuffer(EB, np.uint16, n * 3, g['pos']).reshape(-1, 3) * np.array(g['q'][3:]) + np.array(g['q'][:3]); P = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); j = lambda s: rs.normal(0, s, (n, 1)); old = np.frombuffer(EB, np.uint8, n * 3, g['col']).reshape(-1, 3) / 255; lt = np.zeros(n, bool)
    if g['name'] in ('fur_head', 'fur_nape', 'fur_belly', 'fur_back', 'fur_bill'):
        c, w, band = tone_sp(P); lt = c.mean(1) > .5
        if g['name'] == 'fur_back': k = (np.where(w > .5, 0, .92 * (1 - .92 * band)) * (.8 + .3 * swirl(P, 40)))[:, None] * (.70 + .5 * rs.random((n, 1))); k = np.clip(k, 0, 1); c = c * (1 - k) + srgb(TIP) * k
    elif g['name'] == 'fur_flipper': lt = np.frombuffer(EB, np.uint8, n, g['light']) > 0; k = np.clip(.5 + j(.12), 0, 1); c = np.where(lt[:, None], old, srgb(WING) * (1 - k) + srgb(TIP) * k)
    elif g['name'] == 'fur_tail': c = np.tile(srgb(TAILC), (n, 1)) * 1.15
    else: c = old
    c = np.clip(c * (1 + j(.03)), 0, 1); META['cards'].append(dict(name=g['name'], n=n, col=put((c * 255).astype(np.uint8)), light=put(lt.astype(np.uint8))))
META['wing'] = [round(float(x), 4) for x in lin(WING)]; META['tail'] = [round(float(x), 4) for x in lin(TAILC)]
z = zlib.compress(bytes(BIN), 9); open(DST + '/sp.bin', 'wb').write(z); json.dump({k: META[k] for k in ('groups', 'cards', 'mats', 'wing', 'tail')}, open(DST + '/sp.json', 'w'), separators=(',', ':')); log('BIN', len(z) // 1024, 'KB')
