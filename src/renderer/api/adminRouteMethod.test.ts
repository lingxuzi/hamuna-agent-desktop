import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// `/api/admin/*` 在 sidecar 里**只挂 POST 分支**，唯一例外是 `kb/*` 那组只读路由
// （`src/server/index.ts` 里单独放行的 GET）。用 `apiGet` 打别的 admin 路由会 404。
//
// 这个错不会自己喊出来：调用方几乎都写成「失败 = 能力没装」——
//   .then(res => res.success ? use(res.data) : setUnavailable(true))
//   .catch(() => setUnavailable(true))
// 于是 404 被显示成「内置语音还没就绪」，而 venv、音色清单、运行时全都在。
// 2026-12-12 实测：同一个地址 POST 返回 54 个音色，GET 返回 `Not Found`，
// 运营面板的音色下拉因此永远是禁用态。
//
// 静态扫描而不是跑一次请求：这条契约是「代码怎么写」层面的，不依赖服务起没起，
// 也不会因为本机没装运行时而假绿。

const ADMIN_GET_ALLOWLIST = ['/api/admin/kb/'];

/** 调 admin 接口的 GET 写法：`apiGet` / `apiGetJson`（含泛型参数）。 */
const ADMIN_GET_CALL = /\bapiGet(?:Json)?\s*(?:<[^>]*>)?\s*\(\s*['"`](\/api\/admin\/[^'"`\s]+)/g;

function sourceFiles(root: string, out: string[] = []): string[] {
  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('admin API 的方法契约', () => {
  it('renderer 里没有用 GET 打 POST-only 的 /api/admin/ 路由', () => {
    const files = sourceFiles(join(process.cwd(), 'src', 'renderer'));
    // 非空断言：目录改名时下面的循环会空跑，测试会假绿。
    expect(files.length).toBeGreaterThan(50);

    const offenders: string[] = [];
    for (const file of files) {
      const body = readFileSync(file, 'utf8');
      for (const match of body.matchAll(ADMIN_GET_CALL)) {
        const path = match[1];
        if (ADMIN_GET_ALLOWLIST.some((prefix) => path.startsWith(prefix))) continue;
        offenders.push(`${relative(process.cwd(), file)} → ${path}`);
      }
    }

    expect(
      offenders,
      `这些地方在 GET 一个只接受 POST 的 admin 路由（会 404，而调用方多半把 404 当成「能力没装」）:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});
