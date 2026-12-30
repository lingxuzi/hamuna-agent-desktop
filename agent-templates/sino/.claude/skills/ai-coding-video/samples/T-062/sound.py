"""T-062 错题讲解：旁白为主，lofi 配乐压低垫底；揭纸、纸条落下、切开、数块、写字各有对应的轻音效，时刻取自旁白的 cues。"""
import json
from pathlib import Path

from synth import fade, load

H = Path(__file__).resolve().parent
A = H / "assets"


def score(m):
    full = m.master
    m.master = lambda: full(level=.89 * 10 ** (-1.9 / 20))        # 母带整体降 1.9 dB，成片落在 −14 LUFS
    vo = next(i for i in json.loads((H / "assets.json").read_text(encoding="utf-8"))["items"] if i["file"] == "assets/vo.mp3")
    q = vo["cues"]
    s = {k: load(A / f"{k}.mp3") for k in ("paper", "swish", "drop", "tick", "snip", "ding")}
    m.put(load(A / "vo.mp3"), 0, 1.0)
    # 五分之二「不到半条」和「怎么反而少了」之后的停顿里，配乐也不抬起来，留给孩子想
    m.put(fade(load(A / "bgm.mp3", .4, m.dur), .3, 1.4), 0, .19)

    def p(k, t, g, pan=0):
        m.put(s[k], t, g, pan)

    p("swish", .25, .16, -.2)                                    # 圈题
    p("paper", 1.35, .5)                                         # 揭下算式、铺纸
    p("drop", q["half"] + .25, .3, -.3)
    p("tick", q["isHalf"] + .3, .4)
    p("drop", q["third"] + .22, .3, .2)
    p("swish", q["more"], .14, .3)
    p("swish", q["two5"] + .35, .16, -.3)
    p("tick", q["below"] + .6, .4)
    p("drop", q["notHalf"] + .05, .2, -.1)
    p("drop", q["added"], .2, .2)
    p("swish", q["less"], .16, .3)
    p("paper", q["top"] - .75, .3)
    p("swish", q["top"], .14); p("swish", q["bottom"], .14)
    p("paper", q["diff"] - .8, .3)
    p("drop", q["diff"] - .3, .28, -.2)
    for i in range(5):
        p("snip", q["cut"] + .12 + i * .4, .22, -.4 + i * .2)
    for i in range(3):
        p("tick", q["three"] + i * .26, .5, -.4 + i * .2)
    for i in range(2):
        p("tick", q["two"] + i * .26, .5, -.4 + i * .2)
        p("drop", q["five"] + .5 + i * .3, .3, .1 + i * .2)
    p("ding", q["five"] + 1.5, .16)
    p("paper", q["q4"] - .75, .45)
    p("swish", q["a"], .13, -.3); p("swish", q["b"], .13)
    p("swish", q["plus"], .13, .2); p("tick", q["know"] + .1, .5, .3); p("tick", q["know"] + .28, .5, .3)
    p("swish", q["know"] + .85, .12)
    for d in (0, .25, .5, .8, 1.3):
        p("swish", q["q2"] + d, .09, .1)
    p("ding", q["q2"] + 1.8, .16, .1)
