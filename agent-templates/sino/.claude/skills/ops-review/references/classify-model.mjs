#!/usr/bin/env node
// 一次模型调用：读 stdin 的 `{providerId, model, prompt, contents}`，调 provider 的
// `/v1/messages`，把结果写成 `{results: [intent|null, ...]}` 到 stdout。
//
// 为什么是独立子进程而不是在 classify.mjs 里直接 fetch：
//   `scan-comments.mjs` 平时是「读文件、出 JSON」的纯脚本，失败是退出码；模型调用
//   要超时、要读密钥、要处理 provider 的流式协议 —— 放在主进程里，一次超时就把
//   整批采集拖死。子进程挂了由 classify.mjs 接住，落回正则路。
//
// 密钥只在**这个进程**里读：`~/.hamuna/config.json` 的 `apiKeys[providerId]`、
// provider 的 `baseUrl`。上游只收到评论原文和提示词。
// 协议固定走 Anthropic Messages 形状（项目里大多数 provider 都是 anthropic 协议；
// 9router 也是）。判线索只是短文本分类，不需要流式、不需要工具。

import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const VALID_INTENTS = new Set(['price', 'where', 'howto', 'topic', 'other']);

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function die(msg) {
  console.error(msg);
  process.exit(1);
}

async function main() {
  const raw = await readStdin();
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    die('input is not JSON');
  }
  const { providerId, model, prompt, contents } = input ?? {};
  if (!providerId || !model || !Array.isArray(contents) || !contents.length) {
    die('missing providerId / model / contents');
  }

  const configPath = join(homedir(), '.hamuna', 'config.json');
  let config;
  try {
    config = JSON.parse(await readFile(configPath, 'utf8'));
  } catch (e) {
    die(`cannot read ${configPath}: ${e?.message ?? e}`);
  }
  const provider = (config.availableProvidersJson ? JSON.parse(config.availableProvidersJson) : [])
    .find((p) => p.id === providerId);
  const apiKey = config.providerApiKeys?.[providerId];
  if (!provider?.baseUrl || !apiKey) {
    die(`provider ${providerId} has no baseUrl or apiKey in config`);
  }
  // baseUrl 各家写法不一：有的带 `/v1`，有的本身就是协议根（`…/anthropic`）。
  // 统一收口到 `/v1/messages`。
  const root = provider.baseUrl.replace(/\/$/, '').replace(/\/v1$/, '');
  const messagesUrl = `${root}/v1/messages`;

  const userContent = contents
    .map((c, i) => `${i}. ${String(c).replace(/\s+/g, ' ').slice(0, 500)}`)
    .join('\n');

  // 30 秒：判几十条短评论用不了这么久；超时就走正则退化。
  const signal = AbortSignal.timeout(30_000);
  let res;
  try {
    res = await fetch(messagesUrl, {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        messages: [{ role: 'user', content: `${prompt}\n\n评论：\n${userContent}` }],
      }),
    });
  } catch (e) {
    die(`request failed: ${e?.message ?? e}`);
  }
  if (!res.ok) die(`provider returned ${res.status}: ${(await res.text()).slice(0, 300)}`);

  // 有些网关（9router / OpenClaw 这类）无视 `stream:false`，回的是 SSE。
  // 判断按 Content-Type 走，不按 status。
  const bodyText = await res.text();
  let text = '';
  if ((res.headers.get('content-type') ?? '').includes('text/event-stream')) {
    // 逐帧收 `data: {...}`；从 message_start 拿模型名（有的网关会改名），
    // 从 content_block_delta 拼正文。
    for (const line of bodyText.split('\n')) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const ev = JSON.parse(payload);
        if (ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
          text += ev.delta.text ?? '';
        }
      } catch {
        /* 半帧 / 心跳，跳过 */
      }
    }
  } else {
    let data;
    try {
      data = JSON.parse(bodyText);
    } catch {
      die(`provider returned non-JSON body: ${bodyText.slice(0, 200)}`);
    }
    text = (data?.content ?? [])
      .filter((b) => b?.type === 'text')
      .map((b) => b.text)
      .join('');
  }
  if (!text) die('model returned no text');
  // 模型常把 JSON 包在 ```json 里；剥掉围栏再解析。
  const jsonText = text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '');
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    die(`model output is not JSON: ${text.slice(0, 200)}`);
  }
  const results = new Array(contents.length).fill(null);
  for (const r of parsed?.results ?? []) {
    const i = Number(r?.i);
    if (Number.isInteger(i) && i >= 0 && i < contents.length) {
      results[i] = VALID_INTENTS.has(r?.intent) ? r.intent : null;
    }
  }
  console.log(JSON.stringify({ results }));
}

main().catch((e) => die(String(e?.message ?? e)));
