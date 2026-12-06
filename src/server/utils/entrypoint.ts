import { realpathSync } from 'fs';
import { fileURLToPath } from 'url';

/**
 * 当前模块是不是被直接执行的入口（而不是被 import）。
 *
 * `src/server/index.ts` 既是 Sidecar 入口又是库：单测 import `seedBundledSkills`
 * 时，无守卫的 `main()` 会起一个完整 Sidecar，然后因为缺 `--agent-dir` 走
 * `exit(1)`。日志里表现为每次跑测试多一条 `main() entered, argv=2 args` 就没了
 * 后文 —— 测试全绿，所以没人发现。
 *
 * 用 realpath 比较而不是字符串相等：`--import tsx/esm` + 相对路径时 argv[1] 是
 * 相对的、import.meta.url 是绝对的；`~/.hamuna/bin/hamuna` 是 symlink 时字符串
 * 也永远不等。
 *
 * 无法判定（缺 argv[1] / 不是 ESM / realpath 失败）一律返回 `false`：
 * 宁可让一个真入口不启动（立刻表现为 Sidecar 连不上，容易被发现），也不要让
 * 一次 import 悄悄起一个 Sidecar（静默、只留在日志里）。
 */
export function isEntrypoint(moduleUrl: string | undefined, argv1: string | undefined): boolean {
  if (!argv1 || typeof moduleUrl !== 'string') return false;
  try {
    return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(argv1);
  } catch {
    return false;
  }
}
