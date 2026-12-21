import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// ops-review 评论区解析脚本的回归护栏。
//
// 这层存在的理由：意图分类和字段归一化每一轮都要做，Agent 每次挑的字段名和分类
// 都不一样 —— 同一份响应体这轮判 price、下轮判 other，名单的可信度就没了。
//
// 跑的是真的脚本（spawn node），不是抄一份逻辑过来测：抄的那份会跟脚本分叉，
// 分叉之后测试全绿而脚本算错。这与 `sino-review-scoring.unit.test.ts` 同一范式。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-review/references/scan-comments.mjs',
);

let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'sino-scan-comments-'));
});

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

/** 写一份响应体到临时文件，返回路径。 */
function bodyFile(name: string, body: unknown): string {
  const path = join(tmp, name);
  writeFileSync(path, JSON.stringify(body));
  return path;
}

interface ScanComment {
  id: string;
  platform: string;
  authorName: string;
  content: string;
  intent: 'price' | 'where' | 'howto' | 'topic' | 'other';
  likeCount: number | null;
  createdAt: number | null;
  ipLocation: string | null;
  parentId: string | null;
}

interface ScanOutput {
  platform: string | null;
  comments: ScanComment[];
  stats: {
    total: number;
    kept: number;
    droppedNoId: number;
    droppedNoIntent: number;
    unparsablePages?: number;
  };
  intentCounts: Record<ScanComment['intent'], number>;
}

/** 跑脚本，解析 stdout 的 JSON。非零退出时把 stderr 带出来。 */
function run(platform: string, files: string[]): ScanOutput {
  const args = [SCRIPT, '--platform', platform];
  for (const f of files) args.push('--file', f);
  const out = execFileSync(process.execPath, args, { encoding: 'utf8' });
  return JSON.parse(out) as ScanOutput;
}

function intents(comments: ScanComment[]): string[] {
  return comments.map((c) => c.intent).sort();
}

/** 按 id 取，取不到直接抛 —— 断言里就不必到处写 `!.` 或空值分支。 */
function byId(comments: ScanComment[], id: string): ScanComment {
  const hit = findById(comments, id);
  if (!hit) throw new Error(`comment ${id} not in output: ${comments.map((c) => c.id).join(',')}`);
  return hit;
}

/** 断言「这条不该被记」时用这个：取不到返回 undefined 是合法的。 */
function findById(comments: ScanComment[], id: string): ScanComment | undefined {
  return comments.find((c) => c.id === id);
}

// ── 小红书 ────────────────────────────────────────────────────────────
// 形状取自 Easel `xhs_comment.py::_norm_comment`，那边真机跑通过。

const XHS_BODY = {
  data: {
    comments: [
      {
        id: 'c-1',
        user_info: { nickname: '露营小王' },
        content: '这个折叠桌多少钱？',
        create_time: 1730000000000,
        like_count: '12',
        ip_location: '浙江',
      },
      {
        id: 'c-2',
        user_info: { nickname: '路人甲' },
        content: '哈哈',
        like_count: '3',
      },
      {
        // 没有 id：天然键 `(platform, commentId)` 缺一半，必须丢。
        user_info: { nickname: '无 id 的人' },
        content: '在哪买',
      },
      {
        id: 'c-3',
        user_info: { nickname: '老李' },
        content: '这个能装多少',
        // 没有 like_count：必须留 null，不能变成 0。
      },
      {
        id: 'c-4',
        user_info: { nickname: '小张' },
        content: '有链接吗',
        sub_comments: [
          {
            id: 'c-4-r1',
            user_info: { nickname: '作者' },
            content: '在橱窗里',
          },
        ],
      },
    ],
  },
};

describe('parseComments — 小红书', () => {
  it('只留有意向的、有 id 的', () => {
    const { comments, stats } = run('xiaohongshu', [bodyFile('xhs.json', XHS_BODY)]);
    expect(
      comments
        .map((c) => c.id)
        .sort(),
    ).toEqual(['c-1', 'c-3', 'c-4', 'c-4-r1']);
    expect(stats.droppedNoId).toBe(1);
    expect(stats.droppedNoIntent).toBe(1);
  });

  it('读不到的点赞是 null，不是 0', () => {
    // 0 会被下游算成「这条没人赞」，而真相是「没读到」。两者在名单里含义相反。
    const { comments } = run('xiaohongshu', [bodyFile('xhs2.json', XHS_BODY)]);
    expect(byId(comments, 'c-3').likeCount).toBeNull();
    expect(byId(comments, 'c-1').likeCount).toBe(12);
  });

  it('楼中楼的 parentId 挂到直接父节点', () => {
    // 挂错（挂到祖父）的话，面板上看起来像直接评论，人点进去找不到上下文。
    const { comments } = run('xiaohongshu', [bodyFile('xhs3.json', XHS_BODY)]);
    const reply = byId(comments, 'c-4-r1');
    expect(reply.parentId).toBe('c-4');
    // 子评论「在橱窗里」不指向产品，按判据不记 —— 这是对的，它是别人问题的回答。
    expect(reply.authorName).toBe('作者');
  });

  it('重复 id 只留一条 —— 滚动加载会发多次请求', () => {
    const twice = {
      data: { comments: [...XHS_BODY.data.comments, XHS_BODY.data.comments[0]] },
    };
    const { comments } = run('xiaohongshu', [bodyFile('xhs4.json', twice)]);
    expect(comments.filter((c) => c.id === 'c-1')).toHaveLength(1);
  });

  it('多页合并去重（--file 传两次）', () => {
    const page1 = bodyFile('p1.json', XHS_BODY);
    const page2 = bodyFile('p2.json', {
      data: {
        comments: [
          { id: 'c-1', user_info: { nickname: '露营小王' }, content: '这个折叠桌多少钱？' },
          { id: 'c-9', user_info: { nickname: '新人' }, content: '求链接' },
        ],
      },
    });
    const { comments } = run('xiaohongshu', [page1, page2]);
    expect(comments.filter((c) => c.id === 'c-1')).toHaveLength(1);
    expect(byId(comments, 'c-9').intent).toBe('where');
  });
});

// ── 抖音 ──────────────────────────────────────────────────────────────

const DY_BODY = {
  comments: [
    {
      cid: 'd-1',
      user: { nickname: '阿强' },
      text: '这套装备在哪买',
      create_time: 1730000000,
      digg_count: 8,
      ip_label: '广东',
    },
    {
      cid: 'd-2',
      user: { nickname: '阿明' },
      text: '多少钱',
      reply_comment: [{ cid: 'd-2-r1', user: { nickname: '楼主' }, text: '私信你' }],
    },
  ],
};

describe('parseComments — 抖音', () => {
  it('归一化字段并保留来源证据', () => {
    const { comments } = run('douyin', [bodyFile('dy.json', DY_BODY)]);
    const d1 = byId(comments, 'd-1');
    expect(d1.authorName).toBe('阿强');
    expect(d1.intent).toBe('where');
    expect(d1.ipLocation).toBe('广东');
    expect(d1.createdAt).toBe(1730000000);
    expect(d1.platform).toBe('douyin');
  });

  it('不指向产品的子评论不记', () => {
    const { comments } = run('douyin', [bodyFile('dy2.json', DY_BODY)]);
    // 「私信你」是对别人问题的回答，不是新的意向。
    expect(findById(comments, 'd-2-r1')).toBeUndefined();
    expect(byId(comments, 'd-2').intent).toBe('price');
  });

  it('意图统计按五档分开', () => {
    const { intentCounts } = run('douyin', [bodyFile('dy3.json', DY_BODY)]);
    expect(intentCounts.price).toBe(1);
    expect(intentCounts.where).toBe(1);
    expect(intentCounts.howto).toBe(0);
  });
});

// ── 失败形态 ──────────────────────────────────────────────────────────

describe('parseComments — 失败形态', () => {
  it('响应体不是 JSON（登录墙返回 HTML）→ 空 + unparsable 标记', () => {
    // 「解析不了」和「没有评论」在名单里不能混：前者是采集失败，
    // 后者可能真的没人问价。混了就会把登录墙挡住的平台记成「本期无意向客户」。
    const path = join(tmp, 'wall.html');
    writeFileSync(path, '<html>请扫码登录</html>');
    const { comments, stats } = run('douyin', [path]);
    expect(comments).toEqual([]);
    expect(stats.unparsablePages).toBe(1);
  });

  it('结构对但没有 comments 数组 → 空，不算采集失败', () => {
    const { comments, stats } = run('douyin', [
      bodyFile('empty.json', { status_code: 0, comments: null }),
    ]);
    expect(comments).toEqual([]);
    expect(stats.unparsablePages).toBeUndefined();
    expect(stats.total).toBe(0);
  });
});

describe('classifyIntent 的边界', () => {
  // 通过脚本端到端验意图分类，不单独 import —— 保证测的是脚本本体。
  const cases: Array<[string, string | null]> = [
    ['这个多少钱，在哪买', 'price'], // 问价优先于问渠道
    ['有优惠吗', 'price'],
    ['在哪买', 'where'],
    ['求链接', 'where'],
    ['这个怎么用', 'howto'],
    ['能不能做一期讲这个', 'topic'],
    ['这个好特别', 'other'], // 指向产品，归不进具体档
    ['哈哈', null], // 围观
    ['学到了', null],
    ['好看', null],
    ['今天天气不错', null], // 既不围观也不指向产品
    ['', null], // 图片评论没有文字
  ];

  it.each(cases)('「%s」→ %s', (content, expected) => {
    const body = {
      comments: [{ cid: 'x', user: { nickname: 'u' }, text: content }],
    };
    const { comments } = run('douyin', [bodyFile(`c-${Buffer.from(content).toString('hex')}.json`, body)]);
    if (expected === null) {
      expect(comments).toHaveLength(0);
    } else {
      expect(intents(comments)).toEqual([expected]);
    }
  });
});

describe('入口守卫：工作区路径含中文时脚本仍会执行', () => {
  // 曾经的 bug：入口判断写 `import.meta.url === \`file://${process.argv[1]}\``。
  // 工作区路径含中文时 import.meta.url 是百分号编码的，argv[1] 不是 —— 两者永不相等，
  // 脚本 exit 0 却什么都不做（stdout 空，下游把「没评论」当真结论）。
  it('脚本放在含中文的目录里也能解析输入并输出 JSON', () => {
    const referencesDir = resolve(
      process.cwd(),
      'agent-templates/sino/.claude/skills/ops-review/references',
    );
    const chineseDir = join(tmp, '中文工作区路径', 'references');
    mkdirSync(chineseDir, { recursive: true });
    for (const name of ['scan-comments.mjs', 'classify.mjs', 'classify-model.mjs']) {
      copyFileSync(join(referencesDir, name), join(chineseDir, name));
    }
    const script = join(chineseDir, 'scan-comments.mjs');
    const body = bodyFile('chinese-path.json', {
      comments: [{ cid: 'x1', user: { nickname: 'u' }, text: '这个多少钱' }],
    });
    const out = execFileSync(
      process.execPath,
      [script, '--platform', 'douyin', '--file', body],
      { encoding: 'utf8' },
    );
    expect(JSON.parse(out).comments.map((c: ScanComment) => c.id)).toEqual(['x1']);
  });
});
