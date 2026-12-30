"""产品图抠图：按饱和度取杯身 → 逐行填满杯身轮廓（钢圈饱和度低）→ 杯底按左边镜像去掉投影；
透明吸管单独按矩形取出，存成另一张图（场景里绕吸管根部旋转做「一翻」）。只抠图，不改产品像素。
用法：python3 cutout.py <产品图> <输出目录>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

src, out = sys.argv[1], Path(sys.argv[2])
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
H, W, _ = a.shape
sat = a.max(2) - a.min(2)
m = nd.binary_opening(sat > 12, iterations=2)
lab, n = nd.label(m); s = nd.sum(m, lab, range(1, n + 1)); m = lab == 1 + int(np.argmax(s))
# 盖子以下逐行填满（钢圈、按钮）
LID = 427
for y in range(LID, H):
    xs = np.where(m[y])[0]
    if len(xs): m[y, xs.min():xs.max() + 1] = True
# 钢圈：饱和度低，左右两端按盖子下沿那一行的宽度
xs = np.where(m[486])[0]
for y in range(490, 560): m[y, xs.min():xs.max() + 1] = True
# 杯身两边：盖子以下取左边界，按杯轴镜像（右侧背光，投影会粘上来）
body = range(560, H)
L = {y: np.where(m[y])[0].min() for y in body if m[y].any()}
cx = np.median([(np.where(m[y])[0].min() + np.where(m[y])[0].max()) / 2 for y in range(600, 1100)])
bottom = max(y for y in L if np.where(m[y])[0].size > 150 and abs((np.where(m[y])[0].min() + np.where(m[y])[0].max()) / 2 - cx) < 12)
for y in body:
    m[y] = False
    if y in L and y <= bottom:
        l = L[y]; r = int(round(2 * cx - l)); m[y, l:r + 1] = True
m[LID:] = nd.binary_fill_holes(m[LID:])   # 只填盖子以下；提手里的空当保持透明
# 吸管：吸管口以上那一段（透明管，饱和度低，按矩形取）
SX0, SX1, SY0, SY1 = 491, 537, 336, 430
m[SY0:SY1 - 4, SX0:SX1] = False
ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() - 4, xs.max() + 5, ys.min() - 4, ys.max() + 5
alpha = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))
rgba = im.copy(); rgba.putalpha(alpha); rgba.crop((x0, y0, x1, y1)).save(out / 'cup.png')
print('cup crop origin', x0, y0, 'size', x1 - x0, y1 - y0, 'axis', cx - x0, 'bottom', bottom - y0)
# 吸管图：圆角矩形遮罩
sm = np.zeros((SY1 - SY0, SX1 - SX0), bool)
yy, xx = np.mgrid[0:SY1 - SY0, 0:SX1 - SX0]
sm[:] = True
r = 10
for (cy_, cx_) in ((r, r), (r, SX1 - SX0 - r - 1)):
    sm &= ~((yy < cy_) & (np.hypot(yy - cy_, xx - cx_) > r) & ((xx < r) if cx_ == r else (xx > SX1 - SX0 - r - 1)))
sal = Image.fromarray((sm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))
st = im.crop((SX0, SY0, SX1, SY1)); st.putalpha(sal); st.save(out / 'straw.png')
print('straw origin', SX0 - x0, SY0 - y0, 'size', SX1 - SX0, SY1 - SY0)
pv = Image.new('RGB', (x1 - x0, y1 - y0), (255, 80, 200)); c = rgba.crop((x0, y0, x1, y1)); pv.paste(c, (0, 0), c)
pv.paste(st, (SX0 - x0, SY0 - y0), st); pv.save('/tmp/cut/preview.png')
