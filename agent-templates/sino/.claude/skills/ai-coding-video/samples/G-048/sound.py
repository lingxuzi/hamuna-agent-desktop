"""车站远响与自制近场拟音。画面与声音从同一份对白时间表取点。"""
import json
from pathlib import Path
import numpy as np
from synth import SR, fade, load, filt, tt

ROOT = Path(__file__).resolve().parent
TAU = np.pi * 2

def soundspace(m):
    # 大厅空气层，远处轮子滚过伸缩缝，玻璃顶下的广播提示钟。
    t = tt(m.dur)
    density = np.interp(t, [0,1.7,6.5,8.3,10,13.5,14.35,15.6,17,20],
                         [1.55,.74,.7,1.29,.65,.42,.22,1.02,.8,.4])
    for pan in [-.76,.76]:
        air = filt(m.noise(m.dur),'band',[130,1700],2)
        wind = filt(m.noise(m.dur),'band',[51,184],3)
        murm = filt(m.noise(m.dur),'band',[340,660],2)
        m.put((wind*.11 + murm*.027*(1+.35*np.sin(t*3+pan)) + air*.02)*density,0,1,pan)
    for start,drift in [(0.08,1),(6.67,-1),(15.8,1)]:
        t=tt(2.3)
        x=filt(m.noise(2.3),'band',[196,1220],3)*np.sin(np.pi*t/2.3)**2
        for k in range(8):
            i=k*.264 + .133
            x+=filt(m.noise(2.3),'band',[80,460],3)*np.exp(-np.abs(t-i)*54)*2
        m.put(np.array([x*(.6+drift*(t-1.15)*.42),x*(.6-drift*(t-1.15)*.42)]).T,start,.036)
    for start,amp in [(0.03,.026),(7.2,.018)]:
        for k,h in enumerate([659.25,523.25]):
            t=tt(2.4)
            src=(np.sin(TAU*h*t)+.21*np.sin(TAU*h*2.01*t))*np.exp(-2.2*t)*(1-np.exp(-40*t))
            for j in range(5):
                m.put(src,start+.37*k+.124*j,amp*.52**j, (-1)**j*.35)

def pop(m,at,mine,g=1):
    t=tt(.23)
    if mine:
        p=TAU*(508*t - 8.7*(1-np.exp(-t*31)))
    else:
        p=TAU*(416*t + 13*(1-np.exp(-t*33)))
    env=np.exp(-t*25)*(1-np.exp(-255*t))
    m.put((np.sin(p)+.11*np.sin(2*p))*env,at,.135*g,.26 if mine else -.26)
    if not mine:
        t=tt(.42)
        m.put(np.sin(659.25*TAU*t)*np.exp(-t*13)*(1-np.exp(-t*160)),at+.064,.057*g,-.27)

def key(m,at,g):
    t=tt(.06)
    x=filt(m.noise(.06),'band',[1350,4990],3)
    m.put((x+np.sin(TAU*895*t)*.37)*np.exp(-t*100),at,g,.25)

def score(m):
    d=json.loads((ROOT/'story.json').read_text())
    soundspace(m)
    # 钢琴第一句到告白前渐弱，回头时接回第三小节，尾声铺开。
    piano=load(ROOT/'assets/music.mp3')
    music=piano[:round(SR*14.02)]
    level=np.interp(np.arange(len(music))/SR,[0,1,4,7.18,8.5,10.5,12.1,13,14.02],
                    [.38,.45,.45,.39,.42,.46,.31,.18,0])
    m.put(music*level[:,None],.32)
    cue=d['turn']-.23
    coda=piano[round(SR*6.82):round(SR*12.6)]
    m.put(fade(coda,.18,1.21),cue,.65)
    for i,event in enumerate(d['messages']):
        mine=event['sender']=='小满'
        at=event['t']
        pop(m,at,mine,1.12 if i==6 else 1)
        if i in [0,2,5,6]:
            for j,tick in enumerate([-.31,-.205,-.127,-.053]):
                key(m,at+tick,.031+.010*(j%2))
    # 相机的机械双响以及短暂的空间反射。
    snap=d['shutter']
    for step,g in [(0,.21),(.029,.092),(.087,.186),(.12,.043)]:
        t=tt(.115)
        click=filt(m.noise(.115),'band',[680,8200],2)*np.exp(-t*73)
        x=click+.43*np.sin(290*TAU*t)*np.exp(-t*83)
        m.put(x,snap+step,g)
    # 光圈收起的微小风声，片尾衣料与脚步的擦过声。
    for start,secs,level in [(snap+.075,.46,.040),(14.20,.7,.04),(16.63,.73,.052)]:
        t=tt(secs)
        x=filt(m.noise(secs),'band',[100,1150],3)*np.sin(t*np.pi/secs)**2
        m.put(x,start,level)
    # 在父亲转身时加入柔和的弦乐和声并最终落回主和弦。
    for at,notes,sec,vol in [(14.40,[146.83,220,349.23,523.25],3.55,.011),
                              (16.96,[130.81,196,329.63,523.25],3.04,.014)]:
        t=tt(sec)
        for j,f in enumerate(notes):
            x=np.zeros_like(t)
            for i in range(4):
                phase=TAU*f*(1+(i-1.5)*.0025)*t+.088*np.sin(28*t+i)
                x+=np.sin(phase+i*1.24)+.17*np.sin(2*phase)
            env=np.sin(np.pi*t/sec)**.94
            m.put(x*env,at,vol*(.88**j),-.42+j*.28)
