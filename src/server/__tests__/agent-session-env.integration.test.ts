import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { delimiter, join, resolve } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SUBSCRIPTION_PROVIDER_ID } from '../../shared/config-types';
import { applyWindowsUtf8SubprocessEnv, buildClaudeSessionEnv } from '../agent-session';

describe('buildClaudeSessionEnv npm prefix isolation', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not leak HamunaAgent npm prefix variables into the SDK shell env', () => {
    const home = process.platform === 'win32'
      ? 'C:\\Users\\hamuna-test'
      : '/tmp/hamuna-env-home';
    const prefix = process.platform === 'win32'
      ? resolve(home, '.hamuna', 'npm-global')
      : `${home}/.hamuna/npm-global`;
    const binDir = process.platform === 'win32' ? prefix : `${prefix}/bin`;

    vi.stubEnv(process.platform === 'win32' ? 'USERPROFILE' : 'HOME', home);
    vi.stubEnv('npm_config_prefix', prefix);
    vi.stubEnv('NPM_CONFIG_PREFIX', prefix);
    vi.stubEnv('PREFIX', prefix);

    const env = buildClaudeSessionEnv();
    const pathValue = env[process.platform === 'win32' ? 'Path' : 'PATH'] ?? '';

    expect(env.npm_config_prefix).toBeUndefined();
    expect(env.NPM_CONFIG_PREFIX).toBeUndefined();
    expect(env.PREFIX).toBeUndefined();
    expect(env.HAMUNA_NPM_GLOBAL_PREFIX).toBe(prefix);
    expect(pathValue.split(delimiter)).toContain(binDir);
  });

  /// Claude Code 默认把会话临时文件放在 %TEMP%\claude；Windows 清理/安全软件
  /// 会在会话运行期间删掉它，之后每个 Bash 调用都 EPERM。必须指到应用自有目录，
  /// 且目录要在 spawn 前就存在（SDK 自己不建）。
  it('points Claude Code temp files at the app-owned tmp dir', () => {
    const home = mkdtempSync(join(tmpdir(), 'hamuna-tmpdir-'));
    try {
      vi.stubEnv(process.platform === 'win32' ? 'USERPROFILE' : 'HOME', home);

      const env = buildClaudeSessionEnv();

      expect(env.CLAUDE_CODE_TMPDIR).toBe(join(home, '.hamuna', 'tmp'));
      expect(existsSync(env.CLAUDE_CODE_TMPDIR!)).toBe(true);
      // Claude Code's own namespace must be pre-created: concurrent Sidecar
      // boots race Node's recursive mkdir into EPERM on Windows.
      expect(existsSync(join(env.CLAUDE_CODE_TMPDIR!, 'claude'))).toBe(true);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe('Windows SDK subprocess UTF-8 env', () => {
  const tempHomes: string[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    for (const home of tempHomes.splice(0)) {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('is a no-op outside Windows', () => {
    const env: NodeJS.ProcessEnv = {};

    applyWindowsUtf8SubprocessEnv(env, { platform: 'darwin', useBashEnvPrelude: true });

    expect(env.LANG).toBeUndefined();
    expect(env.BASH_ENV).toBeUndefined();
  });

  it('sets UTF-8 locale and Python stdio env on Windows', () => {
    const env: NodeJS.ProcessEnv = {};

    applyWindowsUtf8SubprocessEnv(env, { platform: 'win32', useBashEnvPrelude: false });

    expect(env.LANG).toBe('C.UTF-8');
    expect(env.LC_ALL).toBe('C.UTF-8');
    expect(env.PYTHONUTF8).toBe('1');
    expect(env.PYTHONIOENCODING).toBe('utf-8');
    expect(env.LESSCHARSET).toBe('utf-8');
    expect(env.BASH_ENV).toBeUndefined();
  });

  it('installs a Git Bash UTF-8 BASH_ENV prelude without touching an existing shell prefix', () => {
    const home = mkdtempSync(resolve(tmpdir(), 'hamuna-env-home-'));
    tempHomes.push(home);
    const env: NodeJS.ProcessEnv = {
      BASH_ENV: 'C:\\custom\\bash-env.sh',
      CLAUDE_CODE_SHELL_PREFIX: 'echo existing;',
    };

    applyWindowsUtf8SubprocessEnv(env, { platform: 'win32', useBashEnvPrelude: true, home });

    expect(env.BASH_ENV).toContain('windows-utf8-bash-env.sh');
    expect(env.HAMUNA_ORIGINAL_BASH_ENV).toBe('C:/custom/bash-env.sh');
    expect(env.CLAUDE_CODE_SHELL_PREFIX).toBe('echo existing;');
    const prelude = readFileSync(env.BASH_ENV!, 'utf-8');
    expect(prelude).toContain('HAMUNA_WINDOWS_UTF8');
    expect(prelude).toContain('HAMUNA_ORIGINAL_BASH_ENV');
    expect(prelude).toContain('chcp.com 65001');
  });

  it('does not replace the BASH_ENV prelude when applied repeatedly', () => {
    const home = mkdtempSync(resolve(tmpdir(), 'hamuna-env-home-'));
    tempHomes.push(home);
    const env: NodeJS.ProcessEnv = {};

    applyWindowsUtf8SubprocessEnv(env, { platform: 'win32', useBashEnvPrelude: true, home });
    const once = env.BASH_ENV;
    applyWindowsUtf8SubprocessEnv(env, { platform: 'win32', useBashEnvPrelude: true, home });

    expect(env.BASH_ENV).toBe(once);
  });

  it('applies the UTF-8 env contract from buildClaudeSessionEnv when Windows Git Bash is resolved', () => {
    const home = mkdtempSync(resolve(tmpdir(), 'hamuna-env-home-'));
    tempHomes.push(home);
    const inheritedGitBashPath = resolve(process.cwd(), 'package.json');
    vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
    vi.stubEnv('USERPROFILE', home);
    vi.stubEnv('CLAUDE_CODE_GIT_BASH_PATH', inheritedGitBashPath);
    vi.stubEnv('CLAUDE_CODE_SHELL_PREFIX', 'echo existing;');

    const env = buildClaudeSessionEnv();

    expect(env.CLAUDE_CODE_GIT_BASH_PATH).toBe(inheritedGitBashPath);
    expect(env.LANG).toBe('C.UTF-8');
    expect(env.LC_ALL).toBe('C.UTF-8');
    expect(env.PYTHONUTF8).toBe('1');
    expect(env.PYTHONIOENCODING).toBe('utf-8');
    expect(env.LESSCHARSET).toBe('utf-8');
    expect(env.BASH_ENV).toContain('windows-utf8-bash-env.sh');
    expect(readFileSync(env.BASH_ENV!, 'utf-8')).toContain('chcp.com 65001');
    expect(env.CLAUDE_CODE_SHELL_PREFIX).toBe('echo existing;');
  });

  it('keeps the BASH_ENV prelude when Git Bash falls back to SDK PATH lookup', () => {
    const home = mkdtempSync(resolve(tmpdir(), 'hamuna-env-home-'));
    tempHomes.push(home);
    vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
    vi.stubEnv('USERPROFILE', home);
    vi.stubEnv('CLAUDE_CODE_GIT_BASH_PATH', resolve(home, 'missing-bash.exe'));

    const env = buildClaudeSessionEnv();

    expect(env.CLAUDE_CODE_GIT_BASH_PATH).toBe('');
    expect(env.BASH_ENV).toContain('windows-utf8-bash-env.sh');
    expect(readFileSync(env.BASH_ENV!, 'utf-8')).toContain('chcp.com 65001');
  });
});

describe('session model alias resolution', () => {
  it('uses the active model for built-in subagent alias env when aliases are collapsed', () => {
    const env = buildClaudeSessionEnv(
      {
        baseUrl: 'https://api.minimax.example',
        apiKey: 'test-key',
        modelAliases: {
          sonnet: 'MiniMax-M2.7',
          opus: 'MiniMax-M2.7',
          haiku: 'MiniMax-M2.7',
        },
      },
      'MiniMax-M2.5',
    );

    // #335 — MiniMax-M2.5's preset contextLength is 204_800 (> the SDK 200K
    // default), so the SDK-ingress `_MODEL` envs carry the `[1m]` unlock; the
    // display-label `_MODEL_NAME` env stays raw (applyContextWindowSuffix
    // contract: wrapped values flow ONLY into SDK ingress points).
    expect(env.ANTHROPIC_DEFAULT_SONNET_MODEL).toBe('MiniMax-M2.5[1m]');
    expect(env.ANTHROPIC_DEFAULT_OPUS_MODEL).toBe('MiniMax-M2.5[1m]');
    expect(env.ANTHROPIC_DEFAULT_HAIKU_MODEL).toBe('MiniMax-M2.5[1m]');
    expect(env.ANTHROPIC_DEFAULT_HAIKU_MODEL_NAME).toBe('MiniMax-M2.5');
  });

  it('wraps unconfigured subagent alias targets with the 512K default unlock', () => {
    const env = buildClaudeSessionEnv(
      {
        baseUrl: 'https://api.deepseek.example',
        apiKey: 'test-key',
        modelAliases: {
          sonnet: 'provider-pro',
          opus: 'provider-pro',
          haiku: 'provider-flash',
        },
      },
      'provider-pro',
    );

    // 未配置 contextLength 的模型走应用默认 512K：SDK ingress 加 [1m] 解锁，
    // 展示名 `_MODEL_NAME` 保持裸 id。
    expect(env.ANTHROPIC_DEFAULT_SONNET_MODEL).toBe('provider-pro[1m]');
    expect(env.ANTHROPIC_DEFAULT_OPUS_MODEL).toBe('provider-pro[1m]');
    expect(env.ANTHROPIC_DEFAULT_HAIKU_MODEL).toBe('provider-flash[1m]');
    expect(env.ANTHROPIC_DEFAULT_SONNET_MODEL_NAME).toBe('provider-pro');
  });
});

describe('Claude Code provider-managed host env', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not mark Anthropic subscription auth as host-managed', () => {
    vi.stubEnv('CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST', '1');

    const env = buildClaudeSessionEnv(
      {},
      'claude-opus-4-8',
      { providerId: SUBSCRIPTION_PROVIDER_ID },
    );

    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBeUndefined();
  });

  it('keeps host-managed provider env stripping for third-party providers', () => {
    const env = buildClaudeSessionEnv(
      {
        providerId: 'deepseek',
        baseUrl: 'https://api.deepseek.example/anthropic',
        apiKey: 'test-key',
      },
      'deepseek-chat',
      { providerId: 'deepseek' },
    );

    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1');
  });
});

describe('Claude SDK context window env', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps Claude 4.6 defaults at 200K without forcing SDK 1M disable flags (#392)', () => {
    vi.stubEnv('CLAUDE_CODE_DISABLE_1M_CONTEXT', '');
    vi.stubEnv('CLAUDE_CODE_ENABLE_1M_CONTEXT', '1');

    const env = buildClaudeSessionEnv(undefined, 'claude-opus-4-6');

    // Inherited DISABLE_1M_CONTEXT is stripped (see host-shell override test below);
    // the 200K window is expressed through CLAUDE_CODE_AUTO_COMPACT_WINDOW, not the flag.
    expect(env.CLAUDE_CODE_DISABLE_1M_CONTEXT).toBeUndefined();
    expect(env.CLAUDE_CODE_ENABLE_1M_CONTEXT).toBe('1');
    expect(env.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('200000');
  });

  it('keeps Anthropic subscription 4.6 at 200K when another provider discovers the same model id as 1M (#444)', () => {
    const prevHome = process.env.HOME;
    const tempHome = mkdtempSync(join(tmpdir(), 'hamuna-env-home-'));
    try {
      mkdirSync(join(tempHome, '.hamuna'), { recursive: true });
      writeFileSync(
        join(tempHome, '.hamuna', 'config.json'),
        JSON.stringify({
          presetCustomModels: {
            'custom-dragon': [{ model: 'claude-opus-4-6', contextLength: 1_000_000 }],
          },
        }),
      );
      vi.stubEnv('HOME', tempHome);

      const subscriptionEnv = buildClaudeSessionEnv(
        { providerId: SUBSCRIPTION_PROVIDER_ID },
        'claude-opus-4-6',
        { providerId: SUBSCRIPTION_PROVIDER_ID },
      );
      const customEnv = buildClaudeSessionEnv(
        { providerId: 'custom-dragon', baseUrl: 'https://dragon.example', apiKey: 'test-key' },
        'claude-opus-4-6',
        { providerId: 'custom-dragon' },
      );

      expect(subscriptionEnv.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('200000');
      expect(customEnv.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('1000000');
    } finally {
      if (prevHome === undefined) delete process.env.HOME;
      else process.env.HOME = prevHome;
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('keeps Opus 4.7 / 4.8 on the default 1M window', () => {
    expect(buildClaudeSessionEnv(undefined, 'claude-opus-4-7').CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('1000000');
    expect(buildClaudeSessionEnv(undefined, 'claude-opus-4-8').CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('1000000');
  });

  it('falls back to the 512K app default for models without configured contextLength', () => {
    const env = buildClaudeSessionEnv(
      { providerId: 'custom-unconfigured', baseUrl: 'https://unconfigured.example', apiKey: 'test-key' },
      'brand-new-model-xyz',
      { providerId: 'custom-unconfigured' },
    );

    expect(env.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('524288');
  });

  it('keeps provider-routed sessions eligible for registry-backed SDK 1M unlocks', () => {
    // Host-shell Claude Code flags (DISABLE_1M_CONTEXT / MAX_CONTEXT_TOKENS) are
    // stripped so they cannot cap our computed window — see the host-shell test below.
    vi.stubEnv('CLAUDE_CODE_DISABLE_1M_CONTEXT', '');
    const env = buildClaudeSessionEnv(
      {
        providerId: 'minimax',
        baseUrl: 'https://api.minimax.example',
        apiKey: 'test-key',
        modelAliases: {
          sonnet: 'MiniMax-M2.7',
          opus: 'MiniMax-M2.7',
          haiku: 'MiniMax-M2.7',
        },
      },
      'MiniMax-M2.5',
    );

    expect(env.CLAUDE_CODE_DISABLE_1M_CONTEXT).toBeUndefined();
    expect(env.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('204800');
    expect(env.ANTHROPIC_DEFAULT_SONNET_MODEL).toBe('MiniMax-M2.5[1m]');
  });

  it('strips host-shell window overrides so SDK cannot cap the computed window', () => {
    // Repro of the 2026-12-29 compaction storm: launching Hamuna from inside a
    // Claude Code terminal exported CLAUDE_CODE_DISABLE_1M_CONTEXT=1 and
    // CLAUDE_CODE_MAX_CONTEXT_TOKENS=198000 into the sidecar; SDK then capped
    // CLAUDE_CODE_AUTO_COMPACT_WINDOW=512000 to 198k (`/autocompact` showed
    // "capped to 198k by model") and auto-compacted at ~160K tokens.
    vi.stubEnv('CLAUDE_CODE_DISABLE_1M_CONTEXT', '1');
    vi.stubEnv('CLAUDE_CODE_MAX_CONTEXT_TOKENS', '198000');
    vi.stubEnv('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE', '50');
    vi.stubEnv('CLAUDE_CODE_BLOCKING_LIMIT_OVERRIDE', '100000');

    const env = buildClaudeSessionEnv(
      {
        providerId: 'minimax-cn',
        baseUrl: 'https://api.minimax-cn.example/coding_plan/v1',
        apiKey: 'test-key',
      },
      'DeepSeek-Flash',
    );

    expect(env.CLAUDE_CODE_DISABLE_1M_CONTEXT).toBeUndefined();
    expect(env.CLAUDE_CODE_MAX_CONTEXT_TOKENS).toBeUndefined();
    expect(env.CLAUDE_AUTOCOMPACT_PCT_OVERRIDE).toBeUndefined();
    expect(env.CLAUDE_CODE_BLOCKING_LIMIT_OVERRIDE).toBeUndefined();
    expect(env.CLAUDE_CODE_AUTO_COMPACT_WINDOW).toBe('524288');
  });
});

describe('buildClaudeSessionEnv 2026-09-20 SDK env pinning', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('pins 6 SDK env vars and strips DISABLE_AUTOUPDATER from host shell', () => {
    vi.stubEnv(
      process.platform === 'win32' ? 'USERPROFILE' : 'HOME',
      process.platform === 'win32' ? 'C:\\Users\\hamuna-test' : '/tmp/hamuna-env-home',
    );

    const env = buildClaudeSessionEnv();

    // buildClaudeSessionEnv always writes these 6.
    expect(env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC).toBe('1');
    expect(env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS).toBe('1');
    expect(env.CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING).toBe('1');
    expect(env.CLAUDE_CODE_ATTRIBUTION_HEADER).toBe('false');
    expect(env.ENABLE_TOOL_SEARCH).toBe('true');
    expect(env.CLAUDE_CODE_ENABLE_TELEMETRY).toBe('0');
    // Always stripped: it's a Claude Code CLI flag, not a desktop-app flag.
    expect(env.DISABLE_AUTOUPDATER).toBeUndefined();
    // NOT pinned by buildClaudeSessionEnv — host shell may set them (legitimate opt-in),
    // and per-provider applyContextWindowSuffix owns context window globally (#392, #444).
    // We assert this isn't actively written on top of the spread.
  });
});
