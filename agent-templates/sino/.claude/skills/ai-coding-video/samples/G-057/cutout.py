"""产品抠图：按每行背景色差 + 填洞 + 取最大连通块，边缘羽化 1.5px。只抠图，不改产品像素。"""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
src, out, prev = sys.argv[1:4]
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(float)
H, W, _ = a.shape
bg = np.concatenate([a[:, :60], a[:, -60:]], 1)
bg = np.median(bg, 1)                                   # 每行背景色
bg = nd.uniform_filter1d(bg, 31, axis=0)
d = np.abs(a - bg[:, None, :]).max(2)
sat = a.max(2) - a.min(2)
m = (d > 22) | (sat > 30)
m = nd.binary_opening(m, iterations=2)
lab, n = nd.label(m); sizes = nd.sum(m, lab, range(1, n + 1))
m = lab == (1 + int(np.argmax(sizes)))
m = nd.binary_closing(m, iterations=6); m = nd.binary_fill_holes(m)
# 桌面亮带：杯身以下几行只保留杯身那几列
cols = np.where(m[600:1000].mean(0) > .5)[0]; c0, c1 = cols.min() - 2, cols.max() + 2
m[1000:, :c0] = False; m[1000:, c1:] = False
m = nd.binary_opening(m, iterations=3)
lab, n = nd.label(m); sizes = nd.sum(m, lab, range(1, n + 1)); m = lab == (1 + int(np.argmax(sizes)))
# 杯底圆角处：只按杯身的蓝色逐行取左右边界，桌面和投影不要
blue = (a[..., 2] - a[..., 0]) > 25
L, R, Y = [], [], []
for y in range(1000, H):
    xs = np.where(blue[y, c0:c1])[0]
    if len(xs) < 40: break
    Y.append(y); L.append(c0 + xs.min()); R.append(c0 + xs.max())
L = nd.median_filter(np.array(L), 7); R = nd.median_filter(np.array(R), 7)
L = np.maximum.accumulate(np.maximum(L, c0 + 2))                 # 杯底只会越收越窄
cx = (c0 + 2 + c1 - 2) / 2; R = np.round(2 * cx - L).astype(int)  # 右侧背光边色差小，按左边镜像
m[1000:] = False
for y, l, r in zip(Y, L, R): m[y, l:r + 1] = True
m = nd.binary_erosion(m, iterations=1)
ys, xs = np.where(m); print('bbox', xs.min(), xs.max(), ys.min(), ys.max())
alpha = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
rgba = im.copy(); rgba.putalpha(alpha)
rgba = rgba.crop((xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5)); rgba.save(out)
print('crop origin', xs.min() - 4, ys.min() - 4, 'size', rgba.size)
pv = Image.new('RGB', rgba.size, (255, 80, 200)); pv.paste(rgba, (0, 0), rgba); pv.save(prev)
