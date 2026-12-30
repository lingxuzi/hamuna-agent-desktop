"""G-033 双人写实剧情短剧：三段音画同生视频自带原声对白 1:1 严格对齐（0s/5s/10s）+ 轻柔悬疑底乐 + 微弱雨夜底噪与转场音效"""
from pathlib import Path
import numpy as np
from synth import assets, bell, fade, filt, impact, whoosh


def score(m):
    # 直接使用三段视频生成的原声（assets.json 中 kind="原声"），压低底乐让原声对白与口型清晰突出
    assets(m, Path(__file__).parent, music=0.14, duck=0.55, voice=1.0)
    # 场次一（0-10.0s）极轻雨夜窗外环境底噪
    rain = filt(m.noise(10.0), "band", [700, 3200])
    rain *= 0.7 + 0.3 * np.sin(np.linspace(0, 14, len(rain)))
    m.put(fade(rain, 0.3, 0.6), 0.0, 0.025)
    # 场次一 -> 场次二清晨转场（10.0s）
    m.put(whoosh(m, 0.45, 220, 1100), 9.75, 0.10)
    m.put(bell(659.25, 0.9), 10.05, 0.08)
    # 尾声悬念低音提示
    m.put(impact(m), 12.6, 0.14)
