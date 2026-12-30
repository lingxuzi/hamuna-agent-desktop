"""T-036 个性化年度报告批量生成：旁白在停顿处剪接，CC0 轻快配乐垫底；海报一张张翻出来是一串轻点，扎进去和横甩各一声风，书本落架、徽章盖章有实感。"""
from pathlib import Path
from synth import assets, bell, tick, thud, whoosh, woodblock, load, fade


def score(m):
    here = Path(__file__).parent
    a = assets(m, here, music=0.15)
    vo = next(it for it in a["items"] if it["kind"] == "旁白")
    for ss, length, at in vo["cuts"]:                       # 每项：源起点、长度、成片起点（秒）
        m.put(fade(load(here / vo["file"], ss, length), .01, .03), at, .96)
    for k in range(6):
        m.put(tick(m, 2000), .02 + k * .07, .07)
    for k in range(20):                                     # 墙上的海报依次弹出
        m.put(woodblock(700 + (k * 173) % 700, .04), 1.35 + k * .05, .05, -.6 + (k * 7 % 12) / 10)
    for t in (2.62, 5.74, 8.66):
        m.put(whoosh(m, .5, 300, 2600), t, .16)
    for k in range(24):                                     # 48 本书落上书架
        m.put(woodblock(300 + (k * 91) % 160, .05), 3.6 + k * .034, .06, .4)
    for k in range(12):
        m.put(bell(520 + k * 60, .12), 6.2 + k * .04, .025, .4)
    for t in (4.94, 7.98):                                  # 盖章
        m.put(thud(m, .3), t, .32)
        m.put(bell(1046.5, .7), t + .04, .09)
