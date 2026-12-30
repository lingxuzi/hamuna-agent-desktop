"""G-034 原创二维动漫连续叙事：少女公开音色独白 + CC0 轻快配乐 + 切镜风声与夕阳风铃"""
from pathlib import Path
from synth import assets, bell, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.24, duck=0.45, voice=0.95)
    m.put(whoosh(m, 0.38, 320, 1800), 2.75, 0.14)
    m.put(whoosh(m, 0.42, 420, 2400), 4.95, 0.16)
    m.put(bell(1318.5, 0.9), 8.95, 0.12)
    m.put(bell(1568.0, 1.1), 9.35, 0.10)
    m.put(bell(1046.5, 1.2), 12.6, 0.09)
