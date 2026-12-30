"""G-038 同脚本三画风独立对照演绎：旁白 + CC0 底乐；每次雨滴放大换场是一声水滴加气流，四座花园注水依次上行"""
from pathlib import Path
from synth import assets, bell, whoosh

def drop(m, f, at, g):
    """水滴：短促上滑的一声，叠一点高音尾巴"""
    m.put(bell(f, 0.22), at, g)
    m.put(bell(f * 1.5, 0.3), at + 0.045, g * 0.6)

def score(m):
    assets(m, Path(__file__).parent, music=0.22, duck=0.46, voice=0.95)
    drop(m, 700, 0.95, 0.10)                              # 砸在人行道上
    for at in (2.40, 6.05):                               # 两次钻进雨滴
        m.put(whoosh(m, 0.6, 240, 1700), at, 0.15)
        drop(m, 560, at + 0.62, 0.09)
    for i in range(4):                                    # 四座花园
        drop(m, (523, 587, 659, 784)[i], 8.45 + i * 0.1, 0.06)
    m.put(whoosh(m, 0.5, 300, 1500), 11.75, 0.12)
    for i, at in enumerate((12.90, 13.32, 13.74)):        # 穿过三格
        drop(m, (587, 698, 880)[i], at, 0.09)
