#!/usr/bin/env python3
"""C-214 HyperFrames 网页转场与双画幅：网页海报变成播放器，沿时间轴升起太阳、移动山峦与飞鸟，最后并列展示横竖版。"""
import os
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
SAMPLES = HERE.parent
sys.path.insert(0, str(SAMPLES / "lib"))
import synth
import sound as sound_mod

FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
DURATION = 7
GSAP_LOCAL = SAMPLES / "node_modules/gsap/dist/gsap.min.js"


def build_html(ar: str, gsap_src: str) -> str:
    portrait = ar == "9x16"
    w, h = (1080, 1920) if portrait else (1920, 1080)
    res_attr = "portrait" if portrait else "landscape"
    # 同一组元素在浏览器、时间轴和两种成片里重排。山景在 SVG 中保持等比裁切。
    poster = """
      <div class="sky">
        <div class="sun"></div>
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
          <path class="far" fill="#db5367" d="M-500 500L190 430 322 508 510 370 680 498 765 449 806 468 1070 320 1277 440 1678 223 2100 584V999H-500Z"/>
          <path class="mid" fill="#843c70" d="M-500 439Q90 356 414 535T866 570L1000 512 1283 609 1830 340 2048 1055H-500Z"/>
          <path fill="#332658" d="M-300 428Q180 441 549 655T1189 648L1656 550V999H-300Z"/>
          <path class="near" fill="#120f31" d="M-450 662L48 642 383 755 540 734Q710 856 1050 738L1282 649 1890 496V999H-450Z"/>
          <g class="birds" stroke="#35183a" stroke-width="6" stroke-linecap="round" fill="none">
            <path d="M869 264q30 0 37 16q7-23 36-24M947 226q15 3 23 12q3-12 22-18M925 304q15 3 20 10q5-13 19-14"/>
          </g>
        </svg>
      </div>
      <div class="title"><small>RIDGE &nbsp; / &nbsp; 01</small><b>山间日出</b></div>
    """
    return ("""<!doctype html>
<html lang="zh-CN" data-resolution="@ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=@w, height=@h" />
  <script src="@gsap"></script>
  <style>
    * {margin:0; padding:0; box-sizing:border-box}
    body {font:700 44px system-ui,sans-serif;color:white;background:#090b16}
    #root {position:relative;width:@wpx;height:@hpx;overflow:hidden;background:
      linear-gradient(#9194c211 1px,transparent 1px),linear-gradient(90deg,#9194c211 1px,transparent 1px),
      radial-gradient(ellipse at top left,#252060,#080b17 72%);background-size:64px 64px,64px 64px,100% 100%}
    header, h1, .work, .strip, .proof {position:absolute;left:50%;transform:translateX(-50%)}
    header {top:5%;font:700 36px monospace;letter-spacing:4px;color:#90dfff}
    h1 {top:10.5%;font-size:85px;white-space:nowrap}
    h1 span {position:absolute;top:0;left:50%;translate:-50%}
    .work {width:1152px;height:648px;top:28%;border-radius:22px;overflow:hidden;box-shadow:0 40px 76px #0007}
    .bar {position:absolute;inset:0 0 auto;height:72px;background:#f7f6fd;color:#24203a;
      font:26px/72px monospace;text-align:center;z-index:2}
    .bar:before {content:'● ● ●';color:#fa742c;position:absolute;left:30px}
    .frame {position:relative;overflow:hidden;container-type:size}
    .work .frame {width:100%;height:100%}
    .sky, svg {position:absolute;inset:0;width:100%;height:100%;overflow:hidden}
    .sky {background:linear-gradient(175deg,#9c65b0,#ff8457 43%,#ffdc88 72%)}
    .sun {position:absolute;top:21%;left:54%;width:41cqh;aspect-ratio:1;border-radius:50%;background:#fff4a3;box-shadow:0 0 6cqh #ffe167a6}
    .title {position:absolute;left:7%;bottom:14%;font-size:12cqh;line-height:1.2;letter-spacing:-.06em}
    small {display:block;font:700 3.1cqh monospace;letter-spacing:.16em;margin-bottom:1.7cqh;color:#ffe7b6}
    .strip {width:1100px;height:16px;bottom:6%;border-radius:8px;background:#636588}
    .strip i {display:block;width:100%;height:100%;background:#81e2ff;transform-origin:left;border-radius:8px}
    .strip i:after {content:'';position:absolute;right:0;top:-10px;background:white;width:36px;height:36px;border-radius:50%}
    .shine {position:absolute;inset:0;width:22%;transform:skew(-22deg);background:linear-gradient(90deg,transparent,#fff5,transparent)}
    .proof {width:1540px;top:27%;display:flex;justify-content:center;align-items:center;gap:92px}
    .result {font:32px/2.7 monospace;text-align:center;color:#bbd3ef}
    .result .frame {width:1024px;height:576px;border-radius:16px}
    .phone .frame {width:342px;height:608px}
    .phone .title, .portrait .work .title {font-size:17cqw;bottom:13%;left:9%}
    .phone small, .portrait .work small {font-size:4.6cqw}
    .phone .sun, .portrait .work .sun {left:33%;top:21%;width:54cqw}
    .portrait h1 {top:11%;font-size:78px}
    .portrait .work {width:792px;height:1408px;top:20%}
    .portrait .proof {flex-direction:column;width:100%;top:21%;gap:16px}
    .portrait .result .frame {width:864px;height:486px}
    .portrait .phone .frame {width:450px;height:800px}
    .portrait .strip {width:768px;bottom:4%}
  </style>
</head>
<body>
<div id="root" class="@ar" data-composition-id="main" data-start="0" data-duration="@dur" data-width="@w" data-height="@h">
  <header>HYPERFRAMES</header>
  <h1><span>写一页 HTML</span><span>让画面动起来</span><span>一次编排，两种画幅</span></h1>
  <div class="work"><div class="bar">index.html</div><div class="frame">@poster</div><div class="shine"></div></div>
  <div class="strip"><i></i></div>
  <div class="proof">
    <div class="result"><div class="frame">@poster</div>1920 × 1080</div>
    <div class="result phone"><div class="frame">@poster</div>1080 × 1920</div>
  </div>
</div>
<script>
  window.__timelines = window.__timelines || {};
  const tl=gsap.timeline({paused:true,defaults:{duration:.44,ease:'power3.out'}});
  window.__timelines.main=tl;
  const heads=document.querySelectorAll('h1 span');
  tl.from(heads[0],{opacity:0,y:48},0)
    .from('.work',{scale:.82,opacity:0,y:110},.08)
    .from('.work .title',{opacity:0,y:56},.42)
    .fromTo('.shine',{x:-500},{x:1560,duration:1.1},.63)
    .to('.bar',{y:-80},1.21).to(heads[0],{y:-35,opacity:0,duration:.25},1.34)
    .from(heads[1],{y:38,opacity:0},1.61)
    .from('.strip',{y:70,opacity:0},1.47)
    .from('.strip i',{scaleX:.018,ease:'none',duration:2.63},1.68)
    .from('.work .sun',{y:399,duration:2.27,ease:'power2.inOut'},1.39)
    .from('.work .far',{x:73,duration:2.74},1.58)
    .from('.work .mid',{x:-174,duration:2.74},1.58)
    .from('.work .near',{x:242,duration:2.74},1.58)
    .from('.work .birds',{x:-724,y:132,duration:2.74,ease:'none'},1.58)
    .to([heads[1],'.strip','.work'],{opacity:0,scale:.92,duration:.32},4.35)
    .from(heads[2],{y:55,opacity:0},4.65)
    .from('.result',{scale:.8,opacity:0,y:74,stagger:.25,duration:.57},4.71)
    .from('.result .sun',{y:96,duration:2.24},4.76)
    .from('.result .birds',{x:-376,y:68,duration:2.24,ease:'none'},4.76);
  tl.seek(0);
</script>
</body>
</html>""".replace("@w", str(w)).replace("@h", str(h)).replace("@ar", res_attr)
            .replace("@dur", str(DURATION)).replace("@gsap", gsap_src).replace("@poster", poster))


def render_ar(ar: str, dur: float = DURATION):
    with tempfile.TemporaryDirectory(prefix=f"c214_{ar}_") as td:
        proj = Path(td)
        shutil.copy2(GSAP_LOCAL, proj / "gsap.min.js")
        (proj / "index.html").write_text(build_html(ar, "./gsap.min.js"), encoding="utf-8")
        raw_mp4 = proj / "raw.mp4"
        env = os.environ.copy()
        env["PATH"] = str(Path.home() / ".local/bin") + ":" + env.get("PATH", "")
        env["HYPERFRAMES_TELEMETRY"] = "0"
        subprocess.run(
            [str(SAMPLES / "node_modules/.bin/hyperframes"), "render", str(proj), "-w", "2", "-f", "30", "-o", str(raw_mp4)],
            check=True, env=env,
        )

        m = synth.Mix(dur, seed=198)
        sound_mod.score(m)
        wav = proj / "audio.wav"
        pcm = (np.clip(m.master(), -1.0, 1.0) * 32767).astype("<i2")
        with wave.open(str(wav), "wb") as wf:
            wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(synth.SR)
            wf.writeframes(pcm.tobytes())

        out_mp4 = HERE / f"C-214-{ar}.mp4"
        subprocess.run([
            FFMPEG, "-y",
            "-i", str(raw_mp4),
            "-i", str(wav),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18",
            "-c:a", "aac", "-b:a", "128k",
            "-map", "0:v:0", "-map", "1:a:0", "-bsf:v", "filter_units=remove_types=6", "-map_metadata", "-1", "-movflags", "+faststart",
            str(out_mp4),
        ], check=True)

        out_jpg = HERE / f"C-214-{ar}.jpg"
        subprocess.run([
            FFMPEG, "-y", "-ss", "6.2", "-i", str(out_mp4),
            "-vf", "scale=1280:720" if ar == "16x9" else "scale=720:1280", "-frames:v", "1", "-q:v", "3", "-map_metadata", "-1",
            str(out_jpg),
        ], check=True)
        print(f"OK C-214 {ar}: {out_mp4.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    render_ar("16x9")
    render_ar("9x16")
