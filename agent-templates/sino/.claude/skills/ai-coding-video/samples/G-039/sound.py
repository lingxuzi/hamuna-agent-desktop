"""G-039 沉浸式短剧发布宣传片：《鎏金暗局》——电影级多轨混音

严格采用 CC0 暗黑悬疑配乐（Vampire's Piano）+ CC0 电影转场/重击/滴答音效
+ 青水公开男声预告旁白（vo_open / vo_end）+ 三段 Grok 1.5 1:1 原生口型中文对白（drama_a / b / c），
全程通过精细分段动态包络实现：开场悬念铺垫 → 人物图鉴拉升 → 剧情原声自动让位 → 0.25s Silence Drop 骤停 → 官方主海报震撼落版。
"""
from pathlib import Path
import numpy as np
from synth import SR, fade, filt, load

HERE = Path(__file__).resolve().parent


def score(m):
    a_dir = HERE / "assets"
    dur = m.dur

    # 1. CC0 暗黑哥特悬疑钢琴弦乐主配乐（带电影预告片级动态音量包络 + Silence Drop）
    mus = load(a_dir / "music.mp3", ss=0.0, dur=dur)
    n = len(mus)
    t = np.arange(n) / SR
    env = np.full(n, 0.42, dtype=np.float32)

    def ramp(t0, t1, v0, v1):
        mask = (t >= t0) & (t < t1)
        if np.any(mask):
            env[mask] = v0 + (v1 - v0) * ((t[mask] - t0) / max(1e-6, t1 - t0))

    def hold(t0, t1, v):
        env[(t >= t0) & (t < t1)] = v

    # Act 1 (0.0-4.2s): 悬念起势，避让开场旁白
    ramp(0.0, 0.4, 0.12, 0.28)
    hold(0.4, 5.7, 0.22)
    # Act 2 (5.7-12.6s): 旁白结束，四女主群像登场配乐沉稳暗奢上扬
    ramp(5.7, 6.3, 0.22, 0.44)
    hold(6.3, 12.25, 0.44)
    # Act 3 (12.6-23.8s): 剧情三段原生对白，配乐压低做悬疑底噪让位给 1:1 口型台词
    ramp(12.25, 12.65, 0.44, 0.14)
    hold(12.65, 23.70, 0.14)
    # Act 4 (23.8-24.55s): 高潮闪切瞬间拉升，随后 24.55-24.80s Silence Drop 绝对骤停！
    ramp(23.70, 23.90, 0.14, 0.52)
    hold(23.90, 24.52, 0.52)
    ramp(24.52, 24.58, 0.52, 0.0)
    hold(24.58, 24.80, 0.0)
    # Act 5 (24.8-28.0s): 主海报震撼落版回升，末尾优雅淡出
    ramp(24.80, 24.95, 0.0, 0.42)
    hold(24.95, 27.30, 0.30)
    ramp(27.30, dur, 0.30, 0.0)

    mus_shaped = mus * env[:, None]
    m.put(mus_shaped, 0.0, 0.92)

    # 2. 青水公开男声电影预告旁白（Act 1 跨镜 L-cut + Act 5 震撼落版）
    vo_open = fade(load(a_dir / "vo_open.mp3"), 0.02, 0.08)
    vo_end = fade(load(a_dir / "vo_end.mp3"), 0.02, 0.12)
    m.put(vo_open, 0.35, 0.96)
    m.put(vo_end, 24.85, 0.98)

    # 3. 三段 Grok 1.5 原生音画同生中文对白（严格对齐 scene.js Act 3 起止点 12.6 / 16.4 / 20.1）
    drama_a = fade(load(a_dir / "drama_a.mp3"), 0.04, 0.12)
    drama_b = fade(load(a_dir / "drama_b.mp3"), 0.03, 0.10)
    drama_c = fade(load(a_dir / "drama_c.mp3"), 0.04, 0.12)
    m.put(drama_a, 12.60, 1.02)
    m.put(drama_b, 16.40, 1.02)
    m.put(drama_c, 20.10, 1.02)

    # 4. CC0 电影音效：倒计时滴答、光刃转场扫风、人物/海报重音落地
    sfx_slam = load(a_dir / "sfx_slam.mp3")
    sfx_swish = load(a_dir / "sfx_swish.mp3")
    sfx_tick = load(a_dir / "sfx_tick.mp3")

    # 低通加厚版重击，用于开场与主海报落版震撼 Braam 质感（源自同一份 CC0 slam 录音）
    slam_deep = np.column_stack([
        filt(sfx_slam[:, 0], "low", 420),
        filt(sfx_slam[:, 1], "low", 420),
    ])

    # Act 1 倒计时心跳滴答（每跳一秒轻击）
    for tk in (0.95, 1.90, 2.85, 3.80):
        m.put(sfx_tick, tk, 0.24)
    m.put(slam_deep, 0.02, 0.72)

    # Act 2 人物登场与沈清晏白转黑变身光刃音效
    m.put(sfx_swish, 4.10, 0.55)
    m.put(sfx_swish, 5.15, 0.62)   # 沈清晏白西装→黑礼服变身瞬间
    m.put(sfx_slam,  6.90, 0.45)   # 林微澜切入
    m.put(sfx_swish, 8.75, 0.50)   # 陆昭切入
    m.put(sfx_slam, 10.65, 0.55)   # 苏绯红裙破格切入

    # Act 4 四连闪切递增扫风 + Act 5 终极主海报重锤落地
    m.put(sfx_swish, 23.78, 0.36)
    m.put(sfx_tick,  24.02, 0.36)
    m.put(sfx_swish, 24.22, 0.48)
    m.put(sfx_slam,  24.44, 0.46)
    m.put(slam_deep, 24.80, 0.94)
    m.put(sfx_slam,  24.80, 0.54)
