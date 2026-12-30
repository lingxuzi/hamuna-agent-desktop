"""G-032 MG 科学原理动画：旁白 + CC0 配乐，另加活塞下压、放大镜推近和水分子过膜的提示音。"""
from pathlib import Path
from synth import assets, bell, impact, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 1.2, 180, 700), 2.0, 0.14)      # 活塞下压
    m.put(impact(m), 3.25, 0.12)
    m.put(whoosh(m, 0.8, 260, 2400), 4.75, 0.15)    # 放大镜推到膜上
    m.put(tick(m, 900), 8.1, 0.16)                  # 划掉筛网
    for k, f in enumerate((1175, 1319, 1568)):      # 水分子过膜
        m.put(bell(f, 0.35), 9.5 + k * 0.45, 0.05)
    m.put(impact(m), 11.25, 0.10)                   # 盐被挡下
    m.put(whoosh(m, 0.7, 2200, 300), 12.8, 0.13)    # 退回整箱
