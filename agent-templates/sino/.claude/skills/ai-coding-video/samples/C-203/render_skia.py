#!/usr/bin/env python3
"""C-203 动态数据排行竞速：NumPy 平滑插值历年数值与排名换位，Skia 离屏绘制高质感圆角渐变条形、动态反超、数值跳动与大号年份水印，零浏览器直接输出 MP4。"""
import sys
from pathlib import Path
import numpy as np
import skia

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import skiakit as K  # noqa: E402

DUR, FPS, STILL = 4.5, 30, 3.4


SWAP, LEAD, SIDE = 8, 8, 4     # 换一次位走几帧；挤在一起的换位最多提前几帧开始；名字、数值让位用几帧


def ease(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def race(vals):
    """排名换位表：每次只让相邻两行对换，同一行、同一格不同时参与两次换位，所以画面上任何时刻最多两行交错。
    返回每条每帧的 (排位, 名字让进条内 0–1, 数值让进条内 0–1, 是否画在上层)"""
    n, frames = vals.shape
    order = list(np.argsort(-vals[:, 0], kind="stable"))
    first, free, slot_free, jobs = list(order), [0] * n, [0] * n, []
    for fi in range(frames):                                   # 数值反超的那一帧起排队：能对准就对准，挤的时候往前借 LEAD 帧
        moved = True
        while moved:
            moved = False
            for k in range(n - 1):
                lo, up = order[k], order[k + 1]
                if vals[up, fi] > vals[lo, fi]:
                    at = max(fi - SWAP // 2 - LEAD, free[lo], free[up], slot_free[k], slot_free[k + 1])
                    jobs.append([at, up, lo, k, fi])
                    free[lo] = free[up] = slot_free[k] = slot_free[k + 1] = at + SWAP
                    order[k], order[k + 1] = up, lo
                    moved = True
    for i in range(len(jobs) - 1, -1, -1):                     # 后面不挤的，再尽量推回反超的那一帧
        at, up, lo, k, fi = jobs[i]
        nxt = [j[0] for j in jobs[i + 1:] if {j[1], j[2]} & {up, lo} or abs(j[3] - k) <= 1]
        jobs[i][0] = max(at, min([fi - SWAP // 2] + [x - SWAP for x in nxt]))
    f = np.arange(frames)
    ranks = np.zeros((n, frames))
    for rk, idx in enumerate(first):
        ranks[idx] = rk
    tuck, inset, front = np.zeros((n, frames)), np.zeros((n, frames)), np.zeros((n, frames))
    for at, up, lo, _, _ in jobs:
        e = ease((f - at) / SWAP)
        ranks[up] -= e
        ranks[lo] += e
        side = np.minimum(ease((f - at + SIDE) / SIDE), ease((at + SWAP + SIDE - f) / SIDE))
        tuck[up] = np.maximum(tuck[up], side)                  # 往上超的：名字挪进自己的条里
        inset[lo] = np.maximum(inset[lo], side)                # 被超的：数值挪进自己的条里
        front[up, (f >= at) & (f <= at + SWAP)] = 1
    return ranks, tuck, inset, front


def make(ar):
    st = K.Stage(ar)
    W, H, portrait, canvas = st.W, st.H, st.portrait, st.canvas
    sc = 1.0                                  # 排版坐标短边就是 720；放大到 1080 由 Stage 的画布负责
    n_frames = int(DUR * FPS)

    tf_zh = K.zh(__file__)
    tf_mono = K.mono()
    f_title = skia.Font(tf_zh, 34 * sc)
    f_sub = skia.Font(tf_mono, 15 * sc)
    f_lbl = skia.Font(tf_zh, (20 if not portrait else 19) * sc)
    f_val = skia.Font(tf_mono, 20 * sc)
    f_year = skia.Font(tf_mono, (108 if not portrait else 88) * sc)

    # Fictional AI code-video framework adoption index (2021..2026) with dramatic overtakes
    years = np.array([2021, 2022, 2023, 2024, 2025, 2026], dtype=np.float64)
    series = [
        ("代码视频管线", np.array([12, 24, 48, 92, 168, 245], dtype=np.float64), (skia.Color(56, 189, 248), skia.Color(99, 102, 241))),
        ("实时着色器",   np.array([45, 58, 76, 104, 148, 205], dtype=np.float64), (skia.Color(168, 85, 247), skia.Color(236, 72, 153))),
        ("数据动画引擎", np.array([62, 74, 88, 118, 142, 176], dtype=np.float64), (skia.Color(52, 211, 153), skia.Color(14, 165, 233))),
        ("传统剪辑脚本", np.array([95, 102, 108, 112, 118, 122], dtype=np.float64), (skia.Color(251, 191, 36), skia.Color(249, 115, 22))),
        ("3D 程序化",    np.array([28, 38, 56, 82, 116, 158], dtype=np.float64), (skia.Color(244, 114, 182), skia.Color(251, 113, 133))),
        ("矢量排版流",   np.array([34, 46, 60, 74, 92, 115], dtype=np.float64), (skia.Color(129, 140, 248), skia.Color(56, 189, 248))),
    ]

    # Precompute smooth frame-by-frame values & smoothed floating ranks via NumPy
    ts = np.linspace(years[0], years[-1], n_frames)
    vals_mat = np.array([np.interp(ts, years, s[1]) for s in series])  # (6, n_frames)
    ranks, tuck, inset, front = race(vals_mat)

    p_ink = skia.Paint(Color=skia.Color(248, 250, 252), AntiAlias=True)
    p_edge = skia.Paint(Color=skia.Color(8, 12, 24), AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=7 * sc)
    p_cyan = skia.Paint(Color=skia.Color(103, 232, 249), AntiAlias=True)
    p_year = skia.Paint(Color=skia.Color(148, 163, 184, 55), AntiAlias=True)
    p_grid = skia.Paint(Color=skia.Color(148, 163, 184, 30), StrokeWidth=1.2)

    def draw(fi):
        cur_yr = ts[fi]
        cur_vals = vals_mat[:, fi]
        max_v = max(100.0, float(np.max(cur_vals)) * 1.14)

        bg_p = skia.Paint(
            Shader=skia.GradientShader.MakeLinear(
                points=[(0, 0), (W, H)],
                colors=[skia.Color(11, 17, 32), skia.Color(6, 9, 19)],
            )
        )
        canvas.drawRect(skia.Rect.MakeWH(W, H), bg_p)

        pad = 48 * sc
        canvas.drawString("BAR CHART RACE · NUMPY + SKIA", pad, pad + 18 * sc, f_sub, p_cyan)
        canvas.drawString("程序化视频路线活跃指数排行（虚构示例）", pad, pad + 56 * sc, f_title, p_ink)

        left_x = pad + (150 if not portrait else 135) * sc
        right_x = W - pad - 76 * sc
        bar_span = right_x - left_x
        top_y = pad + (116 if not portrait else 156) * sc
        row_h = (82 if not portrait else 116) * sc
        bar_h = (50 if not portrait else 58) * sc

        # Vertical reference gridlines
        for g_i in range(5):
            gx = left_x + (g_i / 4.0) * bar_span
            canvas.drawLine(gx, top_y - 16 * sc, gx, top_y + 6 * row_h, p_grid)

        # Giant year watermark bottom-right
        canvas.drawString(f"{int(cur_yr)}", W - pad - (265 if not portrait else 215) * sc, H - pad - 18 * sc, f_year, p_year)

        # 先画条（往上超的压在上层，带一圈底色描边），再画字：换位时一个名字在左栏、一个在条内，一个数值在条内、一个在条外，四处不相碰
        ys = top_y + ranks[:, fi] * row_h
        bws = np.maximum(14 * sc, cur_vals / max_v * bar_span)
        for idx in sorted(range(len(series)), key=lambda i: front[i, fi]):
            c0, c1 = series[idx][2]
            y, bw = float(ys[idx]), float(bws[idx])
            rrect = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(left_x, y, bw, bar_h), 12 * sc, 12 * sc)
            if front[idx, fi]:
                canvas.drawRRect(rrect, p_edge)
            canvas.drawRRect(rrect, skia.Paint(
                AntiAlias=True,
                Shader=skia.GradientShader.MakeLinear(points=[(left_x, y), (left_x + bw, y)], colors=[c0, c1]),
            ))
        for idx, (name, _, _) in enumerate(series):
            y, bw = float(ys[idx]), float(bws[idx])
            tk, ins = float(tuck[idx, fi]), float(inset[idx, fi])
            val = f"{int(round(float(cur_vals[idx])))}"
            nx = pad + (left_x + 20 * sc - pad) * tk
            # 数值让位时靠相邻两条里短的那条的右端对齐，免得压到上层那条外面的数值
            near = min([bw] + [float(bws[j]) for j in range(len(series)) if front[j, fi] and abs(ranks[j, fi] - ranks[idx, fi]) < 1])
            vx = left_x + bw + 12 * sc + (near - bw - 32 * sc - f_val.measureText(val)) * ins
            for txt, x, font, k in ((name, nx, f_lbl, tk), (val, vx, f_val, max(tk, ins))):
                if k > 0:                                      # 会压到彩色条时垫一块深底
                    chip = skia.Rect.MakeXYWH(x - 8 * sc, y + bar_h * 0.5 - 16 * sc, font.measureText(txt) + 16 * sc, 32 * sc)
                    canvas.drawRoundRect(chip, 9 * sc, 9 * sc, skia.Paint(Color=skia.Color(8, 12, 24, int(215 * min(1.0, k * 4))), AntiAlias=True))
                canvas.drawString(txt, x, y + bar_h * 0.64, font, p_ink)

        # Bottom timeline bar
        prog = fi / max(1, n_frames - 1)
        by = H - pad + 10 * sc
        canvas.drawLine(pad, by, W - pad, by, skia.Paint(Color=skia.Color(51, 65, 85), StrokeWidth=4 * sc, AntiAlias=True))
        canvas.drawLine(pad, by, pad + (W - pad * 2) * prog, by, skia.Paint(Color=skia.Color(56, 189, 248), StrokeWidth=4 * sc, AntiAlias=True))

        return st.rgba()

    return draw


if __name__ == "__main__":
    K.main(__file__)
