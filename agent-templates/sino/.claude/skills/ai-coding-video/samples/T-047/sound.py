"""T-047 奶茶店周报：音乐库的 Bossa Nova 打底（第 16 拍接回开头，铺满 23 秒）；画面里每个动作落定时放音效，时刻和 scene.js 的分镜表一致"""
import csv
import json
from pathlib import Path

import numpy as np
from synth import SR, bell, fade, load, pluck

HERE = Path(__file__).parent
SHOTS = [0, 5.6, 10.8, 16.0, 20.8]
DRIVE = 1.8
SFX = 1.3
BEAT, FIRST = 0.6983, 0.258        # tools/beats.py 量出来的：85.9 BPM，第一拍 0.258 秒


def table():
    a = json.loads((HERE / "assets.json").read_text(encoding="utf-8"))
    f = next(it["file"] for it in a["items"] if it["kind"] == "数据")
    rows = [r for r in csv.reader((HERE / f).read_text(encoding="utf-8-sig").splitlines()) if r and not r[0].startswith("#")]
    return len(rows) - 1, len(rows[0]) - 1      # 几款、几天


def music(m):
    src = load(HERE / "assets/music.mp3")
    cut = FIRST + 16 * BEAT                   # 第 16 拍
    xf = int(.12 * SR)
    a = src[: int(cut * SR)].copy()
    b = src[int(FIRST * SR) - xf:].copy()
    ramp = np.linspace(0, 1, xf)[:, None]
    a[-xf:] *= np.cos(ramp * np.pi / 2)
    b[:xf] *= np.sin(ramp * np.pi / 2)
    x = np.concatenate([a[:-xf], a[-xf:] + b[:xf], b[xf:]])
    x = x[: int(m.dur * SR)]
    # 8-bit 配乐峰值尖：用 tanh 轻轻压一下峰，整片才能到 −14 LUFS 左右而不削波（峰值不变）
    pk = np.abs(x).max()
    x = np.tanh(DRIVE * x / pk) / np.tanh(DRIVE) * pk
    x = fade(x, .05, 1.4)
    m.put(x, 0, .55)


def score(m):
    music(m)
    put = lambda x, t, g: m.put(x, t, g * SFX)   # 配乐压峰后变响了，音效跟着提一点
    N, D = table()
    sw, sel, drop = (load(HERE / f"assets/{n}.mp3") for n in ("swish", "select", "drop"))
    for t in SHOTS[1:]:                       # 换分镜
        put(sw, t - .08, .5)
    # 分镜 1：数字落定
    put(drop, 2.6, .4)
    for i in range(6):                        # 珍珠落杯底的轻响
        put(pluck(1400 + 120 * i, .12, 2500), .5 + i * .3, .06)
    # 和上周比的标签弹出
    put(sel, 3.5, .5)
    put(bell(1318.5, 1.2), 3.55, .08)
    # 分镜 2：每根横条长到头，冠军点亮
    a = SHOTS[1]
    for i in range(N):
        put(sel, a + 1.2 + i * .25, .45)
    put(drop, a + 2.6, .35)
    put(bell(1046.5, 1.4), a + 2.62, .12)
    put(sel, a + 3.1, .45)                    # 「上周第一」弹出
    # 分镜 3：柱子一根根升起，最忙那天点亮，周末底色铺开
    a = SHOTS[2]
    for j in range(D):
        put(pluck(523.25 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][j % 8] / 12), .25, 3000), a + .9 + j * .18, .16)
    put(drop, a + 2.4, .35)
    put(bell(1318.5, 1.4), a + 2.42, .12)
    put(sw, a + 3.1, .25)
    # 分镜 4：格子沿对角线弹出，单日最高圈出来
    a = SHOTS[3]
    for k in range(N + D - 1):
        put(pluck(880 * 2 ** ([0, 2, 4, 7, 9][k % 5] / 12 + k // 5), .12, 3500), a + .65 + k * .07, .07)
    put(drop, a + 2.0, .32)
    put(bell(1568, 1.4), a + 2.02, .12)
    # 分镜 5：三张卡片
    a = SHOTS[4]
    for i in range(3):
        put(sel, a + .45 + i * .2, .5)
    put(bell(1046.5, 1.6), a + .9, .08)
