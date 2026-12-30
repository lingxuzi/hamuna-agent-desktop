"""G-045 活动现场回顾（峰会/展览 Aftermovie）：133.78 BPM 动感电子卡点配乐 + 素材锁定/重拍切镜/数据弹入音效"""
from pathlib import Path
import numpy as np
from synth import SR, load

HERE = Path(__file__).resolve().parent


def loop_music(path, dur, xf=1.0):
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

    # 1. 高能 133.78 BPM 电子配乐（与 highlights.json 节拍检测使用同一 1.0s crossfade 循环）
    mus = loop_music(a_dir / "music.mp3", dur, xf=1.0)
    t = np.arange(len(mus)) / SR
    env = np.full(len(mus), 0.78, dtype=np.float32)
    env[t < 0.22] = np.linspace(0.15, 0.76, np.sum(t < 0.22), dtype=np.float32)
    # Act 1 筛选段稍收敛留空间给锁定音效，Beat 8 (3.809s) 起全能爆发
    act1 = (t >= 0.22) & (t < 3.65)
    env[act1] = 0.64
    build = (t >= 3.65) & (t < 3.81)
    if np.any(build):
        env[build] = np.linspace(0.64, 0.88, np.sum(build), dtype=np.float32)
    main = (t >= 3.81) & (t < 20.6)
    env[main] = 0.86
    out_m = t >= 20.6
    if np.any(out_m):
        env[out_m] = np.linspace(0.86, 0.0, np.sum(out_m), dtype=np.float32)
    m.put(mus * env[:, None], 0.0, 0.92)

    # 2. Act 1 素材扫描锁定滴答（对齐 Beat 1..6）
    tick = load(a_dir / "sfx_tick.mp3")
    for ts in (0.669, 1.118, 1.566, 2.015, 2.463, 2.912):
        m.put(tick, ts, 0.22)

    # 3. 大节点卡点扫风与重拍定音（严格踩在真实拍点上）
    swish = load(a_dir / "sfx_swish.mp3")
    slam = load(a_dir / "sfx_slam.mp3")
    for ts in (3.76, 5.56, 7.35, 9.14, 10.94, 12.73, 13.63, 14.52, 15.42, 17.21):
        m.put(swish, ts, 0.28)
    for ts in (3.809, 12.778, 15.469, 17.263):
        m.put(slam, ts, 0.42)
    # 数据卡一拍一弹轻滴答
    for ts in (17.712, 18.160, 18.609, 19.057):
        m.put(tick, ts, 0.24)
