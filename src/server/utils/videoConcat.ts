/**
 * 视频拼接：把 N 个分镜片段接成一个成片。
 *
 * **为什么是 ffmpeg 而不是纯 JS 流拷贝**：2026-12-04 实测，纯 JS（mediabunny）
 * 只能做 `-c copy` 等价物，一旦片段的分辨率/编码不一致，它**不报错**，直接把
 * 1080x1920 的包塞进 720x1280 容器，产物播放时画面错乱。而这条流水线的两个
 * 视频模型本身就出不同分辨率（agnes 只给 720P，seedance 给 720P/1080P/4K），
 * 同一批分镜混用两个模型是常态。所以必须能重编码统一，那是 ffmpeg 的能力。
 *
 * **ffmpeg 从哪来**：随 App 打包（`tauri.conf.json::externalBin`），和 Beav
 * 同样的做法。不要求用户系统装 —— 那是本项目的红线（不依赖用户系统运行时）。
 * 解析顺序见 `resolveFfmpeg()`。
 *
 * **音画同步的坑（Easel PITFALLS.md §1 实测，本项目复核过）**：
 * AAC 编码器有固有预延迟，每段首包时间戳是负数。直接 `concat` 会让后一段的
 * 音频时间戳退回到前一段末尾之前，结果是几十毫秒的音画不同步，而且**没有任何
 * 报错**。ffmpeg 的 concat filter 会重采样对齐，但要求每段都有音轨 ——
 * 混合有无音轨的片段时必须先补静音，否则 filter 直接失败。
 */

import { spawn } from 'node:child_process';
import { existsSync, lstatSync, realpathSync, statSync, unlinkSync } from 'node:fs';
import { isAbsolute, relative, resolve, win32 } from 'node:path';

/** 拼接产物的编码基线。和 Easel `transcode_material.py` 的口径一致。 */
export const CONCAT_ENCODE_BASELINE = {
  videoCodec: 'libx264',
  crf: 23,
  preset: 'veryfast',
  audioCodec: 'aac',
  audioBitrate: '192k',
  fps: 30,
} as const;

export class VideoConcatError extends Error {
  constructor(message: string, readonly status: number = 400) {
    super(message);
    this.name = 'VideoConcatError';
  }
}

/**
 * 找 ffmpeg / ffprobe。
 *
 * 顺序：环境变量覆盖 → PATH。
 * 随包目录由 `src-tauri/src/system_binary.rs::append_app_local_runtime_dirs()`
 * 加进 Sidecar 的 PATH（它把可执行文件同目录即 externalBin 落点推进去），
 * 所以生产环境直接命中 PATH 即可，不用在这里拼资源目录 —— Sidecar 拿不到
 * `resource_dir`，那是 Rust 侧的东西。
 */
export function resolveMediaBinary(name: 'ffmpeg' | 'ffprobe', env: NodeJS.ProcessEnv = process.env): string {
  const override = env[name === 'ffmpeg' ? 'HAMUNA_FFMPEG_PATH' : 'HAMUNA_FFPROBE_PATH']?.trim();
  if (override) {
    if (!existsSync(override)) {
      throw new VideoConcatError(`${name} 的环境变量覆盖指向不存在的文件: ${override}`, 500);
    }
    return override;
  }
  return name;
}

export interface ProbeResult {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  videoCodec: string;
}

/** 跑一条命令，收集 stdout / stderr。不继承 stdio（不往 Sidecar 日志里灌 ffmpeg 进度条）。 */
function run(bin: string, args: string[], signal?: AbortSignal): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolveP, rejectP) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], signal });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.stderr?.on('data', (d: Buffer) => { stderr += d.toString(); });
    child.on('error', (err) => {
      rejectP(new VideoConcatError(
        `无法启动 ${bin}: ${err.message}。视频拼接依赖随 App 打包的 ffmpeg，`
        + '若在开发机上运行请确认 PATH 里有它。',
        500,
      ));
    });
    child.on('close', (code) => {
      if (code === 0) resolveP({ stdout, stderr });
      else rejectP(new VideoConcatError(`${bin} 退出码 ${code}: ${stderr.trim().split('\n').slice(-3).join(' | ')}`, 500));
    });
  });
}

/**
 * 读片段的时长 / 尺寸 / 有无音轨。
 *
 * 用 `ffprobe -of json` 而不是解析人读输出 —— 后者随版本变格式。
 * ffprobe 和 ffmpeg 同目录，通常一起打包。
 */
export async function probeSegment(filePath: string, signal?: AbortSignal): Promise<ProbeResult> {
  let stdout: string;
  try {
    ({ stdout } = await run(resolveMediaBinary('ffprobe'), [
      '-v', 'error',
      '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,duration',
      '-of', 'json',
      filePath,
    ], signal));
  } catch (err) {
    throw new VideoConcatError(
      `读取片段信息失败（${filePath}）：${(err as Error).message}`,
      400,
    );
  }
  let parsed: { format?: { duration?: string }; streams?: Array<Record<string, unknown>> };
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new VideoConcatError(`ffprobe 输出不是合法 JSON（${filePath}）`, 500);
  }
  const streams = parsed.streams ?? [];
  const video = streams.find((s) => s.codec_type === 'video');
  if (!video) throw new VideoConcatError(`片段里没有视频流: ${filePath}`, 400);
  const audio = streams.find((s) => s.codec_type === 'audio');
  const durationSec = Number(parsed.format?.duration ?? video.duration ?? 0);
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new VideoConcatError(`读不出片段时长: ${filePath}`, 400);
  }
  return {
    durationSec,
    width: Number(video.width ?? 0),
    height: Number(video.height ?? 0),
    hasAudio: Boolean(audio),
    videoCodec: String(video.codec_name ?? ''),
  };
}

export interface FrameExtractOptions {
  input: string;
  output: string;
  /** `'first'` / `'last'` / 从开头算的秒数。默认 `'last'`。 */
  at?: 'first' | 'last' | number;
  signal?: AbortSignal;
}

/**
 * 抽帧的 ffmpeg 参数（纯函数，单独测）。
 *
 * `last` 用 `-sseof -0.1` 而不是 `-sseof 0`：0 落在容器结尾之后，ffmpeg
 * 以 0 退出但写出 0 字节 —— 下游拿空图去 i2v，平台回「参考素材不存在」，
 * 报错长得像模型问题。0.1s 稳定，又不会跨到下一镜。
 */
export function buildFrameArgs(
  input: string,
  output: string,
  at: 'first' | 'last' | number,
): string[] {
  const seek = at === 'first'
    ? []
    : at === 'last'
      ? ['-sseof', '-0.1']
      : ['-ss', String(at)];
  return [...seek, '-i', input, '-frames:v', '1', '-y', output];
}

/**
 * 从视频里抽一帧存成图片。
 *
 * 用途是多镜头续拍的接缝：上一段的末帧当下一段 `vc i2v` 的首帧。没有这一步，
 * 每段只能各自生成，接起来就是硬切 —— 人物、光线、机位全断。
 *
 * **抽不到帧必须报错**：`-ss` 超出时长时 ffmpeg 以 0 退出、产物是空文件。
 * 静默返回空路径会让下游拿空图去 i2v，平台回「参考素材不存在」—— 报错长得
 * 像模型问题，排查会跑到错误的方向。
 */
export async function extractFrame(options: FrameExtractOptions): Promise<string> {
  const { input, output, at = 'last', signal } = options;
  if (existsSync(output)) unlinkSync(output);
  await run(resolveMediaBinary('ffmpeg'), buildFrameArgs(input, output, at), signal);
  if (!existsSync(output) || statSync(output).size === 0) {
    throw new VideoConcatError(
      `抽帧没有产出画面（${String(at)}）：时间点可能超出了视频时长，或输入没有视频流`,
      400,
    );
  }
  return output;
}

/**
 * 校验一组片段能不能拼，并把「为什么不能」说成人话。
 *
 * 这些检查的存在理由：ffmpeg 的 concat filter 对某些不一致是**静默容忍**的
 * （比如不同的 SAR），产出的文件看着正常、播放器里比例却歪了。宁可提前拒。
 */
export function validateSegments(probes: ProbeResult[]): void {
  if (probes.length < 2) {
    throw new VideoConcatError('拼接至少需要 2 个片段', 400);
  }
  const zero = probes.filter((p) => p.width <= 0 || p.height <= 0);
  if (zero.length > 0) {
    throw new VideoConcatError('有片段读不出画面尺寸，无法确定输出画幅', 400);
  }
  const aspect = (p: ProbeResult) => (p.width / p.height).toFixed(4);
  const aspects = new Set(probes.map(aspect));
  if (aspects.size > 1) {
    const detail = probes.map((p, i) => `#${i + 1} ${p.width}x${p.height}`).join(', ');
    throw new VideoConcatError(
      `片段画幅不一致（${detail}）。拼接要求所有片段宽高比相同；`
      + '分辨率不同可以自动统一，宽高比不同会裁掉画面内容，请先确认这条视频要用哪个画幅。',
      400,
    );
  }
  const withAudio = probes.filter((p) => p.hasAudio).length;
  if (withAudio > 0 && withAudio < probes.length) {
    throw new VideoConcatError(
      `${withAudio}/${probes.length} 个片段有音轨，其余没有。`
      + '混拼会让音画在无声片段处错位；请统一用同一个模型出片（带音轨的用 seedance，默片的用 agnes）。',
      400,
    );
  }
}

export interface ConcatOptions {
  /** 片段绝对路径，按播放顺序。 */
  segments: string[];
  /** 输出绝对路径。 */
  output: string;
  signal?: AbortSignal;
}

export interface ConcatResult {
  output: string;
  durationSec: number;
  segmentCount: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

/**
 * 拼接。统一分辨率后重编码，不保留原始编码参数。
 *
 * **为什么不走 `-c copy`**：那要求所有片段编码参数完全一致，而我们的片段来自
 * 不同模型、不同分辨率。`-c copy` 在这些条件下会产出时间戳错乱的文件（实测：
 * 第二段音频退回 23ms，容器直接写坏）。重编码慢一点，但结果是确定的。
 */
export async function concatVideos(options: ConcatOptions): Promise<ConcatResult> {
  const { segments, output, signal } = options;
  if (segments.length < 2) throw new VideoConcatError('拼接至少需要 2 个片段', 400);
  for (const seg of segments) {
    if (!existsSync(seg)) throw new VideoConcatError(`片段不存在: ${seg}`, 404);
  }

  const probes = await Promise.all(segments.map((s) => probeSegment(s, signal)));
  validateSegments(probes);

  const width = probes[0].width;
  const height = probes[0].height;
  const hasAudio = probes[0].hasAudio;
  const totalDuration = probes.reduce((sum, p) => sum + p.durationSec, 0);

  // 每个片段先等比缩放 + 补黑边到统一尺寸，再交给 concat filter。
  // `force_original_aspect_ratio=decrease` + `pad` 是 Easel 的口径：不拉伸，
  // 画面完整，多余的边补黑。
  const n = segments.length;
  const fps = CONCAT_ENCODE_BASELINE.fps;
  const filters: string[] = [];
  for (let i = 0; i < n; i++) {
    filters.push(
      `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,`
      + `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps}[v${i}]`,
    );
    if (hasAudio) {
      // `aresample=async=1` 把每段音频重采样到统一采样率并对齐时间轴，
      // 这是抵消 AAC 预延迟的关键。
      filters.push(`[${i}:a]aresample=async=1:first_pts=0[a${i}]`);
    }
  }
  const inputs = segments.flatMap((s) => ['-i', s]);
  const streams = Array.from({ length: n }, (_, i) => (hasAudio ? `[v${i}][a${i}]` : `[v${i}]`)).join('');
  const concatFilter = `${streams}concat=n=${n}:v=1:a=${hasAudio ? 1 : 0}[outv]${hasAudio ? '[outa]' : ''}`;
  const filterComplex = [...filters, concatFilter].join(';');

  const args = [
    '-y',
    '-v', 'error',
    ...inputs,
    '-filter_complex', filterComplex,
    '-map', '[outv]',
    ...(hasAudio ? ['-map', '[outa]'] : []),
    '-c:v', CONCAT_ENCODE_BASELINE.videoCodec,
    '-crf', String(CONCAT_ENCODE_BASELINE.crf),
    '-preset', CONCAT_ENCODE_BASELINE.preset,
    ...(hasAudio
      ? ['-c:a', CONCAT_ENCODE_BASELINE.audioCodec, '-b:a', CONCAT_ENCODE_BASELINE.audioBitrate]
      : ['-an']),
    '-movflags', '+faststart',
    output,
  ];

  // 先删旧产物再写。Easel PITFALLS §2：渲染失败时旧文件仍在，后面只查
  // 「文件存在」就会把失败伪装成 OK。删掉之后 ffmpeg 失败 = 没有文件。
  if (existsSync(output)) unlinkSync(output);

  await run(resolveMediaBinary('ffmpeg'), args, signal);

  if (!existsSync(output) || statSync(output).size === 0) {
    throw new VideoConcatError('ffmpeg 报告成功但产物为空', 500);
  }
  const produced = await probeSegment(output, signal);
  const drift = Math.abs(produced.durationSec - totalDuration);
  if (drift > Math.max(0.5, totalDuration * 0.02)) {
    throw new VideoConcatError(
      `产物时长 ${produced.durationSec.toFixed(2)}s 与片段总和 ${totalDuration.toFixed(2)}s 差 ${drift.toFixed(2)}s，`
      + '超过 2% 容差，可能有片段没接上',
      500,
    );
  }

  return {
    output,
    durationSec: produced.durationSec,
    segmentCount: n,
    width: produced.width,
    height: produced.height,
    hasAudio,
  };
}

/**
 * 把用户传的路径解析成工作区内的真实路径。
 *
 * 和 `official-tools/vision.ts::resolveWorkspaceFilePath` 同一套口径：
 * 拒 symlink、realpath 后必须落在工作区内。拼接会写文件，路径校验不能省。
 */
export function resolveWorkspaceMediaPath(rawInput: string, workspaceReal: string): string {
  const input = rawInput.trim();
  if (!input) throw new VideoConcatError('路径不能为空', 400);
  const withoutAt = input.startsWith('@') ? input.slice(1) : input;
  const candidate = isAbsolute(withoutAt) || win32.isAbsolute(withoutAt)
    ? withoutAt
    : resolve(workspaceReal, withoutAt);

  let lst;
  try {
    lst = lstatSync(candidate);
  } catch {
    throw new VideoConcatError(`文件不存在: ${input}`, 404);
  }
  if (lst.isSymbolicLink()) {
    throw new VideoConcatError(`不接受 symlink: ${input}`, 400);
  }

  const realPath = realpathSync(candidate);
  const rel = relative(workspaceReal, realPath);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new VideoConcatError(`路径必须落在当前工作区内: ${input}`, 400);
  }
  return realPath;
}
