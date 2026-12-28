// Edge TTS MCP Tool — Free text-to-speech using Microsoft Edge's online TTS API
// Self-implemented WebSocket protocol (no npm dependency)
// In-process MCP server (same pattern as gemini-image-tool)

// SDK + zod loaded lazily inside createEdgeTtsServer() via dynamic import.
// configureEdgeTts is a plain export that builtin-mcp-meta.ts references
// via a lazy proxy — no eager SDK eval. No validate() (free service).
import { existsSync , writeFileSync } from 'fs';
import { ensureGitignorePattern } from '../utils/gitignore';
import { join } from 'path';
import { homedir } from 'os';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as tls from 'tls';
import { ensureDirSync } from '../utils/fs-utils';
import { cancellableFetch } from '../utils/cancellation';
import { getCurrentTurnSignal } from '../utils/turn-abort';

// MCP Tool Result type (matches @modelcontextprotocol/sdk/types.js CallToolResult)
type CallToolResult = {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

// ============= Constants & Types =============

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
// 2026-10 起 Edge TTS 只认 v2 token（版本号前缀 `2-`）：旧版 `1-` + 纯 SHA256
// token 在 WebSocket 升级时被微软直接 403。见下方 DRM Token 节。
const SEC_MS_GEC_VERSION = '2-143.0.3650.75';
const BASE_URL = 'speech.platform.bing.com';
const WSS_URL = `wss://${BASE_URL}/consumer/speech/synthesize/readaloud/edge/v1`;
const VOICES_URL = `https://${BASE_URL}/consumer/speech/synthesize/readaloud/voices/list`;

// Windows epoch offset: seconds between 1601-01-01 and 1970-01-01
const WINDOWS_EPOCH_OFFSET = 11644473600n;
const TICKS_PER_SECOND = 10000000n;

const MAX_TEXT_LENGTH = 10000;
const MAX_CHUNK_BYTES = 3000; // conservative limit, leave room for SSML tags
const WS_TIMEOUT_MS = 30000;

/** Shared defaults: the MCP tool config and the `hamuna tts` admin path must agree. */
export const EDGE_TTS_DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural';
export const EDGE_TTS_DEFAULT_RATE = '0%';
export const EDGE_TTS_DEFAULT_VOLUME = '0%';
export const EDGE_TTS_DEFAULT_PITCH = '+0Hz';
export const EDGE_TTS_DEFAULT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

export interface EdgeTtsVoiceOption {
  id: string;
  label: string;
  lang: string;
}

function mimeFromExt(ext: string): string {
  const mimeTypes: Record<string, string> = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    webm: 'audio/webm',
  };
  return mimeTypes[ext] || 'audio/mpeg';
}

// ============= Configuration =============

interface EdgeTtsConfig {
  defaultVoice: string;
  defaultRate: string;
  defaultVolume: string;
  defaultPitch: string;
  defaultOutputFormat: string;
  workspace?: string;
}

let edgeTtsConfig: EdgeTtsConfig | null = null;

export function setEdgeTtsConfig(cfg: EdgeTtsConfig): void {
  edgeTtsConfig = cfg;
  console.log(`[edge-tts] Config set: voice=${cfg.defaultVoice}, format=${cfg.defaultOutputFormat}`);
}

export function getEdgeTtsConfig(): EdgeTtsConfig | null {
  return edgeTtsConfig;
}

export function clearEdgeTtsConfig(): void {
  edgeTtsConfig = null;
  console.log('[edge-tts] Config cleared');
}

// ============= Directories =============

function getGeneratedAudioDir(): string {
  const workspace = edgeTtsConfig?.workspace;
  const dir = workspace
    ? join(workspace, 'hamuna_files', 'generated_audio')
    : join(homedir(), '.hamuna', 'generated_audio');
  if (!existsSync(dir)) {
    ensureDirSync(dir);
    if (workspace) ensureGitignorePattern(workspace, 'hamuna_files/');
  }
  return dir;
}

// ============= Format Helpers =============

function getExtFromFormat(format: string): string {
  if (format.includes('mp3') || format.includes('mpeg')) return 'mp3';
  if (format.includes('webm')) return 'webm';
  if (format.includes('ogg')) return 'ogg';
  if (format.includes('wav') || format.includes('pcm')) return 'wav';
  return 'mp3';
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

// ============= DRM Token (Sec-MS-GEC v2) =============
//
// v2 token 形状 `<16 hex CS64>-<64 hex 自定义 SHA256>`。它**不是**标准 SHA256：
// 轮常量、初始状态、消息前缀（57 字节 0）都改过，再与 CS64 混合哈希。照
// rany2/edge-tts 的 drm.py 直译（BigInt 保持位运算一致）；每次合成前只跑一次。
// 网上拿标准 hashlib 算的 v2 token 也是 403，别"优化"回标准 SHA256。

const U32 = 0xffffffffn;
const U32_64 = 0x100000001n;

const SHA256_INITIAL = [0x6a09e667n, 0xbb67ae85n, 0x3c6ef372n, 0xa54ff53an, 0x510e527fn, 0x9b05688cn, 0x1f83d9abn, 0x5be0cd19n];
const SHA256_STATE = [0xfd9fbea2n, 0x91243ce7n, 0xbe499094n, 0xcd2e1e0an, 0x6c006f49n, 0x04bd35abn, 0xfeb0a7e4n, 0x03effbd2n];
const SHA256_SCHEDULE = [0xeb24bf9en, 0x1558691fn, 0xa0c09ee2n, 0x0cfa32ban, 0xa622ee8cn, 0xd1dd9491n, 0xc0dd25a0n, 0xf9e70ab6n, 0xf0c31573n, 0x7058ce4en, 0x7188e606n, 0x00e5ab33n, 0xd258b060n, 0x72766564n];
const SHA256_ROUND_CONSTANTS = [
  0x428a2f98n, 0x71374491n, 0xb5c0fbcfn, 0xe9b5dba5n, 0x3956c25bn, 0x59f111f1n, 0x923f82a4n, 0xab1c5ed5n,
  0xd807aa98n, 0x12835b01n, 0x243185ben, 0x550c7dc3n, 0x72be5d74n, 0x80deb1fen, 0x9bdc06a7n, 0xc19bf174n,
  0xe49b69c1n, 0xefbe4786n, 0x0fc19dc6n, 0x240ca1ccn, 0x2de92c6fn, 0x4a7484aan, 0x5cb0a9dcn, 0x76f988dan,
  0x983e5152n, 0xa831c66dn, 0xb00327c8n, 0xbf597fc7n, 0xc6e00bf3n, 0xd5a79147n, 0x06ca6351n, 0x14292967n,
  0x27b70a85n, 0x2e1b2138n, 0x4d2c6dfcn, 0x53380d13n, 0x650a7354n, 0x766a0abbn, 0x81c2c92en, 0x92722c85n,
  0xa2bfe8a1n, 0xa81a664bn, 0xc24b8b70n, 0xc76c51a3n, 0xd192e819n, 0xd6990624n, 0xf40e3585n, 0x106aa070n,
  0x19a4c116n, 0x1e376c08n, 0x2748774cn, 0x34b0bcb5n, 0x391c0cb3n, 0x4ed8aa4an, 0x5b9cca4fn, 0x682e6ff3n,
  0x748f82een, 0x78a5636fn, 0x84c87814n, 0x8cc70208n, 0x90befffan, 0xa4506cebn, 0xbef9a3f7n, 0xc67178f2n,
];
const SHA256_ADJUSTMENT = 0xc9dc06a7n;
const SHA256_BLOCK_CONSTANTS = SHA256_ROUND_CONSTANTS.map((c, i) => (i === 14 ? SHA256_ADJUSTMENT : c));
const SHA256_SIGMA0_ADJUSTMENT = 0x059c0b80n;
const SHA256_SIGMA1_ADJUSTMENT = 0x000b92c0n;

const CS64_COEFFICIENTS: Array<[bigint, bigint]> = [
  [0xe82e91b1n, 0xb32700d0n], [0x44de24c6n, 0x88dff51dn], [0x3beb65bcn, 0x29514038n],
  [0xc89c5933n, 0xb328cbdfn], [0x8d1ec211n, 0xd405b4d5n], [0x314ef5d5n, 0x26e55f3cn],
  [0xe92491b1n, 0x607801c6n], [0xf0a5b9d5n, 0x82b2c1fbn], [0x06064cf3n, 0xfa51a3dan],
  [0xda79fa60n, 0x207cc464n], [0xbed20560n, 0x3c3c74f3n], [0x89f9c9f8n, 0xd2d14b61n],
  [0x35fa38c6n, 0xbb04a2c1n], [0xcb49e3c6n, 0xc5626167n],
];
const CS64_FACTOR = 0x82893933n;
const CS64_ADJUSTMENT0 = 0xf2f90b1an;
const CS64_ADJUSTMENT1 = 0x0b1a0000n;

function rol16(value: bigint): bigint {
  const v = value & U32;
  return ((v << 16n) | (v >> 16n)) & U32;
}

function sigma0Small(value: bigint): bigint {
  return ((value >> 7n) ^ (value << 25n) ^ (value >> 18n) ^ (value << 14n) ^ (value >> 3n)) & U32;
}

function sigma1Small(value: bigint): bigint {
  return ((value >> 17n) ^ (value << 15n) ^ (value >> 19n) ^ (value << 13n) ^ (value >> 10n)) & U32;
}

function sha256Rounds(
  state: readonly bigint[],
  words: readonly bigint[],
  firstRound = 0,
): bigint[] {
  let [a, b, c, d, e, f, g, h] = state;
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  const aligned = Math.min(64, Math.floor((firstRound + 7) / 8) * 8);

  for (let index = firstRound; index < aligned; index++) {
    const rotE = e * U32_64;
    const rotA = a * U32_64;
    const t1 =
      h +
      ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) +
      (g ^ (e & (f ^ g))) +
      constants[index] +
      words[index];
    const t2 = ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((a & b) | (c & (a | b)));
    [a, b, c, d, e, f, g, h] = [(t1 + t2) & U32, a, b, c, (d + t1) & U32, e, f, g];
  }

  for (let index = aligned; index < 64; index += 8) {
    let rotE = e * U32_64;
    let rotA = a * U32_64;
    let t1 =
      h + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (g ^ (e & (f ^ g))) + constants[index] + words[index];
    d = (d + t1) & U32;
    h = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((a & b) | (c & (a | b)))) & U32;

    rotE = d * U32_64;
    rotA = h * U32_64;
    t1 = g + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (f ^ (d & (e ^ f))) + constants[index + 1] + words[index + 1];
    c = (c + t1) & U32;
    g = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((h & a) | (b & (h | a)))) & U32;

    rotE = c * U32_64;
    rotA = g * U32_64;
    t1 = f + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (e ^ (c & (d ^ e))) + constants[index + 2] + words[index + 2];
    b = (b + t1) & U32;
    f = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((g & h) | (a & (g | h)))) & U32;

    rotE = b * U32_64;
    rotA = f * U32_64;
    t1 = e + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (d ^ (b & (c ^ d))) + constants[index + 3] + words[index + 3];
    a = (a + t1) & U32;
    e = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((f & g) | (h & (f | g)))) & U32;

    rotE = a * U32_64;
    rotA = e * U32_64;
    t1 = d + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (c ^ (a & (b ^ c))) + constants[index + 4] + words[index + 4];
    h = (h + t1) & U32;
    d = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((e & f) | (g & (e | f)))) & U32;

    rotE = h * U32_64;
    rotA = d * U32_64;
    t1 = c + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (b ^ (h & (a ^ b))) + constants[index + 5] + words[index + 5];
    g = (g + t1) & U32;
    c = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((d & e) | (f & (d | e)))) & U32;

    rotE = g * U32_64;
    rotA = c * U32_64;
    t1 = b + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (a ^ (g & (h ^ a))) + constants[index + 6] + words[index + 6];
    f = (f + t1) & U32;
    b = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((c & d) | (e & (c | d)))) & U32;

    rotE = f * U32_64;
    rotA = b * U32_64;
    t1 = a + ((rotE >> 6n) ^ (rotE >> 11n) ^ (rotE >> 25n)) + (h ^ (f & (g ^ h))) + constants[index + 7] + words[index + 7];
    e = (e + t1) & U32;
    a = (t1 + ((rotA >> 2n) ^ (rotA >> 13n) ^ (rotA >> 22n)) + ((b & c) | (d & (b | c)))) & U32;
  }
  return [a, b, c, d, e, f, g, h];
}

function expandSha256Schedule(words: bigint[], firstWord = 16): void {
  for (let index = firstWord; index < 64; index++) {
    const x = words[index - 2];
    const y = words[index - 15];
    const s1 = (x >> 17n) ^ (x << 15n) ^ (x >> 19n) ^ (x << 13n) ^ (x >> 10n);
    const s0 = (y >> 7n) ^ (y << 25n) ^ (y >> 18n) ^ (y << 14n) ^ (y >> 3n);
    words.push((s1 + words[index - 7] + s0 + words[index - 16]) & U32);
  }
}

function sha256Init(head: Buffer): bigint[] {
  const words: bigint[] = [
    ...Array<bigint>(14).fill(0n),
    BigInt((head[0] << 16) | (head[1] << 8) | head[2]),
    BigInt(head.readUInt32BE(3)),
  ];
  for (let index = 16; index < 30; index++) {
    let value = SHA256_SCHEDULE[index - 16];
    if (index - 2 >= 14) {
      value += index === 16 ? sigma1Small(words[index - 2]) ^ SHA256_SIGMA1_ADJUSTMENT : sigma1Small(words[index - 2]);
    }
    if (index - 7 >= 14) value += words[index - 7];
    if (index - 15 >= 14) {
      value += index === 29 ? sigma0Small(words[index - 15]) ^ SHA256_SIGMA0_ADJUSTMENT : sigma0Small(words[index - 15]);
    }
    words.push(value & U32);
  }
  words.push(
    (sigma1Small(words[28]) +
      words[23] +
      sigma0Small(words[15]) +
      words[14] +
      SHA256_ADJUSTMENT -
      SHA256_ROUND_CONSTANTS[14]) &
      U32,
  );
  expandSha256Schedule(words, 31);
  const working = sha256Rounds(SHA256_STATE, words, 14);
  return SHA256_INITIAL.map((x, i) => (x + working[i]) & U32);
}

function tokenSha256(data: Buffer): Buffer {
  const length = 57 + data.length;
  const padZeros = (55 - length) % 64;
  const tail = Buffer.alloc(1 + ((padZeros % 64) + 64) % 64 + 8);
  tail[0] = 0x80;
  tail.writeBigUInt64BE(BigInt(length) * 8n, tail.length - 8);
  const padded = Buffer.concat([data.subarray(7), tail]);
  let state = sha256Init(data.subarray(0, 7));
  for (let offset = 0; offset < padded.length; offset += 64) {
    const words: bigint[] = [];
    for (let i = 0; i < 16; i++) words.push(BigInt(padded.readUInt32BE(offset + i * 4)));
    expandSha256Schedule(words);
    const working = sha256Rounds(state, words);
    state = state.map((x, i) => (x + working[i]) & U32);
  }
  const out = Buffer.alloc(32);
  state.forEach((w, i) => out.writeUInt32BE(Number(w), i * 4));
  return out;
}

function cs64Digest(data: Buffer, digest: Buffer): [bigint, bigint] {
  const keyA = BigInt(digest.readUInt32LE(0) | 1);
  const keyB = BigInt(digest.readUInt32LE(4) | 1);
  const factors = [(keyA * CS64_FACTOR) & U32, (keyB * CS64_FACTOR) & U32];
  const terms = CS64_COEFFICIENTS.map(([coef], i) => (coef * factors[i % 2]) & U32);
  const offsets = CS64_COEFFICIENTS.map(([, off]) => off);

  const raw = Buffer.concat([Buffer.from([0]), data]);
  const paddedLen = raw.length + ((4 - (raw.length % 4)) % 4);
  const padded = Buffer.alloc(paddedLen);
  raw.copy(padded);
  const wordCount = paddedLen / 4;
  const words: bigint[] = [];
  for (let i = 0; i < wordCount; i++) words.push(BigInt(padded.readUInt32LE(i * 4)));
  if (words.length % 2) words.push(0n);

  words.forEach((word, index) => {
    let term = word * (index % 2 === 0 ? keyA : keyB);
    let offset = rol16(word) * (index % 2 === 0 ? 0xef0569fbn : 0xc31713dbn);
    if (index === 0) {
      term += CS64_ADJUSTMENT0 * factors[0];
      offset += CS64_ADJUSTMENT1;
    }
    terms.push(term & U32);
    offsets.push(offset & U32);
  });

  let swapAcc = 0n;
  let swapLast = 0n;
  let state = 0n;
  let acc = 0n;
  for (let index = 0; index < terms.length; index += 2) {
    const x = terms[index];
    const y = terms[index + 1];
    let t = rol16((offsets[index] + x) & U32);
    let q = (t * 0x76f50f34n) & U32;
    swapAcc += (rol16(q) * 0xc3efea97n + q) & U32;
    t = rol16((offsets[index + 1] + y) & U32);
    q = (t * 0x1881ce3cn) & U32;
    swapLast = (rol16(q) * 0x35bd1ec9n + q) & U32;
    swapAcc = (swapAcc + swapLast) & U32;

    state = (state * keyA + x) & U32;
    state = (rol16(state) * 0xcf98b111n) & U32;
    state = (rol16(state) * 0x87085b9fn) & U32;
    state = (rol16(state) * 0x12ceb96dn) & U32;
    state = (rol16(state) * 0x257e1d83n) & U32;
    acc += state;
    t = (state * keyB + y) & U32;
    t = (rol16(t) * 0xa27416f5n) & U32;
    t = (rol16(t) * 0xd38396ffn) & U32;
    state = (rol16((rol16(t) * 0x7c932b89n) & U32) * 0xbfa49f69n) & U32;
    acc = (acc + state) & U32;
  }
  return [swapLast ^ state, swapAcc ^ acc];
}

/** 导出供单测钉住位运算结果（外部无副作用）。 */
export function generateSecMsGecToken(unixSeconds: number = Date.now() / 1000): string {
  let ticks = unixSeconds + Number(WINDOWS_EPOCH_OFFSET);
  ticks -= ticks % 300;
  ticks *= Number(TICKS_PER_SECOND);
  const strToHash = Buffer.from(`${ticks.toFixed(0)}${TRUSTED_CLIENT_TOKEN}`, 'ascii');
  const digest = tokenSha256(strToHash);
  const [csA, csB] = cs64Digest(strToHash, digest);
  const cs64 = Buffer.alloc(8);
  cs64.writeUInt32LE(Number(csA), 0);
  cs64.writeUInt32LE(Number(csB), 4);
  return `${cs64.toString('hex').toUpperCase()}-${digest.toString('hex').toUpperCase()}`;
}

// ============= SSML Builder =============

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSsml(text: string, voice: string, rate: string, volume: string, pitch: string): string {
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='${escapeXml(voice)}'><prosody pitch='${escapeXml(pitch)}' rate='${escapeXml(rate)}' volume='${escapeXml(volume)}'>${escapeXml(text)}</prosody></voice></speak>`;
}

/** Split a single oversized segment by character count (hard split at word/char boundaries) */
function hardSplitSegment(segment: string): string[] {
  const result: string[] = [];
  let start = 0;
  while (start < segment.length) {
    let end = start + 1;
    while (end < segment.length && Buffer.byteLength(segment.slice(start, end + 1), 'utf8') <= MAX_CHUNK_BYTES) {
      end++;
    }
    result.push(segment.slice(start, end));
    start = end;
  }
  return result;
}

function splitTextForSsml(text: string): string[] {
  const sentences = text.split(/(?<=[。！？.!?\n])/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    const combined = current + s;
    if (Buffer.byteLength(combined, 'utf8') > MAX_CHUNK_BYTES && current) {
      chunks.push(current);
      current = s;
    } else {
      current = combined;
    }
  }
  if (current) chunks.push(current);

  // Secondary pass: hard-split any chunk that still exceeds the limit
  const result: string[] = [];
  for (const chunk of chunks) {
    if (Buffer.byteLength(chunk, 'utf8') > MAX_CHUNK_BYTES) {
      result.push(...hardSplitSegment(chunk));
    } else {
      result.push(chunk);
    }
  }

  return result.length > 0 ? result : [text];
}

// ============= WebSocket Client =============
// Bun's global WebSocket does not support custom HTTP headers.
// Edge TTS requires Origin + User-Agent headers in the upgrade request.
// This minimal client implements WebSocket framing over node:tls.

function buildWsHeaders(): Record<string, string> {
  const muid = randomBytes(16).toString('hex').toUpperCase();
  return {
    Pragma: 'no-cache',
    'Cache-Control': 'no-cache',
    Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Accept-Language': 'en-US,en;q=0.9',
    Cookie: `muid=${muid};`,
  };
}

class EdgeWebSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string | ArrayBuffer }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;

  private socket: tls.TLSSocket | null = null;
  private buf = Buffer.alloc(0);
  private upgraded = false;
  private closed = false;

  constructor(urlStr: string) {
    const url = new URL(urlStr);
    const host = url.hostname;
    const path = `${url.pathname}${url.search}`;
    const wsKey = randomBytes(16).toString('base64');

    const socket = tls.connect({ host, port: 443, servername: host }, () => {
      const lines = [
        `GET ${path} HTTP/1.1`,
        `Host: ${host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${wsKey}`,
        'Sec-WebSocket-Version: 13',
        ...Object.entries(buildWsHeaders()).map(([k, v]) => `${k}: ${v}`),
        '',
        '',
      ];
      socket.write(lines.join('\r\n'));
    });

    this.socket = socket;

    socket.on('data', (chunk: Buffer) => {
      this.buf = Buffer.concat([this.buf, chunk]);

      if (!this.upgraded) {
        const idx = this.buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const httpResp = this.buf.subarray(0, idx).toString();
        this.buf = this.buf.subarray(idx + 4);

        if (!httpResp.startsWith('HTTP/1.1 101')) {
          const m = httpResp.match(/HTTP\/1\.\d (\d+)/);
          this.onerror?.({ message: `WebSocket upgrade failed: HTTP ${m?.[1] ?? 'unknown'}` });
          socket.destroy();
          return;
        }

        // Validate Sec-WebSocket-Accept per RFC 6455 Section 4.2.2
        const expectedAccept = createHash('sha1')
          .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
          .digest('base64');
        const acceptMatch = httpResp.match(/Sec-WebSocket-Accept:\s*(.+)/i);
        if (!acceptMatch || acceptMatch[1].trim() !== expectedAccept) {
          this.onerror?.({ message: 'WebSocket upgrade failed: invalid Sec-WebSocket-Accept' });
          socket.destroy();
          return;
        }

        this.upgraded = true;
        this.onopen?.();
      }

      this.drainFrames();
    });

    socket.on('error', (err: Error) => {
      if (!this.closed) this.onerror?.({ message: err.message });
    });

    socket.on('close', () => {
      if (!this.closed) {
        this.closed = true;
        this.onclose?.({ code: 1006, reason: '' });
      }
    });
  }

  send(data: string): void {
    this.writeFrame(0x01, Buffer.from(data, 'utf8'));
  }

  close(): void {
    if (!this.closed) {
      this.writeFrame(0x08, Buffer.alloc(0));
      this.closed = true;
      setTimeout(() => this.socket?.destroy(), 1000);
    }
  }

  // ── Frame parsing ──────────────────────────────────────────

  private drainFrames(): void {
    for (;;) {
      if (this.buf.length < 2) return;

      const b0 = this.buf[0];
      const b1 = this.buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let off = 2;

      if (payloadLen === 126) {
        if (this.buf.length < 4) return;
        payloadLen = this.buf.readUInt16BE(2);
        off = 4;
      } else if (payloadLen === 127) {
        if (this.buf.length < 10) return;
        payloadLen = this.buf.readUInt32BE(2) * 0x1_0000_0000 + this.buf.readUInt32BE(6);
        off = 10;
      }

      if (masked) off += 4;
      if (this.buf.length < off + payloadLen) return;

      let payload = this.buf.subarray(off, off + payloadLen);
      if (masked) {
        const mk = this.buf.subarray(off - 4, off);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mk[i & 3];
      }

      this.buf = this.buf.subarray(off + payloadLen);

      // Fragmented messages not supported — log and skip
      if (!fin && (opcode === 0x01 || opcode === 0x02)) {
        console.warn('[edge-tts] Received fragmented WebSocket frame, data may be lost');
        continue;
      }
      if (opcode === 0x00) {
        console.warn('[edge-tts] Received continuation frame (not supported)');
        continue;
      }

      if (opcode === 0x01 && fin) {
        // Text frame
        this.onmessage?.({ data: payload.toString('utf8') });
      } else if (opcode === 0x02 && fin) {
        // Binary frame — copy to standalone ArrayBuffer
        const ab = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
        this.onmessage?.({ data: ab });
      } else if (opcode === 0x08) {
        // Close frame
        this.closed = true;
        const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
        const reason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
        this.onclose?.({ code, reason });
        this.socket?.destroy();
        return;
      } else if (opcode === 0x09) {
        // Ping → pong
        this.writeFrame(0x0a, payload instanceof Buffer ? payload : Buffer.from(payload));
      }
    }
  }

  // ── Frame writing (client frames are always masked per RFC 6455) ──

  private writeFrame(opcode: number, payload: Buffer): void {
    if (!this.socket) return;

    const mask = randomBytes(4);
    const masked = Buffer.from(payload);
    for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i & 3];

    let hdr: Buffer;
    if (payload.length < 126) {
      hdr = Buffer.allocUnsafe(6);
      hdr[0] = 0x80 | opcode;
      hdr[1] = 0x80 | payload.length;
      mask.copy(hdr, 2);
    } else if (payload.length < 0x10000) {
      hdr = Buffer.allocUnsafe(8);
      hdr[0] = 0x80 | opcode;
      hdr[1] = 0x80 | 126;
      hdr.writeUInt16BE(payload.length, 2);
      mask.copy(hdr, 4);
    } else {
      hdr = Buffer.allocUnsafe(14);
      hdr[0] = 0x80 | opcode;
      hdr[1] = 0x80 | 127;
      hdr.writeUInt32BE(0, 2);
      hdr.writeUInt32BE(payload.length, 6);
      mask.copy(hdr, 10);
    }

    this.socket.write(Buffer.concat([hdr, masked]));
  }
}

// ============= WebSocket Synthesis =============

function isoTimestamp(): string {
  return new Date().toISOString();
}

function buildWsUrl(connectionId: string): string {
  const token = generateSecMsGecToken();
  return `${WSS_URL}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${token}&Sec-MS-GEC-Version=${encodeURIComponent(SEC_MS_GEC_VERSION)}&ConnectionId=${connectionId}`;
}

function extractAudioFromBinary(data: ArrayBuffer): Uint8Array | null {
  if (data.byteLength < 2) return null;
  const view = new DataView(data);
  const headerLen = view.getUint16(0, false); // big-endian
  const headerEnd = 2 + headerLen;
  if (headerEnd > data.byteLength) return null;
  const headerText = new TextDecoder().decode(new Uint8Array(data, 2, headerLen));
  if (!headerText.includes('Path:audio')) return null;
  return new Uint8Array(data, headerEnd);
}

async function synthesizeChunk(params: {
  text: string;
  voice: string;
  rate: string;
  volume: string;
  pitch: string;
  outputFormat: string;
}): Promise<Buffer> {
  const connectionId = randomUUID().replace(/-/g, '');
  const wsUrl = buildWsUrl(connectionId);

  return new Promise<Buffer>((resolve, reject) => {
    const audioChunks: Uint8Array[] = [];
    let settled = false;
    let turnEndReceived = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        reject(new Error('WebSocket synthesis timed out after 30s'));
      }
    }, WS_TIMEOUT_MS);

    const ws = new EdgeWebSocket(wsUrl);

    ws.onopen = () => {
      // 1. Send speech.config
      const configPayload = JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: {
                sentenceBoundaryEnabled: 'false',
                wordBoundaryEnabled: 'false',
              },
              outputFormat: params.outputFormat,
            },
          },
        },
      });

      const configMsg = [
        `X-Timestamp:${isoTimestamp()}`,
        'Content-Type:application/json; charset=utf-8',
        'Path:speech.config',
        '',
        configPayload,
      ].join('\r\n');

      ws.send(configMsg);

      // 2. Send SSML
      const ssml = buildSsml(params.text, params.voice, params.rate, params.volume, params.pitch);
      const ssmlMsg = [
        `X-RequestId:${connectionId}`,
        `X-Timestamp:${isoTimestamp()}`,
        'Content-Type:application/ssml+xml',
        'Path:ssml',
        '',
        ssml,
      ].join('\r\n');

      ws.send(ssmlMsg);
    };

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        // Text message — check for turn.end
        if (event.data.includes('Path:turn.end')) {
          turnEndReceived = true;
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            ws.close();
            resolve(Buffer.concat(audioChunks));
          }
        }
      } else if (event.data instanceof ArrayBuffer) {
        // Binary message — extract audio data
        const audio = extractAudioFromBinary(event.data);
        if (audio && audio.byteLength > 0) {
          audioChunks.push(audio);
        }
      }
    };

    ws.onerror = (event) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`WebSocket error: ${event.message || 'connection failed'}`));
      }
    };

    ws.onclose = (event) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        if (turnEndReceived && audioChunks.length > 0) {
          resolve(Buffer.concat(audioChunks));
        } else {
          reject(
            new Error(
              `WebSocket closed before synthesis completed: code=${event.code} reason=${event.reason || 'unknown'}`
            )
          );
        }
      }
    };
  });
}

/** Only MP3 raw bitstreams can be safely byte-concatenated; container formats (OGG/WebM) cannot */
function formatSupportsConcatenation(outputFormat: string): boolean {
  return outputFormat.includes('mp3') || outputFormat.includes('mpeg');
}

async function synthesize(params: {
  text: string;
  voice: string;
  rate: string;
  volume: string;
  pitch: string;
  outputFormat: string;
}): Promise<Buffer> {
  // For non-MP3 formats (OGG/WebM), skip chunking — send full text in a single WS connection
  if (!formatSupportsConcatenation(params.outputFormat)) {
    return synthesizeChunk(params);
  }

  const chunks = splitTextForSsml(params.text);

  if (chunks.length === 1) {
    return synthesizeChunk({ ...params, text: chunks[0] });
  }

  // Multiple chunks: synthesize each sequentially, then concatenate (MP3 only)
  console.log(`[edge-tts] Splitting text into ${chunks.length} chunks for synthesis`);
  const buffers: Buffer[] = [];
  for (let i = 0; i < chunks.length; i++) {
    console.log(`[edge-tts] Synthesizing chunk ${i + 1}/${chunks.length} (${Buffer.byteLength(chunks[i], 'utf8')} bytes)`);
    const buf = await synthesizeChunk({ ...params, text: chunks[i] });
    buffers.push(buf);
  }
  return Buffer.concat(buffers);
}

// ============= Voices API =============

interface Voice {
  Name: string;
  ShortName: string;
  Gender: string;
  Locale: string;
  FriendlyName: string;
  Status: string;
  SuggestedCodec: string;
  VoiceTag: Record<string, string>;
}

let voicesCache: { voices: Voice[]; timestamp: number } | null = null;
const CACHE_TTL = 10 * 60 * 1000;

async function fetchVoices(): Promise<Voice[]> {
  if (voicesCache && Date.now() - voicesCache.timestamp < CACHE_TTL) {
    return voicesCache.voices;
  }
  const url = `${VOICES_URL}?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`;
  // Pattern 1: 30s cap on remote Edge TTS voices API. Cached for 10 min so
  // this only fires on cold cache; without a bound we'd hang the tool turn
  // indefinitely if Microsoft's endpoint stalls.
  // Pattern 1 follow-up: parent signal = active turn so stop releases this
  // even before the 30s ceiling.
  const res = await cancellableFetch(url, undefined, {
    timeoutMs: 30_000,
    parentSignal: getCurrentTurnSignal(),
  });
  if (!res.ok) {
    throw new Error(`Voices API returned ${res.status}: ${await res.text().catch(() => '')}`);
  }
  const voices = (await res.json()) as Voice[];
  voicesCache = { voices, timestamp: Date.now() };
  return voices;
}

/** Edge neural voices in the settings-dropdown shape. Chinese voices sort first. */
export async function listEdgeTtsVoices(filter?: { language?: string; gender?: string }): Promise<EdgeTtsVoiceOption[]> {
  let voices = await fetchVoices();
  if (filter?.language) {
    const lang = filter.language.toLowerCase();
    voices = voices.filter((v) => v.Locale.toLowerCase().startsWith(lang));
  }
  if (filter?.gender) {
    const gender = filter.gender.toLowerCase();
    voices = voices.filter((v) => v.Gender.toLowerCase() === gender);
  }
  const options = voices.map((v) => ({
    id: v.ShortName,
    label: v.FriendlyName
      .replace(/^Microsoft\s+/i, '')
      .replace(/\s+Online\s+\(Natural\)/i, '')
      .trim() || v.ShortName,
    lang: v.Locale,
  }));
  options.sort((a, b) => {
    const az = a.lang.startsWith('zh') ? 0 : 1;
    const bz = b.lang.startsWith('zh') ? 0 : 1;
    return az !== bz ? az - bz : a.lang.localeCompare(b.lang) || a.label.localeCompare(b.label);
  });
  return options;
}

/** Synthesize speech to an MP3/WebM/OGG buffer for `hamuna tts` (shared with the MCP tool). */
export async function synthesizeEdgeAudio(params: {
  text: string;
  voice?: string;
  rate?: string;
  volume?: string;
  pitch?: string;
  outputFormat?: string;
}): Promise<{ audio: Buffer; format: string; mimeType: string }> {
  const outputFormat = params.outputFormat || EDGE_TTS_DEFAULT_FORMAT;
  const audio = await synthesize({
    text: params.text,
    voice: params.voice || EDGE_TTS_DEFAULT_VOICE,
    rate: params.rate || EDGE_TTS_DEFAULT_RATE,
    volume: params.volume || EDGE_TTS_DEFAULT_VOLUME,
    pitch: params.pitch || EDGE_TTS_DEFAULT_PITCH,
    outputFormat,
  });
  const format = getExtFromFormat(outputFormat);
  return { audio, format, mimeType: mimeFromExt(format) };
}

// ============= Tool Handlers =============

async function textToSpeechHandler(input: {
  text: string;
  voice?: string;
  rate?: string;
  volume?: string;
  pitch?: string;
}): Promise<CallToolResult> {
  if (!edgeTtsConfig) {
    return {
      content: [{ type: 'text', text: 'Error: Edge TTS is not configured. Please enable it in Settings.' }],
      isError: true,
    };
  }

  const { text, voice, rate, volume, pitch } = input;

  if (!text.trim()) {
    return {
      content: [{ type: 'text', text: 'Error: Text cannot be empty.' }],
      isError: true,
    };
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return {
      content: [{ type: 'text', text: `Error: Text too long (${text.length} chars). Maximum is ${MAX_TEXT_LENGTH} characters.` }],
      isError: true,
    };
  }

  const selectedVoice = voice || edgeTtsConfig.defaultVoice;
  const selectedRate = rate || edgeTtsConfig.defaultRate;
  const selectedVolume = volume || edgeTtsConfig.defaultVolume;
  const selectedPitch = pitch || edgeTtsConfig.defaultPitch;
  const outputFormat = edgeTtsConfig.defaultOutputFormat;

  try {
    const audioBuffer = await synthesize({
      text,
      voice: selectedVoice,
      rate: selectedRate,
      volume: selectedVolume,
      pitch: selectedPitch,
      outputFormat,
    });

    const ext = getExtFromFormat(outputFormat);
    const fileName = `tts_${randomUUID().substring(0, 8)}.${ext}`;
    const filePath = join(getGeneratedAudioDir(), fileName);

    writeFileSync(filePath, audioBuffer);

    const sizeBytes = audioBuffer.length;
    const textPreview = text.length > 50 ? text.substring(0, 50) + '...' : text;

    const bitrate = outputFormat.match(/(\d+)kbitrate/)?.[1];
    const bitrateKbps = bitrate ? parseInt(bitrate, 10) : 48;
    const estimatedDuration = (sizeBytes / ((bitrateKbps * 1000) / 8)).toFixed(1);

    const result = [
      '语音已生成。',
      '',
      `filePath: ${filePath}`,
      `voice: ${selectedVoice}`,
      `duration: ${estimatedDuration}s`,
      `format: ${ext}`,
      `size: ${formatSize(sizeBytes)}`,
      `rate: ${selectedRate}`,
      `volume: ${selectedVolume}`,
      `pitch: ${selectedPitch}`,
      `textPreview: ${textPreview}`,
    ].join('\n');

    console.log(`[edge-tts] Generated: ${fileName}, voice=${selectedVoice}, size=${formatSize(sizeBytes)}`);
    return { content: [{ type: 'text', text: result }] };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error(`[edge-tts] Synthesis error:`, errMsg);
    return {
      content: [{ type: 'text', text: `Error: Failed to synthesize speech. ${errMsg}` }],
      isError: true,
    };
  }
}

async function listVoicesHandler(input: {
  language?: string;
  gender?: string;
}): Promise<CallToolResult> {
  try {
    const voices = await fetchVoices();

    let filtered = voices;

    if (input.language) {
      const lang = input.language.toLowerCase();
      filtered = filtered.filter((v) => v.Locale.toLowerCase().startsWith(lang));
    }

    if (input.gender) {
      const gender = input.gender.toLowerCase();
      filtered = filtered.filter((v) => v.Gender.toLowerCase() === gender);
    }

    if (filtered.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: `No voices found matching the criteria. Try a broader language code (e.g., 'zh' instead of 'zh-CN') or omit the gender filter.`,
          },
        ],
      };
    }

    const lines = filtered.map((v) => `${v.ShortName} | ${v.Gender} | ${v.Locale} | ${v.FriendlyName}`);

    const header = `Found ${filtered.length} voice(s):\n\nShortName | Gender | Locale | FriendlyName\n${'─'.repeat(60)}`;
    return {
      content: [{ type: 'text', text: `${header}\n${lines.join('\n')}` }],
    };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error(`[edge-tts] List voices error:`, errMsg);
    return {
      content: [{ type: 'text', text: `Error: Failed to list voices. ${errMsg}` }],
      isError: true,
    };
  }
}

// ============= Standalone synthesis (for Settings preview) =============

export async function synthesizePreview(params: {
  text: string;
  voice: string;
  rate: string;
  volume: string;
  pitch: string;
  outputFormat: string;
}): Promise<{ success: true; audioBase64: string; mimeType: string } | { success: false; error: string }> {
  if (!params.text?.trim()) return { success: false, error: 'Empty text' };
  if (params.text.length > MAX_TEXT_LENGTH) return { success: false, error: `Text too long (${params.text.length} chars, max ${MAX_TEXT_LENGTH})` };

  try {
    const { audio: audioBuffer, format: ext, mimeType } = await synthesizeEdgeAudio(params);
    const audioBase64 = Buffer.from(audioBuffer).toString('base64');

    console.log(`[edge-tts] Preview generated: ${formatSize(audioBuffer.length)} ${ext}`);
    return { success: true, audioBase64, mimeType };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error(`[edge-tts] Preview error:`, errMsg);
    return { success: false, error: errMsg };
  }
}

// ============= MCP Server =============

export async function createEdgeTtsServer() {
  const { createSdkMcpServer, tool } = await import('@anthropic-ai/claude-agent-sdk');
  const { z } = await import('zod/v4');
  return createSdkMcpServer({
    name: 'edge-tts',
    version: '1.0.0',
    tools: [
      tool(
        'text_to_speech',
        `Convert text to speech audio using Microsoft Edge's free TTS service.

Use this tool when the user asks you to:
- Read text aloud or generate speech/audio
- Create an audio/voice file from text
- Produce a voiceover, narration, or podcast segment
- "把这段话读出来" / "帮我生成语音"

Supports 400+ neural voices across 100+ languages. No API key needed.

Common voices:
- Chinese female: zh-CN-XiaoxiaoNeural (sweet), zh-CN-XiaomoNeural (gentle)
- Chinese male: zh-CN-YunxiNeural (narrative), zh-CN-YunjianNeural (news anchor)
- English female: en-US-JennyNeural, en-US-AriaNeural
- English male: en-US-GuyNeural, en-US-ChristopherNeural
- Japanese: ja-JP-NanamiNeural (female), ja-JP-KeitaNeural (male)

Use list_voices to discover voices for other languages.`,
        {
          text: z
            .string()
            .describe(
              'The text to convert to speech. Supports any language. For best results, use plain text without markdown.'
            ),
          voice: z
            .string()
            .optional()
            .describe(
              "Voice ID, e.g. 'zh-CN-XiaoxiaoNeural'. Use list_voices to find voices for a specific language. If omitted, uses the user's configured default voice."
            ),
          rate: z
            .string()
            .optional()
            .describe("Speech rate. '+50%' = faster, '-30%' = slower, '0%' = normal. Range: -100% to +200%."),
          volume: z
            .string()
            .optional()
            .describe("Volume. '+0%' = normal, '-50%' = quieter. Range: -100% to +100%."),
          pitch: z
            .string()
            .optional()
            .describe(
              "Voice pitch. '+10Hz' = higher, '-10Hz' = lower, '+0Hz' = normal. Range: -100Hz to +100Hz."
            ),
        },
        textToSpeechHandler
      ),
      tool(
        'list_voices',
        `List available TTS voices. Use this to find the right voice for a specific language or gender before calling text_to_speech. Returns voice names (ShortName) that can be directly used as the "voice" parameter.`,
        {
          language: z
            .string()
            .optional()
            .describe(
              "Filter by language code: 'zh' (all Chinese), 'zh-CN' (Mandarin), 'en' (all English), 'en-US', 'ja', 'ko', 'fr', etc."
            ),
          gender: z
            .string()
            .optional()
            .describe("Filter by gender: 'Male' or 'Female'."),
        },
        listVoicesHandler
      ),
    ],
  });
}

// ============= Configure =============
// Light export — no SDK/zod dependency. Referenced lazily by builtin-mcp-meta.ts.

export function configureEdgeTts(
  env: Record<string, string>,
  ctx: { sessionId: string; workspace?: string },
): void {
  setEdgeTtsConfig({
    defaultVoice: env.EDGE_TTS_DEFAULT_VOICE || EDGE_TTS_DEFAULT_VOICE,
    defaultRate: env.EDGE_TTS_DEFAULT_RATE || EDGE_TTS_DEFAULT_RATE,
    defaultVolume: env.EDGE_TTS_DEFAULT_VOLUME || EDGE_TTS_DEFAULT_VOLUME,
    defaultPitch: env.EDGE_TTS_DEFAULT_PITCH || EDGE_TTS_DEFAULT_PITCH,
    defaultOutputFormat: env.EDGE_TTS_DEFAULT_FORMAT || EDGE_TTS_DEFAULT_FORMAT,
    workspace: ctx.workspace,
  });
}
