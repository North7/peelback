# 把 700T 車頭那節的塗裝貼圖重新描乾淨：原圖 1024、橘白交界糊糊的一圈黃邊。
# 放大後每個點歸到最近的顏色（白、橘、黑、灰），再縮回 2048；車底裙板照實車照片改成深灰。
# 用法：python3 tools/train_livery.py 原圖.jpg train/sk/tex/THSR_Color_blinn.jpg
import sys
from PIL import Image

N = 4096
big = Image.open(sys.argv[1]).convert('RGB').resize((N, N), Image.LANCZOS)
WHITE, ORANGE, DARK, LINE, GREY = (255, 255, 255), (255, 115, 0), (26, 27, 29), (0, 0, 0), (95, 97, 100)
SKIRT, SEAM = (62, 64, 67), (24, 25, 27)


def snap(box, pairs):
    """box（0–1 的 u0, v0, u1, v1）裡每個點換成 pairs 裡最近的來源色對應的顏色"""
    b = [round(x * N) for x in box]
    src = [c for a, _ in pairs for c in a]
    pal = Image.new('P', (1, 1))
    pal.putpalette(src + src[-3:] * (256 - len(pairs)))
    q = big.crop(b).quantize(palette=pal, dither=Image.Dither.NONE)
    q.putpalette([c for _, o in pairs for c in o] + list(pairs[-1][1]) * (256 - len(pairs)))
    big.paste(q.convert('RGB'), b[:2])


W, O, D, K = (255, 255, 255), (255, 128, 0), (33, 33, 33), (0, 0, 0)
snap((0, 0, 1, 0.272), [(W, WHITE), (O, ORANGE), (D, SKIRT), (K, SEAM)])  # 車底裙板
snap((0, 0.272, 1, 0.6), [(W, WHITE), (O, ORANGE), (D, DARK), (K, LINE)])  # 兩側
snap((0, 0.6, 0.835, 0.692), [(W, WHITE), (O, ORANGE), (D, DARK), (K, LINE)])
snap((0.835, 0.6, 1, 0.875), [(W, WHITE), (O, ORANGE), (D, SKIRT), (K, LINE)])  # 車頭最前面
snap((0, 0.692, 0.835, 0.9), [(W, WHITE), ((95, 95, 95), GREY), (K, LINE)])  # 車頂
big.resize((2048, 2048), Image.LANCZOS).save(sys.argv[2], quality=90, subsampling=0, optimize=True)
