// qwen-draft.mjs / doubao-draft.mjs 共用的管道小件：CLI 出口码、sleep、注入的
// `hamuna browser` 封装、eval JSON、session 文件读写、登录态判定。
// 站点相关的探针（页面怎么认登录按钮 / 输入框 / 回复 / 生成中）留在各自脚本里。
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const EXIT_BLOCK = 7;
export const EXIT_USAGE = 2;

// 失败分类（写进 stdout JSON 的 kind 字段）：
// - login-required：没检测到登录（跳到登录页 / 页面有登录按钮）—— 站点是通的，只是要人登录，
//   停下等用户在 App 内置 webview 登录，**不许 fallback**（换豆包 / 换直写只是在替用户绕开登录）；
// - unavailable：站点真的不可访问（验证码 / 打不开 / 没输入框 / 没开始生成 / 页面报错）—— 可走下一站 fallback；
// - generation-timeout：「模型已经收到 brief 并开始思考 / 生成，只是等到上限还没出完」，
//   站点明明是通的 —— fallback 会丢掉正在进行的结果并换一个模型重跑。
export const KIND_UNAVAILABLE = 'unavailable';
export const KIND_GENERATION_TIMEOUT = 'generation-timeout';
export const KIND_LOGIN_REQUIRED = 'login-required';

export class BlockError extends Error {
  constructor(message, kind = KIND_UNAVAILABLE) {
    super(message);
    this.name = 'BlockError';
    this.kind = kind;
  }
}

export function failurePayload(error) {
  const message = error instanceof Error ? error.message : String(error);
  const kind = error instanceof BlockError ? error.kind : KIND_UNAVAILABLE;
  return { ok: false, kind, problems: [message] };
}

export function die(msg) {
  console.error(msg);
  process.exit(EXIT_USAGE);
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function readSessionFile(path, { label, isConversationUrl }) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  if (!raw || typeof raw.url !== 'string' || !isConversationUrl(raw.url)) {
    throw new Error(`${label} session 文件无效（缺对话地址）：${path}`);
  }
  return raw;
}

export function writeSessionFile(path, state) {
  mkdirSync(dirname(resolve(path)), { recursive: true });
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

export function defaultBrowser(workspace) {
  return (args) => {
    const res = spawnSync('hamuna', ['browser', ...args, '--workspace', workspace], {
      encoding: 'utf8',
      timeout: 60_000,
    });
    if (res.error) {
      throw new Error(`hamuna browser 不可用（需要 App 运行时注入的 HAMUNA_PORT）：${res.error.message}`);
    }
    if (res.status !== 0) {
      const err = (res.stderr || res.stdout || '').trim().slice(0, 300);
      throw new Error(`hamuna browser ${args[0]} 失败（exit ${res.status}）：${err}`);
    }
    return (res.stdout || '').trim();
  };
}

export function evalJson(browser, expr) {
  const raw = browser(['eval', '--expr', expr]);
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`browser eval 返回不是 JSON：${raw.slice(0, 120)}`);
  }
}

export function looksLikeLogin(url) {
  return /\/login\b|passport|signin/i.test(url);
}

/**
 * 未登录判定：URL 跳登录页，或 probeLogin() 报页面上有登录按钮。
 * 刚 open 完的页面可能还在渲染中途（侧栏/头部未就绪时会闪出登录按钮），
 * 登录按钮命中时复探一次确认，避免把渲染中间态当未登录。
 */
export async function assertLoggedIn(probeLogin, hint, stage) {
  const state = probeLogin();
  if (looksLikeLogin(state.url)) {
    throw new BlockError(`${hint}（${stage}：${state.url || 'login'}）`, KIND_LOGIN_REQUIRED);
  }
  if (state.login) {
    await sleep(800);
    const again = probeLogin();
    if (again.login || looksLikeLogin(again.url)) {
      throw new BlockError(`${hint}（${stage}：${again.url || 'login'}）`, KIND_LOGIN_REQUIRED);
    }
    return again;
  }
  return state;
}
