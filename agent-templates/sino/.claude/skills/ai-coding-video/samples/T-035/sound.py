"""T-035 真人口播与知识图解：NASA 专家原声 + CC0 Lofi 配乐 + 分屏展开与图解切换微音效"""
from pathlib import Path
from synth import assets, bell, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.22, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.45, 280, 2100), 2.05, 0.14)
    m.put(whoosh(m, 0.45, 320, 2200), 7.45, 0.14)
    for k in range(3):
        m.put(tick(m, 2800), 12.5 + k * 0.25, 0.1)
    m.put(bell(932, 0.7), 12.6, 0.12)
