# 讨论室成员一人一个 Session + Sidecar，共享记录由服务端注入

讨论室要求每个成员各自配置提示词、skills 清单和 MCP 清单。SDK subagent（`agents:` 注入）的 MCP 是会话级共享的，做不到按成员装配，而且只能由主 agent 用 Task 调度、用户无法直接 @ 某个成员。

因此每个成员独占一个 Session + Sidecar，cwd 都指向讨论室工作区：提示词走 `systemPrompt` 的 `append`，skills 走 SDK `Options.skills` 过滤（严格等于模板清单，不放行工作区自带 skill），MCP 按模板清单推给各自的 Sidecar。共享上下文不共享 LLM 会话：只把「用户消息 + 发言正文 + 文件变更摘要」写进共享记录，由服务端在成员被 @ 时注入它的下一条输入；原始工具输出留在发言者自己的会话里，避免上下文 N 倍膨胀和别人工具细节泄漏。成员会话只在讨论室内可见，不进普通会话列表。

## Considered Options

- **单 Session + SDK subagent**：共享 MCP 无法 per-member 装配，且用户 @ 成员没有对应入口。
- **共享同一份 LLM 上下文，只换发言提示词**：与「每个成员各自提示词/skills/MCP」冲突，上下文窗口被 N 倍工具输出撑爆。

## Consequences

- 成员按需串行启动：被 @ 才起 Sidecar，一次只处理一个成员。
- 多个成员 Sidecar 共用同一 cwd：启动期的 `.claude/skills` symlink 同步与 `.gitignore` 写入有并发风险，讨论室需跳过同步或加锁。
- 需保证 `configSnapshotAt` 不会挡住按成员推送 MCP。
