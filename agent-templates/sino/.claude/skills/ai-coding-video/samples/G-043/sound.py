"""G-043 职场观点多景别情境讲解：WS/MS/CU 三段 1:1 音画同生原声 + CC0 纪录片质感钢琴铺底 + 景别/单双屏切换微音效"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.4):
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
    dur = m.dur

    # 1. CC0 沉稳温润钢琴底乐（讲话期柔和贴底，金句落幕自然抬升淡出）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.6)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.16, dtype=np.float32)
    env[t < 0.4] = np.linspace(0.0, 0.24, np.sum(t < 0.4), dtype=np.float32)
    mid_dip = (t >= 0.4) & (t < 18.2)
    env[mid_dip] = 0.14
    rise = (t >= 18.2) & (t < 19.1)
    if np.any(rise):
        env[rise] = np.linspace(0.14, 0.32, np.sum(rise), dtype=np.float32)
    out_m = t >= 19.1
    if np.any(out_m):
        env[out_m] = np.linspace(0.32, 0.0, np.sum(out_m), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.88)

    # 2. 三景别 1:1 原生中文口型原声（WS 0.00s / MS 5.55s / CU 13.40s）
    ws = fade(load(a_dir / "person_ws.mp3", ss=0.00, dur=5.55), 0.03, 0.10)
    ms = fade(load(a_dir / "person_ms.mp3", ss=0.00, dur=7.85), 0.03, 0.10)
    cu = fade(load(a_dir / "person_cu.mp3", ss=0.15, dur=5.85), 0.03, 0.22)
    m.put(ws, 0.00, 1.00)
    m.put(ms, 5.55, 1.00)
    m.put(cu, 13.40, 1.00)

    # 3. 单双屏平滑切换轻柔气感扫风（CC0）
    swish = load(a_dir / "sfx_swish.mp3")
    for ts in (5.50, 9.95, 13.35):
        m.put(swish, ts, 0.22)
