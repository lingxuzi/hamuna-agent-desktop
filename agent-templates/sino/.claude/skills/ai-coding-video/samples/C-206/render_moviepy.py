#!/usr/bin/env python3
"""C-206 电商卖点与价签参数卡：用曲面法线计算耳机外壳的棚灯反光，Pillow 合成三段广告，MoviePy v2 按同一秒表导出声画。"""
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

WHITE, SILVER, ORANGE, NIGHT = "#f8fcff", "#b3c5de", "#ff772e", "#101724"
DURATION, FPS = 5, 30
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


def curved(width, height, kind="pearl", radius=None):
    """椭球或圆头柱面片。用向量化的法线求漫反射、两条柔光箱高光和轮廓反射。"""
    y, x = np.mgrid[:height, :width].astype(np.float32)
    x = (x + .5) / width * 2 - 1
    y = (y + .5) / height * 2 - 1
    if radius:
        r = 2 * radius / height
        y = (y - np.clip(y, r - 1, 1 - r)) / r
    r2 = x * x + y * y
    z = np.sqrt(np.maximum(1 - r2, 0))
    light = np.maximum(0, .53 * z - .45 * x - .64 * y)
    rim = (1 - z) ** 2
    key = np.exp(-((x + .46 + .18 * y) / .21) ** 2 - ((y + .65) / .72) ** 2)
    strip = np.exp(-((x - .88 + .08 * y) / .09) ** 2)
    if kind == "graphite":
        v = 7 + 28 * light + 24 * key + 28 * strip + 54 * rim
    elif kind == "chrome":
        v = np.interp(x, [-1, -.94, -.71, -.55, -.39, .06, .28, .61, .84, .95, 1],
                      [75, 236, 77, 233, 248, 145, 75, 40, 237, 89, 228])
        v = v + 12 * light - 25 * y
    else:
        v = 64 + 162 * light + 62 * key + 83 * strip + 109 * rim - 21 * y
    noise = np.random.default_rng(206).normal(0, .88, x.shape)
    tint = (1 - light) * 20
    a = np.stack([v + noise, v + tint * .48 + noise, v + tint + noise, (r2 <= 1) * 255], -1)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def grille(w, h):
    """微孔按椭圆边界截断，外圈留出抛光亮边。"""
    o = curved(w, h, "chrome")
    d = ImageDraw.Draw(o)
    d.ellipse((4, 4, w - 5, h - 5), "#282e39")
    for j in range(7, h, 7):
        for i in range(6 + j % 2 * 3, w, 7):
            if ((i - w / 2) / (w / 2 - 7)) ** 2 + ((j - h / 2) / (h / 2 - 7)) ** 2 <= 1:
                d.ellipse((i - 2, j - 2, i + 2, j + 2), "#060a11")
                d.point((i, j + 2), "#7b8590")
    return o


@lru_cache(2)
def earbud(outer):
    im = Image.new("RGBA", (550, 800))

    def put(part, x, y):
        im.alpha_composite(part, (x, y))

    # 硅胶耳帽、导管、压铸外壳，远侧耳机露出出音孔，近侧露出触控面。
    put(curved(228, 204, "graphite"), 36, 131)
    put(curved(184, 176, "graphite"), 115, 143)
    put(curved(140, 180, "chrome"), 142, 138)
    put(curved(354, 361), 154, 44)
    if not outer:
        put(curved(261, 251, "graphite"), 73, 109)
        put(curved(227, 229, "graphite"), 62, 114)
        put(grille(150, 172), 81, 142)
    put(curved(136, 507, "chrome", 40), 338, 230)
    put(curved(136, 485, "pearl", 40), 338, 224)
    put(curved(136, 31, "chrome"), 338, 678)
    put(curved(136, 69, "chrome", 34), 338, 654)
    put(curved(129, 48, "graphite"), 342, 676)
    put(curved(93, 29, "chrome"), 360, 691)
    put(curved(40, 18, "graphite"), 387, 697)
    if outer:
        put(curved(300, 337, "chrome"), 199, 55)
        put(curved(288, 324), 207, 60)
        put(grille(72, 166).rotate(-27, expand=True, resample=Image.Resampling.BICUBIC), 254, 101)
    else:
        put(grille(102, 35), 348, 191)
        put(curved(27, 27, "graphite"), 381, 263)
    # 嵌入式指示灯与触控凹槽。
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((387, 429, 417, 554), 15, "#a6b2bf", "#f8feff", 2)
    d.rounded_rectangle((392, 433, 413, 551), 12, "#747d8b")
    d.rounded_rectangle((394, 436, 412, 549), 11, "#dce2e8")
    d.ellipse((395, 401, 412, 418), "#743c28", "#fff6e5", 1)
    d.ellipse((397, 402, 410, 415), ORANGE)
    if not outer:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        d = ImageDraw.Draw(im)
    d.text((404 if outer else 146, 612), "R" if outer else "L", "#667384", font(23, True), anchor="mm")
    return im


@lru_cache(2)
def background(w, h):
    y, x = np.mgrid[:h, :w].astype(np.float32)
    x -= w * (.5 if h > w else .736)
    y -= h * (.33 if h > w else .47)
    light = np.exp(-(x / 559) ** 2 - (y / 606) ** 2)
    band = np.exp(-((y + x * .54 + 166) / 225) ** 2 - (x / 650) ** 2)
    glow = .77 * light + .35 * band
    return Image.fromarray(np.stack((8 + 54 * glow, 14 + 88 * glow, 26 + 138 * glow), -1).astype('uint8'))


def frame(t, portrait=False):
    w, h = (1080, 1920) if portrait else (1920, 1080)
    img = background(w, h).copy()
    d = ImageDraw.Draw(img, "RGBA")
    cx, cy = (540, 608) if portrait else (1428, 539)
    for i in range(12):
        r = 235 + (i * 49 + t * 48) % 588
        a = int(95 * math.sin((r - 235) * math.pi / 588) ** 2)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(191, 222, 255, a), width=2)
    zoom = 1 + .096 * ramp((t - 1.48) / .55) - .084 * ramp((t - 3.06) / .67)
    for side in (-1, 1):
        angle = (-12 if side < 0 else 14) + 6 * math.cos(1.3 * t + side)
        scale = (.81 if side < 0 else .93) * zoom * (.86 + .14 * ramp(t / .76))
        bud = earbud(side == 1)
        bud = bud.resize((round(scale * 550), round(scale * 800)), Image.Resampling.LANCZOS)
        bud = bud.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        x = cx + side * (166 + (1 - ramp(t / .77)) * 36) - bud.width / 2
        y = cy + side * 108 + 19 * math.sin(2 * t + side) - bud.height / 2
        img.paste(bud, (round(x), round(y)), bud)
    left = 83 if portrait else 111
    y = 1172 if portrait else 335
    cw = 910 if portrait else 846
    d = ImageDraw.Draw(img)

    def text(x, y, s, size, color=WHITE, latin=False, anchor="lm"):
        d.text((round(x), round(y)), s, fill=color, font=font(size, latin), anchor=anchor)

    for i, v in enumerate((17, 32, 57, 36, 19)):
        x = left + 14 * i
        d.rounded_rectangle((x, 103 - v // 2, x + 8, 103 + v // 2), 4, fill=ORANGE)
    text(left + 94, 103, "A9   /   PRO 2", 44, WHITE, True)
    cuts = [0, 1.67, 3.34, DURATION]
    stage = sum(t >= k for k in cuts[1:3])
    age = t - cuts[stage]
    y += (1 - ramp(age / .19)) * 42
    if stage == 0:
        text(left, y, "无线降噪耳机", 111)
        text(left, y + 137, "Pro 2", 127, ORANGE, True)
        for i, (key, val) in enumerate([("综合续航", "48 h"), ("主动降噪", "−52 dB"), ("快速充电", "10 min")]):
            x = left + i * cw // 3
            top = int(y + 289 + 38 * (1 - ramp((age - .14 - .18 * i) / .28)))
            d.rounded_rectangle((x, top, x + cw // 3 - 17, top + 192), 28, fill="#17263a", outline="#314661", width=2)
            text(x + 26, top + 59, key, 35, SILVER)
            text(x + 22, top + 128, val, 58, WHITE, True)
    elif stage == 1:
        text(left, y, "续航多了 20 小时", 92)
        text(left, y + 111, "耳机搭配充电盒的综合续航", 38, SILVER)
        for i, (sku, hours, color) in enumerate([("标准版", 28, "#82a3ca"), ("Pro 2", 48, ORANGE)]):
            base = int(y + 241 + i * 167)
            text(left, base, sku, 48, WHITE, i == 1)
            text(left + cw - 20, base, str(hours) + " h", 57, color, True, "rm")
            for j in range(48):
                x = left + j * (cw - 19) / 48
                paint = color if j < hours * ramp((age - .1 * i) / .54) else "#263449"
                d.rounded_rectangle((x, base + 49, x + 12, base + 94), 4, fill=paint)
    else:
        text(left, y, "Pro 2  限时到手价", 65)
        text(left, y + 181, "¥", 112, ORANGE, True)
        text(left + 90, y + 160, "1,899", 200, ORANGE, True)
        text(left + 5, y + 309, "原价", 42, SILVER)
        text(left + 133, y + 310, "¥2,999", 52, SILVER, True)
        d.line((left + 122, y + 312, left + 307, y + 305), ORANGE, width=5)
        right = left + 566 + 65 * ramp(age / .3)
        d.rounded_rectangle((left, y + 395, right, y + 517), 61, fill=ORANGE)
        text((left + right) / 2, y + 454, "立省 ¥1,100    立即抢购", 46, NIGHT, anchor="mm")
    for i in range(3):
        x = left + 131 * i
        d.rounded_rectangle((x, h - 86, x + 112, h - 80), 3, fill="#34435c")
        progress = max(0., min(1., (t - cuts[i]) / (cuts[i + 1] - cuts[i])))
        if progress:
            d.rounded_rectangle((x, h - 86, x + 112 * progress, h - 80), 3, fill=ORANGE)
    return img


def render_ar(ar):
    portrait = ar == "9x16"
    with tempfile.TemporaryDirectory(prefix="c206_") as td:
        mix = synth.Mix(DURATION, seed=206)
        sound_mod.score(mix)
        wav = Path(td) / "audio.wav"
        with wave.open(str(wav), "wb") as stream:
            stream.setnchannels(2)
            stream.setsampwidth(2)
            stream.setframerate(synth.SR)
            stream.writeframes((np.clip(mix.master(), -1., 1.) * 32767).astype("<i2").tobytes())
        out = HERE / f"C-206-{ar}.mp4"
        with VideoClip(lambda t: np.asarray(frame(t, portrait)), duration=DURATION) as clip, AudioFileClip(str(wav)) as audio:
            clip.with_audio(audio).write_videofile(
                str(out), fps=FPS, codec="libx264", audio_codec="aac", audio_bitrate="192k",
                temp_audiofile=str(Path(td) / "temp_audio.m4a"), logger=None,
                ffmpeg_params=["-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-map_metadata", "-1"])
        poster = frame(4.2, portrait)
        poster.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
        poster.save(out.with_suffix(".jpg"), quality=92)
        print(f"{ar}  {out.stat().st_size / 1e6:.2f} MB", flush=True)


if __name__ == "__main__":
    for aspect in ("16x9", "9x16"):
        render_ar(aspect)
