"""T-043 《纸船谣》。钢琴录音做伴奏，按同一张八分音符表移调实录音粒。"""
import json
from pathlib import Path

import numpy as np
from synth import SR, fade, load


def sustain(clip, hz, loops, cross):
    """保留原起音，按整周期交叉淡化延长尾部。"""
    hop = round(SR * loops / hz)
    i = len(clip) - hop - cross
    assert i > 0 and hop > cross
    fade_in = np.linspace(0, 1, cross)[:, None]
    join = clip[-cross:] * (1 - fade_in) + clip[i:i+cross] * fade_in
    return np.vstack([clip[:-cross], np.tile(np.vstack([join, clip[i+cross:-cross]]), (60, 1))])


def voice(clip, root, note, length, bass):
    rate = 2 ** ((note-root) / 12)
    tail = .36 if bass else .62
    t = np.arange(round((length + tail)*SR)) / SR
    x = np.arange(len(clip))
    sig = np.column_stack([np.interp(t*SR*rate, x, ch) for ch in clip.T])
    env = np.exp(-t*(2.1 if bass else 1.32) - np.maximum(0, t-length*.86)*7.2)
    return fade(sig * env[:, None], .008 if bass else .003, .09)


def score(m):
    directory = Path(__file__).parent / 'assets'
    data = json.loads((directory / 'score.json').read_text(encoding='utf-8'))
    unit = 30 / data['bpm']
    start = data['offset']
    block = data['pianoSource']
    piano = load(directory/'piano.mp3')
    one = block['bars'] * 8 * unit
    # 钢琴录音的起音先对到格线，切口在下一轮的落键前。
    phrase = fade(piano[:round(SR*(one+.019))], .012, .048)
    for n, gain in enumerate((.68, .63)):
        m.put(phrase, start + n*one - block['attack'], gain)
    # 终止式只保留首小节的前三个分解音，让上一句的尾音落回 Am。
    end = sustain(piano[:int(1.30*SR)], 110, 23, 3300)
    end = end[:round(4*SR)]
    end *= np.exp(-np.maximum(0, np.arange(len(end))/SR - 1.1) * 1.9)[:, None]
    m.put(fade(end, .018, .4), start + 2*one - block['attack'], .67)
    # 首个 F4 取自 CC0 八音盒音色，低音取自同一钢琴录音的 A2 基频。
    high = sustain(load(directory/'bell.wav'), 349.23, 22, 950)
    sample = piano[:round(SR*.40)]
    window = np.hanning(529)
    low = np.column_stack([np.convolve(c, window/window.sum(), 'same') for c in sample.T])
    low = sustain(low, 110, 16, 2600)
    for bar, row in enumerate(data['bars']):
        for key, src, base, gain, pan in [('lead',high,65,.67,.08), ('bass',low,45,.79,-.16)]:
            pos = 0
            for note, size in row[key]:
                sec = start + (bar*8+pos) * unit
                if note:
                    clip = voice(src, base, note, size * unit, key == 'bass')
                    level = gain * (1.09 if pos == 0 else 1 if pos % 2 == 0 else .85)
                    m.put(clip, sec, level, pan)
                    if key == 'lead':
                        for dt, g, p in [(.047,.14,-.6),(.087,.11,.5),(.224,.09,-.46),(.437,.055,.4)]:
                            m.put(clip, sec+dt, g*level, p)
                pos += size
            assert pos in (0, 8)
