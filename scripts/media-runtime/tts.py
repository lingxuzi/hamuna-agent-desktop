#!/usr/bin/env python3
"""媒体运行时的本地配音入口（Kokoro，离线）。

随载荷分发，由 sidecar 用 venv 解释器显式调用：

    python tts.py --list-voices
    python tts.py --text "..." --voice zf_xiaobei --out /path/to.wav

两条命令都只往 stdout 写一行 JSON，其余信息走 stderr —— 调用方只解析 stdout。
"""

import argparse
import json
import os
import sys

# 音色名的首字母是 Kokoro 的语言前缀，`Kokoro.create()` 要求 lang 与它一致。
# 中文是 `cmn`（espeak-ng 的普通话代码），不是 `zh`：phonemizer 的 espeak
# 后端只认前者，传 `zh` 会抛 language "zh" is not supported。
LANG_BY_PREFIX = {
    "a": "en-us",
    "b": "en-gb",
    "e": "es",
    "f": "fr",
    "h": "hi",
    "i": "it",
    "j": "ja",
    "p": "pt-br",
    "z": "cmn",
}
LANG_LABEL = {
    "en-us": "English (US)",
    "en-gb": "English (UK)",
    "es": "Español",
    "fr": "Français",
    "hi": "हिन्दी",
    "it": "Italiano",
    "ja": "日本語",
    "pt-br": "Português (BR)",
    "cmn": "中文",
}


def _payload_root() -> str:
    return os.path.dirname(os.path.abspath(__file__))


def _load_kokoro():
    from kokoro_onnx import Kokoro

    root = _payload_root()
    return Kokoro(
        os.path.join(root, "kokoro", "kokoro-v1.0.int8.onnx"),
        os.path.join(root, "kokoro", "voices-v1.0.bin"),
    )


def _voice_lang(voice: str) -> str:
    lang = LANG_BY_PREFIX.get(voice[:1])
    if not lang:
        raise SystemExit(f"无法判断音色 {voice} 的语言（首字母不在已知前缀表里）")
    return lang


def list_voices() -> None:
    kokoro = _load_kokoro()
    voices = []
    for name in sorted(kokoro.get_voices()):
        lang = LANG_BY_PREFIX.get(name[:1], "")
        if not lang:
            continue
        voices.append({"id": name, "label": f"{name} · {LANG_LABEL.get(lang, lang)}", "lang": lang})
    json.dump(voices, sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")


def synthesize(text: str, voice: str, out: str) -> None:
    import soundfile as sf

    kokoro = _load_kokoro()
    samples, sample_rate = kokoro.create(text, voice=voice, speed=1.0, lang=_voice_lang(voice))
    sf.write(out, samples, sample_rate)
    json.dump(
        {"output": out, "durationSeconds": round(len(samples) / sample_rate, 3)},
        sys.stdout,
        ensure_ascii=False,
    )
    sys.stdout.write("\n")


def main() -> None:
    parser = argparse.ArgumentParser(add_help=True)
    parser.add_argument("--list-voices", action="store_true")
    parser.add_argument("--text")
    parser.add_argument("--voice")
    parser.add_argument("--out")
    args = parser.parse_args()

    if args.list_voices:
        list_voices()
        return
    if not (args.text and args.voice and args.out):
        parser.error("需要 --text / --voice / --out，或 --list-voices")
    synthesize(args.text, args.voice, args.out)


if __name__ == "__main__":
    main()
