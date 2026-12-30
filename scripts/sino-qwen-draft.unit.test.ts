import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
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
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs');
const args = process.argv.slice(2);
const action = args[1];
const exprIdx = args.indexOf('--expr');
const expr = exprIdx >= 0 ? args[exprIdx + 1] : '';
const log = process.env.SINO_FAKE_LOG;
if (log) appendFileSync(log, JSON.stringify(args) + '\\n');
if (args[0] === 'cron' && action === 'status') {
  const name = process.env.SINO_FAKE_CRON_TASK || null;
  console.log(JSON.stringify({ success: true, data: { currentTask: name ? { taskId: 'cron_x', taskName: name, canExit: false } : null } }));
  process.exit(0);
}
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
  if (process.env.SINO_FAKE_PRESSED_FILE) writeFileSync(process.env.SINO_FAKE_PRESSED_FILE, '1');
  console.log('');
  process.exit(0);
}
if (action === 'paste') {
  console.log('');
  process.exit(0);
}
if (action === 'eval') {
  if (expr.includes('sino-qwen-dismiss-splash')) {
    console.log('hidden');
    process.exit(0);
  }
  if (expr.includes('sino-qwen-ctl-start')) {
    console.log(process.env.SINO_FAKE_CTL_STATUS === 'no-script' ? 'no-script' : 'started');
    process.exit(0);
  }
  if (expr.includes('sino-qwen-ctl-read')) {
    console.log(JSON.stringify({ status: process.env.SINO_FAKE_CTL_STATUS || 'ready' }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-ensure')) {
    console.log(JSON.stringify({ ok: process.env.SINO_FAKE_ENSURE_STATUS !== 'fail', status: 'created', sessionId: 'sess-fake', chatId: '' }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-state')) {
    let current = process.env.SINO_FAKE_URL || 'https://chat.qwen.ai/';
    try { if (process.env.SINO_FAKE_URL_FILE) current = readFileSync(process.env.SINO_FAKE_URL_FILE, 'utf8') || current; } catch {}
    const pressed = process.env.SINO_FAKE_PRESSED_FILE && existsSync(process.env.SINO_FAKE_PRESSED_FILE);
    if (!pressed) {
      console.log(JSON.stringify({ available: true, url: current, sessionState: 'ready', chatId: '', generation: 0 }));
      process.exit(0);
    }
    const seq = JSON.parse(process.env.SINO_FAKE_SEND_STATES || '["ready"]');
    const cf = process.env.SINO_FAKE_STATE_COUNTER;
    let i = 0;
    try { i = Number(readFileSync(cf, 'utf8')) || 0; } catch {}
    if (cf) writeFileSync(cf, String(i + 1));
    const raw = seq[Math.min(i, seq.length - 1)];
    const extra = raw && typeof raw === 'object' ? raw : {};
    const state = typeof raw === 'string' ? raw : (raw && raw.sessionState) || '';
    const m = current.match(/\\/c\\/([^/?#]+)/);
    console.log(JSON.stringify({
      available: true,
      url: current,
      sessionState: state,
      chatId: m ? m[1] : '',
      generation: typeof extra.generation === 'number' ? extra.generation : 1,
      ...(extra.lastAssistant ? { lastAssistant: extra.lastAssistant } : {}),
    }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-captcha')) {
    console.log(JSON.stringify({ captcha: process.env.SINO_FAKE_CAPTCHA === '1' }));
    process.exit(0);
  }
  if (expr.includes('sino-qwen-model-present')) {
    console.log(process.env.SINO_FAKE_MODEL_PRESENT === '0' ? 'false' : 'true');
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
    done: pick?.done === true,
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
    [SCRIPT, '--workspace', s.dir, '--poll', '5', '--timeout', '1', '--model-wait', '0.05', '--gen-timeout', '5', ...args],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${s.binDir}:${process.env.PATH}`,
        HAMUNA_PORT: '1',
        SINO_FAKE_LOG: s.logFile,
        SINO_FAKE_COUNTER: s.counterFile,
        SINO_FAKE_PRESSED_FILE: join(s.dir, 'pressed'),
        SINO_FAKE_STATE_COUNTER: join(s.dir, 'state-counter'),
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
    // 隐藏 webview 首页不会自己建会话：必须先拿 controller、确保有会话再发
    const evalExprs = calls.filter((c) => c[1] === 'eval').map((c) => c[c.indexOf('--expr') + 1] || '');
    expect(evalExprs.some((e) => e.includes('sino-qwen-ctl-start'))).toBe(true);
    expect(evalExprs.some((e) => e.includes('sino-qwen-ensure'))).toBe(true);
    expect(evalExprs.some((e) => e.includes('sino-qwen-state'))).toBe(true);
    expect(evalExprs.some((e) => e.includes('sino-qwen-dismiss-splash'))).toBe(true);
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

  it('store 的 done 为真 → 不等稳定采样直接收（长生成把 timeout 耗尽也收得到）', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--stable', '1000'],
      { SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }, { text: LONG, done: true }]) },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
  });

  it('一直等不到新回复 → 拦下退出 7（kind=unavailable 才可 fallback 豆包）', () => {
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
    expect(json.kind).toBe('unavailable');
    expect(json.problems.join('\n')).toContain('没取到新回复正文');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('网页状态显示千问还在思考：--timeout 到点也不判失败，等页面进入终态再取回复', () => {
    const s = setup();
    const thinking = {
      sessionState: 'streaming',
      lastAssistant: { done: false, hasAnswer: false, hasThinking: true, thinkingActive: true, error: false },
    };
    const finished = {
      sessionState: 'ready',
      lastAssistant: { done: true, hasAnswer: true, hasThinking: true, thinkingActive: false, error: false },
    };
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--timeout', '0.05'],
      {
        SINO_FAKE_SEND_STATES: JSON.stringify([thinking, thinking, thinking, finished]),
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }, { text: LONG, done: true }]),
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
  });

  it('网页状态仍在思考 / 生成直到 --gen-timeout 上限 → kind=generation-timeout（不许 fallback 豆包）', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--gen-timeout', '0.05'],
      {
        SINO_FAKE_SEND_STATES: JSON.stringify([
          {
            sessionState: 'streaming',
            lastAssistant: { done: false, hasAnswer: false, hasThinking: true, thinkingActive: true, error: false },
          },
        ]),
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }]),
      },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.ok).toBe(false);
    expect(json.kind).toBe('generation-timeout');
    expect(json.problems.join('\n')).toContain('不要 fallback 豆包');
    expect(json.problems.join('\n')).toContain('lastPageState=working');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('网页状态为 error（千问报错）→ 立即退出 7，kind=unavailable（可 fallback 豆包）', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_SEND_STATES: JSON.stringify(['error']),
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }]),
      },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('unavailable');
    expect(json.problems.join('\n')).toContain('千问页面状态为 error');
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
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('login-required');
    const problems = json.problems.join('\n');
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
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('human-verification');
    const problems = json.problems.join('\n');
    expect(problems).toContain('千问页面出现真人验证');
    expect(problems).toContain('不代解验证码');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('G190：真人验证只在 sino-auto-run 定时任务里算 unavailable（去换豆包），交互会话仍是 human-verification', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: LONG }]),
        SINO_FAKE_CAPTCHA: '1',
        SINO_FAKE_CRON_TASK: 'sino-auto-run',
      },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).kind).toBe('unavailable');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('G190：其它定时任务（非 sino-auto-run）的真人验证也停下等人', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: LONG }]),
        SINO_FAKE_CAPTCHA: '1',
        SINO_FAKE_CRON_TASK: 'sino-daily-review',
      },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).kind).toBe('human-verification');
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

  it('隐藏 collector 场景：按状态机等到终态再取回复，全程不重载页面（DOM 不渲染也不怕）', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'work.qwen-session.json');
    const urlFile = join(s.dir, 'url.txt');
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile],
      {
        SINO_FAKE_REPLIES: JSON.stringify([{ text: '' }, { text: LONG }, { text: LONG }, { text: LONG }]),
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_REPLY_URL: 'https://chat.qwen.ai/c/new-2',
        SINO_FAKE_SEND_STATES: JSON.stringify(['streaming', 'streaming', 'ready']),
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
    const calls = readFileSync(s.logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as string[]);
    const pressIdx = calls.findIndex((c) => c[1] === 'press');
    expect(pressIdx).toBeGreaterThan(-1);
    // 发送后只有状态机探针 + 回复探针，没有额外的 open（重载）
    const afterPress = calls.slice(pressIdx + 1);
    expect(afterPress.some((c) => c[1] === 'open')).toBe(false);
    const stateProbes = afterPress.filter(
      (c) => c[1] === 'eval' && (c[c.indexOf('--expr') + 1] || '').includes('sino-qwen-state'),
    );
    expect(stateProbes.length).toBeGreaterThanOrEqual(3);
  });

  it('modelSelectExpr / replyProbeExpr 适配真实千问 DOM：菜单已开直接点选项、回复取整条助手消息', async () => {
    const mod = (await import(pathToFileURL(SCRIPT).href)) as {
      modelSelectExpr: (m: string) => string;
      replyProbeExpr: (sel?: string | null) => string;
    };
    const makeEl = (text: string, sels: string[], clicks: string[], name: string, aria = '') => ({
      offsetParent: {},
      innerText: text,
      textContent: text,
      getAttribute: (k: string) => (k === 'aria-label' ? aria : null),
      matches: (sel: string) => sel.split(',').map((x) => x.trim()).some((x) => sels.includes(x)),
      click: () => clicks.push(name),
    });
    const runModel = (opts: { options: ReturnType<typeof makeEl>[]; trigger: ReturnType<typeof makeEl> }) =>
      new Function('document', 'return ' + mod.modelSelectExpr('Qwen4'))({
        querySelectorAll: (sel: string) => (sel.includes('role="option"') ? opts.options : [opts.trigger]),
      }) as { status: string; label?: string };

    // 菜单已打开：直接点 Qwen4-Max，不再点 trigger（同 tick 点 trigger 会把菜单关掉）
    const clicks1: string[] = [];
    const trigger1 = makeEl('Qwen3.7-Plus', ['[aria-haspopup="listbox"]', '.wms-trigger'], clicks1, 'trigger', 'Select Model');
    const opt4 = makeEl('Qwen4-Max\nQwen4 旗舰模型', ['[role="option"]'], clicks1, 'opt4');
    const r1 = runModel({ options: [opt4], trigger: trigger1 });
    expect(r1.status).toBe('selected');
    expect(r1.label).toBe('Qwen4-Max');
    expect(clicks1).toEqual(['opt4']);

    // 菜单未打开：第一次只点开 trigger（菜单异步渲染）→ no-option，第二次再点选项
    const clicks2: string[] = [];
    const trigger2 = makeEl('Qwen3.7-Plus', ['[aria-haspopup="listbox"]', '.wms-trigger'], clicks2, 'trigger', 'Select Model');
    const opt4b = makeEl('Qwen4-Max', ['[role="option"]'], clicks2, 'opt4');
    const r2 = runModel({ options: [], trigger: trigger2 });
    expect(r2.status).toBe('no-option');
    expect(clicks2).toEqual(['trigger']);
    const r3 = runModel({ options: [opt4b], trigger: trigger2 });
    expect(r3.status).toBe('selected');
    expect(clicks2).toEqual(['trigger', 'opt4']);

    // 已选中 Qwen4-Max：直接 already，不点击
    const clicks3: string[] = [];
    const trigger3 = makeEl('Qwen4-Max', ['[aria-haspopup="listbox"]', '.wms-trigger'], clicks3, 'trigger', 'Select Model');
    const r4 = runModel({ options: [], trigger: trigger3 });
    expect(r4.status).toBe('already');
    expect(clicks3).toEqual([]);

    // 回复探针：默认从会话状态 store 取最后一条助手消息（content_list 的 answer 段），
    // 不依赖 DOM 渲染；DOM 只是回退
    const msg = {
      role: 'assistant',
      content: '',
      done: true,
      timestamp: 2,
      content_list: [
        { phase: 'thinking_summary', content: '', status: 'finished' },
        { phase: 'answer', content: LONG, status: 'finished' },
      ],
    };
    const reply = new Function('document', 'location', 'window', 'return ' + mod.replyProbeExpr(null))(
      {
        querySelectorAll: () => [],
      },
      { href: 'https://chat.qwen.ai/c/new-2' },
      {
        __sinoQwenCtl: {
          controller: {
            pool: {
              currentSession: {
                stateManager: {
                  localState: { history: { currentId: 'a1', messages: { a1: msg } } },
                },
              },
            },
          },
        },
      },
    ) as { url: string; text: string; source: string; done: boolean };
    expect(reply.text).toBe(LONG);
    expect(reply.source).toBe('store');
    expect(reply.done).toBe(true);
    // 传了 --reply-selector 才走 DOM 选择器（逃生口）
    const dom = new Function('document', 'location', 'window', 'return ' + mod.replyProbeExpr('.custom'))(
      {
        querySelectorAll: () => [{ offsetParent: {}, innerText: 'DOM 文本' }],
      },
      { href: 'https://chat.qwen.ai/c/new-2' },
      {},
    ) as { text: string; source: string };
    expect(dom.source).toBe('dom');
    expect(dom.text).toBe('DOM 文本');
  });

  it('classifyPageState / sendStateExpr：按网页状态判断思考中 / 完成 / 报错，不靠时间猜', async () => {
    const mod = (await import(pathToFileURL(SCRIPT).href)) as {
      classifyPageState: (st: unknown) => string;
      sendStateExpr: () => string;
    };
    expect(mod.classifyPageState({ available: true, sessionState: 'streaming' })).toBe('working');
    expect(
      mod.classifyPageState({
        available: true,
        sessionState: 'ready',
        lastAssistant: { done: false, hasAnswer: false, hasThinking: true, thinkingActive: true, error: false },
      }),
    ).toBe('working');
    expect(
      mod.classifyPageState({
        available: true,
        sessionState: 'ready',
        lastAssistant: { done: true, hasAnswer: true, hasThinking: false, thinkingActive: false, error: false },
      }),
    ).toBe('finished');
    expect(mod.classifyPageState({ available: true, sessionState: 'error' })).toBe('error');
    expect(
      mod.classifyPageState({ available: true, sessionState: 'ready', lastAssistant: { error: true } }),
    ).toBe('error');
    expect(mod.classifyPageState({ available: true, sessionState: 'ready' })).toBe('finished');
    expect(mod.classifyPageState({ available: false })).toBe('idle');

    // sendStateExpr 从会话 store 读最后一条助手消息：thinking 段未 finished、尚无 answer → thinkingActive
    const sExpr = mod.sendStateExpr();
    expect(sExpr).toContain('sino-qwen-state');
    const thinkingMsg = {
      role: 'assistant',
      content: '',
      done: false,
      timestamp: 3,
      content_list: [
        { phase: 'thinking_summary', content: '正在拆题', status: 'in_progress' },
        { phase: 'answer', content: '', status: 'loading' },
      ],
    };
    const parsed = new Function('location', 'window', 'return ' + sExpr)(
      { href: 'https://chat.qwen.ai/c/new-2' },
      {
        __sinoQwenCtl: {
          controller: {
            pool: {
              currentSession: {
                sessionState: 'streaming',
                chatId: 'new-2',
                _submitGeneration: 2,
                stateManager: {
                  localState: { history: { currentId: 'a1', messages: { a1: thinkingMsg } } },
                },
              },
            },
          },
        },
      },
    ) as { lastAssistant: Record<string, unknown> };
    expect(parsed.lastAssistant).toEqual({
      done: false,
      hasAnswer: false,
      hasThinking: true,
      thinkingActive: true,
      error: false,
    });
  });

  it('用法错误（缺 brief）→ 退出 2', () => {
    const s = setup();
    const res = run(s, ['--out', s.outFile]);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('缺 --brief-file');
  });
});
