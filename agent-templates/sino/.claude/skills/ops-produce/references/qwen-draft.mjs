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
// 模型：默认选 `Qwen4`，页面里没有就兜底 `Qwen3.8`（`--model` 可改）—— 打开页面后自动找模型
// 选择器点它；两个都没选中就退出 7，不默默用别家模型出稿（页面改版用 `--model-selector` 校准）。
// 未登录：打开后若停在登录页 / 页面有登录按钮，退出 7 并提示「请先在内置 webview 登录千问」，
// kind=login-required（不是 unavailable）—— 主 Agent 必须停下等用户登录，**不许 fallback 豆包 /
// 直写**（脚本不等待、不自带登录）。
//
// 依赖 App 内置 webview 的 `hamuna browser`（需要 App 运行时注入的 HAMUNA_PORT）与用户在
// webview 里已登录的千问账号。千问是否还在思考 / 生成看网页自己的状态（会话状态机 + 最后一条
// 助手消息的 done / thinking / 报错标记），不靠超时猜：网页仍在思考就一直等（--gen-timeout 兜底），
// 到上限仍是 generation-timeout（kind 字段），**不算不可访问，不许 fallback 豆包**；
// kind=login-required（未登录 / 登录页 / 登录按钮）**不许 fallback**，停下等用户登录；
// 真人验证（滑块）是 kind=human-verification：交互会话停下等人拖滑块（不 fallback，G190），
// 只有定时任务自动运营（HAMUNA_SINO_AUTO_RUN=1）才换豆包；kind=unavailable（打不开 / 没输入框 /
// 没开始生成 / 页面报错）才可 fallback。
//
// 会话（G175）：千问网页版是对话——同一份稿子的初稿和后续修改必须留在同一个千问 session 里。
//   --session <文件> 默认**新建**一个千问对话（先打开首页，不沿用旧对话），成功后把对话地址写进
//   session 文件；`--resume` 则打开 session 文件里记录的对话地址，把 brief 当作修改意见补发进去，
//   延续上下文等新回复。**每次新的选题 / 剧本 / 文案工作用一个新 session 文件、不带 --resume**；
//   只有用户对同一份稿子提修改意见时才带同一个 session 文件 + --resume。
//
// 用法（剧本用 -script，逐字口播稿用 -oral）：
//   node .claude/skills/ops-produce/references/qwen-draft.mjs \
//     --brief-file ops/assets/<assetId>.qwen-brief-script.md \
//     --out ops/assets/<assetId>.draft-qwen-script.md \
//     --session ops/assets/<assetId>.qwen-session-script.json \
//     --workspace ~/.hamuna/projects/sino
//   修改意见（同一份稿子回原千问对话补发）：
//   node ... --brief-file ops/assets/<assetId>.qwen-revise-script.md \
//     --out ops/assets/<assetId>.draft-qwen-script.md --session <同一 session 文件> --resume
//
// 可选：--url（默认 https://chat.qwen.ai/）--model（默认 Qwen4，选不到兜底 Qwen3.8）--model-selector
//      --session <session 状态文件> --resume（续用 --session 记录的原千问对话）
//      --input-selector --reply-selector --model-wait <秒，默认 15，等 SPA 把模型按钮渲染出来>
//      --timeout <秒，默认 180，打开 / 等开始生成阶段预算>
//      --gen-timeout <秒，默认 900，千问已开始思考 / 生成后的等待预算>
//      --poll <毫秒，默认 2000> --stable <连续相同次数，默认 3> --min-chars <默认 40>
// 页面改版导致自动探测选不到输入框 / 回复时，用 `hamuna browser snapshot` 看现场，把
// `--input-selector` / `--reply-selector` 传进来（脚本不猜死选择器，取不到就退出 7）。
//
// stdout 只有 JSON：成功 { ok:true, out, chars, url, model, session, resumed, turns }；
// 拦下 { ok:false, kind, problems:[…] } —— kind="generation-timeout" 表示千问已收到 brief 并在
// 思考 / 生成、只是等到 --gen-timeout 还没出完（不是不可访问，不许 fallback 豆包，重跑加大预算）；
// kind="login-required" 是未登录（登录页 / 登录按钮）：停下等用户在 App 内置 webview 登录千问，
// **不许 fallback**；kind="human-verification" 是真人验证：交互停下等人、只有自动运营定时任务换豆包；
// kind="unavailable" 才是真的不可访问（打不开 / 没输入框 / 没开始生成）。
// 退出码与 keyword-check.mjs / direction-check.mjs 同构：0 = 已取回；7 = 没取到 / 未登录 / 没选中模型（不许当草稿用）；2 = 用法错。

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
  assertLoggedIn as assertLoggedInCommon,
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

export { writeSessionFile };

const DEFAULT_URL = 'https://chat.qwen.ai/';
const DEFAULT_MODEL = 'Qwen4';
const FALLBACK_MODEL = 'Qwen3.8';
const DEFAULT_WORKSPACE = join(homedir(), '.hamuna', 'projects', 'sino');
const LOGIN_HINT = `千问未登录：请先在内置 webview 打开 ${DEFAULT_URL} 登录，登录后重跑本脚本`;
const CAPTCHA_HINT = `千问页面出现真人验证（#nocaptcha / 访问验证）：请在 App 内置 webview 里手动拖动滑块完成验证后重跑本脚本；脚本不代解验证码`;

export function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    briefFile: null,
    out: null,
    workspace: DEFAULT_WORKSPACE,
    url: DEFAULT_URL,
    model: DEFAULT_MODEL,
    sessionFile: null,
    resume: false,
    modelSelector: null,
    inputSelector: null,
    replySelector: null,
    modelWaitSec: 15,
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
    } else if (t === '--model') {
      opts.model = take(i + 1, t);
      i += 1;
    } else if (t === '--model-selector') {
      opts.modelSelector = take(i + 1, t);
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
    } else if (t === '--model-wait') {
      opts.modelWaitSec = Number(take(i + 1, t));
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
  if (!opts.briefFile) die('缺 --brief-file <发给千问的 brief 文件>');
  if (!opts.out) die('缺 --out <取回的草稿写到哪>');
  if (!Number.isFinite(opts.timeoutSec) || opts.timeoutSec <= 0) die('--timeout 必须是正数（秒）');
  if (!Number.isFinite(opts.genTimeoutSec) || opts.genTimeoutSec <= 0) die('--gen-timeout 必须是正数（秒）');
  if (!Number.isFinite(opts.modelWaitSec) || opts.modelWaitSec < 0) die('--model-wait 必须是非负数（秒）');
  if (!Number.isFinite(opts.pollMs) || opts.pollMs <= 0) die('--poll 必须是正数（毫秒）');
  if (!Number.isInteger(opts.stableSamples) || opts.stableSamples < 1) die('--stable 必须是正整数');
  if (!Number.isFinite(opts.minChars) || opts.minChars < 1) die('--min-chars 必须是正数');
  if (!opts.model.trim()) die('--model 不能为空');
  if (resolve(opts.briefFile) === resolve(opts.out)) die('--out 不能和 --brief-file 是同一个文件');
  if (opts.resume && !opts.sessionFile) die('--resume 需要配合 --session <session 状态文件>');
  if (opts.sessionFile && resolve(opts.sessionFile) === resolve(opts.out)) die('--session 不能和 --out 是同一个文件');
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
 * 在页面里选模型：菜单已打开就直接点目标选项；触发按钮当前模型已是目标就不动；
 * 否则点开模型选择器，下一次轮询再点选项（菜单是异步渲染的，同 tick 点不到）。
 * 字符串里带 `sino-qwen-model` 作为探针标记（单测的 fake hamuna 靠它辨别）。
 */
export function modelSelectExpr(model) {
  return `(() => {
  // sino-qwen-model
  const want = ${JSON.stringify(model)};
  const pat = want.trim().split('').map((ch) => ch.replace(/[.*+?^$()|[\\]\\\\{}]/g, '\\\\$&')).join('\\\\s*');
  const re = new RegExp(pat, 'i');
  const visible = (el) => el && el.offsetParent !== null;
  const textOf = (el) => (((el.getAttribute && el.getAttribute('aria-label')) || '') + ' ' + (el.innerText || el.textContent || '')).trim();
  const labelOf = (el) => ((el.innerText || el.textContent || '').trim().split('\\n')[0] || '').slice(0, 40);
  const options = () => [...document.querySelectorAll('[role="option"]')].filter(visible);
  const trigger = [...document.querySelectorAll('[aria-haspopup="listbox"], .wms-trigger, button, [role="button"]')]
    .filter(visible)
    .find((el) => el.matches('[aria-haspopup="listbox"], .wms-trigger')
      || (/select\\s*model|选择模型|模型/i.test((el.getAttribute('aria-label') || '') + ' ' + (el.innerText || '')) && /qwen/i.test(textOf(el))));
  if (trigger && re.test(labelOf(trigger))) return { status: 'already', label: labelOf(trigger) };
  let opts = options();
  if (!opts.length) {
    if (!trigger) return { status: 'no-trigger' };
    trigger.click();
    opts = options();
  }
  const option = opts.find((el) => re.test(textOf(el)));
  if (option) { option.click(); return { status: 'selected', label: labelOf(option) }; }
  return { status: 'no-option' };
})()`;
}

/** 藏掉盖在输入框上的两层遮罩：开启页 #splash-screen 和会话页 loading 骨架 .chat-detail-skeleton。
 * 隐藏 webview 里 rAF 被挂起，两层都不会自己撤，会挡住输入框让 paste 报「covered by another element」。 */
export function dismissSplashExpr() {
  return `(() => {
  // sino-qwen-dismiss-splash
  const ids = ['#splash-screen', '.chat-detail-skeleton'];
  let n = 0;
  for (const sel of ids) {
    for (const el of document.querySelectorAll(sel)) {
      if (el.style.display !== 'none') { el.style.display = 'none'; n++; }
    }
  }
  return n ? 'hidden' : 'absent';
})()`;
}

/** 页面上有没有模型选择器（首页有；已有对话的会话页没有，模型随会话沿用）。 */
export function modelSelectorPresentExpr() {
  return `(() => {
  // sino-qwen-model-present
  const visible = (el) => el && el.offsetParent !== null;
  return [...document.querySelectorAll('[aria-haspopup="listbox"], .wms-trigger')].some(visible);
})()`;
}

/** 找一个可见输入框（textarea / contenteditable），给它打标记，返回它的 CSS 选择器。 */
export function captchaProbeExpr() {
  return `(() => {
  // sino-qwen-captcha
  const el = document.querySelector('#nocaptcha');
  const visible = el && el.offsetParent !== null;
  const text = document.body ? (document.body.innerText || '') : '';
  return { captcha: Boolean(visible) || /访问验证|拖动滑块完成拼图/.test(text) };
})()`;
}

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
 * 取页面 URL + 最后一条助手回复的文本。
 * 默认从会话状态 store 读（`stateManager.localState.history`）——隐藏采集器 webview 里
 * rAF 被挂起、Vue 渲染不出来，DOM 文本不可靠，store 是数据源且与是否可见无关。
 * 传了 --reply-selector 才走 DOM 选择器（页面改版时的逃生口）。
 */
export function replyProbeExpr(replySelector) {
  const sel = replySelector ? JSON.stringify(replySelector) : 'null';
  return `(() => {
  const explicit = ${sel};
  if (explicit) {
    const visible = (el) => el && el.offsetParent !== null;
    const els = [...document.querySelectorAll(explicit)].filter(visible);
    const text = els.length ? (els[els.length - 1].innerText || '') : '';
    return { url: location.href, text, source: 'dom' };
  }
  const ctl = window.__sinoQwenCtl && window.__sinoQwenCtl.controller;
  const sess = ctl && ctl.pool ? ctl.pool.currentSession : null;
  const st = (sess && sess.stateManager && sess.stateManager.localState) || {};
  const hist = st.history || {};
  const msgs = hist.messages || {};
  const answerText = (m) => {
    if (!m) return '';
    const fromList = (m.content_list || [])
      .filter((part) => part && part.phase === 'answer' && typeof part.content === 'string')
      .map((part) => part.content)
      .join('');
    if (fromList.trim()) return fromList;
    return typeof m.content === 'string' ? m.content : '';
  };
  let last = null;
  if (hist.currentId && msgs[hist.currentId]) last = msgs[hist.currentId];
  if (!last || last.role !== 'assistant') {
    let best = null;
    for (const m of Object.values(msgs)) {
      if (!m || m.role !== 'assistant') continue;
      if (!best || (m.timestamp || 0) >= (best.timestamp || 0)) best = m;
    }
    last = best;
  }
  if (last) {
    return { url: location.href, text: answerText(last), source: 'store', done: last.done === true };
  }
  // store 不可用时的兜底：DOM 选择器
  const visible = (el) => el && el.offsetParent !== null;
  const els = [...document.querySelectorAll('.qwen-chat-message-assistant,[data-message-role="assistant"],[data-role="assistant"]')].filter(visible);
  const text = els.length ? (els[els.length - 1].innerText || '') : '';
  return { url: location.href, text, source: 'dom' };
})()`;
}

/** 聊天页的对话地址（`/c/<id>` 等非根路径）—— 只有在这种页面上 `--resume` 才能续上下文。 */
export function isConversationUrl(url) {
  try {
    const u = new URL(url);
    if (u.pathname === '' || u.pathname === '/') return false;
    return !/\/login\b|passport|signin/i.test(u.pathname);
  } catch {
    return false;
  }
}

/** 点「新建对话 / New chat」（或回首页的链接）。首页打开后若还停在旧对话，用它开新 session。 */
export function newChatExpr() {
  return `(() => {
  // sino-qwen-new-chat
  const visible = (el) => el && el.offsetParent !== null;
  const textOf = (el) => ((el.innerText || el.textContent || '') + '').trim();
  const btn = [...document.querySelectorAll('a, button, [role="button"]')]
    .filter(visible)
    .find((el) => /新建|新对话|新聊天|开启新对话|New chat/i.test(textOf(el)) || (el.tagName === 'A' && el.getAttribute('href') === '/'));
  if (!btn) return 'none';
  btn.click();
  return 'clicked';
})()`;
}

/**
 * 千问页面是隐藏采集器 webview：rAF 被挂起，首页初始化里的双 rAF 永远不触发，
 * 首页不会自己建会话（pool.currentSession 为空时发送回调首行就静默 return）。
 * 所以要通过动态 import main.js 拿到 chat controller，在首页显式 createChat()。
 * 这三段 eval 用 window.__sinoQwenCtl 在两个 eval 调用之间共享 controller 引用。
 */
export function controllerStartExpr() {
  return `(() => {
  // sino-qwen-ctl-start
  const prev = window.__sinoQwenCtl;
  if (prev && prev.status === 'ready') return 'ready';
  if (prev && prev.status === 'loading') return 'pending';
  const src = [...document.querySelectorAll('script')].map((s) => s.src).find((s) => /\\/main\\.js(\\?|$)/.test(s || ''))
    || (performance.getEntriesByType('resource').map((e) => e.name).find((n) => /qwen-chat-fe.*\\/main\\.js/.test(n)) || '');
  if (!src) { window.__sinoQwenCtl = { status: 'no-script' }; return 'no-script'; }
  window.__sinoQwenCtl = { status: 'loading' };
  import(src).then((m) => {
    const c = Object.values(m).find((v) => v && typeof v === 'object' && v.pool && typeof v.captureSendIntent === 'function');
    window.__sinoQwenCtl = c ? { status: 'ready', controller: c } : { status: 'no-controller' };
  }).catch((e) => { window.__sinoQwenCtl = { status: 'import-error', message: String(e).slice(0, 120) }; });
  return 'started';
})()`;
}

export function controllerReadExpr() {
  return `(() => {
  // sino-qwen-ctl-read
  const c = window.__sinoQwenCtl;
  if (!c) return { status: 'none' };
  if (c.status === 'ready') return { status: 'ready' };
  return { status: c.status || 'unknown', message: c.message || '' };
})()`;
}

/**
 * 确保 pool 里有「对的」会话：
 * - chatId 传入（--resume 会话页）：pool 里的会话必须就是这个对话，否则手动 loadChat
 *   （隐藏 webview 下路由可能没跑 loadChat，页面 DOM 也是空的）；
 * - chatId 为空（新工作首页）：pool 当前会话得是没发过消息的空会话，已有对话就 createChat 新建。
 */
export function ensureSessionExpr(allowCreate, chatId) {
  return `(() => {
  // sino-qwen-ensure
  const c = window.__sinoQwenCtl && window.__sinoQwenCtl.controller;
  if (!c || !c.pool) return { ok: false, status: 'no-controller' };
  const wantChatId = ${JSON.stringify(chatId || '')};
  const countMsgs = (s) => {
    const st = s && s.stateManager && s.stateManager.localState;
    return Object.keys((st && st.history && st.history.messages) || {}).length;
  };
  const cur = c.pool.currentSession;
  if (wantChatId) {
    if (cur && cur.chatId === wantChatId && countMsgs(cur) > 0) {
      return { ok: true, status: 'existing', sessionId: cur.id || '', chatId: cur.chatId || '', msgs: countMsgs(cur) };
    }
    if (!window.__sinoQwenLoadChatTried) {
      window.__sinoQwenLoadChatTried = true;
      if (typeof c.loadChat === 'function') {
        try {
          const p = c.loadChat(wantChatId);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) {}
      }
    }
    const now = c.pool.currentSession;
    return { ok: false, status: 'loading-chat', chatId: (now && now.chatId) || '', msgs: countMsgs(now) };
  }
  const newWork = ${allowCreate ? 'true' : 'false'};
  if (cur && (!newWork || !cur.chatId)) return { ok: true, status: 'existing', sessionId: cur.id || '', chatId: cur.chatId || '' };
  if (newWork && typeof c.createChat === 'function') c.createChat();
  const now = c.pool.currentSession;
  if (now && (!newWork || !now.chatId)) return { ok: true, status: 'created', sessionId: now.id || '', chatId: now.chatId || '' };
  return { ok: false, status: newWork ? 'create-failed' : 'no-session' };
})()`;
}

/** 从会话 URL 里取 chatId（/c/<id>）。 */
export function chatIdFromUrl(url) {
  const m = /\/c\/([^/?#]+)/.exec(url || '');
  return m ? m[1] : '';
}

/**
 * 发送/生成状态探针：会话状态机（idle/sending/streaming/ready/finished…）+ 提交代数 +
 * 最后一条助手消息的页面状态（done / 是否有 answer 或 thinking 段 / 正在思考 / 报错）——
 * 判断「千问还在思考」还是「千问真出错了」看网页自己的状态，不靠超时猜。
 */
export function sendStateExpr() {
  return `(() => {
  // sino-qwen-state
  const c = window.__sinoQwenCtl && window.__sinoQwenCtl.controller;
  const s = c && c.pool ? c.pool.currentSession : null;
  if (!s) return { available: false, url: location.href };
  const st = (s.stateManager && s.stateManager.localState) || {};
  const hist = st.history || {};
  const msgs = hist.messages || {};
  let last = null;
  if (hist.currentId && msgs[hist.currentId] && msgs[hist.currentId].role === 'assistant') last = msgs[hist.currentId];
  if (!last) {
    for (const m of Object.values(msgs)) {
      if (!m || m.role !== 'assistant') continue;
      if (!last || (m.timestamp || 0) >= (last.timestamp || 0)) last = m;
    }
  }
  let lastAssistant = null;
  if (last) {
    const parts = Array.isArray(last.content_list) ? last.content_list : [];
    const statusOf = (p) => String((p && p.status) || '').toLowerCase();
    const phaseOf = (p) => String((p && p.phase) || '').toLowerCase();
    const hasAnswer = parts.some((p) => p && phaseOf(p) === 'answer' && typeof p.content === 'string' && p.content.trim().length > 0)
      || (typeof last.content === 'string' && last.content.trim().length > 0);
    const thinkParts = parts.filter((p) => p && /think/.test(phaseOf(p)));
    const hasThinking = thinkParts.some((p) => String((p && p.content) || '').trim().length > 0) || thinkParts.length > 0;
    const thinkingActive = thinkParts.some((p) => !['finished', 'completed', 'done'].includes(statusOf(p)));
    const error = last.is_error === true || ['error', 'failed'].includes(String(last.status || '').toLowerCase())
      || Boolean(last.error) || Boolean(last.error_message)
      || parts.some((p) => p && /error|failed/.test(phaseOf(p)));
    lastAssistant = { done: last.done === true, hasAnswer, hasThinking, thinkingActive, error };
  }
  return {
    available: true,
    url: location.href,
    sessionState: s.sessionState || s._sessionState || '',
    chatId: s.chatId || '',
    generation: typeof s._submitGeneration === 'number' ? s._submitGeneration : null,
    lastAssistant,
  };
})()`;
}

const ACTIVE_PAGE_STATES = /^(sending|streaming|stopping|recovering|loading)$/i;
const TERMINAL_PAGE_STATES = /^(ready|finished|waiting_user|error)$/i;

/**
 * 把 sendStateExpr() 的原始探针结果归纳成页面状态（纯函数，单测直接覆盖）：
 * - 'error'    千问页面明确报错（sessionState=error 或最后一条助手消息带错误标记）
 * - 'working'  千问正在思考 / 生成（状态机活跃，或助手消息 thinking 段未完 / done=false）
 * - 'finished' 本轮生成已经结束（状态机回到终态，或助手消息 done=true）
 * - 'idle'     没有进行中的任务（刚发出去还没动静 / 页面不可用）
 */
export function classifyPageState(st) {
  if (!st || st.available === false) return 'idle';
  const state = String(st.sessionState || '').trim();
  const la = st.lastAssistant && typeof st.lastAssistant === 'object' ? st.lastAssistant : null;
  if (/^error$/i.test(state) || (la && la.error === true)) return 'error';
  if (ACTIVE_PAGE_STATES.test(state)) return 'working';
  if (la) {
    if (la.thinkingActive === true || la.done === false || (la.hasThinking === true && la.hasAnswer !== true)) {
      return 'working';
    }
    if (la.done === true) return 'finished';
  }
  if (TERMINAL_PAGE_STATES.test(state)) return 'finished';
  return 'idle';
}

export function readSessionFile(path) {
  return readDraftSessionFile(path, { label: '千问', isConversationUrl });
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
    done: value?.done === true,
  };
}

function assertNoCaptcha(browser, stage) {
  const value = evalJson(browser, captchaProbeExpr());
  if (value?.captcha === true) {
    // 交互会话：真人验证停下等人（human-verification，不许 fallback）；
    // 只有 sino-auto-run 定时任务才当「不可访问」去换豆包（unavailable）。
    const kind = humanVerificationStopsForHuman() ? KIND_HUMAN_VERIFICATION : KIND_UNAVAILABLE;
    throw new BlockError(`${CAPTCHA_HINT}（${stage}）`, kind);
  }
}

function assertLoggedIn(browser, stage) {
  return assertLoggedInCommon(() => probeLogin(browser), LOGIN_HINT, stage);
}

function trySelectModel(browser, model) {
  const res = evalJson(browser, modelSelectExpr(model));
  const status = typeof res?.status === 'string' ? res.status : '';
  if (status === 'already' || status === 'selected') {
    return { label: typeof res?.label === 'string' && res.label ? res.label : model };
  }
  return { status };
}

async function selectModel(browser, opts) {
  // 默认 Qwen4 选不到时兜底 Qwen3.8；显式 --model 不改默认就不兜底
  const candidates = opts.model === DEFAULT_MODEL ? [DEFAULT_MODEL, FALLBACK_MODEL] : [opts.model];
  let status = '';
  // 打开页面后 SPA 首屏还没把模型按钮渲染出来时会先返回 no-trigger：等到 --model-wait 再判失败。
  const deadline = Date.now() + opts.modelWaitSec * 1000;
  for (;;) {
    for (const candidate of candidates) {
      const picked = trySelectModel(browser, candidate);
      if (picked.label) return picked.label;
      status = picked.status || status;
    }
    if (Date.now() >= deadline) break;
    await sleep(Math.min(opts.pollMs, 500));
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
  const wanted = candidates.length > 1 ? `${candidates.join(' / ')}` : opts.model;
  throw new Error(
    `没选中模型「${wanted}」（状态 ${status || 'unknown'}）：用 \`hamuna browser snapshot\` 看现场，传 --model-selector 校准模型选项的选择器`,
  );
}

async function ensureController(browser) {
  const deadline = Date.now() + 15_000;
  let last = '';
  for (;;) {
    const raw = browser(['eval', '--expr', controllerStartExpr()]);
    if (raw === 'ready') return;
    last = raw;
    const probe = evalJson(browser, controllerReadExpr());
    if (probe?.status === 'ready') return;
    if (probe?.status === 'no-controller' || probe?.status === 'import-error') {
      throw new Error(
        `千问页面运行时不完整（${probe.status}${probe.message ? `：${probe.message}` : ''}）：页面可能改版，用 \`hamuna browser snapshot\` 看现场`,
      );
    }
    if (Date.now() >= deadline) {
      throw new Error(`没找到千问页面运行时（${probe?.status || last || 'unknown'}）：页面可能还在加载或改版，稍后重跑`);
    }
    await sleep(300);
  }
}

async function ensureSession(browser, { allowCreate, chatId }) {
  const deadline = Date.now() + 20_000;
  let last = null;
  for (;;) {
    last = evalJson(browser, ensureSessionExpr(allowCreate, chatId || ''));
    if (last?.ok === true) return last;
    if (last?.status === 'no-controller') break;
    if (Date.now() >= deadline) break;
    await sleep(500);
  }
  if (last?.status === 'no-controller') {
    throw new Error('千问页面没找到会话控制器（页面可能还在加载或改版）：稍后重跑');
  }
  if (allowCreate) {
    throw new Error(
      `千问首页没建成新会话（${last?.status || 'unknown'}）：页面可能改版，用 \`hamuna browser snapshot\` 看现场`,
    );
  }
  throw new Error(
    `千问会话页没加载出对话（${last?.status || 'unknown'}，chatId=${chatId || '空'}）：稍后重跑，或不用 --resume 开新 session`,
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

  let priorSession = null;
  if (opts.resume) {
    try {
      priorSession = readSessionFile(opts.sessionFile);
    } catch (error) {
      throw new Error(`读不到千问 session（--resume 需要先成功跑过新 session）：${error.message}`);
    }
  }

  // 新工作默认新建千问会话：打开首页而不是沿用浏览器里旧对话；--resume 回到原对话续上下文。
  browser(['open', priorSession ? priorSession.url : opts.url]);

  // 未登录直接提示（不等待、不自带登录）；登录后重跑
  const opened = await assertLoggedIn(browser, '打开后');
  if (priorSession) {
    if (!isConversationUrl(opened.url)) {
      throw new Error(
        `千问 session 已失效（${priorSession.url} 打开后停在 ${opened.url || '未知页面'}）：确认登录后重试，或去掉 --resume 开新 session`,
      );
    }
  } else if (isConversationUrl(opened.url)) {
    // 首页还停在旧对话 —— 点新建对话，确认是新会话再发 brief（每次新工作不能写进旧对话）。
    browser(['eval', '--expr', newChatExpr()]);
    await sleep(800);
    const afterNew = await assertLoggedIn(browser, '新建对话后');
    if (isConversationUrl(afterNew.url)) {
      throw new Error(`千问没能新开对话（仍停在 ${afterNew.url}）：手工新建对话后重跑，或先关掉浏览器会话`);
    }
  }

  // 隐藏采集器 webview 里 rAF 被挂起，首页初始化卡在双 rAF 上不会自己建会话；
  // 发送回调在 pool.currentSession 为空时会静默 return。所以显式拿 controller 并确保有会话。
  await ensureController(browser);
  await ensureSession(browser, {
    allowCreate: !priorSession,
    chatId: priorSession ? chatIdFromUrl(priorSession.url) : '',
  });

  // 默认 Qwen4，选不到兜底 Qwen3.8：都没选中就停，不默默用别家模型出稿。
  // --resume 的会话页没有模型选择器（模型是会话级的），页面可选才重选，否则沿用 session 记录的模型。
  assertNoCaptcha(browser, '选模型前');
  let modelLabel;
  if (priorSession) {
    const hasSelector = browser(['eval', '--expr', modelSelectorPresentExpr()]) === 'true';
    modelLabel = hasSelector ? await selectModel(browser, opts) : priorSession.model || opts.model;
  } else {
    modelLabel = await selectModel(browser, opts);
  }

  // 会话页的 splash / loading 骨架在隐藏 webview 里不会自己撤，先藏掉，否则输入框被盖住 paste 失败
  browser(['eval', '--expr', dismissSplashExpr()]);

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
      throw new BlockError(`${LOGIN_HINT}（${url}）`, KIND_LOGIN_REQUIRED);
    }
    throw new Error('没找到千问输入框（可能未登录 / 页面改版）：用 `hamuna browser snapshot` 看现场，传 --input-selector');
  }

  assertNoCaptcha(browser, '粘贴 brief 前');
  browser(['paste', '--selector', inputSel, '--value-file', resolve(opts.briefFile)]);

  const before = probeReply(browser, opts);
  if (looksLikeLogin(before.url)) {
    throw new BlockError(`${LOGIN_HINT}（${before.url}）`, KIND_LOGIN_REQUIRED);
  }
  const baseline = before.text;
  const preState = evalJson(browser, sendStateExpr());
  const beforeGeneration = typeof preState?.generation === 'number' ? preState.generation : null;

  browser(['press', '--selector', inputSel, '--key', 'Enter']);

  // 判定「千问在哪一步」以网页自己的状态为准（classifyPageState），时间只做兜底上限：
  // - --timeout 只约束「发送后还没开始生成」这段；一旦网页显示在思考 / 生成（working）就切到
  //   --gen-timeout（默认 900s），长推理（选题全量 brief 实测 ~8 分钟）不会按 180s 判死；
  // - 网页显示 error 才立即判失败（真报错，可 fallback 豆包）；
  // - 到上限时再读一次网页状态：仍在思考 / 生成 → kind=generation-timeout（不许 fallback 豆包），
  //   还没开始生成 → kind=unavailable（可 fallback）。
  let hardDeadline = Date.now() + opts.timeoutSec * 1000;
  let genDeadline = null;
  let sawActivity = false;
  let lastPageState = 'idle';
  let terminalState = null;
  let pageError = null;
  for (;;) {
    const now = Date.now();
    if (!sawActivity && now >= hardDeadline) break;
    if (genDeadline !== null && now >= genDeadline) break;
    await sleep(opts.pollMs);
    const st = evalJson(browser, sendStateExpr());
    if (!st || st.available === false) continue;
    if (looksLikeLogin(st.url)) {
      throw new BlockError(`${LOGIN_HINT}（采样时跳到 ${st.url}）`, KIND_LOGIN_REQUIRED);
    }
    const advanced = beforeGeneration !== null && typeof st.generation === 'number'
      && st.generation > beforeGeneration;
    const page = classifyPageState(st);
    lastPageState = page;
    if (advanced || page === 'working') {
      if (!sawActivity) {
        sawActivity = true;
        genDeadline = Date.now() + opts.genTimeoutSec * 1000;
      }
    }
    if (page === 'error' && (sawActivity || advanced)) {
      pageError = st;
      break;
    }
    if (sawActivity && page === 'finished') {
      terminalState = st;
      break;
    }
  }
  if (!terminalState) {
    // 到点不凭时间判死：再读一次网页状态，区分「还在思考 / 生成」和「真没开始 / 报错」。
    let finalState = null;
    try {
      finalState = evalJson(browser, sendStateExpr());
    } catch {
      // 读不到就按循环里最后一次观察到的页面状态判
    }
    const finalPage = finalState && finalState.available !== false ? classifyPageState(finalState) : lastPageState;
    if (pageError || finalPage === 'error') {
      const bad = pageError || finalState || {};
      throw new Error(`千问页面状态为 error（生成失败，sessionState=${String(bad.sessionState || 'error')}）：不是超时，是千问没把回复生成出来`);
    }
    if (sawActivity || finalPage === 'working') {
      throw new BlockError(
        `等千问回复稳定超时（千问网页仍在思考 / 生成，lastPageState=${finalPage}，等到 --gen-timeout ${opts.genTimeoutSec}s 上限还没出完）：这不是千问不可访问，不要 fallback 豆包；写 memory 汇报后用更大的 --gen-timeout 重跑，或用 --reply-selector 校准回复节点`,
        KIND_GENERATION_TIMEOUT,
      );
    }
    throw new Error(`等千问开始生成超时（${opts.timeoutSec}s，页面状态 ${finalPage}）：没检测到新回复（可能 Enter 未发送 / 未登录 / 回复选择器不对）`);
  }

  // 回复文本从会话状态 store 读（不依赖渲染），不需要重载页面。
  // 终态到了回复就定型了：store 的 done 为真直接收（长生成把预算耗到只剩一点也收得到），
  // DOM 兜底模式没有 done 才等连续稳定。
  const replyDeadline = Date.now() + (sawActivity ? opts.genTimeoutSec : opts.timeoutSec) * 1000;
  let last = '';
  let stable = 0;
  let sawProgress = false;
  while (Date.now() < replyDeadline) {
    await sleep(opts.pollMs);
    const { url, text, done } = probeReply(browser, opts);
    if (looksLikeLogin(url)) {
      throw new BlockError(`${LOGIN_HINT}（采样时跳到 ${url}）`, KIND_LOGIN_REQUIRED);
    }
    if (text.length < opts.minChars) continue;
    if (baseline && text === baseline) continue;
    sawProgress = true;
    if (text === last) {
      stable += 1;
    } else {
      last = text;
      stable = 0;
    }
    if (done || stable >= opts.stableSamples) {
      if (opts.sessionFile && !isConversationUrl(url)) {
        throw new Error(`千问回复已取回，但页面地址不是会话地址（${url || '空'}）—— 无法保存 session 供修改续用；用 --reply-selector 校准回复节点`);
      }
      mkdirSync(dirname(resolve(opts.out)), { recursive: true });
      writeFileSync(opts.out, `${text}\n`, 'utf8');
      let turns = 1;
      if (opts.sessionFile) {
        turns = (priorSession?.turns || 0) + 1;
        writeSessionFile(opts.sessionFile, {
          version: 1,
          url,
          model: modelLabel,
          resumed: Boolean(priorSession),
          turns,
          updatedAt: new Date().toISOString(),
        });
      }
      return {
        out: opts.out,
        chars: [...text].length,
        url,
        model: modelLabel,
        session: opts.sessionFile || null,
        resumed: Boolean(priorSession),
        turns,
      };
    }
  }
  throw sawProgress
    ? new BlockError(
        `等千问回复稳定超时（千问已开始思考 / 生成，等到 --gen-timeout ${opts.genTimeoutSec}s 上限还没出完）：这不是千问不可访问，不要 fallback 豆包；写 memory 汇报后用更大的 --gen-timeout 重跑，或用 --reply-selector 校准回复节点`,
        KIND_GENERATION_TIMEOUT,
      )
    : new Error(`千问已结束生成但没取到新回复正文（${opts.timeoutSec}s 内没出现新回复）：可能回复为空 / 页面改版 / 回复选择器不对`);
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
