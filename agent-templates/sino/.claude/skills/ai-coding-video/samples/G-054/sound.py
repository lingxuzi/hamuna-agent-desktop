"""G-054 记账 App 新功能演示：合成旁白（公开音色）+ 音乐库 CC0 轻快配乐（循环接长、说话时让位）+ 每个点按、拍照、识别、落定的音效"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load, beep, pluck, tick, hz

HERE = Path(__file__).resolve().parent
A = HERE / "assets"

KEYS = [0.35, 0.6, 0.85, 1.08, 1.38, 1.65, 1.85, 2.02, 2.18, 2.34]
ITEMS = [9.0, 9.55, 10.1, 10.65]


def loop_music(path, dur, xf=1.5):
    src = load(path)
    n = int(round(dur * SR))
    k = min(int(round(xf * SR)), len(src) // 4)
    out = np.zeros((n + len(src), 2), dtype=np.float32)
    pos = 0
    while pos < n:
        c = src.copy()
        if pos:
            r = np.linspace(0, 1, k, dtype=np.float32)[:, None]
            c[:k] *= r
            out[pos:pos + k] *= (1 - r)
            out[pos + k:pos + len(c)] = 0
        out[pos:pos + len(c)] += c
        pos += len(src) - k
    return out[:n]


def score(m):
    dur = m.dur
    vo = fade(load(A / "vo.mp3"), 0.01, 0.08)
    vo_at = 0.3
    vo_end = vo_at + len(vo) / SR

    # 配乐：开头一下亮出来，旁白期间压低，说完抬起、片尾淡出
    mus = loop_music(A / "music.mp3", dur)
    t = np.arange(len(mus)) / SR
    env = np.interp(t, [0, 0.25, vo_at + .1, vo_at + .5, vo_end - .1, vo_end + .5, dur - 1.6, dur],
                    [0.0, 0.55, 0.55, 0.26, 0.26, 0.5, 0.5, 0.0])
    m.put(mus * env[:, None].astype(np.float32), 0.0, 0.9)

    m.put(vo, vo_at, 1.0)

    tap = load(A / "sfx_tap.mp3")
    swish = load(A / "sfx_swish.mp3")
    drop = load(A / "sfx_drop.mp3")

    for k in KEYS:                                  # 手动输入的按键
        m.put(tap, k, 0.22, -0.1)
    m.put(beep(1320, 0.08), 1.38, 0.10)             # 保存一笔
    m.put(swish, 2.45, 0.35)                        # 换到首页
    m.put(pluck(hz(84), 0.3), 4.4, 0.12)            # 提示气泡
    m.put(tap, 6.75, 0.45)                          # 点相机按钮
    m.put(swish, 6.85, 0.30)                        # 打开相机
    m.put(beep(1760, 0.06), 8.0, 0.10)              # 对准小票
    shutter = tick(m, 4200) * 1.0                   # 快门
    m.put(shutter, 8.15, 0.5)
    m.put(fade(m.noise(0.07) * 0.6, 0.002, 0.05), 8.17, 0.25)
    m.put(swish, 8.45, 0.28)                        # 识别结果上滑
    for i, ti in enumerate(ITEMS):                  # 认出每一样：一音比一音高
        m.put(pluck(hz(76 + i * 3), 0.28, 5000), ti, 0.22, -0.2 + 0.13 * i)
    m.put(beep(1568, 0.1), 11.0, 0.10)              # 合计
    m.put(swish, 11.35, 0.32)                       # 分类
    m.put(drop, 11.85, 0.35)
    m.put(tap, 13.25, 0.5)                          # 点「记下来」
    m.put(beep(1046, 0.08), 13.35, 0.10)
    m.put(beep(1568, 0.12), 13.45, 0.10)
    m.put(swish, 13.75, 0.30)                       # 回首页
    for k in range(10):                             # 数字滚动
        tk = 14.3 + 1.1 * (1 - (1 - k / 10) ** 2)
        m.put(tick(m, 2600), tk, 0.10)
    m.put(drop, 15.4, 0.45)                         # 本月支出落定
    m.put(swish, 15.9, 0.30)                        # 收尾
    for i, tc in enumerate((18.3, 18.8, 19.3)):
        m.put(pluck(hz(79 + i * 4), 0.3, 4500), tc, 0.16)
