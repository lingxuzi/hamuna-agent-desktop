"""G-058 剖开机器钻进微观：旁白 + CC0 配乐，另加几下跟着镜头走的提示音（每钻进一层一声扫频，分子段几下水滴）"""
from pathlib import Path
from synth import assets, bell, impact, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.8, 200, 1100), 1.7, 0.13)     # 从台面下到机壳里
    m.put(whoosh(m, 0.6, 260, 2200), 4.6, 0.16)     # 钻进膜卷
    m.put(impact(m), 5.05, 0.12)
    m.put(whoosh(m, 0.6, 320, 2800), 7.2, 0.16)     # 钻进聚酰胺层
    m.put(impact(m), 7.65, 0.12)
    for k, f in enumerate((1175, 1319, 1568)):      # 水分子落到膜下
        m.put(bell(f, 0.35), 9.6 + k * 0.45, 0.06)
    m.put(whoosh(m, 0.6, 2400, 300), 12.7, 0.13)    # 退回来
