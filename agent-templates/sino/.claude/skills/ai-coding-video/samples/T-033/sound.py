"""T-033 实物使用与对比测评：旁白 + CC0 配乐，另加两台设备滑入、微距图合上、四行参数落位的提示音。"""
from pathlib import Path
from synth import assets, impact, thud, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.5, 220, 1500), 0.0, 0.12)
    m.put(impact(m), 0.55, 0.16)                         # VS
    m.put(whoosh(m, 0.5, 280, 1900), 3.2, 0.13)          # 微距图合上
    m.put(thud(m, 0.4), 3.85, 0.22)
    m.put(whoosh(m, 0.5, 1900, 280), 6.45, 0.12)
    for ts in (6.85, 7.9, 9.25, 10.2):                   # 四行参数
        m.put(tick(m, 1700), ts + 0.1, 0.13)
    m.put(whoosh(m, 0.5, 300, 1500), 11.3, 0.11)
    m.put(impact(m), 11.6, 0.10)
