"""G-035 数字人口播与知识图解：两段口播原声（0 秒 / 8 秒）+ 轻底乐 + 词块、三组向量、连线和结论落下的提示音。"""
from pathlib import Path
from synth import assets, bell, tick, whoosh, woodblock


def score(m):
    assets(m, Path(__file__).parent, music=0.13, duck=0.5, voice=1.0)
    m.put(whoosh(m, 0.6, 260, 1500), 2.45, 0.09)         # 画面让出右半边
    for k in range(7):                                   # 例句逐词出现
        m.put(tick(m, 1800 + k * 120), 2.9 + k * 0.07, 0.05)
    for k, t in enumerate((5.62, 6.12, 6.62)):           # 查询 / 键 / 值
        m.put(woodblock(520 + k * 90, 0.14), t, 0.13)
    m.put(whoosh(m, 0.8, 420, 1800), 8.35, 0.09)         # 弧线连出去
    m.put(bell(880.0, 0.7), 10.0, 0.09)                  # 锁定街道
    m.put(bell(1046.5, 0.9), 11.15, 0.09)                # 它 = 街道
