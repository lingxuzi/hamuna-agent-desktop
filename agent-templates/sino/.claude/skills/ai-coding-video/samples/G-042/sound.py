"""G-042 生活知识口播与 B-roll 混剪：两段无缝衔接 1:1 原生口播（0s/10s）+ CC0 轻快咖啡馆 Lofi 配乐 + 主辅切镜微音效"""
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

    # 1. CC0 温暖咖啡馆 Lofi 配乐（全程柔润托底，结尾自然轻扬淡出）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.5)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.14, dtype=np.float32)
    env[t < 0.3] = np.linspace(0.0, 0.14, np.sum(t < 0.3), dtype=np.float32)
    tail = (t >= 18.8) & (t < 19.4)
    if np.any(tail):
        env[tail] = np.linspace(0.14, 0.28, np.sum(tail), dtype=np.float32)
    fade_out = t >= 19.4
    if np.any(fade_out):
        env[fade_out] = np.linspace(0.28, 0.0, np.sum(fade_out), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.85)

    # 2. 两段末帧无缝衔接的 1:1 音画同生口播原声（0.0s & 10.0s）
    p1 = fade(load(a_dir / "aroll_p1.mp3", ss=0.0, dur=10.0), 0.02, 0.08)
    p2 = fade(load(a_dir / "aroll_p2.mp3", ss=0.0, dur=10.0), 0.04, 0.18)
    m.put(p1, 0.00, 1.00)
    m.put(p2, 10.00, 1.00)

    # 3. CC0 主辅切换与知识卡片弹出轻音效
    tick = load(a_dir / "sfx_tick.mp3")
    swish = load(a_dir / "sfx_swish.mp3")
    for ts in (4.12, 8.02, 12.42, 15.96):
        m.put(swish, ts, 0.22)
    for tk in (4.35, 8.30, 12.70, 16.50, 17.00, 17.50):
        m.put(tick, tk, 0.14)
