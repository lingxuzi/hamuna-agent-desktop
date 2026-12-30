"""T-053 老产品复古广告：先是调台的沙沙声，指针停住后钢琴从小喇叭里透出来，镜头拉开时声音放开；换台和落点各有一声轻响"""
from pathlib import Path
from synth import fade, filt, load

B = 60 / 103.12                                # 一拍，和 scene.js 相同
A = Path(__file__).parent / "assets"


def score(m):
    music = load(A / "music.mp3")
    n = int(4 * B * 44100)
    thin = filt(filt(music[:n].T, "low", 2600), "high", 420).T
    m.put(fade(thin, 1.4, .03), 0, .5)          # 收到台之前：只有中频
    m.put(fade(music[n:int(14.6 * 44100)], .01, .5), 4 * B, .8)
    m.put(fade(load(A / "static.mp3", 0, 2.35), .05, .5), 0, .2)
    click, tick = load(A / "click.mp3"), load(A / "tick.mp3")
    for b in (.5, 4, 8, 12, 16, 20):
        m.put(click, b * B, .5)
    for b in (9, 10, 11, 13, 14, 15, 17, 17.5, 18, 18.5):
        m.put(tick, b * B, .4)
