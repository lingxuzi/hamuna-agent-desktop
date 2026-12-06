#!/usr/bin/env node
// video-canvas 通道的调用外壳。
//
// 为什么是脚本而不是文档里一段段 curl：
// 解析 JSON 要 jq，Windows 默认没有；而项目红线是「不依赖用户系统安装的运行时」。
// 内置 Node 一定有，fetch / FormData / Blob 也都内建 —— 换成脚本，两个依赖一起消失。
//
// 凭据**不在这里**。App 的 Global Sidecar 是唯一持有者（`mcp_oauth_state.json`
// 里 serverId='video-canvas' 那一格），脚本每次向它要一份已经可用的 Bearer：
//   hamuna vc token --json  →  { success, data: { accessToken, baseUrl } }
//
// 为什么不再自己 refresh：平台每次 refresh 都轮换 refresh token、旧的立即撤销。
// App 的 scheduler 和脚本各持一把、各自 refresh，就会每小时互相撤销一次对方刚拿到的
// 那一把 —— 表现为「跑了半天突然要求重新授权」，且看不出是谁干的。
// 现在脚本没有 refresh 能力，也就没有这个冲突。
//
// 连接 / 断开 / 换账号 / 选模型都在 App 的 设置 → 生成通道 里做。
//
// ponytail: 只做一条通道要用的六个动作（models/upload/create/poll/download/login）。
// 画布、资产库、短剧那些接口没包装 —— 等有人真的要调再加，别预先铺开。

import { execFile } from 'node:child_process';
import { basename, join, resolve } from 'node:path';
import { readFile, mkdir } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { homedir } from 'node:os';

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

/** 跑一次 `hamuna <args> --json`，返回解析后的 JSON。 */
function runCli(args) {
  const bin = process.env.HAMUNA_CLI || join(homedir(), '.hamuna', 'bin', 'hamuna');
  return new Promise((resolvePromise, reject) => {
    execFile(bin, [...args, '--json'], { env: process.env }, (err, stdout, stderr) => {
      if (err) {
        // CLI 不在 PATH / 应用没起 / 未连接 —— 三种都只给一句话，不抛堆栈。
        reject(new Error((stderr || '').trim() || err.message));
        return;
      }
      const text = stdout.trim();
      try {
        resolvePromise(JSON.parse(text));
      } catch {
        reject(new Error(`hamuna ${args.join(' ')} 返回的不是 JSON：${text.slice(0, 200)}`));
      }
    });
  });
}

async function creds() {
  let res;
  try {
    res = await runCli(['vc', 'token']);
  } catch (e) {
    die(
      `拿不到 video-canvas 凭据：${e.message}\n` +
        `这条通道要先在 App 里连上：设置 → 生成通道 → 填平台地址 → 连接。`,
    );
  }
  const data = res?.data ?? {};
  if (!res?.success || !data.accessToken || !data.baseUrl) {
    die(
      `video-canvas 未连接（${String(res?.error ?? 'no token')}）。\n` +
        `在 App 里连：设置 → 生成通道 → 填平台地址 → 连接。`,
    );
  }
  return { token: data.accessToken, baseUrl: String(data.baseUrl).replace(/\/+$/, '') };
}

// 网络层错误（DNS / 拒绝连接 / 超时）到这里是裸 TypeError，堆栈对读日志的人没有用。
// 换成人能读的一句话，并点出最可能的原因。
async function fetchOrDie(url, init) {
  try {
    return await fetch(url, init);
  } catch (e) {
    const cause = e.cause?.code ?? e.cause?.message ?? e.message;
    die(`连不上 ${new URL(url).origin}（${cause}）。检查 baseUrl 和网络；本地实例是不是没起？`);
  }
}

// 所有响应都包在 {code,msg,data,request_id} 里；code !== 0 就是失败。
async function unwrap(res, what) {
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    die(`${what}: HTTP ${res.status}，返回不是 JSON：${text.slice(0, 300)}`);
  }
  if (body.code !== 0) {
    die(`${what}: code=${body.code} ${body.msg ?? ''} (HTTP ${res.status})`);
  }
  return body.data;
}

// 401 只重试一次（Sidecar 可能刚好在轮换令牌）。**不在脚本里续期** —— 续期是
// Global Sidecar 的事，脚本能做的只有「再要一份」。
async function api(c, path, init = {}, retry = true) {
  const res = await fetchOrDie(`${c.baseUrl}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${c.token}` },
  });
  if (res.status === 401 && retry) {
    const fresh = await creds();
    const next = { ...c, token: fresh.token, baseUrl: fresh.baseUrl };
    return api(next, path, init, false);
  }
  return res;
}

function parseFlags(argv) {
  const flags = { _: [] };
  // 可重复的 flag 累积（`--image 12 --image 13`），其余仍然后者覆盖前者。
  // 以前所有 flag 都直接覆盖，于是多张参考图只剩最后一张 —— 平台照收不误，
  // 只按最后一张生成了，没有任何报错。多图生视频的模型靠的就是这条。
  const repeatable = new Set(['image', 'video', 'audio', 'param', 'node-id']);
  const push = (key, val) => {
    if (!repeatable.has(key)) {
      flags[key] = val;
      return;
    }
    if (flags[key] === undefined) {
      flags[key] = val;
    } else if (Array.isArray(flags[key])) {
      flags[key].push(val);
    } else {
      flags[key] = [flags[key], val];
    }
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      flags._.push(a);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      push(key, true);
    } else {
      push(key, next);
      i++;
    }
  }
  return flags;
}

// `--image 12 --image 13` 收成数组；`--param ratio=9:16` 收成对象。
function collect(flags, name) {
  const v = flags[name];
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

const cmd = process.argv[2];
const args = parseFlags(process.argv.slice(3));
const c = await creds();

if (cmd === 'login') {
  // 已经没有「登录」这个动作了（凭据在 App 里）。保留命令名做连通性探测：
  // 用当前 Bearer 打一次 /api/v1/credits，能通就说明整条链路可用。
  await api(c, '/api/v1/credits');
  console.log('ok — credentials from App are valid');

} else if (cmd === 'models') {
  const kind = args.kind ?? 'video';
  const data = await unwrap(
    await api(c, `/api/v1/models?kind=${encodeURIComponent(kind)}`),
    'models',
  );
  for (const m of data) {
    const cap = m.capabilities ?? {};
    const refs = cap.refs?.image;
    console.log(`${m.key}  ${m.label ?? ''}`);
    console.log(`  ops: ${(cap.ops ?? []).join('/') || '-'}`);
    console.log(
      `  refs.image: ${refs?.on ? `on, max ${refs.max}` : 'off'}` +
        `   prompt.max_length: ${cap.prompt?.max_length ?? '-'}` +
        (cap.prompt_format ? `   format: ${cap.prompt_format}` : ''),
    );
    // 只有 open=true 的参数会被接受；open=false 的传了也是静默取默认值。
    // 分两行打，免得把「不开放的参数」当成可调项去试。
    const params = Object.entries(cap.params ?? {});
    const open = params.filter(([, f]) => f?.open).map(([k]) => k);
    const auto = params.filter(([, f]) => !f?.open).map(([k, f]) => `${k}=${f?.default ?? '-'}`);
    if (open.length) console.log(`  params: ${open.join(', ')}`);
    if (auto.length) console.log(`  params(auto, 传了会被忽略): ${auto.join(', ')}`);
  }
  // 「用哪个」由人在 设置 → 生成通道 里选，脚本只展示。`hamuna vc status` 能看到当前选择。
  const picked = await runCli(['vc', 'status']).catch(() => null);
  const chosen = kind === 'image' ? picked?.data?.imageModel : picked?.data?.videoModel;
  if (chosen) console.log(`\n当前选择：${chosen}（在 设置 → 生成通道 可改）`);

} else if (cmd === 'upload') {
  const file = args._[0];
  if (!file) die('usage: upload <path>');
  const buf = await readFile(file);
  const form = new FormData();
  form.append('file', new Blob([buf]), basename(file));
  const data = await unwrap(await api(c, '/api/v1/assets', { method: 'POST', body: form }), 'upload');
  // 这个 id 是后面 input.images[] 要的东西 —— 不是路径。
  console.log(String(data.id));

} else if (cmd === 'create') {
  // 没传 --model 就用「设置 → 生成通道」里选的那一个。这是「选模型」真正生效的地方 ——
  // 只落盘不读，用户选了 A 而这里跑了 B，且看不出来。
  const kind = args.kind ?? 'video';
  let model = args.model;
  if (!model) {
    const status = await runCli(['vc', 'status']).catch(() => null);
    model = kind === 'image' ? status?.data?.imageModel : status?.data?.videoModel;
    if (!model) {
      die(
        `没指定模型，平台默认也没有具名 key。\n` +
          `要么传 --model <key>（\`node video-canvas.mjs models --kind ${kind}\` 看可选项），\n` +
          `要么在 设置 → 生成通道 选一个。`,
      );
    }
    console.error(`model: ${model}（来自设置里的选择）`);
  }
  const prompt = args['prompt-file']
    ? await readFile(args['prompt-file'], 'utf8')
    : (args.prompt ?? '');
  if (!prompt.trim()) die('缺提示词：用 --prompt-file <path>（推荐）或 --prompt <text>。');

  const input = { prompt };
  if (args.op) input.op = args.op;
  // 参考素材是**上传后拿到的数字 id**，不是 `ops/materials/` 的路径。
  // 后端对路径的回复是「参考素材不存在」，读起来像「模型不支持参考图」，
  // 于是下一步会被误判成「只能文生视频」，产品就画歪了。所以在这里就拦下。
  // 内层用 mediaKind：外层 kind 是 image|video 的生成类型，这里循环的是参考素材
  // 的三种媒体，同名会遮住外层的值。
  for (const mediaKind of ['image', 'video', 'audio']) {
    const ids = collect(args, mediaKind).map((v) => {
      if (!/^\d+$/.test(String(v))) {
        die(`--${mediaKind} 要的是 upload 打印的数字 id，不是路径：${v}\n（先把文件上传：node … upload <path>）`);
      }
      return Number(v);
    });
    if (ids.length) input[`${mediaKind}s`] = ids;
  }
  for (const kv of collect(args, 'param')) {
    const i = kv.indexOf('=');
    if (i < 0) die(`--param 要 key=value 形式：${kv}`);
    const name = kv.slice(0, i);
    const raw = kv.slice(i + 1);
    // 命令行只能给字符串，而平台对 number 类型参数**不接受字符串**（"必须是整数"）。
    // 枚举参数不受影响：平台的选项匹配会同时按文本和数值比，数字串两种形状都能对上。
    const n = Number(raw);
    input[name] = raw !== '' && Number.isFinite(n) ? n : raw;
  }

  const body = { kind, model_id: model, input };
  // 模型的「生成数量」参数（fanout）>1 时，平台要求 node_ids 条数与之相等，
  // 一条都不传时它按 1 个节点算 —— 于是 `--param count=2` 会被「数量必须相等」拒掉。
  // 一个节点只生一次的时候可以完全不传 node_id（平台会补一个空串）。
  const nodeIds = collect(args, 'node-id').map(String);
  if (nodeIds.length) {
    body.node_id = nodeIds[0];
    if (nodeIds.length > 1) body.node_ids = nodeIds;
  }
  // 同一个键重发返回同一个任务、只冻结一次积分 —— 所以键必须是稳定的。
  // 平台列宽 128，且内部还会拼 `#<序号>` 后缀；model key 本身可到 128，
  // 不截断的话默认键会超长，报的是「Idempotency-Key 过长」而跟真正原因看不出关系。
  const key = String(args.key ?? `sino-${body.kind}-${model}-${Date.now()}`).slice(0, 120);
  const res = await api(c, '/api/v1/generation-tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': String(key) },
    body: JSON.stringify(body),
  });
  const data = await unwrap(res, 'create');
  let failed = 0;
  for (const item of data.items ?? []) {
    // 每个节点单独判：HTTP 202 只说明请求收下了，一个都没建成也是 202。
    if (item.error) {
      failed++;
      console.error(`node ${item.node_id}: ${item.error.status} ${item.error.message}`);
    } else if (item.task) {
      console.log(String(item.task.id));
      console.error(`node ${item.node_id}: task ${item.task.id} ${item.task.status} (credits ${item.task.credits})`);
    }
  }
  if (failed) process.exit(2);

} else if (cmd === 'poll') {
  const id = args._[0];
  if (!id) die('usage: poll <taskId> [--wait] [--interval 15]');
  const interval = Number(args.interval ?? 15) * 1000;
  const terminal = new Set(['succeeded', 'failed', 'canceled', 'expired']);
  for (;;) {
    const t = await unwrap(await api(c, `/api/v1/generation-tasks/${id}`), 'poll');
    if (!args.wait || terminal.has(t.status)) {
      console.log(JSON.stringify(t, null, 2));
      if (terminal.has(t.status) && t.status !== 'succeeded') process.exit(2);
      break;
    }
    console.error(`${t.status} ${t.progress ?? ''}%`);
    await new Promise((r) => setTimeout(r, interval));
  }

} else if (cmd === 'download') {
  const id = args._[0];
  if (!id) die('usage: download <taskId> --out <dir>');
  const out = resolve(args.out ?? '.');
  const t = await unwrap(await api(c, `/api/v1/generation-tasks/${id}`), 'download');
  if (t.status !== 'succeeded') die(`任务状态是 ${t.status}，没有产物：${t.error_message ?? ''}`);
  await mkdir(out, { recursive: true });
  const written = [];
  for (const [i, o] of (t.outputs ?? []).entries()) {
    if (!o.url) continue;
    // /files/… 不带鉴权；asset_id 不是文件路径，别拿它拼盘。
    //
    // url 可能是相对路径 `/files/u1/a.mp4`：平台 `storage.local.base_url` 默认是空串，
    // 这时它只给路径不给主机。Node 的 fetch 不认相对 URL（会抛 Failed to parse URL），
    // 所以必须用 baseUrl 补齐。绝对地址（对象存储签名地址）原样通过。
    const fileUrl = new URL(o.url, c.baseUrl).toString();
    const res = await fetchOrDie(fileUrl);
    if (!res.ok) die(`下载第 ${i + 1} 个产物失败：HTTP ${res.status}`);
    const ext = (o.media_type === 'video' ? 'mp4' : o.media_type === 'image' ? 'png' : o.media_type) || 'bin';
    const name = `shot-${String(i + 1).padStart(2, '0')}.${ext}`;
    const target = join(out, name);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(target));
    written.push(target);
    console.log(target);
  }
  if (!written.length) die('任务成功了，但 outputs 是空的。');

} else {
  die(`unknown command: ${cmd ?? '(none)'}
usage: video-canvas.mjs login | models [--kind video|image] | upload <path> |
       create [--kind video|image] [--model <key>] … | poll <taskId> [--wait] | download <taskId> --out <dir>`);
}
