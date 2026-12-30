"""T-063 生鲜店的周一晚上：旁白 + CC0 慢节奏配乐；卷帘门、写字、键盘、丢菜、扫码、贴牌、翻牌、电话、关灯都在动作发生的那一刻出声"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    here = Path(__file__).parent
    a = assets(m, here, music=.36, duck=.5, voice=1.0)
    v = a["items"][0]
    L = [l["t0"] + v["at"] for l in v["lines"]]
    f = {i["file"].split("/")[-1][:6]: load(here / i["file"]) for i in a["items"] if i.get("use") == "cue"}
    put = lambda k, t, g=.3, p=0: m.put(f[k], t, g, p)
    # A 翻牌、卷帘门、招牌灭
    put("sfx-28", .8, .35, .4)
    for i in range(14):
        m.put(filt(m.noise(.07), "band", (700, 2600)) * np.linspace(1, 0, int(.07 * SR)), .38 + i * .095, .16, .4)
    m.put(thud(m, .4), 1.74, .4, .4)
    put("sfx-62", 1.95, .35)
    # B 写字、走钟；C 键盘、纸
    b, c, d = L[1] - .1, L[2] - .25, L[3] - .1
    for i in range(9):
        put("sfx-45", b + i * (c - b) / 9, .22, .1 if i % 2 else -.1)
    for i in range(4):
        m.put(filt(m.noise(.12), "band", (2500, 6000)) * np.hanning(int(.12 * SR)), b + .25 + i * .55, .07, -.3)
    for i in range(int((d - c) / .09)):
        m.put(tick(m, 1500 + 500 * (i * 7 % 5)), c + i * .09, .13, .1)
    for i in range(3):
        put("sfx-44", c + .05 + i / 3, .2)
    m.put(whoosh(m, 1.6, 900, 250), d + .1, .16)
    # E 天亮、丢进桶里
    for i, x in enumerate((.55, 1.05, 1.55)):
        put("sfx-23", L[5] + x, .28)
        m.put(thud(m, .3), L[5] + x + .5, .5, .4)
    # F 丢掉夹板，60 格亮起
    e = L[6] - .1
    put("sfx-23", e + .62, .35, -.3)
    put("sfx-24", e + 1.3, .3)
    for i in range(12):
        m.put(pluck(hz([72, 74, 76, 79, 81][i % 5] + 12 * (i // 5 % 2)), .3), L[7] + i * .075, .1, (i % 5 - 2) * .25)
    # G 扫码
    g = L[8] - .1
    for i in range(4):
        m.put(beep(1760, .09), g + .35 + i * .62, .16, -.4 + i * .2)
    # H 手机提醒、贴牌、拿货；I 车铃
    h = L[9] - .1
    m.put(bell(hz(88), .7), h + .22, .12); m.put(bell(hz(93), .8), h + .36, .12)
    put("sfx-28", L[10] + .1, .5); m.put(woodblock(500, .15), L[10] + .1, .2)
    put("sfx-21", L[10] + 1.1, .16, -.3); put("sfx-21", L[10] + 1.3, .12, -.2)
    # J 三张牌翻过来
    for i, x in enumerate((L[11] + 2.75, L[11] + 3.55, L[12] + 1.9)):
        put("sfx-58", x, .4, (i - 1) * .4)
        m.put(woodblock(620 + i * 60, .16), x + .36, .2, (i - 1) * .4)
        m.put(bell(hz(76 + i * 3), .9), x + .4, .08, (i - 1) * .4)
    # K 电话铃 → 安静、关台灯
    x = L[14] - .2
    while x < L[15] - .6:
        for k in range(6):
            m.put(bell(1250 if k % 2 else 1480, .12, 2.1, 1.2), x + k * .055, .07, .3)
        x += .9
    put("sfx-62", L[15] + .78, .4, .4)
    # L 十二家店依次关灯，产品名出现
    z = L[16] - .1
    for i in range(12):
        put("sfx-62", z + .15 + i * .125, .13, (i % 5 - 2) * .3)
    m.put(bell(hz(76), 1.6), z + 1.4, .1); m.put(bell(hz(83), 1.6), z + 1.55, .08)
    # 只压冒头的峰值，让旁白整体到 −14 LUFS 左右
    x = m.buf / np.abs(m.buf).max()
    k = np.abs(x)
    m.buf[:] = np.where(k > .5, np.sign(x) * (.5 + .27 * np.tanh((k - .5) / .27)), x)
