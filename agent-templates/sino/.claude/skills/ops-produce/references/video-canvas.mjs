#!/usr/bin/env node
// video-canvas 通道的调用外壳。
//
// 为什么是脚本而不是文档里一段段 curl：
// 解析 JSON 要 jq，Windows 默认没有；而项目红线是「不依赖用户系统安装的运行时」。
// 内置 Node 一定有，fetch / FormData / Blob 也都内建 —— 换成脚本，两个依赖一起消失。
//
// 凭据从工作区 `.config/video-canvas.json` 读（归用户建，本脚本从不写它）：
//   { "baseUrl": "https://…", "username": "…", "password": "…" }
//   或 { "baseUrl": "https://…", "token": "…", "expireAt": 1765700000 }
// 令牌缓存在 `.config/video-canvas.token.json`，72 小时有效。
//
// ponytail: 只做一条通道要用的六个动作（login/models/upload/create/poll/download）。
// 画布、资产库、短剧那些接口没包装 —— 等有人真的要调再加，别预先铺开。

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const CONFIG = '.config/video-canvas.json';
const TOKEN_CACHE = '.config/video-canvas.token.json';

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

async function loadJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    die(`${path}: ${e.message}`);
  }
}

async function creds() {
  const c = await loadJson(CONFIG);
  if (!c) die(`缺 ${CONFIG} —— 这条通道没开。文件归用户建，不要自己编地址或账号。`);
  if (!c.baseUrl) die(`${CONFIG} 缺 baseUrl。`);
  return { ...c, baseUrl: c.baseUrl.replace(/\/+$/, '') };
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

async function login(c, force = false) {
  const cached = await loadJson(TOKEN_CACHE);
  const now = Math.floor(Date.now() / 1000);
  if (!force && cached?.token && cached.expireAt - now > 300) {
    return cached.token;
  }
  if (c.token && !force) {
    const expireAt = Number(c.expireAt) || 0;
    if (!expireAt || expireAt - now > 300) return c.token;
  }
  if (!c.username || !c.password) {
    die(`${CONFIG} 既没有可用 token，也没有 username/password。`);
  }
  const res = await fetchOrDie(`${c.baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: c.username, password: c.password }),
  });
  const data = await unwrap(res, 'login');
  await mkdir(dirname(TOKEN_CACHE), { recursive: true });
  await writeFile(
    TOKEN_CACHE,
    JSON.stringify({ token: data.token, expireAt: data.expire_at }, null, 2),
  );
  console.log(`logged in, token valid for 72h (expires ${new Date(data.expire_at * 1000).toISOString()})`);
  return data.token;
}

// 401 只重登一次。反复重登会把错误密码刷成平台的登录限流。
async function api(c, path, init = {}, retry = true) {
  const token = await login(c);
  const res = await fetchOrDie(`${c.baseUrl}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 && retry) {
    await login(c, true);
    return api(c, path, init, false);
  }
  return res;
}

function parseFlags(argv) {
  const flags = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      flags._.push(a);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      flags[key] = true;
    } else {
      flags[key] = next;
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
  await login(c, true);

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
  const model = args.model;
  if (!model) die('usage: create --model <key> [--op i2v] [--prompt-file <p>] [--image <id>]… [--param k=v]…');
  const prompt = args['prompt-file']
    ? await readFile(args['prompt-file'], 'utf8')
    : (args.prompt ?? '');
  if (!prompt.trim()) die('缺提示词：用 --prompt-file <path>（推荐）或 --prompt <text>。');

  const input = { prompt };
  if (args.op) input.op = args.op;
  // 参考素材是**上传后拿到的数字 id**，不是 `ops/materials/` 的路径。
  // 后端对路径的回复是「参考素材不存在」，读起来像「模型不支持参考图」，
  // 于是下一步会被误判成「只能文生视频」，产品就画歪了。所以在这里就拦下。
  for (const kind of ['image', 'video', 'audio']) {
    const ids = collect(args, kind).map((v) => {
      if (!/^\d+$/.test(String(v))) {
        die(`--${kind} 要的是 upload 打印的数字 id，不是路径：${v}\n（先把文件上传：node … upload <path>）`);
      }
      return Number(v);
    });
    if (ids.length) input[`${kind}s`] = ids;
  }
  for (const kv of collect(args, 'param')) {
    const i = kv.indexOf('=');
    if (i < 0) die(`--param 要 key=value 形式：${kv}`);
    input[kv.slice(0, i)] = kv.slice(i + 1);
  }

  const body = { kind: args.kind ?? 'video', model_id: model, input };
  if (args['node-id']) body.node_id = String(args['node-id']);
  // 同一个键重发返回同一个任务、只冻结一次积分 —— 所以键必须是稳定的。
  const key = args.key ?? `sino-${body.kind}-${model}-${Date.now()}`;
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
usage: video-canvas.mjs login | models [--kind video] | upload <path> |
       create --model <key> … | poll <taskId> [--wait] | download <taskId> --out <dir>`);
}
