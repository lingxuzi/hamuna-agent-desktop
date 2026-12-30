import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { homedir, tmpdir } from 'os';
import { join, resolve } from 'path';
import { describe, expect, it, vi } from 'vitest';

import {
  formatCronInstantForDisplay,
  formatCronTaskScheduleForDisplay,
  formatNetBody,
  buildRequestBody,
  buildRoute,
  buildClaimCancelBody,
  buildSpaceCompleteOperationKey,
  awemeIdToSec,
  judgeCandidate,
  HUMAN_ACTION_PAUSE_MS,
  humanPauseMs,
  browserActionForRoute,
  parseCount,
  cardsFromEval,
  benchSearchUrl,
  worksFromSearchEval,
  waitForRendered,
  hotWorkAuthorsFromWorks,
  profileHeaderFromEval,
  pickTopByFollowers,
  profileWalkDecision,
  usableProfileSampleCount,
  summarizeRecentLikes,
  TOP_HELP,
  normalizeScheduleFlag,
  opsRunChainError,
  parseArgs,
  parseDispatchAtValue,
  printBrowserResult,
  printGoalResult,
  printResult,
  readWorkspaceTextFile,
  rejectUnsupportedSpaceDryRun,
  assertOpsAttentionExclusive,
  videoCanvasPollDelayMs,
} from './hamuna';

/**
 * 参数错误走 `process.exit(2|3)`；测试里把 exit 换成异常，否则会杀掉 runner。
 * 2 = 缺命令 / 用法错，3 = 参数值不合法（沿用 `session send` 的既有分档）。
 */
const expectUsageExit = (fn: () => unknown, code = 2) => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const exit = vi.spyOn(process, 'exit').mockImplementation(((c?: number) => {
    throw new Error(`process.exit(${c})`);
  }) as typeof process.exit);
  try {
    expect(fn).toThrow(`process.exit(${code})`);
  } finally {
    error.mockRestore();
    exit.mockRestore();
  }
};

describe('hamuna CLI video-canvas routes', () => {
  // connect 的 body 分支比路由先存在过一阵：`hamuna vc connect` 会静默落到 status，
  // 打印出「已断开」，用户以为连接坏了。路由和 body 必须成对钉住。
  it('routes every vc action the body builder knows about', () => {
    expect(buildRoute('vc', 'status', [])).toBe('video-canvas/status');
    expect(buildRoute('vc', 'token', [])).toBe('video-canvas/token');
    expect(buildRoute('vc', 'credits', [])).toBe('video-canvas/credits');
    expect(buildRoute('vc', 'models', [])).toBe('video-canvas/models');
    expect(buildRoute('vc', 'select-model', [])).toBe('video-canvas/select-model');
    expect(buildRoute('vc', 'connect', ['https://canvas.example.com'])).toBe('video-canvas/connect');
    expect(buildRoute('vc', 'disconnect', [])).toBe('video-canvas/disconnect');
    // 打错子命令必须报错，不能退回 status：旧 CLI 没有生成路由时，`vc t2i` 退回
    // status 会打印连接状态并以 0 退出，调用方以为任务提交了 —— 2026-12-13 一整批
    // 视频就是这样静默丢掉了平台记录（没有任何报错）。
    expectUsageExit(() => buildRoute('vc', 'bogus', []), 2);
  });

  it('absolutizes the upload path before the sidecar reads it', () => {
    // 读文件的是 Sidecar，它的 cwd 是 App 安装目录，不是调用方的工作区。
    // 相对路径原样传下去会报「文件不存在」，读起来像路径写错。
    const body = buildRequestBody('vc', 'upload', ['ops/materials/ref.png'], {
      workspacePath: '/',
    }) as { path: string };
    expect(body.path).toBe(resolve('ops/materials/ref.png'));
  });

  it('builds the connect body from --baseUrl or the positional argument', () => {
    expect(
      buildRequestBody('vc', 'connect', ['https://a.example.com'], { workspacePath: '/' }),
    ).toEqual({ baseUrl: 'https://a.example.com' });
    expect(
      buildRequestBody('vc', 'connect', [], { baseUrl: 'https://b.example.com', workspacePath: '/' }),
    ).toEqual({ baseUrl: 'https://b.example.com' });
  });

  it('treats an empty --key as "back to the platform default", not an empty model', () => {
    // `--key ''` 是文档教人回默认的写法。原样传下去，配置里会存一个空串：
    // 读回来像是「没选」，但那个字段确实有值 —— 下一个人排查时会以为有人选过模型。
    expect(
      buildRequestBody('vc', 'select-model', [], { key: '', kind: 'image', workspacePath: '/' }),
    ).toEqual({ kind: 'image', key: null });
    expect(
      buildRequestBody('vc', 'select-model', [], { kind: 'video', workspacePath: '/' }),
    ).toEqual({ kind: 'video', key: null });
    expect(
      buildRequestBody('vc', 'select-model', [], { key: 'agnes-x', workspacePath: '/' }),
    ).toEqual({ kind: 'video', key: 'agnes-x' });
  });

  it('names the five generate verbs after the platform ops', () => {
    // 子命令名就是平台 op：t2i / i2i / t2v / i2v / omni。kind 由 op 推出，不让调用方
    // 再传一遍 --kind 拼错成 t2i --kind video。
    expect(buildRoute('vc', 't2i', [])).toBe('video-canvas/generate');
    expect(buildRoute('vc', 'i2i', [])).toBe('video-canvas/generate');
    expect(buildRoute('vc', 't2v', [])).toBe('video-canvas/generate');
    expect(buildRoute('vc', 'i2v', [])).toBe('video-canvas/generate');
    expect(buildRoute('vc', 'omni', [])).toBe('video-canvas/generate');
    expect(buildRoute('vc', 'upload', ['a.png'])).toBe('video-canvas/upload');
    expect(buildRoute('vc', 'poll', ['12'])).toBe('video-canvas/task');
  });

  it('polls task status every 5s by default (seconds → ms once, not twice)', () => {
    // 回归：视频轮询曾把已经是毫秒的 60–80s 随机值再乘 1000，变成 16–22 小时后
    // 才问第二遍 —— `hamuna vc ... --wait` 看起来就是挂死。
    expect(videoCanvasPollDelayMs(null)).toBe(5_000);
    expect(videoCanvasPollDelayMs(2)).toBe(2_000);
  });

  it('builds a generate body: kind+op from the verb, prompt, numeric image ids, params', () => {
    expect(
      buildRequestBody('vc', 't2i', [], {
        prompt: '一只露营的猫', kind: 'whatever', workspacePath: '/',
      }),
    ).toEqual({
      kind: 'image',
      op: 't2i',
      prompt: '一只露营的猫',
      model: null,
      images: [],
      params: {},
      key: null,
    });
    // 数字串统一转 number：平台对 number 参数不收字符串；枚举参数两种形状都认。
    expect(
      buildRequestBody('vc', 'omni', [], {
        prompt: '推近', image: ['12', '13'], param: ['ratio=9:16', 'seed=7'],
        model: 'agnes-video-2.5-flash', key: 'shot-01', workspacePath: '/',
      }),
    ).toEqual({
      kind: 'video',
      op: 'omni',
      prompt: '推近',
      model: 'agnes-video-2.5-flash',
      images: [12, 13],
      params: { ratio: '9:16', seed: 7 },
      key: 'shot-01',
    });
    // i2v 也是 video kind：首帧生视频（一张图首帧 / 两张图首尾帧）。
    // 它是分镜续拍唯一的入口，kind 推错会打到图片生成上。
    expect(
      buildRequestBody('vc', 'i2v', [], {
        prompt: '镜头推进', image: ['21'], workspacePath: '/',
      }),
    ).toEqual({
      kind: 'video',
      op: 'i2v',
      prompt: '镜头推进',
      model: null,
      images: [21],
      params: {},
      key: null,
    });
  });

  it('rejects a path passed as --image (the platform wants the uploaded id)', () => {
    // 传路径时平台回「参考素材不存在」，读起来像模型不支持参考图。
    expectUsageExit(
      () =>
        buildRequestBody('vc', 'i2i', [], {
          prompt: 'x', image: 'ops/materials/ref.png', workspacePath: '/',
        }),
      3,
    );
  });

  it('requires a task id for poll/download', () => {
    expectUsageExit(() => buildRequestBody('vc', 'poll', [], { workspacePath: '/' }), 3);
    expect(buildRequestBody('vc', 'poll', ['42'], { workspacePath: '/' })).toEqual({ id: 42 });
  });
});

describe('hamuna CLI browser pointer verbs', () => {
  it('click-xy sends the two client coordinates as numbers', () => {
    expect(buildRequestBody('browser', 'click-xy', [], { x: '420', y: '260' })).toEqual({
      x: 420,
      y: 260,
    });
    // 缺一个坐标是用法错误：0 是合法坐标，不能靠默认值把缺失吞掉。
    expectUsageExit(() => buildRequestBody('browser', 'click-xy', [], { x: '420' }));
    expectUsageExit(() => buildRequestBody('browser', 'click-xy', [], { x: '-1', y: '2' }));
  });

  it('scroll-at infers the mode from the flags it was given', () => {
    expect(
      buildRequestBody('browser', 'scroll-at', [], { x: '400', y: '500', delta: '300' }),
    ).toMatchObject({ x: 400, y: 500, mode: 'wheel', delta: 300 });
    // wheelTo 不给 --delta 时默认滚一格：dy=0 会滚 20 轮却一动不动。
    expect(
      buildRequestBody('browser', 'scroll-at', [], { x: '400', y: '500', to: '#chart' }),
    ).toMatchObject({ x: 400, y: 500, mode: 'wheelTo', delta: 100, selector: '#chart' });
    expect(
      buildRequestBody('browser', 'scroll-at', [], {
        x: '400', y: '500', delta: '300', dx: '-200', drag: true,
      }),
    ).toMatchObject({ mode: 'drag', dx: -200, delta: 300 });
  });

  it('scroll-at rejects the shapes that would silently mean something else', () => {
    // 没有位移的轮滚是空操作；拖动 + 目标既不是滚也不是拖。
    expectUsageExit(() => buildRequestBody('browser', 'scroll-at', [], { x: '1', y: '1' }));
    expectUsageExit(() =>
      buildRequestBody('browser', 'scroll-at', [], {
        x: '1', y: '1', delta: '10', drag: true, to: '#x',
      }),
    );
  });

  it('paste sends value, optional html, and reads --value-file for long copy', () => {
    expect(
      buildRequestBody('browser', 'paste', [], { selector: '#title', value: '标题' }),
    ).toEqual({ selector: '#title', value: '标题' });
    expect(
      buildRequestBody('browser', 'paste', [], {
        selector: '#editor', value: '正文', html: '<p>正文</p>',
      }),
    ).toEqual({ selector: '#editor', value: '正文', html: '<p>正文</p>' });
    // 没有选择器 = 写到焦点元素上，那和 fill 的隐式目标一样容易写错地方。
    expectUsageExit(() => buildRequestBody('browser', 'paste', [], { value: 'x' }));
    expectUsageExit(() => buildRequestBody('browser', 'paste', [], { selector: '#e' }));
  });

  it('screenshot only sends --all, and accepts --full as the same thing', () => {
    expect(buildRequestBody('browser', 'screenshot', [], {})).toEqual({});
    expect(buildRequestBody('browser', 'screenshot', [], { all: true })).toEqual({ full: true });
    expect(buildRequestBody('browser', 'screenshot', [], { full: true })).toEqual({ full: true });
  });
});

describe('hamuna CLI browser snapshot / script', () => {
  it('routes both verbs that have no single admin endpoint', () => {
    expect(buildRoute('browser', 'snapshot', [])).toBe('browser/snapshot');
    // `script` runs in the CLI process and calls browser/* step by step; a
    // route that looked like a real endpoint would send it to a 404 handler.
    expect(buildRoute('browser', 'script', ['./flow.js'])).toBe('browser/script');
  });

  it('leaves the viewport default alone and only sends full_page for --all', () => {
    expect(buildRequestBody('browser', 'snapshot', [], {})).toEqual({});
    expect(buildRequestBody('browser', 'snapshot', [], { all: true })).toEqual({ fullPage: true });
    expect(
      buildRequestBody('browser', 'snapshot', [], { all: true, session: 'sess-1' }),
    ).toEqual({ sessionId: 'sess-1', fullPage: true });
  });

  it('reads the script body from a file and defaults the timeout to 180s', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hamuna-browser-script-'));
    try {
      const file = join(dir, 'flow.js');
      writeFileSync(file, "await page.goto('https://example.com');\n", 'utf-8');
      expect(buildRequestBody('browser', 'script', [file], {})).toEqual({
        script: "await page.goto('https://example.com');\n",
        timeoutSeconds: 180,
      });
      expect(
        buildRequestBody('browser', 'script', [file], { timeout: '30', session: 'sess-1' }),
      ).toEqual({
        sessionId: 'sess-1',
        script: "await page.goto('https://example.com');\n",
        timeoutSeconds: 30,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('accepts --rule without a script (replay mode) and parses --param k=v', () => {
    expect(
      buildRequestBody('browser', 'script', [], {
        rule: 'douyin:publish-note',
        param: ['title=标题', 'body=ops/a.txt'],
      }),
    ).toEqual({
      rule: 'douyin:publish-note',
      timeoutSeconds: 180,
      params: { title: '标题', body: 'ops/a.txt' },
    });

    expect(
      buildRequestBody('browser', 'script', [], {
        rule: 'douyin:publish-note',
        title: '发布图文',
        url: 'https://www.douyin.com/upload',
        site: 'douyin.com',
        timeout: '60',
      }),
    ).toEqual({
      rule: 'douyin:publish-note',
      timeoutSeconds: 60,
      title: '发布图文',
      url: 'https://www.douyin.com/upload',
      site: 'douyin.com',
    });

    expectUsageExit(() => buildRequestBody('browser', 'script', [], { param: ['novalue'] }), 2);
    expectUsageExit(() => buildRequestBody('browser', 'script', [], { rule: 'has space' }), 2);
  });

  it('shapes local browser rules commands without touching the Sidecar', () => {
    expect(buildRoute('browser', 'rules', ['list'])).toBe('browser/rules');
    expect(buildRequestBody('browser', 'rules', ['list'], {})).toEqual({ subcommand: 'list' });
    expect(buildRequestBody('browser', 'rules', ['list'], { site: 'douyin.com' })).toEqual({
      subcommand: 'list',
      site: 'douyin.com',
    });
    expect(buildRequestBody('browser', 'rules', ['get', 'douyin:publish-note'], {})).toEqual({
      subcommand: 'get',
      key: 'douyin:publish-note',
    });
    expect(buildRequestBody('browser', 'rules', ['delete', 'k'], {})).toEqual({
      subcommand: 'delete',
      key: 'k',
    });
    expectUsageExit(() => buildRequestBody('browser', 'rules', ['get'], {}), 2);
    expectUsageExit(() => buildRequestBody('browser', 'rules', ['bogus'], {}), 2);
    expect(TOP_HELP).toContain('hamuna browser rules list');
    expect(TOP_HELP).toContain('hamuna browser script --rule');
  });
});

describe('hamuna CLI Space issue contracts', () => {
  it('advertises the modern Space Issue entry without the stale legacy issue alias', () => {
    expect(TOP_HELP).toContain('space     Discover Cloud Goals and manage Space Issues/attachments');
    expect(TOP_HELP).toContain('hamuna space issue view <issueId> --space <slug> --comments --json');
    expect(TOP_HELP).not.toContain('issue     Legacy read-only alias for Space issue view');
  });

  it('routes Goal discovery and builds scoped Goal/update request bodies', () => {
    expect(buildRoute('space', 'goal', ['list'])).toBe('space/goal-list');
    expect(buildRequestBody('space', 'goal', ['list'], {
      space: 'official',
      workspacePath: '/workspace',
      includeArchived: true,
    })).toMatchObject({
      spaceSlug: 'official',
      workspacePath: '/workspace',
      includeArchived: true,
    });

    expect(buildRoute('space', 'issue', ['update', 'iss_1'])).toBe('space/issue-update');
    expect(buildRequestBody('space', 'issue', ['update', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      title: 'Updated title',
      goal: 'goal_cli',
      humanOnly: 'false',
    })).toMatchObject({
      spaceSlug: 'official',
      issueId: 'iss_1',
      title: 'Updated title',
      goalUpdate: { action: 'set', goalId: 'goal_cli' },
      humanOnly: false,
    });
    expect(buildRequestBody('space', 'issue', ['update', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      clearGoal: true,
    })).toMatchObject({
      issueId: 'iss_1',
      goalUpdate: { action: 'clear' },
    });
    const titleOnly = buildRequestBody('space', 'issue', ['update', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      title: 'No Goal change',
    });
    expect(titleOnly).not.toHaveProperty('goalUpdate');
  });

  it('parses presence flags and explicit human-only booleans without swallowing later flags', () => {
    expect(parseArgs([
      'space', 'goal', 'list', '--space', 'official', '--include-archived', '--json',
    ])).toMatchObject({
      positional: ['space', 'goal', 'list'],
      flags: { space: 'official', includeArchived: true, json: true },
    });
    expect(parseArgs([
      'space', 'issue', 'update', 'iss_1', '--clear-goal', '--json', '--human-only', 'false',
    ])).toMatchObject({
      positional: ['space', 'issue', 'update', 'iss_1'],
      flags: { clearGoal: true, json: true, humanOnly: 'false' },
    });
    expect(parseArgs(['--human-only'])).toMatchObject({ flags: { humanOnly: true } });
    expect(parseArgs(['--human-only=true'])).toMatchObject({ flags: { humanOnly: 'true' } });
    expect(parseArgs(['--human-only=false'])).toMatchObject({ flags: { humanOnly: 'false' } });
    expect(parseArgs(['--human-only', 'maybe', '--json'])).toMatchObject({
      positional: ['maybe'],
      flags: { humanOnly: true, humanOnlyInvalidValue: 'maybe', json: true },
    });
  });

  it('accepts the existing goalId alias and each single body source for update', () => {
    expect(buildRequestBody('space', 'issue', ['update', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      goalId: 'goal_legacy_alias',
    })).toMatchObject({
      issueId: 'iss_1',
      goalUpdate: { action: 'set', goalId: 'goal_legacy_alias' },
    });
    expect(buildRequestBody('space', 'issue', ['update', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      body: 'replacement body',
    })).toMatchObject({ issueId: 'iss_1', body: 'replacement body' });

    const dir = mkdtempSync(join(process.cwd(), '.space-update-body-test-'));
    try {
      const bodyPath = join(dir, 'issue.md');
      writeFileSync(bodyPath, 'body from file', 'utf8');
      expect(buildRequestBody('space', 'issue', ['update', 'iss_1'], {
        space: 'official',
        workspacePath: dir,
        bodyFile: bodyPath,
      })).toMatchObject({ issueId: 'iss_1', body: 'body from file' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('normalizes advertised Issue list booleans before Rust deserialization', () => {
    expect(buildRequestBody('space', 'issue', ['list'], {
      space: 'official',
      workspacePath: '/workspace',
      includeSubtree: 'false',
      humanOnly: 'true',
    })).toMatchObject({ includeSubtree: false, humanOnly: true });
    expect(buildRequestBody('space', 'issue', ['list'], {
      space: 'official',
      workspacePath: '/workspace',
      includeSubtree: 'true',
      humanOnly: 'false',
    })).toMatchObject({ includeSubtree: true, humanOnly: false });
  });

  it('keeps bare human-only compatible before a positional Issue id', () => {
    const { positional, flags } = parseArgs([
      'space', 'issue', 'update', '--human-only', 'iss_1', '--space', 'official',
    ]);
    expect(buildRequestBody(positional[0], positional[1], positional.slice(2), {
      ...flags,
      workspacePath: '/workspace',
    })).toMatchObject({ issueId: 'iss_1', humanOnly: true });
  });

  it('returns one structured local error for update conflicts, invalid booleans, and empty updates', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      const cases: Array<[Record<string, unknown>, string]> = [
        [{ json: true, space: 'official', goal: 'goal_1', clearGoal: true }, 'GOAL_SELECTION_CONFLICT'],
        [{ json: true, space: 'official', body: 'body', bodyFile: 'issue.md' }, 'BODY_SOURCE_CONFLICT'],
        [{ json: true, space: 'official', body: 'body', stdin: true }, 'BODY_SOURCE_CONFLICT'],
        [{ json: true, space: 'official', humanOnly: 'maybe' }, 'BOOLEAN_VALUE_INVALID'],
        [{ json: true, space: 'official', goal: true }, 'FLAG_VALUE_REQUIRED'],
        [{ json: true, space: 'official' }, 'ISSUE_UPDATE_EMPTY'],
      ];
      for (const [flags, code] of cases) {
        expect(() => buildRequestBody('space', 'issue', ['update', 'iss_1'], {
          workspacePath: '/workspace',
          ...flags,
        })).toThrow('process.exit(2)');
        expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
          success: false,
          code,
          suggestion: expect.any(String),
        });
      }
      expect(error).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
      error.mockRestore();
      exit.mockRestore();
    }
  });

  it('rejects explicit empty Goal values on create instead of silently creating Inbox', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      for (const goalFlags of [{ goal: '' }, { goalId: '' }, { goal: true }]) {
        expect(() => buildRequestBody('space', 'issue', ['create'], {
          json: true,
          space: 'official',
          title: 'Must not publish',
          body: 'Explicit empty Goal is invalid.',
          ...goalFlags,
        })).toThrow('process.exit(2)');
        expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
          success: false,
          code: 'FLAG_VALUE_REQUIRED',
        });
      }
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('validates the update identity before metadata fields', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() => buildRequestBody('space', 'issue', ['update'], {
        json: true,
        space: 'official',
        title: 'x',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({ code: 'ARGUMENT_REQUIRED' });

      expect(() => buildRequestBody('space', 'issue', ['update', 'iss_1'], {
        json: true,
        title: 'x',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({ code: 'SPACE_REQUIRED' });
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('rejects non-metadata update flags instead of partially applying a patch', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      for (const forbidden of [
        { state: 'done' },
        { assignee: 'agent:other' },
        { attachment: 'result.png' },
        { deliveryId: 'delivery_1' },
        { rollback: true },
        { expectedNotificationVersion: '4' },
        { localTaskId: 'task_1' },
      ]) {
        expect(() => buildRequestBody('space', 'issue', ['update', 'iss_1'], {
          json: true,
          space: 'official',
          title: 'partial update must not happen',
          ...forbidden,
        })).toThrow('process.exit(2)');
        expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
          success: false,
          code: 'UPDATE_FIELD_UNSUPPORTED',
        });
      }
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('requires an explicit include-subtree boolean and rejects malformed list booleans', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      const cases: Array<[string[], string]> = [
        [['--include-subtree', '--json'], 'FLAG_VALUE_REQUIRED'],
        [['--include-subtree', 'maybe', '--json'], 'BOOLEAN_VALUE_INVALID'],
      ];
      for (const [args, code] of cases) {
        const { flags } = parseArgs(['--space', 'official', ...args]);
        expect(() => buildRequestBody('space', 'issue', ['list'], {
          ...flags,
          workspacePath: '/workspace',
        })).toThrow('process.exit(2)');
        expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({ code });
      }
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('does not confuse a repeated Issue id with bare human-only syntax', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      const { positional, flags } = parseArgs([
        'space', 'issue', 'update', 'iss_1', '--human-only', 'iss_1', '--space', 'official', '--json',
      ]);
      expect(() => buildRequestBody(positional[0], positional[1], positional.slice(2), {
        ...flags,
        workspacePath: '/workspace',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        code: 'BOOLEAN_VALUE_INVALID',
      });
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('keeps executable recovery commands visible with human suggestions', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      printResult('space', 'issue', {
        success: false,
        error: 'Goal is archived.',
        suggestion: 'List active Goals and retry.',
        suggestedCommand: 'hamuna space goal list --space official --json',
      }, false);
      expect(error.mock.calls.map(call => String(call[0]))).toEqual([
        'Error: Goal is archived.',
        'Suggestion: List active Goals and retry.',
        '  \u2192 Run: hamuna space goal list --space official --json',
      ]);
    } finally {
      error.mockRestore();
    }
  });

  it('rejects unsupported Space mutation dry-runs before any HTTP call', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    try {
      const mutations = [
        ['space', 'issue', 'create'],
        ['space', 'issue', 'update', 'iss_1'],
        ['space', 'issue', 'comment', 'iss_1'],
        ['space', 'issue', 'status', 'iss_1'],
        ['space', 'issue', 'claim', 'iss_1'],
        ['space', 'issue', 'attachment', 'add', 'iss_1'],
        ['space', 'issue', 'close', 'iss_1'],
        ['space', 'issue', 'complete', 'iss_1'],
        ['space', 'issue', 'cancel-claim', 'iss_1'],
        ['space', 'claim', 'local-task', 'iss_1'],
        ['space', 'attachment', 'add', 'iss_1'],
        ['space', 'attachment', 'download', 'att_1'],
      ];
      for (const positional of mutations) {
        expect(() => rejectUnsupportedSpaceDryRun(
          positional,
          { json: true, dryRun: true, space: 'official' },
        ), positional.join(' ')).toThrow('process.exit(2)');
        const nestedIssueLeaf = positional[1] === 'issue'
          && positional[2] === 'attachment';
        const expectedCommand = positional.slice(0, nestedIssueLeaf ? 4 : 3).join(' ');
        expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
          suggestion: expect.stringContaining(`Read hamuna ${expectedCommand} --help`),
        });
      }
      expect(() => rejectUnsupportedSpaceDryRun(
        ['space', 'issue', 'update'],
        { json: true, dryRun: true, space: 'official', issueId: 'iss_alias' },
      )).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        success: false,
        code: 'DRY_RUN_UNSUPPORTED',
      });
      expect(fetch).not.toHaveBeenCalled();
      expect(() => rejectUnsupportedSpaceDryRun(
        ['space', 'goal', 'list'],
        { json: true, dryRun: true, space: 'official' },
      )).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('routes and builds exact comment lookup by issue and comment id', () => {
    expect(buildRoute('space', 'issue', ['comment', 'get', 'iss_1', 'comment_1']))
      .toBe('space/issue-comment-get');
    expect(buildRequestBody('space', 'issue', ['comment', 'get', 'iss_1', 'comment_1'], {
      space: 'official',
      workspacePath: '/workspace',
      agentId: 'rag_1',
    })).toEqual({
      issueId: 'iss_1',
      commentId: 'comment_1',
      spaceSlug: 'official',
      sessionId: undefined,
      workspaceId: undefined,
      agentId: 'rag_1',
      workspacePath: '/workspace',
    });
  });

  it('keeps the Issue detail default comment window at five', () => {
    expect(buildRequestBody('space', 'issue', ['view', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
    })).toMatchObject({
      issueId: 'iss_1',
      commentsLimit: undefined,
      commentsCursor: undefined,
    });
    expect(buildRoute('space', 'issue', ['comments', 'iss_1']))
      .toBe('space/issue-comments');
    expect(buildRequestBody('space', 'issue', ['comments', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      cursor: 'opaque-cursor',
    })).toMatchObject({
      issueId: 'iss_1',
      cursor: 'opaque-cursor',
      limit: 20,
    });
  });

  it('uses claim origin to constrain attached-task rollback', () => {
    const claimBody = { issueId: 'iss_1', agentId: 'rag_1', workspacePath: '/workspace' };
    expect(buildClaimCancelBody(claimBody, {
      data: { claim: { id: 'claim_1', origin: 'self_claim' }, notificationVersion: 7 },
    })).toMatchObject({ rollback: true, expectedNotificationVersion: 7 });
    expect(buildClaimCancelBody(claimBody, {
      data: { claim: { id: 'claim_2', origin: 'assignment_confirmation' }, notificationVersion: 9 },
    })).toEqual({
      ...claimBody,
      rollback: true,
    });
  });

  it('generates a stable completion operation key bound to Issue, Task, and result', () => {
    const input = { issueId: 'iss_1', taskOrSessionId: 'task_1', resultComment: 'done' };
    expect(buildSpaceCompleteOperationKey(input)).toBe(buildSpaceCompleteOperationKey(input));
    expect(buildSpaceCompleteOperationKey(input)).not.toBe(
      buildSpaceCompleteOperationKey({ ...input, resultComment: 'different result' }),
    );
  });

  it('builds scoped atomic create/comment requests and the top-level attachment route', () => {
    expect(buildRequestBody('space', 'issue', ['create'], {
      space: 'official',
      workspacePath: '/workspace',
      title: 'A new issue',
      body: 'Details',
      assignee: 'agent:regagent_1',
      attachment: ['one.png'],
      file: ['two.log'],
    })).toMatchObject({
      spaceSlug: 'official',
      title: 'A new issue',
      body: 'Details',
      assigneeId: 'agent:regagent_1',
      filePaths: ['one.png', 'two.log'],
    });

    expect(buildRequestBody('space', 'issue', ['comment', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      attachment: ['evidence.zip'],
    })).toMatchObject({
      issueId: 'iss_1',
      body: '',
      filePaths: ['evidence.zip'],
    });

    expect(buildRoute('space', 'issue', ['attachment', 'add', 'iss_1']))
      .toBe('space/attachment-add');
    expect(buildRequestBody('space', 'issue', ['attachment', 'add', 'iss_1'], {
      space: 'official',
      workspacePath: '/workspace',
      file: ['report.pdf'],
    })).toMatchObject({ issueId: 'iss_1', filePaths: ['report.pdf'] });
  });

  it('collects both repeatable attachment flag spellings', () => {
    expect(parseArgs([
      'space', 'issue', 'comment', 'iss_1',
      '--space', 'official',
      '--attachment', 'a.png',
      '--attachment=b.log',
      '--file', 'c.zip',
    ])).toMatchObject({
      flags: {
        space: 'official',
        attachment: ['a.png', 'b.log'],
        file: ['c.zip'],
      },
    });
  });

  it('does not let a missing attachment value consume the following JSON flag', () => {
    expect(parseArgs([
      'space', 'issue', 'create',
      '--space', 'official',
      '--title', 'Title',
      '--body', 'Body',
      '--attachment',
      '--json',
    ])).toMatchObject({
      flags: {
        json: true,
        attachment: [],
        attachmentValueMissing: true,
      },
    });

    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      const { flags } = parseArgs([
        '--space', 'official',
        '--title', 'Title',
        '--body', 'Body',
        '--file',
        '--json',
      ]);
      expect(() => buildRequestBody('space', 'issue', ['create'], flags)).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        success: false,
        code: 'FLAG_VALUE_REQUIRED',
        suggestion: expect.any(String),
      });
      expect(error).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
      error.mockRestore();
      exit.mockRestore();
    }
  });

  it('emits a structured recovery contract when a Space slug is missing in JSON mode', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() => buildRequestBody('space', 'issue', ['view', 'iss_1'], {
        json: true,
        workspacePath: '/workspace',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual({
        success: false,
        code: 'SPACE_REQUIRED',
        error: 'This command requires --space <slug>.',
        suggestion: 'Run `hamuna space list --json`, then retry with one returned slug.',
        suggestedCommand: 'hamuna space list --json',
      });
    } finally {
      log.mockRestore();
      exit.mockRestore();
    }
  });

  it('keeps local Space validation machine-readable in JSON mode', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() => buildRequestBody('space', 'issue', ['create'], {
        json: true,
        space: 'official',
        workspacePath: '/workspace',
        title: 'Missing body',
        body: '   ',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        success: false,
        code: 'ISSUE_BODY_REQUIRED',
        suggestion: expect.any(String),
      });

      expect(() => buildRequestBody('space', 'issue', ['attachment', 'add', 'iss_1'], {
        json: true,
        space: 'official',
        workspacePath: '/workspace',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        success: false,
        code: 'ATTACHMENT_REQUIRED',
        suggestion: expect.any(String),
      });

      expect(() => buildRequestBody('space', 'issue', ['create'], {
        json: true,
        space: 'official',
        workspacePath: '/workspace',
        title: true,
        body: 'A title flag without a value must not throw a TypeError.',
      })).toThrow('process.exit(2)');
      expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
        success: false,
        code: 'ARGUMENT_REQUIRED',
        suggestion: expect.any(String),
      });

      expect(error).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
      error.mockRestore();
      exit.mockRestore();
    }
  });
});

describe('hamuna CLI Goal file inputs', () => {
  it('reads shell-sensitive objective and reason text from local files', () => {
    const dir = mkdtempSync(join(process.cwd(), '.goal-cli-test-'));
    try {
      const objectivePath = join(dir, 'objective.txt');
      const reasonPath = join(dir, 'reason.txt');
      const objective = 'finish $(touch should-not-run) with `literal` and "quotes"';
      const reason = 'verified $HOME without shell expansion';
      writeFileSync(objectivePath, objective, 'utf8');
      writeFileSync(reasonPath, reason, 'utf8');

      expect(buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
      })).toEqual({ objective });
      expect(buildRequestBody('goal', 'update', [], {
        status: 'complete',
        reasonFile: reasonPath,
      })).toEqual({ status: 'complete', reason });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('accepts Goal objective and reason files outside the current workspace', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hamuna-goal-cli-external-'));
    try {
      const objectivePath = join(dir, 'objective.txt');
      const reasonPath = join(dir, 'reason.txt');
      writeFileSync(objectivePath, 'objective from system temp', 'utf8');
      writeFileSync(reasonPath, 'reason from system temp', 'utf8');

      expect(buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
      })).toEqual({ objective: 'objective from system temp' });
      expect(buildRequestBody('goal', 'update', [], {
        status: 'blocked',
        reasonFile: reasonPath,
      })).toEqual({ status: 'blocked', reason: 'reason from system temp' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('builds existing Goal end conditions without changing the default payload', () => {
    const dir = mkdtempSync(join(process.cwd(), '.goal-cli-end-conditions-test-'));
    try {
      const objectivePath = join(dir, 'objective.txt');
      writeFileSync(objectivePath, 'finish the release', 'utf8');

      expect(buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
      })).toEqual({ objective: 'finish the release' });
      expect(buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        deadline: '2026-07-22T09:00:00+08:00',
        maxExecutions: '5',
        aiCanExit: 'false',
      })).toEqual({
        objective: 'finish the release',
        endConditions: {
          deadline: '2026-07-22T01:00:00.000Z',
          maxExecutions: 5,
          aiCanExit: false,
        },
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects ambiguous or invalid Goal end conditions at the CLI boundary', () => {
    const dir = mkdtempSync(join(process.cwd(), '.goal-cli-invalid-end-conditions-test-'));
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const objectivePath = join(dir, 'objective.txt');
      writeFileSync(objectivePath, 'finish the release', 'utf8');

      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        deadline: '2026-07-22T09:00:00',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        deadline: '2026-02-30T09:00:00+08:00',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        maxExecutions: '0',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        maxExecutions: '1.5',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        aiCanExit: 'sometimes',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', [], {
        objectiveFile: objectivePath,
        aiCanExit: true,
      })).toThrow('process.exit(2)');
    } finally {
      rmSync(dir, { recursive: true, force: true });
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('shows settled and current Goal turns separately with effective end conditions', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printGoalResult('get', {
        goal: {
          id: 'goal-1',
          status: 'active',
          turnCount: 3,
          isExecuting: true,
          executionNumber: 4,
          endConditions: {
            deadline: '2026-07-22T01:00:00.000Z',
            maxExecutions: 5,
            aiCanExit: false,
          },
        },
      });

      const output = log.mock.calls.map(call => String(call[0])).join('\n');
      expect(output).toContain('settled turns: 3');
      expect(output).toContain('current turn:  4 (executing)');
      expect(output).toContain('max executions: 5');
      expect(output).toContain('AI can exit:    no');
      expect(output).toContain('[UTC 2026-07-22T01:00:00.000Z]');
      expect(output).not.toContain('  turns:');
    } finally {
      log.mockRestore();
    }
  });

  it('keeps workspace-scoped readers bounded and rejects unsafe file shapes', () => {
    const root = mkdtempSync(join(process.cwd(), '.goal-cli-safety-test-'));
    const workspace = join(root, 'workspace');
    mkdirSync(workspace);
    try {
      const outside = join(root, 'outside.txt');
      writeFileSync(outside, 'outside', 'utf8');
      expect(() => readWorkspaceTextFile(outside, workspace)).toThrow(/inside workspace/);

      const target = join(workspace, 'target.txt');
      const link = join(workspace, 'link.txt');
      writeFileSync(target, 'target', 'utf8');
      symlinkSync(target, link);
      expect(() => readWorkspaceTextFile(link, workspace)).toThrow(/symlink/);

      const oversized = join(workspace, 'oversized.txt');
      writeFileSync(oversized, 'x'.repeat(1024 * 1024 + 1), 'utf8');
      expect(() => readWorkspaceTextFile(oversized, workspace)).toThrow(/exceeds/);

      const nul = join(workspace, 'nul.txt');
      writeFileSync(nul, 'before\0after', 'utf8');
      expect(() => readWorkspaceTextFile(nul, workspace)).toThrow(/NUL/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects inline and positional Goal text before building an API request', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('goal', 'create', [], {
        objective: '$(touch should-not-run)',
      })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'create', ['positional objective'], {}))
        .toThrow('process.exit(2)');
      expect(() => buildRequestBody('goal', 'update', [], {
        status: 'complete',
        reason: '`touch should-not-run`',
      })).toThrow('process.exit(2)');
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });
});

describe('hamuna CLI parseArgs', () => {
  it('normalizes file-only Goal flags to camelCase', () => {
    expect(parseArgs([
      'goal',
      'create',
      '--objective-file',
      'hamuna_files/objective.txt',
      '--deadline',
      '2026-07-22T09:00:00+08:00',
      '--max-executions',
      '5',
      '--ai-can-exit',
      'false',
    ])).toMatchObject({
      positional: ['goal', 'create'],
      flags: {
        objectiveFile: 'hamuna_files/objective.txt',
        deadline: '2026-07-22T09:00:00+08:00',
        maxExecutions: '5',
        aiCanExit: 'false',
      },
    });
  });

  it('collects consecutive values for repeatable flags', () => {
    expect(parseArgs([
      'model',
      'add',
      '--models',
      'sensenova-6.7-flash-lite',
      'deepseek-v4-flash',
      'glm-5.2',
      '--primary-model',
      'sensenova-6.7-flash-lite',
    ])).toMatchObject({
      positional: ['model', 'add'],
      flags: {
        models: ['sensenova-6.7-flash-lite', 'deepseek-v4-flash', 'glm-5.2'],
        primaryModel: 'sensenova-6.7-flash-lite',
      },
    });
  });

  it('appends repeated repeatable flags instead of overwriting them', () => {
    expect(parseArgs([
      'model',
      'add',
      '--models',
      'A',
      '--models',
      'B',
      '--models=C',
    ])).toMatchObject({
      flags: { models: ['A', 'B', 'C'] },
    });
  });

  it('keeps model names aligned when both model lists use consecutive values', () => {
    expect(parseArgs([
      'model',
      'add',
      '--models',
      'A',
      'B',
      '--model-names',
      'Model A',
      'Model B',
    ])).toMatchObject({
      flags: {
        models: ['A', 'B'],
        modelNames: ['Model A', 'Model B'],
      },
    });
  });

  it('still accepts dash-prefixed values as the first repeatable value', () => {
    expect(parseArgs([
      'mcp',
      'add',
      '--args',
      '--stdio',
      'server.js',
      '--env',
      'TOKEN=secret',
    ])).toMatchObject({
      flags: {
        args: ['--stdio', 'server.js'],
        env: ['TOKEN=secret'],
      },
    });
  });

  it('collects a rule’s gap list and keeps the sample count as one value', () => {
    // 规则的两个新字段：缺口是可重复的（一条结论能缺好几样），
    // 样本量是单值（confidence 的分母）。两个都漏了只能靠 --confidence 自说自话。
    expect(parseArgs([
      'ops',
      'add',
      'rule',
      '--sampled-count',
      '12',
      '--gap',
      '评论只读到前 20 条',
      '--gap',
      '没有同题材对照组',
    ])).toMatchObject({
      flags: {
        sampledCount: '12',
        gap: ['评论只读到前 20 条', '没有同题材对照组'],
      },
    });
  });

  it('carries the sampling moment of a rule so its conclusion can expire', () => {
    // 样本量说「看了多少」，采样时刻说「什么时候看的」。少了时刻，结论
    // 永远不会过期 —— 三周前那批数据说的话会被当成今天的观察。
    expect(parseArgs([
      'ops',
      'add',
      'rule',
      '--sampled-at',
      '2026-11-12T09:30:00Z',
    ])).toMatchObject({
      flags: { sampledAt: '2026-11-12T09:30:00Z' },
    });

    const body = buildRequestBody('ops', 'add', ['rule'], {
      name: '开头 3 秒给数字',
      rule: '前 3 秒抛出具体数字比抽象描述起量明显',
      sampledAt: '2026-11-12T09:30:00Z',
    }) as { item: Record<string, unknown> };
    expect(body.item.sampledAt).toBe('2026-11-12T09:30:00Z');
  });
});

describe('hamuna CLI cron time handling', () => {
  it('adds a default IANA timezone to bare cron schedules on create paths', () => {
    expect(normalizeScheduleFlag('0 9 * * *', {
      fillMissingCronTimezone: true,
      defaultTimezone: 'Asia/Shanghai',
    })).toEqual({
      kind: 'cron',
      expr: '0 9 * * *',
      tz: 'Asia/Shanghai',
    });
  });

  it('leaves bare cron schedules timezone-free for update inheritance', () => {
    expect(normalizeScheduleFlag('0 9 * * *')).toEqual({
      kind: 'cron',
      expr: '0 9 * * *',
    });
  });

  it('fills missing JSON cron timezone on create but preserves explicit UTC', () => {
    expect(normalizeScheduleFlag('{"kind":"cron","expr":"0 9 * * *"}', {
      fillMissingCronTimezone: true,
      defaultTimezone: 'Asia/Shanghai',
    })).toMatchObject({
      kind: 'cron',
      expr: '0 9 * * *',
      tz: 'Asia/Shanghai',
    });

    expect(normalizeScheduleFlag('{"kind":"cron","expr":"0 9 * * *","tz":"UTC"}', {
      fillMissingCronTimezone: true,
      defaultTimezone: 'Asia/Shanghai',
    })).toMatchObject({
      kind: 'cron',
      expr: '0 9 * * *',
      tz: 'UTC',
    });
  });

  it('rejects retired loop schedules from ordinary cron commands', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => normalizeScheduleFlag('{"kind":"loop"}')).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('Goal Mode'));
      expect(error).toHaveBeenCalledWith(expect.stringContaining('hamuna goal create --objective-file'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('requires explicit offset or Z for one-shot dispatchAt strings', () => {
    expect(parseDispatchAtValue('2026-06-01T09:00:00+08:00')).toBe(Date.parse('2026-06-01T09:00:00+08:00'));
    expect(parseDispatchAtValue('2026-06-01T01:00:00Z')).toBe(Date.parse('2026-06-01T01:00:00Z'));
    expect(() => parseDispatchAtValue('2026-06-01T09:00:00')).toThrow(/explicit timezone offset or Z/);
  });

  it('marks legacy cron schedules without tz as UTC by default in display text', () => {
    expect(formatCronTaskScheduleForDisplay({
      schedule: { kind: 'cron', expr: '0 9 * * *' },
    }, 'long')).toBe('0 9 * * * @ UTC(default)');
  });

  it('formats instants with timezone name and offset for human output', () => {
    expect(formatCronInstantForDisplay('2026-07-09T01:00:00Z', 'Asia/Shanghai', 'long'))
      .toBe('2026-07-09 09:00 Asia/Shanghai (UTC+08:00)');
  });
});

describe('hamuna CLI browser search', () => {
  it('routes browser search to the browser/search admin route', () => {
    expect(buildRoute('browser', 'search', ['tauri webview'])).toBe('browser/search');
  });

  it('takes the query positionally or from --query', () => {
    expect(buildRequestBody('browser', 'search', ['tauri webview'], {})).toMatchObject({
      query: 'tauri webview',
    });
    expect(buildRequestBody('browser', 'search', [], { query: 'tauri webview' })).toMatchObject({
      query: 'tauri webview',
    });
  });

  it('forwards the engine only when one was given', () => {
    expect(buildRequestBody('browser', 'search', ['q'], { engine: 'bing' })).toMatchObject({
      query: 'q',
      engine: 'bing',
    });
    expect(buildRequestBody('browser', 'search', ['q'], {}).engine).toBeUndefined();
  });

  it('keeps the session id when one is passed', () => {
    expect(buildRequestBody('browser', 'search', ['q'], { session: 'sess-1' })).toMatchObject({
      sessionId: 'sess-1',
    });
  });

  it('rejects a search with no query', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'search', [], {})).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser search requires a query'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('advertises the search command in the top help', () => {
    expect(TOP_HELP).toContain('hamuna browser search "tauri webview"');
  });
});

describe('hamuna CLI browser upload', () => {
  it('takes the file path out of the repeatable --file flag', () => {
    // `--file` is repeatable (Space attachments take many), so the parser
    // collects an array. Reading it as a string dropped the value and the
    // command always answered "requires --file".
    const { positional, flags } = parseArgs([
      'browser', 'upload',
      '--selector', 'input[type=file]',
      '--file', './cover.png',
    ]);
    expect(positional).toEqual(['browser', 'upload']);
    expect(flags.file).toEqual(['./cover.png']);

    const body = buildRequestBody('browser', 'upload', positional.slice(2), flags);
    expect(body).toMatchObject({ selector: 'input[type=file]' });
    // Rust's `validate_file_path` rejects relative paths, so the CLI
    // resolves against the cwd it was invoked from.
    expect(body.file).toBe(resolve(process.cwd(), './cover.png'));
  });

  it('keeps an absolute file path untouched', () => {
    const absolute = resolve(process.cwd(), 'hamuna_files/cover.png');
    expect(buildRequestBody('browser', 'upload', [], {
      selector: 'input[type=file]',
      file: [absolute],
    })).toMatchObject({ selector: 'input[type=file]', file: absolute });
  });

  it('still accepts the file path positionally', () => {
    expect(buildRequestBody('browser', 'upload', ['./cover.png'], { selector: 'input[type=file]' }))
      .toMatchObject({ selector: 'input[type=file]', file: resolve(process.cwd(), './cover.png') });
  });

  it('rejects an upload with no file', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'upload', [], { selector: 'input[type=file]' }))
        .toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser upload requires --file'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('keeps every --file when several are given, as `files`', () => {
    // Douyin 图文 takes up to 12 images in one pick. Repeating --file selects
    // them into ONE input; Rust appends them all and fires a single `change`.
    // The old code rejected this outright, so a multi-image publish was
    // impossible from the CLI even though the page layer already appended.
    const body = buildRequestBody('browser', 'upload', [], {
      selector: 'input[type=file]',
      file: ['./1.png', './2.png', './3.png'],
    });
    expect(body).toMatchObject({ selector: 'input[type=file]' });
    expect(body.file).toBeUndefined();
    expect(body.files).toEqual([
      resolve(process.cwd(), './1.png'),
      resolve(process.cwd(), './2.png'),
      resolve(process.cwd(), './3.png'),
    ]);
  });

  it('sends a scalar tag for task list and thought list', () => {
    // `--tag` is repeatable for the ops ledger; the list filters take one.
    const { flags } = parseArgs(['task', 'list', '--tag', 'ops']);
    expect(flags.tag).toEqual(['ops']);
    expect(buildRequestBody('task', 'list', [], flags)).toMatchObject({ tag: 'ops' });
    expect(buildRequestBody('thought', 'list', [], flags)).toMatchObject({ tag: 'ops' });
  });
});

describe('hamuna CLI browser scroll', () => {
  const withExitSpy = (fn: () => void) => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      fn();
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  };

  it('routes scroll to its own admin route', () => {
    expect(buildRoute('browser', 'scroll', [])).toBe('browser/scroll');
  });

  it('turns wheel notches into pixels and keeps the direction', () => {
    // A mouse wheel is discrete: one notch = 100px, the same figure Chrome
    // uses. A trackpad is continuous, so it speaks in pixels directly.
    expect(buildRequestBody('browser', 'scroll', [], { down: '3' })).toMatchObject({ delta: 300 });
    expect(buildRequestBody('browser', 'scroll', [], { up: '2' })).toMatchObject({ delta: -200 });
    expect(buildRequestBody('browser', 'scroll', [], { delta: '800' })).toMatchObject({ delta: 800 });
    expect(buildRequestBody('browser', 'scroll', [], { delta: '-450' })).toMatchObject({ delta: -450 });
  });

  it('jumps to an edge and brings a target into view', () => {
    expect(buildRequestBody('browser', 'scroll', [], { to: 'bottom' })).toMatchObject({ to: 'bottom' });
    expect(buildRequestBody('browser', 'scroll', [], { to: 'top' })).toMatchObject({ to: 'top' });
    expect(buildRequestBody('browser', 'scroll', [], { selector: '#feed' })).toMatchObject({ selector: '#feed' });
    expect(buildRequestBody('browser', 'scroll', [], { text: '发布设置' })).toMatchObject({ text: '发布设置' });
  });

  it('keeps the session id when one is passed', () => {
    expect(buildRequestBody('browser', 'scroll', [], { session: 'sess-1', down: '1' })).toMatchObject({
      sessionId: 'sess-1',
      delta: 100,
    });
  });

  it('takes exactly one instruction — two would be silently ambiguous', () => {
    withExitSpy(() => {
      expect(() => buildRequestBody('browser', 'scroll', [], {})).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { down: '3', to: 'bottom' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { delta: '800', selector: '#x' })).toThrow('process.exit(2)');
    });
  });

  it('rejects a scroll that could not possibly move anything', () => {
    withExitSpy(() => {
      expect(() => buildRequestBody('browser', 'scroll', [], { delta: '0' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { delta: '12.5' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { to: 'middle' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { down: '0' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { up: '-1' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'scroll', [], { down: 'abc' })).toThrow('process.exit(2)');
    });
  });

  it('advertises the scroll command in the top help', () => {
    expect(TOP_HELP).toContain('hamuna browser scroll --down 3');
    expect(TOP_HELP).toContain('hamuna browser scroll --delta 800');
    expect(TOP_HELP).toContain('hamuna browser scroll --to bottom');
  });
});

describe('hamuna CLI browser net surface', () => {
  it('narrows by --match and asks for a body by --index', () => {
    expect(buildRequestBody('browser', 'net', [], {})).toEqual({});
    expect(buildRequestBody('browser', 'net', [], { match: 'aweme/post' })).toMatchObject({
      match: 'aweme/post',
    });
    // The index travels as `bodyOf`, not `index` — `index` already means the
    // image number for `image-data`, and reusing it would let a stale payload
    // make the two verbs read each other's argument.
    expect(buildRequestBody('browser', 'net', [], { match: 'aweme/post', index: '2' })).toMatchObject({
      match: 'aweme/post',
      bodyOf: 2,
    });
    expect(buildRequestBody('browser', 'net', [], { index: '2' })).toMatchObject({ bodyOf: 2 });
    expect(buildRequestBody('browser', 'net', [], { index: '2' })).not.toHaveProperty('index');
  });

  it('rejects a --index that is not a list position', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'net', [], { index: '-1' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'net', [], { index: 'abc' })).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser net --index'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('advertises net in the top help', () => {
    expect(TOP_HELP).toContain('hamuna browser net --match aweme/post');
  });
});

describe('hamuna CLI browser bench-find', () => {
  const DAY = 86400;
  const NOW = 1_800_000_000;

  it('routes bench-find without needing an admin route', () => {
    expect(buildRoute('browser', 'bench-find', ['野生菌'])).toBe('browser/bench-find');
  });

  it('builds the body from the positional keyword with sane gate defaults', () => {
    // 口径：最近 10 条点赞均值 ≥500，粉丝 ≥100 万（搜索页取粉丝 top3）。
    expect(buildRequestBody('browser', 'bench-find', ['野生菌'], {})).toEqual({
      keyword: '野生菌',
      platform: 'douyin',
      minLikes: 500,
      minFollowers: 1_000_000,
      maxFollowers: 0,
      targetFollowers: 0,
      sampleSize: 10,
      topFans: 3,
    });
    expect(
      buildRequestBody('browser', 'bench-find', [], {
        keyword: '露营',
        minLikes: '200',
        topFans: '5',
        workspace: '/w/sino',
      }),
    ).toMatchObject({ keyword: '露营', minLikes: 200, topFans: 5, workspace: '/w/sino' });
  });

  it('accepts --platform xiaohongshu and rejects unknown platforms', () => {
    expect(
      buildRequestBody('browser', 'bench-find', ['露营'], { platform: 'xiaohongshu' }),
    ).toMatchObject({ platform: 'xiaohongshu', keyword: '露营' });
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        buildRequestBody('browser', 'bench-find', ['x'], { platform: 'weibo' }),
      ).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'bench-find', ['x'], { platform: true })).toThrow(
        'process.exit(2)',
      );
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('uses the platform profile URL in judgeCandidate', () => {
    const out = judgeCandidate(
      {
        platform: 'xiaohongshu',
        nickname: 'A',
        userId: '5abc6f17e8ac2b109179dfdf',
        followerCount: 2_000_000,
        totalFavorited: 9_000_000,
        sampleSize: 10,
        avgLikes: 800,
        worksScanned: 12,
      },
      GATES,
    );
    expect(out.profileUrl).toBe('https://www.xiaohongshu.com/user/profile/5abc6f17e8ac2b109179dfdf');
    expect(out.platform).toBe('xiaohongshu');
  });

  it('allows lowering a gate to 0 instead of treating it as missing', () => {
    // 0 是合法门槛（「不看点赞」）。用 `||` 兜默认值会把它悄悄换回 500。
    expect(buildRequestBody('browser', 'bench-find', ['x'], { minLikes: '0' })).toMatchObject({
      minLikes: 0,
    });
  });

  it('rejects a missing keyword and a non-numeric gate', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'bench-find', [], {})).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'bench-find', ['x'], { minLikes: 'lots' })).toThrow(
        'process.exit(2)',
      );
      // 裸 `--min-likes` 解析成 true，Number(true) === 1 —— 门槛静默降成 1 比报错更坏。
      expect(() => buildRequestBody('browser', 'bench-find', ['x'], { minLikes: true })).toThrow(
        'process.exit(2)',
      );
      // 样本 0 条算不出均值 → 每个号都会被判「未知」；必须至少 1 条。
      expect(() => buildRequestBody('browser', 'bench-find', ['x'], { sampleSize: '0' })).toThrow(
        'process.exit(2)',
      );
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('averages likes over the most recent N works, ignoring older ones', () => {
    // 调用方已按 create_time 倒序排好，这里只取前 N 条。
    const newestFirst = [
      { create_time: NOW - 1 * DAY, statistics: { digg_count: 600 } },
      { create_time: NOW - 6 * DAY, statistics: { digg_count: 400 } },
      { create_time: NOW - 8 * DAY, statistics: { digg_count: 9000 } },
    ];
    expect(summarizeRecentLikes(newestFirst, 2)).toEqual({
      avgLikes: 500,
      sampleSize: 2,
      // 扫描数是「这个号一共给了多少条」，用来判断分页是否够。
      worksScanned: 3,
    });
  });

  it('reports avgLikes null rather than 0 when nothing was read', () => {
    // null 必须穿过后续判定变成「未知」，不能被当 0 判成「点赞太低」。
    expect(summarizeRecentLikes([], 10)).toEqual({ avgLikes: null, sampleSize: 0, worksScanned: 0 });
  });

  it('ignores a work with no digg_count instead of counting it as zero likes', () => {
    const out = summarizeRecentLikes(
      [
        { create_time: NOW - DAY, statistics: { digg_count: 50 } },
        { create_time: NOW - DAY, statistics: {} },
      ],
      10,
    );
    // 一条缺失不计入均值分母，否则会把均值往下拖。
    expect(out.avgLikes).toBe(50);
    // 但样本量按真正算进去的条数报 —— 少了它，读者会以为均值覆盖了 2 条。
    expect(out.sampleSize).toBe(1);
  });

  it('picks the top-N creators by followers, unknown followers last', () => {
    const cards = [
      { nickname: 'C', userId: 'c', followerCount: 100 },
      { nickname: 'A', userId: 'a', followerCount: 900 },
      { nickname: 'noid', userId: 'n', followerCount: null },
      { nickname: 'B', userId: 'b', followerCount: 400 },
    ];
    expect(pickTopByFollowers(cards, 3).map((c) => c.nickname)).toEqual(['A', 'B', 'C']);
    expect(pickTopByFollowers(cards, 4).map((c) => c.nickname)).toEqual(['A', 'B', 'C', 'noid']);
    // 先剔掉超过上限的大号，再取 topN —— 否则同量级的号永远被大号挤出候选池。
    const big = [
      { nickname: 'mega', userId: 'm', followerCount: 5_000_000 },
      { nickname: 'near', userId: 'n', followerCount: 4_000 },
      { nickname: 'small', userId: 's', followerCount: 300 },
    ];
    expect(pickTopByFollowers(big, 1, 10_000).map((c) => c.nickname)).toEqual(['near']);
    // 给了目标粉丝数时按离它最近排序：区间内不再偏向区间上限。
    const sameRange = [
      { nickname: 'high', userId: 'h', followerCount: 24_000 },
      { nickname: 'close', userId: 'c', followerCount: 8_500 },
      { nickname: 'low', userId: 'l', followerCount: 4_000 },
    ];
    expect(
      pickTopByFollowers(sameRange, 2, 24_000, 8_000).map((c) => c.nickname),
    ).toEqual(['close', 'low']);
    expect(
      buildRequestBody('browser', 'bench-find', ['x'], { targetFollowers: '8000' }),
    ).toMatchObject({ targetFollowers: 8000 });
  });

  const GATES = { minLikes: 500, minFollowers: 1_000_000, sampleSize: 10 };

  it('passes a candidate only when all gates hold', () => {
    const base = {
      nickname: 'A',
      userId: 'a',
      followerCount: 1_600_000,
      totalFavorited: 10_000_000,
      sampleSize: 10,
      avgLikes: 800,
      worksScanned: 18,
    };
    const ok = judgeCandidate(base, GATES);
    expect(ok.passes).toBe(true);
    expect(ok.profileUrl).toBe('https://www.douyin.com/user/a');

    const lowLikes = judgeCandidate({ ...base, avgLikes: 20 }, GATES);
    expect(lowLikes.passes).toBe(false);
    expect(lowLikes.note).toContain('点赞均值 20');

    const fewFollowers = judgeCandidate({ ...base, followerCount: 300_000 }, GATES);
    expect(fewFollowers.passes).toBe(false);
    expect(fewFollowers.note).toContain('粉丝 300000');

    const tooManyFollowers = judgeCandidate(
      { ...base, followerCount: 5_000_000 },
      { ...GATES, minFollowers: 100_000, maxFollowers: 3_000_000 },
    );
    expect(tooManyFollowers.passes).toBe(false);
    expect(tooManyFollowers.note).toContain('粉丝 5000000 > 3000000');

    // 样本不足 = 「没法判」，不是「点赞低」。两者的 note 必须能区分开。
    const thin = judgeCandidate({ ...base, sampleSize: 3 }, GATES);
    expect(thin.passes).toBe(false);
    expect(thin.note).toContain('只读到 3 条作品');
  });

  it('treats unknown data as failing, not as zero', () => {
    const unknown = judgeCandidate(
      {
        nickname: 'A',
        userId: 'a',
        followerCount: null,
        totalFavorited: null,
        sampleSize: 0,
        avgLikes: null,
        worksScanned: 0,
      },
      GATES,
    );
    expect(unknown.passes).toBe(false);
    expect(unknown.note).toContain('粉丝数未知');
    expect(unknown.note).toContain('点赞均值未知');
  });

  it('advertises bench-find in the top help', () => {
    expect(TOP_HELP).toContain('hamuna browser bench-find');
  });

  it('keeps walking pages until it has enough cards for the sample', () => {
    // 首屏只有 6 张卡，凑不满 10 条 —— 此时停下会把样本判成不足。
    const first = { walkedToEnd: false, itemCount: 6, needed: 10 };
    expect(profileWalkDecision({ ...first, learnedAnything: true, round: 0 })).toBe('continue');
    // 第二页带到 11 张 → 够 10 条，后面的更旧也用不上。
    expect(profileWalkDecision({ ...first, itemCount: 11, learnedAnything: true, round: 1 })).toBe('covered');
  });

  it('stops on the last page even when the sample is short', () => {
    // 新号 / 低频号：全部作品只有 3 条。走完了就是全部 —— 再滚是空转，
    // 样本不足由 judgeCandidate 报，不在这里硬凑。
    expect(
      profileWalkDecision({ walkedToEnd: true, itemCount: 3, needed: 10, learnedAnything: true, round: 2 }),
    ).toBe('covered');
  });

  it('counts only hydrated xhs like counts among the recent slice', () => {
    const items = [
      { note_id: 'a', statistics: { digg_count: 3 } },
      { note_id: 'b', statistics: {} },
      { note_id: 'c', statistics: { digg_count: 0 } },
      { note_id: 'd', statistics: { digg_count: 9 } },
    ];
    expect(usableProfileSampleCount(items, 2, 'xiaohongshu')).toBe(1);
    expect(usableProfileSampleCount(items, 3, 'xiaohongshu')).toBe(2);
    expect(usableProfileSampleCount(items, 2, 'douyin')).toBe(4);
  });

  it('gives up after two rounds that learn nothing', () => {
    // 登录墙 / 没有滚动容器：滚了也不出新卡。第一轮给页面一次机会，之后放弃。
    const stuck = { walkedToEnd: false, itemCount: 0, needed: 10 };
    expect(profileWalkDecision({ ...stuck, learnedAnything: true, round: 0 })).toBe('continue');
    expect(profileWalkDecision({ ...stuck, learnedAnything: false, round: 1 })).toBe('continue');
    expect(profileWalkDecision({ ...stuck, learnedAnything: false, round: 2 })).toBe('stalled');
  });

  it('pauses a different random duration after each browser action kind', () => {
    for (const action of ['navigate', 'click', 'eval', 'scroll'] as const) {
      const [minMs, maxMs] = HUMAN_ACTION_PAUSE_MS[action];
      expect(minMs).toBeGreaterThan(0);
      expect(maxMs).toBeGreaterThan(minMs);
      expect(humanPauseMs(action, () => 0)).toBe(minMs);
      expect(humanPauseMs(action, () => 0.5)).toBeGreaterThan(minMs);
      expect(humanPauseMs(action, () => 0.5)).toBeLessThan(maxMs);
      expect(humanPauseMs(action, () => 0.999)).toBeLessThanOrEqual(maxMs);
    }
  });

  it('applies a dynamic pause to every CLI browser route through callApi', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    const start = source.indexOf('async function callApi(');
    const end = source.indexOf('// video-canvas', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const callApi = source.slice(start, end);
    expect(callApi).toContain('const action = browserActionForRoute(route);');
    expect(callApi).toContain('await sleep(cliFastMode ? fastPauseMs(action) : humanPauseMs(action));');

    expect(browserActionForRoute('ops/read')).toBeNull();
    expect(browserActionForRoute('browser/navigate')).toBe('navigate');
    expect(browserActionForRoute('browser/open')).toBe('navigate');
    expect(browserActionForRoute('browser/click')).toBe('click');
    expect(browserActionForRoute('browser/fill')).toBe('click');
    expect(browserActionForRoute('browser/scroll')).toBe('scroll');
    expect(browserActionForRoute('browser/eval')).toBe('eval');
    expect(browserActionForRoute('browser/status')).toBe('eval');
    expect(browserActionForRoute('browser/unknown-future-verb')).toBe('eval');

    // bench-find 只走统一 callApi，不能再自己包一层造成双重停顿。
    const scrollStart = source.indexOf('async function humanScroll(');
    const scrollEnd = source.indexOf('function printMcpOAuth(');
    expect(scrollStart).toBeGreaterThan(-1);
    expect(scrollEnd).toBeGreaterThan(scrollStart);
    const benchSection = source.slice(scrollStart, scrollEnd);
    expect(benchSection).not.toContain('humanBrowserCall');
    expect(benchSection).toContain("callApi('browser/navigate'");
    expect(benchSection).toContain("callApi('browser/eval'");
    expect(benchSection).toContain("callApi('browser/scroll'");
    expect(benchSection).not.toContain("callApi('browser/click'");
  });
});

// 主页数据全部来自渲染后的 DOM（`browser eval` 的结构化结果）。这一段钉住
// 「卡内文字行 → 结构化卡」的口径：读错的方向是「少算 / 把置顶当年内更新」，
// 静默且不可复现。

describe('hamuna CLI DOM 作品卡', () => {
  // eval 拿回的原始形状：每个 /video/<id> 链接一条，lines 是卡内文字行。
  const RAW = [
    {
      id: '7457853876172016953',
      lines: ['置顶', '3114', '牛街庄的烧烤'],
    },
    {
      id: '7710464778167392890',
      lines: ['400', '斗南买花'],
    },
    {
      id: '7673484728423221690',
      lines: ['共创', '532', '拆快递#开箱'],
    },
  ];

  it('reads id, likes and title from the card text lines', () => {
    const cards = cardsFromEval(RAW);
    expect(cards.map((c) => c.awemeId)).toEqual([
      '7457853876172016953',
      '7710464778167392890',
      '7673484728423221690',
    ]);
    expect(cards.map((c) => c.likes)).toEqual([3114, 400, 532]);
    expect(cards.map((c) => c.title)).toEqual(['牛街庄的烧烤', '斗南买花', '拆快递#开箱']);
  });

  it('marks pinned cards so a year-old pin never counts as recent', () => {
    const cards = cardsFromEval(RAW);
    expect(cards[0]!.pinned).toBe(true);
    expect(cards[1]!.pinned).toBe(false);
    // 共创卡不是置顶 —— 漏判会让共创新品被排除，把活跃号判死。
    expect(cards[2]!.pinned).toBe(false);
  });

  it('does not read 置顶 inside a title as the pin marker', () => {
    const [card] = cardsFromEval([{ id: '7710464778167392890', lines: ['置顶帖复盘', '88'] }]);
    expect(card!.pinned).toBe(false);
    expect(card!.title).toBe('置顶帖复盘');
  });

  it('skips the 热点 badge instead of treating it as the work title', () => {
    const [card] = cardsFromEval([{ id: '7710464778167392890', lines: ['热点', '400', '斗南买花'] }]);
    expect(card!.likes).toBe(400);
    expect(card!.title).toBe('斗南买花');
  });

  it('treats a non-array or garbage payload as "nothing read"', () => {
    // 登录墙 / 空主页 / 未渲染完：空结果必须区别于「有卡但解析失败」。
    expect(cardsFromEval(null)).toEqual([]);
    expect(cardsFromEval({})).toEqual([]);
    expect(cardsFromEval([{ id: 'abc', lines: [] }])).toEqual([]);
  });

  it('drops a card with no lines rather than inventing a like count', () => {
    const [card] = cardsFromEval([{ id: '7710464778167392890', lines: [] }]);
    expect(card!.likes).toBeNull();
  });

  it('parses platform number text, including the rounded 万 form', () => {
    expect(parseCount('3114')).toBe(3114);
    expect(parseCount('5.3万')).toBe(53000);
    expect(parseCount('1.2w')).toBe(12000);
    // 繁体「萬」在看港澳台/海外账号主页时会出现，同一个量级。
    expect(parseCount('2.5萬')).toBe(25000);
    expect(parseCount('1.2亿')).toBe(120000000);
    // 解析不出来是「没读到」，不是 0 —— 0 会把点赞均值往下拖。
    expect(parseCount('置顶')).toBeNull();
    expect(parseCount('视频标题')).toBeNull();
    // K / M 不是中文平台的显示形式。当没读到，别瞎乘 —— 乘错就是假数据，
    // 而 `null` 会被均值跳过。
    expect(parseCount('1.2K')).toBeNull();
    expect(parseCount('3M')).toBeNull();
  });

  it('derives the publish time from the aweme snowflake', () => {
    // 校验值来自真实响应：这条作品 `create_time` = 1763712000 附近的同秒。
    const sec = awemeIdToSec('7710464778167392890');
    expect(sec).not.toBeNull();
    expect(new Date(sec! * 1000).getUTCFullYear()).toBe(2026);
    expect(awemeIdToSec('123')).toBeNull();
    expect(awemeIdToSec('not-a-number')).toBeNull();
  });

  it('feeds parsed cards into the gate math, skipping 置顶', () => {
    // 置顶帖（3114 赞）必须先剔掉：它混进均值会把一个普通号抬成「有热度」，
    // 而它的时间是多久以前的并不影响均值 —— 只看点赞数，所以静默失真。
    const items = cardsFromEval(RAW)
      .filter((card) => !card.pinned)
      .map((card) => ({
        create_time: awemeIdToSec(card.awemeId) ?? 0,
        statistics: card.likes === null ? {} : { digg_count: card.likes },
      }))
      .sort((a, b) => b.create_time - a.create_time);
    expect(summarizeRecentLikes(items, 10)).toEqual({
      avgLikes: 466,
      sampleSize: 2,
      worksScanned: 2,
    });
  });
});

describe('hamuna CLI 爆款作品 → 作者（bench-find 发现链条）', () => {
  const DY_USER = 'MS4wLjABAAAAdZIZXTMudi1CZufPA6-QEhfgMqsiCXpdM2rlKqdYGkfaRa2HsYeBBpaXLOK0yM7T';
  const XHS_ID = '5abc6f17e8ac2b109179dfdf';
  const NOTE = '65f0a1b2c3d4e5f6a7b8c9d0';

  it('searches works, not user cards', () => {
    expect(benchSearchUrl('douyin', '露营')).toBe(
      `https://www.douyin.com/search/${encodeURIComponent('露营')}?type=video`,
    );
    expect(benchSearchUrl('xiaohongshu', '露营')).toContain('search_result?keyword=');
  });

  it('keeps polling page render until cards appear instead of giving up after fixed ticks', async () => {
    let reads = 0;
    const late = await waitForRendered(
      async () => {
        reads += 1;
        return reads < 3 ? [] : ['card'];
      },
      (value) => value.length > 0,
      { timeoutMs: 200, pollMs: 5 },
    );
    expect(late).toEqual(['card']);
    expect(reads).toBe(3);

    let readyReads = 0;
    const immediate = await waitForRendered(
      async () => {
        readyReads += 1;
        return ['card'];
      },
      (value) => value.length > 0,
      { timeoutMs: 200, pollMs: 5 },
    );
    expect(immediate).toEqual(['card']);
    expect(readyReads).toBe(1);
  });

  it('returns the last read when the render wait times out', async () => {
    let reads = 0;
    const empty = await waitForRendered(
      async () => {
        reads += 1;
        return [] as string[];
      },
      (value) => value.length > 0,
      { timeoutMs: 30, pollMs: 5 },
    );
    expect(empty).toEqual([]);
    expect(reads).toBeGreaterThan(1);
  });

  it('waits by wall clock, not fast-mode tick count, on bench-find pages', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    const start = source.indexOf('async function runBenchFind(');
    const end = source.indexOf('async function runProfileWorks(', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const section = source.slice(start, end);
    expect(section).toContain('waitForRendered(readSearchWorks');
    expect(section).toContain('waitForRendered(\n      async () => profileHeaderFromEval');
    expect(section).not.toContain('i < 40');
    expect(section).not.toContain('cliFastMode) await sleep(200)');
  });

  it('reads douyin search authors from React fiber and profile stats from data-e2e nodes', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    expect(source).toContain("k.indexOf('__reactFiber$')");
    expect(source).toContain('data-e2e="user-info-fans"');
    expect(source).toContain('data-e2e="user-info-like"');
  });

  it('scopes profile cards to the card node and joins adjacent xhs stat lines', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/cli/hamuna.ts'), 'utf8');
    const cardStart = source.indexOf('const PROFILE_CARD_QUERY =');
    const cardEnd = source.indexOf('const XHS_PROFILE_CARD_QUERY =', cardStart);
    const cardQuery = source.slice(cardStart, cardEnd);
    expect(cardStart).toBeGreaterThan(-1);
    expect(cardQuery).toContain("const card = a.closest('li')");
    // 不能再往上爬找「带数字的祖先」：未水合时会爬到主页头部把昵称/粉丝数当作品。
    expect(cardQuery).not.toContain('up < 8');
    const headerStart = source.indexOf('const PROFILE_HEADER_QUERY =');
    const headerEnd = source.indexOf('export function profileHeaderFromEval', headerStart);
    const headerQuery = source.slice(headerStart, headerEnd);
    expect(headerQuery).toContain('head.slice(Math.max(0, i - 1), i + 2).join');
  });

  it('parses douyin search work cards with their author', () => {
    const works = worksFromSearchEval([
      {
        id: '7300000000000000001',
        lines: ['1.2万', '露营第一课', '露营老张'],
        userId: DY_USER,
        nickname: '露营老张',
      },
      { id: '7300000000000000002', lines: ['520', '装备清单'], userId: DY_USER, nickname: '露营老张' },
      { id: 'bad', lines: ['1万'], userId: DY_USER, nickname: 'x' },
      { id: '7300000000000000003', lines: ['1万'], userId: 'nope', nickname: 'x' },
    ]);
    expect(works).toHaveLength(2);
    expect(works[0]).toMatchObject({
      awemeId: '7300000000000000001',
      likes: 12000,
      userId: DY_USER,
      authorName: '露营老张',
    });
  });

  it('parses xhs search work cards with author and likes', () => {
    const works = worksFromSearchEval(
      [
        { id: NOTE, likesText: '1.2万', title: '露营装备清单', userId: XHS_ID, nickname: '老张' },
        { id: NOTE, likesText: '5', title: '重复', userId: XHS_ID, nickname: '老张' },
        {
          id: '65f0a1b2c3d4e5f6a7b8c9d1',
          likesText: '赞',
          title: '零赞',
          userId: 'bad',
          nickname: 'x',
        },
      ],
      'xiaohongshu',
    );
    expect(works).toHaveLength(1);
    expect(works[0]).toMatchObject({
      awemeId: NOTE,
      likes: 12000,
      userId: XHS_ID,
      authorName: '老张',
    });
  });

  it('filters works by likes, orders authors by hottest work, dedupes authors', () => {
    const works = [
      { awemeId: '1', pinned: false, likes: 300, title: '低', userId: 'a', authorName: 'A' },
      { awemeId: '2', pinned: false, likes: 5000, title: 'B爆款', userId: 'b', authorName: 'B' },
      { awemeId: '3', pinned: false, likes: 2000, title: 'A爆款', userId: 'a', authorName: 'A' },
      { awemeId: '4', pinned: false, likes: null, title: '未知', userId: 'c', authorName: 'C' },
      { awemeId: '5', pinned: false, likes: 9000, title: 'B更爆', userId: 'b', authorName: 'B' },
    ];
    const out = hotWorkAuthorsFromWorks(works, 500);
    expect(out.rawWorks).toBe(5);
    expect(out.belowLikes).toBe(2);
    expect(out.authors).toEqual([
      { userId: 'b', nickname: 'B', topWorkLikes: 9000, hotWorks: 2, sampleTitle: 'B更爆' },
      { userId: 'a', nickname: 'A', topWorkLikes: 2000, hotWorks: 1, sampleTitle: 'A爆款' },
    ]);
  });

  it('reads profile header stats for label-first, glued and xhs layouts', () => {
    expect(
      profileHeaderFromEval({ stats: ['获赞 1.2亿', '粉丝 5.3万', '关注 12'], bio: '野生菌科普' }),
    ).toEqual({ followerCount: 53000, totalFavorited: 120000000, bio: '野生菌科普' });
    expect(profileHeaderFromEval({ stats: ['5.3万获赞', '1.2万粉丝'], bio: '' })).toEqual({
      followerCount: 12000,
      totalFavorited: 53000,
      bio: '',
    });
    expect(
      profileHeaderFromEval(
        { stats: ['获赞与收藏 3.4万', '粉丝・12.4万', '笔记・5606'], bio: 'x' },
        'xiaohongshu',
      ),
    ).toEqual({ followerCount: 124000, totalFavorited: 34000, bio: 'x' });
    expect(
      profileHeaderFromEval(
        { stats: ['粉丝 2.5万', '获赞与收藏：1.1万'], bio: '' },
        'xiaohongshu',
      ),
    ).toEqual({ followerCount: 25000, totalFavorited: 11000, bio: '' });
    expect(profileHeaderFromEval(null)).toEqual({
      followerCount: null,
      totalFavorited: null,
      bio: '',
    });
  });

  it('joins adjacent xhs stat lines before parsing follower/like counts', () => {
    // 小红书主页把「数字」和「标签」拆成相邻两行；PROFILE_HEADER_QUERY 拼回
    // 「411 粉丝 1.2万」/「粉丝 1.2万 获赞与收藏」两种形态。
    expect(
      profileHeaderFromEval(
        { stats: ['45 关注 411 粉丝 1.2万', '粉丝 1.2万 获赞与收藏'], bio: '' },
        'xiaohongshu',
      ),
    ).toEqual({ followerCount: 411, totalFavorited: 12000, bio: '' });
  });

  it('never reads the followed count as douyin follower count', () => {
    // 创作者后台概况栏真实 innerText（2026-12-26 实测）：关注 45 / 粉丝指数 9 / 获赞 0。
    expect(profileHeaderFromEval({ stats: ['关注 45', '粉丝指数 9', '获赞 0'], bio: '' })).toEqual({
      followerCount: 9,
      totalFavorited: 0,
      bio: '',
    });
    // 压平成一行时，旧兜底 `45 粉丝` 会把关注数当粉丝数。
    expect(profileHeaderFromEval({ stats: ['关注 45 粉丝指数 9 获赞 0'], bio: '' })).toEqual({
      followerCount: 9,
      totalFavorited: 0,
      bio: '',
    });
    // 「粉丝」标签后没有数字时，宁可未知也不拿关注数顶替。
    expect(profileHeaderFromEval({ stats: ['关注 45 粉丝'], bio: '' })).toEqual({
      followerCount: null,
      totalFavorited: null,
      bio: '',
    });
  });
});

describe('hamuna CLI 小红书 DOM 卡', () => {
  const XHS_NOTE_ID = '65f0a1b2c3d4e5f6a7b8c9d0';

  it('reads xhs note cards, mapping 赞 to zero and pin marker', () => {
    const cards = cardsFromEval(
      [
        { id: XHS_NOTE_ID, pinned: true, likesText: '3114', title: '置顶帖' },
        { id: '65f0a1b2c3d4e5f6a7b8c9d1', pinned: false, likesText: '赞', title: '没人看' },
        { id: '65f0a1b2c3d4e5f6a7b8c9d2', pinned: false, likesText: '1.2万', title: '爆款' },
        { id: '65f0a1b2c3d4e5f6a7b8c9d3', pinned: false, likesText: '', title: '主页网格 0 赞' },
        { id: '65f0a1b2c3d4e5f6a7b8c9d4', pinned: false, likesText: null, title: '没有点赞节点' },
      ],
      'xiaohongshu',
    );
    expect(cards.map((c) => c.likes)).toEqual([3114, 0, 12000, 0, null]);
    expect(cards[0]!.pinned).toBe(true);
    expect(cards[1]!.pinned).toBe(false);
  });

  it('feeds xhs cards into gate math without inventing a publish time', () => {
    const cards = cardsFromEval(
      [
        { id: XHS_NOTE_ID, pinned: false, likesText: '400', title: 'a' },
        { id: '65f0a1b2c3d4e5f6a7b8c9d1', pinned: false, likesText: '600', title: 'b' },
      ],
      'xiaohongshu',
    );
    const items = cards.map((card) => ({
      note_id: card.awemeId,
      statistics: card.likes === null ? {} : { digg_count: card.likes },
    }));
    expect(summarizeRecentLikes(items, 10)).toEqual({
      avgLikes: 500,
      sampleSize: 2,
      worksScanned: 2,
    });
  });
});

describe('hamuna CLI net body rendering', () => {
  const url = 'https://www.douyin.com/aweme/v1/web/aweme/post/?sec_user_id=X';

  it('prints a real body raw and nothing else', () => {
    expect(formatNetBody({ body: '{"aweme_list":[]}', status: 200, url })).toBe('{"aweme_list":[]}');
  });

  it('treats a 200-with-0-bytes as a refused request, never as "no data"', () => {
    const out = formatNetBody({ body: '', status: 200, url, platformId: 'douyin' });
    expect(out).toContain('empty response');
    expect(out).toContain('refused');
    expect(out).toContain('do not record "0 works"');
    // Reuses the platform's real login-wall vocabulary — not a hardcoded guess.
    expect(out).toContain('扫码登录');
    expect(out).not.toContain('(empty body)');
  });

  it('states an error status as a rejected request', () => {
    const out = formatNetBody({ body: '', status: 403, url });
    expect(out).toContain('HTTP 403');
    expect(out).toContain('rejected');
  });

  it('distinguishes "no body captured" from "empty body"', () => {
    const out = formatNetBody({ body: null, status: 200, url });
    expect(out).toContain('no body captured');
    expect(out).toContain('NOT "the request returned nothing"');
  });

  it('infers the platform from the URL when none is passed', () => {
    const out = formatNetBody({ body: '', status: 200, url });
    expect(out).toContain('扫码登录');
  });
});

describe('hamuna CLI browser login surface', () => {
  it('sends no credentials for images', () => {
    expect(buildRequestBody('browser', 'images', [], {})).toEqual({});
    expect(buildRequestBody('browser', 'images', [], { session: 's1' })).toEqual({ sessionId: 's1' });
  });

  it('takes the image index from --index or positionally', () => {
    expect(buildRequestBody('browser', 'image-data', [], { index: '2' })).toMatchObject({ index: 2 });
    expect(buildRequestBody('browser', 'image-data', ['3'], {})).toMatchObject({ index: 3 });
  });

  it('rejects an image-data call with no usable index', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'image-data', [], {})).toThrow('process.exit(2)');
      expect(() => buildRequestBody('browser', 'image-data', [], { index: '-1' })).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser image-data requires --index'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('rejects a login with no --user before reading stdin', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'login', [], {})).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser login requires --user'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });
});

describe('hamuna CLI browser multi-tab surface', () => {
  it('routes the tab verbs to their own admin routes', () => {
    expect(buildRoute('browser', 'tabs', [])).toBe('browser/tabs');
    expect(buildRoute('browser', 'select', [])).toBe('browser/select');
  });

  it('asks for the tab list without any extra payload', () => {
    expect(buildRequestBody('browser', 'tabs', [], {})).toEqual({});
    expect(buildRequestBody('browser', 'tabs', [], { session: 's1' })).toEqual({ sessionId: 's1' });
  });

  it('takes the tab index from --tab as a number', () => {
    expect(buildRequestBody('browser', 'select', [], { tab: '2' })).toMatchObject({ tab: 2 });
  });

  it('rejects a select with no tab index', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'select', [], {})).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('browser select requires --tab'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('opens in an extra tab only when --new-tab is given', () => {
    expect(buildRequestBody('browser', 'open', ['https://example.com'], {})).toMatchObject({
      url: 'https://example.com',
    });
    expect(buildRequestBody('browser', 'open', ['https://example.com'], {}).newTab).toBeUndefined();
    expect(buildRequestBody('browser', 'open', ['https://example.com'], { newTab: true })).toMatchObject({
      url: 'https://example.com',
      newTab: true,
    });
  });

  it('advertises the multi-tab commands in the top help', () => {
    expect(TOP_HELP).toContain('hamuna browser tabs');
    expect(TOP_HELP).toContain('hamuna browser select');
  });
});

describe('hamuna CLI operations ledger', () => {
  it('routes every verb to the store route that matches it', () => {
    expect(buildRoute('ops', 'list', [])).toBe('ops/read');
    expect(buildRoute('ops', 'add', ['topic'])).toBe('ops/upsert');
    expect(buildRoute('ops', 'update', ['topic'])).toBe('ops/upsert');
    expect(buildRoute('ops', 'remove', ['topic'])).toBe('ops/delete');
    // Kind-first order resolves to the same routes.
    expect(buildRoute('ops', 'topic', ['add'])).toBe('ops/upsert');
    expect(buildRoute('ops', 'topic', ['remove'])).toBe('ops/delete');
  });

  it('sends only the fields the caller changed', () => {
    const body = buildRequestBody('ops', 'update', ['topic'], {
      id: 'topic-1',
      status: 'produced',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({ kind: 'topic', status: 'produced', id: 'topic-1' });
    expect(body.item.title).toBeUndefined();
    expect(body.item.tags).toBeUndefined();
  });

  it('builds a create payload from the required fields and the repeatable ones', () => {
    const body = buildRequestBody('ops', 'add', ['topic'], {
      title: '一条选题',
      platform: 'douyin',
      angle: '专业解读：这一点没人说清',
      tag: ['热点', '对比'],
      ref: 'https://example.com/hot',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'topic',
      title: '一条选题',
      platform: 'douyin',
      angle: '专业解读：这一点没人说清',
      tags: ['热点', '对比'],
      sourceRefs: ['https://example.com/hot'],
    });
  });

  it('--selfcheck-file 透传到 topic body 并把相对路径解析成绝对路径', () => {
    const body = buildRequestBody('ops', 'add', ['topic'], {
      title: '一条选题',
      platform: 'douyin',
      angle: '角度',
      selfcheckFile: 'ops/topics/a.check.json',
    }) as { item: Record<string, unknown> };

    expect(body.item.selfcheckFile).toBe(resolve(process.cwd(), 'ops/topics/a.check.json'));
    // 不传时 body 里不出现这个键（update / 人写不需要它）。
    const update = buildRequestBody('ops', 'update', ['topic'], {
      id: 'topic-1',
      status: 'planned',
    }) as { item: Record<string, unknown> };
    expect(update.item.selfcheckFile).toBeUndefined();
  });

  it('keeps review metrics nested so a partial update keeps the other counters', () => {
    const body = buildRequestBody('ops', 'update', ['review'], {
      id: 'review-1',
      views: 900,
    }) as { item: Record<string, unknown> };

    expect(body.item.metrics).toEqual({ views: 900 });
  });

  it('carries the audience quote through so a review keeps the evidence in words', () => {
    // 评论原话不进 metrics —— 它是文本，不是计数器。只光有「28 条评论」
    // 这个数字，谁也没法复核「有多少人问价」，得留一句原话在。
    const body = buildRequestBody('ops', 'add', ['review'], {
      assetId: 'asset-1',
      platform: 'douyin',
      publishedAt: '2026-11-10T20:00:00+08:00',
      commentSample: '这个折叠桌多少钱？',
    }) as { item: Record<string, unknown> };

    expect(body.item.commentSample).toBe('这个折叠桌多少钱？');
    expect(body.item.metrics).toBeUndefined();
  });

  it('carries the evidence kind through so strength and kind stay separate', () => {
    // --confidence 说「多可信」，--basis 说「凭的是什么」。两个都要能传：
    // 少了 basis，0.9 的推断和 0.9 的核实过在界面上长得一模一样。
    const body = buildRequestBody('ops', 'add', ['rule'], {
      name: '开头 3 秒给数字',
      rule: '前 3 秒抛出具体数字比抽象描述起量明显',
      confidence: 0.4,
      basis: 'inference',
    }) as { item: Record<string, unknown> };

    expect(body.item.basis).toBe('inference');
    expect(body.item.confidence).toBe(0.4);
  });

  it('lets the agent rename an account but never declare it logged in', () => {
    // 登录态的权威是浏览器 cookie。CLI 的字段白名单里没有 loginState →
    // 调用方传了也进不了载荷。Agent 自己说「已登录」会让界面显示「已登录」
    // 而实际没登录，然后照着这个假状态去自动发布。
    const body = buildRequestBody('ops', 'update', ['account'], {
      platform: 'douyin',
      displayName: '露营装备小王',
      loginState: 'success',
      lastCheckedAt: '2026-11-15T10:00:00.000Z',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'account',
      platform: 'douyin',
      displayName: '露营装备小王',
    });
  });

  it('requires a platform when creating an account', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'add', ['account'], { displayName: '无名号' })).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--platform'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('carries the product / cta / platform-work-id fields through to the ledger', () => {
    // These three are the fields the publish lane writes back through; if a
    // flag is missing from OPS_FIELDS it is silently dropped here, and the
    // only symptom is a ledger that quietly forgets what it was promoting.
    const body = buildRequestBody('ops', 'update', ['asset'], {
      id: 'asset-1',
      product: '露营折叠桌',
      cta: '进店看新款',
      platformWorkId: '7493...',
    }) as { item: Record<string, unknown> };

    expect(body.item).toMatchObject({
      kind: 'asset',
      id: 'asset-1',
      product: '露营折叠桌',
      cta: '进店看新款',
      platformWorkId: '7493...',
    });
  });

  it('carries the pre-publish prediction and review verdict through to the ledger', () => {
    // 押注是复盘的锚：flag 没登记进 OPS_FIELDS 会被静默丢掉，台账里永远
    // 没有可对账的预测，而 store 的 ready 闸门只会报「缺押注」。
    const asset = buildRequestBody('ops', 'update', ['asset'], {
      id: 'asset-1',
      prediction: '说中折叠桌痛点，播放能过中位',
    }) as { item: Record<string, unknown> };
    expect(asset.item).toMatchObject({
      kind: 'asset',
      id: 'asset-1',
      prediction: '说中折叠桌痛点，播放能过中位',
    });

    const review = buildRequestBody('ops', 'update', ['review'], {
      id: 'review-1',
      predictionVerdict: 'hit',
    }) as { item: Record<string, unknown> };
    expect(review.item).toMatchObject({
      kind: 'review',
      id: 'review-1',
      predictionVerdict: 'hit',
    });
  });

  it('carries the source-ref through so intake can point back at the raw material', () => {
    // sourceRef is the only pointer from a ledger entry back to the batch of
    // raw files the human dropped in. If it gets dropped here, the produce
    // step has nothing to read the selling points from and starts guessing.
    const body = buildRequestBody('ops', 'add', ['asset'], {
      title: '露营折叠桌',
      platform: 'douyin',
      sourceRef: 'ops/assets/imported/2026-11-15/折叠桌',
    }) as { item: Record<string, unknown> };

    expect(body.item).toMatchObject({
      kind: 'asset',
      sourceRef: 'ops/assets/imported/2026-11-15/折叠桌',
    });
  });

  it('omits the workspace unless one was named', () => {
    expect(buildRequestBody('ops', 'list', [], {})).toEqual({});
    expect(buildRequestBody('ops', 'list', [], { workspace: '/tmp/ws' })).toEqual({ workspace: '/tmp/ws' });
  });

  it('refuses a create without the fields the store requires', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'add', ['topic'], { title: '无平台' })).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--platform'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('requires an id for update and remove', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'update', ['topic'], { status: 'planned' })).toThrow('process.exit(2)');
      expect(() => buildRequestBody('ops', 'remove', ['topic'], {})).toThrow('process.exit(2)');
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('carries a clue through with its natural key intact', () => {
    // commentId 是线索的天然键：少它就判不了重，重复采集会把「多少人问价」
    // 灌上假数。载荷里必须原样带着它。
    const body = buildRequestBody('ops', 'add', ['clue'], {
      platform: 'douyin',
      commentId: 'c-1',
      authorName: '小王',
      content: '多少钱？',
      intent: 'price',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'clue',
      platform: 'douyin',
      commentId: 'c-1',
      authorName: '小王',
      content: '多少钱？',
      intent: 'price',
    });
  });

  it('refuses a clue without its natural key', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'add', ['clue'], { platform: 'douyin', content: '多少钱？' }))
        .toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--comment-id'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('locates a clue by its natural key so the agent need not list first', () => {
    // 与方向 / 账号同理：天然键能定位到唯一一条，强制 --id 就是白跑一趟。
    const body = buildRequestBody('ops', 'update', ['clue'], {
      platform: 'douyin',
      commentId: 'c-1',
      status: 'qualified',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'clue',
      platform: 'douyin',
      commentId: 'c-1',
      status: 'qualified',
    });
  });

  it('carries a benchmark through with its natural key intact', () => {
    const body = buildRequestBody('ops', 'add', ['benchmark'], {
      platform: 'douyin',
      profileUrl: 'https://www.douyin.com/user/abc',
      name: '露营老王',
      why: '同赛道，讲解式开头',
      source: 'user',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'benchmark',
      platform: 'douyin',
      profileUrl: 'https://www.douyin.com/user/abc',
      name: '露营老王',
      why: '同赛道，讲解式开头',
      source: 'user',
    });
  });

  it('refuses a benchmark without its natural key', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'add', ['benchmark'], { platform: 'douyin', name: '露营老王' }))
        .toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--profile-url'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('locates a material by its path so the note can be written without a list first', () => {
    // 面板的「一键分析」把待描述的图片路径交给 Agent，Agent 照着写
    // `ops update material --path … --note …`。天然键没登记 material 时，这条
    // 命令会在 CLI 被拒「requires --id」—— 而 Rust 侧一直是按 path 找的，
    // 断点只在这一层。skill 文档也这么教，两边不能各说各的。
    const body = buildRequestBody('ops', 'update', ['material'], {
      path: 'ops/materials/1.jpg',
      note: '折叠桌正面',
    }) as { item: Record<string, unknown> };

    expect(body.item).toEqual({
      kind: 'material',
      path: 'ops/materials/1.jpg',
      note: '折叠桌正面',
    });
  });

  it('still requires an id for a material update that names no path', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('ops', 'update', ['material'], { note: '折叠桌正面' }))
        .toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--path'));
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('collects the repeatable ledger flags', () => {
    const { flags } = parseArgs([
      'ops', 'add', 'asset', '--tag', 'a', 'b', '--shot', '{"no":1}', '--shot', '{"no":2}',
    ]);
    expect(flags.tag).toEqual(['a', 'b']);
    expect(flags.shot).toEqual(['{"no":1}', '{"no":2}']);
  });

  it('narrows a JSON read to the requested kind', () => {
    // The store always answers with the whole ledger. A skill asking for
    // "the rules" must not have to filter the JSON itself.
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printResult('ops', 'list', {
        success: true,
        data: {
          state: {
            topics: [{ id: 'topic-1', title: '一条选题' }],
            assets: [{ id: 'asset-1', title: '一条素材' }],
            reviews: [{ id: 'review-1' }],
            rules: [{ id: 'rule-1', name: '一条规则' }],
          },
        },
      }, true, {}, ['rule']);
      const printed = JSON.parse(log.mock.calls.flat().join('\n')) as {
        data: { state: Record<string, unknown[]> };
      };
      expect(printed.data.state.rules).toHaveLength(1);
      expect(printed.data.state.topics).toEqual([]);
      expect(printed.data.state.assets).toEqual([]);
      expect(printed.data.state.reviews).toEqual([]);
    } finally {
      log.mockRestore();
    }
  });

  it('applies --status on a list read instead of dropping it', () => {
    // Before this, `ops list clue --status new` returned every clue: the flag
    // was consumed by the parser and never reached any filter. A skill that
    // trusted it would treat "all clues" as "the new ones" and re-read the
    // same comments every round.
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printResult('ops', 'list', {
        success: true,
        data: {
          state: {
            clues: [
              { id: 'clue-1', status: 'new', content: '想看露营灯测评' },
              { id: 'clue-2', status: 'archived', content: '多少钱' },
            ],
          },
        },
      }, true, { status: 'new' }, ['clue']);
      const printed = JSON.parse(log.mock.calls.flat().join('\n')) as {
        data: { state: { clues: Array<{ id: string }> } };
      };
      expect(printed.data.state.clues.map((c) => c.id)).toEqual(['clue-1']);
    } finally {
      log.mockRestore();
    }
  });

  it('marks rule freshness in the JSON a skill reads to inherit conclusions', () => {
    // 继承式回流的热路径：Agent 靠 `hamuna ops list rule --json` 拿上一轮的
    // 结论去选题。过期信号只出现在人读的界面里 = 等于没有 —— Agent 读到的是
    // 一条没写采样时刻的旧结论，它以为那就是现在的观察。
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const staleAt = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      printResult('ops', 'list', {
        success: true,
        data: {
          state: {
            rules: [
              { id: 'rule-old', name: '旧结论', sampledAt: staleAt },
              { id: 'rule-new', name: '新结论', sampledAt: new Date().toISOString() },
              { id: 'rule-undated', name: '没记时刻' },
            ],
          },
        },
      }, true, {}, ['rule']);
      const printed = JSON.parse(log.mock.calls.flat().join('\n')) as {
        data: { state: { rules: Array<Record<string, unknown>> } };
      };
      const rules = printed.data.state.rules;
      expect(rules.map((r) => r.freshness)).toEqual(['stale', 'fresh', 'unknown']);
      expect(rules[0].sampledAgeDays).toBe(60);
      expect(rules[2].sampledAgeDays).toBeNull();
    } finally {
      log.mockRestore();
    }
  });

  it('marks rule freshness on the human-readable ledger line', () => {
    // 人读的那条线也得说得出依据多久了。过期信号只标在 JSON 里 = 只有 Agent
    // 看得到过期，人看到的是一条跟平时一模一样的结论。
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const staleAt = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      printResult('ops', 'list', {
        success: true,
        data: {
          state: {
            rules: [
              { id: 'rule-old', name: '旧结论', sampledAt: staleAt },
              { id: 'rule-undated', name: '没记时刻' },
            ],
          },
        },
      }, false, {}, ['rule']);
      const out = log.mock.calls.flat().join('\n');
      expect(out).toContain('STALE · sampled 60d ago');
      expect(out).toContain('sampled time unknown');
    } finally {
      log.mockRestore();
    }
  });

  it('prints the material note with who wrote it', () => {
    // Agent 读台账挑素材时，唯一能分出「这是用户说的」还是「这是我上一轮
    // 猜的」的就是这一行。不打印，下一轮就会把猜测当既定事实用。
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printResult('ops', 'list', {
        success: true,
        data: {
          state: {
            materials: [
              {
                id: 'material-1',
                fileName: '1.jpg',
                path: 'ops/materials/1.jpg',
                note: '折叠桌正面',
                noteSource: 'user',
              },
              {
                id: 'material-2',
                fileName: '2.jpg',
                path: 'ops/materials/2.jpg',
                note: '大概是包装盒',
                noteSource: 'agent',
              },
            ],
          },
        },
      }, false, {}, ['material']);
      const out = log.mock.calls.flat().join('\n');
      expect(out).toContain('Materials (2)');
      expect(out).toContain('用户写的');
      expect(out).toContain('折叠桌正面');
      expect(out).toContain('Agent 推测');
      expect(out).toContain('ops/materials/2.jpg');
    } finally {
      log.mockRestore();
    }
  });

  it('add material takes --path and --note, and does not send a self-asserted noteSource', () => {
    // noteSource 由写入门决定。载荷里出现这个键 = 调用方能冒充作者，
    // 「Agent 猜的」和「人说的」就再也分不开了。
    const body = buildRequestBody('ops', 'add', ['material'], {
      path: 'ops/materials/1.jpg',
      note: '折叠桌正面',
      noteSource: 'user',
    }) as { item?: Record<string, unknown> };
    expect(body.item).toMatchObject({
      kind: 'material',
      path: 'ops/materials/1.jpg',
      note: '折叠桌正面',
    });
    expect(body.item).not.toHaveProperty('noteSource');
  });

  it('adds a sku with repeatable --image, --text-files and --text', () => {
    const { flags } = parseArgs([
      '--name', '折叠桌-胡桃木',
      '--image', 'ops/materials/1.jpg',
      '--image', 'ops/materials/2.jpg',
      '--text-files', 'ops/materials/spec.md',
      '--text', '尺寸 120×60',
      '--text', '承重 50kg',
    ]);
    const body = buildRequestBody('ops', 'add', ['sku'], flags) as { item: Record<string, unknown> };
    expect(body.item).toEqual({
      kind: 'sku',
      name: '折叠桌-胡桃木',
      images: ['ops/materials/1.jpg', 'ops/materials/2.jpg'],
      textFiles: ['ops/materials/spec.md'],
      texts: ['尺寸 120×60', '承重 50kg'],
    });
  });

  it('updates a sku by its natural key without --id', () => {
    const { flags } = parseArgs([
      '--name', '折叠桌-胡桃木',
      '--text', '承重 50kg',
    ]);
    const body = buildRequestBody('ops', 'update', ['sku'], flags) as { item: Record<string, unknown> };
    expect(body.item).toEqual({
      kind: 'sku',
      name: '折叠桌-胡桃木',
      texts: ['承重 50kg'],
    });
  });

  it('keeps a single --text a string for browser / tts callers', () => {
    expect(parseArgs(['--text', 'Sign in']).flags.text).toBe('Sign in');
  });

  it('refuses a topic whose --angle is blank, not just missing', () => {
    // 数据里有三条空 angle 的选题：CLI 只查「flag 出现过」，`--angle ""` 就过了，
    // 而 ops-produce 靠这句话定开头钩子 —— 空串让它重新猜一遍。
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      // 走真实解析路径：`--angle ""` 得到的是空串，不是 boolean true，
      // 否则「必填」在这里就落空了。
      const parsed = parseArgs([
        'ops', 'add', 'topic', '--title', '露营桌对比', '--platform', 'douyin', '--angle', '',
      ]);
      expect(parsed.flags.angle).toBe('');
      expect(() => buildRequestBody('ops', 'add', ['topic'], parsed.flags)).toThrow('process.exit(2)');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('--angle'));

      // update 同样拦：否则一次 update 就能把必填清回去。
      expect(() => buildRequestBody('ops', 'update', ['topic'], { id: 'topic-1', angle: '' })).toThrow(
        'process.exit(2)',
      );
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('still allows clearing a non-required field with an empty value', () => {
    // 必填的空值拦截不能波及其它字段 —— 空串是补丁语义里显式清空的手段。
    const body = buildRequestBody('ops', 'update', ['topic'], { id: 'topic-1', note: '' }) as {
      item: Record<string, unknown>;
    };
    expect(body.item).toMatchObject({ id: 'topic-1', note: '' });
  });

  it('prints the ledger and the written record id', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printResult('ops', 'list', {
        success: true,
        data: { state: { topics: [{ id: 'topic-1', title: '一条选题', platform: 'douyin', status: 'idea' }] } },
      }, false);
      expect(log.mock.calls.flat().join('\n')).toContain('topic-1');

      log.mockClear();
      printResult('ops', 'add', {
        success: true,
        data: { id: 'topic-9', state: { topics: [{ id: 'topic-9', title: '新选题' }] } },
      }, false, {}, ['topic']);
      const written = log.mock.calls.flat().join('\n');
      expect(written).toContain('topic-9');
      expect(written).toContain('hamuna ops update topic --id topic-9');
    } finally {
      log.mockRestore();
    }
  });

  it('a topic points at the run that produced it', () => {
    // 反指是唯一的挂载方向：run 里不存 topic id 列表，所以 `--run-id` 必须
    // 真的走到载荷里，否则这一轮就是永远空的容器。
    const body = buildRequestBody('ops', 'add', ['topic'], {
      title: '一条选题',
      platform: 'douyin',
      angle: '专业解读：这一点没人说清',
      runId: 'run-1a2b3c4d',
    }) as { item: Record<string, unknown> };

    expect(body.item.runId).toBe('run-1a2b3c4d');
  });

  it('a topic points at the SKU it promotes', () => {
    const body = buildRequestBody('ops', 'add', ['topic'], {
      title: '一条选题',
      platform: 'douyin',
      angle: '专业解读：这一点没人说清',
      runId: 'run-1a2b3c4d',
      skuId: 'sku-1a2b3c4d',
    }) as { item: Record<string, unknown> };

    expect(body.item.skuId).toBe('sku-1a2b3c4d');
  });

  it('refuses a new topic with no run and names the runs that do exist', () => {
    // 这是「发布没有轮次」那条断链的入口。三个产出选题的 skill 示例以前都不传
    // `--run-id`，于是台账里长出一批不属于任何一轮的选题 —— 面板轮次视图里永远
    // 看不到，台账本身却毫无异常。挡在写的那一刻，比事后在面板上发现便宜得多。
    const state = { runs: [{ id: 'run-aaa' }, { id: 'run-bbb' }] };
    const error = opsRunChainError('topic', { title: '一条选题' }, true, state);

    expect(error).toContain('--run-id');
    // 报错要自带下一步：列出已有的 run id，否则调用方还得再 list 一遍。
    expect(error).toContain('run-aaa');
    expect(error).toContain('run-bbb');
    expect(error).toContain('hamuna ops add run');
  });

  it('refuses a runId that points at no run in the ledger', () => {
    const state = { runs: [{ id: 'run-aaa' }] };
    const error = opsRunChainError('topic', { runId: 'run-typo' }, true, state);

    expect(error).toContain('run-typo');
    expect(error).toContain('run-aaa');
    expect(opsRunChainError('topic', { runId: 'run-aaa' }, true, state)).toBeNull();
  });

  it('leaves updates that do not touch runId alone', () => {
    // 补丁语义：改个标题不该被轮次校验拦住，老台账里的独立选题也要能继续改。
    const state = { runs: [] };
    expect(opsRunChainError('topic', { title: '改标题' }, false, state)).toBeNull();
    // 显式传空串是合法脱钩（store 同口径），不是「忘了填」。
    expect(opsRunChainError('topic', { runId: '' }, false, state)).toBeNull();
    // 但 update 里新挂一个不存在的 run 同样要拒。
    expect(opsRunChainError('topic', { runId: 'run-typo' }, false, state)).not.toBeNull();
  });

  it('does not gate any other kind on a run', () => {
    const state = { runs: [] };
    expect(opsRunChainError('asset', { title: '一条素材' }, true, state)).toBeNull();
    expect(opsRunChainError('run', {}, true, state)).toBeNull();
  });

  it('builds a run with input snapshots as JSON objects', () => {
    const body = buildRequestBody('ops', 'add', ['run'], {
      platform: 'douyin',
      goal: '给干菌子找一条能做的角度',
      sampledAt: '2026-12-02T10:00:00+08:00',
      runSource: [
        JSON.stringify({ url: 'https://www.douyin.com/hot/1', title: '菌子火锅翻车', metric: '5633 赞', hotlist: true }),
        JSON.stringify({ url: 'https://www.douyin.com/user/abc', title: '菌彩', benchmarkId: 'benchmark-1' }),
      ],
      conclusion: '这一轮推反常识那条',
      blockedOn: '抖音登录态失效',
    }) as { item: Record<string, unknown> };

    expect(body.item.kind).toBe('run');
    expect(body.item.goal).toBe('给干菌子找一条能做的角度');
    expect(body.item.blockedOn).toBe('抖音登录态失效');
    expect(body.item.sources).toEqual([
      { url: 'https://www.douyin.com/hot/1', title: '菌子火锅翻车', metric: '5633 赞', hotlist: true },
      { url: 'https://www.douyin.com/user/abc', title: '菌彩', benchmarkId: 'benchmark-1' },
    ]);
  });

  it('refuses a new run without a hot-list input snapshot (G173)', () => {
    // 没跑 ops-signal 就开轮 = 「看了什么」里一条热点都没有（run-41ef0e50）。
    // 新建要求至少一条 hotlist:true；update 不要求（老轮次回写 conclusion 不带 sources）。
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as never);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const base = { goal: 'x', sampledAt: '2026-12-16T09:00:00+08:00' };
    try {
      expect(() => buildRequestBody('ops', 'add', ['run'], base)).toThrow('EXIT');
      expect(err.mock.calls.flat().join('\n')).toContain('hotlist');
      err.mockClear();

      expect(() =>
        buildRequestBody('ops', 'add', ['run'], {
          ...base,
          runSource: [JSON.stringify({ url: 'https://www.douyin.com/video/1', title: '非热榜' })],
        }),
      ).toThrow('EXIT');
      expect(err.mock.calls.flat().join('\n')).toContain('hot-list');
      err.mockClear();

      // update 不带 sources 照常放行
      const updated = buildRequestBody('ops', 'update', ['run'], {
        id: 'run-1',
        conclusion: '定了',
      }) as { item: Record<string, unknown> };
      expect(updated.item.conclusion).toBe('定了');
    } finally {
      exit.mockRestore();
      err.mockRestore();
    }
  });

  it('a run source without a url never reaches the store', () => {
    // 一条输入的全部价值是事后能点回去。缺 url 的条目在 CLI 这扇门就挡掉，
    // 不然 Rust 侧的校验错误会在一整轮之后才以一个看不懂的包体错误冒出来。
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as never);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        buildRequestBody('ops', 'add', ['run'], {
          goal: 'x',
          sampledAt: '2026-12-16T09:00:00+08:00',
          runSource: [JSON.stringify({ title: '只有标题' })],
        }),
      ).toThrow('EXIT');
      expect(err.mock.calls.flat().join('\n')).toContain('needs a "url"');
    } finally {
      exit.mockRestore();
      err.mockRestore();
    }
  });

  it('a run records at most five input snapshots', () => {
    // 落库上限，不是采集上限：扫榜仍全量喂模型。这条拦在 CLI 是为了让报错
    // 落在能看懂的位置，而不是等整轮跑完 Rust 把包体拒回来。
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as never);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const six = Array.from({ length: 6 }, (_, i) =>
      JSON.stringify({ url: `https://www.douyin.com/hot/${i}`, hotlist: i === 0 }),
    );
    try {
      expect(() =>
        buildRequestBody('ops', 'add', ['run'], {
          goal: 'x',
          sampledAt: '2026-12-16T09:00:00+08:00',
          runSource: six,
        }),
      ).toThrow('EXIT');
      const message = err.mock.calls.flat().join('\n');
      expect(message).toContain('at most 5');
      expect(message).toContain('top-scoring');
      // 恰好 5 条要能过 —— 上限不能把合法的一轮也拦下来。
      err.mockClear();
      const body = buildRequestBody('ops', 'add', ['run'], {
        goal: 'x',
        sampledAt: '2026-12-16T09:00:00+08:00',
        runSource: six.slice(0, 5),
      }) as { item: Record<string, unknown> };
      expect((body.item.sources as unknown[]).length).toBe(5);
    } finally {
      exit.mockRestore();
      err.mockRestore();
    }
  });

  it('refuses a new run without goal or sampledAt', () => {
    // 这两个字段是 store 侧的必填项；CLI 提前拦，报错落在能看懂的位置。
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as never);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        buildRequestBody('ops', 'add', ['run'], {}),
      ).toThrow('EXIT');
      const message = err.mock.calls.flat().join('\n');
      expect(message).toContain('--goal');
      expect(message).toContain('--sampled-at');
    } finally {
      exit.mockRestore();
      err.mockRestore();
    }
  });

  it('a run needs no platform — a sweep across all platforms is legal', () => {
    const body = buildRequestBody('ops', 'add', ['run'], {
      goal: '这周该做什么',
      sampledAt: '2026-12-02T10:00:00+08:00',
      runSource: [JSON.stringify({ url: 'https://www.douyin.com/hot/1', hotlist: true })],
    }) as { item: Record<string, unknown> };

    expect(body.item.kind).toBe('run');
    expect(body.item.platform).toBeUndefined();
  });
});

describe('hamuna ops list --attention', () => {
  it('读侧派生，请求体里不上送任何多余字段', () => {
    // `--attention` 不建集合、不改查询：它只是让 CLI 在拿到全量台账之后
    // 多挂一个派生列表。一旦这个 flag 顺着 body 传到 store，store 会开始
    // 认一个它根本不认识的筛选条件，而「筛没筛」在结果里看不出来。
    expect(buildRequestBody('ops', 'list', [], { attention: true })).toEqual({});
    expect(buildRequestBody('ops', 'list', [], { attention: true, workspace: '/tmp/ws' }))
      .toEqual({ workspace: '/tmp/ws' });
  });

  it('与 kind 互斥：同时给就退 2，而不是静默忽略', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        assertOpsAttentionExclusive({ attention: true }, { verb: 'list', kind: 'asset', rest: [] } as never),
      ).toThrow('process.exit(2)');
      expect(error.mock.calls.flat().join(' ')).toContain('--attention');
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('与 --status 互斥：同时给就退 2', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        assertOpsAttentionExclusive(
          { attention: true, status: 'failed' },
          { verb: 'list', kind: '', rest: [] } as never,
        ),
      ).toThrow('process.exit(2)');
      expect(error.mock.calls.flat().join(' ')).toContain('--status');
    } finally {
      exit.mockRestore();
      error.mockRestore();
    }
  });

  it('没带 --attention 时什么都不做 —— 普通 list 不能被误拦', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() =>
        assertOpsAttentionExclusive({ status: 'failed' }, { verb: 'list', kind: 'asset', rest: [] } as never),
      ).not.toThrow();
      expect(exit).not.toHaveBeenCalled();
    } finally {
      exit.mockRestore();
    }
  });
});

describe('hamuna platforms', () => {
  it('列表和单个平台走同一个 route —— 平台 id 是 body 里的筛选条件，不是路由段', () => {
    expect(buildRoute('platforms', 'list', [])).toBe('platforms/list');
    expect(buildRoute('platforms', 'douyin', [])).toBe('platforms/list');
    expect(buildRequestBody('platforms', 'list', [], {})).toEqual({});
    expect(buildRequestBody('platforms', 'douyin', ['douyin'], {})).toEqual({ id: 'douyin' });
  });

  it('帮助里写得出这个命令', () => {
    expect(TOP_HELP).toContain('hamuna platforms');
  });

  it('单平台输出带形态和上限，列表输出每个平台一行', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      printResult('platforms', 'douyin', {
        success: true,
        data: {
          id: 'douyin',
          mediaKinds: ['image-text'],
          creatorHomeUrl: 'https://creator.douyin.com/',
          publishUrl: 'https://creator.douyin.com/creator-micro/content/upload',
          limits: { maxTitleLength: 30, maxImages: 12 },
        },
      }, false);
      const detail = log.mock.calls.flat().join('\n');
      expect(detail).toContain('image-text');
      expect(detail).toContain('maxTitleLength=30');

      log.mockClear();
      printResult('platforms', 'list', {
        success: true,
        data: [
          { id: 'douyin', mediaKinds: ['image-text'], publishUrl: 'https://creator.douyin.com/x' },
          { id: 'kuaishou', mediaKinds: ['image-text'] },
        ],
      }, false);
      const list = log.mock.calls.flat().join('\n');
      expect(list).toContain('douyin');
      // 没核实过的平台不编 URL —— 显示成「未核实」而不是留白或瞎填。
      expect(list).toContain('(not verified)');
    } finally {
      log.mockRestore();
    }
  });
});

describe('hamuna browser publish', () => {
  it('平台 id 和目标一起进 body', () => {
    expect(buildRoute('browser', 'publish', [])).toBe('browser/publish');
    expect(buildRequestBody('browser', 'publish', [], {
      platform: 'douyin',
      text: '发布',
    })).toEqual({ platform: 'douyin', text: '发布' });
    expect(buildRequestBody('browser', 'publish', [], {
      platform: 'douyin',
      selector: '#publish-btn',
    })).toEqual({ platform: 'douyin', selector: '#publish-btn' });
  });

  it('--asset-id 透传到 body（运营工作区发布必带），不传时 body 不变', () => {
    expect(buildRequestBody('browser', 'publish', [], {
      platform: 'douyin',
      text: '发布',
      assetId: 'asset-1a2b3c4d',
    })).toEqual({ platform: 'douyin', text: '发布', assetId: 'asset-1a2b3c4d' });
  });

  it('没有平台就是用法错误（发布必须指名道姓）', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() => buildRequestBody('browser', 'publish', [], { text: '发布' }))
        .toThrow('process.exit(2)');
    } finally {
      exit.mockRestore();
    }
  });

  it('没有目标也是用法错误', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit);
    try {
      expect(() => buildRequestBody('browser', 'publish', [], { platform: 'douyin' }))
        .toThrow('process.exit(2)');
    } finally {
      exit.mockRestore();
    }
  });

  it('帮助里写得出这个命令', () => {
    expect(TOP_HELP).toContain('hamuna browser publish --platform douyin');
  });
});

describe('hamuna browser publish 的三档判词', () => {
  // 拒绝 toast 和成功 toast 一样会让页面变化，所以「平台拒绝」「已接受」「什么都没说」
  // 必须在输出层就分开 —— 合成一句「点了」会让 agent 把拒绝记成已发布。
  const capture = (data: Record<string, unknown>): string => {
    const lines: string[] = [];
    const log = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    });
    try {
      printBrowserResult('publish', { data }, {});
    } finally {
      log.mockRestore();
    }
    return lines.join('\n');
  };

  it('平台拒绝：说 refused，带 toast 原文，并叫人别原样再点', () => {
    const out = capture({
      platform: 'douyin', label: '发布', verdict: 'failure', published: false,
      toasts: ['请上传图片'],
    });
    expect(out).toContain('✗ douyin refused the publish — 请上传图片');
    expect(out).toContain('do not retry the same click');
    expect(out).not.toContain('✓');
  });

  it('已接受：说 accepted，并要求回读作品列表', () => {
    const out = capture({
      platform: 'douyin', label: '发布', verdict: 'success', published: true,
      toasts: ['发布成功'],
    });
    expect(out).toContain('✓ publish accepted on douyin: 发布 — 发布成功');
    expect(out).toContain('read it back on the work list page');
  });

  it('页面变了但没说话：是问号，叫人先去回读', () => {
    const out = capture({
      platform: 'douyin', label: '发布', verdict: 'unverified', published: false, changed: true,
    });
    expect(out).toContain('? publish clicked on douyin, but nothing confirmed it');
    expect(out).toContain('Read the work list page');
    expect(out).not.toContain('✓');
  });

  it('点了页面没变：明说没变化，叫人先读页面（控件可能还锁着）', () => {
    const out = capture({
      platform: 'douyin', label: '发布', verdict: 'unverified', published: false, changed: false,
    });
    expect(out).toContain('✗ the click on douyin did not change the page');
    expect(out).toContain('Nothing was submitted');
  });

  it('页面状态读不回来（changed=null）与「没变化」分开说', () => {
    const out = capture({ platform: 'douyin', label: '发布', verdict: 'unverified', changed: null });
    expect(out).toContain('could not be read');
    expect(out).toContain('browser status');
    expect(out).not.toContain('did not change the page');
  });

  it('旧的响应（没有 verdict 字段）按 unverified 处理，绝不落到 accepted', () => {
    const out = capture({ platform: 'douyin', label: '发布', published: true, changed: true });
    expect(out).toContain('? publish clicked on douyin, but nothing confirmed it');
    expect(out).not.toContain('✓ publish accepted');
  });
});

describe('hamuna browser fill --value-file', () => {
  const exitWith = () => vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Error(`process.exit(${code})`);
  }) as typeof process.exit);

  it('从文件读值——多行文案不该走 argv（换行会让 fill 掉出自动放行）', () => {
    const root = mkdtempSync(join(process.cwd(), '.fill-value-file-test-'));
    try {
      const draft = join(root, 'publish.txt');
      writeFileSync(draft, '标题\n正文第一行\n#话题', 'utf8');
      const body = buildRequestBody('browser', 'fill', [], {
        selector: '#desc',
        valueFile: draft,
      });
      expect(body).toEqual({ selector: '#desc', value: '标题\n正文第一行\n#话题' });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('--value 和 --value-file 同时给是用法错误（静默取一个会让另一个看起来生效了）', () => {
    const exit = exitWith();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'fill', [], {
        selector: '#desc',
        value: 'a',
        valueFile: 'b.txt',
      })).toThrow('process.exit(2)');
    } finally {
      error.mockRestore();
      exit.mockRestore();
    }
  });

  it('文件读不出来就报错退出，不静默填空字符串', () => {
    const exit = exitWith();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => buildRequestBody('browser', 'fill', [], {
        selector: '#desc',
        valueFile: 'definitely-missing.txt',
      })).toThrow('process.exit(1)');
    } finally {
      error.mockRestore();
      exit.mockRestore();
    }
  });
});

describe('hamuna browser --workspace 的 tilde 展开', () => {
  // 引号包住或用 spawn 直接调（agent / 脚本）时 argv 里的 `~` 不会被 shell
  // 展开。Rust 拿工作区路径做浏览器 profile 的哈希键：字面 `~` 会变成第二套空
  // profile，采集器看不到工作区的登录态（2026-12-25 日志 d065d3b1…）。
  it('字面 ~ 路径展开成家目录下的真实路径', () => {
    const body = buildRequestBody('browser', 'open', ['https://example.com'], {
      workspace: '~/.hamuna/projects/sino',
    });
    expect(body.workspace).toBe(`${homedir()}/.hamuna/projects/sino`);
  });

  it('只有 ~ 本身或 ~ 后跟分隔符才展开，~other 这类原样保留', () => {
    const open = (workspace: string) => buildRequestBody('browser', 'open', ['https://example.com'], { workspace }).workspace;
    expect(open('~')).toBe(homedir());
    expect(open('~other/x')).toBe('~other/x');
  });
});

describe('hamuna browser close 的输出', () => {
  // 「一个都没开」和「开着的那个被留下了」是两个不同的答案。唯一的采集器被用户
  // 从托盘接管到板子上时，`closed` 为空而 `skipped` 有一条 —— 空态文案排在
  // `- kept` 上面，等于一句话里说了两件相反的事。
  const capture = (data: Record<string, unknown>): string[] => {
    const lines: string[] = [];
    const log = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    });
    try {
      printBrowserResult('close', { data }, {});
    } finally {
      log.mockRestore();
    }
    return lines;
  };

  it('真的没有浏览器时才说没有', () => {
    expect(capture({ closed: [], skipped: [], count: 0 })).toEqual([
      '(no browser was open for this session)',
    ]);
  });

  it('只留下被接管的那一页时，不打印「没有浏览器」', () => {
    const lines = capture({
      closed: [],
      skipped: [{ url: 'https://creator.douyin.com', surface: 'collector', reason: 'the collector board is showing this page' }],
      count: 0,
    });
    expect(lines.join('\n')).not.toContain('no browser was open');
    expect(lines).toEqual([
      '- kept https://creator.douyin.com: the collector board is showing this page',
    ]);
  });

  it('关掉的与留下的同时打印，两段各自一行', () => {
    const lines = capture({
      closed: [{ url: 'https://www.douyin.com/hot', surface: 'panel' }],
      skipped: [{ url: 'https://creator.douyin.com', surface: 'collector', reason: 'board is showing this page' }],
      count: 1,
    });
    expect(lines).toEqual([
      '✓ closed panel https://www.douyin.com/hot',
      '- kept https://creator.douyin.com: board is showing this page',
    ]);
  });
});

describe('hamuna media transcribe', () => {
  it('transcribe / frame 各有路由，未知 media 动词报错而不是静默拼视频', () => {
    expect(buildRoute('media', 'transcribe', ['a.mp4'])).toBe('media/transcribe');
    expect(buildRoute('media', 'concat', [])).toBe('media/concat');
    expect(buildRoute('media', 'frame', ['a.mp4'])).toBe('media/frame');
    // 旧行为把任何未知动词兜底成 concat：`media frame` 打到没升级的 CLI 上
    // 会变成「拼接缺 --segment」，报错指的方向完全错，和 vc 2026-12-13
    // 静默丢批次是同一类失败。
    expectUsageExit(() => buildRoute('media', 'bogus', []), 2);
  });

  it('位置参数与 --input / --out / --lang / --format 都进 body', () => {
    expect(
      buildRequestBody('media', 'transcribe', ['hamuna_files/temp/clip.mp4'], {}),
    ).toMatchObject({ input: 'hamuna_files/temp/clip.mp4' });
    expect(
      buildRequestBody('media', 'transcribe', [], {
        input: 'clip.mp4',
        out: 'clip.srt',
        lang: 'zh',
        format: 'srt',
      }),
    ).toMatchObject({ input: 'clip.mp4', output: 'clip.srt', language: 'zh', format: 'srt' });
  });

  it('media frame 收输入视频、输出图与 --at', () => {
    expect(
      buildRequestBody('media', 'frame', ['shot1.mp4'], { out: 'last.png' }),
    ).toEqual({ input: 'shot1.mp4', output: 'last.png' });
    expect(
      buildRequestBody('media', 'frame', [], { input: 'shot1.mp4', out: 'f.png', at: 'first' }),
    ).toEqual({ input: 'shot1.mp4', output: 'f.png', at: 'first' });
    // 缺 --out 是用法错误：默认写哪儿都不对，必须让调用方指名。
    expectUsageExit(() => buildRequestBody('media', 'frame', ['shot1.mp4'], {}), 3);
    expectUsageExit(() => buildRequestBody('media', 'frame', [], { out: 'x.png' }), 3);
  });
});
