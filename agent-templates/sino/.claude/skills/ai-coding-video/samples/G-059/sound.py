"""G-059 讲师站进黑板图解：两段口播原声（0 秒 / 8 秒）+ 轻底乐 + 词牌贴上黑板、三张签抽出、连线锁定的轻响"""
from pathlib import Path
from synth import assets, bell, tick, whoosh, woodblock


def score(m):
    assets(m, Path(__file__).parent, music=0.13, duck=0.5, voice=1.0)
    for k in range(7):                                   # 词牌逐张贴上黑板
        m.put(woodblock(620 + k * 35, 0.1), 0.42 + k * 0.09, 0.07, -0.5 + k * 0.12)
    m.put(whoosh(m, 0.6, 260, 1500), 2.65, 0.09)
    for k, t in enumerate((5.62, 6.12, 6.62)):           # 查询 / 键 / 值
        m.put(tick(m, 2000 + k * 300), t, 0.09)
    m.put(whoosh(m, 0.7, 420, 1800), 8.4, 0.09)          # 连线绕过身后，街道落到手边
    m.put(woodblock(520, 0.16), 9.58, 0.16, -0.3)
    m.put(bell(880.0, 0.7), 10.15, 0.09)
    m.put(woodblock(700, 0.12), 11.3, 0.13, 0.4)
    m.put(bell(1046.5, 0.9), 11.55, 0.09)
