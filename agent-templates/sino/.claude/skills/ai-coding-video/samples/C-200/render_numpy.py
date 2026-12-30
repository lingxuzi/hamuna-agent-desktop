#!/usr/bin/env python3
"""C-200 播客金句与频谱卡：唱片起转，左右声道的真实波形跟随播放头推进。金句随拨弦点亮，选中后半句，从频谱中剪出一张收藏卡。"""
import math
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SAMPLES = HERE.parent
sys.path.insert(0, str(SAMPLES / "lib"))
import synth
import sound as sound_mod

FFMPEG = "ffmpeg"
FONT_ZH = "/System/Library/Fonts/STHeiti Medium.ttc"
FONT_MONO = "/System/Library/Fonts/Menlo.ttc"


def load_font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def compute_fft_bands(audio_mono: np.ndarray, sr: int, n_frames: int, fps: int, n_bands: int = 36):
    """Compute real log-spaced FFT magnitude bands per video frame from the actual audio buffer."""
    win = 2048
    hann = np.hanning(win)
    freqs = np.fft.rfftfreq(win, 1.0 / sr)
    edges = np.geomspace(55.0, 7500.0, n_bands + 1)
    raw = np.zeros((n_frames, n_bands), dtype=np.float32)

    for fi in range(n_frames):
        center = int((fi / fps) * sr)
        start = max(0, center - win // 2)
        seg = audio_mono[start:start + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        spec = np.abs(np.fft.rfft(seg * hann))
        for b in range(n_bands):
            mask = (freqs >= edges[b]) & (freqs < edges[b + 1])
            if np.any(mask):
                raw[fi, b] = float(np.sqrt(np.mean(spec[mask] ** 2)))

    # Normalize & temporal smooth for pleasing studio-meter motion
    peak = np.percentile(raw, 98) + 1e-6
    norm = np.log1p(18.0 * np.clip(raw / peak, 0.0, 1.0)) / np.log(19.0)
    smooth = np.zeros_like(norm)
    smooth[0] = norm[0]
    for fi in range(1, n_frames):
        smooth[fi] = 0.55 * norm[fi] + 0.45 * smooth[fi - 1]
    return smooth


def render_ar(ar: str, dur: float = 7.0, fps: int = 30):
    portrait = ar == "9x16"
    W, H = (1080, 1920) if portrait else (1920, 1080)
    sc = min(W, H) / 720.0
    n_frames = int(dur * fps)

    f_badge = load_font(FONT_MONO, int(15 * sc))
    f_show = load_font(FONT_ZH, int(24 * sc))
    base = int((56 if not portrait else 41) * sc)
    fonts = [load_font(FONT_ZH, base + i) for i in range(19)]
    f_meta = load_font(FONT_MONO, int(14 * sc))

    # Synthesize real audio first so NumPy FFT visualizes the exact soundtrack
    m = synth.Mix(dur, seed=200)
    sound_mod.score(m)
    stereo = m.master()
    mono = stereo.mean(axis=1)
    n_bands = 40 if not portrait else 28
    bands = compute_fft_bands(mono, synth.SR, n_frames, fps, n_bands=n_bands)

    # 每声道按窗口取峰，选区和最后的卡片都读取同一音轨。
    wave_peaks = np.array([np.max(np.abs(x), axis=0) for x in np.array_split(stereo, 700)])
    wave_peaks /= max(.01, float(wave_peaks.max()))
    f_big = load_font(FONT_ZH, 78 if portrait else 103)
    f_cap = load_font(FONT_MONO, 32)
    white, aqua, orchid = '#f0f7ff', '#67e8f9', '#de92ff'

    quote_lines = (["好工具替你省下时间，", "把重复渲染变成一行代码。"] if not portrait
                   else ["好工具替你省下时间，", "把重复渲染", "变成一行代码。"])
    script = ''.join(quote_lines)
    total_chars = len(script)
    emphasis = [(script.index(word), len(word), cue) for word, cue in sound_mod.CUES]

    # Precompute dark warm-indigo gradient background via NumPy
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    xx = np.linspace(0, 1, W, dtype=np.float32)[None, :]
    glow = np.exp(-((xx - 0.22) ** 2 + (yy - 0.18) ** 2) * 3.5)
    bg_r = np.clip((10 + 26 * glow + 8 * yy) , 0, 255).astype(np.uint8)
    bg_g = np.clip((14 + 34 * glow + 6 * yy) , 0, 255).astype(np.uint8)
    bg_b = np.clip((26 + 62 * glow + 14 * (1 - yy)), 0, 255).astype(np.uint8)
    bg_base = Image.fromarray(np.stack([bg_r, bg_g, bg_b], axis=-1))

    with tempfile.TemporaryDirectory(prefix=f"c200_{ar}_") as td:
        wav = Path(td) / "audio.wav"
        pcm = (np.clip(stereo, -1.0, 1.0) * 32767).astype("<i2")
        with wave.open(str(wav), "wb") as wf:
            wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(synth.SR)
            wf.writeframes(pcm.tobytes())

        out_mp4 = HERE / f"C-200-{ar}.mp4"
        proc = subprocess.Popen([
            FFMPEG, "-y",
            "-f", "rawvideo", "-vcodec", "rawvideo",
            "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(fps), "-i", "-",
            "-i", str(wav),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
            "-c:a", "aac", "-b:a", "128k",
            "-bsf:v", "filter_units=remove_types=6", "-fflags", "+bitexact", "-metadata:s:v:0", "encoder=", "-map_metadata", "-1", "-movflags", "+faststart",
            str(out_mp4),
        ], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        for fi in range(n_frames):
            t = fi / fps
            prog = max(0., min(1., (t-1.80)/3.04))
            img = bg_base.copy()
            dr = ImageDraw.Draw(img)

            pad = int((56 if not portrait else 44) * sc)
            card_top = pad
            card_bot = H - pad
            dr.rounded_rectangle(
                (pad, card_top, W - pad, card_bot),
                radius=int(24 * sc),
                fill=(15, 22, 38),
                outline=(56, 189, 248),
                width=2,
            )

            # Podcast header: avatar circle + show name + episode pill
            hx = pad + int(36 * sc)
            hy = card_top + int(34 * sc)
            av_r = int(26 * sc)
            dr.ellipse((hx, hy, hx + av_r * 2, hy + av_r * 2), fill=(14, 165, 233))
            dr.ellipse((hx + 6, hy + 6, hx + av_r * 2 - 6, hy + av_r * 2 - 6), fill=(56, 189, 248))
            dr.text((hx + av_r * 2 + int(16 * sc), hy + int(2 * sc)), "代码造物播客 · AI 工程夜话", font=f_show, fill=(248, 250, 252))
            dr.text((hx + av_r * 2 + int(16 * sc), hy + int(32 * sc)), "EP.42  /  AFTER HOURS", font=f_badge, fill=(103, 232, 249))

            sx0, sx1 = hx, W-hx
            mid = H//2 + 24
            def lerp(a, b, u):
                return a + (b - a) * min(1., max(0., u))

            def waves(cx, cy, span, height, channel, start, stop, phase, ink):
                count = int(span/13)
                for j in range(count):
                    f = j / max(1, count-1)
                    k = min(699, int(lerp(start, stop, f)*100))
                    x = cx - span/2 + f*span
                    h = max(4, height*wave_peaks[k, channel])
                    dr.rounded_rectangle((x-4, cy-h, x+4, cy+h), 4,
                                         fill=ink if f < phase else '#35445b')

            if t < 1.0:
                # 唱片纹路、标签和旋转反光。竖版的题目排在唱片下方。
                x = W//2 if portrait else int(.32*W)
                y = mid-186 if portrait else mid+10
                r = int((358 if portrait else 301)*(1-.14*math.exp(-t*7)))
                for j in range(0, r, 9):
                    size = r-j
                    ring = (x-size, y-size, x+size, y+size)
                    dr.ellipse(ring, fill='#0a1021', outline='#273955', width=3)
                    a = 238+190*t
                    for rot in [a, a+180]:
                        dr.arc(ring, rot, rot+31, fill='#7c9cc0', width=3)
                dr.ellipse((x-105,y-105,x+105,y+105), fill=aqua)
                dr.ellipse((x-18,y-18,x+18,y+18), fill='#121c31')
                ang = math.radians(190*t)
                ex, ey = x+69*math.cos(ang), y+69*math.sin(ang)
                dr.ellipse((ex-18,ey-18,ex+18,ey+18), fill='#114760')
                tx, ty = (W//2,mid+365) if portrait else (int(W*.7),mid)
                dr.text((tx,ty-95),'EPISODE  042',anchor='mm',font=f_cap,fill=orchid)
                dr.text((tx,ty+10),'一行代码',anchor='mm',font=f_big,fill=white)
                for j,v in enumerate(bands[fi]):
                    bx = tx+(j-len(bands[fi])/2)*14
                    dr.rounded_rectangle((bx,ty+155-v*73,bx+8,ty+161),4,fill=aqua)
            elif t < 1.94:
                u = (t-1.)/.94
                gap = 207 if portrait else 136
                half = (sx1-sx0-90)//2
                for k, (label, color) in enumerate([('L',aqua), ('R',orchid)]):
                    yy = mid+(k*2-1)*gap
                    dr.text((sx0+12, yy),label,anchor='lm',font=f_cap,fill=color)
                    waves(W/2+42, yy, 2*half, gap*.91, k, 1, 1.94, u, color)
                pos = W/2+42+half*(2*u-1)
                dr.line((pos, mid-gap*2, pos, mid+gap*2), fill=white, width=5)
                dr.ellipse((pos-10,mid-gap*2-12,pos+10,mid-gap*2+8),fill=white)
            elif t < 5.26:
                # Highlighted word-by-word quote block
                lit_chars = int(round(prog * total_chars))
                qy = card_top + int((131 if not portrait else 236) * sc)
                line_h = int((92 if not portrait else 88) * sc)
                seen = 0
                for ln in quote_lines:
                    qx = hx
                    for ch in ln:
                        is_lit = seen < lit_chars
                        col = (248, 250, 252) if is_lit else (100, 116, 139)
                        if is_lit and seen >= lit_chars - 2:
                            col = (56, 189, 248)
                        pulse = 0.0
                        for start, length, cue in emphasis:
                            if start <= seen < start + length and t >= cue:
                                pulse = math.exp(-(t - cue) * 4.4)
                                col = (103, 232, 249)
                        if seen >= len(quote_lines[0]) and t >= 4.70:
                            u = min(1., (t-4.70)*2.3)
                            if u*(total_chars-len(quote_lines[0])) >= seen-len(quote_lines[0]):
                                dr.rectangle((qx-2,qy-6,qx+base+4,qy+base+12), fill='#184f68')
                                col = aqua
                        font = fonts[round(14 * pulse)]
                        dr.text((qx, qy - int(10 * pulse)), ch, font=font, fill=col)
                        qx += int(font.getlength(ch)) + int(2 * sc)
                        seen += 1
                    qy += line_h

                # Real NumPy FFT spectrum bars
                spec_top = H - pad - int((249 if not portrait else 580) * sc)
                spec_bot = H - pad - int((99 if not portrait else 156) * sc)
                spec_h = spec_bot - spec_top
                sx0 = hx
                sx1 = W - pad - int(36 * sc)
                slot = (sx1 - sx0) / n_bands
                bw = max(4, int(slot * 0.62))
                vals = bands[fi]
                for b in range(n_bands):
                    bh = max(int(8 * sc), int(vals[b] * spec_h))
                    bx = int(sx0 + b * slot)
                    u = b / max(1, n_bands - 1)
                    col = (
                        int(56 + (232 - 56) * u),
                        int(189 + (121 - 189) * u),
                        int(248 + (249 - 248) * u),
                    )
                    dr.rounded_rectangle(
                        (bx, spec_bot - bh, bx + bw, spec_bot),
                        radius=max(2, bw // 2),
                        fill=col,
                    )
            else:
                # 摘录入库，展示选中片段的波形和书签。
                u = min(1., (t-5.26)*2.6)
                y = int(mid + 216*(1-u)**3)
                hh = 410 if portrait else 310
                for j, c in [(2, '#283956'), (1, '#35516e'), (0, '#162941')]:
                    dy = int(21*j*u)
                    dr.rounded_rectangle((sx0+14*j,y-hh+dy,sx1-14*j,y+hh+dy), 38, fill=c,
                                         outline='#4285a3', width=2)
                dr.text((sx0+57,y-hh+47),'EP.42   /   01', font=f_cap, fill=aqua)
                dr.text((W//2, y-102),'把重复渲染',anchor='mm',font=f_big,fill=white)
                dr.text((W//2, y+21),'变成一行代码。',anchor='mm',font=f_big,fill=aqua)
                waves(W//2, y+hh-98, sx1-sx0-144, 71, 0, 3.32, 4.97, (t-5.30)/1.48, orchid)
                drop = int(lerp(0, 137, (t-5.92)/.25))
                if drop:
                    x, top = sx1-135, y-hh
                    dr.polygon([(x,top),(x+68,top),(x+68,top+drop),(x+34,top+drop*.72),(x,top+drop)], fill='#ffcc74')
                if t>6.16:
                    dr.text((sx1-174, y-hh+50), '已收藏',anchor='ra', font=f_show, fill='#ffcc74')

            # Audio playback progress bar & timestamps
            py = H - pad - int((48 if not portrait else 62) * sc)
            dr.rounded_rectangle((sx0, py, sx1, py + int(8 * sc)), radius=4, fill=(30, 41, 59))
            dr.rounded_rectangle((sx0, py, sx0 + int((sx1 - sx0) * (fi / (n_frames - 1))), py + int(8 * sc)), radius=4, fill=(56, 189, 248))
            dr.text((sx0, py + int(14 * sc)), f"00:0{int(t)}.{int((t % 1)*10)}", font=f_meta, fill=(148, 163, 184))
            dr.text((sx1 - int(66 * sc), py + int(14 * sc)), f"00:{dur:04.1f}", font=f_meta, fill=(148, 163, 184))

            proc.stdin.write(img.tobytes())

        proc.stdin.close()
        proc.wait()
        if proc.returncode != 0:
            raise RuntimeError("ffmpeg failed for C-200")

        out_jpg = HERE / f"C-200-{ar}.jpg"
        subprocess.run([
            FFMPEG, "-y", "-ss", "4.73", "-i", str(out_mp4),
            "-vf", "scale=720:1280" if portrait else "scale=1280:720", "-frames:v", "1", "-q:v", "3", "-map_metadata", "-1",
            str(out_jpg),
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"OK C-200 {ar}: {out_mp4.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    render_ar("16x9")
    render_ar("9x16")
