"""G-053 卡通主播口播·外卖盒分类：旁白（语音合成的公开音色）；配乐取自音乐库（CC0），15 秒片段交叉淡化接成全片长、说话时压低；
音效取自音乐库（CC0）：切镜和物品飞出放呼的一声，标签、物品弹出放点击声，物品落进垃圾桶放落下声；洗盒子时加一段合成的水声"""
import json
from pathlib import Path

import numpy as np
from synth import SR, assets, cue_time, load, fade, whoosh, filt

HERE = Path(__file__).parent


def cue_after(a, kw, after):
    for it in a["items"]:
        at = float(it.get("at", 0))
        for l in it.get("lines") or []:
            i = l["text"].find(kw)
            if i >= 0:
                tt = at + l["t0"] + (l["t1"] - l["t0"]) * i / len(l["text"])
                if tt > after:
                    return tt
    return after + 2


def score(m):
    a = assets(m, HERE, music=0)                       # 只摆旁白；配乐、音效在下面自己摆
    vo = next(i for i in a["items"] if i["kind"] == "语音合成")
    v0, v1 = float(vo["at"]), float(vo["at"]) + float(vo["dur"])

    # 配乐：15 秒片段在 13.4 秒处交叉淡化接一遍，铺满全片
    mus = load(HERE / "assets/music.mp3")
    n, xf = int(13.4 * SR), int(1.6 * SR)
    seg = mus[: n + xf].copy()
    out = np.zeros((int(m.dur * SR) + SR, 2))
    pos = 0
    while pos < len(out):
        x = seg.copy()
        if pos > 0:
            x[:xf] *= np.linspace(0, 1, xf)[:, None]
        x[n:] *= np.linspace(1, 0, len(x) - n)[:, None]
        e = min(len(out), pos + len(x))
        out[pos:e] += x[: e - pos]
        pos += n
    out = out[: int(m.dur * SR)]
    tt = np.arange(len(out)) / SR
    k = np.clip(np.minimum((tt - (v0 - .3)) / .3, ((v1 + .3) - tt) / .3), 0, 1)
    out *= (1 - .55 * k)[:, None]
    m.put(fade(out, .4, 0), 0, .30)

    sw, pop, drp = (load(HERE / f"assets/{f}.mp3") for f in ("swish", "pop", "drop"))
    T = lambda kw: cue_time(a, kw, 0)
    c = dict(L2=T("剩饭"), dry=T("沥干"), pick=T("挑出"), pour=T("倒进"), L5=T("装厨余"), toss5=T("扔其他垃圾"), L6=T("硬的"),
             wet=T("晾干"), L7=T("可以当"), L8=T("泡沫"), bag=T("饭盒、塑料袋") + .25, film=T("保鲜膜"), L10=T("一次性"),
             spoon=T("勺子"), tissue=T("用过的纸巾"), oily=T("沾了油"), L11=T("也扔"), L12=T("具体"))
    c["L9"] = cue_after(a, "扔其他垃圾", c["L8"])
    cuts = [c["L2"] - .15, c["L5"] - .1, c["L6"] - .1, c["L8"] - .2, c["L10"] - .1, c["L12"] - .1]
    for t in cuts:
        m.put(sw, t, .5)
    # 片头：盒子落下、开盖、小桶排队
    m.put(drp, .42, .6); m.put(pop, .95, .5)
    for i in range(3):
        m.put(pop, .6 + i * .12, .3, -.3 + .3 * i)
    # 厨余三步
    m.put(pop, c["dry"], .45); m.put(pop, c["pick"], .45); m.put(sw, c["pick"] + .05, .4, .3)
    m.put(pop, c["pour"], .45); m.put(drp, c["pour"] + .55, .7, -.2)
    # 塑料袋
    m.put(pop, c["L5"] + .15, .4, -.3); m.put(sw, c["toss5"] - .1, .45, .2); m.put(drp, c["toss5"] + .55, .7, .3)
    # 硬塑料盒：水声、晾干、进蓝桶
    wash = c["L6"] + .5
    water = filt(m.noise(c["wet"] - wash + .2), "band", [900, 5000]) * .35
    water *= (0.6 + 0.4 * np.sin(np.arange(len(water)) / SR * 2 * np.pi * 9))
    m.put(fade(water, .1, .2), wash, .35, -.2)
    m.put(pop, wash, .4); m.put(pop, c["wet"], .4)
    m.put(whoosh(m, .6, 400, 1800), c["wet"] + .1, .25)
    m.put(sw, c["L7"] + .25, .45, .3); m.put(drp, c["L7"] + .85, .7, .3)
    # 其他垃圾两组
    for t in (c["L8"], c["bag"], c["film"]):
        m.put(pop, t, .4)
    m.put(sw, c["L9"] + .1, .45); m.put(drp, c["L9"] + .6, .7)
    for t in (c["L10"], c["spoon"], c["tissue"], c["oily"]):
        m.put(pop, t, .4)
    m.put(sw, c["L11"] + .1, .45); m.put(drp, c["L11"] + .6, .7)
    # 收尾
    t7 = c["L12"] - .1
    for i in range(3):
        m.put(pop, t7 + .15 + i * .12, .35, -.4 + .4 * i)
    m.put(pop, t7 + .6, .35)
