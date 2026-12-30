"""T-029 企业经营汇报：旁白 + CC0 配乐，另加镜头飞过每面屏的风声、数字落定和毛利转红的低音。"""
from pathlib import Path
from synth import assets, impact, thud, tick, whoosh


def score(m):
    assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    for ts, g in ((1.6, .16), (3.85, .15), (5.9, .15), (10.35, .15), (13.4, .17)):   # 镜头推向下一面屏
        m.put(whoosh(m, 0.65, 240, 1700), ts, g)
    m.put(impact(m), 2.75, 0.14)                          # 全年营收落定
    m.put(tick(m, 1900), 5.35, 0.14)                      # 留存 96.4%
    m.put(thud(m, 0.6), 7.92, 0.34)                       # 毛利跌到 29.4%
    m.put(tick(m, 1500), 10.7, 0.12)
    m.put(tick(m, 1500), 11.6, 0.12)
    m.put(impact(m), 13.25, 0.10)                         # 进度走满
