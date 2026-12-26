import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 千问网页版起草原料（G172）护栏。
// 背景：用户要求写稿时把选题 + 规范发给千问网页版、等生成再取回。网页版读不到工作区，
// 取回的东西只是「起草原料」；脚本只管：打开 → 粘贴 brief → 等回复稳定 → 取回写文件，
// 取不到（超时 / 登录墙 / 没输入框）必须退出 7，不许把空文本或旧回复当草稿交给下游。
const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/qwen-draft.mjs',
);

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const FAKE_HAMUNA = `#!/usr/bin/env node
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const args = process.argv.slice(2);
const action = args[1];
const exprIdx = args.indexOf('--expr');
const expr = exprIdx >= 0 ? args[exprIdx + 1] : '';
const log = process.env.SINO_FAKE_LOG;
if (log) appendFileSync(log, JSON.stringify(args) + '\\n');
if (action === 'open') {
  if (process.env.SINO_FAKE_URL_FILE) writeFileSync(process.env.SINO_FAKE_URL_FILE, args[2] || '');
  console.log('✓ opened ' + (args[2] || ''));
  process.exit(0);
}
if (action === 'press') {
  // 真实千问页发完消息后 URL 从首页变成 /c/<id>
  if (process.env.SINO_FAKE_URL_FILE && process.env.SINO_FAKE_REPLY_URL) {
    writeFileSync(process.env.SINO_FAKE_URL_FILE, process.env.SINO_FAKE_REPLY_URL);
  }
  console.log('');
  process.exit(0);
}
if (action === 'paste') {
  console.log('');
  process.exit(0);
}
if (action === 'eval') {
  if (expr.includes('sino-qwen-captcha')) {
    console.log(JSON.stringify({ captcha: process.env.SINO_FAKE_CAPTCHA === '1' }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-model')) {
    const want = (expr.match(/const want = "([^"]+)"/) || [])[1] || 'Qwen4';
    const missing = (process.env.SINO_FAKE_MISSING_MODELS || '').split(',');
    if (process.env.SINO_FAKE_MODEL_STATUS === 'race') {
      const cf = process.env.SINO_FAKE_MODEL_COUNTER;
      let n = 0;
      try { n = Number(readFileSync(cf, 'utf8')) || 0; } catch {}
      writeFileSync(cf, String(n + 1));
      if (n < Number(process.env.SINO_FAKE_MODEL_TRIGGER_AFTER || 0)) {
        console.log(JSON.stringify({ status: 'no-trigger' }));
        process.exit(0);
      }
      console.log(JSON.stringify({ status: 'already', label: want }));
      process.exit(0);
    }
    if (missing.includes(want) || process.env.SINO_FAKE_MODEL_STATUS) {
      console.log(JSON.stringify({ status: process.env.SINO_FAKE_MODEL_STATUS || 'no-trigger' }));
      process.exit(0);
    }
    console.log(JSON.stringify({ status: 'already', label: want }));
    process.exit(0);
  }
  if (expr.includes('登录')) {
    const login = process.env.SINO_FAKE_LOGIN === '1';
    let current = process.env.SINO_FAKE_URL || 'https://chat.qwen.ai/';
    try { if (process.env.SINO_FAKE_URL_FILE) current = readFileSync(process.env.SINO_FAKE_URL_FILE, 'utf8') || current; } catch {}
    console.log(JSON.stringify({
      url: login ? 'https://chat.qwen.ai/login?redirect=chat' : current,
      login,
    }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-new-chat')) {
    console.log('none');
    process.exit(0);
  }
  if (expr.includes('data-sino-fake-model-opt')) {
    console.log('selected');
    process.exit(0);
  }
  if (expr.includes('textarea')) {
    console.log('[data-sino-qwen-input="1"]');
    process.exit(0);
  }
  const replies = JSON.parse(process.env.SINO_FAKE_REPLIES || '[]');
  const counter = process.env.SINO_FAKE_COUNTER;
  let i = 0;
  try { i = Number(readFileSync(counter, 'utf8')) || 0; } catch {}
  const pick = replies[Math.min(i, replies.length - 1)];
  if (counter) writeFileSync(counter, String(i + 1));
  let current = process.env.SINO_FAKE_URL || 'https://chat.qwen.ai/';
  try { if (process.env.SINO_FAKE_URL_FILE) current = readFileSync(process.env.SINO_FAKE_URL_FILE, 'utf8') || current; } catch {}
  console.log(JSON.stringify({
    url: current,
    text: pick?.text ?? '',
  }));
  process.exit(0);
}
console.error('fake hamuna: unsupported ' + action);
process.exit(1);
`;

interface Setup {
  dir: string;
  briefFile: string;
  outFile: string;
  logFile: string;
  counterFile: string;
  binDir: string;
}

function setup(): Setup {
  const dir = mkdtempSync(join(tmpdir(), 'sino-qwen-draft-'));
  dirs.push(dir);
  const binDir = join(dir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const hamunaPath = join(binDir, 'hamuna');
  writeFileSync(hamunaPath, FAKE_HAMUNA);
  chmodSync(hamunaPath, 0o755);
  const briefFile = join(dir, 'brief.md');
  writeFileSync(briefFile, '选题：DeepSeek 免费额度实测\n要求：口语、具体、不写 AI 套话。\n');
  return {
    dir,
    briefFile,
    outFile: join(dir, 'draft-qwen.md'),
    logFile: join(dir, 'calls.log'),
    counterFile: join(dir, 'counter'),
    binDir,
  };
}

function run(
  s: Setup,
  args: string[],
  extraEnv: Record<string, string> = {},
): { status: number | null; stdout: string; stderr: string } {
  const res = spawnSync(
    process.execPath,
    [SCRIPT, '--workspace', s.dir, '--poll', '5', '--timeout', '1', '--model-wait', '0.05', ...args],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${s.binDir}:${process.env.PATH}`,
        HAMUNA_PORT: '1',
        SINO_FAKE_LOG: s.logFile,
        SINO_FAKE_COUNTER: s.counterFile,
        ...extraEnv,
      },
    },
  );
  return { status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

const LONG = '这是千问生成的草稿正文，用来验证取回后的文本能完整落盘，长度超过四十个字的最小阈值，不会因为太短被当成空回复。';

describe('qwen-draft.mjs（G172 千问网页版起草原料）', () => {
  it('新对话：打开 → 粘贴 brief → 等回复稳定 → 写 out 文件', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([
          { text: '' },
          { text: '思考中' },
          { text: LONG },
          { text: LONG },
          { text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.ok).toBe(true);
    expect(json.out).toBe(s.outFile);
    expect(json.chars).toBe([...LONG].length);
    expect(json.model).toBe('Qwen4');
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);

    const calls = readFileSync(s.logFile, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as string[]);
    expect(calls[0][1]).toBe('open');
    expect(calls.some((c) => c[1] === 'paste' && c.includes(s.briefFile))).toBe(true);
    expect(calls.some((c) => c[1] === 'press')).toBe(true);
    // 默认先探针选 Qwen4 模型
    expect(
      calls.some(
        (c) => c[1] === 'eval' && c.some((a) => typeof a === 'string' && a.includes('sino-qwen-model') && a.includes('Qwen4')),
      ),
    ).toBe(true);
    // 每次 browser 调用都带 --workspace
    expect(calls.every((c) => c.includes('--workspace'))).toBe(true);
  });

  it('已有旧回复：必须等新回复稳定，不能把旧回复当草稿取回', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([
          { text: '旧回复，也够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长' },
          { text: '旧回复，也够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长' },
          { text: LONG },
          { text: LONG },
          { text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
  });

  it('一直等不到新回复 → 拦下退出 7', () => {
    const s = setup();
    const old = '旧回复，也够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长';
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      { SINO_FAKE_REPLIES: JSON.stringify([{ text: old }]) },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.ok).toBe(false);
    expect(json.problems.join('\n')).toContain('等千问开始生成超时');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('未登录 → 拦下退出 7 并提示用户去内置 webview 登录', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }]),
        SINO_FAKE_LOGIN: '1',
      },
    );
    expect(res.status).toBe(7);
    const problems = JSON.parse(res.stdout).problems.join('\n');
    expect(problems).toContain('千问未登录');
    expect(problems).toContain('请先在内置 webview 打开 https://chat.qwen.ai/ 登录');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('Qwen4 和兜底 Qwen3.8 都没选中 → 拦下退出 7，不默默用别家模型', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: LONG }]),
        SINO_FAKE_MODEL_STATUS: 'no-trigger',
      },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('没选中模型「Qwen4 / Qwen3.8」');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('SPA 首屏模型按钮尚未渲染（先 no-trigger 后出现）→ 等到 --model-wait 再选中，不立即失败', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--model-wait', '1'],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }, { text: LONG }, { text: LONG }, { text: LONG }]),
        SINO_FAKE_MODEL_STATUS: 'race',
        SINO_FAKE_MODEL_TRIGGER_AFTER: '2',
        SINO_FAKE_MODEL_COUNTER: join(s.dir, 'model-counter'),
      },
    );
    expect(res.status).toBe(0);
    expect(JSON.parse(res.stdout).model).toBe('Qwen4');
  });

  it('Qwen4 不在页面上 → 兜底选 Qwen3.8 并回报所选模型', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }, { text: LONG }, { text: LONG }, { text: LONG }]),
        SINO_FAKE_MISSING_MODELS: 'Qwen4',
      },
    );
    expect(res.status).toBe(0);
    expect(JSON.parse(res.stdout).model).toBe('Qwen3.8');
  });

  it('--model-selector 兜底：自动探测选不到时点显式选项选择器', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--model-selector', '[data-sino-fake-model-opt]'],
      {
        SINO_FAKE_REPLIES: JSON.stringify([
          { text: '' },
          { text: LONG },
          { text: LONG },
          { text: LONG },
        ]),
        SINO_FAKE_MODEL_STATUS: 'no-trigger',
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
  });

  it('出现真人滑块验证（#nocaptcha）→ 拦下退出 7 并明说请人完成验证，不代解', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: LONG }]),
        SINO_FAKE_CAPTCHA: '1',
      },
    );
    expect(res.status).toBe(7);
    const problems = JSON.parse(res.stdout).problems.join('\n');
    expect(problems).toContain('千问页面出现真人验证');
    expect(problems).toContain('不代解验证码');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('--session 新工作：打开首页建新对话，成功后记下会话地址与轮次', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'work.qwen-session.json');
    const urlFile = join(s.dir, 'url.txt');
    const replies = JSON.stringify([{ text: '' }, { text: LONG }, { text: LONG }, { text: LONG }, { text: LONG }]);
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile],
      {
        SINO_FAKE_REPLIES: replies,
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_REPLY_URL: 'https://chat.qwen.ai/c/new-1',
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.resumed).toBe(false);
    expect(json.turns).toBe(1);
    expect(json.session).toBe(sessionFile);
    const state = JSON.parse(readFileSync(sessionFile, 'utf8'));
    expect(state.url).toBe('https://chat.qwen.ai/c/new-1');
    expect(state.turns).toBe(1);
    const calls = readFileSync(s.logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as string[]);
    expect(calls[0][1]).toBe('open');
    expect(calls[0][2]).toBe('https://chat.qwen.ai/');
  });

  it('--session + --resume：回原千问对话补发修改意见，轮次累加', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'work.qwen-session.json');
    const urlFile = join(s.dir, 'url.txt');
    writeFileSync(sessionFile, JSON.stringify({ version: 1, url: 'https://chat.qwen.ai/c/old-9', model: 'Qwen4', turns: 2 }));
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile, '--resume'],
      {
        SINO_FAKE_REPLIES: JSON.stringify([
          { text: '上一版草稿，够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长' },
          { text: LONG },
          { text: LONG },
          { text: LONG },
          { text: LONG },
        ]),
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_REPLY_URL: 'https://chat.qwen.ai/c/old-9',
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.resumed).toBe(true);
    expect(json.turns).toBe(3);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
    const calls = readFileSync(s.logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as string[]);
    expect(calls[0][2]).toBe('https://chat.qwen.ai/c/old-9');
    expect(JSON.parse(readFileSync(sessionFile, 'utf8')).turns).toBe(3);
  });

  it('--resume 没有 session 文件 / session 无效 → 拦下退出 7', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'missing.qwen-session.json');
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile, '--resume'],
      { SINO_FAKE_REPLIES: JSON.stringify([{ text: LONG }]) },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('读不到千问 session');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('--resume 没给 --session → 用法错误退出 2', () => {
    const s = setup();
    const res = run(s, ['--brief-file', s.briefFile, '--out', s.outFile, '--resume']);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('--resume 需要配合 --session');
  });

  it('用法错误（缺 brief）→ 退出 2', () => {
    const s = setup();
    const res = run(s, ['--out', s.outFile]);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('缺 --brief-file');
  });
});
