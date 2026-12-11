#!/usr/bin/env python3
"""媒体运行时的本地语音识别入口（SenseVoice，离线）。

随载荷分发，由 sidecar 用 venv 解释器显式调用：

    python asr.py --input <16k-mono.wav> --model-dir <payload>/asr [--language auto]

只往 stdout 写一行 JSON，其余信息走 stderr —— 调用方只解析 stdout。

为什么是 SenseVoice 而不是 Whisper：中文短视频的主角是中文口播，
SenseVoice-Small 的中文准确率高于同体积 Whisper，且非自回归、CPU 上快得多。
模型是 int8 量化（约 228MB），整份随载荷离线分发 —— 运行时不再联网下模型。
"""

import argparse
import json
import os
import sys
import wave

# 只在句末标点上切段。逗号不切 —— 中文口播里逗号密度高，按逗号切会把
# 一句话拆成三四个没有信息量的短段。
END_PUNCT = set("。！？!?.;；")


def ends_sentence(token: str) -> bool:
    """这个 token 是不是句末标点。

    英文的 `.` / `!` 通常是独立 token；中文的全角句号会粘在最后一个字上
    （`"开饭时间。"`）。但 `3.14` 这种数字里的 `.` 不是句末 —— 只有
    独立标点 token 或全角句末符才算。
    """
    stripped = token.strip()
    if not stripped:
        return False
    if stripped in END_PUNCT:
        return True
    return stripped[-1] in "。！？；"


def _payload_root() -> str:
    return os.path.dirname(os.path.abspath(__file__))


def _die(message: str) -> "None":
    raise SystemExit(message)


def read_wav(path: str):
    import numpy as np

    with wave.open(path, "rb") as w:
        if w.getsampwidth() != 2:
            _die(f"需要 16-bit PCM wav，收到 {w.getsampwidth() * 8}-bit：{path}")
        sample_rate = w.getframerate()
        channels = w.getnchannels()
        frames = w.getnframes()
        pcm = np.frombuffer(w.readframes(frames), dtype=np.int16).astype("float32")
        if channels > 1:
            pcm = pcm.reshape(-1, channels).mean(axis=1)
        pcm /= 32768.0
        return sample_rate, pcm, frames / sample_rate


def join_tokens(tokens) -> str:
    return "".join(str(t) for t in tokens).strip()


def group_segments(tokens, timestamps, duration_sec: float):
    """把 token 流按句末标点截成段，返回 [{start, end, text}]。

    SenseVoice 只给每个 token 的**起始**时间。段末时间取下一段的起点，
    最后一段取音频总长 —— 这是近似值，不是强制对齐。对「下载一条视频、
    看看说了什么」足够；要做逐字字幕必须另外跑强制对齐。
    """
    if not tokens or not timestamps:
        return []
    if len(timestamps) != len(tokens):
        return []

    groups = []
    current = []
    current_start = None
    for token, ts in zip(tokens, timestamps):
        token = str(token)
        if current_start is None:
            current_start = float(ts)
        current.append(token)
        if ends_sentence(token):
            groups.append({"start": current_start, "text": join_tokens(current)})
            current = []
            current_start = None
    if current:
        groups.append({"start": current_start, "text": join_tokens(current)})

    segments = []
    for i, group in enumerate(groups):
        if not group["text"]:
            continue
        end = groups[i + 1]["start"] if i + 1 < len(groups) else duration_sec
        # 没有下一段时按音频总长收尾；末段起点若已经贴近尾部，至少给 50ms，
        # 否则 SRT 会出现 end <= start 的非法条目。
        end = max(end, group["start"] + 0.05)
        segments.append({
            "start": round(group["start"], 3),
            "end": round(end, 3),
            "text": group["text"],
        })
    return segments


def strip_lang(raw: str) -> str:
    return raw.replace("<|", "").replace("|>", "").strip()


def self_check() -> None:
    """纯函数的可执行自检 —— 不需要模型和音频，CI / 构建机都能跑。"""

    def check(tokens, timestamps, duration, expected):
        actual = group_segments(tokens, timestamps, duration)
        assert len(actual) == len(expected), (actual, expected)
        for got, want in zip(actual, expected):
            assert abs(got["start"] - want[0]) < 1e-6, (got, want)
            assert abs(got["end"] - want[1]) < 1e-6, (got, want)
            assert got["text"] == want[2], (got, want)

    check(
        ["Hello", ",", " world", ".", " Next", " sentence", "."],
        [0.0, 0.2, 0.3, 0.8, 1.0, 1.2, 1.9],
        3.0,
        [(0.0, 1.0, "Hello, world."), (1.0, 3.0, "Next sentence.")],
    )
    check(
        ["今天", "天气", "不错", "。", "适合", "出门", "！"],
        [0.5, 0.8, 1.1, 1.6, 2.0, 2.3, 2.9],
        4.0,
        [(0.5, 2.0, "今天天气不错。"), (2.0, 4.0, "适合出门！")],
    )
    # 没有标点就不硬切：整段算一段，不能为了「好看」把句子拆碎。
    check(
        ["a", " long", " sentence", " without", " stops"],
        [0.0, 0.5, 1.0, 1.5, 2.0],
        2.5,
        [(0.0, 2.5, "a long sentence without stops")],
    )
    # 数字里的点不是句末：`3.14` 不能把一句话劈成两段。
    check(
        ["Pi", " is", " 3.14", ",", " not", " 4", "."],
        [0.0, 0.2, 0.4, 0.8, 1.0, 1.2, 1.6],
        2.0,
        [(0.0, 2.0, "Pi is 3.14, not 4.")],
    )
    # 末尾标点贴着音频尾部时，end 不能 <= start（SRT 非法）。
    check(
        ["x", "."],
        [2.99, 2.995],
        3.0,
        [(2.99, 3.04, "x.")],
    )
    print("asr.py self-check ok")


def main() -> None:
    parser = argparse.ArgumentParser(add_help=True)
    parser.add_argument("--input")
    parser.add_argument("--model-dir")
    parser.add_argument(
        "--language",
        default="auto",
        choices=["auto", "zh", "en", "ja", "ko", "yue"],
    )
    parser.add_argument("--self-check", action="store_true")
    args = parser.parse_args()

    if args.self_check:
        self_check()
        return
    if not args.input:
        parser.error("需要 --input <wav>（或 --self-check）")

    model_dir = args.model_dir or os.path.join(_payload_root(), "asr")
    model = os.path.join(model_dir, "model.int8.onnx")
    tokens = os.path.join(model_dir, "tokens.txt")
    for path in (model, tokens):
        if not os.path.exists(path):
            _die(f"缺少语音识别载荷：{path}（媒体运行时载荷不完整，请重新下载）")

    import sherpa_onnx

    recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
        model=model,
        tokens=tokens,
        num_threads=2,
        use_itn=True,
        language=args.language,
    )

    sample_rate, samples, duration_sec = read_wav(args.input)
    stream = recognizer.create_stream()
    stream.accept_waveform(sample_rate, samples)
    recognizer.decode_stream(stream)
    result = stream.result

    token_list = list(getattr(result, "tokens", None) or [])
    timestamp_list = list(getattr(result, "timestamps", None) or [])
    segments = group_segments(token_list, timestamp_list, duration_sec)

    payload = {
        "backend": "sensevoice",
        "language": strip_lang(str(getattr(result, "lang", "") or "")),
        "durationSec": round(duration_sec, 3),
        "text": str(getattr(result, "text", "") or "").strip(),
        "segments": segments,
    }
    json.dump(payload, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
