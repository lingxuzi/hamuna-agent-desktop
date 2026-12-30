#!/usr/bin/env python3
"""C-071 出片：先用 Blender（Python 包 bpy，Cycles CPU）渲染，再合成。
灰模搭建阶段逐帧渲染；夜景机位不动，把月光、灯笼、三处烟花各渲成一层，合成时按时间加起来，烟花星点按同一台相机投影，倒影落在水面遮罩里。

    pip install bpy opencv-python numpy
    python3 render_blender.py layers 16x9     # 渲染层（慢，存 out/C-071/，已有的跳过）
    python3 render_blender.py clay 16x9 0 2   # 灰模帧，第 0 份、共 2 份，可以分几个进程跑
    python3 render_blender.py film 16x9       # 合成出片，同时导出静帧
    python3 render_blender.py still 16x9 5.2  # 只看一帧
"""
import math
import subprocess
import sys
import wave
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "lib"), str(HERE)]
OUT = HERE.parent / "out" / "C-071"
DUR, FPS, STILL = 9.0, 30, 7.55
CLAY, TILE, CUT = 2.9, 3.75, 6.0            # 灰模结束、渲染块铺满、切到近景（sound.py 同表）
CLAY_FPS = 12
SIZE = {"16x9": (1920, 1080), "9x16": (1080, 1920)}
SS = 1.05                                   # 夜景层多渲一圈，给推镜留余量
CAM = {"16x9": {"A": ((0, -31, 3.4), (.2, 0, 6.8), 31), "B": ((5.6, -15.5, 1.25), (-.6, 0, 7.0), 23)},
       "9x16": {"A": ((-3.2, -38, 3.6), (-2.6, 0, 11.2), 29), "B": ((-9.6, -21.5, 1.25), (-5.0, 0, 11.2), 26)}}
MOON = {"16x9": {"A": (122, 230, 96), "B": (80, 230, 138)}, "9x16": {"A": (-37, 230, 150), "B": (4, 230, 205)}}
# 每一发：(炸开时刻, 位置, 颜色, 尾色, 种类, 大小)
GOLD, CYAN, ROSE, JADE = (1, .62, .22), (.22, .72, 1), (1, .20, .42), (.30, 1, .55)
SHOTS = [(4.05, 0, GOLD, (1, .35, .1), "peony", 1.0), (4.65, 1, CYAN, (.5, .4, 1), "peony", 1.05), (5.25, 2, ROSE, (1, .55, .3), "ring", 1.0),
         (6.30, 0, ROSE, (1, .6, .3), "peony", 1.1), (6.80, 1, JADE, (.9, 1, .5), "ring", 1.0), (7.20, 2, GOLD, (1, .42, .12), "willow", 1.45), (7.75, 0, CYAN, (.8, .5, 1), "peony", 1.0), (8.05, 1, ROSE, (1, .5, .2), "peony", .9)]


RAISE = {"16x9": {"A": 0, "B": 0}, "9x16": {"A": 5, "B": 17}}   # 竖版烟花升得更高，不被亭顶挡住


def smooth(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


# ---------- 渲染 ----------
def exr(path):
    import bpy
    i = bpy.data.images.load(str(path)); w, h = i.size; a = np.empty(w * h * 4, "f4"); i.pixels.foreach_get(a); bpy.data.images.remove(i)
    return a.reshape(h, w, 4)[::-1, :, :3]


def layers(ar, scale=1.0, spp=22, threads=0):
    import blender_scene as B
    s, (w, h) = B.Scene(), SIZE[ar]; W, H = int(w * SS * scale) // 2 * 2, int(h * SS * scale) // 2 * 2; OUT.mkdir(parents=True, exist_ok=True); tmp = OUT / f"tmp-{ar}-{scale}.exr"
    todo = [(c, g) for g in ("moon", "warm", "fw0", "fw1", "fw2", "mask") for c in "AB"]
    for c, g in todo:
        dst = OUT / f"{ar}-{c}-{g}{'' if scale == 1 else '-t'}.npy"
        if dst.exists(): continue
        s.camera(*CAM[ar][c]); s.moon.location = MOON[ar][c]
        for i, q in enumerate(B.SHELLS): s.lights[f"fw{i}"][0].location = (q[0], q[1], q[2] + RAISE[ar][c])
        s.look(None if g == "mask" else g, mask=g == "mask")
        s.render(tmp, W, H, 16 if g == "mask" else spp, threads, denoise=g != "mask"); np.save(dst, exr(tmp).astype("f2")); print("层", dst.name, flush=True)


def clay(ar, k=0, n=1, scale=1.0, spp=7, threads=0, only=None):
    import blender_scene as B
    s, (w, h) = B.Scene(), SIZE[ar]; OUT.mkdir(parents=True, exist_ok=True); s.look(clay=True); N = round(CLAY * CLAY_FPS); tmp = OUT / f"tmpc-{ar}-{k}.exr"
    loc, look, lens = CAM[ar]["A"]
    for i in only or range(N + 1)[int(k)::int(n)]:
        dst = OUT / f"{ar}-clay-{i:03d}{'' if scale == 1 else '-t'}.jpg"
        if dst.exists(): continue
        q = i / N; e = 1 - (1 - q) ** 2.4; a = (1 - e) * .62; r = 1 + (1 - e) * .10; x, y = loc[0] - look[0], loc[1]   # 机位从右侧绕回正面，最后和夜景 A 机位重合
        s.camera((look[0] + (x * math.cos(a) - y * math.sin(a)) * r, (x * math.sin(a) + y * math.cos(a)) * r, loc[2] + (1 - e) * 7), look, lens); s.pose(min(1, q * 1.03))
        s.render(tmp, int(w * scale), int(h * scale), spp, threads); im = np.clip(exr(tmp), 0, 1) ** (1 / 2.2); cv2.imwrite(str(dst), im[..., ::-1] * 255, [cv2.IMWRITE_JPEG_QUALITY, 95]); print("灰模", i, flush=True)


# ---------- 烟花 ----------
def stars(kind, seed):
    g = np.random.default_rng(seed); n = {"peony": 330, "ring": 240, "willow": 260}[kind]; z = g.uniform(-1, 1, n); a = g.uniform(0, 2 * math.pi, n); d = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
    v = g.uniform(.93, 1.05, n)
    if kind == "ring": k = n // 2; b = np.linspace(0, 2 * math.pi, k, False); d[:k] = np.stack([np.cos(b), .35 * np.sin(b), .94 * np.sin(b)], 1); v[:k] = 1.12; v[k:] *= .55
    return d, v, g.uniform(.8, 1.2, n), g.uniform(0, 6.28, n)


def shell(i, t, up=0):
    """第 i 发在 t 时的光点：世界坐标、颜色亮度"""
    from blender_scene import SHELLS
    tb, si, c0, c1, kind, size = SHOTS[i]; C = np.array(SHELLS[si]) + (0, 0, up); s = t - tb; P, Q = [], []
    if -.75 < s < 0:   # 升空：一条带火星的尾巴
        k = np.linspace(0, .16, 46); u = np.clip((s + .75 - k) / .75, 0, 1); z = C[2] * (1 - (1 - u) ** 1.9); x = C[0] + .35 * np.sin(u * 23 + i); P.append(np.stack([x, np.full_like(x, C[1]), z], 1)); Q.append(np.outer(np.exp(-k * 17) * 5, (1, .72, .42)))
    life = 2.6 if kind == "willow" else 1.75
    if 0 <= s < life:
        d, v, l, ph = stars(kind, 100 + i); drag, sp, gr = (1.5, 17 * size, 2.6) if kind == "willow" else (2.3, 27 * size, 1.7); L = .42 if kind == "willow" else .17; m = 26 if kind == "willow" else 15
        for j in range(m):
            q = s - L * min(1, .25 + s) * j / m
            if q < 0: break
            p = C + d * (v * sp * (1 - math.exp(-drag * q)) / drag)[:, None]; p[:, 2] -= gr * q * q * .5 * (1.5 if kind == "willow" else 1); f = np.clip(1 - s / (life * l), 0, 1) ** 1.3 * (1 - j / m) ** 1.6; f = f * (1 - .75 * smooth(.45, .8, s / life) * (np.sin(ph + s * 38) > .2)); mix = smooth(.15, .75, s / life)
            col = np.array(c0) * (1 - mix) + np.array(c1) * mix; col = col + (1 - col) * math.exp(-s * 7) * .8 + (.35 if j == 0 else 0); P.append(p); Q.append(np.outer(f * 2.6, col))
        if s < .14: P.append(C[None]); Q.append(np.array([[260., 235, 200]]) * (1 - s / .14))
    return (np.concatenate(P), np.concatenate(Q)) if P else (np.zeros((0, 3)), np.zeros((0, 3)))


def flash(i, t):
    s = t - SHOTS[i][0]
    if s < 0: return 0
    return (math.exp(-s * (1.1 if SHOTS[i][4] == "willow" else 2.0)) * (1 - math.exp(-s * 60)) + .8 * math.exp(-s * 16)) * SHOTS[i][5]


class Comp:
    def __init__(self, ar, t=False):
        self.ar, self.x = ar, "-t" if t else ""; self.w, self.h = SIZE[ar]; self.L = {}; self.cl = {}; g = np.random.default_rng(5); n = g.normal(size=(512, 512)).astype("f4"); f = lambda s: (lambda b: b / b.std())(cv2.GaussianBlur(np.tile(n, (3, 3)), (0, 0), s)[512:1024, 512:1024]); self.n1, self.n2 = f(7), f(2.6)

    def cam(self, c):
        if c not in self.L:
            L = {g: np.load(OUT / f"{self.ar}-{c}-{g}{self.x}.npy").astype("f4") for g in ("moon", "warm", "fw0", "fw1", "fw2", "mask")}; H, W = L["moon"].shape[:2]; m = np.clip(L["mask"], 0, 1); sky = np.clip(1 - m.sum(-1), 0, 1); loc, look, lens = CAM[self.ar][c]; f = np.array(look, float) - loc; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); L["R"] = np.stack([r, np.cross(r, f), f]); L["o"] = np.array(loc, float); L["fl"] = lens / 24 * H
            L["moon"] = self.round_moon(L, W, H, np.array(MOON[self.ar][c], float))
            g = np.random.default_rng(9); k = 420; st = np.zeros((H, W), "f4"); ys, xs = (g.uniform(0, .75, k) * H).astype(int), g.integers(1, W - 1, k); st[ys, xs] = g.exponential(.35, k); st = cv2.GaussianBlur(st, (0, 0), .75 * min(H, W) / 1134) * 2.0 * sky * (L["moon"].max(-1) < .25); L["st"], L["sx"] = st, W
            y, x = np.mgrid[0:H, 0:W].astype("f4"); yh = H / 2 + L["fl"] * f[2] / math.hypot(f[0], f[1]); dep = np.maximum((y - yh) / H, .004); L["wy"] = 1.2 / dep; L["wx"] = (x - W / 2) / H / dep * 1.2; L["amp"] = np.clip(dep * 5, 0, 1).astype("f4") * min(H, W) / 1080; L["xy"] = (x, y); L["wm"] = m[..., 0]; L["fg"] = m[..., 1]; self.L[c] = L
        return self.L[c]

    def round_moon(self, L, W, H, P):
        """广角镜头会把画面边上的月亮拉成椭圆：只在月亮附近沿径向压回正圆，往外平滑过渡到不变形"""
        z = float((P - L["o"]) @ L["R"][2]); q = L["R"] @ (P - L["o"]); cx, cy = W / 2 + L["fl"] * q[0] / z, H / 2 - L["fl"] * q[1] / z; dx, dy = cx - W / 2, cy - H / 2; r = math.hypot(dx, dy) or 1; ux, uy = dx / r, dy / r
        k = math.hypot(1, r / L["fl"]); R = L["fl"] * 11 / z * k; y, x = np.mgrid[0:H, 0:W].astype("f4"); ax, ay = x - cx, y - cy; d = np.hypot(ax, ay) / R; w = np.clip((3.2 - d) / 1.9, 0, 1); w = w * w * (3 - 2 * w); s = (ax * ux + ay * uy) * (k - 1) * w
        return cv2.remap(L["moon"], (x + s * ux).astype("f4"), (y + s * uy).astype("f4"), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

    def project(self, L, P):
        q = (P - L["o"]) @ L["R"].T; H, W = L["wm"].shape; z = np.maximum(q[:, 2], .1); return W / 2 + L["fl"] * q[:, 0] / z, H / 2 - L["fl"] * q[:, 1] / z

    def splat(self, L, P, Q):
        H, W = L["wm"].shape; B = np.zeros((H * W, 3), "f4")
        if len(P):
            x, y = self.project(L, P); s = 1.1 * min(H, W) / 1134; R = 3; ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
            for a in range(-R, R + 1):
                for b in range(-R, R + 1):
                    X, Y = ix + a, iy + b; ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H); k = np.exp(-((X - x) ** 2 + (Y - y) ** 2) / (2 * s * s * 1.5))[ok]; j = (Y * W + X)[ok]
                    for c in range(3): B[:, c] += np.bincount(j, k * Q[ok, c], H * W).astype("f4")
        return B.reshape(H, W, 3)

    def night(self, t, c, fx=1):
        L = self.cam(c); H, W = L["wm"].shape; I = L["moon"] * 1.12 + L["warm"] * (.95 + .03 * math.sin(t * 9) + .02 * math.sin(t * 23)); I = I + (L["st"] * (1 + .25 * math.sin(t * 5)))[..., None]; PP, QQ = [], []
        for i, S in enumerate(SHOTS):
            if (S[0] < CUT) != (c == "A"): continue
            k = flash(i, t)
            if k > .004: I = I + L[f"fw{S[1]}"] * np.array(S[2], "f4") * np.float32(k * .85)
            p, q = shell(i, t, RAISE[self.ar][c]); PP.append(p); QQ.append(q)
        P, Q = np.concatenate(PP), np.concatenate(QQ); x, y = L["xy"]; s = lambda n, u, v: cv2.remap(n, np.mod(u, 511).astype("f4"), np.mod(v, 511).astype("f4"), cv2.INTER_LINEAR)
        r1 = s(self.n1, L["wx"] * 9 + t * 7, L["wy"] * 9 - t * 11); r2 = s(self.n2, L["wx"] * 16 - t * 9, L["wy"] * 16 + t * 8); dy = (r1 * 3.2 + r2 * 1.4) * L["amp"]; dx = r2 * 1.1 * L["amp"]; wm = L["wm"][..., None]; I, dx, dy = (np.asarray(v, "f4") for v in (I, dx, dy))
        J = cv2.remap(I, x + dx, y + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); I = I * (1 - wm) + J * wm
        if len(P):
            I = I + self.splat(L, P, Q) * (1 - L["fg"])[..., None]; M = P.copy(); M[:, 2] *= -1; rf = self.splat(L, M, Q); u = max(1, H // 60); rf = cv2.blur(cv2.GaussianBlur(rf, (0, 0), H / 700), (1, u * 2 + 1)) * 2.2; I = I + cv2.remap(rf, x + dx * 3, y + dy * 5, cv2.INTER_LINEAR) * wm
        return I

    def tone(self, I):
        h, w = I.shape[:2]; b = np.minimum(np.maximum(I - .32, 0), 9); s = cv2.resize(b, (w // 4, h // 4), interpolation=cv2.INTER_AREA); s1 = cv2.GaussianBlur(s, (0, 0), min(h, w) / 420); s2 = cv2.GaussianBlur(cv2.resize(s, (w // 16, h // 16), interpolation=cv2.INTER_AREA), (0, 0), min(h, w) / 420); I = I + cv2.resize(s1, (w, h)) * .30 + cv2.resize(s2, (w, h), interpolation=cv2.INTER_CUBIC) * .22
        c = np.maximum(I, 0) * 2.15; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return np.clip(c, 0, 1) ** (1 / 2.2)

    def zoom(self, im, z, cy=.55):
        h, w = im.shape[:2]; k = self.w / w * z; M = np.float32([[k, 0, self.w / 2 - w / 2 * k], [0, k, self.h * cy - h * cy * k]]); return cv2.warpAffine(im, M, (self.w, self.h), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

    def clay(self, i):
        if i not in self.cl: self.cl = {i: cv2.resize(cv2.imread(str(OUT / f"{self.ar}-clay-{i:03d}{self.x}.jpg"))[..., ::-1].astype("f4") / 255, (self.w, self.h))}
        return self.cl[i]

    def frame(self, t):
        if t < CLAY: im = self.clay(min(round(CLAY * CLAY_FPS), int(t * CLAY_FPS + 1e-6)))
        elif t < CUT:
            im = np.clip(self.zoom(self.tone(self.night(t, "A")), 1 + .055 * smooth(TILE - .3, CUT + 1.2, t)), 0, 1)
            if t < TILE:   # 渲染块从中间一圈圈铺开，正在算的块带橙色角框
                im = im.copy(); base = self.clay(round(CLAY * CLAY_FPS)); u = min(self.w, self.h) // 9; nx, ny = math.ceil(self.w / u), math.ceil(self.h / u); g = np.random.default_rng(3).uniform(0, .10, (ny, nx)); q = (t - CLAY) / (TILE - CLAY) * 1.12
                for j in range(ny):
                    for i in range(nx):
                        d = max(abs(i + .5 - nx * .38) / nx, abs(j + .5 - ny * .5) / ny) * 1.45 + g[j, i]; a = slice(j * u, min(self.h, (j + 1) * u)), slice(i * u, min(self.w, (i + 1) * u))
                        if q < d + .06: im[a] = base[a]
                        if d < q < d + .10:
                            x0, y0, x1, y1, e = i * u + 5, j * u + 5, (i + 1) * u - 6, (j + 1) * u - 6, u // 4
                            for X, Y, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)): cv2.line(im, (X, Y), (X + sx * e, Y), (1, .50, .08), 5); cv2.line(im, (X, Y), (X, Y + sy * e), (1, .50, .08), 5)
        else: im = self.zoom(self.tone(self.night(t, "B")), 1.10 - .10 * smooth(CUT - .8, DUR + .3, t), .6)
        im = im + (np.random.default_rng(int(t * 1000)).random(im.shape[:2] + (1,), "f4") - .5) / 255; return (np.clip(im, 0, 1) * 255 + .5).astype("uint8")


def film(ar):
    import sound
    import synth
    C, (w, h) = Comp(ar), SIZE[ar]; m = synth.Mix(DUR, seed=71); sound.score(m); wav, mp4 = OUT / f"{ar}.wav", HERE / f"C-071-{ar}.mp4"
    with wave.open(str(wav), "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(synth.SR); f.writeframes((np.clip(m.master(), -1, 1) * 32767).astype("<i2").tobytes())
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-", "-i", str(wav), "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-maxrate", "6000k", "-bufsize", "9000k", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-map_metadata", "-1", "-movflags", "+faststart", "-t", str(DUR), str(mp4)], stdin=subprocess.PIPE)
    for i in range(round(DUR * FPS)): p.stdin.write(C.frame(i / FPS).tobytes())
    p.stdin.close(); p.wait(); still(ar, STILL, HERE / f"C-071-{ar}.jpg", C); print("OK", mp4, f"{mp4.stat().st_size / 1e6:.1f} MB")


def still(ar, t, dst, C=None):
    from PIL import Image
    Image.fromarray((C or Comp(ar)).frame(float(t))).save(dst, quality=88)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "layers": layers(a[1], threads=int(a[2]) if len(a) > 2 else 0)
    elif a[0] == "clay": clay(a[1], *(a[2:4] or (0, 1)), threads=int(a[4]) if len(a) > 4 else 0)
    elif a[0] == "still": still(a[1], a[2], OUT / f"still-{a[1]}-{a[2]}.jpg")
    else: film(a[1])
