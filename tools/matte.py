# 首頁的四張去背圖：同一個角度在黑底、白底各拍一張（tools/hero.mjs），相減算出透明度。
# 用法：node tools/hero.mjs 黑底資料夾 '#000000' light；node tools/hero.mjs 白底資料夾 '#ffffff' light
#       python3 tools/matte.py 黑底資料夾 白底資料夾 kit/img
import sys
from PIL import Image, ImageChops, ImageMath

black, white, out = sys.argv[1:4]
for v in ('bus', 'plane', 'car', 'train'):
    b = Image.open(f'{black}/{v}_light.png').convert('RGB')
    w = Image.open(f'{white}/{v}_light.png').convert('RGB')
    top = max(w.getpixel((2, 2)))  # 白底拍出來不是純白（色調映射）
    d = ImageChops.subtract(w, b).split()
    diff = ImageChops.lighter(ImageChops.lighter(d[0], d[1]), d[2])
    alpha = diff.point([max(0, min(255, round(255 - x * 255 / top))) for x in range(256)])
    rgb = [ImageMath.lambda_eval(lambda a: a['convert'](a['min'](a['c'] * 255 / a['max'](a['al'], 1), 255), 'L'), c=c, al=alpha) for c in b.split()]
    im = Image.merge('RGBA', (*rgb, alpha))
    im = im.crop(alpha.point(lambda x: 255 if x > 8 else 0).getbbox())
    im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
    im.save(f'{out}/{v}.webp', quality=88, method=6)
    print(v, im.size)
