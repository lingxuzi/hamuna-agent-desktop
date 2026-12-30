"""T-021 环绕实景重建：CC0 科技氛围配乐；退出机位一阵扫风，点飞出来时细碎的点击越来越密，落成雕像一声钟响。时刻同 scene.js 的 T021。"""
from pathlib import Path
from synth import assets, beep, tick, whoosh, bell, impact, hz


def score(m):
    assets(m, Path(__file__).parent, music=.5)
    for i in range(5):   # 跟踪点一个个亮起
        m.put(beep(1320 + i * 90, .05), .35 + i * .32, .1)
    m.put(whoosh(m, 1.1, 260, 2600), 2.35, .3)
    for i in range(46):   # 点从画面里飞出来
        k = i / 45
        m.put(tick(m, 1700 + 1500 * float(m.rng.random())), 3.35 + 2.0 * k ** .8, .05 + .09 * k, float(m.rng.uniform(-.7, .7)))
    m.put(impact(m), 5.45, .3)
    m.put(bell(hz(76), 1.8), 5.45, .16)
    m.put(whoosh(m, .9, 300, 1800), 6.35, .2)
    m.put(whoosh(m, 1.5, 420, 2800), 7.65, .3)
    m.put(bell(hz(81), 1.8), 8.9, .14)
