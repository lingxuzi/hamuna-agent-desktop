#!/usr/bin/env node
// 豆包网页版起草原料（G178）：千问网页版不可访问（qwen-draft.mjs 退出 7 / 2 或
// `hamuna browser` 不可用）时的 fallback —— 同一份 brief 改发豆包网页版，取回原文当
// 起草原料；豆包也访问不到时才按原口径回退（选题回主 Agent 六步 / 写稿直接委派 subagent）。
// 它同样只产出**起草原料**，不是定稿 —— 仍要交给 sino-scriptwriter / sino-copywriter
// 按 studio / liveness 重写并过三道闸，不许直接写 script.md / copy.md / plan.json。
//
// 与 qwen-draft.mjs 同一套 CLI 合同，差异只在站点探针（实测结论）：
// - 豆包是 React 应用：隐藏采集器 webview 下 DOM 正常渲染、流式文本实时更新 → 直接读 DOM
//   （千问是 Vue，rAF 挂起要读内部 store + 等状态机终态）；
// - 豆包没有模型选择（默认「快速」），不提供 --model / --model-selector / --model-wait；
// - 起草前先打开「帮我写作」技能开关（G178 补 3，2026-12-30 真机实测）：豆包现在无论开没开
//   技能，输入框都是 ProseMirror contenteditable（没有 textarea），不能用「没有 textarea」
//   判断写作模式。开关开着 ⇔ 输入框左侧有激活技能标签 `[data-testid="skill_input_exit_button"]`
//   且文字是「帮我写作」；关着 ⇔ 技能栏里有可见的「帮我写作」按钮（`skill_bar_button_*`，
//   溢出隐藏项带 `opacity-0` 要跳过），点它打开。点在原对话上不会新开会话（--resume 也能用）。
//   输入框用 `hamuna browser fill --value-file`（React 受控 / ProseMirror 用 paste 都打不进去），
//   Enter 可直接发送；
// - 「新对话」按钮是 DIV 点不动（browser click 报页面没变）→ 新工作直接 open 首页
//   https://www.doubao.com/chat/（空状态，发送即新开对话）；首页若仍停在旧对话才尝试点它。
//
// 未登录：打开后页面有可见「登录」按钮 / 跳登录页，退出 7 并提示去内置 webview 登录豆包，
// kind=login-required（不是 unavailable）—— 主 Agent 必须停下等用户登录，**不许回退直写**
// （脚本不等待、不自带登录、不代解验证码）。
//
// 会话（对齐 G175）：--session <文件> 默认**新建**豆包对话（先开首页，不沿用旧对话），
// 成功后把对话地址写进 session 文件；`--resume` 打开记录地址把 brief 当修改意见补发、
// 续上下文等新回复。**每次新工作用新 session 文件、不带 --resume**；同一份稿子改稿才带
// 同一个 session 文件 + --resume。
//
// 用法（剧本 -script，逐字口播稿 -oral，选题 -draft）：
//   node .claude/skills/ops-produce/references/doubao-draft.mjs \
//     --brief-file ops/assets/<assetId>.qwen-brief-script.md \
//     --out ops/assets/<assetId>.draft-doubao-script.md \
//     --session ops/assets/<assetId>.doubao-session-script.json \
//     --workspace ~/.hamuna/projects/sino
//
// 可选：--url（默认 https://www.doubao.com/chat/）--session <session 状态文件>
//      --resume（续用 --session 记录的原豆包对话）--input-selector --reply-selector
//      --input-wait <秒，默认 20，等 SPA 把输入框渲染出来>
//      --timeout <秒，默认 180，打开 / 等开始生成阶段预算>
//      --gen-timeout <秒，默认 900，豆包已开始思考 / 生成后的等待预算>
//      --poll <毫秒，默认 2000> --stable <连续相同次数，默认 3> --min-chars <默认 40>
// 页面改版导致自动探测选不到输入框 / 回复时，用 `hamuna browser snapshot` 看现场，把
// `--input-selector` / `--reply-selector` 传进来（脚本不猜死选择器，取不到就退出 7）。
//
// stdout 只有 JSON：成功 { ok:true, out, chars, url, model, session, resumed, turns }；
// 拦下 { ok:false, kind, problems:[…] } —— kind="generation-timeout" 表示豆包已收到 brief 并在
// 思考 / 生成、只是等到 --gen-timeout 还没出完（不是不可访问）；kind="login-required" 是未登录
// （登录页 / 登录按钮）：停下等用户在内置 webview 登录豆包，**不许回退直写**；
// kind="human-verification" 是真人验证（交互停下等人、只有自动运营定时任务换下一站）；
// kind="unavailable" 是打不开 / 没输入框 / 没开始生成。
// 退出码与 qwen-draft.mjs 同构：0 = 已取回；7 = 没取到 / 未登录 / 验证码（不许当草稿用）；2 = 用法错。

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BlockError,
  EXIT_BLOCK,
  KIND_GENERATION_TIMEOUT,
  KIND_HUMAN_VERIFICATION,
  KIND_LOGIN_REQUIRED,
  assertLoggedIn,
  humanVerificationStopsForHuman,
  defaultBrowser,
  die,
  evalJson,
  failurePayload,
  looksLikeLogin,
  readSessionFile as readDraftSessionFile,
  sleep,
  writeSessionFile,
} from './draft-common.mjs';

const DEFAULT_URL = 'https://www.doubao.com/chat/';
const DEFAULT_WORKSPACE = join(homedir(), '.hamuna', 'projects', 'sino');
const LOGIN_HINT = `豆包未登录：请先在内置 webview 打开 ${DEFAULT_URL} 登录，登录后重跑本脚本`;
const CAPTCHA_HINT = '豆包页面出现真人验证：请在 App 内置 webview 里手动完成验证后重跑本脚本；脚本不代解验证码';

export function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    briefFile: null,
    out: null,
    workspace: DEFAULT_WORKSPACE,
    url: DEFAULT_URL,
    sessionFile: null,
    resume: false,
    inputSelector: null,
    replySelector: null,
    inputWaitSec: 20,
    timeoutSec: 180,
    genTimeoutSec: 900,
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
    } else if (t === '--session') {
      opts.sessionFile = take(i + 1, t);
      i += 1;
    } else if (t === '--resume') {
      opts.resume = true;
    } else if (t === '--input-selector') {
      opts.inputSelector = take(i + 1, t);
      i += 1;
    } else if (t === '--reply-selector') {
      opts.replySelector = take(i + 1, t);
      i += 1;
    } else if (t === '--input-wait') {
      opts.inputWaitSec = Number(take(i + 1, t));
      i += 1;
    } else if (t === '--timeout') {
      opts.timeoutSec = Number(take(i + 1, t));
      i += 1;
    } else if (t === '--gen-timeout') {
      opts.genTimeoutSec = Number(take(i + 1, t));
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
  if (!opts.briefFile) die('缺 --brief-file <发给豆包的 brief 文件>');
  if (!opts.out) die('缺 --out <取回的草稿写到哪>');
  if (!Number.isFinite(opts.inputWaitSec) || opts.inputWaitSec < 0) die('--input-wait 必须是非负数（秒）');
  if (!Number.isFinite(opts.timeoutSec) || opts.timeoutSec <= 0) die('--timeout 必须是正数（秒）');
  if (!Number.isFinite(opts.genTimeoutSec) || opts.genTimeoutSec <= 0) die('--gen-timeout 必须是正数（秒）');
  if (!Number.isFinite(opts.pollMs) || opts.pollMs <= 0) die('--poll 必须是正数（毫秒）');
  if (!Number.isInteger(opts.stableSamples) || opts.stableSamples < 1) die('--stable 必须是正整数');
  if (!Number.isFinite(opts.minChars) || opts.minChars < 1) die('--min-chars 必须是正数');
  if (resolve(opts.briefFile) === resolve(opts.out)) die('--out 不能和 --brief-file 是同一个文件');
  if (opts.resume && !opts.sessionFile) die('--resume 需要配合 --session <session 状态文件>');
  if (opts.sessionFile && resolve(opts.sessionFile) === resolve(opts.out)) die('--session 不能和 --out 是同一个文件');
  return opts;
}

/** 登录态探测：URL 跳登录页，或页面上有明显「登录」按钮（登录后登录按钮消失）。 */
export function loginProbeExpr() {
  return `(() => {
  // sino-doubao-login
  const visible = (el) => el && el.offsetParent !== null;
  const loginBtn = [...document.querySelectorAll('button, a, [role="button"]')]
    .filter(visible)
    .some((el) => /^\\s*(登录|立即登录|去登录|登录\\/注册)\\s*$/.test((el.innerText || '').trim()));
  const url = location.href;
  return { url, login: loginBtn || /\\/login\\b|passport|signin/i.test(url) };
})()`;
}

/** 真人验证探测：只认验证码节点 / iframe，不扫 body 全文（防正文含「验证码」误报）。 */
export function captchaProbeExpr() {
  return `(() => {
  // sino-doubao-captcha
  const visible = (el) => el && el.offsetParent !== null;
  const el = document.querySelector('#captcha, [id*="captcha" i], [class*="captcha" i], iframe[src*="captcha" i]');
  return { captcha: Boolean(el && visible(el)) };
})()`;
}

/** 找可见输入框（ProseMirror contenteditable，旧版普通模式是 textarea 也兼容），打标记后返回选择器。 */
export function inputProbeExpr() {
  return `(() => {
  // sino-doubao-input
  const visible = (el) => el && el.offsetParent !== null;
  const areas = [...document.querySelectorAll('textarea')].filter(visible);
  const editors = [...document.querySelectorAll('.ProseMirror[contenteditable="true"]')].filter(visible);
  const el = areas.length ? areas[areas.length - 1] : (editors.length ? editors[editors.length - 1] : null);
  if (!el) return '';
  el.setAttribute('data-sino-doubao-input', '1');
  return '[data-sino-doubao-input="1"]';
})()`;
}

/** 当前「帮我写作」技能是否已打开：输入框左侧有激活技能标签（skill_input_exit_button）。
 *  豆包现在两种模式输入框都是 ProseMirror，不能靠 textarea / ProseMirror 区分（真机实测）。 */
export function writeModeProbeExpr() {
  return `(() => {
  // sino-doubao-write-mode
  const visible = (el) => el && el.offsetParent !== null;
  const exit = document.querySelector('[data-testid="skill_input_exit_button"]');
  const active = Boolean(exit && visible(exit) && /帮我写作/.test((exit.innerText || exit.textContent || '').trim()));
  return { writeMode: active };
})()`;
}

/** 点技能栏上可见的「帮我写作」按钮打开写作技能（不新开会话）。
 *  技能栏溢出隐藏项也含「帮我写作」文字但带 opacity-0，必须跳过。 */
export function writeEntryExpr() {
  return `(() => {
  // sino-doubao-write-entry
  const visible = (el) => el && el.offsetParent !== null && !/(^|\\s)opacity-0(\\s|$)/.test(String(el.className || ''));
  const node = [...document.querySelectorAll('button, [role="button"]')].filter(visible)
    .find((el) => /^\\s*帮我写作\\s*$/.test((el.innerText || el.textContent || '').trim()));
  if (!node) return { clicked: false };
  node.click();
  return { clicked: true };
})()`;
}

/** 输入框上的模型标签（默认「快速」，纯记录用；豆包没有可选模型）。 */
export function modelProbeExpr() {
  return `(() => {
  // sino-doubao-model
  const el = document.querySelector('[data-testid="chat_input_action_model"]');
  if (!el) return '';
  return ((el.innerText || el.textContent || '').trim().split('\\n')[0] || '').slice(0, 40);
})()`;
}

/**
 * 页面状态：URL + 是否生成中 + 助手回复条数 + 最后一条助手回复正文。
 * 豆包 DOM 在隐藏 webview 下正常渲染：回复取 `receive_message` 里最后一个 `message_content`
 * 的 innerText（纯正文，不含尾部免责声明 / 推荐追问——那些在 message_content 外）。
 * 传了 --reply-selector 才走显式 DOM 选择器（页面改版时的逃生口）。
 */
export function stateExpr(replySelector) {
  const sel = replySelector ? JSON.stringify(replySelector) : 'null';
  return `(() => {
  // sino-doubao-state
  const explicit = ${sel};
  const visible = (el) => el && el.offsetParent !== null;
  const breakBtn = document.querySelector('[data-testid="chat_input_local_break_button"]');
  const sendBtn = document.querySelector('[data-testid="chat_input_send_button"]');
  const generating = Boolean((breakBtn && visible(breakBtn)) || (sendBtn && sendBtn.disabled === true));
  if (explicit) {
    const els = [...document.querySelectorAll(explicit)].filter(visible);
    return { url: location.href, generating, count: els.length, text: els.length ? (els[els.length - 1].innerText || '') : '' };
  }
  const contents = [...document.querySelectorAll('[data-testid="receive_message"] [data-testid="message_content"]')];
  const last = contents.length ? contents[contents.length - 1] : null;
  return { url: location.href, generating, count: contents.length, text: last ? (last.innerText || '') : '' };
})()`;
}

/** 点「新对话 / 新建对话」按钮（首页若仍停在旧对话时用）。 */
export function newChatExpr() {
  return `(() => {
  // sino-doubao-new-chat
  const visible = (el) => el && el.offsetParent !== null;
  const btn = [...document.querySelectorAll('[data-testid="create_conversation_button"]')].filter(visible)[0]
    || [...document.querySelectorAll('a, button, [role="button"]')].filter(visible)
      .find((el) => /新对话|新建对话|New chat/i.test((el.innerText || el.textContent || '').trim()));
  if (!btn) return 'none';
  btn.click();
  return 'clicked';
})()`;
}

/** 豆包对话地址：https://www.doubao.com/chat/<id>（新建瞬间的 /chat/local_<临时 id> 也算）。 */
export function isConversationUrl(url) {
  try {
    const u = new URL(url);
    if (!/(^|\.)doubao\.com$/i.test(u.hostname)) return false;
    return /^\/chat\/[^/?#]+\/?$/.test(u.pathname);
  } catch {
    return false;
  }
}

/** 正式对话地址（排除新建瞬间的 /chat/local_<临时 id>）。 */
export function isSettledConversationUrl(url) {
  return isConversationUrl(url) && !/\/chat\/local_/.test(url);
}

function readSessionFile(path) {
  return readDraftSessionFile(path, { label: '豆包', isConversationUrl });
}

function probeLogin(browser) {
  const value = evalJson(browser, loginProbeExpr());
  return { url: typeof value?.url === 'string' ? value.url : '', login: value?.login === true };
}

function probeState(browser, opts) {
  const value = evalJson(browser, stateExpr(opts.replySelector));
  return {
    url: typeof value?.url === 'string' ? value.url : '',
    generating: value?.generating === true,
    count: typeof value?.count === 'number' ? value.count : 0,
    text: typeof value?.text === 'string' ? value.text.trim() : '',
  };
}

function assertNoCaptcha(browser, stage) {
  const value = evalJson(browser, captchaProbeExpr());
  if (value?.captcha === true) {
    // 交互会话：真人验证停下等人（human-verification，不许回退直写）；
    // 只有 sino-auto-run 定时任务才当「不可访问」去回退原链路。
    const kind = humanVerificationStopsForHuman() ? KIND_HUMAN_VERIFICATION : KIND_UNAVAILABLE;
    throw new BlockError(`${CAPTCHA_HINT}（${stage}）`, kind);
  }
}

function probeModel(browser) {
  const raw = browser(['eval', '--expr', modelProbeExpr()]).trim();
  return raw || '豆包';
}

async function ensureWriteMode(browser, opts) {
  const isWriteMode = () => evalJson(browser, writeModeProbeExpr())?.writeMode === true;
  if (isWriteMode()) return;
  const entry = evalJson(browser, writeEntryExpr());
  if (entry?.clicked !== true) {
    throw new Error('没找到豆包「帮我写作」入口（可能未登录 / 页面改版）：用 `hamuna browser snapshot` 看现场');
  }
  const deadline = Date.now() + opts.inputWaitSec * 1000;
  while (Date.now() < deadline) {
    await sleep(500);
    if (isWriteMode()) return;
  }
  throw new Error(
    `点了豆包「帮我写作」但技能没打开（${opts.inputWaitSec}s 内没出现「帮我写作」激活标签）：用 \`hamuna browser snapshot\` 看现场`,
  );
}

/**
 * 跑完整流程。browser(args) 是 `hamuna browser <args>` 的注入封装（测试可替换）。
 * 成功返回 { out, chars, url, model, session, resumed, turns }；失败抛 Error（CLI 捕获后退出 7）。
 */
export async function run(opts, browser = defaultBrowser(opts.workspace)) {
  let brief;
  try {
    brief = readFileSync(opts.briefFile, 'utf8');
  } catch (error) {
    throw new Error(`读不到 brief 文件 ${opts.briefFile}：${error.message}`);
  }
  if (!brief.trim()) throw new Error(`brief 文件是空的：${opts.briefFile}`);

  let priorSession = null;
  if (opts.resume) {
    try {
      priorSession = readSessionFile(opts.sessionFile);
    } catch (error) {
      throw new Error(`读不到豆包 session（--resume 需要先成功跑过新 session）：${error.message}`);
    }
  }

  // 新工作默认新建豆包对话：打开首页（/chat/ 空状态，发送即新开对话，不沿用旧对话）；--resume 回原对话续上下文。
  browser(['open', priorSession ? priorSession.url : opts.url]);

  // 未登录直接提示（不等待、不自带登录）；登录后重跑
  const opened = await assertLoggedIn(() => probeLogin(browser), LOGIN_HINT, '打开后');
  if (priorSession) {
    if (!isConversationUrl(opened.url)) {
      throw new Error(
        `豆包 session 已失效（${priorSession.url} 打开后停在 ${opened.url || '未知页面'}）：确认登录后重试，或去掉 --resume 开新 session`,
      );
    }
  } else if (isConversationUrl(opened.url)) {
    // 首页还停在旧对话 —— 点新对话，确认回到新对话页再发 brief（每次新工作不能写进旧对话）。
    browser(['eval', '--expr', newChatExpr()]);
    await sleep(800);
    const afterNew = await assertLoggedIn(() => probeLogin(browser), LOGIN_HINT, '新建对话后');
    if (isConversationUrl(afterNew.url)) {
      throw new Error(`豆包没能新开对话（仍停在 ${afterNew.url}）：手工新建对话后重跑，或先关掉浏览器会话`);
    }
  }

  // 打开豆包「帮我写作」技能开关再写（关着就点技能栏按钮，确认出现激活标签才继续）
  await ensureWriteMode(browser, opts);

  // 等输入框出现（React 首屏）
  let inputSel = opts.inputSelector;
  if (!inputSel) {
    const inputDeadline = Date.now() + opts.inputWaitSec * 1000;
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
    const state = probeLogin(browser);
    if (looksLikeLogin(state.url)) {
      throw new BlockError(`${LOGIN_HINT}（${state.url}）`, KIND_LOGIN_REQUIRED);
    }
    throw new Error('没找到豆包输入框（可能未登录 / 页面改版）：用 `hamuna browser snapshot` 看现场，传 --input-selector');
  }

  const modelLabel = probeModel(browser);
  assertNoCaptcha(browser, '填写 brief 前');

  // 豆包 textarea 是 React 受控组件：paste 打不进去（0 → 0 chars），必须用 fill --value-file
  browser(['fill', '--selector', inputSel, '--value-file', resolve(opts.briefFile)]);

  const before = probeState(browser, opts);
  if (looksLikeLogin(before.url)) {
    throw new BlockError(`${LOGIN_HINT}（${before.url}）`, KIND_LOGIN_REQUIRED);
  }
  const baseline = before.text;

  browser(['press', '--selector', inputSel, '--key', 'Enter']);

  let deadline = Date.now() + opts.timeoutSec * 1000;
  let genDeadlineSet = false;
  // 豆包 DOM 实时更新：等「出现新回复（条数变多或正文变了）→ 不再生成中 → 连续 stable 次采样一致」
  let sawActivity = false;
  let last = '';
  let stable = 0;
  let settled = null;
  while (Date.now() < deadline) {
    await sleep(opts.pollMs);
    const st = probeState(browser, opts);
    if (looksLikeLogin(st.url)) {
      throw new BlockError(`${LOGIN_HINT}（采样时跳到 ${st.url}）`, KIND_LOGIN_REQUIRED);
    }
    if (st.generating) {
      sawActivity = true;
      if (!genDeadlineSet) {
        genDeadlineSet = true;
        deadline = Date.now() + opts.genTimeoutSec * 1000;
      }
      last = '';
      stable = 0;
      continue;
    }
    const hasNew = st.count > before.count || st.text !== before.text;
    if (!hasNew) continue;
    if (st.text.length < opts.minChars) continue;
    if (baseline && st.text === baseline) continue;
    sawActivity = true;
    if (st.text === last) {
      stable += 1;
    } else {
      last = st.text;
      stable = 0;
    }
    if (stable >= opts.stableSamples) {
      settled = { url: st.url, text: st.text };
      break;
    }
  }
  if (!settled) {
    throw sawActivity
      ? new BlockError(
          `等豆包回复稳定超时（豆包已开始思考 / 生成，等到 --gen-timeout ${opts.genTimeoutSec}s 上限还没出完）：这不是豆包不可访问；用更大的 --gen-timeout 重跑，或用 --reply-selector 校准回复节点`,
          KIND_GENERATION_TIMEOUT,
        )
      : new Error(`等豆包开始生成超时（${opts.timeoutSec}s）：没检测到新回复（可能 Enter 未发送 / 未登录 / 回复选择器不对）`);
  }

  // 豆包新建对话先跳 /chat/local_<临时 id> 再换正式 /chat/<id>：等地址落定再写 session 供 --resume 续用。
  let url = settled.url;
  if (opts.sessionFile && !isSettledConversationUrl(url)) {
    const urlDeadline = Math.min(deadline, Date.now() + 10_000);
    while (Date.now() < urlDeadline && !isSettledConversationUrl(url)) {
      await sleep(Math.min(opts.pollMs, 500));
      url = probeState(browser, opts).url;
    }
  }
  if (opts.sessionFile && !isConversationUrl(url)) {
    throw new Error(
      `豆包回复已取回，但页面地址不是会话地址（${url || '空'}）—— 无法保存 session 供修改续用；用 --reply-selector 校准回复节点`,
    );
  }

  mkdirSync(dirname(resolve(opts.out)), { recursive: true });
  writeFileSync(opts.out, `${settled.text}\n`, 'utf8');
  let turns = 1;
  if (opts.sessionFile) {
    turns = (priorSession?.turns || 0) + 1;
    writeSessionFile(opts.sessionFile, {
      version: 1,
      site: 'doubao',
      url,
      model: modelLabel,
      resumed: Boolean(priorSession),
      turns,
      updatedAt: new Date().toISOString(),
    });
  }
  return {
    out: opts.out,
    chars: [...settled.text].length,
    url,
    model: modelLabel,
    session: opts.sessionFile || null,
    resumed: Boolean(priorSession),
    turns,
  };
}

export async function main() {
  const opts = parseArgs(process.argv);
  try {
    const summary = await run(opts);
    console.log(JSON.stringify({ ok: true, ...summary }, null, 2));
  } catch (error) {
    console.log(JSON.stringify(failurePayload(error), null, 2));
    process.exit(EXIT_BLOCK);
  }
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntry) {
  await main();
}
