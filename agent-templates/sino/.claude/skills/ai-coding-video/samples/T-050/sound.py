"""T-050 三维实物动作对比：旁白 + CC0 配乐，另加几下跟着动作走的提示音（掀屏、平板落桌、窗口弹出、上秤）"""
from pathlib import Path
from synth import assets, impact, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.5, 260, 1700), 1.45, 0.12)          # 照片切进影棚
    m.put(impact(m), 3.5, 0.10)
    m.put(tick(m, 900), 5.5, 0.22)                         # 第二台平板落到第一台上
    for k in range(3):
        m.put(tick(m, 1900 + k * 260), 7.1 + k * 0.2, 0.12)  # 三个窗口
    m.put(impact(m), 9.4, 0.16)                            # 上秤
    m.put(whoosh(m, 0.4, 300, 1500), 11.25, 0.10)
