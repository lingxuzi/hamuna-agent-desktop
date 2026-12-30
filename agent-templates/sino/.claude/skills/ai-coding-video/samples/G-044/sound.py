"""G-044 企业综合宣传片（环球青藤 hqwx.com）：行政浑厚旁白 + CC0 弦乐商业大片配乐 + TVC 转场扫风与标版落点"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.6):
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

    # 1. CC0 电影弦乐底乐（开篇 0-0.8s 宏大起势，旁白期让位，16.5s 口号至落版恢弘抬升淡出）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.8)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.24, dtype=np.float32)
    env[t < 0.75] = np.linspace(0.05, 0.42, np.sum(t < 0.75), dtype=np.float32)
    mid = (t >= 0.75) & (t < 15.8)
    env[mid] = 0.22
    swell = (t >= 15.8) & (t < 19.6)
    if np.any(swell):
        env[swell] = np.linspace(0.22, 0.56, np.sum(swell), dtype=np.float32)
    out_m = t >= 19.6
    if np.any(out_m):
        env[out_m] = np.linspace(0.56, 0.0, np.sum(out_m), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.90)

    # 2. 品牌宣传片高清行政旁白（t=0.80s 起，17.64s，终于 18.44s）
    vo = fade(load(a_dir / "vo.mp3"), 0.02, 0.14)
    m.put(vo, 0.80, 1.00)

    # 3. TVC 转场气感扫风 & 品牌口号/落版低频定音（CC0）
    swish = load(a_dir / "sfx_swish.mp3")
    slam = load(a_dir / "sfx_slam.mp3")
    for ts in (2.35, 5.80, 9.40, 13.95, 16.00):
        m.put(swish, ts, 0.28)
    for ts in (16.05, 18.25):
        m.put(slam, ts, 0.34)
