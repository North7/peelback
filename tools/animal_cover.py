# 首頁「大動物」那一張：四隻各自去背之後排在一起，大小照真實比例，站在前面的三隻離鏡頭近、放大一點。
# 用法：ONLY=animal:eleph,animal:bear,animal:capy,animal:chimp node tools/hero.mjs 黑底 '#000000' light（白底 '#ffffff' 再一次）
#       python3 tools/matte.py 黑底 白底 去背資料夾 animal-eleph animal-bear animal-capy animal-chimp
#       python3 tools/animal_cover.py 去背資料夾 kit/img/animal.webp
import sys
from PIL import Image

src, out = sys.argv[1:3]
S = 2  # 先畫兩倍大再縮，邊緣比較順
# 種類、高（公尺，含耳朵）、近的放大多少、左右位置（中心，0–1）、腳底高度（0–1）
ROW = [('eleph', 3.5, 1.0, .43, .87), ('bear', 1.5, 1.22, .79, .93), ('chimp', 1.05, 1.3, .10, .94), ('capy', .64, 1.5, .47, 1.0)]
W, H, M = 1100 * S, 700 * S, 170 * S  # M：一公尺幾點
im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for k, m, near, x, y in ROW:
    a = Image.open(f'{src}/animal-{k}.webp').convert('RGBA')
    h = round(m * near * M)
    w = round(a.width * h / a.height)
    a = a.resize((w, h), Image.LANCZOS)
    im.alpha_composite(a, (max(0, round(x * W - w / 2)), max(0, round(y * H) - a.height)))
im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
k = min(900 / im.width, 820 / im.height)
im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
im.save(out, quality=88, method=6)
print(im.size)
