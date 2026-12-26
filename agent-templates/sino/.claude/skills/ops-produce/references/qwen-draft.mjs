#!/usr/bin/env node
// 千问网页版起草原料（G172 起，G174 起为默认前置）：写剧本 / 逐字口播稿默认先把 brief 贴进
// 千问网页版，等回复生成完，把原文取回到文件；千问不可访问时主 Agent 回退 subagent 直写。
// 它只产出**起草原料**，不是定稿 —— 取回的文本仍要交给 sino-scriptwriter / sino-copywriter
// 按 studio / liveness 重写并过三道闸，不许直接写 script.md / copy.md / plan.json。
//
// 为什么不是「把全部规范贴给千问」：liveness.md + ai-flavor-gate.md + script-writing-studio 合计
// 远超网页版输入框容量，而且网页版读不到工作区文件、跑不了 deai-check.mjs。brief 由
// ops-produce/references/qwen-writing-spec.md 的整合规范（G174）+ 本题事实组成（见
// ops-produce/SKILL.md「默认：千问网页版起草剧本 / 逐字口播稿」），千问出草稿，局面仍归 subagent 管。
//
// 为什么用浏览器而不是千问 API：用户选的是「网页版当起草原料」（不花 API 额度）；项目另有内置
// 千问 provider（src/shared/config-types.ts），想走 API 就配 provider，不经过本脚本。
//
// 模型：默认选 `Qwen4`（`--model` 可改）—— 打开页面后自动找模型选择器点它；没选中就退出 7，
// 不默默用别家模型出稿（页面改版用 `--model-selector` 校准 Qwen4 选项的选择器）。
// 未登录：打开后若停在登录页 / 页面有登录按钮，退出 7 并提示「请先在内置 webview 登录千问」，
// 登录后重跑即可（脚本不等待、不自带登录）。
//
// 依赖 App 内置 webview 的 `hamuna browser`（需要 App 运行时注入的 HAMUNA_PORT）与用户在
// webview 里已登录的千问账号。退出 7 / 2 或命令不可用 = 千问不可访问：主 Agent 记原因后
// 回退原 subagent 链路（无人值守轮次同样先尝试，失败记 memory 后回退，不中断本轮）。
//
// 用法（剧本用 -script，逐字口播稿用 -oral）：
//   node .claude/skills/ops-produce/references/qwen-draft.mjs \
//     --brief-file ops/assets/<assetId>.qwen-brief-script.md \
//     --out ops/assets/<assetId>.draft-qwen-script.md \
//     --workspace ~/.hamuna/projects/sino
//
// 可选：--url（默认 https://chat.qwen.ai/）--model（默认 Qwen4）--model-selector
//      --input-selector --reply-selector
//      --timeout <秒，默认 180> --poll <毫秒，默认 2000> --stable <连续相同次数，默认 3> --min-chars <默认 40>
// 页面改版导致自动探测选不到输入框 / 回复时，用 `hamuna browser snapshot` 看现场，把
// `--input-selector` / `--reply-selector` 传进来（脚本不猜死选择器，取不到就退出 7）。
//
// stdout 只有 JSON：成功 { ok:true, out, chars, url, model }；拦下 { ok:false, problems:[…] }。
// 退出码与 keyword-check.mjs / direction-check.mjs 同构：0 = 已取回；7 = 没取到 / 未登录 / 没选中模型（不许当草稿用）；2 = 用法错。

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;
const DEFAULT_URL = 'https://chat.qwen.ai/';
const DEFAULT_MODEL = 'Qwen4';
const DEFAULT_WORKSPACE = join(homedir(), '.hamuna', 'projects', 'sino');
const LOGIN_HINT = `千问未登录：请先在内置 webview 打开 ${DEFAULT_URL} 登录，登录后重跑本脚本`;

function die(msg) {
  console.error(msg);
  process.exit(EXIT_USAGE);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    briefFile: null,
    out: null,
    workspace: DEFAULT_WORKSPACE,
    url: DEFAULT_URL,
    model: DEFAULT_MODEL,
    modelSelector: null,
    inputSelector: null,
    replySelector: null,
    timeoutSec: 180,
    pollMs: 2000,
    stableSamples: 3,
    minChars: 40,
  };
  const take = (i, name) => {
    const v = args[i];
    if (v === undefined || v.startsWith('--')) die(`${name} 缺值`);
    return v;
  };
  for (let i = 0; i < args.length; i += 1) {
    const t = args[i];
    if (t === '--brief-file') {
      opts.briefFile = take(i + 1, t);
      i += 1;
    } else if (t === '--out') {
      opts.out = take(i + 1, t);
      i += 1;
    } else if (t === '--workspace') {
      opts.workspace = take(i + 1, t);
      i += 1;
    } else if (t === '--url') {
      opts.url = take(i + 1, t);
      i += 1;
    } else if (t === '--model') {
      opts.model = take(i + 1, t);
      i += 1;
    } else if (t === '--model-selector') {
      opts.modelSelector = take(i + 1, t);
      i += 1;
    } else if (t === '--input-selector') {
      opts.inputSelector = take(i + 1, t);
      i += 1;
    } else if (t === '--reply-selector') {
      opts.replySelector = take(i + 1, t);
      i += 1;
    } else if (t === '--timeout') {
      opts.timeoutSec = Number(take(i + 1, t));
      i += 1;
    } else if (t === '--poll') {
      opts.pollMs = Number(take(i + 1, t));
      i += 1;
    } else if (t === '--stable') {
      opts.stableSamples = Number(take(i + 1, t));
      i += 1;
    } else if (t === '--min-chars') {
      opts.minChars = Number(take(i + 1, t));
      i += 1;
    } else {
      die(`未知参数：${t}`);
    }
  }
  if (!opts.briefFile) die('缺 --brief-file <发给千问的 brief 文件>');
  if (!opts.out) die('缺 --out <取回的草稿写到哪>');
  if (!Number.isFinite(opts.timeoutSec) || opts.timeoutSec <= 0) die('--timeout 必须是正数（秒）');
  if (!Number.isFinite(opts.pollMs) || opts.pollMs <= 0) die('--poll 必须是正数（毫秒）');
  if (!Number.isInteger(opts.stableSamples) || opts.stableSamples < 1) die('--stable 必须是正整数');
  if (!Number.isFinite(opts.minChars) || opts.minChars < 1) die('--min-chars 必须是正数');
  if (!opts.model.trim()) die('--model 不能为空');
  if (resolve(opts.briefFile) === resolve(opts.out)) die('--out 不能和 --brief-file 是同一个文件');
  return opts;
}

/** 登录态探测：URL 跳登录页，或页面上有明显「登录」按钮 → 视为未登录。 */
export function loginProbeExpr() {
  return `(() => {
  const visible = (el) => el && el.offsetParent !== null;
  const loginBtn = [...document.querySelectorAll('button, a, [role="button"]')]
    .filter(visible)
    .some((el) => /^\\s*(登录|立即登录|去登录|登录\\/注册)\\s*$/.test((el.innerText || '').trim()));
  const url = location.href;
  return { url, login: loginBtn || /\\/login\\b|passport|signin/i.test(url) };
})()`;
}

/**
 * 在页面里选模型：先看当前模型按钮是不是目标（已是就不动），否则点开模型选择器找目标选项点它。
 * 字符串里带 `sino-qwen-model` 作为探针标记（单测的 fake hamuna 靠它辨别）。
 */
export function modelSelectExpr(model) {
  return `(() => {
  // sino-qwen-model
  const want = ${JSON.stringify(model)};
  const pat = want.trim().split('').map((ch) => ch.replace(/[.*+?^$()|[\\]\\\\{}]/g, '\\\\$&')).join('\\\\s*');
  const re = new RegExp(pat, 'i');
  const visible = (el) => el && el.offsetParent !== null;
  const textOf = (el) => ((el.innerText || el.textContent || '') + '').trim();
  const clickables = () => [...document.querySelectorAll('button, [role="button"], [role="option"], [role="menuitem"], li, [class*="model"], [class*="Model"]')].filter(visible);
  const already = clickables().find((el) => re.test(textOf(el)) && el.matches('button, [role="button"]'));
  if (already) return { status: 'already', label: textOf(already).slice(0, 40) };
  const trigger = clickables().find((el) => el.matches('button, [role="button"], [aria-haspopup]') && /qwen|模型|model/i.test(textOf(el)));
  if (trigger) trigger.click();
  const option = clickables().find((el) => re.test(textOf(el)) && el !== trigger);
  if (option) { option.click(); return { status: 'selected', label: textOf(option).slice(0, 40) }; }
  return { status: trigger ? 'no-option' : 'no-trigger' };
})()`;
}

/** 找一个可见输入框（textarea / contenteditable），给它打标记，返回它的 CSS 选择器。 */
export function inputProbeExpr() {
  return `(() => {
  const els = [...document.querySelectorAll('textarea, [contenteditable="true"]')]
    .filter((el) => el.offsetParent !== null);
  if (!els.length) return '';
  const el = els[els.length - 1];
  el.setAttribute('data-sino-qwen-input', '1');
  return '[data-sino-qwen-input="1"]';
})()`;
}

/**
 * 取页面 URL + 最后一条回复的文本。默认按常见聊天页结构探测；传了 selector 就用它。
 * 返回对象（browser eval 会按 JSON 打印）。
 */
export function replyProbeExpr(replySelector) {
  const sel = replySelector ? JSON.stringify(replySelector) : 'null';
  return `(() => {
  const explicit = ${sel};
  const sels = explicit || '[data-message-role="assistant"],[data-role="assistant"],[class*="markdown"],[class*="Markdown"],article';
  const els = [...document.querySelectorAll(sels)].filter((el) => el.offsetParent !== null);
  const text = els.length ? (els[els.length - 1].innerText || '') : '';
  return { url: location.href, text };
})()`;
}

function defaultBrowser(workspace) {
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

function evalJson(browser, expr) {
  const raw = browser(['eval', '--expr', expr]);
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`browser eval 返回不是 JSON：${raw.slice(0, 120)}`);
  }
}

function probeLogin(browser) {
  const value = evalJson(browser, loginProbeExpr());
  return { url: typeof value?.url === 'string' ? value.url : '', login: value?.login === true };
}

function probeReply(browser, opts) {
  const value = evalJson(browser, replyProbeExpr(opts.replySelector));
  return {
    url: typeof value?.url === 'string' ? value.url : '',
    text: typeof value?.text === 'string' ? value.text.trim() : '',
  };
}

function looksLikeLogin(url) {
  return /\/login\b|passport|signin/i.test(url);
}

function assertLoggedIn(browser, stage) {
  const state = probeLogin(browser);
  if (state.login || looksLikeLogin(state.url)) {
    throw new Error(`${LOGIN_HINT}（${stage}：${state.url || 'login'}）`);
  }
}

function selectModel(browser, opts) {
  const first = evalJson(browser, modelSelectExpr(opts.model));
  const status = typeof first?.status === 'string' ? first.status : '';
  if (status === 'already' || status === 'selected') {
    return typeof first?.label === 'string' && first.label ? first.label : opts.model;
  }
  if (opts.modelSelector) {
    const clicked = browser([
      'eval',
      '--expr',
      `(() => {
  const els = [...document.querySelectorAll(${JSON.stringify(opts.modelSelector)})].filter((el) => el.offsetParent !== null);
  if (!els.length) return 'no-option';
  els[0].click();
  return 'selected';
})()`,
    ]);
    if (clicked === 'selected') return opts.model;
  }
  throw new Error(
    `没选中模型「${opts.model}」（状态 ${status || 'unknown'}）：用 \`hamuna browser snapshot\` 看现场，传 --model-selector 校准 Qwen4 选项的选择器`,
  );
}

/**
 * 跑完整流程。browser(args) 是 `hamuna browser <args>` 的注入封装（测试可替换）。
 * 成功返回 { out, chars, url, model }；失败抛 Error（CLI 捕获后退出 7）。
 */
export async function run(opts, browser = defaultBrowser(opts.workspace)) {
  let brief;
  try {
    brief = readFileSync(opts.briefFile, 'utf8');
  } catch (error) {
    throw new Error(`读不到 brief 文件 ${opts.briefFile}：${error.message}`);
  }
  if (!brief.trim()) throw new Error(`brief 文件是空的：${opts.briefFile}`);

  browser(['open', opts.url]);

  // 未登录直接提示（不等待、不自带登录）；登录后重跑
  assertLoggedIn(browser, '打开后');

  // 默认 Qwen4：没选中就停，不默默用别家模型出稿
  const modelLabel = selectModel(browser, opts);

  // 等输入框出现（SPA 首屏）
  let inputSel = opts.inputSelector;
  if (!inputSel) {
    const inputDeadline = Date.now() + 20_000;
    while (Date.now() < inputDeadline) {
      const found = browser(['eval', '--expr', inputProbeExpr()]);
      if (found) {
        inputSel = found;
        break;
      }
      await sleep(1000);
    }
  }
  if (!inputSel) {
    const { url } = probeReply(browser, opts);
    if (looksLikeLogin(url)) {
      throw new Error(`${LOGIN_HINT}（${url}）`);
    }
    throw new Error('没找到千问输入框（可能未登录 / 页面改版）：用 `hamuna browser snapshot` 看现场，传 --input-selector');
  }

  browser(['paste', '--selector', inputSel, '--value-file', resolve(opts.briefFile)]);

  const before = probeReply(browser, opts);
  if (looksLikeLogin(before.url)) {
    throw new Error(`${LOGIN_HINT}（${before.url}）`);
  }
  const baseline = before.text;

  browser(['press', '--selector', inputSel, '--key', 'Enter']);

  const deadline = Date.now() + opts.timeoutSec * 1000;
  let last = '';
  let stable = 0;
  let sawProgress = false;
  while (Date.now() < deadline) {
    await sleep(opts.pollMs);
    const { url, text } = probeReply(browser, opts);
    if (looksLikeLogin(url)) {
      throw new Error(`${LOGIN_HINT}（采样时跳到 ${url}）`);
    }
    if (text.length < opts.minChars) continue;
    if (baseline && text === baseline) continue;
    sawProgress = true;
    if (text === last) {
      stable += 1;
      if (stable >= opts.stableSamples) {
        mkdirSync(dirname(resolve(opts.out)), { recursive: true });
        writeFileSync(opts.out, `${text}\n`, 'utf8');
        return { out: opts.out, chars: [...text].length, url, model: modelLabel };
      }
    } else {
      last = text;
      stable = 0;
    }
  }
  throw new Error(
    sawProgress
      ? `等千问回复稳定超时（${opts.timeoutSec}s）：用 --reply-selector 校准回复节点，或加大 --timeout`
      : `等千问开始生成超时（${opts.timeoutSec}s）：没检测到新回复（可能 Enter 未发送 / 未登录 / 回复选择器不对）`,
  );
}

export async function main() {
  const opts = parseArgs(process.argv);
  try {
    const summary = await run(opts);
    console.log(JSON.stringify({ ok: true, ...summary }, null, 2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(JSON.stringify({ ok: false, problems: [message] }, null, 2));
    process.exit(EXIT_BLOCK);
  }
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntry) {
  await main();
}
