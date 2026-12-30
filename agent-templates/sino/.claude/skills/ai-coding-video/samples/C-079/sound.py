"""C-079 赛博朋克霓虹都市：全程是雨声、暗的长音铺底和招牌的电流嗡声；合成器低音每拍一下，底鼓和踩镲推着走；三个镜头各有一声：列车从右往左扫过、跟车时低沉的电机声、伞群里抬头时一段上行的钟琴，最后一声明亮的拨音收住。"""
from synth import saw, pad, hum, kick, hat, whoosh, pluck, filt, hz, bell, drone


def score(m):
    m.put(filt(m.noise(m.dur), "high", 3000) * .3, 0, .55)
    m.put(pad([hz(45), hz(52), hz(57), hz(60)], 4.6, 900, .8, 1.0), 0, .14)
    m.put(pad([hz(41), hz(48), hz(57), hz(64)], 5.0, 1000, .8, 1.2), 4.0, .14)
    m.put(hum(120, m.dur), 0, .025)
    beat = .5
    bass = [33, 33, 36, 33, 31, 33, 36, 38, 29, 29, 33, 29, 28, 29, 33, 36, 33]
    for i, n in enumerate(bass):
        t0 = i * beat
        m.put(saw(hz(n), beat * .8, 260 + 260 * (i % 2)), t0, .4)
        m.put(kick(m), t0, .32)
        m.put(hat(m), t0 + beat / 2, .08, .3)
    m.put(whoosh(m, 2.4, 200, 1800), .2, .22, .7)
    m.put(whoosh(m, 1.6, 1800, 300), 1.4, .2, -.7)
    m.put(drone(55, 3.1, wobble=.6), 3.0, .14)
    m.put(whoosh(m, 1.1, 300, 2600), 4.3, .16, -.6)
    m.put(whoosh(m, .5, 2400, 400), 5.75, .12)
    for i, n in enumerate((69, 72, 76, 81, 84)):
        m.put(bell(hz(n), 1.4, 3.0, 1.2), 6.5 + i * .4, .06)
    for t0, n in ((.6, 69), (1.8, 72), (3.5, 67), (5.0, 76), (8.5, 88)):
        m.put(pluck(hz(n), .6, 3000), t0, .12, .2)
