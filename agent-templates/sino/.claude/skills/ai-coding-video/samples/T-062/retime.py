"""旁白重排停顿：把一次合成的旁白按句切开、略提速，重新安排句间停顿，并把关键字的时刻写回 assets.json 的 cues。"""
import json, sys
from pathlib import Path
import numpy as np, subprocess
H = Path(__file__).resolve().parent; S = H.parent; SR = 44100; K = 1.07
raw = S / "out/gen/T-062/vo-raw.mp3"
d = subprocess.run(["ffmpeg", "-v", "error", "-i", str(raw), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(d, np.float32)
SEG = [("看第二题，我们画一长条", .28, 2.32, .4), ("涂上二分之一，正好半条", 3.10, 5.40, .4), ("再接上三分之一，肯定比半条多", 5.99, 8.63, .55),
 ("你写的是五分之二，放在下面比一比", 9.36, 12.52, .6), ("咦，连半条都不到", 13.34, 15.12, .85), ("加了一块，怎么反而少了？", 15.66, 17.79, 1.3),
 ("你是上面加上面，下面加下面", 18.26, 20.67, .5), ("可这两块不一样大，不能放在一起数", 21.29, 24.15, .5), ("那就切成一样大", 24.53, 25.68, .8),
 ("都按六份来切，二分之一是三块，三分之一是两块", 26.30, 30.62, .4), ("合起来五块，就是六分之五", 30.94, 33.23, 1.25),
 ("看第四题，你先把四分之一变成八分之二，再加", 33.66, 37.74, .45), ("这个办法，你早就会了", 38.55, 40.20, .45), ("第二题，也这样改", 40.88, 42.46, 0)]
CUE = dict(half=3.35, isHalf=4.65, third=6.3, more=7.6, two5=9.7, below=11.26, yi=13.34, notHalf=14.07, added=15.66, less=16.81, top=18.45, bottom=19.6,
 diff=21.7, nocount=22.95, cut=24.6, six=26.3, three=27.86, two=29.40, five=30.94, ans=32.27, q4=33.7, a=34.9, b=35.9, plus=37.2, know=38.55, q2=40.88)
P = .06; t = .3; out = np.zeros(int(60 * SR), np.float32); lines = []; cues = {}
for text, a, b, gap in SEG:
    y = x[int((a - P) * SR):int((b + P) * SR)].copy(); n = int(.03 * SR); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
    y = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", f"atempo={K}", "-f", "f32le", "-"], input=y.tobytes(), capture_output=True, check=True).stdout, np.float32)
    i = int((t - P / K) * SR); out[i:i + len(y)] += y; e = t + (b - a) / K
    lines.append({"t0": round(t, 3), "t1": round(e, 3), "text": text})
    for k, s in CUE.items():
        if a - .01 <= s <= b: cues[k] = round(t + (s - a) / K, 3)
    t = e + gap
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "192k", "-map_metadata", "-1", "-fflags", "+bitexact", str(H / "assets/vo.mp3")], input=out[:int((e + .3) * SR)].tobytes(), check=True)
f = H / "assets.json"; j = json.loads(f.read_text()); v = next(i for i in j["items"] if i["file"] == "assets/vo.mp3")
v.update(at=0, lines=lines, cues=cues, dur=round(e + .3, 2), edit=f"按句切开，提速 {K} 倍，重新安排句间停顿（retime.py）")
f.write_text(json.dumps(j, ensure_ascii=False, indent=1) + "\n"); print(e, cues, len(set(CUE) - set(cues)))
