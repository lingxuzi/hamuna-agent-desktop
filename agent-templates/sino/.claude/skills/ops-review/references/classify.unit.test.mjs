// 跑：node --test agent-templates/sino/.claude/skills/ops-review/references/
// 只用 node 自带 test runner，不进 vitest 池 —— 这个脚本的运行时是 Agent 的 node，
// 不是 renderer 的打包环境。
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classifyIntent, opsModelFromArgs, INTENT_RULES } from './classify.mjs';
import { parseComments } from './scan-comments.mjs';

test('keyword rules still catch the obvious phrasings', () => {
  assert.equal(classifyIntent('这个折叠桌多少钱？'), 'price');
  assert.equal(classifyIntent('在哪买'), 'where');
  assert.equal(classifyIntent('能装多少东西'), 'howto');
  assert.equal(classifyIntent('想看你怎么收纳'), 'topic');
  assert.equal(classifyIntent('这款是啥材质'), 'other');
  assert.equal(classifyIntent('哈哈'), null);
  assert.equal(classifyIntent('好看'), null);
});

test('opsModelFromArgs only accepts provider/model with both halves', () => {
  assert.deepEqual(opsModelFromArgs('p1/m1', 'h'), { providerId: 'p1', model: 'm1', hints: 'h' });
  assert.deepEqual(opsModelFromArgs('p1/a/b', ''), { providerId: 'p1', model: 'a/b', hints: '' });
  assert.equal(opsModelFromArgs(null, ''), null);
  assert.equal(opsModelFromArgs('p1', ''), null);
  assert.equal(opsModelFromArgs('/m', ''), null);
  assert.equal(opsModelFromArgs('p/', ''), null);
});

test('parseComments keeps ids, drops no-id and pure-noise, and fills intent', () => {
  const body = {
    comments: [
      { cid: 'c1', text: '这个多少钱', user: { nickname: 'a' } },
      { text: '没有 id', user: { nickname: 'b' } },
      { cid: 'c3', text: '哈哈哈', user: { nickname: 'c' } },
    ],
  };
  const { comments, stats } = parseComments(body, 'douyin');
  assert.deepEqual(comments.map((c) => [c.id, c.intent]), [['c1', 'price']]);
  assert.equal(stats.droppedNoId, 1);
  assert.equal(stats.droppedNoIntent, 1);
  assert.ok(INTENT_RULES.length >= 4);
});

test('parseComments marks unparsable bodies instead of claiming zero comments', () => {
  const { stats } = parseComments('<html>login</html>', 'douyin');
  assert.equal(stats.unparsable, true);
});
