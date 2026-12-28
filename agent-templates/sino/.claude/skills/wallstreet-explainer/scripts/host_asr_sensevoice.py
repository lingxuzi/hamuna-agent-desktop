# -*- coding: utf-8 -*-
"""真人口播 → 逐词识别 JSON（给 host_timeline.py --asr 用）。

Hamuna / Sino 适配：上游 host_timeline.py 不传 --asr 时用 faster-whisper（要另装模型）；
Hamuna 媒体运行时自带 SenseVoice（$MEDIA_RUNTIME_HOME/asr），不依赖 faster-whisper。

    $MEDIA_PYTHON host_asr_sensevoice.py <口播视频或音频> <out.asr.json> [--model-dir <asr>] [--language zh]

输出 `[{"start","end","text","words":[[token,start,end,probability],…]}]` ——
host_timeline.py 把每个 token 拆字均分起止时间后，按位置与 script.json 对齐
（识别错的同音字不影响，字幕用 script.json 的写法）。
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave

PUN = set('，。？！：；、,.?!:;…—“”"\'（）() ')


def strip_special_pairs(tokens, timestamps):
    """去掉 SenseVoice 的特殊 token（`<|zh|>`、`<|NEUTRAL|>` 之类）及其时间戳。"""
    out, stamps = [], []
    for t, ts in zip(tokens, timestamps):
        s = str(t)
        if s.startswith('<|') and s.endswith('|>'):
            continue
        out.append(s)
        stamps.append(ts)
    return out, stamps


def tokens_to_segments(tokens, timestamps, duration):
    """token 流 → host_timeline.py 的 --asr 格式。每个 token 的 end 取下一个 token 起点。"""
    words = []
    n = len(timestamps)
    for i, (tok, ts) in enumerate(zip(tokens, timestamps)):
        if not str(tok).strip():
            continue
        start = float(ts)
        end = float(timestamps[i + 1]) if i + 1 < n else float(duration)
        end = max(end, start + 0.04)
        words.append([tok, round(start, 3), round(end, 3), 1.0])
    if not words:
        return []
    segs = []
    cur = []
    for w in words:
        cur.append(w)
        if any(ch in w[0] for ch in '。！？!?.;；'):
            segs.append(cur)
            cur = []
    if cur:
        segs.append(cur)
    out = []
    for seg in segs:
        text = ''.join(w[0] for w in seg).strip()
        if not text:
            continue
        out.append({
            'start': seg[0][1],
            'end': seg[-1][2],
            'text': text,
            'words': seg,
        })
    return out


def self_check():
    tokens = ['<|zh|>', '今天', '黄金', '反而', '跌', '。', '为什么', '？']
    ts = [0.0, 0.5, 0.9, 1.3, 1.7, 2.0, 2.5, 3.2]
    toks, stamps = strip_special_pairs(tokens, ts)
    segs = tokens_to_segments(toks, stamps, 4.0)
    assert len(segs) == 2, segs
    assert segs[0]['text'] == '今天黄金反而跌。', segs
    assert segs[0]['words'][0][:3] == ['今天', 0.5, 0.9], segs
    assert segs[1]['end'] == 4.0, segs
    print('host_asr_sensevoice.py self-check ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('input', nargs='?')
    ap.add_argument('out', nargs='?')
    ap.add_argument('--model-dir', default=None)
    ap.add_argument('--language', default='zh')
    ap.add_argument('--self-check', action='store_true')
    args = ap.parse_args()
    if args.self_check:
        self_check()
        return
    if not args.input or not args.out:
        ap.error('需要 <口播视频或音频> <out.asr.json>（或 --self-check）')

    root = os.environ.get('MEDIA_RUNTIME_HOME', '')
    model_dir = args.model_dir or os.path.join(root, 'asr')
    model = os.path.join(model_dir, 'model.int8.onnx')
    tokens_path = os.path.join(model_dir, 'tokens.txt')
    for p in (model, tokens_path):
        if not os.path.exists(p):
            sys.exit(f'缺少语音识别载荷：{p}（媒体运行时未下载或缺 ASR，先到 设置 → 媒体运行时 下载）')

    import sherpa_onnx

    rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(
        model=model, tokens=tokens_path, num_threads=2, use_itn=True, language=args.language,
    )

    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'audio.wav')
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-i', args.input, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav],
            check=True,
        )
        with wave.open(wav, 'rb') as w:
            sr = w.getframerate()
            frames = w.getnframes()
            duration = frames / sr if sr else 0.0
            import numpy as np
            pcm = np.frombuffer(w.readframes(frames), dtype=np.int16).astype('float32') / 32768.0

    stream = rec.create_stream()
    stream.accept_waveform(sr, pcm)
    rec.decode_stream(stream)
    result = stream.result
    toks, stamps = strip_special_pairs(
        list(getattr(result, 'tokens', None) or []),
        list(getattr(result, 'timestamps', None) or []),
    )
    segs = tokens_to_segments(toks, stamps, duration)
    json.dump(segs, open(args.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('识别出来的（和 script.json 核对她说的字）：')
    for s in segs:
        print('  ' + s['text'])
    print(f'写出 {args.out}（{len(segs)} 段 / {len(toks)} 个 token）')


if __name__ == '__main__':
    main()
