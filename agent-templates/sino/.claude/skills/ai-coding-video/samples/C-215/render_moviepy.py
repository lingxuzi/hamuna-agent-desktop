#!/usr/bin/env python3
"""C-215 MoviePy 动态大字海报：每秒换一组字形运动，六段依次拼合、裁切、卡点、追随、切换画幅、落版。"""
import math
import os
import sys
import tempfile
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from moviepy import AudioFileClip, VideoClip

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import synth
import sound as sound_mod

DURATION, FPS = 6, 30
MAC = Path("/System/Library/Fonts")


@lru_cache(None)
def font(size, latin=False):
    face = MAC / "Supplemental/Arial Bold.ttf" if latin else MAC / "Hiragino Sans GB.ttc"
    options = [os.getenv("AICV_FONT_EN" if latin else "AICV_FONT_ZH"), face,
               "DejaVuSans-Bold.ttf" if latin else "NotoSansCJK-Bold.ttc",
               "arialbd.ttf" if latin else "msyhbd.ttc"]
    for name in filter(None, options):
        try:
            return ImageFont.truetype(str(name), size, index=int(name == face and not latin))
        except OSError:
            pass
    raise RuntimeError("请用 AICV_FONT_ZH 和 AICV_FONT_EN 指定中文、英文字体。")


def ramp(t):
    p = min(1., max(0., t))
    return p * p * (3 - 2 * p)


INK, PAPER, LIME, LILAC, FIRE = "#161425", "#fff8e9", "#dcff38", "#c1afff", "#ff502a"
SHOTS = [
    ("代码", "CODE", INK, LIME), ("切镜", "CUT", PAPER, INK),
    ("卡点", "BEAT", LIME, INK), ("跟拍", "TRACK", INK, LILAC),
    ("横竖", "REFRAME", LILAC, INK), ("成片", "EXPORT", FIRE, PAPER)
]


def frame(t, portrait):
    w, h = (1080, 1920) if portrait else (1920, 1080)
    cx, cy = w//2, h//2
    i = min(int(t), len(SHOTS)-1)
    u = t-i
    enter = 1-(1-min(1, u/.47))**4
    pulse = (1-(u*2) % 1)**4
    title, en, bg, ink = SHOTS[i]
    img = Image.new("RGB", (w,h), bg)
    d = ImageDraw.Draw(img)

    def write(x, y, txt, sz, color=ink, latin=False, weight=0):
        f = font(round(sz), latin)
        x0, y0, x1, y1 = f.getbbox(txt)
        d.text((round(x-(x0+x1)*.5), round(y-(y0+y1)*.5)), txt,
               fill=color, font=f, stroke_width=weight, stroke_fill=color)

    size = 342 if portrait else 368
    if i == 0:
        gap = 200+140*(1-enter)
        for k, sign in enumerate((-1,1)):
            write(cx+sign*gap, cy+sign*(220*(1-enter)-9*u), title[k], size, weight=8)
            x = cx+sign*(456 if portrait else 610+80*(1-enter))
            d.line([(x-sign*85, cy-275), (x,cy), (x-sign*85,cy+275)], LILAC, 21, joint="curve")
        y = cy+291
        d.rectangle((cx-242, y, cx+242, y+14), "#453a67")
        d.rectangle((cx-242, y, cx-242+484*u, y+14), ink)
    elif i == 1:
        # 两个半平面沿斜线逆向滑入。
        x = cx+60-110*u
        d.polygon([(x-206, h), (x+206,0), (w,0), (w,h)], FIRE)
        for k, sign in enumerate((-1,1)):
            write(x+sign*243, cy+sign*(470*(1-enter)+21-41*u), title[k], size, PAPER if k else ink, weight=9)
        d.line([(x-206,h), (x+206,0)], INK, 15)
    elif i == 2:
        for k in range(4):
            r = int(296+((k+u*2)%4)*112)
            d.ellipse((cx-r, cy-r, cx+r, cy+r), outline=INK, width=4 if k else 13)
        for k in range(-15,16):
            x = cx+k*46
            a = 10+(32+114*pulse)*abs(math.sin(k*.71-8*u))
            d.rounded_rectangle((x-12, cy-a, x+12, cy+a), 9, fill=FIRE)
        bw = 431+42*pulse
        d.rectangle((cx-bw,cy-226,cx+bw,cy+226), INK)
        write(cx,cy, title, size+32*pulse, LIME, weight=6)
    elif i == 3:
        vx, vy = (120,490) if portrait else (510,101)
        for n in range(5,-1,-1):
            v = 1.6*ramp((u-.036*n)*1.1)-.8
            x, y = cx+vx*v, cy+vy*math.sin(v*2.2)
            color = [LILAC,"#8575d6","#6652af","#503c8a","#3d2e66","#292248"][n]
            write(x, y, title, size, color, weight=8)
        d.ellipse((x-20,y-273,x+20,y-233), fill=LIME)
    elif i == 4:
        if portrait:
            centers = [(cx, cy-344), (cx, cy+283)]
        else:
            centers = [(cx-365,cy), (cx+501,cy)]
        for k, (x, y) in enumerate(centers):
            a, b = [(420,236), (190,338)][k]
            y += (1-2*k)*556*(1-enter)
            d.rounded_rectangle((x-a,y-b,x+a,y+b),20,fill=INK if not k else PAPER)
            write(x, y-29, title[k], 265+20*u, LIME if not k else INK, weight=6)
            write(x, y+153, ["16 : 9", "9 : 16"][k], 47, PAPER if not k else INK, True)
    else:
        for k in range(24):
            a = k*math.pi/12+u*.52
            r = 463+70*pulse
            end = r+(88 if k%2 else 166)
            d.line((cx+r*math.cos(a), cy+r*math.sin(a), cx+end*math.cos(a), cy+end*math.sin(a)), INK, 11)
        write(cx, cy, title, size*(.55+.45*enter)+18*u, weight=8)
        write(cx, cy+290, "MP4", 83, INK, True)

    # 各镜共用六段进度线。留出上下边界，换场时仍能读清序号。
    for x, s, length in [(166,"MOVIEPY",274),(w-158, f"{i+1:02d} / 06",244)]:
        d.rectangle((x-length/2,48,x+length/2,116), bg)
        write(x, 82, s, 42, ink, True)
    d.rectangle((cx-168,h-194,cx+168,h-102),bg)
    write(cx,h-147,en,51,ink,True)
    for j in range(6):
        a = 57+j*(w-96)/6
        b = a+(w-96)/6-18
        d.rectangle((a,h-74,b,h-60),outline=ink,width=3)
        progress = min(1,max(0,t-j))
        if progress:
            d.rectangle((a,h-74,a+progress*(b-a),h-60), ink)
    return img


def render_ar(ar):
    portrait = ar == "9x16"
    with tempfile.TemporaryDirectory(prefix="c215_") as td:
        mix = synth.Mix(DURATION, seed=202)
        sound_mod.score(mix)
        wav = Path(td) / "audio.wav"
        with wave.open(str(wav), "wb") as stream:
            stream.setnchannels(2)
            stream.setsampwidth(2)
            stream.setframerate(synth.SR)
            stream.writeframes((np.clip(mix.master(), -1., 1.) * 32767).astype("<i2").tobytes())
        out = HERE / f"C-215-{ar}.mp4"
        with VideoClip(lambda t: np.asarray(frame(t, portrait)), duration=DURATION) as clip, AudioFileClip(str(wav)) as audio:
            clip.with_audio(audio).write_videofile(
                str(out), fps=FPS, codec="libx264", audio_codec="aac", audio_bitrate="192k",
                temp_audiofile=str(Path(td) / "temp_audio.m4a"), logger=None,
                ffmpeg_params=["-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1"])
        poster = frame(2.6, portrait)
        poster.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
        poster.save(out.with_suffix(".jpg"), quality=92)
        print(f"OK C-215 {ar}  {out.stat().st_size / 1e6:.2f} MB", flush=True)


if __name__ == "__main__":
    for aspect in ("16x9", "9x16"):
        render_ar(aspect)
