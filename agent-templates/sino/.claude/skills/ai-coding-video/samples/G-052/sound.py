"""G-052 插画新闻快讯：旁白（公开音色）+ 音乐库的 CC0 太空配乐（15 秒，交叉淡化接成两遍铺满，说话时压低）；
每次切镜放一声扫风，盖章、数字落定放落章声，卡片弹出、脉冲到达放提示音，数据包落进天线放一串短促的咔哒。动作时刻和画面一样从旁白逐句时间里取。"""
from pathlib import Path

import numpy as np

from synth import SR, assets, beep, cue_time, fade, load, tick

HERE = Path(__file__).parent


def score(m):
    a = assets(m, HERE, voice=1.0)           # 只摆旁白（配乐、音效写了 use: manual，下面手动摆）
    C = lambda k: cue_time(a, k, 0.0)
    vo = next(it for it in a["items"] if it["file"] == "assets/vo.mp3")
    talk = [(vo["at"] + l["t0"], vo["at"] + l["t1"]) for l in vo["lines"]]

    # 配乐：15 秒一遍，第二遍从 13.5 秒处交叉淡化接上
    mu = load(HERE / "assets/music.mp3")
    n, xf = len(mu), int(1.5 * SR)
    seg2 = mu.copy()
    bed = np.zeros((int(m.dur * SR) + SR, 2))
    bed[:n] += fade(mu, .6, 1.5)
    s2 = n - xf
    bed[s2:s2 + n] += fade(seg2, 1.5, 0)[: len(bed) - s2]
    bed = bed[: int(m.dur * SR)]
    t = np.arange(len(bed)) / SR
    env = np.ones(len(bed))
    for t0, t1 in talk:
        k = np.clip(np.minimum((t - (t0 - .3)) / .3, ((t1 + .3) - t) / .3), 0, 1)
        env = np.minimum(env, 1 - .5 * k)
    env *= np.clip((m.dur - t) / 1.2, 0, 1)        # 片尾 1.2 秒淡出
    m.put(bed * env[:, None], 0, .34)

    sw, sel, drop = (load(HERE / f"assets/{f}.mp3") for f in ("swish", "select", "drop"))
    # 切镜（和 scene.js 的切点一致：每段开口前 0.15 秒）
    for k in ("11 月 14 日", "团队", "它在约", "12 月 17 日", "不过"):
        m.put(sw, C(k) - .25, .5)
    m.put(sw, .05, .4)                              # 片头标题入场
    # 卡片弹出、状态切换
    for k, dt, g in (("时隔", 0, .5), ("载波", 0, .45), ("打包", 0, .4), ("调回正常", 0, .55), ("12 月 17 日", 0, .45), ("机载时钟", 0, .4), ("2027", 0, .5)):
        m.put(sel, C(k) + dt, g)
    # 盖章、数字落定
    m.put(drop, C("11 月 14 日"), .6)
    m.put(drop, C("45 年前"), .7)
    m.put(drop, C("259") + .8, .6)
    m.put(drop, C("19 日收到") + .9, .55)
    # 数据中断：最后几个数据包的咔哒声逐渐稀疏
    st = C("11 月 14 日")
    for i in range(6):
        m.put(tick(m, 2600), st - .9 + i * .16, .12 * (1 - i / 7))
    # 示意图：指令、回信两个脉冲发出与到达
    go, back = C("指令飞去"), C("回信")
    end = C("12 月 17 日") - .15 - .15
    m.put(beep(880, .12), go, .22); m.put(beep(1320, .18), back - .15, .25)
    m.put(beep(660, .12), back, .22); m.put(beep(990, .18), end, .25)
    # 数据包落进天线
    d19 = C("19 日收到")
    for i in range(22):
        m.put(tick(m, 3200 + 300 * (i % 3)), d19 - .25 + i * .12 + 1.0, .09)
    # 出处卡
    m.put(sel, C("2027") - .9, .35)
