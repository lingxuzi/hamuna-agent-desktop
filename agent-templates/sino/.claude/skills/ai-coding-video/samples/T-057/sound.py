"""T-057 环球青藤品牌宣传片：旁白 + CC0 配乐（说话时压低），纸张、打字、点击、涂卡、落版都用音乐库里的音效对着动作放"""
from pathlib import Path
from synth import assets, load, whoosh, impact, thud, riser

HERE = Path(__file__).parent
SHEETS = [.0, .78, 1.48, 2.16]


def score(m):
    assets(m, HERE, music=.5, duck=.38)
    S = {n: load(HERE / f"assets/sfx-{n}.mp3") for n in "swish-a swish-b select drop bell paper flip tick switch".split()}
    p = lambda n, t, g, pan=0: m.put(S[n], t, g, pan)
    for i, t in enumerate(SHEETS):
        p("paper", max(0, t - .02) if not i else t + .12, .34, -.5 + i * .33); m.put(thud(m, .25), t + .18, .12)
    for i in range(20):
        p("paper", 2.75 + 1.45 * (i / 19) ** .85 + .14, .13, -.5 + (i % 4) * .33)
    m.put(whoosh(m, .6, 300, 2600), 4.3, .12); p("drop", 4.82, .3)
    for i in range(16):
        p("tick", 5.78 + i * .075, .16)
    for t in (5.72, 7.12, 8.06):
        p("select", t, .34)
    p("switch", 8.95, .34)
    for i in range(4):
        p("swish-b", 9.05 + i * .09, .22, -.3 + i * .2)
    p("flip", 10.05, .24)
    for i, t in enumerate((10.45, 11.28, 12.25, 13.02)):
        p("drop", t, .24, -.5 + i * .33)
    for i in range(4):
        p("select", 13.75 + i * .18, .2, -.4 + i * .27)
    m.put(whoosh(m, .5, 200, 1800), 15.05, .14); m.put(impact(m), 15.42, .12); p("flip", 16.45, .26)
    for t in (16.88, 17.9, 18.93, 20.0):
        for k in range(5):
            m.put(whoosh(m, .09, 1800, 3600), t + k * .1, .045)
        p("tick", t + .5, .2)
    for i in range(4):
        p("select", 21.0 + i * .06, .22)
    m.put(whoosh(m, .45, 400, 2200), 21.6, .12); p("drop", 22.1, .26)
    for i in range(11):
        p("tick", 22.95 + i * .12, .16)
    for i in range(18):
        p("tick", 24.95 + i * .07, .1, -.6 + i * .07)
    p("bell", 26.22, .14); m.put(whoosh(m, .7, 300, 3000), 26.6, .13); p("bell", 27.4, .3); p("select", 28.75, .22)
