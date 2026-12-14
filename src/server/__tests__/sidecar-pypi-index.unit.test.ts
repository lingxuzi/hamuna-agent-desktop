/**
 * The PyPI index the Sidecar injects into Python-capable children.
 *
 * Python skills run in the same network as the Sidecar, so they inherit its
 * index through `buildMcpSubprocessEnv`'s allowlist. That allowlist is the
 * reason this has to be asserted at the source: a mirror configured only on
 * the Sidecar's own env does not reach the child, and uv falls back to
 * pypi.org — the slow path the mirror exists to avoid.
 *
 * History: this used to also assert the per-server `UV_INDEX_URL` of the
 * bundled `multimedia-creator` MCP. That MCP was removed from the manifest
 * (generation now goes through `hamuna vc`), taking the per-server key with
 * it; the Sidecar-level guarantee below is what still has consumers.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const sidecarInstances = readFileSync(
  join(process.cwd(), 'src-tauri', 'src', 'sidecar', 'instances.rs'),
  'utf8',
);

/** Extract the index host configured for a given env key in the Rust spawn. */
function sidecarIndex(key: 'UV_INDEX_URL' | 'PIP_INDEX_URL'): string | null {
  const match = new RegExp(`cmd\\.env\\("${key}",\\s*"([^"]+)"\\)`).exec(sidecarInstances);
  return match ? match[1] : null;
}

describe('Sidecar PyPI index', () => {
  it('injects UV_INDEX_URL at the Sidecar so children inherit a mirror', () => {
    const uv = sidecarIndex('UV_INDEX_URL');
    expect(uv).toBeTruthy();
    expect(uv).not.toMatch(/^https:\/\/pypi\.org/);
  });

  it('keeps PIP_INDEX_URL on a mirror too (Python skills share the same network)', () => {
    const pip = sidecarIndex('PIP_INDEX_URL');
    expect(pip).toBeTruthy();
    expect(pip).not.toMatch(/^https:\/\/pypi\.org/);
  });
});
