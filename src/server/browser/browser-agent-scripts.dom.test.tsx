/**
 * 内置浏览器脚本的行为护栏：定位、点击事件序列、点击前后的效果判定。
 *
 * **为什么不在这里照抄一份 JS。** 这些脚本的真值不在字符串长什么样，而在
 * 装进一个真实 DOM 之后会不会选中对的元素、点下去有没有发出完整事件序列、
 * 前后两次快照能不能分辨「页面变了」。2026-11 那次 `click --text 发布` 点中
 * 工具栏就是这种事故：Rust 侧的 `contains(...)` 断言全绿，行为全错。
 *
 * **也不照抄。** 副本会漂移——脚本改了、测试还在测旧副本，比没有测试更坏。
 * 所以直接从 `src-tauri/src/browser_agent.rs` 抽源码：那里是唯一事实源，
 * `INSTALL_HELPERS` 是 raw string（原样可用），三个脚本在 `format!` 里
 * （展开 `{{` / `}}` 和 `{INSTALL_HELPERS}` 占位符即可）。
 *
 * 分工：Rust 侧 `scripts_are_self_contained_expressions` 管形态（单表达式、
 * 无 await，因为 WebView2 只取表达式的返回值）；这里管语义。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const RUST_SRC = readFileSync(
  join(process.cwd(), 'src-tauri/src/browser_agent.rs'),
  'utf8',
);

/** `const NAME: &str = r#"…"#;` — a raw string, so its body is already JS. */
function rawString(name: string): string {
  const start = RUST_SRC.indexOf(`const ${name}: &str = r#"`);
  if (start === -1) throw new Error(`raw string ${name} not found in browser_agent.rs`);
  const bodyStart = RUST_SRC.indexOf('r#"', start) + 3;
  const end = RUST_SRC.indexOf('"#;', bodyStart);
  if (end === -1) throw new Error(`raw string ${name} is unterminated`);
  return RUST_SRC.slice(bodyStart, end);
}

/**
 * The `format!("…")` body of `pub fn <name>()`.
 *
 * Rust's `format!` escaping is mechanical here: `{{` / `}}` are literal braces
 * and the only substitutions are `{INSTALL_HELPERS}` (the raw helper source)
 * plus the per-script arguments. Expanding exactly those, and nothing else,
 * means a script that grows a new placeholder fails loudly here instead of
 * silently running with the placeholder still in it.
 */
function formatBody(fnName: string): string {
  const fnStart = RUST_SRC.indexOf(`pub fn ${fnName}(`);
  if (fnStart === -1) throw new Error(`fn ${fnName} not found in browser_agent.rs`);
  const fmt = RUST_SRC.indexOf('format!(', fnStart);
  const open = RUST_SRC.indexOf('"', fmt) + 1;
  const close = RUST_SRC.indexOf('"\n    )', open);
  if (close === -1) throw new Error(`fn ${fnName} format! body is not in the expected shape`);
  return RUST_SRC.slice(open, close);
}

/** U+E000 private-use chars — never present in the scripts, safe as sentinels. */
const OPEN = '\uE000';
const CLOSE = '\uE001';

/** Arguments a script can interpolate. Values are raw JS source, not quoted. */
interface ScriptArgs {
  sel?: string;
  txt?: string;
  u?: string;
  p?: string;
  /** `net_log_script`: the URL substring, already a JS literal. */
  pat?: string;
  /** `net_log_script`: the body index, already `3` or `null`. */
  want?: string;
}

/** Expand a `format!` body into the JS string the webview actually receives. */
function expand(body: string, helpers: string, args: ScriptArgs = {}): string {
  // Sentinel the escaped braces first, so the placeholder pass cannot eat
  // them — and so a `}}` inside the helper source cannot be mistaken for an
  // escaped brace on the way back.
  const guarded = body.split('{{').join(OPEN).split('}}').join(CLOSE);
  // Unescape the Rust string literal BEFORE substituting: the substituted
  // values are already JS literals (`JSON.stringify` output), and running the
  // backslash pass over them would halve their own escapes.
  const unescaped = guarded.replace(/\\\\/g, '\\');
  const out = unescaped
    .split('{INSTALL_HELPERS}').join(helpers)
    .split('{sel}').join(JSON.stringify(args.sel ?? ''))
    .split('{txt}').join(JSON.stringify(args.txt ?? ''))
    .split('{u}').join(JSON.stringify(args.u ?? ''))
    .split('{p}').join(JSON.stringify(args.p ?? ''))
    .split('{pat}').join(args.pat ?? '""')
    .split('{want}').join(args.want ?? 'null')
    .split(OPEN).join('{').split(CLOSE).join('}');
  const leftover = out.match(/\{\w+\}/);
  if (leftover) throw new Error(`unexpanded format placeholder ${leftover[0]} in script`);
  return out;
}

const HELPERS = rawString('INSTALL_HELPERS');

function script(fnName: string, args: ScriptArgs = {}): string {
  return expand(formatBody(fnName), HELPERS, args);
}

/** The script as the page would see it: `INSTALL_HELPERS && (…)()`. */
function run(code: string): Record<string, unknown> {
  // Parenthesized on the same line as `return`: the scripts start with a
  // newline, and `return\n(…)` is an automatic-semicolon trap that yields
  // undefined. This is also exactly how the webview evaluates the payload.
  return new Function(`return (${code}\n)`)() as Record<string, unknown>;
}

/**
 * jsdom has no layout: every element reports 0×0, which makes `__hamunaVisible`
 * reject everything. Stub a rectangle so visibility means something, and let a
 * test decide what `elementFromPoint` answers (the dead-overlay case).
 */
function withLayout<T>(opts: { coveredBy?: string }, body: () => T): T {
  const originalRect = Element.prototype.getBoundingClientRect;
  const originalHit = document.elementFromPoint;
  // jsdom implements neither of these; the click script uses both.
  const originalScroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView() {};
  Element.prototype.getBoundingClientRect = function rect() {
    return { left: 10, top: 10, width: 100, height: 30, right: 110, bottom: 40, x: 10, y: 10, toJSON() { return this; } } as DOMRect;
  };
  if (opts.coveredBy) {
    const covered = opts.coveredBy;
    document.elementFromPoint = (() => document.querySelector(covered)) as typeof document.elementFromPoint;
  }
  return (() => {
    try {
      return body();
    } finally {
      Element.prototype.getBoundingClientRect = originalRect;
      Element.prototype.scrollIntoView = originalScroll;
      document.elementFromPoint = originalHit;
    }
  })();
}

function mount(html: string, shadow?: (doc: Document) => void): void {
  document.body.innerHTML = html;
  shadow?.(document);
}

/**
 * A same-origin frame with its own document.
 *
 * The frame is a second realm: its elements are not instances of the top
 * realm `Element`, and the prototype they inherit from is a different one.
 * Anything the scripts do across that boundary has to ask the frame realm.
 */
function mountFrame(
  html: string,
  attrs: Record<string, string> = {},
): { frame: HTMLIFrameElement; doc: Document; win: Window } {
  const frame = document.createElement('iframe');
  for (const [k, v] of Object.entries(attrs)) frame.setAttribute(k, v);
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.body.innerHTML = html;
  return { frame, doc, win: doc.defaultView! };
}

/**
 * The frame realm needs its own layout stub: the top realm prototype is not
 * on the prototype chain of an element that lives inside a frame, so the
 * top realm stub never reaches it.
 */
function withFrameLayout<T>(win: Window, body: () => T): T {
  const proto = (win as unknown as { Element: { prototype: Element } }).Element.prototype;
  const originalRect = proto.getBoundingClientRect;
  const originalScroll = proto.scrollIntoView;
  proto.getBoundingClientRect = function rect() {
    return { left: 10, top: 10, width: 100, height: 30, right: 110, bottom: 40, x: 10, y: 10, toJSON() { return this; } } as DOMRect;
  };
  proto.scrollIntoView = function scrollIntoView() {};
  try {
    return body();
  } finally {
    proto.getBoundingClientRect = originalRect;
    proto.scrollIntoView = originalScroll;
  }
}

beforeEach(() => {
  document.body.innerHTML = '';
  // Each page instance starts with a clean helper cache, like a fresh document.
  delete (window as unknown as Record<string, unknown>).__hamunaAgentHelpers;
  // jsdom's `window` is not an instance of jsdom's `Window`, so
  // `new MouseEvent(…, {view: window})` throws "member view is not of type
  // Window" — every browser accepts it. Drop the member so the click script's
  // own fallback is not what is being measured here.
  const RealMouse = window.MouseEvent;
  window.MouseEvent = class extends RealMouse {
    constructor(type: string, init: MouseEventInit = {}) {
      const { view: _unusedView, ...rest } = init as MouseEventInit & { view?: unknown };
      super(type, rest);
    }
  } as typeof MouseEvent;
});

describe('文本定位：同文本命中取谁', () => {
  it('叶子按钮胜过包含它的工具栏容器', () => {
    // 线上症状：`click --text 发布` 点中整条工具栏，label 是一整段
    // "发布图文 支持常用……"，按钮一次都没被点到，于是反复重试。
    mount('<div role="button" class="toolbar">发布图文 支持常用 <button class="publish">发布</button></div>');
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '发布' }));
      expect(out.label).toBe('发布');
      expect(String(out.selector)).toMatch(/button$/);
    });
  });

  it('同级角色时，标签更短的那个胜出（叶子加权）', () => {
    // 这条专门盯叶子加权：两个候选同样只「包含」关键字、同样拿到 role 分，
    // 剩下唯一的差别就是容器把整段编辑器文案也吞进了自己的 label。去掉加权
    // 后两者同分、按 DOM 顺序取第一个 —— 那正好是线上点中工具栏的形状。
    mount('<div role="button" class="panel">发布区 <div role="tab">去发布</div></div>');
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '发布' }));
      expect(out.label).toBe('去发布');
      expect(String(out.selector)).not.toContain('panel');
    });
  });

  it('其余命中作为候选报出来，让 agent 看见这次定位有多含糊', () => {
    mount('<div role="button" class="toolbar">发布图文 支持常用 <button>发布</button></div>');
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '发布' }));
      const matches = out.matches as Array<Record<string, unknown>>;
      expect(matches.length).toBeGreaterThan(1);
      // 排第一的就是被点的那个（列表按分数降序）。
      expect(matches[0].label).toBe('发布');
      expect(matches.some((m) => String(m.label).startsWith('发布图文'))).toBe(true);
    });
  });

  it('被遮罩盖住的按钮降权', () => {
    // 遮罩盖住时 rect 仍然非零，只靠可见性会把它当成可点。
    mount('<div><button class="dead">发布</button><div class="mask"></div></div>');
    withLayout({ coveredBy: '.mask' }, () => {
      const out = run(script('click_script', { txt: '发布' }));
      const matches = out.matches as Array<Record<string, unknown>>;
      expect(Number(matches[0].score)).toBeLessThan(1000);
    });
  });

  it('cover 判定不会把「点在子元素上」误判成被遮住', () => {
    // top 是按钮自己的子元素 → 是真命中，不该吃 -400 的遮挡罚分。
    // 断言「没被罚」而不是「分数够高」，因为罚分后的分数照样比阈值高，
    // 把方向写反（`top.contains(node)`）时这条就形同虚设。
    mount('<button class="go"><span class="txt">发布</span></button>');
    withLayout({ coveredBy: '.txt' }, () => {
      const out = run(script('click_script', { txt: '发布' }));
      const matches = out.matches as Array<Record<string, unknown>>;
      expect(Number(matches[0].score)).toBeGreaterThanOrEqual(1000);
    });
  });
});

describe('文本定位：穿 shadow root', () => {
  it('找到 shadow root 里的真按钮，并给出 `>>>` 选择器', () => {
    mount('<my-card></my-card>', (doc) => {
      doc.querySelector('my-card')!.attachShadow({ mode: 'open' }).innerHTML
        = '<button class="inside">发布</button>';
    });
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '发布' }));
      expect(out.label).toBe('发布');
      expect(String(out.selector)).toContain('>>>');
    });
  });

  it('返回的选择器能解析回同一个元素 —— agent 下一步要靠它精确点击', () => {
    mount('<my-card></my-card>', (doc) => {
      doc.querySelector('my-card')!.attachShadow({ mode: 'open' }).innerHTML
        = '<button class="inside">发布</button>';
    });
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '发布' }));
      const again = run(script('click_script', { sel: String(out.selector) }));
      expect(again.label).toBe('发布');
      expect(String(again.selector)).toContain('>>>');
    });
  });
});

describe('文本定位：没有文本的控件', () => {
  it('空文本框靠 placeholder 定位', () => {
    // 文本框的 "text" 是它的 value，空的就没有文本可匹配。
    mount('<textarea placeholder="作品描述"></textarea>');
    withLayout({}, () => {
      const out = run(script('click_script', { txt: '作品描述' }));
      expect(out.tag).toBe('textarea');
    });
  });
});

describe('click 的事件序列', () => {
  it('发完整指针序列，而不是只有 click', () => {
    // 只发 `el.click()` 时，靠 pointerdown 进激活态的组件库（Ant Design、
    // 字节系自研）永远不会触发 —— 命令返回成功，页面什么都没发生。
    mount('<button class="go">发布</button>');
    const fired: string[] = [];
    const btn = document.querySelector('.go')!;
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      btn.addEventListener(type, () => fired.push(type));
    }
    withLayout({}, () => {
      run(script('click_script', { txt: '发布' }));
    });
    expect(fired).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
  });
});

describe('page snapshot：点击前后到底变没变', () => {
  it('新增一个可见控件就变', () => {
    mount('<button>发布</button>');
    withLayout({}, () => {
      const before = run(script('page_snapshot_script'));
      document.body.insertAdjacentHTML('beforeend', '<button>确定</button>');
      const after = run(script('page_snapshot_script'));
      expect(after.count).toBe(Number(before.count) + 1);
      expect(after.digest).not.toBe(before.digest);
    });
  });

  it('同一页面连拍两次结果一致 —— 否则每次点击都误报「有变化」', () => {
    mount('<button>发布</button><a href="#">帮助</a>');
    withLayout({}, () => {
      expect(run(script('page_snapshot_script'))).toEqual(run(script('page_snapshot_script')));
    });
  });

  it('控件标签换了（发布 → 发布中）也能分辨', () => {
    mount('<button class="go">发布</button>');
    withLayout({}, () => {
      const before = run(script('page_snapshot_script'));
      document.querySelector('.go')!.textContent = '发布中';
      const after = run(script('page_snapshot_script'));
      expect(after.digest).not.toBe(before.digest);
    });
  });
});

describe('publish wait：按钮能不能接点击', () => {
  // 发布按钮从页面加载起就在、就一直可见，只是 disabled。这个时刻点下去是一次
  // 被页面忽略的点击 —— 外观上和「发布失败」没有区别，所以判据必须是「能不能接
  // 点击」，不是「在不在」。
  it('在但 disabled —— 不可就绪，并说出原因', () => {
    mount('<button disabled>发布</button>');
    withLayout({}, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.found).toBe(true);
      expect(out.ready).toBe(false);
      expect(out.blocked).toBe('disabled');
    });
  });

  it('aria-disabled 同样拦下', () => {
    mount('<button aria-disabled="true">发布</button>');
    withLayout({}, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.ready).toBe(false);
      expect(out.blocked).toBe('aria-disabled');
    });
  });

  it('被遮罩盖住时不算就绪 —— 点下去落在遮罩上', () => {
    mount('<div class="mask"></div><button>发布</button>');
    withLayout({ coveredBy: '.mask' }, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.ready).toBe(false);
      expect(out.blocked).toBe('covered by another element');
    });
  });

  it('可点击时报就绪，并带上标签与选择器', () => {
    mount('<button>发布</button>');
    withLayout({}, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.found).toBe(true);
      expect(out.ready).toBe(true);
      expect(out.blocked).toBeUndefined();
      expect(out.label).toBe('发布');
      expect(String(out.selector)).toContain('button');
    });
  });

  // 上传途中按钮可能还没渲染出来。抛错会被报成「页面坏了」，而真相是「还没到」。
  it('找不到控件时 found:false，不是抛错', () => {
    mount('<div>什么都没有</div>');
    withLayout({}, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.found).toBe(false);
      expect(out.ready).toBe(false);
      expect(out.blocked).toBe('not found');
    });
  });

  // 老页面可能装的是上一版 helpers。版本号不匹配时 installer 会重装 —— 否则
  // __hamunaBlocked 在这里就是 undefined，守卫本身在它要守的那一页上失效。
  it('helpers 是旧版本时重新安装，新 helper 必须存在', () => {
    const win = window as unknown as Record<string, unknown>;
    win.__hamunaAgentHelpers = 1;
    mount('<button>发布</button>');
    withLayout({}, () => {
      const out = run(script('publish_wait_script', { txt: '发布' }));
      expect(out.ready).toBe(true);
      // 对齐 browser_agent.rs 的 HELPER_VERSION（当前 10）。硬编码一个落后于
      // Rust 常量的版本号会让本用例失败，但那是「测试契约漂移」而不是守卫坏了：
      // 真正的契约是旧版本（1）会被重装成当前版本，且新 helper 可用。
      expect(win.__hamunaAgentHelpers).toBe(10);
    });
  });
});

describe('net：读页面自己取回的响应', () => {
  const win = window as unknown as Record<string, unknown>;

  beforeEach(() => {
    delete win.__hamunaNetLog;
    delete win.__hamunaNetTruncated;
  });

  function log(entries: Array<{ url: string; status?: number; body?: string }>): void {
    win.__hamunaNetLog = entries.map((e, i) => ({
      url: e.url,
      status: e.status ?? 200,
      body: e.body ?? '',
      bodyBytes: (e.body ?? '').length,
      at: i,
    }));
  }

  it('页面加载早于记录器时装了才没有日志 —— 必须和「没发请求」分开', () => {
    // 两者都返回空列表的话，agent 会以为页面确实没有数据，直接放弃，
    // 而不是 reload 一次再看。
    const out = run(script('net_log_script'));
    expect(out.recorded).toBe(false);
    expect(out.entries).toEqual([]);
    expect(out.total).toBe(0);
  });

  it('--match 是子串且不区分大小写', () => {
    log([
      { url: 'https://www.douyin.com/aweme/post/?cursor=0' },
      { url: 'https://mon.zijieapi.com/beacon' },
      { url: 'https://www.douyin.com/AWEME/POST/?cursor=10' },
    ]);
    const out = run(script('net_log_script', { pat: JSON.stringify('aweme/post') })) as {
      entries: Array<{ url: string }>;
      total: number;
    };
    expect(out.entries).toHaveLength(2);
    // total 是记录里的总数，不是命中数 —— 「命中 2 条」和「一共只有 2 条」
    // 是两件不同的事。
    expect(out.total).toBe(3);
  });

  it('列表不带正文，只有点名的那一条回来', () => {
    log([
      { url: 'https://a/x', body: '{"n":1}' },
      { url: 'https://a/y', body: '{"n":2}' },
    ]);
    const list = run(script('net_log_script')) as {
      entries: Array<Record<string, unknown>>;
      body: unknown;
    };
    expect(list.body).toBeNull();
    expect(list.entries.every((e) => !('body' in e))).toBe(true);

    const one = run(script('net_log_script', { want: '1' })) as { body: unknown };
    expect(one.body).toBe('{"n":2}');
  });

  it('索引是按过滤后的列表算的，不是原始记录的位置', () => {
    // agent 看到的是过滤后的 [0] / [1]，它只会照着这个号去要正文。
    log([
      { url: 'https://mon/beacon', body: 'noise' },
      { url: 'https://a/wanted', body: 'answer' },
    ]);
    const out = run(
      script('net_log_script', { pat: JSON.stringify('wanted'), want: '0' }),
    ) as { body: unknown };
    expect(out.body).toBe('answer');
  });

  it('丢了旧记录会说出来', () => {
    log([{ url: 'https://a/x' }]);
    win.__hamunaNetTruncated = true;
    const out = run(script('net_log_script'));
    expect(out.truncated).toBe(true);
  });

  it('空 match 表示全部', () => {
    log([{ url: 'https://a/x' }, { url: 'https://a/y' }]);
    const out = run(script('net_log_script')) as { entries: unknown[] };
    expect(out.entries).toHaveLength(2);
  });
});

describe('fields 列出的选择器，click 必须能用', () => {
  it('shadow root 里的控件带着 `>>>` 选择器被列出，且能据此点中', () => {
    // 两边用不同的定位器时，agent 会拿着 fields 给的选择器点空。
    mount('<my-card></my-card><input placeholder="标题">', (doc) => {
      doc.querySelector('my-card')!.attachShadow({ mode: 'open' }).innerHTML
        = '<button>发布</button>';
    });
    withLayout({}, () => {
      const listed = run(script('fields_script')) as {
        fields: Array<{ tag: string; selector: string }>;
      };
      const shadowBtn = listed.fields.find((f) => f.tag === 'button');
      expect(shadowBtn?.selector).toContain('>>>');
      const out = run(script('click_script', { sel: shadowBtn!.selector }));
      expect(out.tag).toBe('button');
    });
  });
});

describe('同源 iframe：选择器要能穿进去', () => {
  it('frame 里的按钮能被文字命中，并给出能穿回去的选择器', () => {
    // iframe 里的按钮是另一个 document：浅查询看不见它，坐标也是相对那个
    // frame 视口的。寻址语法必须能把 agent 带进去，否则文字命中得到元素
    // 却给不出选择器，agent 下一步就点空了。
    const { win } = mountFrame('<button class="go">发布</button>', { name: 'pay' });
    withLayout({}, () => {
      withFrameLayout(win, () => {
        const out = run(script('click_script', { txt: '发布' }));
        expect(out.label).toBe('发布');
        expect(String(out.selector)).toContain('>>>');
      });
    });
  });

  it('穿 frame 的选择器能解析回同一个元素', () => {
    const { win } = mountFrame('<button class="go">发布</button>', { name: 'pay' });
    withLayout({}, () => {
      withFrameLayout(win, () => {
        const first = run(script('click_script', { txt: '发布' }));
        const again = run(script('click_script', { sel: String(first.selector) }));
        expect(again.label).toBe('发布');
        expect(String(again.selector)).toBe(String(first.selector));
      });
    });
  });

  it('fields 列出 frame 里的控件，且那个选择器点得中', () => {
    const { win } = mountFrame('<input placeholder="标题"><button>发布</button>', { name: 'pay' });
    withLayout({}, () => {
      withFrameLayout(win, () => {
        const listed = run(script('fields_script')) as {
          fields: Array<{ tag: string; selector: string }>;
        };
        const frameInput = listed.fields.find((f) => f.tag === 'input');
        expect(frameInput?.selector).toContain('>>>');
        const out = run(script('click_script', { sel: frameInput!.selector }));
        expect(out.tag).toBe('input');
      });
    });
  });

  it('跨源 frame 跳过并说清楚原因，而不是指一个错的控件', () => {
    // 跨源 frame 的 contentDocument 拿不到：字段列不出来是应该的，但报错
    // 必须告诉 agent「用文字匹配」，否则它只会反复换选择器。
    const { frame } = mountFrame('<button>发布</button>', { name: 'pay' });
    Object.defineProperty(frame, 'contentDocument', { get: () => null });
    withLayout({}, () => {
      const listed = run(script('fields_script')) as { fields: Array<{ tag: string }> };
      expect(listed.fields.find((f) => f.tag === 'button')).toBeUndefined();
      expect(() => run(script('click_script', { sel: 'iframe >>> button' }))).toThrow(/cross-origin/);
    });
  });
});

describe('登录：表单在同源 frame 里', () => {
  it('frame 里的账号密码字段被填上', () => {
    // 登录表单嵌在 frame 里时，旧脚本只看顶层文档，报「No visible password
    // field found」——agent 看不到错在哪，只能以为是自己没导航对。填值还要
    // 用 frame 那个 realm 的 value setter，填了等于没填是最坏的一种失败。
    const { doc, win } = mountFrame(
      '<input type="email" name="email"><input type="password">',
    );
    withLayout({}, () => {
      withFrameLayout(win, () => {
        const out = run(script('login_script', { u: 'me@example.com', p: 'hunter2' }));
        expect(out.usernameFilled).toEqual({ tag: 'input', type: 'email' });
        expect(out.passwordFilled).toBe(true);
        const inputs = doc.querySelectorAll('input');
        expect((inputs[0] as HTMLInputElement).value).toBe('me@example.com');
        expect((inputs[1] as HTMLInputElement).value).toBe('hunter2');
      });
    });
  });
});