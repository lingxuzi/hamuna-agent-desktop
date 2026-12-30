"""G-055 河岸咖啡节预热：Bossa Nova 配乐按小节接长到片尾，切镜扫风、字卡落下、串灯点亮各配一个音效；无旁白。"""
from pathlib import Path
import numpy as np
from synth import SR, bell, fade, filt, load, pluck, hz

HERE = Path(__file__).resolve().parent
B = 0.6983                     # 一拍
FIRST = 0.258                  # 原曲第一拍
BAR = 4 * B
CUTS = [0, 8 * B, 15 * B, 21 * B, 28 * B, 33.5 * B]


def music(dur):
    """从第一拍起取 5 小节，再从第 1 小节接上，接缝 80 毫秒交叉淡化，落在小节线上"""
    src = load(HERE / "assets/music.mp3")
    a, n5 = int(FIRST * SR), int(5 * BAR * SR)
    seg = src[a:a + n5]
    out = np.zeros((int(dur * SR) + SR, 2), np.float32)
    xf = int(0.08 * SR)
    pos = 0
    while pos < len(out):
        c = seg[:len(out) - pos].copy()
        if pos:
            r = np.linspace(0, 1, min(xf, len(c)), dtype=np.float32)[:, None]
            out[pos:pos + len(r)] = out[pos:pos + len(r)] * (1 - r) + c[:len(r)] * r
            out[pos + len(r):pos + len(c)] = c[len(r):]
        else:
            out[:len(c)] = c
        pos += len(seg) - xf
    return fade(out[:int(dur * SR)], 0.25, 1.4)


def score(m):
    K = 2.0                                            # 整体推高，交给混音台的软限幅压住瞬态，成片约 −14 LUFS
    put = m.put
    m.put = lambda x, t, g=1.0, pan=0.0: put(x, t, g * K, pan)
    m.put(music(m.dur), 0.0, 0.62)

    swish = load(HERE / "assets/sfx_swish.mp3")
    drop = load(HERE / "assets/sfx_drop.mp3")
    sel = load(HERE / "assets/sfx_select.mp3")

    # 片名浮现：一声柔和的钟
    m.put(bell(hz(84), 2.2, ratio=2.0, index=1.0), 0.15, 0.10, -0.1)
    m.put(bell(hz(91), 2.0, ratio=2.0, index=1.0), 0.45, 0.07, 0.1)
    # 日期、地点浮现
    m.put(sel, 0.45, 0.35)
    m.put(sel, 0.85, 0.30, 0.1)

    # 切镜：轻扫风
    for c in CUTS[1:5]:
        m.put(swish, c - 0.18, 0.32, 0.0)

    t2 = CUTS[1]
    # 注水：细细的水流声
    n = m.noise(3.4)
    water = filt(n, "band", [1800, 5200]) * (0.6 + 0.4 * np.sin(np.arange(len(n)) / SR * 23))
    m.put(fade(water.astype(np.float32), 0.6, 0.8), t2 + 0.1, 0.05, 0.2)
    m.put(drop, t2 + 0.25, 0.35)                       # 字卡浮起
    m.put(pluck(hz(76), 0.4, 3000), t2 + 1.55, 0.10)   # 计数到 40
    m.put(drop, t2 + 2.15, 0.45, 0.1)                  # 「手冲比赛」弹出

    t3 = CUTS[2]
    m.put(drop, t3 + 0.25, 0.40)                       # 吊牌落下
    m.put(sel, t3 + 1.35, 0.30)                        # 副题

    t4 = CUTS[3]
    for i, nt in enumerate([79, 83, 86, 91]):          # 串灯依次点亮
        m.put(bell(hz(nt), 1.6, ratio=3.0, index=0.8), t4 + 0.3 + i * 0.3, 0.05, -0.4 + i * 0.27)

    t5 = CUTS[4]
    for i in range(4):                                 # 信息行逐条滑入
        m.put(sel, t5 + 0.38 + i * B, 0.32, -0.2 + i * 0.13)
    m.put(bell(hz(84), 2.0, ratio=2.0, index=1.0), t5 + 0.38 + 3 * B + 0.3, 0.07)
