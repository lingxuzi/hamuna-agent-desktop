/**
 * `src/shared/media-runtime.json` 是客户端信任的唯一权威：URL 里的 version、
 * 下载校验用的 sha256 / sizeBytes、解包闸门用的 unpackedBytes 全从这里来，
 * 三处被编进三个不同的产物（Rust 编译期 env、Node 打包期 import、打包脚本回写）。
 *
 * 这里钉的是「三处对同一个平台键名说同一句话」——名字漂一个字符，
 * 客户端就会静默落到 `unsupported`（用户看到「当前平台暂不支持」，而产物其实在）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import lock from './media-runtime.json';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rustSource = readFileSync(path.join(projectDir, 'src-tauri', 'src', 'media_runtime.rs'), 'utf8');
const packagerSource = readFileSync(path.join(projectDir, 'scripts', 'package_media_runtime.mjs'), 'utf8');

/** Rust `platform_key()` 里 `Some("…")` 的取值。 */
function rustPlatformKeys(): string[] {
  const fnStart = rustSource.indexOf('fn platform_key');
  expect(fnStart, 'media_runtime.rs 里找不到 platform_key()，改名了？').toBeGreaterThan(-1);
  const body = rustSource.slice(fnStart, rustSource.indexOf('\n}\n', fnStart));
  return [...body.matchAll(/Some\("([a-z0-9-]+)"\)/g)].map((m) => m[1]);
}

/** 打包脚本 `PLATFORMS` 表的键。 */
function packagerPlatformKeys(): string[] {
  const start = packagerSource.indexOf('const PLATFORMS = {');
  expect(start, 'package_media_runtime.mjs 里找不到 PLATFORMS，改名了？').toBeGreaterThan(-1);
  const body = packagerSource.slice(start, packagerSource.indexOf('};', start));
  return [...body.matchAll(/'([a-z0-9-]+)':/g)].map((m) => m[1]);
}

describe('media-runtime 锁文件', () => {
  it('version 能安全地进 URL 与目录名', () => {
    expect(lock.version).toMatch(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
  });

  it('Rust 与打包脚本的平台键完全一致', () => {
    const rust = rustPlatformKeys().sort();
    const packager = packagerPlatformKeys().sort();
    expect(rust.length).toBeGreaterThan(0);
    expect(packager).toEqual(rust);
  });

  it('锁文件只引用已知平台，且每个条目字段可用', () => {
    const known = new Set(rustPlatformKeys());
    type Entry = { sha256: string; sizeBytes: number; unpackedBytes: number };
    const artifacts = lock.artifacts as Record<string, Entry>;
    for (const [platform, artifact] of Object.entries(artifacts)) {
      expect(known.has(platform), `未知平台键 ${platform}`).toBe(true);
      expect(artifact.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(Number.isInteger(artifact.sizeBytes) && artifact.sizeBytes > 0).toBe(true);
      expect(Number.isInteger(artifact.unpackedBytes) && artifact.unpackedBytes > 0).toBe(true);
      // 解包闸门必须 ≥ 压缩体积，否则装得上但解不开（zstd 对小样本会有头开销，
      // 这条只对真实载荷量级成立，所以按 1MB 以上才要求严格关系）。
      if (artifact.sizeBytes > 1024 * 1024) {
        expect(artifact.unpackedBytes).toBeGreaterThan(artifact.sizeBytes);
      }
    }
  });
});
