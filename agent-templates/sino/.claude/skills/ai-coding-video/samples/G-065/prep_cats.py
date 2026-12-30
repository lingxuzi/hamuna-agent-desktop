"""把 3 张原照片里的猫抠出来，清掉轮廓上的灰线和杂色，按房间光线统一色温，再从抠图边缘取虚线轮廓；猫不重画。
    pip install rembg onnxruntime opencv-python-headless
    python3 prep_cats.py            # 写 assets/<名字>-cut.png、outlines.json、throw.png、bed-back.png、bed-front.png
原照片没拍全的地方不补画：背影的底边藏进窗台的藤窝里；沙发那只的左边藏在毯子下，右耳尖沿耳廓收圆；门口那只的尾巴被裁断，沿大腿边缘去掉。"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove

A = Path(__file__).resolve().parent / "assets"
ses = new_session("birefnet-general-lite")
TONE = {"sit": (1.17, 1.09, .98), "sofa": (.95, .905, .815), "back": (.95, .905, .855)}      # 按房间的暖光调白平衡和明暗
out = {}
for n in ("sit", "sofa", "back"):
    src = Image.open(A / f"{n}.jpg").convert("RGB")
    al = np.array(remove(src, session=ses))[..., 3]
    m = (al > 128).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(m)          # 只留最大的一块
    m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    h, w = m.shape
    if n == "sit":                                               # 尾巴：沿大腿边缘去掉
        q = np.array([(1436, 1880), (1431, 1935), (1420, 1980), (1398, 2015), (1366, 2042), (1343, 2062), (1360, 2200), (1800, 2200), (1800, 1880)])
        cv2.fillPoly(m, [q], 0)
    if n == "sofa":                                              # 右耳尖：收成圆的
        yy, xx = np.mgrid[0:h, 0:w]
        p = np.clip((xx - 1610) / 186, 0, 1); half = 100 * np.sqrt(np.clip(1 - p ** 2.6, 0, 1)); mid = 1062 - 36 * p
        m[(xx > 1610) & (yy > 800) & (yy < 1300) & ((np.abs(yy - mid) > half) | (xx > 1796))] = 0
    # 轮廓往里收几个像素再抹平，边上一圈换成里侧的毛色，灰线、绿边就没了
    pad = cv2.copyMakeBorder(m, 60, 60, 60, 60, cv2.BORDER_REPLICATE)
    sm = (cv2.GaussianBlur(pad.astype(np.float32), (0, 0), 5) > .5).astype(np.uint8)
    d = cv2.distanceTransform(sm, cv2.DIST_L2, 5)[60:-60, 60:-60]
    a = np.clip((d - 5) / 4, 0, 1)
    rgb = np.array(src).astype(np.float32)
    inner = (d > 17).astype(np.float32)
    s0 = np.zeros_like(rgb); w0 = np.zeros((h, w), np.float32)
    for s, g in ((5, 1), (12, .02), (30, .0004)):
        s0 += g * cv2.GaussianBlur(rgb * inner[..., None], (0, 0), s); w0 += g * cv2.GaussianBlur(inner, (0, 0), s)
    fill = s0 / np.maximum(w0, 1e-7)[..., None]
    fine = rgb - cv2.GaussianBlur(rgb, (0, 0), 6)                 # 毛的细纹留着，只换底色
    mix = np.clip((d - 9) / 10, 0, 1)[..., None]
    rgb = rgb * mix + (fill + fine * .5) * (1 - mix)
    rgb = np.clip(rgb * np.array(TONE[n]), 0, 255)
    im = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)); s = 1500 / max(w, h)
    im.resize((round(w * s), round(h * s)), Image.LANCZOS).save(A / f"{n}-cut.png", optimize=True)
    c = max(cv2.findContours((a > .5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    g = np.exp(-np.linspace(-2.5, 2.5, 61) ** 2); g /= g.sum()       # 沿轮廓抹平，去掉毛刺
    c = np.stack([np.convolve(np.r_[c[-30:, i], c[:, i], c[:30, i]], g, "valid") for i in (0, 1)], 1)[::14]
    out[n] = {"w": w, "h": h, "pts": [[round(float(x)), round(float(y))] for x, y in c]}
    print(n, len(c))
(A / "outlines.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")

# 毯子：从房间图里抠出同一条毯子，再叠一份在沙发上，盖住照片左边被裁断的猫身子
K = 2.88                                                            # room.jpg 一个场景单位（宽 1600）合几个像素
room = Image.open(A / "room.jpg").convert("RGB")
t = np.array(room.crop([int(v * K) for v in (575, 590, 790, 800)]))
poly = np.array([(150, 72), (190, 118), (250, 170), (300, 180), (360, 178), (430, 203), (458, 246), (440, 290), (400, 320), (340, 430), (272, 540),
                 (272, 575), (210, 602), (180, 560), (130, 440), (108, 350), (110, 295), (40, 270), (45, 225), (62, 150), (105, 108)], np.int32)
m = np.zeros(t.shape[:2], np.uint8)
cv2.fillPoly(m, [poly], 255)
Image.fromarray(np.dstack([t, cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5))), (0, 0), 1.6)])).save(A / "throw.png", optimize=True)

# 窗台上的浅口藤窝：藤编取自房间图里那只藤窝的下沿，垫子取自毯子，用代码弯成一圈；分后、前两层，猫坐在中间
Q, W, H = 6, 156, 72                                                # 一个场景单位合几个像素；画布宽高（场景单位），圆心在 (78, 26)
R = np.array(room).astype(np.float32)
yy, xx = np.mgrid[0:H * Q, 0:W * Q].astype(np.float32) / Q
X, Y = xx - 78, yy - 26 + .05 * (xx - 78)
RX, RY, WALL = 68, 17, 20
smp = lambda px, py: cv2.remap(R, px.astype(np.float32), py.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
ell = lambda x, rx, ry: ry * np.sqrt(np.clip(1 - (x / rx) ** 2, 0, 1))
edge = lambda v: np.clip(v * Q / 1.5 + .5, 0, 1)
kx, ky = [322, 350, 400, 450, 520, 600, 650, 700, 740, 775], [520, 536, 543, 545, 543, 537, 530, 518, 503, 484]
def weave(u, v):                                                    # u：左右 −1..1；v：0 上沿 .. 1 底边
    sx = 575 + 198 * np.sin(np.clip(u, -1, 1) * 1.35) / np.sin(1.35)
    return smp(sx, 540 * K + np.interp(sx, kx, ky) - 60 * (1 - v))
def rim(front):                                                     # 上沿一圈卷边
    F = np.hypot(X / RX, Y / RY); G = np.hypot(X / RX ** 2, Y / RY ** 2) / np.maximum(F, 1e-3)
    q = (F - 1) / np.maximum(G, 1e-3) / 2.7                          # 离椭圆多远（卷边半径 2.7）
    up = q * np.sign(Y); th = np.arctan2(Y / RY, X / RX)
    lum = .5 + .42 * np.clip(1 - (up + .5) ** 2, 0, 1) + .07 * np.sin(th * 150 + q * 2.4) - .12 * X / RX
    return np.array([196, 140, 92]) * lum[..., None], edge((1 - np.abs(q)) * 2.7) * ((Y >= 0) if front else 1)
def over(dst, col, a):
    c, A0 = dst; na = a + A0 * (1 - a)
    return (col * a[..., None] + c * (A0 * (1 - a))[..., None]) / np.maximum(na, 1e-5)[..., None], na
def save(name, d):
    Image.fromarray(np.dstack([np.clip(d[0], 0, 255), d[1] * 255]).astype(np.uint8)).save(A / name, optimize=True)
empty = (np.zeros((H * Q, W * Q, 3), np.float32), np.zeros((H * Q, W * Q), np.float32))
ins = edge((1 - np.hypot(X / RX, Y / RY)) * RY)                       # 里面：后壁暗，前面是垫子
col = weave(X / RX, np.clip((Y + RY) / 18, 0, 1)) * .5
b = over(empty, col, ins)
cu = np.hypot(X / 63, (Y - 5) / 15)
nz = cv2.GaussianBlur(np.random.default_rng(4).normal(0, 1, X.shape).astype(np.float32), (0, 0), 1.4) * .06
b = over(b, np.array([206, 188, 160]) * (.98 - .45 * cu ** 3 + nz - .14 * X / RX)[..., None], edge((1 - cu) * 15) * ins)
b = over(b, *rim(False)); save("bed-back.png", b)
rb = RX - 5 * np.clip((Y - ell(X, RX, RY)) / WALL, 0, 1)
top = ell(X, RX, RY); bot = ell(X, RX - 4, RY) + WALL
v = (Y - top) / (bot - top)
wall = np.minimum(edge(Y - top), edge(bot - Y)) * edge(rb - np.abs(X))
f = over(empty, weave(X / RX, v) * (.94 - .32 * np.clip((v - .7) / .3, 0, 1) ** 2 - .22 * np.exp(-v * 9))[..., None], wall)
f = over(f, *rim(True)); save("bed-front.png", f)
