#!/usr/bin/env python3
"""T-021 稠密重建：从 assets/orbit.mp4（240 帧，位姿见 cameras.json）算出带颜色和法线的点云，写进 assets/cloud.bin。只用 CPU，约 5 分钟。

    pip install opencv-python-headless scipy scikit-image
    python3 samples/T-021/dense.py

1. 每 4 帧取一张，和相隔 6 帧的画面做极线校正、半全局双目匹配，得到深度图；
2. 深度图互相核对：一个点至少被另外两张深度图认可才留下；落在背景墙颜色上的点删掉；按 2.1 毫米合并；
3. 用点的法线解泊松方程，得到一层连续曲面，垫在点云下面补小孔；头顶视频里没拍到，按四周的曲率封顶；再解一遍，得到没有洞的雕像表面；
4. 台面和地面没有纹理、匹配不出来，按平面和圆柱取点；所有颜色都回到视频里取：只用看得见、又最正对的那些画面。
"""
import json
import struct
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from scipy.fft import irfftn, rfftn
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

A = Path(__file__).resolve().parent / "assets"
CAM = json.loads((A / "cameras.json").read_text(encoding="utf-8"))
POS, TGT, F, W, H = np.array(CAM["orbit_positions"], float), np.array(CAM["target"]), CAM["fl_x"], CAM["w"], CAM["h"]
K = np.array([[F, 0, W / 2], [0, F, H / 2], [0, 0, 1.0]])
RIM = .452                                    # 台座半径（米）


def pose(i):
    z = TGT - POS[i]
    z /= np.linalg.norm(z)
    x = np.cross(z, [0, 0, 1])
    x /= np.linalg.norm(x)
    R = np.stack([x, np.cross(z, x), z])
    return R, -R @ POS[i]


def read():
    cap, out = cv2.VideoCapture(str(A / "orbit.mp4")), []
    while True:
        ok, im = cap.read()
        if not ok:
            return out
        out.append(im)


def depth(frames, i, j):
    """第 i 帧的深度图（在校正后的相机里），连同世界坐标、法线、正对程度"""
    Ri, ti = pose(i)
    Rj, tj = pose(j)
    R, no = Rj @ Ri.T, np.zeros(5)
    R1, R2, P1, P2 = cv2.stereoRectify(K, no, K, no, (W, H), R, (tj - R @ ti).reshape(3, 1), flags=0, alpha=-1)[:4]
    a, b = (cv2.remap(frames[k], *cv2.initUndistortRectifyMap(K, no, r, p, (W, H), cv2.CV_32FC1), cv2.INTER_CUBIC) for k, r, p in ((i, R1, P1), (j, R2, P2)))
    shift = P1[0, 2] - P2[0, 2]
    lo, hi = sorted(shift - P2[0, 3] / z for z in (1.35, 5.0))
    flip = P2[0, 3] > 0                       # 第二张在左边：两张都镜像一下再匹配
    if flip:
        a, b, lo, hi = a[:, ::-1], b[:, ::-1], -hi, -lo
    lo = int(np.floor(lo))
    sg = cv2.StereoSGBM_create(lo, int(np.ceil((hi - lo) / 16)) * 16, 5, P1=600, P2=3600, disp12MaxDiff=1, uniquenessRatio=6,
                               speckleWindowSize=120, speckleRange=2, mode=cv2.STEREO_SGBM_MODE_HH4)
    d = sg.compute(np.ascontiguousarray(a), np.ascontiguousarray(b)).astype(np.float32) / 16
    d[d < lo] = np.nan
    if flip:
        a, d = a[:, ::-1], -d[:, ::-1]
    Z = cv2.medianBlur(np.nan_to_num(-P2[0, 3] / (d - shift)).astype(np.float32), 5)
    Z[(Z < 1.3) | (Z > 5)] = 0
    f, cx, cy, Rw = P1[0, 0], P1[0, 2], P1[1, 2], R1 @ Ri
    u, v = np.meshgrid(np.arange(W), np.arange(H))
    X = np.stack([(u - cx) / f * Z, (v - cy) / f * Z, Z], -1) @ Rw + POS[i]
    s = cv2.GaussianBlur(np.where(Z[..., None] > 0, X, 0), (0, 0), 1.2)
    n = np.cross(np.roll(s, -2, 1) - np.roll(s, 2, 1), np.roll(s, -2, 0) - np.roll(s, 2, 0))
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    vd = POS[i] - X
    c = (n * vd).sum(-1) / (np.linalg.norm(vd, axis=-1) + 1e-9)
    ok = (cv2.erode((Z > 0).astype(np.uint8), np.ones((5, 5))) > 0) & (a.sum(-1) > 12) & (np.abs(c) > .25)
    return dict(i=i, Z=Z, X=X.astype(np.float32), n=(n * np.sign(c)[..., None]).astype(np.float32), c=np.abs(c), ok=ok, Rw=Rw, f=f, cx=cx, cy=cy)


def fuse(D):
    Xs, Ns, Qs = [], [], []
    for k, d in enumerate(D):
        X, r = d["X"][d["ok"]], None
        r = np.hypot(X[:, 0], X[:, 1])
        g = (r < .42) & (X[:, 2] > .38) & (X[:, 2] < 1.6)
        X, n, q = X[g], d["n"][d["ok"]][g], d["c"][d["ok"]][g] ** 3
        votes = np.zeros(len(X), int)
        for o in (-3, -2, -1, 1, 2, 3):
            e = D[(k + o) % len(D)]
            Y = (X - POS[e["i"]]) @ e["Rw"].T
            u, v = (np.round(e["f"] * Y[:, a] / Y[:, 2] + e[c]).astype(int) for a, c in ((0, "cx"), (1, "cy")))
            ok = (u >= 0) & (u < W) & (v >= 0) & (v < H)
            z = np.zeros(len(X))
            z[ok] = e["Z"][v[ok], u[ok]]
            votes += np.abs(z - Y[:, 2]) < .002 * Y[:, 2]
        g = votes >= 2
        Xs.append(X[g]), Ns.append(n[g]), Qs.append(q[g])
    return np.concatenate(Xs), np.concatenate(Ns), np.concatenate(Qs)


def merge(X, N, Q, h=.0021, least=4):
    k = np.floor(X / h).astype(np.int64) + 2000
    _, inv, cnt = np.unique(k[:, 0] * 16_000_000 + k[:, 1] * 4000 + k[:, 2], return_inverse=True, return_counts=True)
    q = Q + 1e-3
    X, N = (np.stack([np.bincount(inv, a[:, j] * q) for j in range(3)], 1) / np.bincount(inv, q)[:, None] for a in (X, N))
    ln = np.linalg.norm(N, axis=1)
    g = (cnt >= least) & (ln > .6)
    X, N = X[g], N[g] / ln[g][:, None]
    ix = cKDTree(X).query(X, k=16)[1]         # 沿法线抹平一次，去掉匹配的台阶
    N = N[ix].mean(1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    return X + N * ((X[ix] - X[:, None]) * N[:, None]).sum(-1).mean(1)[:, None], N


class Painter:
    """从视频里取色。wall：背景墙的蓝灰色"""
    def __init__(self, frames):
        self.fr = list(range(0, 240, 6))
        self.im = [frames[i][:, :, ::-1].astype(np.float32) for i in self.fr]

    @staticmethod
    def wall(c):
        return (c[:, 2] - c[:, 0] > 22) & (c[:, 2] < 135) & (c[:, 2] > c[:, 1] + 12)

    def look(self, k, X):
        R, t = pose(self.fr[k])
        Y = X @ R.T + t
        u, v = F * Y[:, 0] / Y[:, 2] + W / 2, F * Y[:, 1] / Y[:, 2] + H / 2
        g = (u > 2) & (u < W - 3) & (v > 2) & (v < H - 3)
        c = np.zeros((len(X), 3), np.float32)
        ui, vi = u[g].astype(int), v[g].astype(int)
        fu, fv = (u[g] - ui)[:, None], (v[g] - vi)[:, None]
        im = self.im[k]
        c[g] = (im[vi, ui] * (1 - fu) + im[vi, ui + 1] * fu) * (1 - fv) + (im[vi + 1, ui] * (1 - fu) + im[vi + 1, ui + 1] * fu) * fv
        return u, v, Y[:, 2], g, c

    def carve(self, X, n=3):
        bad = np.zeros(len(X), int)
        for k in range(len(self.fr)):
            *_, g, c = self.look(k, X)
            bad += g & self.wall(c)
        return bad < n

    def paint(self, X, N, solid=None):
        """看得见（按 solid 的深度判断遮挡）的画面按正对程度的 4 次方加权平均；返回颜色和有没有取到"""
        s, w = np.zeros((len(X), 3)), np.zeros(len(X))
        for k in range(len(self.fr)):
            u, v, z, g, c = self.look(k, X)
            vd = POS[self.fr[k]] - X
            f = (vd * N).sum(1) / np.linalg.norm(vd, axis=1)
            g = g & (f > .2) & ~self.wall(c)
            if solid is not None:
                us, vs, zs, gs, _ = self.look(k, solid)
                buf = np.full((H // 3 + 1, W // 3 + 1), 99.0)
                np.minimum.at(buf, (vs[gs].astype(int) // 3, us[gs].astype(int) // 3), zs[gs])
                g[g] &= z[g] < buf[v[g].astype(int) // 3, u[g].astype(int) // 3] + .02
            q = np.where(g, f, 0) ** 4
            s += c * q[:, None]
            w += q
        return s / np.maximum(w, 1e-9)[:, None], w > 1e-6


def surface(X, N, top, h=.0036, cell=.0021, under=.0012):
    """泊松方程（FFT 解）：点和法线 → 一层连续曲面上的点"""
    lo, size = np.array([-.5, -.5, .36]), (280, 280, 340)
    ix = tuple(((X - lo) / h).astype(int).T)
    w, G = np.zeros(size, np.float32), np.zeros((3,) + size, np.float32)
    np.add.at(w, ix, 1)
    for a in range(3):
        np.add.at(G[a], ix, N[:, a])
    G = np.stack([gaussian_filter(g / np.maximum(gaussian_filter(w, 1.2), .15), 1.4) for g in G])
    k = [2 - 2 * np.cos(2 * np.pi * f) for f in (np.fft.fftfreq(size[0]), np.fft.fftfreq(size[1]), np.fft.rfftfreq(size[2]))]
    kk = k[0][:, None, None] + k[1][None, :, None] + k[2][None, None, :]
    kk[0, 0, 0] = 1
    q = -rfftn(sum(np.gradient(G[a], axis=a) for a in range(3))) / kk
    q[0, 0, 0] = 0
    chi = irfftn(q, size)
    V, T, _, _ = marching_cubes(chi, np.median(chi[ix]))
    tri = (V * h + lo)[T]
    P = np.concatenate([np.einsum('tvx,v->tx', tri, b) for b in ([1 / 3] * 3, [.66, .17, .17], [.17, .66, .17], [.17, .17, .66])])
    n = np.tile(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), (4, 1))
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    dd, ii = cKDTree(X).query(P)
    n *= np.sign((n * N[ii]).sum(1).mean())
    q = (n * N[ii]).sum(1)      # 贴着实测点的要朝向一致；离得远的是补洞（下巴底、肩后），放宽
    g = (dd < .085) & (P[:, 2] > top + .012) & (np.hypot(P[:, 0], P[:, 1]) < .4) & ((q > .1) | (dd > .005) & (q > -.75))
    P, n, dd = P[g], n[g], dd[g]
    u = np.unique(np.floor(P / cell).astype(int), axis=0, return_index=True)[1]
    return P[u] - n[u] * np.where(dd[u] < .003, under, 0)[:, None], n[u]


def crown(X, N, zt=1.322):
    """头顶：用四周朝上的点拟合一张二次曲面，删掉离谱的点，补上缺的"""
    q = X[(X[:, 2] > 1.265) & (X[:, 2] < 1.36) & (N[:, 2] > .25)]
    c0 = q[:, :2].mean(0)
    B = lambda p: np.stack([np.ones(len(p)), *p.T, *(p ** 2).T, p[:, 0] * p[:, 1]], 1)
    g = np.ones(len(q), bool)
    for _ in range(7):
        w = np.linalg.lstsq(B(q[g][:, :2] - c0), q[g][:, 2], rcond=None)[0]
        r = np.abs(q[:, 2] - B(q[:, :2] - c0) @ w)
        g = r < max(.004, 1.5 * np.median(r))
    keep = ~((X[:, 2] > zt) & (np.abs(X[:, 2] - B(X[:, :2] - c0) @ w) > .006))
    X, N = X[keep], N[keep]
    gx = np.arange(-.2, .2, .002)
    p = np.stack([a.ravel() for a in np.meshgrid(gx, gx)], 1)
    x = np.column_stack([p + c0, B(p) @ w])
    m = (x[:, 2] > 1.30) & (cKDTree(X).query(x)[0] > .0028)
    p, x = p[m], x[m]
    n = np.column_stack([-(w[1] + 2 * w[3] * p[:, 0] + w[5] * p[:, 1]), -(w[2] + 2 * w[4] * p[:, 1] + w[5] * p[:, 0]), np.ones(len(p))])
    return X, N, x, n / np.linalg.norm(n, axis=1, keepdims=True)


def soften(X, N, C):
    """下巴底视频里没拍到，颜色不可信：越朝下越多地换成四周的平均色，压成阴影，过渡平滑"""
    s = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
    a = s(.45, .75, -N[:, 2]) * s(.86, .89, X[:, 2]) * (1 - s(1.0, 1.04, X[:, 2]))
    i, good = np.flatnonzero(a > 0), (a < .02) & (X[:, 2] > .84)
    dd, j = cKDTree(X[good]).query(X[i], k=240)
    w = 1 / (dd + .003) ** 1.5
    F = (C[good][j] * w[..., None]).sum(1) / w.sum(1)[:, None]
    F = F[cKDTree(X[i]).query(X[i], k=120)[1]].mean(1)
    C = C.copy()
    C[i] += (F * .65 - C[i]) * a[i][:, None]
    return C


def disc(r0, r1, step, z):
    n = int(np.pi * (r1 * r1 - r0 * r0) / step ** 2)
    r, a = np.sqrt(r0 * r0 + (np.arange(n) + .5) / n * (r1 * r1 - r0 * r0)), np.arange(n) * 2.399963
    return np.stack([r * np.cos(a), r * np.sin(a), np.full(n, z)], 1), np.tile([0, 0, 1.0], (n, 1))


def main():
    t0, say = time.time(), lambda *a: print(f"{time.time() - t0:5.0f}s", *a, flush=True)
    cv2.setNumThreads(2)
    frames = read()
    with ThreadPoolExecutor(2) as ex:
        D = list(ex.map(lambda i: depth(frames, i, i + 6 if i + 6 < 240 else i - 6), range(0, 240, 4)))
    say(len(D), "张深度图")
    X, N, Q = fuse(D)
    say(len(X), "个点通过核对")
    top = float(np.median(np.concatenate([d["X"][d["ok"] & (np.abs(d["X"][..., 2] - .42) < .03) & (np.abs(np.hypot(d["X"][..., 0], d["X"][..., 1]) - .4) < .1)][:, 2] for d in D])))
    del D
    pt = Painter(frames)
    X, N = merge(X[X[:, 2] > top + .004], N[X[:, 2] > top + .004], Q[X[:, 2] > top + .004])
    g = pt.carve(X)
    X, N = X[g], N[g]
    g = cKDTree(X).query(X, k=12)[0][:, 11] < .011
    X, N = X[g], N[g]
    say(len(X), "个点（合并、去背景后），台面高", round(top, 4))
    Xs, Ns = surface(X, N, top)
    X, N, Xc, Nc = crown(X, N)
    g = Xs[:, 2] < 1.325
    g &= pt.carve(Xs, 6)
    X, N = np.concatenate([X, Xs[g]]), np.concatenate([N, Ns[g]])
    n0 = int(g.sum())
    X, N = surface(np.concatenate([X, Xc]), np.concatenate([N, Nc]), top, cell=.0016, under=0)      # 带着补好的点再解一遍：洞全部闭合，雕像只用这层曲面
    g = cKDTree(Xc).query(X)[0] < .004
    Xc, Nc, X, N = X[g], N[g], X[~g], N[~g]
    C, ok = pt.paint(X, N, X)
    t = cKDTree(X[ok])
    C[~ok] = C[ok][t.query(X[~ok], k=24)[1]].mean(1)
    say("雕像", len(X), "垫底", n0, "封顶", len(Xc))
    ix, rng = t.query(Xc, k=60)[1], np.random.default_rng(3)
    Cc = C[ok][ix[np.arange(len(Xc)), rng.integers(0, 60, len(Xc))]] * .35 + C[ok][ix].mean(1) * .65
    ix = cKDTree(X).query(X, k=9)[1]
    md = np.median(C[ix], 1)
    C = np.where(np.abs(C - md).sum(1, keepdims=True) > 22, md, C)
    C = soften(X, N, C)
    parts = [(X, N, C, 0), (Xc, Nc, Cc, 0)]
    x, n = disc(0, RIM, .0028, top)
    parts.append((x, n, pt.paint(x, n, X)[0], 1))
    a, z = (v.ravel() for v in np.meshgrid(np.arange(0, 2 * np.pi, .0036 / RIM), np.arange(.004, top, .0036)))
    n = np.stack([np.cos(a), np.sin(a), 0 * a], 1)      # 台座侧面画面里只露出上沿：按那里的颜色往下压暗
    parts.append((n * RIM + np.outer(z, [0, 0, 1]), n, np.array([86, 88, 104]) * (.35 + .65 * z / top)[:, None] * (1 + .12 * np.cos(a - .4))[:, None], 1))
    x, n = disc(RIM, 2.3, .0085, 0)
    c, g = pt.paint(x, n, np.concatenate([p[0] for p in parts]))
    c[~g] = c[g][cKDTree(x[g]).query(x[~g], k=40)[1][np.arange((~g).sum()), rng.integers(0, 40, (~g).sum())]]      # 台座脚下没拍到，借旁边的砖色
    parts.append((x, n, c, 2))
    X, N, C = (np.concatenate([p[i] for p in parts]) for i in range(3))
    k = np.concatenate([np.full(len(p[0]), p[3]) for p in parts])
    # 每点 12 字节：位置 i16×3（除以 8000 得米）、法线 i8×2（八面体编码）、颜色 u8×3、类别 u8（0 雕像 1 台座 2 地面）；顺序打乱
    o = rng.permutation(len(X))
    X, N, C, k = X[o], N[o], C[o], k[o]
    n = N / np.abs(N).sum(1, keepdims=True)
    e, neg = n[:, :2].copy(), n[:, 2] < 0
    e[neg] = (1 - np.abs(n[neg][:, 1::-1])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    out = np.zeros(len(X), [("p", "<i2", 3), ("n", "i1", 2), ("c", "u1", 3), ("k", "u1")])
    out["p"], out["n"], out["c"], out["k"] = np.round(X * 8000), np.round(e * 127), np.clip(C, 0, 255), k
    (A / "cloud.bin").write_bytes(struct.pack("<I", len(X)) + out.tobytes())
    say("cloud.bin", len(X), "个点", round(len(X) * 12 / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
