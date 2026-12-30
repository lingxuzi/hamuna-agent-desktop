"""T-049 立体纸楼年报：高管旁白 + CC0 配乐 + 纸楼升起的纸声、窗灯点亮、三季度塌角的闷响与碎块、朱红砖归位"""
from pathlib import Path
from synth import assets, bell, thud, tick, whoosh, woodblock


def score(m):
    assets(m, Path(__file__).parent, music=0.21, duck=0.42, voice=0.95)
    for i in range(4):                                   # 四栋楼依次立起
        m.put(whoosh(m, 0.5, 240 + i * 60, 1300 + i * 200), 0.85 + i * 0.42, 0.1, -0.5 + i * 0.33)
        m.put(woodblock(420 + i * 60, 0.14), 1.6 + i * 0.42, 0.13, -0.5 + i * 0.33)
    for k in range(14):                                  # 窗灯
        m.put(tick(m, 2600 + (k % 4) * 260), 4.25 + k * 0.1, 0.035, -0.6 + (k * 0.37) % 1.2)
    m.put(thud(m, 0.6), 7.35, 0.42)                      # 塌角
    for k in range(9):
        m.put(woodblock(300 + (k * 83) % 260, 0.09), 7.42 + k * 0.07, 0.11, 0.1 + (k * 0.29) % 0.5)
    for k in range(8):                                   # 砖块归位
        m.put(woodblock(560 + k * 40, 0.09), 11.55 + k * 0.17, 0.09, 0.2)
    m.put(bell(784, 0.9), 13.1, 0.1)
