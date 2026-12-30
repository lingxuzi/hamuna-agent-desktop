"""C-121 电影预告片：一层低沉的弦乐式铺底和慢慢起伏的低频；信号亮起时一声低音“咚”加远处的回响钟，
片名前一段上升的嘶声，片名落下时一记重击（底鼓 + 冲击 + 低频）后长长的余音。"""
from synth import pad, drone, thud, bell, riser, impact, kick, hz


def score(m):
    m.put(pad([hz(38), hz(45), hz(50)], m.dur, cutoff=600, a=1.2, rel=1.5), 0, .2)
    m.put(drone(hz(26), m.dur, wobble=.4), 0, .18)
    for t0 in (.1, 1.02):
        m.put(thud(m, 1.2), t0, .55)
        m.put(bell(hz(69), 2.5, ratio=1.41, index=.8), t0 + .05, .07)
    m.put(bell(hz(50),2.2,1.42,.5), 2.48,.16)
    m.put(thud(m,.8),3.62,.35)
    m.put(riser(m, 1.44), 4.21, .22)
    m.put(kick(m), 5.65, 1.0)
    m.put(impact(m), 5.65, .7)
    m.put(thud(m, 1.8), 5.65, .7)
    m.put(bell(hz(57), 3.0, ratio=1.41, index=1.0), 5.67, .12)

    for i in range(3):
        m.put(thud(m, .27), 2.48 + .38*i, .33)
        m.put(bell(hz(77-i), .25, 1.3, .55), 2.48+.38*i, .14)
    m.put(bell(hz(72), .9, 1.27, .41), 4.57, .17)
