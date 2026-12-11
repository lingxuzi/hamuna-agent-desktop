/**
 * 本地语音识别（SenseVoice，离线）。
 *
 * **为什么由 Sidecar 做而不是让 Agent 直接跑脚本**：
 * 1. 输入是视频 / m4a / mp3 —— 先得用随包 ffmpeg 解成 16k 单声道 wav，
 *    而 Agent 会话的 bash PATH 里未必有 ffmpeg（随包那份只进 Sidecar 的 PATH）。
 * 2. 解释器是媒体运行时 venv 里的那个（`MEDIA_PYTHON`），不是系统 Python。
 * 3. 临时文件要落盘再清理，路径不能让 prompt 里的字符串直接决定。
 *
 * 平台：SenseVoice 走 `sherpa-onnx`，模型 int8 约 228MB，随媒体运行时载荷分发。
 * 不做流式 / 逐字时间轴：SenseVoice 只给 token 起点，段末是下一段起点推出来的
 * 近似值。要逐字对齐字幕得另做强对齐。
 */

import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { getReadyAsrRuntime, runCaptured } from './runtime';
import { resolveMediaBinary } from '../utils/videoConcat';

export class MediaAsrError extends Error {
  constructor(message: string, readonly status: number = 400) {
    super(message);
    this.name = 'MediaAsrError';
  }
}

export interface AsrSegment {
  start: number;
  end: number;
  text: string;
}

export interface AsrResult {
  backend: 'sensevoice';
  language: string;
  durationSec: number;
  text: string;
  segments: AsrSegment[];
}

function tail(text: string, limit = 800): string {
  const trimmed = text.trim();
  return trimmed.length > limit ? trimmed.slice(-limit) : trimmed;
}

function parseResult(stdout: string): AsrResult {
  const lastLine = stdout.trim().split('\n').pop() ?? '';
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(lastLine) as Record<string, unknown>;
  } catch {
    throw new MediaAsrError(`语音识别输出不是合法 JSON：${lastLine.slice(0, 200)}`, 500);
  }
  if (typeof parsed.text !== 'string' || !Array.isArray(parsed.segments)) {
    throw new MediaAsrError('语音识别输出缺少 text / segments', 500);
  }
  const segments: AsrSegment[] = [];
  for (const raw of parsed.segments) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const start = Number(item.start);
    const end = Number(item.end);
    const text = typeof item.text === 'string' ? item.text : '';
    if (!Number.isFinite(start) || !Number.isFinite(end) || !text) continue;
    segments.push({ start, end, text });
  }
  return {
    backend: 'sensevoice',
    language: typeof parsed.language === 'string' ? parsed.language : '',
    durationSec: Number.isFinite(Number(parsed.durationSec)) ? Number(parsed.durationSec) : 0,
    text: parsed.text,
    segments,
  };
}

/**
 * 转写一个音视频文件。输入必须是调用方已经校验过的**真实路径**（不做路径
 * 解析 —— 那是 admin handler 的职责，它才知道工作区边界）。
 */
export async function transcribeMedia(
  inputPath: string,
  options: { language?: string; signal?: AbortSignal } = {},
): Promise<AsrResult> {
  const runtime = getReadyAsrRuntime();
  if (!runtime) {
    throw new MediaAsrError(
      '媒体运行时还没就绪（或缺少语音识别载荷）：请到 设置 → 媒体运行时 下载 / 重新下载',
      503,
    );
  }

  const workDir = mkdtempSync(join(tmpdir(), 'hamuna-asr-'));
  const wavPath = join(workDir, 'audio.wav');
  try {
    const extract = await runCaptured(
      resolveMediaBinary('ffmpeg'),
      [
        '-y', '-v', 'error',
        '-i', inputPath,
        '-vn',
        '-ac', '1',
        '-ar', '16000',
        '-acodec', 'pcm_s16le',
        '-f', 'wav',
        wavPath,
      ],
      { timeoutMs: 120_000, signal: options.signal },
    );
    if (extract.code !== 0 || !existsSync(wavPath) || statSync(wavPath).size < 100) {
      throw new MediaAsrError(
        `读不出音轨（ffmpeg 退出码 ${extract.code}）：${tail(extract.stderr)}`,
        400,
      );
    }

    // wav 是 16k / 16-bit / 单声道，每秒 32000 字节；扣掉 44 字节 header。
    const durationSec = Math.max(0.1, (statSync(wavPath).size - 44) / 32_000);
    const timeoutMs = Math.min(30 * 60_000, 60_000 + durationSec * 5_000);

    const run = await runCaptured(
      runtime.venvPython,
      [
        runtime.asrScript,
        '--input', wavPath,
        '--model-dir', runtime.modelDir,
        '--language', options.language || 'auto',
      ],
      { timeoutMs, signal: options.signal },
    );
    if (run.code !== 0) {
      throw new MediaAsrError(
        `语音识别失败（退出码 ${run.code}）：${tail(run.stderr)}`,
        500,
      );
    }
    return parseResult(run.stdout);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
