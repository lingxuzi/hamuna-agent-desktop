"""T-032 多图表数据更新复验：青水新闻女声旁白 + CC0 配乐 + 抽屉滑出扫频、修订刻度音与核验钟声"""
from pathlib import Path
from synth import assets, bell, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.4, 300, 2000), 4.15, 0.14)
    for k in range(6):
        m.put(tick(m, 2900), 7.3 + k * 0.42, 0.12)
    m.put(whoosh(m, 0.4, 2000, 350), 11.4, 0.12)
    m.put(bell(932, 0.8), 12.1, 0.15)
