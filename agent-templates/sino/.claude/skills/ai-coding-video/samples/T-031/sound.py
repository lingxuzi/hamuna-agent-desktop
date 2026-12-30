"""T-031 软件功能发布录屏：旁白 + CC0 配乐，按键音对准录屏里的真实点击，慢节点跳出、文件飞出各一声"""
from pathlib import Path
from synth import assets, bell, impact, tick, whoosh


def score(m):
    a = assets(m, Path(__file__).parent, music=0.20, duck=0.42, voice=0.95)
    m.put(whoosh(m, 0.6, 260, 1900), 1.8, 0.13)
    cur = next(i for i in a["items"] if i["kind"] == "录屏")["cursor"]
    for p, q in zip([[0, 0, 0, 0]] + cur, cur):
        if q[3] and not p[3]:
            m.put(tick(m, 2800), q[0], 0.24)
    m.put(impact(m), 8.1, 0.16)
    m.put(whoosh(m, 0.7, 300, 2400), 11.25, 0.14)
    m.put(bell(988, 0.7), 12.4, 0.08)
