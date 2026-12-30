"""T-041 PDF 课程转视频（NASA 阿波罗 11 号任务报告）：旁白 + CC0 配乐铺底 + 换页、数字落到讲义上的轻音效"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.2):
    src = load(path)
    n_target = int(round(dur * SR))
    if len(src) >= n_target:
        return src[:n_target]
    n_xf = min(int(round(xf * SR)), len(src) // 4)
    out = np.zeros((n_target, 2), dtype=np.float32)
    step = len(src) - n_xf
    pos = 0
    while pos < n_target:
        chunk = src[:min(len(src), n_target - pos)].copy()
        if pos > 0 and n_xf > 0:
            k = min(n_xf, len(chunk))
            ramp = np.linspace(0.0, 1.0, k, dtype=np.float32)[:, None]
            out[pos:pos + k] = out[pos:pos + k] * (1.0 - ramp) + chunk[:k] * ramp
            if len(chunk) > k:
                out[pos + k:pos + len(chunk)] = chunk[k:]
        else:
            out[pos:pos + len(chunk)] = chunk
        pos += step
    return out


def score(m):
    a_dir = HERE / "assets"
    mus = loop_music(a_dir / "music.mp3", m.dur, xf=1.2)
    t = np.arange(len(mus)) / SR
    env = np.interp(t, [0, 0.35, 30.7, 31.2, m.dur - 0.9, m.dur], [0.0, 0.12, 0.12, 0.26, 0.26, 0.0]).astype(np.float32)
    m.put(mus * env[:, None], 0.0, 0.90)
    m.put(fade(load(a_dir / "vo.mp3"), 0.02, 0.12), 0.35, 1.00)
    swish, tick = load(a_dir / "sfx_swish.mp3"), load(a_dir / "sfx_tick.mp3")
    for ts in (2.4, 4.75, 11.1, 20.2, 30.4):                          # 抽页、换页、总结卡
        m.put(swish, ts, 0.20)
    for ts in (6.9, 8.8, 9.6, 9.82, 10.04, 10.26, 10.48, 13.0, 16.4, 19.05, 21.95, 25.9, 28.1, 29.2):   # 数字飞到讲义上落位
        m.put(tick, ts, 0.17)
