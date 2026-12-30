import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

// 豆包网页版起草原料（G178：千问不可访问时的 fallback）护栏。
// 与 qwen-draft.mjs 同一套 CLI 合同，站点差异：受控 textarea 必须 fill --value-file（paste 打不进去）、
// 没有模型选择、隐藏 webview 下 DOM 正常渲染直接读 reply DOM、新建瞬间 URL 是 /chat/local_<临时 id>。
// 取不到（超时 / 登录墙 / 验证码 / 没输入框）必须退出 7，不许把空文本或旧回复当草稿交给下游。
const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/doubao-draft.mjs',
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
const homeUrl = 'https://www.doubao.com/chat/';
const readUrl = () => {
  let current = process.env.SINO_FAKE_URL || homeUrl;
  try { if (process.env.SINO_FAKE_URL_FILE) current = readFileSync(process.env.SINO_FAKE_URL_FILE, 'utf8') || current; } catch {}
  return current;
};
if (action === 'open') {
  const target = process.env.SINO_FAKE_OPEN_LANDS_ON || args[2] || '';
  if (process.env.SINO_FAKE_URL_FILE) writeFileSync(process.env.SINO_FAKE_URL_FILE, target);
  console.log('✓ opened ' + target);
  process.exit(0);
}
if (action === 'fill') {
  console.log('');
  process.exit(0);
}
if (action === 'press') {
  if (process.env.SINO_FAKE_URL_FILE && process.env.SINO_FAKE_REPLY_URL) {
    writeFileSync(process.env.SINO_FAKE_URL_FILE, process.env.SINO_FAKE_REPLY_URL);
  }
  if (process.env.SINO_FAKE_PRESSED_FILE) writeFileSync(process.env.SINO_FAKE_PRESSED_FILE, '1');
  console.log('');
  process.exit(0);
}
if (action === 'eval') {
  if (expr.includes('sino-doubao-login')) {
    const login = process.env.SINO_FAKE_LOGIN === '1';
    console.log(JSON.stringify({
      url: login ? 'https://www.doubao.com/chat/?login' : readUrl(),
      login,
    }));
    process.exit(0);
  }
  if (expr.includes('sino-doubao-captcha')) {
    console.log(JSON.stringify({ captcha: process.env.SINO_FAKE_CAPTCHA === '1' }));
    process.exit(0);
  }
  if (expr.includes('sino-doubao-write-mode')) {
    if (process.env.SINO_FAKE_INIT_WRITE_MODE === '0') {
      const wf = process.env.SINO_FAKE_WRITE_MODE_FILE;
      console.log(JSON.stringify({ writeMode: Boolean(wf && existsSync(wf)) }));
    } else {
      console.log(JSON.stringify({ writeMode: true }));
    }
    process.exit(0);
  }
  if (expr.includes('sino-doubao-write-entry')) {
    if (process.env.SINO_FAKE_NO_WRITE_ENTRY === '1') {
      console.log(JSON.stringify({ clicked: false }));
    } else {
      if (process.env.SINO_FAKE_WRITE_MODE_FILE) writeFileSync(process.env.SINO_FAKE_WRITE_MODE_FILE, '1');
      console.log(JSON.stringify({ clicked: true }));
    }
    process.exit(0);
  }
  if (expr.includes('sino-doubao-input')) {
    console.log(process.env.SINO_FAKE_NO_INPUT === '1' ? '' : '[data-sino-doubao-input="1"]');
    process.exit(0);
  }
  if (expr.includes('sino-doubao-model')) {
    console.log(process.env.SINO_FAKE_MODEL_LABEL === undefined ? '快速' : process.env.SINO_FAKE_MODEL_LABEL);
    process.exit(0);
  }
  if (expr.includes('sino-doubao-new-chat')) {
    if (process.env.SINO_FAKE_NEWCHAT_FAIL !== '1' && process.env.SINO_FAKE_URL_FILE) {
      writeFileSync(process.env.SINO_FAKE_URL_FILE, homeUrl);
    }
    console.log(process.env.SINO_FAKE_NEWCHAT_FAIL === '1' ? 'none' : 'clicked');
    process.exit(0);
  }
  if (expr.includes('sino-doubao-state')) {
    const pressed = process.env.SINO_FAKE_PRESSED_FILE && existsSync(process.env.SINO_FAKE_PRESSED_FILE);
    if (!pressed) {
      console.log(JSON.stringify({
        url: readUrl(),
        generating: false,
        count: Number(process.env.SINO_FAKE_PRE_COUNT || '0'),
        text: process.env.SINO_FAKE_PRE_TEXT || '',
      }));
      process.exit(0);
    }
    const seq = JSON.parse(process.env.SINO_FAKE_STATES || '[]');
    const cf = process.env.SINO_FAKE_STATE_COUNTER;
    let i = 0;
    try { i = Number(readFileSync(cf, 'utf8')) || 0; } catch {}
    if (cf) writeFileSync(cf, String(i + 1));
    const pick = seq[Math.min(i, seq.length - 1)] || { generating: false, count: 0, text: '' };
    console.log(JSON.stringify({
      url: pick.url || readUrl(),
      generating: pick.generating === true,
      count: pick.count ?? 0,
      text: pick.text ?? '',
    }));
    process.exit(0);
  }
}
console.error('fake hamuna: unsupported ' + action);
process.exit(1);
`;

interface Setup {
  dir: string;
  briefFile: string;
  outFile: string;
  logFile: string;
  binDir: string;
}

function setup(): Setup {
  const dir = mkdtempSync(join(tmpdir(), 'sino-doubao-draft-'));
  dirs.push(dir);
  const binDir = join(dir, 'bin');
  mkdirSync(binDir, { recursive: true });
  const hamunaPath = join(binDir, 'hamuna');
  writeFileSync(hamunaPath, FAKE_HAMUNA);
  chmodSync(hamunaPath, 0o755);
  const briefFile = join(dir, 'brief.md');
  writeFileSync(briefFile, '选题：露营装备避坑\n要求：口语、具体、不写 AI 套话。\n');
  return {
    dir,
    briefFile,
    outFile: join(dir, 'draft-doubao.md'),
    logFile: join(dir, 'calls.log'),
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
    [SCRIPT, '--workspace', s.dir, '--poll', '5', '--timeout', '1', '--gen-timeout', '5', '--stable', '2', ...args],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${s.binDir}:${process.env.PATH}`,
        HAMUNA_PORT: '1',
        SINO_FAKE_LOG: s.logFile,
        SINO_FAKE_PRESSED_FILE: join(s.dir, 'pressed'),
        SINO_FAKE_STATE_COUNTER: join(s.dir, 'state-counter'),
        SINO_FAKE_WRITE_MODE_FILE: join(s.dir, 'write-mode'),
        ...extraEnv,
      },
    },
  );
  return { status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

const LONG = '这是豆包生成的草稿正文，用来验证取回后的文本能完整落盘，长度超过四十个字的最小阈值，不会因为太短被当成空回复。';

const callsOf = (s: Setup): string[][] =>
  readFileSync(s.logFile, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as string[]);

describe('doubao-draft.mjs（G178 豆包网页版起草原料：千问不可访问 fallback）', () => {
  it('新对话：打开首页 → fill brief → Enter → 等生成结束并稳定 → 写 out 文件', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_STATES: JSON.stringify([
          { generating: true, count: 1, text: '' },
          { generating: true, count: 1, text: '草稿开头' },
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.ok).toBe(true);
    expect(json.out).toBe(s.outFile);
    expect(json.chars).toBe([...LONG].length);
    expect(json.model).toBe('快速');
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);

    const calls = callsOf(s);
    expect(calls[0][1]).toBe('open');
    expect(calls[0][2]).toBe('https://www.doubao.com/chat/');
    // React 受控 textarea：必须 fill --value-file，不能用 paste
    const fillCall = calls.find((c) => c[1] === 'fill');
    expect(fillCall).toBeTruthy();
    expect(fillCall?.includes('--value-file')).toBe(true);
    expect(fillCall?.[fillCall.indexOf('--value-file') + 1]).toBe(s.briefFile);
    expect(calls.some((c) => c[1] === 'paste')).toBe(false);
    expect(calls.some((c) => c[1] === 'press')).toBe(true);
    expect(calls.every((c) => c.includes('--workspace'))).toBe(true);
  });

  it('普通模式先点「帮我写作」进入写作模式，再填 brief 发送', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_INIT_WRITE_MODE: '0',
        SINO_FAKE_STATES: JSON.stringify([
          { generating: true, count: 1, text: '' },
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
    const calls = callsOf(s);
    const exprs = calls.filter((c) => c[1] === 'eval').map((c) => c[c.indexOf('--expr') + 1] || '');
    const entryIdx = calls.findIndex((c) => c[1] === 'eval' && (c[c.indexOf('--expr') + 1] || '').includes('sino-doubao-write-entry'));
    const fillIdx = calls.findIndex((c) => c[1] === 'fill');
    expect(exprs.some((e) => e.includes('sino-doubao-write-entry'))).toBe(true);
    expect(entryIdx).toBeGreaterThanOrEqual(0);
    expect(entryIdx).toBeLessThan(fillIdx);
  });

  it('找不到「帮我写作」入口 → 拦下退出 7', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      { SINO_FAKE_INIT_WRITE_MODE: '0', SINO_FAKE_NO_WRITE_ENTRY: '1' },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('没找到豆包「帮我写作」入口');
    expect(existsSync(s.outFile)).toBe(false);
    expect(readFileSync(s.logFile, 'utf8')).not.toContain('"fill"');
  });

  it('生成中不提前收：文本先变 A 再到 B，只收最终的 B', () => {
    const s = setup();
    const A = `${LONG}（半截 A）`;
    const B = `${LONG}（最终 B）`;
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_STATES: JSON.stringify([
          { generating: true, count: 1, text: A },
          { generating: true, count: 1, text: A },
          { generating: false, count: 1, text: A },
          { generating: false, count: 1, text: B },
          { generating: false, count: 1, text: B },
          { generating: false, count: 1, text: B },
        ]),
      },
    );
    expect(res.status).toBe(0);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(B);
  });

  it('已有旧回复且没出新回复 → 拦下退出 7，不把旧回复当草稿', () => {
    const s = setup();
    const old = '旧回复，也够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长';
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_PRE_COUNT: '1',
        SINO_FAKE_PRE_TEXT: old,
        SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: old }]),
      },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.ok).toBe(false);
    expect(json.kind).toBe('unavailable');
    expect(json.problems.join('\n')).toContain('等豆包开始生成超时');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('豆包一直在生成直到 --gen-timeout 上限 → kind=generation-timeout（不是不可访问，不 fallback）', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--gen-timeout', '0.05'],
      {
        SINO_FAKE_STATES: JSON.stringify([{ generating: true, count: 1, text: '思考中' }]),
      },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('generation-timeout');
    expect(json.problems.join('\n')).toContain('等豆包回复稳定超时');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('未登录（页面有登录按钮）→ 拦下退出 7 并提示去内置 webview 登录豆包', () => {
    const s = setup();
    const res = run(s, ['--brief-file', s.briefFile, '--out', s.outFile], { SINO_FAKE_LOGIN: '1' });
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('login-required');
    const problems = json.problems.join('\n');
    expect(problems).toContain('豆包未登录');
    expect(problems).toContain('请先在内置 webview 打开 https://www.doubao.com/chat/ 登录');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('出现真人验证 → 拦下退出 7 并明说请人完成验证，不代解', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_CAPTCHA: '1',
        SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]),
      },
    );
    expect(res.status).toBe(7);
    const json = JSON.parse(res.stdout);
    expect(json.kind).toBe('human-verification');
    const problems = json.problems.join('\n');
    expect(problems).toContain('豆包页面出现真人验证');
    expect(problems).toContain('不代解验证码');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('G190：真人验证在 sino-auto-run 定时任务里算 unavailable（回退原链路），交互会话停下等人', () => {
    const s = setup();
    const auto = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_CAPTCHA: '1',
        SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]),
        SINO_FAKE_CRON_TASK: 'sino-auto-run',
      },
    );
    expect(auto.status).toBe(7);
    expect(JSON.parse(auto.stdout).kind).toBe('unavailable');

    const s2 = setup();
    const other = run(
      s2,
      ['--brief-file', s2.briefFile, '--out', s2.outFile],
      {
        SINO_FAKE_CAPTCHA: '1',
        SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]),
        SINO_FAKE_CRON_TASK: 'sino-daily-review',
      },
    );
    expect(other.status).toBe(7);
    expect(JSON.parse(other.stdout).kind).toBe('human-verification');
  });

  it('找不到输入框 → 拦下退出 7 并提示 --input-selector', () => {
    const s = setup();
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--input-wait', '0.05'],
      { SINO_FAKE_NO_INPUT: '1' },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('没找到豆包输入框');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('--session 新工作：/chat/local_ 临时地址等到正式 /chat/<id> 再写 session', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'work.doubao-session.json');
    const urlFile = join(s.dir, 'url.txt');
    const finalUrl = 'https://www.doubao.com/chat/38462262110396674';
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile],
      {
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_REPLY_URL: 'https://www.doubao.com/chat/local_abc123',
        SINO_FAKE_STATES: JSON.stringify([
          { generating: true, count: 1, text: '' },
          { generating: false, count: 1, text: LONG, url: 'https://www.doubao.com/chat/local_abc123' },
          { generating: false, count: 1, text: LONG, url: 'https://www.doubao.com/chat/local_abc123' },
          { generating: false, count: 1, text: LONG, url: 'https://www.doubao.com/chat/local_abc123' },
          { generating: false, count: 1, text: LONG, url: finalUrl },
        ]),
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.resumed).toBe(false);
    expect(json.turns).toBe(1);
    expect(json.session).toBe(sessionFile);
    expect(json.url).toBe(finalUrl);
    const state = JSON.parse(readFileSync(sessionFile, 'utf8'));
    expect(state.url).toBe(finalUrl);
    expect(state.site).toBe('doubao');
    expect(state.turns).toBe(1);
  });

  it('--session + --resume：回原豆包对话补发修改意见，轮次累加', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'work.doubao-session.json');
    const urlFile = join(s.dir, 'url.txt');
    const oldUrl = 'https://www.doubao.com/chat/old-9';
    writeFileSync(sessionFile, JSON.stringify({ version: 1, site: 'doubao', url: oldUrl, model: '快速', turns: 2 }));
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile, '--resume'],
      {
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_PRE_COUNT: '2',
        SINO_FAKE_PRE_TEXT: '上一版草稿，够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长够长',
        SINO_FAKE_STATES: JSON.stringify([
          { generating: true, count: 3, text: '' },
          { generating: false, count: 3, text: LONG },
          { generating: false, count: 3, text: LONG },
          { generating: false, count: 3, text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    const json = JSON.parse(res.stdout);
    expect(json.resumed).toBe(true);
    expect(json.turns).toBe(3);
    expect(readFileSync(s.outFile, 'utf8').trim()).toBe(LONG);
    const calls = callsOf(s);
    expect(calls[0][2]).toBe(oldUrl);
    expect(JSON.parse(readFileSync(sessionFile, 'utf8')).turns).toBe(3);
  });

  it('--resume 没有 session 文件 / session 无效 → 拦下退出 7', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'missing.doubao-session.json');
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile, '--resume'],
      { SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]) },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('读不到豆包 session');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('千问的 session 文件喂给豆包 --resume → 判无效（host 不是 doubao.com）', () => {
    const s = setup();
    const sessionFile = join(s.dir, 'qwen-qwen-session.json');
    writeFileSync(sessionFile, JSON.stringify({ version: 1, url: 'https://chat.qwen.ai/c/abc', turns: 1 }));
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile, '--session', sessionFile, '--resume'],
      { SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]) },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('读不到豆包 session');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('首页还停在旧对话 → 点新对话回到首页再发 brief', () => {
    const s = setup();
    const urlFile = join(s.dir, 'url.txt');
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_OPEN_LANDS_ON: 'https://www.doubao.com/chat/old-1',
        SINO_FAKE_REPLY_URL: 'https://www.doubao.com/chat/new-2',
        SINO_FAKE_STATES: JSON.stringify([
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
          { generating: false, count: 1, text: LONG },
        ]),
      },
    );
    expect(res.status).toBe(0);
    const calls = callsOf(s);
    const evalExprs = calls.filter((c) => c[1] === 'eval').map((c) => c[c.indexOf('--expr') + 1] || '');
    expect(evalExprs.some((e) => e.includes('sino-doubao-new-chat'))).toBe(true);
    expect(calls.some((c) => c[1] === 'fill')).toBe(true);
  });

  it('首页还停在旧对话且新对话点不动 → 拦下退出 7，不写进旧对话', () => {
    const s = setup();
    const urlFile = join(s.dir, 'url.txt');
    const res = run(
      s,
      ['--brief-file', s.briefFile, '--out', s.outFile],
      {
        SINO_FAKE_URL_FILE: urlFile,
        SINO_FAKE_OPEN_LANDS_ON: 'https://www.doubao.com/chat/old-1',
        SINO_FAKE_NEWCHAT_FAIL: '1',
        SINO_FAKE_STATES: JSON.stringify([{ generating: false, count: 1, text: LONG }]),
      },
    );
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).problems.join('\n')).toContain('豆包没能新开对话');
    expect(readFileSync(s.logFile, 'utf8')).not.toContain('"fill"');
    expect(existsSync(s.outFile)).toBe(false);
  });

  it('--resume 没给 --session → 用法错误退出 2', () => {
    const s = setup();
    const res = run(s, ['--brief-file', s.briefFile, '--out', s.outFile, '--resume']);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('--resume 需要配合 --session');
  });

  it('不提供 --model（豆包没有模型选择）→ 未知参数退出 2', () => {
    const s = setup();
    const res = run(s, ['--brief-file', s.briefFile, '--out', s.outFile, '--model', 'Qwen4']);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('未知参数：--model');
  });

  it('用法错误（缺 brief）→ 退出 2', () => {
    const s = setup();
    const res = run(s, ['--out', s.outFile]);
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('缺 --brief-file');
  });

  it('isConversationUrl 只认 doubao.com 的 /chat/<id>（含 local_ 临时地址）', async () => {
    const mod = (await import(pathToFileURL(SCRIPT).href)) as {
      isConversationUrl: (url: string) => boolean;
      isSettledConversationUrl: (url: string) => boolean;
    };
    expect(mod.isConversationUrl('https://www.doubao.com/chat/')).toBe(false);
    expect(mod.isConversationUrl('https://www.doubao.com/chat/38462262110396674')).toBe(true);
    expect(mod.isConversationUrl('https://www.doubao.com/chat/local_abc')).toBe(true);
    expect(mod.isConversationUrl('https://chat.qwen.ai/c/abc')).toBe(false);
    expect(mod.isSettledConversationUrl('https://www.doubao.com/chat/local_abc')).toBe(false);
    expect(mod.isSettledConversationUrl('https://www.doubao.com/chat/38462262110396674')).toBe(true);
  });

  it('stateExpr 读豆包 DOM：生成中看 break/send 按钮，回复取最后一个 receive_message 的 message_content', async () => {
    const mod = (await import(pathToFileURL(SCRIPT).href)) as {
      stateExpr: (sel?: string | null) => string;
    };
    const makeDoc = (opts: { brk?: boolean; sendDisabled?: boolean; contents?: string[] }) => ({
      querySelector: (sel: string) => {
        if (sel.includes('break_button')) return opts.brk ? { offsetParent: {} } : null;
        if (sel.includes('send_button')) return opts.sendDisabled ? { disabled: true } : null;
        return null;
      },
      querySelectorAll: (sel: string) =>
        sel.includes('receive_message')
          ? (opts.contents || []).map((text) => ({ innerText: text }))
          : [],
    });
    const runState = (opts: { brk?: boolean; sendDisabled?: boolean; contents?: string[] }) =>
      new Function('document', 'location', 'return ' + mod.stateExpr(null))(
        makeDoc(opts),
        { href: 'https://www.doubao.com/chat/123' },
      ) as { url: string; generating: boolean; count: number; text: string };

    const gen = runState({ brk: true, contents: ['流式中'] });
    expect(gen.generating).toBe(true);
    expect(gen.count).toBe(1);
    expect(gen.text).toBe('流式中');

    const done = runState({ contents: ['旧回复', '最后一条回复'] });
    expect(done.generating).toBe(false);
    expect(done.count).toBe(2);
    expect(done.text).toBe('最后一条回复');
    expect(done.url).toBe('https://www.doubao.com/chat/123');
  });

  it('inputProbeExpr 在写作模式回退到 ProseMirror；writeEntryExpr 按文字找「帮我写作」并点击', async () => {
    const mod = (await import(pathToFileURL(SCRIPT).href)) as {
      inputProbeExpr: () => string;
      writeModeProbeExpr: () => string;
      writeEntryExpr: () => string;
    };
    const pm = {
      offsetParent: {},
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
    };
    const docPm = {
      querySelectorAll: (sel: string) => (sel.includes('ProseMirror') ? [pm] : []),
    };
    const found = new Function('document', 'return ' + mod.inputProbeExpr())(docPm) as string;
    expect(found).toBe('[data-sino-doubao-input="1"]');
    expect(pm.attrs['data-sino-doubao-input']).toBe('1');

    // 写作开关开着 ⇔ 输入框左侧有「帮我写作」激活标签（skill_input_exit_button）；
    // 两种模式输入框都是 ProseMirror，不能再靠 textarea / ProseMirror 区分。
    const exitChip = { offsetParent: {}, innerText: '帮我写作' };
    const docOn = { querySelector: (sel: string) => (sel.includes('skill_input_exit_button') ? exitChip : null) };
    expect(new Function('document', 'return ' + mod.writeModeProbeExpr())(docOn)).toEqual({ writeMode: true });
    const docOff = { querySelector: () => null };
    expect(new Function('document', 'return ' + mod.writeModeProbeExpr())(docOff)).toEqual({ writeMode: false });

    let clicked = 0;
    const btn = {
      offsetParent: {},
      className: 'dbd-button--outline skill-bar-button',
      innerText: '帮我写作',
      click: () => {
        clicked += 1;
      },
    };
    // 技能栏溢出隐藏项也带「帮我写作」文字但 class 有 opacity-0，必须跳过它点可见按钮。
    const hiddenBtn = {
      offsetParent: {},
      className: 'skill-bar-button opacity-0',
      innerText: '帮我写作',
      click: () => {
        clicked += 100;
      },
    };
    const docBtn = { querySelectorAll: () => [hiddenBtn, btn] };
    const entry = new Function('document', 'return ' + mod.writeEntryExpr())(docBtn);
    expect(entry).toEqual({ clicked: true });
    expect(clicked).toBe(1);

    const noBtn = { querySelectorAll: () => [] };
    expect(new Function('document', 'return ' + mod.writeEntryExpr())(noBtn)).toEqual({ clicked: false });
  });
});
